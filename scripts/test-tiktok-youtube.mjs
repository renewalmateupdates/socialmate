// TikTok Studio's "Also post to YouTube Shorts" and onboarding's video targets (Dec 15, 2026).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  youtubeCrossPostProblem, youtubeTextFrom, youtubeFileName, youtubePostBody, SHORTS_MAX_SECONDS,
} from '../lib/tiktok-youtube.ts'

const MB = 1024 * 1024

test('size and format: what YouTube and our 50 MB cap take', () => {
  assert.equal(youtubeCrossPostProblem({ size: 20 * MB, type: 'video/mp4' }), null)
  assert.equal(youtubeCrossPostProblem({ size: 20 * MB, type: 'video/quicktime' }), null)
  assert.equal(youtubeCrossPostProblem({ size: 20 * MB, type: 'video/mov' }), null)
  assert.match(youtubeCrossPostProblem({ size: 51 * MB, type: 'video/mp4' }), /50 MB/)
  assert.match(youtubeCrossPostProblem({ size: 5 * MB, type: 'video/x-msvideo' }), /MP4, MOV or WebM/)
})

test('the cap matches lib/media-upload.ts', () => {
  const src = readFileSync('lib/media-upload.ts', 'utf8')
  assert.match(src, /MEDIA_MAX_BYTES = 50 \* 1024 \* 1024/)
})

test('text: caption then hashtags, each with one #', () => {
  assert.equal(youtubeTextFrom(' Hello ', ['fyp', '#shorts', '  ']), 'Hello\n\n#fyp #shorts')
  assert.equal(youtubeTextFrom('', []), '')
  assert.equal(youtubeFileName('video/quicktime'), 'video.mov')
  assert.equal(youtubeFileName('video/mp4'), 'video.mp4')
  assert.equal(SHORTS_MAX_SECONDS, 180)
})

test('body: YouTube only, same time, details passed through', () => {
  const yt = { privacy: 'unlisted', title: 'My clip', madeForKids: false }
  const now = youtubePostBody({ caption: 'Hi', hashtags: ['a'], videoUrl: 'https://x/v.mp4', scheduledAtIso: null, workspaceId: null, youtube: yt })
  assert.deepEqual(now.platforms, ['youtube'])
  assert.deepEqual(now.mediaUrls, ['https://x/v.mp4'])
  assert.equal('scheduledAt' in now, false)
  assert.equal(now.youtubePrivacy, 'unlisted')
  assert.equal(now.youtubeTitle, 'My clip')
  assert.equal(now.youtubeMadeForKids, false)
  const later = youtubePostBody({ caption: '', hashtags: [], videoUrl: 'u', scheduledAtIso: '2027-01-01T13:00:00.000Z', workspaceId: 'w1', youtube: yt })
  assert.equal(later.scheduledAt, '2027-01-01T13:00:00.000Z')
  assert.equal(later.workspaceId, 'w1')
  assert.equal(later.content, 'My clip', 'no caption: the title is the text')
})

test('wiring: Studio sends YouTube after TikTok, onboarding asks first', () => {
  const studio = readFileSync('app/tiktok/studio/TikTokStudioClient.tsx', 'utf8')
  assert.match(studio, /<YouTubeAlsoCard \{\.\.\.youtube\} \/>/)
  assert.equal((studio.match(/if \(ytWanted\) void sendYouTube\(\)/g) ?? []).length, 2, 'schedule and post now')
  assert.match(studio, /mode !== 'drafts' && ytConnected === true && ytOn/)
  const onboarding = readFileSync('app/onboarding/OnboardingClient.tsx', 'utf8')
  assert.match(onboarding, /Where does your next video go\?/)
  assert.match(onboarding, /tiktokFirst && videoYouTube/)
  assert.doesNotMatch(onboarding, /Instagram Reels<\/span>\s*<span[^>]*>Free/, 'Reels is never offered as live')
})
