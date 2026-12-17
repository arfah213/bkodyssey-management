// Service worker updates. A new version waits until the owner presses Reload: nothing
// here reloads by itself, so typing is never lost. (The library's own prompt mode
// reloads every open tab once any one of them accepts, which is why it isn't used.)

type Worker = Pick<ServiceWorkerContainer, 'register' | 'addEventListener' | 'controller'>

export async function watchForUpdate(onReady: (apply: () => void) => void, worker: Worker, reload: () => void) {
  let asked = false
  worker.addEventListener('controllerchange', () => {
    // Another tab may have accepted the update; this one only reloads if asked here.
    if (asked) reload()
  })
  const registration = await worker.register('/sw.js')
  const offer = () =>
    onReady(() => {
      asked = true
      if (registration.waiting) registration.waiting.postMessage({ type: 'SKIP_WAITING' })
      else reload()
    })
  // The first install has no controller, and is not an update.
  if (registration.waiting && worker.controller) offer()
  registration.addEventListener('updatefound', () => {
    const next = registration.installing
    next?.addEventListener('statechange', () => {
      if (next.state === 'installed' && worker.controller) offer()
    })
  })
  // A home-screen app is rarely reloaded, so look again whenever it comes back.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') registration.update().catch(() => {})
  })
}
