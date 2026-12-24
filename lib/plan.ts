// Plan-string normalisation for SERVER code.
//
// `user_settings.plan` / `workspaces.plan` store the billing SKU, not the tier:
// an annual Pro subscriber is 'pro_annual', not 'pro'. Every quota table in this
// codebase is keyed by tier, so looking one up with the raw string misses:
//
//   PLAN_CREDITS['pro_annual']   → undefined → ?? 50   → free-tier credits
//   TWITTER_QUOTA['pro_annual']  → undefined → ?? 0    → X blocked entirely
//   QUOTA['pro_annual']          → undefined          → no cap at all
//
// The first two fail closed and short the customer who paid a year up front.
// The third fails open and hands out uncapped third-party API calls. Both are
// the same missing normalisation.
//
// contexts/WorkspaceContext.tsx has had this helper since April 2026 (it was
// added when annual plans crashed the dashboard), but it lives in a 'use client'
// file, so no server route could reach it. This is that same mapping, importable
// from anywhere. Keep the two in step.
//
// Always normalise BEFORE indexing a plan-keyed table.

export type PlanTier = 'free' | 'pro' | 'agency'

export function normalizePlan(raw: string | null | undefined): PlanTier {
  if (raw === 'pro_annual')    return 'pro'
  if (raw === 'agency_annual') return 'agency'
  if (raw === 'pro' || raw === 'agency') return raw
  return 'free'
}

// ─── Plan-keyed limits ──────────────────────────────────────────────────────
//
// These live here, in a dependency-free module, because both the browser and
// server routes need them. contexts/WorkspaceContext.tsx is 'use client', so
// anything defined there is unreachable from an OAuth callback — which is
// exactly how the connected-account cap came to be enforced only in the
// accounts page UI while every callback wrote whatever it was handed.
//
// Add a limit here and import it. Do not re-declare one next to its consumer.

// Connected accounts allowed per platform, per workspace. Matches /pricing.
export const PLAN_ACCOUNTS_PER_PLATFORM: Record<PlanTier, number> = {
  free:   1,
  pro:    5,
  agency: 10,
}

// Monthly post quota. Also re-exported from lib/post-limits.ts, which owns the
// counting and the messaging built on top of it.
export const PLAN_POST_LIMITS: Record<PlanTier, number> = {
  free:   250,
  pro:    1000,
  agency: 5000,
}

// Client workspaces an owner may create. Matches /pricing and the in-app
// limit on /workspaces/new. Decided Nov 5, 2026: Pro includes 1. Change it
// here and nowhere else.
export const PLAN_CLIENT_WORKSPACES: Record<PlanTier, number> = {
  free:   0,
  pro:    1,
  agency: 5,
}

// Team seats per plan, the owner included. Enforced in app/api/team/invite and
// app/api/team/accept, shown on /team and /pricing.
export const PLAN_SEATS: Record<PlanTier, number> = {
  free:   2,
  pro:    5,
  agency: 15,
}

// Monthly AI credits, and the most a monthly balance can roll up to.
// app/api/stripe/webhook and app/api/cron/reset-credits keep their own copies
// (both are ask-first files); scripts/verify-site-content.mjs (in `npm test`)
// fails if the monthly numbers differ.
export const PLAN_AI_CREDITS: Record<PlanTier, number> = {
  free:   50,
  pro:    500,
  agency: 2000,
}

export const PLAN_CREDIT_BANK: Record<PlanTier, number> = {
  free:   75,
  pro:    750,
  agency: 3000,
}

// How far ahead each plan may schedule, as /pricing sells it: a 2-week,
// 1-month and 3-month window. Months are calendar months, so "3 months" from
// Dec 11 is Mar 11. Until Dec 11, 2026 this was 2, 4 and 12 weeks, which
// stopped Pro two or three days short of a month and Agency a week short of 3
// months while every page said otherwise. lib/post-limits.ts owns the wording.
export type ScheduleWindow = { weeks: number } | { months: number }
export const PLAN_SCHEDULE_WINDOW: Record<PlanTier, ScheduleWindow> = {
  free:   { weeks: 2 },
  pro:    { months: 1 },
  agency: { months: 3 },
}

// The last moment a post may be scheduled for, counted from `from`. A month
// that lacks the day (Nov 30 plus 3 months) ends on that month's last day.
export function scheduleHorizonFrom(window: ScheduleWindow, from: Date): Date {
  const d = new Date(from.getTime())
  if ('weeks' in window) {
    d.setDate(d.getDate() + window.weeks * 7)
    return d
  }
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + window.months)
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(day, lastDay))
  return d
}

export function scheduleWindowPhrase(window: ScheduleWindow): string {
  if ('weeks' in window) return `${window.weeks} week${window.weeks === 1 ? '' : 's'}`
  return `${window.months} month${window.months === 1 ? '' : 's'}`
}

// TikTok videos per month (TikTok's API is free; this bounds storage egress).
export const PLAN_TIKTOK_VIDEOS: Record<PlanTier, number> = {
  free:   20,
  pro:    60,
  agency: 200,
}

// X posts per month. Free is 0 because X bills SocialMate per post.
// lib/publish/twitter.ts keeps its own copy (publish pipeline, ask-first);
// scripts/verify-site-content.mjs (in `npm test`) fails if it differs.
export const PLAN_X_POSTS: Record<PlanTier, number> = {
  free:   0,
  pro:    150,
  agency: 400,
}

// AI edits a month that come with the plan (lib/video-edit.ts): the AI Video
// Editor and the clip maker's AI picks spend the same ones. Joshua's pick, Dec
// 23, 2026. Each costs us about 5 cents, so 10 is about 50 cents of an $8 plan.
// They belong to the person who pays, not to each team seat.
export const PLAN_VIDEO_EDITS: Record<PlanTier, number> = {
  free:   0,
  pro:    10,
  agency: 10,
}

// How many days ahead Smart Queue gives drafts a time (lib/smart-queue.ts).
export const PLAN_SMART_QUEUE_DAYS = { pro: 14, agency: 30 } as const

// How far back Analytics looks, in days. /pricing sold 90 days on Pro and 6
// months on Agency from March to Dec 24, 2026 while every plan got 30.
export const PLAN_ANALYTICS_DAYS: Record<PlanTier, number> = {
  free:   30,
  pro:    90,
  agency: 180,
}

// Media storage, in GB.
export const PLAN_STORAGE_GB: Record<PlanTier, number> = {
  free:   1,
  pro:    10,
  agency: 50,
}

// What each paid plan costs, in whole US dollars. The Stripe price IDs that
// charge these amounts are in lib/site-facts.ts (STRIPE_PLAN_PRICE_IDS).
export const PLAN_PRICES: Record<Exclude<PlanTier, 'free'>, { monthly: number; annual: number }> = {
  pro:    { monthly: 8,  annual: 80  },
  agency: { monthly: 29, annual: 290 },
}

export function accountsPerPlatformFor(plan: string | null | undefined): number {
  return PLAN_ACCOUNTS_PER_PLATFORM[normalizePlan(plan)]
}

// ─── Resolving the plan a workspace actually gets ───────────────────────────
//
// This codebase stores the plan in TWO places and they disagreed for months.
//
//   user_settings.plan   written by the Stripe webhook. The only thing that has
//                        ever been maintained automatically.
//   workspaces.plan      read by ~20 enforcement sites: the connected-account
//                        cap, the X quota, all eight agents, Smart Queue, SOMA,
//                        Creator monetization.
//
// Nothing ever wrote workspaces.plan. On 2026-08-29 it was NULL for 83 of 86
// rows; the only non-null values were set by hand in SQL. So every feature
// gated on it treated every customer as free — including the first paying
// subscriber, who bought Pro Annual and then hit the free-tier account cap four
// times in the following hour.
//
// The webhook now writes both. This helper is the safety net for when it
// doesn't: a workspace with no plan of its own inherits its owner's, which is
// also the correct product semantics — a client workspace is covered by the
// subscription of the person who owns it.
//
// Read the plan through this, not with a bare select on either table.

import type { SupabaseClient } from '@supabase/supabase-js'

export async function resolveWorkspacePlan(
  db: SupabaseClient,
  userId: string,
  workspaceId?: string | null,
): Promise<PlanTier> {
  // The workspace's own plan wins when it has one.
  if (workspaceId) {
    const { data, error } = await db
      .from('workspaces')
      .select('plan, owner_id')
      .eq('id', workspaceId)
      .maybeSingle()
    if (error) console.warn('[plan] workspace lookup failed:', error.message)
    if (data?.plan) return normalizePlan(data.plan as string)
    // Fall through to the owner's plan — prefer the workspace's real owner over
    // the caller's id, since an Agency seat may be acting inside someone
    // else's workspace.
    userId = (data?.owner_id as string) || userId
  } else {
    const { data, error } = await db
      .from('workspaces')
      .select('plan')
      .eq('owner_id', userId)
      .eq('is_personal', true)
      .maybeSingle()
    if (error) console.warn('[plan] personal workspace lookup failed:', error.message)
    if (data?.plan) return normalizePlan(data.plan as string)
  }

  const { data: settings, error: sErr } = await db
    .from('user_settings')
    .select('plan')
    .eq('user_id', userId)
    .maybeSingle()
  if (sErr) console.warn('[plan] user_settings lookup failed:', sErr.message)

  return normalizePlan(settings?.plan as string | null)
}
