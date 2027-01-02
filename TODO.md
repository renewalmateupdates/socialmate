# TODO: decisions that need Joshua

Things a session should not guess at. Each needs a product or business call;
once made, the change itself is small. Delete an item when it's decided and
done. Engineering follow-ups live in CLAUDE.md under "Pick up here".

## Needs Joshua (a click or a query, not a decision)

(Vercel Spend Management is done: checked Nov 27, a $200 budget with alerts at
50, 75 and 100%, pausing off. `supabase/blog_accuracy_nov5.sql` ran: checked Nov 16, the old $5 price is
gone. The November update email finished Nov 18; Resend's Receiving tab no
longer needs a look, because Resend keeps mail only 30 days and the Aug 30
replies expired long ago.)

1. **YouTube's spare client secret can be deleted.** The one ending `To4A` was
   disabled Dec 13 and YouTube uploads have gone out since (Dec 16 on), so the one
   ending `-3zL` is live. Google Auth Platform > Clients > SocialMate Web.

2. **The Gemini key in `.env.local` on your PC is dead.** Google answers "API key not
   valid". Production has its own working key, so nothing is broken for users; it only
   stops local AI tests. Paste a current key into that file when convenient (never in chat).
3. **Recording your voice inside the Android app** needs the `RECORD_AUDIO` permission in
   the app's manifest and a new build. Until then the app offers adding a sound file, and
   the website records normally. Worth doing with the next Play upload.

4. **Turn the backups on** (built Dec 24, not running). Four steps, all in `docs/BACKUPS.md`: run
   `scripts\schedule-backup.ps1`, run `supabase/backup_definitions_dec2026.sql` once, copy the key
   file into a password manager, and start OneDrive so a copy leaves the PC.
5. **A spending limit in X's console,** so a mistake or an abuser can't run up a bill.
6. **Keys for the two sites that moved, before about Jan 2** when Vercel may pause them, each pasted on its Worker's page at Cloudflare:
   the tree service form's mail password, and Sacred Shelves' three (Gemini, Stripe, Supabase).
7. **About Jan 24: press "Downgrade to Free"** on [Railway's Plans page](https://railway.com/workspace/plans).
   The trial ends then, SocialMate stops, and that button brings it back. It shows only once the trial is over.
8. **Sign out and back in once** on socialmate.studio, to prove a sign-in on the new host (moved Dec 30).
9. **Two keys at Railway, under Variables:** `HUNTER_API_KEY` first (without it the HERMES email finder, which is paid,
   returns nothing), then `UNSPLASH_ACCESS_KEY` (SOMA posts come out without images). `/api/admin/health` says when they are there.
10. **Try one Instagram reminder on a real phone.** Turn on push under Settings, Notifications (on an iPhone, add SocialMate to
   the home screen first), then schedule one a few minutes out. Nobody has push on yet, so the ping is unproven.

## Waiting on a decision

(The AI video editor was decided and built Dec 10: a $5/mo add-on, #925.)

1. **What a post with a link counts as on X.** Asked in chat Dec 25, with the numbers.
2. **Gemini's free tier or the prepaid one.** Asked in chat Dec 25, with the reasons.
3. **A custom domain for Link in Bio** comes with Pro and Agency, and Railway's free plan takes one domain,
   which is ours. Nobody has one today. Either Claude finds a free way, or it comes off the pricing page.


## Decided (Jan 1, 2027)

1. **The name stays, and we say SocialMate Studio.** No lawyer. The free US trademark lookup found nothing for "socialmate" or "social mate".
2. **The newsletter goes every two weeks, to people who ticked its box,** and only a first post gets a "live" email.
3. **A page of our real accounts,** and every page with the footer says we never ask for a password.
4. **Meta's review is on hold** (business verification). Instagram reminders stand in for it; don't bring the review up again until Joshua does.
5. **The charity shares agree everywhere, at the higher number:** 2% of subscriptions, 100% of /give, 50% of /story, 25% of merch
   profit, 75% of forfeited partner money.

## Decided (Dec 31, 2026)

1. **Partner payouts.** Joshua: "go with your payout rules and update the terms and pages". A refund or chargeback
   cancels the commission, each commission is held 60 days, and payouts are sent by hand on request from $25.
   Opened the same day, with no commissions in the ledger yet.
2. **Two old partner terms removed.** Joshua: "choose whatever you think is best". Commissions don't expire, and a
   partner needs no paid plan. The three unique indexes on the partner tables ran the same night (checked).

## Decided (Dec 4, 2026)

1. **A Free account with X Booster posts can post to X.** Joshua said "yes, do
   it all" to a list that included this dead end, and Claude took the option
   that keeps what /pricing already sells ("No subscription required"). The
   other option, boosters for paid plans only, is still a small change.
2. **Open YouTube to everyone.** Joshua: "i also want the youtube going to the
   finish line of where users can now utilize it". Claude picked the per-account
   limits first: 3 uploads a day and 30 a month, every plan
   (`lib/youtube-limits.ts`; change the two numbers there to change them).
   Done the same day (#904, #905).

## Decided (Nov 28, 2026)

1. **The unused desktop OAuth client is deleted.** Asked whether to delete
   "youtube-engine-desktop" from the Google project, Joshua said "Yes, delete
   it". It belonged to the Shorts engine in `C:\Users\jbost\youtube-engine`,
   which never got past setup, and asked for a scope the project doesn't
   declare. Google wants every client in the project shown in the demo video,
   so now only "SocialMate Web" needs showing. The Clients page ("Restore
   deleted OAuth clients") can bring it back until Dec 28; after that, reviving
   the Shorts engine needs a new desktop client.
2. **The YouTube API audit form goes in as an individual.** Asked whether to
   apply as Gilgamesh Enterprise LLC or as himself, Joshua said "Just me", even
   though the Terms and Privacy pages name the LLC as the operator. He types his
   address into the form himself; it never goes in this public repo.
3. **No YouTube quota extension for now.** Asked how much daily quota the API
   audit form should request, Joshua said "let you decide idk".
   - Google's quota page (checked Nov 28) gives uploads their own bucket since
     June 2026, 100 a day by default.
   - The 50,000-unit proposal rested on an upload costing 1,600 units, which
     Google cut to about 100 in December 2025.
   - With one channel connected, the form asks for nothing extra
     (`YOUTUBE_SETUP.md` has the wording). Ask again, on the same form, when
     uploads near 100 a day.

## Decided (Nov 27, 2026)

1. **Video Studio's (was TikTok Studio) Post now and Send to drafts are never refused at the
   monthly TikTok cap.** Asked which way to go, Joshua said "do whatever you
   think it best moving forward", and Claude kept them unrefused. They upload
   from the creator's browser straight to TikTok and cost SocialMate nothing,
   which is his rule for staying free. They are still recorded and counted
   (#836). Scheduled videos cost storage and egress, and `/api/tiktok/post`
   still refuses one past the cap. The copy keeps 20 / 60 / 200 a month, which
   holds for scheduled videos. Past the cap, Post now still works and
   scheduling stops until the 1st. Revisit if Post now starts costing money.
   **Nov 28:** the cap is not an upgrade reason. Joshua: "I dont want to make
   tiktok a pro feature". Past it, a one-time TikTok pack (20 scheduled videos
   for $1.99, `lib/tiktok-pack.ts`) extends scheduling instead.
2. **Speed Insights Plus is off.** Asked whether to keep it at $10 a month,
   Joshua said "Turn it off", and its renewal was cancelled the same day in
   the project's Speed Insights page ("..." menu). Plus runs to Dec 19 (no
   refund for the cycle already paid); after that Speed Insights shows only
   the Real Experience Score of routes rated Great or Needs Improvement and
   keeps collecting within the team's allowance. The Vercel bill goes from
   $30 to $20 a month. Turn it back on there (Upgrade) if a speed problem
   needs Core Web Vitals or the Poor routes again.
3. **/refer/CODE credits partners for 60 days, like `?ref=` links (#843).**
   Joshua said "Yes, fix it". The proxy sets the `sm_ref` cookie on
   /refer/CODE too, so a visitor who leaves the page and signs up within 60
   days is credited. Fixing it turned up a bigger bug: the page looked codes
   up in capitals, while every code is stored in lowercase, so /refer/CODE
   and the /z/CODE ZENITH card were a 404 for 288 of the 297 codes, the one
   active partner's included. All lookups go through
   `lib/referral-code.ts` now.
4. **Three promises reworded.** Joshua: "do whatever you think is right and
   accurate". HERMES's Enterprise card says "Campaign limits sized to your
   team" and "Prospect limits sized to your team" (prospects cost Hunter.io
   credits), and the Enterprise page says "limits sized to your team" in all
   nine languages (it said "unlimited scale"). Creator Studio's disabled
   editing buttons, image templates and music note say "Planned" (an AI
   video editor there is item 1 above). The publisher tells someone
   "SocialMate can't post to X. Remove it from this post." instead of
   "support is coming soon".
5. **NONPROFIT50 and STUDENT25 work (Nov 27).** Joshua: students verify with
   a .edu email, length left to Claude, then "You do it in Chrome". Both last
   every payment while subscribed (the pages already promised $4/month for
   nonprofits); NONPROFIT50 stays on the honor system, and STUDENT25 needs a
   school email on the account (#849, in the code box and at checkout). Two
   live Stripe coupons, 50% and 25%, Forever, on the four Pro and Agency
   products: NONPROFIT50 is promotion code `promo_1UgV1H7OMwDowUuUWE6chvtl`,
   and STUDENT25 is `promo_1UgV307OMwDowUuUnfHcsrA5`, whose code name is
   private, so it cannot be typed on Stripe's own page past the email check.
   Checked live: NONPROFIT50 applies in any letter case, STUDENT25 asks a
   signed-out visitor to sign in with a school email and refuses a Gmail
   account.

## Decided (Nov 13, 2026)

1. **18 and over only.** Terms and Privacy say so from the Nov 13 branch (they
   said 13+ with a parental-consent promise nothing checked). What adults
   schedule within each platform's rules is their business, but SocialMate is
   never marketed as an adult tool: it is a creator OS. Fan-platform copy stays
   safe for work.
2. **The free tier is as free as it is to run.** Anything that costs nothing to
   serve stays free; anything with a running cost (video rendering, clipping, AI,
   storage) is credits, an add-on or Pro.
3. **No feature is removed until `/admin/usage` shows what people use.** Until
   then the sidebar starts short and the rest waits under More tools.
4. **The Calendar always opens on today.**

## Decided (Nov 5, 2026)

1. **RenewalMate PRs #13 and #6 closed (Nov 5).** #13's fixes were already on master;
   Speed Insights can be added from the Vercel dashboard later.
2. **The former growth partner's two logins were deleted (Nov 5)** by Joshua in
   Supabase; nothing was left behind in any table.
3. **Pro includes 1 client workspace.** `lib/plan.ts`, `/pricing`, the CLAUDE.md
   plan table, `llms.txt`, `ai.txt`, `/vs/buffer` and `/vs/hootsuite` all agree.
   (The home page also said Agency includes 10; it's 5, fixed in all nine
   languages.)
4. **Creator Hub tips and Twitch go-live alerts stay unannounced.** Next step is
   to onboard one streamer to use them for real (an alert on a real stream, a real
   tip), and announce after that works.
5. **Enki code is out of SocialMate.** Removed Nov 9 (#775), saved at the tag
   `archive/enki-2026-11-09`; `docs/archive/enki.md` says how to restore it.
6. **No one is identified in this public repo.** Customer, partner, contractor,
   family and commenter details were redacted from the docs, the roadmap page and
   a code comment on Nov 5. Git history still has the old text.
7. `stripe.exe` (the 31 MB Stripe CLI binary) is no longer tracked and `*.exe` is
   ignored. If you ran it from the repo folder, reinstall the Stripe CLI
   (https://docs.stripe.com/stripe-cli). The old copy is in git history and in the
   backup tags.
8. Merged branches get deleted (local and remote) once the backup tags exist.
   Unmerged branches stay.
9. Cloud sessions are retired; work happens in local sessions on Joshua's PC, so
   installing the Claude GitHub App on `gilgameshenterprisellc-pixel` is no longer
   needed.
10. `npm run lint` is a gate: 0 errors. Style-only rules are off and `any` plus the
   React Compiler advisories are warnings (see `eslint.config.mjs`).
