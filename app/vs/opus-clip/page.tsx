import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// OpusClip facts checked Nov 12, 2026 against opus.pro/pricing. Only what the
// page states directly is used here: prices, and that auto-posting starts on
// Starter (YouTube Shorts, TikTok, Instagram) with the scheduler on Pro.
// Re-check before changing a number.
export default function VsOpusClipPage() {
  return (
    <VsComparison
      competitor="OpusClip"
      checked="OpusClip facts checked against opus.pro/pricing on Nov 12, 2026."
      intro="OpusClip turns long videos into short clips with AI, auto-posts them from $15 a month and adds a scheduler on Pro at $29. SocialMate is a scheduler for every kind of post with a free clip maker built in."
      them={{
        title: 'AI clipping that can post the clips',
        points: [
          '✅ AI finds and cuts clips from long videos, with captions and reframing',
          '✅ Auto-posting from Starter ($15/month) to YouTube Shorts, TikTok and Instagram',
          '✅ A social scheduler on Pro ($29/month)',
          '✅ A free plan for clipping',
          '❌ No auto-posting on the free plan',
          '❌ Discord, Telegram and Mastodon not listed',
        ],
      }}
      us={{ title: 'A scheduler for every post, with a free clip maker', points: ['✅ Clip maker: finds moments by sound, captions them, no watermark, no upload', ...SM_POINTS] }}
      rows={[
        { feature: 'What it is for',             them: 'Turning long videos into clips',          us: 'Scheduling text, images and video, and making clips' },
        { feature: 'Posting on the free plan',   them: '❌',                                       us: `✅ ${SM.freePosts} posts a month` },
        { feature: 'Cheapest plan that posts',   them: '$15/mo Starter',                          us: '$0 Free' },
        { feature: 'Scheduler',                  them: '$29/mo Pro',                              us: 'Every plan' },
        { feature: 'Finding clips in a long video', them: '✅ AI that follows what is said',       us: '✅ Free, by sound; AI ranking and titles are a paid add-on' },
        { feature: 'Captions and vertical layout', them: '✅',                                     us: '✅ Free, made on your device' },
        { feature: 'YouTube Shorts',             them: '✅ Starter and up',                         us: '✅ Upload a vertical clip' },
        { feature: 'Text posts and announcements', them: 'Built for video clips',                 us: '✅' },
        { feature: 'Discord, Telegram, Mastodon', them: 'Not listed',                             us: '✅' },
        { feature: 'AI writing',                 them: 'AI captions for clips',                   us: `15+ AI writing tools; ${SM.freeCredits} credits/month free` },
      ]}
      theyWin={[
        'You want AI to pick clips by what is being said. SocialMate finds them by how the sound changes, which suits streams and lively talk more than a calm lecture.',
        'You post clips to Instagram Reels. SocialMate does not post there yet.',
        'You want the camera to follow a speaker by itself. In SocialMate you set the framing.',
        'You work from a phone or an older computer. SocialMate makes clips on your own device, so its speed is yours.',
      ]}
      weWin={[
        { title: 'Posting on the free plan', desc: `OpusClip's free plan clips but does not post. SocialMate's free plan schedules ${SM.freePosts} posts a month to TikTok, YouTube, LinkedIn, Bluesky, Mastodon, Discord and Telegram.` },
        { title: 'Every kind of post', desc: 'Announcements, threads, links and images, not only clips. Write once and send it to 8 platforms.' },
        { title: 'Clips at no cost', desc: 'The clip maker works without an account. Your recording is never uploaded, clips have no watermark, and there are no minutes to run out of.' },
      ]}
      faq={[
        { q: 'How much does OpusClip cost?', a: 'Its pricing page lists a free plan, Starter at $15 a month and Pro at $29 a month, plus Business on request. Auto-posting starts on Starter; the scheduler is on Pro.' },
        { q: 'Does SocialMate make clips?', a: 'Yes, since December 2026. Its free clip maker opens a long video in your browser, finds moments by sound, makes them vertical and adds word by word captions. It does not understand what is said the way an AI clipper does; an optional paid step has an AI rank the clips and write titles.' },
        { q: 'Can SocialMate post to YouTube Shorts or Instagram Reels?', a: `YouTube Shorts, yes: upload a vertical video of up to 3 minutes and YouTube treats it as a Short. Instagram Reels, not yet. SocialMate posts to ${SM.livePlatforms.join(', ')}.` },
      ]}
      closing={{ title: 'Clip it and schedule it in one place.', body: `${SM.freePosts} posts a month on 7 platforms, free. Pro is $${SM.proPrice} a month and adds X.` }}
    />
  )
}
