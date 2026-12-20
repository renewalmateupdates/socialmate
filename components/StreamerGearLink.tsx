import Tomo from '@/components/Tomo'
import { streamerGearUrl } from '@/lib/shop/merch-shop'

// A quiet link to the streamer gear in the Gilgamesh shop (PR 1000). Merch
// profit funds SM-Give; the link carries UTM tags for Shopify's reports.
export default function StreamerGearLink({ from, className = '' }: { from: 'obs' | 'dock' | 'live_alerts'; className?: string }) {
  return (
    <a href={streamerGearUrl(from)} target="_blank" rel="noopener"
      className={`flex items-center gap-3 rounded-xl border border-white/10 hover:border-amber-400/60 px-3 py-2.5 transition-all ${className}`}>
      <Tomo name="desk-celebrating" size={36} />
      <span className="min-w-0">
        <span className="block text-sm font-bold">Tomo merch</span>
        <span className="block text-xs text-gray-400">Tomo desk mats, mugs, tees, stickers and posters for your setup.</span>
      </span>
    </a>
  )
}
