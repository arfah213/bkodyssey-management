// "Install app": the browser's own prompt where there is one, the steps on iPhone.
import { useSyncExternalStore } from 'react'
import { isIOS, isStandalone } from './standalone'

export type InstallState = 'installed' | 'ios' | 'available' | 'hidden'

export function installState({ standalone, ios, prompt }: { standalone: boolean; ios: boolean; prompt: boolean }): InstallState {
  if (standalone) return 'installed'
  if (prompt) return 'available'
  return ios ? 'ios' : 'hidden'
}

type PromptEvent = Event & { prompt(): Promise<unknown> }

let saved: PromptEvent | null = null
let done = false
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())

/** The browser offers once, early: listen from the start. */
export function watchInstall() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    saved = event as PromptEvent
    notify()
  })
  window.addEventListener('appinstalled', () => {
    saved = null
    done = true
    notify()
  })
}

const current = () => installState({ standalone: done || isStandalone(), ios: isIOS(navigator.userAgent, navigator.maxTouchPoints), prompt: saved != null })

export function useInstall() {
  const state = useSyncExternalStore((listener) => {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  }, current)
  return {
    state,
    install: () => {
      const event = saved
      if (!event) return
      // Each saved event can be used once.
      saved = null
      void event.prompt().catch(() => {}).finally(notify)
    },
  }
}
