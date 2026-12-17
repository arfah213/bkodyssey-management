// Android's Back button (and the browser's) closes the top overlay before leaving a page.
//
// Every open overlay gets a history entry that copies the page's own state, so the
// entries are invisible to the router. The stack of open overlays is the truth: after
// any change, history is brought back into line with it. So closing by X, Cancel, Esc,
// outside tap or saving removes the entry, and a form that stays open to ask
// "Discard changes?" gets its entry back.

type State = { idx?: number; key?: string; bkDepth?: number } | null

export type HistoryPort = {
  readonly state: unknown
  pushState(data: unknown, unused: string, url?: string | URL | null): void
  replaceState(data: unknown, unused: string, url?: string | URL | null): void
  go(delta?: number): void
}

type Options = {
  history: HistoryPort
  /** Must be registered before the router's own popstate listener. */
  listen: (onPop: (event: { stopImmediatePropagation(): void }) => void) => void
  defer: (fn: () => void) => void
  /** False while the router is still putting a blocked navigation back. */
  settled?: (historyKey: string) => boolean
}

const page = (state: State) => `${state?.idx ?? 0}:${state?.key ?? 'default'}`

export function createOverlayHistory({ history, listen, defer, settled = () => true }: Options) {
  const layers: Array<{ close: () => void }> = []
  const push = history.pushState.bind(history)
  const depth = () => (history.state as State)?.bkDepth ?? 0
  let current = page(history.state as State)
  let travelling = false
  let scheduled = false
  let after: (() => void) | null = null

  // A new page opened from an overlay takes the overlay's entry, leaving no ghost behind.
  history.pushState = (data, unused, url) => {
    if (depth() > 0 && page(data as State) !== page(history.state as State)) history.replaceState(data, unused, url)
    else push(data, unused, url)
    current = page(history.state as State)
  }
  // The router also rewrites the current entry, e.g. after signing in.
  const replace = history.replaceState
  history.replaceState = (data, unused, url) => {
    replace.call(history, data, unused, url)
    current = page(history.state as State)
  }

  const reconcile = () => {
    scheduled = false
    if (travelling || after) return
    const have = depth()
    if (layers.length < have) {
      travelling = true
      history.go(layers.length - have)
    } else if (layers.length > have) {
      const state = history.state as State
      if (!settled(state?.key ?? 'default')) return
      for (let level = have + 1; level <= layers.length; level++) push({ ...state, bkDepth: level }, '')
    }
  }
  const schedule = () => {
    if (scheduled) return
    scheduled = true
    defer(reconcile)
  }

  listen((event) => {
    const next = page(history.state as State)
    const samePage = next === current
    current = next
    const ours = travelling
    travelling = false
    if (!samePage) return schedule() // a real navigation: the router's business
    event.stopImmediatePropagation()
    if (after) {
      const run = after
      after = null
      run()
    } else if (!ours && depth() < layers.length) {
      layers[layers.length - 1].close()
    }
    schedule()
  })

  return {
    register(close: () => void) {
      const layer = { close }
      layers.push(layer)
      schedule()
      return () => {
        const at = layers.indexOf(layer)
        if (at >= 0) layers.splice(at, 1)
        schedule()
      }
    },
    /** Drops every overlay entry, then runs `fn`: for leaving a page from inside an overlay. */
    leave(fn: () => void) {
      layers.length = 0
      // Already on the way back: run when it arrives, rather than stepping back again.
      if (travelling) return void (after = fn)
      const have = depth()
      if (!have) return fn()
      after = fn
      travelling = true
      history.go(-have)
    },
    size: () => layers.length,
  }
}

export type OverlayHistory = ReturnType<typeof createOverlayHistory>
