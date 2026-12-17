// Keeps the on-screen keyboard from covering what is being typed into. Android shrinks
// the page (interactive-widget=resizes-content); iOS draws the keyboard over it, so
// --keyboard says how much of the bottom is covered and overlays move up by that.

const isField = (element: Element | null): element is HTMLElement =>
  Boolean(element?.matches('input:not([type=checkbox], [type=radio], [type=file]), textarea'))

export function watchKeyboard() {
  const viewport = window.visualViewport
  const update = () => {
    // Pinch zoom also shrinks the visual viewport; that isn't a keyboard.
    const covered = viewport && viewport.scale <= 1.01 ? Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop)) : 0
    document.documentElement.style.setProperty('--keyboard', `${covered}px`)
    const field = document.activeElement
    // After the overlay has moved.
    if (isField(field)) requestAnimationFrame(() => field.scrollIntoView({ block: 'nearest' }))
  }
  window.addEventListener('resize', update)
  viewport?.addEventListener('resize', update)
}
