# Running SocialMate off Vercel

SocialMate runs on Vercel. It can also run as one container on any host, and it is
sized to fit Fly.io's free amount. Nothing here is switched on until moving day:
without `SELF_HOSTED=1` the site builds and behaves exactly as it does on Vercel, and
the deploy step does nothing until the repository variable `DEPLOY_TO_FLY` is 1.

## What it costs

A 31-day month at Fly.io, at the traffic of December 2026. Prices were read on
Dec 24, 2026: [pricing](https://docs.fly.io/about/pricing),
[free plan](https://docs.fly.io/about/free-plan), [billing](https://docs.fly.io/about/billing).

| | How much | A month |
|---|---|---|
| The machine: 1 shared processor, 512 MB, never stops | $3.69 for 30 days | $3.81 |
| A second one while an update goes out | about 2 minutes each, 100 updates | $0.02 |
| Data sent out | about 16 GB at $0.02 | $0.32 |
| Storage | none: nothing is kept on the machine, and keeping the container's image there is free for now | $0 |
| Addresses and certificates | a shared IPv4, an IPv6 and two of the ten free certificates | $0 |
| **Total** | | **$4.15** |
| Free every month, with a card on file | | $5.00 |

So we would pay nothing, with room for about 42 GB more. The 16 GB is modeled: Vercel
counted 3 GB in 5.8 days for every site on the account, and the server itself sent about
0.3 GB of videos to the platforms in a month.

**Past $5 the whole month is billed, from the first cent, and nothing stops by itself.**
A spend alert emails; it is not a limit. What would do it:

| | The month would cost |
|---|---|
| Four times the traffic (64 GB) | $5.11 |
| A machine with 1 GB of memory | $7.26 |
| Two machines, so one can fail | $7.96 |
| Fly.io ending its free amount | $4.15 |

This is an offer that Fly.io can change, not free hosting for good. The machine's size,
the number of machines and the deploy command are held by tests, because each of them
decides the bill. Fly.io also gives self-funded companies with an EIN
[up to $1,000 of credit for a year](https://fly.io/startups); that has to be applied for.

**Vercel's $20 a month ends only when every site on that account has left.** Its free plan
is for personal, non-commercial use ([terms](https://vercel.com/terms)). Moving SocialMate
alone saves only what goes past the $20 of use the plan includes.

### The processor

A shared processor gets 5 ms of every 80, or 6.25%, and saves up what it doesn't use, to
500 seconds it can spend at full speed ([how](https://docs.fly.io/machines/cpu-performance)).
SocialMate used about 3 hours in 30 days on Vercel, which is 0.4%. GitHub's check runs the
container with nothing saved up. Pages asked for one at a time still came in under a tenth
of a second, eight at once came at 7 a second, and the health check waited 1.8 seconds at
most, of the 5 it may take. Starting took under 2 seconds of the 5 a new machine begins with.

### Where else it could live for $0

| | Can it send a bill? | What it takes |
|---|---|---|
| **Fly.io** | Yes, past $5 of use | Nothing to look after. Built, and checked on every change |
| **[Oracle Cloud Always Free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm)**, an ARM machine with 2 processors and 12 GB | No, unless the account is upgraded | A bare server: its updates, firewall and certificate are ours to run. It can be out of stock, and a machine idle for 7 days can be taken back. The container already passes on ARM |
| **A PC at home** behind a [Cloudflare Tunnel](https://developers.cloudflare.com/tunnel) | No, but 30 to 50 W all month is $4 to $7 of electricity at 18 cents | It may never sleep, restart or lose its connection. A spare, not the site's home |

Ruled out: [Cloudflare Workers](https://developers.cloudflare.com/workers/platform/limits/)
(10 ms of processor time and 50 outgoing requests per visit), [Render](https://render.com/docs/free)
(its own docs say not for production), [Koyeb](https://www.koyeb.com/docs/faqs/pricing) (a tenth
of a processor) and Google Cloud (its outside address costs about
[$3.65 a month](https://cloud.google.com/vpc/network-pricing)).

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
| Knows the site's real address | The same file. Next's own start script would send every sign-in back to `0.0.0.0:3000` |
| Runs the daily jobs in `vercel.json` | `server/timed-jobs.mjs` reads the same list, in UTC. Off until `RUN_TIMED_JOBS=1` |
| Refuses uploads over 4.5 MB | `server/body-limit.mjs` |
| Tells browsers to use https only | `next.config.ts` sends the same line |
| Builds and deploys a merge | `.github/workflows/deploy-off-vercel.yml`, off until `DEPLOY_TO_FLY` is 1 |
| Lets work finish during an update | The old version gets up to 110 seconds, longer than any post takes |
| Replaces a server that stops answering | `server/self-watch.mjs` |

**Jobs on a timer.** Inngest runs the scheduled posts and more than 30 timed jobs from its
own cloud, so they follow the domain. GitHub's backstop for late posts does too. Only the
seven in `vercel.json` move. An update in the very minute one of them is due could run it
twice, and the worst of that is one email sent twice. A restart in that minute skips it
until the next day.

**Videos.** Editing, clips and captions run in the visitor's browser, and an upload goes
from the browser straight to Supabase. The server copies a post's video to its own disk,
sends it on and deletes the copy ("A post's video is sent from disk"), and hands one to
Gemini the same way.

**Settings.** `.env.example` names every one the code reads, and a test keeps it complete.
`CRON_SECRET` has to be the same here, on Vercel and in GitHub's secrets: with two
different ones, scheduled posts wait instead of going out.

## When something goes wrong

Nothing is kept on the machine. Accounts, posts and files are in Supabase, so losing the
machine loses only time.

| What happens | By itself | What we do |
|---|---|---|
| The server crashes | Fly.io starts it again. In GitHub's check it was back in 2 seconds | |
| It dies while a post is going out | The rest of the post goes out about five minutes later. A platform that was taking it at that second may have it, so it isn't sent there again: the post says so, and its author looks before pressing Retry | |
| It hangs | A failed check at Fly.io only stops visitors being sent to it; nothing restarts it. So the server asks itself twice a minute from a thread of its own, and ends itself after four without an answer. In GitHub's check it was back in two and a half minutes | |
| A new version doesn't start | It never gets visitors. The old one stays | Fix it, merge again |
| A new version starts and is wrong | | Put an earlier one back, without a build: `fly deploy --image registry.fly.io/socialmate-studio:<full commit> --ha=false` |
| The machine's hardware fails | The site is down: there is only one | Run the deploy again. It makes a new machine |
| Fly.io is down | The site is down | Put the two DNS records back, while Vercel is still paid for. About 10 minutes |

**Someone has to notice.** Nothing at Fly.io emails about a failed check. **(You)** make a
free [UptimeRobot](https://uptimerobot.com/pricing/) account and have it ask
`https://socialmate.studio/api/up` every 5 minutes. Its
[terms](https://uptimerobot.com/terms/) allow business use.

## What we lose

- **One machine is one point of failure.** Vercel moves by itself.
- **Pages come from Virginia only.** Vercel keeps copies around the world. A free CDN
  in front could bring that back later.
- Vercel's own visitor and speed charts. Google Analytics stays.
- Preview links for a branch.

## How it is checked

- `npm test` runs `scripts/test-runs-anywhere.mjs`: the daily jobs keep their times,
  nothing private gets into the container, no setting is forgotten, a server that hangs is
  ended, and the machine stays the free size.
- `.github/workflows/runs-anywhere.yml` builds the container against a pretend database,
  on Intel and ARM, and starts it with what a 512 MB machine has left. It reads every page
  in the sitemap, reads more on a sixteenth of a processor, crashes it, hangs it and stops it.
- `node server/check/check.mjs <address> [pages]` asks a running copy the questions
  that go wrong on a move. It only reads.

None of this has run at Fly.io yet. That is what the rehearsal is for.

## The rehearsal, with made-up data

A week on a separate copy that can't reach a customer: its own app, its own database, test
keys, and no email. Do this before planning a moving day. **(You)** is a step only the
owner can do: an account, a card, a password, a key.

1. **(You)** Make a Fly.io account and add a card, install its tool, and sign in:

   ```powershell
   powershell -Command "iwr https://fly.io/install.ps1 -useb | iex"
   fly auth login
   fly apps create socialmate-rehearsal
   ```

2. **(You)** Make a free Supabase project for it. The free plan runs
   [two at a time](https://supabase.com/pricing), so there has to be room. Build it from a
   backup's two SQL files (`npm run backup -- --sql`), which hold the tables and rules and
   nobody's rows. In its sign-in settings, the site address is
   `https://socialmate-rehearsal.fly.dev`.
3. **(You)** Give it settings of its own, never the live ones: that project's address and
   keys, `NEXT_PUBLIC_APP_URL=https://socialmate-rehearsal.fly.dev`, a new `CRON_SECRET`,
   Stripe's test keys, and `INNGEST_ENV=rehearsal` with Inngest's branch keys, which keep
   its jobs [apart from the live ones](https://www.inngest.com/docs/platform-and-operations/environments-and-branch-deploys).
   Leave `RESEND_API_KEY` out, and every platform's keys but the ones being tested.
   `RUN_TIMED_JOBS` is 1: nothing else runs this copy's jobs.
4. Deploy it with the same `fly.toml`, named `socialmate-rehearsal`, on one machine.
5. Leave it up for 7 days, and on it:
   - run `node server/check/check.mjs https://socialmate-rehearsal.fly.dev 1000` every day
   - post now, and schedule posts, to a Bluesky and a Telegram account made for this
   - post a 50 MB video, then five at once
   - deploy while a video is going out, put the earlier version back, and end the server
     by hand

It passes when:

| | |
|---|---|
| Restarts nobody asked for | none |
| Memory at its highest | under 400 MB |
| Scheduled posts | all out within a minute of their time, none twice |
| The seven daily jobs | one line each a day in `fly logs` |
| The post going out during an update | arrives once |
| An earlier version back | in under 5 minutes |
| The week's use | under $1.10, which is $5 a month |

Then remove it: `fly apps destroy socialmate-rehearsal`, and delete that Supabase project.

## Before moving day

Only after the rehearsal passed, and the owner said yes.

1. **Merge "A post's video is sent from disk".** Without it, a few videos posted in the
   same minute need more memory than the machine has.
2. **(You)** `fly apps create socialmate-studio`. If the name is taken, pick another and
   change it in `fly.toml` and `.github/workflows/deploy-off-vercel.yml`. Then set a spend
   alert at $5 (Billing, Spend Alert). It emails at 90% and at the full amount; it doesn't
   stop anything.
3. **(You)** Export the settings to a folder outside this project:

   ```powershell
   npx vercel link
   npx vercel env pull ..\socialmate-settings\vercel.env --environment=production
   node server/check/settings.mjs ..\socialmate-settings\vercel.env
   ```

   Vercel never gives back a setting marked Secret: the export holds a stand-in for it.
   So those go in `locked.env` in the same folder, one `NAME=value` line each, copied
   again from the service each belongs to. Run the last command until it names nothing.
   If a service shows a secret only once, make a new one there, and remember that the
   live site needs the new one too.
4. **(You)** Hand them over. Neither command shows a value:

   ```powershell
   Get-Content ..\socialmate-settings\run.env | fly secrets import --stage --app socialmate-studio
   Get-Content -Raw ..\socialmate-settings\build.env | gh secret set BUILD_ENV
   fly tokens create deploy --app socialmate-studio --expiry 8760h | gh secret set FLY_API_TOKEN
   ```

   The deploy token lasts a year. After that a deploy fails and the old version stays up.
5. Switch the deploy step on and run it once:

   ```powershell
   gh variable set DEPLOY_TO_FLY --body 1
   gh workflow run deploy-off-vercel.yml
   ```

6. **Look at `https://socialmate-studio.fly.dev`, and don't post.** The deploy ends by
   checking it. It is the real site on the real database. Signing in there sends you to the
   live site; that is expected. `fly scale show` must say one machine, shared-cpu-1x, 512 MB.
7. Get the certificates ready, so nobody ever sees a warning:

   ```powershell
   fly certs add socialmate.studio
   fly certs add www.socialmate.studio
   fly certs setup socialmate.studio
   ```

   Add the `_acme-challenge` records it shows, for both names, where the domain is
   registered, then wait until `fly certs check` says each one is issued. The site still
   runs on Vercel through all of this.

## Moving day

Pick an hour with no post due for a while on either side.

1. On Vercel: Observability, Schedules, Cron Jobs, **Disable Cron Jobs**. Both on would
   run every daily job twice.
2. Merge a one-line change to `fly.toml`: `RUN_TIMED_JOBS = "1"`. Wait for the deploy.
3. **(You)** Where the domain is registered (Porkbun), change two records and no others:

   | Record | Now, at Vercel | After |
   |---|---|---|
   | The bare name | `A 76.76.21.21` | the `A` and `AAAA` that `fly certs setup` shows |
   | `www` | `CNAME cname.vercel-dns.com` | the `CNAME` it shows |

   Both are remembered for 10 minutes, so visitors move over within about that. **Leave the
   rest:** the mail records (`MX`, `send`, `resend._domainkey`, `_dmarc`) and the `TXT`
   records that prove the domain to Google and to TikTok. Without TikTok's, it refuses to
   pull our videos.
4. `node server/check/check.mjs https://socialmate.studio 1000`
5. Sign in. Post one video to one platform, and schedule one post five minutes out.
   Both have to go out.
6. The next day: every daily job shows a line in `fly logs`, and `/admin` has no red light.

**To undo it:** put the two records back, turn Vercel's Cron Jobs back on, and set
`RUN_TIMED_JOBS` to `"0"`. Keep the Vercel project for as long as it is paid for.

## After the move

- Every merge to `main` deploys by itself, except one that changed only notes, tests or
  SQL. A build that fails leaves the old version running.
- A setting changes with `fly secrets set NAME=value`, which restarts the machine. One
  that starts with `NEXT_PUBLIC_` is part of the pages, so it goes in `BUILD_ENV` too and
  needs a deploy.
- Somebody's own domain for their Link in Bio is added with `fly certs add`, not on Vercel.
- Never deploy from a PC: the project folder there holds private files.
- Look at the month's use on the 1st.
