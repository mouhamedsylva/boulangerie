import { aujourdhui, formatDateFr, formatDateLongue, formatFCFA, formatNombre, formatPourcent } from '../lib/format'
import { formatKg, texteFarineUtilisee } from '../lib/farine'
import { coordonnees, initiales } from '../lib/document'
import { evolution } from '../lib/rapportMois'

const signe = (n) => (n > 0 ? '+ ' : n < 0 ? '− ' : '') + formatFCFA(Math.abs(n))

// Ventes jour par jour : une seule série (barres), meilleur jour étiqueté
export function GraphiqueVentesJour({ parJour, meilleur }) {
  const n = parJour.length
  if (!n || parJour.every((j) => j.ventes === 0)) return <p className="discret rapport-vide">Aucune vente enregistrée ce mois-ci.</p>
  const L = 700
  const H = 150
  const haut = 22
  const bas = 20
  const max = Math.max(...parJour.map((j) => j.ventes))
  const pas = L / Math.max(n, 7)
  const largeur = Math.min(26, pas * 0.62)
  const echelle = (v) => ((H - haut - bas) * v) / max
  return (
    <svg className="rapport-graphique" viewBox={`0 0 ${L} ${H}`} role="img" aria-label="Ventes par jour du mois">
      <line x1="0" x2={L} y1={H - bas} y2={H - bas} className="axe" />
      {parJour.map((j, i) => {
        const x = i * pas + (pas - largeur) / 2
        const h = Math.max(j.ventes ? 2 : 0, echelle(j.ventes))
        const y = H - bas - h
        const jour = Number(j.date.slice(8))
        const estMeilleur = meilleur?.date === j.date
        return (
          <g key={j.date}>
            <title>{`${formatDateLongue(j.date)} : ${formatFCFA(j.ventes)}`}</title>
            <rect x={i * pas} y="0" width={pas} height={H} className="zone" />
            {h > 0 && <path className={estMeilleur ? 'barre meilleure' : 'barre'} d={`M${x},${H - bas} V${y + 3} Q${x},${y} ${x + 3},${y} H${x + largeur - 3} Q${x + largeur},${y} ${x + largeur},${y + 3} V${H - bas} Z`} />}
            {estMeilleur && <text x={x + largeur / 2} y={y - 6} className="valeur">{formatNombre(j.ventes)}</text>}
            {(n <= 16 || jour % 2 === 1) && <text x={x + largeur / 2} y={H - 6} className="jour">{jour}</text>}
          </g>
        )
      })}
    </svg>
  )
}

// Document « Rapport mensuel » : même charte que l'inventaire et son PDF
export default function RapportMoisDocument({ r }) {
  const v = r.ventes
  const coord = coordonnees({ adresse: r.adresse, telephone: r.telephone })
  const evo = r.precedent ? evolution(v.total, r.precedent.ventes) : null
  const kpis = [
    ['Ventes du mois', formatNombre(v.total), evo != null ? `${evo > 0 ? '+' : ''}${evo} % vs mois précédent` : 'Chiffre d’affaires total', 'FCFA'],
    ['Dépenses payées', formatNombre(r.depenses.total), `${r.depenses.nombre} achat${r.depenses.nombre > 1 ? 's' : ''}`, 'FCFA'],
    ['Résultat', (r.resultat > 0 ? '+' : r.resultat < 0 ? '−' : '') + formatNombre(Math.abs(r.resultat)), r.resultat >= 0 ? 'Bénéfice' : 'Déficit', 'FCFA', r.resultat < 0 ? 'danger' : 'succes'],
    [`${r.mot === 'produit' ? 'Produits' : 'Pains'} vendus`, formatNombre(r.pains.vendu), `${r.pains.livre ? `+ ${formatNombre(r.pains.livre)} livrés · ` : ''}écoulement ${formatPourcent(r.pains.ecoulement)}`, 'en boutique'],
  ]
  const composition = [
    ['Ventes boutique', `${formatNombre(r.pains.vendu)} ${r.mot || 'pain'}s${v.wave ? ' · en espèces' : ''}`, v.boutique - (v.wave || 0)],
    ...(v.livraisons || r.pains.livre ? [['Livraisons aux clients', `${formatNombre(r.pains.livre)} ${r.mot || 'pain'}s`, v.livraisons]] : []),
    ...(v.revente ? [['Revente d’invendus', `${formatNombre(r.pains.revendu)} ${r.mot || 'pain'}s`, v.revente]] : []),
    ...(v.sacs ? [['Sacs de pains invendus', `${formatNombre(r.pains.sacs)} sac${r.pains.sacs > 1 ? 's' : ''}`, v.sacs]] : []),
    ...(v.wave ? [['Payé par Wave', `${r.mot || 'pain'}s vendus payés par Wave`, v.wave]] : []),
    ...(v.repas ? [['Repas du personnel', 'retiré des ventes', -v.repas]] : []),
  ]
  const postes = r.depenses.postes.slice(0, 8)
  const autres = r.depenses.postes.slice(8).reduce((t, p) => t + p.montant, 0)

  return (
    <article className="doc doc-rapport">
      <header className="doc-entete">
        <div className="doc-identite">
          <span className="doc-logo">{initiales(r.nomBoulangerie)}</span>
          <div>
            <strong>{r.nomBoulangerie}</strong>
            {(coord.length ? coord : ['Boulangerie']).map((t) => <span key={t}>{t}</span>)}
          </div>
        </div>
        <div className="doc-titre">
          <strong>RAPPORT MENSUEL</strong>
          <span>{r.libelleMois} · Réf. {r.reference}</span>
        </div>
      </header>

      <dl className="doc-infos">
        <div><dt>Mois</dt><dd>{r.libelleMois}{r.moisEnCours ? ' (en cours)' : ''}</dd></div>
        <div><dt>Activité</dt><dd>{r.jours} jour{r.jours > 1 ? 's' : ''}</dd></div>
        <div><dt>Clôtures</dt><dd>{r.clotures} / {r.jours}</dd></div>
        <div><dt>Établi le</dt><dd>{formatDateFr(aujourdhui())}</dd></div>
      </dl>

      <div className="doc-kpis">
        {kpis.map(([lib, val, sous, unite, ton]) => (
          <div key={lib} className={ton ? `doc-kpi-${ton}` : undefined}>
            <span className="doc-etiquette">{lib}</span>
            <strong>{val}{unite && <em className="doc-kpi-unite"> {unite}</em>}</strong>
            <small>{sous}</small>
          </div>
        ))}
      </div>

      <div className="doc-section"><span className="doc-etiquette">Ventes jour par jour</span><small>En FCFA · moyenne {formatFCFA(v.moyenne)} par jour de vente{r.meilleur ? ` · meilleur jour le ${formatDateFr(r.meilleur.date)}` : ''}</small></div>
      <GraphiqueVentesJour parJour={r.parJour} meilleur={r.meilleur} />

      <div className="rapport-colonnes">
        <div>
          <div className="doc-section doc-section-suite"><span className="doc-etiquette">Composition des ventes</span><small>FCFA</small></div>
          <table className="doc-tableau doc-tableau-leger">
            <tbody>
              {composition.map(([lib, detail, montant]) => (
                <tr key={lib}>
                  <td className="fort">{lib}<span className="rapport-detail">{detail}</span></td>
                  <td className={`num${montant < 0 ? ' texte-danger' : ''}`}>{montant < 0 ? `− ${formatNombre(-montant)}` : formatNombre(montant)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><td>Total des ventes</td><td className="num">{formatNombre(v.total)}</td></tr>
            </tfoot>
          </table>
          {r.parActivite && (
            <p className="rapport-note">{r.parActivite.map((a) => `${a.libelle} : ${formatFCFA(a.montant)}`).join(' · ')}</p>
          )}
        </div>
        <div>
          <div className="doc-section doc-section-suite"><span className="doc-etiquette">Caisse et production</span><small>Mois complet</small></div>
          <dl className="rapport-liste">
            <div><dt>Espèces comptées</dt><dd>{r.caisse.especes == null ? 'Aucun comptage' : formatFCFA(r.caisse.especes)}</dd></div>
            {r.caisse.wave > 0 && <div><dt>Reçu par Wave</dt><dd>{formatFCFA(r.caisse.wave)}</dd></div>}
            <div className="fort"><dt>Total encaissé</dt><dd>{formatFCFA(r.caisse.encaisse)}</dd></div>
            {r.caisse.versements > 0 && <div><dt>Versé par le propriétaire</dt><dd>{formatFCFA(r.caisse.versements)}</dd></div>}
            {r.caisse.fermetures > 0 && <div><dt>Emporté de la caisse</dt><dd>{formatFCFA(r.caisse.emporte)}</dd></div>}
            {r.livraisons.aEncaisser > 0 && <div><dt>Livraisons à encaisser</dt><dd className="texte-danger">{formatFCFA(r.livraisons.aEncaisser)}</dd></div>}
            <div><dt>{r.mot === 'produit' ? 'Produits' : 'Pains'} mis en vente</dt><dd>{formatNombre(r.pains.fabrique)}</dd></div>
            <div><dt>Farine utilisée</dt><dd>{texteFarineUtilisee(r.farine)}{r.farine.restant != null ? ` · reste ${formatKg(r.farine.restant)} kg` : ''}</dd></div>
            <div><dt>Invendus</dt><dd>{formatNombre(r.invendus.restant)} {r.mot || 'pain'}s{r.invendus.valeurPerdue > 0 ? ` · pertes ${formatFCFA(r.invendus.valeurPerdue)}` : ''}</dd></div>
          </dl>
        </div>
      </div>

      {r.produits.length > 0 && (
        <>
          <div className="doc-section doc-section-suite"><span className="doc-etiquette">Ventes par produit</span><small>Quantités en unités · montants en FCFA</small></div>
          <table className="doc-tableau">
            <thead>
              <tr><th>Produit</th><th className="num">Boutique</th><th className="num">Vendu</th><th className="num">Livré</th><th className="num">Restant</th><th className="num">Montant</th><th className="num">Part</th></tr>
            </thead>
            <tbody>
              {r.produits.map((p) => (
                <tr key={p.nom}>
                  <td className="fort">{p.nom}</td>
                  <td className="num">{formatNombre(p.fabrique)}</td>
                  <td className="num">{formatNombre(p.vendu)}</td>
                  <td className="num">{formatNombre(p.livre)}</td>
                  <td className="num">{formatNombre(p.restant)}</td>
                  <td className="num fort">{formatNombre(p.montant)}</td>
                  <td className="num">{formatPourcent(r.ventes.total ? p.montant / (v.boutique + v.livraisons + v.revente || 1) : 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <div className="doc-section doc-section-suite"><span className="doc-etiquette">Dépenses par poste</span><small>Sommes payées, en FCFA</small></div>
      {postes.length === 0 ? (
        <p className="discret rapport-vide">Aucune dépense payée ce mois-ci.</p>
      ) : (
        <table className="doc-tableau">
          <thead><tr><th>Poste</th><th className="num">Achats</th><th className="rapport-col-barre">Part</th><th className="num">Montant</th></tr></thead>
          <tbody>
            {postes.map((p) => (
              <tr key={p.article}>
                <td className="fort">{p.article}</td>
                <td className="num">{p.achats}</td>
                <td className="rapport-col-barre">
                  <span className="rapport-barre"><span style={{ width: `${(p.montant / r.depenses.total) * 100}%` }} /></span>
                  <span className="rapport-pct">{formatPourcent(p.montant / r.depenses.total)}</span>
                </td>
                <td className="num fort">{formatNombre(p.montant)}</td>
              </tr>
            ))}
            {autres > 0 && (
              <tr><td>Autres postes ({r.depenses.postes.length - 8})</td><td></td><td className="rapport-col-barre"><span className="rapport-pct">{formatPourcent(autres / r.depenses.total)}</span></td><td className="num">{formatNombre(autres)}</td></tr>
            )}
          </tbody>
          <tfoot>
            <tr><td>Total payé</td><td></td><td></td><td className="num">{formatNombre(r.depenses.total)}</td></tr>
            {r.depenses.resteAAcheter > 0 && <tr className="doc-ligne-secondaire"><td>Reste à acheter (prévu)</td><td></td><td></td><td className="num">{formatNombre(r.depenses.resteAAcheter)}</td></tr>}
          </tfoot>
        </table>
      )}

      <div className="doc-bas">
        <div className="doc-observations">
          <span className="doc-etiquette">À retenir</span>
          <ul className="rapport-observations">
            {r.observations.map((o) => <li key={o}>{o}</li>)}
          </ul>
        </div>
        <div className="doc-synthese">
          <div><span>Ventes du mois</span><span>{formatFCFA(v.total)}</span></div>
          <div><span>Dépenses payées</span><span>− {formatFCFA(r.depenses.total)}</span></div>
          {r.couverture != null && <div><span>Dépenses couvertes par les ventes</span><span className={r.couverture < 1 ? 'texte-danger' : 'texte-succes'}>{formatPourcent(r.couverture)}</span></div>}
          {r.precedent && <div><span>Résultat du mois précédent</span><span>{signe(r.precedent.resultat)}</span></div>}
          <div className={`doc-total${r.resultat < 0 ? ' doc-total-negatif' : ''}`}>
            <span className="doc-etiquette">Résultat du mois</span>
            <strong>{signe(r.resultat)}</strong>
          </div>
        </div>
      </div>

      <div className="doc-signatures">
        {['Établi par', 'Visa du propriétaire'].map((t) => (
          <div key={t}><span className="doc-etiquette">{t}</span><small>Nom, date et signature</small></div>
        ))}
      </div>

      <footer className="doc-pied">
        <span>{r.nomBoulangerie} · Rapport {r.reference}</span>
        <span>Document généré automatiquement</span>
        <span>{r.libelleMois}</span>
      </footer>
    </article>
  )
}
