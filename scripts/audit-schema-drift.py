"""
Find every place the code names a database column that does not exist.

Three separate bugs in one day came from this, each invisible for months:

    profiles.user_id          - killed the day 1 activation email outright
    notifications.body/href   - every in-app notification insert rejected
    user_settings.use_case    - no onboarding goals, no +50 completion credits

The shape is always the same. Postgres answers an unknown column with a 400 and
rejects the whole statement; the caller destructures `{ data }` without ever
looking at `error`; `data` is null; a guard on the next line returns early. The
feature is dead and nothing anywhere says so.

Static types do not help, because the Supabase client is untyped here - column
names are strings, and a string typo is not a type error.

So compare the strings against the real schema. PostgREST publishes it at
/rest/v1/ as an OpenAPI document, which is the same source of truth the database
answers from.

    python scripts/audit-schema-drift.py            # report
    python scripts/audit-schema-drift.py --strict   # exit 1 on any finding (CI)

Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from .env.local.
"""
import argparse
import io
import json
import os
import re
import sys
import urllib.request

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIRS = ['app', 'components', 'lib', 'contexts', 'hooks']
SKIP_DIRS = {'node_modules', '.next', '.git', '__pycache__'}

# PostgREST operators that take a column name as their first argument.
FILTERS = ('eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'like', 'ilike', 'is', 'in',
           'contains', 'containedBy', 'order')

# Columns the client synthesises or that are not real columns.
PSEUDO = {'count', '*'}

# {table: columns that are NOT NULL and have no default}, filled by live_schema().
# An insert that leaves one out is refused every time (23502).
REQUIRED = {}


def load_env():
    env = {}
    with open(os.path.join(ROOT, '.env.local'), encoding='utf-8') as fh:
        for line in fh:
            line = line.strip()
            if line and not line.startswith('#') and '=' in line:
                env[line[:line.index('=')]] = line[line.index('=') + 1:].strip()
    return env


def live_schema(env):
    """{table: {column, ...}} straight from PostgREST's OpenAPI document."""
    req = urllib.request.Request(
        env['NEXT_PUBLIC_SUPABASE_URL'] + '/rest/v1/',
        headers={'apikey': env['SUPABASE_SERVICE_ROLE_KEY'],
                 'Authorization': 'Bearer ' + env['SUPABASE_SERVICE_ROLE_KEY']})
    spec = json.loads(urllib.request.urlopen(req).read().decode())
    REQUIRED.clear()
    for t, d in (spec.get('definitions') or {}).items():
        props = d.get('properties', {})
        REQUIRED[t] = {c for c in d.get('required', [])
                       if 'default' not in props.get(c, {}) and c != 'id'}
    return {t: set(d.get('properties', {}).keys())
            for t, d in (spec.get('definitions') or {}).items()}


def iter_files():
    for d in DIRS:
        base = os.path.join(ROOT, d)
        if not os.path.isdir(base):
            continue
        for dp, dn, fn in os.walk(base):
            dn[:] = [x for x in dn if x not in SKIP_DIRS]
            for f in fn:
                if f.endswith(('.ts', '.tsx')):
                    p = os.path.join(dp, f)
                    yield p, os.path.relpath(p, ROOT).replace(os.sep, '/')


def balanced(text, open_at):
    """Index just past the bracket opened at `open_at`, or None.

    Comments are skipped before quote tracking, and that ordering is the whole
    point. An apostrophe inside a `//` comment — "doesn't", "won't", any
    possessive — used to open a string literal that never closed, so the scan
    ran past the end of the call and attributed the next query's columns to this
    table. That produced two confident false positives on a route whose only
    sin was a comment containing the word "doesn't", and a guard that reports
    imaginary bugs is one people stop reading.
    """
    pairs = {'(': ')', '{': '}'}
    close = pairs[text[open_at]]
    depth, i, n = 0, open_at, len(text)
    quote = None
    while i < n:
        c = text[i]
        if quote:
            if c == '\\':
                i += 2
                continue
            if c == quote:
                quote = None
        # Comments only start outside a string, so this sits in the else-branch.
        elif c == '/' and i + 1 < n and text[i + 1] == '/':
            nl = text.find('\n', i)
            i = n if nl == -1 else nl
            continue
        elif c == '/' and i + 1 < n and text[i + 1] == '*':
            end = text.find('*/', i + 2)
            i = n if end == -1 else end + 2
            continue
        elif c in '"\'`':
            quote = c
        elif c == text[open_at]:
            depth += 1
        elif c == close:
            depth -= 1
            if depth == 0:
                return i + 1
        i += 1
    return None


def clean_col(raw):
    """Normalise one entry from a .select() list to a bare column name."""
    c = raw.strip()
    if not c or '(' in c:      # embedded resource: other_table(col)
        return None
    if ':' in c:               # alias:column
        c = c.split(':', 1)[1]
    for sep in ('->>', '->', '::'):   # json path / cast
        if sep in c:
            c = c.split(sep, 1)[0]
    c = c.strip().strip('"')
    return c or None


SELECT_STR = re.compile(r"\.select\(\s*(['\"])(.*?)\1", re.S)
KEY = re.compile(r'''(?m)^\s{2,}(?:['"])?([A-Za-z_][A-Za-z0-9_]*)(?:['"])?\s*:''')
CHAIN_STEP = re.compile(r'\s*\.\s*([A-Za-z_][A-Za-z0-9_]*)\s*\(')


def blank_comments(body):
    """`body` with its comments turned into spaces, so every offset still holds.

    A comment above a key ("// a channel id, not a webhook URL") hid that key:
    the character before it was no longer the comma that ended the last entry.
    """
    out, i, n, quote = list(body), 0, len(body), None
    while i < n:
        ch = body[i]
        if quote:
            if ch == '\\':
                i += 2
                continue
            if ch == quote:
                quote = None
        elif ch in '"\'`':
            quote = ch
        elif ch == '/' and body[i + 1:i + 2] in ('/', '*'):
            close = body.find('\n' if body[i + 1] == '/' else '*/', i + 2)
            end = n if close == -1 else close + (0 if body[i + 1] == '/' else 2)
            for j in range(i, end):
                if out[j] != '\n':
                    out[j] = ' '
            i = end
            continue
        i += 1
    return ''.join(out)


def top_level_keys(body):
    """[(offset, key)] for keys at depth 1 of the object literal `body`.

    Only the outermost keys are columns. Anything nested is the *contents* of a
    jsonb column, and reporting those produces confident nonsense: the analytics
    syncs write

        .update({ bluesky_stats: { likes, reposts, replies, fetched_at } })

    which is one real column, and a flat scan reports it as four phantom ones.
    Same for `data: { href }` on notifications and `metadata: { day, slot }` on
    SOMA posts. Eight of the findings in the first full run were this.

    Shorthand entries (`{ user_id, slug }`) are keys too. They were skipped
    until Dec 24, 2026.
    """
    body = blank_comments(body)
    out = []
    depth = 0
    i, n = 0, len(body)
    quote = None
    while i < n:
        ch = body[i]
        if quote:
            if ch == '\\':
                i += 2
                continue
            if ch == quote:
                quote = None
        elif depth == 1 and _opens_entry(body, i) and (KEY_AT.match(body, i) or SHORT_AT.match(body, i)):
            # A key is only a key if the nearest non-space character behind it
            # opened the object or ended the previous entry. Without this,
            # `paused ? null : x` reads `null:` as a column named "null", and
            # ternaries inside payloads are common.
            km = KEY_AT.match(body, i)
            if km:
                out.append((km.start(1), km.group(1)))
                i = km.end()
            else:
                km = SHORT_AT.match(body, i)
                out.append((km.start(1), km.group(1)))
                i = km.end(1)
            continue
        elif ch in '"\'`':
            quote = ch
        elif ch in '{[(':
            depth += 1
        elif ch in '}])':
            depth -= 1
        i += 1
    return out


def spreads(body):
    """[(offset, text)] for each `...x` or `...(cond && { a: 1 })` at depth 1 of `body`."""
    body = blank_comments(body)
    out, depth, i, n, quote = [], 0, 0, len(body), None
    while i < n:
        ch = body[i]
        if quote:
            if ch == '\\':
                i += 2
                continue
            if ch == quote:
                quote = None
        elif ch in '"\'`':
            quote = ch
        elif depth == 1 and body.startswith('...', i) and _opens_entry(body, i):
            j, d = i + 3, 0
            while j < n and not (d == 0 and body[j] in ',}'):
                d += (body[j] in '{[(') - (body[j] in '}])')
                j += 1
            out.append((i + 3, body[i + 3:j]))
            i = j
            continue
        elif ch in '{[(':
            depth += 1
        elif ch in '}])':
            depth -= 1
        i += 1
    return out


NAME = re.compile(r'^\s*([A-Za-z_$][\w$]*)\s*(?:as\b.*)?$', re.S)


def payload_keys(src, body, base, seen=()):
    """[(index in src, key)] for every key the object `body` (at src[base]) is known to hold.

    Until Dec 24, 2026 a payload with a spread in it was skipped whole, so its
    plain keys went unchecked too. `...(cond && { a: 1 })` is read for its keys,
    and `...name` is followed to where `name` was built.
    """
    out = [(base + off, key) for off, key in top_level_keys(body)]
    for off, text in spreads(body):
        nm = NAME.match(text)
        if nm:
            # A name this can't follow is marked, so its fields are never called "left out".
            out += built_keys(src, nm.group(1), base + off, seen) or [(base + off, '...')]
            continue
        i = 0
        if '{' not in text:
            out.append((base + off, '...'))
        while True:   # every object literal inside the condition is one possible set of keys
            i = text.find('{', i)
            if i == -1:
                break
            end = balanced(text, i)
            if end is None:
                break
            out += payload_keys(src, text[i:end], base + off + i, seen)
            i = end
    return out


def object_at(src, start, seen=()):
    """[(index, key)] for the object, or each row's object, in the expression at src[start].

    Handles `{ ... }`, `[{ ... }]`, `xs.map(x => ({ ... }))` and
    `xs.map(x => { ...; return { ... } })`, with or without a filter in front.
    """
    head = src[start:start + 600]
    m = re.match(r'(?:\[\s*)?\{', head)
    if m:
        brace = start + m.end() - 1
    else:
        m = re.match(r'[^;{]*?\.map\((?:[^{;]|\{[^}]*\})*?=>\s*(\(\s*)?\{', head)
        if not m:
            return []
        brace = start + m.end() - 1
        if not m.group(1):            # a function body, so read what it returns
            stop = balanced(src, brace)
            ret = re.search(r'\breturn\s*(?:(\{)|([A-Za-z_$][\w$]*))', src[brace:stop] if stop else '')
            if not ret:
                return []
            if ret.group(2):
                return built_keys(src, ret.group(2), brace + ret.start(), seen)
            brace += ret.end() - 1
    end = balanced(src, brace)
    return payload_keys(src, src[brace:end], brace, seen) if end is not None else []


def value_of(src, pos):
    """Index just past the `=` that gives the variable declared before src[pos] its value, or None.

    Walks over a type written in between (`const x: { a?: string; b: string } = ...`).
    """
    depth = 0
    for i in range(pos, min(len(src), pos + 600)):
        ch = src[i]
        if ch in '{[(<':
            depth += 1
        elif ch in '}])' or (ch == '>' and src[i - 1] != '='):
            depth -= 1
        elif ch == '=' and depth <= 0 and src[i + 1] not in '=>':
            i += 1
            while src[i] in ' \t\r\n':
                i += 1
            return i
        elif ch in ';\n' and depth <= 0:
            return None
    return None


def built_keys(src, name, before, seen=()):
    """[(index, key)] for the object a variable holds by the time it is saved at src[before].

    `const payload = { ... }` then `.insert(payload)` is how the Link in Bio page
    saved, and this script never looked: the page wrote a `name` column that the
    table does not have, so no bio page was ever saved, for anyone, and every run
    of this script came back clean.

    Reads the nearest declaration above the call, any `name = { ... }` after it,
    and every `name.column = ...` between the two.
    """
    if name in seen:
        return []
    decl = None
    for m in re.finditer(r'(?:const|let|var)\s+' + re.escape(name) + r'\b', src[:before]):
        decl = m
    if decl is None:
        return []
    out, seen = [], seen + (name,)
    start = value_of(src, decl.end())
    if start is not None:
        out += object_at(src, start, seen)
    after = src[decl.end():before]
    for m in re.finditer(r'(?<![\w.$])' + re.escape(name) + r'\s*=\s*(?=[\[{])', after):
        out += object_at(src, decl.end() + m.end(), seen)
    for m in re.finditer(r'(?<![\w.$])' + re.escape(name) + r'\.([A-Za-z_]\w*)\s*=(?![=>])', after):
        out.append((decl.end() + m.start(1), m.group(1)))
    return out


# A single `key:` occurrence, anchored where the scanner currently sits.
KEY_AT = re.compile(r'''\s*(?:['"])?([A-Za-z_][A-Za-z0-9_]*)(?:['"])?\s*:''')
# `{ user_id, slug }`: a name on its own, ended by a comma or the closing brace.
SHORT_AT = re.compile(r'''\s*([A-Za-z_][A-Za-z0-9_]*)\s*(?=[,}])''')


def _opens_entry(body, i):
    """True if position `i` starts a fresh entry in an object literal."""
    j = i - 1
    while j >= 0 and body[j] in ' \t\r\n':
        j -= 1
    return j < 0 or body[j] in '{,'


def chain_extent(text, start):
    """End index of the .a().b().c() chain beginning at `start`.

    A fixed-size window does not work here. Supabase calls sit inside
    Promise.all blocks and back-to-back awaits, so a flat 1200 chars runs
    straight past the end of one query and swallows the next - which is how a
    first pass "found" 467 phantom columns, most of them a neighbouring table's
    perfectly valid ones attributed to this one.

    Consume only genuine `.method(...)` continuations and stop at the first
    thing that is not one.
    """
    pos = start
    while True:
        m = CHAIN_STEP.match(text, pos)
        if not m:
            return pos
        close = balanced(text, m.end() - 1)
        if close is None:
            return pos
        pos = close


# Names that reach .from() but are not PostgREST tables. supabase.storage
# .from('media') is a bucket; the regex cannot see the `.storage` in front of it,
# and the bucket genuinely exists. Anything added here needs justifying, because
# the point of the missing-table check is that a name it cannot resolve is a bug
# until proven otherwise.
NOT_TABLES = {
    'media',   # storage bucket, verified 2026-08-28
}


def scan_file(path, rel, schema, findings, missing_tables, unread=None):
    try:
        src = open(path, encoding='utf-8').read()
    except Exception:
        return

    def line_of(idx):
        return src.count('\n', 0, idx) + 1

    for m in re.finditer(r"\.from\(\s*['\"]([A-Za-z0-9_]+)['\"]\s*\)", src):
        table = m.group(1)
        cols = schema.get(table)
        if cols is None:
            # This branch used to just `continue`, and that blind spot hid four
            # dead features for months. A table PostgREST does not expose is
            # either missing from the database entirely or misspelled here.
            # Both mean every query against it returns an error and null data,
            # and every caller that discards the error goes quietly dead —
            # the exact failure mode this script exists to catch. A missing
            # table is strictly worse than a missing column, and it was the one
            # thing the script could not see.
            if table not in NOT_TABLES:
                missing_tables.setdefault(table, []).append((rel, line_of(m.start())))
            continue
        chain = src[m.end():chain_extent(src, m.end())]

        sm = SELECT_STR.search(chain)
        if sm and '*' not in sm.group(2):
            for raw in sm.group(2).split(','):
                c = clean_col(raw)
                if c and c not in PSEUDO and c not in cols:
                    findings.append((rel, line_of(m.end() + sm.start()), table, c, 'select'))

        for verb in ('insert', 'upsert', 'update'):
            vm = re.search(r'\.' + verb + r'\(\s*', chain)
            if not vm:
                continue
            at = m.end() + vm.end()          # where the payload starts, in src
            rest = src[at:]
            nm = re.match(r'([A-Za-z_$][\w$]*)\s*(?:as\b[^,)]*)?[,)]', rest)
            keys = built_keys(src, nm.group(1), at) if nm else object_at(src, at)
            partly = any(c == '...' for _, c in keys)
            keys = [(idx, c) for idx, c in keys if c != '...']
            if (partly or not keys) and unread is not None:
                unread.append((rel, line_of(at), table, verb + (', partly read' if keys else '')))
            if keys and not partly and verb != 'update':
                have = {c for _, c in keys}
                for c in sorted(REQUIRED.get(table, set()) - have):
                    # Named with a "+" so the report can tell "left out" from "does not exist".
                    findings.append((rel, line_of(at), table, '+' + c, verb))
            for idx, c in keys:
                if c not in cols:
                    findings.append((rel, line_of(idx), table, c, verb))

        for fm in re.finditer(
                r"\.(" + '|'.join(FILTERS) + r")\(\s*['\"]([A-Za-z0-9_]+)['\"]", chain):
            c = fm.group(2)
            if c not in cols and c not in PSEUDO:
                findings.append((rel, line_of(m.end() + fm.start()), table, c,
                                 '.' + fm.group(1) + '()'))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--strict', action='store_true', help='exit 1 if anything is found')
    a = ap.parse_args()

    schema = live_schema(load_env())
    print('live schema: %d tables\n' % len(schema))

    findings = []
    missing_tables = {}
    unread = []
    n = 0
    for path, rel in iter_files():
        n += 1
        scan_file(path, rel, schema, findings, missing_tables, unread)

    # De-duplicate: the same bad column on the same line reported once.
    seen, uniq = set(), []
    for f in findings:
        if f in seen:
            continue
        seen.add(f)
        uniq.append(f)

    print('scanned %d files' % n)

    # A guard with a blind spot is trusted anyway, so say what was not read.
    if unread:
        print('\nNOT READ: %d saves whose fields are built somewhere this script cannot follow.' % len(unread))
        print('Check these by hand: send the same fields with a user_id that does not exist, and expect 23503.\n')
        for rel, line, table, verb in sorted(set(unread)):
            print('  %s:%d  %s [%s]' % (rel, line, table, verb))
        print()

    # Missing tables are reported first and outrank phantom columns: a phantom
    # column breaks one query, a missing table breaks every query in a feature.
    if missing_tables:
        total = sum(len(v) for v in missing_tables.values())
        print('\nMISSING TABLES: %d named in code, absent from the database (%d call sites)\n'
              % (len(missing_tables), total))
        for table, sites in sorted(missing_tables.items(), key=lambda kv: -len(kv[1])):
            near = sorted(schema, key=lambda t: -_sim(t, table))[:3]
            print('  %s   (%d site%s)' % (table, len(sites), '' if len(sites) == 1 else 's'))
            print('      closest real tables: %s' % ', '.join(near))
            for rel, line in sites[:6]:
                print('      %s:%d' % (rel, line))
            if len(sites) > 6:
                print('      ... and %d more' % (len(sites) - 6))
            print()

    left_out = [f for f in uniq if f[3].startswith('+')]
    uniq = [f for f in uniq if not f[3].startswith('+')]
    if left_out:
        print('\nLEFT OUT: %d inserts that never set a column the table requires (the database refuses them)\n' % len(left_out))
        for rel, line, table, col, verb in sorted(left_out):
            print('  %s:%d  %s.%s [%s]' % (rel, line, table, col[1:], verb))
        print()

    if not uniq:
        if left_out:
            return 1 if a.strict else 0
        if not missing_tables:
            print('no phantom columns found')
            return 0
        return 1 if a.strict else 0

    by_table = {}
    for rel, line, table, col, kind in uniq:
        by_table.setdefault((table, col), []).append((rel, line, kind))

    print('PHANTOM COLUMNS: %d distinct, %d call sites\n' % (len(by_table), len(uniq)))
    for (table, col), sites in sorted(by_table.items(), key=lambda kv: -len(kv[1])):
        near = sorted(schema[table], key=lambda c: -_sim(c, col))[:3]
        print('  %s.%s   (%d site%s)' % (table, col, len(sites), '' if len(sites) == 1 else 's'))
        print('      closest real columns: %s' % ', '.join(near))
        for rel, line, kind in sites[:6]:
            print('      %s:%d  [%s]' % (rel, line, kind))
        if len(sites) > 6:
            print('      ... and %d more' % (len(sites) - 6))
        print()
    return 1 if a.strict else 0


def _sim(a, b):
    """Crude similarity so the suggestion list is useful."""
    a, b = a.lower(), b.lower()
    if a == b:
        return 100
    sa, sb = set(a), set(b)
    return len(sa & sb) - abs(len(a) - len(b))


if __name__ == '__main__':
    sys.exit(main())
