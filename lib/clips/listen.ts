// Hearing what is said in a clip, on the person's own device
// (public/workers/captions.js), and packing clips' sound for the paid AI picks.
import { loadMediabunny } from '@/lib/video/render'
import { soundBetween } from '@/lib/video/sound'
import { cleanWords, type Word } from './captions'

export type SpeechModel = 'quick' | 'careful'
export const SPEECH_MODELS: { id: SpeechModel; name: string; mb: number }[] = [
  { id: 'quick', name: 'Fast', mb: 41 },
  { id: 'careful', name: 'Accurate', mb: 77 },
]

/** The languages the captions are offered in. The small model is only good at English. */
export const SPOKEN: { id: string; name: string }[] = [
  { id: 'en', name: 'English' }, { id: 'es', name: 'Spanish' }, { id: 'pt', name: 'Portuguese' }, { id: 'fr', name: 'French' },
  { id: 'de', name: 'German' }, { id: 'it', name: 'Italian' }, { id: 'nl', name: 'Dutch' }, { id: 'pl', name: 'Polish' },
  { id: 'tr', name: 'Turkish' }, { id: 'id', name: 'Indonesian' }, { id: 'ru', name: 'Russian' }, { id: 'ar', name: 'Arabic' },
  { id: 'hi', name: 'Hindi' }, { id: 'ja', name: 'Japanese' }, { id: 'ko', name: 'Korean' },
]

const RATE = 16_000

/** A clip's sound, one channel at the rate the speech model wants. */
export async function clipSound(file: Blob, from: number, to: number): Promise<AudioBuffer> {
  const mb = await loadMediabunny()
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS })
  try {
    const track = await input.getPrimaryAudioTrack()
    if (!track) throw new Error('This recording has no sound.')
    const room = new OfflineAudioContext(1, Math.max(1, Math.ceil((to - from) * RATE)), RATE)
    for await (const { buffer, timestamp } of soundBetween(mb, track, from, to)) {
      const node = room.createBufferSource(), at = timestamp - from
      node.buffer = buffer
      node.connect(room.destination)
      node.start(Math.max(0, at), Math.max(0, -at))
    }
    return await room.startRendering()
  } finally { input.dispose() }
}

export type ListenStatus = { stage: 'download'; share: number } | { stage: 'listening' }

/** One worker for the page. It keeps the model warm, so the second clip is quick. */
export class Listener {
  private worker: Worker | null = null
  private next = 1

  async words(file: Blob, from: number, to: number, model: SpeechModel, language: string, onStatus: (s: ListenStatus) => void): Promise<Word[]> {
    const samples = (await clipSound(file, from, to)).getChannelData(0).slice()
    let loud = 0
    for (let i = 0; i < samples.length; i += 7) loud = Math.max(loud, Math.abs(samples[i]))
    // The model invents a "thank you" out of silence.
    if (loud < 0.004) return []
    this.worker ??= new Worker('/workers/captions.js', { type: 'module' })
    const worker = this.worker, id = this.next++
    return new Promise<Word[]>((resolve, reject) => {
      const done = () => { worker.removeEventListener('message', hear); worker.removeEventListener('error', broke) }
      const hear = (e: MessageEvent) => {
        const d = e.data
        if (d.type === 'download') { onStatus({ stage: 'download', share: d.all ? d.got / d.all : 0 }); return }
        if (d.id !== id) return
        if (d.type === 'listening') onStatus({ stage: 'listening' })
        if (d.type === 'words') { done(); resolve(cleanWords(d.words, from, to)) }
        if (d.type === 'failed') { done(); reject(new Error(d.message)) }
      }
      const broke = () => { done(); this.close(); reject(new Error('The caption tool stopped. Close other tabs and try again.')) }
      worker.addEventListener('message', hear)
      worker.addEventListener('error', broke)
      worker.postMessage({ id, samples, which: model, language }, [samples.buffer])
    })
  }

  close() { this.worker?.terminate(); this.worker = null }
}

/** A clip's sound as a small AAC file: about 4 KB a second, enough to follow speech. */
export async function packSound(file: Blob, from: number, to: number): Promise<Blob> {
  const mb = await loadMediabunny()
  const heard = await clipSound(file, from, to)
  // The browser's own encoder won't go this small, so this one is always ours.
  const { registerAacEncoder } = await import('@mediabunny/aac-encoder')
  registerAacEncoder()
  const target = new mb.BufferTarget()
  const out = new mb.Output({ format: new mb.AdtsOutputFormat(), target })
  const source = new mb.AudioBufferSource({ codec: 'aac', bitrate: 32_000 })
  out.addAudioTrack(source)
  await out.start()
  await source.add(heard)
  source.close()
  await out.finalize()
  return new Blob([target.buffer!], { type: 'audio/aac' })
}
