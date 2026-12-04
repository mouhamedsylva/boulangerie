import { useState } from 'react'
import { Copy, MessageCircle, Send, Settings } from 'lucide-react'
import { formatMois } from '../lib/format'
import { lienWhatsApp, rapportJour, rapportMois } from '../lib/rapport'
import { Modale } from './ui'

// Aperçu du rapport + un bouton WhatsApp par destinataire (Paramètres → Rapports WhatsApp).
// type : 'jour' ou 'mois' ; date : jour du rapport (ou un jour du mois)
export function PanneauRapport({ donnees: vue, setDonnees, type, date, allerA }) {
  const donnees = vue.complet || vue // les rapports portent sur les deux activités
  const [copie, setCopie] = useState(false)
  const texte = type === 'mois' ? rapportMois(donnees, date) : rapportJour(donnees, date)
  const destinataires = donnees.parametres.destinataires || []

  // Rapport du mois : on retient qu'il a été envoyé (l'alerte du tableau de bord disparaît)
  function marquerEnvoye() {
    if (type !== 'mois') return
    const cle = date.slice(0, 7)
    setDonnees((d) => {
      const deja = d.parametres.rapportsEnvoyes || []
      return deja.includes(cle) ? d : { ...d, parametres: { ...d.parametres, rapportsEnvoyes: [...deja, cle] } }
    })
  }

  async function copier() {
    try {
      await navigator.clipboard.writeText(texte)
      setCopie(true)
      setTimeout(() => setCopie(false), 2000)
    } catch {
      window.prompt('Copiez le rapport :', texte)
    }
  }

  return (
    <div className="panneau-rapport">
      <pre className="rapport-apercu">{texte}</pre>
      <div className="rapport-envoi">
        {destinataires.length === 0 && (
          <p className="discret">
            Ajoutez le gérant ou le propriétaire dans <strong>Paramètres → Rapports WhatsApp</strong> pour l’envoyer en un clic.
          </p>
        )}
        <div className="actions">
          {destinataires.map((d) => (
            <a
              key={d.id}
              className="btn btn-principal btn-whatsapp"
              href={lienWhatsApp(d.telephone, texte)}
              target="_blank"
              rel="noreferrer"
              onClick={marquerEnvoye}
            >
              <Send size={15} /> {d.nom}{d.role ? ` (${d.role})` : ''}
            </a>
          ))}
          <a className="btn btn-secondaire" href={lienWhatsApp('', texte)} target="_blank" rel="noreferrer" onClick={marquerEnvoye}>
            <MessageCircle size={15} /> Autre contact
          </a>
          <button type="button" className="btn btn-secondaire" onClick={copier}>
            <Copy size={15} /> {copie ? 'Copié' : 'Copier'}
          </button>
          {destinataires.length === 0 && allerA && (
            <button type="button" className="btn btn-secondaire" onClick={() => allerA('parametres')}>
              <Settings size={15} /> Paramètres
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default function ModaleRapport({ donnees, setDonnees, type, date, onFermer, allerA }) {
  const titre = type === 'mois' ? `Rapport de ${formatMois(date).toLowerCase()}` : 'Rapport de la journée'
  return (
    <Modale ouverte titre={titre} onFermer={onFermer} large>
      <PanneauRapport donnees={donnees} setDonnees={setDonnees} type={type} date={date} allerA={allerA} />
    </Modale>
  )
}
