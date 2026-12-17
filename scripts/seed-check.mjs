// Runs the seeder against the local mock, times the client queries, shows the search
// plan, then removes the test data again. Run: node scripts/seed-check.mjs
import { spawn } from 'node:child_process'
import { createMock, EMAIL, PASSWORD, serveMock } from './mock-supabase.mjs'

const mock = await createMock()
const server = await serveMock(mock, 4330)
const env = { ...process.env, VITE_SUPABASE_URL: 'http://127.0.0.1:4330', VITE_SUPABASE_ANON_KEY: 'fake', SEED_EMAIL: EMAIL, SEED_PASSWORD: PASSWORD }
const run = (args) =>
  new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/seed-dev.mjs', ...args], { env, stdio: 'inherit' })
    child.on('exit', (code) => (code ? reject(new Error(`seed exited ${code}`)) : resolve()))
  })
const count = async () =>
  (await mock.db.query(`select (select count(*) from clients)::int as clients, (select count(*) from projects)::int as projects,
    (select count(*) from payments)::int as payments, (select count(*) from scripts)::int as scripts, (select count(*) from revisions)::int as revisions`)).rows[0]

await run([])
console.log(await count())
// A real row of the owner's under a seeded client must survive --remove.
await mock.db.exec(`insert into projects (owner_id, client_id, title) select owner_id, id, 'real work' from clients limit 1`)

await mock.db.exec('analyze')
const search = `select * from client_overview where (name ilike '%khan foods%' or business_name ilike '%khan foods%') order by last_activity_at desc, id limit 50`
const list = `select * from client_overview where (active_projects > 0 or total_projects = 0) order by last_activity_at desc, id limit 50`
const explain = async (sql) => (await mock.db.query(`explain (analyze, costs off) ${sql}`)).rows.map((r) => r['QUERY PLAN']).join('\n')

console.log('\n--- search, as the signed-in user (RLS on)\n' + (await mock.asOwner(() => explain(search))))
await mock.db.exec('set enable_seqscan = off')
console.log('\n--- search, as the signed-in user with sequential scans disabled\n' + (await mock.asOwner(() => explain(search))))
console.log('\n--- same search as superuser (no RLS), sequential scans disabled\n' + (await explain(search)))
await mock.db.exec('reset enable_seqscan')
console.log('\n--- default list (timing)\n' + (await mock.asOwner(() => explain(list))).split('\n').filter((l) => /Time/.test(l)).join('\n'))

await run(['--remove'])
console.log(await count(), '(expected: only the real project and its client)')
server.close()
