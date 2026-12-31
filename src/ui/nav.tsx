import type { CSSProperties, ReactNode } from 'react'
import { C } from './theme'

export type Tab = 'wardrobe' | 'outfits' | 'suggest'
export type View = Tab | 'settings' | 'add' | 'garment'

const ICONS: Record<Tab | 'settings', ReactNode> = {
  // clothes hanger
  wardrobe: <path d="M9.5 6.5a2.5 2.5 0 1 1 2.5 2.5v2L3 17.5V19h18v-1.5L12 11" />,
  // stacked layers
  outfits: (
    <>
      <path d="M12 3 3 8l9 5 9-5z" />
      <path d="M3 12.5l9 5 9-5" />
      <path d="M3 17l9 5 9-5" />
    </>
  ),
  // check in a circle
  suggest: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12.5l3 3 5-6" />
    </>
  ),
  // gear
  settings: (
    <>
      <circle cx="12" cy="12" r="6.5" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22M4.9 4.9l2.5 2.5M16.6 16.6l2.5 2.5M4.9 19.1l2.5-2.5M16.6 7.4l2.5-2.5" />
    </>
  ),
}

function Icon({ name }: { name: Tab | 'settings' }) {
  return (
    <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  )
}

const TABS: { key: Tab; label: string }[] = [
  { key: 'wardrobe', label: 'Wardrobe' },
  { key: 'outfits', label: 'Outfits' },
  { key: 'suggest', label: 'Suggest' },
]

export const VIEW_TITLE: Record<View, string> = {
  wardrobe: 'Wardrobe',
  outfits: 'Outfits',
  suggest: 'Suggest',
  settings: 'Settings',
  add: 'Add garment',
  garment: 'Garment',
}

const plainButton: CSSProperties = { background: 'transparent', border: 'none', cursor: 'pointer' }

export function TopBar({ view, setView }: { view: View; setView: (v: View) => void }) {
  const active = view === 'settings'
  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 10,
        background: C.bg,
        borderBottom: `1px solid ${C.border}`,
        padding: 'env(safe-area-inset-top) 8px 0 16px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 52 }}>
        <h1 style={{ fontSize: 20, fontWeight: 600 }}>{VIEW_TITLE[view]}</h1>
        <button
          onClick={() => setView('settings')}
          aria-label="Settings"
          aria-current={active ? 'page' : undefined}
          style={{ ...plainButton, display: 'grid', placeItems: 'center', width: 44, height: 44, color: active ? C.olive : C.muted }}
        >
          <Icon name="settings" />
        </button>
      </div>
    </header>
  )
}

export function BottomNav({ view, setView }: { view: View; setView: (v: View) => void }) {
  return (
    <nav
      aria-label="Primary"
      style={{
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 10,
        display: 'flex',
        background: C.bg,
        borderTop: `1px solid ${C.border}`,
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {TABS.map(({ key, label }) => {
        const active = view === key || (key === 'wardrobe' && (view === 'add' || view === 'garment'))
        return (
          <button
            key={key}
            onClick={() => setView(key)}
            aria-current={active ? 'page' : undefined}
            style={{
              ...plainButton,
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              height: 60,
              fontSize: 12,
              fontWeight: 500,
              color: active ? C.olive : C.muted,
            }}
          >
            <span style={{ display: 'grid', padding: '3px 18px', borderRadius: 12, background: active ? C.soft : 'transparent' }}>
              <Icon name={key} />
            </span>
            {label}
          </button>
        )
      })}
    </nav>
  )
}
