import { useState } from 'react'
import { ReportsSwitch } from '../components/invoices/reports-switch'
import { Card } from '../components/layout/card'
import { Grid, Main, Side } from '../components/layout/grid'
import { Page } from '../components/layout/page'
import { DatePicker, ExportPanel, Field, InlineError, SegmentedControl, SkeletonStats, StatTile } from '../components/ui'
import { formatRs, plural } from '../lib/format'
import { useFreshReportData, useReportData } from '../lib/queries/reports'
import { useSettings } from '../lib/queries/settings'
import { buildReport, type ReportModel } from '../lib/reports/build-report'
import { createReportFile, type Format } from '../lib/reports/create'
import { customProblem, presetLabels, presetRange, rangeLabel, type Preset, type Range } from '../lib/reports/ranges'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { useFileExport } from '../lib/useFileExport'
import { useToday } from '../lib/useToday'
import { useTheme } from '../theme/theme'

const presets = (Object.keys(presetLabels) as Preset[]).map((value) => ({ value, label: presetLabels[value] }))
const formats: Array<{ value: Format; label: string }> = [
  { value: 'pdf', label: 'PDF' },
  { value: 'xlsx', label: 'Excel' },
]

/** The same figures, from the same model, that go into the file. */
function Figures({ report }: { report: ReportModel }) {
  const value = (label: string) => report.summary.find((i) => i.label === label)!.value
  const conversion = value('Conversion')
  return (
    <>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-3 lg:gap-4">
        <StatTile label="Collected" value={formatRs(value('Collected'))} />
        <StatTile label="Outstanding" tag="now" value={formatRs(value('Outstanding now'))} />
        <StatTile label="Inquiries" value={value('Inquiries')!} hint={`${plural(value('Scripts sent')!, 'script')} sent`} />
        <StatTile
          label="Accepted / refused"
          value={`${value('Accepted')} / ${value('Refused')}`}
          hint={conversion == null ? 'No decisions yet' : `${Math.round(conversion * 100)}% conversion`}
        />
        <StatTile
          label="Delivered on time / late"
          value={`${value('On time')} / ${value('Late')}`}
          hint={value('No due date') ? `${value('No due date')} with no due date` : `${value('Delivered')} delivered`}
        />
        <StatTile label="Active projects" tag="now" value={value('Active projects now')!} />
      </div>
      <p className="m-0 text-body text-muted">
        {plural(report.projects.length, 'project')} · {plural(report.payments.length, 'payment')} · {report.outstanding.length} outstanding
      </p>
    </>
  )
}

export default function Reports() {
  useDocumentTitle('Reports')
  const today = useToday()
  const { preference } = useTheme()
  const settings = useSettings(preference)
  const [preset, setPreset] = useState<Preset>('month')
  const [custom, setCustom] = useState<{ from: string | null; to: string | null }>({ from: null, to: null })
  const [format, setFormat] = useState<Format>('pdf')

  const problem = preset !== 'custom' ? null : custom.from && custom.to ? customProblem(custom.from, custom.to) : 'Choose both dates.'
  const range: Range | null = preset !== 'custom' ? presetRange(preset, today) : problem ? null : { from: custom.from!, to: custom.to! }

  const query = useReportData(range)
  const fresh = useFreshReportData()
  const { create, ...exporter } = useFileExport(`${range?.from}_${range?.to}_${format}`, "Couldn't create the report. Check your connection and try again.")
  const model = range && query.data ? buildReport(query.data, range, settings.data ?? { business_name: null, report_footer: null }, new Date()) : null

  const choosePreset = (next: Preset) => {
    // Custom starts from the range already on screen.
    if (next === 'custom' && range) setCustom(range)
    setPreset(next)
    exporter.reset()
  }

  const onCreate = () =>
    void create(async () => {
      // Read again, so the file is current; the preview updates with the same data.
      const [data, row] = await Promise.all([fresh(range!), settings.data ? settings.data : settings.refetch({ throwOnError: true }).then((r) => r.data!)])
      return createReportFile(buildReport(data, range!, row, new Date()), format)
    })

  return (
    <Page title="Reports" subtitle={range && rangeLabel(range)}>
      <ReportsSwitch value="reports" />
      <div className="flex max-w-xl flex-col gap-3">
        {/* Two by two on a phone, so no choice is left on a line of its own. */}
        <div className="[&>div]:grid [&>div]:grid-cols-2 sm:[&>div]:grid-cols-4">
          <SegmentedControl aria-label="Range" options={presets} value={preset} onValueChange={choosePreset} />
        </div>
        {preset === 'custom' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="From">
              <DatePicker value={custom.from} onValueChange={(from) => setCustom({ ...custom, from })} />
            </Field>
            <Field label="To" error={problem ?? undefined}>
              <DatePicker value={custom.to} onValueChange={(to) => setCustom({ ...custom, to })} />
            </Field>
          </div>
        )}
      </div>
      <Grid>
        <Main>
          <Card title="Preview">
            {!range ? (
              <p className="m-0 text-body text-muted">Choose a range to see the figures.</p>
            ) : model ? (
              <Figures report={model} />
            ) : query.isError ? (
              <InlineError message="Couldn't load the figures." onRetry={() => query.refetch()} retrying={query.isFetching} />
            ) : (
              <SkeletonStats />
            )}
          </Card>
        </Main>
        <Side>
          <Card title="Export">
            <Field label="Format">
              <SegmentedControl options={formats} value={format} onValueChange={setFormat} />
            </Field>
            <ExportPanel {...exporter} onCreate={onCreate} label="Create report" primary disabled={!range} />
          </Card>
        </Side>
      </Grid>
    </Page>
  )
}
