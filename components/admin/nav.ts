import {
  Activity, AlertTriangle, BarChart3, Crown, CircleDollarSign, Filter, Flag, Gauge, HandCoins, Lock, MessageSquare, Orbit, Radar, Send, Share2, Store, Tag, Ticket, Users, ChartLine, Zap,
  type LucideIcon,
} from 'lucide-react'

// Every admin screen, once. The rail, the command palette and each page's
// header read this list, so a new screen is one line here.
export interface AdminScreen { href: string; label: string; sub: string; icon: LucideIcon; keywords?: string }
export interface AdminGroup { name: string; screens: AdminScreen[] }

export const ADMIN_NAV: AdminGroup[] = [
  { name: 'Command', screens: [
    { href: '/admin',                label: 'Bridge',          sub: 'Everything at a glance',                        icon: Orbit,         keywords: 'home hub start' },
    { href: '/admin/hq',             label: 'HQ',              sub: 'Revenue, problems and what is waiting on you',  icon: Gauge,         keywords: 'money stripe shopify renewalmate mrr' },
    { href: '/admin/overview',       label: 'God Mode',        sub: 'Full metrics: users, revenue, churn',           icon: Radar,         keywords: 'overview metrics churn' },
  ] },
  { name: 'Growth', screens: [
    { href: '/admin/analytics',      label: 'Analytics',       sub: 'Who visits, from where, and what they open',    icon: ChartLine,     keywords: 'visitors traffic views bounce countries referrers google vercel online' },
    { href: '/admin/speed',          label: 'Speed',           sub: 'How fast pages are for real visitors',          icon: Zap,           keywords: 'speed insights performance vitals lcp inp cls ttfb slow' },
    { href: '/admin/funnel',         label: 'Funnel',          sub: 'Signup, connect, publish, paid',                icon: Filter,        keywords: 'activation sources landing' },
    { href: '/admin/platform-stats', label: 'Platform Stats',  sub: 'Posts by platform and trends',                  icon: BarChart3 },
    { href: '/admin/iris',           label: 'IRIS Dispatch',   sub: 'The weekly build-in-public newsletter',         icon: Send,          keywords: 'email newsletter' },
  ] },
  { name: 'People', screens: [
    { href: '/admin/users',          label: 'Users',           sub: 'Every account',                                 icon: Users,         keywords: 'accounts customers' },
    { href: '/admin/feedback',       label: 'Feedback',        sub: 'Bug reports and suggestions',                   icon: MessageSquare, keywords: 'inbox bugs ideas' },
    { href: '/admin/platform-jail',  label: 'Account Jail',    sub: 'Platform accounts in their cooling period',     icon: Lock },
  ] },
  { name: 'Money', screens: [
    { href: '/admin/partners',       label: 'Partner Admin',   sub: 'Partners, payouts and invites',                 icon: HandCoins,     keywords: 'payout commission' },
    { href: '/admin/affiliates',     label: 'Affiliates',      sub: 'Applications and access',                       icon: Share2 },
    { href: '/admin/coupons',        label: 'Coupons',         sub: 'Partner discount codes',                        icon: Ticket },
    { href: '/admin/invites',        label: 'Invites & VIP',   sub: 'Invite partners, create VIP codes',             icon: Crown },
    { href: '/admin/studio-stax',    label: 'Studio Stax',     sub: 'Listings and approvals',                        icon: Store },
    { href: '/admin/white-label',    label: 'White Label',     sub: 'Review and approve requests',                   icon: Tag },
  ] },
  { name: 'Systems', screens: [
    { href: '/admin/failure-log',    label: 'Failure Log',     sub: 'Failed posts with each platform\u2019s error',  icon: AlertTriangle, keywords: 'errors failed' },
    { href: '/admin/costs',          label: 'Costs',           sub: 'What is left of each free allowance',           icon: CircleDollarSign, keywords: 'limits quota emails storage ai gemini x hosting spend' },
    { href: '/admin/usage',          label: 'Usage & Errors',  sub: 'AI tools, agents and grouped errors',           icon: Activity,      keywords: 'ai credits' },
    { href: '/admin/feature-flags',  label: 'Feature Flags',   sub: 'Turn features on and off',                      icon: Flag,          keywords: 'kill switch' },
  ] },
]

export const ADMIN_SCREENS: AdminScreen[] = ADMIN_NAV.flatMap(g => g.screens)

/** The screen a path belongs to: /admin/users/abc is Users. */
export function screenFor(pathname: string): { group: string; screen: AdminScreen } {
  let best: { group: string; screen: AdminScreen } = { group: ADMIN_NAV[0].name, screen: ADMIN_NAV[0].screens[0] }
  for (const g of ADMIN_NAV) {
    for (const s of g.screens) {
      if ((pathname === s.href || pathname.startsWith(`${s.href}/`)) && s.href.length > best.screen.href.length) best = { group: g.name, screen: s }
    }
  }
  return best
}
