'use client'

import { useEffect, useState } from 'react'
import { X as CloseIcon, Check } from 'lucide-react'
import PlatformIcon from '@/components/landing/PlatformIcon'
import { track } from '@/lib/analytics'
import {
  looksLikeBotToken, extractBotToken, tokenFormatProblem, addToChannelLink, addToGroupLink, failCode,
  saveTelegramDraft, readTelegramDraft, clearTelegramDraft,
  type TelegramFailCode,
} from '@/lib/telegram-setup'
import type { TelegramChat } from '@/lib/telegram-chat'

interface TelegramConnectModalProps {
  onSuccess: (username: string, channelSaved: boolean) => void
  onClose: () => void
  workspaceId?: string | null
  /** Whose form this is. Without it, the place isn't kept across a reload. */
  userId?: string | null
}

type Step = 1 | 2 | 3

// Three steps with a check after each, so a wrong token is caught before the
// person goes off to add the bot to a channel (lib/telegram-setup.ts says why).
export default function TelegramConnectModal({ onSuccess, onClose, workspaceId, userId }: TelegramConnectModalProps) {
  const [draft] = useState(() => readTelegramDraft(userId, workspaceId ?? null))
  const [step, setStep] = useState<Step>(draft?.step ?? 1)
  const [botToken, setBotToken] = useState(draft?.botToken ?? '')
  const [botName, setBotName] = useState<string | null>(draft?.botName ?? null)
  // Channels Telegram says the bot was added to; empty means type it instead.
  const [found, setFound] = useState<TelegramChat[]>([])
  const [typing, setTyping] = useState(false)
  const [chat, setChat] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Kept while they are away in Telegram; gone once the form closes for any
  // reason short of the browser dropping the page.
  useEffect(() => {
    if (userId) saveTelegramDraft({ userId, workspaceId: workspaceId ?? null, step: step === 1 ? 1 : 2, botToken, botName })
  }, [userId, workspaceId, step, botToken, botName])
  useEffect(() => () => clearTelegramDraft(), [])

  function close() {
    track('connect_failed', { platform: 'telegram', reason: 'closed', step })
    onClose()
  }

  function fail(code: TelegramFailCode, message: string, atStep: Step) {
    setError(message)
    track('connect_failed', { platform: 'telegram', reason: code, step: atStep })
  }

  async function checkToken() {
    setError(null)
    const token = extractBotToken(botToken)
    if (token !== botToken) setBotToken(token)
    if (!token) return fail('empty_token', 'Paste the token @BotFather sent you.', 1)
    if (!looksLikeBotToken(token)) {
      return fail('bad_token_format', tokenFormatProblem(token), 1)
    }
    setLoading(true)
    try {
      const res = await fetch('/api/accounts/telegram/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ botToken: token, workspaceId: workspaceId ?? null, check: 'token' }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) return fail(failCode(data.code), data.error || 'Telegram did not accept that token.', 1)
      setBotName(data.username || data.name || null)
      setStep(2)
    } catch {
      fail('unreachable', "Couldn't reach Telegram. Try again.", 1)
    } finally {
      setLoading(false)
    }
  }

  // The bot was added: ask Telegram where, so nobody types a channel's address.
  async function findChannel() {
    setError(null)
    setLoading(true)
    let chats: TelegramChat[] = []
    try {
      const res = await fetch('/api/accounts/telegram/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ botToken: botToken.trim(), workspaceId: workspaceId ?? null, check: 'chats' }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok && Array.isArray(data.chats)) chats = data.chats
    } catch {
      // Typing the channel still works, and connect() reports a real outage.
    } finally {
      setLoading(false)
    }
    setFound(chats)
    setTyping(chats.length === 0)
    setChat(chats.length === 1 ? chats[0].id : '')
    setStep(3)
  }

  async function connect() {
    setError(null)
    const target = chat.trim()
    if (!target) return fail('empty_chat', typing ? 'Type the channel or group your bot posts to, like @yourchannel.' : 'Pick where your posts should go.', 3)
    setLoading(true)
    try {
      const res = await fetch('/api/accounts/telegram/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ botToken: botToken.trim(), workspaceId: workspaceId ?? null, chat: target }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        const code = failCode(data.code)
        // A bot that isn't in the channel yet is a step 2 problem: send them back.
        const notAdded = code === 'not_admin' || code === 'chat_not_found' || code === 'is_the_bot'
        if (notAdded) setStep(2)
        return fail(code, data.error || 'Connection failed. Try again.', notAdded ? 2 : 3)
      }
      onSuccess(data.username, data.channelSaved === true)
    } catch {
      fail('unreachable', 'Something went wrong. Please try again.', 3)
    } finally {
      setLoading(false)
    }
  }

  const input = 'w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2.5 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-sky-500 transition-colors'
  const primary = 'flex-1 min-h-[44px] py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors'
  const secondary = 'flex-1 min-h-[44px] py-2.5 rounded-lg border border-gray-600 text-gray-400 text-sm hover:border-gray-500 hover:text-white transition-colors'
  const linkButton = 'flex items-center justify-center text-center min-h-[44px] px-3 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-300 text-sm font-medium hover:bg-sky-500/25 transition-colors'
  const handle = botName ? `@${botName.replace(/^@/, '')}` : 'your bot'

  return (
    // Above the cookie bar (z-50), which covered the buttons on a phone.
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[60] p-4">
      <div className="bg-gray-900 border border-gray-700 rounded-xl w-full max-w-md max-h-[90dvh] overflow-y-auto p-6 space-y-5">

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-sky-500/10 flex items-center justify-center">
              <PlatformIcon name="telegram" size={20} />
            </div>
            <div>
              <h2 className="text-white font-semibold text-base">Connect Telegram</h2>
              <p className="text-gray-400 text-xs">Step {step} of 3, about two minutes</p>
            </div>
          </div>
          <button onClick={close} aria-label="Close" className="p-3 -m-3 text-gray-500 hover:text-white transition-colors">
            <CloseIcon size={20} strokeWidth={2} />
          </button>
        </div>

        <ol className="flex gap-2" aria-label="Progress">
          {(['Create a bot', 'Add it to your channel', 'Connect'] as const).map((label, i) => (
            <li key={label} className={`flex-1 h-1.5 rounded-full ${i + 1 <= step ? 'bg-sky-500' : 'bg-gray-700'}`} title={label} />
          ))}
        </ol>

        {step === 1 && (
          <div className="space-y-4">
            <div>
              <h3 className="text-white text-sm font-semibold">1. Create a bot</h3>
              <p className="text-gray-400 text-xs mt-1">
                Open @BotFather, send <span className="text-gray-200 font-medium">/newbot</span>, pick a name, and it replies with a token. Copy that reply and paste it here.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <a href="https://t.me/BotFather" target="_blank" rel="noopener noreferrer" className={linkButton} onClick={() => track('connect_clicked', { platform: 'telegram', step: 1, target: 'botfather' })}>Open in Telegram</a>
              {/* Desktop visitors gave up here most: Telegram is often not open on the computer. */}
              <a href="https://web.telegram.org/k/#@BotFather" target="_blank" rel="noopener noreferrer" className={linkButton} onClick={() => track('connect_clicked', { platform: 'telegram', step: 1, target: 'botfather' })}>Telegram Web</a>
            </div>
            <div>
              <label htmlFor="tg-token" className="block text-sm text-gray-300 mb-1.5">Bot token</label>
              <input
                id="tg-token" type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false}
                placeholder="123456789:ABCdefGHIjklMNOpqrSTUvwxYZ"
                value={botToken} onChange={e => setBotToken(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && checkToken()}
                className={input}
              />
              <p className="text-xs text-gray-500 mt-1.5">Pasting the whole BotFather message is fine; we keep only the token.</p>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-medium">
              <Check size={14} strokeWidth={2.5} /> Found {handle}
            </div>
            <div>
              <h3 className="text-white text-sm font-semibold">2. Add {handle} to your channel</h3>
              <p className="text-gray-400 text-xs mt-1">
                Tap the button for where you post. Telegram asks which channel or group, then asks to make {handle} an admin with permission to post. Say yes.
              </p>
            </div>
            {botName ? (
              <div className="grid grid-cols-2 gap-2">
                <a href={addToChannelLink(botName)} target="_blank" rel="noopener noreferrer" className={linkButton} onClick={() => track('connect_clicked', { platform: 'telegram', step: 2, target: 'channel' })}>Add to a channel</a>
                <a href={addToGroupLink(botName)} target="_blank" rel="noopener noreferrer" className={linkButton} onClick={() => track('connect_clicked', { platform: 'telegram', step: 2, target: 'group' })}>Add to a group</a>
              </div>
            ) : (
              <p className="text-xs text-gray-400">In your channel: Settings, Administrators, Add Admin, then search for your bot.</p>
            )}
            <p className="text-xs text-gray-500">If the buttons do nothing on this computer, do it on your phone: channel settings, Administrators, Add Admin, search {handle}.</p>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h3 className="text-white text-sm font-semibold">3. {found.length === 1 && !typing ? 'Is this the right place?' : 'Where should posts go?'}</h3>
            {found.length > 0 && !typing ? (
              <>
                <div role="radiogroup" aria-label="Channel or group" className="space-y-2">
                  {found.map(c => (
                    <button
                      key={c.id} type="button" role="radio" aria-checked={chat === c.id} onClick={() => setChat(c.id)}
                      className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-lg border text-left text-sm transition-colors ${chat === c.id ? 'border-sky-500 bg-sky-500/15 text-white' : 'border-gray-600 text-gray-300 hover:border-gray-500'}`}
                    >
                      <span className="flex-1 min-w-0 truncate font-medium">{c.title}</span>
                      <span className="text-xs text-gray-400">{c.type === 'channel' ? 'Channel' : 'Group'}</span>
                      {chat === c.id && <Check size={16} strokeWidth={2.5} className="text-sky-400" />}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => { setTyping(true); setChat(''); setError(null) }} className="min-h-[44px] text-xs text-sky-300 hover:underline">Not listed? Type it instead</button>
              </>
            ) : (
              <>
                {found.length === 0 && (
                  <p className="text-gray-400 text-xs">
                    We couldn&apos;t see {handle} in a channel or group yet. If you just added it, look again. Otherwise type where it posts.
                  </p>
                )}
                <div>
                  <label htmlFor="tg-chat" className="block text-sm text-gray-300 mb-1.5">Channel or group</label>
                  <input
                    id="tg-chat" type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false}
                    placeholder="@yourchannel"
                    value={chat} onChange={e => setChat(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && connect()}
                    className={input}
                  />
                  <p className="text-xs text-gray-500 mt-1.5">A public channel&apos;s @name. For a private one, open any post in it, choose Copy Link, and paste that. Not your bot&apos;s name.</p>
                </div>
                <button type="button" onClick={findChannel} disabled={loading} className={`${linkButton} w-full disabled:opacity-50`}>Look again</button>
              </>
            )}
          </div>
        )}

        {error && (
          <div role="alert" className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-sm text-red-400">{error}</div>
        )}

        <div className="flex gap-3 pt-1">
          {step === 1 ? (
            <button onClick={close} className={secondary}>Cancel</button>
          ) : (
            <button onClick={() => { setError(null); setStep((step - 1) as Step) }} className={secondary}>Back</button>
          )}
          {step === 1 && <button onClick={checkToken} disabled={loading} className={primary}>{loading ? 'Checking...' : 'Check token'}</button>}
          {step === 2 && <button onClick={findChannel} disabled={loading} className={primary}>{loading ? 'Looking...' : 'I added it'}</button>}
          {step === 3 && <button onClick={connect} disabled={loading} className={primary}>{loading ? 'Checking...' : 'Connect'}</button>}
        </div>
      </div>
    </div>
  )
}
