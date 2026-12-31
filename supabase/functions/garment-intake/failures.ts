// Turns a refused AI call into a message that says what to do about it. Neither
// service has an error code for "out of credit", so that is read from the text.
export function claudeFailure(status: number | undefined, detail: string, what = 'Tagging'): string {
  if (/credit balance/i.test(detail)) return 'Anthropic API credit is empty. Top it up in the Claude Console.'
  if (status === 401 || status === 403) return 'Anthropic refused the API key.'
  if (status === 429) return 'Anthropic usage limit reached. Try again later.'
  if (status !== undefined && status >= 500) return 'Claude is overloaded or down. Try again in a minute.'
  if (status === undefined) return 'Claude did not answer. Try again.'
  return `${what} failed (${status}).`
}

export function falFailure(status: number, detail: string): string {
  if (/balance|top_up/i.test(detail)) return 'fal.ai credit is empty. Top it up on fal.ai.'
  if (status === 401 || status === 403) return 'fal.ai refused the API key or account.'
  if (status === 429) return 'fal.ai is busy. Try again in a minute.'
  if (status >= 500) return 'fal.ai is down. Try again in a minute.'
  return `Background removal failed (${status}).`
}
