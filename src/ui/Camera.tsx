import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { describeLoadError } from '../engine/load-error'
import { photoFromVideo, preparePhoto } from './photo'
import { btnPrimary, btnSecondary } from './theme'

// The camera stays black in the light app, so photos can be judged.
const ON_BLACK = { text: '#FFFFFF', muted: '#B5B8AE', error: '#FF9484' }
const button = { ...btnSecondary, color: ON_BLACK.text, border: '1px solid #6B6F64' }

interface Props {
  busy: boolean
  error: string
  onShots: (count: number) => void
  onDone: (photos: Blob[]) => void
  onCancel: () => void
}

// Full screen, one tap per garment. When the live camera is refused or missing,
// the same button opens the phone's own camera instead.
export function Camera({ busy, error, onShots, onDone, onCancel }: Props) {
  const video = useRef<HTMLVideoElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [live, setLive] = useState<'starting' | 'on' | 'off'>('starting')
  const [shots, setShots] = useState<{ blob: Blob; url: string }[]>([])
  const [problem, setProblem] = useState('')
  const [taking, setTaking] = useState(false)
  const [opening, setOpening] = useState(0) // counts up to open the camera again

  useEffect(() => {
    let stream: MediaStream | null = null
    let closed = false
    const stop = () => stream?.getTracks().forEach((track) => track.stop())
    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('No live camera')
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1440 } },
        })
        if (closed || !video.current) return stop()
        video.current.srcObject = stream
        await video.current.play()
        if (!closed) setLive('on')
      } catch {
        stop()
        if (!closed) setLive('off')
      }
    }
    void start()
    // iOS ends the camera while the app is in the background.
    const onVisible = () => {
      if (!document.hidden && stream?.getTracks().some((t) => t.readyState === 'ended')) setOpening((n) => n + 1)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      closed = true
      document.removeEventListener('visibilitychange', onVisible)
      stop()
    }
  }, [opening])

  const shotsNow = useRef(shots)
  useEffect(() => {
    shotsNow.current = shots
    onShots(shots.length)
  }, [shots, onShots])
  useEffect(() => () => shotsNow.current.forEach((s) => URL.revokeObjectURL(s.url)), [])

  async function take(source: () => Promise<Blob>) {
    setTaking(true)
    setProblem('')
    try {
      const blob = await source()
      setShots((list) => [...list, { blob, url: URL.createObjectURL(blob) }])
    } catch (ex) {
      setProblem(describeLoadError(ex, true).message)
    } finally {
      setTaking(false)
    }
  }

  function onShutter() {
    if (live === 'on' && video.current) void take(() => photoFromVideo(video.current!))
    else input.current?.click()
  }

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) void take(() => preparePhoto(file))
  }

  const last = shots[shots.length - 1]
  const message = error || problem
  return (
    <div
      role="dialog"
      aria-label="Camera"
      style={{ position: 'fixed', inset: 0, zIndex: 30, display: 'flex', flexDirection: 'column', background: '#000', padding: 'env(safe-area-inset-top) 0 env(safe-area-inset-bottom)' }}
    >
      <div style={{ flex: 1, minHeight: 0, position: 'relative', display: 'grid', placeItems: 'center' }}>
        <video ref={video} muted playsInline style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', visibility: live === 'on' ? 'visible' : 'hidden' }} />
        {live === 'starting' && <span className="spin" role="status" aria-label="Starting the camera" />}
        {live === 'off' && (
          <p style={{ padding: 24, textAlign: 'center', color: ON_BLACK.muted }}>
            The live camera is not available. The round button opens your phone's own camera, one photo at a time.
          </p>
        )}
      </div>
      <p role="status" style={{ minHeight: 44, padding: '10px 16px', textAlign: 'center', fontSize: 14, color: message ? ON_BLACK.error : ON_BLACK.text }}>
        {message || (shots.length === 0 ? 'One garment per photo' : `${shots.length} ${shots.length === 1 ? 'garment' : 'garments'}`)}
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', gap: 12, padding: '0 16px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {last ? (
            <>
              <img src={last.url} alt="Last photo" style={{ width: 44, height: 56, objectFit: 'cover', borderRadius: 6 }} />
              <button
                type="button"
                disabled={busy}
                style={{ ...button, padding: '0 10px', fontSize: 14 }}
                onClick={() => {
                  URL.revokeObjectURL(last.url)
                  setShots((list) => list.slice(0, -1))
                }}
              >
                Undo
              </button>
            </>
          ) : (
            <button type="button" style={button} onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
        <button
          type="button"
          aria-label="Take photo"
          disabled={busy || taking || live === 'starting'}
          onClick={onShutter}
          style={{ width: 72, height: 72, borderRadius: '50%', background: '#fff', border: '4px solid #000', outline: '3px solid #fff', outlineOffset: 0, cursor: 'pointer' }}
        />
        <button
          type="button"
          disabled={busy || taking || shots.length === 0}
          style={{ ...btnPrimary, justifySelf: 'end' }}
          onClick={() => onDone(shots.map((s) => s.blob))}
        >
          {busy ? 'Storing…' : 'Done'}
        </button>
      </div>
      <input ref={input} type="file" accept="image/*" capture="environment" hidden aria-label="Phone camera" onChange={onFile} />
    </div>
  )
}
