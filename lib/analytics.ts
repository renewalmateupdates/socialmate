/**
 * Funnel instrumentation.
 *
 * Background, because this file exists for a specific reason: CLAUDE.md has
 * recorded since 19 May (PRs #385–388) that GA4 was "wired in" with events for
 * onboarding_complete, platform_connected, post_published, upgrade_clicked and
 * ai_tool_used. None of those five ever existed. A grep for `gtag('event'`
 * across the codebase returned nothing — the component mounted, configured a
 * property, and sent page views. That is the whole reason ten separate
 * questions about the funnel had the answer "no way to tell".
 *
 * So this is deliberately not a wrapper around Google Analytics. It writes to
 * two places at once:
 *
 *   1. GA4, for acquisition and anonymous traffic (a blog reader has no
 *      user_id, so the DB cannot hold their step).
 *   2. usage_events in Supabase, via /api/track, for anything a logged-in user
 *      does. That is the copy we own, can query from /admin/funnel, and cannot
 *      lose to an ad blocker — roughly a third of this audience runs one, and
 *      they are exactly the technical users the product attracts.
 *
 * Every write is fire-and-forget. Instrumentation must never fail, block or
 * slow the thing it is measuring.
 */

import { deviceClass, inAppBrowser } from '@/lib/device-class'

/**
 * The funnel, in order. Adding a step here is the only way to get it recorded:
 * /api/track validates against this same list, so a typo drops the event at the
 * server rather than writing a step nobody will ever think to query.
 */
export const FUNNEL_EVENTS = [
  // ── MCP connector (Dec 18, 2026): signed in on /oauth/consent ────────────
  'mcp_consent_viewed',      // { client } saw "Connect an app to SocialMate"
  'mcp_connected',           // { client } approved: Claude/ChatGPT is connected
  'mcp_denied',              // { client } pressed Deny
  // ── AI Video Editor add-on (Dec 10, 2026) ─────────────────────────────────
  'video_editor_checkout',   // { kind: monthly | pack } opened checkout
  'ai_video_edit_started',   // { seconds } pressed Edit with AI
  'ai_video_edit_completed', // { cuts, captions } the AI returned a plan
  'ai_video_edit_exported',  // { seconds, mp4 } exported the finished video
  // ── Anonymous — GA4 only, no user_id exists yet ──────────────────────────
  'signup_viewed',        // reached /signup
  'signup_started',       // typed into the form or clicked an OAuth button
  'blog_cta_clicked',     // clicked through from a blog post
  'shop_clicked',         // { from } left for the merch shop at shop.gilgameshenterprise.com
  'tool_account_asked',   // { tool: the free tool, or pdf-<key>, to: signup | login } the free account a tool or PDF needs. Signed out, so GA4 only
  'guide_pdf_downloaded', // { from: guide | hub, guide, pdf } a free guide PDF; these were shop products until Nov 20, 2026

  // ── Account created ──────────────────────────────────────────────────────
  'signup_completed',     // first successful sign-in on a new account

  // ── Onboarding ───────────────────────────────────────────────────────────
  'onboarding_started',
  'onboarding_step',      // { step: 1..5 }
  'onboarding_skipped',
  'onboarding_completed',

  // ── The wall: 62 of 74 accounts never got past this ──────────────────────
  'connect_screen_viewed',
  'connect_clicked',      // { platform, where? } — intent; where: compose = from a post, setup_end = setup's last screen
  'connect_succeeded',    // { platform, where? } — outcome
  'connect_failed',       // { platform, reason } — the gap between the two
  // Server: the platform sent them back to our callback, whatever the page after
  // it managed to report. A connect_clicked with none of these never came back.
  'connect_returned',     // { platform, result: connected | repeat | denied | token_failed | ... } TikTok only so far
  'empty_connect_card_clicked',
  'first_post_nudge_clicked',
  'month_card_shared',
  'month_card_opened', // { platform? } the Dashboard card shown only to accounts with nothing connected

  // ── First value ──────────────────────────────────────────────────────────
  'compose_opened',
  'starter_built',        // { path, kind: 'sentence' | 'link', where } used the one-sentence helper; flags only, never the text
  'starter_saved',        // { source: own | starter | starter_edited | tool, edited, kind: sent | scheduled | draft, where } setup's first post was saved; flags only (`built` until Dec 23, 2026)
  'tool_draft_saved',     // { tool, saved } a free tool's "Schedule this post" was pressed; the text stays in the browser. Signed-out presses reach GA4 only
  'tool_draft_used',      // { tool, where: onboarding | compose } that text opened as the visitor's post
  'compose_left',       // { had_content, platforms_selected, connected_selectable, blocking_reason } flags only, never content
  'draft_created',        // server-side, only when a new draft row is inserted
  'post_attempted',       // clicked Post/Schedule and the client checks passed
  'post_failed',          // { status | reason } the request was refused or errored, before or after a row existed
  'post_scheduled',       // { platforms, count }
  'post_published',       // { platforms, count }

  // ── Video Studio ────────────────────────────────────────────────────────
  // Most people who connect anything connect only TikTok, and it takes video,
  // not text, so their first post happens here rather than in Compose. These
  // say where they stop. Flags and sizes only, never the video or caption.
  'tiktok_studio_opened',   // { connected } once per visit
  // Nov 20, 2026: 11 of the 23 people who opened Studio in 30 days never added
  // a video, and nothing said whether they never tried or the picker failed.
  'tiktok_picker_opened',   // { has_video } the video picker was opened
  'tiktok_picker_cancelled', // { ms } it closed with no video chosen
  'tiktok_video_rejected',  // { reason: format | too_large | too_short | too_long | unreadable, pick_ms }
  'tiktok_video_added',     // { seconds, mb, pick_ms } a usable video is loaded; pick_ms = picker open to file, which includes an iPhone "preparing" a big video
  // Dec 23, 2026: voice, pictures and the shared exporter (lib/video/render.ts).
  'voice_added',          // { from: mic | file | line, seconds, where: studio | clip_maker }
  'voice_failed',         // { reason: the browser's error name, where }
  'image_overlay_added',  // { count, where }
  'video_exported',       // { where, how: frames | recorder, seconds, took_s, mb }
  'video_export_failed',  // { where, how, detail }
  // Dec 23, 2026: the clip maker (components/clips/ClipMaker.tsx). where: clips | tool
  // Jan 2, 2027: 13 people signed up for the clip maker and 2 opened a file; nothing said what the rest saw.
  'clips_tab_opened',      // { tab: maker | words | live | twitch | youtube } /clips opened, or another tab pressed
  'clip_file_help',        // { where } opened "Only have a link?"
  'clip_recording_opened', // { where, minutes, mb, type }
  'clip_moments_found',    // { where, count, took_s, minutes }
  'clip_recording_failed', // { where, stage: open | read | play, detail }
  'clip_captions_made',    // { where, model: quick | careful, seconds, took_s, words }
  'clip_captions_failed',  // { where, detail }
  'clip_saved',            // { where, count, layout, captions, title, images }
  'words_video_made',      // { to: save | post, look, seconds, music, photos } words turned into a video
  // Dec 24, 2026: Link in Bio had never saved for anyone, and no event said so.
  'bio_post_started',      // pressed "Write the post" after saving a Link in Bio page
  'bio_page_saved',        // server: { first, links, socials, theme }
  'bio_page_save_failed',  // server: { reason: taken | database, or the message shown }
  'studio_no_video',       // { choice: words | photos | clips | plan } picked in Video Studio with no video on hand
  'clip_to_post',          // { where, to: studio | compose, after: one | saved | next, count } a finished clip was carried into the product
  'clip_ai_picks',            // { ok, count?, reason? } the paid ranking, titles and captions
  // Catch live: watching Twitch chats and clipping when one goes off.
  'live_catch_started',
  'live_clip_made',
  'live_clip_failed',         // { reason }
  'tiktok_post_attempted',  // { mode: now | schedule | drafts }
  'tiktok_post_blocked',    // { reason: privacy | disclosure | branded_private | schedule, mode } Post pressed with a choice missing
  'tiktok_post_done',       // { mode, resent?, confirm_resent? } handed to TikTok, or scheduled; server: { mode: scheduled_fire, result: sent | in_drafts }
  'tiktok_post_failed',     // { mode, stage, code }; server: { mode: follow_up, stage: tiktok_processing, code } when TikTok rejects a video nobody was watching; { mode: slot, stage: no_video } a slot's time passed with no video
  // Dec 11, 2026: a slot is a TikTok's caption and time saved before its video
  // (lib/tiktok-slots.ts), so a first session that never finds a video still
  // ends with something planned.
  'tiktok_slot_saved',       // server: { lead_hours, from? } a slot was saved (from: after_post)
  'tiktok_next_plan_opened', // Studio's done screen: Plan your next one opened
  'pair_suggestion_clicked', // /accounts: { platform } the "Add X too" card's connect button
  'tiktok_slot_video_added', // server: { mode: schedule | now }; client: { mode: now | drafts } the slot's video went in
  // Dec 15, 2026: Studio's "Also post to YouTube Shorts" (lib/tiktok-youtube.ts).
  'android_beta_clicked', // { from: dashboard | studio }
  // Dec 19, 2026: the pull request #1,000 note (components/Milestone1000Note.tsx).
  'milestone_note_clicked', // { from: dashboard }
  'tiktok_youtube_crosspost', // { mode: now | schedule, ok, stage?: check | upload | create }
  'onboarding_video_targets', // { targets: 'tiktok,youtube' } onboarding's "where does your next video go"

  // ── Money ────────────────────────────────────────────────────────────────
  'tiktok_pack_clicked',  // { from: refusal | schedule_line } the TikTok pack's checkout was opened (lib/tiktok-pack.ts)
  'upgrade_viewed',       // reached /pricing or the plan tab
  'upgrade_clicked',      // { plan }
  'checkout_started',     // { plan, code? } code when one is applied on /pricing
  'promo_clicked',        // { code, from } a deal banner's button (lib/promos.ts)

  'ai_tool_used',         // { tool }

  // ── Feature usage ────────────────────────────────────────────────────────
  // Which parts of the app people actually open, so "keep it or cut it" has a
  // number behind it (Joshua, Nov 13 2026). Sent by the Sidebar at most once
  // per person, per area, per day. Read on /admin/usage.
  'feature_opened',       // { feature: first path segment, e.g. 'calendar' }
] as const

export type FunnelEvent = typeof FUNNEL_EVENTS[number]

export type TrackParams = Record<string, string | number | boolean>

type GtagWindow = Window & {
  gtag?: (command: 'event', name: string, params?: Record<string, unknown>) => void
}

let deviceCache: TrackParams | null = null

/** `device`, plus `in_app` when an app's built-in browser opened the page. Read once per page. */
function deviceParams(): TrackParams {
  if (deviceCache) return deviceCache
  try {
    const ua = navigator.userAgent || ''
    const out: TrackParams = { device: deviceClass(ua, navigator.maxTouchPoints || 0) }
    const app = inAppBrowser(ua)
    if (app) out.in_app = app
    deviceCache = out
  } catch {
    deviceCache = {}
  }
  return deviceCache
}

/**
 * Record one funnel step.
 *
 * Safe to call from anywhere in client code, including render paths and effects
 * that may run before analytics has loaded. Never throws, never awaits.
 */
export function track(event: FunnelEvent, params?: TrackParams): void {
  if (typeof window === 'undefined') return

  // ── GA4 ────────────────────────────────────────────────────────────────
  try {
    const w = window as GtagWindow
    w.gtag?.('event', event, params)
  } catch {
    // GA is optional and frequently blocked. Never let it break the first-party
    // write below, which is the copy that actually matters.
  }

  // ── First-party ────────────────────────────────────────────────────────
  // sendBeacon survives the page unload that follows most of these events —
  // connect_clicked is immediately followed by a redirect to an OAuth consent
  // screen, and a plain fetch would be cancelled in flight roughly every time.
  // Every event carries the device (lib/device-class.ts); a param of the same
  // name, if an event ever sends one, wins.
  try {
    const body = JSON.stringify({ event, params: { ...deviceParams(), ...(params ?? {}) } })
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/track', new Blob([body], { type: 'application/json' }))
      return
    }
    void fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {})
  } catch {
    // Nothing to do. A dropped analytics event is not worth a broken flow.
  }
}

/**
 * Fire a step once per browser, ever.
 *
 * For steps that would otherwise inflate on refresh — connect_screen_viewed
 * fires on every visit to /accounts, which tells you how often someone returns
 * but not how many people ever arrived. Both numbers are useful, so the
 * once-only variant records a separate `_first` suffix rather than replacing
 * the repeatable one.
 */
export function trackOnce(event: FunnelEvent, params?: TrackParams): void {
  if (typeof window === 'undefined') return
  const key = `sm_tracked_${event}`
  try {
    if (localStorage.getItem(key)) return
    localStorage.setItem(key, '1')
  } catch {
    // Private mode with storage disabled. Fall through and record it; a
    // duplicate is a better failure than a hole.
  }
  track(event, { ...params, first: true })
}
