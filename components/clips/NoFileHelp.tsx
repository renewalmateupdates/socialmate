'use client'
// Under the clip maker's file box, for people who came with a link and no file.
// By Jan 2, 2027 three of the 13 people who signed up for the clip maker had
// pasted a YouTube channel to get clips from it, and two had opened a file. We
// don't download videos from links (lib/clips, and YouTube's and Twitch's terms),
// so this says so and shows where the person's own file is.
import { ChevronDown } from 'lucide-react'
import { track } from '@/lib/analytics'

const PLACES = [
  { at: 'Your YouTube video', how: 'On a computer, open YouTube Studio, then Content. Press the three dots next to the video and choose Download.' },
  { at: 'Your Twitch stream', how: 'On a computer, open your Creator Dashboard, then Content and Video Producer. Press the three dots next to the stream and choose Download.' },
  { at: 'Recorded with OBS', how: 'In OBS, open the File menu and choose Show Recordings.' },
  { at: 'On your phone', how: 'Press the box above and pick any video from your gallery. One under a minute becomes a clip as it is.' },
]

export default function NoFileHelp({ where }: { where: 'clips' | 'tool' }) {
  return (
    <details className="group mt-3 rounded-2xl border border-edge bg-panel px-4" onToggle={e => { if (e.currentTarget.open) track('clip_file_help', { where }) }}>
      <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-ink-high [&::-webkit-details-marker]:hidden">
        Only have a link? Here&apos;s how to get the file
        <ChevronDown size={16} className="shrink-0 text-ink-muted transition-transform group-open:rotate-180" />
      </summary>
      <p className="text-sm text-ink-muted">The clip maker cuts a video file, not a link. For your own videos the file is a download away:</p>
      <dl className="grid gap-4 py-4 sm:grid-cols-2">
        {PLACES.map(p => (
          <div key={p.at}>
            <dt className="text-sm font-semibold text-ink-high">{p.at}</dt>
            <dd className="mt-1 text-sm leading-relaxed text-ink-muted">{p.how}</dd>
          </div>
        ))}
      </dl>
    </details>
  )
}
