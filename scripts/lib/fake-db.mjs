/**
 * A small in-memory stand-in for the Supabase client, for tests that run a route
 * or a helper. Holds real filters, so a query that forgets one finds the row it
 * should not have. `fail` names calls that answer with an error, as 'update posts',
 * and `unique` the columns a table holds only once, as { posts: ['id'] }.
 * Every call lands in `log` in order; `files` is what each storage bucket holds, `sizes`
 * how big a file is by its path, and `users` maps a user id to an email address.
 */
export function fakeDb(tables = {}, { fail = {}, files = {}, sizes = {}, users = {}, unique = {} } = {}) {
  const log = []
  const from = table => {
    const where = []
    let op = 'select', row = null, opts = {}, range = null, wantsRows = false, limit = null, sort = null
    const hit = r => where.every(f => f(r))
    const run = () => {
      log.push({ op, table, row })
      if (fail[`${op} ${table}`]) return { data: null, count: null, error: { message: `${op} ${table} failed` } }
      const rows = (tables[table] ??= [])
      if (op === 'delete') { const gone = rows.filter(hit); tables[table] = rows.filter(r => !hit(r)); return { data: wantsRows ? gone : null, error: null } }
      if (op === 'update') {
        const hits = rows.filter(hit)
        const taken = (unique[table] ?? []).find(k => row[k] != null && hits.length && rows.some(r => r[k] === row[k] && (hits.length > 1 || r !== hits[0])))
        if (taken) return { data: null, count: null, error: { code: '23505', message: `duplicate key value violates unique constraint (${table}.${taken})` } }
        hits.forEach(r => Object.assign(r, row)); return { data: wantsRows ? hits.map(r => ({ ...r })) : null, error: null }
      }
      if (op === 'insert') {
        const made = [row].flat().map((r, i) => ({ id: `${table}-${rows.length + i + 1}`, created_at: new Date().toISOString(), ...r }))
        const twice = (unique[table] ?? []).find(k => made.some((m, i) => m[k] != null && [...rows, ...made.slice(0, i)].some(r => r[k] === m[k])))
        if (twice) return { data: null, count: null, error: { code: '23505', message: `duplicate key value violates unique constraint (${table}.${twice})` } }
        rows.push(...made)
        return { data: made, error: null }
      }
      if (op === 'upsert') {
        const keys = (opts.onConflict ?? 'id').split(','), old = rows.find(r => keys.every(k => r[k] === row[k]))
        if (old && opts.ignoreDuplicates) return { data: [], error: null }
        if (old) { Object.assign(old, row); return { data: [old], error: null } }
        const made = { id: `${table}-${rows.length + 1}`, created_at: new Date().toISOString(), ...row }
        rows.push(made)
        return { data: [made], error: null }
      }
      let found = rows.filter(hit).map(r => ({ ...r }))
      if (sort) found.sort((a, b) => ((a[sort.key] ?? '') < (b[sort.key] ?? '') ? -1 : (a[sort.key] ?? '') > (b[sort.key] ?? '') ? 1 : 0) * (sort.ascending ? 1 : -1))
      const count = found.length
      if (range) found = found.slice(range[0], range[1] + 1)
      if (limit != null) found = found.slice(0, limit)
      return { data: opts.head ? null : found, count, error: null }
    }
    const one = strict => async () => {
      const r = run()
      if (r.error) return r
      const list = [r.data ?? []].flat()
      if (list.length > 1 || (strict && list.length !== 1)) return { data: null, error: { code: 'PGRST116', message: `${list.length} rows` } }
      return { data: list[0] ?? null, error: null }
    }
    const q = {
      select: (_columns, o) => { if (op === 'select') opts = o ?? {}; else wantsRows = true; return q },
      insert: r => { op = 'insert'; row = r; return q },
      update: r => { op = 'update'; row = r; return q },
      upsert: (r, o) => { op = 'upsert'; row = r; opts = o ?? {}; return q },
      delete: () => { op = 'delete'; return q },
      eq: (k, v) => { where.push(r => r[k] === v); return q },
      neq: (k, v) => { where.push(r => r[k] !== v); return q },
      ilike: (k, v) => { where.push(r => String(r[k] ?? '').toLowerCase() === v.toLowerCase()); return q }, // whole words only: no % here
      match: all => { for (const [k, v] of Object.entries(all)) where.push(r => r[k] === v); return q },
      is: (k, v) => { where.push(r => (r[k] ?? null) === v); return q },
      in: (k, list) => { where.push(r => list.includes(r[k])); return q },
      gte: (k, v) => { where.push(r => r[k] >= v); return q },
      lte: (k, v) => { where.push(r => r[k] <= v); return q },
      lt: (k, v) => { where.push(r => r[k] < v); return q },
      contains: (k, list) => { where.push(r => Array.isArray(list) ? list.every(v => (r[k] ?? []).includes(v)) : Object.entries(list).every(([f, v]) => r[k]?.[f] === v)); return q },
      overlaps: (k, list) => { where.push(r => list.some(v => (r[k] ?? []).includes(v))); return q },
      // 'a.is.null,a.lt.2026-01-01': true when any one of them is.
      or: list => {
        const tests = list.split(',').map(part => {
          const [, k, is, v] = part.match(/^(\w+)\.(\w+)\.(.*)$/)
          if (is === 'is' && v === 'null') return r => (r[k] ?? null) === null
          if (is === 'lt') return r => r[k] != null && r[k] < v
          if (is === 'eq') return r => String(r[k]) === v
          throw new Error(`fake-db: no .or() for ${part}`)
        })
        where.push(r => tests.some(t => t(r)))
        return q
      },
      not: (k, _is, v) => { where.push(r => (r[k] ?? null) !== v); return q },
      order: (key, { ascending = true } = {}) => { sort ??= { key, ascending }; return q },
      range: (a, b) => { range = [a, b]; return q },
      limit: n => { limit = n; return q },
      maybeSingle: one(false),
      single: one(true),
      then: (a, b) => Promise.resolve().then(run).then(a, b),
    }
    return q
  }
  const storage = {
    from: bucket => ({
      list: async (folder, { limit: size = 100, offset = 0 } = {}) => {
        log.push({ op: 'list', table: `storage:${bucket}`, folder })
        if (fail[`list ${bucket}`]) return { data: null, error: { message: 'list failed' } }
        const names = (files[bucket] ?? []).filter(p => p.startsWith(`${folder}/`)).map(p => p.slice(folder.length + 1))
        return { data: names.map(name => ({
          name, id: name.includes('/') ? null : `f-${name}`, created_at: '2026-12-01T00:00:00Z',
          metadata: { size: sizes[`${folder}/${name}`] ?? 0, mimetype: /\.(png|jpg)$/.test(name) ? 'image/png' : 'video/mp4' },
        })).slice(offset, offset + size), error: null }
      },
      getPublicUrl: path => ({ data: { publicUrl: `https://x.supabase.co/storage/v1/object/public/${bucket}/${path}` } }),
      createSignedUploadUrl: async path => { log.push({ op: 'sign', table: `storage:${bucket}`, path }); return { data: { signedUrl: `https://put/${path}` }, error: null } },
      upload: async path => { log.push({ op: 'upload', table: `storage:${bucket}`, path }); (files[bucket] ??= []).push(path); return { data: { path }, error: null } },
      remove: async paths => {
        log.push({ op: 'remove', table: `storage:${bucket}`, paths })
        files[bucket] = (files[bucket] ?? []).filter(p => !paths.includes(p))
        return { data: [], error: null }
      },
    }),
  }
  const auth = { admin: { getUserById: async id => ({ data: { user: users[id] ? { id, email: users[id] } : null }, error: null }) } }
  return { from, storage, auth, tables, files, log }
}
