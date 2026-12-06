import { useState } from 'react'
import { Lock, LockOpen } from 'lucide-react'
import { formatDateFr } from '../lib/format'
import { heureTicket } from '../lib/caisse'
import { clotureDu, sansCloture } from '../lib/cloture'
import { hasherPin } from '../lib/store'
import { demander } from '../lib/confirmation'

// Bandeau « journée clôturée » avec réouverture (code PIN demandé s'il existe)
// texte : explication sous le titre ; avecDate : précise le jour concerné (pages hors Saisie)
export default function EtatCloture({ donnees, setDonnees, date, onVoir, texte, avecDate = false }) {
  const cloture = clotureDu(donnees, date)
  const [demande, setDemande] = useState(false)
  const [pin, setPin] = useState('')
  const [erreur, setErreur] = useState('')
  if (!cloture) return null
  const pinHash = donnees.parametres.pinHash

  async function rouvrir(e) {
    e?.preventDefault()
    if (pinHash) {
      if ((await hasherPin(pin)) !== pinHash) {
        setErreur('Code incorrect')
        return
      }
    } else if (!(await demander({ titre: 'Rouvrir la journée', message: `Rouvrir la journée du ${formatDateFr(date)} ?`, details: 'Elle pourra de nouveau être modifiée.', confirmer: 'Rouvrir' }))) {
      return
    }
    setDonnees((d) => sansCloture(d, date), { forcer: true })
  }

  return (
    <div className="alerte alerte-info alerte-action bandeau-cloture" role="status">
      <Lock size={18} />
      <div>
        <strong>{avecDate ? `Journée du ${formatDateFr(date)} clôturée` : 'Journée clôturée'} le {new Date(cloture.le).toLocaleDateString('fr-FR')} à {heureTicket(cloture.le)}</strong>
        <p>{texte || 'Les chiffres de ce jour sont verrouillés.'}{cloture.note ? ` Note : ${cloture.note}` : ''}</p>
      </div>
      <div className="actions">
        {onVoir && <button className="btn btn-secondaire" onClick={onVoir}>Récapitulatif et rapport</button>}
        {!demande ? (
          <button className="btn btn-secondaire" onClick={() => (pinHash ? setDemande(true) : rouvrir())}>
            <LockOpen size={15} /> Rouvrir
          </button>
        ) : (
          <form className="rouvrir-pin" onSubmit={rouvrir}>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              autoFocus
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
