import { useRef } from 'react'

/**
 * Sends keyboard focus back to whatever opened an overlay. Radix does this only for
 * its own trigger, and most overlays here are opened from state. Spread on Content.
 */
export function useReturnFocus() {
  const opener = useRef<HTMLElement | null>(null)
  return {
    // Fired before focus moves inside, so the opener is still the active element.
    onOpenAutoFocus: () => {
      opener.current = document.activeElement as HTMLElement | null
    },
    onCloseAutoFocus: (event: Event) => {
      const element = opener.current
      if (!element?.isConnected || element === document.body) return
      event.preventDefault()
      element.focus()
    },
  }
}
