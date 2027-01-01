'use client'
import { SUPPORT_MAILTO } from '@/lib/contact'
import { useEffect, useState, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '@/lib/supabase'
import { hasVerifiedFactor, needsSecondFactor } from '@/lib/mfa'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { useWorkspace, PLAN_CONFIG, isOwnWorkspace, type Workspace } from '@/contexts/WorkspaceContext'
import ThemeToggle from '@/components/ThemeToggle'
import ComposeShortcut from '@/components/ComposeShortcut'
import NotificationBell from '@/components/NotificationBell'
import { useUnreadNotifications } from '@/hooks/useUnreadNotifications'
import { fetchJsonShared } from '@/lib/shared-fetch'
import { X_BOOSTER_HREF } from '@/lib/x-posting'
import UpgradeNudge from '@/components/UpgradeNudge'
import PlanNotice, { type PlanProblem } from '@/components/PlanNotice'
import { useI18n } from '@/contexts/I18nContext'
import { SUPPORTED_LOCALES } from '@/lib/i18n'
import { track } from '@/lib/analytics'
import SidebarCustomizer from '@/components/SidebarCustomizer'
import SidebarGuide, { CUSTOMIZE_EVENT, GUIDE_OPEN_EVENT } from '@/components/SidebarGuide'
import { SCHEDULE_TAB_KEY } from '@/components/ScheduleTabs'
import { HelpCircle, LayoutGrid, Plus, SlidersHorizontal } from 'lucide-react'
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Activity, AlertTriangle, BarChart3, Bell, Bot, Building2, Calendar, CalendarClock, CalendarDays, CalendarRange, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Circle, CircleCheck, Clapperboard, CreditCard, Crop, Crown, Dna, FileText, Flame, FlaskConical, FolderOpen, Gamepad2, Gem, Gift, GripVertical, Handshake, Hash, Heart, Home, Images, Inbox, LayoutDashboard, Link2, ListOrdered, LogOut, Mail, Map, Megaphone, MapPin, Menu, MessageCircle, MessagesSquare, Music2, Package, PenLine, Plug, Puzzle, Quote, Radar, Radio, Recycle, Rocket, Rss, Satellite, Scissors, Search, Send, Settings, Sparkles, Target, Telescope, Timer, Trophy, Users, Wallet, Wand2, X as CloseIcon, Zap } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

// "Alex's workspace" for a personal workspace shared with you; a shared client
// workspace keeps its own name, with the owner after it.
function sharedWorkspaceLabel(ws: Workspace): string {
  const owner = ws.owner_label || 'Team'
  if (ws.is_personal) return owner.includes('@') ? `${owner} (team)` : `${owner}'s workspace`
  return `${ws.client_name || ws.name} · ${owner}`
}

const COLLAPSED_KEY         = 'sidebar_collapsed_sections'
const ORDER_KEY             = 'sidebar_section_order'
const STATS_VIS_KEY         = 'sidebar_stats_visible'
const DESKTOP_COLLAPSED_KEY = 'sidebar_desktop_collapsed'

// The sidebar starts short (Joshua, Nov 13 2026: "my biggest fear is
// overwhelming people"). These show until someone customizes it; every other
// tool sits under "More tools", one click away. The chosen list is saved per
// browser, and new tools added later land in More tools rather than growing
// everyone's sidebar unasked.
const SHOWN_KEY       = 'sidebar_shown_items'
const ITEMS_EVENT     = 'sidebar-items-change'
const ESSENTIAL_HREFS = ['/dashboard', '/compose', '/calendar', '/drafts', '/tiktok/studio', '/accounts', '/notifications', '/settings']

function getStoredShown(): Set<string> {
  if (typeof window === 'undefined') return new Set(ESSENTIAL_HREFS)
  try {
    const stored = JSON.parse(localStorage.getItem(SHOWN_KEY) || 'null')
    if (Array.isArray(stored)) return new Set(stored.filter((x): x is string => typeof x === 'string'))
  } catch {}
  return new Set(ESSENTIAL_HREFS)
}

function saveShown(next: Set<string>) {
  try {
    localStorage.setItem(SHOWN_KEY, JSON.stringify(Array.from(next)))
    window.dispatchEvent(new CustomEvent(ITEMS_EVENT))
  } catch {}
}

/** The app area a path belongs to, for feature_opened (lib/analytics.ts). */
function featureOf(pathname: string): string | null {
  const first = pathname.split('/').filter(Boolean)[0]
  if (!first || first === 'admin') return null
  return first.slice(0, 40)
}

function getStoredCollapsed(): Record<string, boolean> {
  if (typeof window === 'undefined') return {}
  try { return JSON.parse(localStorage.getItem(COLLAPSED_KEY) || '{}') } catch { return {} }
}

function getStoredOrder(defaultOrder: string[]): string[] {
  if (typeof window === 'undefined') return defaultOrder
  try {
    const stored = JSON.parse(localStorage.getItem(ORDER_KEY) || '[]') as string[]
    // Only use stored order if it has the same sections (handles new sections being added)
    if (stored.length === defaultOrder.length && defaultOrder.every(s => stored.includes(s))) {
      return stored
    }
  } catch {}
  return defaultOrder
}

const STRIPE_PRO_PRICE_ID    = 'price_1U3jSI7OMwDowUuUm0oMEpiT'
const STRIPE_AGENCY_PRICE_ID = 'price_1U3jSJ7OMwDowUuUjK3igDLr'

/* Lucide marks keyed by href. Keyed by href rather than label because two
   entries are both labelled "Schedules". */
const NAV_ICONS: Record<string, LucideIcon> = {
  '/bulk-scheduler': CalendarRange,
  '/campaigns': Megaphone,
  '/live-alerts': Radio,
  '/calendar': CalendarDays,
  '/clips': Clapperboard,
  '/compose': PenLine,
  '/create': Wand2,
  '/dashboard': LayoutDashboard,
  '/drafts': FolderOpen,
  '/hashtag-collections': Hash,
  '/tools/image-resizer': Crop,
  '/tools/quote-card': Quote,
  '/link-in-bio': Link2,
  '/links': Scissors,
  '/media': Images,
  '/queue': ListOrdered,
  '/templates': FileText,
  '/tiktok/studio': Music2,
  '/ab-tests': FlaskConical,
  '/analytics': BarChart3,
  '/best-times': Timer,
  '/analytics/dna': Dna,
  '/streak': Flame,
  '/achievements': Trophy,
  '/challenge': Target,
  '/zenith': Gem,
  '/agents': Bot,
  '/community': MessagesSquare,
  '/ai-features': Sparkles,
  '/competitor-tracking': Telescope,
  '/content-gap': Puzzle,
  '/monetize/hub': Wallet,
  '/hermes/dashboard': Send,
  '/inbox': Inbox,
  '/partners': Handshake,
  '/affiliate': Gift,
  '/roadmap': Map,
  '/sm-pulse': Radar,
  '/sm-radar': Satellite,
  '/soma/dashboard': Zap,
  '/accounts': Plug,
  '/activity': Activity,
  '/approvals': CircleCheck,
  '/accounts/destinations': MapPin,
  'https://discord.gg/2se6FGrbRU': MessageCircle,
  '/discord': Gamepad2,
  '/evergreen': Recycle,
  '/rss-import': Rss,
  '/schedules': CalendarClock,
  '/team': Users,
  '/notifications': Bell,
  '/story': Heart,
  '/search': Search,
  '/settings': Settings,
  '/workspaces': Building2,
}

const NAV_BASE = [
  {
    section: 'Content',
    items: [
      // The everyday five first, then the rest A to Z. Calendar and Queue are
      // one item, Schedule, with Calendar and List tabs (components/ScheduleTabs).
      { label: 'Dashboard',      href: '/dashboard'      },
      { label: 'Compose',        href: '/compose'        },
      { label: 'Schedule',       href: '/calendar'       },
      { label: 'Drafts',         href: '/drafts'         },
      { label: 'Video Studio',  href: '/tiktok/studio'  },
      { label: 'Bulk Scheduler', href: '/bulk-scheduler' },
      { label: 'Campaigns',      href: '/campaigns'      },
      { label: 'Clips',          href: '/clips'          },
      { label: 'Creator Studio', href: '/create'         },
      { label: 'Go-Live Alerts', href: '/live-alerts'    },
      { label: 'Hashtags',       href: '/hashtag-collections' },
      // The two image tools are the free public pages, open to signed-out
      // visitors too; signed in, they sit under More tools like any new item.
      { label: 'Image Resizer',  href: '/tools/image-resizer' },
      { label: 'SIGIL',          href: '/link-in-bio'    },
      { label: 'Link Shortener', href: '/links'          },
      { label: 'Media Library',  href: '/media'          },
      { label: 'Quote Cards',    href: '/tools/quote-card' },
      { label: 'Templates',      href: '/templates'      },
    ],
  },
  {
    section: 'Insights',
    items: [
      { label: 'A/B Tests',   href: '/ab-tests'     },
      { label: 'Analytics',   href: '/analytics'    },
      { label: 'Best Times',  href: '/best-times'   },
      { label: 'Content DNA', href: '/analytics/dna' },
      { label: 'Streak',      href: '/streak'       },
    ],
  },
  {
    section: 'Grow',
    items: [
      { label: 'Achievements',  href: '/achievements'        },
      { label: 'Challenge',     href: '/challenge'           },
      { label: 'ZENITH',        href: '/zenith'              },
      { label: 'Agents',       href: '/agents'              },
      { label: 'HESTIA',         href: '/community'           },
      { label: 'AI Features',  href: '/ai-features'         },
      { label: 'Competitors',  href: '/competitor-tracking' },
      { label: 'Content Gaps', href: '/content-gap'         },
      { label: 'Creator Hub',  href: '/monetize/hub'        },
      { label: 'HERMES',       href: '/hermes/dashboard'    },
      { label: 'Inbox',        href: '/inbox'               },
      { label: 'Partners',     href: '/partners'            },
      { label: 'Referrals',    href: '/affiliate'           },
      { label: 'Roadmap',      href: '/roadmap'             },
      { label: 'SM-Pulse',     href: '/sm-pulse'            },
      { label: 'SM-Radar',     href: '/sm-radar'            },
      { label: 'SOMA',         href: '/soma/dashboard'      },
    ],
  },
  {
    section: 'Manage',
    items: [
      { label: 'Accounts',     href: '/accounts'              },
      { label: 'Activity',     href: '/activity'              },
      { label: 'Approvals',    href: '/approvals'             },
      { label: 'Destinations', href: '/accounts/destinations' },
      { label: 'Discord Hub',  href: '/discord'               },
      { label: 'Evergreen',    href: '/evergreen'             },
      { label: 'RSS Import',   href: '/rss-import'            },
      { label: 'Schedules',    href: '/schedules'             },
      { label: 'Team',         href: '/team'                  },
    ],
  },
  {
    section: 'Account',
    items: [
      { label: 'Notifications', href: '/notifications'         },
      { label: 'Our Story',     href: '/story', newTab: true   },
      { label: 'Search',        href: '/search'                },
      { label: 'Settings',      href: '/settings'              },
    ],
  },
]

// ── Sortable section header ───────────────────────────────────────────────────
function SortableSectionHeader({
  section, label, isCollapsed, onToggle, showBorder,
}: {
  section: string
  label?: string
  isCollapsed: boolean
  onToggle: () => void
  showBorder: boolean
}) {
  const {
    attributes, listeners, setNodeRef, transform, transition, isDragging,
  } = useSortable({ id: section })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    borderTop: showBorder ? '1px solid var(--sidebar-border)' : 'none',
  }

  return (
    <div ref={setNodeRef} style={style}>
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-3 py-2 mt-1 rounded-lg transition-all hover:opacity-70 group"
      >
        {/* Drag handle — only visible on hover */}
        <span
          {...attributes}
          {...listeners}
          className="mr-1.5 cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-40 hover:!opacity-80 transition-opacity text-xs select-none flex-shrink-0"
          style={{ color: 'var(--sidebar-faint)', touchAction: 'none' }}
          onClick={e => e.stopPropagation()}
          title="Drag to reorder"
        ><GripVertical className="w-3.5 h-3.5" strokeWidth={2} /></span>
        <span className="text-xs font-extrabold uppercase tracking-widest flex-1 text-left"
          style={{ color: 'var(--sidebar-faint)' }}>
          {label ?? section}
        </span>
        <span className="text-xs" style={{ color: 'var(--sidebar-faint)' }}>
          {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} /> : <ChevronDown className="w-3.5 h-3.5" strokeWidth={2} />}
        </span>
      </button>
    </div>
  )
}

const PLAN_BADGE: Record<string, { label: string; color: string }> = {
  free:   { label: 'Free',   color: 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'         },
  pro:    { label: 'Pro',    color: 'bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-400'       },
  agency: { label: 'Agency', color: 'bg-purple-100 text-purple-600 dark:bg-purple-900/40 dark:text-purple-400' },
}

function SidebarContent({
  onNavClick,
  desktopCollapsed,
  onToggleDesktop,
}: {
  onNavClick?: () => void
  desktopCollapsed?: boolean
  onToggleDesktop?: () => void
}) {
  const [user, setUser]                         = useState<any>(null)
  const [wsOpen, setWsOpen]                     = useState(false)
  const [showUpgradeNudge, setShowUpgradeNudge] = useState(false)
  const [checkoutLoading, setCheckoutLoading]   = useState(false)
  const [planNotice, setPlanNotice]             = useState<PlanProblem | null>(null)
  const [collapsed, setCollapsed]               = useState<Record<string, boolean>>({})
  const [sectionOrder, setSectionOrder]         = useState<string[]>(NAV_BASE.map(g => g.section))
  const [statsVisible, setStatsVisible]         = useState(true)
  const [scheduledCount, setScheduledCount]     = useState(0)
  const [pendingApprovalCount, setPendingApprovalCount] = useState(0)
  const unreadNotifs                            = useUnreadNotifications()
  const [xQuota, setXQuota]                     = useState<{ used: number; limit: number; boosterBalance: number } | null>(null)
  const [somaCredits, setSomaCredits]           = useState<{ monthly: number; remaining: number } | null>(null)
  const pathname = usePathname()
  const router   = useRouter()
  const { t, locale, setLocale } = useI18n()
  const [langOpen, setLangOpen] = useState(false)
  const [shown, setShown]               = useState<Set<string>>(() => new Set(ESSENTIAL_HREFS))
  const [customizing, setCustomizing]   = useState(false)
  const [scheduleHref, setScheduleHref] = useState('/calendar')
  // Two copies of this component exist (mobile drawer, desktop rail); only the
  // one on screen should open the customizer when the guide asks for it.
  const isMobileInstance = !!onNavClick

  useEffect(() => {
    setShown(getStoredShown())
    try {
      const tab = localStorage.getItem(SCHEDULE_TAB_KEY)
      if (tab === '/queue' || tab === '/calendar') setScheduleHref(tab)
    } catch {}
    const sync = () => setShown(getStoredShown())
    const openCustomizer = () => {
      const wide = window.matchMedia('(min-width: 768px)').matches
      if (wide !== isMobileInstance) setCustomizing(true)
    }
    window.addEventListener(ITEMS_EVENT, sync)
    window.addEventListener(CUSTOMIZE_EVENT, openCustomizer)
    return () => {
      window.removeEventListener(ITEMS_EVENT, sync)
      window.removeEventListener(CUSTOMIZE_EVENT, openCustomizer)
    }
  }, [isMobileInstance])

  const setItemShown = useCallback((href: string, on: boolean) => {
    setShown(prev => {
      const next = new Set(prev)
      if (on) next.add(href)
      else next.delete(href)
      saveShown(next)
      return next
    })
  }, [])

  const SECTION_LABELS: Record<string, string> = {
    Content:     t('app_sidebar.section_content'),
    Insights:    t('app_sidebar.section_insights'),
    Grow:        t('app_sidebar.section_grow'),
    Manage:      t('app_sidebar.section_manage'),
    Account:     t('app_sidebar.section_account'),
  }

  const NAV_LABEL: Record<string, string> = {
    'HESTIA':         'HESTIA',
    'Challenge':      'Challenge',
    'ZENITH':         'ZENITH',
    'Bulk Scheduler': t('app_sidebar.nav_bulk_scheduler'),
    'Calendar':       t('app_sidebar.nav_calendar'),
    'Schedule':       t('app_sidebar.nav_schedule'),
    'Campaigns':      'Campaigns',
    'Go-Live Alerts': 'Go-Live Alerts',
    'Clips':          t('app_sidebar.nav_clips'),
    'Compose':        t('app_sidebar.nav_compose'),
    'Creator Studio': t('app_sidebar.nav_creator_studio'),
    'Dashboard':      t('app_sidebar.nav_dashboard'),
    'Drafts':         t('app_sidebar.nav_drafts'),
    'Hashtags':       t('app_sidebar.nav_hashtags'),
    'Image Resizer':  t('app_sidebar.nav_image_resizer'),
    'Quote Cards':    t('app_sidebar.nav_quote_cards'),
    // Plain name in the sidebar; the page itself is still SIGIL.
    'SIGIL':          t('app_sidebar.nav_link_in_bio'),
    'Link Shortener': t('app_sidebar.nav_link_shortener'),
    'Media Library':  t('app_sidebar.nav_media_library'),
    'Queue':          t('app_sidebar.nav_queue'),
    'Schedules':      t('app_sidebar.nav_schedules'),
    'Templates':      t('app_sidebar.nav_templates'),
    'Video Studio':  t('app_sidebar.nav_tiktok_studio'),
    'A/B Tests':      t('app_sidebar.nav_ab_tests'),
    'Analytics':      t('app_sidebar.nav_analytics'),
    'Best Times':     t('app_sidebar.nav_best_times'),
    'Content DNA':    t('app_sidebar.nav_content_dna'),
    'Streak':         t('app_sidebar.nav_streak'),
    'Agents':         t('app_sidebar.nav_agents'),
    'AI Features':    t('app_sidebar.nav_ai_features'),
    'Competitors':    t('app_sidebar.nav_competitors'),
    'Content Gaps':   t('app_sidebar.nav_content_gaps'),
    'Creator Hub':    t('app_sidebar.nav_creator_hub'),
    'HERMES':         'HERMES',
    'Inbox':          t('app_sidebar.nav_inbox'),
    'Partners':       t('app_sidebar.nav_partners'),
    'Referrals':      t('app_sidebar.nav_referrals'),
    'Roadmap':        t('app_sidebar.nav_roadmap'),
    'SM-Pulse':       'SM-Pulse',
    'SM-Radar':       'SM-Radar',
    'SOMA':           'SOMA',
    'Accounts':       t('app_sidebar.nav_accounts'),
    'Activity':       t('app_sidebar.nav_activity'),
    'Approvals':      t('app_sidebar.nav_approvals'),
    'Destinations':   t('app_sidebar.nav_destinations'),
    'Discord Hub':    t('app_sidebar.nav_discord_hub'),
    'Evergreen':      t('app_sidebar.nav_evergreen'),
    'RSS Import':     t('app_sidebar.nav_rss_import'),
    'Team':           t('app_sidebar.nav_team'),
    'Workspaces':     t('app_sidebar.nav_workspaces'),
    'Notifications':  t('app_sidebar.nav_notifications'),
    'Our Story':      t('app_sidebar.nav_our_story'),
    'Search':         t('app_sidebar.nav_search'),
    'Settings':       t('app_sidebar.nav_settings'),
  }

  // Brand names keep their name and gain a plain word beside it, so someone
  // new can tell what SOMA or HERMES is without opening it (Nov 13, 2026).
  const NAV_SUBTITLE: Record<string, string> = {
    'SOMA':     t('app_sidebar.sub_soma'),
    'HERMES':   t('app_sidebar.sub_hermes'),
    'HESTIA':   t('app_sidebar.sub_hestia'),
    'ZENITH':   t('app_sidebar.sub_zenith'),
    'SM-Pulse': t('app_sidebar.sub_pulse'),
    'SM-Radar': t('app_sidebar.sub_radar'),
  }
  const fullLabel = (label: string) => {
    const name = NAV_LABEL[label] ?? label
    return NAV_SUBTITLE[label] ? `${name} · ${NAV_SUBTITLE[label]}` : name
  }
  const subtitleOf = (label: string) =>
    NAV_SUBTITLE[label]
      ? <span className="text-[10px] font-medium truncate" style={{ color: 'var(--sidebar-faint)' }}>{NAV_SUBTITLE[label]}</span>
      : null

  const isIconOnly = !!desktopCollapsed

  useEffect(() => {
    setCollapsed(getStoredCollapsed())
    setSectionOrder(getStoredOrder(NAV_BASE.map(g => g.section)))
    try {
      const stored = localStorage.getItem(STATS_VIS_KEY)
      if (stored !== null) setStatsVisible(stored !== 'false')
    } catch {}

    // Listen for storage events from other tabs (e.g. settings page toggling sidebar stats)
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STATS_VIS_KEY) {
        setStatsVisible(e.newValue !== 'false')
      }
    }
    // Custom event for same-tab sync (settings page fires this after writing localStorage)
    const handleCustom = () => {
      try {
        const stored = localStorage.getItem(STATS_VIS_KEY)
        if (stored !== null) setStatsVisible(stored !== 'false')
      } catch {}
    }
    window.addEventListener('storage', handleStorage)
    window.addEventListener('sidebar-stats-toggle', handleCustom)
    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener('sidebar-stats-toggle', handleCustom)
    }
  }, [])

  const toggleStats = useCallback(() => {
    setStatsVisible(prev => {
      const next = !prev
      try {
        localStorage.setItem(STATS_VIS_KEY, String(next))
        window.dispatchEvent(new CustomEvent('sidebar-stats-toggle'))
      } catch {}
      return next
    })
  }, [])

  const toggleSection = useCallback((section: string) => {
    setCollapsed(prev => {
      const next = { ...prev, [section]: !prev[section] }
      try { localStorage.setItem(COLLAPSED_KEY, JSON.stringify(next)) } catch {}
      return next
    })
  }, [])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  )

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    setSectionOrder(prev => {
      const oldIndex = prev.indexOf(active.id as string)
      const newIndex = prev.indexOf(over.id as string)
      const next = arrayMove(prev, oldIndex, newIndex)
      try { localStorage.setItem(ORDER_KEY, JSON.stringify(next)) } catch {}
      return next
    })
  }, [])

  const {
    workspaces, activeWorkspace, setActiveWorkspace,
    plan, credits, creditsTotal, monthlyCredits, earnedCredits, paidCredits, seatsUsed, seatsTotal, loading,
  } = useWorkspace()

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      setUser(data.user)
      // Two-factor on and the code not entered: /login asks for it. proxy.ts
      // does this for the pages it guards; this covers the app screens outside
      // that list (lib/mfa.ts).
      if (!hasVerifiedFactor(data.user)) return
      const { data: { session } } = await supabase.auth.getSession()
      if (needsSecondFactor(data.user, session?.access_token)) {
        const here = window.location.pathname + window.location.search
        window.location.replace(`/login?redirect=${encodeURIComponent(here)}`)
      }
    })
  }, [])

  // Scheduled post count badge on Queue link
  useEffect(() => {
    let uid: string | null = null

    const fetchCount = async (userId: string) => {
      const now = new Date().toISOString()
      const { count } = await supabase
        .from('posts')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('status', 'scheduled')
        .gt('scheduled_at', now)
      setScheduledCount(count ?? 0)
    }

    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) return
      uid = data.user.id
      fetchCount(uid)
    })

    // A bulk import inserts many rows at once, so it recounts once per burst.
    let burst: ReturnType<typeof setTimeout> | undefined
    const recount = () => {
      clearTimeout(burst)
      burst = setTimeout(() => { if (uid) fetchCount(uid) }, 1000)
    }
    const channel = supabase
      .channel('sidebar-scheduled')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'posts' }, recount)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'posts' }, recount)
      .subscribe()

    return () => {
      clearTimeout(burst)
      supabase.removeChannel(channel)
    }
  }, [])

  // The three fetches below run in both copies of the sidebar and again on
  // every page change (each page renders its own sidebar), so they share one
  // request through fetchJsonShared for as long as the answer is fresh enough.
  // The unread badge comes from useUnreadNotifications above, shared with the
  // bell. lib/shared-fetch.ts has the Nov 19, 2026 numbers.

  // X/Twitter monthly quota
  useEffect(() => {
    fetchJsonShared<{ used: number; limit: number; boosterBalance?: number }>('/api/accounts/twitter/quota', 5 * 60_000)
      .then(d => { if (d && typeof d.used === 'number') setXQuota({ used: d.used, limit: d.limit, boosterBalance: d.boosterBalance ?? 0 }) })
  }, [])

  // SOMA credits — only shown if user has a monthly allocation
  useEffect(() => {
    fetchJsonShared<{ monthly: number; remaining: number }>('/api/soma/credits', 5 * 60_000)
      .then(d => {
        if (d && typeof d.monthly === 'number' && d.monthly > 0) {
          setSomaCredits({ monthly: d.monthly, remaining: d.remaining })
        }
      })
  }, [])

  // Pending approval count badge for Approvals nav link
  useEffect(() => {
    fetchJsonShared<{ count: number }>('/api/posts/pending-approvals', 60_000)
      .then(d => { if (d && typeof d.count === 'number') setPendingApprovalCount(d.count) })
  }, [])

  const handleSignOut = async () => {
    if (!window.confirm('Sign out of SocialMate?')) return
    await supabase.auth.signOut()
    router.push('/')
  }

  const handleCheckout = async (priceId: string) => {
    setCheckoutLoading(true); setPlanNotice(null)
    try {
      const res  = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ priceId }),
      })
      const data = await res.json()
      if (data.url) window.location.href = data.url
      else if (data.error === 'Unauthorized') router.push('/login')
      else setPlanNotice({ ...data, error: data.error || 'Checkout did not open. Please try again.' })
    } catch {
      setPlanNotice({ error: 'Network error. Please try again.' })
    } finally {
      setCheckoutLoading(false)
    }
  }

  // Own workspaces vs ones shared through /team. The shared list was folded
  // into these two: the owner's personal workspace never showed (only the
  // first personal one did, which is the member's own), and their client
  // workspaces only showed if the MEMBER paid. So a free-plan editor had no
  // way to open the workspace they were invited to.
  const ownWorkspaces     = workspaces.filter(isOwnWorkspace)
  const sharedWorkspaces  = workspaces.filter(w => !isOwnWorkspace(w))
  const clientWorkspaces  = ownWorkspaces.filter(w => !w.is_personal)
  const personalWorkspace = ownWorkspaces.find(w => w.is_personal)
  const wsLimit           = PLAN_CONFIG[plan]?.clientWorkspaces ?? 0
  const atWsLimit         = clientWorkspaces.length >= wsLimit

  const NAV_ENRICHED = NAV_BASE.map(group => {
    if (group.section === 'Manage' && (plan === 'agency' || plan === 'pro')) {
      const hasWs = group.items.find(i => i.href === '/workspaces')
      if (!hasWs) {
        return {
          ...group,
          items: [
            { label: 'Workspaces', href: '/workspaces' },
            ...group.items,
          ],
        }
      }
    }
    return group
  })

  // Apply user-defined section order
  const NAV = sectionOrder
    .map(s => NAV_ENRICHED.find(g => g.section === s))
    .filter(Boolean) as typeof NAV_ENRICHED

  const badge         = PLAN_BADGE[plan] || PLAN_BADGE.free
  const monthlyLimit  = PLAN_CONFIG[plan]?.credits ?? 50
  const totalCredits  = credits  // already sum of all pools from context
  const creditsBar    = monthlyLimit > 0 ? Math.max(0, Math.min((monthlyCredits / monthlyLimit) * 100, 100)) : 0
  // Credit bar color — red/yellow/accent based on monthly remaining
  const creditBarColor = monthlyCredits < 10 ? '#f87171' : monthlyCredits < 20 ? '#facc15' : 'var(--accent, #22c55e)'
  const seatsBar      = seatsTotal > 0 ? Math.min(100, (seatsUsed / seatsTotal) * 100) : 0

  const xBar = xQuota ? Math.min(100, (xQuota.used / xQuota.limit) * 100) : 0
  const xBarColor = xQuota && xQuota.used >= xQuota.limit ? '#f87171' : xQuota && xQuota.used / xQuota.limit > 0.8 ? '#facc15' : 'var(--accent, #22c55e)'
  const xResetLabel = (() => {
    const d = new Date()
    d.setMonth(d.getMonth() + 1, 1)
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  })()

  const ADMIN_EMAIL   = 'socialmatehq@gmail.com'
  const isAdminUser   = user?.email === ADMIN_EMAIL

  const isActive = (href: string) => {
    const base = href.split('?')[0]
    // Schedule covers both of its tabs.
    if (base === '/calendar' || base === '/queue') return pathname === '/calendar' || pathname === '/queue'
    return pathname === base || pathname === href
  }

  // Where an item links: Schedule reopens the tab used last; the admin's
  // Partners link goes straight to the admin portal.
  const linkHref = (item: { href: string }) =>
    item.href === '/calendar' ? scheduleHref : isAdminUser && item.href === '/partners' ? '/admin' : item.href

  const NAV_SHOWN = NAV.map(g => ({ ...g, items: g.items.filter(i => shown.has(i.href)) })).filter(g => g.items.length > 0)
  const NAV_MORE  = NAV.map(g => ({ ...g, items: g.items.filter(i => !shown.has(i.href)) })).filter(g => g.items.length > 0)
  const moreCount     = NAV_MORE.reduce((n, g) => n + g.items.length, 0)
  const moreHasActive = NAV_MORE.some(g => g.items.some(i => isActive(linkHref(i))))
  const moreOpen      = !!collapsed.__more || moreHasActive

  const showEverything = () => {
    const all = new Set(NAV.flatMap(g => g.items.map(i => i.href)))
    setShown(all)
    saveShown(all)
  }
  const backToShortList = () => {
    try { localStorage.removeItem(SHOWN_KEY) } catch {}
    setShown(new Set(ESSENTIAL_HREFS))
    try { window.dispatchEvent(new CustomEvent(ITEMS_EVENT)) } catch {}
  }

  const languageMenu = (placement: 'down' | 'up') => (
    <div className="relative">
      <button
        onClick={() => setLangOpen(p => !p)}
        className="flex items-center justify-center w-7 h-7 rounded-lg text-sm transition-all hover:opacity-70"
        style={{ background: 'var(--sidebar-active)', color: 'var(--sidebar-muted)' }}
        title="Change language"
        aria-label="Change language"
      >
        {SUPPORTED_LOCALES.find(l => l.code === locale)?.flag ?? '🌐'}
      </button>
      {langOpen && (
        <div
          className={`absolute right-0 w-36 rounded-xl overflow-hidden shadow-xl z-50 ${placement === 'up' ? 'bottom-full mb-1' : 'top-full mt-1'}`}
          style={{ background: 'var(--surface)', border: '1px solid var(--sidebar-border)' }}
        >
          {SUPPORTED_LOCALES.map(loc => (
            <button
              key={loc.code}
              onClick={() => { setLocale(loc.code); setLangOpen(false) }}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs transition-all hover:opacity-70 text-left"
              style={{
                color: loc.code === locale ? 'var(--sidebar-fg)' : 'var(--sidebar-muted)',
                fontWeight: loc.code === locale ? '700' : '400',
                background: loc.code === locale ? 'var(--sidebar-active)' : 'transparent',
              }}
            >
              <span>{loc.flag}</span>
              <span>{loc.label}</span>
              {loc.code === locale && <Check size={13} strokeWidth={2.5} className="ml-auto" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )

  return (
    <div
      className={`sm-sidebar flex flex-col h-full overflow-x-hidden transition-all duration-200 ${isIconOnly ? 'w-14' : 'w-56'}`}
      style={{ backgroundColor: 'var(--sidebar-bg)', borderRight: '1px solid var(--sidebar-border)', color: 'var(--sidebar-fg)' }}
    >

      {/* HEADER */}
      <div className={`flex-shrink-0 ${isIconOnly ? 'px-2 py-3' : 'p-4'}`} style={{ borderBottom: '1px solid var(--sidebar-border)' }}>

        {/* Logo + brand row */}
        <div className={`flex ${isIconOnly ? 'flex-col items-center gap-1' : 'items-center justify-between mb-3 gap-2'}`}>
          <div className={`flex items-center ${isIconOnly ? 'justify-center' : 'gap-2 min-w-0 flex-1'}`}>
            <div className="w-7 h-7 flex-shrink-0 rounded-lg flex items-center justify-center text-sm font-bold"
              style={{ background: 'var(--sidebar-fg)', color: 'var(--sidebar-bg)' }}>S</div>
            {!isIconOnly && (
              // Beta sits under the name: beside it, the bell and the arrow left
              // no room and the badge was cut in half.
              <span className="flex flex-col items-start gap-0.5 min-w-0">
                <span className="font-bold text-sm leading-none tracking-tight whitespace-nowrap" style={{ color: 'var(--sidebar-fg)' }}>SocialMate</span>
                {/* "SocialMate Studio" on one line runs under the bell. */}
                <span className="flex items-center gap-1.5">
                  <span className="font-bold text-sm leading-none tracking-tight" style={{ color: 'var(--sidebar-fg)' }}>Studio</span>
                  <span className="text-[9px] leading-none font-semibold bg-pink-500 text-white px-1.5 py-0.5 rounded-full">Beta</span>
                </span>
              </span>
            )}
          </div>

          {!isIconOnly && (
            <div className="flex items-center gap-1 flex-shrink-0">
              {/* Header holds the bell and the collapse arrow only. Language
                  moved to the bottom by Sign out, the plan badge into the
                  workspace button (Nov 13, 2026: "the top looks weird"). */}
              <NotificationBell onNavigate={onNavClick} />
              {onToggleDesktop && (
                <button
                  onClick={onToggleDesktop}
                  className="hidden md:flex items-center justify-center w-7 h-7 rounded-lg transition-all hover:opacity-70"
                  style={{ color: 'var(--sidebar-faint)' }}
                  title="Collapse sidebar"
                  aria-label="Collapse sidebar"
                >
                  <ChevronLeft className="w-4 h-4" strokeWidth={2} />
                </button>
              )}
            </div>
          )}

          {isIconOnly && (
            <div className="flex flex-col items-center gap-1">
              <NotificationBell />
              <button
                onClick={() => setLangOpen(p => !p)}
                className="flex items-center justify-center w-8 h-8 rounded-lg text-sm transition-all hover:opacity-70"
                style={{ background: 'var(--sidebar-active)' }}
                title="Change language"
              >
                {SUPPORTED_LOCALES.find(l => l.code === locale)?.flag ?? '🌐'}
              </button>
              {langOpen && (
                <div
                  className="absolute left-14 top-4 w-36 rounded-xl overflow-hidden shadow-xl z-50"
                  style={{ background: 'var(--surface)', border: '1px solid var(--sidebar-border)' }}
                >
                  {SUPPORTED_LOCALES.map(loc => (
                    <button
                      key={loc.code}
                      onClick={() => { setLocale(loc.code); setLangOpen(false) }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs transition-all hover:opacity-70 text-left"
                      style={{
                        color: loc.code === locale ? 'var(--sidebar-fg)' : 'var(--sidebar-muted)',
                        fontWeight: loc.code === locale ? '700' : '400',
                        background: loc.code === locale ? 'var(--sidebar-active)' : 'transparent',
                      }}
                    >
                      <span>{loc.flag}</span>
                      <span>{loc.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Desktop collapse toggle — desktop only */}
        {onToggleDesktop && isIconOnly && (
          <button
            onClick={onToggleDesktop}
            className="hidden md:flex items-center justify-center rounded-lg transition-all hover:opacity-70 w-10 h-8 mx-auto mt-1"
            style={{
              background: 'var(--sidebar-active)',
              color: 'var(--sidebar-faint)',
              border: '1px solid var(--sidebar-border)',
            }}
            title={isIconOnly ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={isIconOnly ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isIconOnly ? <ChevronRight className="w-4 h-4" strokeWidth={2} /> : <ChevronLeft className="w-4 h-4" strokeWidth={2} />}
          </button>
        )}

        {/* WORKSPACE SWITCHER — hidden in icon-only mode */}
        {!isIconOnly && (
          <div className="relative mt-3">
            <button
              onClick={() => { setWsOpen(p => !p); setShowUpgradeNudge(false) }}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all"
              style={{ background: 'var(--sidebar-active)', border: '1px solid var(--sidebar-border)', color: 'var(--sidebar-muted)' }}>
              <div className="flex items-center gap-2 min-w-0">
                {activeWorkspace?.is_personal
                  ? <Home className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} />
                  : <Building2 className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} />}
                <span className="truncate">
                  {activeWorkspace && !isOwnWorkspace(activeWorkspace)
                    ? sharedWorkspaceLabel(activeWorkspace)
                    : activeWorkspace?.name || 'My Workspace'}
                </span>
              </div>
              <span className="flex items-center gap-1.5 flex-shrink-0 ml-1" style={{ color: 'var(--sidebar-faint)' }}>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap"
                  style={{ background: 'var(--sidebar-border)', color: 'var(--sidebar-muted)' }}>
                  {badge.label}
                </span>
                {wsOpen ? <ChevronUp className="w-3.5 h-3.5" strokeWidth={2} /> : <ChevronDown className="w-3.5 h-3.5" strokeWidth={2} />}
              </span>
            </button>

            {wsOpen && (
              <div className="absolute top-full left-0 right-0 mt-1 rounded-xl shadow-lg z-50 overflow-hidden"
                style={{ background: 'var(--sidebar-active)', border: '1px solid var(--sidebar-border)' }}>
                {personalWorkspace && (
                  <button
                    onClick={() => { setActiveWorkspace(personalWorkspace); setWsOpen(false) }}
                    className="w-full flex items-center gap-2 px-3 py-2.5 text-xs font-semibold text-left transition-all hover:opacity-80"
                    style={{
                      background: activeWorkspace?.id === personalWorkspace.id ? 'var(--sidebar-border)' : 'transparent',
                      color: activeWorkspace?.id === personalWorkspace.id ? 'var(--sidebar-fg)' : 'var(--sidebar-muted)',
                    }}>
                    <Home className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={1.75} />
                    <span className="truncate">My Workspace</span>
                    {activeWorkspace?.id === personalWorkspace.id && <Check size={13} strokeWidth={2.5} className="ml-auto" style={{ color: 'var(--sidebar-fg)' }} />}
                  </button>
                )}

                {sharedWorkspaces.length > 0 && (
                  <>
                    <div className="px-3 py-1.5 text-xs font-bold uppercase tracking-widest" style={{ borderTop: '1px solid var(--sidebar-border)', color: 'var(--sidebar-faint)' }}>
                      Shared with you
                    </div>
                    {sharedWorkspaces.map(ws => (
                      <button key={ws.id}
                        onClick={() => { setActiveWorkspace(ws); setWsOpen(false) }}
                        className="w-full flex items-center gap-2 px-3 py-2.5 text-xs font-semibold text-left transition-all hover:opacity-80"
                        style={{
                          background: activeWorkspace?.id === ws.id ? 'var(--sidebar-border)' : 'transparent',
                          color: activeWorkspace?.id === ws.id ? 'var(--sidebar-fg)' : 'var(--sidebar-muted)',
                        }}>
                        <Users className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={1.75} />
                        <span className="truncate">{sharedWorkspaceLabel(ws)}</span>
                        {activeWorkspace?.id === ws.id && <Check size={13} strokeWidth={2.5} className="ml-auto" style={{ color: 'var(--sidebar-fg)' }} />}
                      </button>
                    ))}
                  </>
                )}

                {(plan === 'pro' || plan === 'agency') && clientWorkspaces.length > 0 && (
                  <>
                    <div className="px-3 py-1.5 text-xs font-bold uppercase tracking-widest" style={{ borderTop: '1px solid var(--sidebar-border)', color: 'var(--sidebar-faint)' }}>
                      Clients
                    </div>
                    {clientWorkspaces.map((ws: any) => (
                      <button key={ws.id}
                        onClick={() => { setActiveWorkspace(ws); setWsOpen(false) }}
                        className="w-full flex items-center gap-2 px-3 py-2.5 text-xs font-semibold text-left transition-all hover:opacity-80"
                        style={{
                          background: activeWorkspace?.id === ws.id ? 'var(--sidebar-border)' : 'transparent',
                          color: activeWorkspace?.id === ws.id ? 'var(--sidebar-fg)' : 'var(--sidebar-muted)',
                        }}>
                        <Building2 className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={1.75} />
                        <span className="truncate">{ws.client_name || ws.name}</span>
                        {activeWorkspace?.id === ws.id && <Check size={13} strokeWidth={2.5} className="ml-auto" style={{ color: 'var(--sidebar-fg)' }} />}
                      </button>
                    ))}
                  </>
                )}

                {plan === 'pro' && !atWsLimit && (
                  <Link href="/workspaces/new" onClick={() => setWsOpen(false)}
                    className="w-full flex items-center gap-2 px-3 py-2.5 text-xs font-semibold transition-all hover:opacity-80"
                    style={{ borderTop: '1px solid var(--border)', color: 'var(--text-faint)', display: 'flex' }}>
                    <span>+</span> Add client workspace
                  </Link>
                )}
                {plan === 'pro' && atWsLimit && (
                  <Link href="/settings?tab=Plan" onClick={() => setWsOpen(false)}
                    className="w-full flex items-center gap-2 px-3 py-2.5 text-xs font-semibold text-blue-500 hover:opacity-80 transition-all"
                    style={{ borderTop: '1px solid var(--border)', display: 'flex' }}>
                    <Zap className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={1.75} /> Upgrade for more workspaces
                  </Link>
                )}
                {plan === 'agency' && !atWsLimit && (
                  <Link href="/workspaces/new" onClick={() => setWsOpen(false)}
                    className="w-full flex items-center gap-2 px-3 py-2.5 text-xs font-semibold transition-all hover:opacity-80"
                    style={{ borderTop: '1px solid var(--border)', color: 'var(--text-faint)', display: 'flex' }}>
                    <span>+</span> Add client workspace
                  </Link>
                )}
                {plan === 'agency' && atWsLimit && (
                  <a href={SUPPORT_MAILTO} onClick={() => setWsOpen(false)}
                    className="w-full flex items-center gap-2 px-3 py-2.5 text-xs font-semibold text-purple-500 hover:opacity-80 transition-all"
                    style={{ borderTop: '1px solid var(--border)', display: 'flex' }}>
                    <Mail className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={1.75} /> Contact us for more
                  </a>
                )}
                {plan === 'free' && (
                  <>
                    <button
                      onClick={() => setShowUpgradeNudge(p => !p)}
                      className="w-full flex items-center gap-2 px-3 py-2.5 text-xs font-semibold text-purple-500 hover:opacity-80 transition-all"
                      style={{ borderTop: '1px solid var(--border)' }}>
                      <Building2 className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={1.75} />
                      <span>Client workspaces</span>
                      <span className="ml-auto text-purple-300 text-xs">Pro+</span>
                    </button>
                    {showUpgradeNudge && (
                      <div className="px-3 py-3 bg-purple-50 dark:bg-purple-900/20" style={{ borderTop: '1px solid var(--border)' }}>
                        <p className="text-xs text-purple-700 dark:text-purple-300 font-semibold mb-1">Client workspaces</p>
                        <p className="text-xs text-purple-500 dark:text-purple-400 mb-2 leading-relaxed">
                          1 client workspace on Pro. Up to 5 on Agency.
                        </p>
                        <button
                          onClick={() => { setWsOpen(false); handleCheckout(STRIPE_PRO_PRICE_ID) }}
                          disabled={checkoutLoading}
                          className="w-full text-center bg-black dark:bg-white text-white dark:text-black text-xs font-bold px-3 py-1.5 rounded-lg hover:opacity-80 transition-all disabled:opacity-60">
                          {checkoutLoading ? 'Loading...' : 'Upgrade to Pro →'}
                        </button>
                      </div>
                    )}
                  </>
                )}
                {plan === 'pro' && (
                  <button
                    onClick={() => { setWsOpen(false); router.push('/settings/plan') }}
                    className="w-full flex items-center gap-1.5 text-left px-3 py-2 text-xs font-semibold text-purple-400 hover:text-purple-300 transition-colors"
                    style={{ borderTop: '1px solid var(--border)' }}>
                    <Rocket className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={1.75} /> Upgrade to Agency — $29/mo
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* NAV */}
      {/* min-h: the stats and theme boxes below don't shrink, so on a short
          laptop screen they left the menu no height at all. The whole sidebar
          scrolls instead. */}
      <nav className={`flex-1 ${isIconOnly ? 'p-1' : 'p-3 min-h-[20rem]'} space-y-0.5 overflow-y-auto`}>
        {isIconOnly ? (
          /* Icon-only mode: flat list of all nav icons with native title tooltips */
          <div className="space-y-0.5">
            {NAV_SHOWN.flatMap(group => group.items).map(item => {
              const href   = linkHref(item)
              const active = isActive(href)
              return (
                <Link
                  key={item.label}
                  href={href}
                  onClick={onNavClick}
                  {...((item as any).newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  title={fullLabel(item.label)}
                  className="flex items-center justify-center w-10 h-10 mx-auto rounded-lg text-base transition-all"
                  style={{
                    background: active ? 'var(--sidebar-active)' : 'transparent',
                    color:      active ? 'var(--sidebar-fg)' : 'var(--sidebar-muted)',
                    outline:    active ? '2px solid var(--sidebar-accent)' : 'none',
                    outlineOffset: active ? '1px' : undefined,
                  }}
                >
                  {(() => { const Icon = NAV_ICONS[item.href] ?? Circle
                    return <Icon className="w-[18px] h-[18px]" strokeWidth={1.75} /> })()}
                </Link>
              )
            })}
            {moreCount > 0 && (
              <button
                onClick={() => { onToggleDesktop?.(); if (!collapsed.__more) toggleSection('__more') }}
                title={`More tools (${moreCount})`}
                aria-label="More tools"
                className="flex items-center justify-center w-10 h-10 mx-auto rounded-lg transition-all hover:opacity-70"
                style={{ color: 'var(--sidebar-muted)' }}
              >
                <LayoutGrid className="w-[18px] h-[18px]" strokeWidth={1.75} />
              </button>
            )}
          </div>
        ) : (
          <>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={NAV_SHOWN.map(g => g.section)} strategy={verticalListSortingStrategy}>
              {NAV_SHOWN.map((group, gi) => {
                const isCollapsed = !!collapsed[group.section]
                return (
                  <div key={group.section}>
                    <SortableSectionHeader
                      section={group.section}
                      label={SECTION_LABELS[group.section]}
                      isCollapsed={isCollapsed}
                      onToggle={() => toggleSection(group.section)}
                      showBorder={gi > 0}
                    />
                    {!isCollapsed && group.items.map(item => {
                      const href   = linkHref(item)
                      const active = isActive(href)
                      return (
                        <Link key={item.label} href={href}
                          onClick={onNavClick}
                          {...((item as any).newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all"
                          style={{
                            background:  active ? 'var(--sidebar-active)' : 'transparent',
                            color:       active ? 'var(--sidebar-fg)' : 'var(--sidebar-muted)',
                            fontWeight:  active ? '700' : '500',
                            borderLeft:  active ? '3px solid var(--sidebar-accent)' : '3px solid transparent',
                            paddingLeft: active ? '10px' : '12px',
                          }}>
                          {(() => { const Icon = NAV_ICONS[item.href] ?? Circle
                            return <Icon className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} /> })()}
                          <span className="flex-1 min-w-0 flex items-center gap-1.5">
                            {NAV_LABEL[item.label] ?? item.label}
                            {subtitleOf(item.label)}
                            {isAdminUser && item.href === '/partners' && <Crown className="w-3 h-3 flex-shrink-0" strokeWidth={2} />}
                          </span>
                          {item.href === '/ai-features' && !loading && (
                            <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full ${
                              credits < 10 ? 'bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-400' :
                              credits < 20 ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-400' :
                              'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'
                            }`}>{credits}</span>
                          )}
                          {item.href === '/calendar' && scheduledCount > 0 && (
                            <span className="text-xs font-bold px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-400">
                              {scheduledCount}
                            </span>
                          )}
                          {item.href === '/approvals' && pendingApprovalCount > 0 && (
                            <span className="text-xs font-bold px-1.5 py-0.5 rounded-full bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-400">
                              {pendingApprovalCount}
                            </span>
                          )}
                          {item.href === '/notifications' && unreadNotifs > 0 && (
                            <span className="text-xs font-bold px-1.5 py-0.5 rounded-full bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-400">
                              {unreadNotifs > 99 ? '99+' : unreadNotifs}
                            </span>
                          )}
                        </Link>
                      )
                    })}
                  </div>
                )
              })}
            </SortableContext>
          </DndContext>

          {/* MORE TOOLS: everything not in the sidebar, one click away */}
          <div className="pt-2 mt-2" style={{ borderTop: '1px solid var(--sidebar-border)' }}>
            {moreCount > 0 && (
              <button
                onClick={() => toggleSection('__more')}
                aria-expanded={moreOpen}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all hover:opacity-80"
                style={{ color: 'var(--sidebar-muted)' }}
              >
                <LayoutGrid className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} />
                <span className="flex-1 text-left">{t('app_sidebar.more_tools')}</span>
                <span className="text-[10px] font-bold" style={{ color: 'var(--sidebar-faint)' }}>{moreCount}</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${moreOpen ? 'rotate-180' : ''}`} strokeWidth={2} />
              </button>
            )}
            {moreCount > 0 && moreOpen && (
              <div className="pb-1">
                {NAV_MORE.map(group => (
                  <div key={group.section}>
                    <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-widest" style={{ color: 'var(--sidebar-faint)' }}>
                      {SECTION_LABELS[group.section] ?? group.section}
                    </div>
                    {group.items.map(item => {
                      const href   = linkHref(item)
                      const active = isActive(href)
                      const Icon   = NAV_ICONS[item.href] ?? Circle
                      const label  = NAV_LABEL[item.label] ?? item.label
                      return (
                        <div key={item.href} className="flex items-center group/more">
                          <Link href={href}
                            onClick={onNavClick}
                            {...((item as any).newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                            className="flex-1 min-w-0 flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs transition-all"
                            style={{
                              background: active ? 'var(--sidebar-active)' : 'transparent',
                              color:      active ? 'var(--sidebar-fg)' : 'var(--sidebar-muted)',
                              fontWeight: active ? '700' : '500',
                            }}>
                            <Icon className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} />
                            <span className="truncate">{label}</span>
                            {subtitleOf(item.label)}
                          </Link>
                          <button
                            onClick={() => setItemShown(item.href, true)}
                            title={`Add ${label} to your sidebar`}
                            aria-label={`Add ${label} to your sidebar`}
                            className="w-7 h-7 flex-shrink-0 flex items-center justify-center rounded-md opacity-50 group-hover/more:opacity-100 focus:opacity-100 transition-opacity hover:bg-[var(--sidebar-active)]"
                            style={{ color: 'var(--sidebar-muted)' }}
                          >
                            <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                          </button>
                        </div>
                      )
                    })}
                  </div>
                ))}
              </div>
            )}
            <button
              onClick={() => setCustomizing(true)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all hover:opacity-80"
              style={{ color: 'var(--sidebar-faint)' }}
            >
              <SlidersHorizontal className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} />
              {t('app_sidebar.customize_sidebar')}
            </button>
            <button
              onClick={() => window.dispatchEvent(new CustomEvent(GUIDE_OPEN_EVENT))}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all hover:opacity-80"
              style={{ color: 'var(--sidebar-faint)' }}
            >
              <HelpCircle className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} />
              {t('app_sidebar.quick_guide')}
            </button>
          </div>
          </>
        )}
      </nav>

      {/* BOTTOM STATS — hidden in icon-only mode */}
      {isIconOnly ? (
        <div className="p-2 flex-shrink-0 flex flex-col items-center gap-2" style={{ borderTop: '1px solid var(--sidebar-border)' }}>
          <ThemeToggle />
          <button
            onClick={handleSignOut}
            title="Sign out"
            className="w-10 h-10 flex items-center justify-center rounded-lg text-base transition-all hover:opacity-70"
            style={{ color: 'var(--sidebar-muted)' }}
          >
            <LogOut className="w-[18px] h-[18px]" strokeWidth={1.75} />
          </button>
        </div>
      ) : (
        <div className="p-3 space-y-2.5 flex-shrink-0" style={{ borderTop: '1px solid var(--sidebar-border)' }}>

          {/* Stats section collapse toggle */}
          <button
            id="tour-sidebar-collapse"
            onClick={toggleStats}
            className="w-full flex items-center gap-1.5 px-1 py-0.5 transition-all hover:opacity-70"
            title={statsVisible ? 'Hide stats' : 'Show stats'}
          >
            <span className="text-xs" style={{ color: 'var(--sidebar-faint)' }}>
              {statsVisible ? <ChevronDown className="w-3.5 h-3.5" strokeWidth={2} /> : <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} />}
            </span>
            <span className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--sidebar-faint)' }}>
              Stats
            </span>
          </button>

          {statsVisible && (
            <>
              <div className="rounded-xl p-3" style={{ background: 'var(--sidebar-active)' }}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold" style={{ color: 'var(--sidebar-muted)' }}>AI Credits</span>
                  <span className="text-xs font-bold" style={{ color: 'var(--sidebar-fg)' }}>
                    {loading ? '...' : `${totalCredits} left`}
                  </span>
                </div>
                <div className="w-full rounded-full h-1.5 mb-2" style={{ background: 'var(--sidebar-border)' }}>
                  <div className="h-1.5 rounded-full transition-all" style={{ width: `${creditsBar}%`, background: creditBarColor }} />
                </div>

                {/* Three pools */}
                <div className="space-y-1 mt-1">
                  <div className="flex justify-between text-xs" style={{ color: 'var(--sidebar-faint)' }}>
                    <span className="flex items-center gap-1"><Calendar className="w-3 h-3" strokeWidth={1.75} />Monthly</span>
                    <span>{loading ? '...' : `${monthlyCredits} / ${monthlyLimit}`}</span>
                  </div>
                  {!loading && earnedCredits > 0 && (
                    <div className="flex justify-between text-xs" style={{ color: 'var(--sidebar-faint)' }}>
                      <span className="flex items-center gap-1"><Gift className="w-3 h-3" strokeWidth={1.75} />Earned</span>
                      <span>{earnedCredits}</span>
                    </div>
                  )}
                  {!loading && paidCredits > 0 && (
                    <div className="flex justify-between text-xs" style={{ color: 'var(--sidebar-faint)' }}>
                      <span className="flex items-center gap-1"><CreditCard className="w-3 h-3" strokeWidth={1.75} />Purchased</span>
                      <span>{paidCredits}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Credit nudge — only for free plan users */}
              {!loading && plan === 'free' && credits <= 0 && (
                <UpgradeNudge
                  variant="inline"
                  title="Out of credits"
                  description="Upgrade to Pro for 500/mo"
                  cta="Upgrade →"
                  href="/pricing"
                  dismissKey="nudge_credits_empty"
                />
              )}
              {!loading && plan === 'free' && credits > 0 && credits <= 10 && (
                <div className="rounded-xl border border-yellow-500/30 bg-yellow-950/10 px-3 py-2 flex items-center justify-between gap-2">
                  <p className="text-xs text-yellow-400/80 font-semibold">Low credits — {credits} remaining</p>
                  <Link href="/pricing" className="text-xs font-bold text-yellow-400 hover:text-yellow-300 transition-colors whitespace-nowrap flex-shrink-0">
                    Upgrade →
                  </Link>
                </div>
              )}

              <div className="rounded-xl p-3" style={{ background: 'var(--sidebar-active)' }}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold" style={{ color: 'var(--sidebar-muted)' }}>Team Seats</span>
                  <span className="text-xs font-bold" style={{ color: 'var(--sidebar-fg)' }}>
                    {loading ? '...' : `${seatsUsed}/${seatsTotal}`}
                  </span>
                </div>
                <div className="w-full rounded-full h-1.5" style={{ background: 'var(--sidebar-border)' }}>
                  <div className="h-1.5 rounded-full transition-all"
                    style={{ width: `${seatsBar}%`, background: seatsUsed >= seatsTotal ? '#f87171' : 'var(--sidebar-accent)' }} />
                </div>
                <p className="text-xs mt-1" style={{ color: 'var(--sidebar-faint)' }}>
                  {loading ? 'Loading...' : `${seatsTotal - seatsUsed} seat${seatsTotal - seatsUsed !== 1 ? 's' : ''} left`}
                </p>
              </div>

              {/* Free has no monthly X allowance (X bills per post), so the
                  card read "0 / 0", red, "Limit reached" on a brand-new
                  account, right above the upgrade button. It looked like a bug
                  or a pressure tactic to an outside tester (Nov 21, 2026). */}
              {xQuota !== null && xQuota.limit === 0 && (
                <div className="rounded-xl p-3" style={{ background: 'var(--sidebar-active)' }}>
                  {xQuota.boosterBalance > 0 ? (
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold" style={{ color: 'var(--sidebar-muted)' }}>𝕏 Booster posts</span>
                      <span className="text-xs font-bold" style={{ color: 'var(--sidebar-fg)' }}>{xQuota.boosterBalance} left</span>
                    </div>
                  ) : (
                    <>
                      <p className="text-xs font-semibold" style={{ color: 'var(--sidebar-muted)' }}>𝕏 needs Pro or a pack</p>
                      <p className="text-xs mt-1" style={{ color: 'var(--sidebar-faint)' }}>X charges for every post. <Link href={X_BOOSTER_HREF} className="underline">Get an X Booster pack</Link> or go Pro.</p>
                    </>
                  )}
                </div>
              )}
              {xQuota !== null && xQuota.limit > 0 && (
                <div className="rounded-xl p-3" style={{ background: 'var(--sidebar-active)' }}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-semibold" style={{ color: 'var(--sidebar-muted)' }}>𝕏 Posts this month</span>
                    <span className="text-xs font-bold" style={{ color: xQuota.used >= xQuota.limit ? '#f87171' : 'var(--sidebar-fg)' }}>
                      {xQuota.used} / {xQuota.limit}
                    </span>
                  </div>
                  <div className="w-full rounded-full h-1.5 mb-1.5" style={{ background: 'var(--sidebar-border)' }}>
                    <div className="h-1.5 rounded-full transition-all" style={{ width: `${xBar}%`, background: xBarColor }} />
                  </div>
                  <p className="text-xs flex items-center gap-1" style={{ color: 'var(--sidebar-faint)' }}>
                    {xQuota.used >= xQuota.limit && <AlertTriangle className="w-3 h-3 flex-shrink-0" strokeWidth={2} />}
                    {xQuota.used >= xQuota.limit ? 'Limit reached · ' : ''}Resets {xResetLabel}
                  </p>
                </div>
              )}
            </>
          )}

          {plan === 'free' && (
            <button onClick={() => handleCheckout(STRIPE_PRO_PRICE_ID)} disabled={checkoutLoading}
              className="w-full flex items-center justify-center gap-1.5 text-center bg-black dark:bg-white text-white dark:text-black text-xs font-bold px-4 py-2.5 rounded-xl hover:opacity-80 transition-all disabled:opacity-60">
              {checkoutLoading ? 'Loading...' : <><Zap className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={2} />Upgrade to Pro — $8/mo</>}
            </button>
          )}
          {plan === 'pro' && (
            <button onClick={() => handleCheckout(STRIPE_AGENCY_PRICE_ID)} disabled={checkoutLoading}
              className="w-full flex items-center justify-center gap-1.5 text-center bg-purple-600 text-white text-xs font-bold px-4 py-2.5 rounded-xl hover:opacity-80 transition-all disabled:opacity-60">
              {checkoutLoading ? 'Loading...' : <><Building2 className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={2} />Upgrade to Agency</>}
            </button>
          )}
          {planNotice && <PlanNotice {...planNotice} />}

          {/* STUDIO STAX SUGGESTIVE — pro & agency only */}
          {(plan === 'pro' || plan === 'agency') && (
            <Link href="/studio-stax/apply"
              className="w-full flex items-center gap-2 rounded-xl px-3 py-2.5 transition-all hover:opacity-80"
              style={{ background: 'var(--sidebar-active)', border: '1px solid var(--sidebar-border)' }}>
              <Package className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} />
              <div className="min-w-0">
                <p className="text-xs font-bold leading-tight" style={{ color: 'var(--sidebar-fg)' }}>Get listed in Studio Stax</p>
                <p className="text-[10px] leading-tight mt-0.5 truncate" style={{ color: 'var(--sidebar-faint)' }}>Founder-approved directory · from $100/yr</p>
              </div>
            </Link>
          )}

          {/* THEME TOGGLE */}
          <ThemeToggle />

          <div className="px-1 pt-1">
            <div className="text-xs truncate mb-1" style={{ color: 'var(--sidebar-faint)' }}>{user?.email}</div>
            <div className="flex items-center justify-between gap-2">
              <button onClick={handleSignOut}
                className="text-xs transition-all hover:opacity-70"
                style={{ color: 'var(--sidebar-muted)' }}>
                Sign out
              </button>
              {languageMenu('up')}
            </div>
          </div>
        </div>
      )}

      {/* Portaled to <body>: the mobile drawer is transformed, which would pin a
          fixed-position modal to the drawer instead of the screen. */}
      {customizing && typeof document !== 'undefined' && createPortal(
        <SidebarCustomizer
          groups={NAV.map(g => ({
            section: g.section,
            label:   SECTION_LABELS[g.section] ?? g.section,
            items:   g.items.map(i => ({ href: i.href, label: fullLabel(i.label) })),
          }))}
          shown={shown}
          onChange={setItemShown}
          onShowAll={showEverything}
          onReset={backToShortList}
          onClose={() => setCustomizing(false)}
        />,
        document.body,
      )}
    </div>
  )
}

// The rail's own colors with nothing in it yet, so the space is not blank while
// the contents load.
function SidebarPlaceholder() {
  return (
    <div
      className="sm-sidebar h-full w-full"
      style={{ backgroundColor: 'var(--sidebar-bg)', borderRight: '1px solid var(--sidebar-border)' }}
      aria-hidden="true"
    />
  )
}

export default function Sidebar() {
  const [mobileOpen, setMobileOpen]             = useState(false)
  const [desktopCollapsed, setDesktopCollapsed] = useState(false)

  // Which copy of the contents to build: the phone drawer or the desktop rail.
  // Until Nov 20, 2026 both were always built and only one was ever on screen,
  // so every page did the sidebar's work twice. Decided after mount, which also
  // keeps the contents (they read the saved language, collapsed sections and
  // customized items) out of server-rendered HTML: everything outside them here
  // is position: fixed, so the page underneath never moves when they arrive.
  const [screen, setScreen] = useState<'phone' | 'desktop' | null>(null)
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 768px)')
    const pick = () => setScreen(wide.matches ? 'desktop' : 'phone')
    pick()
    wide.addEventListener('change', pick)
    return () => wide.removeEventListener('change', pick)
  }, [])

  // Load persisted collapsed state on mount + sync body class for layout offset
  useEffect(() => {
    try {
      const stored = localStorage.getItem(DESKTOP_COLLAPSED_KEY)
      const isCollapsed = stored === 'true'
      setDesktopCollapsed(isCollapsed)
      document.body.classList.toggle('sidebar-collapsed', isCollapsed)
    } catch {}
  }, [])

  // Which app areas people open, for /admin/usage. At most once per person,
  // area and day, so a busy afternoon in the Queue is one row, not fifty.
  const pathname = usePathname()
  useEffect(() => {
    const feature = featureOf(pathname || '')
    if (!feature) return
    const key   = `sm_feat_${feature}`
    const today = new Date().toDateString()
    try {
      if (localStorage.getItem(key) === today) return
      localStorage.setItem(key, today)
    } catch { return }
    track('feature_opened', { feature })
  }, [pathname])

  const toggleDesktop = useCallback(() => {
    setDesktopCollapsed(prev => {
      const next = !prev
      try {
        localStorage.setItem(DESKTOP_COLLAPSED_KEY, String(next))
        document.body.classList.toggle('sidebar-collapsed', next)
      } catch {}
      return next
    })
  }, [])

  return (
    <>
      <ComposeShortcut />
      <SidebarGuide />

      {/* Mobile hamburger button — safe-area-inset aware, min 44×44px touch target for iOS */}
      <button
        onClick={() => setMobileOpen(true)}
        className="md:hidden fixed left-3 z-50 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center shadow-sm transition-all active:scale-95"
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border-mid)',
          top: 'calc(env(safe-area-inset-top, 0px) + 12px)',
        }}
        aria-label="Open navigation menu">
        <Menu className="w-5 h-5" strokeWidth={2} />
      </button>

      {/* Mobile backdrop */}
      <div
        className={`md:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-sm transition-opacity duration-300 ${
          mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={() => setMobileOpen(false)}
        aria-hidden="true"
      />

      {/* Mobile drawer — slides in from left */}
      <div
        className={`md:hidden fixed top-0 left-0 z-50 h-full w-full max-w-[85vw] sm:max-w-xs overflow-y-auto transition-transform duration-300 ease-in-out ${
          mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        {/* Close button inside drawer */}
        <button
          onClick={() => setMobileOpen(false)}
          className="absolute z-10 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-sm font-bold transition-all active:scale-95 hover:opacity-80"
          style={{
            top: 'calc(env(safe-area-inset-top, 0px) + 8px)',
            right: '8px',
            background: 'var(--sidebar-active)',
            color: 'var(--sidebar-muted)',
            border: '1px solid var(--sidebar-border)',
          }}
          aria-label="Close navigation menu">
          <CloseIcon className="w-4 h-4" strokeWidth={2} />
        </button>
        {/* Mobile always gets full sidebar (no collapse) */}
        {screen === 'phone' && <SidebarContent onNavClick={() => setMobileOpen(false)} />}
      </div>

      {/* Desktop sidebar — width transitions with desktopCollapsed state */}
      <div className={`hidden md:block fixed left-0 top-0 h-screen z-40 overflow-y-auto transition-all duration-200 ${desktopCollapsed ? 'w-14' : 'w-56'}`}>
        {screen === 'desktop'
          ? <SidebarContent desktopCollapsed={desktopCollapsed} onToggleDesktop={toggleDesktop} />
          : <SidebarPlaceholder />}
      </div>
    </>
  )
}
