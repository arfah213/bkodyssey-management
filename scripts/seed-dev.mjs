// Fake data for trying the app with a full list. Signs in as you, so RLS applies.
//   node scripts/seed-dev.mjs            adds 500 clients, 800 projects, payments, scripts, revisions
//   node scripts/seed-dev.mjs --remove   deletes only the rows marked [seed]
// It asks for your email and password each time and stores neither.
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { createClient } from '@supabase/supabase-js'

const MARK = '[seed]'

function env(name) {
  if (process.env[name]) return process.env[name]
  const line = readFileSync('.env.local', 'utf8').split(/\r?\n/).find((l) => l.startsWith(`${name}=`))
  return line?.slice(name.length + 1).trim().replace(/^["']|["']$/g, '')
}

function ask(question, hidden = false) {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close()
      if (hidden) process.stdout.write('\n')
      resolve(answer)
    })
    if (hidden) rl._writeToOutput = () => {}
  })
}

const url = env('VITE_SUPABASE_URL')
const supabase = createClient(url, env('VITE_SUPABASE_ANON_KEY'), {
  auth: { persistSession: false },
  // Node 20 has no WebSocket, and this script never uses realtime.
  realtime: { transport: class {} },
})
const remove = process.argv.includes('--remove')

console.log(`${remove ? 'Removing' : 'Adding'} test data in ${url}`)
const email = process.env.SEED_EMAIL ?? (await ask('Your sign-in email: '))
const password = process.env.SEED_PASSWORD ?? (await ask('Password (hidden): ', true))
const signIn = await supabase.auth.signInWithPassword({ email, password })
if (signIn.error) {
  console.error(`Could not sign in: ${signIn.error.message}`)
  process.exit(1)
}

const must = async (request) => {
  const { data, error } = await request
  if (error) throw new Error(error.message)
  return data
}
const chunks = (list, size = 100) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size))
const insert = async (table, rows) => {
  const ids = []
  for (const part of chunks(rows)) ids.push(...(await must(supabase.from(table).insert(part).select('id'))).map((r) => r.id))
  console.log(`  ${rows.length} ${table}`)
  return ids
}
const selectAll = async (table, columns, filter = (q) => q) => {
  const all = []
  for (let from = 0; ; from += 1000) {
    const page = await must(filter(supabase.from(table).select(columns)).order('id').range(from, from + 999))
    all.push(...page)
    if (page.length < 1000) return all
  }
}

// Deterministic, so two runs look alike.
let state = 42
const random = () => (state = (state * 48271) % 2147483647) / 2147483647
const pick = (list) => list[Math.floor(random() * list.length)]
const day = (offset) => new Date(Date.now() + offset * 86_400_000).toLocaleDateString('en-CA')

async function seed() {
  const first = ['Ayesha', 'Bilal', 'Sana', 'Usman', 'Hira', 'Omar', 'Zainab', 'Hamza', 'Maryam', 'Fahad', 'Noor', 'Danish', 'Iqra', 'Saad', 'Mahnoor']
  const last = ['Khan', 'Ahmed', 'Malik', 'Sheikh', 'Butt', 'Qureshi', 'Raza', 'Iqbal', 'Siddiqui', 'Chaudhry']
  const trade = ['Foods', 'Motors', 'Textiles', 'Boutique', 'Electronics', 'Bakery', 'Traders', 'Cosmetics', 'Estates', 'Clinic']

  const clients = Array.from({ length: 500 }, (_, i) => {
    const surname = pick(last)
    return {
      name: `${pick(first)} ${surname}`,
      business_name: `${surname} ${pick(trade)}`,
      phone: `03${String(10 + (i % 40)).padStart(2, '0')} ${String(1000000 + i * 1777).slice(-7)}`,
      city: pick(['Lahore', 'Karachi', 'Islamabad', 'Faisalabad', 'Multan']),
      notes: MARK,
    }
  })
  const clientIds = await insert('clients', clients)

  const stages = ['inquiry', 'script_sent', 'negotiating', 'accepted', 'in_production', 'delivered', 'revisions', 'completed', 'completed', 'refused', 'cancelled']
  const projects = Array.from({ length: 800 }, (_, i) => {
    const count = 1 + Math.floor(random() * 6)
    return {
      client_id: clientIds[i < 450 ? i : Math.floor(random() * 450)],
      title: `${pick(['Eid', 'Summer', 'Launch', 'Winter', 'Ramzan', 'Opening'])} campaign`,
      stage: pick(stages),
      ad_count: count,
      ads_delivered: Math.floor(random() * (count + 1)),
      total_price: 20000 * count,
      delivery_due_on: day(Math.floor(random() * 60) - 20),
      notes: MARK,
    }
  })
  const projectIds = await insert('projects', projects)

  await insert('payments', projectIds.filter(() => random() < 0.6).map((project_id) => ({
    project_id, amount: 5000 * (1 + Math.floor(random() * 8)), paid_on: day(-Math.floor(random() * 60)), kind: pick(['advance', 'partial', 'final']), method: pick(['cash', 'bank_transfer', 'jazzcash']), notes: MARK,
  })))
  await insert('scripts', projectIds.filter(() => random() < 0.4).map((project_id) => ({
    project_id, body: 'Open on the storefront. Show the product. End on the offer.', sent_on: day(-Math.floor(random() * 30)), notes: MARK,
  })))
  await insert('revisions', projectIds.filter(() => random() < 0.15).map((project_id) => ({
    project_id, details: `${MARK} Change the closing line`, done_on: random() < 0.5 ? day(-1) : null,
  })))
}

async function unseed() {
  const marked = (column) => (q) => q.like(column, `%${MARK}%`)
  const drop = async (table, ids) => {
    for (const part of chunks(ids)) await must(supabase.from(table).delete().in('id', part))
    console.log(`  removed ${ids.length} ${table}`)
  }
  for (const [table, column] of [['payments', 'notes'], ['scripts', 'notes'], ['revisions', 'details']]) {
    await drop(table, (await selectAll(table, 'id', marked(column))).map((r) => r.id))
  }
  // A marked project or client that has gained real rows of yours is kept.
  const inUse = new Set()
  for (const table of ['payments', 'scripts', 'revisions']) for (const r of await selectAll(table, 'project_id')) inUse.add(r.project_id)
  await drop('projects', (await selectAll('projects', 'id', marked('notes'))).map((r) => r.id).filter((id) => !inUse.has(id)))
  const withProjects = new Set((await selectAll('projects', 'client_id')).map((r) => r.client_id))
  await drop('clients', (await selectAll('clients', 'id', marked('notes'))).map((r) => r.id).filter((id) => !withProjects.has(id)))
}

try {
  if (remove) await unseed()
  else if ((await selectAll('clients', 'id', (q) => q.like('notes', `%${MARK}%`))).length) console.log('Test data is already there. Run with --remove first.')
  else await seed()
  console.log('Done')
} finally {
  await supabase.auth.signOut({ scope: 'local' })
}
