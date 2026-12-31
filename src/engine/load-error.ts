export type LoadErrorKind = 'offline' | 'unreachable' | 'other'

export interface LoadError {
  kind: LoadErrorKind
  title: string
  message: string
}

// Gateway failures: something answered, but not our backend. 520-530 are
// Cloudflare's; 540 is Supabase's "project paused".
function isGatewayStatus(status: number): boolean {
  return (status >= 502 && status <= 504) || (status >= 520 && status <= 530) || status === 540
}

// Picks which failure the user sees. `status` 0 means no response arrived: a
// paused Supabase project disappears from DNS, so the request just fails.
export function describeLoadError(error: unknown, online: boolean): LoadError {
  if (!online) {
    return { kind: 'offline', title: 'No internet', message: 'Loadout needs a connection. Reconnect, then retry.' }
  }
  const { status, message } = (error ?? {}) as { status?: unknown; message?: unknown }
  if (typeof status === 'number' && (status === 0 || isGatewayStatus(status))) {
    return {
      kind: 'unreachable',
      title: 'Backend unreachable',
      message: 'The backend may be paused. Resume it in the Supabase dashboard, then retry.',
    }
  }
  return {
    kind: 'other',
    title: 'Something went wrong',
    message: typeof message === 'string' && message ? message : String(error),
  }
}
