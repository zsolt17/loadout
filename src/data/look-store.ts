// The stylist's outfits, kept on this device so a paid answer survives closing the app.
import { parseSearches } from '../engine/stylist'
import type { Search } from '../engine/stylist'

const keyFor = (userId: string) => `loadout-looks-${userId}`

export function loadSearches(userId: string): Search[] {
  try {
    return parseSearches(JSON.parse(localStorage.getItem(keyFor(userId)) ?? 'null'))
  } catch {
    return []
  }
}

// Without storage the outfits still last until the app closes, so failing is fine.
export function storeSearches(userId: string, searches: Search[]): void {
  try {
    localStorage.setItem(keyFor(userId), JSON.stringify(searches))
  } catch (ex) {
    console.warn('The outfits could not be kept on this device', ex)
  }
}
