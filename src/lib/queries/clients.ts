import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Database } from '../database.types'
import { clientSearchFilter } from '../search'
import { supabase } from '../supabase'
import { invalidateClient, keys, must } from './base'

export type Client = Database['public']['Views']['client_overview']['Row']
export type ClientInput = Database['public']['Tables']['clients']['Insert']
export type ClientFilter = 'active' | 'balance' | 'refused' | 'all'
export type ClientSort = 'activity' | 'name' | 'balance'

export const PAGE_SIZE = 50

function filtered(q: string, filter: ClientFilter, options?: { count: 'exact'; head: true }) {
  let query = supabase.from('client_overview').select('*', options)
  if (filter === 'active') query = query.or('active_projects.gt.0,total_projects.eq.0')
  if (filter === 'balance') query = query.gt('balance_due', 0)
  if (filter === 'refused') query = query.eq('all_refused', true)
  const search = clientSearchFilter(q)
  if (search) query = query.or(search)
  return query
}

export function useClientList(params: { q: string; filter: ClientFilter; sort: ClientSort }) {
  return useInfiniteQuery({
    queryKey: keys.clients.list(params),
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const order = {
        activity: ['last_activity_at', false],
        name: ['name', true],
        balance: ['balance_due', false],
      } as const
      const [column, ascending] = order[params.sort]
      const from = pageParam * PAGE_SIZE
      return (await must(filtered(params.q, params.filter).order(column, { ascending }).order('id').range(from, from + PAGE_SIZE - 1))) ?? []
    },
    getNextPageParam: (last, pages) => (last.length === PAGE_SIZE ? pages.length : undefined),
    placeholderData: keepPreviousData,
  })
}

export function useClientCounts(q: string) {
  return useQuery({
    queryKey: keys.clients.counts(q),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const filters: ClientFilter[] = ['active', 'balance', 'refused', 'all']
      const counts = await Promise.all(
        filters.map(async (filter) => {
          const { count, error } = await filtered(q, filter, { count: 'exact', head: true })
          if (error) throw error
          return [filter, count ?? 0] as const
        }),
      )
      return Object.fromEntries(counts) as Record<ClientFilter, number>
    },
  })
}

export function useClient(id: string | undefined) {
  return useQuery({
    queryKey: keys.clients.detail(id ?? ''),
    enabled: Boolean(id),
    queryFn: () => must(supabase.from('client_overview').select('*').eq('id', id!).maybeSingle()),
  })
}

/** Every client, for the picker. Pages through the API's 1000-row limit. */
export function useClientOptions() {
  return useQuery({
    queryKey: keys.clients.options,
    queryFn: async () => {
      const all: Array<{ id: string; name: string; business_name: string | null; phone: string | null }> = []
      for (let from = 0; ; from += 1000) {
        const page = (await must(supabase.from('clients').select('id, name, business_name, phone').order('name').range(from, from + 999))) ?? []
        all.push(...page)
        if (page.length < 1000) return all
      }
    },
  })
}

/** Other clients with the same phone number, for the duplicate warning. */
export function useClientsWithPhone(digits: string) {
  return useQuery({
    queryKey: keys.clients.phone(digits),
    enabled: digits.length >= 7,
    queryFn: async () => (await must(supabase.from('clients').select('id, name').eq('phone_search', digits).limit(3))) ?? [],
  })
}

export function useSaveClient() {
  const queryClient = useQueryClient()
  return useMutation({
    meta: { failure: "Couldn't save the client." },
    mutationFn: async ({ id, values }: { id?: string; values: ClientInput }) => {
      const request = id ? supabase.from('clients').update(values).eq('id', id) : supabase.from('clients').insert(values)
      return (await must(request.select('id').single()))!
    },
    onSuccess: ({ id }) =>
      Promise.all([
        invalidateClient(queryClient, id),
        queryClient.invalidateQueries({ queryKey: keys.clients.options }),
        queryClient.invalidateQueries({ queryKey: ['clients', 'phone'] }),
        // Project rows carry the client's name.
        queryClient.invalidateQueries({ queryKey: ['projects'] }),
      ]),
  })
}

async function clientChildren(clientId: string) {
  const projects = (await must(supabase.from('projects').select('id').eq('client_id', clientId))) ?? []
  const ids = projects.map((p) => p.id)
  if (!ids.length) return { projects: 0, payments: 0, files: [] as string[] }
  const [payments, scripts] = await Promise.all([
    supabase.from('payments').select('id', { count: 'exact', head: true }).in('project_id', ids),
    supabase.from('scripts').select('file_path').in('project_id', ids).not('file_path', 'is', null),
  ])
  if (payments.error) throw payments.error
  if (scripts.error) throw scripts.error
  return { projects: ids.length, payments: payments.count ?? 0, files: scripts.data.map((s) => s.file_path!) }
}

/** What deleting a client takes with it, for the confirm dialog. */
export function useClientDeleteSummary(id: string, enabled: boolean) {
  return useQuery({ queryKey: [...keys.clients.detail(id), 'delete'], enabled, gcTime: 0, queryFn: () => clientChildren(id) })
}

export function useDeleteClient() {
  const queryClient = useQueryClient()
  return useMutation({
    meta: { failure: "Couldn't delete the client." },
    mutationFn: async (id: string) => {
      const { files } = await clientChildren(id)
      // Files go first: once the rows are gone, nothing remembers their paths.
      if (files.length) await must(supabase.storage.from('scripts').remove(files))
      await must(supabase.from('clients').delete().eq('id', id))
    },
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: keys.clients.detail(id) })
      queryClient.removeQueries({ queryKey: keys.projects.byClient(id) })
      // Not returned: the caller leaves the page without waiting for the lists.
      void invalidateClient(queryClient)
      void queryClient.invalidateQueries({ queryKey: keys.clients.options })
    },
  })
}
