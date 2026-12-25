import { randomUUID } from 'node:crypto'
import type { FileMetadataResponse } from '@google/generative-ai/server'
import { WITHOUT_A_COPY } from './publish/http'

/** Handing 50 MB to Google takes a few seconds. Past this it isn't going to finish. */
export const GIVE_MS = 30_000

/**
 * Hands Gemini a video from the disk. It is the request Google's own library
 * makes, byte for byte (scripts/test-publish-video.mjs), but the library needs
 * the whole file in memory and then copies it: one 50 MB video took over 200 MB
 * (Dec 24, 2026).
 */
export async function giveToGemini(
  apiKey: string,
  video: Blob,
  mimeType: string,
  google = 'https://generativelanguage.googleapis.com',
): Promise<FileMetadataResponse> {
  const edge = randomUUID()
  const about = JSON.stringify({ file: { mimeType, displayName: 'socialmate-edit' } })
  const res = await fetch(`${google}/upload/v1beta/files`, {
    method: 'POST',
    headers: {
      'x-goog-api-key': apiKey,
      'X-Goog-Upload-Protocol': 'multipart',
      'Content-Type': `multipart/related; boundary=${edge}`,
    },
    body: new Blob([
      `--${edge}\r\nContent-Type: application/json; charset=utf-8\r\n\r\n${about}\r\n--${edge}\r\nContent-Type: ${mimeType}\r\n\r\n`,
      video,
      `\r\n--${edge}--`,
    ]),
    ...WITHOUT_A_COPY,
    signal: AbortSignal.timeout(GIVE_MS),
  })
  const answer = await res.json().catch(() => null) as { file?: FileMetadataResponse; error?: { message?: string } } | null
  if (!res.ok || !answer?.file?.name) throw new Error(`Gemini did not take the video (${res.status}): ${answer?.error?.message ?? 'no reason given'}`)
  return answer.file
}
