#!/usr/bin/env node
/**
 * Loses a whole database and gets it back, with Supabase's own software: their
 * Postgres, their API and their sign-in service, started empty. Everything in it is
 * made up. GitHub runs this when the backup changes (.github/workflows/backup-restore.yml).
 *
 *   node scripts/check-restore.mjs      needs Docker, psql and the supabase command
 *
 * It follows docs/BACKUPS.md, "Getting everything back", step by step. The proof is
 * that the new database then describes itself exactly as the lost one did, holds the
 * same rows, and still keeps one person out of another's.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const here = dirname(fileURLToPath(import.meta.url)), work = mkdtempSync(join(tmpdir(), 'lost-'))
const NOT_NEEDED = 'realtime,imgproxy,mailpit,postgres-meta,studio,edge-runtime,logflare,vector,supavisor'
const supabase = (...args) => execFileSync('supabase', args, { cwd: work, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 26 })

/** One thing of every kind the backup says it can bring back. */
const MADE_UP = String.raw`
CREATE EXTENSION IF NOT EXISTS citext WITH SCHEMA extensions;
CREATE TYPE public.mood AS ENUM ('fine', 'it''s complicated');
CREATE SEQUENCE public.ticket_no START 1000 INCREMENT 5;
CREATE TABLE public.profiles (id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE, credits integer NOT NULL DEFAULT 50 CHECK (credits >= 0));
CREATE TABLE public.workspaces (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, name text NOT NULL, pinned bigint, made timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.posts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, workspace uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE, words text NOT NULL,
  shout text GENERATED ALWAYS AS (upper(words)) STORED, feeling public.mood DEFAULT 'fine', address extensions.citext, tags text[] DEFAULT '{}', extra jsonb DEFAULT '{}'::jsonb,
  cost numeric(30,20), big bigint, day date DEFAULT CURRENT_DATE, at timestamptz DEFAULT (now() + '7 days'::interval), ticket integer DEFAULT nextval('public.ticket_no'), "Odd, ""name""" varchar(8), secret text);
ALTER TABLE public.workspaces ADD CONSTRAINT pinned_post FOREIGN KEY (pinned) REFERENCES public.posts(id) DEFERRABLE INITIALLY DEFERRED;
CREATE UNIQUE INDEX one_odd ON public.posts (lower("Odd, ""name""")) WHERE "Odd, ""name""" IS NOT NULL;
CREATE INDEX posts_words ON public.posts USING gin (to_tsvector('english', words));
CREATE TABLE public."Old Things" (a text, b text, n smallint UNIQUE, PRIMARY KEY (a, b));
CREATE TABLE public.visits (who text, made timestamptz DEFAULT now());

CREATE FUNCTION public.new_person() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ BEGIN INSERT INTO public.profiles (id) VALUES (NEW.id) ON CONFLICT DO NOTHING; RETURN NEW; END $$;
CREATE TRIGGER on_new_person AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.new_person();
CREATE FUNCTION public.mine(ws uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$ SELECT EXISTS (SELECT 1 FROM public.workspaces w WHERE w.id = ws AND w.owner = auth.uid()) $$;
REVOKE ALL ON FUNCTION public.mine(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mine(uuid) TO authenticated;
CREATE FUNCTION public.latest(n integer DEFAULT 5) RETURNS SETOF public.posts LANGUAGE sql STABLE AS $$ SELECT * FROM public.posts ORDER BY id DESC LIMIT n $$;
CREATE FUNCTION public.touch() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.at := now(); RETURN NEW; END $$;
CREATE TRIGGER touched BEFORE UPDATE ON public.posts FOR EACH ROW WHEN (OLD.words IS DISTINCT FROM NEW.words) EXECUTE FUNCTION public.touch();
CREATE TRIGGER resting BEFORE DELETE ON public.posts FOR EACH ROW EXECUTE FUNCTION public.touch();
ALTER TABLE public.posts DISABLE TRIGGER resting;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts FORCE ROW LEVEL SECURITY;
CREATE POLICY own ON public.workspaces FOR ALL TO authenticated USING (owner = auth.uid()) WITH CHECK (owner = auth.uid());
CREATE POLICY "own posts" ON public.posts TO authenticated USING (public.mine(workspace));
CREATE POLICY "not the hidden ones" ON public.posts AS RESTRICTIVE FOR SELECT TO authenticated USING (words <> 'hidden');
REVOKE ALL ON public.posts FROM anon, authenticated;
GRANT SELECT (id, workspace, words, feeling), UPDATE (words) ON public.posts TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
CREATE VIEW public.loud WITH (security_invoker = true) AS SELECT id, shout FROM public.posts;
CREATE VIEW public.how_loud AS SELECT count(*) AS n FROM public.loud;
CREATE MATERIALIZED VIEW public.by_feeling AS SELECT feeling, count(*) AS n FROM public.posts GROUP BY feeling;
ALTER PUBLICATION supabase_realtime ADD TABLE public.posts;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('media', 'media', true, 1000, '{image/png,video/mp4}'), ('tax', 'tax', false, NULL, NULL);
CREATE POLICY "own files" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'media' AND (storage.foldername(name))[1] = auth.uid()::text);

INSERT INTO public.workspaces (owner, name) SELECT id, coalesce(email, phone) || ' "quoted" \ and' || chr(10) || 'two lines' FROM auth.users;
INSERT INTO public.posts (workspace, words, feeling, address, tags, extra, cost, big, "Odd, ""name""", secret)
  SELECT w.id, 'post ' || n || ' ' || chr(8232) || ' ' || chr(129418) || ' é — "', CASE n % 2 WHEN 0 THEN 'it''s complicated'::public.mood END, 'Someone@Example.com', ARRAY['a', NULL, 'b,c'], jsonb_build_object('n', n, 'deep', jsonb_build_array(NULL, 1.50, 'x')), 0.12345678901234567890 + n, 9007199254740993 + n, 'o' || w.rank || '-' || n, 's'
  FROM (SELECT id, row_number() OVER (ORDER BY id) AS rank FROM public.workspaces) w, generate_series(1, 700) n;
INSERT INTO public.posts (workspace, words, at) SELECT id, 'hidden', 'infinity' FROM public.workspaces;
DELETE FROM public.posts WHERE id % 97 = 0;
UPDATE public.workspaces w SET pinned = (SELECT max(id) FROM public.posts p WHERE p.workspace = w.id);
INSERT INTO public."Old Things" SELECT 'a "' || n / 1100, 'b' || n, n FROM generate_series(1, 2300) n;
INSERT INTO public.visits SELECT 'v' || n % 7, '2026-01-01'::timestamptz + n * '1 second 1 microsecond'::interval FROM generate_series(1, 1500) n;
REFRESH MATERIALIZED VIEW public.by_feeling;
`

function start() {
  supabase('start', '-x', NOT_NEEDED)
  const said = Object.fromEntries([...supabase('status', '-o', 'env').matchAll(/^(\w+)="?([^"\r\n]*)"?$/gm)].map(m => [m[1], m[2]]))
  const found = { url: said.API_URL, sql: said.DB_URL, service: said.SERVICE_ROLE_KEY ?? said.SECRET_KEY, anon: said.ANON_KEY ?? said.PUBLISHABLE_KEY }
  assert.ok(Object.values(found).every(Boolean), `supabase status answers with other names now: ${Object.keys(said).join(', ')}`)
  return found
}
const sql = (db, text) => execFileSync('psql', [db.sql, '-v', 'ON_ERROR_STOP=1', '-qAt', '-f', '-'], { input: text, encoding: 'utf8', maxBuffer: 1 << 26 }).trim()
async function api(db, path, { key = db.service, token = key, body, method = body ? 'POST' : 'GET' } = {}) {
  const res = await fetch(db.url + path, { method, headers: { apikey: key, authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body) })
  return { status: res.status, body: await res.json().catch(() => null) }
}
const person = async (db, body) => { const r = await api(db, '/auth/v1/admin/users', { body }); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body.id }
const definitions = db => JSON.parse(sql(db, 'SELECT public.backup_definitions();'))
/** The API reads the database again a moment after it changes, so this waits for the last thing that was made. */
async function seen(db, what) {
  // The first call after a restart can still go down the old connection.
  for (let i = 0; i < 60; i++) { if ((await api(db, `/rest/v1/${what}?limit=1`).catch(() => ({}))).status === 200) return; await new Promise(r => setTimeout(r, 500)) }
  throw new Error(`The API never saw ${what}.`)
}
const step = text => console.log(`\n── ${text}`)

supabase('init')
step('A database with a bit of everything in it')
let db = start()
const ana = await person(db, { email: 'ana@example.com', password: 'made-up-Password-1', email_confirm: true, user_metadata: { name: "Ana O'Neil" } })
const ben = await person(db, { email: 'ben@example.com', email_confirm: false, app_metadata: { provider: 'google', providers: ['google'] } })
await person(db, { phone: '15555550100', phone_confirm: true })
sql(db, MADE_UP + readFileSync(join(here, '../supabase/backup_definitions_dec2026.sql'), 'utf8') + `\nUPDATE auth.users SET created_at = '2026-01-02T03:04:05Z' WHERE id = '${ana}';`)
await seen(db, 'rpc/backup_definitions')

const folder = join(work, 'backups'), key = join(work, 'the.key')
const backup = (...args) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, [join(here, 'backup-database.mjs'), ...args], { encoding: 'utf8', env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: db.url, SUPABASE_SERVICE_ROLE_KEY: db.service, BACKUP_FOLDER: folder, BACKUP_KEY: key } })
  console.log(`${stdout}${stderr}`.trim())
  return { status, said: stdout + stderr }
}
const made = backup()
assert.equal(made.status, 0); assert.match(made.said, /5 tables, 3 accounts, 5888 rows/); assert.doesNotMatch(made.said, /not in it/i)
const file = join(folder, readdirSync(folder).find(f => f.endsWith('.backup')))
const everyPost = () => sql(db, `SELECT md5(string_agg(p::text, '|' ORDER BY id)) FROM public.posts p`)
const before = definitions(db), posts = everyPost()
assert.deepEqual(before.left_out, [])

step('All of it lost, and an empty one in its place')
supabase('stop', '--no-backup')
db = start()
assert.equal(sql(db, `SELECT (SELECT count(*) FROM pg_class WHERE relnamespace = 'public'::regnamespace) + (SELECT count(*) FROM auth.users) + (SELECT count(*) FROM storage.buckets);`), '0', 'it starts with nothing in it')

step('Getting it back')
const build = join(work, 'build')
assert.equal(backup('--sql', file, build).status, 0)
sql(db, readFileSync(join(build, '1-before.sql'), 'utf8'))
await seen(db, 'posts')
assert.match(backup('--fill', file).said, /Nothing was changed/)
assert.equal(backup('--fill', file, '--yes').status, 0)
sql(db, readFileSync(join(build, '2-after.sql'), 'utf8'))
await seen(db, 'rpc/backup_definitions')
assert.equal(backup('--compare', file).status, 0)

step('Is it the same database?')
const after = definitions(db)
for (const part of Object.keys(before)) assert.deepEqual(after[part], before[part], part)
assert.equal(everyPost(), posts, 'every post, down to the last digit')
console.log(`${before.before.length + before.after.length} definitions are word for word the same: tables, functions, links, indexes, triggers, rules and rights.`)

// Passwords don't come back, so Ana sets a new one, as "Forgot password" would have her do.
assert.notEqual((await api(db, '/auth/v1/token?grant_type=password', { key: db.anon, body: { email: 'ana@example.com', password: 'made-up-Password-1' } })).status, 200)
assert.equal((await api(db, `/auth/v1/admin/users/${ana}`, { method: 'PUT', body: { password: 'made-up-Password-2' } })).status, 200)
const { body: session } = await api(db, '/auth/v1/token?grant_type=password', { key: db.anon, body: { email: 'ana@example.com', password: 'made-up-Password-2' } })
assert.equal(session.user.id, ana, 'the same account as before'); assert.match(session.user.created_at, /^2026-01-02T03:04:05/); assert.equal(session.user.user_metadata.name, "Ana O'Neil")
const asAna = path => api(db, path, { key: db.anon, token: session.access_token })
const seenByAna = (await asAna('/rest/v1/posts?select=id,workspace,words')).body
assert.ok(seenByAna.length > 600 && new Set(seenByAna.map(p => p.workspace)).size === 1 && seenByAna.every(p => p.words !== 'hidden'), 'only their own posts, and not the hidden one')
assert.equal((await asAna('/rest/v1/posts?select=secret')).status, 403, 'a column they may not read')
assert.notEqual((await api(db, '/rest/v1/posts?select=id', { key: db.anon })).status, 200, 'a stranger reads nothing')
console.log(`Ana signs in with a new password and sees ${seenByAna.length} posts, all their own.`)

// And it works as a database again: new rows get new numbers, and a new account gets its profile.
const [last] = sql(db, 'SELECT max(id) FROM public.posts;').split('\n').map(Number)
assert.ok(Number(sql(db, `INSERT INTO public.posts (workspace, words) SELECT id, 'new' FROM public.workspaces WHERE owner = '${ben}' RETURNING id;`)) > last)
const cy = await person(db, { email: 'cy@example.com', email_confirm: true })
assert.equal(sql(db, `SELECT credits FROM public.profiles WHERE id = '${cy}';`), '50')
console.log('\nLost and back again.')
