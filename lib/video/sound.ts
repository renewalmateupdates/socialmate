// The sound of a stretch of a file, in pieces. Most browsers decode it directly.
// Safari before 26 can decode video this way but not AAC sound, so there the
// packets are wrapped as a plain AAC file, twenty seconds at a time, and given
// to the decoder every browser has had for years. Either way a three-hour
// recording is never in memory whole.
import type { InputAudioTrack } from 'mediabunny'

type Mb = typeof import('mediabunny')

const GROUP_S = 20
const AAC_FRAME = 1024

export interface SoundPiece { buffer: AudioBuffer; timestamp: number }

/** Whether this browser can read this track one of the two ways. */
export async function canReadSound(track: InputAudioTrack): Promise<boolean> {
  return (await track.canDecode()) || (await track.getCodec()) === 'aac'
}

export async function* soundBetween(mb: Mb, track: InputAudioTrack, from = 0, to = Infinity): AsyncGenerator<SoundPiece, void, unknown> {
  if (await track.canDecode()) {
    yield* new mb.AudioBufferSink(track).buffers(from, to)
    return
  }
  if ((await track.getCodec()) !== 'aac') throw new Error('This browser can’t read that file’s sound. Try Chrome or Edge.')

  const decoderConfig = await track.getDecoderConfig()
  if (!decoderConfig) throw new Error('This browser can’t read that file’s sound. Try Chrome or Edge.')
  const packets = new mb.EncodedPacketSink(track)
  const ctx = new OfflineAudioContext(1, 1, decoderConfig.sampleRate)
  type Packet = NonNullable<Awaited<ReturnType<typeof packets.getPacket>>>

  const decode = async (group: Packet[], lead: Packet | null): Promise<SoundPiece> => {
    const target = new mb.BufferTarget()
    const out = new mb.Output({ format: new mb.AdtsOutputFormat(), target })
    const source = new mb.EncodedAudioPacketSource('aac')
    out.addAudioTrack(source)
    await out.start()
    const all = lead ? [lead, ...group] : group
    const base = all[0].timestamp
    for (let i = 0; i < all.length; i++) {
      await source.add(all[i].clone({ timestamp: all[i].timestamp - base }), i === 0 ? { decoderConfig } : undefined)
    }
    await out.finalize()
    const whole = await ctx.decodeAudioData(target.buffer!)
    // An AAC frame needs the one before it. The packet in front was only there
    // for that, so its own sound is dropped.
    const skip = lead ? Math.round(AAC_FRAME * whole.sampleRate / decoderConfig.sampleRate) : 0
    const buffer = new AudioBuffer({ numberOfChannels: whole.numberOfChannels, length: Math.max(1, whole.length - skip), sampleRate: whole.sampleRate })
    for (let c = 0; c < whole.numberOfChannels; c++) buffer.copyToChannel(whole.getChannelData(c).subarray(skip), c)
    return { buffer, timestamp: group[0].timestamp }
  }

  const first = (await packets.getPacket(Math.max(0, from))) ?? (await packets.getFirstPacket())
  if (!first) return
  let group: Packet[] = [], lead: Packet | null = null
  for await (const packet of packets.packets(first)) {
    if (packet.timestamp >= to) break
    group.push(packet)
    if (packet.timestamp - group[0].timestamp >= GROUP_S) {
      yield await decode(group, lead)
      lead = group[group.length - 1]
      group = []
    }
  }
  if (group.length) yield await decode(group, lead)
}
