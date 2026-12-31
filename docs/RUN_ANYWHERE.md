# Running SocialMate off Vercel

**SocialMate has run at Railway since December 30, 2026,** as one container behind Cloudflare. It fits
[Railway's free plan](https://docs.railway.com/pricing/free-plan) and runs on any host. Without
`SELF_HOSTED=1` it still builds the way Vercel wants it. The steps for moving day are kept below for the next move.

## What it costs

A month at Railway, modeled from the trial of Dec 25, 2026 and December's traffic, at
[its prices](https://railway.com/pricing):

| | How much | A month |
|---|---|---|
| Memory, all month | 220 MB just started, 290 MB after every page was read, at $10 a GB | $2.20 to $2.90 |
| Processor | about 4 hours at $20 a month | $0.10 |
| Data sent out | up to 16 GB at $0.05. What Railway's edge answers from its own copy [is free](https://docs.railway.com/networking/cdn) | up to $0.80 |
| **Total** | | **$2.30 to $3.80** |
| Free every month | | $5.00 |

**It can't send a bill.** There is no card on file. When the $5 is used up the site stops,
until the next month starts there or until someone upgrades to the $5 plan. So the server
reads its own counters every hour (`lib/host-use.ts`), `/admin/costs` shows what is used,
and an email goes out at 50, 75, 90 and 100%.

**Three things only the free plan itself can show.** The account starts on a 30-day trial,
which is roomier:

- *Where the server stands.* On the free plan Railway picks the region. Our database is in
  Ohio and the trial ran in Virginia, 20 ms away. From Europe every question to it would
  take about 100.
- *Our own domain.* The free plan gives [one to each Website and none to a plain
  container](https://docs.railway.com/pricing/free-plan). Ours counts as a Website: Railway's page
  for it says "Server Website". Its [price table](https://railway.com/pricing) still says none. If
  that turns out to be right, the choices are the $5 plan or Fly.io, below.
- *The day the trial ends.* Everything stops until someone picks the free plan and deploys
  again. Put the record back to Vercel for that hour ("To undo it").

This is an offer Railway can change, not free hosting for good. **Vercel's $20 a month ends
only when every site on that account has left.** Its free plan is for personal,
non-commercial use ([terms](https://vercel.com/terms)).

**The free plan keeps our domain** (settled Dec 30, 2026). Railway's
[page about Websites](https://docs.railway.com/websites): every Website "includes 1 custom domain even on the Free
plan", one that runs a server too, and ours is one: Settings, Website type, Server. The free page's "container
services: No" is about services that aren't Websites. Never change that setting.

**The day the trial ends the site stops,** about January 24, 2027, or when its $5 is used. Railway
[says](https://station.railway.com/questions/can-two-website-domains-stay-online-thro-cbf17b7f) Free can't be picked
early: "Downgrade to Free" shows on the [Plans page](https://railway.com/workspace/plans), below Hobby and Pro, once the
trial is over, and what was running then starts again by itself. Only the $5 Hobby plan, picked before that, has no
gap. **If that domain is refused** after all, Hobby is the way out, not a Cloudflare Worker in front of the free
`up.railway.app` address: [Railway's rules](https://railway.com/legal/fair-use) name "evading usage or billing limits".

### If Railway falls through

| | Can it send a bill? | What it takes |
|---|---|---|
| **[Fly.io](https://docs.fly.io/about/free-plan)** | Yes. A month comes to about $4.15 and $5 is free, but it needs a card, and past $5 the whole month is billed. An alert emails; nothing stops | Ready: `fly.toml` and `.github/workflows/deploy-off-vercel.yml`, off until the repository variable `DEPLOY_TO_FLY` is 1 |
| **[Oracle Cloud Always Free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm)** | No, unless the account is upgraded | A bare server: its updates, firewall and certificate are ours to run. A machine idle for 7 days can be taken back |
| **A PC at home** behind a [Cloudflare Tunnel](https://developers.cloudflare.com/tunnel) | No, but the electricity is $4 to $7 a month | It may never sleep, restart or lose its connection. A spare, not the site's home |

Ruled out: Cloudflare alone (the site used 120 of the 128 MB
[every plan gives](https://developers.cloudflare.com/workers/platform/limits/), and checkout
and 50 MB videos failed), [Render](https://render.com/docs/free) (its own docs say not for
production), [Northflank](https://northflank.com/pricing) (needs a payment method),
[Koyeb](https://www.koyeb.com/docs/faqs/pricing) (a tenth of a processor), and Google Cloud
(its outside address costs about [$3.65 a month](https://cloud.google.com/vpc/network-pricing)).

## What Cloudflare is for

It holds the domain's records, free, and **stands in front only while the site moves**:

- **No gap.** Railway makes a certificate only after the domain points at it,
  ["within an hour"](https://docs.railway.com/networking/domains/working-with-domains). Until
  then every visitor would see a warning. Behind Cloudflare they see its certificate.
- **Moving and undoing take seconds**, because only Cloudflare has to know.
- `www` goes to the bare name there. Railway's free plan has room for one name.

Then it steps aside. Its free plan [may not carry video](https://www.cloudflare.com/service-specific-terms-application-services/#content-delivery-network-free-pro-or-business)
that it doesn't host itself, and TikTok pulls every video through our domain. If the data sent
out ever nears the $5, it could stay in front, once those videos have another way.

While it is in front, it gives up on an answer after
[125 seconds](https://developers.cloudflare.com/fundamentals/reference/connection-limits/).
A test holds every page and route a person waits on under that.

## What stays the same

Everything outside knows the site as `socialmate.studio`. It follows the domain, so
nothing has to be registered again:

| Who | The address they have |
|---|---|
| Google sign-in and Supabase | the site itself, `/auth/callback`, `/auth/confirm` |
| YouTube, X, Mastodon, Discord | `/api/accounts/<name>/callback`, and `/api/accounts/discord/bot-callback` |
| Instagram, Facebook, Threads | `/api/accounts/<name>/callback` |
| TikTok | `/api/tiktok/callback`. It also pulls every video from this domain |
| LinkedIn, Twitch | `/api/linkedin/callback`, `/api/clips/twitch/callback`, `/api/twitch/eventsub` |
| Stripe | `/api/stripe/webhook`, `/api/monetize/connect/callback` |
| Inngest | `/api/inngest` |
| Kick, Shopify | `/api/kick/webhook`, `/api/shopify/orders-webhook` |

A copy at any other address can't finish these: the sign-in ends on the live site.

## What Vercel did, and what does it now

| Vercel | Off Vercel |
|---|---|
| Runs the code | `server/start.mjs`, inside the container (`Dockerfile`) |
| Starts it again when it ends | `server/keep-running.sh`. Railway's free plan does it ten times and no more |
| Knows the site's real address | `server/start.mjs`. Next's own start script would send every sign-in back to `0.0.0.0:3000` |
| Runs the daily jobs in `vercel.json` | `server/timed-jobs.mjs` reads the same list, in UTC. Off until `RUN_TIMED_JOBS=1` |
| Refuses uploads over 4.5 MB | `server/body-limit.mjs` |
| Never hands out the last version's pages | `server/fresh-pages.mjs`. Next tells whatever stands in front to keep a page for a year |
| Tells browsers to use https only | `next.config.ts` sends the same line |
| Builds with every key | A build gets only what visitors can see. Three pages need more, and are made again when the server starts (`app/api/cron/refresh-pages`) |
| Builds and deploys a merge | By hand: push `main` to `try-railway`, then deploy the latest commit at Railway. Its GitHub app would do it, and asks for write access to code, workflows and repo settings, so it stays off (Dec 30, 2026) |
| Lets work finish during an update | The old version gets up to 110 seconds, longer than any post takes |
| Replaces a server that stops answering | `server/self-watch.mjs` |

On Railway only, which the server sees by itself: it asks for its own address every four
minutes, because a free server that sends nothing [is put to sleep](https://docs.railway.com/deployments/serverless)
(`server/stay-awake.mjs`), and it gives back the memory Linux keeps for files, which Railway
charges for (`server/trim-cache.pl`).

**Jobs on a timer.** Inngest runs the scheduled posts and more than 30 timed jobs from its
own cloud, so they follow the domain. GitHub's backstop for late posts does too. Only the
seven in `vercel.json` move. An update in the very minute one of them is due could run it
twice, and the worst of that is one email sent twice. A restart in that minute skips it
until the next day.

**Videos.** Editing, clips and captions run in the visitor's browser. The server copies a
post's video to its own disk, sends it on and deletes the copy, and hands one to Gemini the
same way.

**Settings.** `.env.example` names every one the code reads, and a test keeps it complete.
`CRON_SECRET` has to be the same here, on Vercel and in GitHub's secrets: with two
different ones, scheduled posts wait instead of going out.

## When something goes wrong

Nothing is kept on the machine. Accounts, posts and files are in Supabase, so losing the
machine loses only time.

| What happens | By itself | What we do |
|---|---|---|
| The server crashes | It is back in 4 seconds | |
| It dies while a post is going out | The rest of the post goes out about five minutes later. A platform that was taking it at that second may have it, so it isn't sent there again: the post says so, and its author looks before pressing Retry | |
| It hangs | The server asks itself twice a minute from a thread of its own, and ends itself after four without an answer. Back in under three minutes | |
| A new version doesn't start | It never gets visitors. The old one stays | Fix it, merge again |
| Railway can't store a new version | The old one stays, and every visit is answered. Each try gives up after 15 to 18 minutes | Wait, then Deploy latest commit, from the magnifying glass. If the fix can't wait, put the record back to Vercel while it is still paid for |
| A new version starts and is wrong | | On the service's Deployments page, the three dots beside the last good one, Rollback. [For 24 hours](https://docs.railway.com/pricing/plans#image-retention-policy); after that Redeploy, which builds it again |
| The month's $5 is used up | The site is down | Put the record back to Vercel while it is still paid for, or upgrade |
| Railway is down | The site is down | Put the record back to Vercel |

**Someone has to notice.** **(You)** make a free [UptimeRobot](https://uptimerobot.com/pricing/)
account and have it ask `https://socialmate.studio/api/up` every 5 minutes. Its
[terms](https://uptimerobot.com/terms/) allow business use.

## What we lose

- **One machine is one point of failure.** Vercel moves by itself.
- **An update can wait on their side.** On Dec 25, 2026 updates hung for over an hour, ours and
  [another customer's](https://station.railway.com/questions/static-website-deploys-stuck-repeating-7ce346db),
  while the status page said all was well. The running version answered every visit. The step that
  hung belongs to Websites, [new there since Dec 10](https://railway.com/changelog/2026-12-11-railway-websites),
  and it can't be skipped: our free domain depends on being one.
  Over 90 days [Railway counts](https://status.railway.com/) 98.2% for building and deploying and 98.3%
  for reaching a site from outside. In [a slowdown](https://status.railway.com/cmi7pwzhe00hywh17pqrexpf8) free accounts wait first.
- Vercel's own visitor and speed charts. `/admin/analytics` and `/admin/speed` replace them. Google Analytics stays.
- Preview links for a branch.
- Log lines older than a few days.
- Room for other names. Pro promises a domain of your own for a Link in Bio, and Railway's
  free plan has one. Nobody has set one up (Dec 25, 2026). The first would go through
  [Cloudflare](https://developers.cloudflare.com/cloudflare-for-platforms/cloudflare-for-saas/plans/),
  which includes 100, and that isn't built.

## How it is checked

- `npm test` runs `scripts/test-runs-anywhere.mjs` and `scripts/test-host-use.mjs`: the daily
  jobs keep their times, nothing private gets into the container or a build, no setting is
  forgotten, a server that hangs is ended, and the hourly count adds up.
- `.github/workflows/runs-anywhere.yml` builds the container against a pretend database, on
  Intel and ARM, and starts it with half a gigabyte, no swap and one processor. It reads every
  page in the sitemap, reads more on a sixteenth of a processor, crashes it, hangs it and
  stops it.
- `node server/check/check.mjs <address> [pages]` asks a running copy the questions
  that go wrong on a move. It only reads.

**The trial at Railway, Dec 25, 2026**, with made-up data: every check passed and all 1,011
pages came at 63 a second. Killed, it was back in 3.5 seconds; hung, in 163. Three updates went
by without one failed visit, with requests of 90 seconds open across them, once its
Settings page said how long the old version may finish. Its own count of memory agreed
with Railway's chart. The trial's machine is twice the free plan's size, so the free size is
proven by GitHub's check and not yet at Railway.

## Before moving day

**(You)** is a step only the owner can do: an account, a password, a key.

1. **(You)** Get the settings ready. One run signs in to Vercel, asks for the four keys it won't
   give back (LinkedIn's and TikTok's), and copies everything for the next step:

   ```powershell
   powershell -ExecutionPolicy Bypass -File server\check\get-settings.ps1
   ```

   It has to happen while the Vercel account still opens. By hand it is `npx vercel login`,
   `npx vercel env pull ..\socialmate-settings\vercel.env --environment=production --project socialmate`
   and `node server/check/settings.mjs ..\socialmate-settings\vercel.env`.

   Always name the file: without a name, that command writes into `.env.local`, which holds our keys.
   Vercel never gives back a setting marked Secret: the export holds a stand-in for it.
   So those go in `locked.env` in the same folder, one `NAME=value` line each, copied
   again from the service each belongs to. Run the last command until it names nothing.
   Meta's two, RenewalMate's and Shopify's can wait: nobody can connect Meta yet, and the others only feed `/admin/hq`.
   If a service shows a secret only once, make a new one there, and remember that the
   live site needs the new one too.
2. **(You)** At Railway, open the trial's project, or make one from this repository. On the service:
   Variables, Raw Editor, paste all of `run.env`, Update Variables, Deploy. A new project also needs an
   address (Settings, Networking) and these, all on that Settings page. The trial's has them. They can't
   come from a file: for a service made after August 28, 2026 Railway
   [doesn't read `railway.json`](https://docs.railway.com/infrastructure-as-code). What a version was really
   started with is on its Details, under Code.

   | Setting | Value | Without it |
   |---|---|---|
   | Website type | Server | Nothing says it is a Website, and only a Website gets a free domain |
   | Healthcheck path | `/api/up` | A new version gets visitors before it can answer them |
   | Overlap | 10 seconds | The old version stops taking visitors the moment the new one starts |
   | Draining | 120 seconds | Every update cuts off whoever is still waiting for an answer |
   | Watch paths | `**` `!**/*.md` `!/docs/**` `!/supabase/**` `!/.github/**` `!/scripts/*.mjs` `!/scripts/*.py` | A change to a note starts an update |
3. **Look at that address, and don't post.** It is the real site on the real database. Signing
   in there sends you to the live site; that is expected. Then:

   ```powershell
   node server/check/check.mjs https://<name>.up.railway.app 1100
   ```

4. Put the domain's records at Cloudflare, still naming Vercel. Visitors notice nothing.
   **Since Dec 25, 2026 the zone is there** with every record, these settings and the `www` rule. It
   does nothing until the name servers change. Still to do: the rule for `/api/`, a look at Speed
   Brain, and `www` on Proxied. Read the rest again on the day:
   - Add the domain on the Free plan, every record **DNS only**. Compare each with the ones where
     it is registered (Porkbun), and only then change the name servers there. **Keep the mail
     records** (`MX`, `send`, `resend._domainkey`, `_dmarc`) and the `TXT` records that prove
     the domain to Google and to TikTok. Without TikTok's, it refuses to pull our videos.
   - The bare name: 1 minute to live.
   - For the hours it will be in front: SSL on Full, TLS 1.2 at least. Off: Always Use HTTPS,
     because both hosts do that themselves and Railway's certificate is proven over plain http;
     Email Address Obfuscation, which rewrites our pages; Bot Fight Mode; Speed Brain; and
     anything that blocks AI crawlers. A security rule that skips every check for `/api/`:
     Stripe, Inngest and TikTok aren't browsers.
   - Once its certificate is active, `www` on Proxied, with the redirect rule to the bare name.
5. At Railway, add `socialmate.studio` to the service. It shows a target and a `TXT` record. Add
   the `TXT` where the records are, and keep it. It proves the domain is ours, and a minute later
   Railway answers for the name while everyone else is still at Vercel (tried on Dec 25, 2026).
6. See the new copy under its real name, in a browser of its own:

   ```powershell
   & "C:\Program Files\Google\Chrome\Application\chrome.exe" --user-data-dir="$env:TEMP\try-railway" --ignore-certificate-errors --host-resolver-rules="MAP socialmate.studio <the target>" https://socialmate.studio
   ```

   Here a sign-in finishes. Go through all of it: sign up, sign in with and without Google and
   with a code, reset a password, connect an account, save a draft, move a post on the calendar,
   post now and scheduled, a 50 MB video, the AI tools, checkout, a teammate, a phone's width.

## Without Cloudflare

Joshua isn't paying Vercel's overdue bill (Dec 30, 2026), so its sites may pause from about
January 2, and a move can't wait for every step above. Railway already answers for the name: the
`TXT` record that proves it is at Porkbun. So the bare name can change at Porkbun, in one step:
delete `A 76.76.21.21` and add `ALIAS <the target>`, with `www` as a URL forward to the bare name.
The price is the gap Cloudflare was there to hide: visitors see a certificate warning until Railway
has made one, usually minutes and by its own word up to an hour. Do it at the quietest hour, or
at once if Vercel has already paused. Steps 1, 2, 4 and 6 below stay the same.

**Tried on Dec 30, 2026, and undone.** From 10:03 to 10:24 PM the name was at Railway and no
certificate came: its page stayed on "Validating domain ownership". Visitors got a warning, so the
name went back to Vercel, which took a minute. Go through Cloudflare instead (below): it has a
certificate of its own, so nobody waits for Railway's. What that night taught:

- **Ask Railway itself, never just the name.** For ten minutes this computer still knew the old
  address, so every check of `https://socialmate.studio` passed at Vercel. Only the
  `curl.exe --connect-to` line in step 5 below says the certificate is there.
- A changed variable needs Redeploy on the running version. "Apply" alone saves it. The log has to
  say `8 jobs on the timer`; `1 jobs` means `RUN_TIMED_JOBS` hasn't been read.
- **The daily jobs run at Railway since that night,** and are off at Vercel. Don't turn both on.
- Railway can't see a merge until its GitHub app is installed on this repository.
- A URL forward at Porkbun for `www` had no certificate after 15 minutes either.

**Moved on Dec 30, 2026 at 10:57 PM, through Cloudflare, with no failed visit.** The name servers are
Cloudflare's, the bare name is `CNAME jslfjni9.up.railway.app` and Proxied, and `www` is Proxied with the
redirect rule. An answer from Railway carries `x-railway-request-id`; one from Vercel, `x-vercel-id`.
Some lookups kept Porkbun's servers for a few hours, so Porkbun's own records still name Vercel.
`vercel.json` no longer lets Vercel build `main`: a build there could take the scheduled posts back.

## Moving day

Pick an hour with no post due for a while on either side, and no TikTok at all.

1. On Vercel: Observability, Schedules, Cron Jobs, **Disable Cron Jobs**. Both on would
   run every daily job twice.
2. At Railway: `RUN_TIMED_JOBS` is `1`, Deploy. Wait until it is live.
3. At Cloudflare, one record and no other, one step at a time:

   | | The bare name | What visitors get |
   |---|---|---|
   | Now | `A 76.76.21.21`, DNS only | Vercel |
   | First, and wait 5 minutes | the same, **Proxied** | Vercel, through Cloudflare |
   | Then | `CNAME <the target>`, Proxied | Railway, through Cloudflare |
   | Last, after step 5 | the same, **DNS only** | Railway |

4. `node server/check/check.mjs https://socialmate.studio 1100`, then
   `curl -X PUT https://socialmate.studio/api/inngest`. Sign in, post one video to one platform
   other than TikTok, and schedule one post five minutes out. Both have to go out.
5. Wait for the check mark on Railway's Networking page, and ask Railway itself. It has to
   answer without a complaint about the certificate:

   ```powershell
   curl.exe --connect-to socialmate.studio:443:<the target>:443 https://socialmate.studio/api/up
   ```

   Then the last line of the table. If the mark never comes, Railway
   [says](https://docs.railway.com/networking/troubleshooting/ssl) to turn the proxy off and wait
   for it: do that at the quietest hour, because visitors see a warning until it is there. After
   ten minutes without it, turn the proxy back on and look for the reason.
6. Post one TikTok. The next day: every daily job shows a line in the service's log, and
   `/admin` has no red light.

**To undo it:** the table from the bottom up, Vercel's Cron Jobs back on, and `RUN_TIMED_JOBS`
to `0`. Keep the Vercel project for as long as it is paid for.

## After the move

- Every merge to `main` deploys by itself, except one that changed only notes, tests or
  SQL. A build that fails leaves the old version running.
- A setting changes under Variables, and takes a deploy. One that starts with `NEXT_PUBLIC_` is
  part of the pages, and Railway builds them again.
- Never deploy from a PC: the project folder there holds private files.
- Look at the month's use on `/admin/costs`.
