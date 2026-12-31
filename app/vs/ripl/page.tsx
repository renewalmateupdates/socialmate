import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Ripl facts read on ripl.com/features-and-price, Dec 31, 2026. Re-check before changing a number.
export default function VsRiplPage() {
  return (
    <VsComparison
      competitor="Ripl"
      checked="Ripl facts checked against ripl.com on Dec 31, 2026."
      intro="Ripl gives small businesses templates for quick videos and posts. SocialMate schedules posts and has a free plan."
      them={{ title: 'Templates for small businesses', points: [
        '✅ Ready-made templates, stock photos, video and music',
        '✅ Turns still photos into short videos',
        '✅ Team and several businesses on Premium',
        '❌ Scheduling is on Premium, $19.99 a month',
        '❌ A 7-day trial, with no free plan on its price page',
      ] }}
      us={{ title: 'Scheduling, free', points: SM_POINTS }}
      rows={[
        { feature: 'Cheapest plan', them: 'Base $12.99/mo, without scheduling', us: '$0, with scheduling' },
        { feature: 'With scheduling', them: 'Premium $19.99/mo', us: `$0, or $${SM.proPrice}/mo with X` },
        { feature: 'AI captions', them: 'Premium', us: `✅ Free, ${SM.freeCredits} credits a month` },
        { feature: 'Team', them: 'Premium', us: `${SM.freeSeats} seats free, ${SM.proSeats} on Pro` },
        { feature: 'Design templates and stock media', them: '✅', us: '❌' },
        { feature: 'Clip maker with captions', them: 'Not listed', us: '✅ Free' },
        { feature: 'Discord, Telegram, Bluesky, Mastodon', them: 'Not listed', us: '✅ Free' },
      ]}
      theyWin={[
        'You want designed templates and stock photos ready to go.',
        'You turn photos of your business into short videos.',
      ]}
      weWin={[
        { title: 'You mainly need scheduling', desc: `It is on our free plan, with ${SM.freePosts} posts a month.` },
        { title: 'You already have your own video', desc: 'Cut clips, add captions, and post to TikTok and YouTube Shorts.' },
        { title: 'You use open networks', desc: 'Bluesky, Mastodon, Discord and Telegram are all on the free plan.' },
      ]}
      faq={[
        { q: 'How much does Ripl cost?', a: 'Base is $12.99 a month and Premium is $19.99. Scheduling, teammates and AI captions are listed under Premium.' },
        { q: 'Does Ripl have a free plan?', a: 'Its price page lists a 7-day free trial and no free plan.' },
        { q: 'Does SocialMate have design templates?', a: 'No. It schedules, writes captions and edits video. Ripl is the better pick for templates.' },
      ]}
      closing={{ title: 'Just need to schedule?', body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
