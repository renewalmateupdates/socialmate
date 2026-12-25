import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { getSupabaseAdmin } from '@/lib/supabase-admin'

/** A row of blog_posts, as every blog page reads it. */
export type BlogRow = {
  slug: string
  title: string
  excerpt: string | null
  content: string
  category: string | null
  author: string
  published_at: string
}

const COLUMNS = 'slug, title, excerpt, content, category, author, published_at'
/** So one answer stays well under the 2 MB that Next keeps for its other workers. */
const PAGE = 200

async function readAll(db: SupabaseClient): Promise<BlogRow[]> {
  const rows: BlogRow[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db.from('blog_posts').select(COLUMNS)
      .order('published_at', { ascending: false }).order('slug', { ascending: true })
      .range(from, from + PAGE - 1)
    if (error) throw new Error(error.message)
    rows.push(...(data as BlogRow[]))
    if (data.length < PAGE) return rows
  }
}

/**
 * A build makes some 700 blog pages, and each one used to ask for its own post, for the
 * list it picks related posts from, and for their texts: the whole blog five times over in
 * 900 questions, half of everything read from Supabase on a day with many builds (Dec 25,
 * 2026). A build reads it once. The live site keeps nothing here, because a page that is
 * made again after an edit has to see the edit.
 */
const building = () => process.env.NEXT_PHASE === 'phase-production-build'
let kept: Promise<BlogRow[]> | null = null

/**
 * Asks Next to keep each answer, so the build's other workers find it. Next files an answer
 * under the question and its headers, so x-build keeps one build from finding another's.
 */
async function readForBuild(): Promise<BlogRow[]> {
  return readAll(createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: {
      headers: { 'x-build': `${process.env.VERCEL_DEPLOYMENT_ID ?? 'here'}-${process.ppid}` },
      fetch: (url, init) => fetch(url, { ...init, next: { revalidate: 86400 } }),
    },
  }))
}

/** Every post, newest first. */
export async function blogRows(): Promise<BlogRow[]> {
  if (!building()) return readAll(getSupabaseAdmin())
  if (!kept) {
    kept = readForBuild()
    kept.catch(() => { kept = null })
  }
  return kept
}

/** One post, or null when there is no such post. Throws when the database can't say. */
export async function blogRow(slug: string): Promise<BlogRow | null> {
  if (building()) return (await blogRows()).find(r => r.slug === slug) ?? null
  const { data, error } = await getSupabaseAdmin().from('blog_posts').select(COLUMNS).eq('slug', slug).maybeSingle()
  if (error) throw new Error(error.message)
  return data as BlogRow | null
}

/** The newest posts without their text, to pick related ones from. */
export async function newestBlogRows(limit: number): Promise<Omit<BlogRow, 'content' | 'excerpt' | 'author'>[]> {
  if (building()) return (await blogRows()).slice(0, limit)
  const { data, error } = await getSupabaseAdmin().from('blog_posts').select('slug, title, category, published_at')
    .order('published_at', { ascending: false }).order('slug', { ascending: true })
    .limit(limit)
  if (error) throw new Error(error.message)
  return data
}
