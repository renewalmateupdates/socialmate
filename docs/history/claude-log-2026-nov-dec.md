# SocialMate session log, November 16 to December 19, 2026

The "Pending / In Progress" section of CLAUDE.md as it stood on December 21, 2026,
moved here verbatim. Newest first. Earlier work is in `claude-log-2026.md`; what is
still open is in CLAUDE.md under "Pick up here".

---

## December 31, 2026 (evening): RenewalMate's posts, and what a $5 plan covers

- **19 blog posts sent people to RenewalMate, whose site is gone.** Joshua picked rewording. The advice
  stays, a spreadsheet does the app's job, and a post that names it says it is offline. Addresses didn't
  change. `scripts/blog-corrections-dec31.mjs` holds the edits; the tool also sets category, author and tags now.
- **A $5 plan is the price of one account.** Publer's own calculator says $28 for seven, and analytics,
  recycling and competitor analysis are on Business, $49 for seven. The Publer, Hypefury, Buffer, Hopper HQ
  and Social Champ pages now show one account and several side by side.
- **Six tools we couldn't confirm that morning.** PostPickr starts at 19 euros, not 8, and has a free plan and
  Telegram. Ripl schedules only on its $19.99 plan. X lists X Pro under Premium+ only. Shield and Postoplan
  were offline, so their pages say so and quote no price.
- **Our Keystroke page described a tool nobody else mentions.** The products by that name do other things.
  Its address goes to `/for/linkedin-creators`.

**Rules that follow**

- **An entry price needs its unit.** "From $5" and "$8" can't be compared until both say how many accounts.
- **If our page is the only one that describes a product, look for the product.**

---

## December 25, 2026 (later): two sites off Vercel, one plan at a time, and a build that asks 28 questions

- **Joshua approved all nine of that night's changes and the moves,** and asked for no cost but domains
  and Stripe's fees. 1047 to 1052 went in the same morning, then what turned up on the way: 1053 to 1057.
- **One person could end up paying for two plans.** Stripe can hold two customers for one person, and
  checkout asked about neither. It looks up every record under their email now, says on the button why
  it won't sell a second, and a daily check emails about anyone it finds (#1053).
- **The tree service site and Sacred Shelves serve their own domains from Cloudflare's free plan.** The
  name servers moved first, with every record compared and nothing else changed; then a Worker took the
  addresses over while Vercel stayed behind it, so going back is taking one route away. That was done
  for real on the tree service site: 134 requests in a row, none failed. Each site's addresses were
  compared one by one (29, and 1,490 of 1,492).
- **SocialMate ran at Railway** with made-up data: four updates without a failed visit, about $2.90 a
  month of memory out of $5. The rehearsal on GitHub, at the free plan's size, passed 85 of 85 (#1054).
- **Railway never read `railway.json`.** What kept those updates smooth was typed on its Settings page. The
  file is gone, and the guide lists the five settings. Its test holds them to the server's own numbers. That
  afternoon its updates hung for over an hour, for others too, while the running copy kept answering.
- **Storage is an average, not a peak.** Supabase counts the mean over its month, which starts on the
  26th, so a full bucket shows up as a limit about eighteen days in. The Costs page does the same sum
  now (#1056). 128 of our own videos can be half the size with no difference you can see (#1055).
- **Half of what Supabase sent went to our own builds.** Every page asked for its own blog post: 886
  questions a build. Now 28, read in its own log after the first build on `main` (#1056).
- **The Costs page has what we pay for,** from a private list, with Stripe's fees and an email a week
  before a price changes (#1056).

**Rules that follow**

- **Ask about the person, not the record we stored.** A second Stripe customer, a second row, a second
  login: the check that trusts our own id misses exactly the case it is for.
- **Move the records first, the site second, and keep the old host behind the new one.** Then the way
  back is one line and takes seconds. Try it while nothing is wrong.
- **A quota has a shape.** Peak, sum, or average: read which on the vendor's page before saying how
  full it is. We said 166% used, and it was an average that stood at 57%.
- **Count what your own builds and checks use.** In one day our builds asked three times what the live
  site did, and checking videos from one PC sent out 177 MB.
- **A test that measures memory counts what is held,** not garbage nobody has cleared yet
  (`scripts/lib/most-held.mjs`). It passed here and failed on GitHub's machine.
- **After moving a static site, open every page in a real browser and look for files that fail.** An
  export built on Windows names some of them wrong, and the page still looks fine.

---

## December 25, 2026: nine changes live, and a whole copy of SocialMate off Vercel

- **All nine reviewed pull requests are on `main`** (1036, 1037, 1039, 1041 to 1046), each
  re-tested by itself first, with the live site checked after each. Still off on purpose:
  partner payouts (`PAYOUTS_OPEN`), the Fly.io deploy (`DEPLOY_TO_FLY`), and clearing our own
  videos (each list needs its own yes).
- **Cloudflare Workers can't run SocialMate safely.** Both ways of putting Next.js there were built
  and every page and API route was asked. OpenNext used 120 of the 128 MB that every plan gets, took
  9 to 16 ms of processor a request against 10 ms on Free, and checkout failed. vinext (a beta) was
  smaller, and a 50 MB video saved before it is sent never answered in either. The trial is the
  branch `try/cloudflare`. The four small sites do fit free hosting, and each repo has a pull
  request that readies it without moving it.
- **The container holds up.** The branch `try/whole-copy` runs it at 460 MB and one processor, with
  no way to the internet, beside Supabase's own software, Inngest's own server and pretend
  platforms, on GitHub's free machines. A real Chrome signs up, connects, posts, schedules, buys and
  cancels. Fifty people for 30 seconds with twenty posts due: every post out within about 2 seconds
  of its time, once each, memory under 180 MB. Killed while a post waited, the post still went out,
  once.
- **Killed while a platform was taking a post, it sent that post twice.** The live code did too (#1051):
  nothing said the first one had been on its way, so the backup sweep took it for a post nobody had
  tried. The post now says where it is going before it leaves, and whoever takes over never sends
  there again by itself.
- **A scheduled TikTok could wait for the next hour** (#1051). Its job can wake a moment before the time
  it asked for, looked only for videos already past theirs, found none and left the video to the
  hourly sweep. Inngest's own record of one such job on the live site: finished 0.37 s after the
  video was due, "total: 0". It now takes anything due within five seconds. A video due on the hour
  hid this, because the sweep runs at that very minute.
- **What else the copy found that the live site hid:** a new person's first dashboard opened two guides
  at once, with one running off the screen; Compose ticked YouTube for a post with no video; Enter did
  nothing on the two-factor code; each plan's storage was only checked in the browser; and a reader
  with another language had every page drawn twice.

**Rules that follow**

- **An adapter that builds is not an app that runs.** Both Cloudflare builds finished clean. The
  failures showed only when every route was asked and a real 50 MB file went through.
- **Test with an account that has never been here, in a browser that has never been here.** All the
  first-screen problems above are invisible to anyone who has used the app before.
- **Kill it at the worst moment, not at any moment.** Killed while posts waited, everything looked
  safe. The double send showed only when the machine died inside the one second a platform had the post.
- **A job that waits for a time takes what it woke for, not what is due "now".** Clocks differ by a few
  tenths of a second. Test with a time that isn't on the hour. What a finished job answered is in
  Inngest's API: `GET https://api.inngest.com/v1/events?name=...`, then `/v1/events/ID/runs`, with the
  signing key (read only, about a week back).
- **Resyncing Inngest takes one command:** `curl -X PUT https://socialmate.studio/api/inngest` does what
  the dashboard's Resync button does. Run it once a merge that adds or changes a job is live.
- **A free allowance is not a spending limit.** For each service, find out what happens at the end of
  the allowance: a pause, a refusal, or a bill. Of everything planned, only Fly.io can send one, and
  it bills the whole month once the free amount is passed.

## December 24, 2026: the FAQ sent 39 questions and no answers

- **/faq and /support** added an answer to the page only when its question was pressed, so the
  HTML that search engines and AI assistants read had the questions alone. ChatGPT is the
  largest known source of signups. The answers are always in the page now, hidden until
  opened, and /faq gives them as FAQPage data as the comparison pages do.
  `scripts/test-faq-answers.mjs` renders the closed accordion and looks for the answer.
- **The free plan post** said 100 posts a month and up to 10 client workspaces on Agency
  (250 and 5).
- **SM-Give:** four stored posts still promised 75% of merch (25% of profit since December
  14), and ten comparison tables said 2% of revenue is "donated". The 2% is recorded for the
  fund when a payment clears; nothing has been paid out yet, so the pages say "2% of
  subscriptions" and "set aside". Still open for Joshua: support donations are 10% in the
  Terms, 50% on /give and 100% in the FAQ and in the webhook.

## December 24, 2026: "5x cheaper" was still counted from $5

- **13 comparison pages, the FAQ, the agencies page and a stored post** did math from the
  old $5 and $20 prices. The August sweep changed the prices and left the ratios beside
  them. All of them overstated the saving; the agencies page's search description still
  sold the $29 plan at $20. Each now comes from the price its own page quotes.
  `scripts/test-price-math.mjs` holds it: the next price change fails the tests until the
  ratios move too. It catches 21 of the old lines when run on the old pages.
- **What we said about others was wrong too.** Three tables said Buffer or Publer has no
  free plan, one said Later can't post to LinkedIn, and HubSpot's $800 plan was called
  Starter (it is Professional). Our two Later pages disagreed about its free plan (5 posts
  and 30 posts); Later gives no number, so the pages say that. The other comparison pages'
  competitor facts have not been re-read since they were written.
- **Three stored posts still sold BDAY31**, which ended December 15. They open with a line
  that says so.
- **Eight languages still sold Pro at $5 and Agency at $20**, on about a hundred lines: the
  audience pages, the agencies page, the home comparison, Partners, About and the Pro button
  in SOMA. Someone reading in Spanish was shown one price and charged another.
  `scripts/test-locale-prices.mjs` lets a translated line name only the prices its English
  line names, however the language writes them. Two guides had the same leftovers.

## December 23, 2026: setup asks what they want to say, and a missed job emails

Both came from Reddit comments that were right.

- **Setup's first post is their own line.** Step 4 opened with a starter we wrote, and
  the sentence helper behind a link wrapped their line in our wording. Now the question
  and the post box are one thing, so nothing is added. The examples are placeholders,
  "Write one for me" is the old starter, and it hides once they type so it can't write
  over them. An empty press says what is missing. `nextAfterConnect` no longer sends
  "Skip to connecting" people past the question. The helper stays on Accounts and Compose.
- **`/api/cron/job-watch`** emails when a watched job is late, or when the heartbeats
  can't be read. It runs on Vercel's scheduler so Inngest being down can't silence it. It
  does not cover Vercel itself being down.

## December 23, 2026: Telegram finds the channel itself

Read every path of the people who pressed Connect and stopped since Nov 22. Two of the
TikTok ones were connected: TikTok's double hit had told them they were over their
plan's limit (fixed Dec 22). Telegram on a computer was the worst, 2 of 6, all before
the guided form of Dec 18, which nobody had tried yet.

- The form asks Telegram where the bot was added (`getUpdates`, `my_chat_member`) and
  shows the channel by name. No offset and no `allowed_updates` are sent, so nothing in
  the bot changes. A bot with a webhook gets the typed field, as before.
- The form's place is kept in sessionStorage for 30 minutes, per person and workspace,
  and removed when it closes. It holds the bot token, so never localStorage.
- Setup no longer links to BotFather above the Connect button: that sent people away
  before they had seen what to do there.
- `connect_failed` with `reason: 'closed'` and the step; `connect_clicked` with
  `step: 1` when BotFather is opened.

Walked on a production build at 320, 375, 390 and 1280 px with a made-up account and
Telegram's answers faked. Not yet run with a real bot. **`next dev` shows a stuck
spinner behind setup's connect forms** (Strict Mode runs the effect twice); the
production build does not, so check `next start` before chasing it.

## December 22, 2026: the feedback button had no free corner in Video Studio (PR 1007)

Measured at six phone and tablet sizes and on a laptop, for every control something else
sat on:

- **The "TikTok connected" note covered "Next: caption and post"** at every phone size, and
  "Choose a video" on a 360 x 640 phone, and ran to the left edge of the screen. It shows
  under the header now, goes away once a video is in, and says "Add a video" (a phone has
  nothing to drop). `Toast` takes `place="top"` for this, and every toast keeps a margin on
  both sides.
- **The round feedback button** had been lifted above the Next bar on Nov 19. There it
  covered the end of the trim strip, the "Choose who can see this video" row and the edge of
  "Post to TikTok" on a phone, and "Schedule" on a laptop. Once a video is in, feedback is
  a "Something not working? Tell us" link at the end of the page (`lib/feedback-link.ts`).
  The button hides only while that link is on the page.

A sample page has to use the real address. The first report, that the button covered "Next",
came from a sample page at another address, where the button's rule for `/tiktok/studio`
didn't apply. The live app never did that.

## December 22, 2026: what a new person sees right after connecting TikTok (PR 1006)

Found while recording the new setup flow with a made-up account, on screens the way a
first-time browser gets them. PR 1003 sent new TikTok connections straight to Video
Studio, and three things were still in the way there:

- **The sidebar's quick guide opened over "Choose a video".** It opens once per browser
  on the first screen with a sidebar, which for a new person is the Studio. It was written
  on Nov 13 for people who knew the old, longer sidebar. It now waits on the screens where
  someone connects an account or makes a post (`lib/sidebar-guide.ts`) and opens on the
  next other one.
- **On a laptop the video started about 250 px down**, half off the screen, with its trim
  bar below the fold. The preview was centered in a column as tall as the post form beside
  it (about 1,700 px).
- **On a short laptop screen (1366 x 650) the sidebar's menu had no height at all.** The
  stats and theme boxes below it don't shrink. The menu keeps 20rem now and the whole
  sidebar scrolls. The Beta badge, cut in half beside the bell, sits under the name.

One more came out of the test suite, run while the computer was busy: a TikTok callback
hit that ran alongside the one that worked could still show an error. It read the time,
then looked up the account, and an account saved in between was dated ahead of that time
and counted as not recent. Up to 3 seconds ahead counts now (`lib/oauth-state.ts`). A test
that fails only under load is worth reading before it is rerun.

Nobody who builds the app sees the first three: a browser that has been here before has the
guide dismissed. Check a first screen with empty browser storage, at phone and laptop size.

## December 22, 2026: the April launch email is gone (PR 1004)

Partner Admin still had "Send Launch Email to All Users", from the Product Hunt launch.
One press emailed every confirmed account in one loop, saying the launch was today and
offering SMLAUNCH50, and it went around the daily cap every other bulk send keeps
(`lib/bulk-email.ts`), so sign-up confirmations and password resets would have stopped for
the day. The button and `/api/newsletter/launch` are deleted, and
`scripts/test-admin-command.mjs` keeps them out.

The IRIS screen's own Send button has the same limit problem: the list is about 280 and a
day allows 100. Its confirm box now says so. The Sunday job already sends in daily parts.

## December 22, 2026: the leak after connecting an account

Of 20 outside signups who connected something in 10 days, 13 never scheduled or
published. Nine had connected TikTok, passed setup's "Your first TikTok is a video" and
"You're all set", and stopped; `/accounts` had sent TikTok people straight to Video
Studio since October for this reason, and setup never got the change. Setup now saves
and opens the Studio by itself. Four had connected Telegram without a channel, so their
first post was a draft; the Dec 17 and 18 connect form already closed that.

Found while tracing it:

- **TikTok answers a refused code with HTTP 200** and `{ error: 'invalid_grant' }`. The
  callback only checked `res.ok`, so when a phone opened the callback twice the second
  hit had no account id, looked like a second TikTok, and told someone connected
  seconds earlier that they were over their plan's limit.
- Pressing Back on a platform's sign-in page left no word and no event. It says so now,
  and is recorded as `connect_failed: came_back`.
- Coming back to a browser with no session (TikTok's app opens the phone's default one)
  gave a bare sign-in form. It explains now.
- Setup writes its first post straight to the table, past the length check every other
  post gets, and a 4,839-character Telegram post was scheduled to fail.
- 8 of 35 people who finished setup were counted as starting it again: Back from the
  next page reopens it for a moment.
- The daily signup check emails only on a problem, so a dead job looked like a clean
  day. Its last step writes a row now, and `/admin` turns red when that row is late.
- The Bridge's "Paying 3" counted comped accounts. It says "On a paid plan" now.

Rules that follow:

- **A fix for one door goes on every door.** Ask where else people arrive at the same
  point, and grep for it, before calling a flow fixed.
- **`res.ok` is not "it worked".** Check for the field you need. Some APIs refuse with a 200.
- **A direct insert skips every check in the route.** Setup writes to `posts` itself;
  a new check in `/api/posts/create` has to be added there too.

---

## December 22, 2026: the admin became one command center

Every `/admin` page had its own frame, width, header and way back to a grid of 17
cards. Now one server layout checks the admin once and wraps them all: a rail with
live counts, a status light, Ctrl+K to any screen or account, and one dark theme. The
first screen (the Bridge) shows customers, money, what is waiting, the last 14 days,
where new signups stop, a live feed and the week's failures. A panel that can't load
says so instead of showing 0.

Fixed on the way: God Mode counted 7 live platforms (8), God Mode and IRIS had their
own admin check, four tables were cut off on phones, three screens scrolled sideways,
and the user page's divider lines used a class that doesn't exist (`border-theme/50`:
a custom `@utility` takes no opacity, and Tailwind then falls back to the text color).

Rules that follow:

- **Check admin screens with invented data.** A session can't sign in as the admin, and
  a switch that skips the sign-in to show real customers is the wrong tool even on
  localhost. A git-ignored route that renders each page with a stubbed `fetch` shows the
  layout, the phone sizes and the contrast without touching anyone's data.

---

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

## December 23, 2026: the clipping feature, and Highlightz (PRs 1015 to 1018)

- A Reddit thread showed highlightz.app: a server that watches Twitch and Kick and clips
  them, $15 a month going to $25 on Dec 26. Ours runs in the visitor's browser, so finding
  moments, captions, layouts and exports cost us nothing and are free.
- 1015: marking notifications read clears the badge. 1016: own voice and pictures in Video
  Studio, one export engine. 1017: clip maker. 1018: Catch live, `/vs/highlightz`.

Rules that follow:
- **A preview that depends on a callback restarts when the page redraws.** The clip preview
  stopped itself a quarter of a second into playing, because its effect listed a function the
  page rebuilt on every draw. Hold callbacks in a ref; a still screenshot would never show it.
- **A new feature makes old pages wrong.** The OpusClip page said "Does SocialMate make
  clips? No" and the streamers page "Not yet". Grep for the denial, not only the claim.
- **Ask the AI what is wrong with the output.** The first real AI picks answer said two clips
  opened on nine seconds of silence. They did: a cut placed at the quietest spot lands in dead
  air. Clips now skip silence at both ends (`withoutDeadAir` in `lib/clips/moments.ts`).
- **A check that lists files with `git ls-files` can't see a page that isn't committed yet.**
  `verify:content` passed on 1018 with the new `/vs/highlightz` page never read, and failed on
  the next branch. The three checks that did this now read untracked files too.
- **Before building on a connection, count its rows.** `clip_connections` had none, ever. The
  table is unique on (user_id, platform) and the Twitch callback upserted on three columns, so
  connecting a second Twitch account would have failed to save. The upsert audit passes when an
  index matches the target; it can't see a tighter index on the same table.
- **Don't promise for someone else.** "It isn't kept" was about Google as well as us. Say who
  receives it and what we do with our copy.

---

## December 24, 2026: Link in Bio had never saved a page

- The page saved straight from the browser with a `name` column that `bio_pages` doesn't have,
  and left out `username`, which it requires. Every save was refused, for everyone, from the
  day it shipped. The Sept 11 entry (PR #656) said the save path "was already correct" and that
  nobody had used it. Both were wrong: it had never been tried.
- `audit-schema-drift.py` said "no phantom columns" the whole time. It only read objects written
  inside `.insert({ ... })`, so a payload built in a variable, an array, a `.map()` or a spread
  was skipped without a word. It follows all of them now, reports a required column an insert
  never sets, and lists what it still can't follow.
- The same run found three more: partner commissions (their own PR), drafts from the browser
  extension, and an admin invite with no description.
- Saving now goes through `/api/bio/page` (rules in `lib/bio-page.ts`). A custom domain is a
  request the admin gets by email: add the domain to the Vercel project, and `proxy.ts` serves
  the page on it. Before this, the screen gave DNS steps for something no code did.

Rules that follow:
- **A check that skips what it can't read has to say so.** "Clean" from this one meant "clean
  among the saves I looked at". A guard's report names what it did not check.
- **An empty table is a bug report until one real save has gone through.** Send the exact row
  with a second one that must fail (`id: null`), so the database judges it and keeps nothing.
- **Grep a paid feature's settings for a reader.** A value that only the settings screen reads
  back is a promise with nothing behind it.

---

## December 24, 2026: four paid promises had nothing behind them

- /pricing sold 90-day and 6-month analytics, PDF reports and AI image generation at 25
  credits. Every plan got 30 days, the only report was a CSV, and there is no image tool.
  Post Score was listed as free and the Content Calendar as Pro, the wrong way round.
- Analytics was rebuilt on `lib/analytics-stats.ts` and `/api/analytics/stats`: ranges held to
  `PLAN_ANALYTICS_DAYS` on the server, days in the reader's zone, a counted grid (the old
  heatmap was multiplied out of a day total and an hour total), and the same days of last
  month instead of all of it. `/analytics/report` prints a month as a PDF, Agency only.
- Several pages said Smart Queue and "Use best time" follow when your audience is online. Both
  are fixed lists of hours. The copy says so now.
- LinkedIn, Discord and Telegram were listed at 9 and 10 images while Compose stopped at 4.
- `scripts/test-plan-promises.mjs` holds the four lists of AI tools, the plan cards and the
  image counts to the code.

Rules that follow:
- **A number on a plan card is imported, never typed.** The ones that were imported were right;
  the typed ones had drifted.
- **A comment in the code is not a fix.** `app/api/ai/route.ts` had said since the summer that
  image generation didn't exist while /pricing sold it.


---

## December 24, 2026: "Post now" was 30 px wide on every phone

- In 60 days, 55 outside people opened Compose, 48 left it at least once without sending and
  22 sent from anywhere; 38 of the 48 had an empty box and 34 had nothing connected to post to.
- "Save as image" (April 26) joined the bottom bar once something was typed. At 320 to 430 px it
  left "Post now" 30 px wide. Of the 14 people who had made something and not sent it in 30
  days, 13 were on phones. That is a likely cause, not a proven one: compare `compose_left`
  and posts by device before and after.
- The box to write in began 960 px down a phone, under a dimmed three-step tour whose card
  scrolled away while the dimming stayed. The box is first now, the first-post helper is under
  it, and `components/PageTour.tsx` is gone. The note about spam is on Bulk, where it applies.
- `lib/compose-keep.ts` holds unsaved words in the tab for a day. "Connect an account" saves
  them as a draft first, which Accounts already offers once something is connected.
- Measured at 375 px, 52 pages: ten titles were under the menu button, the Inbox's messages had
  no width at all, and Creator Studio's paid AI Editor tab was off the screen. All fixed, and
  `scripts/test-layout-columns.mjs` holds the first two.

Rules that follow:
- **Look at a screen after someone has used it, not only when it opens.** The bar was right
  until the first letter was typed, and every check had looked at the empty page.
- **Nothing joins a row that holds the main button.** Put what appears later somewhere else.
- **What a page asks for first goes first.** A tour that explains where things are is a sign
  they are in the wrong place.


---

## December 24, 2026: a scheduled post forgot which account it was for

- Compose asks which account to use when a platform has two. Post now used the answer; a
  scheduled post never saved it, and Retry, the backstop and the repeats all sent from the
  newest account. Connecting a second account would have moved every post already scheduled.
  Nobody had two on one platform yet (191 connected rows checked), so nothing went out wrong.
- The account is settled when the post is saved and kept in `posts.metadata.accounts`
  (`lib/post-accounts.ts`). A post whose account was disconnected fails with the reason; it is
  never sent from another one. A post with no account saved goes out from the first connected,
  which is also the one Compose lists first.
- Video Studio had no way to choose at all: Pro sold 5 TikTok accounts and every video went to
  whichever row the database returned first. It has a picker now, shown with two or more, and
  the choice is on the row (`tiktok_posts.tiktok_account_open_id`). Switching starts the
  audience over, because each account has its own list.
- Drafts never saved their channel or account, posts sent for approval went to the first ones,
  and evergreen copies went out without their picture. All fixed.
- Not done: Bulk, Campaigns, SOMA, the MCP server and Studio's YouTube card use the first
  connected account and have no picker, and the Queue doesn't say which account a post is for.

Rules that follow:
- **An answer a screen asks for is saved with the row.** It works when the same request does the
  sending, which is the case every check had tried, and is lost when anything else does.
- **Fill in a missing choice when the thing is saved, not when it is sent.** A default read later
  is a different default once something new is connected.

---

## December 24, 2026: Smart Queue used Eastern time for everyone

- Settings has said "Times are in your local timezone" since the posting window shipped. Smart
  Queue read the window and the good hours as Eastern time with a fixed 4-hour offset, so it was
  wrong for everyone else, and an hour off for Eastern too in winter.
- It also gave every draft in every workspace a time: empty ones, ones with no platform (17 of
  the 28 drafts in the database), ones with nothing connected, text too long for the platform.
  Those could only fail. When a day was full it put two posts on the same hour.
- `lib/smart-queue.ts` holds the rules now and is pure: which drafts can go out
  (`whyNotYet`, the same checks as `/api/posts/create`) and when (`fillSlots`: weekdays from
  tomorrow, the emptiest day first, an hour used once per platform, inside the posting window).
  What can't go out or doesn't fit stays a draft, and the Queue says how many and why. A seeded
  test tries 150 random queues and fails if any two posts share an hour.
- The browser sends its time zone; it is kept in `user_settings.timezone`, which had been UTC for
  every account. Compose's "Use best time" and Smart Queue share `lib/usual-hours.ts`.
- The wake-ups are awaited now. They were sent after the answer, where Vercel can drop them.
- **Do Not Disturb had no reader.** Settings saved the hours and nothing looked at them. The push
  route does now (`lib/clock-window.ts`). Nobody had it on, and nobody has push on yet.
- SOMA still spreads its posts over 9:30 AM to 7:30 PM Eastern for everyone
  (`lib/soma-schedule.ts`); its upgrade page no longer says "your best times".

Rules that follow:
- **"In your time zone" is a claim about the server.** The browser is the only one that knows the
  zone, so a feature that promises it has to send it.

---

## December 24, 2026: sentences the app does not keep

- **X's price was wrong everywhere.** The site said $0.01 a post. X's price list says $0.015, and
  $0.20 for a post with a link (read Dec 23). No page names the number now, only that X charges
  for every post. The one exception is the blog post that explains the price, with its date.
- **We read likes, reposts and replies from Bluesky and Mastodon, nowhere else.** Comparison
  pages for LinkedIn and X analytics tools said "across all connected platforms", which is the
  one thing their readers were there to check.
- Best Times shows the usual good hours beside when your own posts go out. Content DNA is the one
  that ranks by engagement. Smart Queue uses the usual good hours. Posts and pages had the three
  mixed up.
- Hashtags said 1 credit (5), Repurpose 1 (10). /for/coaches and /for/small-business marked
  Analytics and Best Times "Pro"; every plan has them.
- 75 sentences in 63 rows of `blog_posts` were corrected the same way, by exact replacement after
  a dry run that had to match each one. The old rows are kept outside the repo.
- Repurpose.io re-read on its own page: Starter $35, Pro $79, Agency from $179 a month, and a free
  plan of 10 posts in all.
- `scripts/test-true-claims.mjs` holds the rules, each with sentences it must catch and near
  misses it must leave alone. It reads pages, language files and the posts kept in code, not
  `blog_posts`.

Rules that follow:
- **Don't print another company's price for something we pass on.** It changes without telling us.
  Say what it means for the reader.

---

## December 24, 2026: whose is it, and who may send it

- **Files.** Three places removed a stored file by a path that came from the browser or from a row
  the browser may write. `ownsMediaPath` (`lib/media-paths.ts`) is asked first now, in the media
  library, scheduled TikTok videos, the cleanup job and account deletion. All 251 stored paths were
  already in their owner's folder.
- **Workspaces and projects.** Every `/api/monetize` route and SOMA's memory check the owner before
  they read or write (`ownsWorkspace` in `lib/team-workspaces.ts`). Those tables were empty.
- **Leaving.** Disconnecting TikTok ends our access at TikTok, and deleting an account does that for
  TikTok and Google and removes everything in the person's folders, files with no row included
  (`lib/platform-access.ts`). The privacy page had promised the TikTok half since May.
- **TikTok sign-ins.** TikTok replaces the refresh key at every renewal and drops the old one at
  once, so two sends together, or one failed save, told a healthy account to reconnect. The loser
  now looks at the row again, a save is tried three times, and "TikTok didn't answer" is its own
  message. TikTok's page says tokens live 2 hours since Nov 30; ours still came back with 24 today.
- **Partners.** Someone who set up payouts through Stripe skipped the step that makes their
  `affiliates` row, so they would have finished and never earned. One function finishes onboarding
  now, for the person signed in, and a suspended partner can't switch themselves back on.
- **Open forms.** The beta list, guide list, enterprise, Studio Stax and feedback forms go through
  `lib/open-forms.ts`: one email per address, 15 emails and 300 rows a day per form, and what is
  typed reaches our inbox as text. `/api/partners/apply` was called by nothing and is gone.
- **The Android beta email skipped the testers group**, which Google Play requires, so its link
  could not work. The page and the email both show the two steps.
- Every page now says who may frame it, that a file is only the type it was sent as, and that the
  microphone is the one device it may ask for (`headers()` in `next.config.ts`).
- The privacy page and /story say what is true about encryption: Supabase encrypts the disks.

Rules that follow:
- **An id in a request says which one, never whose.** The service key skips row security, so the
  route has to ask.
- **A row the browser may write is a request too**, file paths included.
- **When two things renew the same single-use key, one of them loses.** Look at the row again before
  telling the person it is over.

---

## December 24, 2026: refused posts were announced as published (PR 1034)

- **What people were told.** `/api/posts/publish` answered 200 whatever happened, and the scheduled
  job turns a 200 into "Post published successfully to" every platform on the post. So a post that
  Telegram, Bluesky or Discord had refused was announced as live, with no failure notice and no
  failure email. The route answers 409 now when nothing went out (the job reads that as "settled,
  add nothing") and writes the notice and the email itself, with each platform's reason
  (`lib/publish/outcome.ts`). A partial post names who took it and who didn't. The job in
  `lib/inngest.ts` is unchanged.
- **No call to a platform had a time limit.** One that hung held the publish until the server
  stopped it, after some platforms had the post and before its ids were saved, which is why six of
  our own posts settled hours late. `lib/publish/http.ts` gives every call a limit and each platform
  50 seconds. All platforms go at the same time, and each id is saved as it lands
  (`lib/publish/sent-ids.ts`).
- **No answer is not a no.** When the call that makes a post public gets no answer, the post may be
  out. That is its own error now ("look at your page first"), and nothing retries it by itself.
- **Pictures.** Bluesky, X, LinkedIn, Mastodon and Discord skipped a picture they couldn't read or
  that a platform refused, and posted the words alone. That platform fails with the reason now. A
  file is read once for all of them (`lib/publish/files.ts`), and a photo over 1.9 MB is made to fit
  in the browser (`lib/media-upload.ts`), because Bluesky takes 2 MB. X left off stock photos,
  whose addresses have no file ending.
- **Telegram** cut text off at 1,024 characters under a file. Longer text follows as its own message
  now, and the file is taken back if the text is refused. Posts were also sent as HTML, so one with
  "<3" in it would have been refused.
- **Retry** takes the post's claim, so two presses send once. The admin rescue tool and the job's
  own retry use the same function, and the backstop counts what happened instead of "published".
- **First-post credits** could be granted again by a later post that failed or went out partly.
- **Compose** unticks the platforms that took a partial Post now.
- **The screens hid it too.** The Queue cut a reason off after two lines, showed none on a post that
  went out partly, and called a retry that failed "Partially retried" in green. The Notifications
  page cut titles on a phone, and the bell in the phone menu opened its list past the edge of the
  menu, where only the first letters showed. It opens the page now.
- `.github/workflows/checks.yml` runs types, lint and the tests on every pull request. Until now
  they ran only when a session remembered to.

Rules that follow:
- **An answer of 200 is a claim.** Test a hand-off by running both halves together. Each half had
  tests, and the lie was between them.
- **A guard against sending twice needs the ids the moment they exist**, not at the end.
- **"It failed" and "we don't know" are different answers.** Only the first may be retried.
- **Follow a message to the screen it is read on.** The words were right in the database and cut in
  half on a phone.

## December 24, 2026: one refused turn ended a repeating post for good

Found while reading the scheduled job for the audit. It adds a repeating post's next turn only
after a turn goes out, so a turn every platform refused, or one the backup sent, was the last one.
Production held one repeating post from a customer: daily until December 31, refused on its first
day (December 14), and never tried again. Its author was told it had been published (PR 1034).

- **`lib/publish/series.ts`** schedules the next turn. The publish route calls it for a refused turn
  and for one the backup sent (`backup: true`); `failPost` calls it for a turn that never answered.
  The job (`lib/inngest.ts`) is unchanged and still adds its own after a turn that went out.
- Missed turns are not made up for: the next one is always still to come, and never past the end date.
- After three turns in a row that went nowhere, the series stops and the notice says so. A login that
  expired would otherwise mean a failure email every day for good.
- `scripts/test-publish-outcome.mjs` runs the job and the route together, and holds the two steppers
  (`computeNextOccurrence` in the job, `nextOccurrence` here) to the same dates.

**Rule:** a chain that is only continued on success ends on its first failure. Continue it where the
turn is settled, whatever came of it.

## December 25, 2026: AI answers waited on models that said nothing

Asking Shelby one question on sacredshelves.com took 22 seconds, and so did the next two.
`/api/admin/health` said why: `gemini-3.8-flash` gave no answer in 20 seconds, `gemini-3.6-flash` a 503
after 18, and `gemini-3.5-flash-lite` answered in three. SocialMate asked the same models one at a
time, ten seconds each, and remembers a failure only on the server instance that saw it.

- **`geminiModel()`** (`lib/gemini.ts`): after `aloneMs` with no answer the next model is asked as well.
  The first answer wins, the others are stopped, and one that was overtaken is asked last for three
  minutes. 4 s for a person waiting, 6 for a batch of SOMA posts, 8 for campaign rewording, 15 for long
  answers, 20 for clip picks, 40 for a video.
- **SOMA's posts and document reading, and campaign rewording,** gave the first model their whole time
  limit, so a silent one meant no answer at all, and the second and third press failed too.
- `scripts/test-gemini.mjs` runs three silent and slow models, and reads every caller's two numbers. It
  takes 4 seconds instead of 40, because an answer no longer leaves a clock running.
- Ask Shelby got the same rule: 21 to 24 seconds before, 4.8 and 1.0 after.

**Rule:** ask the next one while you wait, not after you give up.

## December 30, 2026: SocialMate moved from Vercel to Railway (PRs 1061 to 1068)

- **First try, 10:03 to 10:24 PM, undone.** The name went straight to Railway, which never made a
  certificate, so new visitors got a warning for about 20 minutes. This computer still knew the old address,
  so every check passed at Vercel and the move was called done when it wasn't.
- **Second try, 10:57 PM, through Cloudflare.** Its certificate came first, then Vercel behind it, then
  Railway. A request every two seconds during the change: none failed.
- **Checked on the new host:** all 1,001 pages, Stripe's signature, the daily-job key, scheduled posts
  registered, AI crawlers let in. Not checked that night: a real sign-in and a real post.
- The daily jobs were off in both places for a while: Railway's "Apply" saves a setting and doesn't restart.
- Railway's GitHub app was not installed. It asks to change code, workflows and repo settings.
- The free plan keeps our domain, because the service is a Website of type Server.

**Rules:** prove who answered (`x-railway-request-id`, `x-vercel-id`), never only that something did. Read what a
permission screen asks for before saying what it does. Look for the answer before posting the question.

## December 31, 2026: a Link in Bio page could not be taken down

- A new account's page sold replica sneakers, and Joshua asked for it to come down. Setting `is_published`
  to false did nothing: no page read it, and every save set it back to true.
- `/l/` reads it now, and saving a page we took down is refused with a reason and our address.
- **To take one down:** set `is_published` to false on its `bio_pages` row. Setting it to true puts it back.

**Rule:** after switching something off, open the page and look.

## December 31, 2026: we count visits and page speed ourselves

- Vercel's two charts ended with the move, and Google Analytics only sees people who accept cookies.
  `/admin/analytics` has visitors, pages, sources, countries, devices, who is here now, and what sign-ups came
  from. `/admin/speed` has Google's five speed numbers from real browsers, by page and device.
- `components/VisitCounter.tsx` sends one row per page opened and one per page left to `/api/visit`. Our own
  devices, `/admin` and robots that say so are left out. A visitor is a code that changes every day.
- The Privacy Policy says all of it, and names Railway and Cloudflare, which it had missed since the move.
- Google Analytics is a link on the page. Showing its numbers there needs a key Joshua would have to make.

## December 31, 2026: twenty people who connected and never posted, read one by one

Commenters on three Reddit posts pointed at the same gap: 170 connected, 32 ever published.

- **Clips stopped at "Saved to your downloads".** Two of the twenty had made clips (twelve, for one of them) and
  nobody had ever carried one into a post. Saved clips now wait in the browser, and Video Studio offers the next
  one after each post, a day later when scheduling. It asks who can see each video again; that had carried over.
- **No video.** 94 of the 139 connected people with nothing published are on TikTok, and half the people who
  opened Video Studio in December never added a video. Its empty screen offers four ways to start without one.
- **X on Free.** Three connected it in setup, where a post could only be a draft. Setup says so before
  connecting and offers a free platform, and the last screen does too.
- **The newsletter was a yes unless you objected:** a ticked box, a column that defaults to true, and Google
  sign-ins from /login that were never asked. For new accounts only a yes subscribes now. Nobody's saved choice changed.
- **`/admin/funnel`** counts the first hour apart, and groups people by the first thing they did.
- **`/vs/metricool` was wrong since April:** it said no Bluesky (they have it) and 50 free posts (it is 20).

**Rule:** read single journeys, not only totals. The dead ends had no error and no failed post to count.

## December 31, 2026: what we said about competitors was a year old

Every check passed: 1,001 pages, 698 posts, no open claim. None of them reads anyone else's site.

- **24 comparison pages said a competitor had no Bluesky when it did,** Hootsuite included. Publer, Fedica,
  Social Champ and Nuelink also had Mastodon and Telegram. OneUp, Postly, Blotato and Postiz post to Discord, so
  "unique to SocialMate" is gone.
- **Hootsuite starts at $69 and Sprout Social at $79 a seat** (billed yearly), not $99 and $249. "What competitors charge
  $99 for" still holds: Hootsuite's Standard plan is $99.
- Seven pages were written again from the competitor's own site. Social Report is part of Sendible and Tweepsmap is
  Fedica, so both pages redirect. Highlightz has its December 26 prices.
- 65 blog posts and three guides were corrected: prices, YouTube, and Vercel's free plan, which is for personal projects.
- `scripts/check-competitors.mjs` reads the sites again, and `scripts/test-competitor-platforms.mjs` holds the pages to the list.
- Not checked that day: most competitors' prices, and tools whose sites couldn't be read.

**Rule:** a claim about someone else needs a date and a way to check it again.

## December 31, 2026 (later): competitor prices

- **About 45 comparison pages had an old price.** Loomly was $32 and is $49, Agorapulse $49 and is $79 per user, eClincher $65
  and is $149, Vista Social $39 and is $80. Some had gone down: Publer, Zoho Social, Iconosquare, Hopper HQ.
- **Three products are gone:** SocialOomph shut down, Crowdfire says it is becoming a media site, and combin.com opens
  another product. Their pages say so now.
- Agorapulse, Iconosquare, Onlypult, Postcron and Zoho Social have a free plan we said they lacked, and RecurPost no longer has one.
  Preview and FeedHive post to TikTok, and Linktree schedules posts.
- Eight tools sold by quote had prices nobody publishes. Their pages say "not published".
- 26 pages were written again, 13 blog posts corrected. `scripts/check-competitors.mjs` now reads 55 pricing pages too.
- Not confirmed: Shield (site offline), Keystroke, POSTOPLAN, PostPickr, Ripl, and what X charges for X Pro.

## December 31, 2026 (night): each week's sign-ups at the same age

A Reddit commenter pointed out that a new group always looks worse than an old one unless both are read at
the same age, that a first post planned for next Tuesday is not a failure, and that a queue emptying by itself
is not someone coming back. `/admin/funnel` now lists the last twelve weeks and the sources people came from,
with connected, scheduled and published in the first 7 days and an action of their own on days 8 to 14, each
out of the people who have had that long (`lib/signup-groups.ts`, `scripts/test-signup-groups.mjs`).

- **Read from the events, not from `posts`.** A scheduled post that failed or was deleted later leaves the table.
- **Our jobs' sends carry a source or the mode `scheduled_fire`.** That is how a batch is told from a person.

## December 31, 2026 (late): partner payouts open, with the refund rule really built

Joshua picked the three payout rules (refunds cancel the commission, a 60-day hold, sent by hand on request). The
Terms said 30 days, and the partner agreement said refunds were deducted, but nothing in the code did that.

- **`lib/partner-refunds.ts`** asks Stripe about each payment: daily for the last 130 days, and all of a partner's
  when they ask and again when the payout is approved. A refund in full or in part, or a chargeback, sets the row to
  `reversed`; a chargeback we win sets it back. After a payout, the balance goes below zero and later commissions fill it.
- Proven against Stripe in test mode with a real refund, a part refund, a chargeback and a won chargeback.
- Partners who skipped Stripe in setup can connect it from their dashboard.
- Canceling a plan keeps commissions on payments already made. The Terms said they were forfeited, which the code never did.
- **A rule in an agreement is a claim about the code.** Look for what does it before publishing it.
- **The same night:** the three unique indexes ran (probed: each refuses a repeat). Two old terms went: unclaimed
  commissions expiring after 90 days, and partners needing a paid plan. /give said partners lose their balance at a
  "payout deadline" that never existed, in nine languages; it is the tax form's deadline.

## January 1, 2027: connecting from the post, and check-ins only to people who stayed away

- **Compose connects an account over the post.** Of 73 sign-ups in two weeks, 6 wrote a post with nothing connected and left, because
  the button opened the Accounts page and started them over. The same forms setup uses now open there; a consent screen comes back to
  `/compose` by a second cookie in `lib/setup-state.ts`, with the post saved as a draft and the platform ticked.
- **Setup's last screen told people with nothing connected "You're all set!"** 11 skipped connecting in two weeks and none posted. It offers
  the same connect buttons now, and their first post opens in Compose once the account is there.
- **"Connected and never posted" was Telegram refusing them.** All 12 were on Telegram, and at least five had tried. The causes were already
  fixed (the bot saved as its own channel, a channel nobody checked, a refusal reported as "published"), but setup still scheduled the first
  post for later, so a refusal arrived after the person had gone. Setup sends it at once now, through `/api/posts/create`, and scheduling to
  Telegram asks the channel first. A busy or silent Telegram never holds a post back.
- **Count what arrived, not what connected.** 21 of 29 people finished connecting Telegram and the number looked fine.
- **The Link in Bio "gap" was spam.** A count said about 10 of 73 came for that page and stopped; reading the 8 saved pages showed paper cups,
  a crypto exchange and replica sneakers. Look at what a group made before building for it. The page still got one button that writes a post.
- **"It's been a week" went to people who had been back.** `last_sign_in_at` doesn't move on a saved session. `lib/comeback.ts` asks for activity.
- **The walk runs the real pages:** `dev-real.mjs` and `compose-connect-walk.mjs` in `Videos/SocialMate demo/capture/sample-account` stand in for
  Supabase only, so the proxy's redirect is the real one. A sample page would have skipped the part most likely to break.

## January 1, 2027 (afternoon and night): selling to agencies, the money review, and Instagram by hand (PRs 1087 to 1094)

- **1087, 1088:** "SocialMate Studio" on the logo, titles and share card. The newsletter goes every two weeks to ticked accounts only,
  "your post is live" is emailed for a first post only, and /real-accounts lists our real accounts.
- **1089, a page for each client.** Only a workspace's owner could connect accounts to it, so an agency had no way to onboard a client.
  LinkedIn's live callback also skipped the one-account rule, and reloading a client workspace's settings sent payers away.
- **1090, deals for a partner's members,** Pro Monthly only. A Stripe test clock showed $4, $4, $4, then $8.
- **1091, the money review.** The W-9 was never asked for, the story page's charity half was never booked, and the percentages disagreed
  between pages. `lib/money-check.ts` compares Stripe with our books every day; its first live run was clean.
- **1092, partner invites** broke for anyone already signed in or using a password. Every way in ends on the agreement now.
- **1093, Instagram reminders.** Meta's review is on hold, so the person posts by hand: a ping, then the caption and picture on `/remind/<id>`.
- **1094, the partner agreement in public.** It could only be read inside an invite, and the first partner to ask needed it for a review.
- **Walk a partner's path as the partner.** The invite and the agreement were both found by someone outside trying to use them.
- **A move loses what nobody lists.** Two keys never reached Railway, and only `/api/admin/health` said so. Read it after moving hosts.
