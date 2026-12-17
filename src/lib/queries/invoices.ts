import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Database } from '../database.types'
import type { InvoiceDoc } from '../invoices/model'
import { everything } from '../paging'
import { supabase } from '../supabase'
import { must } from './base'

type View = Database['public']['Views']['invoice_overview']['Row']
/** View columns are typed nullable; these can't be for a real row. */
export type Invoice = View & {
  id: string
  number: string
  issued_on: string
  status: 'issued' | 'void'
  bill_to: string
  discount: number
  includes: string[]
  subtotal: number
  total: number
  created_at: string
  updated_at: string
}
export type InvoiceListRow = Invoice & { client_name: string | null; project_title: string | null }

const key = ['invoices'] as const

/** Every invoice with its client's and project's names, newest first. */
export function useInvoices() {
  return useQuery({
    queryKey: [...key, 'list'],
    queryFn: async (): Promise<InvoiceListRow[]> => {
      const [invoices, clients, projects] = await Promise.all([
        everything((from, to) => supabase.from('invoice_overview').select('*').order('id').range(from, to)),
        everything((from, to) => supabase.from('clients').select('id, name').order('id').range(from, to)),
        everything((from, to) => supabase.from('projects').select('id, title').order('id').range(from, to)),
      ])
      const names = new Map(clients.map((c) => [c.id, c.name]))
      const titles = new Map(projects.map((p) => [p.id, p.title]))
      return (invoices as Invoice[])
        .map((i) => ({ ...i, client_name: names.get(i.client_id ?? '') ?? null, project_title: i.project_id ? titles.get(i.project_id) || 'Untitled project' : null }))
        .sort((a, b) => b.issued_on.localeCompare(a.issued_on) || b.created_at.localeCompare(a.created_at))
    },
  })
}

export function useInvoice(id: string | undefined) {
  return useQuery({
    queryKey: [...key, 'detail', id],
    enabled: id != null,
    queryFn: async () => {
      const [invoice, items] = await Promise.all([
        must(supabase.from('invoice_overview').select('*').eq('id', id!).maybeSingle()),
        must(supabase.from('invoice_items').select('*').eq('invoice_id', id!).order('position')),
      ])
      return invoice ? { invoice: invoice as Invoice, items: items ?? [] } : null
    },
  })
}

export function useProjectInvoices(projectId: string) {
  return useQuery({
    queryKey: [...key, 'project', projectId],
    queryFn: async () =>
      ((await must(supabase.from('invoice_overview').select('*').eq('project_id', projectId).order('created_at', { ascending: false }))) ?? []) as Invoice[],
  })
}

export type InvoiceValues = Omit<InvoiceDoc, 'number' | 'status'> & { client_id: string | null; project_id: string | null }

export function useSaveInvoice() {
  const queryClient = useQueryClient()
  return useMutation({
    meta: { failure: "Couldn't save the invoice." },
    // The database makes the number, checks the rules and saves all rows together.
    mutationFn: async ({ id, values }: { id?: string; values: InvoiceValues }) =>
      (await must(id ? supabase.rpc('update_invoice', { p_id: id, p: values }) : supabase.rpc('create_invoice', { p: values }))) as Invoice,
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  })
}

export function useVoidInvoice() {
  const queryClient = useQueryClient()
  return useMutation({
    meta: { failure: "Couldn't void the invoice." },
    mutationFn: (id: string) => must(supabase.rpc('void_invoice', { p_id: id })),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  })
}
