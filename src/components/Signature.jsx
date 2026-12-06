import { useEffect, useRef, useState } from 'react'
import { Eraser, ImagePlus, PenLine } from 'lucide-react'
import { redimensionnerImage } from '../lib/produits'

const L = 600
const H = 220

// Zone de signature : tracé au doigt / à la souris, ou photo d'une signature.
// valeur : dataURL de l'image (ou '') ; onChange(dataURL | '')
export default function Signature({ valeur, onChange, disabled = false }) {
  const canvas = useRef(null)
  const champ = useRef(null)
  const trace = useRef({ actif: false, x: 0, y: 0, dessine: false })
  const [mode, setMode] = useState(valeur ? 'image' : 'dessin')
  const [erreur, setErreur] = useState('')

  // Prépare la zone de dessin (fond blanc : lisible dans le PDF)
  useEffect(() => {
    if (mode !== 'dessin' || !canvas.current) return
    const ctx = canvas.current.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, L, H)
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#1c1917'
    trace.current.dessine = false
  }, [mode])

  const point = (e) => {
    const r = canvas.current.getBoundingClientRect()
    return { x: ((e.clientX - r.left) * L) / r.width, y: ((e.clientY - r.top) * H) / r.height }
  }
  function debut(e) {
    if (disabled) return
    e.preventDefault()
    canvas.current.setPointerCapture?.(e.pointerId)
    const p = point(e)
    trace.current = { ...trace.current, actif: true, ...p }
    const ctx = canvas.current.getContext('2d')
    ctx.beginPath()
    ctx.arc(p.x, p.y, 1.4, 0, Math.PI * 2)
    ctx.fillStyle = '#1c1917'
    ctx.fill()
  }
  function deplacer(e) {
    if (!trace.current.actif) return
    e.preventDefault()
    const p = point(e)
    const ctx = canvas.current.getContext('2d')
    ctx.beginPath()
    ctx.moveTo(trace.current.x, trace.current.y)
    ctx.lineTo(p.x, p.y)
    ctx.stroke()
    trace.current = { ...trace.current, ...p, dessine: true }
  }
  function fin() {
    if (!trace.current.actif) return
    trace.current.actif = false
    if (trace.current.dessine) onChange(canvas.current.toDataURL('image/png'))
  }

  function effacer() {
    onChange('')
    setErreur('')
    if (mode === 'dessin') {
      const ctx = canvas.current.getContext('2d')
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, L, H)
      trace.current.dessine = false
    } else {
      setMode('dessin')
    }
  }

  async function importer(e) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try {
      onChange(await redimensionnerImage(f, 700))
      setMode('image')
      setErreur('')
    } catch {
      setErreur('Cette image ne peut pas être lue. Choisissez une photo JPG ou PNG.')
    }
  }

  return (
    <div className={`signature${disabled ? ' signature-inactive' : ''}`}>
      {mode === 'image' && valeur ? (
        <div className="signature-zone signature-image"><img src={valeur} alt="Signature du propriétaire" /></div>
      ) : (
        <canvas
          ref={canvas}
          className="signature-zone"
          width={L}
          height={H}
          aria-label="Zone de signature : signez avec le doigt ou la souris"
          onPointerDown={debut}
          onPointerMove={deplacer}
          onPointerUp={fin}
          onPointerLeave={fin}
          onPointerCancel={fin}
        />
      )}
      <div className="signature-actions">
        <span className="discret">
          {mode === 'image' && valeur ? 'Signature enregistrée' : valeur ? 'Signé · vous pouvez effacer pour recommencer' : <><PenLine size={14} /> Signez dans le cadre</>}
        </span>
        {!disabled && (
          <>
            <button type="button" className="btn btn-secondaire btn-compact" onClick={() => champ.current?.click()}><ImagePlus size={14} /> Importer une image</button>
            <button type="button" className="btn btn-secondaire btn-compact" onClick={effacer} disabled={!valeur}><Eraser size={14} /> Effacer</button>
          </>
        )}
        <input ref={champ} type="file" accept="image/*" hidden onChange={importer} />
      </div>
      {erreur && <p className="message-erreur" role="alert">{erreur}</p>}
    </div>
  )
}
