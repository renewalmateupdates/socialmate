'use client'
import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react'
import { supabase } from '@/lib/supabase'
import { markInternalDevice } from '@/lib/internal-device'
import {
  normalizePlan as normalizePlanShared,
  PLAN_ACCOUNTS_PER_PLATFORM,
  PLAN_AI_CREDITS,
  PLAN_CLIENT_WORKSPACES,
  PLAN_CREDIT_BANK,
  PLAN_POST_LIMITS,
  PLAN_SCHEDULE_WINDOW,
  type ScheduleWindow,
  PLAN_SEATS,
  type PlanTier,
} from '@/lib/plan'

// One mapping, one set of numbers. lib/plan.ts has no dependencies, so a server
// route and this client context can both import it — which is the whole point:
// the connected-account cap used to be declared only here, in a 'use client'
// file, so no OAuth callback could enforce it.
export type Plan = PlanTier
const normalizePlan = normalizePlanShared

export const PLAN_CONFIG: Record<Plan, {
  label: string
  credits: number
  creditBank: number
  seats: number
  accountsPerPlatform: number
  maxPosts: number
  scheduleWindow: ScheduleWindow
  clientWorkspaces: number
}> = {
  free: {
    label: 'Free',
    credits: PLAN_AI_CREDITS.free,
    creditBank: PLAN_CREDIT_BANK.free,
    seats: PLAN_SEATS.free,
    accountsPerPlatform: PLAN_ACCOUNTS_PER_PLATFORM.free,
    maxPosts: PLAN_POST_LIMITS.free,
    scheduleWindow: PLAN_SCHEDULE_WINDOW.free,
    clientWorkspaces: PLAN_CLIENT_WORKSPACES.free,
  },
  pro: {
    label: 'Pro',
    credits: PLAN_AI_CREDITS.pro,
    creditBank: PLAN_CREDIT_BANK.pro,
    seats: PLAN_SEATS.pro,
    accountsPerPlatform: PLAN_ACCOUNTS_PER_PLATFORM.pro,
    maxPosts: PLAN_POST_LIMITS.pro,
    scheduleWindow: PLAN_SCHEDULE_WINDOW.pro,
    clientWorkspaces: PLAN_CLIENT_WORKSPACES.pro,
  },
  agency: {
    label: 'Agency',
    credits: PLAN_AI_CREDITS.agency,
    creditBank: PLAN_CREDIT_BANK.agency,
    seats: PLAN_SEATS.agency,
    accountsPerPlatform: PLAN_ACCOUNTS_PER_PLATFORM.agency,
    maxPosts: PLAN_POST_LIMITS.agency,
    scheduleWindow: PLAN_SCHEDULE_WINDOW.agency,
    clientWorkspaces: PLAN_CLIENT_WORKSPACES.agency,
  },
}

export type Workspace = {
  id: string
  name: string
  is_personal: boolean
  client_name?: string
  owner_id: string
  // 'owner' for a workspace this user owns; otherwise their team_members
  // role for the owner it belongs to (editor/viewer/client/admin). Absent on
  // older cached shapes -- treat missing as 'owner' for backward compat.
  role?: string
  // Set on a workspace shared with this user: the owner's name or email.
  owner_label?: string | null
}

// A workspace this user owns, as opposed to one shared with them.
export function isOwnWorkspace(w: Workspace): boolean {
  return (w.role ?? 'owner') === 'owner'
}

type WorkspaceContextType = {
  plan: Plan
  setPlan: (plan: Plan) => void
  credits: number
  setCredits: (credits: number) => void
  creditsUsed: number
  creditsTotal: number
  monthlyCredits: number
  earnedCredits: number
  paidCredits: number
  workspaceName: string
  setWorkspaceName: (name: string) => void
  workspaces: Workspace[]
  activeWorkspace: Workspace | null
  activeWorkspaceId: string | null
  setActiveWorkspace: (ws: Workspace) => void
  refreshWorkspaces: () => Promise<void>
  refreshCredits: () => Promise<void>
  applyCredits: (monthly: number, earned: number, paid: number) => void
  seatsUsed: number
  seatsTotal: number
  platformsConnected: number
  loading: boolean
}

const WorkspaceContext = createContext<WorkspaceContextType>({
  plan: 'free',
  setPlan: () => {},
  credits: 50,
  setCredits: () => {},
  creditsUsed: 0,
  creditsTotal: 75,
  monthlyCredits: 50,
  earnedCredits: 0,
  paidCredits: 0,
  workspaceName: 'My Workspace',
  setWorkspaceName: () => {},
  workspaces: [],
  activeWorkspace: null,
  activeWorkspaceId: null,
  setActiveWorkspace: () => {},
  refreshWorkspaces: async () => {},
  refreshCredits: async () => {},
  applyCredits: () => {},
  seatsUsed: 1,
  seatsTotal: 2,
  platformsConnected: 0,
  loading: true,
})

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [plan, setPlan]                     = useState<Plan>('free')
  const [credits, setCreditsState]          = useState(50)
  const [creditsUsed, setCreditsUsed]       = useState(0)
  const [monthlyCredits, setMonthlyCredits] = useState(50)
  const [earnedCredits, setEarnedCredits]   = useState(0)
  const [paidCredits, setPaidCredits]       = useState(0)
  const [userId, setUserId]                 = useState<string | null>(null)
  const [workspaceName, setWorkspaceName]   = useState('My Workspace')
  const [workspaces, setWorkspaces]         = useState<Workspace[]>([])
  const [activeWorkspace, setActiveWorkspaceState] = useState<Workspace | null>(null)
  const [seatsUsed, setSeatsUsed]           = useState(1)
  const [platformsConnected, setPlatformsConnected] = useState(0)
  const [loading, setLoading]               = useState(true)

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoading(false); return }

      setUserId(user.id)

      // Own workspaces plus, if this user was invited onto another owner's
      // team, that owner's workspaces too -- team_members has no
      // workspace_id (membership is owner-wide), and a plain client query
      // for someone else's workspaces returns nothing under RLS regardless.
      // A bare `owner_id = user.id` query here (the previous version) meant
      // an invited Editor/Viewer/Client could accept an invite and never see
      // the workspace they were invited into anywhere in the app.
      //
      // Four reads that need nothing from each other, so all at once. They ran
      // one after another until Nov 20, 2026, which made the plan (the sidebar
      // badge, the plan box on /accounts, every upgrade prompt) wait for the
      // workspace list first, on every app page.
      const [ws, settingsRes, teamRes, accountsRes] = await Promise.all([
        fetch('/api/workspaces/accessible')
          .then(r => r.ok ? r.json() : { workspaces: [] })
          .then(d => {
            // One of our own accounts: keep this browser out of Vercel's
            // numbers from now on (lib/internal-device.ts).
            if (d.internal === true) markInternalDevice()
            return (d.workspaces ?? []) as Workspace[]
          })
          .catch(() => [] as Workspace[]),
        supabase
          .from('user_settings')
          .select('plan, ai_credits_remaining, ai_credits_used, ai_credits_total, monthly_credits_remaining, earned_credits, paid_credits')
          .eq('user_id', user.id)
          .maybeSingle(),
        supabase
          .from('team_members')
          .select('id')
          .eq('owner_id', user.id),
        supabase
          .from('connected_accounts')
          .select('platform')
          .eq('user_id', user.id),
      ])
      if (settingsRes.error) console.warn('[workspace] settings lookup failed', settingsRes.error)
      if (teamRes.error) console.warn('[workspace] team lookup failed', teamRes.error)
      if (accountsRes.error) console.warn('[workspace] accounts lookup failed', accountsRes.error)

      if (ws && ws.length > 0) {
        setWorkspaces(ws)
        // Check if there's a saved workspace preference from the cookie
        const cookieWorkspaceId = document.cookie
          .split('; ')
          .find(c => c.startsWith('active_workspace_id='))
          ?.split('=')[1]

        const savedWorkspace = cookieWorkspaceId
          ? ws.find((w: Workspace) => w.id === cookieWorkspaceId)
          : null

        // Own personal workspace first: a team member's list also holds the
        // owner's personal workspace, and landing there by default would put
        // their posts into someone else's workspace without them choosing it.
        const initial = savedWorkspace
          || ws.find((w: Workspace) => w.is_personal && isOwnWorkspace(w))
          || ws[0]
        setActiveWorkspaceState(initial)
        setWorkspaceName(initial.name || 'My Workspace')
        // Always keep cookie in sync
        if (initial.id && initial.id !== 'personal') {
          document.cookie = `active_workspace_id=${initial.id}; path=/; max-age=86400`
        }
      } else {
        // No workspaces visible (RLS may be blocking anon client).
        // Use a placeholder — the API routes look up the real workspace
        // via the service-role admin client, so this is safe.
        const fallback: Workspace = {
          id: 'personal',   // sentinel value — never a real UUID, routes will ignore it
          name: 'My Workspace',
          is_personal: true,
          owner_id: user.id,
        }
        setWorkspaces([fallback])
        setActiveWorkspaceState(fallback)
      }

      const settings = settingsRes.data
      if (settings) {
        const p = normalizePlan(settings.plan)
        setPlan(p)
        const monthly = settings.monthly_credits_remaining ?? settings.ai_credits_remaining ?? PLAN_CONFIG[p].credits
        const earned  = settings.earned_credits ?? 0
        const paid    = settings.paid_credits ?? 0
        setMonthlyCredits(monthly)
        setEarnedCredits(earned)
        setPaidCredits(paid)
        setCreditsState(monthly + earned + paid)
        setCreditsUsed(settings.ai_credits_used ?? 0)
      }

      setSeatsUsed((teamRes.data?.length || 0) + 1)

      const uniquePlatforms = new Set((accountsRes.data ?? []).map((a: { platform: string }) => a.platform))
      setPlatformsConnected(uniquePlatforms.size)

      setLoading(false)
    }

    load()
  }, [])

  const setActiveWorkspace = useCallback((ws: Workspace) => {
    setActiveWorkspaceState(ws)
    // Persist to cookie so server components / API routes can read it
    if (ws.id && ws.id !== 'personal') {
      document.cookie = `active_workspace_id=${ws.id}; path=/; max-age=86400`
    }
  }, [])

  const setCredits = useCallback((newCredits: number) => {
    setCreditsState(newCredits)
  }, [])

  const refreshWorkspaces = useCallback(async () => {
    if (!userId) return
    const ws: Workspace[] = await fetch('/api/workspaces/accessible')
      .then(r => r.ok ? r.json() : { workspaces: [] })
      .then(d => d.workspaces ?? [])
      .catch(() => [])
    if (ws && ws.length > 0) {
      setWorkspaces(ws)
      // Update active workspace data if it changed
      setActiveWorkspaceState(prev => {
        if (!prev) return prev
        const updated = ws.find((w: Workspace) => w.id === prev.id)
        return updated || prev
      })
    }
  }, [userId])

  const refreshCredits = useCallback(async () => {
    if (!userId) return
    const { data: settings } = await supabase
      .from('user_settings')
      .select('plan, ai_credits_remaining, monthly_credits_remaining, earned_credits, paid_credits')
      .eq('user_id', userId)
      .single()
    if (settings) {
      const p = normalizePlan(settings.plan)
      setPlan(p)
      const monthly = settings.monthly_credits_remaining ?? settings.ai_credits_remaining ?? PLAN_CONFIG[p].credits
      const earned  = settings.earned_credits ?? 0
      const paid    = settings.paid_credits ?? 0
      setMonthlyCredits(monthly)
      setEarnedCredits(earned)
      setPaidCredits(paid)
      setCreditsState(monthly + earned + paid)
    }
  }, [userId])

  const applyCredits = useCallback((monthly: number, earned: number, paid: number) => {
    setMonthlyCredits(monthly)
    setEarnedCredits(earned)
    setPaidCredits(paid)
    setCreditsState(monthly + earned + paid)
  }, [])

  const planConfig = PLAN_CONFIG[plan]

  return (
    <WorkspaceContext.Provider value={{
      plan, setPlan,
      credits, setCredits,
      creditsUsed,
      creditsTotal: planConfig.creditBank,
      monthlyCredits,
      earnedCredits,
      paidCredits,
      workspaceName, setWorkspaceName,
      workspaces,
      activeWorkspace,
      activeWorkspaceId: activeWorkspace?.id ?? null,
      setActiveWorkspace,
      refreshWorkspaces,
      refreshCredits,
      applyCredits,
      seatsUsed,
      seatsTotal: planConfig.seats,
      platformsConnected,
      loading,
    }}>
      {children}
    </WorkspaceContext.Provider>
  )
}

export function useWorkspace() {
  return useContext(WorkspaceContext)
}