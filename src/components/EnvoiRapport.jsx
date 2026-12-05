import { useEffect, useMemo, useState } from 'react'
import { Copy, Download, FileText, MessageCircle, Send, Settings, Share2 } from 'lucide-react'
import { donneesRapportMois } from '../lib/rapportMois'
import RapportMoisDocument from './RapportMois'
import { donneesRapportJour } from '../lib/rapportJour'
import RapportJourDocument from './RapportJour'
import { formatDateFr, formatMois } from '../lib/format'
import { lienWhatsApp, rapportJour, rapportMois } from '../lib/rapport'
import { Modale } from './ui'

// Aperçu du rapport + un bouton WhatsApp par destinataire (Paramètres → Rapports WhatsApp).
// type : 'jour' ou 'mois' ; date : jour du rapport (ou un jour du mois)
export function PanneauRapport({ donnees: vue, setDonnees, type, date, allerA }) {
  const donnees = vue.complet || vue // les rapports portent sur les deux activités
  const [copie, setCopie] = useState(false)
  const texte = type === 'mois' ? rapportMois(donnees, date) : rapportJour(donnees, date)
  // Document mis en page (par défaut) ou message WhatsApp
  const [affichage, setAffichage] = useState('document')
  const r = useMemo(() => (type === 'mois' ? donneesRapportMois(donnees, date) : donneesRapportJour(donnees, date)), [type, donnees, date])
  const [generation, setGeneration] = useState(false)
  const [erreurPDF, setErreurPDF] = useState(false)
  // Module PDF chargé à la demande (préchargé à l'ouverture)
  const chargerPDF = () => (type === 'mois' ? import('../lib/pdfRapportMois') : import('../lib/pdfRapportJour'))
  useEffect(() => {
    ;(type === 'mois' ? import('../lib/pdfRapportMois') : import('../lib/pdfRapportJour')).catch(() => {})
  }, [type])

  async function avecPDF(action) {
    setGeneration(true)
    setErreurPDF(false)
    try {
      await action(await chargerPDF())
    } catch (e) {
      console.error('Génération du PDF impossible', e)
      setErreurPDF(true)
    } finally {
      setGeneration(false)
    }
  }
  const telechargerPDF = () => avecPDF((m) => (type === 'mois' ? m.telechargerPDFRapportMois(r) : m.telechargerPDFRapportJour(r)))
  const partagerPDF = () => avecPDF(async (m) => {
    const res = type === 'mois' ? await m.partagerPDFRapportMois(r, donnees) : await m.partagerPDFRapportJour(r, donnees)
    if (res === 'partage' || res === 'repli') marquerEnvoye()
  })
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
      <div className="rapport-onglets">
        <div className="segment" role="tablist" aria-label="Présentation du rapport">
          <button type="button" role="tab" aria-selected={affichage === 'document'} onClick={() => setAffichage('document')}><FileText size={14} /> Document</button>
          <button type="button" role="tab" aria-selected={affichage === 'texte'} onClick={() => setAffichage('texte')}><MessageCircle size={14} /> Message WhatsApp</button>
        </div>
        <div className="actions">
          <button type="button" className="btn btn-secondaire" onClick={telechargerPDF} disabled={generation}><Download size={15} /> Télécharger le PDF</button>
          <button type="button" className="btn btn-principal btn-whatsapp" onClick={partagerPDF} disabled={generation}><Share2 size={15} /> Partager le PDF</button>
        </div>
      </div>
      {erreurPDF && <p className="texte-danger" role="alert">Le PDF n’a pas pu être généré. Rechargez la page puis réessayez.</p>}
      {affichage === 'document' ? (
        <div className="apercu-fond">{type === 'mois' ? <RapportMoisDocument r={r} /> : <RapportJourDocument r={r} />}</div>
      ) : (
        <pre className="rapport-apercu">{texte}</pre>
      )}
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
  const titre = type === 'mois' ? `Rapport mensuel · ${formatMois(date)}` : `Rapport journalier · ${formatDateFr(date)}`
  return (
    <Modale ouverte titre={titre} onFermer={onFermer} large>
      <PanneauRapport donnees={donnees} setDonnees={setDonnees} type={type} date={date} allerA={allerA} />
    </Modale>
  )
}
