import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// postoplan.app timed out (Cloudflare 522) on every try on Dec 30 and 31, 2026, so nothing here is quoted
// from it. If it comes back, read its price and networks before adding them.
export default function VsPostoplanPage() {
  return (
    <VsComparison
      competitor="Postoplan"
      checked="We couldn't open postoplan.app on Dec 31, 2026, so we don't quote its price."
      intro="Postoplan is a social media scheduler whose site was offline when we checked. If you used it and need somewhere to post from, here is what SocialMate does."
      them={{ title: 'Offline when we checked', points: [
        '✅ Known as a scheduler with post ideas',
        '❌ Its site timed out on every try',
      ] }}
      us={{ title: 'Running, with a free plan', points: SM_POINTS }}
      rows={[
        { feature: 'Site on Dec 31, 2026', them: 'Timed out', us: '✅ Up' },
        { feature: 'Price', them: 'We could not check it', us: `Free, or $${SM.proPrice}/mo Pro` },
        { feature: 'Bulk scheduling', them: 'We could not check it', us: '✅ Free' },
        { feature: 'Instagram and Facebook', them: 'We could not check it', us: '❌' },
      ]}
      theyWin={[
        'You already pay for it, it opens for you, and it does what you need.',
      ]}
      weWin={[
        { title: 'You need something that opens today', desc: 'Sign up free, connect an account and schedule a post. No card.' },
        { title: 'You have posts ready', desc: 'Upload several at once with bulk scheduling, on the free plan.' },
      ]}
      faq={[
        { q: 'Is Postoplan down?', a: 'Its site timed out when we checked on December 31, 2026. It may be back, so try postoplan.app yourself.' },
        { q: 'Can I move my scheduled posts to SocialMate?', a: 'There is no direct import. If you have your posts in a file or a document, bulk scheduling lets you add several at once.' },
        { q: 'Does SocialMate post to Instagram?', a: 'No, not yet. If you need Instagram, pick another tool.' },
      ]}
      closing={{ title: 'Need a scheduler today?', body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
