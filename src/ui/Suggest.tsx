import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { garmentTitle } from '../engine/garments'
import { OCCASION_RULES } from '../engine/occasions'
import { NO_PIECES, OCCASION_LABEL, SLOTS, NEED_LABEL, outfitKey, wearing } from '../engine/outfits'
import type { Occasion, Outfit, Pieces } from '../engine/outfits'
import { SEASONS, SEASON_LABEL, seasonOf } from '../engine/score'
import { idsOf, opinionOf, remember, tasteFrom, tookQuiz, NO_STYLE } from '../engine/style'
import type { StyleProfile } from '../engine/style'
import { wearableLooks } from '../engine/stylist'
import type { Look } from '../engine/stylist'
import { GOOD_SCORE, suggestOutfits, unavailable } from '../engine/suggest'
import type { Suggestion } from '../engine/suggest'
import { FlatLay } from './FlatLay'
import { Choice, ErrorText } from './GarmentFields'
import { OccasionIcon, OccasionPicker } from './OccasionPicker'
import { OutfitBuilder } from './OutfitBuilder'
import { StyleEditor } from './StyleEditor'
import type { GarmentsState } from './Wardrobe'
import { ErrorNotice, Loading, Placeholder } from './components'
import { C, btnPrimary, btnSecondary, cardStyle } from './theme'
import { lookKey } from './useStylist'
import type { Stylist } from './useStylist'

const PER_ROUND = 3

interface Props {
  stylist: Stylist
  garments: GarmentsState
  onRetryGarments: () => void
  unsaved: boolean
  onDirtyChange: (dirty: boolean) => void
  onSaved: () => void
}

export function Suggest({ stylist, garments, onRetryGarments, unsaved, onDirtyChange, onSaved }: Props) {
  const [occasion, setOccasion] = useState<Occasion | null>(null)
  const [choosing, setChoosing] = useState(false)
  const [season, setSeason] = useState(() => seasonOf(new Date()))
  const [day] = useState(() => new Date().toDateString())
  const [round, setRound] = useState(0)
  const [opened, setOpened] = useState<Outfit | null>(null)
  const [editingStyle, setEditingStyle] = useState(false)
  const { profile } = stylist
  // Rating an outfit should not reshuffle the list being looked at, so the
  // suggestions follow the profile as it was when the occasion was chosen.
  const [followed, setFollowed] = useState<StyleProfile | null>(profile ?? null)

  const list = useMemo(() => (garments.status === 'ready' ? garments.garments : []), [garments])
  // One more than shown, to know whether another round has anything to offer.
  const found = useMemo(
    () => (occasion ? suggestOutfits(list, occasion, season, day, (round + 1) * PER_ROUND + 1, tasteFrom(followed, list)) : []),
    [list, occasion, season, day, round, followed]
  )

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [opened, round])

  if (garments.status === 'error') return <ErrorNotice error={garments.error} onRetry={onRetryGarments} />
  if (garments.status === 'loading') return <Loading />

  if (opened) {
    return (
      <OutfitBuilder
        garments={list}
        saved={null}
        start={opened}
        startSeason={season}
        onDirtyChange={onDirtyChange}
        onSaved={onSaved}
        onDeleted={() => setOpened(null)}
        onClose={() => {
          if (!unsaved || window.confirm('Discard your changes?')) setOpened(null)
        }}
      />
    )
  }

  if (editingStyle && profile !== undefined) {
    return (
      <StyleEditor
        garments={list}
        profile={profile}
        error={stylist.profileError}
        onSave={stylist.save}
        onDirtyChange={onDirtyChange}
        onDone={(saved) => {
          setFollowed(saved)
          setRound(0)
          setEditingStyle(false)
        }}
        onClose={() => {
          if (!unsaved || window.confirm('Discard your answers?')) setEditingStyle(false)
        }}
      />
    )
  }

  const open = (pieces: Pieces, name: string | null = null) =>
    setOpened({ id: crypto.randomUUID(), name, occasion, pieces: { ...NO_PIECES, ...pieces } })
  const rating = (pieces: Pieces) => {
    if (profile === undefined) return null
    const ids = idsOf(pieces)
    const opinion = profile && opinionOf(profile, ids)
    return <Rating value={opinion} onRate={(v) => void stylist.save(remember(profile ?? NO_STYLE, ids, v === opinion ? null : v))} />
  }
  const key = occasion && lookKey(occasion, season)
  const looks = wearableLooks((key && stylist.looks[key]) || [], list)

  const missing = unavailable(list)
  const shown = found.slice(round * PER_ROUND, (round + 1) * PER_ROUND)
  // Said once above the list when none of them has it, such as a suit.
  const wants = occasion && OCCASION_RULES[occasion].wants
  const unmet = wants && !shown.some((s) => wants.met(wearing(s.pieces, list))) ? wants.text : null
  const hasMore = found.length > (round + 1) * PER_ROUND

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {stylist.profileError ? (
        <div style={{ display: 'grid', gap: 8 }}>
          <ErrorText>{stylist.profileError}</ErrorText>
          {profile === undefined && (
            <button style={btnSecondary} onClick={() => void stylist.load()}>
              Retry
            </button>
          )}
        </div>
      ) : null}
      {profile !== undefined && (
        <button
          onClick={() => setEditingStyle(true)}
          style={{ ...btnSecondary, ...(tookQuiz(profile) ? {} : { border: `1px solid ${C.olive}` }), padding: '10px 14px', background: C.surface, textAlign: 'left' }}
        >
          {tookQuiz(profile) ? 'Your style' : 'Take the style quiz'}
          <span style={{ display: 'block', color: C.muted, fontSize: 14, fontWeight: 400 }}>
            {tookQuiz(profile) ? 'Look at it or change it' : 'Two minutes, and suggestions follow your taste'}
          </span>
        </button>
      )}
      {occasion === null || choosing ? (
        <>
          <h2 style={{ fontSize: 18, fontWeight: 600 }}>What's it for?</h2>
          <OccasionPicker
            value={occasion}
            onChoose={(v) => {
              setOccasion(v)
              setFollowed(profile ?? null)
              setRound(0)
              setChoosing(false)
              window.scrollTo(0, 0)
            }}
          />
        </>
      ) : (
        <>
          <button
            onClick={() => setChoosing(true)}
            style={{ ...btnSecondary, display: 'flex', alignItems: 'center', gap: 12, minHeight: 60, padding: '8px 14px 8px 10px', background: C.surface }}
          >
            <OccasionIcon occasion={occasion} active />
            <span style={{ flex: 1, textAlign: 'left' }}>{OCCASION_LABEL[occasion]}</span>
            <span style={{ color: C.muted, fontSize: 14, fontWeight: 400 }}>Change</span>
          </button>
          {!OCCASION_RULES[occasion].season && (
            <Choice
              label="Weather"
              values={SEASONS}
              labels={SEASON_LABEL}
              value={season}
              onChange={(v) => {
                setSeason(v)
                setFollowed(profile ?? null)
                setRound(0)
              }}
            />
          )}
        </>
      )}
      {occasion === null || choosing ? null : missing.length > 0 ? (
        <Placeholder>Nothing in your wardrobe for: {missing.map((need) => NEED_LABEL[need]).join(', ')}</Placeholder>
      ) : (
        <>
          <section aria-label="Stylist" style={{ display: 'grid', gap: 14 }}>
            <div style={{ ...cardStyle, display: 'grid', gap: 10 }}>
              <h2 style={{ fontSize: 18, fontWeight: 600 }}>Stylist</h2>
              {stylist.asking === key ? (
                <p role="status" style={{ display: 'flex', alignItems: 'center', gap: 12, color: C.muted }}>
                  <span className="spin" aria-hidden="true" style={{ flexShrink: 0 }} />
                  Looking through your wardrobe. This can take a minute.
                </p>
              ) : (
                <>
                  <p style={{ color: C.muted, fontSize: 14 }}>
                    Claude looks at your garments and puts three outfits together. About 3 cents each time.
                  </p>
                  {stylist.askError?.key === key && <ErrorText>{stylist.askError.message}</ErrorText>}
                  <button style={btnPrimary} disabled={stylist.asking !== null} onClick={() => void stylist.ask(list, occasion, season)}>
                    {looks.length > 0 ? 'Ask for three more' : 'Ask the stylist'}
                  </button>
                </>
              )}
            </div>
            {looks.length > 0 && (
              <ul style={{ listStyle: 'none', display: 'grid', gap: 20 }}>
                {looks.map((look) => (
                  <LookCard
                    key={outfitKey(look.pieces)}
                    look={look}
                    worn={wearing(look.pieces, list)}
                    onOpen={() => open(look.pieces, look.name)}
                    onRemove={() => {
                      if (window.confirm(`Remove "${look.name}"? Your garments and saved outfits stay.`)) stylist.remove(key!, look)
                    }}
                    rating={rating(look.pieces)}
                  />
                ))}
              </ul>
            )}
          </section>
          <h2 style={{ fontSize: 18, fontWeight: 600, marginTop: 8 }}>Quick suggestions</h2>
          {shown.length === 0 && <p style={{ color: C.muted }}>No pieces make an outfit that scores {GOOD_SCORE} or more here.</p>}
          {unmet && shown.length > 0 && <p style={{ color: C.muted, fontSize: 14 }}>{unmet}. These are the closest you have.</p>}
          <ul style={{ listStyle: 'none', display: 'grid', gap: 14 }}>
            {shown.map((s) => (
              <SuggestionCard
                key={outfitKey(s.pieces)}
                suggestion={s}
                worn={wearing(s.pieces, list)}
                onOpen={() => open(s.pieces)}
                rating={rating(s.pieces)}
              />
            ))}
          </ul>
          {!hasMore && shown.length > 0 && shown.length < PER_ROUND && (
            <p style={{ color: C.muted, fontSize: 14 }}>
              No other clearly different outfits for this. More pieces for {OCCASION_RULES[occasion].phrase} would give more.
            </p>
          )}
          {(hasMore || round > 0) && (
            <button style={btnSecondary} onClick={() => setRound(hasMore ? round + 1 : 0)}>
              {hasMore ? 'Show three more' : 'Back to the first three'}
            </button>
          )}
        </>
      )}
    </div>
  )
}

function Rating({ value, onRate }: { value: 'liked' | 'disliked' | null; onRate: (value: 'liked' | 'disliked') => void }) {
  return (
    <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
      {(['liked', 'disliked'] as const).map((v) => (
        <button
          key={v}
          aria-pressed={value === v}
          onClick={() => onRate(v)}
          style={{ ...btnSecondary, flex: 1, padding: '0 10px', fontSize: 14, fontWeight: 500, ...(value === v && { background: C.soft, border: `1px solid ${C.olive}` }) }}
        >
          {v === 'liked' ? 'More like this' : 'Not for me'}
        </button>
      ))}
    </div>
  )
}

function LookCard({ look, worn, onOpen, onRemove, rating }: { look: Look; worn: ReturnType<typeof wearing>; onOpen: () => void; onRemove: () => void; rating: ReactNode }) {
  return (
    <li>
      <button
        onClick={onOpen}
        style={{ display: 'block', width: '100%', background: 'transparent', border: 'none', color: C.text, textAlign: 'left', cursor: 'pointer', overflowWrap: 'anywhere' }}
      >
        <div style={{ aspectRatio: '1 / 1', marginBottom: 10 }}>
          <FlatLay worn={worn} />
        </div>
        <span style={{ display: 'block', fontSize: 17, fontWeight: 600 }}>{look.name}</span>
        <span style={{ display: 'block', fontSize: 15, marginTop: 4 }}>{look.why}</span>
        <span style={{ display: 'block', fontSize: 15, marginTop: 6, color: C.muted }}>How to wear it: {look.tip}</span>
      </button>
      {rating}
      <button onClick={onRemove} style={{ ...btnSecondary, width: '100%', marginTop: 8, fontSize: 14, fontWeight: 500, color: C.muted }}>
        Remove
      </button>
    </li>
  )
}

function SuggestionCard({ suggestion, worn, onOpen, rating }: {
  suggestion: Suggestion
  worn: ReturnType<typeof wearing>
  onOpen: () => void
  rating: ReactNode
}) {
  return (
    <li>
      <button
        onClick={onOpen}
        style={{ display: 'flex', gap: 14, width: '100%', background: 'transparent', border: 'none', color: C.text, textAlign: 'left', cursor: 'pointer' }}
      >
        <div style={{ flex: '0 0 48%', aspectRatio: '4 / 5' }}>
          <FlatLay worn={worn} />
        </div>
        <div style={{ minWidth: 0, display: 'grid', gap: 4, alignContent: 'start', overflowWrap: 'anywhere' }}>
          <span style={{ fontSize: 17, fontWeight: 600 }}>{suggestion.total} / 10</span>
          {SLOTS.map((slot) => {
            const garment = worn[slot]
            return garment && <span key={slot} style={{ fontSize: 14, color: C.muted }}>{garmentTitle(garment)}</span>
          })}
        </div>
      </button>
      {rating}
    </li>
  )
}
