'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import Link from 'next/link'
import { GUIDE_SEEN_KEY } from '@/components/SidebarGuide'
import { placeTourCard, TOUR_CARD, TOUR_EDGE, type Box } from '@/lib/tour-card'

type TourStep = {
  id: string
  title: string
  description: string
  anchor?: string      // the element it points at; a step without one sits in the corner
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'compose',
    title: 'Schedule your first post',
    description: 'Write it once and send it to every account you\'ve connected, now or at a time you pick. Anything you saved during setup is in your Queue or Drafts.',
    anchor: 'tour-compose',
  },
  {
    id: 'ai-credits',
    title: 'Your AI credits',
    description: 'You get free credits every month, and 50 more for finishing setup. They pay for captions, hashtags, hooks, rewrites and more.',
    anchor: 'tour-ai-credits',
  },
  {
    id: 'ai-features',
    title: 'AI that helps you write',
    description: 'Write a caption, rewrite a post, find a hook, or score a post before it goes out. The AI tools are in the menu.',
  },
  {
    id: 'sidebar-customize',
    title: 'Make the sidebar yours',
    description: 'Press a section\'s name to fold it, or drag sections into your own order. Color themes and dark mode are at the bottom.',
    anchor: 'tour-sidebar-collapse',
  },
]

/** The element, if it can be seen. On a phone the sidebar waits off the side of the screen. */
function onScreen(id: string): HTMLElement | null {
  const el = document.getElementById(id)
  const at = el?.getBoundingClientRect()
  return el && at && at.width > 0 && at.right > 0 && at.left < window.innerWidth ? el : null
}

type Props = {
  userId: string
}

export default function DashboardTour({ userId }: Props) {
  const [steps, setSteps]     = useState<TourStep[]>([])
  const [stepIdx, setStepIdx] = useState(0)
  const [at, setAt]           = useState<Box | null>(null)
  const step = steps[stepIdx]

  useEffect(() => {
    try {
      // Fast check: localStorage (prevents flash before DB responds)
      if (localStorage.getItem(`tour_completed_${userId}`) === 'true') return
      // One guide at a time. The quick guide opens by itself the first time, and
      // this used to open right under it. It waits for the next visit instead.
      if (!localStorage.getItem(GUIDE_SEEN_KEY)) return
    } catch { return /* private mode: no tour, rather than one on every visit */ }

    let gone = false
    // Authoritative check: DB
    supabase
      .from('user_settings')
      .select('first_tour_completed')
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (gone) return
        if (error) { console.warn('[tour] could not read whether it was seen:', error.message); return }
        if (data?.first_tour_completed) {
          // Sync to localStorage so next load is instant
          localStorage.setItem(`tour_completed_${userId}`, 'true')
        } else {
          setSteps(TOUR_STEPS.filter(s => !s.anchor || onScreen(s.anchor)))
        }
      })
    return () => { gone = true }
  }, [userId])

  // Follows what it points at: the page scrolls, and so does the sidebar.
  const anchor = step?.anchor
  useEffect(() => {
    const el = anchor ? onScreen(anchor) : null
    el?.scrollIntoView({ block: 'center' })
    const measure = () => { const r = el?.getBoundingClientRect(); setAt(r ? { top: r.top, left: r.left, width: r.width, height: r.height } : null) }
    measure()
    window.addEventListener('scroll', measure, { passive: true, capture: true })
    window.addEventListener('resize', measure)
    return () => { window.removeEventListener('scroll', measure, { capture: true }); window.removeEventListener('resize', measure) }
  }, [anchor])

  const completeTour = async () => {
    setSteps([])
    // Save to localStorage immediately (fast, prevents re-show on reload)
    localStorage.setItem(`tour_completed_${userId}`, 'true')
    // Save to DB (authoritative, survives localStorage clear)
    const { error } = await supabase
      .from('user_settings')
      .update({ first_tour_completed: true })
      .eq('user_id', userId)
    if (error) console.warn('[tour] could not save that it was seen:', error.message)
  }

  if (!step) return null
  const isLast = stepIdx === steps.length - 1

  return (
    <>
      {/* Everything goes dark but what it points at: the ring's own shadow does it. */}
      {at ? (
        <div
          className="fixed z-50 rounded-xl pointer-events-none"
          style={{
            top:    at.top - 4,
            left:   at.left - 4,
            width:  at.width + 8,
            height: at.height + 8,
            boxShadow: '0 0 0 4px #22c55e, 0 0 0 9999px rgba(0,0,0,0.4)',
          }}
        />
      ) : <div className="fixed inset-0 z-40 bg-black/40 pointer-events-none" />}

      <div
        role="dialog"
        aria-labelledby="tour-title"
        className="fixed z-50 max-w-[calc(100vw-32px)] bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-700 p-5 pb-3"
        style={{ width: TOUR_CARD.width, ...(at ? placeTourCard(at, { width: window.innerWidth, height: window.innerHeight }) : { right: TOUR_EDGE, bottom: 100 }) }}
      >
        {/* Progress dots */}
        <div className="flex gap-1.5 mb-3">
          {steps.map((s, i) => (
            <div
              key={s.id}
              className={`h-1.5 rounded-full transition-all ${i === stepIdx ? 'w-5 bg-green-500' : 'w-1.5 bg-gray-200 dark:bg-gray-700'}`}
            />
          ))}
        </div>

        <h3 id="tour-title" className="font-extrabold text-base mb-1">{step.title}</h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed mb-2">{step.description}</p>

        <div className="flex items-center justify-between gap-2">
          <button
            onClick={completeTour}
            className="min-h-[44px] pr-3 text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors">
            Skip tour
          </button>

          {isLast ? (
            <Link
              href="/queue"
              onClick={completeTour}
              className="min-h-[44px] inline-flex items-center px-4 bg-green-600 hover:bg-green-700 text-white text-xs font-bold rounded-xl transition-all">
              Go to queue →
            </Link>
          ) : (
            <button
              onClick={() => setStepIdx(i => i + 1)}
              className="min-h-[44px] px-4 bg-black dark:bg-white text-white dark:text-black text-xs font-bold rounded-xl hover:opacity-80 transition-all">
              Next ({stepIdx + 1}/{steps.length})
            </button>
          )}
        </div>
      </div>
    </>
  )
}
