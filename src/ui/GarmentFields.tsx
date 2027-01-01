import type { ReactNode } from 'react'
import {
  CATEGORIES,
  CATEGORY_LABEL,
  COLORS,
  COLOR_LABEL,
  FITS,
  FIT_LABEL,
  FORMALITIES,
  FORMALITY_LABEL,
  PATTERNS,
  PATTERN_LABEL,
  SHADES,
  SHADE_LABEL,
  SURFACES,
  SURFACE_LABEL,
  WARMTHS,
  WARMTH_LABEL,
  hasFit,
} from '../engine/garments'
import type { GarmentDraft } from '../engine/types'
import { C, SWATCH, btnSecondary, inp, lbl } from './theme'

export type SetField = <K extends keyof GarmentDraft>(key: K, value: GarmentDraft[K]) => void

// Everything that describes a garment, for adding and editing.
export function GarmentFields({ draft, set, expanded }: {
  draft: GarmentDraft
  set: SetField
  expanded?: boolean
}) {
  return (
    <>
      <Choice label="Category" values={CATEGORIES} labels={CATEGORY_LABEL} value={draft.category} onChange={(v) => set('category', v)} />
      <Choice label="Main colour" values={COLORS} labels={COLOR_LABEL} swatches={SWATCH} value={draft.colorMain} onChange={(v) => set('colorMain', v)} />
      <Choice label="Shade (tap again to clear)" values={SHADES} labels={SHADE_LABEL} value={draft.shade} onChange={(v) => set('shade', v === draft.shade ? null : v)} />
      <Choice label="Pattern" values={PATTERNS} labels={PATTERN_LABEL} value={draft.pattern} onChange={(v) => set('pattern', v)} />
      <Choice label="Formality" values={FORMALITIES} labels={FORMALITY_LABEL} value={draft.formality} onChange={(v) => set('formality', v)} />
      <Choice label="Season" values={WARMTHS} labels={WARMTH_LABEL} value={draft.warmth} onChange={(v) => set('warmth', v)} />
      <Choice label="Surface (tap again to clear)" values={SURFACES} labels={SURFACE_LABEL} value={draft.surface} onChange={(v) => set('surface', v === draft.surface ? null : v)} />
      {hasFit(draft.category) && (
        <Choice label="Fit (tap again to clear)" values={FITS} labels={FIT_LABEL} value={draft.fit} onChange={(v) => set('fit', v === draft.fit ? null : v)} />
      )}
      <Text label="Name" value={draft.name} onChange={(v) => set('name', v)} />
      <details open={expanded}>
        <summary style={{ color: C.muted, minHeight: 44, lineHeight: '44px', cursor: 'pointer' }}>More details (optional)</summary>
        <div style={{ display: 'grid', gap: 16, paddingTop: 8 }}>
          <Choice
            label="Second colour (tap again to clear)"
            values={COLORS}
            labels={COLOR_LABEL}
            swatches={SWATCH}
            value={draft.colorSecondary}
            onChange={(v) => set('colorSecondary', v === draft.colorSecondary ? null : v)}
          />
          <Text label="Type" value={draft.subcategory} onChange={(v) => set('subcategory', v)} />
          <Text label="Material" value={draft.material} onChange={(v) => set('material', v)} />
          <Text label="Brand" value={draft.brand} onChange={(v) => set('brand', v)} />
          <Text label="Size" value={draft.size} onChange={(v) => set('size', v)} />
          <Text label="Notes" value={draft.notes} onChange={(v) => set('notes', v)} />
        </div>
      </details>
    </>
  )
}

export function Choice<T extends string | number>({ label, values, labels, swatches, value, onChange }: {
  label: string
  values: readonly T[]
  labels: Record<T, string>
  swatches?: Record<T, string>
  value: T | null
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label}>
      <div style={lbl}>{label}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {values.map((v) => {
          const selected = v === value
          return (
            <button
              key={v}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(v)}
              style={{
                ...btnSecondary,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '0 14px',
                fontSize: 15,
                fontWeight: 500,
                ...(selected && { background: C.olive, color: C.onOlive, border: `1px solid ${C.olive}` }),
              }}
            >
              {swatches && (
                <span aria-hidden="true" style={{ width: 16, height: 16, borderRadius: 3, border: `1px solid ${C.muted}`, background: swatches[v] }} />
              )}
              {labels[v]}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function Text({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label>
      <span style={lbl}>{label}</span>
      <input style={inp} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" style={{ color: C.error, fontSize: 14 }}>
      {children}
    </p>
  )
}
