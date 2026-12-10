import { Banknote, PackageX, ShoppingBag } from 'lucide-react'
import { formatDateFr, formatFCFA, formatNombre } from '../lib/format'
import { DESTINATIONS, avecInvendu, invendusDuJour, quantiteRenseignee } from '../lib/invendus'
import { POIDS_SAC, PRIX_SAC, avecSacs, sacsDuJour } from '../lib/sacs'
import { motArticle } from '../lib/activite'

// Saisie des invendus du jour : ce que deviennent les pains restants (fabriqué − vendu),
// en pains par produit, et les sacs de pains invendus (50 kg) vendus ce jour-là.
// L'argent des sacs compte dans le chiffre d'affaires et dans l'argent attendu en caisse du jour.
// lignes : [{ p (produit), restant }]
export default function CarteInvendus({ donnees, setDonnees, date, lignes, verrouille }) {
  const parProduit = invendusDuJour(donnees, date)
  const visibles = lignes.filter((l) => l.restant > 0 || parProduit.has(l.p.id))
  const sac = sacsDuJour(donnees, date)

  const changer = (produitId, champ, v) => {
    const n = v === '' ? undefined : Math.max(0, parseInt(v, 10) || 0)
    setDonnees((d) => avecInvendu(d, date, produitId, champ, n))
  }
  const changerSacs = (champ, v) => {
    const n = v === '' ? undefined : Math.max(0, parseInt(v, 10) || 0)
    setDonnees((d) => avecSacs(d, date, champ === 'prix' ? { prix: n ?? PRIX_SAC } : { sacs: n }))
  }

  const rangees = visibles.map((l) => {
    const x = parProduit.get(l.p.id) || {}
    const restant = Math.max(0, l.restant)
    return { l, x, restant, sans: restant - quantiteRenseignee(x), perte: ((x.jete || 0) + (x.donne || 0)) * l.p.prix }
  })
  const totalRestant = rangees.reduce((t, r) => t + r.restant, 0)
  const totalSans = rangees.reduce((t, r) => t + Math.max(0, r.sans), 0)
  const pertes = rangees.reduce((t, r) => t + r.perte, 0)
  const nbSacs = sac?.sacs || 0
  const prixSac = sac?.prix ?? PRIX_SAC
  const mot = motArticle(donnees)
  // Les sacs de pains invendus relèvent de la boulangerie
  const avecSacsPains = donnees.activite !== 'patisserie'

  return (
    <section className="carte carte-invendus">
      <div className="carte-entete">
        <div>
          <h2><PackageX size={17} className="icone-texte" /> Invendus et pertes</h2>
          <p>
            {rangees.length
              ? `Que deviennent les ${formatNombre(totalRestant)} ${mot}s restants ? Notez-les par produit (en nombre).`
              : `Aucun ${mot} restant ce jour-là.`}
          </p>
        </div>
        {rangees.length > 0 && (
          <div className="invendus-resume">
            {totalSans > 0 ? <span className="texte-danger">{formatNombre(totalSans)} sans destination</span> : <span className="texte-succes">Tout est renseigné</span>}
            {pertes > 0 && <span className="discret">Pertes : {formatFCFA(pertes)}</span>}
          </div>
        )}
      </div>

      {rangees.length > 0 && (
        <div className="tableau-conteneur">
          <table className="tableau tableau-saisie tableau-invendus">
            <thead>
              <tr>
                <th>Produit</th>
                <th className="num">Restant</th>
                {DESTINATIONS.map((k) => <th key={k.id} className="num col-saisie">{k.libelle}</th>)}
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
                  <td className="num" data-label="Sans destination">
                    {sans < 0 ? <span className="texte-danger">{formatNombre(sans)} (trop)</span> : sans > 0 ? formatNombre(sans) : <span className="discret">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {avecSacsPains && <div className="sacs-invendus">
        <div className="sacs-invendus-tete">
          <h3><ShoppingBag size={16} className="icone-texte" /> Sacs de pains invendus vendus le {formatDateFr(date)}</h3>
          <p className="discret">Sacs de {POIDS_SAC} kg · compté dans le chiffre d’affaires et la caisse de ce jour.</p>
        </div>
        <div className="sacs-invendus-grille">
          <label className="champ">
            <span>Nombre de sacs vendus</span>
            <input type="number" inputMode="numeric" min="0" step="1" placeholder="0" disabled={verrouille}
              value={sac ? sac.sacs : ''} onFocus={(e) => e.target.select()} onChange={(e) => changerSacs('sacs', e.target.value)}
              aria-label="Nombre de sacs de pains invendus vendus" />
          </label>
          <label className="champ">
            <span>Prix d’un sac</span>
            <div className="champ-suffixe">
              <input type="number" inputMode="numeric" min="0" step="1" placeholder={String(PRIX_SAC)} disabled={verrouille || !sac}
                value={sac ? prixSac : ''} onFocus={(e) => e.target.select()} onChange={(e) => changerSacs('prix', e.target.value)}
                aria-label="Prix d’un sac" title={sac ? undefined : 'Indiquez d’abord le nombre de sacs'} />
              <span>FCFA</span>
            </div>
          </label>
          <div className="sacs-carte">
            <span className="kpi-icone"><ShoppingBag size={18} /></span>
            <div>
              <span className="discret">Sacs vendus</span>
              <strong>{formatNombre(nbSacs)} <small>sac{nbSacs > 1 ? 's' : ''}</small></strong>
            </div>
          </div>
          <div className="sacs-carte sacs-carte-total">
            <span className="kpi-icone"><Banknote size={18} /></span>
            <div>
              <span className="discret">Prix total</span>
              <strong>{formatNombre(nbSacs * prixSac)} <small>FCFA</small></strong>
              {nbSacs > 0 && <small className="discret">{formatNombre(nbSacs)} × {formatFCFA(prixSac)}</small>}
            </div>
          </div>
        </div>
      </div>}
    </section>
  )
}
