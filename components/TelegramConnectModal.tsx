'use client'

import { useState } from 'react'
import { X as CloseIcon } from 'lucide-react'
import PlatformIcon from '@/components/landing/PlatformIcon'

interface TelegramConnectModalProps {
  onSuccess: (username: string, channelSaved: boolean) => void
  onClose: () => void
  workspaceId?: string | null
}

export default function TelegramConnectModal({ onSuccess, onClose, workspaceId }: TelegramConnectModalProps) {
  const [botToken, setBotToken] = useState('')
  const [chat, setChat] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit() {
    setError(null)

    if (!botToken.trim()) {
      setError('Bot token is required.')
      return
    }
    // Without a channel the bot connects but no post can go out (4 of 16
    // Telegram connections to Dec 17 had none, 3 of them after #893).
    if (!chat.trim()) {
      setError('Add the channel or group your bot posts to (for example @yourchannel). Add the bot there as an admin first.')
      return
    }

    setLoading(true)

    try {
      const res = await fetch('/api/accounts/telegram/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ botToken: botToken.trim(), workspaceId: workspaceId ?? null, chat: chat.trim() }),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || 'Connection failed. Check your bot token.')
        return
      }

      onSuccess(data.username, data.channelSaved === true)
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    // Above the cookie bar (z-50), which covered the buttons on a phone.
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[60] p-4">
      <div className="bg-gray-900 border border-gray-700 rounded-xl w-full max-w-md max-h-[90dvh] overflow-y-auto p-6 space-y-5">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-sky-500/10 flex items-center justify-center">
              <PlatformIcon name="telegram" size={20} />
            </div>
            <div>
              <h2 className="text-white font-semibold text-base">Connect Telegram</h2>
              <p className="text-gray-400 text-xs">Uses a Bot Token from @BotFather</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-3 -m-3 text-gray-500 hover:text-white transition-colors"
          >
            <CloseIcon size={20} strokeWidth={2} />
          </button>
        </div>

        {/* Instructions */}
        <div className="bg-sky-500/10 border border-sky-500/20 rounded-lg p-3 text-xs text-sky-300 space-y-1">
          <p className="font-medium">Two minutes in Telegram:</p>
          <ol className="list-decimal list-inside space-y-1 text-sky-400/80">
            <li>
              Open{' '}
              <a href="https://t.me/BotFather" target="_blank" rel="noopener noreferrer" className="font-medium underline text-sky-300">@BotFather</a>
              , send <span className="font-medium">/newbot</span> and copy the token it gives you (looks like <span className="font-medium">123456:ABC-DEF...</span>)
            </li>
            <li>Add your new bot to your channel or group as an admin</li>
            <li>Paste the token and the channel below</li>
          </ol>
          {/* Desktop visitors gave up here most (4 of 6 to Dec 17, against 1 of
              about 16 on phones): Telegram is often not open on the computer. */}
          <p className="text-sky-400/70 pt-1">
            No Telegram on this computer? Use{' '}
            <a href="https://web.telegram.org/k/#@BotFather" target="_blank" rel="noopener noreferrer" className="underline text-sky-300">Telegram Web</a>
            {' '}or your phone, then paste the token here.
          </p>
        </div>

        {/* Form */}
        <div>
          <label className="block text-sm text-gray-300 mb-1.5">Bot Token</label>
          <input
            type="text"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="123456789:ABCdefGHIjklMNOpqrSTUvwxYZ"
            value={botToken}
            onChange={(e) => setBotToken(e.target.value)}
            className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2.5 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-sky-500 transition-colors"
            onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
          />
        </div>

        <div>
          <label className="block text-sm text-gray-300 mb-1.5">
            Channel or group
          </label>
          <input
            type="text"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="@yourchannel"
            value={chat}
            onChange={(e) => setChat(e.target.value)}
            className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2.5 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-sky-500 transition-colors"
            onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
          />
          <p className="text-xs text-gray-500 mt-1.5">Your bot must be an admin there. This is where your posts go.</p>
        </div>

        {/* Error */}
        {error && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-sm text-red-400">
            {error}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3 pt-1">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-lg border border-gray-600 text-gray-400 text-sm hover:border-gray-500 hover:text-white transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="flex-1 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
          >
            {loading ? 'Connecting...' : 'Connect Bot'}
          </button>
        </div>
      </div>
    </div>
  )
}