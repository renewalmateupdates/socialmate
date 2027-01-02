'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Bug, CheckCircle2, Lightbulb, Mailbox, MessageCircle, Trash2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import PageHeader from '@/components/admin/PageHeader'
import { PAYOUTS_OPEN } from '@/lib/partner-payouts'

// ─── Types ─────────────────────────────────────────────────────────────────

interface AffiliateActivity {
  affiliate_id: string
  last_referral_at: string | null
  total_conversions: number
  active_conversions: number
}

interface AffiliateProfile {
  id: string
  email: string
  full_name: string | null
  status: string
  commission_rate: number
  active_referral_count: number
  total_earnings_cents: number
  available_balance_cents: number
  paid_out_cents: number
  lifetime_earnings_cents: number
  w9_required: boolean
  w9_submitted: boolean
  w9_forfeiture_deadline: string | null
  w9_funds_forfeited: boolean
  stripe_account_id: string | null
  stripe_account_status: string | null
  tos_agreed: boolean
  onboarding_completed: boolean
  notes: string | null
  created_at: string
  // Activity fields merged in after fetch
  last_referral_at?: string | null
  total_conversions?: number
  active_conversions?: number
}

interface PayoutRequest {
  id: string
  affiliate_id: string
  amount_cents: number
  status: string
  requested_at: string
  paid_at?: string | null
  stripe_transfer_id?: string | null
  notes?: string | null
  affiliate_email?: string
}

interface FeedbackItem {
  id: string
  user_id: string | null
  type: string
  message: string
  email: string | null
  created_at: string
}

interface RevenueStats {
  gross_revenue_cents: number
  total_commissions_cents: number
  net_to_joshua_cents: number
  pending_payouts_cents: number
  forfeited_cents: number
  sm_give_cents: number
}

interface ListingItem {
  id: string
  name: string
  tagline: string
  url: string
  category: string
  status: string
  applicant_name: string
  applicant_email: string
  mission_statement: string | null
  why_apply: string | null
  smgive_donated_cents: number
  admin_notes: string | null
  created_at: string
}

// ─── Helpers ───────────────────────────────────────────────────────────────

function cents(n: number) { return `$${(n / 100).toFixed(2)}` }

const STATUS_BADGE: Record<string, { bg: string; color: string }> = {
  pending:    { bg: 'rgba(245,158,11,0.15)', color: '#F59E0B' },
  active:     { bg: 'rgba(34,197,94,0.15)',  color: '#22c55e' },
  suspended:  { bg: 'rgba(249,115,22,0.15)', color: '#f97316' },
  terminated: { bg: 'rgba(239,68,68,0.15)',  color: '#ef4444' },
  requested:  { bg: 'rgba(124,58,237,0.15)', color: '#7C3AED' },
  approved:   { bg: 'rgba(34,197,94,0.15)',  color: '#22c55e' },
  paid:       { bg: 'rgba(34,197,94,0.15)',  color: '#22c55e' },
  rejected:   { bg: 'rgba(239,68,68,0.15)',  color: '#ef4444' },
}

function StatusBadge({ status }: { status: string }) {
  const s = STATUS_BADGE[status] ?? { bg: 'rgba(107,114,128,0.15)', color: '#6b7280' }
  return (
    <span style={{
      background: s.bg, color: s.color, fontSize: 11, fontWeight: 700,
      padding: '3px 8px', borderRadius: 6, textTransform: 'capitalize',
    }}>
      {status}
    </span>
  )
}

const dark    = 'transparent'
const surface = 'var(--color-panel)'
const border  = 'var(--color-edge)'
const muted   = 'var(--color-ink-muted)'
const gold    = '#F59E0B'
const purple  = '#B79BFF'

// ─── Component ─────────────────────────────────────────────────────────────

export default function AdminPartnersClient() {
  const router = useRouter()

  const [affiliates, setAffiliates]     = useState<AffiliateProfile[]>([])
  const [payouts, setPayouts]           = useState<PayoutRequest[]>([])
  const [sending, setSending]           = useState<{ id: string; reference: string } | null>(null)
  const [stats, setStats]               = useState<RevenueStats | null>(null)
  const [feedback, setFeedback]         = useState<FeedbackItem[]>([])
  const [listings, setListings]         = useState<ListingItem[]>([])
  const [loading, setLoading]           = useState(true)
  const [listingActionLoading, setListingActionLoading] = useState(false)
  const [activeTab, setActiveTab]       = useState<'affiliates' | 'payouts' | 'revenue' | 'invite' | 'feedback' | 'listings'>('affiliates')
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [selected, setSelected]         = useState<AffiliateProfile | null>(null)

  // Warning email
  const [warnLoading, setWarnLoading]   = useState(false)
  const [warnResult, setWarnResult]     = useState<string | null>(null)

  function openAffiliate(a: AffiliateProfile) {
    setSelected(a)
    setWarnResult(null)
    setAllPromosResult(null)
    setConfirmRemove(false)
  }

  // Invite form
  const [inviteEmail, setInviteEmail]     = useState('')
  const [inviteCode, setInviteCode]       = useState('')
  const [inviteLoading, setInviteLoading] = useState(false)
  const [inviteResult, setInviteResult]   = useState<string | null>(null)

  // Action
  const [actionLoading, setActionLoading] = useState(false)
  const [actionNote, setActionNote]       = useState('')
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [removeLoading, setRemoveLoading] = useState(false)
  const [deletingFeedbackId, setDeletingFeedbackId] = useState<string | null>(null)

  // Promo code gen
  const [promoCode, setPromoCode]             = useState('')
  const [promoDiscount, setPromoDiscount]     = useState('20')
  const [promoMonths, setPromoMonths]         = useState('3')
  const [promoLoading, setPromoLoading]       = useState(false)
  const [allPromosLoading, setAllPromosLoading] = useState(false)
  const [allPromosResult, setAllPromosResult] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => { fetchAll() }, [])

  async function fetchAll() {
    setLoading(true)
    setLoadError(null)
    const [a, p, s, f, l, act] = await Promise.all([
      fetch('/api/partners/stats?admin=true').then(r => r.json()),
      fetch('/api/partners/payout?admin=true').then(r => r.json()),
      fetch('/api/partners/stats?admin=true&type=revenue').then(r => r.json()),
      fetch('/api/feedback').then(r => r.json()).catch(() => ({ feedback: [] })),
      fetch('/api/listings/admin').then(r => r.json()).catch(() => ({ listings: [] })),
      fetch('/api/admin/affiliates/activity').then(r => r.json()).catch(() => ({ activity: [] })),
    ])
    if (a.forbidden || a.error || s.error) {
      setLoadError(a.forbidden ? 'Unauthorized' : a.error ?? s.error)
      setLoading(false)
      return
    }

    // Build a lookup map of activity by affiliate_id
    const activityMap = new Map<string, AffiliateActivity>()
    for (const row of (act.activity ?? []) as AffiliateActivity[]) {
      activityMap.set(row.affiliate_id, row)
    }

    // Merge activity into each affiliate profile
    const merged: AffiliateProfile[] = (a.affiliates ?? []).map((aff: AffiliateProfile) => {
      const actData = activityMap.get(aff.id)
      return actData
        ? { ...aff, last_referral_at: actData.last_referral_at, total_conversions: actData.total_conversions, active_conversions: actData.active_conversions }
        : { ...aff, last_referral_at: null, total_conversions: 0, active_conversions: 0 }
    })

    setAffiliates(merged)
    setPayouts(p.payouts ?? [])
    setStats(s.revenue ?? null)
    setFeedback(f.feedback ?? [])
    setListings(l.listings ?? [])
    setLoading(false)
  }

  async function updateListingStatus(id: string, status: string, admin_notes?: string) {
    setListingActionLoading(true)
    await fetch('/api/listings/admin', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status, admin_notes }),
    })
    await fetchAll()
    setListingActionLoading(false)
  }

  async function sendPaymentLink(id: string) {
    setListingActionLoading(true)
    const res  = await fetch('/api/listings/admin', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action: 'send_payment_link' }),
    })
    const data = await res.json()
    if (res.ok) {
      alert(`Payment link sent to applicant!\n\nDirect link (backup):\n${data.checkoutUrl}`)
    } else {
      alert(`Error: ${data.error}`)
    }
    await fetchAll()
    setListingActionLoading(false)
  }

  async function sendInvite() {
    if (!inviteEmail.trim()) return
    setInviteLoading(true)
    setInviteResult(null)
    const res = await fetch('/api/partners/invite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: inviteEmail.trim(), code: inviteCode.trim() || undefined }),
    })
    const json = await res.json()
    setInviteResult(res.ok ? `✓ Invite sent to ${inviteEmail}` : `Error: ${json.error}`)
    if (res.ok) { setInviteEmail(''); setInviteCode('') }
    setInviteLoading(false)
  }

  async function updateAffiliateStatus(id: string, status: string) {
    setActionLoading(true)
    const res = await fetch('/api/partners/stats', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status, notes: actionNote }),
    })
    if (res.ok) { setSelected(null); setActionNote(''); await fetchAll() }
    setActionLoading(false)
  }

  async function removeAffiliate(id: string) {
    setRemoveLoading(true)
    const res = await fetch(`/api/partners/stats?id=${id}`, { method: 'DELETE' })
    if (res.ok) { setSelected(null); setConfirmRemove(false); await fetchAll() }
    else { alert('Failed to remove affiliate — check console'); }
    setRemoveLoading(false)
  }

  async function deleteFeedback(id: string) {
    setDeletingFeedbackId(id)
    await fetch(`/api/feedback?id=${id}`, { method: 'DELETE' })
    setFeedback(prev => prev.filter(f => f.id !== id))
    setDeletingFeedbackId(null)
  }

  async function answerPayout(id: string, action: 'approve' | 'reject' | 'sent' | 'not_sent', reference?: string) {
    setActionLoading(true)
    const res = await fetch('/api/partners/payout', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action, reference }),
    }).catch(() => null)
    if (res?.ok) setSending(null)
    else alert((await res?.json().catch(() => null))?.error ?? 'Nothing changed. Try again.')
    await fetchAll()
    setActionLoading(false)
  }

  function extractBase(email: string): string {
    return email.split('@')[0].replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 8)
  }

  async function generatePromoCode() {
    if (!selected) return
    setPromoLoading(true)
    await fetch('/api/partners/stats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'generate_promo',
        affiliate_id: selected.id,
        code: promoCode,
        discount_value: Number(promoDiscount),
        duration_months: Number(promoMonths),
      }),
    })
    setPromoLoading(false)
    setPromoCode('')
    await fetchAll()
  }

  async function generateAllPromos() {
    if (!selected) return
    setAllPromosLoading(true)
    setAllPromosResult(null)
    const res = await fetch('/api/partners/stats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'generate_all_promos',
        affiliate_id: selected.id,
        email_prefix: extractBase(selected.email),
      }),
    })
    const json = await res.json()
    if (res.ok) {
      setAllPromosResult(`✓ Created ${json.created} codes${json.skipped > 0 ? `, ${json.skipped} already existed` : ''} — Stripe promotion codes generated`)
    } else {
      setAllPromosResult(`Error: ${json.error}`)
    }
    setAllPromosLoading(false)
    await fetchAll()
  }

  async function sendWarningEmail() {
    if (!selected) return
    setWarnLoading(true)
    setWarnResult(null)
    const res = await fetch('/api/admin/affiliates/warn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        affiliate_id:    selected.id,
        affiliate_email: selected.email,
        affiliate_name:  selected.full_name,
      }),
    })
    const json = await res.json()
    if (res.ok) {
      setWarnResult('Warning sent')
    } else {
      setWarnResult(`Error: ${json.error}`)
    }
    setWarnLoading(false)
    // Refresh so the new note shows up if we later re-open modal
    await fetchAll()
  }

  const filtered = filterStatus === 'all'
    ? affiliates
    : affiliates.filter(a => a.status === filterStatus)

  const counts = {
    all:        affiliates.length,
    pending:    affiliates.filter(a => a.status === 'pending').length,
    active:     affiliates.filter(a => a.status === 'active').length,
    suspended:  affiliates.filter(a => a.status === 'suspended').length,
    terminated: affiliates.filter(a => a.status === 'terminated').length,
  }

  const pendingPayouts = payouts.filter(p => p.status === 'requested' || p.status === 'approved')

  if (loading) {
    return (
      <div style={{ minHeight: '50vh', background: dark, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: 32, height: 32, borderRadius: '50%', border: `3px solid ${gold}`, borderTopColor: 'transparent', animation: 'spin 0.7s linear infinite' }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    )
  }

  if (loadError) {
    const expired = loadError === 'Unauthorized'
    return (
      <div style={{ minHeight: '50vh', background: dark, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center', maxWidth: 400, padding: 32 }}>
          <p style={{ fontSize: 16, fontWeight: 700, color: '#f87171', marginBottom: 8 }}>{expired ? 'Session expired' : 'Not loaded'}</p>
          <p style={{ fontSize: 13, color: muted, marginBottom: 20 }}>{expired ? 'Your admin session timed out. Sign out and sign back in to reload this page.' : loadError}</p>
          <button
            onClick={() => window.location.reload()}
            style={{ padding: '10px 20px', background: gold, color: '#000', fontWeight: 700, fontSize: 13, borderRadius: 8, border: 'none', cursor: 'pointer' }}
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div>

      <PageHeader sub="Manage partners, payouts and invites">
        {pendingPayouts.length > 0 && (
          <span style={{ background: 'rgba(245,158,11,0.15)', color: gold, fontSize: 12, fontWeight: 700, padding: '6px 10px', borderRadius: 4, border: `1px solid rgba(245,158,11,0.3)` }}>
            {pendingPayouts.length} payout{pendingPayouts.length > 1 ? 's' : ''} to answer or send
          </span>
        )}
      </PageHeader>

      <div>

        {/* Revenue overview */}
        {stats && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 14, marginBottom: 32 }}>
            {[
              { label: 'Gross Revenue',     value: cents(stats.gross_revenue_cents),      color: '#f1f1f1' },
              { label: 'Affiliate Payouts', value: cents(stats.total_commissions_cents),   color: gold },
              { label: 'Net to Joshua',     value: cents(stats.net_to_joshua_cents),       color: '#22c55e' },
              { label: 'Pending Payouts',   value: cents(stats.pending_payouts_cents),     color: purple },
              { label: 'SM-Give Allocation',value: cents(stats.sm_give_cents),             color: '#60a5fa' },
            ].map(s => (
              <div key={s.label} style={{ background: surface, border: `1px solid ${border}`, borderRadius: 12, padding: '16px 18px' }}>
                <div style={{ fontSize: 18, fontWeight: 800, color: s.color, letterSpacing: '-0.02em' }}>{s.value}</div>
                <div style={{ fontSize: 11, color: muted, marginTop: 3, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{s.label}</div>
              </div>
            ))}
          </div>
        )}

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 4, background: '#070C11', borderRadius: 6, padding: 4, marginBottom: 28, width: 'fit-content', maxWidth: '100%', flexWrap: 'wrap' }}>
          {[
            { key: 'affiliates', label: `Affiliates (${affiliates.length})` },
            { key: 'payouts',    label: `Payouts${pendingPayouts.length > 0 ? ` (${pendingPayouts.length})` : ''}` },
            { key: 'revenue',    label: 'Revenue' },
            { key: 'feedback',   label: `Feedback${feedback.length > 0 ? ` (${feedback.length})` : ''}` },
            { key: 'listings',   label: `Stax${listings.filter(l => l.status === 'pending').length > 0 ? ` (${listings.filter(l => l.status === 'pending').length})` : ''}` },
            { key: 'invite',     label: 'Send Invite' },
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              style={{
                padding: '8px 16px', borderRadius: 8, border: 'none', cursor: 'pointer',
                fontSize: 13, fontWeight: 700, fontFamily: 'inherit',
                background: activeTab === tab.key ? 'rgb(92 225 255 / .14)' : 'transparent',
                color: activeTab === tab.key ? '#f1f1f1' : muted,
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* AFFILIATES TAB */}
        {activeTab === 'affiliates' && (
          <div>
            {/* Filter */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 20 }}>
              {Object.entries(counts).map(([k, n]) => (
                <button
                  key={k}
                  onClick={() => setFilterStatus(k)}
                  style={{
                    padding: '5px 12px', borderRadius: 8, border: `1px solid ${filterStatus === k ? gold : border}`,
                    background: filterStatus === k ? 'rgba(245,158,11,0.1)' : 'transparent',
                    color: filterStatus === k ? gold : muted,
                    fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                  }}
                >
                  {k} ({n})
                </button>
              ))}
            </div>

            {/* Table */}
            <div style={{ background: surface, border: `1px solid ${border}`, borderRadius: 14, overflowX: 'auto' }}>
              <table style={{ width: '100%', minWidth: 860, borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: `1px solid ${border}` }}>
                    {['Affiliate', 'Status', 'Last Referral', 'Referrals', 'Active', 'Lifetime', 'Available', 'W-9', 'Stripe', 'Actions'].map(h => (
                      <th key={h} style={{ textAlign: 'left', padding: '14px 16px', fontSize: 11, color: muted, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(a => (
                    <tr key={a.id} style={{ borderTop: `1px solid ${border}` }}>
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ fontWeight: 700, color: '#f1f1f1', fontSize: 13 }}>{a.full_name || '(no name)'}</div>
                        <div style={{ fontSize: 11, color: muted, marginTop: 1 }}>{a.email}</div>
                      </td>
                      <td style={{ padding: '14px 16px' }}><StatusBadge status={a.status} /></td>
                      <td style={{ padding: '14px 16px' }}>
                        {a.last_referral_at
                          ? <span style={{ fontSize: 12, color: '#d1d5db' }}>{new Date(a.last_referral_at).toLocaleDateString()}</span>
                          : <span style={{ fontSize: 12, color: gold, fontWeight: 700 }}>Never</span>}
                      </td>
                      <td style={{ padding: '14px 16px', color: '#d1d5db' }}>{a.total_conversions ?? 0}</td>
                      <td style={{ padding: '14px 16px', color: '#22c55e', fontWeight: 700 }}>{a.active_conversions ?? 0}</td>
                      <td style={{ padding: '14px 16px', color: gold, fontWeight: 700 }}>{cents(a.lifetime_earnings_cents)}</td>
                      <td style={{ padding: '14px 16px', color: '#22c55e' }}>{cents(a.available_balance_cents)}</td>
                      <td style={{ padding: '14px 16px' }}>
                        {a.w9_submitted
                          ? <span style={{ fontSize: 11, color: '#22c55e', fontWeight: 700 }}>✓ Filed</span>
                          : a.w9_required
                          ? <span style={{ fontSize: 11, color: '#f87171', fontWeight: 700 }}>⚠ Required</span>
                          : <span style={{ fontSize: 11, color: muted }}>—</span>}
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        {a.stripe_account_status
                          ? <StatusBadge status={a.stripe_account_status} />
                          : <span style={{ fontSize: 11, color: muted }}>—</span>}
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <button
                          onClick={() => openAffiliate(a)}
                          style={{
                            padding: '5px 10px', borderRadius: 6, border: `1px solid ${border}`,
                            background: 'transparent', color: muted, fontSize: 11,
                            fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                          }}
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={10} style={{ padding: '32px', textAlign: 'center', color: muted, fontSize: 13 }}>No affiliates found</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* PAYOUTS TAB */}
        {activeTab === 'payouts' && (
          <div style={{ background: surface, border: `1px solid ${border}`, borderRadius: 14, overflowX: 'auto' }}>
            <p style={{ margin: 0, padding: '14px 16px', fontSize: 13, color: muted, lineHeight: 1.6 }}>
              {PAYOUTS_OPEN
                ? <>Approve checks Stripe for refunds first. Then send the money yourself in Stripe, and press &ldquo;Mark as sent&rdquo; with the transfer ID. Nothing here moves money.</>
                : <>Payouts are switched off. Partners can&apos;t ask for one, and nothing can be approved or marked as sent. Commissions are still recorded.</>}
            </p>
            <table style={{ width: '100%', minWidth: 620, borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: `1px solid ${border}` }}>
                  {['Affiliate', 'Amount', 'Status', 'Requested', 'Actions'].map(h => (
                    <th key={h} style={{ textAlign: 'left', padding: '14px 16px', fontSize: 11, color: muted, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {payouts.map(p => (
                  <tr key={p.id} style={{ borderTop: `1px solid ${border}` }}>
                    <td style={{ padding: '14px 16px', color: '#d1d5db' }}>{p.affiliate_email ?? p.affiliate_id.slice(0, 8)}</td>
                    <td style={{ padding: '14px 16px', color: gold, fontWeight: 700 }}>{cents(p.amount_cents)}</td>
                    <td style={{ padding: '14px 16px' }}><StatusBadge status={p.status} /></td>
                    <td style={{ padding: '14px 16px', color: muted }}>{new Date(p.requested_at).toLocaleDateString()}</td>
                    <td style={{ padding: '14px 16px' }}>
                      {p.status === 'requested' && (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            onClick={() => answerPayout(p.id, 'approve')}
                            disabled={actionLoading}
                            style={{
                              padding: '5px 10px', borderRadius: 6, border: 'none',
                              background: 'rgba(34,197,94,0.15)', color: '#22c55e',
                              fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
                            }}
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => answerPayout(p.id, 'reject')}
                            disabled={actionLoading}
                            style={{
                              padding: '5px 10px', borderRadius: 6, border: 'none',
                              background: 'rgba(239,68,68,0.15)', color: '#ef4444',
                              fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
                            }}
                          >
                            Reject
                          </button>
                        </div>
                      )}
                      {p.status === 'approved' && (
                        <form
                          onSubmit={e => { e.preventDefault(); if (sending?.id === p.id) void answerPayout(p.id, 'sent', sending.reference); else setSending({ id: p.id, reference: '' }) }}
                          style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}
                        >
                          {sending?.id === p.id && (
                            <input
                              autoFocus
                              aria-label="Stripe transfer ID, or how you sent it"
                              placeholder="tr_... or how you sent it"
                              value={sending.reference}
                              onChange={e => setSending({ id: p.id, reference: e.target.value })}
                              style={{ padding: '5px 10px', borderRadius: 6, border: `1px solid ${border}`, background: 'transparent', color: '#d1d5db', fontSize: 12, minWidth: 190, fontFamily: 'inherit' }}
                            />
                          )}
                          <button
                            type="submit"
                            disabled={actionLoading}
                            style={{
                              padding: '5px 10px', borderRadius: 6, border: 'none',
                              background: 'rgba(34,197,94,0.15)', color: '#22c55e',
                              fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
                            }}
                          >
                            {sending?.id === p.id ? 'Save' : 'Mark as sent'}
                          </button>
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => { if (sending?.id === p.id) setSending(null); else if (confirm('Only if the money was not sent: this puts it back on their balance. They are not emailed.')) void answerPayout(p.id, 'not_sent') }}
                            style={{
                              padding: '5px 10px', borderRadius: 6, border: 'none',
                              background: 'rgba(239,68,68,0.15)', color: '#ef4444',
                              fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
                            }}
                          >
                            {sending?.id === p.id ? 'Back' : 'Not sent'}
                          </button>
                        </form>
                      )}
                      {p.status === 'paid' && (
                        <span style={{ color: muted, fontSize: 12 }}>
                          {p.paid_at ? new Date(p.paid_at).toLocaleDateString() : ''} {p.stripe_transfer_id ?? p.notes ?? ''}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {payouts.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ padding: '32px', textAlign: 'center', color: muted, fontSize: 13 }}>No payout requests</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* REVENUE TAB */}
        {activeTab === 'revenue' && stats && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 24 }}>
            <div style={{ background: surface, border: `1px solid ${border}`, borderRadius: 14, padding: 28 }}>
              <h3 style={{ margin: '0 0 20px', fontSize: 14, fontWeight: 700, color: '#f1f1f1' }}>Revenue Breakdown</h3>
              {[
                { label: 'Gross Revenue (all subscriptions)',  value: cents(stats.gross_revenue_cents),     color: '#f1f1f1' },
                { label: 'Total Affiliate Commissions',        value: `−${cents(stats.total_commissions_cents)}`, color: '#f87171' },
                { label: 'Net Revenue to Gilgamesh LLC',       value: cents(stats.net_to_joshua_cents),     color: '#22c55e' },
              ].map(row => (
                <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: `1px solid ${border}` }}>
                  <span style={{ fontSize: 13, color: muted }}>{row.label}</span>
                  <span style={{ fontSize: 14, fontWeight: 700, color: row.color }}>{row.value}</span>
                </div>
              ))}
            </div>
            <div style={{ background: surface, border: `1px solid ${border}`, borderRadius: 14, padding: 28 }}>
              <h3 style={{ margin: '0 0 20px', fontSize: 14, fontWeight: 700, color: '#f1f1f1' }}>Unclaimed / Forfeited Funds</h3>
              {[
                { label: 'Pending Payouts (in queue)',    value: cents(stats.pending_payouts_cents), color: purple },
                { label: 'SM-Give Allocation (forfeited)', value: cents(stats.sm_give_cents),        color: '#60a5fa' },
                { label: 'Gilgamesh Share (forfeited)',    value: cents(stats.forfeited_cents - stats.sm_give_cents),  color: '#9ca3af' },
              ].map(row => (
                <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: `1px solid ${border}` }}>
                  <span style={{ fontSize: 13, color: muted }}>{row.label}</span>
                  <span style={{ fontSize: 14, fontWeight: 700, color: row.color }}>{row.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* FEEDBACK TAB */}
        {activeTab === 'feedback' && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#f1f1f1' }}>
                User Feedback Inbox
              </h3>
              <span style={{ fontSize: 12, color: muted }}>{feedback.length} message{feedback.length !== 1 ? 's' : ''}</span>
            </div>
            {feedback.length === 0 ? (
              <div style={{ background: surface, border: `1px solid ${border}`, borderRadius: 14, padding: 40, textAlign: 'center' }}>
                <Mailbox size={32} strokeWidth={1.5} style={{ margin: '0 auto 12px', color: muted }} />
                <p style={{ fontSize: 14, color: muted, margin: 0 }}>No feedback yet. The pink bubble on every page sends messages here.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {feedback.map(item => {
                  const typeColor: Record<string, string> = {
                    bug: '#f87171', feature: '#60a5fa', general: '#a3a3a3',
                  }
                  const typeEmoji: Record<string, LucideIcon> = {
                    bug: Bug, feature: Lightbulb, general: MessageCircle,
                  }
                  return (
                    <div key={item.id} style={{
                      background: surface, border: `1px solid ${border}`,
                      borderRadius: 12, padding: '16px 20px',
                      borderLeft: `3px solid ${typeColor[item.type] ?? 'var(--color-ink-faint)'}`,
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          {(() => { const TypeIcon = typeEmoji[item.type] ?? MessageCircle; return <TypeIcon size={14} strokeWidth={1.75} /> })()}
                          <span style={{
                            fontSize: 10, fontWeight: 700, textTransform: 'uppercase',
                            letterSpacing: '0.08em', color: typeColor[item.type] ?? muted,
                          }}>{item.type}</span>
                          {item.email && (
                            <span style={{ fontSize: 12, color: muted }}>from {item.email}</span>
                          )}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span style={{ fontSize: 11, color: 'var(--color-ink-faint)' }}>
                            {new Date(item.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </span>
                          <button
                            onClick={() => deleteFeedback(item.id)}
                            disabled={deletingFeedbackId === item.id}
                            title="Delete feedback"
                            style={{
                              background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)',
                              color: '#ef4444', borderRadius: 6, padding: '3px 8px',
                              fontSize: 11, fontWeight: 700, cursor: 'pointer',
                              opacity: deletingFeedbackId === item.id ? 0.5 : 1,
                              fontFamily: 'inherit',
                            }}
                          >
                            {deletingFeedbackId === item.id ? '…' : <Trash2 size={12} strokeWidth={2} />}
                          </button>
                        </div>
                      </div>
                      <p style={{ fontSize: 13, color: '#d1d5db', margin: 0, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{item.message}</p>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* LISTINGS TAB */}
        {activeTab === 'listings' && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <div>
                <p style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#f1f1f1' }}>Curated Listing Applications</p>
                <p style={{ margin: '3px 0 0', fontSize: 12, color: muted }}>Review and approve tool applications for the public directory</p>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <span style={{ background: 'rgba(245,158,11,0.15)', color: gold, fontSize: 12, fontWeight: 700, padding: '4px 10px', borderRadius: 20 }}>
                  {listings.filter(l => l.status === 'pending').length} pending
                </span>
                <span style={{ background: 'rgba(34,197,94,0.15)', color: '#22c55e', fontSize: 12, fontWeight: 700, padding: '4px 10px', borderRadius: 20 }}>
                  {listings.filter(l => l.status === 'approved').length} approved
                </span>
              </div>
            </div>
            {listings.length === 0 ? (
              <div style={{ background: surface, border: `1px solid ${border}`, borderRadius: 14, padding: 48, textAlign: 'center' }}>
                <p style={{ margin: 0, fontSize: 14, color: muted }}>No applications yet. Share the listings page to get your first applicants.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {listings.map(listing => (
                  <div key={listing.id} style={{ background: surface, border: `1px solid ${listing.status === 'pending' ? 'rgba(245,158,11,0.4)' : border}`, borderRadius: 14, padding: 20 }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, marginBottom: 12 }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                          <span style={{ fontSize: 15, fontWeight: 800, color: '#f1f1f1' }}>{listing.name}</span>
                          <StatusBadge status={listing.status} />
                          <span style={{ fontSize: 11, color: muted, background: 'rgb(92 225 255 / .14)', padding: '2px 8px', borderRadius: 6, fontWeight: 600 }}>{listing.category}</span>
                        </div>
                        <p style={{ margin: '0 0 6px', fontSize: 13, color: '#9ca3af', fontStyle: 'italic' }}>{listing.tagline}</p>
                        <div style={{ display: 'flex', gap: 16, fontSize: 12, color: muted }}>
                          <span>By: <span style={{ color: '#d1d5db', fontWeight: 600 }}>{listing.applicant_name}</span></span>
                          <span>{listing.applicant_email}</span>
                          <a href={listing.url} target="_blank" rel="noopener noreferrer" style={{ color: '#60a5fa', textDecoration: 'none' }}>{listing.url}</a>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {/* Primary action: approve + send payment link */}
                        {listing.status === 'pending' && (
                          <button
                            onClick={() => sendPaymentLink(listing.id)}
                            disabled={listingActionLoading}
                            style={{ padding: '6px 14px', borderRadius: 8, border: 'none', background: '#22c55e', color: '#000', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', opacity: listingActionLoading ? 0.6 : 1, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                          >
                            <CheckCircle2 size={13} strokeWidth={2} /> Approve & Send Payment Link
                          </button>
                        )}
                        {/* Resend link if already approved but maybe they didn't pay */}
                        {listing.status === 'approved' && (
                          <button
                            onClick={() => sendPaymentLink(listing.id)}
                            disabled={listingActionLoading}
                            style={{ padding: '6px 14px', borderRadius: 8, border: `1px solid rgba(34,197,94,0.4)`, background: 'transparent', color: '#22c55e', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', opacity: listingActionLoading ? 0.6 : 1 }}
                          >
                            Resend Payment Link
                          </button>
                        )}
                        {listing.status !== 'rejected' && (
                          <button
                            onClick={() => updateListingStatus(listing.id, 'rejected')}
                            disabled={listingActionLoading}
                            style={{ padding: '6px 14px', borderRadius: 8, border: 'none', background: 'rgba(239,68,68,0.15)', color: '#f87171', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', opacity: listingActionLoading ? 0.6 : 1 }}
                          >
                            Reject
                          </button>
                        )}
                        {listing.status !== 'pending' && (
                          <button
                            onClick={() => updateListingStatus(listing.id, 'pending')}
                            disabled={listingActionLoading}
                            style={{ padding: '6px 14px', borderRadius: 8, border: `1px solid ${border}`, background: 'transparent', color: muted, fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', opacity: listingActionLoading ? 0.6 : 1 }}
                          >
                            Reset
                          </button>
                        )}
                      </div>
                    </div>
                    {(listing.mission_statement || listing.why_apply) && (
                      <div style={{ background: '#070C11', borderRadius: 10, padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {listing.mission_statement && (
                          <div>
                            <p style={{ margin: '0 0 3px', fontSize: 11, color: muted, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Mission</p>
                            <p style={{ margin: 0, fontSize: 12, color: '#d1d5db', lineHeight: 1.6 }}>{listing.mission_statement}</p>
                          </div>
                        )}
                        {listing.why_apply && (
                          <div>
                            <p style={{ margin: '0 0 3px', fontSize: 11, color: muted, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Why Apply</p>
                            <p style={{ margin: 0, fontSize: 12, color: '#d1d5db', lineHeight: 1.6 }}>{listing.why_apply}</p>
                          </div>
                        )}
                      </div>
                    )}
                    <p style={{ margin: '10px 0 0', fontSize: 11, color: muted }}>Applied {new Date(listing.created_at).toLocaleDateString()}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* INVITE TAB */}
        {activeTab === 'invite' && (
          <div style={{ maxWidth: 500 }}>
            <div style={{ background: surface, border: `1px solid ${border}`, borderRadius: 14, padding: 32 }}>
              <h3 style={{ margin: '0 0 8px', fontSize: 16, fontWeight: 800, color: '#f1f1f1' }}>Send Affiliate Invite</h3>
              <p style={{ fontSize: 13, color: muted, margin: '0 0 24px', lineHeight: 1.6 }}>
                Type any email address to send a branded invite. They'll receive an Accept/Decline email with a 7-day expiry link.
              </p>
              <div style={{ display: 'flex', gap: 10 }}>
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={e => setInviteEmail(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && sendInvite()}
                  placeholder="partner@example.com"
                  style={{
                    flex: 1, padding: '10px 14px', borderRadius: 10,
                    background: '#070C11', border: `1px solid ${border}`,
                    color: '#f1f1f1', fontSize: 14, outline: 'none', fontFamily: 'inherit',
                  }}
                />
                <input
                  aria-label="Code that becomes theirs (optional)"
                  value={inviteCode}
                  onChange={e => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="Their code (optional)"
                  style={{ width: 170, padding: '10px 14px', borderRadius: 10, background: '#070C11', border: `1px solid ${border}`, color: '#f1f1f1', fontSize: 14, outline: 'none', fontFamily: 'inherit' }}
                />
                <button
                  onClick={sendInvite}
                  disabled={inviteLoading || !inviteEmail.trim()}
                  style={{
                    padding: '10px 20px', borderRadius: 10, border: 'none',
                    background: `linear-gradient(135deg, #B45309, #7C3AED)`,
                    color: '#fff', fontSize: 13, fontWeight: 700,
                    cursor: inviteEmail ? 'pointer' : 'not-allowed',
                    opacity: inviteLoading ? 0.6 : 1, flexShrink: 0,
                    fontFamily: 'inherit',
                  }}
                >
                  {inviteLoading ? 'Sending...' : 'Send Invite'}
                </button>
              </div>
              {inviteResult && (
                <p style={{
                  marginTop: 14, fontSize: 13, fontWeight: 600,
                  color: inviteResult.startsWith('✓') ? '#22c55e' : '#f87171',
                }}>
                  {inviteResult}
                </p>
              )}
            </div>
          </div>
        )}

      </div>

      {/* ── AFFILIATE MANAGEMENT DRAWER ─────────────────────────── */}
      {selected && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)',
          display: 'flex', alignItems: 'flex-end', justifyContent: 'flex-end',
          zIndex: 50,
        }} onClick={() => setSelected(null)}>
          <div
            onClick={e => e.stopPropagation()}
            style={{
              width: 'min(440px, 100vw)', height: '100dvh', background: '#0A1118',
              borderLeft: `1px solid ${border}`, overflowY: 'auto',
              padding: 28,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#f1f1f1' }}>Manage Affiliate</h3>
              <button
                onClick={() => setSelected(null)}
                style={{ background: 'none', border: 'none', color: muted, fontSize: 20, cursor: 'pointer', lineHeight: 1 }}
              >×</button>
            </div>

            {/* Profile info */}
            <div style={{ background: surface, borderRadius: 12, padding: 18, marginBottom: 20, border: `1px solid ${border}` }}>
              <p style={{ margin: '0 0 4px', fontSize: 15, fontWeight: 800, color: '#f1f1f1' }}>{selected.full_name || '(no name)'}</p>
              <p style={{ margin: '0 0 12px', fontSize: 13, color: muted }}>{selected.email}</p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <StatusBadge status={selected.status} />
                {selected.w9_required && !selected.w9_submitted && <span style={{ fontSize: 11, color: '#f87171', fontWeight: 700, background: 'rgba(239,68,68,0.1)', padding: '3px 8px', borderRadius: 6 }}>W-9 Required</span>}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 14 }}>
                {[
                  { label: 'Lifetime', value: cents(selected.lifetime_earnings_cents) },
                  { label: 'Available', value: cents(selected.available_balance_cents) },
                  { label: 'Referrals', value: selected.active_referral_count },
                  { label: 'Rate', value: `${(selected.commission_rate * 100).toFixed(0)}%` },
                ].map(s => (
                  <div key={s.label} style={{ background: '#070C11', borderRadius: 8, padding: '10px 12px', border: `1px solid ${border}` }}>
                    <div style={{ fontSize: 14, fontWeight: 800, color: gold }}>{s.value}</div>
                    <div style={{ fontSize: 11, color: muted, marginTop: 2 }}>{s.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Activity summary */}
            <div style={{ background: surface, borderRadius: 12, padding: 18, marginBottom: 20, border: `1px solid ${border}` }}>
              <p style={{ fontSize: 11, color: muted, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 12px' }}>Referral Activity</p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                {[
                  {
                    label: 'Last Referral',
                    value: selected.last_referral_at
                      ? new Date(selected.last_referral_at).toLocaleDateString()
                      : 'Never',
                    color: selected.last_referral_at ? '#f1f1f1' : gold,
                  },
                  { label: 'Total Referrals', value: String(selected.total_conversions ?? 0), color: '#f1f1f1' },
                  { label: 'Active Paying',   value: String(selected.active_conversions ?? 0),  color: '#22c55e' },
                ].map(s => (
                  <div key={s.label} style={{ background: '#070C11', borderRadius: 8, padding: '10px 12px', border: `1px solid ${border}` }}>
                    <div style={{ fontSize: 14, fontWeight: 800, color: s.color }}>{s.value}</div>
                    <div style={{ fontSize: 11, color: muted, marginTop: 2 }}>{s.label}</div>
                  </div>
                ))}
              </div>

              {/* Warning email button */}
              <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button
                  onClick={sendWarningEmail}
                  disabled={warnLoading}
                  style={{
                    width: '100%', padding: '9px', borderRadius: 8, border: `1px solid rgba(245,158,11,0.4)`,
                    background: 'rgba(245,158,11,0.1)', color: gold,
                    fontSize: 12, fontWeight: 700, cursor: warnLoading ? 'not-allowed' : 'pointer',
                    opacity: warnLoading ? 0.6 : 1, fontFamily: 'inherit',
                  }}
                >
                  {warnLoading ? 'Sending...' : warnResult === 'Warning sent' ? 'Warning sent ✓' : 'Send Warning Email'}
                </button>
                {warnResult && (
                  <p style={{
                    margin: 0, fontSize: 12, fontWeight: 600,
                    color: warnResult === 'Warning sent' ? '#22c55e' : '#f87171',
                  }}>
                    {warnResult}
                  </p>
                )}
                <button
                  onClick={() => {
                    if (!confirm(`Deactivate ${selected.full_name || selected.email}'s affiliate account? This will set their status to terminated.`)) return
                    updateAffiliateStatus(selected.id, 'terminated')
                  }}
                  disabled={actionLoading || selected.status === 'terminated'}
                  style={{
                    width: '100%', padding: '9px', borderRadius: 8, border: 'none',
                    background: 'rgba(239,68,68,0.12)', color: '#ef4444',
                    fontSize: 12, fontWeight: 700,
                    cursor: (actionLoading || selected.status === 'terminated') ? 'not-allowed' : 'pointer',
                    opacity: (actionLoading || selected.status === 'terminated') ? 0.4 : 1,
                    fontFamily: 'inherit',
                  }}
                >
                  {selected.status === 'terminated' ? 'Account Deactivated' : 'Deactivate Account'}
                </button>

                {/* ── Permanent Remove ── */}
                {!confirmRemove ? (
                  <button
                    onClick={() => setConfirmRemove(true)}
                    style={{
                      width: '100%', padding: '9px', borderRadius: 8,
                      border: '1px solid rgba(239,68,68,0.3)', background: 'transparent',
                      color: '#ef4444', fontSize: 12, fontWeight: 700,
                      cursor: 'pointer', fontFamily: 'inherit', opacity: 0.7,
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Trash2 size={12} strokeWidth={2} /> Remove Entirely</span>
                  </button>
                ) : (
                  <div style={{ border: '1px solid rgba(239,68,68,0.4)', borderRadius: 8, padding: 12 }}>
                    <p style={{ margin: '0 0 10px', fontSize: 12, color: '#f87171', fontWeight: 600, lineHeight: 1.5 }}>
                      Permanently delete {selected.full_name || selected.email}? This removes them from the partner list and wipes all related promo codes, conversions, and payouts. Cannot be undone.
                    </p>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        onClick={() => removeAffiliate(selected.id)}
                        disabled={removeLoading}
                        style={{
                          flex: 1, padding: '8px', borderRadius: 8, border: 'none',
                          background: '#ef4444', color: '#fff',
                          fontSize: 12, fontWeight: 700,
                          cursor: removeLoading ? 'not-allowed' : 'pointer',
                          opacity: removeLoading ? 0.6 : 1,
                          fontFamily: 'inherit',
                        }}
                      >
                        {removeLoading ? 'Removing...' : 'Yes, Delete Permanently'}
                      </button>
                      <button
                        onClick={() => setConfirmRemove(false)}
                        style={{
                          padding: '8px 14px', borderRadius: 8, border: `1px solid ${border}`,
                          background: 'transparent', color: muted,
                          fontSize: 12, fontWeight: 700,
                          cursor: 'pointer', fontFamily: 'inherit',
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Status actions */}
            <div style={{ marginBottom: 20 }}>
              <p style={{ fontSize: 11, color: muted, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 10px' }}>Update Status</p>
              <textarea
                value={actionNote}
                onChange={e => setActionNote(e.target.value)}
                placeholder="Admin note (optional)"
                rows={2}
                style={{
                  width: '100%', padding: '9px 12px', borderRadius: 8,
                  background: '#070C11', border: `1px solid ${border}`,
                  color: '#f1f1f1', fontSize: 13, resize: 'vertical',
                  boxSizing: 'border-box', marginBottom: 10, fontFamily: 'inherit',
                  outline: 'none',
                }}
              />
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {[
                  { status: 'active',     label: 'Activate',   bg: 'rgba(34,197,94,0.15)',   color: '#22c55e' },
                  { status: 'suspended',  label: 'Suspend',    bg: 'rgba(249,115,22,0.15)',  color: '#f97316' },
                  { status: 'terminated', label: 'Terminate',  bg: 'rgba(239,68,68,0.15)',   color: '#ef4444' },
                ].map(a => (
                  <button
                    key={a.status}
                    onClick={() => updateAffiliateStatus(selected.id, a.status)}
                    disabled={actionLoading || selected.status === a.status}
                    style={{
                      padding: '7px 14px', borderRadius: 8, border: 'none',
                      background: a.bg, color: a.color, fontSize: 12, fontWeight: 700,
                      cursor: selected.status === a.status ? 'not-allowed' : 'pointer',
                      opacity: selected.status === a.status ? 0.4 : 1,
                      fontFamily: 'inherit',
                    }}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Generate promo codes */}
            <div style={{ marginBottom: 20 }}>
              <p style={{ fontSize: 11, color: muted, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 10px' }}>Promo Codes</p>

              {/* Generate all standard codes */}
              <div style={{ background: 'rgba(124,58,237,0.06)', border: `1px solid rgba(124,58,237,0.2)`, borderRadius: 10, padding: 14, marginBottom: 12 }}>
                <p style={{ margin: '0 0 6px', fontSize: 12, fontWeight: 700, color: purple }}>Standard Code Set</p>
                <p style={{ margin: '0 0 10px', fontSize: 11, color: muted, lineHeight: 1.5 }}>
                  Generates 6 codes ({extractBase(selected.email)}1M, 3M, 6M, 1Y, CR1, CR2) and creates matching Stripe promotion codes.
                </p>
                <button
                  onClick={generateAllPromos}
                  disabled={allPromosLoading}
                  style={{
                    width: '100%', padding: '9px', borderRadius: 8, border: 'none',
                    background: `rgba(124,58,237,0.2)`, color: purple,
                    fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
                    opacity: allPromosLoading ? 0.6 : 1,
                  }}
                >
                  {allPromosLoading ? 'Generating...' : 'Generate All Standard Codes'}
                </button>
                {allPromosResult && (
                  <p style={{
                    margin: '8px 0 0', fontSize: 12, fontWeight: 600,
                    color: allPromosResult.startsWith('✓') ? '#22c55e' : '#f87171',
                  }}>
                    {allPromosResult}
                  </p>
                )}
              </div>

              {/* Manual single code */}
              <p style={{ fontSize: 11, color: muted, fontWeight: 600, margin: '0 0 8px' }}>Custom Single Code</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <input
                  value={promoCode} onChange={e => setPromoCode(e.target.value.toUpperCase())}
                  placeholder="PROMO20"
                  style={{ padding: '9px 12px', borderRadius: 8, background: '#070C11', border: `1px solid ${border}`, color: '#f1f1f1', fontSize: 13, outline: 'none', fontFamily: 'monospace' }}
                />
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="number" value={promoDiscount} onChange={e => setPromoDiscount(e.target.value)}
                    placeholder="Discount %"
                    style={{ flex: 1, padding: '9px 12px', borderRadius: 8, background: '#070C11', border: `1px solid ${border}`, color: '#f1f1f1', fontSize: 13, outline: 'none', fontFamily: 'inherit' }}
                  />
                  <input
                    type="number" value={promoMonths} onChange={e => setPromoMonths(e.target.value)}
                    placeholder="Months"
                    style={{ flex: 1, padding: '9px 12px', borderRadius: 8, background: '#070C11', border: `1px solid ${border}`, color: '#f1f1f1', fontSize: 13, outline: 'none', fontFamily: 'inherit' }}
                  />
                </div>
                <button
                  onClick={generatePromoCode}
                  disabled={promoLoading || !promoCode.trim()}
                  style={{
                    padding: '9px', borderRadius: 8, border: 'none',
                    background: `rgba(245,158,11,0.15)`, color: gold,
                    fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
                    opacity: promoLoading || !promoCode.trim() ? 0.6 : 1,
                  }}
                >
                  {promoLoading ? 'Generating...' : 'Generate Code'}
                </button>
              </div>
            </div>

            {/* W-9 info */}
            {selected.w9_required && (
              <div style={{ background: 'rgba(245,158,11,0.06)', border: `1px solid rgba(245,158,11,0.2)`, borderRadius: 10, padding: 16 }}>
                <p style={{ margin: '0 0 6px', fontSize: 12, fontWeight: 700, color: gold }}>W-9 Status</p>
                <p style={{ margin: 0, fontSize: 12, color: muted, lineHeight: 1.6 }}>
                  {selected.w9_submitted
                    ? 'W-9 submitted. Review in Supabase Storage under affiliate-tax-docs.'
                    : `Not submitted. Deadline: ${selected.w9_forfeiture_deadline ? new Date(selected.w9_forfeiture_deadline).toLocaleDateString() : 'N/A'}`}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  )
}
