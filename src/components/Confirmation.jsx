import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, HelpCircle } from 'lucide-react'
import { Modale } from './ui'

import { enregistrerAffichage } from '../lib/confirmation'

// Fenêtre de confirmation : affiche les demandes de lib/confirmation.js
export function Confirmations() {
  const [demande, setDemande] = useState(null)
  const bouton = useRef(null)

  useEffect(() => {
    return enregistrerAffichage((d) => setDemande((ancienne) => {
      ancienne?.resolve(false)
      return d
    }))
  }, [])

  useEffect(() => {
    if (demande) setTimeout(() => bouton.current?.focus(), 0)
  }, [demande])

  const repondre = (oui) => {
    demande?.resolve(oui)
    setDemande(null)
  }
  const Icone = demande?.danger ? AlertTriangle : HelpCircle

  return (
    <Modale
      ouverte={!!demande}
      titre={demande?.titre || ''}
      onFermer={() => repondre(false)}
      pied={
        <>
          {demande?.annuler && <button className="btn btn-secondaire" onClick={() => repondre(false)}>{demande.annuler}</button>}
          <button ref={bouton} className={`btn ${demande?.danger ? 'btn-danger' : 'btn-primaire'}`} onClick={() => repondre(true)}>{demande?.confirmer}</button>
        </>
      }
    >
      {demande && (
        <div className={`confirmation${demande.danger ? ' confirmation-danger' : ''}`}>
          <span className="confirmation-icone" aria-hidden="true"><Icone size={22} /></span>
          <div>
            {demande.message && <p className="confirmation-message">{demande.message}</p>}
            {demande.details && <div className="confirmation-details">{demande.details}</div>}
          </div>
        </div>
      )}
    </Modale>
  )
}
