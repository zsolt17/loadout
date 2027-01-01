import { useEffect, useMemo, useState } from 'react'
import { FITS, FIT_LABEL } from '../engine/garments'
import { OCCASION_RULES } from '../engine/occasions'
import { wearing } from '../engine/outfits'
import type { Pieces } from '../engine/outfits'
import { seasonOf } from '../engine/score'
import {
  BOLDNESS,
  BOLDNESS_LABEL,
  MAX_NOTES,
  NO_STYLE,
  QUIZ_LENGTH,
  STYLES,
  STYLE_LABEL,
  answerPair,
  quizPair,
  tookQuiz,
} from '../engine/style'
import type { Style, StyleProfile } from '../engine/style'
import type { Garment } from '../engine/types'
import { FlatLay } from './FlatLay'
import { Choice, ErrorText } from './GarmentFields'
import { C, btnPrimary, btnSecondary, inp, lbl } from './theme'

interface Props {
  garments: Garment[]
  profile: StyleProfile | null
  error: string
  onSave: (profile: StyleProfile) => Promise<boolean>
  onDirtyChange: (dirty: boolean) => void
  onDone: (profile: StyleProfile) => void
  onClose: () => void
}

// The style quiz: outfits to choose between, then a few questions. Once taken, it
// opens at the questions, to change them.
export function StyleEditor({ garments, profile, error, onSave, onDirtyChange, onDone, onClose }: Props) {
  const [draft, setDraft] = useState(profile ?? NO_STYLE)
  const [round, setRound] = useState(tookQuiz(profile) ? QUIZ_LENGTH : 0)
  const [seed, setSeed] = useState(() => crypto.randomUUID())
  const [busy, setBusy] = useState(false)
  const dirty = draft !== (profile ?? NO_STYLE)

  useEffect(() => {
    onDirtyChange(dirty)
    return () => onDirtyChange(false)
  }, [dirty, onDirtyChange])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [round])

  // The next round that has two outfits to compare.
  const next = useMemo(() => {
    for (let r = round; r < QUIZ_LENGTH; r++) {
      const pair = quizPair(garments, r, seasonOf(new Date()), seed)
      if (pair) return { ...pair, round: r }
    }
    return null
  }, [garments, round, seed])

  if (next) {
    const answer = (chosen: Pieces | null) => {
      setDraft((d) => answerPair(d, next.outfits, chosen))
      setRound(next.round + 1)
    }
    return (
      <section style={{ display: 'grid', gap: 16 }}>
        <Top title="Which would you wear?" onClose={onClose} />
        <p style={{ color: C.muted }}>
          {next.round + 1} of {QUIZ_LENGTH}, for {OCCASION_RULES[next.occasion].phrase}
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          {next.outfits.map((pieces, i) => (
            <button
              key={`${next.round} ${i}`}
              aria-label={i === 0 ? 'The left outfit' : 'The right outfit'}
              onClick={() => answer(pieces)}
              style={{ aspectRatio: '3 / 5', padding: 0, border: `1px solid ${C.border}`, borderRadius: 12, background: C.picture, color: C.text, cursor: 'pointer' }}
            >
              <FlatLay worn={wearing(pieces, garments)} />
            </button>
          ))}
        </div>
        <button style={btnSecondary} onClick={() => answer(null)}>
          Neither
        </button>
      </section>
    )
  }

  const toggle = (style: Style) =>
    setDraft((d) => ({ ...d, styles: d.styles.includes(style) ? d.styles.filter((s) => s !== style) : [...d.styles, style] }))

  async function onSubmit() {
    setBusy(true)
    const saved = await onSave(draft)
    setBusy(false)
    if (saved) onDone(draft)
  }

  return (
    <section style={{ display: 'grid', gap: 20 }}>
      <Top title="Your style" onClose={onClose} />
      <div role="group" aria-label="Styles you like">
        <div style={lbl}>Styles you like (any number)</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {STYLES.map((s) => {
            const selected = draft.styles.includes(s)
            return (
              <button
                key={s}
                aria-pressed={selected}
                onClick={() => toggle(s)}
                style={{ ...btnSecondary, padding: '0 14px', fontSize: 15, fontWeight: 500, ...(selected && { background: C.olive, color: C.onOlive, border: `1px solid ${C.olive}` }) }}
              >
                {STYLE_LABEL[s]}
              </button>
            )
          })}
        </div>
      </div>
      <Choice label="How your clothes should fit" values={FITS} labels={FIT_LABEL} value={draft.fit} onChange={(fit) => setDraft((d) => ({ ...d, fit }))} />
      <Choice label="Colour" values={BOLDNESS} labels={BOLDNESS_LABEL} value={draft.boldness} onChange={(boldness) => setDraft((d) => ({ ...d, boldness }))} />
      <label>
        <span style={lbl}>Anything you love or never wear</span>
        <textarea
          rows={3}
          maxLength={MAX_NOTES}
          placeholder="For example: never tuck my shirts, love boots"
          value={draft.notes}
          onChange={(e) => {
            const notes = e.target.value
            setDraft((d) => ({ ...d, notes }))
          }}
          style={{ ...inp, padding: 12, resize: 'vertical', fontFamily: 'inherit' }}
        />
      </label>
      {draft.liked.length + draft.disliked.length > 0 && (
        <p style={{ color: C.muted, fontSize: 14 }}>
          Also learned from outfits: {draft.liked.length} liked, {draft.disliked.length} not for you.
        </p>
      )}
      {error && <ErrorText>{error}</ErrorText>}
      <button style={btnPrimary} disabled={busy || (profile !== null && !dirty)} onClick={() => void onSubmit()}>
        {busy ? 'Saving…' : 'Save my style'}
      </button>
      {tookQuiz(profile) && (
        <button
          style={btnSecondary}
          disabled={busy}
          onClick={() => {
            if (!window.confirm('Start over? This replaces your answers and the outfits you rated, once you save.')) return
            setDraft({ ...NO_STYLE })
            setSeed(crypto.randomUUID())
            setRound(0)
          }}
        >
          Start the quiz over
        </button>
      )}
    </section>
  )
}

function Top({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <button style={btnSecondary} onClick={onClose}>
        Back
      </button>
      <h2 style={{ fontSize: 18, fontWeight: 600 }}>{title}</h2>
    </div>
  )
}
