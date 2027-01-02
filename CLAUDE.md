# SocialMate — Claude Code Project Context

> Read automatically at the start of every session. Kept short on purpose: the
> dated session log that used to live here is in `docs/history/`, verbatim:
> `claude-log-2026.md` (March to mid November) and `claude-log-2026-nov-dec.md`. Open decisions are in `TODO.md`.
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

**The name on the logo, page titles, share cards and video endings is "SocialMate Studio"** (Joshua, Jan 1, 2027: another company,
at socialmate.app, is called SocialMate too). `BRAND.fullName` and `BRAND.notThem` in `lib/site-facts.ts`; sentences may still say SocialMate,
and the sign-in screens at Google and TikTok do. Don't change those: a new name there means a new review.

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
| Deployment | Railway (one container) behind Cloudflare since Dec 30, 2026; updates are started by hand |
| Analytics | Our own: visits on `/admin/analytics` and page speed on `/admin/speed` (`lib/visits.ts`, since Dec 31, 2026), funnel events in `usage_events`. No cookie, no address kept, 90 days. Countries come from Cloudflare's header, so they stop if the domain goes to DNS only |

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

**Live now:** Bluesky, Discord, Telegram, Mastodon, X/Twitter (pay-per-use: $0.015 a post, $0.20 with a link, X's price list Dec 23, 2026), TikTok (Production API approved May 17, 2026; Direct Post audit approved Oct 23, 2026, so videos post publicly), LinkedIn (OAuth live May 21, 2026 — personal profile, `w_member_social` scope), YouTube video uploads (Google approved the OAuth verification and it opened to everyone Dec 4, 2026; every plan, Free included). Eight live, seven free (all but X).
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
- **One plan at a time** (Dec 25, 2026): before every plan checkout `lib/one-plan.ts` asks Stripe about
  every customer record under the person's email, not only the one we stored. The daily `job-watch`
  emails while anyone pays for two.
- One-month Pro pass (Dec 18, 2026): $8 once, 30 days of Pro, no renewal
  (`lib/pro-pass.ts`). It is a Pro Monthly subscription marked
  `metadata.pass = month`; `/api/stripe/pass-confirm` (dashboard) and the
  daily `end-pro-pass-renewals` job turn renewal off. The webhook is
  unchanged: Pro ends on `customer.subscription.deleted`. Not for accounts
  already on a paid plan; no codes.
- **White Label is off sale** (Dec 24, 2026; it was $20 and $40 a month). Nobody had it, and no
  client could see it. Its two prices stay in the webhook. Don't offer it again before a client sees it.
- `/api/stripe/checkout` sells only `SUBSCRIPTIONS_ON_SALE` (`lib/site-facts.ts`). A new
  subscription goes on that list or its button gets a 400.
- Credit packs: $1.99 (100cr) / $4.99 (300cr) / $9.99 (750cr) / $19.99 (2,000cr)
- **AI video edits in the plan** (Dec 23, 2026): Pro and Agency include 10 a month
  (`PLAN_VIDEO_EDITS` in `lib/plan.ts`), for the person who pays, refilled on the 1st
  UTC and used before the add-on's and the top-ups'. Rows carry `metadata.source` plan.
- AI Video Editor (Dec 10, 2026): $5/mo add-on on any plan, 40 AI edits a
  month; top-up 20 edits for $1.99, one-time, never expire. `lib/video-edit.ts`
  holds the numbers (Stripe `price_data`, no Price IDs). Stripe is the record:
  the server searches subscriptions and payment intents by metadata
  (`type`, `user_id`), so the webhook does nothing for it (checked: no plan
  price, so every webhook branch returns early). Each analysis is a
  `usage_events` row `video_edit` with `metadata.source` month or pack.
  Gemini reads the video through its File API; both copies are deleted.
- Clip maker's AI picks (Dec 23, 2026): ranks clips and writes titles, captions
  and hashtags. No product of its own: one press takes one AI Video Editor edit
  (`reserveVideoEdit`), given back on failure. Everything else in the clip maker
  is free because it runs in the browser.
- TikTok pack: 20 scheduled TikTok videos for $1.99, one-time, stacks, never
  expires (Nov 28, 2026). `lib/tiktok-pack.ts` holds the size and price; there
  is no Stripe Price, because `/api/tiktok/pack` builds it with `price_data`.

**Affiliate/Partner structure:**
- 30% recurring on all subscription payments (Pro, Agency, promos, white label)
- Milestone: 100+ active recurring payments → jumps to 40% forever
- Flat 10% on Starter + Popular credit packs
- Flat 15% on Pro + Max credit packs
- **What a partner is owed is worked out, never stored** (Dec 24, 2026): `affiliate_conversions`
  holds one row per Stripe payment, its id made from the payment, and `affiliate_payouts` one per
  request. `lib/affiliate-balance.ts` is the one place that adds them up; never add a balance column.
  The webhook tells Stripe 200 even when a commission can't be saved, so `partner-commission-check`
  (Inngest, 09:45 UTC) records what it missed and emails only then. Money is sent by hand:
  a payout is `paid` only once "Mark as sent" on /admin/partners has a transfer ID, which
  Stripe is asked about (`lib/partner-transfer.ts`). Approved is not paid.
  **Payouts are open since Dec 31, 2026, by Joshua's three rules** (`lib/partner-payouts.ts`): a refund or
  chargeback cancels the commission, each one is held 60 days, and he sends the money by hand on request, from
  $25. `lib/partner-refunds.ts` asks Stripe about each payment every day, when a partner asks, and when he
  approves. Every page and language says the same rules (`scripts/test-partner-payouts.mjs`).

- **Stripe is checked against our books every day** (Jan 1, 2027): `lib/money-check.ts`, run by `job-watch`, emails when Stripe's messages
  don't reach us or someone pays without getting their plan, and puts SM-Give's share right (missing, doubled, refunded).
  `POST /api/admin/money-check` runs it now. SM-Give gets 2% of subscriptions, 100% of /give, 50% of /story, 25% of merch profit and
  75% of forfeited partner money; the Terms, the pages and the partner agreement must say the same.
- A payout waits for a W-9 from $600 in commissions (`needsTaxForm`, `lib/partner-payouts.ts`). Nothing forfeits money by itself.
- **A deal for a partner's members** is one line in `PARTNER_DEALS` (`lib/promos.ts`), then the code is made on /admin/coupons, where it is
  also given to its partner. Pro Monthly only. A changed deal is made again under the same name.

**X/Twitter quota enforcement:**
- Free: 0 tweets/month (X charges for every post) | Pro: 150/month | Agency: 400/month. A Free account posts to X only with X Booster posts (Dec 4, 2026; `lib/x-posting.ts`)
- X Booster add-on (one-time purchase, stacks, rolls over): Spark 50/$1.99 · Boost 120/$4.99 · Surge 250/$9.99 · Storm 500/$19.99
- Tracked by counting published posts with `platforms @> ['twitter']` this calendar month

**One social account, one SocialMate account (Dec 23, 2026):**
- A social that someone holds can't be connected anywhere else, and after a
  disconnect a different SocialMate account waits `COOLING_DAYS` (30) for it.
  Its owner can reconnect at any time. `lib/platform-jail.ts` decides, every
  connect callback asks it before saving, and `/api/accounts/disconnect` is the
  one way to disconnect. `scripts/test-one-social-account.mjs` holds all of it.

**A client's own page (Jan 1, 2027, Pro and Agency):**
- `/client/<token>`, one per client workspace: the client connects LinkedIn, X, TikTok, YouTube or Bluesky and approves posts, with no
  SocialMate account. `lib/client-link.ts` is the link (one `client_link` row in `usage_events`, its id is the token; off deletes it),
  `lib/client-connect.ts` says whose a connect is (the state must start with `client-` and the cookie must be there), `lib/approvals.ts`
  is the one way to approve or return a post. Every route that sends what someone wrote asks `waitsForClient`; Video Studio, campaigns
  and automations don't, and the page says so. `scripts/test-client-page.mjs` holds it. A team member can open every workspace its
  owner has, so never tell anyone to add a client as one.

**Instagram reminders (Jan 1, 2027, every plan):** `instagram_reminder` in `posts.platforms` is posted by the person, by hand
(`lib/reminder.ts`). When due it becomes a draft with `metadata.reminder.at`, their phone is pinged (an email only if no device
took it), and `/remind/<id>` hands over the caption and picture. It is `published` only when they say so. Never call it
posting to Instagram, and never count it as a live platform. `scripts/test-reminder.mjs` holds it.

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

**Platform philosophy:** Open social (Bluesky, Mastodon, Discord, Telegram, TikTok, YouTube) = free. Gatekept social (X charges for every post; never put its price in copy) = Pro+, or a paid X Booster pack.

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
- **What is left of each free allowance is on `/admin/costs`** (Dec 25, 2026). `lib/allowances.ts`
  reads them and `/api/cron/job-watch` emails at 50, 75, 90 and 100%. Every Gemini call names its
  `{ feature, userId }` and leaves an `ai_call` row with its tokens; `lib/ai-usage.ts` holds Google's
  prices by date, and a new model needs one there. An account may make 500 AI calls a day, and
  `AI_DAILY_BUDGET_USD` stops all AI at a dollar amount (unset while the key is on the free tier).
  Every email goes through `sendMail` or `logIfRejected` (`lib/mail.ts`), which keep Resend's own count.
  "Your post is live" emails stop at 80 a day and never go to our own accounts.
  Stored files count the way Supabase counts them: the average over its month, which starts on the 26th.
- **What we pay for is on `/admin/costs` too, from a private list** (`lib/paid-costs.ts`): the newest
  `paid_costs` row in `usage_events`, changed with `node --env-file=.env.local scripts/paid-costs.mjs FILE`.
  Never put its file in the repo. `job-watch` emails a week before a price changes or a yearly charge.
- **A build reads the blog once** (`lib/blog/rows.ts`, Dec 25, 2026). Every page asking for its own post was
  half of what Supabase sent on a day with many builds. A page that needs `blog_posts` reads through it.
- **Our own videos leave storage three days after they went out; anything else needs a list someone has read.**
  Joshua asked for the first part on Dec 30: `scripts/schedule-tidy.ps1` runs `own-videos.mjs --tidy` once a
  day on his PC, because only there can each file be checked against its original (`-Check` says how it went).
  Supabase's free plan holds 1 GB of files, and most of it was ours. `node
  scripts/own-videos.mjs` only looks, and writes two plans: the ones posted over three days
  ago, and second copies of the same video. `--smaller FFMPEG` writes a third, which deletes
  nothing: it puts a smaller file at the same address, after the other two are done. `--do PLAN`
  does one, once Joshua has said yes to that list, and `--undo PLAN` puts it back. Upload a new
  promo video at that size (H.264, CRF 26, under 2 MB for a still background). A customer's file is never deleted for
  room. One file can be in several posts, so a job that deletes one asks `filesStillNeeded`
  (`lib/media-in-use.ts`) first.
- **Each plan's storage is held on the server** (Dec 25, 2026). `whyNoRoom` in `lib/storage-room.ts`
  counts everything in the person's folders before any file is stored, and the Media Library lists and
  deletes the same files. A page never writes to storage by itself: it goes through `uploadMediaFile`.
  A place that keeps a stored picture's address goes in `whatNeeds`, or that picture can be deleted.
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
| Back up the database | `npm run backup` (about 12 s; Supabase's free plan makes none). Every table and the account list, encrypted, in `SocialMate-backups` in the home folder, opened again and counted. It writes one row, the note that it ran. Run it before any SQL that changes or deletes rows. `docs/BACKUPS.md` has the daily run, the key, and how to put back a few rows or all of it. After changing how it works, GitHub loses a made-up database and restores it (`scripts/check-restore.mjs`) |
| Competitor facts | `node scripts/check-competitors.mjs` (read-only, a few seconds): reads 32 competitors' own sites and says where `scripts/competitor-platforms.json` is out of date. `npm test` holds every `/vs` page to that list. Run it monthly, and read the page it names before changing anything. It also reads 55 pricing pages against `scripts/competitor-prices.json` and says which number vanished; one that only moved to another plan still needs an eye, and nine sites need a browser (the file names them) |
| Submit URLs to IndexNow | `node scripts/indexnow-submit.mjs` |
| Redraw the share image | `node scripts/make-og-image.mjs` (after any price, free-cap or platform change; `npm test` fails until it's run) |

Deploys: **the live site is Railway since Dec 30, 2026, behind Cloudflare** (`docs/RUN_ANYWHERE.md`). **A merge
doesn't reach it by itself**: push `main` to `try-railway`, then deploy the latest commit at Railway, and ask
`/api/up` for the version. Its GitHub app stays off: it asks to change code, workflows and repo settings (Dec 30).
Vercel no longer builds `main`; only a branch named `preview/` gets a preview there. Production settings
live at Railway, under Variables.

The live site is one container that fits half a gigabyte, for Railway's free plan. A change to `server/`, `Dockerfile`
or `proxy.ts` runs the container on GitHub. A build there gets no secret, so a
finished page that needs our key goes in `PAGES` in `app/api/cron/refresh-pages`, and a file is read
by a name written out in full, or the build packs the whole project.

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

## Clips and video, all in the browser (Dec 23, 2026)

- **One engine:** `lib/video/` (scene, mix, render, finish) draws and exports for
  Video Studio, the AI Video Editor and the clip maker. The preview and the file
  call the same draw function; never add a second renderer.
- **An account first** (Joshua, Dec 23): the clip maker, the free tools and the guide
  PDFs need a free account; their pages and every guide stay open to read. The rules are
  in `lib/account-first.ts`, the card is `components/tools/ToolGate.tsx`, and signing up
  from one goes back to it before setup. A new tool page goes inside `<ToolGate>`.
- **No "Made with SocialMate" on any video.** TikTok's content sharing guidelines ban an
  app's name, logo or watermark on what it shares there.
- **Clip maker** (`/clips`; `/tools/clip-maker` is its public page):
  `lib/clips/moments.ts` finds moments from loudness, `public/workers/captions.js`
  makes captions with a pinned Whisper model checked by hash, `look.ts` draws,
  `handoff.ts` carries a finished clip through sign-up into Video Studio.
- **Words to video** (`/clips?tab=words`): `lib/words/script.ts` splits and times the
  text (fuzzed: no word may go missing), `draw.ts` draws the three looks, `music.ts`
  lists the 20 tracks in `public/music`, which we made with
  `Videos/music-tracks/make_music.py`, so there is nothing to license. `renderVideo`
  takes no `file` here; everything else is the same engine.
- **Catch live** (`/clips`): `lib/clips/live.ts` reads up to 10 Twitch chats from an
  open tab and `/api/clips/twitch/capture` asks Twitch for the clip as the person who
  connected it, 100 a day. No server watches anything, which is why it is free.
  Never add a downloader of other people's streams.
- **To check a screen without an account:** `app/zz-video/` sample pages (excluded
  from git) against `Videos/SocialMate demo/capture/sample-account/dev.mjs`. Delete
  them before a build.

## Admin Tools (built Apr 20, 2026)

**The admin is one command center (Dec 22, 2026).** `app/admin/layout.tsx` is the one
gate (`requireAdmin()`) and wraps every screen in `components/admin/AdminShell.tsx`
(rail, Ctrl+K palette, live status). A new screen is one line in
`components/admin/nav.ts` plus a page that starts with `<PageHeader>`; it brings no
frame, back link or colors of its own, because `app/admin/command.css` redefines the
shared tokens under `.cmd`. `scripts/test-admin-command.mjs` holds all of it. The
Bridge (`/admin`) reads `/api/admin/pulse`, `/api/admin/signals` and `/api/admin/hq`.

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
  call now goes through `GEMINI_MODELS` in `lib/gemini.ts`, in order:
  `geminiModel()` for a person waiting (40 s in all) and
  `geminiLongModel()` for longer answers and background work. Since Dec 25 a model that
  has said nothing for 4 s (15 on long answers) is joined by the next, and the first answer
  wins. `scripts/test-gemini.mjs`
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

**From: December 22, 2026: what covered the first video (PRs 1006, 1007)**

- **Look at a new person's first screen with empty browser storage.** The menu
  guide opened over "Choose a video" for everyone sent from setup to Video Studio.
  Nobody who builds the app sees it, because their browser dismissed it long ago.
- **A floating button always covers something.** Lifted off "Next", the feedback
  button landed on the trim strip and Post. Where a page has no free corner, put
  the link in the page (`components/FeedbackLink.tsx`).
- **A sample page needs the real address.** Rules keyed to a path don't run
  anywhere else, so a sample at another address showed an overlap the live app
  never had.

**From: December 24, 2026: Link in Bio had never saved a page**

- **A check that skips what it can't read has to say so.** The schema audit
  read only `.insert({ ... })`, so a payload built in a variable was passed
  over and every run said "no phantom columns". It follows variables, arrays,
  `.map()` and spreads now, reports required columns an insert never sets, and
  prints what it could not follow under NOT READ. Check those by hand.
- **An empty table is a bug report until one real save has gone through.** To
  let the database judge a row without keeping it, insert it with a second row
  whose `id` is null: `null value in column "id"` means the real row passed.
- **Grep a paid feature's settings for a reader.** A value only its own settings
  screen reads back is a promise with nothing behind it.

**From: December 24, 2026: paid promises with nothing behind them**

- **A number on a plan card is imported from `lib/plan.ts`, never typed.** 90-day
  and 6-month analytics, PDF reports and AI image generation were sold and not
  built. `scripts/test-plan-promises.mjs` compares the sales pages with the code;
  a new tool or plan limit goes in `AI_TOOLS` or `lib/plan.ts` first.

**From: December 24, 2026: "Post now" was 30 px wide on every phone**

- **Look at a screen after someone has used it, not only when it opens.** A button that
  appeared after the first letter squeezed "Post now" for eight months, and every check
  had looked at the empty page. Nothing joins the row that holds the main button.

**From: December 24, 2026: a scheduled post forgot which account it was for**

- **An answer a screen asks for is saved with the row.** Post now used the account picked in
  Compose; a scheduled post dropped it and went out from the newest one. The account is in
  `posts.metadata.accounts` (`lib/post-accounts.ts`) and `tiktok_posts.tiktok_account_open_id`.
  Fill in a missing choice when the post is saved: a default read at send time changes.

**From: December 24, 2026: whose is it, and who may send it**

- **An id in a request says which one, never whose.** The service key skips row security, so a
  route asks `ownsWorkspace` (`lib/team-workspaces.ts`) before it reads or writes by a workspace
  id, and `ownsMediaPath` (`lib/media-paths.ts`) before it touches a stored file by its path. A
  path in a row the browser may write counts as a request.
- **A form anyone can send goes through `lib/open-forms.ts`** (emails and rows a day, text escaped)
  and into the list in `scripts/test-ownership-and-forms.mjs`.

**From: December 24, 2026: refused posts were announced as published**

- **An answer of 200 is a claim.** The scheduled job reads any 200 from `/api/posts/publish` as
  "published everywhere" and tells the person so, and the route gave one to posts every platform had
  refused. Test a hand-off by running both halves together (`scripts/test-publish-outcome.mjs`).
- **A sender reaches its platform only through `call` and `send`** (`lib/publish/http.ts`): `send`
  is the one call that makes the post public, and when it gets no answer it is never repeated by
  itself. A file it can't use fails that platform with the reason; never post the words alone.
- **Say it before you do it** (Dec 25, 2026). A server killed while a platform was taking a post left
  nothing behind, and the backup sent it twice. So `send` first writes on the post that this platform
  never confirmed it (`lib/publish/sent-ids.ts`), and the answer takes that back. Whoever takes over a
  dead run's post (`lib/publish/claim.ts`) never sends there again by itself.

**From: December 24, 2026: one 50 MB video took 265 MB of memory to post**

- **Fetch holds what it sends.** It reads a form's files whole, and keeps a second copy of any body in
  case of a redirect: five videos at once took over 1 GB. A post's video stays on disk
  (`fetchVideo` in `lib/publish/video-file.ts`) and goes out through `call` or `send`, which avoid both.
- **Two checks need the real thing.** `node scripts/check-gemini-upload.mjs VIDEO SECONDS` runs one real AI
  edit through the route (about a cent). For a platform, send a private video to our own YouTube channel.

**From: December 24, 2026: "5x cheaper" was still counted from $5**

- **A ratio is a price, and so is a translation.** "5x cheaper" outlived the August price change on 13
  comparison pages, and eight languages still sold Pro at $5. `scripts/test-price-math.mjs` works each
  ratio out again; `scripts/test-locale-prices.mjs` holds every translated price to the English one.
- **An answer added on a press is not on the page.** /faq sent 39 questions and no answers to every
  search engine and AI assistant. Render it and hide it (`hidden={!open}`).

**From: December 25, 2026: every first AI answer took over 20 seconds**

- **Ask the next one while you wait, not after you give up.** Both big Flash models said nothing all
  day and Flash-Lite answered in three seconds, after two waits of ten. And a fallback with no time left
  is no fallback: SOMA and campaign rewording gave the first model all of theirs.

**From: December 25, 2026: Railway never read our settings file**

- **A settings file is a claim. Read what the host says it is running with.** `railway.json` asked for 20
  seconds of overlap and Railway ran with 10, typed on its own page: it stopped reading that file for new
  services in August. The next project made from our guide would have cut people off at every update.

## Pending / In Progress

> **One "Pick up here", replaced, never stacked.** Edit this list in place: remove
> what is done, add what is new. A finished change goes in
> `docs/history/claude-log-2026-nov-dec.md` (or a newer log), never here. This section
> had grown to 2,300 lines by Dec 21, 2026; keep it under about 100.

**Standing orders (Joshua, Nov 25, 2026).** If it costs us nothing, do it; if it
costs money, later or Claude's judgment.
- Claude merges its own PRs once checks pass and the preview checks out.
- Additive SQL on production (new tables, columns, indexes) is fine once both audits
  pass. A session has no database URL, so hand Joshua the SQL in chat. Blog rows go in
  through the service-role key.
- Claude may resync Inngest and do Joshua's to-do items in his Chrome, except
  sign-ins, payments, tax forms and accepting terms.
- Still Joshua's yes first: changing what a plan includes or costs, removing a feature,
  money, emailing or messaging users, anything posted publicly in his name, deleting
  data, dashboard settings, and the ask-first list below.

**Pick up here (updated the night of Jan 1, 2027; live version `a46adc1`, PRs 1087 to 1094).** Start with the first post: of 179 sign-ups with two weeks behind them, the
only 5 who came back were among the 20 who published in their first week. The first posts from Railway went out on Dec 31, on all ten
platforms. `gh pr list` shows what is open, and `/api/up` which version is live. Never write "no signup" or
"no account" about the clip maker, the free tools or the guide PDFs, in copy, posts or videos
(PR 1022). Joshua's standing yes (Dec 21): fix any leak you find; the
ask-first list still holds.

*Leaving Vercel for $0. Joshua approved it on Dec 25: spend on nothing but domains and Stripe's
fees, and put no card anywhere without asking him.*
- **Joshua won't pay Vercel's overdue bill** (Dec 30), so its sites may pause from about Jan 2. Don't ask him
  to pay it. SocialMate no longer depends on it.
- **SocialMate moved to Railway on Dec 30, 10:57 PM,** through Cloudflare, with no failed visit
  (`docs/RUN_ANYWHERE.md`). The daily jobs run there and are off at Vercel. The way back is one record at
  Cloudflare, and only while Vercel still answers. Left: an existing account signing back in,
  and **the day the trial ends, about Jan 24**: the site
  stops until "Downgrade to Free" is pressed on Railway's Plans page. The free plan keeps our domain.
  Railway stops at $5 of use, no card. TikTok pulls videos through Cloudflare while it is in front, which its
  free plan doesn't allow for long: once Railway has its own certificate, set the bare name to DNS only.
- **Sacred Shelves and the tree service site moved to Cloudflare on Dec 25.** A merge there still
  deploys to Vercel only: run `wrangler deploy` from their repo too, until Cloudflare builds them.
  The tree service's form, Ask Shelby and membership still answer at Vercel until their keys are at
  Cloudflare. GitHub asks both sites every six hours (`site-check.yml` in each repo).
- **The other two have a checked copy and no domain yet:** Gilgamesh at Cloudflare, Raid Ready at
  Netlify. Both wait for a sign-in where their domain is registered.
- **Vercel's $20 ends only when every project has left,** after 30 days on the new hosts. The morning
  brief counts the days, and a reminder is set for Jan 25.
- **A whole copy to test big changes on:** the branch `try/whole-copy` starts the container,
  Supabase's own software, Inngest's own server, a real Chrome and pretend platforms on GitHub's
  free machines. Merge what you want to test into it and push. Don't merge it into `main`.
- **Backups** wait for four steps in `TODO.md`. Never call them running before all four are done.
- **Our older videos were made smaller on Jan 1, 2027** (115 files, 509 MB to 232 MB, same addresses, nothing deleted). All stored
  files came to 858 MB that day, customers' included. The month to Jan 25 heads for an average of 982 of 1,024 MB, so keep new uploads small.
  Read the total on `/admin/costs`: `own-videos.mjs` counts only ours.
- **The newsletter goes out every two weeks, only to accounts whose box was ticked** (Joshua, Jan 1): the yes is
  `newsletter_opted_in` on the account, because the column's own default is yes. "Your post is live" is emailed for a first post
  only. Before that, 300 newsletters an edition took 60 of the 100 emails a day for five days, and Jan 1 reached 98.
- **A custom domain for Link in Bio is sold on Pro and can't be delivered on Railway,** whose free plan
  takes one domain. Nobody has one. Find a free way or take it off `/pricing` (his call, `TODO.md`).

*Clipping, shipped Dec 23 (PRs 1016, 1017 and Catch live):* AI picks answered for
real on production that day (39 s for three clips). Still to prove: one Twitch clip made by
Catch live. The Gemini key in this PC's `.env.local` is refused by Google, so AI can only
be tested on production. Read `clip_saved`,
`clip_to_post`, `live_catch_started` and `words_video_made` about Jan 2. Words to video has
not been tried on an iPhone. After Dec 26, re-check Highlightz's
prices and `/vs/highlightz`: its free plan was due to end that day.

*Next to build, in order:*
1. **People who press Connect and never finish.** Reworked Dec 23: two of the "stopped"
   were connected and wrongly told they were over their limit (fixed Dec 22). Since the
   night of Dec 18, TikTok is 9 of 10, Discord 0 of 1, and nobody had tried Telegram.
   Telegram now finds the channel itself and survives a reload. Next, read Telegram's
   `connect_failed` by `step` (`closed` is new) and `connect_clicked` with `step: 1`
   (opened BotFather). If people still stop at step 1, the answer is one shared
   SocialMate bot, so nobody makes their own; that is a bigger change.
   **Since Jan 1, 2027 Compose connects in place** (`components/ConnectHere.tsx`): 6 of 73 sign-ups in two weeks wrote a
   post with nothing connected and none sent it. About Jan 15, read `connect_clicked` and `connect_succeeded` with
   `where: compose`, then a post after it, and `compose_left` with `nothing_connected_to_post_to` (5 people before).
   Setup's last screen does the same for people who skipped connecting (`where: setup_end`; 11 in two weeks, none posted).
   Setup sends the first post at once (`kind: sent` in `starter_saved`), and a Telegram post is checked when it is scheduled
   (`lib/telegram-ready.ts`): all 12 who connected a text platform in 30 days and never posted were on Telegram, and of 17
   people who ever sent one there 7 had it arrive. About Jan 15 compare that with the new ones.
   **Leave out people who only made a Link in Bio page** before reading a funnel: 23 of 131 in 30 days, and all 8 saved
   pages were businesses after a backlink (the pages are `noindex` and their links `nofollow`, so they gain nothing).
2. **People who connect with nothing to post.** Of 35 ChatGPT signups in those 30 days,
   the seven whose first-hour post still stands brought their own video, text or
   sentence; none was setup's stock starter. Of the 25 who scheduled nothing, 12 never
   connected, 4 added a video and left, and 9 connected with a draft at most, usually
   our untouched starter. Since Dec 23 setup asks what they want to say and their line is
   the post, word for word; "Skip to connecting" reaches that question too. Read
   `starter_saved` by `source` (own, starter, starter_edited) and whether own posts go up.
   Count those three groups apart: a fix that works on the 9 looks like a failure on 25.

3. **TikTok people with no video.** Of 139 connected people with nothing published, 94 connected TikTok, 9
   had a post fail and most never tried. In December 18 of 36 left Video Studio without adding one, so its
   empty screen offers words, photos, a long recording or a plan (Dec 31). Read `studio_no_video` by `choice`,
   and `words_video_made`, about Jan 7. Bringing in old posts (a Reddit idea) would reach 5 people: Bluesky's.

*Selling to agencies and partners (since Jan 1):* the client page, partner deals, partner invites and a public agreement
(`/partners/agreement`, text in `lib/partner-agreement.ts`) are live. Who was written to is in the private memory, not here. Look for
replies about Jan 5, one follow-up at most about Jan 8. A yes to a member deal is one line in `PARTNER_DEALS`, a deploy, then the code.

*To read:*
- About Jan 8: the first renewal since the move. It is the first real payment to test Stripe's webhook secret at Railway; `money-check` emails if it fails.
- About Jan 20: whether the sign-up note "Instagram, Facebook and Threads aren't open yet" (Jan 1) cost sign-ups: `signup_viewed` against
  `funnel_signup_completed`, two weeks either side.
- `/admin/funnel` compares each week's sign-ups at the same age (`lib/signup-groups.ts`, Dec 31): connected, scheduled and
  published in 7 days, and who came back on days 8 to 14. In its first reading almost nobody came back, so read that column
  first after any change to setup.
- About Jan 7: `clip_to_post` by `after` (saved, next). It was 0 for all time before Dec 31, while people
  saved up to twelve clips at once. And `/admin/funnel` by first action: people who came for a Link in Bio
  page never connect, so they aren't a failed setup.
- About Dec 29, did the Dec 22 leak fixes work? Before: of 20 outside signups who
  connected in 10 days, 13 scheduled or published nothing (9 TikTok, stopped on
  setup's last screens; 4 Telegram, from before the Dec 17 and 18 connect form that
  requires a channel). Read `tiktok_studio_opened` with `via: onboarding` against
  `connect_succeeded`, `tiktok_video_added` without a post after it (PRs 1006 and 1007 cleared
  what covered the first video, the trim strip, Next, Schedule and Post), and `connect_returned` results. Count scheduled posts too,
  from the funnel events: a scheduled post that later failed or was deleted is missing
  from a count by status (that turned 10 of 35 into 7).
- A missed daily signup check turns the light on `/admin` red and, since Dec 23, emails
  the admin from `/api/cron/job-watch` (Vercel's scheduler, 13:30 UTC, not Inngest). Add a
  job to `WATCHED_JOBS` when it is silent on success, and keep the watch 3 hours after it.
- About Dec 26: Discord `connect_succeeded` against `connect_clicked`, and
  `empty_connect_card_clicked` against first connections (#999).
- `last_sign_in_at` and `last_active` don't move when someone returns on a saved
  session. Read `usage_events` before saying a person hasn't been back. The check-in emails do (`lib/comeback.ts`).

*Not proven with a real run yet:* an Instagram reminder's ping on a real phone (no device has push on), the client page with a real
client's sign-in, Telegram finding a channel with a real bot (Dec 23), one Gemini video answer in the AI Video Editor
(#925), browser push on a real browser (#877), a TikTok pack purchase (#854), one
Creator Hub tip in live mode, a brand-new Google signup through `/api/auth/google`
(#979), and the 320 px Video Studio header on a real phone.

*Dates:*
- Scheduled SocialMate posts and Sacred Shelves verses run to about Jan 12, 2027.
- Jan 1: Google's paid Gemini prices double (`lib/ai-usage.ts` has both). Jan 5: `/admin` turns
  red if no backup ran in 3 days. Jan 8: the partner commission check runs for the first time.
- The PR 1000 note and homepage badge end by themselves on Jan 19, 2027
  (`lib/milestone-1000.ts`).
- Early March 2027: import the content calendar rows that were past the scheduling window.

*Waiting on someone else, or dormant:*
- **Instagram, Facebook, Threads:** built and gated; Meta App Review is on hold, not submitted
  (`META_SETUP.md`). Not a public claim. Instagram reminders are what we offer meanwhile.
- **Google Play closed test:** 9 of 12 testers on Dec 21, then 14 days with at least 12
  opted in. Testers join the Google Group socialmate-testers, then the opt-in page.
- **Kick go-live alerts:** off until `KICK_CLIENT_ID` and `KICK_CLIENT_SECRET` are at
  Railway.
- **MCP server:** submitted to Claude's directory Dec 18 (`docs/MCP_LISTING.md`).
- **Creator Hub tips** stay unannounced until a streamer has used them for real. Go-live alerts
  have been; announcing them is Joshua's call.
- **LinkedIn Company Pages** need `r_organization_social` and `w_organization_social`.
  **The Apple App Store** is deferred.
- `TESTIMONIALS` in `app/wall-of-love/page.tsx` is waiting for a first testimonial, given
  by email; then remove the page's noindex.

*Standing rules that came out of the archived entries:*
- Every count of people leaves out `lib/internal-accounts.ts` and the reviewer logins.
- Fan-platform pages are safe-for-work promotion only. Stripe restricts adult businesses.
- User-facing changes go in `lib/changelog.ts`, each first sentence standing on its own:
  the Sunday newsletter reads it.
- Keep the npm `overrides` for zod and gaxios until inngest and gcp-metadata depend on
  safe versions themselves.
- After content edits: `node scripts/crawl-site.mjs`, then
  `node scripts/indexnow-submit.mjs`.

Joshua's decisions are in `TODO.md`. Before rebuilding anything that sounds familiar,
search `docs/history/`.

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
