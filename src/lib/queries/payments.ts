import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Database } from '../database.types'
import { supabase } from '../supabase'
import { invalidateProject, keys, must } from './base'

export type Payment = Database['public']['Tables']['payments']['Row']
type PaymentValues = Omit<Database['public']['Tables']['payments']['Insert'], 'project_id'>
type Parent = { id: string; client_id: string }

export function usePayments(projectId: string) {
  return useQuery({
    queryKey: keys.payments(projectId),
    queryFn: async () =>
      (await must(
        supabase.from('payments').select('*').eq('project_id', projectId).order('paid_on', { ascending: false }).order('created_at', { ascending: false }),
      )) ?? [],
  })
}

// A payment moves the project's totals and the client's balance.
function useRefresh(project: Parent) {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.payments(project.id) }),
      invalidateProject(queryClient, { id: project.id, clientId: project.client_id }),
    ])
}

export function useSavePayment(project: Parent) {
  const refresh = useRefresh(project)
  return useMutation({
    meta: { failure: "Couldn't save the payment." },
    mutationFn: ({ id, values }: { id?: string; values: PaymentValues }) =>
      must(
        id
          ? supabase.from('payments').update(values).eq('id', id).select('id').single()
          : supabase.from('payments').insert({ ...values, amount: values.amount, project_id: project.id }).select('id').single(),
      ),
    onSettled: refresh,
  })
}

export function useDeletePayment(project: Parent) {
  const refresh = useRefresh(project)
  return useMutation({
    meta: { failure: "Couldn't delete the payment." },
    mutationFn: (id: string) => must(supabase.from('payments').delete().eq('id', id)),
    onSettled: refresh,
  })
}
