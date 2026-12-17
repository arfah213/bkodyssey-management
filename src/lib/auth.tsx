import type { Session } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { sessionKey, supabase } from './supabase'

type Auth = { session: Session | null; loading: boolean }
/** The saved session, expired or not. supabase-js removes it once it is refused. */
function savedSession(): Session | null {
  try {
    const value = JSON.parse(localStorage.getItem(sessionKey) ?? 'null') as Session | null
    return value?.refresh_token && value.user ? value : null
  } catch {
    return null
  }
}

const AuthContext = createContext<Auth>({ session: null, loading: true })
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<Auth>({ session: null, loading: true })
  const queryClient = useQueryClient()
  useEffect(() => {
    // Fires INITIAL_SESSION from local storage first, then every sign in and out.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') queryClient.clear()
      // No session at start can also mean it couldn't be renewed just now: keep the saved one.
      setAuth({ session: session ?? (event === 'INITIAL_SESSION' ? savedSession() : null), loading: false })
    })
    // Renewing an old token retries for half a minute with no network. Don't wait for it.
    const useSaved = () => setAuth((now) => (now.loading && savedSession() ? { session: savedSession(), loading: false } : now))
    const timer = setTimeout(useSaved, navigator.onLine ? 4000 : 0)
    return () => {
      clearTimeout(timer)
      data.subscription.unsubscribe()
    }
  }, [queryClient])
  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
}

export const signIn = (credentials: { email: string; password: string }) => supabase.auth.signInWithPassword(credentials)

/** Signs out this device only, so the other iPhone stays signed in. */
export const signOut = () => supabase.auth.signOut({ scope: 'local' })
