'use client'
import { ArrowUpRight } from 'lucide-react'
import PageHeader from '@/components/admin/PageHeader'
import { LineChart, RangeAndRefresh, TallyPanel, slotName, useVisits, whole } from '@/components/admin/VisitParts'
import type { Tally, VisitSummary } from '@/lib/visit-summary'

type Answer = { readAt: string; days: number; since: string | null; visits: VisitSummary; signups: { count: number; sources: Tally[]; landings: Tally[] } }

const GA = 'https://analytics.google.com/analytics/web/#/a375382596p513405685'
/** What only these can show. Each needs its own sign-in. */
const ELSEWHERE = [
  { name: 'Google Analytics', href: `${GA}/reports/intelligenthome`, what: 'Visitors who accepted cookies. The property is called RenewalMate Updates' },
  { name: 'Google Analytics, right now', href: `${GA}/realtime/overview`, what: 'The last 30 minutes, on a map' },
  { name: 'Google Search Console', href: 'https://search.google.com/search-console', what: 'What people searched before they clicked' },
  { name: 'Cloudflare', href: 'https://dash.cloudflare.com', what: 'Every request that reached us, robots included' },
  { name: 'Railway', href: 'https://railway.com/dashboard', what: 'The server: memory, processor and logs' },
]

const countries = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['en'], { type: 'region' }) : null
const country = (t: Tally): Tally => {
  if (t.name.length !== 2) return t
  try { return { ...t, name: countries?.of(t.name) ?? t.name } } catch { return t }
}

function Change({ now, before }: { now: number; before: number | undefined }) {
  if (!before) return null
  const percent = Math.round(((now - before) / before) * 100)
  return <p>{percent === 0 ? 'Same as' : `${percent > 0 ? 'Up' : 'Down'} ${Math.abs(percent)}% from`} the stretch before</p>
}

export default function AdminAnalyticsPage() {
  const { days, setDays, data, error, busy, again } = useVisits<Answer>()
  const v = data?.visits
  return (
    <div>
      <PageHeader sub="Everyone who opens the site, counted by us. Our own devices and robots that say so are left out.">
        <RangeAndRefresh days={days} setDays={setDays} busy={busy} again={again} />
      </PageHeader>
      {error && <p className="cmd-note is-bad mb-4" role="alert">{error}</p>}
      {!data && !error && <p className="cmd-note">Reading the visits…</p>}

      {data && v && (
        <div className="cmd-bridge">
          {(!data.since || Date.parse(data.readAt) - Date.parse(data.since) < data.days * 86_400_000) && (
            <p className="cmd-note">
              {data.since ? `Counting began ${new Date(data.since).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}, so earlier days are empty here.` : 'No visits counted yet. Counting begins with the first person who opens the site.'}
              {' '}Vercel counted until Dec 30, 2026.
            </p>
          )}
          <section className="cmd-panel" aria-label="Totals">
            <dl className="cmd-figures">
              <div><dt>Visitors</dt><dd>{whole.format(v.visitors)}</dd><Change now={v.visitors} before={v.before?.visitors} /></div>
              <div><dt>Pages opened</dt><dd>{whole.format(v.views)}</dd><Change now={v.views} before={v.before?.views} /></div>
              <div><dt>Left after one page</dt><dd>{v.bounce === null ? 'None yet' : `${v.bounce}%`}</dd></div>
              <div><dt>Signed up</dt><dd>{whole.format(data.signups.count)}</dd></div>
              <div><dt>Here now</dt><dd>{whole.format(v.now.online)}</dd><p>{whole.format(v.now.halfHour)} in the last half hour</p></div>
            </dl>
            <LineChart label={`Visitors by ${data.days === 1 ? 'hour' : 'day'}`} say={n => `${whole.format(n)} ${n === 1 ? 'visitor' : 'visitors'}`}
              points={v.series.map(p => ({ name: slotName(p.at, data.days), value: p.visitors }))} />
          </section>

          <div className="cmd-tallies">
            <TallyPanel id="pages" title="Pages" note="Visitors" rows={v.pages} />
            <TallyPanel id="sources" title="Where they came from" note="Visitors" rows={v.sources} />
            <TallyPanel id="signup-sources" title="What sign-ups came from" note="Accounts" rows={data.signups.sources} empty="Nobody signed up in this stretch." />
            <TallyPanel id="landings" title="First page sign-ups saw" note="Accounts" rows={data.signups.landings} empty="Nobody signed up in this stretch." />
            <TallyPanel id="countries" title="Countries" note="Visitors" rows={v.countries.map(country)} />
            <TallyPanel id="devices" title="Devices" note="Visitors" rows={v.devices} />
            <TallyPanel id="browsers" title="Browsers" note="Visitors" rows={v.browsers} />
            <TallyPanel id="systems" title="Systems" note="Visitors" rows={v.systems} />
            <TallyPanel id="now" title="Open in the last half hour" note="Visitors" rows={v.now.pages} empty="Nobody just now." />
          </div>

          <section className="cmd-panel" aria-labelledby="elsewhere">
            <div className="cmd-panel-head"><h2 id="elsewhere">On their own pages</h2></div>
            <ul className="cmd-elsewhere">
              {ELSEWHERE.map(e => <li key={e.name}><a href={e.href} target="_blank" rel="noopener noreferrer"><b>{e.name}</b><span>{e.what}</span><ArrowUpRight size={15} aria-hidden="true" /></a></li>)}
            </ul>
          </section>
          <p className="cmd-note">A person is counted once a day, so someone who comes back tomorrow counts again. That is how Vercel counted too.</p>
        </div>
      )}
    </div>
  )
}
