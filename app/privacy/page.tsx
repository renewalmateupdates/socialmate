import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '@/lib/contact'
import Link from 'next/link'
import PublicNav from '@/components/PublicNav'
import PublicFooter from '@/components/PublicFooter'
import { OG_IMAGES } from '@/lib/og-image'
import CookieChoice from '@/components/CookieChoice'

export const metadata = {
  alternates: { canonical: 'https://socialmate.studio/privacy' },
  title: 'Privacy Policy — SocialMate',
  description: 'How SocialMate collects, uses, protects and deletes your personal data, including what we read from connected accounts like YouTube and TikTok.',
  openGraph: {
    title: 'Privacy Policy — SocialMate',
    description: 'How SocialMate collects, uses, protects and deletes your personal data, including what we read from connected accounts like YouTube and TikTok.',
    url: 'https://socialmate.studio/privacy',
    images: OG_IMAGES,
  },
}

export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-white dark:bg-gray-950">
      <PublicNav />
      <div className="max-w-3xl mx-auto px-6 py-16">

        <div className="mb-12">
          <Link href="/" className="text-sm font-bold text-gray-400 hover:text-black dark:hover:text-white transition-all">← Back to SocialMate</Link>
        </div>

        <div className="mb-6">
          <img src="/logo.png" alt="SocialMate" className="w-24 h-24 rounded-3xl" />
        </div>
        <h1 className="text-4xl font-extrabold tracking-tight mb-2 text-gray-900 dark:text-gray-100">Privacy Policy</h1>
        <p className="text-sm text-gray-400 dark:text-gray-500 mb-2">Last updated: December 31, 2026 · Gilgamesh Enterprise LLC</p>
        <p className="text-xs text-gray-400 dark:text-gray-500 mb-12">Your privacy matters to us. This policy explains what data we collect, why we collect it, and how we protect it.</p>

        <div className="space-y-10 text-sm leading-relaxed text-gray-700 dark:text-gray-300">

          {/* ── 1. Who We Are ── */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-3">1. Who We Are</h2>
            <p><span className="font-semibold">SocialMate</span> is a social media scheduling and content management platform operated by <span className="font-semibold">Gilgamesh Enterprise LLC</span>, a Wyoming limited liability company ("we", "us", "our"). Our Service is available at <span className="font-semibold">socialmate.studio</span> and associated domains and applications.</p>
            <p className="mt-2">SocialMate is registered on third-party developer platforms under the application name <span className="font-semibold">"SocialMatehq"</span> (TikTok developer portal) and <span className="font-semibold">"SocialMate"</span> on all other platforms including Meta, LinkedIn, and Google. These developer application names refer to the same product — SocialMate, operated by Gilgamesh Enterprise LLC — and this Privacy Policy applies to all integrations regardless of the registered developer app name.</p>
            <p className="mt-2">For all privacy-related questions, requests, or concerns, contact our privacy team at: <a href={SUPPORT_MAILTO} className="font-semibold underline text-gray-900 dark:text-gray-100">{SUPPORT_EMAIL}</a></p>
            <p className="mt-2">We will respond to all privacy inquiries within <span className="font-semibold">30 days</span>.</p>
          </section>

          {/* ── 2. What We Collect ── */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-3">2. Information We Collect</h2>

            <p className="font-semibold text-gray-900 dark:text-gray-100 mb-2">2.1 Information You Provide Directly</p>
            <ul className="list-disc pl-5 space-y-1 mb-4">
              <li>Email address and password when you create an account</li>
              <li>Display name and optional profile information</li>
              <li>Social media content, captions, hashtags, and media files you upload or schedule</li>
              <li>Payment information processed by Stripe (we never receive or store full card numbers — Stripe handles all payment data)</li>
              <li>Team member email addresses when you send workspace invitations</li>
              <li>Client workspace names and descriptions</li>
              <li>Communications you send to our support team</li>
              <li>Prompts and instructions you enter into AI features</li>
              <li>Newsletter opt-in preference (stored in Supabase user metadata)</li>
              <li>SM-Give donation history, if you choose to make in-app donations</li>
              <li>Affiliate program participation data, including referral activity and payout information</li>
              <li>Twitch account data when you connect Twitch via OAuth: channel ID, channel name, and channel avatar. We store OAuth access and refresh tokens to fetch your clips on your behalf.</li>
              <li>YouTube channel URL you provide when you add a YouTube channel for clip browsing in Clips Studio. Clip browsing uses the channel's public RSS feed and needs no YouTube sign-in.</li>
              <li>YouTube account data when you connect YouTube for posting through Google sign-in: your YouTube channel ID, channel title and channel thumbnail link, read with the <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">youtube.readonly</code> scope. We store the Google OAuth access token and refresh token solely to upload the videos you schedule (<code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">youtube.upload</code>). We do not read your existing videos, comments, subscribers, playlists or analytics.</li>
              <li>TikTok account data when you connect TikTok via OAuth: your TikTok Open ID (a platform-assigned unique identifier), display name, and avatar URL — obtained via the <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">user.info.basic</code> scope. We store your TikTok OAuth access token and refresh token solely to publish videos you schedule through SocialMate. We do not access, read, or store any of your TikTok video content, follower data, or private account information beyond what is described here.</li>
              <li>Instagram, Facebook and Threads data when you connect them through Meta's login: for Instagram, your Instagram professional account ID, username and profile picture link; for each Facebook Page you choose, the Page ID, name, category and picture link; for Threads, your Threads user ID, username and profile picture link; and an app-scoped Meta user ID used to honor Meta deletion requests. We store the access token Meta issues solely to publish the posts you schedule. We do not read your Instagram, Facebook or Threads messages, comments, replies, followers or insights.</li>
              <li>Email address submitted on the Gilgamesh's Guide waitlist (/gilgamesh), used solely to notify you when the guide is available. This list is separate from your SocialMate account and may be unsubscribed from at any time.</li>
            </ul>

            <p className="font-semibold text-gray-900 dark:text-gray-100 mb-2">2.2 Information Collected Automatically</p>
            <ul className="list-disc pl-5 space-y-1 mb-4">
              <li>OAuth access tokens and refresh tokens from social platforms you authorize</li>
              <li>Post engagement analytics (likes, comments, shares, impressions) fetched from connected platform APIs</li>
              <li>Feature usage data and interaction events (e.g., which tools you use, scheduling frequency)</li>
              <li>IP address and general geographic region (country/state) for security and fraud prevention</li>
              <li>Browser type and version, operating system, device type for compatibility and debugging</li>
              <li>Session identifiers and authentication tokens</li>
              <li>Error logs and diagnostic data when the Service encounters issues</li>
              <li>Our own visit counts: the page opened, the site you came from, your country, device type, browser and operating system, and how fast the page loaded. Your IP address and browser details are used to make a code that changes every day, so we can count people without knowing who they are. The address itself isn&apos;t kept with it, and these records are deleted after 90 days.</li>
              <li>Google Analytics (GA4) data: page views, the page or site you arrived from, device and browser type, approximate location, and a few product steps such as reaching the signup page</li>
              <li>Product usage events tied to your account, stored by us: steps like connecting a platform or scheduling a post, the platforms involved, and your device type. Never the text of your posts.</li>
            </ul>

            <p className="font-semibold text-gray-900 dark:text-gray-100 mb-2">2.3 Information from Third Parties</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Public profile information from social platforms you connect (name, username, avatar, follower count)</li>
              <li>Post performance metrics from connected platform APIs</li>
              <li>Billing and subscription status information from Stripe</li>
              <li>Twitch clip metadata (clip title, thumbnail URL, view count, duration, clip URL) fetched via the Twitch API using your connected OAuth token or via app-level credentials when you use the "Search Any Channel" feature to browse public channels</li>
              <li>For Clips Studio: YouTube video metadata (video title, thumbnail URL, publish date, video URL) fetched via public RSS feed for the channel URL you provide. No YouTube user account data is accessed for this feature.</li>
              <li>TikTok basic profile data (Open ID, display name, avatar URL) retrieved at connection time via the <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">user.info.basic</code> scope. No TikTok inbox, messages, follower lists, liked videos, or private account data is ever accessed.</li>
            </ul>
          </section>

          {/* ── 3. Legal Basis ── */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-3">3. Legal Basis for Processing (GDPR)</h2>
            <p>For users in the European Economic Area (EEA), United Kingdom, or Switzerland, we process your personal data on the following legal grounds:</p>
            <ul className="list-disc pl-5 space-y-2 mt-2">
              <li><span className="font-semibold">Contract Performance (Art. 6(1)(b) GDPR):</span> Processing necessary to provide the Service you signed up for — account management, scheduling posts, billing.</li>
              <li><span className="font-semibold">Legitimate Interests (Art. 6(1)(f) GDPR):</span> Security monitoring, fraud prevention, product improvement, analytics. We balance our interests against your rights and will not override them.</li>
              <li><span className="font-semibold">Legal Obligation (Art. 6(1)(c) GDPR):</span> Retaining billing records for tax and accounting compliance.</li>
              <li><span className="font-semibold">Consent (Art. 6(1)(a) GDPR):</span> Marketing communications (you can withdraw consent at any time).</li>
            </ul>
          </section>

          {/* ── 4. How We Use Your Data ── */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-3">4. How We Use Your Information</h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>To create, manage, and authenticate your account</li>
              <li>To publish and schedule posts to your connected social accounts on your behalf</li>
              <li>To process subscription payments and manage billing through Stripe</li>
              <li>To send transactional emails: account confirmations, team invitations, billing receipts, password resets</li>
              <li>To generate AI-powered content suggestions (your prompts and context are sent to Google Gemini API)</li>
              <li>To run the paid AI video features, only when you press their button: AI Video Editor sends the video you chose to Google Gemini API, and AI picks sends the sound of the clips you chose, never the picture. We do not keep a copy afterwards.</li>
              <li>Finding moments, captioning and making clips in the clip maker happen on your own device. Those videos are not sent to us unless you post them.</li>
              <li>Catch live reads the public Twitch chats you choose, straight from Twitch in your browser. The messages are not sent to us or kept. The channels you add and the moments it catches are saved in your browser. When it makes a clip, we ask Twitch to make it on your connected account, and we keep a record of when, and on which channel, to hold the daily limit.</li>
              <li>To display post analytics and scheduling calendars</li>
              <li>To enforce our Terms of Service and prevent abuse</li>
              <li>To detect and prevent fraud, security incidents, and unauthorized access</li>
              <li>To diagnose technical problems and improve the reliability of the Service</li>
              <li>To analyze aggregate usage patterns and improve the Service (using anonymized data)</li>
              <li>To comply with legal obligations, including responding to valid legal requests</li>
              <li>To power the Clips Studio feature: fetching your Twitch clips via your connected OAuth token and your YouTube videos via public RSS, and pre-filling the post composer when you click "Schedule" on a clip or video</li>
              <li>To publish scheduled TikTok posts: uploading your video file to TikTok's servers via the <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">video.upload</code> API and triggering publication via <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">video.publish</code> at the scheduled time you selected. TikTok data is used solely for this purpose and for no other feature.</li>
              <li>To publish the Instagram and Facebook Page posts you schedule: Instagram downloads the photo or video from the file link you attached and publishes it with your caption (<code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">instagram_content_publish</code>); Facebook publishes your text, photos or video to the Page you picked (<code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">pages_manage_posts</code>); Threads publishes your text, photos or video to your Threads profile (<code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">threads_content_publish</code>). Meta data is used solely for this purpose.</li>
              <li>To publish the YouTube videos you schedule: at the time you picked, SocialMate uploads the video file you attached to your connected YouTube channel, with the title you typed (or, if you typed none, the first line of your post), your post as its description, the visibility you chose for it (Public, Unlisted or Private) and your made-for-kids answer if you gave one (<code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">youtube.upload</code>). YouTube data is used solely for this purpose and to show which channel is connected.</li>
              <li>To send a 3-email onboarding sequence (welcome, day 2 tip, day 5 check-in) via Resend upon account creation. These are service-related communications and are sent regardless of marketing preferences.</li>
              <li>To send product update announcements and newsletters (only with your consent; unsubscribe at any time)</li>
              <li>To notify Gilgamesh's Guide waitlist subscribers when the guide becomes available (separate opt-in, separate list)</li>
            </ul>
            <p className="mt-3 font-semibold text-gray-900 dark:text-gray-100">We do not sell your personal data to third parties. We do not use your content or prompts to train our own AI models.</p>
          </section>

          {/* ── 5. Third-Party Services ── */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-3">5. Third-Party Services and Data Sharing</h2>
            <p className="mb-3">We share your data with the following service providers solely to the extent necessary to operate the Service. Each provider has their own privacy policy:</p>
            <ul className="list-disc pl-5 space-y-2">
              <li><span className="font-semibold">Supabase</span> — database hosting and authentication. Data stored on AWS infrastructure in the United States. <a href="https://supabase.com/privacy" target="_blank" rel="noopener noreferrer" className="underline">supabase.com/privacy</a></li>
              <li><span className="font-semibold">Stripe</span> — payment processing and subscription management. PCI DSS Level 1 certified. <a href="https://stripe.com/privacy" target="_blank" rel="noopener noreferrer" className="underline">stripe.com/privacy</a></li>
              <li><span className="font-semibold">Google Gemini API</span> — AI content generation. Your prompts, and any video or sound you send to the AI video features, are transmitted to Google for processing under its own terms. <a href="https://ai.google.dev/terms" target="_blank" rel="noopener noreferrer" className="underline">ai.google.dev/terms</a></li>
              <li><span className="font-semibold">Hugging Face and jsDelivr</span>: when you ask the clip maker for captions, your browser downloads the speech model and its code from them, so they see your IP address as any download does. Your video and its sound are not sent to them. <a href="https://huggingface.co/privacy" target="_blank" rel="noopener noreferrer" className="underline">huggingface.co/privacy</a>, <a href="https://www.jsdelivr.com/terms/privacy-policy-jsdelivr-net" target="_blank" rel="noopener noreferrer" className="underline">jsdelivr.com privacy policy</a></li>
              <li><span className="font-semibold">Resend</span> — transactional email delivery (account, billing, team invites). <a href="https://resend.com/privacy" target="_blank" rel="noopener noreferrer" className="underline">resend.com/privacy</a></li>
              <li><span className="font-semibold">Railway</span>: application hosting. <a href="https://railway.com/legal/privacy" target="_blank" rel="noopener noreferrer" className="underline">railway.com/legal/privacy</a></li>
              <li><span className="font-semibold">Cloudflare</span>: domain, delivery and protection for the site. Requests pass through it, so it sees your IP address. <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener noreferrer" className="underline">cloudflare.com/privacypolicy</a></li>
              <li><span className="font-semibold">Google</span>: Google Analytics 4, to measure site traffic and which steps people reach. <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="underline">policies.google.com/privacy</a></li>
              <li><span className="font-semibold">Inngest</span> — background job and scheduled task processing. <a href="https://inngest.com/privacy" target="_blank" rel="noopener noreferrer" className="underline">inngest.com/privacy</a></li>
              <li><span className="font-semibold">Twitch</span> — when you connect Twitch, we use your OAuth token to fetch your clips via the Twitch API and, when you turn on Catch live, to make clips on your account. While Catch live is on, your browser connects to Twitch chat, so Twitch sees your IP address. The "Search Any Channel" feature uses app-level credentials (not your account) to access public clip data from any channel you search. <a href="https://www.twitch.tv/p/legal/privacy-policy/" target="_blank" rel="noopener noreferrer" className="underline">twitch.tv privacy policy</a></li>
              <li>
                <span className="font-semibold">YouTube (Google)</span> — SocialMate uses YouTube API Services. By connecting YouTube to SocialMate you agree to be bound by the <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer" className="underline">YouTube Terms of Service</a>, and Google's handling of your data is described in the <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="underline">Google Privacy Policy</a>. When you connect YouTube for posting, we request only these scopes:
                <ul className="list-disc pl-5 mt-2 space-y-1">
                  <li><code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">youtube.readonly</code> — to read your channel ID, title and thumbnail, to show which channel is connected.</li>
                  <li><code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">youtube.upload</code> — to upload the videos you schedule to your channel.</li>
                </ul>
                <p className="mt-2">SocialMate&apos;s use and transfer of information received from Google APIs adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer" className="underline">Google API Services User Data Policy</a>, including the Limited Use requirements. We do not sell YouTube data, use it for advertising, or use it to train AI models, and no person at SocialMate reads it except to fix a problem you report. We do not transfer YouTube data to anyone else, other than the hosting providers listed in this section that store and process it for us (for example Supabase, which keeps it on AWS in the United States), and we use it with Google only to read your channel details and upload the videos you schedule. SocialMate reads the channel details again at least every 30 days to keep them current, and deletes them when Google reports that access was removed. Tokens and channel details are deleted when you disconnect YouTube on the Accounts page or delete your SocialMate account. Disconnecting also removes SocialMate&apos;s access in your Google Account, unless another SocialMate account is still connected to the same channel. Disconnecting only deletes what SocialMate stores: it doesn&apos;t change or delete anything on YouTube, so to delete a video, use YouTube. You can also revoke SocialMate&apos;s access at any time from your Google Account&apos;s security settings: <a href="https://security.google.com/settings/security/permissions" target="_blank" rel="noopener noreferrer" className="underline">security.google.com/settings/security/permissions</a>.</p>
                <p className="mt-2">Clips Studio is separate: it reads a channel&apos;s public RSS feed from the URL you provide and needs no YouTube sign-in.</p>
              </li>
              <li>
                <span className="font-semibold">TikTok</span> — SocialMate is registered on TikTok's developer platform under the developer application name <span className="font-semibold">"SocialMatehq"</span>. This developer app name refers to the SocialMate product at socialmate.studio. When you connect TikTok, we request the following scopes:
                <ul className="list-disc pl-5 mt-2 space-y-1">
                  <li><code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">user.info.basic</code> — to retrieve your TikTok Open ID (platform user identifier), display name, and avatar URL. This is used to identify your connected TikTok account within SocialMate.</li>
                  <li><code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">video.upload</code> — to upload video file data to TikTok's servers in preparation for publishing. The video data originates from files you upload to SocialMate for scheduling.</li>
                  <li><code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">video.publish</code> — to publish the uploaded video to your TikTok account at the time you scheduled, with the caption and settings you specified.</li>
                </ul>
                <p className="mt-2">We do not read, analyze, store, or share your TikTok video content, view counts, follower data, comments, inbox, or any account data beyond what is listed above. Your TikTok sign-in tokens are encrypted on disk and used only to post the videos you ask us to. When you disconnect TikTok or delete your SocialMate account, we delete them and ask TikTok to end our access, unless another SocialMate account is still connected to the same TikTok. You can also remove SocialMate in TikTok&apos;s own settings at any time. <a href="https://www.tiktok.com/legal/page/global/privacy-policy/en" target="_blank" rel="noopener noreferrer" className="underline">TikTok Privacy Policy</a></p>
              </li>
              <li>
                <span className="font-semibold">Meta (Instagram, Facebook and Threads)</span> — SocialMate is registered on Meta's developer platform as <span className="font-semibold">"SocialMate"</span>. When you connect, we request only these permissions:
                <ul className="list-disc pl-5 mt-2 space-y-1">
                  <li><code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">instagram_basic</code> — your Instagram professional account ID, username and profile picture, to show which account is connected.</li>
                  <li><code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">instagram_content_publish</code> — to publish the photos, carousels and Reels you schedule, with your caption.</li>
                  <li><code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">business_management</code> — required by Meta's Instagram login to see which Instagram account you chose to share with SocialMate. We do not change anything in your business portfolio.</li>
                  <li><code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">pages_show_list</code> — to list the Facebook Pages you manage so you can choose which to connect.</li>
                  <li><code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">pages_read_engagement</code> — required by Meta alongside posting, to read basic Page details such as its name and picture.</li>
                  <li><code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">pages_manage_posts</code> — to publish the posts you schedule to the Page you picked.</li>
                  <li><code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">threads_basic</code> — your Threads user ID, username and profile picture, to show which account is connected.</li>
                  <li><code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">threads_content_publish</code> — to publish the text, photos and videos you schedule to Threads.</li>
                </ul>
                <p className="mt-2">We do not read your messages, comments, replies, followers or insights, and we do not use Meta data for advertising. Tokens and account details are deleted when you disconnect, when you remove SocialMate in your Facebook, Instagram or Threads settings (Meta notifies us and deletion is automatic), or when you delete your SocialMate account. Instructions and request status: <a href="/meta/data-deletion" className="underline">socialmate.studio/meta/data-deletion</a>. <a href="https://www.facebook.com/privacy/policy/" target="_blank" rel="noopener noreferrer" className="underline">Meta Privacy Policy</a></p>
              </li>
              <li><span className="font-semibold">Connected Social Platforms</span> — data is shared with platforms you explicitly authorize for post scheduling: Bluesky, Discord, Mastodon, Telegram, X/Twitter, TikTok, LinkedIn, Instagram, Facebook Pages, Threads and YouTube. Each platform's own privacy policy governs their data use.</li>
            </ul>
            <p className="mt-3">We do not share your personal data with advertising networks, data brokers, or analytics companies beyond the analytics services described above. We may disclose your data if required by law, court order, or valid government request, or to protect the rights, property, or safety of Gilgamesh Enterprise LLC, our users, or the public.</p>
            <p className="mt-2">In the event of a business acquisition, merger, or sale of substantially all of our assets, your data may be transferred to the acquiring entity, subject to the same privacy protections. We will notify you via email or prominent in-app notice before such a transfer.</p>
          </section>

          {/* ── 6. Affiliate Program Data ── */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-3">6. Affiliate Program Data</h2>
            <p>If you participate in the SocialMate affiliate program, we collect and store additional data in order to administer the program and meet our legal obligations:</p>
            <ul className="list-disc pl-5 space-y-1 mt-2">
              <li><span className="font-semibold">Affiliate earnings and commission data</span> — referral counts, conversion events, commission amounts, and payout history</li>
              <li><span className="font-semibold">Tax documentation</span> — W-9 or equivalent forms required for IRS reporting. This data is stored securely and used solely for tax compliance purposes. It is never shared with other users or third parties except as required by law.</li>
              <li><span className="font-semibold">Stripe Connect account information</span> — partners who connect a Stripe account share it with us for payouts. We share only the data necessary to facilitate payment. Please review <a href="https://stripe.com/privacy" target="_blank" rel="noopener noreferrer" className="underline">stripe.com/privacy</a> for details on how Stripe handles this data.</li>
            </ul>
            <p className="mt-3">Affiliate data is retained for 7 years to comply with tax reporting requirements, even after you leave the program or close your account.</p>
          </section>

          {/* ── 7. SM-Give Data ── */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-3">7. SM-Give Data</h2>
            <p>When you make a voluntary in-app donation through the SM-Give program, we store the donation amount and a reference to the platform session or feature that initiated the donation. This data is used for SM-Give reporting and charitable allocation purposes. It is not shared with third parties beyond what is necessary to process the transaction via Stripe.</p>
          </section>

          {/* ── 8. Advertising and Data Sales ── */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-3">8. Advertising and Data Sales Policy</h2>
            <p>SocialMate never sells user data to advertisers. We never display third-party advertisements within the platform. We do not share personal data with listing applicants or approved listing partners in Studio Stax (/studio-stax) beyond what you explicitly choose to share. Approved listings are curated directory entries on a dedicated page and do not receive access to user data, usage patterns, or any other information collected by the Service.</p>
          </section>

          {/* ── 9. Data Storage & Security ── */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-3">9. Data Storage and Security</h2>
            <p>Your data is stored on Supabase's infrastructure, hosted on AWS in the United States. We implement the following security measures:</p>
            <ul className="list-disc pl-5 space-y-1 mt-2">
              <li>Row Level Security (RLS) on all database tables — users can only access their own data</li>
              <li>Everything in the database, sign-in tokens for connected platforms included, is encrypted on disk (AES-256, by Supabase)</li>
              <li>Passwords are hashed using bcrypt via Supabase Auth and are never stored in plain text</li>
              <li>All data in transit is encrypted via TLS 1.2 or higher</li>
              <li>Stripe handles all payment card data — we never receive or store card numbers</li>
              <li>Access to production systems is restricted to authorized personnel only</li>
            </ul>
            <p className="mt-3">Despite these measures, no method of internet transmission or electronic storage is 100% secure. We cannot guarantee absolute security. In the event of a data breach that affects your rights and freedoms, we will notify you and relevant authorities as required by applicable law within 72 hours of becoming aware of the breach.</p>
          </section>

          {/* ── 10. International Transfers ── */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-3">10. International Data Transfers</h2>
            <p>Our Service is operated from the United States. If you are accessing the Service from outside the United States, your personal data will be transferred to, processed, and stored in the United States.</p>
            <p className="mt-2">For EEA, UK, and Swiss users: When we transfer your personal data to the United States, we rely on Standard Contractual Clauses (SCCs) approved by the European Commission, and/or other applicable data transfer mechanisms, to ensure adequate protection of your data. By using the Service, you acknowledge that your data will be processed in the United States, where data protection laws may differ from those in your country.</p>
          </section>

          {/* ── 11. Data Retention ── */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-3">11. Data Retention</h2>
            <p>We retain your data for as long as your account is active or as needed to provide the Service. Specific retention periods:</p>
            <ul className="list-disc pl-5 space-y-1 mt-2">
              <li>Account data, posts, and content: retained while your account is active; deleted within 30 days of account deletion</li>
              <li>Connected platform OAuth tokens: deleted immediately upon platform disconnection or account deletion</li>
              <li>Billing and transaction records: retained for up to 7 years for tax and accounting compliance, even after account deletion</li>
              <li>Support communications: retained for 2 years</li>
              <li>Security logs and IP records: retained for 90 days</li>
              <li>Anonymized analytics data: may be retained indefinitely as it cannot identify you</li>
            </ul>
            <p className="mt-3">After the applicable retention period, data is securely deleted or anonymized.</p>
          </section>

          {/* ── 12. Your Rights ── */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-3">12. Your Privacy Rights</h2>
            <p className="mb-2">Depending on your location, you have the following rights regarding your personal data:</p>

            <p className="font-semibold text-gray-900 dark:text-gray-100 mb-1">All Users:</p>
            <ul className="list-disc pl-5 space-y-1 mb-4">
              <li><span className="font-semibold">Access:</span> Request a copy of the personal data we hold about you</li>
              <li><span className="font-semibold">Correction:</span> Request correction of inaccurate or incomplete data</li>
              <li><span className="font-semibold">Deletion:</span> Request deletion of your account and associated personal data (right to be forgotten)</li>
              <li><span className="font-semibold">Portability:</span> Request your data in a structured, machine-readable format</li>
              <li><span className="font-semibold">Opt-Out:</span> Unsubscribe from marketing emails at any time via the unsubscribe link</li>
            </ul>

            <p className="font-semibold text-gray-900 dark:text-gray-100 mb-1">EEA / UK / Switzerland (GDPR / UK GDPR):</p>
            <ul className="list-disc pl-5 space-y-1 mb-4">
              <li><span className="font-semibold">Restriction:</span> Request that we restrict processing of your data in certain circumstances</li>
              <li><span className="font-semibold">Objection:</span> Object to processing based on legitimate interests</li>
              <li><span className="font-semibold">Withdraw Consent:</span> Withdraw consent at any time where processing is based on consent</li>
              <li><span className="font-semibold">Lodge a Complaint:</span> File a complaint with your local supervisory authority (e.g., ICO in the UK, your national DPA in the EEA)</li>
            </ul>

            <p className="font-semibold text-gray-900 dark:text-gray-100 mb-1">California Residents (CCPA / CPRA):</p>
            <ul className="list-disc pl-5 space-y-1 mb-4">
              <li><span className="font-semibold">Know:</span> Right to know what personal information we collect, use, disclose, and sell</li>
              <li><span className="font-semibold">Delete:</span> Right to delete personal information we have collected from you</li>
              <li><span className="font-semibold">Correct:</span> Right to correct inaccurate personal information</li>
              <li><span className="font-semibold">Opt-Out of Sale:</span> We do not sell personal information. You do not need to opt out.</li>
              <li><span className="font-semibold">Non-Discrimination:</span> We will not discriminate against you for exercising your CCPA rights</li>
              <li>To submit a CCPA request, contact us at <a href={SUPPORT_MAILTO} className="font-semibold underline text-gray-900 dark:text-gray-100">{SUPPORT_EMAIL}</a> with "CCPA Request" in the subject line</li>
            </ul>

            <p className="mt-2">To exercise any of these rights, email <a href={SUPPORT_MAILTO} className="font-semibold underline text-gray-900 dark:text-gray-100">{SUPPORT_EMAIL}</a> with your request. We will respond within <span className="font-semibold">30 days</span>. We may need to verify your identity before processing certain requests. We will not charge a fee for reasonable requests.</p>
          </section>

          {/* ── 13. Account Deletion ── */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-3">13. Account Deletion and Data Removal</h2>
            <p>You can request deletion of your account and personal data at any time by:</p>
            <ul className="list-disc pl-5 space-y-1 mt-2">
              <li>Emailing <a href={SUPPORT_MAILTO} className="font-semibold underline text-gray-900 dark:text-gray-100">{SUPPORT_EMAIL}</a> with "Delete My Account" in the subject line, or</li>
              <li>Using the account deletion option in your account settings (if available)</li>
            </ul>
            <p className="mt-3">Upon receiving a valid deletion request, we will:</p>
            <ul className="list-disc pl-5 space-y-1 mt-2">
              <li>Immediately cancel any active subscription (no pro-rated refunds)</li>
              <li>Revoke all connected platform OAuth tokens</li>
              <li>Delete all posts, drafts, content, workspace data, and profile information within <span className="font-semibold">30 days</span></li>
              <li>Remove your email from all marketing lists immediately</li>
              <li>Retain billing records for up to 7 years as required by law</li>
            </ul>
            <p className="mt-3">Note: Deleted data cannot be recovered. Connected social platform posts that were already published will remain on those platforms and must be deleted directly on each platform.</p>
          </section>

          {/* ── 14. Cookies ── */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-3">14. Cookies and Tracking</h2>
            <p>SocialMate uses the following types of cookies:</p>
            <ul className="list-disc pl-5 space-y-2 mt-2">
              <li><span className="font-semibold">Essential / Authentication Cookies:</span> Required for you to log in and use the Service. Cannot be disabled. These include session tokens managed by Supabase Auth.</li>
              <li><span className="font-semibold">Preference Cookies:</span> Remember your settings like dark/light mode.</li>
              <li><span className="font-semibold">Our visit counts:</span> No cookie at all. We count visits on our own server and share them with no one. No cross-site tracking.</li>
              <li><span className="font-semibold">Analytics Cookies (Google Analytics):</span> GA4 sets first-party cookies (such as <code>_ga</code>) to count visits and tell new visitors from returning ones. We don&apos;t use them for advertising. Decline on the cookie banner stops it and removes them. In Europe it starts only if you press Accept. SocialMate works the same either way.</li>
            </ul>
            <p className="mt-3">We do <span className="font-semibold">not</span> use advertising cookies, Facebook Pixel or retargeting cookies, and we don&apos;t use analytics for advertising. Google Analytics is the only third-party analytics service we use.</p>
            <CookieChoice />
          </section>

          {/* ── 15. Children's Privacy ── */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-3">15. Children's Privacy</h2>
            <p>SocialMate is for adults. You must be 18 or older, or the age of majority where you live if that is higher, to create an account or use the Service. It is not directed at, designed for, or intended to be used by anyone under 18, and we do not knowingly collect personal information from anyone under 18.</p>
            <p className="mt-2">If you believe someone under 18 has given us personal information, please contact us immediately at <a href={SUPPORT_MAILTO} className="font-semibold underline text-gray-900 dark:text-gray-100">{SUPPORT_EMAIL}</a>. We will promptly delete such information.</p>
          </section>

          {/* ── 16. Do Not Track ── */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-3">16. Do Not Track</h2>
            <p>Some browsers transmit "Do Not Track" signals. Because there is no consistent industry standard for how to respond to these signals, SocialMate does not currently alter its data collection practices based on Do Not Track signals. Our use of analytics is limited to our own visit counts and Google Analytics, both described in Section 14.</p>
          </section>

          {/* ── 17. Changes ── */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-3">17. Changes to This Privacy Policy</h2>
            <p>We may update this Privacy Policy from time to time. When we make material changes, we will:</p>
            <ul className="list-disc pl-5 space-y-1 mt-2">
              <li>Update the "Last updated" date at the top of this page</li>
              <li>Send a notification email to all registered users at least 30 days before changes take effect</li>
              <li>Display a prominent in-app notice for material changes</li>
            </ul>
            <p className="mt-3">Your continued use of the Service after the effective date of an updated Privacy Policy constitutes your acceptance of the revised policy. If you do not agree with the changes, you must stop using the Service and may request account deletion.</p>
            <p className="mt-2">We encourage you to review this Privacy Policy periodically to stay informed about how we protect your data.</p>
          </section>

          {/* ── 18. Contact ── */}
          <section>
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-3">18. Contact Us</h2>
            <p>For any privacy-related questions, concerns, or requests, please contact us:</p>
            <div className="mt-3 p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
              <p className="font-semibold text-gray-900 dark:text-gray-100">Gilgamesh Enterprise LLC</p>
              <p>Privacy Team</p>
              <p>Email: <a href={SUPPORT_MAILTO} className="font-semibold underline text-gray-900 dark:text-gray-100">{SUPPORT_EMAIL}</a></p>
              <p>Website: <span className="font-semibold">socialmate.studio</span></p>
              <p className="mt-1 text-xs text-gray-400">Wyoming, United States</p>
            </div>
            <p className="mt-3">We commit to responding to all privacy inquiries within 30 days. For urgent data breach concerns or requests relating to children's data, please mark your email "URGENT".</p>
          </section>

        </div>

      </div>
      <PublicFooter />
    </div>
  )
}
