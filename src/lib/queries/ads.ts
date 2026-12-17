import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { draftColumns, type AdDraft, type AdRow } from '../ads'
import { supabase } from '../supabase'
import { invalidateProject, keys, must } from './base'

type Parent = { id: string; client_id: string }

export function useProjectAds(projectId: string, enabled: boolean) {
  return useQuery({
    queryKey: keys.ads(projectId),
    enabled,
    queryFn: async () => (await must(supabase.from('project_ads').select('*').eq('project_id', projectId).order('position').order('created_at'))) ?? [],
  })
}

// The triggers change the project's count, delivered and total, and so the client's balance.
function useRefresh(project: Parent) {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.ads(project.id) }),
      invalidateProject(queryClient, { id: project.id, clientId: project.client_id }),
    ])
}

export function useSetAdsMode(project: Parent) {
  const refresh = useRefresh(project)
  return useMutation({
    meta: { failure: "Couldn't switch how ads are priced." },
    mutationFn: (uniform: boolean) => must(supabase.rpc('set_ads_mode', { p_project: project.id, p_uniform: uniform })),
    onSettled: refresh,
  })
}

/** Saves the whole list in one transaction: rows left out are deleted, order is the array's. */
export async function writeAds(projectId: string, drafts: AdDraft[]) {
  const rows = drafts.map((d, i) => ({ id: d.id, ...draftColumns(d, i + 1) }))
  await must(supabase.rpc('save_project_ads', { p_project: projectId, p_rows: rows }))
}

export function useSaveAds(project: Parent) {
  const refresh = useRefresh(project)
  return useMutation({
    meta: { failure: "Couldn't save the ads." },
    mutationFn: (drafts: AdDraft[]) => writeAds(project.id, drafts),
    onSettled: refresh,
  })
}

/** The Delivered tick, shown at once and rolled back on failure. */
export function useMarkAd(project: Parent) {
  const queryClient = useQueryClient()
  const refresh = useRefresh(project)
  const key = keys.ads(project.id)
  return useMutation({
    meta: { failure: "Couldn't update the ad." },
    scope: { id: `ads-${project.id}` },
    mutationFn: ({ id, delivered_on }: { id: string; delivered_on: string | null }) =>
      must(supabase.from('project_ads').update({ delivered_on }).eq('id', id).select('id').single()),
    onMutate: async ({ id, delivered_on }) => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<AdRow[]>(key)
      queryClient.setQueryData<AdRow[]>(key, (all) => all?.map((ad) => (ad.id === id ? { ...ad, delivered_on } : ad)))
      return { previous }
    },
    onError: (_error, _variables, context) => queryClient.setQueryData(key, context?.previous),
    onSettled: refresh,
  })
}
