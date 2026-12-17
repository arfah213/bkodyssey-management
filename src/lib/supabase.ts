import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'
import { trackedFetch } from './reachability'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(url && anonKey)

// The placeholder keeps the module importable so the app can explain what is missing.
const address = url || 'http://localhost:54321'
/** Where the session lives: supabase-js's own default name, spelled out so it can be read. */
export const sessionKey = `sb-${new URL(address).hostname.split('.')[0]}-auth-token`

export const supabase = createClient<Database>(address, anonKey || 'not-configured', {
  // The owner stays signed in across restarts, and the token renews itself.
  auth: { persistSession: true, autoRefreshToken: true, storageKey: sessionKey },
  global: { fetch: trackedFetch },
})
