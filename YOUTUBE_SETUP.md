# YouTube setup: Google's two reviews

The code for YouTube posting is in place (`lib/youtube.ts`,
`lib/publish/youtube.ts`, `app/api/accounts/youtube`). It uploads the video
attached to a post with videos.insert, titled with the post's first line,
described with the whole post, and with the visibility picked in Compose. The
admin account connected YouTube on Nov 18, 2026 and has published two videos
(Nov 18, and the Nov 29 demo's test).

Two separate Google reviews stand between that and everyone:

1. **Google OAuth verification (submitted Nov 29, 2026).** Until it passes,
   Google shows its "hasn't verified this app" warning and caps the app at 100
   users, so the connect button is limited to the admin and reviewer logins
   (`canConnectYouTube` in `lib/review-access.ts`).
2. **YouTube API Services audit (not filed, not needed yet).** YouTube's
   videos.insert docs say uploads from an unaudited project are locked to
   Private until it passes. This project's aren't (checked Nov 29, 2026): the
   demo's test upload, picked Unlisted, stayed Unlisted, and the Nov 18 upload
   is still public. The quota doesn't wait on it either: since June 2026
   uploads have their own allowance, 100 a day for the whole app by default,
   and everything else shares 10,000 units a day.

## The project

- Google Cloud project **socialmate-youtube-engine**, owner
  **socialmatehq@gmail.com**. Both reviews have to be done signed in as that
  account.
- Scopes: `youtube.readonly` (the channel's ID, title and thumbnail, to show
  which channel is connected) and `youtube.upload` (uploading the videos people
  schedule). Both are sensitive scopes, not restricted ones, so no paid security
  assessment is needed.
- The privacy policy already has what Google checks:
  - the YouTube API Services line and a link to YouTube's Terms of Service;
  - Google's privacy policy;
  - each scope and what it's for;
  - the Limited Use statement (the API Services User Data Policy).

## Where it stands (Nov 29, 2026)

- **Submitted for OAuth verification** on Nov 29 at 13:40 UTC, with Joshua's
  "Yes, submit it". The Verification Center says "Your app's data access is
  under review". Google's Trust and Safety team writes to
  socialmatehq@gmail.com: the first email within 3 to 5 days, and the review
  can take 4 to 6 weeks. Branding stays verified meanwhile.
- **What went in:**
  - the branding;
  - both scopes with the justification below;
  - the demo video;
  - an Additional info note. It says YouTube connect is open only to our own
    and reviewer accounts until verification passes, and that we set up a
    reviewer login on request to socialmatehq@gmail.com.
- **Confirm opens a questionnaire** before anything is sent. It asks four
  questions, all answered No: personal use only, internal use only,
  development or testing only, a WordPress Gmail SMTP plugin. It also has two
  acknowledgments:
  - the verification requirements;
  - that restricted scopes need a CASA assessment (ours are sensitive, not
    restricted).

  Then "Submit for verification" sends it.
- **Branding:** "verified and is being shown to users". No logo on purpose:
  adding one sends the branding back through verification.
- **Domain:** socialmatehq@gmail.com is a verified owner of the URL-prefix
  property https://socialmate.studio/ in Search Console.
- **Audience:** External, In production.
- **One OAuth client:** "SocialMate Web". Google wants every client in the
  project shown in the demo video, so this one is all it needs.
  - "youtube-engine-desktop" was deleted Nov 28 with Joshua's yes. It belonged
    to the Shorts engine in `C:\Users\jbost\youtube-engine`, which never got
    past setup, and asked for `youtube.force-ssl`, which the project doesn't
    declare.
  - The Clients page ("Restore deleted OAuth clients") can bring it back until
    Dec 28.
- **Two client secrets on SocialMate Web,** both made Nov 17 and both enabled.
  Google warns that's a risk. Disable the one Vercel doesn't use (`TODO.md`,
  "Needs Joshua").

The app was checked against the YouTube API Services Developer Policies
(III.E.4) and fixed before the reviews:
- **Visibility choice.** Compose now offers Public, Unlisted or Private
  (`components/YouTubeVisibility.tsx`), saved in `posts.metadata.youtube_privacy`.
  Every upload used to go out Public.
- **30-day refresh.** Stored channel details are refreshed every 20 days, or
  deleted when Google says access is gone (`lib/youtube-channel.ts`, daily job
  in `lib/inngest-youtube.ts`). They used to be stored at connect and never
  refreshed.
- **Disconnect.** Disconnect goes through `/api/accounts/youtube/disconnect`,
  which revokes SocialMate's access at Google and deletes the row. Before
  sending, it shows that nothing on YouTube changes. It used to delete the row
  from the browser, and nothing called the route.
- **Account deletion** removes `connected_accounts` (`lib/account-deletion.ts`).

## Who does what

**Only Joshua:**
- Sign in to Chrome as socialmatehq@gmail.com: add the account, with its
  password and two-factor code.
- Type any password, the reviewer login's included.
- Accept any terms Google shows.
- Okay each final Submit.

**Claude, in Joshua's Chrome, once he is signed in:**
- check Google Auth Platform's branding, audience, data access and domain
  pages;
- fill in the scope justifications and the audit form;
- record the demo and upload it as Unlisted (done Nov 29, with his okay: "you
  can do everything");
- confirm socialmate.studio is verified in Search Console (if it needs a meta
  tag, Claude adds it in a PR);
- stop before each Submit.

## 1. Google OAuth verification

console.cloud.google.com → project socialmate-youtube-engine → Google Auth
Platform.

- **Branding:**
  - app name SocialMate;
  - support email socialmatehq@gmail.com;
  - logo `public/logo.png`;
  - home page https://socialmate.studio;
  - privacy https://socialmate.studio/privacy;
  - terms https://socialmate.studio/terms;
  - authorized domain `socialmate.studio`;
  - developer contact socialmatehq@gmail.com.
- **Authorized domain ownership:** socialmate.studio must be verified in Google
  Search Console by an owner of the project (socialmatehq@gmail.com).
- **Audience:** External, publishing status "In production" (not Testing).
- **Data Access:** the two scopes. The page has one justification box (1,000
  characters); this is what's saved there (rewritten Nov 29, 998 characters):

```
SocialMate (https://socialmate.studio) is a social media scheduler. A creator connects their YouTube channel so SocialMate can publish the videos they schedule there.

youtube.upload: when a creator schedules a video, we upload that file to the channel they connected (videos.insert) at the time they picked, titled and described from their post, with the visibility they chose (public, unlisted or private). We never change or delete existing videos. Uploading a video needs this scope.

youtube.readonly: when a creator connects, and every 20 days after, we read their own channel's ID, title and thumbnail (channels.list, mine=true) to show which channel is connected on the Accounts page. It is the narrowest read-only scope that returns the connected channel. We don't read their videos, comments, subscribers, playlists or analytics.

Disconnect on the Accounts page deletes the stored tokens and channel details, and revokes our access at Google once no SocialMate account uses that channel.
```

- **Demo video:** https://youtu.be/MAVVnZ5Xp9g (2:34, Unlisted on the
  SocialMate channel, recorded Nov 29). It is linked on Data Access and serves
  the audit too. A copy is in Joshua's `Videos\SocialMate demo` folder. If
  Google asks for a new one, record these steps:
  1. Sign in to SocialMate and open Accounts. If YouTube is already connected,
     press Disconnect first, so the video can show a fresh connect.
  2. Press Connect on YouTube. Google first shows its "Google hasn't verified
     this app" screen; Google says to show it, then press Advanced and continue.
     On the consent screen, click once in the address bar so the `client_id`
     part of the address is readable for a few seconds, and tick both
     permissions.
  3. Back on Accounts, the channel shows its name (`youtube.readonly`).
  4. In Compose, attach a short MP4, write the first line as the title, tick
     YouTube, pick Unlisted under "Who can watch it on YouTube", and press
     Post now.
  5. Open YouTube Studio and show the uploaded video, with the visibility
     picked in Compose (`youtube.upload`).
  6. Back on Accounts, press Disconnect on YouTube: the confirmation says
     nothing on YouTube changes. Confirm, then open
     https://myaccount.google.com/permissions to show SocialMate is gone.
- Then Verification Center > Prepare for verification > Confirm, and the
  questionnaire above.

## 2. YouTube API Services audit

**On hold until it's needed (Claude's call, Nov 29; Joshua can say file it).**
It no longer unlocks anything SocialMate uses: uploads aren't locked to
Private (see the top of this file), and the default quota covers today's use.
File it when one of these happens:
- an upload comes back Private when Public or Unlisted was picked (the lock
  has arrived);
- uploads near 100 a day;
- YouTube asks for it.

The form: https://support.google.com/youtube/contact/yt_api_form ("YouTube API
Services - Audit and Quota Extension"). It asks for:
- the project number;
- what SocialMate does with the API;
- how people sign in and revoke access (Disconnect on Accounts, and
  https://myaccount.google.com/permissions);
- the links to the privacy policy and terms;
- screenshots or the demo video (https://youtu.be/MAVVnZ5Xp9g).

The form has seven sections and can't be saved as a draft, so fill it in one
sitting.
- **Joshua's answers:**
  - he applies as an individual, not as Gilgamesh Enterprise LLC (decided
    Nov 28: "Just me");
  - his address, which he types himself;
  - the reviewer login's password (`demo_password`), which he types himself.
- **Drafted below (Nov 28, updated Nov 29):** the free-text parts.

```
What SocialMate does with the API: SocialMate (https://socialmate.studio) is a social media scheduler. A creator connects their own YouTube channel with Google sign-in and schedules videos; at the time they pick, SocialMate uploads the video with videos.insert, titled with the first line of their post, described with the post, and with the visibility they chose (Public, Unlisted or Private). When a creator connects, and every 20 days after, SocialMate reads the creator's own channel (channels.list, part=snippet, mine=true) to show which channel is connected. Nothing else is read: no videos, comments, subscribers, playlists or analytics.
```

```
Data stored and for how long: the channel's ID, title and thumbnail link, and the OAuth tokens. A daily job reads the channel again every 20 days and saves what YouTube returns, and deletes the connection when Google reports the access was revoked or the channel no longer exists. Pressing Disconnect on the Accounts page revokes SocialMate's access at Google and deletes the tokens and channel details right away; deleting the SocialMate account deletes them too. The confirmation says this doesn't change anything on YouTube. People can also revoke access at https://myaccount.google.com/permissions.
```

- **Quota: ask for no extension (decided Nov 28; Joshua left it to Claude).**
  - Google's quota page (checked Nov 28) gives uploads their own bucket since
    June 2026: 100 videos.insert calls a day by default. channels.list costs 1
    of the 10,000 units everything else shares.
  - This file used to say an upload costs 1,600 units (about 6 a day). Google
    cut that to about 100 units in December 2025.
  - One channel is connected today. Asking for more than the usage shows
    invites questions, and the same form can ask for more later.
  - Where the form asks about quota:

```
No quota extension requested at this time. SocialMate uploads a video only when a creator schedules one to their own channel (videos.insert), and reads that channel's ID, title and thumbnail when it connects and every 20 days after (channels.list). It never calls search.list or reads in bulk. The default allowance of 100 uploads a day covers expected use; we will apply again before usage gets close to it.
```

  - Revisit when uploads near 100 a day. Past the allowance, the publisher
    says "SocialMate has used today's YouTube upload allowance. Press Retry
    tomorrow." (`lib/publish/youtube.ts`).

## After OAuth verification passes

Uploads don't wait on the audit (above), so OAuth verification is the gate.
Opening YouTube to everyone is Joshua's call:
- Set `YOUTUBE_CONNECT_OPEN=true` and `NEXT_PUBLIC_YOUTUBE_CONNECT_OPEN=true` in
  Vercel, then redeploy.
- Remove the reviewer logins from `YOUTUBE_REVIEWER_EMAILS`.
- YouTube moves from `SOON_PLATFORMS` to live in `lib/site-facts.ts`; update
  the pages that count platforms in the same PR.
- Email ClipTalk that Shorts are live: their creator toolkit lists SocialMate,
  and they asked to be told (Nov 2026).
