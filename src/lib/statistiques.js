// Statistiques de la boulangerie sur une période [debut, fin].
// donnees : vue de l'activité choisie (vueActivite) ; donnees.complet = toutes les données.
// Tout est recalculé à partir des saisies : rien de nouveau à noter.
import { calculerInventaire } from './inventaire'
import { depensesPayees, depensesPeriode, repartitionParArticle, totalDepenses } from './depenses'
import { farinePeriode, formatKg, kgActivite } from './farine'
import { DESTINATIONS, bilanInvendus, invendusParProduit } from './invendus'
import { depuisBoutique, estPayee, livraisonsPeriode, livresParProduit } from './livraisons'
import { chronologieCaisse, retraitsPeriode } from './fondCaisse'
import { versementsPeriode } from './versements'
import { wavePeriode } from './wave'
import { ACTIVITES, AFFECTATIONS_DEPENSE, Mots, activiteDepense, activiteProduit, avecPatisserie, motArticle, vueActivite } from './activite'
import { chiffresActivite, recapJournee } from './cloture'
import { PREMIER_JOUR, ajouterJours, aujourdhui, bornesPeriode, ecartJours, ajouterMois, formatDateFr, formatNombre, libellePeriode, parseISODate } from './format'

export const JOURS_SEMAINE = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']
const indexSemaine = (iso) => (parseISODate(iso).getDay() + 6) % 7 // lundi = 0

// Périodes proposées en haut de la page
export const PERIODES_STATS = [
  { id: '7j', libelle: '7 jours' },
  { id: '30j', libelle: '30 jours' },
  { id: 'mois', libelle: 'Ce mois' },
  { id: 'mois-1', libelle: 'Mois précédent' },
  { id: '3m', libelle: '3 mois' },
  { id: 'perso', libelle: 'Dates libres' },
]

// Bornes d'une période ; jamais avant le premier jour d'activité ni après aujourd'hui
export function bornesStats(type, debutPerso, finPerso, auj = aujourdhui()) {
  let b
  if (type === '7j') b = { debut: ajouterJours(auj, -6), fin: auj }
  else if (type === '30j') b = { debut: ajouterJours(auj, -29), fin: auj }
  else if (type === 'mois') b = { debut: auj.slice(0, 8) + '01', fin: auj }
  else if (type === 'mois-1') b = bornesPeriode('mois', ajouterMois(auj.slice(0, 8) + '01', -1))
  else if (type === '3m') b = { debut: ajouterMois(auj, -3), fin: auj }
  else b = bornesPeriode('perso', auj, debutPerso || auj, finPerso || auj)
  const debut = b.debut < PREMIER_JOUR ? PREMIER_JOUR : b.debut
  const fin = b.fin > auj ? auj : b.fin
  return { debut, fin: fin < debut ? debut : fin }
}

export function joursEntre(debut, fin) {
  const jours = []
  for (let d = debut; d <= fin; d = ajouterJours(d, 1)) jours.push(d)
  return jours
}

const variation = (actuel, avant) => (avant ? (actuel - avant) / Math.abs(avant) : null)

// Chiffres principaux d'une période (servent aussi à la comparaison avec la période précédente)
function essentiel(donnees, debut, fin) {
  const { lignes, total: t } = calculerInventaire(donnees, debut, fin)
  const dep = totalDepenses(depensesPeriode(donnees, debut, fin))
  const inv = bilanInvendus(donnees, debut, fin, lignes)
  return {
    ventes: t.montant,
    vendu: t.vendu,
    fabrique: t.fabrique,
    ecoulement: t.fabrique ? lignes.reduce((s, l) => s + Math.min(l.fabrique, l.vendu + l.livreBoutique), 0) / t.fabrique : null,
    depenses: dep,
    resultat: t.montant - dep,
    pertes: inv.valeurPerdue,
  }
}

// Écart de caisse d'un jour (encaissé − attendu), null si la caisse n'est pas comptée
function ecartCaisse(complet, date, activite) {
  // Caisses séparées seulement quand la pâtisserie existe ; sinon une seule caisse (avec le Wave)
  if ((activite === 'boulangerie' || activite === 'patisserie') && avecPatisserie(complet)) {
    const c = chiffresActivite(complet, date, activite)
    return c.compte === null ? null : { ecart: c.ecart, attendu: c.attendu, compte: c.compte }
  }
  const r = recapJournee(complet, date).caisse
  return r.ecart === null ? null : { ecart: r.ecart, attendu: r.attendu, compte: r.encaisse }
}

// Regroupe les plus petites parts dans « Autres » (au plus n parts affichées)
export function regrouperParts(parts, n = 6) {
  const triees = parts.filter((p) => p.valeur > 0).sort((a, b) => b.valeur - a.valeur)
  if (triees.length <= n) return triees
  const garde = triees.slice(0, n - 1)
  const reste = triees.slice(n - 1)
  return [...garde, { libelle: `Autres (${reste.length})`, valeur: reste.reduce((t, p) => t + p.valeur, 0), autres: true }]
}

export function calculerStatistiques(donnees, debut, fin) {
  const complet = donnees.complet || donnees
  const activite = donnees.activite || 'tout'
  const mot = motArticle(donnees)
  const jours = joursEntre(debut, fin)
  const { lignes, total: t } = calculerInventaire(donnees, debut, fin)
  const ids = new Set(donnees.produits.map((p) => p.id))

  // ---------- Par jour ----------
  const farineJours = new Map((donnees.farine || []).map((f) => [f.date, f]))
  const depensesJour = new Map()
  const depensesAffectees = new Map() // 'date|affectation' -> montant
  for (const d of depensesPayees(depensesPeriode(donnees, debut, fin))) {
    depensesJour.set(d.date, (depensesJour.get(d.date) || 0) + d.montant)
    const cle = `${d.date}|${activiteDepense(d)}`
    depensesAffectees.set(cle, (depensesAffectees.get(cle) || 0) + d.montant)
  }
  // Vue « Tout » avec pâtisserie : chaque chiffre du jour est aussi donné par activité (barres à deux couleurs)
  const vues = activite === 'tout' && avecPatisserie(complet) ? ACTIVITES.map((a) => ({ ...a, vue: vueActivite(complet, a.id) })) : null
  function partsDuJour(date, f) {
    if (!vues) return null
    const chiffres = vues.map(({ id, libelle, vue }) => {
      const { lignes: la, total: ta } = calculerInventaire(vue, date, date)
      return { id, libelle, ventes: ta.montant, fabrique: ta.fabrique, pertes: bilanInvendus(vue, date, date, la).valeurPerdue, farine: kgActivite(f, id) || 0 }
    })
    const pour = (cle) => chiffres.map((c) => ({ id: c.id, libelle: c.libelle, valeur: c[cle] }))
    return {
      ventes: pour('ventes'),
      fabrique: pour('fabrique'),
      pertes: pour('pertes'),
      farine: pour('farine'),
      depenses: AFFECTATIONS_DEPENSE.map((a) => ({ id: a.id, libelle: a.libelle, valeur: depensesAffectees.get(`${date}|${a.id}`) || 0 })),
    }
  }
  const parJour = jours.map((date) => {
    const { lignes: lj, total: tj } = calculerInventaire(donnees, date, date)
    const inv = bilanInvendus(donnees, date, date, lj)
    const f = farineJours.get(date)
    return {
      date,
      ventes: tj.montant,
      vendu: tj.vendu,
      fabrique: tj.fabrique,
      livre: tj.livre,
      farine: kgActivite(f, donnees.activite || 'tout'),
      pertes: inv.valeurPerdue,
      depenses: depensesJour.get(date) || 0,
      caisse: ecartCaisse(complet, date, activite),
      actif: tj.fabrique > 0 || tj.montant !== 0,
      parts: partsDuJour(date, f),
    }
  })
  const joursActifs = parJour.filter((j) => j.actif)
  const nbActifs = joursActifs.length

  // ---------- 1. Ventes ----------
  const boutique = t.montantBrut - t.montantLivre - t.montantRevente - t.montantSacs
  const composition = [
    { id: 'boutique', libelle: 'Table de vente (espèces)', valeur: Math.max(0, boutique - t.wave) },
    { id: 'livraisons', libelle: 'Livraisons', valeur: t.montantLivre },
    { id: 'wave', libelle: 'Payé par Wave', valeur: t.wave },
    { id: 'revente', libelle: 'Revente des invendus', valeur: t.montantRevente },
    { id: 'sacs', libelle: 'Sacs d’invendus', valeur: t.montantSacs },
  ]
  const semaine = JOURS_SEMAINE.map((libelle, i) => {
    const js = joursActifs.filter((j) => indexSemaine(j.date) === i)
    return {
      libelle,
      jours: js.length,
      moyenne: js.length ? Math.round(js.reduce((s, j) => s + j.ventes, 0) / js.length) : 0,
      parts: vues && js.length ? vues.map((a, k) => ({ id: a.id, libelle: a.libelle, valeur: Math.round(js.reduce((s, j) => s + j.parts.ventes[k].valeur, 0) / js.length) })) : null,
    }
  })
  const tries = [...joursActifs].sort((a, b) => b.ventes - a.ventes)
  const moyenne = nbActifs ? Math.round(t.montant / nbActifs) : 0
  const semaineConnue = semaine.filter((s) => s.jours > 0)
  const meilleurJourSemaine = semaineConnue.length > 1 ? [...semaineConnue].sort((a, b) => b.moyenne - a.moyenne)[0] : null

  // Période précédente de même durée (si elle commence après le premier jour d'activité)
  const duree = ecartJours(debut, fin) + 1
  const finAvant = ajouterJours(debut, -1)
  const debutAvant = ajouterJours(debut, -duree)
  const avant = finAvant >= PREMIER_JOUR ? essentiel(donnees, debutAvant < PREMIER_JOUR ? PREMIER_JOUR : debutAvant, finAvant) : null
  const maintenant = essentiel(donnees, debut, fin)
  const comparaison = avant
    ? {
        debut: debutAvant < PREMIER_JOUR ? PREMIER_JOUR : debutAvant,
        fin: finAvant,
        ventes: variation(maintenant.ventes, avant.ventes),
        vendu: variation(maintenant.vendu, avant.vendu),
        resultat: variation(maintenant.resultat, avant.resultat),
        pertes: variation(maintenant.pertes, avant.pertes),
        avant,
      }
    : null

  // ---------- 2. Produits ----------
  const idsPatisserie = new Set(vues ? complet.produits.filter((p) => activiteProduit(p) === 'patisserie').map((p) => p.id) : [])
  const produits = lignes
    .filter((l) => l.fabrique || l.vendu || l.livre || l.montant)
    .map((l) => {
      let ruptures = 0
      let surplus = 0
      let joursProduits = 0
      for (const date of jours) {
        const s = donnees.saisies[date]?.[l.id]
        if (!s?.fabrique) continue
        joursProduits++
        const livresBoutique = livresParProduit(donnees, date, date).get(l.id)?.boutique || 0
        const reste = s.fabrique - (s.vendu || 0) - livresBoutique
        if (reste <= 0) ruptures++
        else if (reste / s.fabrique >= 0.3) surplus++
      }
      return {
        id: l.id,
        nom: l.nom,
        activite: vues ? (idsPatisserie.has(l.id) ? 'patisserie' : 'boulangerie') : null,
        montant: l.montant,
        vendu: l.vendu,
        livre: l.livre,
        fabrique: l.fabrique,
        restant: Math.max(0, l.restant),
        ecoulement: l.fabrique ? Math.min(1, (l.vendu + l.livreBoutique) / l.fabrique) : null,
        joursProduits,
        ruptures,
        surplus,
      }
    })
    .sort((a, b) => b.montant - a.montant)
  const conseils = []
  for (const p of produits) {
    if (p.joursProduits >= 2 && p.ruptures / p.joursProduits >= 0.5) conseils.push({ ton: 'succes', produit: p.nom, texte: `tout est vendu ${p.ruptures} jour${p.ruptures > 1 ? 's' : ''} sur ${p.joursProduits} : vous pouvez en fabriquer un peu plus` })
    else if (p.joursProduits >= 2 && p.surplus / p.joursProduits >= 0.5) conseils.push({ ton: 'avert', produit: p.nom, texte: `il reste au moins 30 % des ${mot}s ${p.surplus} jour${p.surplus > 1 ? 's' : ''} sur ${p.joursProduits} : fabriquez-en un peu moins` })
  }

  // ---------- 3. Production et farine ----------
  const farine = farinePeriode(donnees, debut, fin)
  const joursFarine = parJour.filter((j) => j.farine > 0)
  const painsAvecFarine = joursFarine.reduce((s, j) => s + j.fabrique, 0)
  const kgAvecFarine = joursFarine.reduce((s, j) => s + j.farine, 0)
  const kgParJour = joursFarine.length ? kgAvecFarine / joursFarine.length : 0
  const production = {
    fabrique: t.fabrique,
    moyenne: nbActifs ? Math.round(t.fabrique / nbActifs) : 0,
    farineKg: farine.kg,
    rendement: kgAvecFarine ? painsAvecFarine / kgAvecFarine : null,
    kgParJour,
    restant: farine.restant,
    dateRestant: farine.dateRestant,
    joursRestants: farine.restant != null && kgParJour > 0 ? Math.floor(farine.restant / kgParJour) : null,
  }

  // ---------- 4. Invendus et pertes ----------
  const inv = bilanInvendus(donnees, debut, fin, lignes)
  const invProduits = invendusParProduit(donnees, debut, fin)
  const invendus = {
    restant: inv.restant,
    nonRenseigne: inv.nonRenseigne,
    valeurPerdue: inv.valeurPerdue,
    reventePrevue: inv.reventePrevue,
    destinations: DESTINATIONS.map((d) => ({ id: d.id, libelle: d.libelle, valeur: inv[d.id] })),
    parProduit: [...invProduits.lignes].sort((a, b) => b.pertes - a.pertes || (b.jete + b.donne) - (a.jete + a.donne)),
    tauxPerte: t.fabrique ? (inv.jete + inv.donne) / t.fabrique : 0,
  }

  // ---------- 5. Livraisons et clients ----------
  const livrees = livraisonsPeriode(donnees, debut, fin).filter((l) => l.statut === 'livree')
  const clients = new Map()
  let encaisse = 0
  let aEncaisser = 0
  let painsBoutique = 0
  let painsAPart = 0
  for (const l of livrees) {
    const lignesActivite = l.lignes.filter((x) => ids.has(x.produitId))
    const pains = lignesActivite.reduce((s, x) => s + x.quantite, 0)
    const montant = lignesActivite.reduce((s, x) => s + x.quantite * x.prix, 0)
    if (!pains) continue
    const cle = l.client.trim().toLowerCase()
    const c = clients.get(cle) || { client: l.client.trim(), pains: 0, montant: 0, livraisons: 0, aEncaisser: 0 }
    c.pains += pains
    c.montant += montant
    c.livraisons += 1
    if (estPayee(l)) encaisse += montant
    else {
      aEncaisser += montant
      c.aEncaisser += montant
    }
    if (depuisBoutique(l)) painsBoutique += pains
    else painsAPart += pains
    clients.set(cle, c)
  }
  const livraisons = {
    nombre: livrees.filter((l) => l.lignes.some((x) => ids.has(x.produitId))).length,
    pains: painsBoutique + painsAPart,
    montant: t.montantLivre,
    encaisse,
    aEncaisser,
    painsBoutique,
    painsAPart,
    clients: [...clients.values()].sort((a, b) => b.pains - a.pains || b.montant - a.montant),
  }

  // ---------- 6. Caisse ----------
  const joursComptes = parJour.filter((j) => j.caisse)
  const retraits = retraitsPeriode(donnees, debut, fin)
  const wave = wavePeriode(donnees, debut, fin).total
  // Vue « Tout » avec pâtisserie : Wave de chaque caisse
  const waveParActivite = vues ? vues.map(({ id, libelle, vue }) => {
    const montant = wavePeriode(vue, debut, fin).total
    return { id, libelle, montant, part: wave ? montant / wave : null }
  }) : null
  const versements = versementsPeriode(donnees, debut, fin).total
  const encaisseTotal = joursComptes.reduce((s, j) => s + j.caisse.compte, 0)
  const decharges = (complet.decharges || []).filter((d) => d.date >= debut && d.date <= fin)
  const caisse = {
    joursComptes: joursComptes.length,
    ecartTotal: joursComptes.reduce((s, j) => s + j.caisse.ecart, 0),
    joursManque: joursComptes.filter((j) => j.caisse.ecart < 0).length,
    joursJuste: joursComptes.filter((j) => j.caisse.ecart === 0).length,
    joursSurplus: joursComptes.filter((j) => j.caisse.ecart > 0).length,
    plusGrosManque: joursComptes.reduce((m, j) => (j.caisse.ecart < (m?.caisse.ecart ?? 0) ? j : m), null),
    emporte: retraits.emporte,
    laisse: retraits.laisse,
    fermetures: retraits.liste.length,
    wave,
    waveParActivite,
    versements,
    // Depuis le premier jour d'activité jusqu'à aujourd'hui, quelle que soit la période choisie
    chronologie: chronologieCaisse(complet, PREMIER_JOUR, aujourdhui(), activite),
    partWave: encaisseTotal ? wave / encaisseTotal : null,
    decharges: { nombre: decharges.length, remis: decharges.reduce((s, d) => s + (d.montant || 0), 0) },
  }

  // ---------- 7. Dépenses et résultat ----------
  const listeDep = depensesPeriode(donnees, debut, fin)
  const parArticle = repartitionParArticle(listeDep)
  const totalDep = totalDepenses(listeDep)
  const depenses = {
    // Vue d'une activité : ses dépenses (hors dépenses communes, comptées seulement dans « Tout »)
    visible: true,
    horsCommunes: activite !== 'tout',
    total: totalDep,
    nombre: depensesPayees(listeDep).length,
    parArticle,
    plusGrosses: depensesPayees(listeDep).sort((a, b) => b.montant - a.montant).slice(0, 5),
    repas: t.repas,
    resultat: t.montant - totalDep,
    marge: t.montant ? (t.montant - totalDep) / t.montant : null,
  }

  // ---------- 8. Boulangerie et Pâtisserie ----------
  const activites = avecPatisserie(complet)
    ? ACTIVITES.map((a) => {
        const v = vueActivite(complet, a.id)
        const ta = calculerInventaire(v, debut, fin).total
        return { id: a.id, libelle: a.libelle, ventes: ta.montant, vendu: ta.vendu, fabrique: ta.fabrique }
      })
    : null

  return {
    debut,
    fin,
    activite,
    mot,
    jours,
    nbActifs,
    parJour,
    ventes: {
      total: t.montant,
      vendu: t.vendu,
      moyenne,
      composition,
      repas: t.repas,
      semaine,
      meilleurJourSemaine,
      meilleur: tries[0] || null,
      plusFaible: tries.length > 1 ? tries[tries.length - 1] : null,
      ecoulement: maintenant.ecoulement,
    },
    comparaison,
    produits,
    conseils,
    production,
    invendus,
    livraisons,
    caisse,
    depenses,
    activites,
  }
}

// ---------- Résumé WhatsApp ----------
const fcfa = (n) => `${formatNombre(n)} FCFA`
const pourcent = (x) => `${Math.round((x || 0) * 100)} %`
const evolution = (x) => (x == null || !Number.isFinite(x) ? '' : ` (${x > 0 ? '+' : ''}${Math.round(x * 100)} %)`)
const signeF = (n) => `${n > 0 ? '+' : ''}${fcfa(n)}`

export function texteStatistiques(s, nomBoulangerie) {
  const titre = s.activite === 'patisserie' ? 'Pâtisserie' : s.activite === 'boulangerie' ? 'Boulangerie' : 'Boulangerie et Pâtisserie'
  const L = []
  L.push(`📊 *Statistiques · ${nomBoulangerie}*`)
  L.push(`${titre} · ${libellePeriode(s.debut, s.fin)} · ${s.nbActifs} jour${s.nbActifs > 1 ? 's' : ''} d’activité`)
  if (s.comparaison) L.push(`_Évolution comparée au ${formatDateFr(s.comparaison.debut)} – ${formatDateFr(s.comparaison.fin)}_`)
  L.push('', '*1. Ventes*')
  L.push(`• Chiffre d’affaires : ${fcfa(s.ventes.total)}${evolution(s.comparaison?.ventes)}`)
  L.push(`• Moyenne : ${fcfa(s.ventes.moyenne)} par jour`)
  for (const p of s.ventes.composition.filter((x) => x.valeur > 0)) L.push(`• ${p.libelle} : ${fcfa(p.valeur)}`)
  if (s.ventes.repas > 0) L.push(`• Repas du personnel retirés : ${fcfa(s.ventes.repas)}`)
  if (s.ventes.meilleur) L.push(`• Meilleur jour : ${formatDateFr(s.ventes.meilleur.date)} (${fcfa(s.ventes.meilleur.ventes)})`)
  if (s.ventes.meilleurJourSemaine) L.push(`• Jour de la semaine le plus fort : ${s.ventes.meilleurJourSemaine.libelle.toLowerCase()}`)
  L.push('', '*2. Produits*')
  for (const p of s.produits.slice(0, 6)) L.push(`• ${p.nom} : ${fcfa(p.montant)} · ${formatNombre(p.vendu)} vendus · écoulement ${p.ecoulement == null ? '-' : pourcent(p.ecoulement)}`)
  for (const c of s.conseils) L.push(`💡 ${c.produit} : ${c.texte}`)
  L.push('', '*3. Production et farine*')
  L.push(`• ${Mots(s.mot || 'pain')} fabriqués : ${formatNombre(s.production.fabrique)} (${formatNombre(s.production.moyenne)} / jour)`)
  if (s.production.farineKg) L.push(`• Farine utilisée : ${formatKg(s.production.farineKg)} kg${s.production.rendement ? ` · ${formatKg(Math.round(s.production.rendement * 10) / 10)} ${s.mot || 'pain'}s / kg` : ''}`)
  if (s.production.restant != null) L.push(`• Farine restante : ${formatKg(s.production.restant)} kg${s.production.joursRestants != null ? ` (${s.production.joursRestants < 1 ? 'moins d’un jour' : `environ ${s.production.joursRestants} jours`})` : ''}`)
  L.push('', '*4. Invendus et pertes*')
  L.push(`• ${Mots(s.mot || 'pain')} restants : ${formatNombre(s.invendus.restant)} · ${s.invendus.destinations.filter((d) => d.valeur).map((d) => `${d.libelle.toLowerCase()} ${d.valeur}`).join(' · ') || 'destination non notée'}`)
  L.push(`• Valeur perdue : ${fcfa(s.invendus.valeurPerdue)}${evolution(s.comparaison?.pertes)}`)
  if (s.livraisons.nombre) {
    L.push('', '*5. Livraisons et clients*')
    L.push(`• ${s.livraisons.nombre} livraisons · ${formatNombre(s.livraisons.pains)} ${s.mot || 'pain'}s · ${fcfa(s.livraisons.montant)}`)
    L.push(`• Encaissé : ${fcfa(s.livraisons.encaisse)} · à encaisser : ${fcfa(s.livraisons.aEncaisser)}`)
    for (const c of s.livraisons.clients.slice(0, 3)) L.push(`• ${c.client} : ${formatNombre(c.pains)} ${s.mot || 'pain'}s · ${fcfa(c.montant)}`)
  }
  L.push('', '*6. Caisse*')
  L.push(`• Différence cumulée : ${signeF(s.caisse.ecartTotal)} sur ${s.caisse.joursComptes} jour${s.caisse.joursComptes > 1 ? 's' : ''} compté${s.caisse.joursComptes > 1 ? 's' : ''}`)
  L.push(`• ${s.caisse.joursJuste} juste · ${s.caisse.joursManque} en manque · ${s.caisse.joursSurplus} en surplus`)
  if (s.caisse.emporte) L.push(`• Emporté : ${fcfa(s.caisse.emporte)} · laissé : ${fcfa(s.caisse.laisse)}`)
  if (s.caisse.wave) {
    L.push(`• Wave : ${fcfa(s.caisse.wave)}`)
    for (const a of s.caisse.waveParActivite || []) L.push(`  – ${a.libelle} : ${fcfa(a.montant)}`)
  }
  const ch = s.caisse.chronologie
  if (ch.lignes.length) {
    L.push(`• Depuis le ${formatDateFr(ch.debut)} : versé par le propriétaire ${fcfa(ch.verse)} · emporté ${fcfa(ch.emporte)}`)
    if (ch.dernierLaisse !== null) L.push(`• Dernière somme laissée dans la caisse : ${fcfa(ch.dernierLaisse)}`)
  }
  if (s.caisse.decharges.nombre) L.push(`• Remis au propriétaire : ${fcfa(s.caisse.decharges.remis)} (${s.caisse.decharges.nombre} décharge${s.caisse.decharges.nombre > 1 ? 's' : ''})`)
  if (s.depenses.visible) {
    L.push('', '*7. Dépenses et résultat*')
    L.push(`• Dépenses payées : ${fcfa(s.depenses.total)}`)
    for (const a of s.depenses.parArticle.slice(0, 4)) L.push(`  – ${a.article} : ${fcfa(a.montant)}`)
    L.push(`• *Résultat : ${signeF(s.depenses.resultat)}*${evolution(s.comparaison?.resultat)}`)
  }
  if (s.activites) {
    L.push('', '*8. Boulangerie et Pâtisserie*')
    for (const a of s.activites) L.push(`• ${a.libelle} : ${fcfa(a.ventes)}`)
  }
  return L.join('\n')
}
