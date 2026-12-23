import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'
import { LIVE_CLIPS_A_DAY, LIVE_MAX_CHANNELS } from '@/lib/clips/live'

// Highlightz facts checked Dec 23, 2026 against highlightz.app (pricing and FAQ
// are on its home page). Its prices were due to change on Dec 26, 2026, and the
// page says both. Re-check before changing a number.
export default function VsHighlightzPage() {
  return (
    <VsComparison
      competitor="Highlightz"
      checked="Highlightz facts checked against highlightz.app on Dec 23, 2026."
      intro="Highlightz watches Twitch and Kick channels from its own servers and clips them while you are away. SocialMate clips a recording you have, or a live Twitch chat while its tab is open, free, and posts the result to TikTok and YouTube Shorts."
      them={{
        title: 'Always-on stream clipping',
        points: [
          '✅ Watches Twitch and Kick from its servers, with your computer off',
          '✅ Scans past Twitch and Kick streams for moments',
          '✅ Clip editor and autopilot on Pro',
          '✅ Schedules clips to YouTube Shorts on Pro',
          '❌ TikTok and Instagram posting listed as coming soon',
          '❌ Free plan listed as ending Dec 26, 2026, when the smallest plan becomes $5 a month',
        ],
      }}
      us={{ title: 'A free clip maker with a scheduler', points: [
        '✅ Clip maker: finds moments by sound, captions them, no watermark, no upload',
        `✅ Catch live: up to ${LIVE_MAX_CHANNELS} Twitch chats from an open tab`,
        ...SM_POINTS,
      ] }}
      rows={[
        { feature: 'Smallest price',             them: '$5/mo from Dec 26, 2026',                  us: '$0' },
        { feature: 'Clip editor',                them: 'Pro: $15/mo, then $25/mo from Dec 26, 2026', us: '✅ Free' },
        { feature: 'Live channels at once',      them: 'Free 1, Pro 10, Studio 30',                us: `${LIVE_MAX_CHANNELS}, on every plan` },
        { feature: 'Works with your computer off', them: '✅',                                      us: '❌ Needs an open tab' },
        { feature: 'Kick',                       them: '✅',                                        us: '❌ Twitch only' },
        { feature: 'Clip a video file you have', them: 'Not mentioned',                            us: '✅ MP4, MOV, MKV, WebM, TS' },
        { feature: 'Podcasts and other videos',  them: 'Made for streams',                         us: '✅' },
        { feature: 'Posting to TikTok',          them: 'Coming soon',                              us: `✅ ${SM.freeTikTok} scheduled a month free` },
        { feature: 'Posting to YouTube Shorts',  them: '✅ Pro',                                    us: '✅ Free' },
        { feature: 'Other posts',                them: 'Built for clips',                          us: `✅ ${SM.freePosts} a month to 7 platforms free` },
      ]}
      theyWin={[
        'You want streams watched all day while your computer is off. SocialMate stops when its tab closes.',
        'You clip Kick streamers. SocialMate only watches Twitch.',
        'You want one place to review and edit clips from many channels you don\'t have recordings of. SocialMate makes those as Twitch clips and gives you the link.',
        'You want paid clipping campaigns. Highlightz runs them and SocialMate does not.',
      ]}
      weWin={[
        { title: 'Free where it counts', desc: 'Finding moments, captions, vertical layouts and exports cost nothing and need no account. They run in your browser, so there is no bill to pass on.' },
        { title: 'Your own recordings', desc: 'Open a file straight from OBS, a podcast or any long video, several GB included. It never leaves your computer.' },
        { title: 'Chat and sound together', desc: 'Leave Catch live open while you stream and it notes when chat went off. Open your recording afterwards and add those moments to the ones found by sound.' },
        { title: 'TikTok today', desc: 'Carry a clip into Video Studio, record your voice over it if you like, and send one upload to TikTok and YouTube Shorts, now or on a schedule.' },
      ]}
      faq={[
        { q: 'How much does Highlightz cost?', a: 'On Dec 23, 2026 its site listed Free, Pro at $15 a month and Studio at $100 a year, and said that from Dec 26 the free plan ends, the smallest plan becomes $5 a month, Pro becomes $25 a month and Studio $250 a year. People who subscribed earlier keep their price.' },
        { q: 'Is there a free alternative to Highlightz?', a: 'SocialMate\'s clip maker is free with no watermark and no account. It finds moments in a recording, makes them vertical and captions them. With a free account, Catch live also makes Twitch clips while a tab is open.' },
        { q: 'Can SocialMate clip a stream while I sleep?', a: 'Only if your computer stays on with the tab open. If you need clipping with everything switched off, Highlightz does that and SocialMate does not.' },
        { q: 'Does Catch live post clips by itself?', a: `No. It makes the clip on your own Twitch account, up to ${LIVE_CLIPS_A_DAY} a day, and you choose what gets posted.` },
      ]}
      closing={{ title: 'Try it on your last stream.', body: `Open a recording at socialmate.studio/tools/clip-maker. No account, no watermark. Posting is free too: ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
