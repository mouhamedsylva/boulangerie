import { PackageX } from 'lucide-react'
import { formatFCFA, formatNombre } from '../lib/format'
import { DESTINATIONS, avecInvendu, invendusDuJour, quantiteRenseignee } from '../lib/invendus'

// Saisie des invendus du jour : ce que deviennent les pains restants (fabriqué − vendu)
// lignes : [{ p (produit), restant }]
export default function CarteInvendus({ donnees, setDonnees, date, lignes, verrouille }) {
  const parProduit = invendusDuJour(donnees, date)
  const visibles = lignes.filter((l) => l.restant > 0 || parProduit.has(l.p.id))
  if (!visibles.length) return null

  const changer = (produitId, champ, v) => {
    const n = v === '' ? undefined : Math.max(0, parseInt(v, 10) || 0)
    setDonnees((d) => avecInvendu(d, date, produitId, champ, n))
  }

  const rangees = visibles.map((l) => {
    const x = parProduit.get(l.p.id) || {}
    const restant = Math.max(0, l.restant)
    return { l, x, restant, sans: restant - quantiteRenseignee(x), perte: ((x.jete || 0) + (x.donne || 0)) * l.p.prix }
  })
  const totalRestant = rangees.reduce((t, r) => t + r.restant, 0)
  const totalSans = rangees.reduce((t, r) => t + Math.max(0, r.sans), 0)
  const pertes = rangees.reduce((t, r) => t + r.perte, 0)

  return (
    <section className="carte carte-invendus">
      <div className="carte-entete">
        <div>
          <h2><PackageX size={17} className="icone-texte" /> Invendus et pertes</h2>
          <p>
            Que deviennent les {formatNombre(totalRestant)} pains restants ? Les pains revendus comptent dans les ventes de demain, au prix de revente.
          </p>
        </div>
        <div className="invendus-resume">
          {totalSans > 0 ? <span className="texte-danger">{formatNombre(totalSans)} sans destination</span> : <span className="texte-succes">Tout est renseigné</span>}
          {pertes > 0 && <span className="discret">Pertes : {formatFCFA(pertes)}</span>}
        </div>
      </div>
      <div className="tableau-conteneur">
        <table className="tableau tableau-saisie tableau-invendus">
          <thead>
            <tr>
              <th>Produit</th>
              <th className="num">Restant</th>
              {DESTINATIONS.map((k) => <th key={k.id} className="num col-saisie">{k.libelle}</th>)}
              <th className="num col-saisie">Prix de revente</th>
              <th className="num">Sans destination</th>
            </tr>
          </thead>
          <tbody>
            {rangees.map(({ l, x, restant, sans }) => (
              <tr key={l.p.id} className={sans < 0 ? 'ligne-alerte' : ''}>
                <td className="col-produit"><span className="nom">{l.p.nom}</span></td>
                <td className="num" data-label="Restant">{formatNombre(restant)}</td>
                {DESTINATIONS.map((k) => (
                  <td key={k.id} className="num col-saisie" data-label={k.libelle}>
                    <input
                      className="champ-quantite"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      placeholder="0"
                      disabled={verrouille}
                      aria-label={`${k.libelle} — ${l.p.nom}`}
                      value={x[k.id] ?? ''}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => changer(l.p.id, k.id, e.target.value)}
                    />
                  </td>
                ))}
                <td className="num col-saisie" data-label="Prix de revente">
                  <input
                    className="champ-quantite"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    placeholder={String(l.p.prix)}
                    disabled={verrouille || !x.revendu}
                    title={x.revendu ? 'Prix unitaire de revente (FCFA), vide = prix normal' : 'Indiquez d’abord des pains revendus'}
                    aria-label={`Prix de revente — ${l.p.nom}`}
                    value={x.prixRevente ?? ''}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => changer(l.p.id, 'prixRevente', e.target.value)}
                  />
                </td>
                <td className="num" data-label="Sans destination">
                  {sans < 0 ? <span className="texte-danger">{formatNombre(sans)} (trop)</span> : sans > 0 ? formatNombre(sans) : <span className="discret">—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
