import { useState } from 'react'
import { Banknote, Trash2, Check } from 'lucide-react'
import { formatDateFr, formatFCFA, formatNombre } from '../lib/format'
import { nouvelId } from '../lib/store'
import { ACTIVITES, activiteComptage, avecPatisserie, libelleActivite } from '../lib/activite'

const heure = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

// Comptage de la caisse : on note le montant réellement présent dans la caisse,
// autant de fois que voulu dans la journée. Le dernier comptage fait foi.
// comptages : [{ id, date, le (ISO), montant, note, activite }] : une caisse par activité
// (boulangerie, pâtisserie). En vue « Tout », le montant en caisse additionne le dernier
// comptage de chaque activité.
export default function TotalCaisse({ donnees, setDonnees, jour, ventesBoutique, estAujourdhui = true, verrouille = false }) {
  const [montant, setMontant] = useState('')
  const [note, setNote] = useState('')
  const vueTout = !donnees.activite || donnees.activite === 'tout'
  const plusieursActivites = avecPatisserie(donnees.complet || donnees)
  const [activiteChoisie, setActiviteChoisie] = useState('boulangerie')
  const activite = vueTout ? activiteChoisie : donnees.activite
  const comptages = (donnees.comptages || []).filter((c) => c.date === jour).sort((a, b) => b.le.localeCompare(a.le))
  // Dernier comptage de chaque activité, additionnés
  const derniers = ACTIVITES.map((a) => comptages.find((c) => activiteComptage(c) === a.id)).filter(Boolean)
  const dernier = derniers.length ? { le: derniers[0].le, montant: derniers.reduce((s, c) => s + c.montant, 0) } : null
  const valeur = Number(montant)
  const valide = montant !== '' && Number.isFinite(valeur) && valeur >= 0

  function enregistrer(e) {
    e.preventDefault()
    if (!valide) return
    const c = { id: nouvelId(), date: jour, le: new Date().toISOString(), montant: Math.round(valeur), note: note.trim(), activite }
    setDonnees((d) => ({ ...d, comptages: [...(d.comptages || []), c] }))
    setMontant('')
    setNote('')
  }

  function supprimer(id) {
    if (!window.confirm('Supprimer ce comptage ?')) return
    setDonnees((d) => ({ ...d, comptages: (d.comptages || []).filter((c) => c.id !== id) }))
  }

  const ecart = dernier ? dernier.montant - ventesBoutique : 0

  return (
    <section className="carte total-caisse">
      <div className="total-caisse-gauche">
        <div className="bilan-titre">
          <span className="kpi-icone"><Banknote size={18} /></span>
          <div>
            <h2>Total de caisse{vueTout ? '' : ` · ${libelleActivite(activite)}`}</h2>
            <p className="discret">{estAujourdhui ? 'Notez l’argent présent dans la caisse en ce moment' : `Comptages du ${formatDateFr(jour)} (vous pouvez en ajouter un)`}</p>
          </div>
        </div>

        {verrouille && <p className="discret">Journée clôturée : comptages verrouillés.</p>}
        <form className="total-caisse-form" onSubmit={enregistrer} hidden={verrouille}>
          {vueTout && (
            <label className="champ">
              <span>Caisse</span>
              <select value={activiteChoisie} onChange={(e) => setActiviteChoisie(e.target.value)} aria-label="Caisse de l’activité">
                {ACTIVITES.map((a) => <option key={a.id} value={a.id}>{a.libelle}</option>)}
              </select>
            </label>
          )}
          <label className="champ">
            <span>Montant compté</span>
            <div className="champ-suffixe">
              <input
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                placeholder="0"
                value={montant}
                onChange={(e) => setMontant(e.target.value)}
                aria-label="Montant en caisse"
              />
              <span>FCFA</span>
            </div>
          </label>
          <label className="champ">
            <span>Note <em className="discret">(facultatif)</em></span>
            <input type="text" placeholder="Ex. : fin de matinée" value={note} onChange={(e) => setNote(e.target.value)} maxLength={80} />
          </label>
          <button className="btn btn-principal" type="submit" disabled={!valide}>
            <Check size={16} /> Enregistrer
          </button>
        </form>
      </div>

      <div className="total-caisse-droite">
        {dernier ? (
          <>
            <div className="total-caisse-actuel">
              <span className="discret">{vueTout && derniers.length > 1 ? 'En caisse (les deux activités)' : `En caisse (compté à ${heure(dernier.le)})`}</span>
              <strong>{formatNombre(dernier.montant)} <small>FCFA</small></strong>
            </div>
            {vueTout && plusieursActivites ? (
              <p className="discret total-caisse-activites">Chaque activité a sa caisse : choisissez Boulangerie ou Pâtisserie en haut pour voir la différence avec les ventes.</p>
            ) : (
            <dl className="total-caisse-compare">
              <div><dt>Ventes {estAujourdhui ? 'du jour' : 'de ce jour'} (table de vente, après repas)</dt><dd>{formatFCFA(ventesBoutique)}</dd></div>
              <div>
                <dt>Différence</dt>
                <dd className={ecart === 0 ? '' : ecart > 0 ? 'texte-succes' : 'texte-danger'}>
                  {ecart > 0 ? '+' : ''}{formatFCFA(ecart)}
                </dd>
              </div>
            </dl>
            )}
            {comptages.length > 0 && (
              <ul className="total-caisse-historique">
                {comptages.map((c) => (
                  <li key={c.id}>
                    <span className="discret">{heure(c.le)}</span>
                    <span className="montant">{formatFCFA(c.montant)}</span>
                    <span className="note discret">{vueTout ? `${libelleActivite(activiteComptage(c))}${c.note ? ` · ${c.note}` : ''}` : c.note}</span>
                    <button className="btn-icone" hidden={verrouille} title="Supprimer" aria-label="Supprimer ce comptage" onClick={() => supprimer(c.id)}>
                      <Trash2 size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <p className="discret total-caisse-vide">{estAujourdhui ? 'Aucun comptage aujourd’hui. Saisissez le montant présent dans la caisse.' : 'Aucun comptage ce jour-là.'}</p>
        )}
      </div>
    </section>
  )
}
