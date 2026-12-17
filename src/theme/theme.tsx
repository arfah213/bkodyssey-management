import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useMediaQuery } from '../lib/useMediaQuery'

export type ThemePreference = 'system' | 'light' | 'dark'

// Same key and logic as the inline script in index.html.
const KEY = 'bk-theme'

const read = (): ThemePreference => {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : 'system'
  } catch {
    return 'system'
  }
}

const ThemeContext = createContext<{ preference: ThemePreference; setPreference: (p: ThemePreference) => void } | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState(read)
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)')
  const resolved = preference === 'system' ? (systemDark ? 'dark' : 'light') : preference

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', resolved)
    // A chosen theme colours both; "system" leaves each to its own media query.
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
      const dark = preference === 'system' ? meta.media.includes('dark') : preference === 'dark'
      meta.content = dark ? '#0A0E16' : '#FAF8F3'
    })
  }, [resolved, preference])

  const value = useMemo(
    () => ({
      preference,
      setPreference: (next: ThemePreference) => {
        try {
          localStorage.setItem(KEY, next)
        } catch {
          // Private mode: the choice lasts for this visit only.
        }
        setPreference(next)
      },
    }),
    [preference],
  )
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme needs ThemeProvider')
  return context
}
