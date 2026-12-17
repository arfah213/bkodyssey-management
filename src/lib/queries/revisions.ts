import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Database } from '../database.types'
import { supabase } from '../supabase'
import { invalidateProject, keys, must } from './base'

export type Revision = Database['public']['Tables']['revisions']['Row']
type RevisionValues = Omit<Database['public']['Tables']['revisions']['Insert'], 'project_id'>
type Parent = { id: string; client_id: string }

export function useRevisions(projectId: string) {
  return useQuery({
    queryKey: keys.revisions(projectId),
    queryFn: async () =>
      (await must(supabase.from('revisions').select('*').eq('project_id', projectId).order('requested_on').order('created_at'))) ?? [],
  })
}

function useRefresh(project: Parent) {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.revisions(project.id) }),
      invalidateProject(queryClient, { id: project.id, clientId: project.client_id }),
    ])
}

export function useSaveRevision(project: Parent) {
  const refresh = useRefresh(project)
  return useMutation({
    meta: { failure: "Couldn't save the revision." },
    mutationFn: ({ id, values }: { id?: string; values: RevisionValues }) =>
      must(
        id
          ? supabase.from('revisions').update(values).eq('id', id).select('id').single()
          : supabase.from('revisions').insert({ ...values, project_id: project.id }).select('id').single(),
      ),
    onSettled: refresh,
  })
}

/** Mark done or reopen, shown at once and rolled back on failure. */
export function useMarkRevision(project: Parent) {
  const queryClient = useQueryClient()
  const refresh = useRefresh(project)
  const key = keys.revisions(project.id)
  return useMutation({
    meta: { failure: "Couldn't update the revision." },
    scope: { id: `revisions-${project.id}` },
    mutationFn: ({ id, done_on }: { id: string; done_on: string | null }) =>
      must(supabase.from('revisions').update({ done_on }).eq('id', id).select('id').single()),
    onMutate: async ({ id, done_on }) => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<Revision[]>(key)
      queryClient.setQueryData<Revision[]>(key, (all) => all?.map((r) => (r.id === id ? { ...r, done_on } : r)))
      return { previous }
    },
    onError: (_error, _variables, context) => queryClient.setQueryData(key, context?.previous),
    onSettled: refresh,
  })
}

export function useDeleteRevision(project: Parent) {
  const refresh = useRefresh(project)
  return useMutation({
    meta: { failure: "Couldn't delete the revision." },
    mutationFn: (id: string) => must(supabase.from('revisions').delete().eq('id', id)),
    onSettled: refresh,
  })
}
