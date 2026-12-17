// Which forms hold typing that isn't saved yet. Kept outside React so the update
// prompt, which sits above the router, can ask too.
const dirty = new Set<string>()

export const unsaved = {
  set(id: string, isDirty: boolean) {
    if (isDirty) dirty.add(id)
    else dirty.delete(id)
  },
  any: () => dirty.size > 0,
  clear: () => dirty.clear(),
}

/** Pressing Reload goes ahead at once only when nothing would be lost. */
export function requestReload(apply: () => void, confirm: () => void) {
  if (unsaved.any()) confirm()
  else apply()
}
