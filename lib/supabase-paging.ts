import type { SupabaseClient, User } from '@supabase/supabase-js'

/**
 * Reading every row a query matches, past PostgREST's 1,000-row cap.
 *
 * One request on this project never returns more than 1,000 rows, whatever
 * `.limit()` asks for, and it says nothing when it stops. A read that means
 * "all of them" (every blog post, every account, every workspace) goes
 * through `selectAll` or `listAllAuthUsers`, or it quietly loses everything
 * past row 1,000. `scripts/test-paged-reads.mjs` holds the reads that must.
 * Moved here from lib/admin-metrics.ts on Dec 11, 2026, so code outside the
 * admin pages uses the same helper.
 */

/** PostgREST's max_rows on this project. One request never returns more. */
export const PAGE_SIZE = 1000

type PageResult<T> = { data: T[] | null; error: { message: string } | null }
type Rangeable<T> = { range(from: number, to: number): PromiseLike<PageResult<T>> }

/**
 * Every row a query matches, 1,000 at a time.
 *
 * `make` builds a fresh query per page and must order by something unique
 * (end with `id`), or pages can overlap or skip rows. Throws on any error: a
 * failed read must never render as a zero.
 */
export async function selectAll<T>(label: string, make: () => Rangeable<T>, maxRows = 500_000): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; from < maxRows; from += PAGE_SIZE) {
    const { data, error } = await make().range(from, from + PAGE_SIZE - 1)
    if (error) throw new Error(`${label}: ${error.message}`)
    const page = data ?? []
    for (const row of page) rows.push(row)
    if (page.length < PAGE_SIZE) return rows
  }
  throw new Error(`${label}: more than ${maxRows} rows, narrow the query`)
}

/**
 * Oldest first, ties broken by id: a stable order for paging. New rows land on
 * the last page, so they can't shift a page that was already read.
 */
export function oldestFirst<Q extends { order(column: string, options?: { ascending?: boolean; nullsFirst?: boolean }): Q }>(q: Q): Q {
  return q.order('created_at', { ascending: true, nullsFirst: true }).order('id', { ascending: true })
}

/**
 * Every account, from auth.
 *
 * Auth is the only place every account is guaranteed to exist: on Nov 10, 2026
 * two real accounts had no `profiles` or `user_settings` row, so pages counting
 * those tables showed 259 accounts while /admin/users showed 261. Pages until
 * one comes back empty, so a server-side cap on `perPage` can't cut it short.
 */
export async function listAllAuthUsers(db: SupabaseClient): Promise<User[]> {
  const users: User[] = []
  for (let page = 1; page <= 1000; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: PAGE_SIZE })
    if (error) throw new Error(`auth users: ${error.message}`)
    const batch = data?.users ?? []
    if (batch.length === 0) return users
    for (const u of batch) users.push(u)
  }
  return users
}
