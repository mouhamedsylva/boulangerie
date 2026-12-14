import { useState } from 'react'
import { History } from 'lucide-react'
import { formatDateFr } from '../lib/format'
import { ACTIONS_JOURNAL, formatValeur, journalDuJour, journalTrie, resumeEntree } from '../lib/journal'
import { Badge } from './ui'

const heure = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
const dateHeure = (iso) => `${new Date(iso).toLocaleDateString('fr-FR')} à ${heure(iso)}`

// Liste d'entrées du journal, avec les changements constatés après une réouverture
export function ListeJournal({ entrees, avecJour = false }) {
  return (
    <ol className="liste-journal">
      {entrees.map((e) => {
        const a = ACTIONS_JOURNAL[e.action] || { libelle: e.action, ton: 'neutre' }
        const modifs = e.details?.modifications
        return (
          <li key={e.id}>
            <div className="liste-journal-tete">
              <time dateTime={e.le}>{avecJour ? dateHeure(e.le) : heure(e.le)}</time>
              <Badge ton={a.ton}>{a.libelle}</Badge>
              {avecJour && <span className="discret">journée du {formatDateFr(e.date)}</span>}
            </div>
            <p>{resumeEntree(e)}</p>
            {modifs?.length > 0 && (
              <ul className="liste-journal-modifs">
                {modifs.map((m, i) => (
                  <li key={i}>
                    <span>{m.libelle}</span>
                    <span className="num">{formatValeur(m.avant, m.type)} → <strong>{formatValeur(m.apres, m.type)}</strong></span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        )
      })}
    </ol>
  )
}

// Historique d'une journée (Saisie journalière) : affiché dès qu'il y a une entrée
export function JournalJour({ donnees, date }) {
  const entrees = [...journalDuJour(donnees, date)].reverse() // la plus récente en premier
  if (!entrees.length) return null
  return (
    <details className="carte journal-jour">
      <summary>
        <History size={16} aria-hidden="true" /> Journal de la journée
        <span className="discret"> · {entrees.length} entrée{entrees.length > 1 ? 's' : ''}</span>
      </summary>
      <ListeJournal entrees={entrees} />
    </details>
  )
}

const PAR_PAGE = 30

// Journal complet (Paramètres)
export function JournalComplet({ donnees }) {
  const [filtre, setFiltre] = useState('tout')
  const [nombre, setNombre] = useState(PAR_PAGE)
  const toutes = journalTrie(donnees)
  const entrees = toutes.filter((e) => filtre === 'tout' || e.action === filtre)
  return (
    <>
      <div className="segment" role="tablist" aria-label="Type d’entrée">
        {[['tout', 'Tout'], ...Object.entries(ACTIONS_JOURNAL).map(([k, v]) => [k, v.libelle])].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={filtre === k} onClick={() => { setFiltre(k); setNombre(PAR_PAGE) }}>{l}</button>
        ))}
      </div>
      {entrees.length === 0 ? (
        <p className="discret">Aucune entrée pour l’instant. Les clôtures, les réouvertures (avec leur motif), les absences de livraison et les factures y sont inscrites automatiquement.</p>
      ) : (
        <>
          <ListeJournal entrees={entrees.slice(0, nombre)} avecJour />
          {entrees.length > nombre && (
            <button className="btn btn-secondaire" onClick={() => setNombre((n) => n + PAR_PAGE)}>Voir plus ({entrees.length - nombre} autres)</button>
          )}
        </>
      )}
    </>
  )
}
