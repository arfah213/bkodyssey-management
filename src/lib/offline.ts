/**
 * Fails before a request is made when the device is offline. Without this, an old
 * token is retried for half a minute first, and the screen just keeps loading.
 */
export function failIfOffline() {
  if (globalThis.navigator?.onLine === false) throw new TypeError('Failed to fetch')
}
