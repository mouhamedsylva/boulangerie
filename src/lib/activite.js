// Deux activités séparées : la Boulangerie et la Pâtisserie.
// Chaque produit appartient à une activité (champ « activite », boulangerie par défaut).
// Les saisies, ventes, livraisons et invendus étant rangés par produit, filtrer la
// liste des produits suffit à séparer les chiffres. Les comptages de caisse, les dépenses,
// les décharges et les abonnements portent aussi une activité. Le Wave et les versements
// du propriétaire ont un montant par caisse. Les dépenses peuvent aussi être « communes »
// (loyer, électricité…) : elles ne comptent que dans la vue « Tout ».

export const ACTIVITES = [
  { id: 'boulangerie', libelle: 'Boulangerie' },
  { id: 'patisserie', libelle: 'Pâtisserie' },
]


export const VUES = [...ACTIVITES, { id: 'tout', libelle: 'Tout' }]

export const activiteProduit = (p) => (p.activite === 'patisserie' ? 'patisserie' : 'boulangerie')
export const activiteComptage = (c) => (c.activite === 'patisserie' ? 'patisserie' : 'boulangerie')
export const activiteDecharge = (d) => (d.activite === 'patisserie' ? 'patisserie' : 'boulangerie')
export const activiteAbonnement = (a) => (a.activite === 'patisserie' ? 'patisserie' : 'boulangerie')

// Dépenses : boulangerie (par défaut), pâtisserie ou commune aux deux
export const AFFECTATIONS_DEPENSE = [...ACTIVITES, { id: 'commune', libelle: 'Commune' }]
export const activiteDepense = (d) => (d.activite === 'patisserie' || d.activite === 'commune' ? d.activite : 'boulangerie')
export const libelleAffectation = (id) => AFFECTATIONS_DEPENSE.find((a) => a.id === id)?.libelle || 'Boulangerie'

// Wave et versements : une ligne par jour, « montant » pour la caisse Boulangerie,
// « patisserie » pour la caisse Pâtisserie. null = non saisi.
export function montantCaisse(ligne, activite) {
  if (!ligne) return null
  const b = ligne.montant ?? null
  const p = ligne.patisserie ?? null
  if (activite === 'boulangerie') return b
  if (activite === 'patisserie') return p
  return b === null && p === null ? null : (b || 0) + (p || 0)
}
// Lignes ramenées à une seule caisse (vue d'une activité)
const lignesCaisse = (liste, activite) =>
  (liste || []).map((x) => ({ id: x.id, date: x.date, montant: montantCaisse(x, activite) })).filter((x) => x.montant !== null)
export const libelleActivite = (id) => VUES.find((v) => v.id === id)?.libelle || 'Boulangerie'

// Activité proposée pour une catégorie de produit
export const activiteParCategorie = (categorie) => (categorie === 'Pâtisserie' || categorie === 'Viennoiserie' ? 'patisserie' : 'boulangerie')

// Vue des données limitée à une activité. LECTURE SEULE : les écritures passent
// toujours par setDonnees((d) => …) sur les données complètes.
// Les repas du personnel relèvent de la boulangerie ; la farine est un stock commun (kilos utilisés par activité).
export function vueActivite(donnees, activite) {
  if (!activite || activite === 'tout') return { ...donnees, activite: 'tout', complet: donnees }
  const vue = {
    ...donnees,
    activite,
    complet: donnees, // données complètes (clôture, rapports : toujours pour les deux activités)
    produits: donnees.produits.filter((p) => activiteProduit(p) === activite),
    comptages: (donnees.comptages || []).filter((c) => activiteComptage(c) === activite),
  }
  // Livraisons : celles qui contiennent au moins un produit de l'activité
  const ids = new Set(vue.produits.map((p) => p.id))
  vue.livraisons = (donnees.livraisons || []).filter((l) => l.lignes.some((x) => ids.has(x.produitId)))
  // Dépenses de l'activité (les dépenses communes ne comptent que dans la vue « Tout »)
  vue.depenses = (donnees.depenses || []).filter((d) => activiteDepense(d) === activite)
  // Wave et versements : le montant de la caisse de cette activité
  vue.wave = lignesCaisse(donnees.wave, activite)
  vue.versements = lignesCaisse(donnees.versements, activite)
  vue.decharges = (donnees.decharges || []).filter((d) => activiteDecharge(d) === activite)
  vue.abonnements = (donnees.abonnements || []).filter((a) => activiteAbonnement(a) === activite)
  if (activite === 'patisserie') {
    // Sacs de pains invendus et repas du personnel : boulangerie
    vue.sacs = []
    vue.repas = []
  }
  return vue
}

// Titre d'un document : « Boulangerie », « Pâtisserie » ou « Boulangerie et Pâtisserie »
export const titreActivite = (activite) => (activite === 'patisserie' ? 'Pâtisserie' : activite === 'boulangerie' ? 'Boulangerie' : 'Boulangerie et Pâtisserie')

// L'application compte-t-elle des produits de pâtisserie ?
export const avecPatisserie = (donnees) => donnees.produits.some((p) => activiteProduit(p) === 'patisserie')

// Mot pour les articles comptés : « pain » en Boulangerie, « produit » en Pâtisserie,
// et dans la vue « Tout » « produit » seulement s'il existe des produits de pâtisserie.
// donnees = vue (vueActivite) ou données complètes ; activite force une activité.
export function motArticle(donnees, activite = donnees?.activite || 'tout') {
  if (activite === 'boulangerie') return 'pain'
  if (activite === 'patisserie') return 'produit'
  const tout = donnees?.complet || donnees
  return tout?.produits && avecPatisserie(tout) ? 'produit' : 'pain'
}
// « Pains » / « Produits »
export const Mots = (mot) => mot.charAt(0).toUpperCase() + mot.slice(1) + 's'
