'use client'
import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { track } from '@/lib/analytics'
import { CONNECT_ROUTES, TEXT_PLATFORMS, TIKTOK, connectsHere } from '@/lib/connect-here'
import { noteConnectLeft } from '@/lib/connect-left'
import { rememberConnectWorkspace } from '@/lib/pending-workspace'
import { clearComposeReturnCookie, clearSetupReturnCookie, setComposeReturnCookie } from '@/lib/setup-state'
import { readTelegramDraft } from '@/lib/telegram-setup'
import PlatformIcon from '@/components/landing/PlatformIcon'

// The forms /accounts and setup use. Loaded when one is opened.
const BlueskyConnectModal  = dynamic(() => import('@/components/BlueskyConnectModal'))
const TelegramConnectModal = dynamic(() => import('@/components/TelegramConnectModal'))
const MastodonConnectModal = dynamic(() => import('@/components/MastodonConnectModal'))

// Telegram sends people to another app to make a bot, and phones drop the page
// meanwhile. Only a form opened here opens again here: one left in setup must not
// cover the box someone came to write in.
const TELEGRAM_OPEN = 'sm_compose_telegram'
const markTelegram = (open: boolean) => {
  try { if (open) sessionStorage.setItem(TELEGRAM_OPEN, '1'); else sessionStorage.removeItem(TELEGRAM_OPEN) } catch { /* storage refused */ }
}
const telegramWasOpen = () => { try { return sessionStorage.getItem(TELEGRAM_OPEN) === '1' } catch { return false } }

type Workspace = { id: string; is_personal?: boolean | null } | null | undefined

/**
 * Connecting without leaving the post behind (Jan 1, 2027). In two weeks six people
 * wrote a post in Compose with nothing connected, and the button sent them to the
 * Accounts page to start over: pick again, connect, find the way back. None of the
 * six posted. Here a form opens over the post, and a consent screen comes back to it
 * (lib/setup-state.ts).
 *
 * Setup's last screen uses it too, for someone who skipped connecting (`where`), and
 * either way a consent screen comes back to the post in Compose.
 *
 * `beforeLeaving` saves the post and answers false when the person has to wait.
 * `holdWords` keeps what is on screen in this tab, for the form that leaves by itself.
 */
export function useConnectHere({ workspace, userId, beforeLeaving, holdWords, onConnected, where = 'compose' }: {
  workspace: Workspace
  userId: string | null
  beforeLeaving: () => Promise<boolean>
  holdWords: () => void
  onConnected: (platform: string) => void
  where?: 'compose' | 'setup_end'
}) {
  const [modal, setModal] = useState<string | null>(null)
  const [leavingFor, setLeavingFor] = useState<string | null>(null)
  const workspaceId = workspace && !workspace.is_personal ? workspace.id : null

  // Back from the consent screen with this page just as it was left.
  useEffect(() => {
    const restored = (e: PageTransitionEvent) => { if (e.persisted) setLeavingFor(null) }
    window.addEventListener('pageshow', restored)
    return () => window.removeEventListener('pageshow', restored)
  }, [])

  useEffect(() => {
    if (userId && telegramWasOpen() && readTelegramDraft(userId, workspaceId)) setModal('telegram')
  }, [userId, workspaceId])

  const connect = async (platform: string) => {
    if (leavingFor) return
    if (platform === TIKTOK.id) {
      track('connect_clicked', { platform, where })
      setLeavingFor(platform)
      rememberConnectWorkspace(workspace)
      // /accounts sends a fresh TikTok on to Video Studio by itself.
      clearComposeReturnCookie()
      clearSetupReturnCookie()
      noteConnectLeft(platform)
      window.location.assign(TIKTOK.route)
      return
    }
    if (!connectsHere(platform)) return
    track('connect_clicked', { platform, where })
    const route = CONNECT_ROUTES[platform]
    if (!route) { markTelegram(platform === 'telegram'); setModal(platform); return }
    setLeavingFor(platform)
    if (!await beforeLeaving()) { setLeavingFor(null); return }
    rememberConnectWorkspace(workspace)
    setComposeReturnCookie(platform)
    noteConnectLeft(platform)
    window.location.assign(route)
  }

  const close = () => { markTelegram(false); setModal(null) }
  const done = (platform: string) => {
    close()
    track('connect_succeeded', { platform, where })
    onConnected(platform)
  }

  const forms = (
    <>
      {modal === 'bluesky' && (
        <BlueskyConnectModal workspaceId={workspaceId} onSuccess={() => done('bluesky')} onClose={close} />
      )}
      {modal === 'telegram' && (
        <TelegramConnectModal workspaceId={workspaceId} userId={userId} onSuccess={() => done('telegram')} onClose={close} />
      )}
      {/* It leaves for the person's own server. What they wrote is already kept in this
          tab (lib/compose-keep.ts), and the cookie brings them back to it. */}
      {modal === 'mastodon' && (
        <MastodonConnectModal workspaceId={workspaceId} onClose={close}
          onLeaving={() => { holdWords(); setComposeReturnCookie('mastodon'); noteConnectLeft('mastodon'); setLeavingFor('mastodon') }} />
      )}
    </>
  )

  return { connect, leavingFor, forms }
}

/** The platforms that take a written post on Free, each a press away. */
export default function ConnectHere({ connect, leavingFor, withX, first, withTikTok = false }: {
  connect: (platform: string) => void
  leavingFor: string | null
  /** X needs Pro or a Booster pack, so it is offered only to someone who can post there. */
  withX: boolean
  /** The platform they already picked, put at the top. */
  first?: string
  withTikTok?: boolean
}) {
  const list = TEXT_PLATFORMS.filter(p => p.id !== 'twitter' || withX)
  const all = withTikTok ? [list[0], TIKTOK, ...list.slice(1)] : list
  return (
    <div className="mt-3 grid gap-2 sm:grid-cols-2">
      {[...all.filter(p => p.id === first), ...all.filter(p => p.id !== first)].map(p => (
        <button key={p.id} type="button" onClick={() => connect(p.id)} disabled={!!leavingFor}
          className="flex min-h-[52px] items-center gap-3 rounded-xl border border-theme bg-surface px-3 py-2 text-left transition-colors hover:border-amber-500 disabled:opacity-60">
          <PlatformIcon name={p.id} size={20} className="flex-shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">{leavingFor === p.id ? `Opening ${p.name}...` : `Connect ${p.name}`}</span>
            <span className="block text-xs text-gray-500 dark:text-gray-400">{p.hint}</span>
          </span>
        </button>
      ))}
    </div>
  )
}
