import type { Metadata } from 'next'
import Link from 'next/link'
import PublicNav from '@/components/PublicNav'
import PublicFooter from '@/components/PublicFooter'
import { OG_IMAGES } from '@/lib/og-image'
import { SUPPORT_MAILTO } from '@/lib/contact'

const TITLE = 'Schedule posts from Claude or ChatGPT: SocialMate MCP server'
const DESCRIPTION = 'Connect SocialMate to Claude or ChatGPT and schedule posts to your connected accounts by asking. Sign in with your SocialMate account; your plan limits apply.'

export const metadata: Metadata = {
  alternates: { canonical: 'https://socialmate.studio/mcp' },
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, url: 'https://socialmate.studio/mcp', images: OG_IMAGES },
}

const TOOLS: [string, string][] = [
  ['list_connected_accounts', 'Which social accounts you have connected, so the assistant knows where a post can go.'],
  ['schedule_post', 'Schedules a text post to the platforms you pick at a future time. Plan limits, platform length limits and X rules apply as in the app.'],
  ['list_queue', 'Your scheduled posts, soonest first.'],
  ['cancel_scheduled_post', 'Stops a scheduled post. It moves back to Drafts, as Cancel does in the Queue.'],
  ['delete_post', 'Deletes a draft or scheduled post. This cannot be undone.'],
]

export default function McpPage() {
  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <PublicNav />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-10">
        <header className="space-y-3">
          <h1 className="text-3xl font-bold">Schedule posts from Claude or ChatGPT</h1>
          <p className="text-gray-300">
            SocialMate has a remote MCP server. Add it to Claude or ChatGPT, sign in with your SocialMate account,
            and ask: &quot;Schedule this for Bluesky and Mastodon tomorrow at 9 AM.&quot;
          </p>
        </header>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Connect it</h2>
          <p className="text-gray-300">Server URL:</p>
          <pre className="rounded-lg bg-gray-900 border border-gray-800 p-3 text-sm overflow-x-auto">https://socialmate.studio/api/mcp</pre>
          <ul className="list-disc pl-5 text-gray-300 space-y-1">
            <li>Claude: Settings, Connectors, Add custom connector, paste the URL.</li>
            <li>ChatGPT: Settings, Apps and Connectors, add the URL (developer mode).</li>
            <li>Sign in to SocialMate when asked, then press Allow.</li>
          </ul>
          <p className="text-gray-400 text-sm">
            You need a SocialMate account with at least one connected platform.{' '}
            <Link href="/signup" className="underline">Start free</Link>.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">What it can do</h2>
          <ul className="space-y-2">
            {TOOLS.map(([name, what]) => (
              <li key={name} className="text-gray-300"><code className="text-amber-400">{name}</code>: {what}</li>
            ))}
          </ul>
          <p className="text-gray-400 text-sm">
            It schedules text posts only. Videos for YouTube and TikTok go through the app. It spends no AI credits,
            and it can only do what your account and plan already allow.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Privacy and limits</h2>
          <p className="text-gray-300">
            The assistant gets a token for your SocialMate account, never your password or your social logins.
            Each account can make 20 requests a minute and 120 an hour. The <Link href="/privacy" className="underline">privacy policy</Link> covers
            what SocialMate stores. Questions: <a href={SUPPORT_MAILTO} className="underline">email support</a>.
          </p>
        </section>
      </main>
      <PublicFooter />
    </div>
  )
}
