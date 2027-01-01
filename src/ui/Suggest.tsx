import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { garmentTitle } from '../engine/garments'
import { NO_PIECES } from '../engine/outfits'
import type { Occasion, Outfit, Pieces } from '../engine/outfits'
import { SEASONS, SEASON_LABEL, seasonOf } from '../engine/score'
import type { Season } from '../engine/score'
import { idsOf, opinionOf, remember, tookQuiz, NO_STYLE } from '../engine/style'
import type { StyleProfile } from '../engine/style'
import { startFor } from '../engine/suggest'
import type { Garment } from '../engine/types'
import { Choice, ErrorText } from './GarmentFields'
import { GarmentPicker } from './GarmentPicker'
import { Ideas } from './Ideas'
import { OccasionChoice } from './OccasionPicker'
import { OutfitBuilder } from './OutfitBuilder'
import { Rating } from './OutfitCards'
import { StyleEditor } from './StyleEditor'
import { StylistView } from './StylistView'
import type { GarmentsState } from './Wardrobe'
import { ErrorNotice, Loading } from './components'
import { C, btnSecondary, cutoutStyle } from './theme'
import type { Stylist } from './useStylist'

interface Props {
  stylist: Stylist
  garments: GarmentsState
  startWith: string | null // a garment to build outfits around, coming from its page
  onBackToGarment: (id: string) => void
  onRetryGarments: () => void
  unsaved: boolean
  onDirtyChange: (dirty: boolean) => void
  onSaved: () => void
}

type View = 'ideas' | 'stylist' | 'garment'

interface Setting {
  occasion: Occasion | null
  season: Season
}

// Three ways to an outfit: ideas for an occasion, ideas around one garment, and the
// stylist. Each remembers its own weather and occasion while the tab is open.
export function Suggest({ stylist, garments, startWith, onBackToGarment, onRetryGarments, unsaved, onDirtyChange, onSaved }: Props) {
  const list = useMemo(() => (garments.status === 'ready' ? garments.garments : []), [garments])
  const [today] = useState(() => seasonOf(new Date()))
  const [day] = useState(() => new Date().toDateString())
  const startWithGarment = (garment: Garment | undefined): Setting =>
    (garment && startFor(garment, list, today)) ?? { occasion: null, season: today }

  const [view, setView] = useState<View>(startWith ? 'garment' : 'ideas')
  const [aroundId, setAroundId] = useState(startWith)
  const [settings, setSettings] = useState<Record<View, Setting>>(() => ({
    ideas: { occasion: null, season: today },
    stylist: { occasion: null, season: today },
    garment: startWithGarment(list.find((g) => g.id === startWith)),
  }))
  const [opened, setOpened] = useState<{ outfit: Outfit; season: Season } | null>(null)
  const [editingStyle, setEditingStyle] = useState(false)
  const { profile } = stylist
  // Rating an outfit should not reshuffle the list being looked at, so the
  // suggestions follow the profile as it was when something was last chosen.
  const [followed, setFollowed] = useState<StyleProfile | null>(profile ?? null)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [opened, view, aroundId])

  if (garments.status === 'error') return <ErrorNotice error={garments.error} onRetry={onRetryGarments} />
  if (garments.status === 'loading') return <Loading />

  if (opened) {
    return (
      <OutfitBuilder
        garments={list}
        saved={null}
        start={opened.outfit}
        startSeason={opened.season}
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
          setEditingStyle(false)
        }}
        onClose={() => {
          if (!unsaved || window.confirm('Discard your answers?')) setEditingStyle(false)
        }}
      />
    )
  }

  const { occasion, season } = settings[view]
  const choose = (change: Partial<Setting>) => {
    setSettings((all) => ({ ...all, [view]: { ...all[view], ...change } }))
    setFollowed(profile ?? null)
  }
  const go = (next: View) => {
    setView(next)
    setFollowed(profile ?? null)
  }
  const open = (pieces: Pieces, at: Setting, name: string | null = null) =>
    setOpened({ outfit: { id: crypto.randomUUID(), name, occasion: at.occasion, pieces: { ...NO_PIECES, ...pieces } }, season: at.season })
  const rating = (pieces: Pieces) => {
    if (profile === undefined) return null
    const ids = idsOf(pieces)
    const opinion = profile && opinionOf(profile, ids)
    return <Rating value={opinion} onRate={(v) => void stylist.save(remember(profile ?? NO_STYLE, ids, v === opinion ? null : v))} />
  }
  const around = list.find((g) => g.id === aroundId) ?? null

  const profileProblem = stylist.profileError ? (
    <div style={{ display: 'grid', gap: 8 }}>
      <ErrorText>{stylist.profileError}</ErrorText>
      {profile === undefined && (
        <button style={btnSecondary} onClick={() => void stylist.load()}>
          Retry
        </button>
      )}
    </div>
  ) : null
  const ideas = occasion && (
    <Ideas
      garments={list}
      occasion={occasion}
      season={season}
      day={day}
      profile={followed}
      around={view === 'garment' ? around : null}
      onOpen={(pieces) => open(pieces, { occasion, season })}
      rating={rating}
    />
  )
  const weather = <Choice label="Weather" values={SEASONS} labels={SEASON_LABEL} value={season} onChange={(v) => choose({ season: v })} />

  if (view === 'stylist') {
    return (
      <div style={{ display: 'grid', gap: 16 }}>
        <BackButton onClick={() => go('ideas')} />
        {profileProblem}
        <StylistView
          stylist={stylist}
          garments={list}
          occasion={occasion}
          season={season}
          onOccasion={(v) => choose({ occasion: v })}
          onSeason={(v) => choose({ season: v })}
          onOpen={(look, search) => open(look.pieces, search, look.name)}
          rating={rating}
        />
      </div>
    )
  }

  if (view === 'garment') {
    return (
      <div style={{ display: 'grid', gap: 16 }}>
        <BackButton onClick={() => (startWith && aroundId === startWith ? onBackToGarment(startWith) : go('ideas'))} />
        {profileProblem}
        <h2 style={{ fontSize: 20, fontWeight: 600 }}>{around ? 'Outfits with this garment' : 'Choose a garment'}</h2>
        {around ? (
          <>
            <button
              onClick={() => setAroundId(null)}
              style={{ ...btnSecondary, display: 'flex', alignItems: 'center', gap: 12, padding: '8px 14px 8px 8px', background: C.surface }}
            >
              <span style={{ flexShrink: 0, width: 64, height: 72, padding: 6, borderRadius: 10, background: C.picture }}>
                {around.pictureUrl && <img src={around.pictureUrl} alt="" style={cutoutStyle} />}
              </span>
              <span style={{ flex: 1, minWidth: 0, textAlign: 'left', overflowWrap: 'anywhere' }}>{garmentTitle(around)}</span>
              <span style={{ color: C.muted, fontSize: 14, fontWeight: 400 }}>Change</span>
            </button>
            {weather}
            <OccasionChoice value={occasion} onChoose={(v) => choose({ occasion: v })}>
              {ideas}
            </OccasionChoice>
          </>
        ) : (
          <GarmentPicker
            garments={list}
            onChoose={(g) => {
              setAroundId(g.id)
              choose(startWithGarment(g))
            }}
          />
        )}
      </div>
    )
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {profileProblem}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
        <WayButton title="Stylist" text="Outfits by Claude, about 3 cents" onClick={() => go('stylist')}>
          {/* sparkle */}
          <path d="M11 4l1.8 5.2L18 11l-5.2 1.8L11 18l-1.8-5.2L4 11l5.2-1.8zM18.5 15.5v5M16 18h5" />
        </WayButton>
        <WayButton
          title="One garment"
          text="Outfits around a piece you pick"
          onClick={() => {
            setAroundId(null)
            go('garment')
          }}
        >
          {/* T-shirt */}
          <path d="M8 4L3 7l2 4 2-1v10h10V10l2 1 2-4-5-3a4 4 0 0 1-8 0z" />
        </WayButton>
      </div>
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
      {weather}
      <OccasionChoice value={occasion} onChoose={(v) => choose({ occasion: v })}>
        {ideas}
      </OccasionChoice>
    </div>
  )
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button style={{ ...btnSecondary, justifySelf: 'start' }} onClick={onClick}>
      Back
    </button>
  )
}

function WayButton({ title, text, onClick, children }: { title: string; text: string; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} style={{ ...btnSecondary, display: 'grid', gap: 8, alignContent: 'start', padding: 12, background: C.surface, textAlign: 'left' }}>
      <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={C.olive} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {children}
      </svg>
      <span>
        {title}
        <span style={{ display: 'block', color: C.muted, fontSize: 14, fontWeight: 400, lineHeight: 1.3 }}>{text}</span>
      </span>
    </button>
  )
}
