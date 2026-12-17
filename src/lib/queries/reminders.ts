// What Home and Reminders read, and the "Mark done" actions.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { buildReminders, type ReminderRow } from '../reminders'
import { everything } from '../paging'
import type { PeriodSummary } from '../reports/build-report'
import { supabase } from '../supabase'
import { useToday } from '../useToday'
import { keys, must } from './base'
import type { Project, ProjectPatch } from './projects'
import { useSettings } from './settings'

async function fetchRows() {
  const [projects, facts, clients] = await Promise.all([
    everything((from, to) => supabase.from('project_overview').select('*').order('id').range(from, to)),
    everything((from, to) => supabase.from('project_reminder_facts').select('*').order('project_id').range(from, to)),
    everything((from, to) => supabase.from('clients').select('id, name, phone, whatsapp').order('id').range(from, to)),
  ])
  const byProject = new Map(facts.map((f) => [f.project_id, f]))
  return {
    projects: projects as Project[],
    rows: (projects as Project[]).map((p) => ({ ...p, ...byProject.get(p.id) }) as unknown as ReminderRow),
    contacts: new Map(clients.map((c) => [c.id, c])),
  }
}

/** The computed list. There is no reminders table. */
export function useReminders() {
  const today = useToday()
  const settings = useSettings()
  // staleTime 0: coming back to the window always re-reads.
  const data = useQuery({ queryKey: keys.reminders, queryFn: fetchRows, staleTime: 0 })
  const days = settings.data?.follow_up_after_days
  const items = useMemo(() => (data.data && days != null ? buildReminders(data.data.rows, days, today) : undefined), [data.data, days, today])
  const projectsById = useMemo(() => new Map(data.data?.projects.map((p) => [p.id, p])), [data.data])
  return {
    items,
    today,
    projectCount: data.data?.projects.length,
    projectsById,
    contacts: data.data?.contacts,
    isPending: data.isPending || settings.isPending,
    isError: (data.isError && !data.data) || (settings.isError && !settings.data),
    isFetching: data.isFetching,
    refetch: () => Promise.all([data.refetch(), settings.refetch()]),
  }
}

/** Every figure comes from the period_summary function; nothing is worked out here. */
export function usePeriodSummary(from: string, to: string) {
  return useQuery({
    queryKey: keys.summary(from, to),
    staleTime: 0,
    queryFn: async () => (await must(supabase.rpc('period_summary', { p_from: from, p_to: to }))) as unknown as PeriodSummary,
  })
}

export function useMarkDelivered() {
  return useMutation({
    meta: { failure: "Couldn't mark it delivered." },
    mutationFn: async ({ project, allAds, setStage }: { project: Project; allAds: boolean; setStage: boolean }) => {
      // Remembered so Undo can put things back exactly.
      const undelivered =
        allAds && !project.ads_uniform
          ? ((await must(supabase.from('project_ads').select('id').eq('project_id', project.id).is('delivered_on', null))) ?? []).map((a) => a.id)
          : []
      await must(supabase.rpc('mark_project_delivered', { p_project: project.id, p_all_ads: allAds, p_set_stage: setStage }))
      return async () => {
        await must(
          supabase
            .from('projects')
            .update({ delivered_on: project.delivered_on, stage: project.stage, ...(project.ads_uniform && { ads_delivered: project.ads_delivered }) })
            .eq('id', project.id),
        )
        if (undelivered.length) await must(supabase.from('project_ads').update({ delivered_on: null }).in('id', undelivered))
      }
    },
  })
}

/** Runs an Undo returned by another action. */
export function useUndo() {
  return useMutation({ meta: { failure: "Couldn't undo." }, mutationFn: (undo: () => Promise<unknown>) => undo() })
}

export function usePatchProject() {
  const queryClient = useQueryClient()
  return useMutation({
    meta: { failure: "Couldn't save the change." },
    mutationFn: ({ id, patch }: { id: string; patch: ProjectPatch }) =>
      must(supabase.from('projects').update(patch).eq('id', id).select('id').single()),
    onSettled: (_data, _error, { id }) => queryClient.invalidateQueries({ queryKey: keys.projects.detail(id) }),
  })
}

export function useOpenRevision(projectId: string | undefined) {
  return useQuery({
    queryKey: ['reminders', 'open-revision', projectId],
    enabled: Boolean(projectId),
    staleTime: 0,
    queryFn: () => must(supabase.from('revisions').select('id, details').eq('project_id', projectId!).is('done_on', null).limit(1).maybeSingle()),
  })
}

export function useCloseRevision() {
  const queryClient = useQueryClient()
  return useMutation({
    meta: { failure: "Couldn't close the revision." },
    mutationFn: ({ id, done_on }: { id: string; done_on: string | null }) => must(supabase.from('revisions').update({ done_on }).eq('id', id).select('project_id').single()),
    onSettled: (data) => data && queryClient.invalidateQueries({ queryKey: keys.revisions(data.project_id) }),
  })
}
