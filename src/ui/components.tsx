import type { ReactNode } from 'react'
import type { LoadError } from '../engine/load-error'
import { DEV_WRITES_BLOCKED } from '../data/supabase'
import { useUpdateReady } from './app-update'
import { C, btnPrimary, btnSecondary } from './theme'

// Content area. Owns the space reserved for the fixed bottom nav (60px + inset).
export function Page({ children }: { children: ReactNode }) {
  return (
    <main style={{ maxWidth: 640, margin: '0 auto', padding: '16px 16px calc(84px + env(safe-area-inset-bottom))' }}>
      {children}
    </main>
  )
}

export function Center({ children }: { children: ReactNode }) {
  return (
    <div style={{ minHeight: '55dvh', display: 'grid', placeContent: 'center', justifyItems: 'center', textAlign: 'center', gap: 8, padding: 16 }}>
      {children}
    </div>
  )
}

export function Loading() {
  return (
    <Center>
      <span className="spin" role="status" aria-label="Loading" />
    </Center>
  )
}

export function Placeholder({ children }: { children: ReactNode }) {
  return (
    <Center>
      <p style={{ color: C.muted }}>{children}</p>
    </Center>
  )
}

export function ErrorNotice({ error, onRetry }: { error: LoadError; onRetry: () => void }) {
  return (
    <Center>
      <div role="alert" style={{ maxWidth: 320 }}>
        <h2 style={{ fontSize: 18, fontWeight: 600, color: C.error, marginBottom: 6 }}>{error.title}</h2>
        <p style={{ color: C.muted, overflowWrap: 'anywhere' }}>{error.message}</p>
      </div>
      <button onClick={onRetry} style={{ ...btnPrimary, marginTop: 12 }}>
        Retry
      </button>
    </Center>
  )
}

// A row to choose one filter from, scrolling sideways when it is too long.
export function Chips<T extends string>({ label, chips, value, onChange }: {
  label: string
  chips: { key: T | null; label: string; n: number }[]
  value: T | null
  onChange: (value: T | null) => void
}) {
  return (
    <div role="group" aria-label={label} className="chips" style={{ flex: 1, minWidth: 0, display: 'flex', gap: 8, overflowX: 'auto' }}>
      {chips.map(({ key, label, n }) => {
        const selected = key === value
        return (
          <button
            key={label}
            aria-pressed={selected}
            onClick={() => {
              onChange(key)
              window.scrollTo(0, 0)
            }}
            style={{
              ...btnSecondary,
              flexShrink: 0,
              padding: '0 14px',
              borderRadius: 22,
              fontSize: 15,
              fontWeight: 500,
              ...(selected && { background: C.olive, color: C.onOlive, border: `1px solid ${C.olive}` }),
            }}
          >
            {label} <span style={{ opacity: 0.7 }}>{n}</span>
          </button>
        )
      })}
    </div>
  )
}

export function UpdateNotice() {
  if (!useUpdateReady()) return null
  return (
    <button
      onClick={() => window.location.reload()}
      style={{ ...btnSecondary, width: '100%', marginBottom: 16, borderColor: C.olive }}
    >
      New version, tap to update
    </button>
  )
}

// Dev server only: says whether writes can reach the live database.
export function DevBanner() {
  if (!import.meta.env.DEV) return null
  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 20,
        padding: '2px 8px',
        fontSize: 11,
        pointerEvents: 'none',
        color: C.onOlive,
        background: DEV_WRITES_BLOCKED ? C.olive : C.error,
      }}
    >
      {DEV_WRITES_BLOCKED ? 'DEV: writes blocked' : 'DEV: writes ON, live database'}
    </div>
  )
}
