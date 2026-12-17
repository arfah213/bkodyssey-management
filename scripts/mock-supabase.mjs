// A small stand-in for Supabase, for checks without a project. The real migrations run
// in PGlite, and every request runs as `authenticated` with RLS. It understands only the
// PostgREST and Storage requests this app makes. It is NOT a real Supabase.
import { readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'

export const OWNER = '11111111-1111-1111-1111-111111111111'
export const EMAIL = 'owner@example.test'
export const PASSWORD = 'fake-password'

const STUB = `
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create schema extensions;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id serial primary key, bucket_id text, name text);
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1 : array_length(string_to_array(name, '/'), 1) - 1] $$;
  alter table storage.objects enable row level security;
  grant usage on schema public, auth, extensions, storage to anon, authenticated;
  grant all on storage.objects to anon, authenticated;
  grant usage on all sequences in schema storage to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
`

const user = { id: OWNER, aud: 'authenticated', role: 'authenticated', email: EMAIL, app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' }
const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const token = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: OWNER, exp: 4102444800, role: 'authenticated' })}.sig`
const session = { access_token: token, refresh_token: 'fake-refresh', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user }
const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
  'access-control-expose-headers': 'content-range',
}

const name = (value) => {
  if (!/^[a-z_]+$/.test(value)) throw new Error(`bad identifier ${value}`)
  return `"${value}"`
}

/** Splits on commas that are not inside quotes or brackets. */
function split(text) {
  const parts = []
  let current = ''
  let quoted = false
  let depth = 0
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted && c === '\\') current += c + text[++i]
    else if (c === '"') (quoted = !quoted), (current += c)
    else if (!quoted && c === '(') depth++, (current += c)
    else if (!quoted && c === ')') depth--, (current += c)
    else if (!quoted && depth === 0 && c === ',') parts.push(current), (current = '')
    else current += c
  }
  return [...parts, current]
}
const unquote = (v) => (v.startsWith('"') && v.endsWith('"') ? v.slice(1, -1).replace(/\\(.)/g, '$1') : v)

function condition(column, expression, params) {
  const col = `t.${name(column)}`
  const negate = expression.startsWith('not.')
  const [op, ...rest] = (negate ? expression.slice(4) : expression).split('.')
  const raw = rest.join('.')
  const bind = (v) => `$${params.push(v)}`
  let sql
  if (op === 'is') sql = `${col} is ${raw === 'null' ? 'null' : raw === 'true' ? 'true' : 'false'}`
  else if (op === 'in') sql = `${col} in (${split(raw.slice(1, -1)).map((v) => bind(unquote(v))).join(',')})`
  else if (op === 'like' || op === 'ilike') sql = `${col} ${op} ${bind(unquote(raw).replace(/\*/g, '%'))}`
  else {
    const symbol = { eq: '=', gt: '>', gte: '>=', lt: '<', lte: '<=', neq: '<>' }[op]
    if (!symbol) throw new Error(`unsupported operator ${op}`)
    sql = `${col} ${symbol} ${bind(unquote(raw))}`
  }
  return negate ? `not (${sql})` : sql
}

function where(search, params) {
  const clauses = []
  for (const [key, value] of search) {
    if (['select', 'order', 'offset', 'limit', 'on_conflict', 'columns'].includes(key)) continue
    if (key === 'or') {
      const any = split(value.slice(1, -1)).map((item) => {
        const dot = item.indexOf('.')
        return condition(item.slice(0, dot), item.slice(dot + 1), params)
      })
      clauses.push(`(${any.join(' or ')})`)
    } else clauses.push(condition(key, value, params))
  }
  return clauses.length ? ` where ${clauses.join(' and ')}` : ''
}

const columns = (search) => {
  const list = search.get('select') ?? '*'
  return list === '*' ? '*' : list.split(',').map((c) => name(c.trim())).join(', ')
}

export async function createMock() {
  const db = new PGlite({ extensions: { pg_trgm } })
  await db.exec(STUB)
  const dir = 'supabase/migrations'
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(`${dir}/${file}`, 'utf8'))
  const files = new Map()
  const failures = []

  // PGlite has one connection, so requests take turns.
  let queue = Promise.resolve()
  const asOwner = (run) => {
    const next = queue.then(async () => {
      await db.exec(`set role authenticated; set request.jwt.claim.sub = '${OWNER}';`)
      try {
        return await run()
      } finally {
        await db.exec('reset role; reset request.jwt.claim.sub;')
      }
    })
    queue = next.catch(() => {})
    return next
  }
  const rows = async (sql, params) => (await db.query(`with r as (${sql}) select coalesce(json_agg(r), '[]') as data from r`, params)).rows[0].data

  async function rest(method, table, search, headers, body) {
    const t = `public.${name(table)}`
    const prefer = headers.prefer ?? ''
    const single = (headers.accept ?? '').includes('vnd.pgrst.object')
    const reply = (data, status = 200, extra = {}) => {
      if (single && data.length !== 1) return { status: 406, json: { code: 'PGRST116', message: 'not one row' } }
      return { status, headers: extra, json: single ? data[0] : data }
    }

    if (method === 'GET' || method === 'HEAD') {
      const params = []
      const filter = where(search, params)
      const extra = {}
      if (prefer.includes('count=exact')) {
        const [{ n }] = (await db.query(`select count(*)::int as n from ${t} t${filter}`, params)).rows
        extra['content-range'] = `0-0/${n}`
      }
      if (method === 'HEAD') return { status: 200, headers: extra }
      const order = search.get('order')
      let sql = `select ${columns(search)} from ${t} t${filter}`
      if (order) sql += ` order by ${order.split(',').map((o) => { const [c, d] = o.split('.'); return `${name(c)} ${d === 'desc' ? 'desc nulls last' : 'asc'}` }).join(', ')}`
      if (search.get('limit')) sql += ` limit ${Number(search.get('limit'))}`
      if (search.get('offset')) sql += ` offset ${Number(search.get('offset'))}`
      return reply(await rows(sql, params), 200, extra)
    }

    const returning = `returning ${columns(search)}`
    const representation = prefer.includes('return=representation')
    if (method === 'POST') {
      const input = [JSON.parse(body.toString())].flat()
      const out = []
      for (const row of input) {
        const keys = Object.keys(row).map(name)
        const conflict = search.get('on_conflict')
        let tail = prefer.includes('ignore-duplicates') && conflict ? ` on conflict (${name(conflict)}) do nothing` : ''
        // upsert(): update the row with the same primary key.
        if (prefer.includes('merge-duplicates')) tail = ` on conflict (${name(conflict ?? 'id')}) do update set ${keys.map((k) => `${k} = excluded.${k}`)}`
        const insert = keys.length
          ? `insert into ${t} (${keys}) select ${keys} from json_populate_record(null::${t}, $1::json)${tail}`
          : `insert into ${t} default values${tail}`
        out.push(...(await rows(`${insert} ${returning}`, keys.length ? [JSON.stringify(row)] : [])))
      }
      return representation ? reply(out, 201) : { status: 201 }
    }
    if (method === 'PATCH') {
      const row = JSON.parse(body.toString())
      const params = [JSON.stringify(row)]
      const set = Object.keys(row).map((k) => `${name(k)} = src.${name(k)}`)
      const out = await rows(
        `update ${t} t set ${set} from json_populate_record(null::${t}, $1::json) src${where(search, params)} returning ${columns(search) === '*' ? 't.*' : columns(search).split(', ').map((c) => `t.${c}`)}`,
        params,
      )
      return representation ? reply(out) : { status: 204 }
    }
    if (method === 'DELETE') {
      const params = []
      await db.query(`delete from ${t} t${where(search, params)}`, params)
      return { status: 204 }
    }
    throw new Error(`unsupported ${method}`)
  }

  const functions = {
    create_invoice: ['p'],
    update_invoice: ['p_id', 'p'],
    void_invoice: ['p_id'],
    set_ads_mode: ['p_project', 'p_uniform'],
    mark_project_delivered: ['p_project', 'p_all_ads', 'p_set_stage'],
    period_summary: ['p_from', 'p_to'],
    save_project_ads: ['p_project', 'p_rows'],
  }
  async function rpc(fn, body) {
    const names = functions[fn]
    if (!names) throw new Error(`unknown function ${fn}`)
    const args = JSON.parse(body.toString())
    const values = names.map((n) => (n === 'p_rows' || n === 'p' ? JSON.stringify(args[n]) : args[n]))
    const call = `public.${fn}(${names.map((_, i) => `$${i + 1}`)})`
    if (fn.endsWith('_invoice')) return { status: 200, json: (await rows(`select * from ${call}`, values))[0] }
    if (fn === 'save_project_ads') return { status: 200, json: await rows(`select * from ${call}`, values) }
    const { rows: [row] } = await db.query(`select to_json(${call}) as result`, values)
    return fn === 'set_ads_mode' ? { status: 204 } : { status: 200, json: row.result }
  }

  async function storage(method, path, headers, body) {
    if (method === 'POST' && path === 'object/list/scripts') {
      const { prefix, limit = 100, offset = 0 } = JSON.parse(body.toString())
      const found = [...files].filter(([key]) => key.slice(0, key.lastIndexOf('/')) === prefix)
      return { status: 200, json: found.slice(offset, offset + limit).map(([key, f]) => ({ name: key.slice(prefix.length + 1), id: key, metadata: { size: f.data.length } })) }
    }
    if (method === 'POST' && path.startsWith('object/sign/scripts/')) {
      const key = decodeURIComponent(path.slice('object/sign/scripts/'.length))
      if (!files.has(key)) return { status: 404, json: { message: 'not found' } }
      return { status: 200, json: { signedURL: `/object/sign/scripts/${encodeURI(key)}?token=t` } }
    }
    if (method === 'GET' && path.startsWith('object/sign/scripts/')) {
      const file = files.get(decodeURIComponent(path.slice('object/sign/scripts/'.length)))
      return file ? { status: 200, headers: { 'content-type': file.type }, body: file.data } : { status: 404 }
    }
    if (method === 'POST' && path.startsWith('object/scripts/')) {
      const key = decodeURIComponent(path.slice('object/scripts/'.length))
      await db.query(`insert into storage.objects (bucket_id, name) values ('scripts', $1)`, [key])
      files.set(key, { data: body, type: headers['content-type'] })
      return { status: 200, json: { Key: `scripts/${key}` } }
    }
    if (method === 'DELETE' && path === 'object/scripts') {
      const { prefixes } = JSON.parse(body.toString())
      for (const key of prefixes) {
        await db.query(`delete from storage.objects where name = $1`, [key])
        files.delete(key)
      }
      return { status: 200, json: [] }
    }
    throw new Error(`unsupported storage ${method} ${path}`)
  }

  /** Takes a request, returns { status, headers, body }. */
  async function handle(method, url, headers, body) {
    const { pathname, searchParams } = new URL(url)
    let result
    try {
      if (method === 'OPTIONS') result = { status: 204 }
      else if (pathname === '/auth/v1/token') {
        const ok = JSON.parse(body.toString()).password === PASSWORD
        result = ok ? { status: 200, json: session } : { status: 400, json: { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' } }
      } else if (pathname.startsWith('/auth/v1/')) result = { status: 204 }
      else if (pathname.startsWith('/rest/v1/rpc/')) result = await asOwner(() => rpc(pathname.slice(13), body))
      else if (pathname.startsWith('/rest/v1/')) result = await asOwner(() => rest(method, pathname.slice(9), searchParams, headers, body))
      else if (pathname.startsWith('/storage/v1/')) result = await asOwner(() => storage(method, pathname.slice(12), headers, body))
      else result = { status: 404 }
    } catch (error) {
      if (error.code !== '22P02') failures.push(`${method} ${pathname}${new URL(url).search}: ${error.message}`)
      result = { status: 400, json: { code: error.code, message: error.message } }
    }
    const json = result.json !== undefined
    return {
      status: result.status,
      headers: { ...cors, ...(json && { 'content-type': 'application/json' }), ...result.headers },
      body: json ? JSON.stringify(result.json) : result.body,
    }
  }

  return { db, files, failures, handle, asOwner, rows }
}

/** The same mock over HTTP, for Node scripts such as the seeder. */
export async function serveMock(mock, port) {
  const server = createServer(async (req, res) => {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const response = await mock.handle(req.method, `http://127.0.0.1:${port}${req.url}`, req.headers, Buffer.concat(chunks))
    res.writeHead(response.status, response.headers)
    res.end(response.body)
  })
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve))
  return server
}
