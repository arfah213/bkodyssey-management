// Tells a database that can't be reached (no answer, or a gateway error) from a
// request it refused. A paused free-plan project looks like the former.
import { useSyncExternalStore } from 'react'

export const UNREACHABLE_MESSAGE =
  "Can't reach the database. If it's been quiet for a week, it may be paused: open the Supabase dashboard and resume the project."

let unreachable = false
const listeners = new Set<() => void>()

function set(value: boolean) {
  if (value === unreachable) return
  unreachable = value
  listeners.forEach((notify) => notify())
}

export const isUnreachable = () => unreachable

export const trackedFetch: typeof fetch = async (input, init) => {
  try {
    const response = await fetch(input, init)
    // 502 and above: nothing behind the gateway answered (Supabase uses 540 for "paused").
    set(response.status >= 502)
    return response
  } catch (error) {
    // Being offline has its own message; a cancelled request says nothing either way.
    if (navigator.onLine && (error as Error)?.name !== 'AbortError') set(true)
    throw error
  }
}

export function useUnreachable(): boolean {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify)
      return () => void listeners.delete(notify)
    },
    () => unreachable,
  )
}
