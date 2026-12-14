import { useCallback, useEffect, useMemo, useState } from 'react'
import { Banknote, CalendarClock, CalendarDays, Wheat, Warehouse, Download, Wallet, Eye, MessageCircle, Package, PackageX, Paperclip, Percent, ShoppingBasket, TriangleAlert, Truck, X } from 'lucide-react'
import { aujourdhui, bornesPeriode, formatDateFr, formatDateLongue, formatFCFA, formatNombre, formatPourcent, libellePeriode } from '../lib/format'
import { RAPPEL_CALCUL, calculsLivraisons, depensesDuMois, indicateurs, capitaliser, coordonnees, initiales, nbJours, observations, reference, sectionsComplementaires, taux } from '../lib/document'
import { calculerInventaire } from '../lib/inventaire'
import { abonnementsPeriode } from '../lib/abonnements'
import { depensesParJour, depensesPayees, depensesPeriode } from '../lib/depenses'
import { estPayee, livraisonsPeriode, montantBoutique, montantLivraison, resumeLignes } from '../lib/livraisons'
import { EnTetePage, Kpi, Modale } from '../components/ui'
import { heureTicket, totalEnCaisse } from '../lib/caisse'
import { wavePeriode } from '../lib/wave'
import { versementsPeriode } from '../lib/versements'
import { retraitsPeriode } from '../lib/fondCaisse'
import { detailRestant, farinePeriode, formatKg, libelleSacs } from '../lib/farine'
import { invendusParProduit } from '../lib/invendus'
import { ACTIVITES, Mots, activiteDepense, activiteProduit, avecPatisserie, libelleActivite, motArticle, titreActivite, vueActivite } from '../lib/activite'

const PERIODES = [
  ['jour', 'Jour'],
  ['semaine', 'Semaine'],
  ['mois', 'Mois'],
  ['perso', 'Personnalisée'],
]

// Calcul du restant et du montant des lignes ayant des livraisons
function TableauCalculs({ calculs, className = 'tableau' }) {
  return (
    <table className={`${className} tableau-calculs`}>
      <thead>
        <tr><th>Produit</th><th>Restant</th><th>Montant boutique</th><th>Livraisons (à part)</th></tr>
      </thead>
      <tbody>
        {calculs.map((c) => (
          <tr key={c.id}><td className="nom fort">{c.nom}</td><td>{c.restant}</td><td>{c.montant}</td><td>{c.livraisons}</td></tr>
        ))}
      </tbody>
    </table>
  )
}

// Pastille « Pâtisserie » (vue Tout) devant le nom d'un produit de pâtisserie
const Pastille = () => <span className="point-activite point-patisserie" title="Pâtisserie" aria-label="Pâtisserie" />
// Légende des couleurs (vue Tout)
const LegendeActivites = () => (
  <p className="legende-activites"><span><span className="point-activite point-boulangerie" /> Boulangerie</span><span><Pastille /> Pâtisserie</span></p>
)

function TableauInventaire({ lignes, total, avecLivre, patisserie = null }) {
  return (
    <table className="tableau tableau-inventaire">
      <thead>
        <tr>
          <th>Produit</th>
          <th className="num">Prix unitaire (FCFA)</th>
          <th className="num">Boutique</th>
          <th className="num">Vendu</th>
          <th className="num">Restant</th>
          {avecLivre && <th className="num">Livré</th>}
          <th className="num">Montant (FCFA)</th>
        </tr>
      </thead>
      <tbody>
        {lignes.length === 0 && (
          <tr><td colSpan="7" className="cellule-vide">Aucune donnée pour cette période.</td></tr>
        )}
        {lignes.map((l) => (
          <tr key={l.id} className={patisserie?.has(l.id) ? 'ligne-patisserie' : undefined}>
            <td className="nom">{patisserie?.has(l.id) && <Pastille />}{l.nom}</td>
            <td className="num">{l.prix == null ? 'variable' : formatNombre(l.prix)}</td>
            <td className="num">{formatNombre(l.fabrique)}</td>
            <td className="num">{formatNombre(l.vendu)}</td>
            <td className={`num${l.restant < 0 ? ' texte-danger' : ''}`}>{formatNombre(l.restant)}</td>
            {avecLivre && <td className="num">{formatNombre(l.livre)}</td>}
            <td className="num fort">{formatNombre(montantBoutique(l))}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td>{avecLivre ? 'Total boutique' : 'Total'}</td>
          <td></td>
          <td className="num">{formatNombre(total.fabrique)}</td>
          <td className="num">{formatNombre(total.vendu)}</td>
          <td className="num">{formatNombre(total.restant)}</td>
          {avecLivre && <td className="num">{formatNombre(total.livre)}</td>}
          <td className="num">{formatNombre(total.montantBrut - total.montantLivre)}</td>
        </tr>
        {avecLivre && <>
          <tr className="ligne-recap"><td colSpan={6}>+ Livraisons</td><td className="num">{formatNombre(total.montantLivre)}</td></tr>
          <tr className="ligne-recap"><td colSpan={6}>Total boutique + livraisons</td><td className="num">{formatNombre(total.montantBrut)}</td></tr>
        </>}
      </tfoot>
    </table>
  )
}

// Livraisons effectuées sur la période (traçabilité par bon)
function TableauLivraisons({ livraisons, total, avecDate, mot = 'pain', className = 'tableau' }) {
  return (
    <table className={className}>
      <thead>
        <tr>
          <th>Bon</th>{avecDate && <th>Date</th>}<th>Client</th><th>{Mots(mot)} livrés</th><th>Paiement</th><th className="num">Montant (FCFA)</th>
        </tr>
      </thead>
      <tbody>
        {livraisons.map((l) => (
          <tr key={l.id}>
            <td className="code">{l.numero}</td>
            {avecDate && <td>{formatDateFr(l.date)}</td>}
            <td className="nom fort">{l.client}</td>
            <td>{resumeLignes(l)}</td>
            <td className={estPayee(l) ? '' : 'discret'}>{estPayee(l) ? 'Payée' : 'Fin de mois'}</td>
            {montantLivraison(l) > 0
              ? <td className="num fort">{formatNombre(montantLivraison(l))}</td>
              : <td className="num fort texte-danger">À encaisser</td>}
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td>Total ({livraisons.length} livraison{livraisons.length > 1 ? 's' : ''})</td>{avecDate && <td></td>}<td></td><td></td><td></td>
          <td className="num">{formatNombre(total)}</td>
        </tr>
      </tfoot>
    </table>
  )
}

// Abonnements en cours sur la période
function TableauAbonnements({ abonnements, total, className = 'tableau' }) {
  return (
    <table className={className}>
      <thead>
        <tr>
          <th>Abonné</th><th>Pains</th><th>Depuis le</th><th className="num">Somme (FCFA)</th>
        </tr>
      </thead>
      <tbody>
        {abonnements.map((a) => (
          <tr key={a.id}>
            <td className="nom fort">{a.nom}</td>
            <td>{a.pains}</td>
            <td>{formatDateFr(a.debut)}</td>
            <td className="num fort">{formatNombre(a.montant)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td>Total ({abonnements.length} abonnement{abonnements.length > 1 ? 's' : ''})</td><td></td><td></td>
          <td className="num">{formatNombre(total)}</td>
        </tr>
      </tfoot>
    </table>
  )
}

// Dépenses de la période (date affichée seulement si la période dépasse un jour)
// Sacs de pains invendus (50 kg) vendus sur la période (compris dans le chiffre d'affaires)
function SacsVendus({ sacs, className = '' }) {
  if (!sacs?.liste.length) return null
  return (
    <div className={`sacs-inventaire ${className}`}>
      <div className="sacs-inventaire-cartes">
        <div><span className="discret">Sacs de 50 kg vendus</span><strong>{formatNombre(sacs.sacs)} <small>sac{sacs.sacs > 1 ? 's' : ''}</small></strong></div>
        <div><span className="discret">Prix total des sacs</span><strong>{formatNombre(sacs.montant)} <small>FCFA</small></strong></div>
      </div>
      <table className={className ? 'doc-tableau' : 'tableau'}>
        <thead><tr><th>Date</th><th className="num">Sacs</th><th className="num">Prix d’un sac</th><th className="num">Total (FCFA)</th></tr></thead>
        <tbody>
          {sacs.liste.map((x) => (
            <tr key={x.id}><td>{formatDateFr(x.date)}</td><td className="num">{formatNombre(x.sacs)}</td><td className="num">{formatNombre(x.prix)}</td><td className="num fort">{formatNombre(x.montant)}</td></tr>
          ))}
        </tbody>
        <tfoot><tr><td>Total</td><td className="num">{formatNombre(sacs.sacs)}</td><td /><td className="num">{formatNombre(sacs.montant)}</td></tr></tfoot>
      </table>
    </div>
  )
}

// Invendus et pertes de la période (devenir des pains restants)
function TableauInvendus({ invendus, className = 'tableau' }) {
  const t = invendus.total
  return (
    <table className={className}>
      <thead>
        <tr>
          <th>Produit</th><th className="num">Jetés</th><th className="num">Donnés</th><th className="num">Mis en sac</th><th className="num">Transformés</th><th className="num">Total invendus</th><th className="num">Pertes (FCFA)</th>
        </tr>
      </thead>
      <tbody>
        {invendus.lignes.map((l) => (
          <tr key={l.nom}>
            <td className="nom fort">{l.nom}</td>
            <td className="num">{formatNombre(l.jete)}</td>
            <td className="num">{formatNombre(l.donne)}</td>
            <td className="num">{formatNombre(l.revendu)}</td>
            <td className="num">{formatNombre(l.transforme)}</td>
            <td className="num fort">{formatNombre(l.total)}</td>
            <td className="num fort">{formatNombre(l.pertes)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td>Total</td>
          <td className="num">{formatNombre(t.jete)}</td>
          <td className="num">{formatNombre(t.donne)}</td>
          <td className="num">{formatNombre(t.revendu)}</td>
          <td className="num">{formatNombre(t.transforme)}</td>
          <td className="num">{formatNombre(t.total)}</td>
          <td className="num">{formatNombre(t.pertes)}</td>
        </tr>
      </tfoot>
    </table>
  )
}

// Dépenses regroupées par jour : une bande avec la date et la somme du jour, puis les achats
function TableauDepenses({ depenses, total, className = 'tableau', libelleTotal = 'Total des dépenses', colorer = false }) {
  return (
    <table className={className}>
      <thead>
        <tr>
          <th>Article</th><th>Quantité</th><th className="num">Somme (FCFA)</th>
        </tr>
      </thead>
      {depenses.length === 0 && (
        <tbody><tr><td colSpan={3} className="cellule-vide">Aucune dépense ce mois-ci.</td></tr></tbody>
      )}
      {depensesParJour(depenses).map((j) => (
        <tbody key={j.date}>
          <tr className="bande-jour">
            <th colSpan={2} scope="rowgroup"><CalendarDays size={14} aria-hidden="true" /> {formatDateLongue(j.date)}</th>
            <td className="num">{formatNombre(j.paye)}</td>
          </tr>
          {j.depenses.map((d) => (
            <tr key={d.id} className={colorer && activiteDepense(d) === 'patisserie' ? 'ligne-patisserie' : undefined}>
              <td className="nom fort">{colorer && activiteDepense(d) === 'patisserie' && <Pastille />}{d.article}</td>
              <td>{d.quantite || '—'}</td>
              <td className="num">{formatNombre(d.montant)}</td>
            </tr>
          ))}
        </tbody>
      ))}
      <tfoot>
        <tr>
          <td>{libelleTotal}</td><td></td>
          <td className="num">{formatNombre(total)}</td>
        </tr>
      </tfoot>
    </table>
  )
}

// Fermetures de caisse : compté, laissé dans la caisse, emporté (et par qui)
function TableauRetraits({ retraits, className = 'tableau' }) {
  const col = retraits.plusieurs
  return (
    <table className={className}>
      <thead>
        <tr>
          <th>Date</th>{col && <th>Caisse</th>}<th className="num">Compté</th><th className="num">Laissé en caisse</th><th className="num">Emporté</th><th>Emporté par</th>
        </tr>
      </thead>
      <tbody>
        {retraits.liste.length === 0 && (
          <tr><td colSpan={col ? 6 : 5} className="cellule-vide">Aucune fermeture de caisse notée sur la période.</td></tr>
        )}
        {retraits.liste.map((r) => (
          <tr key={`${r.date}-${r.activite}`}>
            <td className="nom fort">{formatDateFr(r.date)} <span className="discret">{heureTicket(r.le)}</span></td>
            {col && <td>{libelleActivite(r.activite)}</td>}
            <td className="num">{formatNombre(r.compte)}</td>
            <td className="num">{formatNombre(r.laisse)}</td>
            <td className="num fort">{formatNombre(r.emporte)}</td>
            <td>{r.emportePar || '—'}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td>Total</td>{col && <td></td>}
          <td className="num">{formatNombre(retraits.compte)}</td>
          <td className="num">{formatNombre(retraits.laisse)}</td>
          <td className="num">{formatNombre(retraits.emporte)}</td>
          <td></td>
        </tr>
      </tfoot>
    </table>
  )
}

// Aperçu fidèle du PDF (même structure que lib/pdf.js)
function ApercuDocument({ nomBoulangerie, adresse, telephone, debut, fin, inventaire, abonnements, depenses, depensesMois, livraisons, caisse, retraits, farine, invendus, activite, parActivite, mot = 'pain', patisserie = null }) {
  const { lignes, total } = inventaire
  const sup = sectionsComplementaires(abonnements, depenses, livraisons)
  const avecLivre = total.livre > 0
  const jours = nbJours(debut, fin)
  const coord = coordonnees({ adresse, telephone })
  const kpis = indicateurs(total, caisse, debut === fin, farine, fin, mot)
  return (
    <article className="doc">
      <header className="doc-entete">
        <div className="doc-identite">
          <span className="doc-logo">{initiales(nomBoulangerie)}</span>
          <div>
            <strong>{nomBoulangerie}</strong>
            {(coord.length ? coord : ['Boulangerie']).map((t) => <span key={t}>{t}</span>)}
          </div>
        </div>
        <div className="doc-titre">
          <strong>INVENTAIRE</strong>
          <span>{titreActivite(activite)} · Réf. {reference(debut, fin)}</span>
        </div>
      </header>

      <dl className="doc-infos">
        <div><dt>Période</dt><dd>{capitaliser(libellePeriode(debut, fin))}</dd></div>
        <div><dt>Durée</dt><dd>{jours} jour{jours > 1 ? 's' : ''}</dd></div>
        <div><dt>Produits</dt><dd>{lignes.length} référence{lignes.length > 1 ? 's' : ''}</dd></div>
        <div><dt>Généré le</dt><dd>{formatDateFr(aujourdhui())}</dd></div>
      </dl>

      <div className={`doc-kpis${kpis.length > 4 ? ` doc-kpis-${kpis.length}` : ''}`}>
        {kpis.map(([lib, val, sous, alerte, ton, unite]) => (
          <div key={lib} className={ton ? `doc-kpi-${ton}` : undefined}>
            <span className="doc-etiquette">{lib}</span>
            <strong className={alerte ? 'texte-danger' : ''}>{val}{unite && <em className="doc-kpi-unite"> {unite}</em>}</strong>
            <small>{sous}</small>
          </div>
        ))}
      </div>

      <div className="doc-section"><span className="doc-etiquette">Détail par produit</span><small>Quantités en unités · montants en FCFA</small></div>
      {patisserie && <LegendeActivites />}
      <table className="doc-tableau">
        <thead>
          <tr>
            <th>N°</th><th>Produit</th><th className="num">Prix unit.</th><th className="num">Boutique</th><th className="num">Vendu</th>
            <th className="num">Restant</th>
            {avecLivre && <th className="num">Livré</th>}
            <th className="num">Écoul.</th><th className="num">Montant</th>
          </tr>
        </thead>
        <tbody>
          {lignes.length === 0 && <tr><td colSpan="9" className="cellule-vide">Aucune donnée pour cette période.</td></tr>}
          {lignes.map((l, i) => (
            <tr key={l.id} className={patisserie?.has(l.id) ? 'ligne-patisserie' : undefined}>
              <td className="doc-num">{String(i + 1).padStart(2, '0')}</td>
              <td className="fort">{patisserie?.has(l.id) && <Pastille />}{l.nom}</td>
              <td className="num">{l.prix == null ? 'variable' : formatNombre(l.prix)}</td>
              <td className="num">{formatNombre(l.fabrique)}</td>
              <td className="num">{formatNombre(l.vendu)}</td>
              <td className={`num${l.restant < 0 ? ' texte-danger fort' : ''}`}>{formatNombre(l.restant)}</td>
              {avecLivre && <td className="num">{formatNombre(l.livre)}</td>}
              <td className="num">{formatPourcent(taux(l.vendu, l.fabrique))}</td>
              <td className="num fort">{formatNombre(montantBoutique(l))}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td></td><td>{avecLivre ? 'Total boutique' : 'Total'}</td><td></td>
            <td className="num">{formatNombre(total.fabrique)}</td>
            <td className="num">{formatNombre(total.vendu)}</td>
            <td className="num">{formatNombre(total.restant)}</td>
            {avecLivre && <td className="num">{formatNombre(total.livre)}</td>}
            <td className="num">{formatPourcent(taux(total.vendu, total.fabrique))}</td>
            <td className="num">{formatNombre(total.montantBrut - total.montantLivre)}</td>
          </tr>
          {avecLivre && <>
            <tr className="ligne-recap"><td></td><td colSpan={7}>+ Livraisons</td><td className="num">{formatNombre(total.montantLivre)}</td></tr>
            <tr className="ligne-recap"><td></td><td colSpan={7}>Total boutique + livraisons</td><td className="num">{formatNombre(total.montantBrut)}</td></tr>
          </>}
        </tfoot>
      </table>

      {calculsLivraisons(lignes).length > 0 && (
        <>
          <div className="doc-section doc-section-suite"><span className="doc-etiquette">Calcul des lignes avec livraison</span><small>Comment sont obtenus le restant et le montant</small></div>
          <TableauCalculs calculs={calculsLivraisons(lignes)} className="doc-tableau" />
        </>
      )}

      {sup.avecLivraisons && (
        <>
          <div className="doc-section doc-section-suite"><span className="doc-etiquette">Livraisons de la période</span><small>Bons de livraison effectués</small></div>
          <TableauLivraisons livraisons={sup.livraisons} total={sup.totalLivraisons} avecDate={debut !== fin} mot={mot} className="doc-tableau" />
        </>
      )}

      {(invendus?.lignes.length > 0 || invendus?.sacs.liste.length > 0) && (
        <>
          <div className="doc-section doc-section-suite"><span className="doc-etiquette">Invendus et pertes</span><small>{Mots(mot)} invendus par produit · pertes = jetés + donnés{activite !== 'patisserie' ? ' · sacs vendus (compris dans le chiffre d’affaires)' : ''}</small></div>
          {invendus.lignes.length > 0 && <TableauInvendus invendus={invendus} className="doc-tableau" />}
          <SacsVendus sacs={invendus.sacs} className="doc-sacs" />
        </>
      )}

      {sup.avecAbonnements && (
        <>
          <div className="doc-section doc-section-suite"><span className="doc-etiquette">Abonnements en cours</span><small>Somme payée par abonnement</small></div>
          <TableauAbonnements abonnements={sup.abonnements} total={sup.totalAbonnements} className="doc-tableau" />
        </>
      )}

      {retraits?.liste.length > 0 && (
        <>
          <div className="doc-section doc-section-suite"><span className="doc-etiquette">Fermetures de caisse</span><small>Laissé dans la caisse et emporté, en FCFA</small></div>
          <TableauRetraits retraits={retraits} className="doc-tableau" />
        </>
      )}

      {depensesMois && (
        <>
          <div className="doc-section doc-section-suite"><span className="doc-etiquette">{depensesMois.titre}</span><small>Sommes payées, en FCFA</small></div>
          <TableauDepenses depenses={depensesMois.liste} total={depensesMois.total} libelleTotal="Total des dépenses du mois" className="doc-tableau" colorer={!!patisserie} />
        </>
      )}

      <div className="doc-bas">
        <div className="doc-observations">
          <span className="doc-etiquette">Observations</span>
          <p>{observations(lignes)} {RAPPEL_CALCUL}</p>
        </div>
        <div className="doc-synthese">
          {parActivite?.map((a) => <div key={a.libelle}><span>Ventes {a.libelle}</span><span>{formatFCFA(a.montant)}</span></div>)}
          <div><span>{Mots(mot)} vendus</span><span>{formatNombre(total.vendu)}</span></div>
          {avecLivre && <div><span>{Mots(mot)} livrés</span><span>{formatNombre(total.livre)}</span></div>}
          <div><span>Prix moyen</span><span>{formatFCFA(taux(total.montantBrut, total.sortis))}</span></div>
          {total.repas > 0 && <div><span>Repas du personnel</span><span className="texte-danger">− {formatFCFA(total.repas)}</span></div>}
          {total.wave > 0 && <div><span>Dont payé par Wave</span><span>{formatFCFA(total.wave)}</span></div>}
          {caisse?.versements > 0 && <div><span>Versé par le propriétaire (caisse)</span><span>{formatFCFA(caisse.versements)}</span></div>}
          {retraits?.liste.length > 0 && <div><span>Emporté de la caisse</span><span>{formatFCFA(retraits.emporte)}</span></div>}
          {sup.resteAEncaisser > 0 && (
            <div><span>Livraisons à encaisser</span><span className="texte-danger">{formatFCFA(sup.resteAEncaisser)}</span></div>
          )}
          {sup.avecDepenses && (
            <>
              <div><span>Dépenses de la période{activite && activite !== 'tout' ? ' (hors communes)' : ''}</span><span>{formatFCFA(sup.totalDepenses)}</span></div>
              <div>
                <span>Résultat (ventes − dépenses)</span>
                <span className={total.montant - sup.totalDepenses < 0 ? 'texte-danger' : 'texte-succes'}>
                  {total.montant - sup.totalDepenses > 0 ? '+' : ''}{formatFCFA(total.montant - sup.totalDepenses)}
                </span>
              </div>
            </>
          )}
          <div className="doc-total">
            <span className="doc-etiquette">Total vendu</span>
            <strong>{formatFCFA(total.montant)}</strong>
          </div>
        </div>
      </div>

      <div className="doc-signatures">
        {['Établi par', 'Visa du responsable'].map((t) => (
          <div key={t}><span className="doc-etiquette">{t}</span><small>Nom, date et signature</small></div>
        ))}
      </div>

      <footer className="doc-pied">
        <span>{nomBoulangerie} · Inventaire {reference(debut, fin)}</span>
        <span>Document généré automatiquement</span>
        <span>Page 1 / 1</span>
      </footer>
    </article>
  )
}

// Inventaire par période + aperçu et export PDF
export default function Inventaire({ donnees }) {
  const mot = motArticle(donnees)
  // Vue « Tout » : produits de pâtisserie colorés aux couleurs de la Pâtisserie
  const patisserie = useMemo(() => {
    const complet = donnees.complet || donnees
    if (donnees.activite !== 'tout' || !avecPatisserie(complet)) return null
    return new Set(complet.produits.filter((p) => activiteProduit(p) === 'patisserie').map((p) => p.id))
  }, [donnees])
  const [type, setType] = useState('jour')
  const [ref, setRef] = useState(aujourdhui())
  const [debutPerso, setDebutPerso] = useState(aujourdhui())
  const [finPerso, setFinPerso] = useState(aujourdhui())
  const [apercu, setApercu] = useState(false)
  const [generation, setGeneration] = useState(false)

  const { debut, fin } = bornesPeriode(type, ref, debutPerso, finPerso)
  const inventaire = useMemo(() => calculerInventaire(donnees, debut, fin), [donnees, debut, fin])
  // Caisse : espèces comptées + paiements Wave (commun, absent d'une activité seule)
  const wave = wavePeriode(donnees, debut, fin)
  const caisse = { ...totalEnCaisse(donnees, debut, fin), wave: wave.total, waveJours: wave.jours, versements: versementsPeriode(donnees, debut, fin).total }
  const farine = farinePeriode(donnees, debut, fin)
  // Fermetures de caisse (laissé / emporté) de la période, pour la traçabilité
  const retraits = useMemo(() => {
    const r = retraitsPeriode(donnees, debut, fin)
    return { ...r, plusieurs: new Set(r.liste.map((x) => x.activite)).size > 1 || (donnees.activite === 'tout' && avecPatisserie(donnees.complet || donnees)) }
  }, [donnees, debut, fin])
  const invendus = useMemo(() => invendusParProduit(donnees, debut, fin), [donnees, debut, fin])
  const { lignes, total } = inventaire
  const abonnements = useMemo(() => abonnementsPeriode(donnees, debut, fin), [donnees, debut, fin])
  const depenses = useMemo(
    // Sommes payées seulement (à acheter exclu, partiellement = somme déjà payée)
    // Sans pâtisserie, la vue Boulangerie est toute l'activité : ses dépenses comptent
    () => {
      const complet = donnees.complet || donnees
      const source = avecPatisserie(complet) || donnees.activite === 'patisserie' ? donnees : complet
      return depensesPayees(depensesPeriode(source, debut, fin)).sort((a, b) => b.date.localeCompare(a.date))
    },
    [donnees, debut, fin],
  )
  const livraisons = useMemo(
    // du plus récent au plus ancien, comme les dépenses et les fermetures de caisse
    () => livraisonsPeriode(donnees, debut, fin).filter((l) => l.statut === 'livree').reverse(),
    [donnees, debut, fin],
  )
  const sup = sectionsComplementaires(abonnements, depenses, livraisons)
  const avecLivre = total.livre > 0
  const nom = donnees.parametres.nomBoulangerie
  // Dépenses du mois : toujours listées (le résultat reste celui de la période)
  // Vue d'une activité : ses dépenses (les dépenses communes ne comptent que dans « Tout »)
  const depensesMois = useMemo(() => {
    const dm = depensesDuMois(donnees, debut, fin)
    const seule = donnees.activite && donnees.activite !== 'tout'
    return { ...dm, communes: false, titre: seule ? `${dm.titre} · ${titreActivite(donnees.activite)}` : dm.titre }
  }, [donnees, debut, fin])
  // Vue « Tout » : sous-totaux de la boulangerie et de la pâtisserie
  const parActivite = useMemo(() => {
    const complet = donnees.complet || donnees
    if (donnees.activite !== 'tout' || !avecPatisserie(complet)) return null
    return ACTIVITES.map((a) => ({ libelle: a.libelle, montant: calculerInventaire(vueActivite(complet, a.id), debut, fin).total.montant }))
  }, [donnees, debut, fin])
  const fermer = useCallback(() => setApercu(false), [])
  const [aideWhatsApp, setAideWhatsApp] = useState(false)
  const [erreurPDF, setErreurPDF] = useState(false)

  // Préchargement du module PDF : le partage doit suivre le clic sans délai
  // (sinon certains navigateurs, dont Safari sur iPhone, refusent le partage).
  useEffect(() => {
    import('../lib/pdf').catch(() => {})
  }, [])

  const params = {
    nomBoulangerie: nom,
    adresse: donnees.parametres.adresse,
    telephone: donnees.parametres.telephone,
    debut,
    fin,
    inventaire,
    abonnements,
    depenses,
    depensesMois,
    livraisons,
    caisse,
    retraits,
    farine,
    invendus,
    activite: donnees.activite,
    parActivite,
    mot,
    patisserie,
  }

  async function avecPDF(action) {
    setGeneration(true)
    setErreurPDF(false)
    try {
      await action(await import('../lib/pdf'))
    } catch (e) {
      console.error('Génération du PDF impossible', e)
      setErreurPDF(true)
    } finally {
      setGeneration(false)
    }
  }

  const telecharger = () => avecPDF(({ telechargerPDF }) => telechargerPDF(params))

  const envoyerWhatsApp = () =>
    avecPDF(async ({ partagerPDF }) => {
      const resultat = await partagerPDF(params)
      setAideWhatsApp(resultat === 'repli')
    })

  const boutonWhatsApp = (
    <button className="btn btn-whatsapp" onClick={envoyerWhatsApp} disabled={generation}>
      <MessageCircle size={16} /> Envoyer sur WhatsApp
    </button>
  )

  return (
    <>
      <EnTetePage titre={donnees.activite === 'tout' ? 'Inventaire général' : `Inventaire ${libelleActivite(donnees.activite)}`} sousTitre={`Période : ${libellePeriode(debut, fin)}`}>
        <button className="btn btn-secondaire" onClick={() => setApercu(true)}>
          <Eye size={16} /> Aperçu
        </button>
        <button className="btn btn-secondaire" onClick={telecharger} disabled={generation}>
          <Download size={16} /> Télécharger le PDF
        </button>
        {boutonWhatsApp}
      </EnTetePage>

      {erreurPDF && (
        <div className="alerte alerte-danger" role="alert">
          <TriangleAlert size={18} />
          <div>
            <strong>Le PDF n’a pas pu être généré</strong>
            <p>Rechargez la page (Ctrl + F5 sur ordinateur) puis réessayez.</p>
          </div>
        </div>
      )}

      {aideWhatsApp && (
        <div className="alerte alerte-info" role="status">
          <Paperclip size={18} />
          <div>
            <strong>PDF téléchargé, WhatsApp ouvert avec le résumé</strong>
            <p>Choisissez le contact, puis joignez le fichier {`inventaire_${aujourdhui()}.pdf`} avec le trombone (📎 → Document).</p>
          </div>
          <button className="btn-icone" onClick={() => setAideWhatsApp(false)} aria-label="Fermer"><X size={16} /></button>
        </div>
      )}

      <section className="carte barre-periode">
        <div className="segment" role="tablist" aria-label="Période">
          {PERIODES.map(([v, l]) => (
            <button key={v} role="tab" aria-selected={type === v} onClick={() => setType(v)}>{l}</button>
          ))}
        </div>
        {type === 'perso' ? (
          <div className="plage-dates">
            <label className="champ-en-ligne">Du <input type="date" value={debutPerso} onChange={(e) => e.target.value && setDebutPerso(e.target.value)} /></label>
            <label className="champ-en-ligne">Au <input type="date" value={finPerso} onChange={(e) => e.target.value && setFinPerso(e.target.value)} /></label>
          </div>
        ) : (
          <label className="champ-en-ligne">
            {type === 'jour' ? 'Jour' : type === 'semaine' ? 'Semaine du' : 'Mois de'}
            <input type="date" value={ref} onChange={(e) => e.target.value && setRef(e.target.value)} />
          </label>
        )}
      </section>

      <div className="grille-kpi grille-kpi-7">
        <Kpi accent libelle="Total vendu" valeur={formatNombre(total.montant)} unite="FCFA" icone={Banknote}
          detail={(total.repas > 0 || total.wave > 0) && <span className="discret">{[total.repas > 0 && `Après ${formatFCFA(total.repas)} de repas du personnel`, total.wave > 0 && `dont ${formatFCFA(total.wave)} par Wave`].filter(Boolean).join(' · ')}</span>} />
        <Kpi libelle={`${Mots(mot)} vendus`} valeur={formatNombre(total.vendu)} unite={`/ ${formatNombre(total.fabrique)}`} icone={ShoppingBasket}
          detail={avecLivre && <span className="discret">+ {formatNombre(total.livre)} livrés aux clients</span>} />
        <Kpi libelle="Stock restant" valeur={formatNombre(total.restant)} unite={`${mot}s`} icone={Package} />
        <Kpi libelle="Écoulement" valeur={formatPourcent(total.fabrique ? Math.min(1, (total.vendu + total.livreBoutique) / total.fabrique) : 0)} icone={Percent} />
        <Kpi libelle="Farine utilisée" valeur={farine.jours ? formatKg(farine.kg) : '-'} unite={farine.jours ? 'kg' : undefined} icone={Wheat}
          detail={
            <span className="discret">
              {!farine.jours ? 'Non saisie (Saisie journalière)' : farine.patisserie > 0 ? `Boulangerie ${formatKg(farine.boulangerie)} · pâtisserie ${formatKg(farine.patisserie)}` : debut === fin ? libelleSacs(farine.kg) : `Sur ${farine.jours} jour${farine.jours > 1 ? 's' : ''}`}
            </span>
          } />
        <Kpi libelle="Farine restante" valeur={farine.restant != null ? formatKg(farine.restant) : '-'} unite={farine.restant != null ? 'kg' : undefined} icone={Warehouse}
          detail={<span className="discret">{farine.restant == null ? 'Stock inconnu (Saisie journalière)' : `${detailRestant(farine, fin)} · en stock`}</span>} />
        {caisse.waveJours ? (
          <Kpi ton="bleu" libelle="Total encaissé par Wave" valeur={formatNombre(caisse.wave)} unite="FCFA" icone={Wallet}
            detail={<span className="discret">{caisse.jours ? `+ espèces ${formatFCFA(caisse.montant)} · total ${formatFCFA(caisse.montant + caisse.wave)}` : 'Espèces non comptées'}</span>} />
        ) : (
        <Kpi ton="bleu" libelle="Total en caisse" valeur={caisse.jours ? formatNombre(caisse.montant) : '-'} unite={caisse.jours ? 'FCFA' : undefined} icone={Wallet}
          detail={<span className="discret">{!caisse.jours ? 'Aucun comptage sur la période' : debut === fin ? `Compté à ${heureTicket(caisse.dernier.le)}` : `Dernier comptage de ${caisse.jours} jour${caisse.jours > 1 ? 's' : ''}`}</span>} />
        )}
      </div>

      <section className="carte">
        <div className="carte-entete">
          <div>
            <h2>Détail par produit</h2>
            <p>
              {avecLivre
                ? `Stock restant = boutique − vendu − livraisons prises dans la boutique · Livré = ${mot}s livrés aux clients · Montant = ventes de la boutique ; les livraisons sont ajoutées sous le total`
                : 'Stock restant = boutique − vendu · Montant = vendu × prix au moment de la vente'}
            </p>
          </div>
        </div>
        <div className="tableau-conteneur">
          {patisserie && <LegendeActivites />}
          <TableauInventaire lignes={lignes} total={total} avecLivre={avecLivre} patisserie={patisserie} />
        </div>
        {calculsLivraisons(lignes).length > 0 && (
          <div className="calcul-restant">
            <strong>Calcul des lignes avec livraison</strong>
            <div className="tableau-conteneur">
              <TableauCalculs calculs={calculsLivraisons(lignes)} />
            </div>
          </div>
        )}
      </section>

      {sup.avecLivraisons && (
        <section className="carte">
          <div className="carte-entete">
            <div className="titre-icone">
              <span className="kpi-icone"><Truck size={18} /></span>
              <div>
                <h2>Livraisons de la période</h2>
                <p>
                  {livraisons.length} livraison{livraisons.length > 1 ? 's' : ''} effectuée{livraisons.length > 1 ? 's' : ''} · total {formatFCFA(sup.totalLivraisons)}
                  {sup.resteAEncaisser > 0 && <> · <strong className="texte-danger">{formatFCFA(sup.resteAEncaisser)} à encaisser</strong></>}
                </p>
              </div>
            </div>
          </div>
          <div className="tableau-conteneur">
            <TableauLivraisons livraisons={livraisons} total={sup.totalLivraisons} avecDate={debut !== fin} mot={mot} />
          </div>
        </section>
      )}

      {(invendus.lignes.length > 0 || invendus.sacs.liste.length > 0) && (
        <section className="carte">
          <div className="carte-entete">
            <div className="titre-icone">
              <span className="kpi-icone"><PackageX size={18} /></span>
              <div>
                <h2>Invendus et pertes</h2>
                <p>
                  {Mots(mot)} invendus par produit (saisis dans la Saisie journalière) : {formatNombre(invendus.total.total)} · pertes (jetés + donnés) : {formatFCFA(invendus.total.pertes)}
                </p>
              </div>
            </div>
          </div>
          {invendus.lignes.length > 0 && (
            <div className="tableau-conteneur">
              <TableauInvendus invendus={invendus} />
            </div>
          )}
          <SacsVendus sacs={invendus.sacs} />
        </section>
      )}

      {sup.avecAbonnements && (
        <section className="carte">
          <div className="carte-entete">
            <div className="titre-icone">
              <span className="kpi-icone"><CalendarClock size={18} /></span>
              <div>
                <h2>Abonnements en cours</h2>
                <p>{abonnements.length} abonnement{abonnements.length > 1 ? 's' : ''} actif{abonnements.length > 1 ? 's' : ''} sur la période · total {formatFCFA(sup.totalAbonnements)}</p>
              </div>
            </div>
          </div>
          <div className="tableau-conteneur">
            <TableauAbonnements abonnements={abonnements} total={sup.totalAbonnements} />
          </div>
        </section>
      )}

      <section className="carte">
        <div className="carte-entete">
          <div className="titre-icone">
            <span className="kpi-icone"><Banknote size={18} /></span>
            <div>
              <h2>Fermetures de caisse</h2>
              <p>
                {retraits.liste.length
                  ? <>{retraits.liste.length} fermeture{retraits.liste.length > 1 ? 's' : ''} · laissé dans la caisse {formatFCFA(retraits.laisse)} · <strong>emporté {formatFCFA(retraits.emporte)}</strong></>
                  : 'Notez la somme laissée dans la caisse en fin de journée (Tableau de bord → Total de caisse → Fermeture de la caisse).'}
              </p>
            </div>
          </div>
        </div>
        <div className="tableau-conteneur">
          <TableauRetraits retraits={retraits} />
        </div>
      </section>

      <section className="carte">
        <div className="carte-entete">
          <div className="titre-icone">
            <span className="kpi-icone"><Wallet size={18} /></span>
            <div>
              <h2>{depensesMois.titre}</h2>
              <p>
                {depensesMois.liste.length} dépense{depensesMois.liste.length > 1 ? 's' : ''} payée{depensesMois.liste.length > 1 ? 's' : ''} · total {formatFCFA(depensesMois.total)}
                {depensesMois.communes ? (
                  <> · communes à la boulangerie et à la pâtisserie (résultat dans la vue « Tout »)</>
                ) : (
                  <>
                    {!depensesMois.memeQuePeriode && <> · dont {formatFCFA(sup.totalDepenses)} sur la période</>}
                    {' '}· résultat {depensesMois.memeQuePeriode ? '' : 'de la période '}
                    <strong className={total.montant - sup.totalDepenses < 0 ? 'texte-danger' : 'texte-succes'}>
                      {total.montant - sup.totalDepenses > 0 ? '+' : ''}{formatFCFA(total.montant - sup.totalDepenses)}
                    </strong>
                  </>
                )}
              </p>
            </div>
          </div>
        </div>
        <div className="tableau-conteneur">
          <TableauDepenses depenses={depensesMois.liste} total={depensesMois.total} libelleTotal="Total des dépenses du mois" colorer={!!patisserie} />
        </div>
      </section>

      <Modale
        ouverte={apercu}
        large
        titre="Aperçu du document PDF"
        onFermer={fermer}
        pied={
          <>
            <span className="discret pied-info">Format A4 · inventaire_{aujourdhui()}.pdf</span>
            <button className="btn btn-secondaire" onClick={fermer}>Fermer</button>
            <button className="btn btn-secondaire" onClick={telecharger} disabled={generation}>
              <Download size={16} /> Télécharger le PDF
            </button>
            {boutonWhatsApp}
          </>
        }
      >
        <div className="apercu-fond">
          <ApercuDocument {...params} />
        </div>
      </Modale>
    </>
  )
}
