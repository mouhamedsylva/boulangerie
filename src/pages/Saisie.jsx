import { useState } from 'react'
import { ChevronLeft, ChevronRight, Copy, Lock, PackageOpen, Truck, TriangleAlert, Wheat } from 'lucide-react'
import { PREMIER_JOUR, ajouterJours, aujourdhui, bornerJour, formatDateLongue, formatFCFA, formatNombre } from '../lib/format'
import { ORIGINES_LIVRAISON, calculMontant, calculRestant, depuisBoutique, evenement, livraisonsPeriode, livresParProduit, resumeLignes, resumeSorties } from '../lib/livraisons'
import VisuelProduit from '../components/VisuelProduit'
import { avecFarine, farineDuJour, formatKg, libelleSacs } from '../lib/farine'
import { Badge, EnTetePage, Kpi, Vide } from '../components/ui'
import { estCloture } from '../lib/cloture'
import { reventeParProduit } from '../lib/invendus'
import CarteInvendus from '../components/Invendus'
import ChampRepas from '../components/Repas'
import { repasDuJour, totalRepas } from '../lib/repas'
import { waveDuJour } from '../lib/wave'
import { sacsPeriode } from '../lib/sacs'
import ClotureJournee from '../components/ClotureJournee'
import EtatCloture from '../components/EtatCloture'
import { JournalJour } from '../components/Journal'

const CHAMPS = [
  ['fabrique', 'Boutique'],
  ['vendu', 'Vendu'],
]

// Une ligne de saisie en kilos (virgule acceptée)
function LigneKg({ id, titre, description, valeur, aide, onValeur, verrouille }) {
  const [texte, setTexte] = useState(valeur == null ? '' : formatKg(valeur).replace(/\s/g, ''))
  const [invalide, setInvalide] = useState(false)

  function changer(v) {
    setTexte(v)
    const propre = v.replace(/\s/g, '').replace(',', '.')
    if (propre === '') {
      setInvalide(false)
      onValeur(undefined)
      return
    }
    const ok = /^\d+(\.\d{0,2})?$/.test(propre)
    setInvalide(!ok)
    if (ok) onValeur(Math.round(Number(propre) * 100) / 100)
  }

  return (
    <div className="ligne-farine">
      <label htmlFor={id}>
        <strong>{titre}</strong>
        <span className="discret">{description}</span>
      </label>
      <div className="champ-suffixe">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          placeholder="0"
          value={texte}
          onChange={(e) => changer(e.target.value)}
          disabled={verrouille}
          aria-invalid={invalide || undefined}
          className={invalide ? 'champ-invalide' : ''}
        />
        <span>kg</span>
      </div>
      <span className="discret champ-farine-aide">{invalide ? 'Nombre invalide (ex. : 37,5)' : aide}</span>
    </div>
  )
}

// Farine du jour : utilisée et restante en stock
function ChampFarine({ donnees, setDonnees, date, verrouille }) {
  const jour = farineDuJour(donnees, date)
  const veille = farineDuJour(donnees, ajouterJours(date, -1))
  const enregistrer = (champ) => (v) => setDonnees((d) => avecFarine(d, date, champ, v))
  return (
    <section className="carte champ-farine">
      <span className="kpi-icone"><Wheat size={18} /></span>
      <div className="champ-farine-lignes">
        <LigneKg
          id="farine-jour"
          titre="Farine utilisée"
          description="Kilos de farine utilisés dans la journée"
          valeur={jour.kg}
          aide={jour.kg != null ? libelleSacs(jour.kg) : 'Non saisie'}
          onValeur={enregistrer('kg')}
          verrouille={verrouille}
        />
        <LigneKg
          id="farine-restante"
          titre="Farine restante"
          description="Kilos de farine qui restent en stock"
          valeur={jour.restant}
          aide={
            jour.restant != null
              ? libelleSacs(jour.restant)
              : veille.restant != null
                ? `Hier : ${formatKg(veille.restant)} kg restants`
                : 'Non saisie'
          }
          onValeur={enregistrer('restant')}
          verrouille={verrouille}
        />
      </div>
    </section>
  )
}

// Saisie quotidienne : fabriqué et vendu par produit
export default function Saisie({ donnees, setDonnees, allerA }) {
  const [date, setDate] = useState(aujourdhui())
  const [recap, setRecap] = useState(false)
  const verrouille = estCloture(donnees, date)
  // Invendus de la veille revendus aujourd’hui (prix réduit)
  const revente = reventeParProduit(donnees, date, date)
  // Repas du personnel : retirés de la vente totale du jour
  const repas = totalRepas(repasDuJour(donnees, date))
  // Wave du jour : les pains payés par Wave sont dans « Vendu » (montant seulement indiqué)
  const wave = waveDuJour(donnees, date) || 0
  // Sacs de pains invendus vendus ce jour : comptés dans le chiffre d'affaires
  const sacs = sacsPeriode(donnees, date, date)
  const estAujourdhui = date === aujourdhui()
  const duJour = donnees.saisies[date] || {}
  const veille = donnees.saisies[ajouterJours(date, -1)] || {}
  // Livraisons effectuées ce jour. Celles « prises dans le stock de la boutique »
  // sont retirées du restant ; les « produits à part » ne le touchent pas.
  const livres = livresParProduit(donnees, date, date)
  const avecLivraisons = livres.size > 0
  const livraisonsDuJour = livraisonsPeriode(donnees, date, date)
  const idsProduits = new Set(donnees.produits.map((p) => p.id))
  const livraisonsVisibles = livraisonsDuJour.filter((l) => l.lignes.some((x) => idsProduits.has(x.produitId)))

  // Produits actifs + produits désactivés ayant déjà une saisie ce jour-là
  const produits = donnees.produits
    .filter((p) => p.actif || duJour[p.id] || livres.has(p.id) || revente.has(p.id))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))

  const lignes = produits.map((p) => {
    const s = duJour[p.id] || { fabrique: 0, vendu: 0 }
    const liv = livres.get(p.id) || { quantite: 0, montant: 0, boutique: 0, details: [], sorties: [] }
    // Disponible à la vente = boutique − livraisons prises dans le stock de la boutique
    const disponible = (s.fabrique || 0) - liv.boutique
    const prix = s.prixVente ?? p.prix
    const rv = revente.get(p.id) || { quantite: 0, montant: 0 }
    return {
      p, s, disponible, prix, livre: liv.quantite, livreBoutique: liv.boutique, detailsLivraisons: liv.details, sortiesLivraisons: liv.sorties, revendu: rv.quantite,
      depassement: (s.vendu || 0) > disponible,
      restant: disponible - (s.vendu || 0),
      montant: (s.vendu || 0) * prix + liv.montant + rv.montant,
      montantRevente: rv.montant,
      montantLivre: liv.montant,
    }
  })
  const total = lignes.reduce(
    (t, l) => ({
      fabrique: t.fabrique + (l.s.fabrique || 0),
      vendu: t.vendu + (l.s.vendu || 0),
      livre: t.livre + l.livre,
      restant: t.restant + l.restant,
      montant: t.montant + l.montant,
      revendu: t.revendu + l.revendu,
      montantRevente: t.montantRevente + l.montantRevente,
    }),
    { fabrique: 0, vendu: 0, livre: 0, restant: 0, montant: 0, revendu: 0, montantRevente: 0 },
  )
  const alertes = lignes.filter((l) => l.depassement)
  const peutReprendre = !verrouille && produits.some((p) => veille[p.id]?.fabrique > 0 && !(duJour[p.id]?.fabrique > 0))

  // Origine des pains d'une livraison : stock de la boutique (true) ou produits à part (false)
  function choisirOrigine(id, valeur) {
    setDonnees((d) => ({
      ...d,
      livraisons: (d.livraisons || []).map((l) =>
        l.id === id && l.depuisBoutique !== valeur
          ? { ...l, depuisBoutique: valeur, historique: [...(l.historique || []), evenement(valeur ? 'Pains pris dans le stock de la boutique' : 'Pains produits à part')] }
          : l,
      ),
    }))
  }
  const lignesCalcul = lignes.filter((l) => l.livre > 0 || l.livreBoutique > 0)

  function modifier(produit, champ, valeur) {
    // Champ vidé = non saisi ; « 0 » tapé = zéro saisi (affiché comme tel)
    const n = valeur === '' ? undefined : Math.max(0, parseInt(valeur, 10) || 0)
    setDonnees((d) => {
      const jour = { ...(d.saisies[date] || {}) }
      const suivant = { ...(jour[produit.id] || {}), [champ]: n }
      if (n === undefined) delete suivant[champ]
      // Le prix est figé à la première vente : un changement de prix
      // ultérieur ne modifie pas les ventes passées.
      if (champ === 'vendu' && n > 0 && suivant.prixVente == null) suivant.prixVente = produit.prix
      jour[produit.id] = suivant
      return { ...d, saisies: { ...d.saisies, [date]: jour } }
    })
  }

  function reprendreProductionVeille() {
    setDonnees((d) => {
      const jour = { ...(d.saisies[date] || {}) }
      for (const p of produits) {
        const qte = veille[p.id]?.fabrique
        if (qte > 0 && !(jour[p.id]?.fabrique > 0)) {
          jour[p.id] = { ...(jour[p.id] || {}), fabrique: qte }
        }
      }
      return { ...d, saisies: { ...d.saisies, [date]: jour } }
    })
  }

  return (
    <>
      <EnTetePage titre="Saisie journalière" sousTitre="Production et ventes — enregistrement automatique">
        <div className="navigateur-date">
          <button className="btn-icone" onClick={() => setDate(ajouterJours(date, -1))} disabled={date <= PREMIER_JOUR} aria-label="Jour précédent">
            <ChevronLeft size={18} />
          </button>
          <input
            type="date"
            value={date}
            min={PREMIER_JOUR}
            max={aujourdhui()}
            onChange={(e) => e.target.value && setDate(bornerJour(e.target.value))}
            aria-label="Date de saisie"
          />
          <button
            className="btn-icone"
            onClick={() => setDate(ajouterJours(date, 1))}
            disabled={estAujourdhui}
            aria-label="Jour suivant"
          >
            <ChevronRight size={18} />
          </button>
          {!estAujourdhui && (
            <button className="btn btn-secondaire" onClick={() => setDate(aujourdhui())}>Aujourd’hui</button>
          )}
        </div>
        {!verrouille && (
          <button className="btn btn-principal" onClick={() => setRecap(true)}>
            <Lock size={15} /> Clôturer la journée
          </button>
        )}
      </EnTetePage>

      <div className="grille-kpi grille-kpi-compacte">
        <Kpi libelle="Fabriqué" valeur={formatNombre(total.fabrique)} />
        <Kpi libelle="Vendu" valeur={formatNombre(total.vendu)} detail={avecLivraisons && <span className="discret">+ {formatNombre(total.livre)} livrés aux clients</span>} />
        <Kpi libelle="Restant" valeur={formatNombre(total.restant)} />
        <Kpi accent libelle="Chiffre d’affaires" valeur={formatNombre(total.montant - repas + sacs.montant)} unite="FCFA"
          detail={(total.revendu > 0 || repas > 0 || wave > 0 || sacs.montant > 0) && (
            <span className="discret">
              {total.revendu > 0 && `dont ${formatFCFA(total.montantRevente)} de revente (${formatNombre(total.revendu)} invendus d’hier)`}
              {total.revendu > 0 && repas > 0 && ' · '}
              {repas > 0 && `après ${formatFCFA(repas)} de repas du personnel`}
              {wave > 0 && `${total.revendu > 0 || repas > 0 ? ' · ' : ''}dont ${formatFCFA(wave)} par Wave`}
              {sacs.montant > 0 && `${total.revendu > 0 || repas > 0 || wave > 0 ? ' · ' : ''}dont ${formatFCFA(sacs.montant)} de sacs d’invendus`}
            </span>
          )} />
      </div>

      {recap && <ClotureJournee donnees={donnees} setDonnees={setDonnees} date={date} onFermer={() => setRecap(false)} allerA={allerA} />}

      <EtatCloture key={`c-${date}`} donnees={donnees} setDonnees={setDonnees} date={date} onVoir={() => setRecap(true)} />

      <JournalJour donnees={donnees} date={date} />

      {donnees.activite !== 'patisserie' && <ChampFarine key={date} donnees={donnees} setDonnees={setDonnees} date={date} verrouille={verrouille} />}

      {donnees.activite !== 'patisserie' && <ChampRepas donnees={donnees} setDonnees={setDonnees} date={date} verrouille={verrouille} />}

      {alertes.length > 0 && (
        <div className="alerte alerte-avertissement" role="alert">
          <TriangleAlert size={18} />
          <div>
            <strong>Vente supérieure au stock disponible</strong>
            <p>{alertes.map((l) => `${l.p.nom} (disponible : ${formatNombre(l.disponible)})`).join(' · ')}</p>
          </div>
        </div>
      )}

      <section className="carte">
        <div className="carte-entete">
          <div>
            <h2>{formatDateLongue(date)}</h2>
            <p>
              {produits.length} produit{produits.length > 1 ? 's' : ''} en vente
              {avecLivraisons && <> · <Truck size={13} className="icone-texte" /> {formatNombre(total.livre)} pains livrés aux clients (colonne « Livré »)</>}
            </p>
          </div>
          {peutReprendre && (
            <button className="btn btn-secondaire" onClick={reprendreProductionVeille}>
              <Copy size={15} /> Reprendre la production de la veille
            </button>
          )}
        </div>

        {produits.length === 0 ? (
          <Vide
            icone={PackageOpen}
            titre="Aucun produit actif"
            texte="Ajoutez vos pains dans le catalogue pour commencer la saisie."
            action={<button className="btn btn-principal" onClick={() => allerA('produits')}>Gérer les produits</button>}
          />
        ) : (
          <div className="tableau-conteneur">
            <table className="tableau tableau-saisie">
              <thead>
                <tr>
                  <th>Produit</th>
                  <th className="num">Prix unitaire</th>
                  {CHAMPS.map(([, l]) => <th key={l} className="num col-saisie">{l}</th>)}
                  <th className="num">Restant</th>
                  {avecLivraisons && <th className="num">Livré</th>}
                  <th className="num">Montant</th>
                </tr>
              </thead>
              <tbody>
                {lignes.map(({ p, s, prix, livre, livreBoutique, depassement, restant, montant }) => (
                  <tr key={p.id} className={depassement ? 'ligne-alerte' : ''}>
                    <td className="col-produit">
                      <div className="cellule-produit">
                        <VisuelProduit produit={p} className="miniature-produit" />
                        <span className="nom">{p.nom}</span>
                        {!p.actif && <Badge>Désactivé</Badge>}
                      </div>
                    </td>
                    <td className="num" data-label="Prix unitaire">
                      {formatFCFA(prix)}
                      {s.prixVente != null && s.prixVente !== p.prix && <span className="sous-texte">prix du jour</span>}
                    </td>
                    {CHAMPS.map(([champ, libelle]) => (
                      <td key={champ} className="num col-saisie" data-label={libelle}>
                        <input
                          className="champ-quantite"
                          type="number"
                          inputMode="numeric"
                          min="0"
                          step="1"
                          placeholder="0"
                          aria-label={`${libelle} — ${p.nom}`}
                          value={duJour[p.id]?.[champ] ?? ''}
                          disabled={verrouille}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => modifier(p, champ, e.target.value)}
                        />
                      </td>
                    ))}
                    <td className="num" data-label="Restant">
                      {depassement ? (
                        <Badge ton="avertissement" icone={TriangleAlert}>{formatNombre(restant)}</Badge>
                      ) : (
                        <span className={restant === 0 && s.fabrique ? 'discret' : ''}>{formatNombre(restant)}</span>
                      )}
                      {livreBoutique > 0 && <span className="sous-texte">dont {formatNombre(livreBoutique)} pour les livraisons</span>}
                    </td>
                    {avecLivraisons && (
                      <td className="num" data-label="Livré">{livre ? formatNombre(livre) : <span className="discret">—</span>}</td>
                    )}
                    <td className="num fort" data-label="Montant">{formatFCFA(montant)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total</td>
                  <td className="num masque-mobile"></td>
                  <td className="num" data-label="Boutique">{formatNombre(total.fabrique)}</td>
                  <td className="num" data-label="Vendu">{formatNombre(total.vendu)}</td>
                  <td className="num" data-label="Restant">{formatNombre(total.restant)}</td>
                  {avecLivraisons && <td className="num" data-label="Livré">{formatNombre(total.livre)}</td>}
                  <td className="num" data-label="Montant">{formatFCFA(total.montant)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {lignesCalcul.length > 0 && (
          <div className="calcul-restant">
            <strong>Calcul des lignes avec livraison</strong>
            <ul>
              {lignesCalcul.map((l) => (
                <li key={l.p.id}>
                  <span className="nom">{l.p.nom}</span>
                  <span>Restant : {calculRestant({ fabrique: l.s.fabrique, vendu: l.s.vendu, sorties: l.sortiesLivraisons, restant: l.restant })}</span>
                  <span>Montant : {calculMontant({ vendu: l.s.vendu || 0, prix: l.prix, montant: l.montant, montantLivre: l.montantLivre, montantRevente: l.montantRevente, details: l.detailsLivraisons })}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {livraisonsVisibles.length > 0 && (
        <section className="carte livraisons-saisie">
          <div className="carte-entete">
            <div>
              <h2><Truck size={18} className="icone-texte" /> Livraisons du jour</h2>
              <p>Choisissez pour chaque livraison d’où viennent les pains : du stock de la boutique (retirés du restant) ou produits à part.</p>
            </div>
          </div>
          <ul className="liste-origines">
            {livraisonsVisibles.map((l) => {
              const choix = l.depuisBoutique === true ? true : l.depuisBoutique === false ? false : null
              return (
                <li key={l.id}>
                  <div className="origine-infos">
                    <span className="nom">{l.client}</span>
                    <span className="sous-texte">
                      {l.numero} · {resumeLignes(l)}
                      {resumeSorties(l, donnees.produits) && ` · pris en stock : ${resumeSorties(l, donnees.produits)}`}
                      {l.statut !== 'livree' && ' · pas encore livrée (comptée une fois livrée)'}
                    </span>
                  </div>
                  <div className="origine-choix">
                    {choix === null && <Badge ton="avertissement">À choisir</Badge>}
                    <div className="segment" role="tablist" aria-label={`Origine des pains — ${l.client}`}>
                      {ORIGINES_LIVRAISON.map((o) => (
                        <button type="button" role="tab" key={String(o.id)} title={o.aide} aria-selected={choix === o.id}
                          disabled={verrouille} onClick={() => choisirOrigine(l.id, o.id)}>{o.libelle}</button>
                      ))}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
          {verrouille && <p className="aide"><Lock size={13} className="icone-texte" /> Journée clôturée : rouvrez-la pour changer l’origine des pains.</p>}
          {livraisonsVisibles.some((l) => !depuisBoutique(l) && l.depuisBoutique !== false) && (
            <p className="aide">Tant qu’aucun choix n’est fait, la livraison compte comme « Produits à part ».</p>
          )}
        </section>
      )}

      <CarteInvendus donnees={donnees} setDonnees={setDonnees} date={date} lignes={lignes} verrouille={verrouille} />
    </>
  )
}
