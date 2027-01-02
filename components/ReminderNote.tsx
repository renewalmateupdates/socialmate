'use client'
import { useSyncExternalStore } from 'react'
import Link from 'next/link'
import { Bell } from 'lucide-react'
import PlatformIcon from '@/components/landing/PlatformIcon'
import { usePushNotifications } from '@/hooks/usePushNotifications'

const never = () => () => {}
/** A phone can ping from the browser on Android. On an iPhone only from the home screen. */
type Device = 'iphone-browser' | 'phone' | 'computer'
const device = (): Device => {
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua)
  if (ios && !window.matchMedia('(display-mode: standalone)').matches) return 'iphone-browser'
  return ios || /Android/.test(ua) ? 'phone' : 'computer'
}

/** The Instagram reminder's own row in Compose, and how its ping reaches them (lib/reminder.ts). */
export default function ReminderNote({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  const where = useSyncExternalStore<Device>(never, device, () => 'computer')
  const push = usePushNotifications()
  return (
    <div className="mt-3">
      <button type="button" aria-pressed={on} onClick={onToggle}
        className={`flex items-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl text-xs font-bold transition-all border ${on
          ? 'bg-black text-white border-black'
          : 'bg-white dark:bg-gray-900 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-gray-700 hover:border-gray-400'}`}>
        <PlatformIcon name="instagram" size={14} />Instagram reminder
      </button>
      {on && (
        <div className="mt-2 text-xs text-gray-600 dark:text-gray-300 leading-relaxed space-y-2">
          <p>At its time we ping you with the caption and picture ready, and you post it in Instagram yourself. It doesn&apos;t post by itself.</p>
          {where === 'iphone-browser' ? (
            <p><Bell size={12} className="inline mr-1 align-[-1px]" />To get the ping on this iPhone, add SocialMate to your home screen (Share, then Add to Home Screen) and open it from there. Until then we email you.</p>
          ) : where === 'computer' ? (
            <p><Bell size={12} className="inline mr-1 align-[-1px]" />To get the ping on your phone, open SocialMate there and turn on push under <Link href="/settings?tab=Notifications" className="font-bold underline underline-offset-2">Settings, Notifications</Link>. Until then we email you.</p>
          ) : push.permission === 'denied' ? (
            <p><Bell size={12} className="inline mr-1 align-[-1px]" />Notifications are blocked for SocialMate on this phone, so we email you. You can allow them in your browser&apos;s site settings.</p>
          ) : push.isSubscribed ? (
            <p><Bell size={12} className="inline mr-1 align-[-1px]" />Notifications are on for this phone.</p>
          ) : push.isSupported && (
            <p>
              <button type="button" onClick={push.subscribe} disabled={push.isLoading} className="inline-flex items-center gap-1.5 min-h-[44px] px-3 border border-gray-300 dark:border-gray-600 rounded-xl font-bold"><Bell size={13} />{push.isLoading ? 'Turning on...' : 'Turn on phone notifications'}</button>
              <span className="block mt-1">Without them we email you instead.</span>
            </p>
          )}
          {push.error && <p role="alert" className="font-semibold text-red-600 dark:text-red-400">{push.error}</p>}
        </div>
      )}
    </div>
  )
}
