// Images et catégories des produits

const base = import.meta.env.BASE_URL

// Images fournies dans public/ (mot-clé recherché dans le nom du produit)
export const IMAGES_CATALOGUE = [
  { src: `${base}pain-long.png`, libelle: 'Pain long', motCle: 'long' },
  { src: `${base}pain-court.png`, libelle: 'Pain court', motCle: 'court' },
  { src: `${base}pain-gassama.png`, libelle: 'Pain gassama', motCle: 'gassama' },
]

export const CATEGORIES = ['Pain', 'Viennoiserie', 'Pâtisserie', 'Autre']

function normaliser(texte) {
  return texte
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

// Image du produit : celle choisie, sinon une image du catalogue dont le
// mot-clé figure dans le nom (« Pains Longs » → pain-long.png), sinon aucune.
// p.image : undefined = automatique, '' = sans image, sinon chemin ou photo importée.
export function imageProduit(p) {
  if (p.image != null) return p.image || null
  const nom = normaliser(p.nom)
  return IMAGES_CATALOGUE.find((i) => nom.includes(i.motCle))?.src || null
}

export const categorieProduit = (p) => p.categorie || 'Pain'

// Photo importée : réduite (480 px max) et compressée en JPEG pour tenir
// dans le stockage du navigateur.
export function redimensionnerImage(fichier, max = 480) {
  return new Promise((resoudre, rejeter) => {
    const url = URL.createObjectURL(fichier)
    const img = new Image()
    img.onload = () => {
      const echelle = Math.min(1, max / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * echelle)
      canvas.height = Math.round(img.height * echelle)
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#fff' // fond blanc pour les PNG transparents
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      resoudre(canvas.toDataURL('image/jpeg', 0.82))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      rejeter(new Error('Image illisible'))
    }
    img.src = url
  })
}

// Où un produit apparaît dans l'historique (un produit utilisé ne se supprime pas :
// ses chiffres disparaîtraient des inventaires passés ; on le désactive à la place)
export function historiqueProduit(donnees, id) {
  const jours = Object.values(donnees.saisies || {}).filter((j) => {
    const s = j?.[id]
    return s && ((s.fabrique || 0) > 0 || (s.vendu || 0) > 0)
  }).length
  const tickets = (donnees.ventes || []).filter((t) => !t.annule && t.lignes?.some((x) => x.produitId === id)).length
  const livraisons = (donnees.livraisons || []).filter((l) => l.lignes?.some((x) => x.produitId === id && (x.quantite || 0) > 0)).length
  const invendus = (donnees.invendus || []).filter((x) => x.produitId === id).length
  return { jours, tickets, livraisons, invendus, utilise: jours + tickets + livraisons + invendus > 0 }
}
