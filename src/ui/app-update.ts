import { useSyncExternalStore } from 'react'

// The service worker installs a new version and takes over by itself, but the open
// page keeps running the old code until it reloads. This tells the app when that is
// the case. It never reloads on its own: that could lose a half-added garment.
let ready = false
const listeners = new Set<() => void>()

export function watchForUpdates() {
  if (!('serviceWorker' in navigator)) return
  // Without a controller this is the first install, which is not an update.
  let controlled = navigator.serviceWorker.controller !== null
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (controlled) {
      ready = true
      listeners.forEach((notify) => notify())
    }
    controlled = true
  })
  // Browsers only look for a new version on page load, and an installed app can
  // stay open for days.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return
    void navigator.serviceWorker.getRegistration().then((r) => r?.update()).catch(() => {}) // offline: next time
  })
}

export function useUpdateReady(): boolean {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify)
      return () => listeners.delete(notify)
    },
    () => ready
  )
}
