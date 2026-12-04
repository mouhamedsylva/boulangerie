import { useCallback, useEffect, useState } from 'react'
import { Croissant, Delete, Lock } from 'lucide-react'
import { hasherPin } from '../lib/store'

const TOUCHES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'effacer', '0', 'valider']

// Écran de code PIN : création au premier lancement, puis déverrouillage
export default function Verrou({ pinHash, nomBoulangerie, onDefinirPin, onDeverrouiller }) {
  const creation = !pinHash
  const [pin, setPin] = useState('')
  const [premier, setPremier] = useState(null) // création : code saisi à la 1re étape
  const [erreur, setErreur] = useState('')
  const [secousse, setSecousse] = useState(false)

  const echec = useCallback((msg) => {
    setErreur(msg)
    setPin('')
    setSecousse(true)
    setTimeout(() => setSecousse(false), 400)
  }, [])

  const valider = useCallback(async () => {
    if (pin.length < 4) return echec('Le code doit contenir 4 à 6 chiffres.')
    if (creation) {
      if (premier == null) {
        setPremier(pin)
        setPin('')
        setErreur('')
        return
      }
      if (pin !== premier) {
        setPremier(null)
        return echec('Les codes ne correspondent pas. Recommencez.')
      }
      onDefinirPin(await hasherPin(pin))
      onDeverrouiller()
    } else if ((await hasherPin(pin)) === pinHash) {
      onDeverrouiller()
    } else {
      echec('Code PIN incorrect.')
    }
  }, [pin, creation, premier, pinHash, onDefinirPin, onDeverrouiller, echec])

  const appuyer = useCallback((t) => {
    setErreur('')
    if (t === 'effacer') setPin((p) => p.slice(0, -1))
    else if (t === 'valider') valider()
    else setPin((p) => (p.length < 6 ? p + t : p))
  }, [valider])

  // Saisie au clavier physique
  useEffect(() => {
    const touche = (e) => {
      if (/^\d$/.test(e.key)) appuyer(e.key)
      else if (e.key === 'Backspace') appuyer('effacer')
      else if (e.key === 'Enter') appuyer('valider')
    }
    window.addEventListener('keydown', touche)
    return () => window.removeEventListener('keydown', touche)
  }, [appuyer])

  const consigne = creation
    ? premier == null ? 'Choisissez un code PIN de 4 à 6 chiffres' : 'Confirmez votre code PIN'
    : 'Saisissez votre code PIN'

  return (
    <div className="verrou">
      <aside className="verrou-marque">
        <div className="logo logo-grand"><Croissant size={28} /></div>
        <div>
          <h1>{nomBoulangerie}</h1>
          <p>Suivi de la production, des ventes et des stocks de pains, en temps réel.</p>
        </div>
        <ul>
          <li>Saisie journalière en quelques secondes</li>
          <li>Inventaire par jour, semaine ou mois</li>
          <li>Export PDF prêt à imprimer</li>
        </ul>
      </aside>

      <main className="verrou-panneau">
        <div className="verrou-boite">
          <span className="verrou-cadenas"><Lock size={20} /></span>
          <h2>{creation ? 'Sécurisez l’accès' : 'Accès protégé'}</h2>
          <p className="discret">{consigne}</p>

          <div className={`points-pin${secousse ? ' secousse' : ''}`} aria-live="polite" aria-label={`${pin.length} chiffres saisis`}>
            {Array.from({ length: Math.max(4, pin.length) }, (_, i) => (
              <span key={i} className={i < pin.length ? 'rempli' : ''} />
            ))}
          </div>
          <p className="message-erreur" role="alert">{erreur}</p>

          <div className="pave">
            {TOUCHES.map((t) => (
              <button
                key={t}
                type="button"
                className={`touche${t === 'valider' ? ' touche-valider' : ''}${t === 'effacer' ? ' touche-discrete' : ''}`}
                onClick={() => appuyer(t)}
                aria-label={t === 'effacer' ? 'Effacer' : t === 'valider' ? 'Valider' : t}
              >
                {t === 'effacer' ? <Delete size={20} /> : t === 'valider' ? 'OK' : t}
              </button>
            ))}
          </div>
        </div>
      </main>
    </div>
  )
}
