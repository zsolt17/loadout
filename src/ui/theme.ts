import type { CSSProperties } from 'react'
import type { Color } from '../engine/types'

export const C = {
  bg: '#121311',
  surface: '#1C1E1A',
  border: '#2E312A',
  text: '#E6E7E2',
  muted: '#9A9D94',
  olive: '#8A9A5B',
  onOlive: '#121311',
  error: '#D9705F',
  // Behind garment pictures: black and white pieces must both stand out.
  picture: '#5A5D55',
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

// Garment colours as shown beside their names. "other" has none of its own.
export const SWATCH: Record<Color, string> = {
  black: '#0B0B0B',
  charcoal: '#36393D',
  grey: '#7B7E82',
  light_grey: '#C3C6C9',
  white: '#FFFFFF',
  cream: '#F2EAD3',
  navy: '#1B2A49',
  blue: '#2F5DA8',
  light_blue: '#9DBBD8',
  olive: '#5B6236',
  green: '#2F6B45',
  khaki: '#B5A578',
  beige: '#D9C7A5',
  brown: '#6A4429',
  burgundy: '#6B1F2E',
  red: '#B5302C',
  other: 'transparent',
}
