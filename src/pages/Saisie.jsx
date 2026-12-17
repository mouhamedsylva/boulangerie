import { Fragment, useCallback, useState } from 'react'
import { ChevronLeft, ChevronRight, Copy, Lock, PackageOpen, Store, Truck, TriangleAlert, Wheat } from 'lucide-react'
import { PREMIER_JOUR, ajouterJours, aujourdhui, bornerJour, formatDateLongue, formatFCFA, formatNombre } from '../lib/format'
import { ORIGINES_LIVRAISON, calculLivraisons, calculMontant, calculRestant, depuisBoutique, evenement, livraisonsParClient, livraisonsPeriode, livresParProduit, montantBoutique, resumeLignes, resumeSorties } from '../lib/livraisons'
import VisuelProduit from '../components/VisuelProduit'
import { avecFarine, avecFarineCar, farineCars, farineDuJour, formatKg, kgActivite, libelleSacs } from '../lib/farine'
import { activiteProduit, avecPatisserie, motArticle } from '../lib/activite'
import { calculateurStock, depuisKg, matiereFarine, stockFarineA } from '../lib/stock'
import { nouvelId } from '../lib/store'
import { Badge, EnTetePage, Kpi, Modale, Vide } from '../components/ui'
import { estCloture } from '../lib/cloture'
import { reventeParProduit } from '../lib/invendus'
import Caisse from '../components/Caisse'
import CarteInvendus from '../components/Invendus'
import ChampRepas from '../components/Repas'
import { repasDuJour, totalRepas } from '../lib/repas'
import { waveDuJour } from '../lib/wave'
import { sacsPeriode } from '../lib/sacs'
import ClotureJournee from '../components/ClotureJournee'
import EtatCloture from '../components/EtatCloture'
import { JournalJour } from '../components/Journal'
import { CARS, aDeuxCars, avecCar, carLivraison, carParDefaut, carsDe, libelleCar } from '../lib/cars'

const LIVRES_VIDE = { quantite: 0, montant: 0, boutique: 0, retour: 0, details: [], sorties: [], parCar: { matin: { quantite: 0, montant: 0, boutique: 0, retour: 0 }, soir: { quantite: 0, montant: 0, boutique: 0, retour: 0 } } }
// Vues du tableau de saisie : un car, ou la journée entière (tous les produits, totaux)
const VUES_CAR = [...CARS.map((c) => ({ id: c.id, libelle: c.libelle })), { id: 'journee', libelle: 'Journée' }]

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

// Farine du jour. Un seul stock de farine pour les deux activités :
// chacune note les kilos qu'elle a utilisés ; le stock (poids entré une fois + achats − farine utilisée)
// est calculé automatiquement.
// vueCar : 'matin' | 'soir' (farine de la boulangerie de ce car) ou 'journee' (total, et pâtisserie)
function ChampFarine({ donnees, setDonnees, date, verrouille, vueCar = 'journee' }) {
  const complet = donnees.complet || donnees
  const jour = farineDuJour(complet, date)
  const enregistrer = (champ) => (v) => setDonnees((d) => avecFarine(d, date, champ, v))
  const [saisieStock, setSaisieStock] = useState(false)
  const deux = avecPatisserie(complet)
  const vue = donnees.activite || 'tout'
  const parCar = vueCar !== 'journee'
  const cars = farineCars(jour)
  // Journée : farine de la boulangerie détaillée par car = total en lecture seule
  const totalCars = !parCar && !!jour.kgCars
  const lignes = [
    vue !== 'patisserie' && (parCar
      ? { champ: 'kg', car: vueCar, id: `farine-${vueCar}`, titre: `Farine utilisée — ${libelleCar(vueCar).toLowerCase()}`, description: deux ? 'Kilos pris dans le stock de farine pour le pain de ce car' : 'Kilos de farine utilisés pour ce car', valeur: cars[vueCar] }
      : { champ: 'kg', id: 'farine-jour', titre: deux ? 'Farine utilisée — boulangerie' : 'Farine utilisée', description: totalCars ? `Car du matin ${formatKg(cars.matin || 0)} kg + car du soir ${formatKg(cars.soir || 0)} kg (à modifier dans chaque car)` : deux ? 'Kilos pris dans le stock de farine pour le pain' : 'Kilos de farine utilisés dans la journée', lectureSeule: totalCars }),
    deux && vue !== 'boulangerie' && !parCar && { champ: 'kgPatisserie', id: 'farine-patisserie', titre: 'Farine utilisée — pâtisserie', description: 'Kilos pris dans le même stock de farine' },
  ].filter(Boolean)
  // Stock calculé : la veille au soir, puis après la farine utilisée ce jour
  const calc = calculateurStock(complet)
  const avant = stockFarineA(complet, ajouterJours(date, -1), calc)
  const apres = stockFarineA(complet, date, calc)
  const utilise = kgActivite(jour) || 0
  // Détail du calcul : stock d'hier soir + achats du jour − farine utilisée (ou pesée du jour)
  const mf = matiereFarine(complet)
  const duJour = mf ? calc.mouvements.filter((m) => m.matiereId === mf.id && m.date === date) : []
  const enKg = (q) => q / depuisKg(1, mf.unite)
  const pese = duJour.some((m) => m.type === 'inventaire')
  const achats = duJour.filter((m) => m.type === 'achat').reduce((t, m) => t + enKg(m.quantite), 0)
  const pertes = duJour.filter((m) => m.type === 'perte').reduce((t, m) => t + enKg(m.quantite), 0)
  const detail = pese
    ? 'Pesée du jour'
    : avant !== null && (utilise > 0 || achats > 0 || pertes > 0)
      ? `${formatKg(avant)} kg${achats > 0 ? ` + ${formatKg(achats)} kg achetés` : ''}${pertes > 0 ? ` − ${formatKg(pertes)} kg perdus` : ''}${utilise > 0 ? ` − ${formatKg(utilise)} kg utilisés` : ''}`
      : ''
  return (
    <section className="carte champ-farine">
      <span className="kpi-icone"><Wheat size={18} /></span>
      <div className="champ-farine-lignes">
        {lignes.map((l) => {
          const valeur = l.car ? l.valeur : jour[l.champ]
          return (
            <LigneKg
              key={`${l.champ}-${l.car || 'jour'}-${l.lectureSeule ? 'total' : ''}`}
              id={l.id}
              titre={l.titre}
              description={l.description}
              valeur={valeur}
              aide={valeur != null ? libelleSacs(valeur) : 'Non saisie'}
              onValeur={l.car ? (v) => setDonnees((d) => avecFarineCar(d, date, l.car, v)) : enregistrer(l.champ)}
              verrouille={verrouille || l.lectureSeule}
            />
          )
        })}
        {parCar && vue !== 'patisserie' && (
          <p className="discret champ-farine-total">Farine de la journée (boulangerie) : {jour.kg != null ? `${formatKg(jour.kg)} kg` : 'non saisie'}{deux && vue !== 'boulangerie' ? ' · la farine de la pâtisserie se saisit dans « Journée »' : ''}</p>
        )}
        <div className="ligne-farine ligne-farine-stock">
          <span className="libelle-stock">
            <strong>Farine en stock</strong>
            <span className="discret">{deux ? 'Stock commun (boulangerie et pâtisserie), calculé automatiquement' : 'Calculée automatiquement : stock − farine utilisée'}</span>
          </span>
          <strong className={`valeur-stock ${apres !== null && apres <= 0 ? 'texte-danger' : ''}`} id="farine-stock">
            {apres === null ? '—' : `${formatKg(apres)} kg`}
          </strong>
          <span className="discret champ-farine-aide">
            {apres === null
              ? 'Entrez le poids de farine que vous avez en stock'
              : <>{detail ? `${detail} · ` : ''}{libelleSacs(Math.max(0, apres))}</>}
            {' '}<button type="button" className="btn-lien" onClick={() => setSaisieStock(true)}>{apres === null ? 'Entrer le stock' : 'Corriger le stock'}</button>
          </span>
        </div>
      </div>
      {saisieStock && <FormStockFarine complet={complet} setDonnees={setDonnees} date={date} apres={apres} utilise={utilise} onFermer={() => setSaisieStock(false)} />}
    </section>
  )
}

// Poids total de farine en stock : devient le point de départ (inventaire) du stock de farine
const NOTE_POIDS = 'Poids de farine en stock'
function FormStockFarine({ complet, setDonnees, date, apres, utilise, onFermer }) {
  const [texte, setTexte] = useState('')
  const [moment, setMoment] = useState(utilise > 0 ? 'apres' : 'avant')
  const [erreur, setErreur] = useState('')
  const kg = Number(texte.replace(/\s/g, '').replace(',', '.'))
  function enregistrer(e) {
    e.preventDefault()
    if (texte.trim() === '' || !Number.isFinite(kg) || kg < 0) return setErreur('Indiquez un poids valable en kg (ex. 1250 ou 37,5).')
    // « Avant la production » : stock de la veille au soir ; « Après » : stock de ce soir
    const jourInventaire = moment === 'avant' ? ajouterJours(date, -1) : date
    setDonnees((d) => {
      let suite = d
      let m = matiereFarine(suite)
      if (!m) {
        m = { id: nouvelId(), nom: 'Farine', unite: 'kg', prix: 0, lieeFarine: true, majLe: new Date().toISOString() }
        suite = { ...suite, matieres: [...(suite.matieres || []), m] }
      }
      // Les anciennes « farines restantes » saisies à la main ce jour-là ou après prendraient le dessus : on les retire
      for (const x of (suite.farine || []).filter((y) => y.date >= jourInventaire && y.restant != null)) suite = avecFarine(suite, x.date, 'restant', undefined)
      const mouvement = { id: nouvelId(), date: jourInventaire, matiereId: m.id, type: 'inventaire', quantite: Math.round(depuisKg(kg, m.unite) * 1000) / 1000, le: new Date().toISOString(), note: NOTE_POIDS }
      // Une correction remplace les poids entrés ici auparavant pour ce jour-là ou après
      const remplaces = (x) => x.matiereId === m.id && x.type === 'inventaire' && x.note === NOTE_POIDS && x.date >= jourInventaire
      return { ...suite, mouvements: [...(suite.mouvements || []).filter((x) => !remplaces(x)), mouvement] }
    })
    onFermer()
  }
  const matiere = matiereFarine(complet)
  return (
    <Modale
      ouverte
      titre="Farine en stock"
      onFermer={onFermer}
      pied={
        <>
          <button className="btn btn-secondaire" onClick={onFermer}>Annuler</button>
          <button className="btn btn-principal" type="submit" form="form-stock-farine">Enregistrer</button>
        </>
      }
    >
      <form id="form-stock-farine" className="formulaire" onSubmit={enregistrer}>
        <p className="aide">Pesez ou comptez toute la farine que vous avez (sacs entamés compris). L’application retirera ensuite automatiquement la farine utilisée chaque jour, et ajoutera les sacs achetés (page Stock matières).</p>
        <label className="champ">
          <span>Poids total de farine en stock</span>
          <div className="champ-suffixe">
            <input autoFocus type="text" inputMode="decimal" value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="ex. 1250" aria-label="Poids total de farine en stock" />
            <span>kg</span>
          </div>
        </label>
        {Number.isFinite(kg) && kg > 0 && <p className="aide">Soit {libelleSacs(kg)}.</p>}
        <div className="segment" role="tablist" aria-label="Moment de la pesée">
          <button type="button" role="tab" aria-selected={moment === 'avant'} onClick={() => setMoment('avant')}>Avant la production du jour</button>
          <button type="button" role="tab" aria-selected={moment === 'apres'} onClick={() => setMoment('apres')}>En fin de journée</button>
        </div>
        <p className="aide">
          {moment === 'avant'
            ? `La farine utilisée ce jour (${formatKg(utilise)} kg) sera retirée de ce poids.`
            : 'La farine utilisée ce jour est déjà sortie : ce poids est le stock de ce soir.'}
          {apres !== null && ` Stock calculé actuellement : ${formatKg(apres)} kg.`}
          {!matiere && ' La matière « Farine » sera créée dans Stock matières (vous pourrez y indiquer son prix).'}
        </p>
        {erreur && <p className="message-erreur" role="alert">{erreur}</p>}
      </form>
    </Modale>
  )
}

// Tableau d'un car (matin ou soir) : production et ventes des produits à deux cars.
// Les autres produits (une seule production par jour) se saisissent dans la vue « Journée ».
// produits : produits de la boulangerie (les seuls à pouvoir avoir deux cars) ; autres : la pâtisserie est affichée aussi
function TableauCar({ car, lignes, produits, autres, verrouille, modifier, basculerDeuxCars, mot }) {
  const libelle = libelleCar(car)
  const rangs = lignes.filter((l) => l.cars).map((l) => ({ l, c: l.cars.find((x) => x.id === car) }))
  const total = rangs.reduce(
    (t, { l, c }) => ({
      fabrique: t.fabrique + (c.valeurs.fabrique || 0), vendu: t.vendu + (c.valeurs.vendu || 0), restant: t.restant + c.restant,
      livre: t.livre + c.livre, montant: t.montant + (c.valeurs.vendu || 0) * l.prix,
    }),
    { fabrique: 0, vendu: 0, restant: 0, livre: 0, montant: 0 },
  )
  const avecLivre = total.livre > 0
  const uneProduction = produits.filter((p) => !aDeuxCars(p))
  return (
    <>
      <div className="choix-deux-cars">
        <span>Produits à deux cars :</span>
        <div className="puces-articles">
          {produits.map((p) => (
            <button key={p.id} type="button" className={`puce${aDeuxCars(p) ? ' active' : ''}`} aria-pressed={aDeuxCars(p)}
              disabled={verrouille} onClick={() => basculerDeuxCars(p)}>{p.nom}</button>
          ))}
        </div>
      </div>
      {rangs.length === 0 ? (
        <Vide icone={PackageOpen} titre="Aucun produit à deux cars"
          texte={`Touchez ci-dessus les ${mot}s produits au car du matin et au car du soir (ex. Pains Longs). Les autres se saisissent dans « Journée ».`} />
      ) : (
        <div className="tableau-conteneur">
          <table className="tableau tableau-saisie">
            <thead>
              <tr>
                <th>Produit · {libelle.toLowerCase()}</th>
                <th className="num">Prix unitaire</th>
                {CHAMPS.map(([, l]) => <th key={l} className="num col-saisie">{l}</th>)}
                <th className="num">Restant</th>
                {avecLivre && <th className="num">Livré</th>}
                <th className="num">Montant</th>
              </tr>
            </thead>
            <tbody>
              {rangs.map(({ l, c }) => (
                <tr key={l.p.id} className={c.depassement ? 'ligne-alerte' : ''}>
                  <td className="col-produit">
                    <div className="cellule-produit">
                      <VisuelProduit produit={l.p} className="miniature-produit" />
                      <span className="nom">{l.p.nom}</span>
                    </div>
                  </td>
                  <td className="num" data-label="Prix unitaire">{formatFCFA(l.prix)}</td>
                  {CHAMPS.map(([champ, lib]) => (
                    <td key={champ} className="num col-saisie" data-label={lib}>
                      <input className="champ-quantite" type="number" inputMode="numeric" min="0" step="1" placeholder="0"
                        aria-label={`${lib} — ${l.p.nom}, ${libelle.toLowerCase()}`}
                        value={c.valeurs[champ] ?? ''} disabled={verrouille}
                        onFocus={(e) => e.target.select()} onChange={(e) => modifier(l.p, champ, e.target.value, car)} />
                    </td>
                  ))}
                  <td className="num" data-label="Restant">
                    {c.depassement ? <Badge ton="avertissement" icone={TriangleAlert}>{formatNombre(c.restant)}</Badge> : formatNombre(c.restant)}
                    {c.livreBoutique > 0 && <span className="sous-texte">dont {formatNombre(c.livreBoutique)} pour les livraisons</span>}
                    {c.retour > 0 && <span className="sous-texte">dont {formatNombre(c.retour)} retourné{c.retour > 1 ? 's' : ''}</span>}
                  </td>
                  {avecLivre && <td className="num" data-label="Livré">{c.livre ? formatNombre(c.livre) : <span className="discret">—</span>}</td>}
                  <td className="num fort" data-label="Montant">{formatFCFA((c.valeurs.vendu || 0) * l.prix)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Total {libelle.toLowerCase()}</td>
                <td className="num masque-mobile"></td>
                <td className="num" data-label="Boutique">{formatNombre(total.fabrique)}</td>
                <td className="num" data-label="Vendu">{formatNombre(total.vendu)}</td>
                <td className="num" data-label="Restant">{formatNombre(total.restant)}</td>
                {avecLivre && <td className="num" data-label="Livré">{formatNombre(total.livre)}</td>}
                <td className="num" data-label="Montant">{formatFCFA(total.montant)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      {(uneProduction.length > 0 || autres) && (
        <p className="aide aide-cars">
          Une seule production par jour, à saisir dans « Journée » : {[...uneProduction.map((p) => p.nom), ...(autres ? ['la pâtisserie'] : [])].join(', ')}.
          Le montant ci-dessus ne compte que les ventes de la boutique de ce car ; les livraisons et le total du jour sont dans « Journée ».
        </p>
      )}
    </>
  )
}

// Saisie quotidienne : fabriqué et vendu par produit
export default function Saisie({ donnees, setDonnees, allerA }) {
  const [date, setDate] = useState(aujourdhui())
  const [recap, setRecap] = useState(false)
  const [caisse, setCaisse] = useState(false)
  // Car affiché : car du matin, car du soir ou journée (mémorisé pendant la session)
  const [vueCarChoisie, setVueCarEtat] = useState(() => sessionStorage.getItem('saisie-car') || carParDefaut())
  // Les cars ne concernent que la boulangerie : en vue Pâtisserie, toujours la journée
  const avecCarsVue = donnees.activite !== 'patisserie'
  const vueCar = avecCarsVue ? vueCarChoisie : 'journee'
  const setVueCar = (v) => { sessionStorage.setItem('saisie-car', v); setVueCarEtat(v) }
  const fermerCaisse = useCallback(() => setCaisse(false), [])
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
    const liv = livres.get(p.id) || LIVRES_VIDE
    // Disponible à la vente = boutique − livraisons prises dans le stock de la boutique
    const disponible = (s.fabrique || 0) - liv.boutique
    const prix = s.prixVente ?? p.prix
    const rv = revente.get(p.id) || { quantite: 0, montant: 0 }
    // Produit à deux cars : production, ventes et restant de chaque car
    const cars = aDeuxCars(p)
      ? CARS.map((c) => {
          const v = carsDe(s)[c.id]
          const pc = liv.parCar[c.id]
          const dispo = (v.fabrique || 0) - pc.boutique
          return { ...c, valeurs: v, livre: pc.quantite, livreBoutique: pc.boutique, retour: pc.retour, depassement: (v.vendu || 0) > dispo, restant: dispo - (v.vendu || 0) + pc.retour }
        })
      : null
    return {
      cars, retour: liv.retour,
      p, s, disponible, prix, livre: liv.quantite, livreBoutique: liv.boutique, detailsLivraisons: liv.details, sortiesLivraisons: liv.sorties, revendu: rv.quantite,
      depassement: cars ? cars.some((c) => c.depassement) : (s.vendu || 0) > disponible,
      // Les pains retournés par les clients reviennent dans le restant (invendus)
      restant: disponible - (s.vendu || 0) + liv.retour,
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
      montantLivre: t.montantLivre + l.montantLivre,
      revendu: t.revendu + l.revendu,
      montantRevente: t.montantRevente + l.montantRevente,
    }),
    { fabrique: 0, vendu: 0, livre: 0, restant: 0, montant: 0, montantLivre: 0, revendu: 0, montantRevente: 0 },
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
  // Car d'où partent les pains d'une livraison (produits à deux cars)
  function choisirCar(id, car) {
    setDonnees((d) => ({
      ...d,
      livraisons: (d.livraisons || []).map((l) =>
        l.id === id && carLivraison(l) !== car ? { ...l, car, historique: [...(l.historique || []), evenement(`Pains du ${libelleCar(car).toLowerCase()}`)] } : l,
      ),
    }))
  }
  const avecCars = (l) => l.lignes.some((x) => aDeuxCars(donnees.produits.find((p) => p.id === x.produitId)))
  const lignesCalcul = lignes.filter((l) => l.livre > 0 || l.livreBoutique > 0 || l.retour > 0)

  // car : 'matin' | 'soir' pour un produit à deux cars (les totaux du jour sont recalculés)
  function modifier(produit, champ, valeur, car) {
    // Champ vidé = non saisi ; « 0 » tapé = zéro saisi (affiché comme tel)
    const n = valeur === '' ? undefined : Math.max(0, parseInt(valeur, 10) || 0)
    setDonnees((d) => {
      const jour = { ...(d.saisies[date] || {}) }
      let suivant
      if (car) suivant = avecCar(jour[produit.id], car, champ, n)
      else {
        suivant = { ...(jour[produit.id] || {}), [champ]: n }
        if (n === undefined) delete suivant[champ]
      }
      // Le prix est figé à la première vente : un changement de prix
      // ultérieur ne modifie pas les ventes passées.
      if (champ === 'vendu' && n > 0 && suivant.prixVente == null) suivant.prixVente = produit.prix
      jour[produit.id] = suivant
      return { ...d, saisies: { ...d.saisies, [date]: jour } }
    })
  }

  // Produit à deux cars (matin et soir) ou à une seule production : choisi dans la saisie
  function basculerDeuxCars(produit) {
    setDonnees((d) => ({ ...d, produits: d.produits.map((p) => (p.id === produit.id ? { ...p, deuxCars: !aDeuxCars(p) } : p)) }))
  }

  function reprendreProductionVeille() {
    setDonnees((d) => {
      const jour = { ...(d.saisies[date] || {}) }
      for (const p of produits) {
        const qte = veille[p.id]?.fabrique
        if (qte > 0 && !(jour[p.id]?.fabrique > 0)) {
          if (aDeuxCars(p)) {
            const hier = carsDe(veille[p.id])
            let s = jour[p.id]
            for (const c of CARS) if (hier[c.id].fabrique > 0) s = avecCar(s, c.id, 'fabrique', hier[c.id].fabrique)
            jour[p.id] = s
          } else jour[p.id] = { ...(jour[p.id] || {}), fabrique: qte }
        }
      }
      return { ...d, saisies: { ...d.saisies, [date]: jour } }
    })
  }

  // Caisse : une vente est toujours enregistrée aujourd'hui, on affiche donc ce jour-là
  function vendre() {
    setDate(aujourdhui())
    if (estCloture(donnees, aujourdhui())) return window.alert('La journée d’aujourd’hui est clôturée : cliquez sur « Rouvrir » pour vendre.')
    setCaisse(true)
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
          <button className="btn btn-secondaire" onClick={() => setRecap(true)}>
            <Lock size={15} /> Clôturer la journée
          </button>
        )}
        <button className="btn btn-principal btn-vendre" onClick={vendre}>
          <Store size={17} /> Vendre
        </button>
      </EnTetePage>

      {caisse && <Caisse donnees={donnees} setDonnees={setDonnees} onFermer={fermerCaisse} />}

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

      {avecCarsVue && produits.length > 0 && (
        <section className="carte selecteur-car">
          <div className="segment" role="tablist" aria-label="Car affiché">
            {VUES_CAR.map((v) => (
              <button type="button" role="tab" key={v.id} aria-selected={vueCar === v.id} onClick={() => setVueCar(v.id)}>{v.libelle}</button>
            ))}
          </div>
          <span className="aide">{vueCar === 'journee'
            ? 'Toute la journée : tous les produits, la farine et les totaux (car du matin + car du soir).'
            : `Farine utilisée, production et ventes du ${libelleCar(vueCar).toLowerCase()}.`}</span>
        </section>
      )}

      <ChampFarine key={date} donnees={donnees} setDonnees={setDonnees} date={date} verrouille={verrouille} vueCar={vueCar} />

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
              {avecLivraisons && <> · <Truck size={13} className="icone-texte" /> {formatNombre(total.livre)} {motArticle(donnees)}s livrés aux clients (colonne « Livré »)</>}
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
            texte={`Ajoutez vos ${motArticle(donnees)}s dans le catalogue pour commencer la saisie.`}
            action={<button className="btn btn-principal" onClick={() => allerA('produits')}>Gérer les produits</button>}
          />
        ) : vueCar !== 'journee' ? (
          <TableauCar car={vueCar} lignes={lignes} produits={produits.filter((p) => p.actif && activiteProduit(p) === 'boulangerie')}
            autres={produits.filter((p) => p.actif && activiteProduit(p) === 'patisserie').length > 0} verrouille={verrouille}
            modifier={modifier} basculerDeuxCars={basculerDeuxCars} mot={motArticle(donnees)} />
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
                {lignes.map(({ p, s, prix, livre, livreBoutique, retour, depassement, restant, montant, montantLivre, cars }) => (
                  <Fragment key={p.id}>
                  <tr className={`${depassement ? 'ligne-alerte' : ''}${cars ? ' ligne-deux-cars' : ''}`}>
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
                    {cars ? CHAMPS.map(([champ, libelle]) => (
                      <td key={champ} className="num col-saisie total-cars" data-label={`${libelle} (2 cars)`}>
                        {s[champ] != null ? formatNombre(s[champ]) : <span className="discret">—</span>}
                        <span className="sous-texte">{cars.map((c) => `${c.court} ${formatNombre(c.valeurs[champ] || 0)}`).join(' + ')}</span>
                      </td>
                    )) : CHAMPS.map(([champ, libelle]) => (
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
                      {!cars && livreBoutique > 0 && <span className="sous-texte">dont {formatNombre(livreBoutique)} pour les livraisons</span>}
                      {!cars && retour > 0 && <span className="sous-texte">dont {formatNombre(retour)} retourné{retour > 1 ? 's' : ''}</span>}
                    </td>
                    {avecLivraisons && (
                      <td className="num" data-label="Livré">{livre ? formatNombre(livre) : <span className="discret">—</span>}</td>
                    )}
                    <td className="num fort" data-label="Montant">{formatFCFA(montantBoutique({ montant, montantLivre }))}</td>
                  </tr>
                  </Fragment>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>{avecLivraisons ? 'Total boutique' : 'Total'}</td>
                  <td className="num masque-mobile"></td>
                  <td className="num" data-label="Boutique">{formatNombre(total.fabrique)}</td>
                  <td className="num" data-label="Vendu">{formatNombre(total.vendu)}</td>
                  <td className="num" data-label="Restant">{formatNombre(total.restant)}</td>
                  {avecLivraisons && <td className="num masque-mobile"></td>}
                  <td className="num" data-label="Montant">{formatFCFA(montantBoutique(total))}</td>
                </tr>
                {avecLivraisons && <>
                  {livraisonsParClient(lignes.flatMap((l) => l.detailsLivraisons)).map((c) => (
                    <tr className="ligne-recap" key={c.client}>
                      <td colSpan={5}>
                        + Livraison {c.client} ({formatNombre(c.quantite)} {motArticle(donnees)}{c.quantite > 1 ? 's' : ''}{c.retour > 0 ? `, ${formatNombre(c.retour)} retourné${c.retour > 1 ? 's' : ''} déduit${c.retour > 1 ? 's' : ''}` : ''})
                        {c.montant === 0 && <small className="discret"> · prix 0 FCFA, non compté</small>}
                      </td>
                      <td className="num masque-mobile">{formatNombre(c.quantite)}</td>
                      <td className="num">{formatFCFA(c.montant)}</td>
                    </tr>
                  ))}
                  <tr className="ligne-recap">
                    <td colSpan={6}>Total boutique + livraisons</td>
                    <td className="num">{formatFCFA(total.montant)}</td>
                  </tr>
                </>}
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
                  <span>Restant : {calculRestant({ fabrique: l.s.fabrique, vendu: l.s.vendu, sorties: l.sortiesLivraisons, retour: l.retour, restant: l.restant })}</span>
                  <span>Montant : {calculMontant({ vendu: l.s.vendu || 0, prix: l.prix, montant: l.montant, montantLivre: l.montantLivre, montantRevente: l.montantRevente })}</span>
                  {l.livre > 0 && <span>Livraisons, comptées à part : {calculLivraisons({ montantLivre: l.montantLivre, details: l.detailsLivraisons })}</span>}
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
              <p>Choisissez pour chaque livraison d’où viennent les {motArticle(donnees)}s : du stock de la boutique (retirés du restant) ou produits à part.</p>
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
                    {avecCars(l) && (
                      <div className="segment" role="tablist" aria-label={`Car — ${l.client}`}>
                        {CARS.map((c) => (
                          <button type="button" role="tab" key={c.id} aria-selected={carLivraison(l) === c.id}
                            disabled={verrouille} onClick={() => choisirCar(l.id, c.id)}>{c.libelle}</button>
                        ))}
                      </div>
                    )}
                    {choix === null && <Badge ton="avertissement">À choisir</Badge>}
                    <div className="segment" role="tablist" aria-label={`Origine des ${motArticle(donnees)}s — ${l.client}`}>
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
          {verrouille && <p className="aide"><Lock size={13} className="icone-texte" /> Journée clôturée : rouvrez-la pour changer l’origine des {motArticle(donnees)}s.</p>}
          {livraisonsVisibles.some((l) => !depuisBoutique(l) && l.depuisBoutique !== false) && (
            <p className="aide">Tant qu’aucun choix n’est fait, la livraison compte comme « Produits à part ».</p>
          )}
        </section>
      )}

      <CarteInvendus donnees={donnees} setDonnees={setDonnees} date={date} lignes={lignes} verrouille={verrouille} />
    </>
  )
}
