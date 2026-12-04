// Rapports WhatsApp (fin de journée, fin de mois) : texte prêt à envoyer.
// Mise en forme WhatsApp : *gras*. Envoi en un clic via un lien wa.me.
import { bornesPeriode, formatDateLongue, formatFCFA, formatMois, formatNombre } from './format'
import { calculerInventaire } from './inventaire'
import { depensesPeriode, repartitionParArticle, totalDepenses } from './depenses'
import { farinePeriode, formatKg } from './farine'
import { bilanInvendus, resumeDestinations } from './invendus'
import { totalEnCaisse, heureTicket } from './caisse'
import { clotureDu, recapJournee } from './cloture'
import { numeroWhatsApp } from './livraisons'
import { repasPeriode } from './repas'
import { ACTIVITES, avecPatisserie, vueActivite } from './activite'

// « (petit-déjeuner 1 000, déjeuner 2 500) »
const detailRepas = (x) => {
  const p = [x.petitDejeuner ? `petit-déjeuner ${formatNombre(x.petitDejeuner)}` : '', x.dejeuner ? `déjeuner ${formatNombre(x.dejeuner)}` : ''].filter(Boolean)
  return p.length ? ` (${p.join(', ')})` : ''
}

const signe = (n) => (n > 0 ? '+' : '') + formatFCFA(n)
const pluriel = (n, mot) => `${formatNombre(n)} ${mot}${n > 1 ? 's' : ''}`

function lignesInvendus(inv) {
  if (!inv.restant && !inv.renseigne) return []
  const detail = resumeDestinations(inv)
  return [
    `*Invendus* : ${pluriel(inv.restant, 'pain')}${detail ? ` (${detail})` : ''}${inv.nonRenseigne ? ` · ${inv.nonRenseigne} sans destination` : ''}`,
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

// Rapport d'une journée : récapitulatif figé de la clôture, sinon calculé maintenant
export function rapportJour(donnees, date) {
  const cloture = clotureDu(donnees, date)
  const r = cloture?.recap || recapJournee(donnees, date)
  const nom = donnees.parametres.nomBoulangerie
  return [
    `*${nom} : rapport du ${formatDateLongue(date).toLowerCase()}*`,
    cloture ? `Journée clôturée à ${heureTicket(cloture.le)}` : 'Journée non clôturée (chiffres provisoires)',
    '',
    `*Production* : ${pluriel(r.production.fabrique, 'pain')}`,
    `*Ventes boutique* : ${pluriel(r.boutique.vendu, 'pain')} · ${formatFCFA(r.boutique.montant)}`,
    ...(r.livraisons.nombre ? [`*Livraisons* : ${r.livraisons.nombre} (${pluriel(r.livraisons.pains, 'pain')}) · ${formatFCFA(r.livraisons.montant)}`] : []),
    ...(r.revente.pains ? [`*Revente des invendus d’hier* : ${pluriel(r.revente.pains, 'pain')} · ${formatFCFA(r.revente.montant)}`] : []),
    ...(r.repas?.total ? [`*Repas du personnel* : − ${formatFCFA(r.repas.total)}${detailRepas(r.repas)}`] : []),
    `*Total des ventes${r.repas?.total ? ' (après repas)' : ''} : ${formatFCFA(r.ventes)}*`,
    ...lignesActivites(r.activites),
    '',
    ...(r.activites ? [] : [r.caisse.compte === null
      ? '*Caisse* : non comptée'
      : `*Caisse* : ${formatFCFA(r.caisse.compte)} comptés (attendu ${formatFCFA(r.caisse.attendu)}, écart ${signe(r.caisse.ecart)})`]),
    `*Farine* : ${r.farine.kg == null ? 'utilisée non saisie' : `${formatKg(r.farine.kg)} kg utilisés`}${r.farine.restant == null ? '' : ` · reste ${formatKg(r.farine.restant)} kg`}`,
    ...lignesInvendus(r.invendus),
    `*Dépenses${r.activites ? ' (communes)' : ''}* : ${formatFCFA(r.depenses.total)}${detailDepenses(r.depenses.lignes)}`,
    `*Résultat du jour : ${signe(r.resultat)}*`,
    ...(cloture?.note ? ['', `Note : ${cloture.note}`] : []),
    ...(r.alertes.length ? ['', 'À vérifier :', ...r.alertes.map((a) => `• ${a}`)] : []),
  ].join('\n')
}

// Rapport d'un mois (mois = n'importe quelle date du mois)
export function rapportMois(donnees, mois) {
  const { debut, fin } = bornesPeriode('mois', mois)
  const { lignes, total: t } = calculerInventaire(donnees, debut, fin)
  const depenses = depensesPeriode(donnees, debut, fin)
  const dep = totalDepenses(depenses)
  const farine = farinePeriode(donnees, debut, fin)
  const caisse = totalEnCaisse(donnees, debut, fin)
  const inv = bilanInvendus(donnees, debut, fin, lignes)
  const jours = Object.keys(donnees.saisies || {}).filter((d) => d >= debut && d <= fin).sort()
  const clotures = (donnees.clotures || []).filter((c) => c.date >= debut && c.date <= fin).length
  // Meilleur jour (chiffre d'affaires)
  let meilleur = null
  for (const d of jours) {
    const m = calculerInventaire(donnees, d, d).total.montant
    if (!meilleur || m > meilleur.montant) meilleur = { date: d, montant: m }
  }
  const postes = repartitionParArticle(depenses).slice(0, 5)
  const boutique = t.montantBrut - t.montantLivre - t.montantRevente
  const repas = repasPeriode(donnees, debut, fin)
  return [
    `*${donnees.parametres.nomBoulangerie} : rapport de ${formatMois(mois).toLowerCase()}*`,
    `${pluriel(jours.length, 'jour')} d’activité · ${clotures} clôturé${clotures > 1 ? 's' : ''}`,
    '',
    `*Production* : ${pluriel(t.fabrique, 'pain')}`,
    `*Ventes boutique* : ${pluriel(t.vendu, 'pain')} · ${formatFCFA(boutique)}`,
    ...(t.livre ? [`*Livraisons* : ${pluriel(t.livre, 'pain')} · ${formatFCFA(t.montantLivre)}`] : []),
    ...(t.revendu ? [`*Revente d’invendus* : ${pluriel(t.revendu, 'pain')} · ${formatFCFA(t.montantRevente)}`] : []),
    ...(repas.total ? [`*Repas du personnel* : − ${formatFCFA(repas.total)}${detailRepas(repas)}`] : []),
    `*Total des ventes${repas.total ? ' (après repas)' : ''} : ${formatFCFA(t.montant)}*`,
    ...(avecPatisserie(donnees) ? ACTIVITES.map((a) => `• ${a.libelle} : ${formatFCFA(calculerInventaire(vueActivite(donnees, a.id), debut, fin).total.montant)}`) : []),
    ...(meilleur?.montant ? [`Meilleur jour : ${formatDateLongue(meilleur.date).toLowerCase()} (${formatFCFA(meilleur.montant)})`] : []),
    '',
    caisse.jours ? `*Caisse comptée* : ${formatFCFA(caisse.montant)} (dernier comptage de ${pluriel(caisse.jours, 'jour')})` : '*Caisse* : aucun comptage',
    `*Farine* : ${farine.jours ? `${formatKg(farine.kg)} kg utilisés sur ${pluriel(farine.jours, 'jour')}` : 'non saisie'}${farine.restant == null ? '' : ` · reste ${formatKg(farine.restant)} kg`}`,
    ...lignesInvendus(inv),
    `*Dépenses${avecPatisserie(donnees) ? ' (communes)' : ''}* : ${formatFCFA(dep)}`,
    ...postes.map((p) => `• ${p.article} : ${formatFCFA(p.montant)}`),
    '',
    `*Résultat du mois : ${signe(t.montant - dep)}*`,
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
