import { useState } from 'react'
import { CircleCheck, Lock, TriangleAlert } from 'lucide-react'
import { bornesPeriode, formatDateLongue, formatFCFA, formatMois, formatNombre } from '../lib/format'
import { formatKg, texteFarineUtilisee } from '../lib/farine'
import { resumeDestinations } from '../lib/invendus'
import { heureTicket } from '../lib/caisse'
import { avecCloture, clotureDu, recapJournee } from '../lib/cloture'
import { PanneauRapport } from './EnvoiRapport'
import { Mots, motArticle } from '../lib/activite'
import { Modale } from './ui'

const signe = (n) => (n > 0 ? '+' : '') + formatFCFA(n)

function Bloc({ titre, children }) {
  return (
    <div className="recap-bloc">
      <h3>{titre}</h3>
      <dl>{children}</dl>
    </div>
  )
}
const Ligne = ({ libelle, valeur, ton }) => (
  <div><dt>{libelle}</dt><dd className={ton ? `texte-${ton}` : undefined}>{valeur}</dd></div>
)

// Récapitulatif de la journée (avant validation, ou tel qu'enregistré à la clôture)
export function Recapitulatif({ r, mot = r.mot || 'pain' }) {
  const inv = r.invendus
  return (
    <div className="recap-grille">
      <Bloc titre="Production et ventes">
        <Ligne libelle={`${Mots(mot)} fabriqués`} valeur={formatNombre(r.production.fabrique)} />
        <Ligne libelle="Vendus en boutique" valeur={`${formatNombre(r.boutique.vendu)} · ${formatFCFA(r.boutique.montant)}`} />
        {r.revente.pains > 0 && <Ligne libelle="Revente invendus d’hier" valeur={`${formatNombre(r.revente.pains)} · ${formatFCFA(r.revente.montant)}`} />}
        {r.sacs?.sacs > 0 && <Ligne libelle="Sacs d’invendus vendus" valeur={`${formatNombre(r.sacs.sacs)} sac${r.sacs.sacs > 1 ? 's' : ''} · ${formatFCFA(r.sacs.montant)}`} />}
        {r.repas?.total > 0 && <Ligne libelle="Repas du personnel" valeur={`− ${formatFCFA(r.repas.total)}`} ton="danger" />}
        {r.caisse.wave > 0 && <Ligne libelle="Dont payé par Wave" valeur={formatFCFA(r.caisse.wave)} />}
        <Ligne libelle={r.repas?.total > 0 ? "Total des ventes (après repas)" : "Total des ventes"} valeur={formatFCFA(r.ventes)} />
      </Bloc>
      <Bloc titre="Livraisons">
        <Ligne libelle="Effectuées" valeur={`${r.livraisons.nombre} · ${formatNombre(r.livraisons.pains)} ${mot}s`} />
        <Ligne libelle="Montant" valeur={formatFCFA(r.livraisons.montant)} />
        {r.livraisons.nonPayees > 0 && <Ligne libelle="À encaisser" valeur={formatFCFA(r.livraisons.nonPayees)} />}
        {r.livraisons.aLivrer > 0 && <Ligne libelle="Encore à livrer" valeur={r.livraisons.aLivrer} ton="danger" />}
      </Bloc>
      <Bloc titre="Invendus et pertes">
        <Ligne libelle={`${Mots(mot)} restants`} valeur={formatNombre(inv.restant)} />
        <Ligne libelle="Devenir" valeur={resumeDestinations(inv) || '—'} />
        {inv.nonRenseigne > 0 && <Ligne libelle="Sans destination" valeur={formatNombre(inv.nonRenseigne)} ton="danger" />}
        <Ligne libelle="Pertes (jetés + donnés)" valeur={formatFCFA(inv.valeurPerdue)} ton={inv.valeurPerdue ? 'danger' : undefined} />
      </Bloc>
      <Bloc titre="Farine">
        <Ligne libelle="Utilisée" valeur={texteFarineUtilisee(r.farine)} />
        <Ligne libelle="Restante" valeur={r.farine.restant == null ? 'Inconnue' : `${formatKg(r.farine.restant)} kg`} />
      </Bloc>
      {r.activites ? (
        <Bloc titre="Caisses">
          {r.activites.map((a) => (
            <Ligne key={a.id} libelle={`${a.libelle} (attendu ${formatFCFA(a.attendu)})`}
              valeur={a.compte === null ? 'Non comptée' : `${formatFCFA(a.compte)}${a.wave ? ` + Wave ${formatFCFA(a.wave)}` : ''} · ${signe(a.ecart)}`}
              ton={a.compte === null ? 'danger' : a.ecart ? (a.ecart > 0 ? 'succes' : 'danger') : undefined} />
          ))}
          {'wave' in r.caisse && <Ligne libelle="Wave (les deux caisses)" valeur={r.caisse.wave === null ? 'Non saisi' : formatFCFA(r.caisse.wave)} ton={r.caisse.wave === null ? 'danger' : undefined} />}
          {r.caisse.versement > 0 && <Ligne libelle="Versé par le propriétaire (les deux caisses)" valeur={formatFCFA(r.caisse.versement)} />}
          {r.activites.filter((a) => a.fondVeille > 0).map((a) => <Ligne key={`f-${a.id}`} libelle={`Fond laissé la veille · ${a.libelle}`} valeur={formatFCFA(a.fondVeille)} />)}
          {r.activites.filter((a) => a.laisse != null).map((a) => (
            <Ligne key={`r-${a.id}`} libelle={`${a.libelle} : laissé en caisse / emporté${a.emportePar ? ` (${a.emportePar})` : ''}`} valeur={`${formatFCFA(a.laisse)} / ${formatFCFA(a.emporte)}`} />
          ))}
          {r.caisse.wave != null && r.activites.every((a) => a.compte !== null) && (
            <Ligne libelle={`Total encaissé, espèces + Wave (attendu ${formatFCFA(r.caisse.attendu)})`}
              valeur={`${formatFCFA(r.caisse.encaisse)} · ${signe(r.caisse.ecart)}`}
              ton={r.caisse.ecart === 0 ? undefined : r.caisse.ecart > 0 ? 'succes' : 'danger'} />
          )}
        </Bloc>
      ) : (
      <Bloc titre="Caisse">
        <Ligne libelle={'wave' in r.caisse ? 'Espèces comptées' : 'Comptée'} valeur={r.caisse.compte === null ? 'Non comptée' : `${formatFCFA(r.caisse.compte)} (${heureTicket(r.caisse.le)})`} />
        {'wave' in r.caisse && <Ligne libelle="Reçu par Wave" valeur={r.caisse.wave === null ? 'Non saisi' : formatFCFA(r.caisse.wave)} ton={r.caisse.wave === null ? 'danger' : undefined} />}
        {r.caisse.wave != null && r.caisse.encaisse != null && <Ligne libelle="Total encaissé" valeur={formatFCFA(r.caisse.encaisse)} />}
        {r.caisse.versement > 0 && <Ligne libelle="Versé par le propriétaire" valeur={formatFCFA(r.caisse.versement)} />}
        {r.caisse.fondVeille > 0 && <Ligne libelle="Fond laissé la veille" valeur={formatFCFA(r.caisse.fondVeille)} />}
        {r.caisse.livraisonsPayees > 0 && <Ligne libelle="Livraisons payées ce jour" valeur={formatFCFA(r.caisse.livraisonsPayees)} />}
        <Ligne libelle={`Attendue (boutique${r.repas?.total > 0 ? ' − repas' : ''}${r.caisse.versement > 0 ? ' + versement' : ''}${r.caisse.fondVeille > 0 ? ' + fond' : ''}${r.caisse.livraisonsPayees > 0 ? ' + livraisons payées' : ''})`} valeur={formatFCFA(r.caisse.attendu)} />
        {r.caisse.ecart !== null && (
          <Ligne libelle="Écart" valeur={signe(r.caisse.ecart)} ton={r.caisse.ecart === 0 ? undefined : r.caisse.ecart > 0 ? 'succes' : 'danger'} />
        )}
        {r.caisse.laisse != null && <Ligne libelle="Laissé dans la caisse" valeur={formatFCFA(r.caisse.laisse)} />}
        {r.caisse.emporte != null && <Ligne libelle={`Emporté${r.caisse.emportePar ? ` par ${r.caisse.emportePar}` : ''}`} valeur={formatFCFA(r.caisse.emporte)} />}
        {r.caisse.compte !== null && r.caisse.laisse == null && <Ligne libelle="Laissé / emporté" valeur="Non noté" ton="danger" />}
      </Bloc>
      )}
      {r.activites && (
        <Bloc titre="Ventes par activité">
          {r.activites.map((a) => (
            <Ligne key={a.id} libelle={`${a.libelle} (${formatNombre(a.vendu)} vendus)`} valeur={formatFCFA(a.ventes)} />
          ))}
        </Bloc>
      )}
      <Bloc titre="Dépenses et résultat">
        {r.activites?.map((a) => (
          <Ligne key={`d-${a.id}`} libelle={`Dépenses ${a.libelle}`} valeur={formatFCFA(a.depenses ?? 0)} />
        ))}
        {r.activites && r.depensesCommunes > 0 && <Ligne libelle="Dépenses communes" valeur={formatFCFA(r.depensesCommunes)} />}
        <Ligne libelle={`Dépenses${r.activites ? ' (total)' : ''} (${r.depenses.nombre})`} valeur={formatFCFA(r.depenses.total)} />
        <Ligne libelle="Résultat du jour" valeur={signe(r.resultat)} ton={r.resultat >= 0 ? 'succes' : 'danger'} />
      </Bloc>
    </div>
  )
}

export default function ClotureJournee({ donnees: vue, setDonnees, date, onFermer, allerA }) {
  const donnees = vue.complet || vue // la clôture porte sur les deux activités
  const cloture = clotureDu(donnees, date)
  const [note, setNote] = useState('')
  const [rapportMoisVisible, setRapportMoisVisible] = useState(false)
  const r = cloture?.recap || recapJournee(donnees, date)
  const dernierDuMois = bornesPeriode('mois', date).fin === date

  function valider() {
    setDonnees((d) => avecCloture(d, date, note))
  }

  return (
    <Modale ouverte large titre={cloture ? 'Journée clôturée' : 'Clôturer la journée'} onFermer={onFermer}>
      <p className="recap-date">
        <strong>{formatDateLongue(date)}</strong>
        {cloture && <span className="discret"> · clôturée à {heureTicket(cloture.le)}</span>}
      </p>

      {!cloture && r.alertes.length > 0 && (
        <div className="alerte alerte-avertissement" role="status">
          <TriangleAlert size={18} />
          <div>
            <strong>À vérifier avant de clôturer</strong>
            <ul className="liste-alertes">{r.alertes.map((a) => <li key={a}>{a}</li>)}</ul>
          </div>
        </div>
      )}

      <Recapitulatif r={r} mot={motArticle(donnees, 'tout')} />

      {!cloture ? (
        <div className="recap-validation">
          <label className="champ">
            <span>Note <em className="facultatif">facultatif</em></span>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="ex. coupure de courant l’après-midi" />
          </label>
          <p className="discret">
            Une fois validée, la journée est verrouillée : production, ventes, invendus, farine, caisse, dépenses et livraisons de ce jour ne
            peuvent plus être modifiés (sauf le règlement des livraisons). Vous pourrez la rouvrir depuis la Saisie journalière.
          </p>
          <div className="actions">
            <button className="btn btn-secondaire" onClick={onFermer}>Annuler</button>
            <button className="btn btn-principal" onClick={valider}><Lock size={15} /> Valider et verrouiller la journée</button>
          </div>
        </div>
      ) : (
        <div className="recap-envoi">
          <div className="alerte alerte-succes" role="status">
            <CircleCheck size={18} />
            <div>
              <strong>Journée verrouillée</strong>
              <p>Envoyez le rapport au gérant ou au propriétaire :</p>
            </div>
          </div>
          {cloture.note && <p className="discret">Note : {cloture.note}</p>}
          <PanneauRapport donnees={donnees} setDonnees={setDonnees} type="jour" date={date} allerA={allerA} />
          {dernierDuMois && (
            rapportMoisVisible ? (
              <>
                <h3 className="recap-sous-titre">Rapport de {formatMois(date).toLowerCase()}</h3>
                <PanneauRapport donnees={donnees} setDonnees={setDonnees} type="mois" date={date} allerA={allerA} />
              </>
            ) : (
              <button className="btn btn-secondaire" onClick={() => setRapportMoisVisible(true)}>
                Dernier jour du mois : préparer le rapport de {formatMois(date).toLowerCase()}
              </button>
            )
          )}
        </div>
      )}
    </Modale>
  )
}
