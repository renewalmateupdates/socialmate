# Running SocialMate off Vercel

SocialMate runs on Vercel. It can also run as one container on any host, and it is
sized to fit Fly.io's free amount. Nothing here is switched on until moving day:
without `SELF_HOSTED=1` the site builds and behaves exactly as it does on Vercel.

## What it costs

| | |
|---|---|
| One small machine, always on (1 shared processor, 512 MB) | $3.69 a month |
| Data sent out | $0.02 a GB |
| Two certificates (with and without `www`), a shared address | free |
| Fly.io's free amount, with a card on file | $5.00 a month |

So it is $0 while the total stays under $5: the machine, plus about 65 GB sent out.
**Past $5 the whole month is billed, from the first cent, and nothing stops by
itself.** That is why the machine's size, the number of machines and the deploy
command are held by tests. Without a card, Fly.io gives $1 once and stops every
machine after five minutes, so a card is needed.

Prices read on Dec 24, 2026: [free plan](https://docs.fly.io/about/free-plan),
[pricing](https://docs.fly.io/about/pricing). Read them again before moving.

## What stays the same

Supabase, Stripe, Inngest, Resend, every platform's sign-in and every webhook know
the site as `socialmate.studio`. They follow the domain, so none of them changes.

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

## What we lose

- **One machine is one point of failure.** If its hardware fails, the site is down
  until it comes back or the deploy is run again. Vercel moves by itself.
- **Pages come from Virginia only.** Vercel keeps copies around the world. A free CDN
  in front could bring that back later.
- Vercel's own visitor and speed charts. Google Analytics stays.
- Preview links for a branch.

## How it is checked

- `npm test` runs `scripts/test-runs-anywhere.mjs`: the daily jobs keep their times,
  nothing private gets into the container, and the machine stays the free size.
- `.github/workflows/runs-anywhere.yml` builds the container against a pretend
  database, starts it with what a 512 MB machine has left, reads every page in the
  sitemap and stops it. Intel and ARM.
- `node server/check/check.mjs <address> [pages]` asks a running copy the questions
  that go wrong on a move. It only reads.

## Before moving day

**(You)** is a step only the owner can do: an account, a card, a password, a key.

1. **Merge "A post's video is sent from disk".** Without it, a few videos posted in the
   same minute need more memory than the machine has.
2. **(You)** Make a Fly.io account and add a card. Install its tool and sign in:

   ```powershell
   powershell -Command "iwr https://fly.io/install.ps1 -useb | iex"
   fly auth login
   fly apps create socialmate-studio
   ```

   If the name is taken, pick another and change it in `fly.toml` and
   `.github/workflows/deploy-off-vercel.yml`. Then set a spend alert at $5 (Billing,
   Spend Alert). It emails at 90% and at the full amount; it doesn't stop anything.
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

6. **Rehearse at `https://socialmate-studio.fly.dev`.** The deploy ends by checking it.
   It is the real site on the real database, so look, don't post. Signing in there
   sends you to the live site; that is expected. `fly scale show` must say one machine,
   shared-cpu-1x, 512 MB.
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
3. **(You)** Where the domain is registered, replace the two records that point at
   Vercel (the bare name and `www`) with the ones `fly certs add` gave. Leave the mail
   records alone. Visitors move over within about 10 minutes.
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

## If Fly.io's free amount ends

The container runs anywhere that runs containers. Oracle Cloud's Always Free machine is
larger (2 processors, 12 GB) and also $0, but it is a bare server: its updates and
security are ours to do, and Oracle may take back a machine that sits idle.
