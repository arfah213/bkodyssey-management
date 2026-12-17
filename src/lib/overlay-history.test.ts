import { describe, expect, it, vi } from 'vitest'
import { createOverlayHistory } from './overlay-history'

/** A browser history that delivers popstate later, as the real one does. */
function setup() {
  const entries: unknown[] = [{ idx: 0 }]
  let at = 0
  let listener: (event: { stopImmediatePropagation(): void }) => void = () => {}
  const tasks: Array<() => void> = []
  const seenByRouter: unknown[] = []
  const history = {
    get state() {
      return entries[at]
    },
    pushState(data: unknown) {
      entries.splice(at + 1, Infinity, data)
      at++
    },
    replaceState(data: unknown) {
      entries[at] = data
    },
    go(delta = 0) {
      tasks.push(() => {
        const to = at + delta
        if (to < 0 || to >= entries.length) return
        at = to
        let stopped = false
        listener({ stopImmediatePropagation: () => (stopped = true) })
        if (!stopped) seenByRouter.push(entries[at])
      })
    },
  }
  const overlays = createOverlayHistory({ history, listen: (fn) => (listener = fn), defer: (fn) => tasks.push(fn) })
  const flush = () => {
    while (tasks.length) tasks.shift()!()
  }
  /** An overlay the way a component uses it: closing unregisters it. */
  const open = (onBack?: () => void) => {
    const layer = { open: true, close: () => {} }
    const unregister = overlays.register(() => (onBack ? onBack() : layer.close()))
    layer.close = () => {
      layer.open = false
      unregister()
    }
    flush()
    return layer
  }
  const back = () => {
    history.go(-1)
    flush()
  }
  const depth = () => (history.state as { bkDepth?: number }).bkDepth ?? 0
  const step = () => tasks.shift()?.()
  return { history, overlays, open, back, flush, step, depth, entries, seenByRouter, at: () => at }
}

describe('overlay history', () => {
  it('Back closes the overlay and stays on the page, without the router noticing', () => {
    const t = setup()
    const drawer = t.open()
    expect(t.depth()).toBe(1)
    t.back()
    expect(drawer.open).toBe(false)
    expect(t.at()).toBe(0)
    expect(t.seenByRouter).toEqual([])
  })

  it.each(['X', 'Cancel', 'Esc', 'outside tap', 'saving'])('closing by %s removes the entry', () => {
    const t = setup()
    const drawer = t.open()
    drawer.close()
    t.flush()
    expect(t.at()).toBe(0)
    expect(t.seenByRouter).toEqual([])
  })

  it('closes nested overlays one at a time, top first', () => {
    const t = setup()
    const drawer = t.open()
    const picker = t.open()
    expect(t.depth()).toBe(2)
    t.back()
    expect([drawer.open, picker.open]).toEqual([true, false])
    t.back()
    expect(drawer.open).toBe(false)
    expect(t.at()).toBe(0)
  })

  it('keeps the entry of a form that asks before discarding', () => {
    const t = setup()
    let confirm: { open: boolean; close: () => void } | undefined
    const form = t.open(() => (confirm = t.open()))
    t.back()
    expect(form.open).toBe(true)
    expect(t.depth()).toBe(2)
    t.back() // Keep editing
    expect([form.open, confirm!.open, t.depth()]).toEqual([true, false, 1])
    t.back()
    confirm!.close() // Discard: both go together
    form.close()
    t.flush()
    expect(t.at()).toBe(0)
  })

  it('swaps one overlay for another without touching history', () => {
    const t = setup()
    const menu = t.open()
    const go = vi.spyOn(t.history, 'go')
    menu.close()
    t.overlays.register(() => {})
    t.flush()
    expect(go).not.toHaveBeenCalled()
    expect(t.depth()).toBe(1)
  })

  it('gives a page opened from an overlay the overlay’s entry', () => {
    const t = setup()
    const menu = t.open()
    t.history.pushState({ idx: 1, key: 'next' })
    menu.close()
    t.flush()
    expect(t.entries).toEqual([{ idx: 0 }, { idx: 1, key: 'next' }])
  })

  it('still knows the page after the router rewrites its entry', () => {
    const t = setup()
    t.history.replaceState({ idx: 0, key: 'after-sign-in' })
    const menu = t.open()
    t.back()
    expect(menu.open).toBe(false)
    expect(t.seenByRouter).toEqual([])
  })

  it('lets real navigation through to the router', () => {
    const t = setup()
    t.history.pushState({ idx: 1, key: 'next' })
    t.back()
    expect(t.seenByRouter).toEqual([{ idx: 0 }])
  })

  it('does not step back twice if the overlay had just closed', () => {
    const t = setup()
    t.history.pushState({ idx: 1, key: 'page' })
    t.back()
    t.history.go(1)
    t.flush()
    const dialog = t.open()
    const go = vi.spyOn(t.history, 'go')
    dialog.close()
    const then = vi.fn()
    // The close has been acted on, but history has not moved yet.
    t.step()
    t.overlays.leave(then)
    t.flush()
    expect(go).toHaveBeenCalledTimes(1)
    expect(then).toHaveBeenCalledOnce()
    expect(t.at()).toBe(1)
  })

  it('drops its entries before a page is replaced', () => {
    const t = setup()
    t.open()
    const then = vi.fn(() => expect(t.at()).toBe(0))
    t.overlays.leave(then)
    t.flush()
    expect(then).toHaveBeenCalledOnce()
    expect(t.overlays.size()).toBe(0)
  })
})
