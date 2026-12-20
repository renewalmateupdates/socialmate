# SocialMate — Claude Code Project Context

> Read automatically at the start of every session. Kept short on purpose: the
> dated session log that used to live here (March to November 2026) is in
> `docs/history/claude-log-2026.md`, verbatim. Open decisions are in `TODO.md`.
> How to run, build and test: `README.md`.

## Start here (local sessions)

Work happens in local sessions on Joshua's PC, in `C:\Users\jbost\socialmate`.
Cloud sessions were retired on Nov 5, 2026.

1. `git status` and `git pull` on `main` first. One branch and one PR per fix.
   Since Nov 25, 2026 Claude merges its own PRs once checks pass and the
   preview checks out; a feature it isn't sure about waits for Joshua.
2. `gh auth status`: pushes and PRs here need the `renewalmateupdates` account
   (`gh auth switch --hostname github.com --user renewalmateupdates`). HereNow
   needs `gilgameshenterprisellc-pixel`; the active one drifts between sessions.
3. Before pushing: `npx tsc --noEmit`, `npm test`, and `npm run build` for
   anything that renders or routes. Run the two Python audits before shipping
   database work (see "THE failure mode" below).
4. `.env.local` holds the real keys (gitignored); `.env.example` lists the names.
   Never print, commit or delete env files, `socialmate-release.jks` or the
   private files listed in `.git/info/exclude`. **This repo is public**: keep
   customer details and personal notes out of committed files.

---

## Who I Am

**Joshua Bostic** — Founder & CEO, Gilgamesh Enterprise LLC (Wyoming LLC).
Solo bootstrapped builder. Quit the Walmart deli job as of June 2026 — now doing tree cutting/service work (works with Ron, a tree service client he also built a demo website for). Building SocialMate nights and weekends.
Also building a portfolio of local business websites as a side service (conversion-focused, mobile-first, flat-fee).
Vision: Creator OS — the home base for any creator, streamer, business, or person who wants to build online.
Mission: Power to the people. Tear down gatekeeping walls. Build the door.

---

## Raid Ready Labs (Co-Founded Venture, Partnership with Butch Chiappinelli)

**Raid Ready Labs** (formerly Hearthforge; renamed July 9, 2026). 3D printing product company, co-founded with Butch Chiappinelli. Separate from Gilgamesh Enterprise LLC.
Co-founder: **Butch Chiappinelli** (handles CAD design and manufacturing; owns the printer, a Bambu Lab H2C).
Joshua handles the marketing, web, software and business side.
**Domain:** raidreadylabs.com (confirmed July 17, 2026; site code lives in `renewalmateupdates/hearthforge-web`). The old hearth-forge.com is retired and returns a 404, so never link it.

**Logo:** Confirmed July 17, 2026. A silver backpack with a rolled sleeping mat, centered on a black heraldic banner, flat monochrome stencil style. The old H+flame mark is retired.

**First product:** Modular desk rail system (the T-rail) for streamers and content creators.
- Horizontal rail clamps to back edge of a gaming desk
- Accessories clip on at adjustable positions: mic holder, camera mount, headphone hook, Stream Deck stand, cable management clips
- Design language: matte black, minimal, premium
- C-clamps integrated into the rail as one printed piece; end caps still in design as of June 2026
- **Oct 23, 2026:** Joshua has the first physical T-rail prototype from Butch. Better than expected, still room to refine.

**Business model:** Sell STL files digitally + ship physical prints + eventual file subscriptions.
**Entity:** No LLC yet. Will do joint LLC or DBA under Gilgamesh Enterprise LLC when revenue starts.
**Do NOT make:** Anything water-inclusive (cookie cutters, plant pots), because micro holes trap moisture and mold.
**Important:** Always describe Raid Ready Labs as a CO-FOUNDED PARTNERSHIP with Butch, never as Joshua's solo venture. Misrepresenting this would be misleading to Butch. Don't state the equity split publicly.

---

## The Sacred Shelves (separate project)

Renamed from Freely Scripture on Dec 8, 2026. A scripture library: the Bible, Catholic Bible,
Tanakh, Quran (Arabic + English), Bhagavad Gita, Dhammapada, Tao Te Ching, Analects and Book of
Mormon, all public domain, offline, no ads. **Live at sacredshelves.com** (bought and live Dec 17,
2026). Every book and every free feature stays free; a free account adds sync, study tools and
offline downloads. **Sacred Shelves Plus** ($4.99 a month or $39.99 a year, web only) pays for
Ask Shelby, the AI study buddy (60 answers a day, 5 free), and "Explain" on any verse. Code in
`renewalmateupdates/freelybible` (README and COSTS.md hold the details; the repo name and storage
keys keep the old name on purpose). Daily verse posts run from its client workspace in
socialmatehq. Not part of SocialMate: never put SocialMate code or claims in it, or the reverse.

---

## HereNow (separate project)

The IRL presence app ("check in, see who's here, We Met unlocks DMs"), built with
Jacob. Code in `gilgameshenterprisellc-pixel/herenow`, which has its own CLAUDE.md;
read that, not this file, for HereNow work. Expo SDK 54, Supabase + PostGIS, iOS
builds through Codemagic, live on the App Store since Oct 16, 2026.

- **Pilot week (Nov 2026): about nine venues set up during the week.** Monster
  was not confirmed as a sponsor. #311 (sponsor numbers) and #312 (geofencing,
  venue and org fixes) are merged and their SQL ran Nov 4.
- **Late Nov 4: hardening sweep merged (HereNow #314) and its SQL ran**
  (`supabase/pilot_hardening_nov2026.sql`, 3:51 PM): private check-ins were
  readable by any account, a We Met sender could confirm their own request,
  owners could move their fence, the venue dashboard only counted people in the
  room at that moment, and the exit ring now follows the building outline.
  Next is the 1.0.4 build (Codemagic, TestFlight device checks, App Review).
  HereNow's CLAUDE.md "Current state and pick-up list" is the list.
- **Pushing needs the `gilgameshenterprisellc-pixel` account.** The clone is
  `C:\Users\jbost\herenow`. `gh auth switch --hostname github.com --user
  gilgameshenterprisellc-pixel` to push there, then back to `renewalmateupdates`
  for this repo. Supabase stays on the Free plan for now.
- Never put SocialMate code or claims in it, or the reverse.

---

## What SocialMate Is

A multi-platform social media scheduler and AI-powered Creator OS.
Live at: **socialmate.studio**
Soft launched: March 26, 2026. Official Product Hunt launch: April 1, 2026. 100% bootstrapped.
GitHub: github.com/renewalmateupdates/socialmate

**The pitch:** What competitors charge $99/month for, we give for $8 — or free.

---

## Tech Stack

| Layer | Tech |
|---|---|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript |
| UI | React 19 + Tailwind CSS v4 |
| Database | Supabase (PostgreSQL + RLS) |
| Auth | Supabase Auth |
| Background jobs | Inngest (scheduled post delivery) |
| Payments | Stripe (subscriptions + webhooks) |
| AI | Google Gemini API |
| Deployment | Vercel (auto-deploy from GitHub) |
| Analytics | Vercel Analytics |

---

## Known TypeScript / Next.js 15 Gotchas

These have burned us before — always apply:

- **Route params must be Promise**: `{ params }: { params: Promise<{ id: string }> }` and `const { id } = await params`
- **No spread on iterators**: Use `Array.from(set)` not `[...set]` — TypeScript downlevel compat issue
- **Map.values() spread**: Use `Array.from(new Map(...).values())` not `[...new Map(...).values()]`
- **Stripe SDK v20**: `PromotionCodeCreateParams` uses `promotion: { type: 'coupon', coupon: id }` not top-level `coupon: id`
- **Supabase client in API routes**: Use inline `createServerClient` from `@supabase/ssr` with cookie handlers — `@/lib/supabase/server` does NOT exist in this codebase
- **Who is calling**: `const { data: { user } } = await getSignedInUser(supabase)` (`lib/mfa.ts`), never `supabase.auth.getUser()` on the server: an account with two-factor on is not signed in until the code is entered. `scripts/test-two-factor.mjs` fails on a bare call
- **Login redirect param**: Login page reads `?redirect=` not `?next=` — always use `router.push('/login?redirect=/path')`

---

## Platforms

**Live now:** Bluesky, Discord, Telegram, Mastodon, X/Twitter (pay-per-use, $0.01/tweet), TikTok (Production API approved May 17, 2026; Direct Post audit approved Oct 23, 2026, so videos post publicly), LinkedIn (OAuth live May 21, 2026 — personal profile, `w_member_social` scope), YouTube video uploads (Google approved the OAuth verification and it opened to everyone Dec 4, 2026; every plan, Free included). Eight live, seven free (all but X).
**Built, not open to users yet (Nov 17, 2026, PRs #805 to #807):** Instagram, Facebook Pages and Threads (waiting on Meta App Review). Only the admin and the reviewer logins in `META_REVIEWER_EMAILS` can connect them until `META_CONNECT_OPEN` is set; steps in `META_SETUP.md`. Not a public claim yet.
**Not available:** Pinterest (built, application declined), Reddit (application declined; no connect or publish code exists)
**Roadmap ideas:** Tumblr, Pixelfed, LinkedIn Company Pages

---

## Pricing & Plans

**Repriced August 12, 2026** (PRs #555–#557). Pro $5 → $8, Agency $20 → $29,
annual moved to two months free, free post cap 100 → 250. Done with **zero active
subscribers**, so there was no grandfathering, no migration and no angry emails.
That window closes permanently the day someone subscribes.

| Plan | Price | Posts/mo | Credits/mo | Seats | Client Workspaces | Accounts per platform |
|---|---|---|---|---|---|---|
| Free | $0 | 250 | 50 | 2 | 0 | 1 |
| Pro | $8/mo | 1,000 | 500 | 5 | 1 | 5 |
| Agency | $29/mo | 5,000 | 2,000 | 15 | 5 | 10 |
| Pro Annual | $80/yr | 1,000 | 500 | 5 | 1 | 5 |
| Agency Annual | $290/yr | 5,000 | 2,000 | 15 | 5 | 10 |
| Enterprise | custom | — | — | unlimited | — | — |

**These numbers are the source of truth.** `lib/post-limits.ts` and
`app/pricing/page.tsx` must agree with them and with each other. Claims that
drifted from this table have caused two separate corrections (PR #522, PR #556).

**Never say "unlimited"** about posts, seats or connected accounts. Every tier is
capped, the caps are above, and four blog posts had to be corrected in August for
claiming otherwise. Enterprise seats are the single exception.

**Add-ons:**
- One-month Pro pass (Dec 18, 2026): $8 once, 30 days of Pro, no renewal
  (`lib/pro-pass.ts`). It is a Pro Monthly subscription marked
  `metadata.pass = month`; `/api/stripe/pass-confirm` (dashboard) and the
  daily `end-pro-pass-renewals` job turn renewal off. The webhook is
  unchanged: Pro ends on `customer.subscription.deleted`. Not for accounts
  already on a paid plan; no codes.
- White Label Basic: $20/mo (custom logo/colors/branding)
- White Label Pro: $40/mo (everything + custom domain)
- Credit packs: $1.99 (100cr) / $4.99 (300cr) / $9.99 (750cr) / $19.99 (2,000cr)
- AI Video Editor (Dec 10, 2026): $5/mo add-on on any plan, 40 AI edits a
  month; top-up 20 edits for $1.99, one-time, never expire. `lib/video-edit.ts`
  holds the numbers (Stripe `price_data`, no Price IDs). Stripe is the record:
  the server searches subscriptions and payment intents by metadata
  (`type`, `user_id`), so the webhook does nothing for it (checked: no plan
  price, so every webhook branch returns early). Each analysis is a
  `usage_events` row `video_edit` with `metadata.source` month or pack.
  Gemini reads the video through its File API; both copies are deleted.
- TikTok pack: 20 scheduled TikTok videos for $1.99, one-time, stacks, never
  expires (Nov 28, 2026). `lib/tiktok-pack.ts` holds the size and price; there
  is no Stripe Price, because `/api/tiktok/pack` builds it with `price_data`.

**Affiliate/Partner structure:**
- 30% recurring on all subscription payments (Pro, Agency, promos, white label)
- Milestone: 100+ active recurring payments → jumps to 40% forever
- Flat 10% on Starter + Popular credit packs
- Flat 15% on Pro + Max credit packs

**X/Twitter quota enforcement:**
- Free: 0 tweets/month (X charges $0.01/tweet) | Pro: 150/month | Agency: 400/month. A Free account posts to X only with X Booster posts (Dec 4, 2026; `lib/x-posting.ts`)
- X Booster add-on (one-time purchase, stacks, rolls over): Spark 50/$1.99 · Boost 120/$4.99 · Surge 250/$9.99 · Storm 500/$19.99
- Tracked by counting published posts with `platforms @> ['twitter']` this calendar month

**YouTube uploads (our limits, not YouTube's):**
- 3 a day and 30 a month per account owner, every plan (`lib/youtube-limits.ts`),
  counted as `youtube_upload` rows in `usage_events`. Google gives the whole app
  100 uploads a day, which resets at midnight Pacific.
- Video only (MP4 or MOV, up to 50 MB). A vertical or square video of up to 3
  minutes is a Short.

**TikTok quota (free API — no per-post charge):**
- Free: 20 videos/month | Pro: 60/month | Agency: 200/month (`PLAN_TIKTOK_VIDEOS`)
- **TikTok is never a Pro feature** (Joshua, Nov 28, 2026). Post now and Send
  to drafts are never refused at the monthly number (they cost nothing); only
  scheduling stops there. Past it, a TikTok pack (above) adds scheduled
  videos. The month is used first, then the pack; a video that took a pack
  video is marked `tiktok_posts.used_pack_video` and gets it back if it is
  cancelled or refused.
- Uses PULL_FROM_URL — TikTok pulls video from Supabase storage. Cost: only egress (~$0.09/GB)
- Production API approved May 17, 2026. Connect button live on /accounts. Video Studio (TikTok Studio until Dec 15) live at /tiktok/studio; it also posts the same video to YouTube Shorts. Sandbox banner removed.
- Content sharing audit (Direct Post) approved Oct 23, 2026: videos post to public profiles with the privacy the creator picks. Verified with a public post that day.

**Platform philosophy:** Open social (Bluesky, Mastodon, Discord, Telegram, TikTok, YouTube) = free. Gatekept social (X/Twitter charges $0.01/tweet) = Pro+, or a paid X Booster pack.

---

## Key Infrastructure Decisions

- **Infrastructure sustainability is always a priority** — Joshua is ballin on a budget. Every new feature needs quota gating or a clear cost model.
- **Credits system:** Three pools — monthly (resets), earned (referrals/milestones), purchased (never expire). Consumed in that order.
- **Publish-first architecture:** Post status is set atomically to prevent race conditions.
- **Idempotency guards** on all scheduled jobs — nothing fires twice.
- **RLS on all tables** — users only access their own data.
- **Feature flags table** in Supabase — admin-only write, for kill switches.
- **Inngest cron `'0 6 * * *'`** — evergreen recycling runs daily.
- **Enki's Inngest jobs are not registered** (wound down Oct 2026; see the note in `app/api/inngest/route.ts`). Don't re-register them in SocialMate.
- If a feature could have API costs, gate it like AI credits. Build for free-tier sustainability first.

---

## Commands

| Task | Command |
|---|---|
| Install | `npm install` |
| Dev server | `npm run dev` (http://localhost:3000) |
| Production build | `npm run build` |
| Lint | `npm run lint` (must report 0 errors; the ~680 warnings are a backlog to shrink as files are touched) |
| Type check | `npx tsc --noEmit` |
| Script tests | `npm test` (runs every `scripts/test-*.mjs`, no network); `python scripts/test-audit-schema-drift.py` for the audit script |
| Schema drift audit | `python scripts/audit-schema-drift.py` (needs production read keys in `.env.local`) |
| Upsert target audit | `python scripts/audit-dead-features.py` |
| Realtime audit | `node scripts/audit-realtime.mjs` (probes with the public key, as the browser does; exits 1 when a table the code listens to isn't served) |
| Blog reader check | `node scripts/check-blog-render.mjs` (read-only, needs the service-role key in `.env.local`; reads every `blog_posts` row through the post page's two readers and exits 1 on a row that would still show markup or lose a word. Run it after inserting blog rows, before anyone visits the page) |
| Logged-out site crawl | `node scripts/crawl-site.mjs` (read-only, GET only, five at a time, 2 to 3 minutes for the sitemap's ~900 URLs). Reads each page the way a visitor and a search engine do: title, canonical, noindex, meta description length, `<h1>` count, visible text for markup showing through (`**`, `###`, `[x](/y)`, escaped tags, `{{ }}`, retired prices), then what a search engine and a link preview read: every JSON-LD block parses, an Article has its headline, description and an ISO date that is a real day, a FAQPage has its questions and answers, `og:image` and `twitter:image` are there and each distinct image answers 200 as an image, and a page's X card, link preview and `og:url` belong to the page and not to the home page. Exits 1 when a sitemap URL doesn't answer 200; the rest is a list to read. `--base http://localhost:3000` crawls a local `npm start`, `--json file` keeps the records, `--limit n` stops early. Run it after anything that changes what many pages print (the blog, `/for`, `/vs`, pricing copy) and before calling a content source checked |
| Site claims check | `npm run verify:content` (about 5 s, no network; `npm test` runs it and fails on any open finding or stale allow entry). Fix the copy, or add an entry with its reason to `scripts/verify-content-allow.json`. `-- --db` also reads `blog_posts` |
| Submit URLs to IndexNow | `node scripts/indexnow-submit.mjs` |
| Redraw the share image | `node scripts/make-og-image.mjs` (after any price, free-cap or platform change; `npm test` fails until it's run) |

Deploys: Vercel builds every push to `main` (production) and every branch (preview).
Environment variables live in Vercel and in your local `.env.local`, which is
gitignored. Never commit or print them.

## Where things live

- `app/` pages and API routes (App Router). `components/`, `contexts/`, `hooks/`, `lib/` shared code.
- `supabase/` SQL migrations and one-off SQL; `scripts/` audits, tests and migration helpers.
- `messages/` the nine locale files (any new key goes in all nine in the same commit).
- `android/` + `capacitor.config.json` the Google Play wrapper; `browser-extension/` the Chrome extension.
- `docs/` setup guides and design notes; `docs/sql/` hand-run SQL notes; `docs/marketing/` launch and content drafts; `docs/history/` the session log.

## Known Issues / Bugs (fix these when touched)

### THE failure mode of this codebase — read this before writing a query

**A query naming a column the table does not have returns an error and null
data, not empty data.** Every caller that writes `const { data } = await ...`
throws the error away, so the feature just quietly does nothing. Forever.

The August 12–13 sweep found **nine separate instances**, each of which had
silently disabled a shipped, advertised feature — some since launch. It is by a
wide margin the most expensive bug class in this project, and it is invisible
without deliberately looking.

Rules that follow from it:

- `scripts/audit-schema-drift.py` compares every column named in the code against
  the live schema. **Run it before shipping anything that touches the DB.** It is
  depth-aware (nested jsonb keys are not columns), knows about ternaries, and as
  of Aug 30 also reports **missing tables** — it used to skip any table it could
  not resolve, which is how four features with no backing table hid for months.
  `scripts/test-audit-schema-drift.py` covers its text scanning; run it if you
  touch the script.
- `scripts/audit-dead-features.py` catches the half that only fails at runtime.
  It probes every `onConflict` target against the live database, because Postgres
  raises `42P10` unless a unique index covers exactly those columns — an upsert
  with no matching index fails for every user, forever, and is invisible until
  someone performs that exact action. Zero-write by construction.
- **One fact, one place.** Three separate bugs in three days came from the same
  shape: the same fact stored in two tables, one written and the other read.
  `affiliates.status` vs `affiliate_profiles.status` (PR #573),
  `user_settings.plan` vs `workspaces.plan` (PR #579, cost the first paying
  customer their whole first hour), `team_members` vs `workspace_members`
  (PR #581). Before adding a column that duplicates state, don't. Read the plan
  through `resolveWorkspacePlan()` in `lib/plan.ts`, never off either table.
- Never discard a Supabase error. Destructure `{ data, error }` and at minimum
  `console.warn` it. Fire-and-forget writes still log — see `lib/usage.ts`.
- Prefer `select('*')` when you do not control the schema. The May calendar
  outage was an explicit column list naming a `tags` column that did not exist.
- `.maybeSingle()` for optional lookups. `.single()` errors on zero rows.
- Verify a new insert shape against production before shipping: post it with a
  deliberately fake `user_id`. `23503` (foreign key) means every column was
  accepted. `PGRST204` or `42703` means a phantom column. `23514` means a CHECK
  constraint rejected a value — that is a separate gate, and it is how the
  notifications table stayed empty even after its columns were right.

### Active — fix when touching the file

No open known bugs in code as of October 15, 2026. `audit-schema-drift.py` and
`audit-dead-features.py` were both re-run that evening, after #707–#714: no
phantom columns across 930 files, all 35 upsert targets indexed. (Also clean
that morning across 901 files, and after the #585–#595 sweep on August 30.)

**Resolved Oct 26 (PR #752):** the public address is `socialmatehq@gmail.com`,
held in `lib/contact.ts`. Never show an `@socialmate.studio` address; that domain
has no mailbox (its MX is Resend inbound and nothing forwards it).

**Both audits were clean on the morning of Aug 30 and five never-ran features
were found anyway.** The audits catch phantom columns and impossible upserts.
They cannot catch a function nothing calls (#594), a field that is out of API
scope (#585), a column the app writes but never reads (#595), or a reply-to
that was never set (#591). For that, walk the product.

**Run this SQL if `audit-dead-features.py` still reports 42P10:**
```sql
CREATE UNIQUE INDEX IF NOT EXISTS push_subscriptions_endpoint_key
  ON push_subscriptions (endpoint);
CREATE UNIQUE INDEX IF NOT EXISTS competitor_posts_competitor_url_key
  ON competitor_posts (competitor_id, post_url);
```

Previously tracked issues, all resolved:
- ✅ Dark mode spinners — `dark:border-amber-500` added to all 20 pages (PR #472, June 8)
- ✅ Streak counts scheduled posts — `api/streak` now includes `scheduled` status + uses `scheduled_at` (PR #471, June 8)
- ✅ Toast safe-area — `admin/white-label` and `hermes/campaigns/[id]` now use shared `<Toast>` component (PR #471, June 8)

## Admin Tools (built Apr 20, 2026)

- `GET /api/admin/rescue-scheduled` — shows count of posts stuck in 'scheduled' past their scheduled_at
- `POST /api/admin/rescue-scheduled` — force-publishes all stuck posts via `fromInngest:true`, force-fails any that still error so they don't stay stuck forever
- `GET /api/admin/post-diagnostics` — shows today's partial/failed posts with per-platform success/fail breakdown from `platform_post_ids`

Run rescue in browser console (must be logged in as socialmatehq@gmail.com):
```js
fetch('/api/admin/rescue-scheduled', {method:'POST'}).then(r=>r.json()).then(d=>console.log(JSON.stringify(d,null,2)))
```

---

## Rules learned the hard way

Collected verbatim from the "Rules that follow" in each dated entry of
`docs/history/claude-log-2026.md` (the entry title says where to read the story).

**From: August 23, 2026 — Funnel instrumentation, and the pricing the August sweep missed (PRs #567–#569)**

- **A funnel step that is not in `FUNNEL_EVENTS` is not recorded.** `/api/track`
  validates against the same list and logs a warning on anything else, so a typo
  fails loudly instead of writing a step nobody will query.
- **Never trust a "shipped" line in this file without grepping for it.** Two entries
  in this document were false today. That is the second time; the August sweep found
  nine.
- **Derived arithmetic moves with the number it was derived from.** "One-twentieth of
  the going rate", "$80/year = $4.58/month", `100 × $20 × 40%` — every one of these
  survived a price migration that updated the price beside it.

**From: August 28–30, 2026 — The first paying customer, and the week the audits grew teeth (PRs #573–#582)**

- **Verify a "shipped" feature by exercising it, not by reading the changelog.**
  Five separate never-ran discoveries in three days. Every one had the same cause:
  nobody had performed the action.
- **A guard with a blind spot is worse than no guard**, because it is trusted.
  `audit-schema-drift.py` silently skipped tables it could not resolve, and had two
  false positives from an apostrophe inside a `//` comment. Both fixed; it now has
  tests.

**From: August 30, 2026 — The day the onboarding turned out to save nothing (PRs #585–#595)**

- **A dead code path hides every bug downstream of it.** #595 was completely
  inert while `handleFinish` never ran; #594 made it live within the hour.
  Fixing a path that never executed does not just restore it, it activates
  everything behind it. Re-test after un-breaking something.
- **Walk the flow. Then query the database.** #592 fixed the starter-post insert
  correctly and the post still did not save, because the insert lived inside a
  function nothing called. Two full walkthroughs and a production query found
  what the diff could not.
- **Never quote an activation number that counts our own accounts.** Four of
  them exist. Use `lib/internal-accounts.ts`.

**From: September 9-10, 2026 — The posting pipeline had never been audited, and neither had the marketing copy describing it (PRs #632-#638)**

- **A tracking call placed before the code that can fail measures attempts, not outcomes.** If an analytics event fires at the top of a handler instead of after the thing it's counting actually succeeds, it will look like a real number and be worthless. Put funnel events at the API layer, after the write succeeds — not in the client handler, and not scattered across every button that can reach that handler.
- **Two implementations of the same action will drift, silently, forever.** `/api/posts/create`'s Post Now and `/api/posts/publish`'s direct path did the same thing for months with different side effects, and nothing ever compared them. If a feature can be triggered two ways, it should be one function called twice, not two functions that happen to agree today.
- **"Marked done" in this file means grep it, not trust it.** The August repricing sweep, the LinkedIn launch, and the never-say-unlimited rule were all previously logged as complete and all had live violations months later. A changelog entry is a claim about the day it was written, not a live guarantee — re-verify with the literal string before quoting a "done" line from this file to a customer or an AI crawler.
- **"Never say unlimited" doesn't require the word "unlimited."** "No post cap," "no caps," "no post limits ever" are the identical claim and just as wrong. Grep the meaning, not the token.

**From: September 10-11, 2026 — HERMES becomes a real paid feature, and the day the pricing page finally meant what it said (PRs #647-#652)**

- **A pricing-page number with no backing code is a promise nobody is keeping — and it's not an all-or-nothing failure.** HERMES's `sendsPerDay` and `campaigns` caps were real and enforced from day one; `prospectsPerMonth` and `discoverRunsPerMonth` sat right next to them as pure copy for months. Half-enforced reads as trustworthy, which makes it more dangerous than a page that's obviously all talk.
- **A quota shared across every customer needs a per-customer cap even when the vendor doesn't require one.** Nothing about Hunter.io's billing forces SocialMate to limit any single user — the vendor is happy to let one account burn the whole month's pool. The cap has to be imposed on this side, or one customer's usage becomes every other customer's outage.
- **Onboarding and signup carry a performance tax no other route does: they are structurally always cold.** A returning user's fifth trip to `/dashboard` benefits from a warm cache and previously-downloaded JS; nobody's fifth trip to `/signup` exists. Bundle-size and layout-shift fixes on these two specific pages are worth disproportionately more than the identical fix anywhere else in the app, because every single visitor experiences them cold.

**From: September 11-12, 2026 — Three more small drifts, and the media library's "zero rows since April" finally has a reason (PRs #658-#660)**

- this is the fourth time in this project's history a table read "zero rows ever" and the reason turned out to be a discarded error on the write path (`bio_pages` on Sept 11, `notifications` on Aug 13, plus the nine-feature August sweep). "Confirmed applied" in this file has only ever meant the migration ran — it has never once meant the write path was verified. Treat a "zero rows" finding as an active bug report, not a shrug.

**From: September 23, 2026 — TikTok real scheduling, then the first full Creator OS audit (PRs #661-680)**

- **Two competing implementations of the same duty will eventually both be wrong in different ways.** The scheduler race (#668) and the affiliate balance split (#673) were both "two things independently trying to be the one source of truth" — a second scheduler and a second balance column — and both had silently drifted from the real one. When two code paths do the same job, that is itself the bug, before either path's logic is even checked.
- **A feature's own UI copy is a claim, and claims go stale exactly like code does.** `/schedules`' "apply to SOMA projects" sat there as a promise with no backing code for months (#680) — nobody file-searched for the thing the button was supposed to do because the copy sounded finished. Read a feature's stated capability as a test to run, not a description to trust.
- **Read the vendor's docs before shipping money-movement code, not after.** #679 asserted from memory that `on_behalf_of` moves Stripe's fee to the connected account. It does not; the destination-charges page says the platform balance is debited for fees, refunds and chargebacks. The bug it targeted was real (a "0% cut" feature where SocialMate pays ~2.9% + 30 cents per payment, which is about 33% of a $1 tip) and invisible by construction, since nothing errors. The fix was wrong and merged anyway. Payment semantics get verified against the docs page, quoted in the PR, or they do not ship.

**From: September 24–26, 2026 — Turning user comments into fixes, and the week Discord turned out to be broken for everyone (PRs #681–#687)**

- **Never let a model decide anything the system already knows.** The date, the schedule and the price belong to code. The model writes the words.
- **A job that swallows its failures looks exactly like a job that had nothing to do.** Throw, so the run reports it. Three weeks of empty calendar had no signal.
- **A flow that is "already in the repo" but has never produced a production row has never been tested.** Before pointing users at it, check the external configuration (here: which Discord app, which redirect URIs, which token) and do one real end-to-end run. Same lesson as #679.
- **A secret pasted into chat is burned; rotate it.** Never ask for one. Client IDs are public and fine to share.
- **Keep Reddit replies to 2–4 sentences.** Detail goes in chat and in the feedback log, not the reply.

**From: October 14–15, 2026: The first outside publishers, and fixing what the data pointed at (PRs #695–#703)**

- **"Created in the last minute" is not "new account".** Email signups confirm minutes later. Use `isFirstSignIn()`.
- **Capture where a visit starts, not where the form is.** Almost nobody lands on `/signup`.
- **A response field has one type everywhere.** If the UI reads `upgrade` as copy, no route may send a boolean. Grep the consumers before changing a response shape.
- **Fuzz anything that rewrites user text.** The splitter's first sentence regex silently dropped whatever it could not match, and only random input showed it.
- **A `useCallback` with no dependencies freezes what it read on the first render.** Treat that lint warning as a bug report.

**From: October 15, 2026 (evening): the TikTok audit went back in, and what the first logged-out crawl found (PRs #704–#714)**

- **Never put a `loading.tsx` above a route that calls `notFound()`.** The stream starts with a 200 before the 404 is known.
- **Derive lists of what exists; never hand-maintain them.** 38 phantom posts came from one hand-kept slug list.
- **A lock against abuse must not lock out the person it protects.**
- **Blog posts are claims, and they drift faster than code.** The Sept 10 sweep fixed the site; this one still found Instagram claims and a free cap five times too low in the pages AI crawlers read most. Re-scan the blog after any pricing or platform change.
- **GitHub can report a false conflict when one PR moves a file another edits.** `git merge-tree` shows whether it is real; merging main into the branch clears it.

**From: October 16–22, 2026: partners, the HQ page, and posts that went out late or not at all (PRs #715–#736)**

- **Every path that makes a post scheduled queues a `post/scheduled` event.** The GitHub sweep is a 3 to 5 hour backstop, not a schedule. Don't fix lateness with a sub-hourly cron; the Inngest budget can't take it.
- **The same fact in two tables, again.** The partner program was two programs that never met. Check for a second table before trusting the first.

**From: October 23, 2026: TikTok approves public posting (PRs #737–#741)**

- **An approval email is not proof.** Make one real public post before telling 48 people it works.
- **When one request sends a value and another writes the row, both need it.** #738 was the disclosure reaching TikTok in init-upload and never reaching confirm-upload.
- **A database edit to a cached page isn't live until it's refreshed.** Edit, call `/api/admin/revalidate`, confirm with curl, then IndexNow.

**From: October 24–29, 2026: SOMA rebuilt, campaigns and go-live alerts, and pages for what people ask AI (PRs #742–#761)**

- **Find out what people ask AI, then give them a page that answers it.** The `/for/*` pages are where ChatGPT signups land. Add an audience as an entry in `lib/audiences.ts`, never as a new folder (a folder wins over the dynamic route).
- **One price, one constant.** #743 was a label and a charge that drifted for six months. The route and the UI import the same number.
- **A setting the UI saves is a promise.** SOMA's Auto-Collect toggle and the dashboard mode toggle both wrote values nothing read.
- **A model may write the words, never the links or prices.** Campaign rewording keeps a version only if it has every link and price the message had.

**From: October 30 to November 1, 2026: Buffer page corrected, OnlyFans and Patreon pages, and team members could not post (PRs #763–#767)**

- **Accounts belong to the workspace owner, not to the author.** Never pass `post.user_id` to a publisher; pass `accountScopeFor(...).ownerId`. A post's `user_id` says who wrote it.
- **A paid gate in front of a queue that a free feature fills is a dead end.** Free sells 2 seats and the Editor role. The approval queue was Pro-only, and everything an Editor sent went into it.
- **Decided Nov 5:** Pro includes 1 client workspace (`PLAN_CLIENT_WORKSPACES` in `lib/plan.ts`). The plan table here, `llms.txt`, `ai.txt`, `/vs/buffer` and `/vs/hootsuite` now say so too.
- **Fixed in #768 (merged Nov 2):** the owner's Queue, Calendar and Drafts listed only posts they wrote, and RLS stopped them moving, cancelling, retrying or deleting a team member's post. `/api/workspaces/posts` now serves a workspace's posts whoever wrote them, and `canManagePost()` in `lib/team-workspaces.ts` is the one check (author, or the workspace owner/admin). Since Nov 3, Compose opens a teammate's post directly for an owner or admin (see below).

**From: November 2, 2026 (PR #769): LinkedIn formatter, 14 audience pages, 8 blog posts, teammates' posts in Compose**

- **A markdown link only works if the renderer handles it.** The blog renderer understood headings, lists and bold lines, not links, so every `[Start free](/signup)` call to action shipped as visible brackets. Check how text is rendered before writing it in a new syntax.

**From: November 3, 2026 (PR #770): three more free tools, a blog feed, an audience hub, and robots.txt stopped hiding /affiliates**

- **A robots.txt rule is a prefix.** `Disallow: /affiliate` blocks `/affiliates`. Write exact paths with `$`, and keep one robots source, derived from the same list as sign-in.

**From: November 3, 2026 (PR #771): the free tools hand their post to the product**

- **Don't make someone redo work to sign up.** A visitor who wrote a post in a free tool had to start again after signing up. Carry what they made across the signup.

**From: November 4, 2026 (PR #772): cleanup, the `src/` trap, and HereNow's pilot week**

- **"This code is dead" is a claim. Grep for imports, including path aliases,
  before deleting anything.**
- **A cloud session that can't push hands over a patch file.** `git format-patch`
  in the cloud, `git am` on Joshua's PC, then `gh` to push, PR and merge. Prove
  the patch applies to the current main before sending it.

**From: November 18, 2026: TikTok posts waited on a browser tab**

- **A check that runs in the browser stops when the tab closes.** TikTok Studio
  was the only thing that asked TikTok whether a video published: for two
  minutes, and only while the page stayed open. Three posts from one creator
  sat on "Sending" for up to three days and never reached the posts table.
  Anything that settles a record's status needs a server-side follow-up (an
  Inngest event that sleeps and checks, plus a daily sweep), not just a poll.
- **TikTok accepting a video is not TikTok publishing it.** The scheduled
  publisher and `/api/tiktok/post` marked a post published, mirrored it and
  counted it the moment TikTok accepted the upload, before TikTok pulled the
  file and decided. Only PUBLISH_COMPLETE from the status endpoint means live.

**From: November 19, 2026: posting from TikTok Studio was hard to find on a phone**

- **A reason in a tooltip is no reason on a phone.** Studio's Post button was
  greyed out until an audience was picked, with the reason in a `title`
  tooltip, in a tab shown as a bare phone icon, at the bottom of a 288 px
  scroll box inside a scrolling page. Half the phone users who added a video in
  the 45 days to Nov 18 never pressed it. Put what is missing on screen, and
  let a press take the person to it.
- **Look at the phone layout before deciding people lost interest.** "Connected
  but never posted" was 92 of 99 accounts, 62 of them TikTok only, and it read
  like motivation. The funnel by device pointed at the screen instead.

**From: November 19, 2026: Write with AI hung for five minutes and kept the credits**

- **Every outside call a person waits on needs a time limit shorter than the
  function's.** The AI routes took credits, then called Gemini with no limit.
  When Gemini never answered, Vercel ended the function at 300 seconds
  (`FUNCTION_INVOCATION_TIMEOUT`), the person saw "Network error", and the
  refund in the catch block never ran. `lib/gemini.ts` gives Gemini 40 seconds
  inside a 60-second route.
- **"The variable is set" is not "it works".** `/api/admin/health` said AI was
  configured while every AI request failed. It now asks Gemini for one word
  with the production key and shows Google's own answer.
- **A flex column with no `min-w-0` takes the width of its longest line.** One
  row of post previews made the Queue 801 px wide on a 375 px phone.
  `scripts/test-layout-columns.mjs` holds every main column to it.
- **A listed model is not a working model.** The key still listed
  `gemini-3.6-flash` and Google's status page was green while every request
  hung with no answer; Google Cloud retired 3.6 Flash that day (Nov 19) and
  named 3.8 Flash. A model retirement has now taken all AI down twice (July:
  2.5 Flash, a 404; November: 3.6 Flash, a silent hang). When AI fails, read
  `/api/admin/health` first: it asks every model in `GEMINI_MODELS`, says which
  one requests are getting answers from (`answeredBy`), and when none answers,
  asks every other stable Flash model the key lists.
- **One model is not enough.** The evening the fix moved to `gemini-3.8-flash`,
  3.8 Flash answered 503 "high demand", then took 12 s for one word, then said
  nothing for 20 s, while 3.6 Flash (the model that hung all day) answered in
  about a second. Google sheds load per model, free tier first. Every Gemini
  call now goes through `GEMINI_MODELS` in `lib/gemini.ts`, tried in order:
  `geminiModel()` for a person waiting (10 s a model, 40 s in all) and
  `geminiLongModel()` for longer answers and background work. `scripts/test-gemini.mjs`
  fails if anything builds its own model. A model that failed is asked last
  for the next 3 minutes on that function instance, so one busy model costs
  one slow request, not every request.

**From: November 19-20, 2026: Vercel paused the whole site for CPU**

- **Hobby's limits are a switch, not a bill.** Hobby includes 4 hours of Fluid
  Active CPU a month. Going over paused every route at once (pages, API,
  `/api/inngest`, the crons) with `402 DEPLOYMENT_DISABLED` for the rest of the
  cycle, and refused deploys ("Account is blocked", which is how #816 merged
  without deploying). The team is on Pro since Nov 20: $20 a month with $20 of
  usage included, and the first day used $0.17 of it.
- **A poll in a shared component runs in every open tab, hidden or not.** The
  bell and the sidebar's unread badge each polled every minute, in both copies
  of the sidebar (the phone drawer only slides off screen), so one open tab
  sent four requests a minute all day: Vercel's two busiest routes and two
  thirds of all Active CPU. A session's own browser tab left on `/queue` was
  one of those tabs. Poll through `hooks/useVisiblePoll.ts` and share answers
  through `lib/shared-fetch.ts`; `scripts/test-cpu-budget.mjs` fails on a
  plain timer that calls the API from components, contexts or hooks.
- **A page that reads the request renders on every visit.** Awaiting
  `searchParams` (or `cookies()`, `headers()`) makes a page dynamic, and its
  `revalidate` does nothing. The homepage did this from March to Nov 20. The
  build's route table says which: ƒ renders per request, ○ and ● are cached.
- **The proxy is billed for every request it matches.** It ran 8.1K times in a
  window where every function together ran about 4.5K. Its matcher covers
  pages only; API routes check their own session.
- **Our own test traffic is in Vercel's numbers.** The built-in browser's phone
  emulation sends a phone user agent, so Speed Insights files it under Mobile,
  and a hidden browser pane renders slowly. The Nov 19 checks of `/queue` and
  `/tiktok/studio` at phone size were most of that day's mobile data and gave
  a Real Experience Score of 13 (first paint 7.8 s). Discount a day with those
  checks in it before reading mobile scores.

**From: November 18, 2026: the update email's audience missed an opt-out**

- **An email audience honors every opt-out the product offers, not just the one
  its route was written around.** The update email skipped "unsubscribe" replies
  but not the newsletter checkbox (`user_settings.iris_opt_in = false`), and its
  Nov 16 batch reached 15 people who had said no. Before a bulk send, grep for
  every place a person can say no to email.
- **A test login is ours.** Reviewer logins for a platform's review live in
  `META_REVIEWER_EMAILS` / `YOUTUBE_REVIEWER_EMAILS`, and `isInternalEmail` reads
  both. The Meta reviewer login had been counted as a customer publisher and was
  queued for the update email.
- **A reply that only reaches Resend is gone in 30 days.** Resend keeps sent and
  received mail for 30 days on every plan below Enterprise, so the replies to
  the Aug 30 email (sent seven minutes before #591 added a reply-to) could never
  be checked again. Every send sets a reply-to through `lib/mail.ts`; keep it so.
- **Resend's free plan allows 100 emails per UTC day, received mail included.**
  The day resets at midnight UTC: 7 PM Eastern in winter, 8 PM in summer.
  `BULK_EMAIL_DAILY_CAP` defaults to 100, the whole quota, so a full day of bulk
  sends still leaves nothing for app mail. Start a big send right after the
  reset and keep it well under 100. (Since Nov 28 the default is 70: sign-up
  confirmations and password resets go through Resend too.)

**From: November 20, 2026: app pages were a spinner until their JavaScript ran (PRs #820 to #822)**

- **`useSearchParams()` in a page sends the whole page as a spinner.** Next
  renders everything up to the nearest Suspense in the browser instead, so the
  HTML of /accounts, /dashboard, /settings, /compose, /queue and /drafts held
  only a spinner, and a phone painted nothing useful until about 1.2 MB of
  JavaScript had run. Read a callback's params from `window.location` in a mount
  effect, or keep the hook in a small child with its own Suspense. When the
  first screen itself depends on the URL (settings' `?tab=`), render the route
  per request instead (`export const dynamic = 'force-dynamic'` in its layout):
  then the hook reads the real URL on the server and nothing bails out. After a
  build, `grep -o BAILOUT_TO_CLIENT_SIDE_RENDERING .next/server/app/<page>.html`
  says which pages still do it (every page has a few from the install prompt and
  feedback button, which are client-only on purpose; the cookie banner is in the
  server HTML since Dec 3).
- **supabase-js asks for the user one request at a time.** `getUser()` waits on
  the client's auth lock, so nine callers on one page (providers, sidebar, page)
  were nine round trips in a row before any of the page's own data. The browser
  client now shares one check per page load (`lib/shared-user.ts`, applied in
  `lib/supabase.ts`); don't add a second cache on top of it.
- **A loading state has the shape of the loaded page.** /accounts showed
  "Connect your first social account" while its list was still empty, then
  removed it for everyone who had one: a 0.37 layout shift on every visit by a
  returning user. Render what doesn't depend on the data at once, and put what
  does where its arrival moves nothing on the first screen.
- **A skeleton with no text is not a paint.** Gray boxes and spinners don't
  count as a first contentful paint, so a phone shown only those records
  nothing until the JavaScript runs. Put the page's real title in the skeleton
  (`components/AppPageSkeleton.tsx`), and keep the sidebar at the same place in
  the loading tree and the loaded one, or it is rebuilt when the data arrives.

**From: November 20, 2026: deleted posts kept their queued jobs**

- **A job that wakes up later treats a missing row as done, and only a failed
  read as a reason to retry.** `.single()` turns zero rows into an error, so
  "deleted" and "the database hiccuped" look the same. Use `.maybeSingle()`
  and check `error` separately. Ending a campaign deleted its queued posts,
  and each one's `post/scheduled` run would still have called the publish
  route, got a 404 and retried three times.

**From: November 25, 2026: an outside tester's walkthrough**

- **A warning is not a guard.** Compose said "No Bluesky account connected"
  and let Schedule through anyway. The post saved as Scheduled, the Queue and
  the Dashboard listed it, the streak counted it, and it failed at its time.
  The check now sits in `/api/posts/create` and the thread route, and Compose
  and the Dashboard use the same helper (`lib/connected-platforms.ts`).
- **Copy about Free names what Free gets.** "7 live platforms" sat on the Free
  card, nine `/for` pages and the homepage grid while X needs Pro, and the
  Free sidebar showed X at "0 / 0, Limit reached". Which platforms are
  Pro-only comes from `PAID_ONLY_PLATFORM_NAMES` in `lib/site-facts.ts`.

**From: November 26, 2026: the Queue and the /streak page (#832)**

- **A query's window covers every time it counts by.** /api/streak counted a
  post on the day it went out but only read posts by `scheduled_at`, which
  Post Now leaves empty, so no Post Now post ever reached the /streak page.
- **One person's posts can pass 1,000 rows.** The admin has over 1,700 in a
  year, and PostgREST stops at 1,000 a request. Page with `selectAll`
  (`lib/admin-metrics.ts`), or read the newest first (#831).
- **A streak day is the day a post was due.** 274 of 1,712 published posts
  went out on a later day than planned, held up by our outages. Counting by
  `published_at` broke people's streaks over our own delays.

**From: November 26, 2026: wiring the Black Friday code**

- **A code is used when it is paid for, not when checkout opens.** The
  checkout route recorded a redemption before Stripe's page loaded, so one
  click on Back burned the code. Check a completed Checkout Session.
- **A code the box accepts must exist where the money is taken.** NONPROFIT50
  and STUDENT25 said "applied" for six months with nothing in Stripe behind
  them. A discount is real only when a Stripe promotion code carries it.
- **Prove a discount's length on a test clock before it goes live.** Stripe's
  docs don't say whether a 12-month coupon touches a yearly renewal; a test
  clock answered in a minute (it doesn't).

**From: November 26, 2026: what Free covers, everywhere (#835)**

- **Fixing the pages people see first is not fixing the claim.** #830 fixed
  the homepage, /pricing and nine /for pages; about 600 more sentences said
  the same thing in comparison pages, audience answers, locale files in eight
  other languages and database blog posts. Grep the meaning in `app`, `lib`,
  `messages` and `blog_posts`, in every language, before calling it done.
- **A list of items is read as one claim.** "7 platforms · 15+ AI tools · Free
  forever" says all seven are free even though no single phrase does.
  `scripts/test-free-platform-claims.mjs` reads a whole sentence, so it sees
  these; it cannot see a card headed "Free" over a "7 platforms" list item.

**From: November 27, 2026: TikTok Studio's confirm (#836)**

- **Never refuse to record what already happened.** confirm-upload checked the
  monthly cap after TikTok had the video, so past the cap the video went out,
  no row was kept, and the error invited posting it again. Check a limit before
  the action it limits; afterwards, record what the other service did.
- **The request that records finished work must outlive the page.** Phones drop
  pages (a reload, an app switch, memory). Send it with `keepalive`, and make
  the route answer a resend as done, so resending a lost one is safe.
- **`input.click()` bubbles.** A hidden file input inside an element whose own
  click opens it runs that handler twice. Stop the click on the input.

**From: November 27, 2026: what's coming (#837)**

- **A status list goes stale in both directions.** /best-times filed TikTok
  and X as planned months after both went live, while Pinterest sat under
  "coming" after it declined. Read a platform's status from
  `lib/site-facts.ts`; never type it into a page.

**From: November 27, 2026: the sign-in callback (#842)**

- **A redirect is part of the page it lands on.** /onboarding's time to first
  byte runs from the click on Google's consent screen through every hop, so
  each query the auth callback awaited was time spent on Google's last screen:
  up to ten in a row, 1.31 s at p75. Await only what decides where the person
  goes, hand the bookkeeping to `after()`, and change cookies before it:
  `after()` runs once the response has gone.
- **A Poor route on two events is a lead, not a finding.** Desktop's Poor list
  held 45 and 48 s LCPs (our own browser pane, loaded while hidden) and an INP
  spike from two presses on two days. Read the event count and the chart
  before fixing.

**From: November 27, 2026: referral links (#843)**

- **Look a value up the way it was stored.** /refer/CODE and /z/CODE
  uppercased codes that are generated in lowercase, so both pages were a 404
  for 288 of 297 people, and nothing reported it. Put the normalizing in one
  helper (`lib/referral-code.ts`), never at each call site.

**From: November 27, 2026: 200 blog posts printed their HTML (#844)**

- **A page that answers 200 can still be broken.** A third of the blog showed
  raw `<h2>` and `<p>` tags for six months while every crawl and audit
  passed, because they check status codes and claims, not how a page reads.
  Open one page from each content source the way a reader does.
- **Content and renderer have to agree on a format.** The batch SQL wrote
  HTML and the page read lines. When adding a content source, render one row
  before inserting the rest.

**From: November 27, 2026: the site claims check nobody ran (#846)**

- **A check that isn't in `npm test` stops being a check.** `verify:content`
  was built Nov 13 and had 146 open findings two weeks later, because a
  two-and-a-half-minute run kept it out of the routine. Make a check fast,
  then make it part of the tests.
- **Build a pattern once, not per sentence.** The rules rebuilt about 190
  competitor-name patterns for every sentence; building them once took the
  run from 143 s to 5 s with identical findings.

**From: November 29, 2026: a third of email signups were never recorded (#864)**

- **A sign-in has more than one door, and each one runs the first sign-in
  steps.** They lived only in `/auth/callback`. A confirmation link opened in
  another browser can't finish there, so 12 of 34 email signups came in
  through `/login` and were never recorded or welcomed. Count the doors before
  trusting "every new account gets X".
- **A redirect that drops the reason leaves the person guessing.** The
  callback sent every failure to a bare sign-in form, right after someone had
  confirmed their email.

**From: November 29, 2026: Google sign-in on Android phones (#869)**

- **Check for the thing you mean.** "Inside our Android app" was written as
  "on Android", so every Android browser took the app's path, to a link only
  the app can open. A user-agent test describes a device, not who you are
  talking to.

**From: November 29, 2026: the daily signup check (#870)**

- **A diff that found a silent bug once runs every day after.** #864 and
  #869 were found by comparing auth users with signup records by hand, weeks
  after they started, because neither raised an error. `daily-signup-check`
  now runs that comparison every morning and emails only when a new account
  has no record. Replayed over 45 days, it found exactly what the hand-run
  diffs had.

**From: November 29, 2026: a Realtime probe that was wrong (#872)**

- **Probe with the key the browser uses.** A service-role subscription to
  `posts` and `notifications` came back "Unable to subscribe to changes ...
  Please check Realtime is enabled", so a session told Joshua three live
  features had never worked and handed him SQL. Postgres answered 42710
  (already a member of the publication), and the public key subscribed to both
  at once. `scripts/audit-realtime.mjs` probes with the public key.
- **A refused Realtime subscription still says SUBSCRIBED.** The refusal comes
  a moment later as a `system` message. Wait for "Subscribed to PostgreSQL"
  before trusting a channel, as the unread badge does.

**From: December 1, 2026: #872's correction was not on main for two days (#873)**

- **A commit pushed after a PR merges is not on main.** #872 merged at 21:45
  UTC on Nov 29 without its second commit, the one that said Realtime was on
  and probed with the public key. For two days main's CLAUDE.md told sessions
  three live features had never worked, and `scripts/audit-realtime.mjs` would
  have exited 1 for two healthy tables. After merging, `git log
  origin/main..origin/<branch>` must print nothing.

**From: December 2, 2026: the blog printed its own markup on 371 of 702 pages (#876)**

- **Fixing one content source is not checking the others.** #844 found 200
  posts printing HTML tags and said to open one page from each content source.
  The 450 line-format rows and the posts kept in code were never opened, and
  they went on printing `**bold**`, `###` and `[links](/x)`. Check a reader
  against every row it will be given, not against the one that was reported.
  `node scripts/check-blog-render.mjs` does that for `blog_posts`: run it
  after inserting rows.
- **A crawl of status codes and claims cannot see how a page reads.** Both
  blog bugs answered 200 and passed every audit. Read the visible text of a
  page and look for markup characters (`**`, `###`, `](`, `|---`).
- **A reader that knows three shapes drops the fourth in silence.** Text
  written by a model or pasted from an editor uses the whole syntax. Test a
  reader by asking whether any word went missing (a seeded fuzz test and a
  dry run over every production row), not only whether it throws.

**From: December 2, 2026: browser push, fixed before its first user (#877)**

- **`.maybeSingle()` on a table with one row per device (or per session, or per
  workspace) is a bug waiting for the second row.** `/api/notifications/send`
  failed with "multiple rows" for anyone with push on in two browsers. Before
  choosing a read, ask what the table's unique key is.
- **A success state set before the server answers is a lie the screen tells.**
  Settings said "Active" while the account held nothing, because the hook never
  looked at the answer to `/subscribe`. Set the state from the answer, and undo
  the browser's half when the server's half failed.

**From: December 2, 2026: /signup's first screen was an empty div (#880)**

- **A fix that names a pattern is not done until the whole app has been searched
  for it.** `/login` ships a real skeleton for `useSearchParams()`; `/signup`,
  which every new visitor loads cold, kept an empty `<div>` as its Suspense
  fallback. The test that came with the fix bans the pattern in every
  `page.tsx`, so the next page cannot repeat it.
- **A page that works once hydrated says nothing about the HTML that came
  first.** A browser that has finished loading shows a working form. Only the
  server's response, or a copy of it with the scripts removed, shows what a slow
  phone paints while the bundle downloads.
- **An event that fires after hydration cannot count the visitors who left
  before it.** `signup_viewed` is sent from an effect in the page, so a blank
  first screen cost visits the funnel never recorded.

**From: December 2, 2026: structured data and share tags (#881, #882, #883)**

- **A page can parse, render and answer 200 and still tell the outside world
  nothing.** Every Article block lacked a date and 167 pages lacked a share
  image, and no check of status codes, titles or claims had a reason to look.
  Read what a crawler and a link preview read: the JSON-LD (parsed, then checked
  for the fields an engine uses) and the `og:` tags.
- **Next.js replaces a nested metadata object, it does not merge it.** A page
  that sets `openGraph` loses everything the layout put there, the image
  included. Name the whole object, or import the shared piece (`OG_IMAGES`).
- **Don't publish a column for a meaning nothing maintains.**
  `blog_posts.updated_at` looks like a modified date, but no trigger keeps it
  (the Oct 15 sweep edited 126 rows and left no trace), so a `dateModified`
  taken from it would be wrong for exactly the posts that were corrected. Check
  how a field is written before handing it to a search engine.
- **A one-off read that found something is a check waiting to be written.** The
  JSON-LD and `og:` reads were scratch scripts nobody would run again. They are
  part of the crawl now (#883), with an example and a near miss for each rule, so
  the next page that loses its date or its image shows up in a report and not in
  a link preview.

**From: December 3, 2026: share text and address (#884)**

- **A default set in a layout speaks for every page that says nothing.** The
  root layout's `twitter` title and description were inherited by every page
  that set `openGraph` and no `twitter`, so 138 pages shared on X under the home
  page's words. Its `openGraph.url` named the home page, so 11 public pages told
  Facebook they were the home page. Name in a layout only what is true of every
  page below it.
- **Next fills a missing twitter title and description from the page's own
  `openGraph`, but only when none is set.** Leave them out of the layout and each
  page's card says its own words. The layout's `openGraph` text stays: it is the
  fallback for the home page and its locale pages, whose meta description is the
  hero line and makes a poor card.
- **Checking that a tag exists is not checking what it says.** #882 confirmed an
  image on every page; the title, description and address beside it were wrong
  on 149. The crawl now compares a page's X card, link preview and `og:url`
  with the home page's and with its own canonical.

**From: December 3, 2026: Google's reply went out with the blank still in it**

- **Never leave a sendable message with a blank to fill.** The staged reply had
  `PASTE_PASSWORD_HERE` for Joshua to type over, and it was sent as written.
  When only they can supply something, have a script they run build the
  finished message.
- **A gate that reads an env var is open only if the variable exists.** The docs
  said the review login "must be in `YOUTUBE_REVIEWER_EMAILS`", the submission
  offered reviewer logins, and the variable had never been created. A session
  couldn't see Vercel and wrote "unchecked". Check the live answer
  (`/api/accounts/review-access`) before telling anyone a login works.

**From: December 3, 2026: "Continue with Google" did nothing anyone could see (#890)**

- **A refusal shows where the press was made.** /signup refused Google until the
  Terms box was ticked, and said so above "Create account", below a phone's
  first screen. People pressed it 5 to 8 times in a row, and one gave up.
- **A tap that passes the check disables the button.** So several
  `signup_started` taps in a row by one account are refused presses: that is
  how it was found, and `needs_terms: true` marks them now.
- **A signed-in visitor on a sign-up page goes on.** Every "Start free" button
  points at /signup, and people already signed in got the form again.

**From: December 3, 2026: setup lost its place at the consent screen (#891)**

- **What only lives in the page is gone once the person leaves it.** Setup
  opened each consent screen in a new tab and kept its step in React state.
  Finishing in the other tab restarted setup, and a TikTok signup who had added
  a video never posted. Leave in the same tab, save the place, and bring the
  callback back (`lib/setup-state.ts`, `proxy.ts`).
- **A pre-ticked box overrides an earlier "no" unless it starts from the saved
  answer.** Setup's newsletter box did, and a Google sign-up's unticked box was
  never saved at all.

**From: December 3, 2026: the cookie bar was the biggest thing on /signup, and it arrived late (#892)**

- **A client-only widget that appears after hydration can be the largest
  paint.** On a slow phone /signup and /login painted at 1.5 s, then the cookie
  bar popped in at about 4.1 s, as the LCP, over the sign-up button. Read which
  element the LCP is, not only the time. It's in the server HTML now, and the
  head script in `app/layout.tsx` hides it for anyone who answered.
- **A fixed bar covers whatever is under it, error messages included.** On a
  320 px phone it hid the Terms box that "Tick the box below" points at. Leave
  room at the bottom (`.cookie-room`), scroll the answer into view, and check at
  320 px with the bar unanswered.

**From: December 3, 2026: setup scheduled first posts that could only fail (#893)**

- **"Connected" means a post could go out.** A Telegram bot or a Discord sign-in
  with no channel counted, so setup scheduled a post with nowhere to go, and X
  on Free (0 posts) was scheduled too. `lib/connected-platforms.ts` is the one
  check: Discord and Telegram need a `post_destinations` row.
- **A connect form asks for everything the first post needs.** The Telegram form
  took the bot and never the channel, and nothing sent anyone to add one.

**From: December 3, 2026: the Sunday newsletter spent the day's email (#894)**

- **A bulk send spends what every other email shares.** The newsletter went at
  20:00 UTC, past Resend's 100 a day, and our own emails after it never came.
  Sign-up confirmations and password resets draw on the same allowance.
  Schedule a bulk send for when little is waiting behind it.
- **Resend reports a refused batch in its answer too.** `batch.send` was the
  one send call no wrapper or test covered, so a refused batch counted as sent.

**From: December 4, 2026: two-factor was only a screen (#897)**

- **A check in the sign-in form is not a check.** The code was asked on /login,
  but the password alone already made a session every page and route accepted.
  Enforce where the session is used: every server read (`lib/mfa.ts`), the
  proxy and the database.
- **A new table with row security needs the two-factor policy.** Re-run
  `supabase/two_factor_dec2026.sql` after adding one.

**From: December 4, 2026: an X Booster bought without Pro could not be used**

- **Anything sold must be usable by everyone who can buy it.** The pack was
  sold without a subscription and the publisher honored it, but three screens
  asked only about the plan. Walk a purchase from the buyer's side: give the
  account the balance, then try to spend it.
- **A query string is matched exactly unless the code says otherwise.**
  `?tab=plan` against `'Plan'` opened the default tab, and nothing errored.

**From: December 4, 2026: accepting an invite believed the request**

- **A route asks the session who is calling, never the request body.**
  `/api/team/accept` took `userId` and `email` from the page and matched the
  invite against them. `scripts/test-sign-in-screens.mjs` runs the route and
  holds this.

**From: December 4, 2026: getting YouTube ready to open**

- **A quota the whole app shares needs a share per account before the door
  opens.** One account could have used all 100 of the day's YouTube uploads.
- **A post saved after publishing must hold everything Retry needs.** Post Now
  saved no media, so a failed upload could never go out again.
- **A test's examples hold numbers too.** The free-platform claim test typed 7
  and 6, so the day the counts moved its honest examples read as claims. The
  examples follow the real counts now.

**From: December 4, 2026: the idea boxes had saved nothing**

- **A call to the database made by hand is invisible to the schema audit.**
  `/api/feature-requests` posted to the REST address with a `message` column
  the table never had and answered success, so every idea from /roadmap and
  every "notify me" on /create was lost. Both go to the feedback inbox now
  (type `feature`), and `scripts/test-feedback-forms.mjs` fails on a raw
  `/rest/v1/` call.
- **A field a form shows is a field the route keeps.** The feedback widget's
  email box was dropped for anyone signed out, so no reply could reach them.

## Pending / In Progress

> **One "Pick up here", replaced, never stacked.** Until Nov 4 every session added
> its own dated entry on top, and six of them piled up, half stale. Edit this list
> in place: remove what is done, add what is new. What happened goes in the dated
> entries above.

**Dec 19: PR 1000, the milestone release.** /milestones (live numbers, outside
accounts only, `lib/milestones.ts`, hourly) and /built (every merged PR by month,
`scripts/gen-built.mjs` writes `lib/built-prs.json`), each with its own share card
(`/milestones/share.png`, `/built/share.png`, `lib/og/milestone-card.tsx`). Tomo the
fox across the app (`components/Tomo.tsx`, `public/tomo/`), the Dashboard first-post
nudge, a shorter onboarding, the My month card (`/my-month`), a Dashboard note and a
homepage badge pointing at /milestones until Jan 19, 2027 (`lib/milestone-1000.ts`),
and the streamer merch link going to the Tomo the Fox collection (30 products in the
Gilgamesh shop). RenewalMate links and the webhook's RenewalMate card are gone
(renewalmate.com expired). Video Studio's header fits 320 px. GitHub numbers it #1000;
986 PRs have merged, so copy says "pull request number 1,000", never "1,000 merged".

**Dec 19: Discord connect and a Dashboard card for empty accounts.**
- Discord, 30 days to Dec 19, 4 outside people pressed Connect: 1 connected
  with a channel, 1 connected before the Dec 3 channel picker (#893), 1
  pressed it three times on desktop and never came back, 1 tapped it on a
  phone and never came back. Setup and /accounts now say before leaving that
  Discord only lists servers you own or manage, with a link to make one
  (`lib/discord-connect.ts`); /accounts leaves in the same tab instead of a new
  one (the #891 rule).
- Dashboard: an account with nothing connected in the workspace on screen sees
  one undismissable "Connect your first account" card in place of the welcome
  box (`empty_connect_card_clicked`). 7 of 55 never-connected signups had
  finished setup and landed there with nowhere to post.
- Read in a week: Discord `connect_succeeded` against `connect_clicked`, and
  card clicks against first connections.

**Dec 18: Kick go-live alerts and the OBS dock.**
- Kick alerts share `live_alerts` with Twitch: a Kick channel's id is stored
  as `kick:<broadcaster_user_id>` in `twitch_user_id` (slug in
  `twitch_login`), so no SQL. `lib/kick.ts` (app token, channel lookup,
  `livestream.status.updated` subscriptions, RSA webhook check),
  `app/api/kick/webhook`. Off until `KICK_CLIENT_ID` and
  `KICK_CLIENT_SECRET` are set in Vercel; the Kick app (kick.com/settings/
  developer, needs 2FA) must have webhooks on with the URL
  `https://socialmate.studio/api/kick/webhook`. The alerts page shows the
  Twitch/Kick switch only once those keys exist.
- `/dock`: SocialMate as an OBS custom browser dock (post now to text
  platforms, coming up, link to alerts). `/obs` is the public setup page.
- `scripts/test-kick-alerts.mjs`.

**Dec 18: a remote MCP server (schedule from Claude or ChatGPT).**
`/api/mcp` (streamable HTTP, stateless; `lib/mcp/`), tools
`list_connected_accounts`, `schedule_post`, `list_queue`,
`cancel_scheduled_post`, `delete_post`. Each tool calls the app's own route
(`/api/posts/create`, `/api/workspaces/posts`) with the caller's token as a
bearer (`lib/request-supabase.ts`), so every plan, length, X and YouTube rule
applies. Auth is Supabase's OAuth 2.1 server (consent page `/oauth/consent`,
metadata at `/.well-known/oauth-protected-resource/api/mcp`); only tokens with
a `client_id` claim are taken. 20 calls a minute per instance and 120 an hour
per account (`usage_events` `mcp_call`). Submitted to Claude's directory Dec 18 after a live run of all five tools (fixes #991 consent crash, #992 to #994 tool text); status in `docs/MCP_LISTING.md`. Walked locally with
MCP Inspector (dev-only `MCP_DEV_SESSION_TOKENS=1`). `scripts/test-mcp.mjs`.
Tracking: the consent page records `mcp_consent_viewed`, `mcp_connected` and
`mcp_denied` with the app's name (on `/admin/funnel`); a new account that came
through it has `/oauth/consent` as its landing page; tool calls are
`usage_events` `mcp_call` rows with `client_id`. Supabase's OAuth server and
dynamic registration were turned on Dec 18 (Joshua's yes).

**Pick up here (updated Dec 16, 2026).** #786 through #980 are merged, and no
branch holds unmerged work.

**Dec 16: checks, and the last Speed Insights Plus read.**
- Read-only: The Sacred Shelves' Dec 15 13:00 UTC video verse published to
  YouTube, Instagram and Threads (post ids for all three), so Instagram and
  Threads work for the client workspace. Dec 16's first Studio demo clip
  (17:00 UTC) published to TikTok and YouTube; a second Short at 17:00 was the
  Dec 11 calendar's "YouTube Shorts on a schedule", a different video, not a
  duplicate. Every post due in both windows published.
- Speed Insights, 7 days to Dec 16 (Plus ends Dec 19). Mobile RES 96 (99 on
  Dec 9), 851 events, no Poor route; /onboarding 70, /queue 78, /login 82.
  Desktop RES 95, 1,661 events; /onboarding 65 (unchanged, the sign-in
  redirects), /blog Poor at 42 on 9 events. Poor countries: Switzerland and
  Estonia (mobile), Brazil (desktop).
- /blog did not reproduce: headless Chrome on the live site, beacons blocked,
  desktop size: 99 KB over the wire, LCP 0.53 to 0.77 s (0.90 to 1.24 s at 4x
  CPU on a slow network), CLS 0, cache HIT. The 9 events are likely from
  before #920 (Dec 9) or distant visitors. No code change.

**Dec 16: Google sign-in names SocialMate (#979).**
Google's screen read "Sign in to arwziubvjqfekkpohbbp.supabase.co" (Supabase's
client, project 841580062685, which socialmatehq can't open). /login and /signup
now use Google's own button (Google Identity Services) with the verified
"SocialMate Web" client (`lib/google-id.ts`, `components/auth/GoogleIdButton.tsx`);
`/api/auth/google` signs in with `signInWithIdToken` and runs `finishLinkSignIn`
like `/auth/callback`. The old redirect button stays for the Android app,
previews, and sign-up before Terms is ticked. Supabase's Google provider lists
both client IDs (Joshua, Dec 15), and SocialMate Web allows
`http://localhost:3000`. Walked Dec 16 in Chrome on localhost: Google's window
read "Sign in to SocialMate", and socialmatehq landed on /dashboard with
`last_active` written. The button uses Google's classic popup
(`use_fedcm_for_button: false`): with Chrome's FedCM dialog, pressing it closed
Chrome outright twice while Claude in Chrome drove the tab. Not walked: a
brand-new Google signup (same `finishLinkSignIn` as /auth/callback).

**Dec 15, evening: one video to TikTok and YouTube Shorts (#974 to #976).**
- #974: Studio's "Also post to YouTube Shorts" (`lib/tiktok-youtube.ts`,
  `components/tiktok/YouTubeAlsoCard.tsx`) stores its own copy and creates a
  YouTube post through `/api/posts/create` with the same time; not for TikTok
  drafts. Onboarding asks TikTok-first signups "Where does your next video
  go?" (TikTok, YouTube Shorts; Reels greyed "After Meta's review").
- #975: one-off email to confirmed TikTok-only accounts
  (`/api/admin/youtube-shorts-email`, opt-outs skipped): 88 sent in all (50 on Dec 15, the
  rest by Dec 19); none left.
- #976: TikTok Studio is "Video Studio" in every label and locale; the route
  stays `/tiktok/studio`.
- Play closed test: testers join through the Google Group
  socialmate-testers@googlegroups.com (anyone can join), then
  play.google.com/apps/testing/studio.socialmate.app. 2 of 12 opted in Dec 15.
- Ace signed the growth partner agreement Dec 15 (trial Dec 15 to 28).
- Proven live Dec 15: one upload from Video Studio published to TikTok and
  YouTube Shorts (youtube.com/shorts/DCMPD5VZvb4). 7 demo clips are scheduled
  through Studio, noon ET Dec 16 to 22 (Dec 22 is TikTok only: December's 30
  YouTube uploads are used, Sacred Shelves verses included).
- #977: Android browsers (never the app) see a dismissible "Get SocialMate on
  Android early" note on the Dashboard and Studio's done screen, linking the
  testers Google Group (`components/AndroidBetaNote.tsx`,
  `android_beta_clicked`). Checked live at phone size.
- Studio's caption box: typing outside a field fires the app's keyboard
  shortcuts (it opened Compose). Browser automation sets fields by value.

**Dec 15, afternoon: agency outreach (#967, #968).**
- #967: /for/agencies leads with the per-seat pain and the Meta wait, matching
  the LinkedIn outreach (all nine locales). 26 agency leads sit in Joshua's
  `Documents\SocialMate outreach` sheet; his LinkedIn profile is SocialMate-only
  since Dec 15 (Open to work removed).
- #968: Link in Bio analytics lists clicks by source platform
  (`lib/bio-source.ts`). Clicks had stored the bio page as referrer, so no
  source was ever known; older rows count as "Direct or unknown".
- Platform landing pages were skipped: every live platform already has 2 to 6
  "how to schedule" blog posts.

**Dec 15: the day 1 nudge names the step (#964); brands kept apart (#965).**
- #964: the day 1 email and note say "connect X" to anyone with nothing
  connected (the platform they clicked, TikTok Studio for TikTok leads) and
  "first post" only to connected people (`lib/day1-nudge.ts`). TikTok Studio
  posts count as posting.
- #965: with no channel picked, Discord and Telegram took the user's oldest
  channel in any workspace, and Telegram the newest bot. The Sacred Shelves'
  verses landed in SocialMate's Discord #general (Dec 14 and 15) and its bot
  was refused in SocialMate's Telegram. Both now scope to the post's workspace.
- #965: a scheduled post that goes out partly with only retryable failures
  (Instagram still processing a video) retries the failed platforms after 3, 6
  and 9 minutes (`retry-partial-post`, registered Dec 15). The Retry button
  shares `lib/publish/retry-failed.ts`. First real test: the next video post.
- BDAY31 ends Dec 15, 11:59 PM Eastern in both the `coupons` row and Stripe.
- 12 creator-niche blog posts (Guides) link the #962 pages.

**Dec 14, night: 37 more /for pages and 25 blog posts (#960 to #962).**
Mechanics, auto detailers, food trucks, tattoo artists, pet groomers (#960);
20 local businesses from one `local()` helper in `lib/audiences.ts` (#961);
12 creator niches from `creator()` (#962). The helpers hold the shared facts,
so a price or platform change is one edit there. Go-live alerts stay off these
pages (unannounced). A blog post per trade links each page (Guides). Never an
NSFW or adult page: Stripe restricts adult businesses (Joshua asked Dec 14).

**Dec 14, evening: growth partner page.** For a 2-week go-to-market trial
partner. `/growth` (signed in) shows a partner their tracked links
(`utm_campaign=growth-<code>`) and counts only: signups, connected, first post
within 24 h, against `GROWTH_KPIS` (30 signups, 40%, 20%). Partners live in the
`GROWTH_PARTNERS` env var (`email=code@start-day`), never in this repo; the
admin sees all. `scripts/test-growth-partners.mjs`. `GROWTH_PARTNERS` was set in
Vercel (Production) on Dec 14; the first partner counts from Dec 15.

**Dec 14: client workspaces with their own accounts, and an audit (#945 to #949).**
- A connect started in a client workspace saves into it (#945); Accounts cards
  drop down their account names (#946); a Telegram channel added on
  Destinations is checked before it is saved (#947).
- **TikTok picks its account by workspace (#948).** `getValidAccessToken` read
  "the" TikTok with `.maybeSingle()`, so an owner with a second TikTok in a
  client workspace failed every send. `pickTiktokAccount` (lib/tiktok-auth.ts).
  Studio names its workspace on every call since #951 (creator-info had the same
  .maybeSingle() bug and showed an owner with two TikToks as not connected).
- **#949:** the TikTok callback inserted a copy on every reconnect once two rows
  existed (one account had 3); the settle sweep caches tokens per workspace.
  The 2 extra rows were deleted with Joshua's yes, then he ran
  `connected_accounts_one_per_scope` (unique on user, platform,
  platform_user_id, coalesce(workspace_id)). Audit that day: both audits clean,
  no duplicate scheduled posts, admin's accounts split cleanly by workspace.
- The Sacred Shelves (client workspace 025a977b in socialmatehq): daily text
  verse (X, Bluesky, Mastodon, Telegram, Discord) and video verse (TikTok,
  YouTube, Instagram, Threads) at 13:00 UTC to Jan 12; 30 pins on Pinterest.
  Instagram and Threads for it need its login listed as a tester on the Meta
  app (done). **Check Dec 15's 13:00 post reached Instagram and Threads.**
- **Later Dec 14 (#953 to #955):** five `/for` pages (churches, photographers,
  salons-and-barbers, home-services, etsy-sellers); The Sacred Shelves listed and
  featured on Studio Stax (curated_listings, Education); a blog case study
  (`/blog/case-study-sacred-shelves-daily-verse`, live platforms only, no
  Instagram/Threads claim); SM-Give's merch share is **25% of profit** (Joshua),
  the webhook books it only with a production cost (#955, okayed by name).
  gilgameshenterprise#26 adds The Sacred Shelves and fixes SocialMate's facts
  there; freelybible#9 adds canonical links, JSON-LD and llms.txt.
- **Content to Jan 12 (174 posts, Joshua's ask):** SocialMate 16:00 and 21:00
  UTC tips to X, Bluesky, Threads (+ 21:00 plain to Discord and Telegram); The
  Sacred Shelves 17:00 and 23:00 UTC verses to X, Bluesky, Mastodon, Threads
  (+ 23:00 plain to Telegram and Discord). Verses come word for word from
  freelybible's `public/data`. YouTube was left alone: the owner's 30 a month
  covers both brands. #937 logged #936; #938 put two lines under the
homepage hero (captions in your voice, and Free is not a trial).

**Dec 11: TikTok slots, caption and time now, video later.** From a Reddit
comment: most TikTok-only signups stop at Studio's first step (choosing a video)
and leave with nothing planned. TikTok won't post a caption without media.
- Studio's empty stage has "No video yet? Plan the caption and time": a slot is a
  `tiktok_posts` row with status `draft`, a `scheduled_at` and no video (`draft`
  was always allowed by the CHECK and unused, so no SQL). Studio lists slots
  under the stage with "Add your video", which fills the caption and time and
  opens the picker; `/api/tiktok/post` with `slot_id` turns that same row into
  the scheduled post. Rules in `lib/tiktok-slots.ts`, routes `/api/tiktok/slots`.
- **A slot never reaches TikTok:** the scheduled sender reads only `scheduled`,
  and was not changed. **A slot takes no monthly or pack video;** they are
  counted when the video is added, by the same code as any post, so there is
  nothing to give back.
- `remind-tiktok-slot` (`lib/inngest-tiktok-slots.ts`): 3 hours before, if
  still no video, an in-app note plus an email unless the person said no
  anywhere (`hasOptedOut`); at the time, marks it missed (`error_message`, the
  caption stays, Studio says to add the video and pick a new time).
  `sweep-missed-tiktok-slots` (08:20 UTC daily) catches lost events. **Resync
  Inngest after deploy.**
- Funnel: `tiktok_slot_saved`, `tiktok_slot_video_added`; a missed slot is
  `tiktok_post_failed` with `stage: no_video`. `scripts/test-tiktok-slots.mjs`.
- Audience is picked when the video is added (TikTok wants it chosen at post
  time from fresh creator info), not stored on the slot.
- Walked Dec 12 on a local production build at 375 px, signed in as the admin:
  the empty save is refused on screen, a real save stored a `draft` row at the
  right UTC time with no video, the list survives a reload, and delete removed
  the row.
- Checked live Dec 13 on socialmatehq: Inngest lists `remind-tiktok-slot` and
  `sweep-missed-tiktok-slots` (no resync needed). A slot 35 minutes out got its
  in-app note within a second and the run returned `note_and_email` (the email
  reached Resend; the inbox was not read). `tiktok_slot_reminder` passes the
  notifications CHECK. A slot filled from "Add your video" became the same row,
  `scheduled` with its video and audience, no second row, no pack video; it
  was cancelled through `/api/tiktok/scheduled/[id]` before it could post.
  At the slot's time (12:34:07 UTC) the timer marked it missed with the
  "passed without a video" note. Test rows were deleted.

**Dec 11: full audit (signups, payments, blog), and the schedule window (#932).**
Joshua asked for a full audit. Everything below ran on production or live.
- Clean: `audit-schema-drift.py` (1,098 files), `audit-dead-features.py` (33
  upsert targets), `check-blog-render.mjs` (657 posts), `audit-realtime.mjs`,
  `verify:content -- --db` (0 findings), `npm test` (79 of 79), the crawl (911
  of 911 answer 200, nothing reads wrong, share tags and JSON-LD clean).
- Signups, 14 days: 50 outside (28 email, 22 Google). Only 2 signed in without
  a signup record (Nov 27 and 28, before #864). 4 never signed in: 3
  unconfirmed emails and 1 Google account from Dec 11 (the old "Google made the
  account, our session never started" shape; the daily check will list it).
- Payments: all 36 price IDs in the code are active in Stripe live; the webhook
  is enabled with no undelivered events; 2 active subscriptions (the Dec 8 Pro
  monthly, workspace Pro; the August Pro Annual, cancelling Aug 29, 2027). 30
  days: 1 paid checkout, 5 abandoned. BLACKFRIDAY ended on time.
- #932: /pricing sells 2-week, 1-month and 3-month scheduling windows, and the
  code enforced 2, 4 and 12 weeks. `PLAN_SCHEDULE_WINDOW` in `lib/plan.ts`
  (calendar months) is now the one table; `scripts/test-schedule-window.mjs`.
- YouTube Shorts: Mar 6 and Mar 10 scheduled after #932; Mar 13 and Mar 17 fit
  the window from Dec 13 and Dec 17. All 21 TikToks of the Jan to Mar plan
  were already scheduled (through Mar 15).
- #934: the last eight whole-table reads that would stop at 1,000 rows (blog
  static params, public stats, two email audiences, three Inngest jobs) page
  through `lib/supabase-paging.ts` (`selectAll`, `listAllAuthUsers`), and
  `scripts/test-paged-reads.mjs` fails on a new one. That replaces the Nov 10
  worktree `youthful-jackson-e9438a`; the three old worktrees under
  `.claude/worktrees/` hold nothing main lacks and can be removed.

**Dec 11: routine read, and the content calendar.**
- #929 (Dec 10): 37 search descriptions cut under 160 characters, real
  descriptions for /privacy and /terms, 4 FAQs.
- Last 3 days: 10 outside signups, 1 failed post (an outside Telegram one).
  Still no outside YouTube upload; 1 `video_edit` event so far.
- socialmatehq has 123 posts scheduled to Mar 5 (17 of them YouTube Shorts).
  The last 4 rows of `Part 1 Jan 4 to Mar 9.csv` (Mar 7 to 9) and all of
  Part 2 (Mar 10 to Apr 2) are past the scheduling window: import them in
  early March. TikTok videos from the Jan to Mar video plan go through Studio.
- The shop (Gilgamesh account): 26 merch posts for Jan 4 to Mar 3 (Mon/Wed/Fri
  10 AM ET, X, Bluesky, Mastodon) imported through Bulk with Joshua's yes on
  Dec 11, all 26 scheduled in production with no duplicates. The CSV is in his
  `Videos\SocialMate content\Jan to Mar 2027` folder. Shopify goes to $39 a
  month on Jan 19, 2027. Chrome "Browser 1" is signed in to SocialMate as the
  Gilgamesh account, "Browser 2" as socialmatehq.

**Dec 10, night (was the pick-up list).**

**Dec 10, night: first post within 24 h, email links keep their redirect (#926, #927).**
- #926: `/admin/funnel` shows how many outside signups (at least a day old)
  published within 24 hours, and ever, by landing page (`lib/first-publish.ts`).
- #927: `/auth/confirm` reads where the person was headed from the template's
  `redirect_to={{ .RedirectTo }}` (`linkRedirect` in `lib/new-account.ts`);
  /login's magic link sends one. Joshua saved both Supabase templates (Confirm
  sign up, Magic link) with `&redirect_to={{ .RedirectTo }}` that night; Reset
  password is unchanged. Not yet walked with a real signup: sign up from
  `/signup?redirect=/pricing` with a spare email and check where the link lands.
  Checked Dec 13 without a new account: a `generate_link` magic link for
  socialmatehq with `redirect_to=.../auth/callback?redirect=%2Fpricing`, opened
  as the template builds it, landed on `/pricing` signed in.
- Routine read: 3 failed posts in 3 days, all Telegram and all explained (one
  outside bot not in its channel, one too long before #924). No outside YouTube
  upload since it opened. The Dec 8 Pro subscriber has connected nothing and
  not signed in again; Joshua said not now to messaging them.
- Speed Insights, read Dec 13 (7 days, Chrome "Browser 2" is on the SocialMate
  team): mobile RES 99, no Poor route (/onboarding 67, /queue 78, /compose 83,
  /dashboard 88); desktop RES 94, no Poor route. Desktop `/` is 71 on 116
  events: TTFB 2.18 s p75 (UK 3.0, Netherlands 3.3, Indonesia 5.5, India 12 s),
  while curl from Indiana gets a cache HIT in 0.2 to 0.5 s. Distance and
  networks, as on Dec 4; no code change. Plus ends Dec 19.

**Dec 10: AI Video Editor add-on, post length guard (#924, #925).**
- #924: `/api/posts/create` refuses text longer than a picked platform takes
  (`lib/post-length.ts`, which the publishers read too). A 4,839-character
  Telegram post had saved as Scheduled and failed at its time.
- #925: the AI Video Editor (Creator Studio > AI Editor, `/create?tab=ai`).
  Joshua: an add-on priced so heavy use still profits. Not yet run end to end
  with a real payment and a real Gemini video answer: do one live (a $1.99
  top-up is the cheapest proof), and watch `[video-edit]` logs.
  Dec 13, Stripe test mode on a local server with a throwaway account (deleted
  after): the $1.99 checkout paid with 4242, the server found the payment by
  metadata (`packsBought: 1`, 20 edits; "Check again" shows it once Stripe's
  search catches up), and a failed analysis gave the edit back. The Gemini
  answer was not reached: `.env.local`'s `GEMINI_API_KEY` is stale
  (`API_KEY_INVALID`); production's is valid (`/api/admin/health` ok, and the
  AI routes read the same variable). Left: one real Gemini video answer.
- Failed posts and payments, read Dec 10: 4 failed posts in 14 days, all
  Telegram (2 outside bot setup, 1 before #893, 1 too long, fixed by #924);
  Stripe live showed $8 succeeded, none failed. Stripe's dashboard is signed
  in only on Joshua's other browser.

**Pick up here (updated Dec 9, 2026).** #786 through #920 are merged.

**Dec 9: blog claims cleared.** `verify:content -- --db` reads 0 findings. Eight rows fixed with Joshua's yes (backup in his home folder, `socialmate-blog-backup-2026-12-09-claims.json`): the five tax posts now quote 2026 figures from irs.gov and ssa.gov (Section 179 $2,560,000, 100% bonus depreciation, QBI $201,750 / $403,500, SS wage base **Dec 9: dependencies, Speed Insights, the blog index (#917 to #920).**84,500, SEP $72,000, mileage 72.5 then 76 cents), and three X lines say "X posts". The other 37 are accepted as `dbOnly` entries with reasons. Mastodon video closed untested live (Joshua: assume it works).

**Dec 9: dependencies, Speed Insights, the blog index (#917 to #920).**
- `npm audit` reports 0. next-intl was removed (#917: nothing imported it).
  zod under inngest is forced to 4.6.7 (#918) and gaxios under gcp-metadata
  to ^7.3.1 (#919), both npm overrides in package.json; inngest loads zod
  through `zod/v3`, which zod 4 still ships. Keep the overrides until inngest
  itself depends on safe versions.
  The first scheduled post after all three (c43a91f4, X and Bluesky) went
  out at 14:00:02 UTC with both post ids.
- Speed Insights, 7 days to Dec 9: mobile RES 99 (no Poor route), desktop 94.
  `/signup` and `/login` 99 to 100, desktop `/accounts` 98 (was 6).
- `/onboarding` (desktop 65, mobile 67) was traced: TTFB 2.8 to 3.1 s at p75 is
  mostly Google and Supabase redirects. Our callback answers in about 0.2 s
  plus one round of reads; Vercel's 1.7 to 1.9 s callback "duration" includes
  the `after()` bookkeeping that runs once the redirect has gone. No code
  change; a Supabase custom domain is the only lever left and it costs money.
- `/soma/dashboard` (desktop Poor, 9 events) did not reproduce: 0.03 layout
  shift live, all from the sidebar. Left alone.
- #920: `/blog` drew all 707 posts as cards (1.36 MB of HTML, desktop 60). The
  first 30 matches are cards and the rest plain links (`CARD_COUNT` in
  `components/BlogClientList.tsx`), 521 KB, every post still linked. The
  featured card no longer leads with the deli job.
- The Sacred Shelves session could not start: Claude Desktop needs
  `C:\Users\jbost\freelybible` trusted once (open it from New session).

**Dec 8: Next.js 16.1.6 to 16.5.1 (#915).** A sibling app's `next build` refused
16.4.3 for a known vulnerability. `npm audit fix` (no --force) also took inngest
to 3.54.2, which answers an unsigned `GET /api/inngest` with 401: you can no
longer read the function count with curl; use the Inngest dashboard. Left for
their own PRs: nothing now. zod (via inngest) is pinned to 4.6.7 by an
npm override (#918); inngest loads it through zod/v3. The rest of `npm audit` was cleared Dec 9
(#919): OpenTelemetry by `npm audit fix`, and gaxios pinned to ^7.3.1 under
gcp-metadata by an override. `npm audit` reports 0. next-intl was removed Dec 9 (#917): nothing imported it. The newer
React lint rules flagged three spots, fixed (a ref written during render in
Compose, a ref read during render in Creator Studio, a component defined inside
Link in Bio). Checked live signed in: Dashboard, Compose, Queue, Creator Studio,
Link in Bio answer 200.

**Dec 8: the first paying customer since August, and Joshua's Dec 5 calls.**
- A Pro subscriber signed up by email from ChatGPT on Dec 8 (14:46 UTC) and
  was Pro within a minute (real Stripe subscription, workspace reads Pro). No
  connection or post yet: watch their first week.
- Two failed Telegram posts that day were one outside user's bot not being in
  `@snusaedd` ("Chat not found"): their setup, not our code.
- **#913:** the newsletter builds Monday 00:05 UTC and sends `IRIS_PER_DAY`
  (60) a day, one step per part with a sleep between, until the list is done.
  The monthly credits email is unregistered (resync Inngest if it still shows).
  /pricing, Features, AI tools, Settings and all nine languages say monthly
  credits refresh every 30 days and don't roll over (no bank numbers).
- The 69 blog corrections are applied (backup in Joshua's home folder,
  `socialmate-blog-backup-2026-12-09T...json`); `check-blog-render.mjs` clean,
  IndexNow took 910 URLs. `two_factor_dec2026.sql` ran (115 tables, 0 public
  tables without row security).
- A real 13 MB video went out from socialmatehq to Discord and Telegram
  (post `eee7a0ba`, published on both). Mastodon isn't connected on that
  account; closed Dec 9 without a live test (Joshua: assume it works).
- **#914:** a reopened draft keeps its media when scheduled or saved, a plain
  draft save keeps media, a saved file can be removed (with its Unsplash
  credit line), and a scheduled post stores media in its insert.
  `scripts/test-draft-media.mjs` holds it.

**Dec 5: automatic emails skip people who said no (#912).** An unticked
newsletter or an "unsubscribe" reply now stops the weekly digest, the
"stopped posting" check-ins, the sign-up tips after day 0 (the day-1 note in
the app still shows), the monthly credits email and every admin one-off and
newsletter route (`lib/email-optouts.ts`; `scripts/test-email-optouts.mjs`
fails on a new list sender that doesn't ask).
- The monthly credits email goes only to confirmed outside accounts, no longer
  says credits "just reset" (they refill 30 days after each account's last
  refill), and runs at 23:45 UTC on the 1st, like the newsletter.
- Settings: the low-credits switch says it's an in-app note and now turns it
  off; a switch that fails to save no longer says "Saved".

**Dec 5: the sign-up emails quoted old prices (#911).** The day-7 email told
every new account Pro was $5 (it's $8) with 200 X posts "instead of 50" (150;
Free has none), and the day-3 email claimed what "most users" do. Numbers come
from `lib/plan.ts` now. `verify:content` had read the file and missed it
because the price sat inside `<strong>`; it strips inline tags first now.
`scripts/test-signup-emails.mjs` holds the sequence.

**Dec 5: Settings shows the real credit balance (#910).** The AI Credits box
printed typed numbers ("100 / 100" for Free, a bank of 150). It shows the
monthly balance against `PLAN_AI_CREDITS` now, and the AI tools page shows the
balance without "/ 75". Also fixed: the low-credits notice (`?tab=Credits`),
the welcome email's "Connect your first account" and a SOMA connect link all
opened Settings > Profile. `scripts/test-settings-screen.mjs` holds it, and
fails on any link to a settings tab that doesn't exist.

**Dec 5: the newsletter says only what happened, and "no" is honored
(#909).** Joshua's June 13 ask for IRIS: "what shipped" from real changes.
- `lib/iris-dispatch.ts`: "what shipped" is the changelog entries of the last
  7 days (moved to `lib/changelog.ts`, which /changelog prints), numbers are
  outside accounts only, "what's next" is Meta's review. Gemini writes only
  the opener, a tip and the sign-off, and words with a link, price, platform
  we can't post to or unannounced feature are swapped for plain ones. The
  admin's draft button follows the same rules. **So log user-facing changes
  in `lib/changelog.ts`, first sentence standing on its own.**
- The newsletter now skips unconfirmed addresses and "unsubscribe" replies,
  and the "come back" emails (days 7, 14, 30) skip anyone who replied
  "unsubscribe" or turned the newsletter off (`lib/email-optouts.ts`). The
  14-day one had announced Creator Hub.
- **Dec 6, after 23:45 UTC:** read `/admin/iris` (the FYI email is refused
  once the day's quota is spent). Resync Inngest first if the deploy didn't.

**Dec 4, night: video to Telegram, Mastodon and Discord.** Found while writing
about cross-posting: no video had ever been posted to any of the three (17
video posts, all to YouTube, LinkedIn, X and Bluesky).
- Mastodon posted before the instance finished processing (v2 media answers
  202; the code waited on 206), and dropped a refused video and sent the text
  alone. It waits now (`uploadMastodonMedia`).
- Telegram got videos by address, which stops at 20 MB. They are uploaded now
  (50 MB).
- Discord takes 20 MB on servers without boosts: the refusal says so, and
  Compose says it under the attach button.
- Tested against mocked APIs (`scripts/test-publish-video.mjs`); a real video
  went to Discord and Telegram on Dec 8. Mastodon was closed Dec 9 untested live, on Joshua's call.

**Dec 4: YouTube is open to everyone (#904, #905).** Google approved the OAuth
verification for `youtube.readonly` and `youtube.upload` (project
socialmate-youtube-engine), and Joshua asked for users to be able to use it.
Any change to the consent screen, a logo, or a new scope needs verification
again.
- **#904, what had to be there first:**
  - `lib/youtube-limits.ts`: 3 uploads a day and 30 a month per account owner,
    every plan, counted as `youtube_upload` rows in `usage_events`. The day is
    YouTube's (Pacific time). The publisher takes a slot before sending and
    hands it back if no video arrives; `/api/posts/create` refuses a schedule
    past the limit. Change the two constants to change the numbers.
  - Compose, when YouTube is ticked, asks for a title and "made for kids" and
    shows YouTube's certification line (API Services Terms 9.1) and our limits
    (`components/YouTubeVisibility.tsx`). The Terms bind uploads to YouTube's
    Terms of Service.
  - YouTube is refused for a post with no video, an over-long description, a
    repeating post or an A/B test. The evergreen recycler leaves it out.
  - Post Now saves the post's media now, so Retry can send it.
  - `scripts/test-youtube-limits.mjs` and `test-youtube-audit.mjs` hold these.
- **#905 opened it.** `YOUTUBE_CONNECT_OPEN` and
  `NEXT_PUBLIC_YOUTUBE_CONNECT_OPEN` are set in Vercel (Production). YouTube is
  in the live list in `lib/site-facts.ts` (free, video only), and every count
  moved to 8 live, 7 free: pages, the nine locale files, llms.txt,
  ai-plugin.json and the share image.
- **Watch the first outside uploads** (`usage_events` `youtube_upload` rows and
  failed posts naming YouTube).
- **Dec 5, the copy PR:** the site stopped claiming things it doesn't do
  (post to every platform at once, uncapped accounts and the rest), YouTube is
  named where it works, `/integrations` says Webhooks by Zapier needs a paid
  Zapier plan, llms-full.txt answers a Shorts question, and six YouTube posts
  were added to `blog_posts` (`/blog/schedule-youtube-videos-free`,
  `how-to-schedule-youtube-shorts` and four more).
- The 69 older blog post corrections and the draft media fix are done (Dec 8, above).

**Dec 4: the speed pass found nothing left to fix (a font change was tried and
reverted).**
- Joshua's Dec 3 screenshots (last 24 h, before #890 to #897): `/login`'s slow
  paint was the cookie bar (fixed, #892). `/onboarding` and `/accounts` wait on
  the sign-in redirects. The slow countries (Brazil, India, Argentina) are
  distance and slow networks. Live public pages measured 0.4 to 0.7 s on a
  laptop and 1.5 to 2.5 s on a slow phone from the US.
- #899 stopped preloading the mono font. A local build said first paint was
  0.2 to 0.4 s sooner. On the live site it was not (1.67 s against 1.69 s on a
  slow phone), and labels jumped when the font arrived (layout shift 0.008 on a
  phone, 0.02 on a laptop), so it was reverted.
- **A local speed test says little about network order.** `npm start` serves
  HTTP/1.1 and the live site HTTP/2. Measure a loading change on the live site,
  or a preview, before calling it faster.
- Field numbers, read Dec 4 for the last 24 h, are too thin to act on. No
  code changed.
  - Desktop: RES 87. `/` scored 45, with a 3.1 s time to first byte (p75, 10
    events). It serves from cache in 0.2 s from here, so the wait is likely
    before the request reaches us (not proven).
  - Mobile: RES 80, no Poor route. `/onboarding` scored 53 on 6 events. The
    368 ms INP is 2 events.
  - Read them again with more days in them before Speed Insights Plus ends
    Dec 19.

**Dec 4: an X Booster bought without Pro can be used now.** Joshua: "yes, do
it all".
- /pricing sells the packs with "No subscription required" and the publisher
  spent one for a Free account, but Compose, campaigns and go-live alerts never
  let Free pick X. Nobody held a pack, so nobody was stuck.
- Free with booster posts can pick X (`lib/x-posting.ts`, `canPostToX`). Each
  post spends one and gets it back if X refuses (`lib/x-booster.ts`). X is
  never ticked for you on Free. The post routes refuse X on Free without one
  and link to the packs.
- Two dead ends on the way to buying: every `?tab=plan` link (pricing's "Get
  Spark", the Dashboard) opened Profile, and the packs sat below the first
  screen even on the Plan tab.
- If boosters should be for paid plans only instead, change `canPostToX` and
  the /pricing and FAQ copy.
- `scripts/test-x-booster.mjs` holds it.

**Dec 4: two-factor is enforced, not just asked (#897).** Joshua: "yes, do it
all".
- Only the sign-in form asked for the code. A password alone made a session
  that every app page and API route accepted, so opening /dashboard skipped it.
- `lib/mfa.ts` holds the rule: an account with a verified factor is signed in
  only after the code ("aal2"). Every server check goes through
  `getSignedInUser()`, `proxy.ts` sends app pages to the code screen, the
  sidebar covers screens the proxy doesn't match, a password reset asks for the
  code, and the code screen says how to get help with a lost authenticator.
- Found on the way: after a password sign-in the sidebar kept what it read
  while signed out (placeholder workspace, Free) until a reload. Both sign-in
  paths load the app afresh now.
- `supabase/two_factor_dec2026.sql` ran Dec 8 (115 tables). Re-run it after
  adding a table with row security.
- Walked on a local stand-in. One outside account has two-factor on; the admin
  account does not. If someone loses their authenticator, remove the factor
  with the admin API after checking it is really them.

**Dec 4: the connect windows work on phones (#896).** The rest of the Dec 3
polish list.
- Bluesky, Mastodon and Discord windows sit above the cookie bar, Bluesky and
  Mastodon scroll and don't capitalize handles.
- A pasted Mastodon profile link or `@name@server` handle connects now
  (`lib/mastodon-instance.ts`, shared by the window and the route).
- /accounts no longer shows Free an X row reading "0 / 0".
- Found: an X Booster is sold to Free ("No subscription required") but Compose
  never lets Free pick X. Nobody holds one. Joshua's call (`TODO.md`).
- `scripts/test-connect-screens.mjs` holds it.
- Left from the Dec 3 list: 2FA is only enforced on /login (a real fix touches
  proxy, API routes and maybe RLS: ask first), then the rest of the Speed
  Insights list before Speed Insights Plus ends Dec 19.

**Dec 4: the sign-in screens no longer leave people stuck (#895).** The
sign-in half of the Dec 3 polish list.
- /login sends a signed-in visitor on (`lib/login-forward.ts` stops a bounce
  loop), and asks for the 2FA code instead if one is set up and not entered.
  /invite on the wrong account signs out first, since /login would otherwise
  forward them straight back.
- "Confirm your email" says an existing account gets no email; a wrong password
  points at Google; app browsers (TikTok, Instagram and so on) get a note above
  the Google button; /login's sign-up link keeps `?redirect=`.
- Team invites are stored lowercase: an invite typed with capitals could never
  be accepted (none had been).
- Left: email confirmation and magic links drop `?redirect=` (the Supabase
  template doesn't pass it), and 2FA is still enforced only on /login.
- `scripts/test-sign-in-screens.mjs` holds it.

**Dec 3, night: the Sunday newsletter no longer uses up the day first (#894).**
Joshua: "Yes, move it".
- Resend's free plan allows 100 emails a UTC day and the weekly newsletter
  goes to about 280. At 20:00 UTC that left nothing for other email until
  midnight UTC, sign-up confirmations and password resets included (the same
  Resend account since Nov 29). Inferred from our own emails that never came
  on newsletter Sundays; Resend's log was not read.
- It runs at 23:45 UTC now (6:45 PM Eastern in winter), starting Dec 6, so
  only the last 15 minutes of the UTC day wait behind it.
- Settings said it comes every two weeks. It is weekly, fixed in all nine
  languages.
- Both senders (the weekly job and the admin send) count a batch only when
  Resend takes it, and log a refusal as `[mail] ... rejected`.
- `scripts/test-iris-schedule.mjs` and `scripts/test-bulk-email.mjs` hold this.
- The invented "what shipped" was fixed Dec 5 (#909, above).

**Dec 3, night: no first post that can only fail (#893).** The second find of the
sign-up pass.
- Discord and Telegram now need a channel everywhere the "can it go out?"
  check runs (post routes, Dashboard, Queue, streak). The refusal says where
  to add one. A read-only check first: none of the Discord or Telegram posts
  sent in 45 days would have been refused.
- Setup saves X-on-Free and channel-less posts as drafts and says why; the last
  step links to the channel picker. The Telegram form takes the channel, checks
  the bot can post there before saving anything, and saves the destination.
- The Destinations page now saves the workspace with a channel.
- Walked on a local mock, phone size (375 and 320 px).

**Dec 3, night: the cookie bar comes with the page (#892).** Joshua's Speed
Insights screenshots. On a local production build, phone on slow 4G, /login and
/signup finish painting at about 1.4 s (4.1 to 4.2 s live before). The
sign-up, sign-in and setup screens leave room under it, and a refused Google
press scrolls the Terms box above it.

**Dec 3, night: setup survives the trip to a consent screen (#891).** Joshua
asked for the sign-up path to work on every screen size.
- Setup connects in the same tab now. It saves its step, answers and draft
  post (`sm_setup_v1`, 24 h) and sets `sm_setup_return`; `proxy.ts` sends that
  one callback from /accounts back into setup. A refused connect lands on step 3
  with the reason (`lib/connect-errors.ts`). Discord still picks its channel on
  /accounts, then comes back.
- Setup's pre-ticked newsletter box no longer turns a "no" into a yes, and a
  Google sign-up's unticked box is saved (`sm_newsletter_no` cookie).
  The accounts that had unticked before this and were still on the list were
  switched off on Dec 3, with Joshua's yes.
- X, TikTok and Threads marks take the text color (they were invisible on white
  buttons and light cards). Setup's date and time stack on narrow phones.
- Walked on a local mock (no production data): phone dark and light, tablet,
  desktop. `scripts/test-setup-flow.mjs` holds it.
- Next: sign-in polish (/login for a signed-in visitor, a notice in in-app
  browsers), then the rest of the Speed Insights list before Plus ends Dec 19.

**Dec 3, evening: the sign-up page's Google button (#890).** Found reading the
day's 8 outside signups (the most in two weeks, all recorded and signed in).
Since late September 16 accounts had pressed Google 3+ times in a row on
/signup while signed in. A refused press now shows the message and the Terms
box under the button, and signed-in visitors go to the dashboard (or a safe
`?redirect=`). Signed-out refusals only reach GA4. Later: see whether
`needs_terms` presses are followed by a sign-up, and whether to drop the box
for Google ("By continuing you agree"), which is Joshua's call.

**Dec 2: Google's first email about the YouTube verification (#886).** It came
Nov 30 (3:39 PM Eastern, signed by google.com) and asks for a reply from
socialmatehq@gmail.com, or a Cloud Console update, before the review goes on.
Joshua sent screenshots of it on Dec 2; the submission was audited against its
checklist that evening (the list and the reply are in `YOUTUBE_SETUP.md`).
- **Covered:** scope justification, the demo video, a live app, and the privacy
  policy's data access, use, protection, retention and deletion, and Limited
  Use statement. Both scopes are sensitive, so no CASA; the AI/ML and data
  portability items don't apply.
- **Gaps:** `/privacy` never said who receives YouTube data (one Data Transfer
  sentence added in #886, live that evening, and a test holds it), and the submission had no test
  credentials or steps to reach the integration (it had only offered a
  reviewer login on request).
- **Sent Dec 2, 11:26 PM Eastern, without the password:** the draft had a
  `PASTE_PASSWORD_HERE` line for Joshua to type over, and it went out as
  written.
- **The password went Dec 3, 8:04 AM Eastern**, in a follow-up on the same
  thread that a script on his PC built.
- **Google approved it Dec 4** (about 12:32 AM Eastern). The next steps,
  including changing the review login's password, are in the Dec 4 entry
  above and `YOUTUBE_SETUP.md`.
- **The review login couldn't have connected YouTube:**
  `YOUTUBE_REVIEWER_EMAILS` did not exist in Vercel, though the Nov 29
  submission had offered reviewer logins. Added Dec 3 (Production) and live
  that morning: the site then showed the login the Connect button.
- **Vercel from a session:** it is signed in on Joshua's other Chrome window
  (another email than Gmail's). Adding a variable saves at once; revealing a
  value or pressing Redeploy asks for an emailed code, which is his, so a
  merge to main is how a change gets deployed.
- **A wording limit:** the policy's "OAuth tokens ... are stored encrypted at
  rest" holds because the database's storage is encrypted (Supabase, on AWS).
  The code does no separate encryption of token columns, so don't write copy
  that says the app encrypts tokens itself.

**Dec 3: X cards carried the home page's words, and 11 public pages shared as
the home page (#884).** Found by reading the share tags of all 904 sitemap pages
(live, Dec 3, 00:24 UTC), after #882 had checked only that the image was there.
- **What was wrong:** the root layout's `twitter` block named a title and a
  description. Next fills a missing twitter title and description from the
  page's own `openGraph`, but only when the merged `twitter` object has none, so
  every page that set `openGraph` and no `twitter` inherited the layout's. 138
  pages (100 `/vs` comparisons, 14 guides, 9 tools, 15 others) shared on X as
  "SocialMate: Free Social Media Scheduler" under their own picture, with the
  home page's description (22 more differ only because they set a shorter X
  description of their own, on purpose). Separately, 11 public pages set a
  title and a canonical but no `openGraph`: /about, /faq, /changelog,
  /integrations, /soma, /studio-stax, /guides, /privacy, /terms, /signup and
  /meta/data-deletion. Their link preview was the home page's title and
  description, and `og:url` named the home page (Facebook counts a share at
  that address and may show that page's card).
- **The fix:** the layout's `twitter` block keeps the card type, the share image
  and the creator, and names no title or description. Each of the 11 pages has
  its own `openGraph` (title, description, url, `OG_IMAGES`); `/guides` and
  `/soma` use `url: './'` (the address of whichever page is shared) because
  routes under them inherit the layout. The layout's `openGraph` title,
  description and url stay as the fallback for the home page and its locale
  pages, whose canonical is the English home page; the home page's own meta
  description is the hero line, which makes a poor card.
- **Held by tests:** `scripts/test-og-images.mjs` fails when the layout's
  `twitter` block names a title or a description. The crawl now reads
  `og:title`, `og:description`, `og:url`, `twitter:title` and
  `twitter:description` and lists three things: a page whose X title or
  description is the home page's while its own `og:` text is not, a page whose
  `og:title` is the home page's though it has its own `<title>`, and an
  `og:url` that names another path than the page's canonical (compared by path,
  so a local build works). Exit codes are unchanged. `scripts/test-crawl-site.mjs`
  has 3 new tests; a scratch copy of the crawler was broken 12 ways and the old
  layout was run against the guard, and every one was caught.
- **Before and after, in the crawl's own terms:** the first 200 sitemap URLs on
  the live site, Dec 3 (before the deploy): 137 pages whose X card said the home
  page's words, 11 link previews that were the home page's, 10 `og:url`s naming
  another page. A local production build with the fix, all 904 pages: every one
  answers 200, all three lists are empty, none lacks an `og:image` or
  `twitter:image`, no structured-data problem.
- **Checked:** a local dev server on 14 pages (the 11, `/vs/buffer`,
  `/tools/character-counter`, `/`, `/de` and a guide): the X title and
  description equal the page's own `og:` text, `og:url` is the page's address,
  the home page and `/de` are unchanged, and a guide keeps its own text.
  `npx tsc --noEmit`, eslint on the touched files (0 errors), `npm test` (60 of
  60) and `npm run build` pass.
- **Live after it deployed (Dec 3, about 00:45 UTC, within three minutes of the
  merge):** `/vs/buffer`, `/about`, `/guides`, `/soma` and
  `/tools/character-counter` each say their own words on X and in the link
  preview, with `og:url` at the page's own address; `/` and `/de` are
  unchanged. The full crawl read 904 of 904 answering 200 and printed 0 for all
  three lists (X cards with the home page's words, link previews that were the
  home page's, an `og:url` naming another page), 0 pages without `og:image` or
  `twitter:image`, 0 structured-data problems, 0 slow pages and 0 duplicate
  titles.
- **Still Joshua's:** Facebook and LinkedIn cache a card for days, so a link
  already shared keeps its old card until its owner re-scrapes it (Facebook's
  Sharing Debugger, LinkedIn's Post Inspector). IndexNow is not needed: no page
  text changed, only share tags.
- **Left on purpose:** the home page and its locale pages share the layout's
  text. `/privacy` and `/terms` still have meta descriptions of 63 and 58
  characters, and 35 pages' descriptions run over 200.

**Dec 2: the crawl reads structured data and share tags (#883).** #881 and #882
were found by a one-off read of every page's JSON-LD and `og:` tags, and nothing
would have found the next one. `scripts/crawl-site.mjs` now reads them on every
page it visits, so the check is `node scripts/crawl-site.mjs` and not a script
someone has to remember.
- **Structured data** (`SCHEMA_PROBLEMS`): a JSON-LD block that does not parse
  (an engine drops the whole block); an Article, BlogPosting or NewsArticle with
  no headline, no description, no date, a date that is not ISO 8601 or not a
  real day (`Date.parse` alone takes "Mar 1, 2026" and rolls "2026-02-30" over to
  March), or a date more than a day ahead; a FAQPage with no questions, a blank
  question or answer, or markdown showing through (`**`, `](`, `###`). Text that
  only looks like markup, such as Discord's `<t:123>` on
  `/tools/discord-timestamp`, is not flagged.
- **Share tags:** a page with no `og:image` or no `twitter:image`, then one GET
  for each distinct image address (at most 20) to see that it answers 200 as an
  image with a body. A link preview treats a 404 image like a missing tag. This
  site's own address is asked on the origin being crawled, so a local build
  checks its own file.
- **The report** prints the pages with no JSON-LD, the pages with a problem and
  which, the structured-data types by page count (a type dropping to zero shows
  there), the pages without each share tag and the image check. Exit codes are
  unchanged: 1 only for a sitemap URL that does not answer 200, because the rest
  are leads.
- **Tested:** `scripts/test-crawl-site.mjs`, 26 tests, an example and a near miss
  for every structured-data problem (a new one needs an example, as with the
  text patterns). A scratch copy of the crawler was broken 12 ways (a date that
  is not a day accepted, a display date accepted, no future check, a width
  taken for the image, a web page passing as an image, an image counted twice, a
  FAQ never checked, a block that fails to parse ignored, a request that sends a
  method, and others) and the tests caught every one.
- **First live run (Dec 2, 14:50 UTC, after #882 deployed):** 904 of 904 answered
  200. No page lacked JSON-LD, `og:image` or `twitter:image`, and no block had a
  problem. Types by page: Organization, SoftwareApplication and WebSite 904 each,
  Article 702, FAQPage 146, WebApplication 8, WebPage 2, CollectionPage 1,
  DefinedTermSet 1. The one share image (`/og-image.png`, 214 KB) is named by
  all 904 pages. Left in its output, on purpose or as leads: `/guides` (no
  canonical, on purpose), `/privacy` and `/terms` (descriptions of 63 and 58
  characters), 35 descriptions over 200, and `/signup` under the thin-text line.
  The report is written to the scratchpad with `--json`, not committed.
- **Not checked:** BreadcrumbList. Two pages carry one, nested under their
  WebPage as `breadcrumb` (`/glossary`, `/grants`), which the by-type count
  above never shows (it counts top-level types only). Blog posts have none, and
  their visible trail is "Blog → category" with the category a label, not a
  link, so markup would describe a trail the page does not show; add one only
  with a real trail. A page's share text and `og:url` are read since #884.

**Dec 2: 167 pages were shared as a bare link, with no picture (#882).** The same
read of the tags on all 904 sitemap pages found 167 with no `og:image`: every
`/vs` comparison (100), 31 `/for` pages, 14 guides, the free tools and about a
dozen others.
- **What was wrong:** Next.js replaces a page's whole `openGraph` object instead
  of merging it into the layout's. The root layout names the share card, and
  these pages set only a title, a description and a URL, so the image was
  dropped. Shared on LinkedIn, Facebook, Discord, Slack or iMessage, each was a
  bare link. X was spared: the layout's separate `twitter` image is inherited.
  Every page answered 200 and nothing errored, which is why no crawl of status
  codes or claims had seen it.
- **The fix:** `lib/og-image.ts` (`OG_IMAGES`) is the one place that names the
  card and its size. The root layout takes it from there, and the other 139
  files that set their own `openGraph` got `images: OG_IMAGES`, added with the
  TypeScript parser by position (nothing was left for a person).
- **Held by a test:** `scripts/test-og-images.mjs` parses every `.ts` and `.tsx`
  file under `app/` and fails on an `openGraph` object with no `images` (a
  spread is not an image); on the old `app/` it fails and lists 139 files.
  `scripts/test-og-image-facts.mjs` now reads the card's size from
  `lib/og-image.ts`. A new page that sets `openGraph` takes
  `import { OG_IMAGES } from '@/lib/og-image'` and `images: OG_IMAGES`.
- **Checked:** a local production build, every sitemap page: 904 of 904 answer
  200, none lacks `og:image` or `twitter:image` (167 lacked the first).
  `npx tsc --noEmit` is clean and `npm test` passes.
- **Fixed in #884:** a page that sets only `openGraph` inherited the layout's
  `twitter` title and description, so an X card for `/vs/buffer` read "SocialMate:
  Free Social Media Scheduler", not the comparison's own title (see the Dec 3
  entry).
- **Live after it deployed (Dec 2, 14:50 UTC):** the crawl above read 904 of 904
  pages with an `og:image` and a `twitter:image`, all naming one file that
  answers 200 as a 214 KB PNG. IndexNow took all 904 URLs (200). Facebook and
  LinkedIn cache a link's preview for days, so a link someone already shared may
  keep showing no image until their debuggers are asked again (Joshua's
  accounts).

**Dec 2: no blog post told a search engine when it was published (#881).** Found
by a one-off read of the structured data on all 904 sitemap pages: every
JSON-LD block parsed, and the Article, FAQPage and BreadcrumbList blocks were
checked for the fields a search or answer engine uses. `datePublished` was
missing from all 702 Article blocks.
- **What was wrong:** the post page's Article schema (headline, description,
  author, publisher, `mainEntityOfPage`) and its Open Graph carried no date at
  all, so an engine had to guess a post's age from its page text. The date was
  on the page the whole time (`post.date`, and `published_at` for database rows).
- **The fix:** `lib/blog/dates.ts` (`postPublishedISO`, `isoDateFromDisplay`)
  turns the database timestamp, or a static post's "Mar 1, 2026", into ISO. The
  page adds `datePublished` to the schema and `og:type=article` with
  `article:published_time` to Open Graph. Static posts get a date, database
  posts the full timestamp.
- **No `dateModified`, on purpose:** `blog_posts.updated_at` exists but nothing
  keeps it. The Oct 15 accuracy sweep edited 126 rows and neither of its days is
  among the days the column shows edits on, so it would call a corrected post
  "modified" on the wrong day. Add one when something records real edits.
- **Checked:** all 650 rows have a parseable, past `published_at` (Mar 3 to Nov
  27, 2026). A local production build shows `datePublished`, `og:type` and
  `article:published_time` on a static post and two database posts.
  `scripts/test-blog-dates.mjs` has 6 tests, and its wiring test fails on the old
  page; every post kept in code must have a date it can read.
- **The same read also found:** 167 pages with no `og:image` (every `/vs` page,
  31 `/for` pages, 14 guides, the tools). A page that sets its own `openGraph`
  replaces the root layout's whole object, image included. That is #882, above.
- **Live after it deployed (Dec 2):** the extended crawl (#883) found all 702
  Article blocks with a headline, a description and a real ISO date, none ahead
  of today, and no JSON-LD problem on any of the 904 pages.

**Dec 2: /signup sent a blank screen until its JavaScript ran (#880).** The one
page of the 904 that the logged-out crawl flagged with no `<h1>` and about 30
characters of text.
- **What was wrong:** `/signup` reads `useSearchParams()` (the `redirect`, `from`
  and `ref` it carries), so Next does not prerender it, and its Suspense
  fallback is the HTML the server sends. The fallback was an empty dark `<div>`,
  so a phone painted nothing until the whole bundle had hydrated. It is the
  Nov 20 rule again (a skeleton with no text is not a paint): `/login` already
  had its skeleton, `/signup` never did.
- **The fix:** `app/signup/SignupSkeleton.tsx` is the page's real first screen:
  the same shell as `AuthShell` (outer grid, heading style, "Sign in" link), the
  real "Create your account" heading and sub line, and quiet placeholders where
  the form goes. `page.tsx` uses it as the Suspense fallback and `loading.tsx`
  as the route-transition skeleton, so the two cannot drift apart.
- **Checked on a local production build:** the prerendered HTML carries the
  `<h1>`; the page hydrated into the form with no layout shift (CLS 0, first
  paint 312 ms on a fast desktop); a typed email survived hydration; and
  pressing Create account with the Terms box unticked shows its message with no
  network call, so no account was made. A copy of the server HTML with its
  scripts removed shows the heading, the sub line and the field placeholders.
- **Tested:** `scripts/test-signup-first-paint.mjs`, 4 tests, 3 fail on the old
  files: the fallback carries the form's own headline, the skeleton uses
  `AuthShell`'s classes, and no `app/**/page.tsx` may hand the server an empty
  Suspense fallback.
- **Not measured:** a real phone. `signup_viewed` is sent from an effect in the
  page (`app/signup/page.tsx`), so it fires after hydration and a visitor who
  left before the form appeared never showed in the funnel. Speed Insights Plus
  ends Dec 19, so compare `/signup`'s mobile numbers before then.
- **Live after it deployed (Dec 2):** `/signup` has left the crawl's `<h1>` list
  (all 904 pages have one). It is still on the thin-text list, at 112 characters
  (about 30 before): the form arrives with the JavaScript, so a short server page
  is expected there.

**Dec 2: the crawl that found #876 and #878 is a script now (#879).**
`scripts/crawl-site.mjs` (Commands table above) reads every sitemap URL logged
out, five at a time and GET only, and lists what looks wrong: a URL that doesn't
answer 200 (the only thing that fails its exit code), a missing or different
canonical, noindex, a short or long meta description, an `<h1>` count that isn't 1,
thin text, slow pages, duplicate titles, and visible text that shows markup or a
retired price. `KNOWN_ON_PURPOSE` names the five pages that match a pattern on
purpose (the "Under $5/Month" post and its blog card, three syntax examples).
- **First run on the live site after #878 deployed:** 904 of 904 answered 200,
  nothing reads wrong, `/changelog` has its canonical, and none of the 24
  tagline posts is under 70 characters.
- **Still in its output:** `/guides` (no canonical, on purpose), `/privacy` and
  `/terms` (descriptions of 63 and 58 characters) and 35 pages whose description
  is over 200 characters (mostly `/for` pages; a result cuts them off).
  `/signup`, whose HTML had no `<h1>` and almost no text, is #880 above.
- **Tested:** `scripts/test-crawl-site.mjs`, 15 tests against a fake site. Each
  pattern fires on an example and stays quiet on a near miss, the crawl sends
  only GETs with the honest user agent, never more than the set number at once,
  and a redirect, an error and a feed are each recorded as what they are.

**Dec 2: 24 blog pages went to search with a tagline as their description
(#878).** Found by the same logged-out crawl as #876, which also read each
page's `<meta name="description">` and canonical.
- **What was wrong:** 24 posts keep a one-line tagline as their excerpt ("Stop
  guessing what content works. Test it."). It suits a blog card, but it was also
  the page's meta description, Open Graph and Twitter text and the Article
  schema's description, so 22 pages measured under 70 characters (eight under
  50) and Google wrote its own.
- **The fix:** `describeForSearch` (`lib/blog/describe.ts`) uses an excerpt of
  70 characters or more as written, and carries a shorter one on into the
  post's opening paragraph, ending on a full sentence inside 155 characters when
  one is long enough. The post page uses it for all four; the blog cards and
  the feed keep `describePost`, so the tagline still reads as written there.
  `/changelog` had no canonical and has one now.
- **Checked:** a read-only dry run over all 650 rows: 24 descriptions change,
  none is empty or carries markup, and the 173 rows whose excerpt is over 156
  characters (used as written; a result truncates them) are untouched. No row
  was edited. `scripts/test-blog-html.mjs` has 2 new tests, and both fail on the
  old code.
- **Left on purpose:** `/guides` is the only other page with no canonical; its
  layout says why (a guide that doesn't set its own would inherit the hub's).
- **After it deploys:** the pages are SSG, so the deploy regenerates them. Read
  a few `<meta name="description">` values, then `node scripts/indexnow-submit.mjs`.

**Dec 2: browser push, fixed before its first user (#877).** `push_subscriptions`
has never held a row, so push had never run for a real person (the August
index fix made a subscribe possible; nobody has turned it on since). Reading
why found four bugs waiting for the first one who tried:
- **Two browsers broke push for both.** `/api/notifications/send` and `/test`
  read the subscription with `.maybeSingle()`; the table has one row per
  device, so a second browser made that read fail with "multiple rows".
- **Settings said "Active" when nothing was saved.** The hook ignored the
  answer to `/subscribe`, and the Send test button threw its answer away, so a
  working push and a broken one looked the same.
- **Turning push off in one browser deleted every device's row.**
- **The permission request came after an `await`,** which Safari and Firefox
  ignore. It is now the first thing the click does.
- **The fix:** `lib/web-push-send.ts` (`deliverPush`: at most 10 rows, devices
  the push service calls gone deleted for that user only, every database error
  logged, no endpoint ever logged), `lib/web-push-server.ts` (`vapidSender()`:
  missing keys answer "Push is not configured"; the VAPID subject now defaults
  to the support address, not an `@socialmate.studio` one), `lib/push-messages.ts`
  (what Settings says), the four `/api/notifications` routes, the hook and the
  Settings tab. `/unsubscribe` takes `{ endpoint }` (none still means all, for
  pages opened before the deploy); `/subscribe` checks the subscription and
  keeps 10 devices per account (409 past that). `sendTest()` saves this
  browser again, once, when the account holds none.
- **Tested:** `scripts/test-push.mjs`, 20 tests, 5 of them fail on the old
  routes, hook and Settings. **Not tested: a real subscription.** It needs
  Chrome or Firefox: Settings > Notifications > Turn on > Send test, then
  `push_subscriptions` should hold one row. The built-in browser can't (no
  push service). The admin's feedback push (`app/api/feedback/route.ts`) has
  its own loop and was not touched.

**Dec 2: 371 of 702 blog pages printed their own markup (#876).** Found by
crawling the sitemap logged out and reading each page's text, not its status
code. Nothing errored: the pages showed `**Label.** text`, `### Step 1`,
`[label](/path)` and tables drawn in pipes to every reader and crawler.
- **What was wrong:** the post page's line reader knew three shapes (a `## `
  heading, a line bold from end to end, a `- ` bullet). 450 of the 650
  `blog_posts` rows and every post kept in code are written as lines, and 371
  of the 702 blog pages used something else (counts overlap): a bold label
  opening a line (248), bold inside a bullet (106) or a numbered line (82),
  `### ` headings (51), tables (17), code spans (20), italics (18), and the
  `**[Start free](/signup)**` call to action that ends many posts, a bold line
  that held a link. #844 fixed the other 200 rows (stored as HTML) on Nov 27;
  this was the content source it never opened.
- **The fix:** `lib/blog/markdown-lines.ts` (`linesToBlocks`, `parseInline`)
  reads a body line by line into the same block shapes `html-blocks.ts` uses,
  and the page draws them with its own elements (`renderLines`, with
  `renderQuote` and `renderTable` shared with `renderHtml`). Nothing is
  inserted as HTML. A link keeps only a site path, an http(s) address or a
  mailto address; any other scheme (`javascript:`, `data:`) stays text. A
  first-line `# Title` is dropped only when it repeats the post's title.
  Bullets stay one block per line on purpose, so the mid-post call-to-action
  placement in `renderContent` works as before.
- **Checked:** `scripts/check-blog-render.mjs` (new, read-only) reads all 650
  rows through the page's two readers (450 as lines, 200 as HTML): none shows
  markup and no word is lost. A local production build holds 500 pages with
  `<strong>`, 78 `<h3>` and 26 `<table>`, and three posts were read in the
  browser. `scripts/test-blog-markdown.mjs` has 22 tests (two seeded fuzz
  tests, the posts kept in code as a corpus, and a page-wiring test that
  fails on the old page).
- **No row was edited.** The pages are ISR with a day's cache, so the fix
  reaches readers as each page regenerates; `/api/admin/revalidate` and
  IndexNow bring it forward.

**Dec 1: the health check stops crying wolf (#875).** `/api/admin/health` has
answered `ok: false` and `brokenCount: 1` on every call since Pinterest declined
SocialMate, because Pinterest's row asks for two keys that will never be set. A
check that is always red gets read past, so a real missing key (Stripe, Resend,
the Gemini key) would have looked like the usual line.
- The check list and the reading of it moved to `lib/health-checks.ts`
  (`evaluateChecks`). A feature named in `DECLINED_PLATFORM_NAMES`
  (`lib/site-facts.ts`: Pinterest, Reddit) is still listed, with an `expected`
  note and no `breaks`, and is not counted. **`ok: true` and `brokenCount: 0`
  is the healthy answer now; anything else is real.**
- If Pinterest ever approves SocialMate, take it off that list and its two keys
  alarm again by themselves. The match is on the row's name, so a renamed row
  alarms instead of hiding.
- Still presence only (never a value) and the Gemini probe is untouched.
  `scripts/test-health-checks.mjs` has 9 tests; its wiring test fails on the
  old route.

**Dec 1: the daily signup check also checks what the first sign-in leaves
behind (#874).** u/Total-Reasonable asked on Nov 29 for "downstream effects
(welcome email sent, source saved)", and the reply said those go in next.
- Three rules on accounts whose signup was recorded (`missingSteps` in
  `lib/signup-check.ts`). They join the email as a third group, "Recorded, but
  a later first sign-in step left nothing behind":
  - **welcome:** `user_settings.welcome_email_sent` is not true.
  - **source:** the signup event carries a `utm_source` or `referrer_host`, but
    `user_settings` has no `signup_source`, `signup_medium`, `signup_campaign`
    or `signup_referrer`. A direct visitor has nothing to save, so none is
    flagged.
  - **newsletter:** the signup form's box was unticked
    (`user_metadata.newsletter_opted_in === false`) and `iris_opt_in` is not
    false. Only that direction: someone who ticked it and turned it off later
    is safe. It is the urgent one, because the next bulk email would reach a
    person who said no (the Nov 16 batch reached 15).
- **It reads the rows the code writes, not whether an email arrived.**
  `welcome_email_sent` is set just before the sequence is queued, and Resend
  reports a refused send without throwing, so a refused Day 0 email leaves the
  flag set. Proving delivery would mean asking Resend, which this does not do.
- **Replayed read-only through the real module, one run a day for the 45 days
  to Dec 1:** 91 accounts checked, 73 recorded, and 0 of the 73 flagged by the
  new rules (every event that named a source had one saved, and no one who
  unticked the newsletter box was still on the list). The old rules flag the
  same 18 accounts as the Nov 29 replay, and 13 of the 45 days would have sent
  an email, none of them for the new rules. So an email from now on means
  something changed, not a backlog.
- **First live read of #864, #866, #867 and #869 (Dec 2, 04:15 UTC):** the 7
  outside accounts created since Nov 29 (5 Google, 2 email) were all
  confirmed, signed in and recorded, each with its landing page on the event.
  The Nov 30 run would have checked 3 of them and the Dec 1 run 1, with no
  email due; the other 3 are for the Dec 2 run. Not shown: whether an Android
  phone got in, or whether any email signup confirmed in another browser.
- `scripts/test-signup-check.mjs` has 11 tests, and 6 fail on the old code. No
  Inngest resync is needed: same function id and cron, only the handler body
  changed.

**Nov 29: the unread badge over Realtime (#872).** u/Total-Reasonable on
Reddit said polling the bell every minute is the wrong fix and to push it over
Supabase Realtime; the reply said we would.
- Realtime is on for `posts` and `notifications`. The public key gets
  "Subscribed to PostgreSQL" for both, and Joshua's SQL to add them answered
  42710, already members. A first probe with the service-role key was refused
  for both and wrongly read as three live features (the Dashboard, Drafts and
  the sidebar count) never having worked.
- `hooks/useUnreadNotifications.ts` now keeps one Realtime channel per tab on
  the person's own `notifications` rows (INSERT and UPDATE, filtered by
  `user_id`).
  - A change refreshes every badge once per burst. A hidden tab waits until
    it is shown.
  - It polls every minute until Postgres confirms the subscription (the
    `system` message, `modeFromSystem` in `lib/unread-cache.ts`), then every
    15 minutes. Any error puts it back on every minute.
- The Dashboard and sidebar `posts` listeners refresh once per burst (1 s):
  a bulk move or import changes many rows at once.
- `scripts/audit-realtime.mjs` (new) lists every table a `postgres_changes`
  listener names and probes each one with the public key; it exits 1 when one
  isn't served. `scripts/test-audit-realtime.mjs` holds the listened tables to
  `notifications` and `posts`.
- **Checked live Nov 29, about 9:50 PM ET** (built-in browser, signed in as the
  admin on /dashboard, tab visible): zero `/api/notifications/count` requests
  in 70 s, so the badge is in push mode (a poll would have fired). Settings'
  "Send test notification" only sends a web push and writes no notifications
  row, so it cannot test Realtime. The event path, a new row refreshing the
  badge within about a second, gets its first test from the next real
  notification, such as a scheduled post publishing.
- **#872 merged without its second commit.** The correction above (Realtime was
  on; probe with the public key) reached main as #873 on Dec 1, two days late.

**Nov 29: a daily signup check (#870).** A Reddit commenter asked whether the
diff behind #864 would ever run again. Joshua: "Yes, build it".
- `dailySignupCheck` (`lib/inngest-signup-check.ts`, 10:15 UTC daily) lists
  the auth users and checks every outside account that could first sign in
  during the 24 hours before the run, less a 2-hour grace. An email account
  counts from when it confirmed, a Google account from when it was created.
  Windows of runs a day apart meet exactly (`signupCheckWindow` in
  `lib/signup-check.ts`).
- An account with no `funnel_signup_completed` goes in an email to
  socialmatehq@gmail.com, with a link to `/admin/users/<id>`. The email
  splits them into two groups:
  - "Signed in, but never recorded": #864's shape.
  - "Never signed in at all": #869's shape, or someone who confirmed and left.
- No email when every account was recorded. A failed read throws, so a broken
  run shows as failed in Inngest instead of passing as a clean day.
- **Replayed read-only over the 45 days to Nov 29**, it flags the same 18
  accounts the hand-run diffs found (12 email, 6 Google):
  - Never recorded: 11 email signups and 1 Google signup.
  - Never signed in: 5 Google signups and 1 email signup.
  - 13 of the 45 days would have sent an email. Since #864 to #869 those
    shapes should stop, so an email from now on points at a new door.
  - A replay on this PC has to leave out the Meta reviewer login by hand.
    `META_REVIEWER_EMAILS` is only set in Vercel, so `isInternalEmail` can't
    see it locally, and the first replay counted that login as a 12th email
    signup. Production leaves it out.
- `scripts/test-signup-check.mjs` covers it. About 30 runs a month, one or two
  steps each.
- **Live since Nov 29, 20:08 UTC:** production serves 38 functions, and after
  a sync Inngest lists `daily-signup-check`. The first run is Nov 30 at 10:15
  UTC and checks accounts usable from Nov 29, 08:00 UTC.

**Nov 29: Google sign-in on Android phones (#869).** `/login`'s "Continue
with Google" tested `/Android/i` against the user agent, so every Android
browser sent Google's answer to `studio.socialmate.app://auth/callback`, the
Play test app's own link (Supabase allows it as a redirect). Without the app,
Chrome can't open that link, so nobody signing in with Google on an Android
phone got in. A returning person was stuck, and a new one got an account with
no session (5 of 54 Google signups from Oct 15 to Nov 29 never signed in;
signed-out visits aren't stored, so they aren't proven to be Android).
`/signup` never had the branch.
- `isAndroidApp` (`lib/native-app.ts`) asks for Capacitor's bridge
  (`androidBridge`, `Capacitor.isNativePlatform()`) or an Android WebView
  user agent, so only the app uses its link. `MainActivity.java` turns that
  link back into `/auth/callback` inside the app.
- `scripts/test-native-app.mjs` covers it; its wiring test fails on the old
  login page.
- Not tested on a real Android phone or in the app. Checked against the
  local production build in the built-in browser with an Android Chrome user
  agent (Pixel 8): Google answered at a web address, not the app's link.
  Google signed the browser's own Google account (the admin) in silently, and
  `http://localhost:3111` isn't an allowed redirect, so Supabase fell back to
  the Site URL (`https://socialmate.studio/?code=…`). No account was created
  and no session started.

**Nov 29: email links that work in any browser (#866, #867).** Joshua: "Yes,
set it up", then "Signed in, all three".
- `/auth/confirm` checks a token hash on the server (`verifyOtp`), so a
  signup confirmation, magic link or password reset signs the person in on
  whatever browser opens it. It finishes with `finishLinkSignIn`
  (`lib/sign-in.ts`), the same function `/auth/callback` now uses, so the two
  cannot drift apart. A reset goes on to `/reset-password` with the session.
- **Supabase's email templates send the new link** (Authentication > Emails),
  in place of `{{ .ConfirmationURL }}`. Switched by Claude in Joshua's Chrome
  on Nov 29 at about 15:50 UTC, and each one read back from Supabase after a
  reload. All three were Supabase's default text, and only the href changed:
  - Confirm sign up and Magic link or OTP:
    `https://socialmate.studio/auth/confirm?token_hash={{ .TokenHash }}&type=email`
  - Reset password:
    `https://socialmate.studio/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`
  - Change email address and Invite user keep `{{ .ConfirmationURL }}`:
    `/auth/confirm` doesn't take those types. Emails sent before the switch
    still work through `/auth/callback` and the #864 fallback.
  - The Supabase dashboard is signed in only in one of Joshua's two Chrome
    windows ("Browser 2" in Claude in Chrome on Nov 29).
- #867: the login page's magic-link screen said "Open the link on this
  device"; any device works now.
- **Supabase Auth sends through Resend since Nov 29, about 16:05 UTC**
  (the Nov 28 switch, below). Claude filled Resend's new-key form and
  Supabase's SMTP form in Joshua's Chrome. Joshua created the key, which is
  named "Supabase Auth SMTP", has sending access and is limited to
  socialmate.studio, and pasted it into Supabase himself. Supabase's
  "built-in email service" warning is gone, and its email limit is 30 an hour.
  - **Checked end to end:** a password reset requested for the internal
    Google-review login (`/auth/v1/recover`, as `/forgot-password` sends it)
    returned 200. Resend's log shows it Delivered from
    `"SocialMate" <noreply@socialmate.studio>`, and its button carries the
    `/auth/confirm?token_hash=…&type=recovery` link, not `/auth/v1/verify`.
  - Auth email now counts toward Resend's free 100 a day, which is why
    `BULK_EMAIL_DAILY_CAP` defaults to 70.
- Also fixed: the callback and the login page sent a signed-in person to
  whatever `?redirect=` held, another site included. `safeRedirectPath`
  (`lib/new-account.ts`) allows only paths on this site.
- Checked locally against production auth with one-time links for the
  internal Google-review login (Supabase's admin `generate_link`, which sends
  no email).
- **To check:** the next email signup should land in onboarding signed in,
  with `funnel_signup_completed`, wherever it opened the link. Not tested
  with a real email: the built-in service has a low hourly limit that real
  signups need.

**Nov 29: TikTok's 5-drafts limit, said plainly (#865).** The TikTok
creator who sends videos to TikTok drafts from a phone hit TikTok's limit on
Nov 29: "at most 5 pending shares within any 24-hour period" (videos from
apps they haven't posted yet). Studio showed
`[spam_risk_too_many_pending_share] spam_risk_too_many_pending_share`, and
they pressed Send to drafts 5 more times in 4 minutes.
- `/api/tiktok/init-upload` now answers with
  `friendlyTiktokError(code, message, 'now')` (`lib/tiktok-scheduled.ts`):
  it names the limit and says to post the videos waiting in the TikTok inbox.
  TikTok's 6-a-minute rate limit got words too. Scheduled sends keep theirs.
- Studio's drafts hint and done screen say to tap the notification in the
  TikTok inbox (TikTok asks apps to tell creators that) and name the limit.
- `scripts/test-tiktok-errors.mjs` covers it; 4 of its 5 tests fail on the
  old code.

**Nov 29: a third of email signups were never recorded (#864).**
- **What was wrong:** the confirmation link signs someone in only in the
  browser the signup started in, because Supabase keeps half of the exchange
  (the PKCE code verifier) in a cookie there. Opened anywhere else (the mail
  app's browser, ChatGPT's in-app browser, a phone after signing up on a
  laptop), `/auth/callback` sent the person to a bare `/login`. Their password
  sign-in there only counted the login: no `signup_completed`, no welcome
  emails, no saved source or newsletter choice, no TikTok lead in onboarding.
  - 12 of 34 confirmed email signups from Oct 15 to Nov 29: 4 of 7 on phones,
    3 of 13 on desktop, 5 of the 12 from ChatGPT (3 via
    `/for/tiktok-creators`). The retained TikTok drafts creator is one of them.
  - So the signup counts by source undercount email signups by about a third.
    The 12 still have their source in `user_metadata.attribution`.
  - 6 of 54 Google signups have no signup record either. 5 of those never
    signed in at all (Google made the account; our session never started).
    Not looked into.
- **The fix:**
  - `/api/auth/track-login` runs the callback's first sign-in steps when the
    account confirmed in the last day and was never welcomed
    (`isFirstPasswordSignIn` in `lib/new-account.ts`, then `startNewAccount`
    and `recordSignIn` in `lib/sign-in.ts`).
  - The login page waits for it (2 s at most) only for such an account, so
    onboarding's TikTok lead cookie is set before it loads.
  - The callback sends a failed link to `/login?link=other-browser` or
    `?link=failed`, and the page says what happened.
  - `scripts/test-sign-in.mjs` covers it; 5 of its tests fail on the old code.
- **Not done:**
  - The 12 weren't backfilled (a production write) and get no late welcome
    (the window is one day).
  - The extra sign-in step is gone for emails sent after the Nov 29 template
    switch (#866, above).
- **After it deploys:** the next email signup that confirms in another browser
  should get `funnel_signup_completed` and `welcome_email_sent`.

**Nov 29: YouTube's OAuth verification is submitted.** Joshua let Claude
record the demo ("you can do everything") and said "Yes, submit it".
- **The demo:** https://youtu.be/MAVVnZ5Xp9g (2:34, Unlisted on the SocialMate
  channel), recorded in his Chrome and cut with captions. The other Google
  accounts on the account chooser and the Linked apps list are blurred. A copy
  is in his `Videos\SocialMate demo` folder.
- **Submitted at 13:40 UTC.**
  - The Data Access justification was rewritten first: it said the channel is
    read "once", which stopped being true with #857's refresh.
  - Confirm opens a questionnaire: four questions, all answered No, and two
    acknowledgments (`YOUTUBE_SETUP.md` lists them).
  - The Verification Center now says the data access is under review. Google's
    first email to socialmatehq@gmail.com comes within 3 to 5 days, and the
    review can take 4 to 6 weeks.
- **YouTube isn't locking our uploads to Private.**
  - The docs and two code comments said every API upload stays Private until
    the API audit passes.
  - The demo's test upload, picked Unlisted, is Unlisted, and the Nov 18
    upload is still public (oEmbed answers 200 for both).
  - So the audit unlocks nothing we use. It's on hold until an upload comes
    back Private, uploads near 100 a day, or YouTube asks for it.
  - OAuth verification is the only gate. The steps for opening YouTube are at
    the end of `YOUTUBE_SETUP.md`, and opening it is Joshua's call.
- **The admin's YouTube was reconnected** for the demo (Nov 29, 11:07 UTC).
  - The refresh job counts 20 days from the new row, so its first real run on
    it is Dec 20 at 07:45 UTC.
  - That run should stamp a new `metadata.channel_refreshed_at`.
- **Still Joshua's:** which of SocialMate Web's two client secrets Vercel uses
  (`TODO.md`). Google's Clients page shows no "last used" date, so it can't
  tell us.

**Nov 29: what Search Console says (read in Joshua's Chrome as
socialmatehq@gmail.com).**
- **Page indexing:** 698 indexed, 367 not.
  - 250 of the 367 are Google's own choice. 147 were discovered and never
    crawled: 108 blog posts, 24 `/for` pages and the `/for` hub, the `/tools`
    hub and five tools, and 3 `/vs` pages. 103 were crawled and not indexed,
    62 of them blog posts and 10 of them `/for` pages, `/for/tiktok-creators`
    included.
  - The rest is expected or stale. 29 app pages are blocked by robots.txt, 7
    redirect to sign-in, and 3 are noindex. 68 "alternate" URLs are mostly the
    phantom blog posts that answer 404 since Oct 15.
  - Of the eight 404s, `/vs/discord-bots`, `/vs/creatorstudio` and
    `/vs/tiktok-scheduler` are live again (Google last fetched them June to
    July). The rest are removed pages that nothing links to: Enki, two old
    posts and `/soma/projects`.
- **Crawl stats (90 days):** 953 requests, about 10 a day. 74% were JS and CSS
  for rendering, and 2% went to discovering new URLs. Host status is clean,
  with a 159 ms average. So the limit is how much Google wants to crawl the
  site, not errors.
- **#862:** the footer, on every public page, now links the `/for` and `/vs`
  hubs and `/for/tiktok-creators` (29 of the 67 signups since Oct 15 landed
  there). `/tools` was already in it.
- **#863 (Joshua: "Yes, redirect them"): duplicate blog titles.**
  - 22 posts in 10 sets shared a title. 17 were in the database; the other
    sets paired a row with a post in code, which `verify:content -- --db`
    never compared until #863.
  - The 12 extra copies answer with a 308 to the one kept, from
    `lib/blog/redirects.ts` through `next.config.ts`. The blog index, the
    sitemap (904 URLs, from 916), the feed, the related posts rail and
    llms.txt leave them out. No row was edited or deleted.
  - Kept: the copy Google showed in search where it had one (`schedule-tiktok-posts-free`,
    34 impressions), else the longer, more recently updated one.
  - `scripts/test-blog-redirects.mjs` holds each list to the filter. To undo
    one, remove its line.

**Nov 28: the app fixed for YouTube's review (#857).**
- **The app failed three YouTube Developer Policies points (III.E.4), all fixed
  in #857:**
  - Every upload went out Public. Compose now offers Public, Unlisted or
    Private (`components/YouTubeVisibility.tsx`). It is saved in
    `posts.metadata.youtube_privacy` and read by every publish path through
    `publishOptionsFor` (`lib/publish/post-inputs.ts`). A recurring copy reads
    it from its series.
  - Channel details were never refreshed. A daily job
    (`lib/inngest-youtube.ts`, 07:45 UTC) refreshes them every 20 days. It
    deletes the connection, with a notification, when Google says access was
    revoked or the channel is gone.
  - Disconnect deleted the row from the browser and ignored errors. It now
    goes through `/api/accounts/youtube/disconnect`, which revokes the token at
    Google. It skips the revoke while another SocialMate account holds the same
    channel. The confirmation says nothing changes on YouTube.
- **Also found:** Retry and `/api/admin/rescue-partial` passed no media, so a
  retried post went out without its picture or video. Both send the post's
  media now.
- **Checked live after #857 deployed (Nov 28, 03:52 UTC):**
  - Inngest took the sync ("Successfully registered") and the app serves 37
    functions, up from 36.
  - Signed in as the admin, ticking YouTube in Compose shows the picker
    (Public first, "uploads to SocialMate"), and Unlisted takes the choice.
  - `/api/posts/create` refuses an unknown visibility with a 400 before
    anything is written, and `/privacy` shows the Nov 28 text.
- **`npm test` failed on main after #857** with one `verify:content` finding:
  the refresh job's "stale" notification names YouTube. #858 accepts it in
  `scripts/verify-content-allow.json` (it reaches only accounts with YouTube
  connected). #857's own run had passed with the same text and the cause
  wasn't found, so run `npm test` on main after merging.
- **The unused "youtube-engine-desktop" OAuth client is deleted** (Joshua:
  "Yes, delete it"), so the demo only had to show "SocialMate Web". The
  Clients page can restore it until Dec 28.
- **The audit form, when it's needed:** he applies as an individual ("Just
  me", Nov 28) and types his address and the reviewer password himself. It
  asks for no extra quota: uploads get 100 a day by default since June 2026,
  and the old "1,600 units an upload" math was a year out of date (`TODO.md`).
- `scripts/test-youtube-audit.mjs` covers all of it.

**Nov 28: an outside tester's two finds (Reddit, Klassy_Coder).**
- **The calendar at 400 px (#855, checked live).** The page was 473 px wide
  and the Today button sat past the right edge: the month navigator row
  (arrows, a title at least 150 px wide, Month/Week, Today) needs about 430 px
  on one line and couldn't wrap. It wraps now. After the deploy, at 400 px, the
  page is 400 px wide and Today sits at 307 to 367 px.
  `scripts/test-layout-columns.mjs` fails on the old row.
- **Sign-up emails came from "Supabase Auth"**, while the welcome email came
  from SocialMate. Supabase Auth never had custom SMTP, so it used Supabase's
  default sender. Joshua said "Yes, switch it". **Done Nov 29** (see the #866
  entry above), and a test reset email arrived from SocialMate:
  - **The setting:** Supabase > Authentication > Emails > SMTP Settings, custom
    SMTP through Resend (`smtp.resend.com`, port 465, user `resend`, a Resend
    API key as the password; sender "SocialMate" at
    `noreply@socialmate.studio`, a domain Resend already sends from). The key
    goes straight from Resend into Supabase, never through a session.
  - **The code side:** `BULK_EMAIL_DAILY_CAP` defaults to 70 instead of 100,
    so a full bulk day leaves 30 of Resend's free 100 a day for sign-in and
    app mail (`scripts/test-bulk-email.mjs`). A value set in Vercel overrides
    the default.
  - **Checked Nov 29:** a password reset email shows "SocialMate
    <noreply@socialmate.studio>" in Resend's log, Delivered.

**Nov 28: the TikTok pack (#853, #854).** Joshua: "I
dont want to make tiktok a pro feature, but maybe somehow we can make money off
of it?" TikTok stays free on every plan. A one-time pack adds 20 scheduled
TikTok videos for $1.99, and packs stack and never expire. Scheduled videos
are the part that costs storage and egress; Post now and drafts are still never
refused.
- **The pieces:** `lib/tiktok-pack.ts` holds the size, the price and the
  rules. `/api/tiktok/pack` answers GET with where the creator stands, and its
  POST opens Checkout with `price_data`. The Stripe webhook adds the videos to
  `workspaces.tiktok_booster_credits`, a column added in May that nothing used.
- **A bug it fixes:** `/api/tiktok/post` added those credits to the month's
  allowance and never took any back, so a credit would have been a free raise
  every month. Now:
  - the month is used first;
  - a pack video is taken before the row is saved (a guarded update), and the
    row is marked `used_pack_video`;
  - any failure gives it back, and so do cancelling and a refused scheduled
    send.
  - The route also reads `PLAN_TIKTOK_VIDEOS` now, not its own copy.
- **Studio:**
  - It checks before uploading; a refusal used to come after the whole video
    had gone to storage.
  - It says "You can schedule N more this month" under the date.
  - Checkout opens in a new tab, so the video in memory survives.
- **Where it's shown:** /pricing, the FAQ, the terms (final sale) and llms.txt.
  `scripts/test-tiktok-pack.mjs` covers it.
- **Okayed and run (Nov 28):** Joshua ran `supabase/tiktok_pack_nov28.sql`
  ("sql success") and okayed the webhook block and the scheduled send's
  failure step by name ("yes"). Both audits were clean after the SQL.
  - The webhook credits a paid session only, once per payment
    (`processed_events`), with the size the session bought. A failed write
    answers 500, so Stripe retries.
  - A refused scheduled send gives the pack video back.
  - Checkout was checked in test mode with the route's exact parameters.
  - The only full proof is one real purchase, which is Joshua's call.
  - **Merged in two parts.** #853 merged with its first commit only (checkout,
    Studio, routes), so for a few minutes production sold the pack with no
    webhook block to add the videos. #854 is that second commit (webhook and
    send-job give-back). If a pack payment ever shows no videos, resend its
    `checkout.session.completed` event from Stripe's dashboard; the block
    credits it once.

**Nov 27: Meta and YouTube review kits (#851, docs only).** `META_SETUP.md`
now says where the Meta review stands and who does what:
- **Joshua:** sign-in, Business Verification documents, terms, the
  screencast, the reviewer password, Submit.
- **Claude, in his Chrome once he's signed in:** the forms, stopping before
  Submit.
- **Drafts ready to paste:** the data handling answers and the testing
  instructions.

The new `YOUTUBE_SETUP.md` covers Google's OAuth verification (branding,
scope justifications, a demo video script) and the YouTube API Services audit
(on hold since Nov 29: it gates neither uploads nor today's quota). It's the same
split: his Google sign-in as socialmatehq@gmail.com, Claude fills the forms.
The admin account has one published post on each of Instagram, Facebook,
Threads and YouTube (Nov 17-18), so every permission has had a real call.
**Waiting on Joshua's sign-in to Meta for Developers.** Google is done: Chrome
is signed in as socialmatehq@gmail.com, and the OAuth verification went in on
Nov 29 (above).

**Nov 27: `verify:content -- --db` over all 650 blog posts:** 56 findings in
50 posts; 47 since #863 took out the duplicate titles (Nov 29, below).
- **Mostly not ours:** third-party tools' "unlimited", or history ("in 2021").
- **Worth a look:**
  - five tax posts quoting 2025 figures in 2026-titled posts (bonus
    depreciation, SEP-IRA, QBI thresholds; check them against irs.gov before
    changing anything);
  - a static post says Bluesky crossed 30 million users in 2024, while a
    database post says 2025, and 2025 is right.
- Editing existing rows needs Joshua's yes; the `--db` allow entries
  (`dbOnly`) were not added.

**Nov 27: STUDENT25 checks for a school email (#849).** Joshua decided the
two discount codes (TODO.md, Decided item 5): both last every payment while
subscribed, NONPROFIT50 stays on the honor system, and STUDENT25 needs a
school email on the account. `schoolEmailProblem` in
`lib/coupon-redemption.ts` (accepts `.edu`, `.edu.xx` and `.ac.xx`) runs in
the code box and again at checkout, since a request can skip the box. The
/discount page's student card says the account needs a school email instead of
"Honor system" (new key `discount.school_email_note`, all nine languages).
`scripts/test-promos.mjs` covers it; its two new tests fail on the old code.
**Live the same evening (Joshua: "You do it in Chrome"):** two live Stripe
coupons, 50% and 25%, Forever, on the four Pro and Agency products, linked
in `coupons.stripe_promo_id` after #849 deployed (NONPROFIT50
`promo_1UgV1H7OMwDowUuUWE6chvtl`, STUDENT25 `promo_1UgV307OMwDowUuUnfHcsrA5`).
STUDENT25's Stripe code name is private on purpose; never put it in this
public repo, or it could be typed on Stripe's own page past the email check.
Checked live: NONPROFIT50 applies in any letter case; STUDENT25 asks a
signed-out visitor to sign in with a school email and refuses a Gmail
account. Not tried: a real checkout (it would write a redemption row).
- **Stripe dashboard trap:** its keyboard shortcuts fire when focus isn't in a
  field. Typing "SocialMate" with focus on a button opened Create invoice
  (nothing was created; the draft list was checked). Click the field by
  reference, confirm `document.activeElement` is the input, then type, or set
  values with `form_input`.

**Nov 27: the site claims check, cleared and in `npm test` (#846).**
- **Before:** `verify:content` had 146 open findings. It wasn't in `npm test`
  and took 143 s. Building the competitor-name patterns once instead of per
  sentence took it to about 5 s with identical findings. Now
  `scripts/test-site-content.mjs` runs it and fails on any open finding or
  stale allow entry, and each of its six rule tests fails on the old rules.
- **Copy fixed:**
  - The first two guides said the next volume was "coming soon"; both were
    already up, and the guides now link to them.
  - AI image generation said "In build" (and "in progress" on the roadmap);
    it is now marked planned.
  - /inbox said X was "coming soon" (X charges for reading replies), and
    /social-inbox promised "more platform integrations coming soon"; both are
    gone. /accounts' fallback toast no longer says "coming soon".
  - A static post's comparison table gave Free 7 platforms (it's 6; X needs
    Pro). /create listed YouTube's longest upload as "Unlimited" (12 hours).
  - The Japanese and Korean "Coming soon" labels were still in English.
  - `npm run gen:routes` added /meta/data-deletion and refreshed the sitemap
    dates (last regenerated in August).
- **Rules:** "Post Planner" is a competitor; "free for 250 posts a month, Pro
  $8" names two plans; "not coming soon" and "Do not describe ... as
  unlimited" are negations; "opens once Meta reviews" and "beyond Instagram"
  are not claims. The eight `blog_posts/` allow entries are `dbOnly`, so a
  static run no longer tells sessions to delete them.
- **Accepted with reasons (149 entries):** competitors' prices and limits on
  /vs pages, history, Enterprise seats, referral bonuses and partner
  commissions (both uncapped in code), hashtag collections (no cap in code),
  the privacy policy's YouTube section, and labels for SOON_PLATFORMS.
- **Decided the same evening (TODO.md, Decided item 4, #848):** Joshua said
  "do whatever you think is right and accurate". HERMES Enterprise and the
  Enterprise page say "limits sized to your team" (all nine languages),
  Creator Studio's stubs say "Planned", and the publisher says "SocialMate
  can't post to X. Remove it from this post." Their five allow entries are
  gone. Before that it waited on: HERMES Enterprise "unlimited", the
  Enterprise page's "unlimited scale", Creator Studio's "Coming soon" stubs,
  and the publish pipeline's "support coming soon" message.

**Nov 27: two blog posts for what TikTok creators ask AI.** ChatGPT's
signups land mostly on /for/tiktok-creators (29 since Oct 15), and the blog
already had ten posts on how to schedule TikToks. So these two answer
questions nothing covered yet:
- /blog/tiktok-scheduler-drafts-vs-direct-post: Direct Post vs drafts, why
  apps TikTok hasn't audited can only post as Only me (5 accounts a day, each
  set to private), the cap of about 15 posts a day shared across apps, and
  where SocialMate stands (audited Oct 23).
- /blog/tiktok-content-disclosure-your-brand-vs-branded-content: Your brand
  ("Promotional content") vs Branded content ("Paid partnership", never Only
  me), TikTok's Branded Content Policy, and the FTC's disclosure guide.
- Every fact was checked that day against developers.tiktok.com, TikTok's
  Branded Content Policy, the FTC page and our own Studio code.
- Inserted through the service-role key. /blog, the feed and the sitemap were
  refreshed and list both, and IndexNow took both URLs.

**Nov 27: 200 blog posts printed their HTML (#844).**
- **What was wrong:** every `blog_posts` row published March to May 2026 (200
  of 648) stores its body as HTML, and the post page only read the line format.
  Each of those pages showed its tags as text from the day it went up.
- **How it was found:** while adding ClipTalk to
  /blog/best-tools-tiktok-creators-2026. Joshua okayed that edit by sending
  ClipTalk the reply that promised it.
  - The entry sits in Video Creation and Editing, after DaVinci Resolve, with
    no link (like the others there).
  - It lists ClipTalk at $19 a month. Their pricing page showed $39; their
    founder confirmed $19 by email the same day, and the post says $19 since
    that evening. We owe ClipTalk an email when Instagram Reels and YouTube
    Shorts go live (both setup guides list it under "after approval").
- **The fix:** `lib/blog/html-blocks.ts` reads the HTML into blocks that the
  page draws with its own elements, never as inserted HTML.
  - A dry run over all 200 rows left no tags and dropped no words.
  - HTML posts without an excerpt no longer put tags in their meta description.
  - `scripts/test-blog-html.mjs` covers it.
- **Checked live after it deployed (Nov 27):** two of the fixed posts show
  real headings and no escaped tags, the TikTok tools post shows ClipTalk in
  bold with no sideways scroll, and IndexNow accepted all 200 URLs.
- **The post page's header at tablet width (#845, same day):** from 768 to about
  860 px the logo ran into "Features" and every label wrapped onto two lines
  (the row needs about 810 px). The middle links now show from `lg` (1024 px),
  the logo never shrinks, and phones get a 16 px gutter, so a 320 px screen
  keeps the button on one line. Measured at 320, 375, 800, 1024 and 1280 px.

**Nov 27: the slow pages Speed Insights Plus showed, and the sign-in callback
(#842).** Read before Plus ends on Dec 19, for the 7 days to Nov 27:
- Phones have no Poor route (RES 99). On desktop (RES 97) /onboarding, 42 on
  17 events, is the only Poor route with real traffic. The rest have 1 to 6
  events each. /accounts' 45.6 s LCP is our own visit from a built-in browser
  pane that loaded while hidden (traced Nov 20), and /for/agencies' 48.8 s
  looks the same. /soma/dashboard's CLS 2.02 moved `body` on 2 events.
  /signup's INP of 2.2 s was 2 presses of its submit button between Nov 21 and
  23, and the chart has been flat since.
- The desktop homepage's TTFB is 2.0 s at p75 over 43 events. curl from
  Indiana gets 0.3 to 0.45 s from the cache (`PRERENDER`), so the cause is
  distant visitors and their networks, not the server.
- /onboarding's TTFB (6.23 s desktop, 3.14 s phones, p75) counts every hop:
  Google, Supabase, `/auth/callback` and then the page. Vercel Observability
  for those 7 days:
  - `/auth/callback`: 12 calls, p75 1.31 s.
  - /onboarding itself: 232 ms.
  - The proxy: 12 ms.
- The callback awaited up to ten queries in a row. With #842 it waits for the
  code exchange, then two reads side by side: `ensurePersonalWorkspace` and
  the onboarding status. Everything else is `recordSignIn` in `lib/sign-in.ts`,
  run with `after()`: the referral, the welcome sequence and
  `signup_completed`, the newsletter choice, the login count and the signup
  source.
- The workspace check was `.single()`, so two personal workspaces or a failed
  read made another one. It is now `limit(1).maybeSingle()`, and a failed read
  makes none (the post routes create one when it is needed).
- `scripts/test-sign-in.mjs` covers it; its wiring check fails on the old
  callback.
- **Checked after #842 deployed (Nov 27, read-only):** the first two sign-ins,
  both new outside accounts (Google at 15:08 UTC, email at 15:41 UTC), each got
  `login_count` 1, `last_active` within a second of the sign-in,
  `welcome_email_sent` and `funnel_signup_completed`, and the Google one its
  source (chatgpt.com). So `after()` runs in production. Not checked:
  Observability's `/auth/callback` p75 (1.31 s before), because Vercel was
  signed out in Chrome.
- **Referral links (#843, Joshua: "Yes, fix it").** /refer/CODE credited a
  partner only if the visitor pressed its button, because the page set only
  `ref_code` (7 days, for onboarding's banner). The proxy now sets `sm_ref`
  (60 days) there too, via `referralCodeFromUrl` in `lib/referral-code.ts`.
  - The page itself was a 404 for 288 of 297 codes, the one active partner's
    included: it looked codes up in capitals, and every code is stored in
    lowercase. The /z/CODE ZENITH card had the same bug.
  - /refer, /z and the sign-in step now look codes up through
    `referralCodeCandidates` (as given, in lowercase, in uppercase).
  - `scripts/test-referral-code.mjs` covers it; 3 of its checks fail on the
    old code.
  - Nobody has signed up through a referral link yet (`referral_conversions`
    has no rows).

**Nov 27: the setup check (#840, docs only).** Joshua let sessions use his
Chrome ("work on whatever you need to"). What his Chrome is signed in to, and
what it showed:
- **Vercel.** $3.62 of the $20 included in the cycle to Dec 19. **Speed
  Insights Plus ($10 a month on top of Pro's $20) is off:** Joshua said "Turn
  it off" (Nov 27, #841), so it runs to Dec 19 and doesn't renew, and the
  upcoming invoice reads $20 (it was $30). From Dec 19 Speed Insights shows
  only the Real Experience Score of routes rated Great or Needs Improvement:
  no Core Web Vitals, no Poor routes, no countries. It keeps collecting within
  the team's allowance and pauses when that runs out, so
  `components/VercelInsights.tsx` stays. Until Dec 19 the detail is still
  there; desktop, 7 days to Nov 27 (RES 97): the Poor routes were /onboarding
  42 (17 events), /forgot-password 36 (4), /for/agencies 35 (3), /accounts 6
  (6) and /soma/dashboard 1 (6); the entry above reads them. Spend Management:
  $200 budget, alerts at 50, 75 and
  100%, pausing off. Functions: 0% errors over 12 hours. **Speed Insights,
  Mobile, Nov 21 to 26** (289 events, our visits excluded): RES 99, no page
  poor. App pages since the Nov 20 baseline: /compose 66 to 98,
  /tiktok/studio 49 to 87, /dashboard 54 to 83, /accounts 55 to 66,
  /onboarding 51 to 59. /onboarding's TTFB is 3.14 s and /accounts' 2.04 s:
  most of it is the sign-in and OAuth redirects that land on them, and
  visitors far from the US (Tajikistan, India, Nigeria, Pakistan lead the
  mobile list); /onboarding's own server work is two cookie reads.
  /for/tiktok-creators is 90, with CLS 0.15 at p75 over 30 events; a clean
  headless phone load and full scroll (`playwright-core` with the installed
  Chrome, throttled) measured 0, so it could not be reproduced.
- **Stripe (live).** The webhook listens to exactly the 4 events the handler
  handles (`checkout.session.completed`, `customer.subscription.updated` and
  `.deleted`, `invoice.payment_succeeded`), 0% errors, no deliveries this week.
- **Inngest.** All 36 functions show no failures in 24 hours. The free plan
  keeps 1 day of run history, so older runs can't be read there; the database
  says every scheduled admin post since Nov 21 went out within a minute of its
  time, so the sleeping `post/scheduled` runs exist (72 still ahead).
- **Auth email works.** Not via the dashboard (Supabase is signed out in
  Chrome): 19 of 25 email signups in 30 days confirmed, within 0 to 4 minutes;
  the 6 unconfirmed are 4 to 30 days old. Google is 40 of 65 signups.
- **Signed out or not on this account:** Supabase, Resend, Meta for
  Developers, and Search Console (this Google account has no properties;
  socialmate.studio's is likely under socialmatehq@gmail.com).

**Nov 27: where signups come from, and LinkedIn's false errors (#839).**
Read-only, outside accounts, since Oct 15 (when sources started being
recorded): 67 signups, 7 to 15 a week (15 the week of Nov 16; 4 so far in
Thanksgiving week). ChatGPT sent 38 (29 connected, 6 published), no referrer
17, Google 10 (3 connected, 0 published). One page, `/for/tiktok-creators`,
landed 29 of the 67: 23 connected TikTok and opened Studio, 12 added a video,
4 pressed Post, 3 have a published video, and only 2 of the 29 did anything
after their first day. So the first session is the whole chance. Since #813
(Nov 19), 9 signups: 3 added a video, 2 posted. **LinkedIn:** all four people
who saw "invalid state" since Oct 1 were connected; the error came 3 to 4
minutes after a connect that worked, once three times in a row (the one-time
state cookie was spent). TikTok and the Meta callbacks already answered such a
repeat with success (`lib/oauth-state.ts`, a 2-minute window); LinkedIn and X
never did. #839: both use `connectedJustNow` with a 10-minute window
(`SLOW_REPEAT_WINDOW_MS`), report `state_missing` / `state_mismatch` instead
of `invalid_state`, and set `updated_at` on a reconnect; LinkedIn's reconnect
no longer throws away its update error. `app/api/accounts/linkedin/callback`
is an older copy nothing sends people to (the connect route uses
`/api/linkedin/callback`); left in place.

**Nov 27: Black Friday reaches TikTok Studio (#838).** Read-only, from the
deal's start (Nov 26, 05:00 UTC) to 04:00 UTC Nov 27: one outside person
opened the Dashboard, where the deal banner was, and nobody viewed /pricing
or clicked the deal. TikTok creators are most of the people who publish, and
they live in Studio. Studio's screen after a post now shows the same
dismissible `BlackFridayBanner` to Free (`promo_clicked` with `from:
tiktok_studio`), never under a rejection, pinned to dark colours because
Studio is always dark. It ends with the deal on Dec 4. Also found: nothing
ever sends `ai_tool_used` (it is only in `FUNNEL_EVENTS`); the `ai_credit`
event is the real record, and outside accounts spent AI credits 9 times in 30
days.

**Nov 27: what's coming, and what Free gets, said truthfully (#837).** The
last of what #835 saw and left, plus what the same search turned up:
- **Pinterest and Reddit "coming".** Both declined SocialMate's applications,
  and /pricing's FAQ, /features (all nine languages), /roadmap, /best-times,
  /templates, six /for FAQs and a static blog post still called them coming
  or planned. Eleven /for pages kept their own "Coming soon" lists: they
  named Pinterest, LinkedIn (live since May) and Kick (nothing supports it).
  `SOON_PLATFORMS` in `lib/site-facts.ts` (Instagram, Facebook, Threads,
  YouTube) is now the one list, with `SENTENCES.soon` for prose. /best-times
  had filed TikTok and X under "Planned" and said "4 platforms" live; it
  derives the count and lists Pinterest and Reddit under "Post these by hand".
  /roadmap's "YouTube Community Posts" became "YouTube video uploads" (the
  API cannot post to the Community tab; uploads are what wait on Google).
- **SOMA and the AI tools on Free.** About 20 /vs pages listed SOMA with
  "starting free", and two on /vs/socialoomph listed it among the free AI
  tools; every /vs page says Pro now. 94 "15+ AI tools free" cells and items
  on /vs pages say "15+ AI tools, 50 credits a month free" (Post Score is
  Pro). /vs/later-free said Free was "50 credits, that's 50 posts" with
  several accounts per platform; it is 250 posts and one account.
- /for/linkedin-creators said LinkedIn images and video were on the roadmap
  (a post carries up to 9 images or a video today) and promised expiry
  reminders that shipped in October. A static blog post listed AI image generation, which
  does not exist.
- `scripts/test-platform-status-claims.mjs` (in `npm test`) fails on all of
  it: on the old code, 6 of its checks fail.

**Nov 27: TikTok Studio, read and fixed (#836).** Outside accounts, read-only.
Since Nov 21, 7 people opened Studio (all on phones), 6 added a video, 5
attempted a post and 5 got one out; nobody's video was rejected, so the first
step is no longer where people stop. Since Oct 22: 38 attempts by 10 people, 27
posted, 11 failed. The upload failures (5, plus 1 scheduled save) all came
before #813; since then there have been two failures:
- **Nov 25, `confirm`, "Failed to fetch":** the upload finished, the page went
  away (a reload or the phone dropping it) before `/api/tiktok/confirm-upload`
  answered, and the creator never came back. TikTok had the video; SocialMate
  kept no row, so no follow-up, no notification, nothing in Studio, and the
  error read like a reason to post it again (a duplicate on TikTok). #836: the
  confirm goes out with `keepalive` (it finishes after the page is gone) and
  is resent on a dropped connection or a 5xx (`confirmTiktokUpload` in
  `lib/tiktok-upload.ts`, tested); the route answers a confirm it already has
  as done (no second row, count or follow-up; the Inngest event carries an
  id); and when it never lands, the creator is told the video reached TikTok
  and to check their profile before posting again.
- **Nov 22, `export`, "The operation was aborted.":** an iPhone (WebKit's
  wording) applying edits stalled for 2 minutes, then failed; the creator
  posted a different video 4 minutes later. Not fixed: one case, and the
  cause (a play() or AudioContext waiting on a tap) needs an iPhone to test.
- **The quota refused after the fact.** confirm-upload checked the monthly
  TikTok cap after TikTok already had the video: past the cap, the video went
  out, Studio said "quota reached", and no row was kept. One outside creator
  is at 17 of Free's 20 this month. #836 makes confirm record and count every
  video TikTok has. Decided the same day (`TODO.md`): Post now and drafts are
  never refused at the cap (they cost us nothing); scheduled videos are, by
  `/api/tiktok/post`, whose message no longer tells people to buy a TikTok
  booster (no such product).
- **Every picker tap was recorded twice** (66 `tiktok_picker_opened` for 33
  taps): `input.click()` bubbles to the stage, whose own click opens the
  picker again. The inputs stop the click now. Halve the old picker counts.

**TikTok index: done (Joshua ran it Nov 27).**
`supabase/tiktok_posts_publish_id_unique_nov27.sql` added a unique index on
`tiktok_posts (tiktok_post_id)`, closing the last race in #836 (a resend
reaching the route while the first confirm is still inside it). Confirmed the
same evening without writing anything: an empty row posted with
`on_conflict=tiktok_post_id` came back 23502 (a required column), not 42P10
(no matching index). That probe is how `scripts/audit-dead-features.py`
checks upsert targets.

**Nov 26: Black Friday, BLACKFRIDAY through Dec 4.** Joshua set the dates
(Nov 26 to Dec 4) and left the amount to Claude: 50% off the first 12 months
of Pro or Agency, monthly or annual (Pro $4 a month for 12 months, or $40 for
the first year; Agency $14.50 or $145). Live Stripe: coupon `XYLnid2Q`
(repeating, 12 months, limited to the four Pro and Agency products, redeem_by
Dec 5 04:59:59 UTC, 11:59:59 PM Eastern Dec 4) behind promotion code
`promo_1Ug43u7OMwDowUuUMJGVIkwh`, and a `coupons` row so the pricing page's
box takes it; live `/api/coupons/validate` accepted it right away. Stripe test
clocks proved the length first: monthly bills $4 twelve times, then $8; yearly
bills $40, then $80 at the renewal. `lib/promos.ts` holds the dates and the
math. The /pricing banner (it replaces the welcome and birthday offers while it
runs) and a dismissible Dashboard banner for Free hide themselves when it ends,
as the code expires on its own: nothing to undo on Dec 5. `/pricing?code=X`
applies a code on arrival. `promo_clicked` and `checkout_started { code }`
show it on `/admin/funnel`. Found while wiring it, fixed in the same PR:
- Backing out of Stripe's page burned a code: `/api/stripe/checkout` writes
  `coupon_redemptions` when it opens the page, and both routes refused anyone
  with a row. A row now counts only when one of the person's completed Checkout
  Sessions carried the code (`lib/coupon-redemption.ts`). No pricing-page code
  had ever reached that table (0 rows; the August customer typed BDAY31 on
  Stripe's own page).
- NONPROFIT50 and STUDENT25 never had a Stripe promotion code, so the box said
  "50% off applied" and Stripe would charge the full price. The box now refuses
  such a code and gives the support email; how long they should last is in
  `TODO.md`. /for/nonprofits said "$2.50/month" (half of the old $5) and now
  works it out from `PLAN_PRICES`.
- The Dashboard's "Coming very soon" card named Pinterest and Reddit (both
  declined); it lists Instagram, Facebook, Threads and YouTube.
- **Announced, with Joshua's yes (Nov 26, "Yes, schedule them"):** four
  socialmatehq posts carry BLACKFRIDAY, all 9 or 10 AM Eastern: Nov 27 X and
  Bluesky (c6669da2) and Nov 30 X and Bluesky (56757161), whose text was
  swapped from BDAY31 in place (time and platforms kept; the publish job reads
  the text when it fires), plus two made in Compose so they queued the normal
  way: Nov 27 Discord and Telegram (5c06cc2d) and Dec 4 X and Bluesky, the
  last day (dcdd6add). All four show on the Schedule page with no "Not
  connected" badge. The BDAY31 posts from Dec 6 on stay as they are.
  **Checked Nov 27:** the first one (c6669da2) went out at 14:00:04 UTC with
  both X and Bluesky post ids.

**Nov 25: Joshua's 500 autonomy answers are standing orders** (confirmed in
chat Nov 25; the page is https://claude.ai/artifact/SwEPTVSAw1SF6xBxjsnSbA,
answers in its `answers` collection; Claude's local memory holds the distilled
list). His rule on about 300 of them: if it costs us nothing, do it ("if it's
free for me it's free for them"); if it costs money, later or Claude's
judgment. What changed for sessions:
- Claude merges its own PRs once checks pass and the preview checks out.
- Additive SQL on production (new tables, columns, indexes) runs from a
  session once both audits pass, and Claude may publish blog posts itself.
  - In practice a session can't run SQL yet. `.env.local` has no database URL
    or access token, and on Nov 27 the Supabase dashboard was signed out in
    both Chrome and the built-in browser.
  - Until that changes, hand Joshua the SQL in chat.
  - Blog rows are different: they go in through the service-role key
    (supabase-js), so they need no SQL.
- Claude may resync Inngest and do Joshua's to-do items in his Chrome, except
  sign-ins, payments, tax forms and accepting terms.

Still Joshua's yes first: changing what a plan includes or costs, removing a
feature, money, emailing or messaging users, anything posted publicly in his
name, deleting data, dashboard settings, and the ask-first list below.

**Nov 25: what an outside tester found (#830, merged by Claude).** A builder from r/vibecoding walked a
fresh account on Nov 21 and reported five things, all confirmed in code:
Compose scheduled to a platform with nothing connected (his two posts in
`/admin/failure-log` failed "No Bluesky account connected"), the Dashboard
streak counted any post made that day (a failed one too), Coming up gave no
warning, the homepage grid marked X "Live" with the free six, the Free sidebar
read "0 / 0, Limit reached", and /pricing's Pro list never mentioned X. Fixed
together, plus the same "7 live platforms" claim on the Free plan of nine
`/for` pages. The Queue badge and the /streak page followed in #832 (Nov 26,
below).

**Nov 26: the rest of the "7 platforms free" claim (#835).** Done: it was
far more than 20 `/vs` pages. About 600 sentences said Free covers all seven
or that X is free: every `/vs` page and layout (the comparison CTAs, "free with
7 platforms" meta descriptions, and the X-tool pages, which said X itself was
free), 30 audience answers in `lib/audiences.ts`, 45 `/for` locale strings in
all nine languages plus the Free pricing card (`common.free_plan_platforms`),
/faq, /support, /press, guides, static blog posts, `ai-plugin.json` and
`BRAND.summary`. Statusbrew's page also put Instagram, Facebook, Pinterest and
Reddit on the free plan. `scripts/test-free-platform-claims.mjs` (in
`npm test`) now fails on a sentence that ties the live count to free without
saying X needs Pro (559 hits on the old code, 0 now).
`supabase/blog_free_platforms_nov26.sql` fixed the same claim in 20 sentences
of 19 database posts: applied Nov 27 with Joshua's yes ("i say yes to the 19
blog posts") through the service-role key with the same replace() logic, then
refreshed, checked live and sent to IndexNow (all 19 answered 200). What it saw and left (Pinterest and Reddit "coming",
SOMA and "all tools" free, /vs/later-free's Free numbers, LinkedIn media "on
the roadmap") was fixed on Nov 27 in #837 (above).

**Checked live after #830 deployed (Nov 26, 01:50 UTC), signed in as the
admin:** the homepage grid shows X as Pro with the "Six are free" line (served
from cache); a zero-write request to `/api/posts/create` naming Mastodon (not
connected on the admin) with a past time came back 400 "No Mastodon account
connected..." before the old past-time check; ticking Mastodon in Compose
shows the red warning and "Connect Mastodon to post", and Untick clears both;
every Dashboard request answers 200. The Free sidebar card was not seen live
(the admin's X allowance is unlimited).

**Same night: the Dashboard read the oldest 1,000 posts.** PostgREST answers
with at most 1,000 rows and the Dashboard ordered by `scheduled_at` ascending,
so the admin (1,828 posts) saw "Scheduled 0", an empty Coming up and a zero
streak with 53 posts queued. It now reads the newest 1,000 by `created_at`,
sorts Coming up by due time, and takes the Published total from a count when
the page is full. Outside accounts were never near the cap. Merged as #831 and
checked live Nov 26: the admin's Dashboard shows 52 scheduled, Coming up in
due order and a 13-day streak.

**Nov 26: the Queue and /streak (#832).** In the Queue, a scheduled post that
names a platform with nothing connected gets the Dashboard's red "Not
connected" badge (a press opens Accounts) and its platform chip turns red,
only in a workspace the viewer owns; a TikTok Studio post gets it when its
author has no TikTok account at all. Two reads per page load
(`connectionRowsFor`), none per post. `/api/streak` counts through
`streakDayMap` (`streakTimeOf` plus the same check, server-side). Moving it
over found two more: it windowed on `scheduled_at`, which Post Now leaves
empty, so no Post Now post ever counted (9 people's /streak page was empty),
and it read one page of 1,000 rows, so the admin (1,733 posts in the year)
saw a current streak of 0 (it is 13). `streakTimeOf` now counts a published
post on the day it was due, as /streak always had: 274 of 1,712 published
posts went out on a later day than planned, and counting them by
`published_at` piled them onto the day each backlog flushed. Checked
read-only before merging: no owner's Queue flags a post today (78 scheduled
posts in 4 Queues), and nobody's /streak numbers drop.

**Nov 20: AI works, and quickly (#818, #819).** Every Gemini call tries
`GEMINI_MODELS` (3.8 Flash, 3.6 Flash, 3.5 Flash-Lite) in order, 10 s a model,
and a model that just failed is asked last for 3 minutes. Checked live after
#819 deployed (03:24 UTC): three rewrites in a row took 17.1 s, 4.8 s and
10.9 s, all with real output, and Vercel's `[gemini]` log lines showed 3.8
skipped after its failure and 3.5 Flash-Lite answering when 3.6 stalled too.
Google sheds the free tier per model. Joshua said not now to a billed Gemini
project (Nov 20): raise it again only if every model in the chain refuses,
not when AI is merely slow.

**Nov 20: app pages on phones (PR #820).** Speed Insights (7 days) had
marketing pages fast on phones and app pages slow: `/settings` 42,
`/tiktok/studio` 49, `/onboarding` 51, `/dashboard` 54, `/accounts` 55,
`/compose` 66. Measured on /accounts: its HTML was a spinner (see the Nov 20
rules), nine `auth/v1/user` requests ran back to back, and the layout shifted
0.37 to 0.40 when the list arrived. #820: one shared sign-in check per page
load (`lib/shared-user.ts`, tested); the sidebar builds only the copy on screen
(phone drawer or desktop rail), after mount, which also lets pages render on
the server; the workspace provider's four reads run at once; /accounts renders
on the server (the build's `accounts.html` now holds the page) with the connect
cards first and nothing waiting on the list, no stat cards on phones (the line
under the title says the same), the title clear of the menu button, one read of
the accounts per visit instead of two, and the Pinterest and Reddit "coming
soon" copy corrected (both declined). /onboarding already rendered on the
server and loads its connect forms lazily; it gains from the shared fixes.
**Checked live after #820 deployed (12:56 UTC), signed in as the admin on a
desktop, with Speed Insights' beacons blocked in that tab:** one
`auth/v1/user` request instead of nine, every query starting together, the
account list in at 0.9 s on a reload (HTML 41 ms from Vercel's cache), layout
shift 0.065 on a cold load and 0.03 on a reload, no console errors, and the
list below the connect cards. Not checked on a phone in production, since
phone emulation lands in the mobile numbers (see the Nov 19-20 rules).

**Nov 20: the other app pages (#821, checked live) and PR #822.** #821:
/dashboard, /settings, /compose, /queue and /drafts send the page's title and a
skeleton (`components/AppPageSkeleton.tsx`) instead of a bare spinner, as do
their own loading states and, since #822, the `loading.tsx` of those pages and
/accounts (shown when moving between pages); a rule in
`app/globals.css` gives every `md:ml-56 p-4` main column (and `phone-menu-room`,
which compose uses) room for the phone menu button, which covered the start of
the title on about 37 pages. Checked live after it deployed (13:29 UTC): all
five render, each server HTML carries its title, no console errors. #822:
- **/tiktok/studio** (49 on phones, 37 visits in 7 days, the busiest app page
  there) showed a full-screen "Checking TikTok connection…" spinner until
  TikTok answered creator_info, about 1.5 s into a desktop load. The server
  page now also reads whether a TikTok row exists in `connected_accounts`
  (`initialConnected`), so the first HTML is the studio or the connect screen;
  only the account name in the header waits for TikTok, and the post form says
  "Checking your TikTok account…" until it has answered. TikTok's answer still
  wins if it disagrees.
- **/settings** renders per request (`app/settings/layout.tsx`), so it arrives
  as the real page with the `?tab=` tab open; its sign-in gate is gone (it
  already filled the fields in as data arrived), and credit counts format as
  en-US so the server and a German browser agree.
- **/compose** asks for the workspace's accounts, the saved default platforms
  and a reopened draft at once instead of one after another. Its editor is
  still drawn after that data arrives, on purpose: typing into it earlier
  would race a draft or default platforms loading over the person's input.
- **Our own visits leave Vercel's numbers.** `/api/workspaces/accessible` says
  `internal: true` for our accounts (`isInternalEmail`, reviewer logins
  included), the workspace provider marks the browser
  (`lib/internal-device.ts`), and `components/VercelInsights.tsx` drops its
  Speed Insights and Web Analytics events. Each of our browsers is excluded
  from its first signed-in app page on; checked locally (Analytics logs "Page
  view would be ignored by `beforeSend`").
- `/studio-stax` stays at `revalidate = 60`: it only rebuilds when visited,
  and approvals, featuring, renewals and SM-Give donations all change it, so an
  hour would need a refresh in each of those. Since #824 the Stripe webhook
  refreshes it the moment a paid listing goes live.

**Checked live after #822 deployed (14:05 UTC):** /settings?tab=Plan arrives
with the Plan tab in its HTML; /tiktok/studio arrives with "Choose a video to
start" and no spinner, and the header fills in when TikTok answers (0.6 s; one
first answer was slower); compose's accounts and default-platform reads start
together (0.92 s); no console errors; `/api/workspaces/accessible` says
`internal: true` for the admin and the browser is marked. **Compared Nov 27**
(Speed Insights, Mobile, Nov 21 to 26, our visits excluded): see "Nov 27: the
setup check" at the top of this list.

**Nov 20: where connected people stop, and PR #823.** Read-only, 30 days,
outside accounts: 99 have a connection, 65 of them TikTok only. TikTok-only: 23
opened Studio, 12 added a video, 5 pressed Post, 3 got one out, 4 hit a failure
(phone uploads cut off, an upload 500, a staging error; all before #813, and no
outside attempt since). Text platforms: 13 connected, 8 opened Compose, 3
tried, 3 to 4 published. Compose's "TikTok takes video" card works: of 20
Compose exits by TikTok-only people with nothing to pick, 14 opened Studio
within 10 minutes. The biggest drop is Studio's first step: 11 of 23 never
added a video, and nothing said why. #823:
- **Studio:** `tiktok_picker_opened` and `tiktok_picker_cancelled`
  (`lib/analytics.ts`), and `pick_ms` on `tiktok_video_added` and
  `_rejected` (opening the picker to getting a file, which includes an iPhone
  preparing a big video). A video the browser cannot decode used to do nothing
  at all (only success was handled); it now says so and records
  `tiktok_video_rejected` with reason `unreadable`. The header clears the phone
  menu button.
- **Compose on a phone:** the box to write in started 1.68 screens down, under
  the automated-posting note, a platform list with five unusable "Soon" chips
  and fifteen template buttons. The note is one line on phones (the rest behind
  "More"), the templates fold behind "Start from one", and the Pinterest,
  Reddit (both declined), Snapchat, Lemon8 and BeReal "Soon" chips are gone;
  Instagram, Facebook, Threads and YouTube stay "Soon" (built, in review).
- **The unread badge** is shared between a person's tabs
  (`lib/unread-cache.ts`, tested): the tab that asks stores the answer in
  localStorage, the others use it while fresh and hear it at once, so about one
  request a minute per person, not per open tab (two Reddit commenters'
  suggestion).

**Checked live after #823 deployed (17:46 UTC), signed in at 375 px:** Compose's
box to write in starts at 0.97 screens (was 1.68), with the note on one line,
the templates folded and no "Soon" chips; the Studio header clears the menu
button. From Nov 21, `/admin/funnel` shows how many open the picker, cancel it,
or hit `unreadable`. Read Nov 27 (see "Nov 27" at the top of this list).

**Nov 20: PR #824 (Stripe webhook okayed by Joshua by name, and onboarding for
TikTok-only people).**
- The webhook's two email sends (the Studio Stax "you're live" email to a
  paying customer, and the white-label request notice to the admin) now go
  through `logIfRejected`: Resend reports a refused send without throwing, so
  their catch blocks never saw one. `scripts/test-bulk-email.mjs` no longer
  exempts the webhook.
- When a paid listing goes live, the webhook logs a failed write to
  `curated_listings` and refreshes `/studio-stax` (`revalidatePath`, in a
  try/catch so it can never fail the webhook). No payment logic changed.
- Onboarding: someone who connected only TikTok was given a text starter at
  step 4 that could only become a draft, then sent to Compose to open it,
  where nothing they had connected could take it. Step 4 now says their first
  TikTok is a video, and step 5's main button is "Make Your First TikTok →"
  to `/tiktok/studio?from=onboarding` (`tiktok_studio_opened` with `via:
  onboarding`).

**After #824 deploys:** nothing to click; the next Studio Stax sale or white
label request shows a `[mail] stripe webhook: ...` line in Vercel's logs only
if Resend refuses the email.

**Nov 20: content to Jan 1, the shop sells merch only, and the guide PDFs are
free (#825, merged and checked live Nov 20).**
- Content: 60 posts from Nov 21 to Jan 1 are scheduled in socialmatehq (42
  X+Bluesky, 12 LinkedIn, 6 Discord+Telegram) and 22 shop posts in the
  Gilgamesh account (X+Bluesky+Mastodon, Nov 23 to Jan 1: 10 for Black
  Friday, then 12 merch posts Mon/Wed/Fri from Dec 7), all imported through
  Bulk on Nov 20 with Joshua's yes. The same night, at his
  ask, every post was made platform-native: no links in any post ("Link in
  bio." instead), 1 to 2 CamelCase hashtags on X and Bluesky, 2 on the shop
  posts, CamelCase on LinkedIn, none on Discord or Telegram, and BDAY31
  worded as "31% off your first payment" (the Stripe coupon is "Once").
  Rules in memory (`feedback_native_posts`). The CSVs in Joshua's
  `Videos\SocialMate content` folder match what is scheduled; the 18-video
  TikTok plan is still his to post in Studio.
- **Bluesky hashtags (#828, deployed 02:26 UTC Nov 21):** SocialMate sent
  Bluesky link facets only, so every #hashtag posted to Bluesky was plain
  text, not a tag. `postFacets()` in `lib/bluesky-facets.ts` adds tag facets
  by Bluesky's own rule, used by the publisher and inbox replies; tested in
  `scripts/test-bluesky-facets.mjs`. **Checked Nov 27:** all 6 scheduled
  Bluesky posts with hashtags since the deploy (Nov 21 to 24) carry `#tag`
  facets matching their text (`app.bsky.feed.getPosts` on each URI).
- **Bios:** every account behind a "Link in bio." post shows its link (the
  shop's Bluesky has profile link buttons, its X a website field, its Mastodon
  a Shop field). The shop's Bluesky bio was rewritten merch-only on Nov 20 with
  Joshua's OK. Still old: the shop's X and Mastodon bios ("Business, marketing
  and AI guides") and SocialMate's X and Bluesky bios, which list four
  platforms ("More platforms coming").
- **Deleted Nov 20 (Joshua's yes):** the 6 shop campaign posts from Nov 4 to
  Nov 20 that sold PDFs, on X, Bluesky and Mastodon (18 copies); each answers
  404 now.
- Shopify (Joshua's go-ahead, Nov 20): the 8 PDF products are drafts, so the
  store sells merch only; streamer and creator gear comes later. Black Friday
  weekend is an automatic 20% off all merch, Nov 26 12:00 AM to Nov 30 11:59 PM
  Eastern, and the announcement bar says so. Menu, homepage, search title,
  FAQ, About and the entrepreneur gift-guide post no longer sell PDFs. The
  store's own log is Joshua's `Downloads\Gilgamesh Shop\SHOP-LOG.md`.
- **After Nov 30:** put the shop's announcement bar back (Online Store >
  Themes > Customize > Announcement bar). The discount ends by itself.
- #825: the 7 PDFs download free from `public/downloads`
  (`lib/guide-pdfs.ts`, checked by `scripts/test-guide-pdfs.mjs`, which fails
  when a size label stops matching its file). Each guide ends with its PDF
  (`components/GuidePdfCard.tsx`), `/guides#downloads` lists all seven, and
  `guide_pdf_downloaded` records each download (GA4 only for signed-out
  readers). `lib/shop/merch-shop.ts` keeps only the merch shop link; the SM-Give
  lines say merch profit only. Checked live after it deployed: all seven files
  answer 200 `application/pdf` (the Complete Edition downloads in full, 3,089,539
  bytes), `/guides` has the downloads section, and the first-30-days guide
  carries the free card with no shop listing links (the test covers the rest).
- The PDFs still say "licensed for the buyer's personal use" and end with a
  pointer to the shop; harmless, but say so if Joshua asks for a re-render.
- Joshua ended the "Gilgamesh Shop" campaign himself. Checked in production:
  status `ended`, its 20 sent posts kept, no queued posts left on that account,
  and no scheduled or draft post anywhere links a drafted PDF listing. The empty
  "Guides and Digital Downloads" collection is unpublished from all four
  channels (its page answers 404); the storefront lists 24 products, all merch.
- gilgameshenterprise.com still sold the PDFs (its /guides card, its homepage
  shop card and its llms.txt): renewalmateupdates/gilgameshenterprise#25
  points them at the free downloads. renewalmate.com had nothing to change.
- **Fixed Nov 20, okayed by Joshua by name ("Yes, fix it"):** a queued post
  deleted while it waited (a campaign ended, a Queue delete) used to fall
  through `.single()` to a 404 publish call and three retries. Both reads in
  `publishScheduledPost` now use `.maybeSingle()`: no row ends the run as
  skipped (`post_deleted`); a failed first read throws so the step retries; a
  failed second read carries on to the publish route as before, so a hiccup
  can't drop a live post. `scripts/test-publish-guard.mjs` covers it and fails
  on the old code. **After it deploys:** resync Inngest (Apps > Resync), then
  look at the next run for one of the ended campaign's deleted posts (they
  were due daily at 15:00 UTC through about Nov 27): it should end as
  skipped, not failed.

**Nov 19-20: Vercel paused the site; the team is on Pro now.** On Nov 19 the
Hobby team went over its 4 CPU-hours and every route answered `402
DEPLOYMENT_DISABLED` until Joshua upgraded, about 01:45 UTC Nov 20. The three
posts due during the outage went out once it was back: the admin's 23:00 post
and an outside user's 01:00 LinkedIn post through the backstop workflow (run by
hand, 01:49 UTC, every platform), and the admin's 23:00 TikTok video on the
02:01 hourly run, settled published at 02:06. #817 (merged, deployed 02:15
UTC Nov 20) cuts what Vercel's Observability showed: the unread count is one shared
request a minute per tab and none from a hidden tab
(`hooks/useUnreadNotifications.ts`), the bell fetches its list only when
opened, the sidebar's other fetches are shared (`lib/shared-fetch.ts`), the
proxy matches pages only, and the homepage is cached again (`ReferralBanner`
reads `?ref=` in the browser). The same PR fixes the notifications page, which
read and wrote a `read` column while the bell, the badges and
`/api/notifications` use `is_read` (257 read from the bell still showed unread
there; 5 read there, all the admin's, still counted in the badge), and showed
`body`, which the table does not have, instead of `message`. The `read`
column is now unused. **Checked live after deploy:** `/` answers from the
cache (`x-vercel-cache: PRERENDER`, then `HIT`) and `?ref=` still sets
`sm_ref`; logged-out `/compose` still redirects to sign-in; API calls no longer
pass through the proxy; `/notifications` says "12 unread", the same as the
count route, with each notification's text showing; a page load fetches the
count, X quota, SOMA credits and approvals once each. Checked Nov 20: opening
one notification from the bell took the count route and `/notifications` from
12 unread to 11 (the bell shows "9+" above 9). **Checked Nov 27 (Observability,
last 12 hours):** `/api/notifications/count` 723 calls and `/api/notifications`
714, about one a minute each (one open tab), 15 s of CPU each, 0% errors. Spend
Management is set: a $200 budget with alerts at 50, 75 and 100%, and pausing
off. "Mark all read" is left to Joshua: the admin has 13 unread now, not the 5
old rows.

**Nov 19, evening: AI was down; #816 moved to 3.8 Flash (deployed Nov 20 with
#817, since Vercel refused its own deploy while the team was paused).**
A walk of Schedule, Compose and Bulk on the admin account found every Write
with AI request hanging for 300 seconds or failing; the last AI result saved
was Nov 17, 02:12 UTC. #815 (deployed 14:45 UTC) put a 40 s limit and a refund
on the seven `/api/ai` routes, one model name in `lib/gemini.ts`, and a real
Gemini request in `/api/admin/health`. That check showed the key is fine (it
lists 27 Flash models) but `gemini-3.6-flash` never answers within 20 s.
Google Cloud retired 3.6 Flash on Nov 19 and names 3.8 Flash, the stable Flash
model on the Gemini API since Sept 2. The branch sets `GEMINI_MODEL` to
`gemini-3.8-flash` (no call site sets a parameter 3.8 rejects), and the health
check now asks every stable Flash model the key lists whenever the main one
fails (`?try=a,b` names others). Once deployed, 3.8 Flash turned out to be
overloaded too; the chain above replaces picking one model. Also from #815, checked live:
a reopened draft keeps its poll (the walk's test draft is deleted), and the
Queue's Scheduled card stays 375 px wide on a phone (it was 801 px). Not
checked: the red Failed section (the admin has no failure in 30 days) and
Bulk's Save (it schedules real posts).

**Nov 19:** #812 deployed at 02:30 UTC and Inngest was resynced (its API lists
`settle-tiktok-publishes`). The 3 stuck TikTok rows were settled through the
follow-up at 02:50 UTC: 2 published and mirrored into posts with their TikTok
links, 1 in drafts, each with a notification. The first scheduled video after
the deploy went out at 17:00 UTC and the follow-up settled it at 17:03:
published, mirrored into posts, with a "Your TikTok video is live"
notification. The 23:00 UTC one was held by the outage and went out on the
02:01 UTC hourly run, settled published at 02:06. #813 (merged, deployed 13:25 UTC) attacks where
people stop: of 99 outside accounts that connected a platform, 7 ever
published and 82 never tried; 62 connected TikTok only. In TikTok Studio, 16
added a video and 10 never pressed Post. On a phone the tab names were hidden,
the editor opened on Filters, and the post form sat in a small scroll box with
a greyed-out button that explained itself only in a tooltip. Now the tabs are
named, a "Next: caption and post" bar is pinned to the bottom on phones, the
form gets the full page, and a press with something missing says what and
jumps to it (`postBlocker` in `lib/tiktok-studio.ts`; `tiktok_post_blocked`
says which choice stops people on `/admin/funnel`). Drafts no longer need an
audience or disclosure, which TikTok's inbox upload ignores. Uploads: 10 MB
pieces from 20 MB (was 64 MB), a dropped or 5xx piece is sent again, with a
percentage and the screen kept awake (`lib/tiktok-upload.ts`, tested), and a
scheduled video's save says what storage objected to. Checked live at phone
size (375 px, touch) on the admin account: the empty Studio says "Choose a
video", the Next bar opens the full form, and Post with no audience jumps to
"Who can see this" and records `tiktok_post_blocked` (reason `privacy`). The
same check found the feedback button covering the Next bar's right end; it now
sits above the bar on `/tiktok/studio` below `lg` (`components/FeedbackWidget.tsx`).

**Nov 17-18:** #805 to #809 built Instagram, Facebook Pages, Threads and YouTube
posting, gated to the admin and the reviewer logins until Meta App Review and
Google's verification pass (`META_SETUP.md`). Joshua connected all four on the
admin account. The update email is finished. The Nov 17 scheduled run hit the
usage limit, and before the last batch went out its audience turned out to
ignore the newsletter opt-out and to include the Meta reviewer login (#810
fixed both). The last 61 went out Nov 18 at 8:50 PM ET with 0 failures,
checked against production: 245 people have it, and the 9 newsletter opt-outs
and 2 unsubscribes were held back. Replies go to socialmatehq@gmail.com. The
streamer tester signed up Nov 17 (Pro comped); Twitch alerts and tips are not
set up yet. Found Nov 18: TikTok Studio rows stayed `publishing` forever when
the creator left before the Studio's two-minute poll settled them (3 rows, one
creator). Fixed in #812: every path that hands TikTok a video (`confirm-upload`,
the scheduled publisher, `/api/tiktok/post`) sends `tiktok/uploaded`, and
`settleTiktokPublishes` (`lib/inngest.ts`) asks TikTok 3, 13 and 43 minutes and
about 2.7 hours later, records the answer, mirrors a published video into
posts, notifies the creator, and sweeps daily at 08:15 UTC, giving up a week
after the send. Scheduled videos used to be marked published the moment TikTok
accepted them; now they read "Sending" for a few minutes until TikTok confirms.
The check and the write are one module (`lib/tiktok-publish-status.ts`,
tested) shared with the Studio's route. Deployed and resynced Nov 19 (above).
#793 (batches 1 and 2) rebuilt Queue and Calendar (range picker, collapsible
days, red Failed section, TikTok posts in the day lists, week view, Calendar
opens on today), delivered webhooks with `after()` and from Post Now too, added
`feature_opened` tracking read on `/admin/usage`, put Terms and Privacy at 18+
(Privacy now discloses Google Analytics, which the site loads), and made the
sidebar short: Schedule (Calendar and List tabs), More tools, Customize, a
one-time guide. Branch `feat/compose-modes-bulk-csv-nov13` is batch 3: Compose
Simple and Full modes (`sm_compose_mode`; a draft already using a Full-only
tool opens in Full), one "Write with AI" menu, One post / Bulk tabs
(`components/ComposeTabs.tsx`), CSV import and a CSV template on Bulk
(`lib/bulk-csv.ts`, tested), plain subtitles beside SOMA, HERMES, HESTIA,
ZENITH, SM-Pulse and SM-Radar, SIGIL shown as "Link in bio", and the new
sidebar strings in all nine locale files. HereNow's own list is in its
CLAUDE.md. Branch `claude/photo-tools-becee7` adds two free image tools,
`/tools/quote-card` and `/tools/image-resizer` (canvas only, nothing uploaded;
size math in `lib/tools/image-sizes.ts`, tested), listed in the tools catalog
and under More tools, with "Use in a post" handing the image to Compose
through IndexedDB (`lib/tool-image.ts`, `/start?from=tool-image`).

**Nov 16:** #794 to #798 are merged (#798 is the homepage demo, also on YouTube
at youtu.be/aNYEvhoSPIY). #799 (merged) added the November
update email to every confirmed outside account (what changed, what's next, and
one question: what stops you using SocialMate every week). It sends nothing on
its own: `/api/admin/update-email` GET previews, `POST ?to=` sends a test copy,
`POST { unsubscribe: [...] }` records "unsubscribe" replies as
`email_unsubscribed` events (every send skips them), and
`POST { confirm }` sends the next batch of 50. Copy and audience are in
`lib/emails/product-update-nov2026.ts`, tested. Found while building it: Resend
reports a rejected send in its return value without throwing, so the TikTok
email routes count a failed send as sent; the new route checks the error.
It went to 184 of 246 on Nov 16 before Resend's daily quota stopped it (a
spent quota blocks all app mail until it resets); the rest went out Nov 18.
Since then every one-shot admin email (update, reactivation, both TikTok
emails, unblocked) sends through `lib/bulk-email.ts`: a rejected send throws
and is never recorded, one POST sends at most 50, all of them together stop at
`BULK_EMAIL_DAILY_CAP` (default 100) per rolling 24 hours, and a batch stops at
the first quota error. `scripts/test-bulk-email.mjs` fails if a bulk route
calls `sendMail` directly (#802). Then `sendMailOrThrow` in `lib/mail.ts`
(bulk-email builds on it) went into the three `sendMail` calls that sat in a
try/catch expecting a throw (SOMA generate, SOMA autopilot, token-expiry), and
the Quick guide, Customize dialog and the Schedule and Compose tab bars got
their strings in all nine locales (#803). Then the 52 direct
`resend.emails.send` calls that ignored Resend's error were wrapped in
`logIfRejected(label, ...)` (`lib/mail.ts`), which logs a rejection and
returns the result unchanged, so no route behaves differently. A test fails if
a new direct call skips it. The Stripe webhook's two sends followed on Nov
20 (#824), once Joshua okayed it by name; on Nov 19 a session's safety check
had refused the edit under a general "do all of it". The first reply came from someone who signed
up expecting "Substack for paid subscribers", which led to `/vs/substack`: it
pitched Creator Hub fan subs (unannounced since Nov 5) and said RSS import
posts each issue automatically (it imports drafts by hand). Fixed in #800
(merged), with the page's Repurpose price (now `REPURPOSE_COST`) and its
scheduled-Bluesky-threads claim (threads post at once). Then
`public/og-image.png`, the share card for the whole site and every blog post,
turned out to still say "Pro $5/mo, Agency $20/mo", "Launching on Product
Hunt" and four platforms. It is now drawn by `scripts/make-og-image.mjs` from
`lib/plan.ts` and `lib/site-facts.ts`, and `scripts/test-og-image-facts.mjs`
fails when a price, the free cap or the platform list moves without a redraw.

**Nov 16, earlier:** #794 to #797 are merged. #797 fixed four bugs found while capturing
the demo, all checked live afterwards: Write with AI buttons looked disabled in
dark mode, the Compose preview ignored thread mode, Bulk said "1 failed" for a
bad CSV row nothing had sent, and X handles showed "@@". Branch
`feat/homepage-demo-nov16` puts the demo on the homepage: a 4:13 walkthrough
built from real screens of the live app (`public/demo/socialmate-demo.mp4`,
self-hosted, `preload="none"` so it costs nothing until played), with clickable
chapters (`components/landing/DemoVideo.tsx`, times in `DEMO_CHAPTERS` in
`components/pages/Landing.tsx`). The full-quality video, 9 vertical clips for
TikTok and Shorts, the YouTube chapter list and the render scripts live in
Joshua's `Videos\SocialMate demo` folder, outside the repo. Polls are left out
of the video on purpose: they save but don't publish yet.

*Claude, after the batch 3 branch deploys:*
- Compose signed in: opening a draft with a poll or tags shows Full. Already
  seen live Nov 16: the Simple and Full toggle, the Write with AI menu, thread
  mode in Full. Seen Nov 20: all six Write with AI tools (caption, hook,
  rewrite, thread, repurpose, hashtags) return real output through the Gemini
  chain.
- Bulk: a sheet saved from Google Sheets (M/D/YYYY dates, 12-hour times), and a
  bad row saves once fixed. Seen Nov 16: CSV import, a bad date arrives red
  with the reason.
- Batch 4: the homepage demo ships in `feat/homepage-demo-nov16`. Still to do:
  per-platform how-to videos (each needs that platform's connect flow on
  screen). If the demo is re-rendered, update `DEMO_CHAPTERS` from its
  chapters.txt.
- Image tools: on an iPhone, download saves the file. Seen Nov 20, signed in:
  "Use in a post" on the quote card and on the resizer (a 1600x900 X size)
  each land on `/compose?from=tool-image` with the image attached and the
  "Your image from the free ... is attached" banner. IndexNow took the two
  tool pages and `/tools` the same night.

*Claude, after #793 deployed (Joshua walks these signed in):*
- Walk Schedule signed in: List keeps its range after a reload; a failed post
  shows red with Retry; each summary card opens its details. Seen Nov 16:
  Calendar on today, Week view, TikTok Studio posts in the day lists, List.
- Walk the sidebar on desktop and phone: the guide shows once, More tools opens,
  + adds a tool, Customize opens on screen inside the mobile drawer.
- Webhooks: one Post Now and one scheduled post each reach a test endpoint with
  `X-SocialMate-Signature`.
- `/admin/usage` "App areas" fills in from the first day after deploy.

*Claude, after a deploy or when asked:*
- Test the free-tool path once (#771): in a private window write a post in
  `/tools/character-counter`, press "Schedule this post", sign up with a fresh
  email, check onboarding step 4 shows that text; then, signed in, press it again
  and check Compose opens with it.
- Test team posting with an owner on Free plus an Editor (#767–#769): the owner
  opens the Editor's draft from Drafts, edits, saves, schedules it, and the
  original leaves Drafts.
- Try the Bluesky domain helper with a real handle (its two lookups could not be
  reached from the sandbox), check `https://socialmate.studio/robots.txt` has no
  bare `/affiliate` prefix, and run `node scripts/indexnow-submit.mjs` (covers the
  14 new `/for` pages, the four tools and the 8 Nov 3 posts). Optional: submit
  `/blog/feed.xml` in Search Console as an extra sitemap.
- When Ellen (the Nov 1 team-posting feedback in `/admin/feedback`) sends her
  testimonial, add it to `TESTIMONIALS` in `app/wall-of-love/page.tsx` (name,
  company, title, link to her site) and remove the page's noindex. Her email is
  the permission.
- Only when Joshua says go: the next RenewalMate cancel guides (Nintendo Switch
  Online, Discord Nitro, Google One, Canva Pro, Dropbox, Peloton, Tidal; skip the
  New York Times, it blocks AI tools); a shop marketing account in SocialMate;
  campaign mode phase 2; the nightly random-sample delivery check (needs a table).
- Watch whether the `/for` pages keep landing ChatGPT signups (`/admin/funnel`,
  "Where signups came from").

*Joshua's decisions:* in `TODO.md` (one list, kept current there).
- Standing rule: the fan-platform pages are safe-for-work promotion only. Stripe
  restricts adult-content businesses, so never market SocialMate as one.

*Joshua's side:*
- Numbers: local sessions can read production with the keys in `.env.local`
  (read-only queries; since Nov 25 also additive schema SQL once both audits
  pass, and blog post inserts; any other production write needs Joshua's yes). Screenshots
  of `/admin/funnel`, `/admin/overview` and `/admin/feedback` also work.
- Inbox (socialmatehq@gmail.com): replies to the TikTok-live email (Oct 23), the
  Sept 25 emails to the 38, the Oct 15 confirmation resends, and the November
  update email. Replies to the Aug 30 reactivation send went only to Resend's
  Receiving tab and expired there (Resend keeps mail 30 days); every email since
  sets a reply-to. Resend is under `renewalmate.updates@gmail.com`: signing in
  with socialmatehq@gmail.com opens a different, empty team.
- Run the SOMA removal SQL from Oct 23 if it hasn't run.
- Creator Hub tips and Twitch go-live alerts stay unannounced until a streamer
  uses them for real (Joshua's plan, Nov 5: onboard one streamer to try both).
- Run `supabase/blog_accuracy_nov5.sql` (blog accuracy pass, in `TODO.md`).
  It updates existing rows, which sessions don't do without his yes.
- Search Console for renewalmate.com (DNS TXT at GoDaddy, then `sitemap.xml`),
  Indiana sales tax for the shop, Google Merchant approvals in the Shopify Google &
  YouTube app, the Wyoming LLC annual report.
- The Shopify promo images: attach them in chat.

**Activation, latest (Oct 29).** 231 external accounts, 3 external publishers
(Discord, Bluesky, LinkedIn), 1,657 published posts, no paying subscribers. None of
the 48 TikTok users emailed Oct 23 had posted to TikTok. ChatGPT sent 12 of the 21
signups since Oct 15. Earlier measurements (Aug 30, Oct 14, Oct 23) are in the
dated entries; always exclude `lib/internal-accounts.ts`.

**First paying customer.** A Pro Annual subscriber (identity in local memory and
the Aug 28–30 entry of the history log), Aug 29,
cancelled 68 minutes in after the plan bug (#579). Apology and 2,000 credits sent;
their complaints are all fixed (Sept 11). Do not re-litigate the refund.

- **Creator Hub payments: fee pass-through, $3 floor, Connect capability fix (Sept 24, merged in #683).** Decision (Joshua): SocialMate does not absorb Stripe's fee. Tip, unlock and subscription checkouts now carry an application fee equal to Stripe's fee (`application_fee_amount` for one-time payments, `transfer_data.amount_percent` for subscriptions, which cannot use `application_fee_percent`), so SocialMate keeps nothing and creators net what any Stripe merchant would. The landing page already says "Just Stripe (~2.9% + 30c)". `lib/creator-pricing.ts` holds the math; verified against real test-mode charges to the cent at $3/$5/$10/$25 for US cards. **Found while testing:** Connect accounts were created with no capabilities requested, so Stripe rejects every destination-charge checkout with "missing the required capabilities: transfers" and `charges_enabled` could never become true; Creator Hub could not have taken a payment. Accounts now request `transfers` only (5 onboarding requirements vs 13 with `card_payments`) and onboarding-complete means `transfers` is active. Payouts are set to weekly because Connect bills 0.25% + 25c per payout. One shared $3 minimum for tips, unlocks and subscriptions (server-enforced; tip presets now $3/$5/$10/$25). **Still true:** international cards cost 1.5% more and currency conversion 1%, absorbed by SocialMate (about 7c on a $5 tip); Stripe Billing adds 0.7% on subscriptions (included in the subscription fee); Connect charges $2 per active creator per month, covered by the creator's Pro plan. Zero creators exist, so nothing needs grandfathering. **Not verifiable in test mode** (Custom accounts need a Connect platform-profile setting): a full transfer with a real active account. Run one real live-mode tip end to end before announcing Creator Hub. #679's `on_behalf_of` attempt was wrong and reverted in #681.

**Dormant or later (no action now):**
- **Google Play closed testing.** v1.0.7 uploaded, 1 tester opted in, passive CTA
  on the signup page. Needs 12 testers for 14 days before production.
- **LinkedIn Company Pages.** Needs `r_organization_social` +
  `w_organization_social`. Personal profiles cover most users.
- **Instagram / Facebook / Threads.** Built and gated (Nov 17, #805 to #807); next
  is the Meta App Review submission (`META_SETUP.md`). Plan 4 to 8 weeks for review.
- **Apple App Store (SocialMate).** Deferred.
- **Cofounder search.** Marketing cofounder, ~10% sweat equity over a 24-month
  vest, 2-week trial, real contract.
- **Birthday promo BDAY31.** Active through Dec 15, 2026
  (`promo_1TX2Ay7OMwDowUuUiLXH4Fe3`).
- **Discord community** at discord.gg/2se6FGrbRU, as a tester and feedback pool.
- **SocialMatePR** (a video content brand Joshua is helping launch): mentor prompt delivered May 16.

Everything finished before November 2026 ("Confirmed Done, stop asking about
these") is in `docs/history/claude-log-2026.md`. Check it before rebuilding
anything that sounds familiar.

---

## SOMA content and the weekly content system

Moved to `docs/soma-content.md`.

---

## Coding Rules

- **Always consider infrastructure cost** — if it hits an external API, it needs quota gating
- **Use prebuilt/existing patterns** — don't reinvent. Reuse existing auth, RLS, Inngest, Stripe patterns already in the codebase
- **Token efficiency matters** — run focused, targeted tasks. Use plan mode (Shift+Tab) for complex multi-file work before writing code
- **Mobile first** — always check iPhone notch, touch targets (44×44px min), safe area insets
- **No hardcoded wrong numbers** — check the Stripe price IDs in the "Stripe Live Price IDs" table below before touching payment code
- **Don't break what works** — UI/UX must flow cleanly. If unsure, ask before touching working flows
- **Commit frequently** with descriptive messages
- **One branch + one PR per fix** — never accumulate changes from multiple fixes onto one branch
- **Always open a PR after pushing** — push + PR is one step, always provide the direct PR link
- **Never discard a Supabase error.** `const { data } = await ...` is how nine
  shipped features silently did nothing for months. Destructure `error` and log it
- **Run `python scripts/audit-schema-drift.py`** before shipping anything that
  touches the database. It compares every column the code names against the live
  schema
- **Update CLAUDE.md** every time a significant feature ships

---

## Stripe Live Price IDs (DO NOT GUESS THESE)

**Current (created Aug 12, 2026 — use these):**

| Product | Price ID | Amount |
|---|---|---|
| Pro Monthly | price_1U3jSI7OMwDowUuUm0oMEpiT | $8.00/mo |
| Agency Monthly | price_1U3jSJ7OMwDowUuUjK3igDLr | $29.00/mo |
| Pro Annual | price_1U3jSJ7OMwDowUuUO3utSP0R | $80.00/yr |
| Agency Annual | price_1U3jSJ7OMwDowUuUTMLaC9Fu | $290.00/yr |

**Legacy (retired from checkout, still mapped in the webhook — do not delete):**

| Product | Price ID | Amount |
|---|---|---|
| Pro Monthly (old) | price_1T9S2v7OMwDowUuULHznqUD5 | $5.00/mo |
| Agency Monthly (old) | price_1TFMHp7OMwDowUuUgeLAeJNY | $20.00/mo |
| Pro Annual (old) | price_1TFMHx7OMwDowUuUl9PqWxMs | $55.00/yr |
| Agency Annual (old) | price_1TFMI07OMwDowUuUoHfKJEpo | $209.00/yr |

The legacy IDs stay in `PRICE_TO_PLAN` in the Stripe webhook forever. That table
turns a Stripe event back into a plan; dropping a row would silently drop a
paying customer to free. They are removed from the checkout side only
(pricing / onboarding / settings / sidebar).

**Unchanged by the repricing:** White Label ($20 / $40), all credit packs, all
donation tiers, X Boosters, SOMA Autopilot ($10) and Full Send ($20), HERMES
($12 / $25), Studio Stax, and every Enki tier. When correcting pricing copy,
these are the decoys that make a blind find-and-replace dangerous. The TikTok
pack ($1.99, Nov 28) is one more, and it has no Price ID at all:
`/api/tiktok/pack` builds the price from `TIKTOK_PACK` in `lib/tiktok-pack.ts`.
| White Label Basic | price_1TFMHt7OMwDowUuU56Fzw4fE | $20.00/mo |
| White Label Pro | price_1TFMIG7OMwDowUuUcjNNGB0Q | $40.00/mo |
| Credits Starter (100cr) | price_1TFMI47OMwDowUuUhTrbe3oq | $1.99 |
| Credits Popular (300cr) | price_1TFMI77OMwDowUuU0wDZWcCL | $4.99 |
| Credits Pro (750cr) | price_1TFMIA7OMwDowUuUwI3SEGCR | $9.99 |
| Credits Max (2000cr) | price_1TFMID7OMwDowUuU2sQgbIx9 | $19.99 |
| Donation $5 | price_1TFMIJ7OMwDowUuUj5amigA0 | $5.00 |
| Donation $10 | price_1TFMIM7OMwDowUuUcmN2hPwT | $10.00 |
| Donation $25 | price_1TFMIQ7OMwDowUuUfdZXeATH | $25.00 |
| Donation $50 | price_1TFMIT7OMwDowUuUHgqWqtUZ | $50.00 |
| Enki Commander Monthly | price_1TMthL7OMwDowUuUndSIejcJ | $15.00/mo |
| Enki Commander Annual | price_1TMthy7OMwDowUuURnoHc2Qq | $120.00/yr |
| Enki Emperor Monthly | price_1TMtiN7OMwDowUuUU5rzK88L | $29.00/mo |
| Enki Emperor Annual | price_1TMtis7OMwDowUuUpQ2hZamc | $240.00/yr |
| Enki Cloud Runner | price_1TMtkc7OMwDowUuU8aepieuq | $10.00/mo |
| X Booster Spark (50 posts) | price_1TOK9u7OMwDowUuUlgZPUwLZ | $1.99 |
| X Booster Boost (120 posts) | price_1TOKAH7OMwDowUuUn6pcSTQd | $4.99 |
| X Booster Surge (250 posts) | price_1TOKBv7OMwDowUuUsykwyuUa | $9.99 |
| X Booster Storm (500 posts) | price_1TOKCg7OMwDowUuU2PEzonf6 | $19.99 |
| SOMA Autopilot | price_1TP8rU7OMwDowUuUYLBNAVux | $10.00/mo |
| SOMA Full Send | price_1TPlGE7OMwDowUuUWS0QUnLw | $20.00/mo |
| Studio Stax Founding Member | price_1TP8wi7OMwDowUuUNQW7ER95 | $100.00/yr recurring |
| Studio Stax Standard | price_1TP8xG7OMwDowUuUO05Vh1Kq | $150.00/yr recurring |
| SOMA Credits Starter (75cr) | price_1TRx227OMwDowUuU8IRlxaRh | $4.99 one-time |
| SOMA Credits Growth (225cr) | price_1TRx2U7OMwDowUuU5ZqeMu6a | $12.99 one-time |
| SOMA Credits Pro (500cr) | price_1TRx2w7OMwDowUuU4t8lMMwe | $24.99 one-time |
| HERMES Starter | price_1UEHaA7OMwDowUuUJ2OA4jic | $12.00/mo |
| HERMES Pro | price_1UEHcB7OMwDowUuUFwqE1Hk6 | $25.00/mo |

---

## What NOT to Touch Without Asking

- Stripe webhook handler — live payments depend on it. The intentional additions are the coupon affiliate commission block (April 2026) and, okayed by Joshua on Nov 20, 2026, `logIfRejected` on its two emails and the `/studio-stax` refresh when a listing goes live (#824), and, okayed on Nov 28, 2026, the TikTok pack block (#854), and, okayed on Dec 19, 2026, removing the RenewalMate promo card from the Studio Stax "you're live" email (PR 1000; renewalmate.com expired). Don't touch the rest without his OK by name
- RLS policies — they're in place for security, don't remove or bypass
- Inngest publish jobs — idempotency guards are critical, don't remove them. The deleted-post skip in `publishScheduledPost` (Nov 20, 2026) was okayed by Joshua by name, and so was the TikTok pack give-back in the scheduled TikTok send's failure step (Nov 28, 2026, #854)
- The three-pool credit system logic — complex, tested, working. As of July 26, 2026 (PR #535) deduction is atomic via the `deduct_ai_credits` / `refund_ai_credits` Postgres RPCs (`lib/ai-credits.ts`); keep the pool/preference math in sync with the RPC if you ever change either
- Any env vars — don't suggest hardcoding these

---

## Context: The Human Behind This

Joshua works tree service by day (he left the Walmart deli in June 2026) and builds this nights and weekends. He's solo, bootstrapped, budget-conscious. Every decision needs to consider:

1. Does this cost money at scale?
2. Can we use a free tier, prebuilt solution, or existing pattern instead?
3. Does this break anything that's already working?

He's not building features for features' sake. He's building toward 2,000–4,000 paying Pro users and $10k–$20k MRR in 12 months. Every task should move the needle on stability, growth, or user trust.

**Goal: Power to the people. Build the door.**
