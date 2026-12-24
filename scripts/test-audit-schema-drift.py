#!/usr/bin/env python3
"""Tests for audit-schema-drift.py's bracket scanner.

    python scripts/test-audit-schema-drift.py

This script is a guard, and a guard that reports imaginary bugs is one people
stop reading. It has already produced false positives twice: 16 from descending
into nested jsonb (fixed in PR #565), and two more from an apostrophe inside a
`//` comment running the scan past the end of a call and attributing the next
query's columns to the wrong table. Both were mapping bugs a handful of examples
would have caught, which is why these now exist.

No network and no database: this covers the text scanning only.
"""
import importlib.util
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location(
    'aud', os.path.join(HERE, 'audit-schema-drift.py'))
aud = importlib.util.module_from_spec(spec)
spec.loader.exec_module(aud)


# Each case is a single (...) spanning the whole string, so the correct answer
# is always len(src). Computed, never hand-counted — hand-counting these is how
# a passing function looked like it was failing.
BALANCED_CASES = [
    ('plain object',            "({ a: 1 })"),
    ('string containing paren', "({ a: 'x)y' })"),
    ('nested parens',           "({ a: (1 || 2) })"),
    ('escaped quote',           r"({ a: 'it\'s' })"),
    ('template literal',        "({ a: `x ${y} z` })"),
    ('// inside a string',      "({ a: 'http://x' })"),

    # The regression. An apostrophe in a comment used to open a string literal
    # that never closed, so the scan ran to the next quote somewhere in the next
    # function and swallowed whole queries on the way.
    ('apostrophe in // comment', "({\n // doesn't matter\n a: 1 })"),
    ('apostrophe in /* */',      "({\n /* won't break */\n a: 1 })"),
    ('brackets inside a comment', "({\n // } ) not real\n a: 1 })"),

    # Shape of the real .update() that triggered it, comment and all.
    ('real update body',
     "({\n status: 'x',\n"
     " // clear it so a stale reason doesn't sit on a live account\n"
     " b: c ? (d || null) : null,\n})"),
]


def test_balanced():
    failures = []
    for name, src in BALANCED_CASES:
        got, want = aud.balanced(src, 0), len(src)
        if got != want:
            failures.append('  %-26s got=%s want=%s\n     src: %r'
                            % (name, got, want, src))
    return 'balanced()', len(BALANCED_CASES), failures


def test_chain_extent_stops_at_statement_end():
    """A chain must not run past the statement it belongs to.

    Two .from() calls back to back: if the first chain swallows the second, the
    scanner attributes the second table's columns to the first.
    """
    src = (
        "const { error } = await db\n"
        "  .from('affiliates')\n"
        "  .update({\n"
        "    reviewed_by: user.email,\n"
        "    // clear it so a stale reason doesn't sit on a live account\n"
        "    rejection_reason: action === 'suspend' ? (reason || null) : null,\n"
        "  })\n"
        "  .eq('id', id)\n"
        "\n"
        "const { data } = await db\n"
        "  .from('user_settings')\n"
        "  .select('referral_code')\n"
    )
    first = src.index(".from('affiliates')") + len(".from('affiliates')")
    end = aud.chain_extent(src, first)
    failures = []
    if 'user_settings' in src[first:end]:
        failures.append('  chain from affiliates ran into the user_settings query')
    if ".eq('id', id)" not in src[first:end]:
        failures.append('  chain stopped before the end of its own statement')
    return 'chain_extent()', 2, failures


def test_clean_col():
    cases = [
        ('id',                    'id'),
        ('  name  ',              'name'),
        ('alias:real_column',     'real_column'),
        ('other_table(col)',      None),   # embedded resource, not our column
        ('',                      None),
    ]
    failures = []
    for raw, want in cases:
        got = aud.clean_col(raw)
        if got != want:
            failures.append('  clean_col(%r) got=%r want=%r' % (raw, got, want))
    return 'clean_col()', len(cases), failures


SCHEMA = {'pages': {'id', 'user_id', 'title', 'body', 'slug', 'tags'}}

# (name, code, columns it must report). A "+" means "required, and never set".
SAVE_CASES = [
    ('inline object',            "db.from('pages').insert({ user_id: u, title: t, nope: 1 })", ['nope']),
    # Dec 24, 2026: the Link in Bio page saved exactly like this, with a column
    # the table does not have, and the script reported nothing for months.
    ('a variable',               "const payload = {\n user_id: u, title: t, nope: 1 }\nawait db.from('pages').insert(payload)", ['nope']),
    ('a typed variable',         "const up: { title?: string; body: string } = { body: b }\nup.nope = 1\nawait db.from('pages').update(up).eq('id', id)", ['nope']),
    ('filled in later',          "let up: Record<string, unknown>\nif (a) {\n up = { title: t }\n} else {\n up = { nope: 1 }\n}\nawait db.from('pages').update(up)", ['nope']),
    ('an array of rows',         "db.from('pages').insert([{ user_id: u, title: t, nope: 1 }])", ['nope']),
    ('rows from a map',          "db.from('pages').insert(xs.map(x => ({ user_id: u, title: x, nope: 1 })))", ['nope']),
    ('rows from a map body',     "const rows = xs.filter(x => x.ok).map(x => {\n const t = f(x)\n return { user_id: u, title: t, nope: 1 }\n})\nawait db.from('pages').insert(rows)", ['nope']),
    ('a spread variable',        "const base = { user_id: u, title: t }\nawait db.from('pages').insert({ ...base, nope: 1 })", ['nope']),
    ('a conditional spread',     "db.from('pages').insert({ user_id: u, title: t, ...(x ? { nope: 1 } : {}) })", ['nope']),
    ('shorthand keys',           "db.from('pages').insert({ user_id, title, nope })", ['nope']),
    ('a comment above a key',    "db.from('pages').insert({\n user_id: u,\n // it's the page's name\n title: t,\n})", []),
    ('a required column left out', "db.from('pages').insert({ user_id: u })", ['+title']),
    ('an update may leave it out', "db.from('pages').update({ body: b })", []),
    ('nested keys are not columns', "db.from('pages').insert({ user_id: u, title: t, tags: { nope: 1 } })", []),
    ('a ternary value',          "db.from('pages').insert({ user_id: u, title: x ? null : t })", []),
]


def test_saves():
    import tempfile
    aud.REQUIRED.clear()
    aud.REQUIRED['pages'] = {'user_id', 'title'}
    failures = []
    for name, src, want in SAVE_CASES:
        fd, path = tempfile.mkstemp(suffix='.ts')
        with os.fdopen(fd, 'w', encoding='utf-8') as fh:
            fh.write(src + '\n')
        found, unread = [], []
        aud.scan_file(path, 'x.ts', SCHEMA, found, {}, unread)
        os.unlink(path)
        got = sorted(set(f[3] for f in found))
        if got != want or unread:
            failures.append('  %-28s got=%s want=%s unread=%s' % (name, got, want, unread))
    # What it cannot follow is listed, never passed over in silence, and never
    # guessed about: the part it can read is still checked.
    for src, want in [("await db.from('pages').insert(buildRow(x))", []),
                      ("const { row } = clean(x)\nawait db.from('pages').insert({ user_id: u, ...row, nope: 1 })", ['nope'])]:
        fd, path = tempfile.mkstemp(suffix='.ts')
        with os.fdopen(fd, 'w', encoding='utf-8') as fh:
            fh.write(src + '\n')
        found, unread = [], []
        aud.scan_file(path, 'x.ts', SCHEMA, found, {}, unread)
        os.unlink(path)
        if len(unread) != 1 or [f[3] for f in found] != want:
            failures.append('  not listed as unread, or guessed about: %r got=%s unread=%s' % (src, found, unread))
    return 'saves', len(SAVE_CASES) + 2, failures


def main():
    total = passed = 0
    all_failures = []
    for fn in (test_balanced, test_chain_extent_stops_at_statement_end, test_clean_col, test_saves):
        name, count, failures = fn()
        total += count
        passed += count - len(failures)
        status = 'ok' if not failures else 'FAIL'
        print('%-18s %-5s %d/%d' % (name, status, count - len(failures), count))
        all_failures.extend(failures)

    print()
    if all_failures:
        print('\n'.join(all_failures))
        print('\n%d/%d failed' % (len(all_failures), total))
        return 1
    print('all %d assertions pass' % total)
    return 0


if __name__ == '__main__':
    sys.exit(main())
