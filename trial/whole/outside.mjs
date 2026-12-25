/**
 * Everything outside SocialMate, pretended, on one machine. The test's machine sends all of
 * these names here (/etc/hosts), and the container isn't allowed to reach anywhere else, so
 * nothing real can be posted, charged or emailed.
 *
 *   node outside.mjs --names     the names it answers for
 *   node outside.mjs CERT KEY    starts it: https on 443, and its own switches on 9999
 */
import https from 'node:https'
import http from 'node:http'
import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import { readFileSync } from 'node:fs'

const seen = [], rules = [], who = {}, subs = {}, sessions = {}, customers = {}, videos = {}
let target = 3000, n = 1000, mails = 0
const next = p => `${p}${++n}`
const sha = b => createHash('sha256').update(b).digest('hex')
const back = (q, platform) => { const u = new URL(q.get('redirect_uri')); u.searchParams.set('code', `${platform}-${who[platform] ?? 'ana'}`); if (q.get('state')) u.searchParams.set('state', q.get('state')); return [302, '', { location: u.href }] }
const name = req => String(req.form?.get('code') ?? req.headers.authorization ?? '').split('-').at(-1) || 'ana'
// Bluesky's sign-in names nobody by itself, so its tokens carry whose they are.
const holder = req => /-(\w+)$/.exec(req.headers.authorization ?? '')?.[1] ?? 'ana'
const token = (req, platform, more = {}) => [200, { access_token: `tok-${platform}-${name(req)}`, refresh_token: `ref-${platform}-${name(req)}`, expires_in: 7200, scope: 'all', token_type: 'bearer', ...more }]
const tiktok = data => [200, { data, error: { code: 'ok', message: '', log_id: 'x' } }]
// Google signs who someone is, and whoever is told checks it against Google's public keys.
const google = generateKeyPairSync('rsa', { modulusLength: 2048 }), stranger = generateKeyPairSync('rsa', { modulusLength: 2048 })
const part = x => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url')
function googleSays(who, nonce, { client = 'pretend-google', key = google.privateKey } = {}) {
  const now = Math.floor(Date.now() / 1000), text = `${part({ alg: 'RS256', kid: 'k1', typ: 'JWT' })}.${part({ iss: 'https://accounts.google.com', aud: client, azp: client, sub: `g-${who}`, email: `${who}@wholecopy.com`, email_verified: true, name: who, nonce, iat: now, exp: now + 3600 })}`
  return `${text}.${sign('RSA-SHA256', Buffer.from(text), key).toString('base64url')}`
}
const list = (object, url) => [200, { object, data: [], has_more: false, url }]

const services = {
  'bsky.social': r => {
    if (r.path.endsWith('createSession')) return /wrong/.test(r.json.password) ? [401, { error: 'AuthenticationRequired', message: 'Invalid identifier or password' }] : [200, { accessJwt: `a1-${r.json.identifier.split('.')[0]}`, refreshJwt: `r1-${r.json.identifier.split('.')[0]}`, did: `did:plc:${r.json.identifier.split('.')[0]}`, handle: r.json.identifier }]
    if (r.path.endsWith('refreshSession')) return [200, { accessJwt: `${next('a')}-${holder(r)}`, refreshJwt: `${next('r')}-${holder(r)}`, did: `did:plc:${holder(r)}`, handle: `${holder(r)}.bsky.social`, didDoc: { service: [{ id: '#atproto_pds', type: 'AtprotoPersonalDataServer', serviceEndpoint: 'https://bsky.social' }] } }]
    if (r.path.endsWith('getServiceAuth')) return [200, { token: 'service' }]
    if (r.path.endsWith('uploadBlob')) return [200, { blob: { $type: 'blob', ref: { $link: r.sha }, mimeType: r.headers['content-type'], size: r.bytes } }]
    if (r.path.endsWith('createRecord')) return [200, { uri: `at://${r.json.repo}/app.bsky.feed.post/${next('p')}`, cid: next('c') }]
    if (r.path.endsWith('getProfile')) return [200, { displayName: 'Ana Clay', handle: 'ana.bsky.social' }]
    return [200, {}]
  },
  'video.bsky.app': r => {
    if (r.path.endsWith('startUpload')) return [200, { jobId: 'job1', partSizeBytes: 8_000_000, partCount: Math.ceil(r.json.sizeBytes / 8_000_000) }]
    if (r.path.endsWith('uploadPart')) return [200, {}]
    if (r.path.endsWith('finishUpload')) return [200, { jobId: 'job1', state: 'JOB_STATE_COMPLETED' }]
    return [200, { jobStatus: { jobId: 'job1', state: 'JOB_STATE_COMPLETED', blob: { $type: 'blob', ref: { $link: 'video' }, mimeType: 'video/mp4', size: 1 } } }]
  },
  'public.api.bsky.app': r => [200, { posts: r.query.getAll('uris').map(uri => ({ uri, likeCount: 7, repostCount: 2, quoteCount: 1, replyCount: 1 })) }],
  'plc.directory': () => [200, { service: [{ id: '#atproto_pds', type: 'AtprotoPersonalDataServer', serviceEndpoint: 'https://bsky.social' }] }],
  'api.telegram.org': r => {
    const [, bot, method] = r.path.split('/'), chat = r.json?.chat_id ?? r.form?.get('chat_id') ?? r.query.get('chat_id')
    if (/bad/.test(bot)) return [401, { ok: false, error_code: 401, description: 'Unauthorized' }]
    const ok = result => [200, { ok: true, result }]
    if (method === 'getMe') return ok({ id: 777, is_bot: true, first_name: 'Studio bot', username: 'studio_bot' })
    if (method === 'getChat') return ok({ id: -100123, title: 'Studio updates', type: 'channel', username: 'studio' })
    if (method === 'getChatMember') return ok({ status: 'administrator', can_post_messages: true, user: { id: 777 } })
    if (method === 'getUpdates') return ok([])
    if (method === 'sendMediaGroup') return ok([{ message_id: ++n, chat: { id: chat } }])
    return ok({ message_id: ++n, chat: { id: chat, username: 'studio' } })
  },
  'discord.com': r => {
    if (r.path === '/api/oauth2/authorize') return back(r.query, 'discord')
    if (r.path === '/api/oauth2/token') return token(r, 'discord')
    if (r.path === '/api/users/@me') return [200, { id: `d-${name(r)}`, username: name(r), global_name: 'Ana', avatar: null }]
    return [200, { id: next(''), channel_id: '55' }]
  },
  'mastodon.example': r => {
    if (r.path === '/api/v1/apps') return [200, { client_id: 'c', client_secret: 's' }]
    if (r.path === '/oauth/authorize') return back(r.query, 'mastodon')
    if (r.path === '/oauth/token') return token(r, 'mastodon')
    if (r.path.endsWith('verify_credentials')) return [200, { id: `m-${name(r)}`, username: name(r), acct: name(r), display_name: 'Ana', avatar: null }]
    if (r.path === '/api/v1/statuses') return [200, { id: next(''), url: 'https://mastodon.example/@ana/1' }]
    if (r.path.startsWith('/api/v1/statuses/')) return [200, { id: r.path.split('/').pop(), favourites_count: 5, reblogs_count: 1, replies_count: 0 }]
    return [200, { id: next('m') }]
  },
  'twitter.com': r => back(r.query, 'twitter'),
  'api.twitter.com': r => {
    if (r.path === '/2/oauth2/token') return token(r, 'twitter')
    if (r.path === '/2/users/me') return [200, { data: { id: `x-${name(r)}`, name: 'Ana', username: name(r) } }]
    if (r.path === '/2/tweets') return [201, { data: { id: next(''), text: r.json?.text } }]
    return [200, {}]
  },
  'api.x.com': r => [200, { data: { id: next('media'), processing_info: { state: 'succeeded' } } }],
  'www.linkedin.com': r => (r.path === '/oauth/v2/authorization' ? back(r.query, 'linkedin') : token(r, 'linkedin')),
  'api.linkedin.com': r => (r.path === '/v2/userinfo' ? [200, { sub: `l-${name(r)}`, name: 'Ana Clay' }] : [201, { id: `urn:li:share:${++n}` }]),
  'accounts.google.com': r => {
    if (r.path === '/.well-known/openid-configuration') return [200, { issuer: 'https://accounts.google.com', authorization_endpoint: 'https://accounts.google.com/o/oauth2/v2/auth', token_endpoint: 'https://oauth2.googleapis.com/token', jwks_uri: 'https://www.googleapis.com/oauth2/v3/certs', userinfo_endpoint: 'https://www.googleapis.com/userinfo/v2/me', response_types_supported: ['code'], subject_types_supported: ['public'], id_token_signing_alg_values_supported: ['RS256'] }]
    if (r.path === '/o/oauth2/v2/auth') return back(r.query, r.query.get('redirect_uri')?.includes('/auth/v1/') ? 'google' : 'youtube')
    if (r.path === '/gsi/client') return [404, 'no button of its own here'] // the page then shows ours
    return [200, 'pretend Google', { 'content-type': 'text/html' }]
  },
  'oauth2.googleapis.com': r => token(r, 'youtube'),
  'www.googleapis.com': r => {
    if (r.path === '/oauth2/v3/certs') return [200, { keys: [{ ...google.publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' }] }]
    if (r.path === '/userinfo/v2/me') return [200, { id: `g-${name(r)}`, sub: `g-${name(r)}`, email: `${name(r)}@wholecopy.com`, verified_email: true, email_verified: true, name: name(r) }]
    if (r.path === '/youtube/v3/channels') return [200, { items: [{ id: `UC-${name(r)}`, snippet: { title: 'Ana Clay', thumbnails: {} }, status: {} }] }]
    if (r.path.startsWith('/upload/') && r.method === 'POST') return [200, '', { location: 'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=u1' }]
    if (r.path.startsWith('/upload/')) return [200, { id: next('yt'), status: { uploadStatus: 'uploaded', privacyStatus: 'public' } }]
    return [200, { items: [] }]
  },
  'www.tiktok.com': r => (r.path.startsWith('/v2/auth/authorize') ? back(r.query, 'tiktok') : [200, {}]),
  'open.tiktokapis.com': r => {
    if (r.path.startsWith('/v2/oauth/token')) return token(r, 'tiktok', { open_id: `t-${name(r)}`, refresh_expires_in: 31536000, scope: 'user.info.basic,video.publish,video.upload' })
    if (r.path.startsWith('/v2/user/info')) return tiktok({ user: { open_id: `t-${name(r)}`, display_name: 'Ana Clay', avatar_url: '' } })
    if (r.path.includes('creator_info')) return tiktok({ creator_username: 'ana', creator_nickname: 'Ana', privacy_level_options: ['PUBLIC_TO_EVERYONE', 'SELF_ONLY'], max_video_post_duration_sec: 600, comment_disabled: false, duet_disabled: false, stitch_disabled: false })
    if (r.path.includes('/status/')) return tiktok({ status: 'PUBLISH_COMPLETE', publicaly_available_post_id: ['7001'] })
    return tiktok({ publish_id: next('pub') })
  },
  'generativelanguage.googleapis.com': r => {
    // A video is handed over, read for a moment, asked about, and thrown away.
    if (r.path === '/upload/v1beta/files') { const name = `files/${next('v')}`; videos[name] = { asked: 0, bytes: r.bytes }; return [200, { file: { name, uri: `https://generativelanguage.googleapis.com/v1beta/${name}`, mimeType: 'video/mp4', state: 'PROCESSING' } }] }
    const name = r.path.replace('/v1beta/', '')
    if (name.startsWith('files/')) {
      if (!videos[name]) return [404, { error: { code: 404, message: 'gone', status: 'NOT_FOUND' } }]
      if (r.method === 'DELETE') { delete videos[name]; return [200, {}] }
      return [200, { name, uri: `https://generativelanguage.googleapis.com/v1beta/${name}`, mimeType: 'video/mp4', state: ++videos[name].asked > 1 ? 'ACTIVE' : 'PROCESSING' }]
    }
    const words = JSON.stringify(r.json?.contents ?? '').includes('fileData')
      ? JSON.stringify({ cuts: [{ start: 2, end: 3.5, reason: 'a long pause' }], captions: [{ start: 0, end: 2, text: 'Opening the kiln' }], hook: 'Watch this', caption: 'Twelve mugs, no cracks' })
      : 'Twelve mugs down. My shoulders have opinions.'
    return [200, { candidates: [{ content: { role: 'model', parts: [{ text: words }] }, finishReason: 'STOP', index: 0 }], usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 12, totalTokenCount: 132 }, modelVersion: 'pretend' }]
  },
  // Its answer says how many emails have gone, this one included.
  'api.resend.com': r => { const many = r.path.endsWith('/batch') ? r.json ?? [] : null; mails += many ? many.length : 1; return [200, many ? { data: many.map(() => ({ id: next('e') })) } : { id: next('e') }, { 'x-resend-daily-quota': String(mails), 'x-resend-monthly-quota': String(300 + mails) }] },
  'api.stripe.com': r => {
    const p = r.path.replace('/v1/', '')
    if (p === 'checkout/sessions' && r.method === 'POST') { const id = next('cs_test_'); sessions[id] = Object.fromEntries(r.form); return [200, { id, object: 'checkout.session', url: `https://checkout.stripe.com/c/pay/${id}`, status: 'open' }] }
    if (p.startsWith('subscriptions/') && subs[p.split('/')[1]]) return [200, subs[p.split('/')[1]]]
    if (p.endsWith('/search')) return list('search_result', `/v1/${p}`)
    if (p === 'customers' && r.method === 'GET') {
      const mine = Object.entries(customers).filter(([, email]) => email === r.query.get('email')).map(([id, email]) => ({ id, object: 'customer', email, subscriptions: { object: 'list', data: Object.values(subs).filter(s => s.customer === id) } }))
      return [200, { object: 'list', data: mine, has_more: false, url: '/v1/customers' }]
    }
    if (p === 'billing_portal/sessions') return [200, { id: next('bps_'), object: 'billing_portal.session', url: `https://billing.stripe.com/p/session/test_${n}` }]
    if (r.method === 'GET') return list('list', `/v1/${p}`)
    return [200, { id: next('obj_'), object: 'thing' }]
  },
  'checkout.stripe.com': () => [200, '<title>Pretend Stripe</title>', { 'content-type': 'text/html' }],
  'www.reddit.com': () => [200, { data: { children: [] } }],
}
// Its own two: SocialMate's container, and Supabase's software under the kind of name it has when hosted.
const SITE = 'socialmate.studio', BASE = 'pretend.supabase.co'
if (process.argv[2] === '--names') { console.log([SITE, `www.${SITE}`, BASE, ...Object.keys(services)].join(' ')); process.exit() }

/** The front door a host gives: https outside, plain http inside. */
function passOn(req, res, port) {
  const up = http.request({ host: '127.0.0.1', port, path: req.url, method: req.method, headers: { ...req.headers, 'x-forwarded-proto': 'https', 'x-forwarded-for': '203.0.113.7' } }, answer => { res.writeHead(answer.statusCode, answer.headers); answer.pipe(res) })
  up.on('error', err => { if (!res.headersSent) res.writeHead(502); res.end(`nothing answered: ${err.code}`) })
  res.on('close', () => up.destroy())
  req.pipe(up)
}
const read = req => new Promise(ok => { const parts = []; req.on('data', c => parts.push(c)); req.on('end', () => ok(Buffer.concat(parts))) })

https.createServer({ cert: readFileSync(process.argv[2]), key: readFileSync(process.argv[3]) }, (req, res) => reply(req, res).catch(err => {
  // One request it can't read must not end the whole world for everything after it.
  console.error(`${req.method} ${req.headers.host}${req.url}:`, err); if (!res.headersSent) res.writeHead(500); res.end()
})).listen(443, () => console.log('the pretend outside world is up'))
async function reply(req, res) {
  const host = String(req.headers.host).split(':')[0]
  if (host.endsWith(SITE)) return passOn(req, res, target)
  // Supabase's own numbers, which only its hosted projects answer with, and only to the service key.
  if (host === BASE && req.url === '/customer/v1/privileged/metrics') { const ours = /^Basic c2VydmljZV9yb2xlOmV5/.test(String(req.headers.authorization)); res.writeHead(ours ? 200 : 401); return res.end(ours ? '# TYPE pg_database_size_mb gauge\npg_database_size_mb{service_type="db"} 52.66\nauth_users_user_count{service_type="gotrue"} 6\n' : '') }
  if (host === BASE) return passOn(req, res, 54321)
  const url = new URL(req.url, `https://${host}`), body = await read(req), type = String(req.headers['content-type'])
  const r = { at: Date.now(), host, method: req.method, path: url.pathname, query: url.searchParams, headers: req.headers, bytes: body.length, sha: sha(body) }
  if (type.includes('json')) try { r.json = JSON.parse(body.toString()) } catch { /* not json after all */ }
  if (type.includes('urlencoded')) r.form = new URLSearchParams(body.toString())
  if (type.includes('multipart/form-data')) { const f = await new Response(body, { headers: { 'content-type': type } }).formData(); r.form = new URLSearchParams(); r.files = []; for (const [k, v] of f) typeof v === 'string' ? r.form.set(k, v) : r.files.push({ name: k, bytes: v.size, sha: sha(Buffer.from(await v.arrayBuffer())) }) }
  seen.push({ at: r.at, host, method: r.method, path: r.path, query: url.search, bytes: r.bytes, sha: r.sha, json: r.json, form: r.form && Object.fromEntries(r.form), files: r.files })
  const rule = rules.find(x => x.host === host && r.path.includes(x.path) && x.times > 0 && (!x.says || JSON.stringify(r.json ?? '').includes(x.says)))
  if (rule) { rule.times--; if (rule.ms) await new Promise(ok => setTimeout(ok, rule.ms)) }
  const [status, answer, headers] = rule?.status ? [rule.status, rule.body ?? {}] : services[host]?.(r) ?? [404, { error: `nobody pretends to be ${host}` }]
  res.writeHead(status, { 'content-type': 'application/json', ...headers }); res.end(typeof answer === 'string' ? answer : JSON.stringify(answer))
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'), b = req.method === 'POST' ? JSON.parse((await read(req)).toString() || '{}') : {}
  let out = { ok: true }
  if (url.pathname === '/seen') out = seen.filter(s => s.host === url.searchParams.get('host') && s.path.includes(url.searchParams.get('path') ?? '') && s.at >= Number(url.searchParams.get('since') ?? 0))
  if (url.pathname === '/hosts') out = [...new Set(seen.map(s => s.host))]
  if (url.pathname === '/rule') rules.push({ times: 1, path: '', ...b })
  if (url.pathname === '/no-rules') rules.length = 0
  if (url.pathname === '/who') Object.assign(who, b)
  if (url.pathname === '/sub') subs[b.id] = b
  if (url.pathname === '/customer') customers[b.id] = b.email
  if (url.pathname === '/videos') out = videos
  if (url.pathname === '/session') out = sessions[url.searchParams.get('id')] ?? null
  if (url.pathname === '/google') out = { token: googleSays(b.who, b.nonce, { client: b.client, key: b.forged ? stranger.privateKey : undefined }) }
  if (url.pathname === '/target') target = b.port
  if (url.pathname === '/mails') mails = b.n
  res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(out))
}).listen(9999)
