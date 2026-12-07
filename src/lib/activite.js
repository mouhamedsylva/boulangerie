// Deux activités séparées : la Boulangerie et la Pâtisserie.
// Chaque produit appartient à une activité (champ « activite », boulangerie par défaut).
// Les saisies, ventes, livraisons et invendus étant rangés par produit, filtrer la
// liste des produits suffit à séparer les chiffres. Les comptages de caisse portent
// aussi une activité. Les dépenses restent communes.

export const ACTIVITES = [
  { id: 'boulangerie', libelle: 'Boulangerie' },
  { id: 'patisserie', libelle: 'Pâtisserie' },
]

export const VUES = [...ACTIVITES, { id: 'tout', libelle: 'Tout' }]

export const activiteProduit = (p) => (p.activite === 'patisserie' ? 'patisserie' : 'boulangerie')
export const activiteComptage = (c) => (c.activite === 'patisserie' ? 'patisserie' : 'boulangerie')
export const libelleActivite = (id) => VUES.find((v) => v.id === id)?.libelle || 'Boulangerie'

// Activité proposée pour une catégorie de produit
export const activiteParCategorie = (categorie) => (categorie === 'Pâtisserie' || categorie === 'Viennoiserie' ? 'patisserie' : 'boulangerie')

// Vue des données limitée à une activité. LECTURE SEULE : les écritures passent
// toujours par setDonnees((d) => …) sur les données complètes.
// Les repas du personnel et la farine relèvent de la boulangerie.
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
  // Dépenses communes : affichées seulement dans la vue « Tout »
  vue.depenses = []
  // Wave est commun aux deux activités : compté dans « Tout » (ou s'il n'y a pas de pâtisserie)
  // Wave et versements du propriétaire sont communs : comptés dans « Tout » (ou s'il n'y a pas de pâtisserie)
  // (jamais dans la vue Pâtisserie seule)
  if (avecPatisserie(donnees) || activite === 'patisserie') {
    vue.wave = []
    vue.versements = []
  }
  if (activite === 'patisserie') vue.sacs = []
  if (activite !== 'boulangerie') {
    vue.repas = []
    vue.farine = []
    vue.abonnements = []
  }
  return vue
}

// Titre d'un document : « Boulangerie », « Pâtisserie » ou « Boulangerie et Pâtisserie »
export const titreActivite = (activite) => (activite === 'patisserie' ? 'Pâtisserie' : activite === 'boulangerie' ? 'Boulangerie' : 'Boulangerie et Pâtisserie')

// L'application compte-t-elle des produits de pâtisserie ?
export const avecPatisserie = (donnees) => donnees.produits.some((p) => activiteProduit(p) === 'patisserie')
