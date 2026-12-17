// Builds supabase/setup.sql from the migrations. Run: npm run db:combine
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

const dir = 'supabase/migrations'
const parts = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()
  .map((f) => `-- ===== ${f} =====\n\n${readFileSync(`${dir}/${f}`, 'utf8').trim()}\n`)

writeFileSync('supabase/setup.sql', [
  '-- Bkodyssey: run ONCE in the Supabase SQL Editor on an empty project.',
  '-- Generated from supabase/migrations/ by "npm run db:combine". Do not edit by hand.',
  '-- Runs in one transaction: if anything fails, nothing is applied.',
  '', 'begin;', '', ...parts, 'commit;', '',
].join('\n'))
console.log(`supabase/setup.sql written from ${parts.length} migrations`)

// For a project that already ran the stage 1 setup.sql.
const upgrade = readdirSync(dir).filter((f) => /00000[45]_/.test(f)).sort()
  .map((f) => `-- ===== ${f} =====\n\n${readFileSync(`${dir}/${f}`, 'utf8').trim()}\n`)
writeFileSync('supabase/upgrade-stage-2.sql', [
  '-- Run ONCE in the Supabase SQL Editor on a project that already ran the stage 1 setup.sql.',
  '-- Runs in one transaction: if anything fails, nothing is applied.',
  '', 'begin;', '', ...upgrade, 'commit;', '',
].join('\n'))
console.log('supabase/upgrade-stage-2.sql written')

// For a project that already ran the stage 2 upgrade.
writeFileSync('supabase/upgrade-stage-2.5.sql', [
  '-- Run ONCE in the Supabase SQL Editor on a project that already ran upgrade-stage-2.sql.',
  '-- Runs in one transaction: if anything fails, nothing is applied.',
  '', 'begin;', '', readFileSync(`${dir}/20261217000006_project_ads.sql`, 'utf8').trim(), '', 'commit;', '',
].join('\n'))
console.log('supabase/upgrade-stage-2.5.sql written')

// For a project that already ran the stage 2.5 upgrade.
writeFileSync('supabase/upgrade-stage-3.sql', [
  '-- Run ONCE in the Supabase SQL Editor on a project that already ran upgrade-stage-2.5.sql.',
  '-- Runs in one transaction: if anything fails, nothing is applied.',
  '', 'begin;', '', readFileSync(`${dir}/20261217000007_reminders_metrics.sql`, 'utf8').trim(), '', 'commit;', '',
].join('\n'))
console.log('supabase/upgrade-stage-3.sql written')

// For a project that already ran the stage 3 upgrade.
writeFileSync('supabase/upgrade-stage-6.sql', [
  '-- Run ONCE in the Supabase SQL Editor on a project that already ran upgrade-stage-3.sql.',
  '-- Runs in one transaction: if anything fails, nothing is applied.',
  '', 'begin;', '', readFileSync(`${dir}/20261217000008_invoices.sql`, 'utf8').trim(), '', 'commit;', '',
].join('\n'))
console.log('supabase/upgrade-stage-6.sql written')
