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
const file = 'supabase/config.jsonc'
// The file has comments, and commas after the last item, which JSON doesn't allow.
const without = (text, what) => text.replace(new RegExp(`("(?:[^"\\\\]|\\\\.)*")|${what}`, 'g'), (all, words) => words ?? '')
const s = JSON.parse(without(without(readFileSync(file, 'utf8'), '//[^\\n]*'), ',(?=\\s*[}\\]])'))
s.auth.site_url = 'https://socialmate.studio'
s.auth.additional_redirect_urls = ['https://socialmate.studio/**']
s.auth.email.enable_confirmations = true
s.auth.email.template = {
  confirmation: { subject: 'Confirm your email', content_path: './supabase/templates/confirmation.html' },
  recovery: { subject: 'Reset your password', content_path: './supabase/templates/recovery.html' },
}
s.auth.mfa.totp = { enroll_enabled: true, verify_enabled: true }
for (const name of Object.keys(s.auth.rate_limit)) s.auth.rate_limit[name] = 100000
s.auth.external.google = { enabled: true, client_id: 'pretend-google', secret: 'pretend' }
delete s.experimental
writeFileSync(file, JSON.stringify(s, null, 2))
JS
supabase start -x realtime,imgproxy,postgres-meta,studio,edge-runtime,logflare,vector,supavisor
eval "$(supabase status -o env --override-name db.url=DB --override-name auth.anon_key=ANON --override-name auth.service_role_key=SERVICE 2> /dev/null | grep -E '^(DB|ANON|SERVICE)=')"
[ -n "${DB:-}" ] && [ -n "${ANON:-}" ] && [ -n "${SERVICE:-}" ] || { supabase status -o env | sed 's/=.*/=/'; exit 1; }
cd "$repo"
psql "$DB" -q -v ON_ERROR_STOP=1 -f trial/whole/schema.sql -f trial/whole/rules.sql -f supabase/two_factor_dec2026.sql > /dev/null
psql "$DB" -q -v ON_ERROR_STOP=1 <<'SQL'
-- The real database makes these two rows itself, a few hundredths of a second after an account.
CREATE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name) VALUES (NEW.id, NEW.email, coalesce(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1))) ON CONFLICT DO NOTHING;
  INSERT INTO public.user_settings (user_id, referral_code) VALUES (NEW.id, substr(md5(NEW.id::text), 1, 8)) ON CONFLICT DO NOTHING;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
INSERT INTO public.blog_posts (slug, title, excerpt, content, category, author, published_at)
  SELECT 'made-up-' || n, 'Made-up post ' || n, 'What made-up post ' || n || ' is about, long enough to be a description.', E'## A heading\n\n' || repeat('Schedule a post once and it goes out everywhere. ', 60), 'Guides', 'SocialMate', now() - n * interval '1 day' FROM generate_series(1, 40) n;
NOTIFY pgrst, 'reload schema';
SQL
printf 'DB=%s\nANON=%s\nSERVICE=%s\n' "$DB" "$ANON" "$SERVICE" > base.env
echo "tables: $(psql "$DB" -qAt -c "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'"), access rules: $(psql "$DB" -qAt -c "SELECT count(*) FROM pg_policies WHERE schemaname = 'public'")"
