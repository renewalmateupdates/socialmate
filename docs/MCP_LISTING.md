# SocialMate MCP server: setup and directory listings

The server is `https://socialmate.studio/api/mcp` (streamable HTTP, stateless,
JSON responses). Code: `app/api/mcp/route.ts`, `lib/mcp/`. Public page: `/mcp`.
**Claude directory: submitted Dec 18, 2026** (slug `socialmate`, contact socialmatehq@gmail.com; review takes weeks). Every tool was run live on socialmatehq first. mcp.so is paid only and Smithery no longer takes submissions; the official MCP Registry needs a GitHub personal access token from Joshua. ChatGPT not submitted.

## 1. Before it works at all (Joshua, Supabase dashboard)

The MCP route only takes tokens from Supabase's OAuth 2.1 server, which is
**off** for the project today (discovery answered `feature_disabled` on Dec 18).

1. Supabase > Authentication > OAuth Server: turn on OAuth 2.1 server.
2. Authorization Path: `/oauth/consent` (joined to the Site URL,
   `https://socialmate.studio`).
3. Allow dynamic client registration: on. Claude and ChatGPT register
   themselves (RFC 7591). Supabase warns that this lets any MCP client
   register; each still needs a person to sign in and press Allow.
4. Check: `https://arwziubvjqfekkpohbbp.supabase.co/.well-known/oauth-authorization-server/auth/v1`
   answers 200, with `code_challenge_methods_supported` including `S256` and a
   `registration_endpoint`.
5. Add it as a custom connector in Claude (Settings > Connectors) with the
   server URL, sign in, Allow, and run each tool once.

Until step 1, the endpoint answers every request with 401 and the challenge,
which is harmless.

## 2. Claude connectors directory

Submitted at https://claude.ai/directory/manage ("MCP connector"); anyone on a
paid Claude plan can submit. Source: https://claude.com/docs/connectors/building/submission

| Field | Draft |
|---|---|
| Server URL | `https://socialmate.studio/api/mcp` (single URL) |
| Tools | synced from the server; each has a `title` and `readOnlyHint` or `destructiveHint` |
| Name (100) | SocialMate |
| One-liner (200) | Schedule posts to Bluesky, Mastodon, LinkedIn, Discord, Telegram, X and more from Claude, within your SocialMate plan. |
| Description (2,000) | See below |
| Categories | Productivity; Marketing |
| Documentation URL | https://socialmate.studio/mcp |
| Privacy policy | https://socialmate.studio/privacy |
| Support contact | socialmatehq@gmail.com |
| Icon | `public/` app icon (square PNG) |
| Slug (permanent) | `socialmate` |
| Use cases | Needs a SocialMate account (free) with at least one platform connected. Reads and writes. |
| Company | Gilgamesh Enterprise LLC, https://socialmate.studio |
| Authentication | OAuth 2.1 (Supabase Auth), DCR; no Anthropic-held client needed |
| Data handling | Our own API; tokens stay in SocialMate |
| Test & launch | confirm every tool was run in a custom connector |
| Compliance | seven acknowledgments: **Joshua reads and ticks them** |

Description draft:

> SocialMate is a social media scheduler with a free plan. Connect it to Claude
> and schedule posts by asking: "Post this to Bluesky and LinkedIn tomorrow at
> 9 AM Eastern." Claude can list the accounts you have connected, schedule text
> posts, show your queue, and cancel or delete scheduled posts. Every request
> goes through the same checks as the app: your plan's monthly post limit and
> scheduling window, each platform's length limit, and X's rules. It spends no
> AI credits and cannot see your social logins. Videos for YouTube and TikTok
> are scheduled in the app.

Claude's OAuth callback is `https://claude.ai/api/mcp/auth_callback`. With DCR
on it registers itself, so nothing to add by hand.

## 3. ChatGPT apps

OpenAI now takes an MCP server as part of a plugin ZIP uploaded at
platform.openai.com/plugins under a **verified developer identity** (an
organization owner; individual or business verification). Source:
https://developers.openai.com/apps-sdk/deploy/submission and /apps-sdk/build/auth.

| Field | Draft |
|---|---|
| displayName (30) | SocialMate |
| shortDescription (30) | Schedule social posts |
| longDescription | the Claude description above |
| developerName | Gilgamesh Enterprise LLC |
| category | Productivity |
| websiteURL | https://socialmate.studio |
| supportURL | https://socialmate.studio/support |
| privacyPolicyURL | https://socialmate.studio/privacy |
| termsOfServiceURL | https://socialmate.studio/terms |
| defaultPrompt | "What accounts do I have connected?", "Schedule this for Bluesky tomorrow at 9 AM", "What's in my queue this week?" |
| auth | `type: oauth`, `client.mode: dcr`, authorization/token/registration URLs from the Supabase discovery document |
| review | 5 positive and 3 negative test cases, plus a demo video |
| reviewer login | a dedicated test account **with no two-factor**, entered in the dashboard, never in the ZIP |
| domain check | a token served at `/.well-known/openai-apps-challenge` (add when OpenAI issues it) |

Test cases to draft with Joshua: list accounts; schedule to one platform;
schedule to two; list the queue; cancel; refused: a past time, a platform not
connected, Telegram text over 4,096 characters.

ChatGPT's redirect is `https://chatgpt.com/connector/oauth/{callback_id}` unless
the authorization server reports RFC 9207 `iss` support; DCR registers it.

## Joshua's steps, in order

1. Turn on the OAuth server (section 1). Dashboard setting.
2. Make the ChatGPT reviewer account (no 2FA) and its password; pick the icon.
3. Claude: sign in at claude.ai/directory/manage, read and tick the policies, submit.
4. OpenAI: verify identity, record the demo video, upload the ZIP, submit.

## Known gaps

- The MCP spec asks servers to accept only tokens issued for them (RFC 8707
  audience). Supabase's tokens carry `aud: authenticated`; the route instead
  requires the `client_id` claim, which only OAuth-issued tokens have, so a
  browser session token is refused. A Custom Access Token Hook could set the
  audience later.
- The route calls Supabase with the token it received (Supabase is both the
  authorization server and the data API, the setup Supabase documents).
- No "post now" and no drafts in v1: scheduling only, by design.
