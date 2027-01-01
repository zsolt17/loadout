// Says what to do about a failed run. Pure, tested in src/engine.
export function prettifyFailure(status: number, detail: string): string {
  if (/content_policy_violation|no_media_generated|safety/i.test(detail)) {
    return 'The model refused this photo. Another photo of the garment may work.'
  }
  if (/balance|top_up/i.test(detail)) return 'fal.ai credit is empty. Top it up on fal.ai.'
  if (status === 401 || status === 403) return 'fal.ai refused the API key or account.'
  if (status === 429) return 'fal.ai is busy. Try again in a minute.'
  if (status >= 500) return 'fal.ai is down. Try again in a minute.'
  return `The picture could not be made (${status}).`
}
