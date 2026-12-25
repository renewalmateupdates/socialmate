#!/usr/bin/env bash
# Supabase's own software on this machine, set up the way the real project is, with the shape of
# the real database and none of its rows. Leaves its address and keys in base.env.
set -euo pipefail
repo=$PWD
# Outside the project, whose own supabase folder the command would take for its home.
work=$(mktemp -d) && cd "$work" && supabase init > /dev/null
mkdir -p supabase/templates
page() { echo "<p><a id=\"ours\" href=\"https://socialmate.studio/auth/confirm?token_hash={{ .TokenHash }}&type=$1&redirect_to={{ .RedirectTo }}\">Go on</a></p><p><a id=\"theirs\" href=\"{{ .ConfirmationURL }}\">The other way</a></p>"; }
page email > supabase/templates/confirmation.html
page recovery > supabase/templates/recovery.html
node - <<'JS'
const { readFileSync, writeFileSync } = require('node:fs')
const file = 'supabase/config.toml'
let s = readFileSync(file, 'utf8')
const set = (find, to) => { if (!find.test(s)) throw new Error(`config.toml has no ${find}`); s = s.replace(find, to) }
set(/^site_url = .*$/m, 'site_url = "https://socialmate.studio"')
set(/^additional_redirect_urls = .*$/m, 'additional_redirect_urls = ["https://socialmate.studio/**"]')
set(/(\[auth\.email\][^[]*?enable_confirmations = )false/, '$1true')
set(/(\[auth\.mfa\.totp\][^[]*?enroll_enabled = )\w+/, '$1true')
set(/(\[auth\.mfa\.totp\][^[]*?verify_enabled = )\w+/, '$1true')
set(/\[auth\.rate_limit\][^[]*/, all => all.replace(/^(\w+ = )\d+/gm, '$1100000'))
s += `
[auth.email.template.confirmation]
subject = "Confirm your email"
content_path = "./supabase/templates/confirmation.html"

[auth.email.template.recovery]
subject = "Reset your password"
content_path = "./supabase/templates/recovery.html"

[auth.external.google]
enabled = true
client_id = "pretend-google"
secret = "pretend"
`
writeFileSync(file, s)
JS
supabase start -x realtime,imgproxy,postgres-meta,studio,edge-runtime,logflare,vector,supavisor
said() { supabase status -o env | sed -n "s/^$1=\"\{0,1\}\([^\"]*\)\"\{0,1\}\$/\1/p"; }
DB=$(said DB_URL); ANON=$(said ANON_KEY); SERVICE=$(said SERVICE_ROLE_KEY)
[ -n "$DB" ] && [ -n "$ANON" ] && [ -n "$SERVICE" ]
cd "$repo"
psql "$DB" -q -v ON_ERROR_STOP=1 -f trial/whole/schema.sql -f trial/whole/rules.sql -f supabase/two_factor_dec2026.sql > /dev/null
psql "$DB" -q -v ON_ERROR_STOP=1 <<'SQL'
INSERT INTO public.blog_posts (slug, title, excerpt, content, category, author, published_at)
  SELECT 'made-up-' || n, 'Made-up post ' || n, 'What made-up post ' || n || ' is about, long enough to be a description.', E'## A heading\n\n' || repeat('Schedule a post once and it goes out everywhere. ', 60), 'Guides', 'SocialMate', now() - n * interval '1 day' FROM generate_series(1, 40) n;
NOTIFY pgrst, 'reload schema';
SQL
printf 'DB=%s\nANON=%s\nSERVICE=%s\n' "$DB" "$ANON" "$SERVICE" > base.env
echo "tables: $(psql "$DB" -qAt -c "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'"), access rules: $(psql "$DB" -qAt -c "SELECT count(*) FROM pg_policies WHERE schemaname = 'public'")"
