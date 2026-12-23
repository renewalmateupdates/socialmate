// Someone's own voice over a video: recording it, reading a file they already
// have, and keeping their lines for next time. Lines are kept in this browser
// (IndexedDB) and are never sent to us: the only place a recording goes is
// inside the video its owner posts.

export interface VoiceClip {
  id: string
  name: string
  /** Seconds into the source video where it starts. */
  at: number
  gain: number
  buffer: AudioBuffer
  /** What was recorded or opened, for saving it to the lines. */
  blob: Blob | null
}

export const MAX_VOICES = 12
export const MAX_VOICE_BYTES = 50 * 1024 * 1024

let shared: AudioContext | null = null
/** One context for the page: browsers allow only a few. */
export function audioContext(): AudioContext {
  shared ??= new AudioContext()
  if (shared.state === 'suspended') void shared.resume()
  return shared
}

export async function decodeVoice(blob: Blob): Promise<AudioBuffer> {
  return audioContext().decodeAudioData(await blob.arrayBuffer())
}

/** `buffer` without its first `seconds`. */
export function dropStart(buffer: AudioBuffer, seconds: number): AudioBuffer {
  const from = Math.max(0, Math.round(seconds * buffer.sampleRate))
  if (from === 0 || from >= buffer.length) return buffer
  const out = new AudioBuffer({ length: buffer.length - from, numberOfChannels: buffer.numberOfChannels, sampleRate: buffer.sampleRate })
  for (let c = 0; c < buffer.numberOfChannels; c++) out.copyToChannel(buffer.getChannelData(c).subarray(from), c)
  return out
}

/** Why the microphone didn't open, in words someone can act on. */
export function micProblem(e: unknown): string {
  const name = e instanceof Error ? e.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'The microphone is blocked for this site. Allow it in your browser’s site settings, then press Record again.'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No microphone found. Plug one in, or use a recording you already have.'
  if (name === 'NotReadableError') return 'Another app is using the microphone. Close it, then press Record again.'
  return 'The microphone would not open here. You can record in your phone’s or computer’s recorder app and add the file instead.'
}

export interface Take {
  /** When the recorder began, on performance.now()'s clock. */
  startedAt: number
  /** 0 to 1, for the meter. */
  level: () => number
  stop: () => Promise<Blob>
  cancel: () => void
}

export async function startTake(): Promise<Take> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('unsupported')
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
  const ctx = audioContext()
  const mic = ctx.createMediaStreamSource(stream)
  const meter = ctx.createAnalyser()
  meter.fftSize = 512
  mic.connect(meter)
  const bins = new Float32Array(meter.fftSize)
  const close = () => { mic.disconnect(); stream.getTracks().forEach(t => t.stop()) }

  const recorder = new MediaRecorder(stream)
  const parts: Blob[] = []
  recorder.ondataavailable = e => { if (e.data.size) parts.push(e.data) }
  const started = new Promise<void>((resolve, reject) => {
    recorder.onstart = () => resolve()
    recorder.onerror = () => reject(new Error('The recorder stopped on its own.'))
  })
  recorder.start(250)
  try { await started } catch (e) { close(); throw e }
  return {
    startedAt: performance.now(),
    level: () => {
      meter.getFloatTimeDomainData(bins)
      let sum = 0
      for (let i = 0; i < bins.length; i++) sum += bins[i] * bins[i]
      return Math.min(1, Math.sqrt(sum / bins.length) * 4)
    },
    stop: () => new Promise<Blob>(resolve => {
      const done = () => { close(); resolve(new Blob(parts, { type: recorder.mimeType || 'audio/webm' })) }
      if (recorder.state === 'inactive') { done(); return }
      recorder.onstop = done
      recorder.stop()
    }),
    cancel: () => { recorder.onstop = null; if (recorder.state !== 'inactive') recorder.stop(); close() },
  }
}

// ── Saved lines ──────────────────────────────────────────────────────────────

export interface VoiceLine { id: string; name: string; seconds: number; savedAt: number; blob: Blob }

const DB = 'sm-voice', STORE = 'lines'

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE, { keyPath: 'id' }) }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const req = work(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(req.result)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally { db.close() }
}

/** Newest first. An empty list where the browser keeps nothing (a private window). */
export async function listLines(): Promise<VoiceLine[]> {
  try { return (await run<VoiceLine[]>('readonly', s => s.getAll())).sort((a, b) => b.savedAt - a.savedAt) }
  catch (e) { console.warn('[voice] saved lines unavailable', e); return [] }
}

export const saveLine = (line: VoiceLine) => run('readwrite', s => s.put(line))
export const deleteLine = (id: string) => run('readwrite', s => s.delete(id))
