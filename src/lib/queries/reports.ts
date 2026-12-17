// Everything a report or a backup reads. Every list is paged.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { everything } from '../paging'
import type { BackupData, Row, TableName } from '../reports/backup'
import { tableNames } from '../reports/backup'
import type { PeriodSummary, ReportData, ReportPayment, ReportProject } from '../reports/build-report'
import type { Range } from '../reports/ranges'
import { supabase } from '../supabase'
import { keys, must } from './base'

export async function fetchReportData({ from, to }: Range): Promise<ReportData> {
  const [summary, projects, payments, packages] = await Promise.all([
    // Every metric comes from the database function; the app never recomputes one.
    must(supabase.rpc('period_summary', { p_from: from, p_to: to })),
    everything((a, b) => supabase.from('project_overview').select('*').order('id').range(a, b)),
    everything((a, b) => supabase.from('payments').select('*').gte('paid_on', from).lte('paid_on', to).order('id').range(a, b)),
    everything((a, b) => supabase.from('packages').select('id, name').order('id').range(a, b)),
  ])
  return { summary: summary as unknown as PeriodSummary, projects: projects as unknown as ReportProject[], payments: payments as ReportPayment[], packages }
}

export function useReportData(range: Range | null) {
  return useQuery({
    queryKey: ['summary', 'report', range?.from, range?.to],
    enabled: range != null,
    staleTime: 0,
    queryFn: () => fetchReportData(range!),
  })
}

/** Fetched straight, so being offline fails at once instead of waiting. */
export function useFreshReportData() {
  const queryClient = useQueryClient()
  return async (range: Range) => {
    const data = await fetchReportData(range)
    queryClient.setQueryData(['summary', 'report', range.from, range.to], data)
    return data
  }
}

/** Sizes come from Storage, folder by folder; a backup is still made without them. */
async function fileSizes(paths: string[]): Promise<Map<string, number>> {
  const sizes = new Map<string, number>()
  const folders = [...new Set(paths.map((p) => p.slice(0, p.lastIndexOf('/'))))]
  for (const folder of folders) {
    for (let offset = 0; ; offset += 100) {
      const { data, error } = await supabase.storage.from('scripts').list(folder, { limit: 100, offset })
      if (error) break
      for (const file of data) if (file.metadata?.size != null) sizes.set(`${folder}/${file.name}`, file.metadata.size as number)
      if (data.length < 100) break
    }
  }
  return sizes
}

export async function fetchBackupData(): Promise<BackupData> {
  const read = (name: TableName) => everything<Row>((a, b) => supabase.from(name).select('*').order('id').range(a, b) as unknown as PromiseLike<{ data: Row[] | null; error: unknown }>)
  const rows = await Promise.all(tableNames.map(read))
  const tables = Object.fromEntries(tableNames.map((name, i) => [name, rows[i]])) as BackupData['tables']
  const paths = tables.scripts.flatMap((s) => (s.file_path ? [s.file_path as string] : []))
  return { tables, sizes: await fileSizes(paths) }
}

export function useRecordBackup() {
  const queryClient = useQueryClient()
  return useMutation({
    meta: { failure: "The backup file is ready, but its date couldn't be saved." },
    // 'now' is read by Postgres, so the time is the server's.
    mutationFn: () => must(supabase.from('app_settings').update({ last_backup_at: 'now' }).not('id', 'is', null).select('id')),
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.settings }),
  })
}
