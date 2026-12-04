# YouTube setup: Google's two reviews

The code for YouTube posting is in place (`lib/youtube.ts`,
`lib/publish/youtube.ts`, `app/api/accounts/youtube`). It uploads the video
attached to a post with videos.insert, titled with the post's first line,
described with the whole post, and with the visibility picked in Compose. The
admin account connected YouTube on Nov 18, 2026 and has published two videos
(Nov 18, and the Nov 29 demo's test).

Two separate Google reviews stand between that and everyone:

1. **Google OAuth verification (approved Dec 4, 2026).** The "hasn't verified
   this app" warning and the 100-user cap are gone. The connect button is
   limited to the admin and reviewer logins (`canConnectYouTube` in
   `lib/review-access.ts`) until the two Vercel variables are set ("Opening
   YouTube", at the end).
2. **YouTube API Services audit (not filed, not needed yet).** An unaudited
   project's uploads are no longer locked to Private: Google's revision history
   (Nov 2, 2026) says so, and ours weren't (checked Nov 29: the demo's test
   upload, picked Unlisted, stayed Unlisted, and the Nov 18 upload is still
   public). The quota doesn't wait on it either: uploads have their own
   allowance, 100 a day for the whole app by default, and everything else
   shares 10,000 units a day. Each account gets 3 uploads a day and 30 a month
   of it (`lib/youtube-limits.ts`).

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

## Where it stands (Dec 4, 2026)

- **Approved.** Google's email came Dec 4, about 12:32 AM Eastern: the OAuth
  verification passed for project socialmate-youtube-engine (project number
  976460126505), scopes `youtube.readonly` and `youtube.upload`. Changing the
  consent screen (a logo included) or adding a scope needs a new verification.
- **Google's first email came Nov 30** (3:39 PM Eastern, "[Action Needed] Your
  Google APIs Verification Request", signed by google.com). It asks for a reply
  to the email, or a Cloud Console update, before the review goes on. Joshua
  sent screenshots of it on Dec 2, and the submission was audited against its
  checklist that evening:
  - **Covered:** scope justification, the demo video (consent screen with the
    client ID, both scopes, what each does, what disconnecting does), a live
    app, and the privacy policy's data access, use, protection, retention and
    deletion, and Limited Use statement.
  - **Added:** an explicit Data Transfer sentence in `/privacy` (#886). The
    policy said use and transfer follow the API Services User Data Policy but
    never said who receives YouTube data.
  - **Missing from the submission:** working test credentials and the steps to
    reach YouTube in the app. The Additional info note only offered a reviewer
    login on request.
  - **Not applicable:** the AI/ML restrictions (Workspace and Photos data),
    data portability, and CASA (both scopes are sensitive).
  - **Reply sent Dec 2, 11:26 PM Eastern, without the password.** The draft
    left `PASTE_PASSWORD_HERE` for Joshua to type over, and it went out as
    written.
  - **The review login couldn't have connected YouTube.**
    `YOUTUBE_REVIEWER_EMAILS` did not exist in Vercel (only the Meta list did).
    Added Dec 3 (Production) and deployed that morning; the live site then
    showed the login the Connect button.
  - **Password sent Dec 3, 8:04 AM Eastern,** in a follow-up on the same
    thread.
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

## The reply to Google's first email (sent Dec 2, password Dec 3)

Sent from socialmatehq@gmail.com as a Reply to the Nov 30 email. The text below
is what went, Password line and all. Don't send it again. Never press the
suggested one-tap replies Gmail shows under the message: "I am no longer
interested" could end the review, and a bare "Yes, I confirm" gives Google
neither the credentials nor the steps it asks for.

The follow-up (Dec 3, same thread) says the password was missing, gives the
sign-in address, email and password, and says the rest of the reply stands. A
script on Joshua's PC set the password from a hidden prompt, signed in with it,
checked that `/api/accounts/review-access` answered `youtube: true`, and copied
the finished message, so no draft with a blank in it existed. The password isn't
in this repo. After Google approves, change it.

```
Hello Google verification team,

I have completed the audit you asked for on project socialmate-youtube-engine (project number 976460126505). SocialMate (https://socialmate.studio) meets each item on your checklist. Since we submitted on Nov 29, the one change that bears on this review is a clarifying sentence in our privacy policy, described under Data transfer below. How the app uses YouTube data has not changed.

Scopes: only youtube.readonly and youtube.upload. youtube.readonly reads the connected channel's ID, title and thumbnail so the Accounts page shows which channel is connected. youtube.upload uploads the videos a creator scheduled, with the visibility they chose. The justification on the Data Access page is unchanged. The app is External and In production.

Demo video: https://youtu.be/MAVVnZ5Xp9g (2:34, Unlisted). It shows the consent screen with the client ID and both permissions, the channel appearing in the app, an upload from Compose with the result in YouTube Studio, and Disconnect, after which SocialMate no longer appears in the Google Account's Linked apps.

Test login and how to reach the integration
Sign in at https://socialmate.studio/login
Email: googlereview@socialmate.studio
Password: PASTE_PASSWORD_HERE
This is an ordinary confirmed account with no two-step verification, CAPTCHA or paywall. Until verification completes, YouTube connect is limited to review logins like this one and our own admin account.
1. After signing in, open Accounts (https://socialmate.studio/accounts) and press Connect on the YouTube card.
2. On Google's screens, use any Google account that has a YouTube channel. While verification is pending, Google shows "Google hasn't verified this app": press Advanced, continue, and accept both permissions.
3. Back on Accounts, the channel's name appears.
4. Open Compose (https://socialmate.studio/compose), attach a short MP4, write the title as the first line, tick YouTube, pick Private or Unlisted under "Who can watch it on YouTube", and press Post now. The video appears in YouTube Studio.
5. Press Disconnect on Accounts to delete the stored tokens and channel details and revoke SocialMate's access at Google.

Privacy policy: https://socialmate.studio/privacy, section 5 ("YouTube (Google)") and sections 9, 11 and 13
- Data access and use: both scopes and what each is for. YouTube data is used only to show the connected channel and publish the videos the user scheduled. It is not sold, not used for advertising or to train AI models, and no person at SocialMate reads it except to fix a problem the user reports.
- Data transfer: not transferred to anyone else, other than the hosting providers the policy lists, which store and process it for us (for example Supabase, on AWS in the United States). It is used with Google only to read the channel details and upload the scheduled videos. This sentence was added on December 2, 2026. It describes what the app already did.
- Data protection (section 9): row level security on all tables, OAuth tokens encrypted at rest, TLS 1.2 or higher in transit, and restricted access to production systems.
- Retention and deletion: channel details are refreshed at least every 30 days and deleted when Google reports that access was removed. Tokens and channel details are deleted when the user disconnects YouTube or deletes their account.
- Limited Use: the policy states that SocialMate's use and transfer of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements.

Not applicable: the AI and ML restrictions for Workspace and Photos data (we use neither), data portability, and the CASA assessment (both scopes are sensitive, not restricted). SocialMate schedules creators' own content and does not fall under any listed prohibited use case.

Please tell me if you need a different walkthrough or anything else to continue the review.

Thank you,
Joshua Bostic
Founder, Gilgamesh Enterprise LLC (SocialMate)
socialmatehq@gmail.com
```

The statements about the code, the policy and the demo video were checked on
Dec 2 (its captions show the consent screen, the channel appearing, the upload
in YouTube Studio, Disconnect and the empty Linked apps list). The one about who
can connect was not: it became true only with the Dec 3 variable above. Nothing
about how the app uses YouTube data changed after the Nov 29 submission: the one
commit that touched the YouTube code since then changed two comments.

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

## Opening YouTube

OAuth verification passed Dec 4, uploads don't wait on the audit (above), and
Joshua asked the same day for users to be able to use it.
1. **Limits and policy pieces (done Dec 4).** Per account: 3 uploads a day and
   30 a month (`lib/youtube-limits.ts`). Compose asks for a title and "made for
   kids" and shows YouTube's certification line, and the Terms bind uploads to
   YouTube's Terms of Service.
2. Set `YOUTUBE_CONNECT_OPEN=true` and `NEXT_PUBLIC_YOUTUBE_CONNECT_OPEN=true` in
   Vercel (Production). The next deploy opens it.
3. Move YouTube from `SOON_PLATFORMS` to live in `lib/site-facts.ts` and update
   the pages that count platforms, in the PR whose deploy opens it.
4. Keep the reviewer logins in `YOUTUBE_REVIEWER_EMAILS`: `isInternalEmail`
   reads it, so taking one out would count it as a customer. Change the review
   login's password (it was emailed to Google).
5. Email ClipTalk that Shorts are live (a vertical video up to 3 minutes is a
   Short): their creator toolkit lists SocialMate, and they asked to be told
   (Nov 2026). Needs Joshua's yes.
