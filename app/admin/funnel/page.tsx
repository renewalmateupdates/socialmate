'use client'
import { useEffect, useState } from 'react'
import {
  CheckCircle2, CircleDollarSign, Plug, TrendingDown, UserPlus, Users,
} from 'lucide-react'
import PageHeader from '@/components/admin/PageHeader'
import type { SignupGroup, SignupGroups } from '@/lib/signup-groups'

/**
 * The page that answers the questions nothing was counting.
 *
 * Deliberately split into two halves. Ground truth is computed from the tables
 * and is true all the way back to March. Recorded steps come from usage_events
 * and only exist from the day instrumentation shipped, so the page says so
 * rather than rendering an empty state that reads like a real zero.
 */

type Funnel = {
  windowDays: number
  recordedEvents: number
  groundTruth: {
    accounts: number; connected: number; published: number; paying: number
    neverConnected: number; connectedNeverPublished: number
    // Of connected / published: people whose connection or post is gone now.
    connectedEarlier?: number; publishedDeleted?: number
    internalExcluded?: number
  }
  platformCounts: { platform: string; count: number }[]
  steps: { step: string; users: number; fires: number }[]
  connectByPlatform: { platform: string; clicked: number; succeeded: number }[]
  failures: { reason: string; count: number }[]
  publishFailures: { platform: string; reason: string; posts: number; users: number }[]
  publishFailuresError?: string | null
  onboardingSteps: { step: string; fires: number }[]
  signupSources: { label: string; users: number }[]
  signupLandings: { label: string; users: number }[]
  signupsBeforeSourceTracking: number
  signupGroups?: SignupGroups | null
  signupGroupsError?: string | null
  firstPublish?: {
    signups: number; within1h: number; within24h: number; ever: number; tooRecent: number
    byLanding: { label: string; signups: number; within24h: number; ever: number }[]
    byAction: { label: string; signups: number; within24h: number; ever: number }[]
  }
}

function Label({ children }: { children: React.ReactNode }) {
  return <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">{children}</span>
}

function Panel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-edge bg-panel ${className}`}>{children}</div>
}

/** One rung of the funnel, with the drop from the rung above it. */
function Rung({
  icon: Icon, label, value, total, prev, tone = 'neutral',
}: {
  icon: typeof Users; label: string; value: number; total: number
  prev?: number; tone?: 'neutral' | 'good' | 'bad'
}) {
  const pctOfTotal = total > 0 ? (value / total) * 100 : 0
  const drop = prev !== undefined && prev > 0 ? ((prev - value) / prev) * 100 : null
  const colour = tone === 'good' ? 'text-jade' : tone === 'bad' ? 'text-alert' : 'text-ink-high'
  const bar    = tone === 'good' ? 'bg-jade' : tone === 'bad' ? 'bg-alert' : 'bg-amber'
  return (
    <div className="flex items-center gap-4 px-5 py-4 border-b border-edge last:border-b-0">
      <Icon className={`h-4 w-4 shrink-0 ${colour}`} strokeWidth={1.75} />
      <div className="min-w-0 flex-1">
        <div className="text-sm text-ink-high">{label}</div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-raised">
          <div className={`h-full rounded-full ${bar}`} style={{ width: `${Math.max(pctOfTotal, value > 0 ? 1.5 : 0)}%` }} />
        </div>
      </div>
      <div className="shrink-0 text-right">
        <div className={`font-mono text-2xl font-semibold tabular-nums ${colour}`}>{value.toLocaleString()}</div>
        {drop !== null && drop > 0 && (
          <div className="font-mono text-[10px] tabular-nums text-alert">&minus;{drop.toFixed(0)}%</div>
        )}
      </div>
    </div>
  )
}

function Bars({ rows, empty }: { rows: { label: string; a: number; b?: number }[]; empty: string }) {
  if (!rows.length) return <p className="px-5 py-4 text-xs text-ink-faint">{empty}</p>
  const max = Math.max(...rows.map(r => r.a), 1)
  return (
    <div className="flex flex-col gap-3 px-5 py-4">
      {rows.map(r => (
        <div key={r.label} className="grid grid-cols-[minmax(90px,150px)_1fr_auto] items-center gap-3">
          <span className="truncate text-xs capitalize text-ink-body">{r.label}</span>
          <span className="relative h-2 overflow-hidden rounded-full bg-raised">
            <span className="absolute inset-y-0 left-0 rounded-full bg-amber/35" style={{ width: `${(r.a / max) * 100}%` }} />
            {r.b !== undefined && (
              <span className="absolute inset-y-0 left-0 rounded-full bg-jade" style={{ width: `${(r.b / max) * 100}%` }} />
            )}
          </span>
          <span className="font-mono text-xs tabular-nums text-ink-muted">
            {r.b !== undefined ? `${r.b}/${r.a}` : r.a}
          </span>
        </div>
      ))}
    </div>
  )
}

/** "3/12 25%", or a dash while nobody has had the time yet. */
function Share({ n, of }: { n: number; of: number }) {
  if (of === 0) return <span className="text-ink-faint" title="Nobody has had the time yet">&ndash;</span>
  return <><span className="text-ink-high">{n}</span>/{of} <span className="text-ink-faint">{Math.round((n / of) * 100)}%</span></>
}

function GroupTable({ name, rows }: { name: string; rows: (SignupGroup & { note?: string })[] }) {
  return (
    <div className="overflow-x-auto border-b border-edge">
      <table className="w-full min-w-[620px] text-left">
        <thead>
          <tr>{[name, 'Signed up', 'Connected', 'Scheduled', 'Published', 'Came back'].map(h => (
            <th key={h} scope="col" className="px-3 pb-2 pt-4 font-normal first:pl-5 last:pr-5"><Label>{h}</Label></th>
          ))}</tr>
        </thead>
        <tbody className="font-mono text-xs tabular-nums text-ink-muted">
          {rows.map(g => (
            <tr key={g.label} className="border-t border-edge align-top">
              <th scope="row" className="px-3 py-2.5 pl-5 font-normal text-ink-body">
                {g.label}
                {g.note && <span className="block text-[11px] text-ink-faint">{g.note}</span>}
              </th>
              <td className="px-3 py-2.5 text-ink-high">{g.signups}</td>
              <td className="whitespace-nowrap px-3 py-2.5"><Share n={g.connected} of={g.ready} /></td>
              <td className="whitespace-nowrap px-3 py-2.5"><Share n={g.scheduled} of={g.ready} /></td>
              <td className="whitespace-nowrap px-3 py-2.5"><Share n={g.published} of={g.ready} /></td>
              <td className="whitespace-nowrap px-3 py-2.5 pr-5"><Share n={g.returned} of={g.returnReady} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function AdminFunnelPage() {
  const [data, setData]   = useState<Funnel | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [days, setDays]   = useState(30)

  useEffect(() => {
    setData(null); setError(null)
    fetch(`/api/admin/funnel?days=${days}`)
      .then(async r => (r.ok ? r.json() : Promise.reject(new Error((await r.json()).error ?? r.statusText))))
      .then(setData)
      .catch((e: Error) => setError(e.message))
  }, [days])

  const g = data?.groundTruth

  return (
    <div>
      <div>
        <PageHeader sub="Ground truth comes from the tables and covers every account. Recorded steps come from instrumentation and only exist from the day each one shipped." />

        {error && (
          <Panel className="mb-6 border-alert/40 bg-alert/[0.07] p-5">
            <p className="text-sm text-alert">Could not load: {error}</p>
          </Panel>
        )}

        {!data && !error && <p className="text-sm text-ink-faint">Loading…</p>}

        {data && g && (
          <div className="flex flex-col gap-5">

            {/* ── Ground truth ─────────────────────────────────────────── */}
            <Panel>
              <div className="border-b border-edge px-5 py-3.5">
                <Label>Ground truth · all time</Label>
              </div>
              <Rung icon={UserPlus}        label="Created an account"     value={g.accounts}  total={g.accounts} />
              <Rung icon={Plug}            label="Connected a platform"   value={g.connected} total={g.accounts} prev={g.accounts}  tone={g.connected / Math.max(g.accounts, 1) < 0.3 ? 'bad' : 'neutral'} />
              <Rung icon={CheckCircle2}    label="Published a post"       value={g.published} total={g.accounts} prev={g.connected} tone={g.published < 5 ? 'bad' : 'good'} />
              <Rung icon={CircleDollarSign} label="Paying"                value={g.paying}    total={g.accounts} prev={g.published} tone={g.paying > 0 ? 'good' : 'neutral'} />
              <p className="px-5 py-3 text-[11px] text-ink-faint">
                Customers only: our {g.internalExcluded ?? 4} accounts are left out. &ldquo;Connected&rdquo; and
                &ldquo;published&rdquo; mean ever
                {(g.connectedEarlier ?? 0) > 0 && <>, including {g.connectedEarlier} who connected and later lost or removed every connection</>}
                {(g.publishedDeleted ?? 0) > 0 && <>, and {g.publishedDeleted} who published and later deleted the post</>}
                . A post counts as published when it reached at least one platform. Paying means a plan other than free, including a paid year that was cancelled and is running out.
              </p>
            </Panel>

            <div className="grid gap-5 sm:grid-cols-2">
              <Panel className="p-5">
                <Label>Stuck before connecting</Label>
                <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-alert">{g.neverConnected}</p>
                <p className="mt-1 text-xs text-ink-muted">
                  Signed up, never linked a platform. This is the reactivation audience —
                  <code className="ml-1 font-mono text-[11px] text-ink-body">POST /api/admin/reactivate</code>
                </p>
              </Panel>
              <Panel className="p-5">
                <Label>Connected, never posted</Label>
                <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-amber">{g.connectedNeverPublished}</p>
                <p className="mt-1 text-xs text-ink-muted">
                  Got through the hard part and stopped anyway. Worth an email before anyone else.
                </p>
              </Panel>
            </div>

            <Panel>
              <div className="border-b border-edge px-5 py-3.5">
                <Label>Connected accounts by platform</Label>
              </div>
              <Bars
                rows={data.platformCounts.map(p => ({ label: p.platform, a: p.count }))}
                empty="No connected accounts yet."
              />
            </Panel>

            {/* ── Why posts fail, from the posts themselves ────────────── */}
            <Panel>
              <div className="border-b border-edge px-5 py-3.5">
                <Label>Why posts failed · last {data.windowDays} days · external users</Label>
              </div>
              {data.publishFailuresError ? (
                <p className="px-5 py-4 text-xs text-alert">Could not load failed posts: {data.publishFailuresError}</p>
              ) : data.publishFailures.length === 0 ? (
                <p className="px-5 py-4 text-xs text-ink-faint">No failed posts in this window.</p>
              ) : (
                <div className="flex flex-col">
                  {data.publishFailures.map(f => (
                    <div key={`${f.platform}|${f.reason}`} className="flex items-start justify-between gap-4 border-b border-edge px-5 py-2.5 last:border-b-0">
                      <span className="text-xs text-ink-body">
                        <span className="font-mono capitalize text-ink-high">{f.platform}</span>
                        <span className="ml-2">{f.reason}</span>
                      </span>
                      <span className="shrink-0 font-mono text-xs tabular-nums text-alert">
                        {f.users} user{f.users === 1 ? '' : 's'} · {f.posts}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <p className="border-t border-edge px-5 py-3 text-[11px] text-ink-faint">
                Posts from Compose's Post Now only started saving a reason on Oct 2, 2026. Older failures read "No reason recorded".
              </p>
            </Panel>

            {/* ── Sign-up weeks, read at the same age ──────────────────── */}
            <Panel className="min-w-0">
              <div className="border-b border-edge px-5 py-3.5">
                <Label>Each week&apos;s sign-ups at the same age · last 12 weeks</Label>
              </div>
              {data.signupGroups ? (
                <>
                  <GroupTable name="Week of" rows={data.signupGroups.weeks.map(w => ({ ...w, note: w.sources.map(s => `${s.label} ${s.signups}`).join(', ') }))} />
                  <GroupTable name="Came from" rows={data.signupGroups.sources} />
                </>
              ) : (
                <p className="px-5 py-4 text-xs text-alert">Could not load: {data.signupGroupsError ?? 'no answer'}</p>
              )}
              <p className="px-5 py-3 text-[11px] text-ink-faint">
                Connected, scheduled and published are in the first 7 days, out of the people who have had 7 days.
                Came back means they scheduled or sent something themselves on days 8 to 14, out of the people who have
                had 14. Posts that went out by themselves don&apos;t count as coming back. Weeks start on Monday, UTC.
              </p>
            </Panel>

            {/* ── Recorded ─────────────────────────────────────────────── */}
            <div className="mt-4 flex items-center justify-between">
              <Label>Recorded steps · last {data.windowDays} days</Label>
              <div className="flex gap-1.5">
                {[7, 30, 90].map(d => (
                  <button
                    key={d}
                    onClick={() => setDays(d)}
                    className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-all ${
                      days === d ? 'border-amber/40 bg-amber/15 text-amber' : 'border-edge text-ink-muted hover:text-ink-high'
                    }`}
                  >{d}d</button>
                ))}
              </div>
            </div>

            {data.recordedEvents === 0 ? (
              <Panel className="p-5">
                <p className="text-sm text-ink-body">Nothing recorded yet.</p>
                <p className="mt-1.5 text-xs text-ink-muted">
                  Instrumentation shipped today, so this fills in from here. The ground truth above
                  is unaffected and covers every account since March.
                </p>
              </Panel>
            ) : (
              <>
                {data.firstPublish && (
                  <Panel>
                    <div className="border-b border-edge px-5 py-3.5">
                      <Label>First post within 24 hours of signing up</Label>
                    </div>
                    <div className="grid grid-cols-2 border-b border-edge sm:grid-cols-4">
                      {[
                        ['Signups', data.firstPublish.signups],
                        ['Posted within 1 h', data.firstPublish.within1h],
                        ['Posted within 24 h', data.firstPublish.within24h],
                        ['Posted ever', data.firstPublish.ever],
                      ].map(([label, value]) => (
                        <div key={label as string} className="px-5 py-4">
                          <p className="font-mono text-2xl tabular-nums text-ink-high">{value}</p>
                          <p className="text-[11px] text-ink-faint">
                            {label}
                            {label !== 'Signups' && data.firstPublish!.signups > 0 && (
                              <> ({Math.round(((value as number) / data.firstPublish!.signups) * 100)}%)</>
                            )}
                          </p>
                        </div>
                      ))}
                    </div>
                    {([['First thing they did', data.firstPublish.byAction], ['First page they landed on', data.firstPublish.byLanding]] as const).map(([name, groups]) => groups.length > 0 && (
                      <div key={name} className="flex flex-col gap-2 border-b border-edge px-5 py-4 last:border-0">
                        <div className="flex items-center justify-between gap-3">
                          <Label>{name}</Label>
                          <Label>24 h / ever / signups</Label>
                        </div>
                        {groups.map(l => (
                          <div key={l.label} className="flex items-center justify-between gap-3">
                            <span className="min-w-0 truncate font-mono text-xs text-ink-body" title={l.label}>{l.label}</span>
                            <span className="shrink-0 font-mono text-xs tabular-nums text-ink-muted">
                              {l.within24h} / {l.ever} / {l.signups}
                            </span>
                          </div>
                        ))}
                      </div>
                    ))}
                    <p className="border-t border-edge px-5 py-3 text-[11px] text-ink-faint">
                      Outside accounts created in this window and at least a day old.
                      {data.firstPublish.tooRecent > 0 && (
                        <> {data.firstPublish.tooRecent} newer signup{data.firstPublish.tooRecent === 1 ? ' is' : 's are'} left
                        out until their first day is over.</>
                      )}
                    </p>
                  </Panel>
                )}

                {/* Top of the funnel. Recorded on the first page a visitor
                    lands on (lib/attribution.ts), not only on /signup. */}
                <Panel>
                  <div className="border-b border-edge px-5 py-3.5">
                    <Label>Where signups came from</Label>
                  </div>
                  {data.signupSources.length === 0 ? (
                    <p className="px-5 py-4 text-xs text-ink-faint">
                      No signups with a recorded source in this window yet. Sources are recorded from Oct 14, 2026.
                    </p>
                  ) : (
                    <div className="grid sm:grid-cols-2">
                      <div className="sm:border-r sm:border-edge">
                        <p className="px-5 pt-4"><Label>Source</Label></p>
                        <Bars rows={data.signupSources.map(s => ({ label: s.label, a: s.users }))} empty="" />
                      </div>
                      <div className="border-t border-edge sm:border-t-0">
                        <p className="px-5 pt-4"><Label>First page they landed on</Label></p>
                        <div className="flex flex-col gap-2 px-5 py-4">
                          {data.signupLandings.map(l => (
                            <div key={l.label} className="flex items-center justify-between gap-3">
                              <span className="truncate font-mono text-xs text-ink-body" title={l.label}>{l.label}</span>
                              <span className="shrink-0 font-mono text-xs tabular-nums text-ink-muted">{l.users}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                  <p className="border-t border-edge px-5 py-3 text-[11px] text-ink-faint">
                    Distinct signups, external only. &ldquo;(no referrer)&rdquo; means a direct visit, a bookmark, an app
                    that strips referrers, or a declined cookie banner.
                    {data.signupsBeforeSourceTracking > 0 && (
                      <> {data.signupsBeforeSourceTracking} signup{data.signupsBeforeSourceTracking === 1 ? '' : 's'} in
                      this window came before sources were recorded and are not shown.</>
                    )}
                  </p>
                </Panel>

                <Panel>
                  <div className="border-b border-edge px-5 py-3.5">
                    <Label>Connect: clicked vs succeeded</Label>
                  </div>
                  <Bars
                    rows={data.connectByPlatform.map(p => ({ label: p.platform, a: p.clicked, b: p.succeeded }))}
                    empty="No connect attempts recorded in this window."
                  />
                  <p className="border-t border-edge px-5 py-3 text-[11px] text-ink-faint">
                    Amber is intent, jade is outcome. The gap is people who clicked Connect and never came back.
                  </p>
                </Panel>

                {data.failures.length > 0 && (
                  <Panel>
                    <div className="border-b border-edge px-5 py-3.5"><Label>Why connects failed</Label></div>
                    <div className="flex flex-col">
                      {data.failures.map(f => (
                        <div key={f.reason} className="flex items-center justify-between border-b border-edge px-5 py-2.5 last:border-b-0">
                          <span className="font-mono text-xs text-ink-body">{f.reason}</span>
                          <span className="font-mono text-xs tabular-nums text-alert">{f.count}</span>
                        </div>
                      ))}
                    </div>
                  </Panel>
                )}

                {data.onboardingSteps.length > 0 && (
                  <Panel>
                    <div className="border-b border-edge px-5 py-3.5 flex items-center gap-2">
                      <TrendingDown className="h-3.5 w-3.5 text-ink-faint" />
                      <Label>Onboarding drop-off by step</Label>
                    </div>
                    <Bars rows={data.onboardingSteps.map(s => ({ label: `Step ${s.step}`, a: s.fires }))} empty="" />
                  </Panel>
                )}

                <Panel>
                  <div className="border-b border-edge px-5 py-3.5"><Label>All steps · distinct users</Label></div>
                  <div className="flex flex-col">
                    {data.steps.map(s => (
                      <div key={s.step} className="flex items-center justify-between border-b border-edge px-5 py-2.5 last:border-b-0">
                        <span className="font-mono text-xs text-ink-body">{s.step}</span>
                        <span className="font-mono text-xs tabular-nums text-ink-muted">
                          <span className="text-ink-high">{s.users}</span> users · {s.fires} fires
                        </span>
                      </div>
                    ))}
                    {/* Steps that only started being recorded recently. Before that date
                        the absence means "not measured", never "zero", so say so. */}
                    {/* Zero in the window is a real zero once the step was being
                        recorded for the whole window; before that it is unknown. */}
                    {Object.keys(RECORDED_FROM).filter(name => !data.steps.some(s => s.step === name || s.step === `funnel_${name}`)).map(name => (
                      <div key={name} className="flex items-center justify-between border-b border-edge px-5 py-2.5 last:border-b-0">
                        <span className="font-mono text-xs text-ink-body">{name}</span>
                        <span className="font-mono text-xs text-ink-muted">
                          {Date.now() - data.windowDays * 86_400_000 < Date.parse(RECORDED_FROM[name])
                            ? `0 · recorded from ${RECORDED_FROM[name]}`
                            : '0 in this window'}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="border-t border-edge px-5 py-3 text-xs text-ink-muted">
                    Composer steps ({NEW_EVENTS.join(', ')}) are recorded from {NEW_EVENTS_SINCE} onward, and
                    Video Studio steps ({TIKTOK_EVENTS.join(', ')}) from {TIKTOK_EVENTS_SINCE}, and the
                    onboarding starter save ({STARTER_EVENTS.join(', ')}) from {STARTER_EVENTS_SINCE}, and
                    free tool posts ({TOOL_EVENTS.join(', ')}) from {TOOL_EVENTS_SINCE}, and the
                    Claude/ChatGPT connector ({MCP_EVENTS.join(', ')}) from {MCP_EVENTS_SINCE}.
                    Anything earlier was not measured, so read a missing number there as unknown, not zero.
                  </p>
                </Panel>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// Composer steps added after the rest of the funnel. See lib/analytics.ts.
const NEW_EVENTS = ['compose_left', 'draft_created', 'post_attempted', 'post_failed', 'starter_built']
const NEW_EVENTS_SINCE = 'Sep 24, 2026'

// Where TikTok-only users stop. Most people who connect anything connect only TikTok.
const TIKTOK_EVENTS = [
  'tiktok_studio_opened', 'tiktok_video_rejected', 'tiktok_video_added',
  'tiktok_post_attempted', 'tiktok_post_blocked', 'tiktok_post_done', 'tiktok_post_failed',
]
const TIKTOK_EVENTS_SINCE = 'Oct 15, 2026'

// Whether the onboarding starter post was used as written, edited, or built
// from the one-sentence helper. Recorded only after the save succeeds.
const STARTER_EVENTS = ['starter_saved']
const STARTER_EVENTS_SINCE = 'Nov 3, 2026'

// A free tool's "Schedule this post": pressed, then opened as the visitor's
// post in onboarding or Compose. /api/track only stores signed-in events, so
// tool_draft_saved here counts signed-in presses; GA4 sees everyone's.
const TOOL_EVENTS = ['tool_draft_saved', 'tool_draft_used']
const TOOL_EVENTS_SINCE = 'Nov 4, 2026'

// The MCP connector (Claude, ChatGPT): saw the consent screen, approved, denied.
// Each tool call after that is a usage_events row (mcp_call, with client_id).
const MCP_EVENTS = ['mcp_consent_viewed', 'mcp_connected', 'mcp_denied']
const MCP_EVENTS_SINCE = 'Dec 18, 2026'

// The day each later step started being recorded.
const RECORDED_FROM: Record<string, string> = Object.fromEntries([
  ...NEW_EVENTS.map(e => [e, NEW_EVENTS_SINCE]),
  ...TIKTOK_EVENTS.map(e => [e, TIKTOK_EVENTS_SINCE]),
  ...STARTER_EVENTS.map(e => [e, STARTER_EVENTS_SINCE]),
  ...TOOL_EVENTS.map(e => [e, TOOL_EVENTS_SINCE]),
  ...MCP_EVENTS.map(e => [e, MCP_EVENTS_SINCE]),
])
