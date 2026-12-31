// The stylist's outfits, kept on this device so a paid answer survives closing the app.
import { parseLooksByKey } from '../engine/stylist'
import type { LooksByKey } from '../engine/stylist'

const keyFor = (userId: string) => `loadout-looks-${userId}`

export function loadLooks(userId: string): LooksByKey {
  try {
    return parseLooksByKey(JSON.parse(localStorage.getItem(keyFor(userId)) ?? 'null'))
  } catch {
    return {}
  }
}

// Without storage the outfits still last until the app closes, so failing is fine.
export function storeLooks(userId: string, looks: LooksByKey): void {
  try {
    localStorage.setItem(keyFor(userId), JSON.stringify(looks))
  } catch (ex) {
    console.warn('The outfits could not be kept on this device', ex)
  }
}
