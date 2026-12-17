// Runs supabase/setup.sql on an in-process Postgres with minimal stand-ins for
// Supabase's auth and storage schemas, then checks who can see what.
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { beforeAll, describe, expect, it } from 'vitest'

const OWNER = '11111111-1111-1111-1111-111111111111'
const OTHER = '22222222-2222-2222-2222-222222222222'
const TABLES = ['clients', 'packages', 'projects', 'scripts', 'payments', 'revisions', 'app_settings', 'project_ads', 'invoices', 'invoice_items']

const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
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
  -- Supabase grants new public tables to anon by default; the migration must undo that.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
`

let db: PGlite

async function as<T>(role: 'anon' | 'authenticated', user: string, run: () => Promise<T>): Promise<T> {
  await db.exec(`set role ${role}; set request.jwt.claim.sub = '${user}';`)
  try {
    return await run()
  } finally {
    await db.exec(`reset role; reset request.jwt.claim.sub;`)
  }
}
const rows = async (sql: string) => (await db.query<Record<string, unknown>>(sql)).rows

beforeAll(async () => {
  db = new PGlite({ extensions: { pg_trgm } })
  await db.exec(SUPABASE_STUB)
  await db.exec(readFileSync('supabase/setup.sql', 'utf8'))
  await as('authenticated', OWNER, () => db.exec(`
    insert into clients (name) values ('Ali');
    insert into packages (name) values ('Starter');
    insert into projects (client_id, total_price, discount, ad_count, ads_delivered, stage)
      select id, 100000, 5000, 5, 3, 'accepted' from clients;
    insert into scripts (project_id) select id from projects;
    insert into scripts (project_id) select id from projects;
    insert into payments (project_id, amount) select id, 25000 from projects;
    insert into revisions (project_id) select id from projects;
    insert into app_settings default values;
    insert into project_ads (project_id) select id from projects;
    insert into storage.objects (bucket_id, name) values ('scripts', '${OWNER}/p/file.pdf');
  `))
}, 60_000)

describe('setup.sql', () => {
  it('enables RLS on every public table', async () => {
    const result = await rows(`select relname, relrowsecurity from pg_class
      where relnamespace = 'public'::regnamespace and relkind = 'r' order by 1`)
    expect(result.map((r) => r.relname)).toEqual([...TABLES].sort())
    expect(result.every((r) => r.relrowsecurity === true)).toBe(true)
  })

  it('computes the overview view', async () => {
    const [p] = await as('authenticated', OWNER, () => rows('select * from project_overview'))
    expect(Number(p.net_price)).toBe(95000)
    expect(Number(p.paid_total)).toBe(25000)
    expect(Number(p.balance)).toBe(70000)
    expect(p).toMatchObject({ payment_status: 'advance_paid', open_revisions: 1, is_active: true, client_name: 'Ali' })
    expect(Number(p.delivery_progress)).toBeCloseTo(0.6)
  })

  it('numbers script versions per project', async () => {
    expect((await rows('select version from scripts order by version')).map((r) => r.version)).toEqual([1, 2])
  })

  it.each([...TABLES, 'project_overview'])('gives anon no access to %s', async (table) => {
    await expect(as('anon', '', () => rows(`select * from ${table}`))).rejects.toThrow(/permission denied/)
  })

  it.each([...TABLES, 'project_overview'])('shows a second user nothing in %s', async (table) => {
    expect(await as('authenticated', OTHER, () => rows(`select * from ${table}`))).toEqual([])
  })

  it('blocks a second user from writing as, or attaching to, the owner', async () => {
    await expect(as('authenticated', OTHER, () => db.exec(`insert into clients (name, owner_id) values ('x', '${OWNER}')`)))
      .rejects.toThrow(/row-level security/)
    const [{ id }] = await rows('select id from clients')
    await expect(as('authenticated', OTHER, () => db.exec(`insert into projects (client_id) values ('${id}')`)))
      .rejects.toThrow(/foreign key/)
    await as('authenticated', OTHER, () => db.exec(`delete from clients; update clients set name = 'x'`))
    expect(await rows('select name from clients')).toEqual([{ name: 'Ali' }])
  })

  it('limits storage objects to the owner folder', async () => {
    expect(await as('authenticated', OTHER, () => rows('select * from storage.objects'))).toEqual([])
    expect(await as('anon', '', () => rows('select * from storage.objects'))).toEqual([])
    expect(await as('authenticated', OWNER, () => rows('select * from storage.objects'))).toHaveLength(1)
    await expect(as('authenticated', OTHER, () =>
      db.exec(`insert into storage.objects (bucket_id, name) values ('scripts', '${OWNER}/p/x.pdf')`),
    )).rejects.toThrow(/row-level security/)
  })
})

describe('database.types.ts', () => {
  it('lists the same columns as the database, per table and view', async () => {
    const source = readFileSync('src/lib/database.types.ts', 'utf8')
    for (const name of [...TABLES, 'project_overview', 'client_overview', 'project_reminder_facts', 'invoice_overview']) {
      const block = source.match(new RegExp(`\\n      ${name}: \\{\\n        Row: \\{\\n([\\s\\S]*?)\\n        \\}`))![1]
      const typed = [...block.matchAll(/^\s+(\w+):/gm)].map((m) => m[1]).sort()
      const real = (await rows(`select column_name from information_schema.columns
        where table_schema = 'public' and table_name = '${name}'`)).map((r) => r.column_name).sort()
      expect(typed, name).toEqual(real)
    }
  })
})

describe('function grants (migration 4)', () => {
  const can = async (role: string, fn: string) =>
    (await rows(`select has_function_privilege('${role}', 'public.${fn}', 'execute') as ok`))[0].ok

  it.each(['local_today()', 'set_updated_at()', 'set_script_version()'])('anon cannot execute %s', async (fn) => {
    expect(await can('anon', fn)).toBe(false)
  })

  it('still lets the signed-in user insert and update, with defaults and triggers', async () => {
    await as('authenticated', OWNER, async () => {
      const [p] = await rows(`insert into projects (client_id) select id from clients limit 1 returning id, inquiry_on, updated_at`)
      expect(p.inquiry_on).not.toBeNull()
      const [s] = await rows(`insert into scripts (project_id) values ('${p.id}') returning version`)
      expect(s.version).toBe(1)
      const [u] = await rows(`update projects set title = 'x' where id = '${p.id}' returning updated_at`)
      expect((u.updated_at as Date) >= (p.updated_at as Date)).toBe(true)
      await db.exec(`delete from projects where id = '${p.id}'`)
    })
  })
})

describe('client_overview and is_billable (migration 5)', () => {
  const stages = ['inquiry', 'script_sent', 'negotiating', 'accepted', 'in_production', 'delivered', 'revisions', 'completed', 'refused', 'cancelled']
  const client = (name: string) => as('authenticated', OWNER, async () =>
    (await rows(`select * from client_overview where name = '${name}'`))[0])

  beforeAll(async () => {
    await as('authenticated', OWNER, () => db.exec(`
      insert into clients (name, phone) values ('Stages', '+92 319 765-4321'), ('Refused', '0300 1112222'), ('Empty', null);
      insert into projects (client_id, stage, total_price)
        select id, s::project_stage, 1000 from clients, unnest(array[${stages.map((s) => `'${s}'`).join(',')}]) s where name = 'Stages';
      insert into projects (client_id, stage, total_price)
        select id, s::project_stage, 500 from clients, unnest(array['refused', 'cancelled']) s where name = 'Refused';
    `))
  })

  it('marks exactly the accepted-to-completed stages billable', async () => {
    const result = await as('authenticated', OWNER, () => rows(
      `select stage, is_billable from project_overview where client_name = 'Stages' order by stage`))
    expect(result.filter((r) => r.is_billable).map((r) => r.stage))
      .toEqual(['accepted', 'in_production', 'delivered', 'revisions', 'completed'])
  })

  it('counts projects and sums billable balances, completed included', async () => {
    const c = await client('Stages')
    expect(c).toMatchObject({ total_projects: 10, active_projects: 7, all_refused: false })
    expect(Number(c.balance_due)).toBe(5000)
    expect(c.last_activity_at).not.toBeNull()
  })

  it('flags a client whose projects are all refused or cancelled, with no balance', async () => {
    const c = await client('Refused')
    expect(c).toMatchObject({ all_refused: true, active_projects: 0 })
    expect(Number(c.balance_due)).toBe(0)
  })

  it('handles a client without projects', async () => {
    expect(await client('Empty')).toMatchObject({ total_projects: 0, active_projects: 0, all_refused: false })
  })

  it('stores phone digits without the country code or leading zero', async () => {
    expect((await client('Stages')).phone_search).toBe('3197654321')
    expect((await client('Refused')).phone_search).toBe('3001112222')
  })

  it.each(['project_overview', 'client_overview'])('shows a second user nothing in %s', async (view) => {
    expect(await as('authenticated', OTHER, () => rows(`select * from ${view}`))).toEqual([])
  })

  it('denies anon both views', async () => {
    await expect(as('anon', '', () => rows('select * from client_overview'))).rejects.toThrow(/permission denied/)
  })
})

describe('upgrade-stage-2.sql', () => {
  it('applies cleanly on top of the stage 1 schema', async () => {
    const fresh = new PGlite({ extensions: { pg_trgm } })
    await fresh.exec(SUPABASE_STUB)
    const stage1 = ['1_schema', '2_rls', '3_storage'].map((n) => readFileSync(`supabase/migrations/2026121700000${n}.sql`, 'utf8'))
    for (const sql of stage1) await fresh.exec(sql)
    await fresh.exec("insert into clients (name, phone, owner_id) values ('Old', '0319 1234567', gen_random_uuid())")
    await fresh.exec(readFileSync('supabase/upgrade-stage-2.sql', 'utf8'))
    const { rows: [row] } = await fresh.query<{ phone_search: string }>('select phone_search from client_overview')
    expect(row.phone_search).toBe('3191234567')
    await fresh.close()
  }, 60_000)
})

describe('project_ads (migration 6)', () => {
  const owner = <T>(run: () => Promise<T>) => as('authenticated', OWNER, run)
  const project = async (id: string) => (await rows(`select * from projects where id = '${id}'`))[0]
  const ads = (id: string) => rows(`select * from project_ads where project_id = '${id}' order by position`)
  async function make(values: string, columns: string) {
    return owner(async () => {
      const [row] = await rows(`insert into projects (client_id, ${columns}) select id, ${values} from clients where name = 'Ali' returning id`)
      return row.id as string
    })
  }
  const mode = (id: string, uniform: boolean) => owner(() => db.query(`select set_ads_mode('${id}', ${uniform})`))

  it('keeps count, delivered and total right while itemized', async () => {
    const id = await make('false', 'ads_uniform')
    await owner(() => db.exec(`insert into project_ads (project_id, price) values ('${id}', 100), ('${id}', 250.50)`))
    expect(await project(id)).toMatchObject({ ad_count: 2, ads_delivered: 0 })
    expect(Number((await project(id)).total_price)).toBe(350.5)
    await owner(() => db.exec(`update project_ads set delivered_on = '2026-01-01', price = 200 where project_id = '${id}' and price = 100`))
    expect(await project(id)).toMatchObject({ ads_delivered: 1 })
    expect(Number((await project(id)).total_price)).toBe(450.5)
    await owner(() => db.exec(`delete from project_ads where project_id = '${id}' and price = 200`))
    expect(await project(id)).toMatchObject({ ad_count: 1, ads_delivered: 0 })
    await owner(() => db.exec(`update project_ads set price = null where project_id = '${id}'`))
    expect((await project(id)).total_price).toBeNull()
  })

  it('leaves a uniform project alone', async () => {
    const id = await make('3, 900', 'ad_count, total_price')
    await owner(() => db.exec(`insert into project_ads (project_id, price) values ('${id}', 1)`))
    expect(await project(id)).toMatchObject({ ad_count: 3 })
    expect(Number((await project(id)).total_price)).toBe(900)
  })

  it('splits the total across rows, the last taking the rounding, and keeps delivered ads', async () => {
    const id = await make("3, 100, 2, 30, array['Story','Reel']", 'ad_count, total_price, ads_delivered, ad_duration_sec, ad_types')
    await mode(id, false)
    const list = await ads(id)
    expect(list.map((a) => Number(a.price))).toEqual([33.33, 33.33, 33.34])
    expect(list.map((a) => a.title)).toEqual(['Ad 1', 'Ad 2', 'Ad 3'])
    expect(list.every((a) => a.ad_type === 'Story' && a.duration_sec === 30)).toBe(true)
    expect(list.map((a) => a.delivered_on !== null)).toEqual([true, true, false])
    expect(await project(id)).toMatchObject({ ads_uniform: false, ad_count: 3, ads_delivered: 2 })
    expect(Number((await project(id)).total_price)).toBe(100)
  })

  it('uses the price per ad when it adds up, and never changes the total', async () => {
    const good = await make('2, 500, 250', 'ad_count, total_price, ad_unit_price')
    const stale = await make('2, 999, 250', 'ad_count, total_price, ad_unit_price')
    for (const id of [good, stale]) await mode(id, false)
    expect((await ads(good)).map((a) => Number(a.price))).toEqual([250, 250])
    expect((await ads(stale)).map((a) => Number(a.price))).toEqual([499.5, 499.5])
    expect(Number((await project(stale)).total_price)).toBe(999)
  })

  it('creates one unpriced row when there is no count or price', async () => {
    const id = await make("'x'", 'title')
    await mode(id, false)
    expect(await ads(id)).toHaveLength(1)
    expect(await project(id)).toMatchObject({ ad_count: 1, total_price: null })
  })

  it('switches back keeping the total, count and delivered, and only values all rows share', async () => {
    const id = await make('2, 500, 30', 'ad_count, total_price, ad_duration_sec')
    await mode(id, false)
    await owner(() => db.exec(`update project_ads set price = 400, delivered_on = '2026-01-01' where project_id = '${id}' and position = 2`))
    await mode(id, true)
    const after = await project(id)
    expect(after).toMatchObject({ ads_uniform: true, ad_count: 2, ads_delivered: 1, ad_duration_sec: 30, ad_unit_price: null })
    expect(Number(after.total_price)).toBe(650)
    expect(await ads(id)).toEqual([])
  })

  it('is closed to other users and to anon', async () => {
    const id = await make('2, 500', 'ad_count, total_price')
    await mode(id, false)
    await expect(as('authenticated', OTHER, () => db.query(`select set_ads_mode('${id}', true)`))).rejects.toThrow(/Project not found/)
    await as('authenticated', OTHER, () => db.exec(`update project_ads set price = 1; delete from project_ads`))
    expect((await ads(id)).map((a) => Number(a.price))).toEqual([250, 250])
    await expect(as('authenticated', OTHER, () => db.exec(`insert into project_ads (project_id) values ('${id}')`))).rejects.toThrow(/foreign key/)
    await expect(as('anon', '', () => db.query(`select set_ads_mode('${id}', true)`))).rejects.toThrow(/permission denied/)
    await expect(as('anon', '', () => rows('select * from project_ads'))).rejects.toThrow(/permission denied/)
  })

  it('is removed with its project', async () => {
    const id = await make('2, 500', 'ad_count, total_price')
    await mode(id, false)
    await owner(() => db.exec(`delete from projects where id = '${id}'`))
    expect(await ads(id)).toEqual([])
  })

  it('keeps the views readable only by signed-in users', async () => {
    for (const view of ['project_overview', 'client_overview']) {
      const [grants] = await rows(`select has_table_privilege('anon', '${view}', 'select') as anon,
        has_table_privilege('authenticated', '${view}', 'select') as signed_in,
        has_table_privilege('authenticated', '${view}', 'update') as writable`)
      expect(grants).toEqual({ anon: false, signed_in: true, writable: false })
    }
    const options = await rows(`select reloptions from pg_class where relname in ('project_overview', 'client_overview')`)
    expect(options.every((o) => (o.reloptions as string[]).includes('security_invoker=true'))).toBe(true)
  })
})

describe('upgrade-stage-2.5.sql', () => {
  it('applies on a stage 2 database and reads old durations without touching updated_at', async () => {
    const fresh = new PGlite({ extensions: { pg_trgm } })
    await fresh.exec(SUPABASE_STUB)
    const before = ['1_schema', '2_rls', '3_storage', '4_function_grants', '5_overviews']
    for (const n of before) await fresh.exec(readFileSync(`supabase/migrations/2026121700000${n}.sql`, 'utf8'))
    const owner = '33333333-3333-3333-3333-333333333333'
    await fresh.exec(`insert into clients (name, owner_id) values ('Old', '${owner}')`)
    const inputs = ['30', '30s', '30 sec', '1m', '1 min', '1:30', '1 min 30 sec', ' 45 Seconds ', 'half a minute', '']
    for (const [i, text] of inputs.entries()) {
      await fresh.query(`insert into projects (client_id, owner_id, title, ad_duration, updated_at) select id, owner_id, $1, $2, '2025-01-01' from clients`, [String(i), text])
    }
    await fresh.exec(readFileSync('supabase/upgrade-stage-2.5.sql', 'utf8'))
    const { rows: result } = await fresh.query<{ ad_duration_sec: number | null; old: boolean }>(
      `select ad_duration_sec, updated_at = '2025-01-01' as old from project_overview order by title::int`)
    expect(result.map((r) => r.ad_duration_sec)).toEqual([30, 30, 30, 60, 60, 90, 90, 45, null, null])
    expect(result.every((r) => r.old)).toBe(true)
    await fresh.close()
  }, 60_000)
})

describe('stage 3 (migration 7)', () => {
  const owner = <T>(run: () => Promise<T>) => as('authenticated', OWNER, run)
  const project = async (id: string) => (await rows(`select * from projects where id = '${id}'`))[0]
  const ads = (id: string) => rows(`select * from project_ads where project_id = '${id}' order by position`)
  const make = (columns: string, values: string) => owner(async () =>
    (await rows(`insert into projects (client_id, ${columns}) select id, ${values} from clients where name = 'Ali' returning id`))[0].id as string)
  const save = (id: string, list: unknown, user = OWNER) =>
    as('authenticated', user, () => db.query(`select * from save_project_ads('${id}', $1::jsonb)`, [JSON.stringify(list)]))

  describe('refused_on', () => {
    it('is set on moving to refused and cleared on moving away', async () => {
      const id = await make('title', "'r'")
      expect((await project(id)).refused_on).toBeNull()
      await owner(() => db.exec(`update projects set stage = 'refused' where id = '${id}'`))
      expect((await project(id)).refused_on).not.toBeNull()
      await owner(() => db.exec(`update projects set refused_on = '2020-01-01' where id = '${id}'; update projects set title = 'x' where id = '${id}'`))
      expect(((await project(id)).refused_on as Date).getFullYear()).toBe(2020)
      await owner(() => db.exec(`update projects set stage = 'negotiating' where id = '${id}'`))
      expect((await project(id)).refused_on).toBeNull()
    })
    it('is set on a project created as refused', async () => {
      const id = await make('stage', "'refused'")
      expect((await project(id)).refused_on).not.toBeNull()
    })
  })

  describe('project_reminder_facts', () => {
    it('gives the latest sent script and the oldest open revision', async () => {
      const id = await make('title', "'f'")
      await owner(() => db.exec(`
        insert into scripts (project_id, sent_on) values ('${id}', '2026-01-05'), ('${id}', '2026-02-01'), ('${id}', null);
        insert into revisions (project_id, requested_on, details, done_on) values
          ('${id}', '2026-03-10', 'newer', null), ('${id}', '2026-03-01', 'older', null), ('${id}', '2026-01-01', 'closed', '2026-01-02');`))
      const [f] = await owner(() => rows(`select project_id, last_script_sent_on::text, open_revisions, oldest_open_revision_on::text, oldest_open_revision_details from project_reminder_facts where project_id = '${id}'`))
      expect(f).toMatchObject({ last_script_sent_on: '2026-02-01', open_revisions: 2, oldest_open_revision_on: '2026-03-01', oldest_open_revision_details: 'older' })
    })
  })

  describe('mark_project_delivered', () => {
    const mark = (id: string, all: boolean, stage: boolean) => owner(() => db.query(`select mark_project_delivered('${id}', ${all}, ${stage})`))
    it('delivers a uniform project', async () => {
      const id = await make('stage, ad_count, ads_delivered', "'accepted', 4, 1")
      await mark(id, true, true)
      expect(await project(id)).toMatchObject({ stage: 'delivered', ads_delivered: 4 })
      expect((await project(id)).delivered_on).not.toBeNull()
    })
    it('leaves ads and stage alone when not asked, and keeps an existing date', async () => {
      const id = await make('stage, ad_count, ads_delivered, delivered_on', "'accepted', 4, 1, '2026-01-01'")
      await mark(id, false, false)
      expect(await project(id)).toMatchObject({ stage: 'accepted', ads_delivered: 1 })
      expect(((await project(id)).delivered_on as Date).getFullYear()).toBe(2026)
    })
    it.each(['revisions', 'completed', 'cancelled'])('never moves a %s project back', async (stage) => {
      const id = await make('stage', `'${stage}'`)
      await mark(id, true, true)
      expect((await project(id)).stage).toBe(stage)
    })
    it('ticks every row of an itemized project', async () => {
      const id = await make('stage, ads_uniform', "'in_production', false")
      await owner(() => db.exec(`insert into project_ads (project_id, delivered_on) values ('${id}', '2026-01-01'), ('${id}', null)`))
      await mark(id, true, false)
      expect((await ads(id)).every((a) => a.delivered_on !== null)).toBe(true)
      expect(await project(id)).toMatchObject({ ads_delivered: 2, stage: 'in_production' })
    })
  })

  describe('save_project_ads', () => {
    async function itemized() {
      const id = await make('ads_uniform', 'false')
      await save(id, [{ title: 'a', price: 100 }, { title: 'b', price: 200 }])
      return id
    }
    it('inserts, updates, deletes and orders in one call', async () => {
      const id = await itemized()
      const [a, b] = await ads(id)
      const result = await save(id, [{ title: 'new', price: 50, duration_sec: 15 }, { id: b.id, title: 'b2', price: 300, delivered_on: '2026-01-01' }])
      expect(result.rows).toHaveLength(2)
      const after = await ads(id)
      expect(after.map((r) => [r.title, r.position])).toEqual([['new', 1], ['b2', 2]])
      expect(after.some((r) => r.id === a.id)).toBe(false)
      const p = await project(id)
      expect(p).toMatchObject({ ad_count: 2, ads_delivered: 1 })
      expect(Number(p.total_price)).toBe(350)
    })

    const other = async () => {
      const id = await itemized()
      return { id, rows: await ads(id) }
    }
    it.each([
      ['a negative price', () => [{ title: 'x', price: -1 }], /negative/],
      ['a negative duration', () => [{ duration_sec: -5 }], /negative/],
      ['an unknown id', () => [{ id: '99999999-9999-9999-9999-999999999999' }], /Unknown ad/],
    ])('rejects %s and changes nothing', async (_name, list, message) => {
      const id = await itemized()
      const before = await ads(id)
      await expect(save(id, list())).rejects.toThrow(message)
      expect(await ads(id)).toEqual(before)
    })
    it("rejects another project's row and a repeated row", async () => {
      const [mine, theirs] = [await other(), await other()]
      await expect(save(mine.id, [{ id: theirs.rows[0].id }])).rejects.toThrow(/Unknown ad/)
      await expect(save(mine.id, [{ id: mine.rows[0].id }, { id: mine.rows[0].id }])).rejects.toThrow(/twice/)
      expect(await ads(mine.id)).toEqual(mine.rows)
    })
    it('rejects a project that is not itemized', async () => {
      const id = await make('title', "'u'")
      await expect(save(id, [])).rejects.toThrow(/does not price each ad/)
    })
    it('is closed to a second user and to anon', async () => {
      const { id, rows: before } = await other()
      await expect(save(id, [], OTHER)).rejects.toThrow(/Project not found/)
      await expect(as('anon', '', () => db.query(`select save_project_ads('${id}', '[]')`))).rejects.toThrow(/permission denied/)
      expect(await ads(id)).toEqual(before)
    })
  })

  describe('period_summary', () => {
    const USER = '44444444-4444-4444-4444-444444444444'
    const summary = async (from: string, to: string) =>
      (await as('authenticated', USER, () => rows(`select period_summary('${from}', '${to}') as s`)))[0].s as Record<string, number | null>

    beforeAll(async () => {
      await as('authenticated', USER, () => db.exec(`
        insert into clients (name) values ('Sum');
        -- On the first and last day of March: inside. The days either side: outside.
        insert into projects (client_id, inquiry_on, stage) select id, d::date, 'inquiry' from clients, unnest(array['2026-02-28','2026-03-01','2026-03-31','2026-04-01']) d where name = 'Sum';
        insert into projects (client_id, inquiry_on, stage, deal_locked_on, delivered_on, delivery_due_on, total_price, title)
          select id, null, 'completed', '2026-03-05', '2026-03-10', '2026-03-10', 1000, 'ontime' from clients where name = 'Sum';
        insert into projects (client_id, inquiry_on, stage, deal_locked_on, delivered_on, delivery_due_on, total_price, title)
          select id, null, 'delivered', '2026-03-06', '2026-03-12', '2026-03-11', 500, 'late' from clients where name = 'Sum';
        insert into projects (client_id, inquiry_on, stage, delivered_on, title) select id, null, 'delivered', '2026-03-31', 'nodue' from clients where name = 'Sum';
        insert into projects (client_id, inquiry_on, stage, refused_on) select id, null, 'refused', '2026-03-20' from clients where name = 'Sum';
        -- Refused in March, then reopened: no longer counts.
        insert into projects (client_id, inquiry_on, stage, refused_on, title) select id, null, 'refused', '2026-03-21', 'reopened' from clients where name = 'Sum';
        update projects set stage = 'negotiating' where title = 'reopened' and owner_id = auth.uid();
        insert into scripts (project_id, sent_on) select id, d::date from projects, unnest(array['2026-03-01','2026-04-01']) d where title = 'late';
        insert into payments (project_id, amount, paid_on) select id, 200, '2026-03-31' from projects where title = 'ontime';
        insert into payments (project_id, amount, paid_on) select id, 100, '2026-04-01' from projects where title = 'late';
      `))
    })

    it('counts March with both ends included', async () => {
      const s = await summary('2026-03-01', '2026-03-31')
      expect(s).toMatchObject({ inquiries: 2, scripts_sent: 1, accepted: 2, refused: 1, delivered: 3, delivered_on_time: 1, delivered_late: 1, delivered_no_due: 1, collected: 200 })
      expect(s.conversion).toBeCloseTo(2 / 3, 3)
    })
    it('counts money owed and work in progress whatever the range, completed-but-unpaid included', async () => {
      const [march, empty] = [await summary('2026-03-01', '2026-03-31'), await summary('2020-01-01', '2020-01-31')]
      // 800 on the completed job + 400 on the late one.
      expect(march.outstanding_now).toBe(1200)
      expect(empty.outstanding_now).toBe(1200)
      expect(march.active_now).toBe(empty.active_now)
      expect(march.active_now).toBe(7)
      expect(empty).toMatchObject({ accepted: 0, refused: 0, collected: 0, conversion: null })
    })
    it('counts a single day', async () => expect((await summary('2026-03-01', '2026-03-01')).inquiries).toBe(1))
    it('rejects a backwards range and anon', async () => {
      await expect(summary('2026-03-02', '2026-03-01')).rejects.toThrow(/start date/)
      await expect(as('anon', '', () => rows("select period_summary('2026-01-01', '2026-02-01')"))).rejects.toThrow(/permission denied/)
    })
    it('shows a second user nothing', async () => {
      const s = (await as('authenticated', OTHER, () => rows(`select period_summary('2026-01-01', '2026-12-31') as s`)))[0].s
      expect(s).toMatchObject({ inquiries: 0, accepted: 0, collected: 0, outstanding_now: 0, active_now: 0 })
    })
  })

  it.each(['project_reminder_facts', 'project_overview', 'client_overview'])('keeps %s private', async (view) => {
    expect(await as('authenticated', OTHER, () => rows(`select * from ${view}`))).toEqual([])
    await expect(as('anon', '', () => rows(`select * from ${view}`))).rejects.toThrow(/permission denied/)
    const [grants] = await rows(`select has_table_privilege('authenticated', '${view}', 'select') as read, has_table_privilege('authenticated', '${view}', 'update') as write`)
    expect(grants).toEqual({ read: true, write: false })
  })

  it("blocks a second user from delivering the owner's project", async () => {
    const id = await make('stage', "'accepted'")
    await expect(as('authenticated', OTHER, () => db.query(`select mark_project_delivered('${id}', true, true)`))).rejects.toThrow(/Project not found/)
    expect((await project(id)).stage).toBe('accepted')
  })
})

describe('upgrade-stage-3.sql', () => {
  it('applies on a stage 2.5 database and backfills refused_on without touching updated_at', async () => {
    const fresh = new PGlite({ extensions: { pg_trgm } })
    await fresh.exec(SUPABASE_STUB)
    for (const n of ['1_schema', '2_rls', '3_storage', '4_function_grants', '5_overviews', '6_project_ads']) {
      await fresh.exec(readFileSync(`supabase/migrations/2026121700000${n}.sql`, 'utf8'))
    }
    await fresh.exec(`insert into clients (name, owner_id) values ('Old', '33333333-3333-3333-3333-333333333333');
      insert into projects (client_id, owner_id, stage, updated_at) select id, owner_id, 'refused', '2025-05-05 12:00' from clients;`)
    await fresh.exec(readFileSync('supabase/upgrade-stage-3.sql', 'utf8'))
    const { rows: [row] } = await fresh.query<{ d: string; same: boolean }>(
      `select refused_on::text as d, updated_at = '2025-05-05 12:00' as same from project_overview`)
    expect(row).toEqual({ d: '2025-05-05', same: true })
    await fresh.close()
  }, 60_000)
})

describe('invoices (stage 6)', () => {
  const owner = <T>(run: () => Promise<T>) => as('authenticated', OWNER, run)
  const base = (over: Record<string, unknown> = {}) => ({ bill_to: 'Test Client', issued_on: '2026-12-16', discount: 0, includes: ['One', 'Two'], items: [{ description: 'Videos', details: '10', qty: 10, rate: 5000 }], ...over })
  const call = (sql: string, values: unknown[]) => owner(async () => (await db.query<Record<string, unknown>>(sql, values)).rows[0])
  const create = (over: Record<string, unknown> = {}) => call('select * from create_invoice($1::jsonb)', [JSON.stringify(base(over))])
  const update = (id: unknown, over: Record<string, unknown> = {}) => call('select * from update_invoice($1, $2::jsonb)', [id, JSON.stringify(base(over))])
  const total = async (table = 'invoices') => Number((await rows(`select count(*) as n from ${table}`))[0].n)
  const project = (stage: string) =>
    owner(async () => (await rows(`with c as (insert into clients (name) values ('Invoice ${stage}') returning id)
      insert into projects (client_id, stage, total_price) select id, '${stage}', 1000 from c returning id, client_id`))[0])

  it('makes a number from the date and four unambiguous characters', async () => {
    const made = await create()
    expect(made.number).toMatch(/^BKO-161226-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$/)
    expect([Number(made.subtotal), Number(made.total), made.item_count]).toEqual([50000, 50000, 1])
    expect(made.includes).toEqual(['One', 'Two'])
    const many = new Set<unknown>()
    for (let i = 0; i < 40; i++) many.add((await create()).number)
    expect(many.size).toBe(40)
  })

  it('takes off the discount in the view', async () => {
    const made = await create({ discount: 2000, items: [{ qty: 2, rate: 1500.5 }, { qty: 1, rate: 0 }] })
    expect([Number(made.subtotal), Number(made.total), made.item_count]).toEqual([3001, 1001, 2])
  })

  it('tries again when a number is taken, and gives up after five', async () => {
    const original = (await rows(`select pg_get_functiondef('public.invoice_number(date)'::regprocedure) as def`))[0].def as string
    await db.exec(`create sequence clash; grant usage on sequence clash to authenticated;
      create or replace function public.invoice_number(p_issued date) returns text language sql volatile set search_path = '' as
      $$ select 'BKO-010127-' || case when nextval('public.clash') < 4 then 'AAAA' else 'BBBB' end $$;`)
    expect((await create()).number).toBe('BKO-010127-AAAA')
    expect((await create()).number).toBe('BKO-010127-BBBB') // two clashes, then free
    const before = await total()
    await expect(create()).rejects.toThrow(/duplicate key/) // BBBB five times over
    expect(await total()).toBe(before)
    await db.exec(`${original}; drop sequence clash;`)
  })

  it.each(['inquiry', 'script_sent', 'negotiating', 'refused', 'cancelled'])('refuses a project that is %s', async (stage) => {
    const p = await project(stage)
    await expect(create({ project_id: p.id })).rejects.toThrow('Invoices can be made once the deal is accepted.')
  })
  it.each(['accepted', 'in_production', 'delivered', 'revisions', 'completed'])('invoices a project that is %s', async (stage) => {
    const p = await project(stage)
    expect((await create({ project_id: p.id })).client_id).toBe(p.client_id)
  })

  it('changes nothing when a check fails', async () => {
    const before = [await total(), await total('invoice_items')]
    const [other, mine] = [await project('accepted'), await project('accepted')]
    for (const bad of [
      { bill_to: '  ' },
      { items: [] },
      { items: [{ qty: 0, rate: 5 }] },
      { items: [{ qty: 1, rate: -1 }] },
      { discount: -1 },
      { discount: 50001 },
      { project_id: mine.id, client_id: other.client_id },
    ]) {
      await expect(create(bad), JSON.stringify(bad)).rejects.toThrow()
    }
    expect([await total(), await total('invoice_items')]).toEqual(before)
  })

  it('keeps the number on update, replaces the items, and locks a void invoice', async () => {
    const made = await create()
    const after = await update(made.id, { issued_on: '2027-02-01', items: [{ qty: 1, rate: 700 }, { qty: 1, rate: 50 }] })
    expect(after.number).toBe(made.number)
    expect([Number(after.total), after.item_count]).toEqual([750, 2])
    await expect(owner(() => db.exec(`update invoices set number = 'X' where id = '${made.id}'`))).rejects.toThrow('never changes')
    expect((await call('select * from void_invoice($1)', [made.id])).status).toBe('void')
    await expect(update(made.id)).rejects.toThrow("can't be changed")
  })

  it('never deletes an invoice, and keeps it when its client and project go', async () => {
    const p = await project('accepted')
    const made = await create({ project_id: p.id })
    await expect(owner(() => db.exec(`delete from invoices where id = '${made.id}'`))).rejects.toThrow(/permission denied/)
    await owner(() => db.exec(`delete from clients where id = '${p.client_id}'`))
    const [kept] = await rows(`select client_id, project_id, owner_id, number from invoices where id = '${made.id}'`)
    expect(kept).toEqual({ client_id: null, project_id: null, owner_id: OWNER, number: made.number })
  })

  it('shows a second user nothing and lets them change nothing', async () => {
    const made = await create()
    await as('authenticated', OTHER, async () => {
      for (const table of ['invoices', 'invoice_items', 'invoice_overview']) expect(await rows(`select * from ${table}`)).toEqual([])
      await expect(db.query('select * from void_invoice($1)', [made.id])).rejects.toThrow('Invoice not found')
      await expect(db.query('select * from update_invoice($1, $2::jsonb)', [made.id, JSON.stringify(base())])).rejects.toThrow('Invoice not found')
    })
    expect((await rows(`select status from invoices where id = '${made.id}'`))[0].status).toBe('issued')
  })

  it('denies anon everything', async () => {
    await as('anon', '', async () => {
      for (const table of ['invoices', 'invoice_items', 'invoice_overview']) await expect(rows(`select * from ${table}`)).rejects.toThrow(/permission denied/)
      for (const fn of [`create_invoice('{}')`, `update_invoice(gen_random_uuid(), '{}')`, `void_invoice(gen_random_uuid())`, `invoice_number(current_date)`]) {
        await expect(db.query(`select public.${fn}`)).rejects.toThrow(/permission denied/)
      }
    })
  })

  it('gives existing settings the reference defaults and no payment details', async () => {
    const [s] = await rows('select * from app_settings limit 1')
    expect(s.invoice_brand_name).toBe('BK ODYSSEY')
    expect(s.invoice_includes).toHaveLength(4)
    expect([s.invoice_payment_method, s.invoice_account_name, s.invoice_account_number]).toEqual([null, null, null])
  })
})

describe('upgrade-stage-6.sql', () => {
  it('applies on a stage 3 database and fills the defaults into existing settings', async () => {
    const fresh = new PGlite({ extensions: { pg_trgm } })
    await fresh.exec(SUPABASE_STUB)
    for (const n of ['1_schema', '2_rls', '3_storage', '4_function_grants', '5_overviews', '6_project_ads', '7_reminders_metrics']) {
      await fresh.exec(readFileSync(`supabase/migrations/2026121700000${n}.sql`, 'utf8'))
    }
    await fresh.exec(`insert into app_settings (owner_id) values ('33333333-3333-3333-3333-333333333333')`)
    await fresh.exec(readFileSync('supabase/upgrade-stage-6.sql', 'utf8'))
    const { rows: [row] } = await fresh.query<{ invoice_footer: string }>('select invoice_footer from app_settings')
    expect(row.invoice_footer).toBe('Thank you for choosing BK Odyssey.')
    await fresh.close()
  }, 60_000)
})

describe('backup columns', () => {
  it('lists every column of every table', async () => {
    const { tableColumns } = await import('../src/lib/reports/backup')
    for (const [name, columns] of Object.entries(tableColumns)) {
      const real = (await rows(`select column_name from information_schema.columns where table_schema = 'public' and table_name = '${name}'`)).map((r) => r.column_name)
      expect(columns.map(([c]) => c).sort(), name).toEqual(real.sort())
    }
    const tables = (await rows(`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'`)).map((r) => r.relname)
    expect(Object.keys(tableColumns).sort()).toEqual(tables.sort())
  })
})
