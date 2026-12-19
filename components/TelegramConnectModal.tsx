'use client'

import { useState } from 'react'
import { X as CloseIcon, Check } from 'lucide-react'
import PlatformIcon from '@/components/landing/PlatformIcon'
import { track } from '@/lib/analytics'
import {
  looksLikeBotToken, extractBotToken, addToChannelLink, addToGroupLink, failCode,
  type TelegramFailCode,
} from '@/lib/telegram-setup'

interface TelegramConnectModalProps {
  onSuccess: (username: string, channelSaved: boolean) => void
  onClose: () => void
  workspaceId?: string | null
}

type Step = 1 | 2 | 3

// Three steps with a check after each, so a wrong token is caught before the
// person goes off to add the bot to a channel (lib/telegram-setup.ts says why).
export default function TelegramConnectModal({ onSuccess, onClose, workspaceId }: TelegramConnectModalProps) {
  const [step, setStep] = useState<Step>(1)
  const [botToken, setBotToken] = useState('')
  const [botName, setBotName] = useState<string | null>(null)
  const [chat, setChat] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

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
      return fail('bad_token_format', "That doesn't look like a bot token. It's a number, a colon, then a long code, like 123456789:ABCdef...", 1)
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

  async function connect() {
    setError(null)
    const target = chat.trim()
    if (!target) return fail('empty_chat', 'Type the channel or group your bot posts to, like @yourchannel.', 3)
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
        if (code === 'not_admin' || code === 'chat_not_found') setStep(2)
        return fail(code, data.error || 'Connection failed. Try again.', code === 'not_admin' || code === 'chat_not_found' ? 2 : 3)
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
  const linkButton = 'flex items-center justify-center min-h-[44px] px-3 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-300 text-sm font-medium hover:bg-sky-500/25 transition-colors'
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
          <button onClick={onClose} aria-label="Close" className="p-3 -m-3 text-gray-500 hover:text-white transition-colors">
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
              <a href="https://t.me/BotFather" target="_blank" rel="noopener noreferrer" className={linkButton}>Open in Telegram</a>
              {/* Desktop visitors gave up here most: Telegram is often not open on the computer. */}
              <a href="https://web.telegram.org/k/#@BotFather" target="_blank" rel="noopener noreferrer" className={linkButton}>Telegram Web</a>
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
            <div>
              <h3 className="text-white text-sm font-semibold">3. Which channel should posts go to?</h3>
              <p className="text-gray-400 text-xs mt-1">We check that {handle} can post there before saving anything.</p>
            </div>
            <div>
              <label htmlFor="tg-chat" className="block text-sm text-gray-300 mb-1.5">Channel or group</label>
              <input
                id="tg-chat" type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false}
                placeholder="@yourchannel"
                value={chat} onChange={e => setChat(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && connect()}
                className={input}
              />
              <p className="text-xs text-gray-500 mt-1.5">A public channel's @name, or a private one's ID (starts with -100).</p>
            </div>
          </div>
        )}

        {error && (
          <div role="alert" className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-sm text-red-400">{error}</div>
        )}

        <div className="flex gap-3 pt-1">
          {step === 1 ? (
            <button onClick={onClose} className={secondary}>Cancel</button>
          ) : (
            <button onClick={() => { setError(null); setStep((step - 1) as Step) }} className={secondary}>Back</button>
          )}
          {step === 1 && <button onClick={checkToken} disabled={loading} className={primary}>{loading ? 'Checking...' : 'Check token'}</button>}
          {step === 2 && <button onClick={() => { setError(null); setStep(3) }} className={primary}>I added it</button>}
          {step === 3 && <button onClick={connect} disabled={loading} className={primary}>{loading ? 'Checking...' : 'Connect'}</button>}
        </div>
      </div>
    </div>
  )
}
