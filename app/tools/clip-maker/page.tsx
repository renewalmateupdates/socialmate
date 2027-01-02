import type { Metadata } from 'next'
import Link from 'next/link'
import PublicLayout from '@/components/PublicLayout'
import MoreTools from '../MoreTools'
import ToolGate from '@/components/tools/ToolGate'
import { Section, Eyebrow, Display, Body, Button } from '@/components/instrument/primitives'
import ClipMaker from '@/components/clips/ClipMaker'
import { OG_IMAGES } from '@/lib/og-image'
import { PLAN_PRICES, PLAN_VIDEO_EDITS } from '@/lib/plan'
import { VIDEO_EDIT_PACK, VIDEO_EDIT_PACK_PRICE, VIDEO_EDIT_PLAN, VIDEO_EDIT_PRICE } from '@/lib/video-edit'

const URL = 'https://socialmate.studio/tools/clip-maker'

export const metadata: Metadata = {
  title: 'Free Clip Maker: Turn a Stream or Podcast Into Vertical Clips',
  description:
    'Open a stream, podcast or long video and get its best moments as vertical clips with word by word captions. Free with an account, no watermark, nothing uploaded.',
  openGraph: {
    title: 'Free Clip Maker for Streams, Podcasts and Long Videos',
    description: 'Finds the best moments, makes them vertical, adds captions. Runs in your browser: no upload, no watermark. Free with an account.',
    url: URL,
    images: OG_IMAGES,
  },
  alternates: { canonical: URL },
}

const FAQ = [
  {
    q: 'Is my video uploaded?',
    a: 'No. Your browser opens the file where it is, finds the moments, adds the captions and makes the clips. That is why a recording of several GB is fine and nothing waits in a queue. A clip only leaves your device if you press Post and then post it.',
  },
  {
    q: 'How does it find the best moments?',
    a: 'By listening. It measures the whole recording four times a second and looks for where the sound jumps above what is normal around it: quiet that turns loud, a reaction that keeps going, faster talking. It is arithmetic, not AI, and each moment says why it was picked. If a recording is about as loud all the way through, it tells you so and you mark your own.',
  },
  {
    q: 'Are the captions really free?',
    a: 'Yes. A small speech model runs on your own device, so there is nothing to charge for. The first time downloads it once: 41 MB for the fast one or 77 MB for the more accurate one. On a laptop, a 30 second clip takes around 15 seconds; a phone takes longer. You can fix any word, and change the style, color, size and height.',
  },
  {
    q: 'Is there a watermark, or a limit on clips?',
    a: 'There is no watermark and you can save as many clips as you make. They come out as MP4, 1080 by 1920.',
  },
  {
    q: 'Do I need an account?',
    a: 'Yes, a free one. It takes about a minute with an email or Google, there is no card, and you land in the clip maker right after.',
  },
  {
    q: 'What files and browsers does it work with?',
    a: 'MP4, MOV, MKV, WebM and TS recordings, so files straight from OBS work. Chrome or Edge on a computer is the smoothest. A two hour recording takes about a minute to go through on a laptop.',
  },
  {
    q: 'Can I paste a YouTube or Twitch link?',
    a: 'No, it needs the video file. For your own videos that is one download: on a computer, YouTube Studio has Download in the menu next to each video under Content, and Twitch has it in Video Producer on your Creator Dashboard. On a phone, pick any video from your gallery.',
  },
  {
    q: 'Can I clip someone else’s stream?',
    a: 'Only if they are happy for you to. There is no downloader here: you open a recording you already have. Many streamers welcome clippers, some do not, and platforms take reposts down on copyright claims.',
  },
  {
    q: 'Can it clip a stream while it is live?',
    a: 'Yes, from Clips in the app. Catch live reads the Twitch chats you choose and makes a clip on your own Twitch account when one goes off. It works while its tab is open.',
  },
  {
    q: 'What costs money?',
    a: `One optional step in the app: AI picks. An AI listens to your moments, ranks them, and writes a title, a caption and hashtags for each. It uses one AI edit. Pro, $${PLAN_PRICES.pro.monthly} a month, comes with ${PLAN_VIDEO_EDITS.pro} a month. On any plan you can buy them on their own: ${VIDEO_EDIT_PRICE} a month for ${VIDEO_EDIT_PLAN.editsPerMonth}, or ${VIDEO_EDIT_PACK_PRICE} once for ${VIDEO_EDIT_PACK.edits}. Everything else on this page is free.`,
  },
]

const jsonLd = [
  {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'SocialMate Clip Maker',
    url: URL,
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Any',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    publisher: { '@type': 'Organization', name: 'SocialMate', url: 'https://socialmate.studio' },
  },
  {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  },
]

const HOW = [
  { t: 'Open your recording', d: 'A stream VOD, a podcast, a talk, a lecture. It stays on your device.' },
  { t: 'Pick the moments', d: 'The strongest are listed first, with why. Drag the ends to trim, or mark your own.' },
  { t: 'Make them vertical', d: 'Blurred backdrop, full frame, a slow punch in, or your camera on top and the game below. Add captions, a title and your logo.' },
  { t: 'Save or post', d: 'Save one clip or all of them, or carry one into SocialMate to post to TikTok and YouTube Shorts.' },
]

export default function ClipMakerPage() {
  return (
    <PublicLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <Section width="wide">
        <Link href="/tools" className="text-small text-ink-muted transition-colors hover:text-ink-high">Free tools</Link>
        <div className="mt-6 max-w-2xl">
          <Eyebrow tone="amber">Free with an account · no watermark</Eyebrow>
          <Display as="h1" size="lg" className="mt-4">Turn a long video into clips</Display>
          <Body size="lg" className="mt-4">
            Open a stream, podcast or any long recording. It finds the best moments, makes them vertical and captions them
            word by word, all in your browser.
          </Body>
        </div>
        <div className="mt-10">
          <ToolGate href="/tools/clip-maker" title="Make a free account to open your video" note="It takes about a minute and there’s no card. Then the clip maker opens, and your video still never leaves your device.">
            <ClipMaker where="tool" />
          </ToolGate>
        </div>
      </Section>

      <Section width="wide" divide>
        <Display size="md">How it works</Display>
        <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {HOW.map((s, i) => (
            <li key={s.t}>
              <span className="font-mono text-small text-amber">{i + 1}</span>
              <h3 className="mt-2 text-body font-medium text-ink-high">{s.t}</h3>
              <p className="mt-1.5 text-small text-ink-body">{s.d}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section width="narrow" divide>
        <Display size="md">Questions</Display>
        <dl className="mt-8 space-y-8">
          {FAQ.map(f => (
            <div key={f.q}>
              <dt className="text-body font-medium text-ink-high">{f.q}</dt>
              <dd className="mt-2 text-body text-ink-body">{f.a}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section width="narrow" divide>
        <Eyebrow tone="jade">SocialMate</Eyebrow>
        <Display size="md" className="mt-4">Then post them on a schedule</Display>
        <Body className="mt-4">
          SocialMate posts and schedules clips to TikTok and YouTube Shorts from one screen, and your announcements to
          Bluesky, Discord, Telegram, Mastodon and LinkedIn. The free plan includes 20 scheduled TikTok videos a month.
        </Body>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button href="/signup">Start free</Button>
          <Button href="/for/clippers" variant="secondary">For clippers</Button>
        </div>
      </Section>

      <MoreTools current="/tools/clip-maker" />
    </PublicLayout>
  )
}
