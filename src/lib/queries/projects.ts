import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Database } from '../database.types'
import type { AdDraft } from '../ads'
import { supabase } from '../supabase'
import { writeAds } from './ads'
import { invalidateProject, keys, must } from './base'

type Row = Database['public']['Views']['project_overview']['Row']
/** View columns are typed nullable; these can't be for a real row. */
export type Project = Row & {
  id: string
  client_id: string
  stage: Database['public']['Enums']['project_stage']
  ads_delivered: number
  product_status: Database['public']['Enums']['product_status']
}
export type ProjectInsert = Database['public']['Tables']['projects']['Insert']
export type ProjectPatch = Database['public']['Tables']['projects']['Update']

export function useClientProjects(clientId: string | undefined) {
  return useQuery({
    queryKey: keys.projects.byClient(clientId ?? ''),
    enabled: Boolean(clientId),
    queryFn: async () =>
      ((await must(supabase.from('project_overview').select('*').eq('client_id', clientId!).order('created_at'))) ?? []) as Project[],
  })
}

export function useProject(id: string) {
  return useQuery({
    enabled: Boolean(id),
    queryKey: keys.projects.detail(id),
    queryFn: async () => (await must(supabase.from('project_overview').select('*').eq('id', id).maybeSingle())) as Project | null,
  })
}

export function useCreateProject() {
  const queryClient = useQueryClient()
  return useMutation({
    meta: { failure: "Couldn't create the project." },
    mutationFn: async ({ values, drafts }: { values: ProjectInsert; drafts?: AdDraft[] }) => {
      const project = (await must(supabase.from('projects').insert(values).select('id, client_id').single()))!
      if (drafts) {
        try {
          await writeAds(project.id, drafts)
        } catch (error) {
          // All or nothing: a project without its ads would be wrong.
          await supabase.from('projects').delete().eq('id', project.id)
          throw error
        }
      }
      return project
    },
    onSuccess: (project) => invalidateProject(queryClient, { clientId: project.client_id }),
  })
}

/**
 * Updates one project. The change shows at once and is rolled back if saving fails.
 * Computed columns (balance, status) refresh from the database afterwards.
 */
export function useUpdateProject(project: { id: string; client_id: string }) {
  const queryClient = useQueryClient()
  const key = keys.projects.detail(project.id)
  return useMutation({
    meta: { failure: "Couldn't save the project." },
    scope: { id: `project-${project.id}` },
    mutationFn: (patch: ProjectPatch) => must(supabase.from('projects').update(patch).eq('id', project.id).select('id').single()),
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<Project>(key)
      if (previous) queryClient.setQueryData(key, { ...previous, ...patch })
      return { previous }
    },
    onError: (_error, _patch, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous)
    },
    onSettled: () => invalidateProject(queryClient, { id: project.id, clientId: project.client_id }),
  })
}

async function projectChildren(projectId: string) {
  const [scripts, payments, revisions] = await Promise.all([
    supabase.from('scripts').select('file_path').eq('project_id', projectId),
    supabase.from('payments').select('id', { count: 'exact', head: true }).eq('project_id', projectId),
    supabase.from('revisions').select('id', { count: 'exact', head: true }).eq('project_id', projectId),
  ])
  for (const result of [scripts, payments, revisions]) if (result.error) throw result.error
  return {
    scripts: scripts.data!.length,
    files: scripts.data!.flatMap((s) => (s.file_path ? [s.file_path] : [])),
    payments: payments.count ?? 0,
    revisions: revisions.count ?? 0,
  }
}

export function useProjectDeleteSummary(id: string, enabled: boolean) {
  return useQuery({ queryKey: [...keys.projects.detail(id), 'delete'], enabled, gcTime: 0, queryFn: () => projectChildren(id) })
}

export function useDeleteProject() {
  const queryClient = useQueryClient()
  return useMutation({
    meta: { failure: "Couldn't delete the project." },
    mutationFn: async (project: { id: string; client_id: string }) => {
      const { files } = await projectChildren(project.id)
      if (files.length) await must(supabase.storage.from('scripts').remove(files))
      await must(supabase.from('projects').delete().eq('id', project.id))
    },
    onSuccess: (_data, project) => {
      queryClient.removeQueries({ queryKey: keys.projects.detail(project.id) })
      // Not returned: the caller leaves the page without waiting for the lists.
      void invalidateProject(queryClient, { clientId: project.client_id })
    },
  })
}
