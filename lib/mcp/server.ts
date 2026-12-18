/**
 * The SocialMate MCP tools. Each one calls the route the app itself uses, with
 * the caller's OAuth token as a bearer, so plan caps, the length guard, the X
 * and YouTube rules, workspace roles and canManagePost all apply exactly as in
 * Compose and the Queue. No tool spends AI credits.
 */
import { NextRequest } from 'next/server'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import type { SupabaseClient, User } from '@supabase/supabase-js'
import { POST as createPostRoute } from '@/app/api/posts/create/route'
import { GET as workspacePostsGet, PATCH as workspacePostsPatch, DELETE as workspacePostsDelete } from '@/app/api/workspaces/posts/route'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { connectedPlatformsFor, platformDisplayName } from '@/lib/connected-platforms'
import { realWorkspaceId, resolveWorkspaceAccess } from '@/lib/team-workspaces'
import {
  MCP_SERVER_NAME, MCP_SERVER_VERSION, publicAccount, publicPost, routeErrorText, scheduledAtProblem,
} from '@/lib/mcp/core'

export type McpCaller = { user: User; token: string; origin: string; supabase: SupabaseClient }

type ToolResult = { content: { type: 'text'; text: string }[]; isError?: boolean }
const ok = (value: unknown): ToolResult => ({ content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] })
const fail = (text: string): ToolResult => ({ content: [{ type: 'text', text }], isError: true })

async function callRoute(
  caller: McpCaller,
  handler: (req: NextRequest) => Promise<Response>,
  path: string,
  method: string,
  body?: unknown,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const req = new NextRequest(new URL(path, caller.origin), {
    method,
    headers: { authorization: `Bearer ${caller.token}`, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const res = await handler(req)
  const parsed = await res.json().catch(() => ({}))
  return { status: res.status, body: (parsed ?? {}) as Record<string, unknown> }
}

/** One post the caller can see, through the Queue's own read. */
async function onePost(caller: McpCaller, id: string): Promise<{ post: Record<string, unknown> | null; error?: string }> {
  const qs = new URLSearchParams({ view: 'one', id })
  const res = await callRoute(caller, workspacePostsGet, `/api/workspaces/posts?${qs}`, 'GET')
  if (res.status !== 200) return { post: null, error: routeErrorText(res.status, res.body) }
  const posts = Array.isArray(res.body.posts) ? res.body.posts as Record<string, unknown>[] : []
  return { post: posts[0] ?? null }
}

/** The workspace a tool acts in: the one named, else the caller's personal one. */
async function workspaceFor(user: User, requested: string | undefined): Promise<string | null> {
  const named = realWorkspaceId(requested ?? null)
  if (named) return named
  const { data, error } = await getSupabaseAdmin()
    .from('workspaces').select('id').eq('owner_id', user.id).eq('is_personal', true).maybeSingle()
  if (error) console.warn('[mcp] personal workspace lookup failed:', error.message)
  return (data?.id as string | undefined) ?? null
}

const WORKSPACE = z.string().uuid().optional()
  .describe('A SocialMate workspace id. Leave out for your personal workspace.')

export function buildMcpServer(caller: McpCaller): McpServer {
  const server = new McpServer(
    { name: MCP_SERVER_NAME, version: MCP_SERVER_VERSION },
    {
      instructions:
        'SocialMate schedules social posts. Call list_connected_accounts before scheduling, ' +
        'confirm the text, platforms and time with the person, then call schedule_post. ' +
        'Times are ISO 8601 with an offset. Posts only go to platforms the person has connected.',
    },
  )

  server.registerTool('list_connected_accounts', {
    title: 'List connected accounts',
    description:
      'The social accounts connected in one SocialMate workspace (your personal one unless workspace_id is given), by platform. ' +
      'Client workspaces have their own accounts.',
    inputSchema: { workspace_id: WORKSPACE },
    annotations: { title: 'List connected accounts', readOnlyHint: true, openWorldHint: false },
  }, async ({ workspace_id }) => {
    const admin = getSupabaseAdmin()
    const wsId = await workspaceFor(caller.user, workspace_id)
    if (!wsId) return fail('No SocialMate workspace yet. Open https://socialmate.studio/accounts to connect an account first.')
    const access = await resolveWorkspaceAccess(admin, caller.user, wsId)
    if (!access) return fail("You don't have access to this workspace.")
    const found = await connectedPlatformsFor(admin, access)
    if (!found) return fail('Could not read connected accounts right now. Try again in a minute.')

    const { data, error } = await admin.from('connected_accounts').select('*').eq('user_id', access.ownerId)
    if (error) console.warn('[mcp] connected_accounts read failed:', error.message)
    const accounts = (data ?? [])
      .map(r => publicAccount(r as Record<string, unknown>))
      .filter(a => found.connected.has(a.platform) && (!a.workspace_id || a.workspace_id === access.accountWorkspaceId))
      .map(({ platform, name }) => ({ platform, platform_name: platformDisplayName(platform), name }))

    return ok({
      workspace_id: wsId,
      role: access.role,
      platforms: Array.from(found.connected).sort().map(p => ({ id: p, name: platformDisplayName(p) })),
      accounts,
      connect_more: 'https://socialmate.studio/accounts',
    })
  })

  server.registerTool('schedule_post', {
    title: 'Schedule a post',
    description:
      'Schedule a text post to one or more connected platforms at a future time. Plan limits, ' +
      'platform length limits and X rules apply as in the app. YouTube needs a video, so it is not offered here.',
    inputSchema: {
      content: z.string().min(1).max(10000).describe('The post text.'),
      platforms: z.array(z.string().min(1)).min(1).max(10)
        .describe('Platform ids from list_connected_accounts, e.g. ["bluesky", "mastodon"].'),
      scheduled_at: z.string().describe('When to post: ISO 8601 with offset, e.g. 2026-12-20T14:00:00Z.'),
      workspace_id: WORKSPACE,
    },
    annotations: { title: 'Schedule a post', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  }, async ({ content, platforms, scheduled_at, workspace_id }) => {
    const when = scheduledAtProblem(scheduled_at)
    if (when) return fail(when)
    if (platforms.includes('youtube')) return fail('YouTube uploads need a video; schedule them in SocialMate at https://socialmate.studio/compose.')
    if (platforms.includes('tiktok')) return fail('TikTok posts are videos; use Video Studio at https://socialmate.studio/tiktok/studio.')
    const res = await callRoute(caller, createPostRoute, '/api/posts/create', 'POST', {
      content, platforms, scheduledAt: new Date(scheduled_at).toISOString(), workspaceId: workspace_id,
    })
    if (res.status !== 200 || !res.body.postId) return fail(routeErrorText(res.status, res.body))
    return ok({
      post_id: res.body.postId,
      status: res.body.status ?? 'scheduled',
      scheduled_at: new Date(scheduled_at).toISOString(),
      platforms,
      queue: 'https://socialmate.studio/queue',
    })
  })

  server.registerTool('list_queue', {
    title: 'List scheduled posts',
    description:
      'Posts waiting to go out, soonest first. Without workspace_id this includes posts you wrote in client ' +
      'workspaces too; each post names its workspace_id. Accounts are per workspace, so check a post\'s ' +
      'platforms with list_connected_accounts for that same workspace_id before calling one missing.',
    inputSchema: {
      workspace_id: WORKSPACE,
      limit: z.number().int().min(1).max(100).optional().describe('How many to return (default 25).'),
    },
    annotations: { title: 'List scheduled posts', readOnlyHint: true, openWorldHint: false },
  }, async ({ workspace_id, limit }) => {
    const qs = new URLSearchParams({ view: 'queue' })
    if (workspace_id) qs.set('workspaceId', workspace_id)
    const res = await callRoute(caller, workspacePostsGet, `/api/workspaces/posts?${qs}`, 'GET')
    if (res.status !== 200) return fail(routeErrorText(res.status, res.body))
    const posts = Array.isArray(res.body.posts) ? res.body.posts as Record<string, unknown>[] : []
    return ok({ count: posts.length, posts: posts.slice(0, limit ?? 25).map(publicPost) })
  })

  server.registerTool('cancel_scheduled_post', {
    title: 'Cancel a scheduled post',
    description: 'Stop a scheduled post from going out. It moves back to Drafts in SocialMate, as Cancel does in the Queue.',
    inputSchema: { post_id: z.string().uuid().describe('The post id from list_queue or schedule_post.') },
    annotations: { title: 'Cancel a scheduled post', readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, async ({ post_id }) => {
    const found = await onePost(caller, post_id)
    if (found.error) return fail(found.error)
    if (!found.post || found.post.can_manage === false) return fail('That post was not found among posts you can manage.')
    if (found.post.status !== 'scheduled') return fail(`That post is ${String(found.post.status)}, not scheduled, so there is nothing to cancel.`)
    const res = await callRoute(caller, workspacePostsPatch, '/api/workspaces/posts', 'PATCH', { ids: [post_id], action: 'unschedule' })
    if (res.status !== 200) return fail(routeErrorText(res.status, res.body))
    const updated = Array.isArray(res.body.updated) ? res.body.updated : []
    if (!updated.includes(post_id)) return fail('That post was not found among scheduled posts you can manage.')
    return ok({ post_id, status: 'draft' })
  })

  server.registerTool('delete_post', {
    title: 'Delete a post',
    description: 'Delete a draft or scheduled post you can manage. This cannot be undone.',
    inputSchema: { post_id: z.string().uuid().describe('The post id.') },
    annotations: { title: 'Delete a post', readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  }, async ({ post_id }) => {
    const found = await onePost(caller, post_id)
    if (found.error) return fail(found.error)
    if (!found.post || found.post.can_manage === false) return fail('That post was not found among posts you can manage.')
    if (!['draft', 'scheduled'].includes(String(found.post.status))) {
      return fail(`That post is ${String(found.post.status)}. Only drafts and scheduled posts can be deleted from here.`)
    }
    const res = await callRoute(caller, workspacePostsDelete, '/api/workspaces/posts', 'DELETE', { ids: [post_id] })
    if (res.status !== 200) return fail(routeErrorText(res.status, res.body))
    const deleted = Array.isArray(res.body.deleted) ? res.body.deleted : []
    if (!deleted.includes(post_id)) return fail('That post was not found among posts you can manage.')
    return ok({ post_id, deleted: true })
  })

  return server
}
