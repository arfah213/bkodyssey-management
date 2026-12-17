import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Database } from '../database.types'
import { supabase } from '../supabase'
import { keys, must } from './base'

export type Settings = Database['public']['Tables']['app_settings']['Row']
type Patch = Database['public']['Tables']['app_settings']['Update']

/** The owner's single settings row, created on first use. */
export function useSettings(initialTheme: Settings['theme'] = 'system') {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: keys.settings,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const read = () => must(supabase.from('app_settings').select('*').maybeSingle())
      const existing = await read()
      if (existing) return existing
      // owner_id is unique and defaults to the signed-in user, so two devices can't make two rows.
      await must(supabase.from('app_settings').upsert({ theme: initialTheme }, { onConflict: 'owner_id', ignoreDuplicates: true }))
      return (await read())!
    },
  })
  const update = useMutation({
    meta: { failure: "Couldn't save the setting." },
    scope: { id: 'settings' },
    mutationFn: (patch: Patch) => must(supabase.from('app_settings').update(patch).eq('id', query.data!.id).select('id').single()),
    onMutate: (patch) => {
      const previous = queryClient.getQueryData<Settings>(keys.settings)
      if (previous) queryClient.setQueryData(keys.settings, { ...previous, ...patch })
      return { previous }
    },
    onError: (_error, _patch, context) => queryClient.setQueryData(keys.settings, context?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.settings }),
  })
  return { ...query, update }
}
