'use client'
import { useCallback, useEffect, useRef, type RefObject } from 'react'
import { audioContext, type VoiceClip } from '@/lib/video/voice'
import { talking } from '@/lib/video/mix'

/**
 * Plays the voice recordings along with a <video>, and turns the video down
 * while they talk, so the preview sounds like the export. The recordings follow
 * the video: play, pause, seek and loop all go through its own events.
 */
export function useVoicePreview(videoRef: RefObject<HTMLVideoElement | null>, voices: VoiceClip[], duck: number, volume: number, videoKey: string | null) {
  const playing = useRef<AudioBufferSourceNode[]>([])
  const latest = useRef({ voices, duck, volume })
  // First of the effects below, so they read this render's values.
  useEffect(() => { latest.current = { voices, duck, volume } }, [voices, duck, volume])

  const hush = useCallback(() => {
    for (const n of playing.current) { try { n.stop() } catch { /* already over */ } n.disconnect() }
    playing.current = []
  }, [])

  const speak = useCallback(() => {
    hush()
    const v = videoRef.current
    // Muted means a take is being recorded: nothing else may reach the microphone.
    if (!v || v.paused || v.muted || latest.current.voices.length === 0) return
    const ctx = audioContext()
    for (const clip of latest.current.voices) {
      const wait = clip.at - v.currentTime
      if (wait < -clip.buffer.duration) continue
      const node = ctx.createBufferSource()
      const gain = ctx.createGain()
      gain.gain.value = clip.gain
      node.buffer = clip.buffer
      node.connect(gain).connect(ctx.destination)
      node.start(ctx.currentTime + Math.max(0, wait), Math.max(0, -wait))
      playing.current.push(node)
    }
  }, [hush, videoRef])

  // A recording added, moved or removed mid-play is heard at once.
  useEffect(() => { speak() }, [voices, speak])

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    let frame = 0
    const level = () => {
      const { voices, duck, volume } = latest.current
      const spans = voices.map(c => ({ start: c.at, end: c.at + c.buffer.duration }))
      v.volume = Math.min(1, Math.max(0, volume * (1 - (1 - duck) * (spans.length ? talking(spans, v.currentTime) : 0))))
      if (!v.paused) frame = requestAnimationFrame(level)
    }
    const go = () => { speak(); cancelAnimationFrame(frame); level() }
    const halt = () => hush()
    v.addEventListener('playing', go)
    v.addEventListener('pause', halt)
    v.addEventListener('seeking', halt)
    v.addEventListener('seeked', go)
    v.addEventListener('waiting', halt)
    v.addEventListener('ended', halt)
    level()
    return () => {
      cancelAnimationFrame(frame)
      hush()
      v.removeEventListener('playing', go)
      v.removeEventListener('pause', halt)
      v.removeEventListener('seeking', halt)
      v.removeEventListener('seeked', go)
      v.removeEventListener('waiting', halt)
      v.removeEventListener('ended', halt)
    }
  }, [videoRef, videoKey, volume, duck, speak, hush])
}
