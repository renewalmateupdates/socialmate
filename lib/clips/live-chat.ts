'use client'
// Reads public Twitch chats from this browser. Twitch lets anyone read a chat
// without signing in by joining under a "justinfan" name; nothing is ever sent
// except which channels to join.
import { parseChatLine, type ChatLine } from './live'

const ADDRESS = 'wss://irc-ws.chat.twitch.tv:443'
export type ChatState = 'connecting' | 'on' | 'lost'

export class LiveChat {
  private socket: WebSocket | null = null
  private channels = new Set<string>()
  private tries = 0
  private timer = 0
  private closed = false
  private onLine: (line: ChatLine) => void
  private onState: (state: ChatState) => void

  constructor(onLine: (line: ChatLine) => void, onState: (state: ChatState) => void) {
    this.onLine = onLine
    this.onState = onState
  }

  set(channels: string[]) {
    const next = new Set(channels)
    const on = this.socket?.readyState === WebSocket.OPEN
    if (on) {
      const leave = Array.from(this.channels).filter(c => !next.has(c)), join = channels.filter(c => !this.channels.has(c))
      if (leave.length) this.send(`PART ${leave.map(c => `#${c}`).join(',')}`)
      if (join.length) this.send(`JOIN ${join.map(c => `#${c}`).join(',')}`)
    }
    this.channels = next
    if (!on && next.size && !this.socket) this.connect()
  }

  close() {
    this.closed = true
    window.clearTimeout(this.timer)
    this.socket?.close()
    this.socket = null
  }

  private send(text: string) { try { this.socket?.send(text) } catch { /* it is closing; the retry joins again */ } }

  private connect() {
    if (this.closed) return
    this.onState('connecting')
    const ws = new WebSocket(ADDRESS)
    this.socket = ws
    ws.onopen = () => {
      ws.send(`NICK justinfan${10_000 + Math.floor(Math.random() * 89_999)}`)
      if (this.channels.size) ws.send(`JOIN ${Array.from(this.channels).map(c => `#${c}`).join(',')}`)
    }
    ws.onmessage = e => {
      for (const line of String(e.data).split('\r\n')) {
        if (!line) continue
        if (line.startsWith('PING')) { this.send(line.replace('PING', 'PONG')); continue }
        // Twitch is restarting this server and asks everyone to come back.
        if (/^(:\S+ )?RECONNECT/.test(line)) { ws.close(); return }
        if (/^:\S+ 001 /.test(line)) { this.tries = 0; this.onState('on'); continue }
        const said = parseChatLine(line)
        if (said) this.onLine(said)
      }
    }
    ws.onclose = () => {
      if (this.socket === ws) this.socket = null
      if (this.closed) return
      this.onState('lost')
      this.tries++
      this.timer = window.setTimeout(() => this.connect(), Math.min(60_000, 1000 * 2 ** Math.min(this.tries, 6)))
    }
  }
}
