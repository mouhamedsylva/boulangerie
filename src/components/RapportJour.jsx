import { aujourdhui, formatDateFr, formatFCFA, formatNombre, formatPourcent } from '../lib/format'
import { heureTicket } from '../lib/caisse'
import { coordonnees, initiales } from '../lib/document'
import { caisseJour, compositionJour, kpisJour } from '../lib/rapportJour'

const signe = (n) => (n > 0 ? '+ ' : n < 0 ? '− ' : '') + formatFCFA(Math.abs(n))
const pluriel = (n, mot) => `${formatNombre(n)} ${mot}${n > 1 ? 's' : ''}`

// Document « Rapport journalier » : même charte que le rapport mensuel et l'inventaire
export default function RapportJourDocument({ r }) {
  const coord = coordonnees({ adresse: r.adresse, telephone: r.telephone })
  const composition = compositionJour(r)
  const statut = r.cloture ? `Clôturée à ${heureTicket(r.cloture.le)}` : 'Non clôturée'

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
          <strong>RAPPORT JOURNALIER</strong>
          <span>{formatDateFr(r.date)} · Réf. {r.reference}</span>
        </div>
      </header>

      <dl className="doc-infos">
        <div><dt>Journée</dt><dd>{r.libelleDate}</dd></div>
        <div><dt>Statut</dt><dd className={r.cloture ? undefined : 'texte-danger'}>{statut}</dd></div>
        <div><dt>Production</dt><dd>{pluriel(r.production.fabrique, r.mot || 'pain')}</dd></div>
        <div><dt>Établi le</dt><dd>{formatDateFr(aujourdhui())}</dd></div>
      </dl>

      <div className="doc-kpis">
        {kpisJour(r).map(([lib, val, unite, sous, ton]) => (
          <div key={lib} className={ton ? `doc-kpi-${ton}` : undefined}>
            <span className="doc-etiquette">{lib}</span>
            <strong>{val}{unite && <em className="doc-kpi-unite"> {unite}</em>}</strong>
            <small>{sous}</small>
          </div>
        ))}
      </div>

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
              <tr><td>Total des ventes</td><td className="num">{formatNombre(r.ventes)}</td></tr>
            </tfoot>
          </table>
          {r.activites && (
            <p className="rapport-note">
              {r.activites.map((a) => `${a.libelle} : ${formatFCFA(a.ventes)}${a.compte == null ? ' (caisse non comptée)' : ` (caisse ${formatFCFA(a.compte)}, écart ${signe(a.ecart)})`}`).join(' · ')}
            </p>
          )}
        </div>
        <div>
          <div className="doc-section doc-section-suite"><span className="doc-etiquette">Caisse et production</span><small>{r.caisse.le ? `Comptée à ${heureTicket(r.caisse.le)}` : 'Journée'}</small></div>
          <dl className="rapport-liste">
            {caisseJour(r).map(([lib, val, style]) => (
              <div key={lib} className={style === 'fort' ? 'fort' : undefined}>
                <dt>{lib}</dt>
                <dd className={style === 'danger' ? 'texte-danger' : style === 'succes' ? 'texte-succes' : undefined}>{val}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {r.produits.length > 0 && (
        <>
          <div className="doc-section doc-section-suite"><span className="doc-etiquette">Ventes par produit</span><small>Quantités en unités · montants en FCFA · écoulement {formatPourcent(r.ecoulement)}</small></div>
          <table className="doc-tableau">
            <thead>
              <tr><th>Produit</th><th className="num">Boutique</th><th className="num">Vendu</th><th className="num">Livré</th><th className="num">Restant</th><th className="num">Montant</th></tr>
            </thead>
            <tbody>
              {r.produits.map((p) => (
                <tr key={p.nom}>
                  <td className="fort">{p.nom}</td>
                  <td className="num">{formatNombre(p.fabrique)}</td>
                  <td className="num">{formatNombre(p.vendu)}</td>
                  <td className="num">{formatNombre(p.livre)}</td>
                  <td className={`num${p.restant < 0 ? ' texte-danger' : ''}`}>{formatNombre(p.restant)}</td>
                  <td className="num fort">{formatNombre(p.montant)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {r.listeLivraisons.length > 0 && (
        <>
          <div className="doc-section doc-section-suite"><span className="doc-etiquette">Livraisons du jour</span><small>Payées en fin de mois, sauf règlement indiqué</small></div>
          <table className="doc-tableau">
            <thead>
              <tr><th>N°</th><th>Client</th><th>Origine des {r.mot || 'pain'}s</th><th className="num">{r.mot === 'produit' ? 'Produits' : 'Pains'}</th><th className="num">Montant</th><th>Règlement</th></tr>
            </thead>
            <tbody>
              {r.listeLivraisons.map((l) => (
                <tr key={l.id}>
                  <td>{l.numero || '—'}</td>
                  <td className="fort">{l.client}</td>
                  <td>{l.boutique ? 'Stock de la boutique' : 'Produits à part'}</td>
                  <td className="num">{formatNombre(l.pains)}</td>
                  <td className="num fort">{formatNombre(l.montant)}</td>
                  <td className={l.paye ? 'texte-succes' : 'texte-danger'}>{l.paye ? 'Payée' : 'À encaisser'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <div className="doc-section doc-section-suite"><span className="doc-etiquette">Dépenses du jour</span><small>Sommes payées, en FCFA</small></div>
      {r.depensesLignes.length === 0 ? (
        <p className="discret rapport-vide">Aucune dépense payée ce jour-là.</p>
      ) : (
        <table className="doc-tableau">
          <thead><tr><th>Article</th><th className="rapport-col-barre">Part</th><th className="num">Montant</th></tr></thead>
          <tbody>
            {r.depensesLignes.map((d, i) => (
              <tr key={`${d.article}-${i}`}>
                <td className="fort">{d.article}</td>
                <td className="rapport-col-barre">
                  <span className="rapport-barre"><span style={{ width: `${(d.montant / r.depenses.total) * 100}%` }} /></span>
                  <span className="rapport-pct">{formatPourcent(d.montant / r.depenses.total)}</span>
                </td>
                <td className="num fort">{formatNombre(d.montant)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td>Total payé</td><td></td><td className="num">{formatNombre(r.depenses.total)}</td></tr>
          </tfoot>
        </table>
      )}

      <div className="doc-bas">
        <div className="doc-observations">
          <span className="doc-etiquette">À retenir</span>
          <ul className="rapport-observations">
            {r.observations.map((o) => <li key={o}>{o}</li>)}
          </ul>
          {r.cloture?.note && <p className="rapport-note">Note de clôture : {r.cloture.note}</p>}
        </div>
        <div className="doc-synthese">
          <div><span>Ventes du jour</span><span>{formatFCFA(r.ventes)}</span></div>
          <div><span>Dépenses payées</span><span>{r.depenses.total ? '− ' : ''}{formatFCFA(r.depenses.total)}</span></div>
          {r.veille && <div><span>Ventes de la veille ({formatDateFr(r.veille.date)})</span><span>{formatFCFA(r.veille.ventes)}</span></div>}
          <div className={`doc-total${r.resultat < 0 ? ' doc-total-negatif' : ''}`}>
            <span className="doc-etiquette">Résultat du jour</span>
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
        <span>{formatDateFr(r.date)}</span>
      </footer>
    </article>
  )
}
