import type { CSSProperties } from 'react'

export const C = {
  bg: '#121311',
  surface: '#1C1E1A',
  border: '#2E312A',
  text: '#E6E7E2',
  muted: '#9A9D94',
  olive: '#8A9A5B',
  onOlive: '#121311',
  error: '#D9705F',
}

export const cardStyle: CSSProperties = {
  background: C.surface,
  border: `1px solid ${C.border}`,
  borderRadius: 6,
  padding: 16,
}

export const btnPrimary: CSSProperties = {
  background: C.olive,
  color: C.onOlive,
  border: 'none',
  borderRadius: 6,
  minHeight: 44,
  padding: '0 20px',
  fontSize: 16,
  fontWeight: 600,
  cursor: 'pointer',
}

export const btnSecondary: CSSProperties = {
  ...btnPrimary,
  background: 'transparent',
  color: C.text,
  border: `1px solid ${C.border}`,
}

// 16px is the smallest size iOS does not zoom into on focus.
export const inp: CSSProperties = {
  background: C.bg,
  color: C.text,
  border: `1px solid ${C.border}`,
  borderRadius: 6,
  minHeight: 44,
  padding: '0 12px',
  fontSize: 16,
  width: '100%',
}

export const lbl: CSSProperties = { display: 'block', color: C.muted, fontSize: 14, marginBottom: 6 }
