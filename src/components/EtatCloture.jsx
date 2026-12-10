import { useState } from 'react'
import { Lock, LockOpen } from 'lucide-react'
import { formatDateFr } from '../lib/format'
import { heureTicket } from '../lib/caisse'
import { clotureDu, rouvrirJournee } from '../lib/cloture'
import { journalDuJour } from '../lib/journal'
import { ErreurReseau, auth } from '../lib/api'
import { verifierPinLocal } from '../lib/auth'

// Bandeau « journée clôturée » avec réouverture (code PIN vérifié par le serveur)
// texte : explication sous le titre ; avecDate : précise le jour concerné (pages hors Saisie)
export default function EtatCloture({ donnees, setDonnees, date, onVoir, texte, avecDate = false }) {
  const cloture = clotureDu(donnees, date)
  const [demande, setDemande] = useState(false)
  const [pin, setPin] = useState('')
  const [motif, setMotif] = useState('')
  const [erreur, setErreur] = useState('')
  if (!cloture) return null
  const reouvertures = journalDuJour(donnees, date).filter((e) => e.action === 'reouverture')
  async function rouvrir(e) {
    e?.preventDefault()
    if (motif.trim().length < 3) return setErreur('Indiquez le motif de la réouverture')
    if (!/^\d{4,6}$/.test(pin)) return setErreur('Code incorrect')
    try {
      await auth.verifier(pin)
    } catch (err) {
      if (!(err instanceof ErreurReseau)) return setErreur(err.status === 401 ? 'Code incorrect' : err.message)
      // Hors ligne : vérification sur cet appareil
      if (!(await verifierPinLocal(pin))) return setErreur('Code incorrect')
    }
    setDonnees((d) => rouvrirJournee(d, date, motif), { forcer: true })
  }

  return (
    <div className="alerte alerte-info alerte-action bandeau-cloture" role="status">
      <Lock size={18} />
      <div>
        <strong>{avecDate ? `Journée du ${formatDateFr(date)} clôturée` : 'Journée clôturée'} le {new Date(cloture.le).toLocaleDateString('fr-FR')} à {heureTicket(cloture.le)}</strong>
        <p>{texte || 'Les chiffres de ce jour sont verrouillés.'}{cloture.note ? ` Note : ${cloture.note}` : ''}</p>
        {reouvertures.length > 0 && (
          <p className="discret">Déjà rouverte {reouvertures.length} fois · dernier motif : « {reouvertures[reouvertures.length - 1].details?.motif} » (voir le journal ci-dessous)</p>
        )}
      </div>
      <div className="actions">
        {onVoir && <button className="btn btn-secondaire" onClick={onVoir}>Récapitulatif et rapport</button>}
        {!demande ? (
          <button className="btn btn-secondaire" onClick={() => setDemande(true)}>
            <LockOpen size={15} /> Rouvrir
          </button>
        ) : (
          <form className="rouvrir-pin" onSubmit={rouvrir}>
            <input
              className="rouvrir-motif"
              autoFocus
              placeholder="Motif (ex. livraison oubliée)"
              aria-label="Motif de la réouverture"
              maxLength={200}
              value={motif}
              onChange={(e) => { setMotif(e.target.value); setErreur('') }}
            />
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              placeholder="Code PIN"
              aria-label="Code PIN pour rouvrir la journée"
              value={pin}
              onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setErreur('') }}
              aria-invalid={erreur ? true : undefined}
            />
            <button className="btn btn-principal">Rouvrir</button>
            {erreur && <span className="texte-danger">{erreur}</span>}
          </form>
        )}
      </div>
    </div>
  )
}
