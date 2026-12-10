// Rapports WhatsApp (fin de journée, fin de mois) : texte prêt à envoyer.
// Mise en forme WhatsApp : *gras*. Envoi en un clic via un lien wa.me.
import { aujourdhui, bornesPeriode, formatDateFr, formatDateLongue, formatFCFA, formatMois, formatNombre } from './format'
import { donneesRapportMois, evolution } from './rapportMois'
import { formatKg, texteFarineUtilisee } from './farine'
import { resumeDestinations } from './invendus'
import { heureTicket } from './caisse'
import { donneesRapportJour } from './rapportJour'
import { numeroWhatsApp } from './livraisons'

// « (petit-déjeuner 1 000, déjeuner 2 500) »
const detailRepas = (x) => {
  const p = [x.petitDejeuner ? `petit-déjeuner ${formatNombre(x.petitDejeuner)}` : '', x.dejeuner ? `déjeuner ${formatNombre(x.dejeuner)}` : ''].filter(Boolean)
  return p.length ? ` (${p.join(', ')})` : ''
}

const signe = (n) => (n > 0 ? '+' : '') + formatFCFA(n)
const pluriel = (n, mot) => `${formatNombre(n)} ${mot}${n > 1 ? 's' : ''}`

function lignesInvendus(inv, mot = 'pain') {
  if (!inv.restant && !inv.renseigne) return []
  const detail = resumeDestinations(inv)
  return [
    `*Invendus* : ${pluriel(inv.restant, mot)}${detail ? ` (${detail})` : ''}${inv.nonRenseigne ? ` · ${inv.nonRenseigne} sans destination` : ''}`,
    ...(inv.valeurPerdue ? [`Pertes (jetés + donnés) : ${formatFCFA(inv.valeurPerdue)}`] : []),
  ]
}

// « (Gasoil 135 000, Courant 80 000, … +8 autres) » : les 5 plus grosses dépenses
function detailDepenses(lignes) {
  if (!lignes.length) return ''
  const tri = [...lignes].sort((a, b) => b.montant - a.montant)
  const autres = tri.length - 5
  return ` (${tri.slice(0, 5).map((d) => `${d.article} ${formatNombre(d.montant)}`).join(', ')}${autres > 0 ? `, +${autres} autre${autres > 1 ? 's' : ''}` : ''})`
}

// « Boulangerie : 12 300 FCFA (caisse 12 000, écart −300) »
function lignesActivites(activites) {
  if (!activites) return []
  return [
    '',
    '*Par activité*',
    ...activites.map((a) => `• ${a.libelle} : ${formatFCFA(a.ventes)}${a.compte === null ? ' · caisse non comptée' : ` · caisse ${formatFCFA(a.compte)} (attendu ${formatFCFA(a.attendu)}, écart ${signe(a.ecart)})`}`),
  ]
}

// Caisse du jour : espèces + Wave (un montant par caisse, additionnés ici)
function lignesCaisse(r) {
  const c = r.caisse
  const v = c.versement > 0 ? [`*Versé par le propriétaire* : ${formatFCFA(c.versement)} (compté dans l’attendu)`] : []
  const f = c.fondVeille > 0 ? [`*Fond laissé la veille* : ${formatFCFA(c.fondVeille)} (compté dans l’attendu)`] : []
  const lp = c.livraisonsPayees > 0 ? [`*Livraisons payées ce jour* : ${formatFCFA(c.livraisonsPayees)} (comptées dans l’attendu)`] : []
  const e = c.laisse != null ? [`*Laissé dans la caisse* : ${formatFCFA(c.laisse)} · *emporté* : ${formatFCFA(c.emporte)}${c.emportePar ? ` (${c.emportePar})` : ''}`] : []
  return [...v, ...f, ...lp, ...lignesEncaisse(r), ...e]
}
function lignesEncaisse(r) {
  const c = r.caisse
  const w = c.wave
  if (r.activites) {
    if (w == null) return []
    const toutes = r.activites.every((a) => a.compte !== null)
    return [
      `*Wave (les deux caisses)* : ${formatFCFA(w)}`,
      ...(toutes && c.encaisse != null ? [`*Total encaissé (espèces + Wave)* : ${formatFCFA(c.encaisse)} (attendu ${formatFCFA(c.attendu)}, écart ${signe(c.ecart)})`] : []),
    ]
  }
  if (c.compte === null) return ['*Caisse* : non comptée', ...(w != null ? [`*Wave* : ${formatFCFA(w)}`] : [])]
  if (w != null) return [`*Caisse* : espèces ${formatFCFA(c.compte)} + Wave ${formatFCFA(w)} = ${formatFCFA(c.encaisse)} (attendu ${formatFCFA(c.attendu)}, écart ${signe(c.ecart)})`]
  return [`*Caisse* : ${formatFCFA(c.compte)} comptés (attendu ${formatFCFA(c.attendu)}, écart ${signe(c.ecart)})`]
}

// Rapport d'une journée : récapitulatif figé de la clôture, sinon calculé maintenant
export function rapportJour(donnees, date) {
  const r = donneesRapportJour(donnees, date)
  const section = (titre) => ['', `*▸ ${titre}*`]
  const evo = r.veille ? evolution(r.ventes, r.veille.ventes) : null
  const sansPoint = (o) => o.replace(/\.$/, '')
  return [
    `*${r.nomBoulangerie.toUpperCase()}*`,
    `*Rapport journalier · ${formatDateLongue(date)}*`,
    `Réf. ${r.reference} · ${r.cloture ? `journée clôturée à ${heureTicket(r.cloture.le)}` : 'journée non clôturée (chiffres provisoires)'}`,
    '━━━━━━━━━━━━━━━━━━',
    ...section('CHIFFRES CLÉS'),
    `Ventes du jour : *${formatFCFA(r.ventes)}*${evo != null ? ` (${evo > 0 ? '+' : ''}${evo} % vs la veille)` : ''}`,
    `Encaissé : *${r.caisse.encaisse == null ? 'caisse non comptée' : formatFCFA(r.caisse.encaisse)}*${r.caisse.ecart == null ? '' : r.caisse.ecart === 0 ? ' (caisse juste)' : ` (écart ${signe(r.caisse.ecart)})`}`,
    `Dépenses payées : *${formatFCFA(r.depenses.total)}*`,
    `Résultat du jour : *${signe(r.resultat)}*`,
    ...section('VENTES'),
    `• Production : ${pluriel(r.production.fabrique, r.mot || 'pain')} · écoulement ${Math.round(r.ecoulement * 100)} %`,
    `• Boutique : ${pluriel(r.boutique.vendu, r.mot || 'pain')} · ${formatFCFA(r.boutique.montant)}`,
    ...(r.livraisons.nombre ? [`• Livraisons : ${r.livraisons.nombre} (${pluriel(r.livraisons.pains, r.mot || 'pain')}) · ${formatFCFA(r.livraisons.montant)}`] : []),
    ...(r.revente.pains ? [`• Revente des invendus d’hier : ${pluriel(r.revente.pains, r.mot || 'pain')} · ${formatFCFA(r.revente.montant)}`] : []),
    ...(r.sacs?.montant ? [`• Sacs de pains invendus : ${pluriel(r.sacs.sacs, 'sac')} · ${formatFCFA(r.sacs.montant)}`] : []),
    ...(r.caisse.wave > 0 ? [`• Dont payé par Wave : ${formatFCFA(r.caisse.wave)}`] : []),
    ...(r.repas?.total ? [`• Repas du personnel : − ${formatFCFA(r.repas.total)}${detailRepas(r.repas)}`] : []),
    `*Total des ventes : ${formatFCFA(r.ventes)}*`,
    ...lignesActivites(r.activites).slice(2).map((l) => `   ${l.replace('• ', 'dont ')}`),
    ...(r.produits.length ? section('PAR PRODUIT') : []),
    ...r.produits.map((p) => `• ${p.nom} : ${formatNombre(p.vendu)}/${formatNombre(p.fabrique)} vendu${p.vendu > 1 ? 's' : ''}${p.livre ? ` + ${formatNombre(p.livre)} livré${p.livre > 1 ? 's' : ''}` : ''} · ${formatFCFA(p.montant)}`),
    ...section('CAISSE'),
    ...(lignesCaisse(r).length ? lignesCaisse(r).map((l) => `• ${l.replaceAll('*', '')}`) : ['• Wave non saisi (caisses par activité ci-dessus)']),
    ...section('PRODUCTION'),
    `• Farine : ${r.farine.kg == null ? 'utilisée non saisie' : `${texteFarineUtilisee(r.farine)} utilisés`}${r.farine.restant == null ? '' : ` · reste ${formatKg(r.farine.restant)} kg`}`,
    ...(lignesInvendus(r.invendus, r.mot).length ? lignesInvendus(r.invendus, r.mot).map((l) => `• ${l.replaceAll('*', '')}`) : ['• Invendus : aucun']),
    ...section('DÉPENSES'),
    `• Total payé : ${formatFCFA(r.depenses.total)}${r.depenses.nombre ? ` (${pluriel(r.depenses.nombre, 'achat')})` : ''}`,
    ...(r.depensesLignes.length ? [`• Détail :${detailDepenses(r.depensesLignes).replace(/^ \(|\)$/g, ' ').trimEnd()}`] : []),
    ...section('À RETENIR'),
    ...r.observations.map((o) => `• ${sansPoint(o)}`),
    ...(r.cloture?.note ? [`• Note : ${r.cloture.note}`] : []),
    '',
    `_Rapport établi le ${formatDateFr(aujourdhui())} · ${r.nomBoulangerie}_`,
  ].join('\n')
}

// Rapport d'un mois (mois = n'importe quelle date du mois)
export function rapportMois(donnees, mois) {
  const r = donneesRapportMois(donnees, mois)
  const v = r.ventes
  const section = (titre) => ['', `*▸ ${titre}*`]
  const pct = (part, tout) => (tout ? ` (${Math.round((part / tout) * 100)} %)` : '')
  const evo = r.precedent ? evolution(v.total, r.precedent.ventes) : null
  const autres = r.depenses.postes.length - 5
  return [
    `*${r.nomBoulangerie.toUpperCase()}*`,
    `*Rapport mensuel · ${r.libelleMois}*`,
    `Réf. ${r.reference} · ${pluriel(r.jours, 'jour')} d’activité · ${r.clotures} clôturé${r.clotures > 1 ? 's' : ''}${r.moisEnCours ? ' · mois en cours' : ''}`,
    '━━━━━━━━━━━━━━━━━━',
    ...section('CHIFFRES CLÉS'),
    `Ventes totales : *${formatFCFA(v.total)}*${evo != null ? ` (${evo > 0 ? '+' : ''}${evo} % vs ${formatMois(r.precedent.mois).toLowerCase()})` : ''}`,
    `Dépenses payées : *${formatFCFA(r.depenses.total)}*`,
    `Résultat : *${signe(r.resultat)}* (${r.resultat >= 0 ? 'bénéfice' : 'déficit'})`,
    ...(v.moyenne ? [`Moyenne par jour de vente : ${formatFCFA(v.moyenne)}`] : []),
    ...(r.meilleur ? [`Meilleur jour : ${formatDateLongue(r.meilleur.date).toLowerCase()} (${formatFCFA(r.meilleur.ventes)})`] : []),
    ...section('VENTES'),
    `• Boutique : ${pluriel(r.pains.vendu, r.mot || 'pain')} · ${formatFCFA(v.boutique)}`,
    ...(r.pains.livre ? [`• Livraisons : ${pluriel(r.pains.livre, r.mot || 'pain')} · ${formatFCFA(v.livraisons)}`] : []),
    ...(r.pains.revendu ? [`• Revente d’invendus : ${pluriel(r.pains.revendu, r.mot || 'pain')} · ${formatFCFA(v.revente)}`] : []),
    ...(v.sacs ? [`• Sacs de pains invendus : ${pluriel(r.pains.sacs, 'sac')} · ${formatFCFA(v.sacs)}`] : []),
    ...(v.wave ? [`• Dont payé par Wave : ${formatFCFA(v.wave)}`] : []),
    ...(v.repas ? [`• Repas du personnel : − ${formatFCFA(v.repas)}`] : []),
    `*Total des ventes : ${formatFCFA(v.total)}*`,
    ...(r.parActivite ? r.parActivite.map((a) => `   dont ${a.libelle} : ${formatFCFA(a.montant)}`) : []),
    ...(r.produits.length ? section('PAR PRODUIT') : []),
    ...r.produits.map((p) => `• ${p.nom} : ${formatNombre(p.vendu)} vendu${p.vendu > 1 ? 's' : ''}${p.livre ? ` + ${formatNombre(p.livre)} livré${p.livre > 1 ? 's' : ''}` : ''} · ${formatFCFA(p.montant)}`),
    ...section('CAISSE'),
    `• Espèces comptées : ${r.caisse.especes == null ? 'aucun comptage' : `${formatFCFA(r.caisse.especes)} (${pluriel(r.caisse.joursComptes, 'jour')})`}`,
    ...(r.caisse.wave ? [`• Reçu par Wave : ${formatFCFA(r.caisse.wave)}`] : []),
    ...(r.caisse.especes != null || r.caisse.wave ? [`• Total encaissé : ${formatFCFA(r.caisse.encaisse)}`] : []),
    ...(r.caisse.versements ? [`• Versé par le propriétaire : ${formatFCFA(r.caisse.versements)}`] : []),
    ...(r.caisse.fermetures ? [`• Emporté de la caisse : ${formatFCFA(r.caisse.emporte)} (${pluriel(r.caisse.fermetures, 'fermeture')}, laissé ${formatFCFA(r.caisse.laisse)})`] : []),
    ...(r.livraisons.aEncaisser ? [`• Livraisons à encaisser : ${formatFCFA(r.livraisons.aEncaisser)}`] : []),
    ...section('PRODUCTION'),
    `• ${r.mot === 'produit' ? 'Produits' : 'Pains'} mis en vente : ${formatNombre(r.pains.fabrique)} · écoulement ${Math.round(r.pains.ecoulement * 100)} %`,
    `• Farine : ${r.farine.kg == null ? 'non saisie' : `${texteFarineUtilisee(r.farine)} utilisés (${pluriel(r.farine.jours, 'jour')})`}${r.farine.restant == null ? '' : ` · reste ${formatKg(r.farine.restant)} kg`}`,
    ...lignesInvendus(r.invendus, r.mot).map((l) => `• ${l.replaceAll('*', '')}`),
    ...section(`DÉPENSES${r.parActivite ? ' (COMMUNES)' : ''}`),
    `• Total payé : ${formatFCFA(r.depenses.total)} (${pluriel(r.depenses.nombre, 'achat')})`,
    ...r.depenses.postes.slice(0, 5).map((p) => `• ${p.article} : ${formatFCFA(p.montant)}${pct(p.montant, r.depenses.total)}`),
    ...(autres > 0 ? [`• … et ${autres} autre${autres > 1 ? 's' : ''} poste${autres > 1 ? 's' : ''}`] : []),
    ...(r.depenses.resteAAcheter > 0 ? [`• Reste à acheter : ${formatFCFA(r.depenses.resteAAcheter)}`] : []),
    ...section('À RETENIR'),
    ...r.observations.map((o) => `• ${o}`),
    '',
    `_Rapport établi le ${formatDateFr(aujourdhui())} · ${r.nomBoulangerie}_`,
  ].join('\n')
}


// Lien WhatsApp avec le message déjà écrit (numéro vide = choisir le contact dans WhatsApp)
export function lienWhatsApp(telephone, texte) {
  const num = numeroWhatsApp(telephone)
  return `https://wa.me/${num}?text=${encodeURIComponent(texte)}`
}

// Le mois précédent est-il terminé et pas encore envoyé ?
export function moisAEnvoyer(donnees, jour) {
  const precedent = bornesPeriode('mois', jour)
  const [a, m] = precedent.debut.split('-').map(Number)
  const d = new Date(a, m - 2, 1)
  const cle = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  const actif = Object.keys(donnees.saisies || {}).some((x) => x.startsWith(cle))
  const envoyes = donnees.parametres.rapportsEnvoyes || []
  return actif && !envoyes.includes(cle) ? `${cle}-01` : null
}
