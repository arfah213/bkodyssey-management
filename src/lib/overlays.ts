// The app's one overlay history, and the hook every overlay uses.
import { useEffect, useRef } from 'react'
import { createOverlayHistory, type OverlayHistory } from './overlay-history'

let overlays: OverlayHistory | null = null
let pageKey: () => string | null = () => null

/** Call once, before the router is created, so its popstate listener comes second. */
export function startOverlays() {
  overlays = createOverlayHistory({
    history: window.history,
    listen: (onPop) => window.addEventListener('popstate', onPop, true),
    // Long enough for React to have closed (or kept) the overlay.
    defer: (fn) => setTimeout(fn, 30),
    settled: (key) => (pageKey() ?? key) === key,
  })
}

/** Tells the history which page the router is showing. */
export function watchPage(key: () => string) {
  pageKey = key
}

/** Back closes this overlay while `open`, exactly as Cancel or Esc would. */
export function useBackClose(open: boolean, close: () => void) {
  const latest = useRef(close)
  useEffect(() => {
    latest.current = close
  })
  useEffect(() => (open ? overlays?.register(() => latest.current()) : undefined), [open])
}

/** Removes overlay entries before a navigation that replaces the page. */
export function leaveOverlays(then: () => void) {
  if (overlays) overlays.leave(then)
  else then()
}

/** An app opened straight on an inner page (a shortcut) gets Home beneath it. */
export function addHomeBeneath(standalone: boolean) {
  const { history, location } = window
  if (!standalone || location.pathname === '/' || history.state?.idx != null) return
  const target = location.pathname + location.search + location.hash
  history.replaceState({ usr: null, key: 'bk-home', idx: 0 }, '', '/')
  history.pushState({ usr: null, key: 'bk-start', idx: 1 }, '', target)
}
