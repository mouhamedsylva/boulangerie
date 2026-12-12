import { useState } from 'react'
import { Check, Minus, Plus, Trash2 } from 'lucide-react'
import { aujourdhui, formatDateFr, formatFCFA, formatNombre } from '../lib/format'
import { painsPrise, soldeAbonnement, totalPrise } from '../lib/abonnements'
import { nouvelId } from '../lib/store'
import { demander } from '../lib/confirmation'
import { Modale } from './ui'
import VisuelProduit from './VisuelProduit'

const heure = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
const resume = (p) => p.lignes.map((l) => `${l.quantite} ${l.nom}`).join(', ')

// Pains pris avec un abonnement : on coche les pains, leur valeur (prix du produit)
// ne peut pas dépasser la somme payée. Simple suivi : ni le stock ni la caisse ne changent.
export default function PrisesAbonnement({ abonnement: a, produits, setDonnees, onFermer }) {
  const jour = aujourdhui()
  const dateMax = jour >= a.debut ? jour : a.debut
  const [date, setDate] = useState(dateMax)
  const [quantites, setQuantites] = useState({})
  const solde = soldeAbonnement(a)
  // Le type de pain choisi pour l'abonnement est proposé en premier
  // et garde le prix de l'abonnement : 10 pains payés restent 10 pains même si le prix change
  const { type } = solde
  const actifs = produits
    .filter((p) => p.actif !== false || p.id === type?.produitId)
    .map((p) => (p.id === type?.produitId ? { ...p, prix: type.prix } : p))
    .sort((x, y) => (y.id === type?.produitId) - (x.id === type?.produitId))

  const lignes = actifs
    .filter((p) => quantites[p.id] > 0)
    .map((p) => ({ produitId: p.id, nom: p.nom, quantite: quantites[p.id], prix: p.prix }))
  const total = lignes.reduce((t, l) => t + l.quantite * l.prix, 0)
  const resteApres = solde.reste - total
  const depasse = resteApres < 0
  const dateValide = date >= a.debut && date <= dateMax
  const valide = lignes.length > 0 && !depasse && dateValide

  function fixer(id, n) {
    setQuantites((q) => ({ ...q, [id]: Math.max(0, Math.min(999, Math.round(Number(n) || 0))) }))
  }

  function enregistrer(e) {
    e.preventDefault()
    if (!valide) return
    const prise = { id: nouvelId(), date, le: new Date().toISOString(), lignes }
    // Ancien abonnement sans type choisi : on fixe celui reconnu d'après les prises
    const fixerType = !a.produitId && type ? { produitId: type.produitId, produitNom: type.nom, prixPain: type.prix } : {}
    setDonnees((d) => ({
      ...d,
      abonnements: (d.abonnements || []).map((x) => (x.id === a.id ? { ...x, ...fixerType, prises: [...(x.prises || []), prise] } : x)),
    }))
    setQuantites({})
  }

  async function supprimer(p) {
    const ok = await demander({
      titre: 'Supprimer ces pains pris',
      message: `Supprimer « ${resume(p)} » du ${formatDateFr(p.date)} (${formatFCFA(totalPrise(p))}) ?`,
      details: 'Ces pains seront rendus à l’abonnement.',
      confirmer: 'Supprimer',
      danger: true,
    })
    if (!ok) return
    setDonnees((d) => ({
      ...d,
      abonnements: (d.abonnements || []).map((x) => (x.id === a.id ? { ...x, prises: (x.prises || []).filter((y) => y.id !== p.id) } : x)),
    }))
  }

  const part = solde.budget > 0 ? Math.min(1, solde.utilise / solde.budget) : 1

  return (
    <Modale
      ouverte
      large
      titre={`Pains pris · ${a.nom}`}
      onFermer={onFermer}
      pied={
        <>
          <button className="btn btn-secondaire" onClick={onFermer}>Fermer</button>
          <button className="btn btn-principal" type="submit" form="form-prises" disabled={!valide}>
            <Check size={16} /> Enregistrer les pains pris
          </button>
        </>
      }
    >
      <div className="prises-solde">
        <div><span className="discret">Payé{type && ` (${formatFCFA(solde.budget)})`}</span><strong>{type ? `${formatNombre(solde.painsPayes)} ${type.nom}` : formatFCFA(solde.budget)}</strong></div>
        <div><span className="discret">Pris ({formatFCFA(solde.utilise)})</span><strong>{formatNombre(solde.pains)} pain{solde.pains > 1 ? 's' : ''}</strong></div>
        <div><span className="discret">Reste{type && ` (${formatFCFA(solde.reste)})`}</span><strong className={(type ? solde.painsRestants : solde.reste) <= 0 ? 'texte-danger' : 'texte-succes'}>{type ? `${formatNombre(solde.painsRestants)} ${type.nom}` : formatFCFA(solde.reste)}</strong></div>
        <div className="progression prises-progression" aria-hidden="true">
          <span style={{ width: `${part * 100}%` }} className={part >= 0.8 ? 'avert' : ''} />
        </div>
        <p className="discret prises-periode">Depuis le {formatDateFr(a.debut)} · les jours sautés ne comptent pas · le stock et la caisse ne changent pas.</p>
      </div>

      {solde.reste > 0 ? (
        <form id="form-prises" className="formulaire" onSubmit={enregistrer}>
          <label className="champ prises-date">
            <span>Date</span>
            <input type="date" value={date} min={a.debut} max={dateMax} onChange={(e) => setDate(e.target.value)} />
          </label>
          <ul className="prises-produits">
            {actifs.map((p) => {
              const q = quantites[p.id] || 0
              const plusImpossible = total + p.prix > solde.reste
              return (
                <li key={p.id} className={q > 0 ? 'actif' : ''}>
                  <VisuelProduit produit={p} />
                  <div className="prises-nom">
                    <strong>{p.nom}</strong>
                    <span className="discret">{formatFCFA(p.prix)} le pain</span>
                  </div>
                  <div className="compteur">
                    <button type="button" onClick={() => fixer(p.id, q - 1)} disabled={q === 0} aria-label={`Retirer un ${p.nom}`}><Minus size={15} /></button>
                    <input type="number" inputMode="numeric" min="0" value={q || ''} placeholder="0" onFocus={(e) => e.target.select()}
                      onChange={(e) => fixer(p.id, e.target.value)} aria-label={`Nombre de ${p.nom}`} />
                    <button type="button" onClick={() => fixer(p.id, q + 1)} disabled={plusImpossible} title={plusImpossible ? 'Dépasserait la somme restante' : undefined} aria-label={`Ajouter un ${p.nom}`}><Plus size={15} /></button>
                  </div>
                  <span className="prises-sous-total">{q > 0 ? formatFCFA(q * p.prix) : ''}</span>
                </li>
              )
            })}
          </ul>
          <p className={`prises-total ${depasse ? 'texte-danger' : ''}`}>
            <span>Ces pains : <strong>{formatFCFA(total)}</strong></span>
            <span>{depasse ? `Dépasse de ${formatFCFA(-resteApres)} la somme restante` : `Reste après : ${type ? `${formatNombre(Math.floor(resteApres / type.prix))} ${type.nom}` : formatFCFA(resteApres)}`}</span>
          </p>
          {!dateValide && <p className="message-erreur" role="alert">La date doit être entre le début de l’abonnement et aujourd’hui.</p>}
        </form>
      ) : (
        <p className="message-erreur" role="status">Tous les pains payés sont pris : renouvelez l’abonnement pour prendre d’autres pains.</p>
      )}

      <h3 className="prises-titre">Historique des pains pris</h3>
      {solde.prises.length === 0 ? (
        <p className="discret">Aucun pain pris pour l’instant.</p>
      ) : (
        <ul className="prises-historique">
          {solde.prises.map((p) => (
            <li key={p.id}>
              <span className="discret">{formatDateFr(p.date)} · {heure(p.le)}</span>
              <span>{resume(p)} <em className="discret">({formatNombre(painsPrise(p))} pain{painsPrise(p) > 1 ? 's' : ''})</em></span>
              <strong>{formatFCFA(totalPrise(p))}</strong>
              <button className="btn-icone" title="Supprimer" aria-label={`Supprimer les pains pris le ${formatDateFr(p.date)}`} onClick={() => supprimer(p)}>
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modale>
  )
}
