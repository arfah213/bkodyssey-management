// Writes a sample report (PDF and Excel) and a backup into docs/samples, from
// invented fixture data only. Run: node scripts/samples.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'

const server = await createServer({ logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' })
const load = (path) => server.ssrLoadModule(path)
const { fixtureData, fixtureBackup, fixtureRange, fixtureSettings } = await load('/src/lib/reports/fixtures.ts')
const { buildReport } = await load('/src/lib/reports/build-report.ts')
const { buildPdf } = await load('/src/lib/reports/pdf.ts')
const { buildReportWorkbook, writeWorkbook } = await load('/src/lib/reports/xlsx.ts')
const { backupSheets } = await load('/src/lib/reports/backup.ts')
const { reportFileName, backupFileName } = await load('/src/lib/reports/ranges.ts')

const base64 = (path) => readFileSync(path).toString('base64')
const created = new Date(2026, 11, 17, 16, 5)
const report = buildReport(fixtureData(), fixtureRange, fixtureSettings, created)
const out = 'docs/samples'
mkdirSync(out, { recursive: true })

const save = (name, data) => {
  writeFileSync(`${out}/${name}`, Buffer.from(data))
  console.log(`${out}/${name} (${data.byteLength} bytes)`)
}
save(
  reportFileName(fixtureRange, 'pdf'),
  buildPdf(report, {
    regular: base64('src/assets/fonts/Archivo-Regular.ttf'),
    semibold: base64('src/assets/fonts/Archivo-SemiBold.ttf'),
    logo: `data:image/png;base64,${base64('src/assets/report-logo.png')}`,
  }),
)
save(reportFileName(fixtureRange, 'xlsx'), await buildReportWorkbook(report))
save(backupFileName('2026-12-17'), await writeWorkbook(backupSheets(fixtureBackup(), created)))
await server.close()
