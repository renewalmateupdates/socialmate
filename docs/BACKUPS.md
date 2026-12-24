# Backups

Supabase's free plan makes no backups. This does, at no cost, on the computer it runs on:

```powershell
npm run backup
```

It reads every row of every table and the list of accounts (about 12 seconds), encrypts
them into one small file in `SocialMate-backups` in your home folder, opens that file
again and counts it. Only then does it say done. It keeps the newest 14.

**The key.** The first run makes `.socialmate-backup.key` in your home folder. Copy it
into your password manager that day. Without it no backup can be opened, by anyone. Don't
keep a copy next to the backups. The backups themselves are safe to copy to a drive or a
cloud folder: they can't be read without the key.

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

## What isn't in it

- **Passwords.** Supabase never gives them out. After a total loss people would use
  "Forgot password" or Google.
- **Pictures and videos.** They are in Supabase storage.
- **The database's rules and functions.** They are the SQL files in `supabase/`. The backup
  does hold each table's columns, types and keys.

A complete copy, passwords and rules included, takes `pg_dump` and the database's own
password. The free way to do that every night is a workflow in a separate **private**
repository. Never in this one: anyone can download what a public repository keeps.

## Every day, by itself

One command, run once, asks Windows to do it at 12:30 each day the computer is on. Put the
project's folder in place of `PROJECT`:

```powershell
schtasks /create /tn "SocialMate backup" /sc daily /st 12:30 /tr "cmd /c cd /d PROJECT && node scripts\backup-database.mjs > %USERPROFILE%\SocialMate-backups\last-run.txt 2>&1"
```

`last-run.txt` says how the last one went. `schtasks /delete /tn "SocialMate backup"`
stops it.
