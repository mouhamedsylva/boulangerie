import { imageProduit } from '../lib/produits'

// Visuel du produit : photo, ou initiale sur fond doux si aucune image
export default function VisuelProduit({ produit, className = '' }) {
  const src = imageProduit(produit)
  return src ? (
    <img className={`visuel-produit ${className}`} src={src} alt="" loading="lazy" />
  ) : (
    <span className={`visuel-produit visuel-vide ${className}`} aria-hidden="true">{produit.nom.charAt(0).toUpperCase()}</span>
  )
}
