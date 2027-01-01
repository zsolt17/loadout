import { useState } from 'react'
import type { ReactNode } from 'react'
import { NEED_LABEL, OCCASION_LABEL, outfitKey, wearing } from '../engine/outfits'
import type { Occasion, Pieces } from '../engine/outfits'
import { SEASONS, SEASON_LABEL } from '../engine/score'
import type { Season } from '../engine/score'
import { wearableLooks } from '../engine/stylist'
import type { Look, Search } from '../engine/stylist'
import { unavailable } from '../engine/suggest'
import type { Garment } from '../engine/types'
import { FlatLay } from './FlatLay'
import { Choice, ErrorText } from './GarmentFields'
import { OccasionChoice, OccasionIcon } from './OccasionPicker'
import { LookCard } from './OutfitCards'
import { C, btnPrimary, btnSecondary, cardStyle } from './theme'
import type { Stylist } from './useStylist'

interface Props {
  stylist: Stylist
  garments: Garment[]
  occasion: Occasion | null
  season: Season
  onOccasion: (occasion: Occasion) => void
  onSeason: (season: Season) => void
  onOpen: (look: Look, search: Search) => void
  rating: (pieces: Pieces) => ReactNode
}

// Asking the stylist, and the answers so far.
export function StylistView({ stylist, garments, occasion, season, onOccasion, onSeason, onOpen, rating }: Props) {
  const [starting, setStarting] = useState(false)
  const missing = unavailable(garments)
  // Without the ones whose garments are gone.
  const searches = stylist.searches.map((s) => ({ ...s, looks: wearableLooks(s.looks, garments) })).filter((s) => s.looks.length > 0)
  // The saved searches come first, so a new one starts behind a button once there are any.
  const asksNew = starting || searches.length === 0 || stylist.asking === 'new' || stylist.askError?.about === 'new'

  function onAsk() {
    if (!occasion) return
    setStarting(false)
    void stylist.ask(garments, occasion, season)
  }

  return (
    <>
      <div>
        <h2 style={{ fontSize: 20, fontWeight: 600 }}>Stylist</h2>
        <p style={{ color: C.muted, fontSize: 14, marginTop: 4 }}>Claude looks at your garments and puts three outfits together. About 3 cents each time.</p>
      </div>
      {asksNew ? (
        <>
          <Choice label="Weather" values={SEASONS} labels={SEASON_LABEL} value={season} onChange={onSeason} />
          <OccasionChoice value={occasion} onChoose={onOccasion}>
            {stylist.asking === 'new' ? (
              <Waiting />
            ) : missing.length > 0 ? (
              <p style={{ color: C.muted }}>Nothing in your wardrobe for: {missing.map((need) => NEED_LABEL[need]).join(', ')}</p>
            ) : (
              <>
                {stylist.askError?.about === 'new' && <ErrorText>{stylist.askError.message}</ErrorText>}
                <button style={btnPrimary} disabled={stylist.asking !== null} onClick={onAsk}>
                  Ask the stylist
                </button>
              </>
            )}
          </OccasionChoice>
        </>
      ) : (
        <button style={btnPrimary} disabled={stylist.asking !== null} onClick={() => setStarting(true)}>
          New search
        </button>
      )}
      {searches.length > 0 && (
        <section aria-label="Your searches" style={{ display: 'grid', gap: 12, marginTop: 8 }}>
          <h2 style={{ fontSize: 18, fontWeight: 600 }}>Your searches</h2>
          {searches.map((search) => (
            <SearchCard key={search.id} search={search} stylist={stylist} garments={garments} onOpen={(look) => onOpen(look, search)} rating={rating} />
          ))}
        </section>
      )}
    </>
  )
}

function Waiting() {
  return (
    <p role="status" style={{ display: 'flex', alignItems: 'center', gap: 12, color: C.muted }}>
      <span className="spin" aria-hidden="true" style={{ flexShrink: 0 }} />
      Looking through your wardrobe. This can take a minute.
    </p>
  )
}

const shortDate = (at: number) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

// One search: a line with small pictures, and its outfits once opened.
function SearchCard({ search, stylist, garments, onOpen, rating }: {
  search: Search
  stylist: Stylist
  garments: Garment[]
  onOpen: (look: Look) => void
  rating: Props['rating']
}) {
  const open = stylist.openSearch === search.id
  const title = OCCASION_LABEL[search.occasion]
  const waiting = stylist.asking === search.id

  function onAgain() {
    if (!window.confirm('Replace these outfits with three new ones? This costs about 3 cents. Outfits you saved stay.')) return
    void stylist.ask(garments, search.occasion, search.season, search)
  }

  function onRemove() {
    if (window.confirm(`Remove this search for "${title}"? Your garments and saved outfits stay.`)) stylist.remove(search.id)
  }

  return (
    <div style={{ ...cardStyle, padding: 10, display: 'grid', gap: 14, minWidth: 0 }}>
      <button
        aria-expanded={open}
        onClick={() => stylist.setOpenSearch(open ? null : search.id)}
        style={{ display: 'grid', gap: 10, width: '100%', background: 'transparent', border: 'none', color: C.text, textAlign: 'left', cursor: 'pointer' }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <OccasionIcon occasion={search.occasion} active={open} />
          <span style={{ flex: 1, minWidth: 0, fontSize: 16, fontWeight: 600 }}>
            {title}
            <span style={{ display: 'block', color: C.muted, fontSize: 14, fontWeight: 400 }}>
              {[SEASON_LABEL[search.season], search.at && shortDate(search.at)].filter(Boolean).join(' · ')}
            </span>
          </span>
          <span style={{ color: C.muted, fontSize: 14 }}>{open ? 'Close' : 'Open'}</span>
        </span>
        {!open && (
          <span aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
            {search.looks.slice(0, 3).map((look) => (
              <span key={outfitKey(look.pieces)} style={{ display: 'block', aspectRatio: '4 / 5' }}>
                <FlatLay worn={wearing(look.pieces, garments)} />
              </span>
            ))}
          </span>
        )}
      </button>
      {open && (
        <>
          <ul style={{ listStyle: 'none', display: 'grid', gap: 20 }}>
            {search.looks.map((look) => (
              <LookCard
                key={outfitKey(look.pieces)}
                look={look}
                worn={wearing(look.pieces, garments)}
                onOpen={() => onOpen(look)}
                onRemove={() => {
                  if (window.confirm(`Remove "${look.name}"? Your garments and saved outfits stay.`)) stylist.remove(search.id, look)
                }}
                rating={rating(look.pieces)}
              />
            ))}
          </ul>
          {stylist.askError?.about === search.id && <ErrorText>{stylist.askError.message}</ErrorText>}
          {waiting ? (
            <Waiting />
          ) : (
            <div style={{ display: 'flex', gap: 8 }}>
              <button disabled={stylist.asking !== null} onClick={onAgain} style={{ ...btnSecondary, flex: 1, padding: '0 10px' }}>
                Regenerate
              </button>
              <button onClick={onRemove} style={{ ...btnSecondary, flex: 1, padding: '0 10px', color: C.error }}>
                Remove search
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
