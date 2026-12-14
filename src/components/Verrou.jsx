import { useCallback, useEffect, useState } from 'react'
import { CloudOff, Delete, Lock } from 'lucide-react'
import { ErreurReseau, auth } from '../lib/api'
import { enregistrerJeton, memoriserPinLocal, pinLocalDisponible, verifierPinLocal } from '../lib/auth'

const TOUCHES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'effacer', '0', 'valider']

// Nom de la boulangerie en lignes courtes, comme sur une enseigne :
// « MALAFI & ABY » → « MALAFI » / « & ABY ». « & » et « et » restent avec le mot suivant.
function lignesEnseigne(nom) {
  const mots = nom.trim().replace(/\s+/g, ' ').replace(/(^| )(&|et|de|du|des|la|le|les) /gi, '$1$2\u00a0').split(' ')
  const max = Math.max(8, ...mots.map((m) => m.length))
  const lignes = []
  for (const m of mots) {
    const derniere = lignes.at(-1)
    if (derniere && derniere.length + 1 + m.length <= max) lignes[lignes.length - 1] = `${derniere} ${m}`
    else lignes.push(m)
  }
  return lignes
}

// Écran de code PIN, vérifié par le serveur : création du premier code, puis connexion.
// Serveur injoignable : déverrouillage sur cet appareil (si une connexion y a déjà réussi) ;
// les modifications attendent alors la prochaine connexion pour être envoyées.
// onDeverrouiller(enLigne) : enLigne = un jeton du serveur a été obtenu
export default function Verrou({ nomBoulangerie, onDeverrouiller }) {
  const [etat, setEtat] = useState('chargement') // 'chargement' | 'creation' | 'connexion' | 'hors-ligne'
  const creation = etat === 'creation'
  const [pin, setPin] = useState('')
  const [premier, setPremier] = useState(null) // création : code saisi à la 1re étape
  const [erreur, setErreur] = useState('')
  const [secousse, setSecousse] = useState(false)
  const [occupe, setOccupe] = useState(false)
  // Hébergement gratuit : le serveur s'endort et met jusqu'à une minute à se réveiller
  const [lent, setLent] = useState(false)
  const attente = etat === 'chargement' || occupe
  useEffect(() => {
    if (!attente) return
    const t = setTimeout(() => setLent(true), 4000)
    return () => { clearTimeout(t); setLent(false) }
  }, [attente])

  // Le serveur a-t-il déjà un code PIN ?
  useEffect(() => {
    let actif = true
    auth.etat()
      .then((r) => actif && setEtat(r.pinDefini ? 'connexion' : 'creation'))
      .catch(() => actif && setEtat('hors-ligne'))
    return () => { actif = false }
  }, [])

  const echec = useCallback((msg) => {
    setErreur(msg)
    setPin('')
    setSecousse(true)
    setTimeout(() => setSecousse(false), 400)
  }, [])

  const valider = useCallback(async () => {
    // Pendant le réveil du serveur, le code est envoyé quand même (il attend la réponse)
    if (occupe) return
    if (pin.length < 4) return echec('Le code doit contenir 4 à 6 chiffres.')
    if (creation && premier == null) {
      setPremier(pin)
      setPin('')
      setErreur('')
      return
    }
    if (creation && pin !== premier) {
      setPremier(null)
      return echec('Les codes ne correspondent pas. Recommencez.')
    }
    setOccupe(true)
    try {
      const r = creation ? await auth.creer(pin) : await auth.connexion(pin)
      enregistrerJeton(r.jeton)
      await memoriserPinLocal(pin)
      onDeverrouiller(true)
    } catch (e) {
      if (e instanceof ErreurReseau) {
        // Hors ligne : vérification sur cet appareil
        if (!creation && pinLocalDisponible() && (await verifierPinLocal(pin))) return onDeverrouiller(false)
        setEtat((x) => (x === 'creation' ? x : 'hors-ligne'))
        echec(creation || !pinLocalDisponible() ? 'Serveur injoignable. Réessayez quand la connexion revient.' : 'Code PIN incorrect.')
      } else if (e.status === 403 && creation) {
        // Un code a été créé entre-temps (autre appareil)
        setPremier(null)
        setEtat('connexion')
        echec('Un code PIN existe déjà : saisissez-le.')
      } else if (e.status === 403) {
        // Saisi pendant le réveil : le serveur n'a pas encore de code, il faut le créer
        setEtat('creation')
        echec('Aucun code PIN : choisissez-en un.')
      } else {
        echec(e.status === 401 ? 'Code PIN incorrect.' : e.message)
      }
    } finally {
      setOccupe(false)
    }
  }, [pin, creation, premier, occupe, onDeverrouiller, echec])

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

  const consigne = etat === 'chargement'
    ? 'Saisissez votre code PIN'
    : creation
      ? premier == null ? 'Choisissez un code PIN de 4 à 6 chiffres' : 'Confirmez votre code PIN'
      : 'Saisissez votre code PIN'

  const enseigne = lignesEnseigne(nomBoulangerie || 'Boulangerie')

  return (
    <div className="verrou">
      <header className="verrou-marque">
        <div className="verrou-enseigne" style={{ '--lettres': Math.max(6, ...enseigne.map((l) => l.length)) }}>
          <h1>{enseigne.map((l, i) => <span key={i}>{l} </span>)}</h1>
          <p>Boulangerie et pâtisserie</p>
        </div>
        <div className="verrou-pains" aria-hidden="true">
          <img src="/pain-long.png" alt="" className="verrou-pain-long" />
          <img src="/pain-gassama.png" alt="" className="verrou-pain-gassama" />
        </div>
      </header>

      <main className="verrou-panneau">
        <div className="verrou-boite">
          <span className="verrou-cadenas"><Lock size={20} /></span>
          <h2>{creation ? 'Sécurisez l’accès' : 'Accès protégé'}</h2>
          <p className="discret">{consigne}</p>
          {lent && <p className="verrou-hors-ligne">Le serveur se réveille, cela peut prendre jusqu’à une minute…</p>}
          {etat === 'hors-ligne' && (
            <p className="verrou-hors-ligne">
              <CloudOff size={14} /> {pinLocalDisponible() ? 'Serveur injoignable : ouverture sur cet appareil, synchronisation à la prochaine connexion.' : 'Serveur injoignable.'}
            </p>
          )}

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
                disabled={occupe}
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
