import { failIfOffline } from './offline'

export const PAGE = 1000

/** Reads every row: Supabase silently stops at 1,000 per request. */
export async function everything<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const all: T[] = []
  for (let from = 0; ; from += PAGE) {
    failIfOffline()
    const { data, error } = await page(from, from + PAGE - 1)
    if (error) throw error
    all.push(...(data ?? []))
    if ((data?.length ?? 0) < PAGE) return all
  }
}
