import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL: string | undefined = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY: string | undefined = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error('Missing Supabase config: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local')
}

const TIMEOUT_MS = 12_000

// Photo uploads and AI calls legitimately take longer than ordinary requests.
function timeoutFor(input: RequestInfo | URL): number {
  const url = input instanceof Request ? input.url : String(input)
  if (url.includes('/functions/v1/')) return 90_000
  if (url.includes('/storage/v1/')) return 60_000
  return TIMEOUT_MS
}

// Shared client. Only this module and repository.ts may touch Supabase.
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    // localStorage is shared with the strength app on the same origin.
    storageKey: 'loadout-auth',
  },
  global: {
    // Fail instead of hanging when the backend never answers.
    fetch: (input, init) => fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(timeoutFor(input)) }),
  },
})

// ---- dev write-guard -------------------------------------------------------
// .env.local points the dev server at the live project, so writes are blocked
// there unless VITE_ALLOW_DEV_WRITES=true. Never active in a production build.
// Every repository write must call assertWritable() first.
export const DEV_WRITES_BLOCKED = import.meta.env.DEV && import.meta.env.VITE_ALLOW_DEV_WRITES !== 'true'

export function assertWritable(): void {
  if (DEV_WRITES_BLOCKED) {
    throw new Error(
      'Dev write-guard: writes to the live database are blocked. Set VITE_ALLOW_DEV_WRITES=true in .env.local to allow them.'
    )
  }
}

// ---- auth ------------------------------------------------------------------
export interface SessionUser {
  id: string
  email: string
}

const toSessionUser = (user: { id: string; email?: string }): SessionUser => ({ id: user.id, email: user.email ?? '' })

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

// The stored session's user, or null when signed out. Throws when the session
// could not be checked, so a sleeping backend is not mistaken for signed out.
export async function getSessionUser(): Promise<SessionUser | null> {
  // supabase-js retries an expired token's refresh for up to 30s; don't wait that long.
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error('Session check timed out'), { status: 0 })), TIMEOUT_MS)
  })
  try {
    const { data, error } = await Promise.race([supabase.auth.getSession(), timeout])
    if (error) {
      // 4xx: the server rejected the stored session, so sign in again.
      if (error.status && error.status >= 400 && error.status < 500) return null
      throw error
    }
    return data.session ? toSessionUser(data.session.user) : null
  } finally {
    clearTimeout(timer)
  }
}

// Reports later sign-ins and sign-outs; returns the unsubscribe function. The
// initial event is skipped: it reports null for a failed check too, and
// getSessionUser() tells the two apart.
export function onAuthChange(cb: (user: SessionUser | null) => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    if (event !== 'INITIAL_SESSION') cb(session ? toSessionUser(session.user) : null)
  })
  return () => data.subscription.unsubscribe()
}
