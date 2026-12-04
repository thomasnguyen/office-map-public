// "Upload a floor plan" (brief 20): pick a PNG, JPEG or one-page PDF, say how wide the building is, and the
// floor plan reader traces the rooms. They open in the builder as a draft over a faint copy of the picture,
// for the admin to check and fix. Nothing is saved until they press Save office.
import { useEffect, useRef, useState } from 'react'
import { LIMITS } from '../../../../shared/plan.js'
import { traceFloorPlan, traceIsPreview } from '../forge'
import type { FloorId } from '../data/office'
import { withTrace } from './model'
import { ACCEPT, readPicture, type Picture } from './picture'
import { loadDraftPlan, useBuilder } from './state'

type Step = { kind: 'pick' } | { kind: 'reading' } | { kind: 'tracing'; seconds: number } | { kind: 'error'; message: string }

export function UploadDialog() {
  const open = useBuilder((s) => s.uploading)
  const plan = useBuilder((s) => s.plan)
  const current = useBuilder((s) => s.floor)
  const setB = useBuilder((s) => s.set)
  const [file, setFile] = useState<File | null>(null)
  const [pic, setPic] = useState<Picture | null>(null)
  const [width, setWidth] = useState('')
  const [depth, setDepth] = useState('')
  const [floor, setFloor] = useState<FloorId>(current)
  const [step, setStep] = useState<Step>({ kind: 'pick' })
  const input = useRef<HTMLInputElement>(null)
  const alive = useRef(true)

  useEffect(() => {
    if (!open) return
    alive.current = true
    setFile(null)
    setPic(null)
    setWidth(String(plan.planW))
    setDepth('')
    setFloor(current)
    setStep({ kind: 'pick' })
    return () => {
      alive.current = false
    }
    // reset each time it opens, not on every edit behind it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  if (!open) return null
  const busy = step.kind === 'reading' || step.kind === 'tracing'
  const cancel = () => !busy && setB({ uploading: false })
  const floorName = plan.floors.find((f) => f.id === floor)?.name || `Floor ${floor}`
  const onFloor = plan.rooms.filter((r) => r.floor === floor).length
  const w = Number(width.replace(',', '.'))
  const d = depth.trim() ? Number(depth.replace(',', '.')) : null
  const wOk = w >= LIMITS.minSide && w <= LIMITS.maxSide
  const dOk = d === null || (d >= LIMITS.minSide && d <= LIMITS.maxSide)

  const pick = async (f: File | undefined) => {
    if (!f) return
    setFile(f)
    setPic(null)
    setStep({ kind: 'reading' })
    try {
      const p = await readPicture(f)
      if (!alive.current) return
      setPic(p)
      setStep({ kind: 'pick' })
    } catch (e) {
      setStep({ kind: 'error', message: e instanceof Error ? e.message : String(e) })
    }
  }

  const trace = async () => {
    if (!pic || !file || !wOk || !dOk) return
    setStep({ kind: 'tracing', seconds: 0 })
    try {
      const taken = plan.rooms.filter((r) => r.floor !== floor).map((r) => r.id)
      const r = await traceFloorPlan({ image: pic.dataUrl, width: pic.width, height: pic.height, planW: w, planD: d, floor, taken, name: file.name }, (seconds) => alive.current && setStep({ kind: 'tracing', seconds }))
      if (!alive.current) return
      if (r.state !== 'done') return setStep({ kind: 'error', message: r.state === 'failed' ? r.message : 'Tracing stopped. Try again.' })
      const t = r.traced
      const problem = loadDraftPlan(withTrace(plan, floor, t, file.name), {
        floor,
        underlay: { url: pic.underlay, floor, ...t.image },
        traced: { rooms: t.rooms.length, doors: t.openings.length, dropped: t.dropped, seconds: r.seconds, preview: traceIsPreview, file: file.name },
      })
      if (problem) setStep({ kind: 'error', message: `The traced rooms couldn't be opened: ${problem}` })
    } catch (e) {
      setStep({ kind: 'error', message: `The rooms couldn't be traced. ${e instanceof Error ? e.message : String(e)}` })
    }
  }

  return (
    <div className="b-scrim" onPointerDown={(e) => e.target === e.currentTarget && cancel()}>
      <div className="b-confirm b-upload" role="dialog" aria-modal="true" aria-labelledby="b-upload-title" data-testid="builder-upload" data-step={step.kind}>
        <h2 id="b-upload-title">Upload a floor plan</h2>
        <p className="b-upload-lede">Office Map traces the rooms from a drawing of one floor. You check and fix them before anything is saved.</p>

        <div className={pic ? 'b-drop has-pic' : 'b-drop'} onDragOver={(e) => e.preventDefault()} onDrop={(e) => (e.preventDefault(), !busy && void pick(e.dataTransfer.files[0]))}>
          {pic ? <img src={pic.underlay} alt={`The uploaded floor plan, ${file?.name}`} data-testid="upload-thumb" /> : <span className="b-drop-hint">{step.kind === 'reading' ? 'Opening…' : 'PNG, JPEG or a one-page PDF'}</span>}
          <div className="b-drop-file">
            {file && pic && <span className="b-drop-name">{file.name}</span>}
            <button className={pic ? 'b-quiet' : 'ghost small'} disabled={busy} onClick={() => input.current?.click()}>
              {pic ? 'Choose another file' : 'Choose a file'}
            </button>
          </div>
          <input ref={input} type="file" accept={ACCEPT} hidden data-testid="upload-file" onChange={(e) => void pick(e.target.files?.[0])} />
        </div>

        <div className="b-row b-upload-size">
          <label className="b-num">
            <span>Building width</span>
            <span className="b-unit">
              <input aria-label="Building width in metres" type="number" inputMode="decimal" step={0.5} min={LIMITS.minSide} max={LIMITS.maxSide} value={width} disabled={busy} onChange={(e) => setWidth(e.target.value)} />
              <i aria-hidden>m</i>
            </span>
          </label>
          <span className="b-times" aria-hidden>
            ×
          </span>
          <label className="b-num">
            <span>Depth</span>
            <span className="b-unit">
              <input aria-label="Building depth in metres" type="number" inputMode="decimal" step={0.5} min={LIMITS.minSide} max={LIMITS.maxSide} placeholder="auto" value={depth} disabled={busy} onChange={(e) => setDepth(e.target.value)} />
              <i aria-hidden>m</i>
            </span>
          </label>
        </div>
        <p className="b-upload-help">Outside wall to outside wall. Leave the depth empty to follow the drawing.</p>

        {plan.floors.length > 1 && (
          <label className="b-field">
            <span>This plan is</span>
            <select value={floor} disabled={busy} onChange={(e) => setFloor(Number(e.target.value) as FloorId)}>
              {plan.floors.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name || `Floor ${f.id}`}
                </option>
              ))}
            </select>
          </label>
        )}
        {onFloor > 0 && <p className="b-upload-help">The traced rooms replace the {onFloor === 1 ? 'room' : `${onFloor} rooms`} drawn on {floorName}.</p>}
        {traceIsPreview && <p className="b-upload-help is-preview">Preview: no model here. Recorded tracings of the test floor plans stand in.</p>}

        {step.kind === 'tracing' && (
          <p className="b-upload-status" role="status">
            <span className="b-spin" aria-hidden /> Tracing rooms{step.seconds ? `… ${step.seconds} s` : '…'} This usually takes 10 to 40 seconds.
          </p>
        )}
        {step.kind === 'error' && (
          <p className="b-upload-status is-error" role="alert">
            {step.message}
          </p>
        )}
        {!wOk && width.trim() !== '' && <p className="b-upload-status is-error">The width has to be {LIMITS.minSide} to {LIMITS.maxSide} metres.</p>}

        <div className="b-confirm-btns">
          <button className="ghost small" onClick={cancel} disabled={busy}>
            Cancel
          </button>
          <button className="primary small" disabled={!pic || busy || !wOk || !dOk} onClick={() => void trace()}>
            {step.kind === 'tracing' ? 'Tracing…' : 'Trace rooms'}
          </button>
        </div>
      </div>
    </div>
  )
}
