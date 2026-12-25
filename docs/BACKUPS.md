# Backups

Supabase's free plan makes no backups. `npm run backup` does, at no cost, on the computer
it runs on. It reads every row of every table, the list of accounts and how the database is
built (about 12 seconds), encrypts them into one small file, opens that file again and
counts it. Only then does it say done.

**Don't count on it until all four are true:**

1. The daily run is set up on a computer that is on most days (next section).
2. `supabase/backup_definitions_dec2026.sql` has been run once in Supabase's SQL editor.
   It adds one function that only reads. Without it a backup holds every row, and not who
   may read which one, the functions, the triggers or the links between tables.
3. The key is in a password manager.
4. The second copy has left the computer.

## Every day, by itself

One command, run once in the project's folder, sets it up in Windows Task Scheduler for
12:30 every day and runs it straight away so you can see it work:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\schedule-backup.ps1
```

No window opens. If the computer was off or asleep at 12:30, it runs once it is back on.
`-Check` says how the last one went and when the next one is, and `-Off` stops it. Run the
same command again after the backup script changes: the daily run uses its own copy.

When three days pass without a run that did all of it, second copy included, the light on
`/admin` turns red and an email goes to the admin address every day until one does.
`last-run.txt`, beside the backups, says what went wrong.

## Where the copies are

- **On the computer,** in `SocialMate-backups` in the home folder. The last two weeks stay,
  and never fewer than 14, however old. Older ones are deleted after each new one.
- **Somewhere else,** compared byte for byte after each run. OneDrive's folder, unless
  `-CopyTo` names another, such as a USB drive. OneDrive has to be running for its folder
  to reach the cloud. The same two weeks stay there.

## The key

The first backup makes `.socialmate-backup.key` in the home folder. Only your Windows account
and the computer's administrators can read it. It is never printed, never in the project and
never in either backup folder: the second copy is refused when the key is in the same folder.

**Copy it into a password manager the same day.** If the computer dies, that copy is the only
way to open the backups on OneDrive. Without the key nobody can open them, you included.

If the key may have been seen by someone else: rename the backup folder to something else,
keep the old key in the password manager under the old folder's name, delete the key file and
run a backup. That makes a new key and starts a new folder.

## Getting something back

Rows deleted by mistake, one table at a time. The first command only looks:

```powershell
node scripts/backup-database.mjs --put-back FILE TABLE
node scripts/backup-database.mjs --put-back FILE TABLE --yes
```

It adds the rows that are gone and never touches one that is there. When tables point at
each other, start with the one the others point at (`workspaces` before `posts`).

To look inside, or to undo a wrong edit by hand:

```powershell
node scripts/backup-database.mjs --open FILE FOLDER
```

That writes a readable file per table. It holds people's accounts and the keys to their
socials, so delete the folder when you're done.

## Getting everything back

For when the whole database is gone. It takes about half an hour, most of it settings.
Steps marked **(You)** need the owner's sign-in.

1. **(You)** Make a new project on Supabase, in the same region as before. Put its address and
   its secret key in a new text file outside the project, `new-project.env`:

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://....supabase.co
   SUPABASE_SERVICE_ROLE_KEY=...
   ```

2. Write the SQL that builds the database, to a folder outside the project:

   ```powershell
   node scripts/backup-database.mjs --sql FILE FOLDER
   ```

3. **(You)** Paste `1-before.sql` into the new project's SQL editor and run it.
4. Put every account and row in. The first command only looks, and it refuses a database that
   has anything in it, so it can't be pointed at the live one by mistake:

   ```powershell
   $env:BACKUP_ENV = "C:\path\to\new-project.env"
   node scripts/backup-database.mjs --fill FILE
   node scripts/backup-database.mjs --fill FILE --yes
   ```

5. **(You)** Paste `2-after.sql` into the SQL editor and run it: links, rules, functions,
   triggers, and the day each account was really made.
6. Compare. It names every row that isn't as it was:

   ```powershell
   node scripts/backup-database.mjs --compare FILE
   ```

7. **(You)** In the new project: Google sign-in, sending email through Resend, and the site and
   redirect addresses. `docs/history/` has how each was set up.
8. **(You)** Put the new address and keys in `.env.local` and in the host's settings, and build
   the site again, because the address and the public key are built into it. Then close the
   terminal, so `BACKUP_ENV` is forgotten.
9. Sign in, look at a few people's queues, and send one post.

## What it can't bring back

- **Anything since the last backup.** Up to a day, or longer if the computer was off.
- **Passwords.** Supabase never gives them out. People use "Forgot password", or Google.
  Everyone is signed out.
- **Two-factor sign-in.** Accounts come back without it, and turn it on again.
- **Accounts with no email and no phone number.** We have none.
- **Pictures, videos and tax forms.** They are in Supabase storage, not in the database. The
  folders come back empty, and posts that point at a file will fail until it is added again.
- **What is set in Supabase's own dashboard:** see step 7.
- **Some connections to socials.** The keys are in the backup, but a platform may have
  replaced one since. Those people connect again.
- **Anything outside Supabase.** Stripe keeps its own records. The site's settings are in
  `.env.local` and at the host, so keep a copy of those too. Scheduled posts keep their ids,
  so jobs already waiting in Inngest still find them.

## How we know it works

- `scripts/check-restore.mjs` follows "Getting everything back" from start to end with
  Supabase's own software: it makes a database with a bit of everything in it, backs it up,
  loses it, rebuilds it, and checks that it describes itself word for word the same, holds the
  same rows and still keeps one person out of another's. GitHub runs it whenever the backup
  changes. Everything in it is made up.
- On December 24, 2026 the first real backup went into an empty Postgres on the same computer:
  117 tables, and all 19,856 accounts and rows came back exactly as they were. It was made
  before the SQL in step 2 at the top, so the live database's own rules weren't part of that.
- Not proven yet: a rebuild on Supabase's hosted service, and the dashboard settings in step 7.
