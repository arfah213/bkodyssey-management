import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Database } from '../database.types'
import { supabase } from '../supabase'
import { keys, must } from './base'

export type Package = Database['public']['Tables']['packages']['Row']
type PackageValues = Database['public']['Tables']['packages']['Insert']

/** All packages, active first. Pickers filter to active; old projects still resolve names. */
export function usePackages() {
  return useQuery({
    queryKey: keys.packages,
    queryFn: async () => (await must(supabase.from('packages').select('*').order('is_active', { ascending: false }).order('name'))) ?? [],
  })
}

/** How many projects use a package. A used package can only be deactivated. */
export function usePackageUsage(id: string | undefined) {
  return useQuery({
    queryKey: [...keys.packages, 'usage', id],
    enabled: Boolean(id),
    gcTime: 0,
    queryFn: async () => {
      const { count, error } = await supabase.from('projects').select('id', { count: 'exact', head: true }).eq('package_id', id!)
      if (error) throw error
      return count ?? 0
    },
  })
}

export function useSavePackage() {
  const queryClient = useQueryClient()
  return useMutation({
    meta: { failure: "Couldn't save the package." },
    mutationFn: ({ id, values }: { id?: string; values: PackageValues }) =>
      must(
        id
          ? supabase.from('packages').update(values).eq('id', id).select('id').single()
          : supabase.from('packages').insert(values).select('id').single(),
      ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.packages }),
  })
}

export function useDeletePackage() {
  const queryClient = useQueryClient()
  return useMutation({
    meta: { failure: "Couldn't delete the package." },
    mutationFn: (id: string) => must(supabase.from('packages').delete().eq('id', id)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.packages }),
  })
}
