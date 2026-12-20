// The share cards for /milestones and /built (1200x630), drawn with next/og.
// Served at /milestones/share.png and /built/share.png: a .png path skips the
// proxy (its matcher excludes images) and is not under /api, which robots.txt
// disallows, so X's card fetcher can read it.
import { ImageResponse } from 'next/og'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export const SHARE_CARD_SIZE = { width: 1200, height: 630 }

export interface CardTile { value: string; label: string }

export function shareCard(opts: { kicker: string; title: string; tiles: CardTile[]; footer: string; cacheSeconds: number }) {
  const tomo = `data:image/svg+xml;base64,${readFileSync(join(process.cwd(), 'public/tomo/desk-celebrating.svg')).toString('base64')}`
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: '#0D0B0A', padding: 56, fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 720 }}>
          <div style={{ fontSize: 24, color: '#EAC020', letterSpacing: 4, textTransform: 'uppercase' }}>{opts.kicker}</div>
          <div style={{ fontSize: 64, fontWeight: 800, color: '#fff', marginTop: 8, lineHeight: 1.05 }}>{opts.title}</div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={tomo} width={330} height={220} alt="" />
      </div>
      <div style={{ display: 'flex', gap: 20, marginTop: 32 }}>
        {opts.tiles.map((t) => (
          <div key={t.label} style={{ display: 'flex', flexDirection: 'column', background: '#1A1714', border: '2px solid #3A322B', borderRadius: 24, padding: '22px 28px', minWidth: 230 }}>
            <div style={{ fontSize: 60, fontWeight: 800, color: '#fff', lineHeight: 1 }}>{t.value}</div>
            <div style={{ fontSize: 24, color: '#B7A99A', marginTop: 10 }}>{t.label}</div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 'auto' }}>
        <div style={{ fontSize: 26, color: '#D8CBBE' }}>{opts.footer}</div>
        <div style={{ fontSize: 28, fontWeight: 700, color: '#EAC020' }}>socialmate.studio</div>
      </div>
    </div>,
    { ...SHARE_CARD_SIZE, headers: { 'Cache-Control': `public, max-age=${opts.cacheSeconds}, s-maxage=${opts.cacheSeconds}` } },
  )
}
