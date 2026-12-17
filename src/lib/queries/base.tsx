// Query client, query keys and shared invalidation. Errors become plain-words toasts.
import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { useToast } from '../../components/ui'
import { failIfOffline } from '../offline'

declare module '@tanstack/react-query' {
  interface Register {
    mutationMeta: {
      /** Shown in a toast when the mutation fails, e.g. "Couldn't save the payment." */
      failure: string
    }
  }
}

export const keys = {
  clients: {
    all: ['clients'] as const,
    lists: ['clients', 'list'] as const,
    list: (params: { q: string; filter: string; sort: string }) => ['clients', 'list', params] as const,
    counts: (q: string) => ['clients', 'counts', q] as const,
    detail: (id: string) => ['clients', 'detail', id] as const,
    options: ['clients', 'options'] as const,
    phone: (digits: string) => ['clients', 'phone', digits] as const,
  },
  projects: {
    detail: (id: string) => ['projects', 'detail', id] as const,
    byClient: (clientId: string) => ['projects', 'client', clientId] as const,
  },
  scripts: (projectId: string) => ['scripts', projectId] as const,
  payments: (projectId: string) => ['payments', projectId] as const,
  ads: (projectId: string) => ['ads', projectId] as const,
  revisions: (projectId: string) => ['revisions', projectId] as const,
  packages: ['packages'] as const,
  settings: ['settings'] as const,
  reminders: ['reminders'] as const,
  summary: (from: string, to: string) => ['summary', from, to] as const,
}

/** Throws the Supabase error so TanStack Query handles it. */
export async function must<T>(request: PromiseLike<{ data: T; error: unknown }>): Promise<T> {
  failIfOffline()
  const { data, error } = await request
  if (error) throw error
  return data
}

/** A project change also moves its client's totals, list position and filter counts. */
export function invalidateProject(client: QueryClient, project: { id?: string; clientId: string }) {
  return Promise.all([
    project.id && client.invalidateQueries({ queryKey: keys.projects.detail(project.id) }),
    client.invalidateQueries({ queryKey: keys.projects.byClient(project.clientId) }),
    invalidateClient(client, project.clientId),
  ])
}

export const invalidateClient = (client: QueryClient, id?: string) =>
  Promise.all([
    id && client.invalidateQueries({ queryKey: keys.clients.detail(id) }),
    client.invalidateQueries({ queryKey: keys.clients.lists }),
    client.invalidateQueries({ queryKey: ['clients', 'counts'] }),
  ])

export function QueryProvider({ children }: { children: ReactNode }) {
  const toast = useToast()
  const [client] = useState(() => {
    const client: QueryClient = new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, refetchOnWindowFocus: true, refetchOnReconnect: true, retry: 1, networkMode: 'always' },
          // Fail straight away when offline instead of queueing the write.
          mutations: { networkMode: 'always' },
        },
        mutationCache: new MutationCache({
          onSettled: () => {
            void client.invalidateQueries({ queryKey: ['reminders'] })
            void client.invalidateQueries({ queryKey: ['summary'] })
          },
          onError: (error, _variables, _context, mutation) => {
            if (import.meta.env.DEV) console.error(error)
            toast({ kind: 'error', message: `${mutation.meta?.failure ?? "Couldn't save."} Check your connection and try again.` })
          },
        }),
      })
    return client
  })
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}
