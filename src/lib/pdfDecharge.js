// Décharge en PDF : reçu de la somme remise au propriétaire, avec sa signature
import { jsPDF } from 'jspdf'
import { aujourdhui, formatDateFr, formatDateLongue, formatNombre } from './format'
import { ACCENT, BORD, ENCRE, FOND, GRIS, M, TEXTE, enTeteDocument, etiquette, piedDePage } from './pdf'
import { enLettres } from './decharges'

export const nomFichierDecharge = (d) => `decharge_${d.numero || d.date}.pdf`
const fcfa = (n) => `${formatNombre(n)} FCFA`

// d : décharge ; parametres : nomBoulangerie, adresse, telephone
export function construirePDFDecharge(d, parametres) {
  const doc = new jsPDF({ format: 'a4', unit: 'mm' })
  const L = doc.internal.pageSize.getWidth()
  const W = L - 2 * M
  const nom = parametres.nomBoulangerie
  doc.setProperties({ title: `Décharge ${d.numero} - ${nom}`, author: nom })
  doc.setLineHeightFactor(1.45)

  enTeteDocument(doc, { nomBoulangerie: nom, adresse: parametres.adresse, telephone: parametres.telephone, titre: 'DÉCHARGE', sousTitre: `N° ${d.numero}  ·  remise du ${formatDateFr(d.date)}` })

  // ---------- Bandeau ----------
  const infos = [
    ['N° de décharge', d.numero],
    ['Date de remise', formatDateFr(d.date)],
    ['Période', `du ${formatDateFr(d.debut)} au ${formatDateFr(d.fin)}`],
    ['Établi le', formatDateFr(aujourdhui())],
  ]
  doc.setFillColor(...FOND)
  doc.roundedRect(M, 41, W, 15, 2, 2, 'F')
  const largeurs = [0.24, 0.2, 0.36, 0.2].map((f) => f * W)
  let x = M + 5
  infos.forEach(([lib, val], i) => {
    etiquette(doc, lib, x, 46.3)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.3)
    doc.setTextColor(...ENCRE)
    doc.text(val, x, 51.8)
    x += largeurs[i]
  })

  // ---------- Texte de la décharge ----------
  let y = 70
  const proprietaire = d.proprietaire?.trim() || '................................................'
  const lettres = enLettres(d.montant)
  const texte =
    `Je soussigné(e), ${proprietaire}, propriétaire de ${nom}, reconnais avoir reçu ce jour, ` +
    `${formatDateLongue(d.date).toLowerCase()}, la somme de ${fcfa(d.montant)} ` +
    `(${lettres} francs CFA), au titre des recettes de la période du ${formatDateFr(d.debut)} au ${formatDateFr(d.fin)}.`
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10.5)
  doc.setTextColor(...TEXTE)
  const lignes = doc.splitTextToSize(texte, W)
  doc.text(lignes, M, y)
  y += lignes.length * 5.6 + 8

  // ---------- Montants ----------
  const cases = [
    ['Somme totale de la période', fcfa(d.total), false],
    ['Somme remise au propriétaire', fcfa(d.montant), true],
    ['Reste en caisse (note)', d.reste == null ? '-' : fcfa(d.reste), false],
  ]
  const lc = (W - 8) / 3
  cases.forEach(([lib, val, fort], i) => {
    const cx = M + i * (lc + 4)
    if (fort) {
      doc.setFillColor(...ENCRE)
      doc.roundedRect(cx, y, lc, 24, 2, 2, 'F')
      doc.setFillColor(...ACCENT)
      doc.rect(cx, y + 4, 1.4, 16, 'F')
    } else {
      doc.setDrawColor(...BORD)
      doc.setLineWidth(0.3)
      doc.roundedRect(cx, y, lc, 24, 2, 2, 'S')
    }
    etiquette(doc, lib, cx + 5, y + 7, undefined, fort ? [200, 195, 190] : GRIS)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(15)
    doc.setTextColor(...(fort ? [255, 255, 255] : ENCRE))
    doc.text(val, cx + 5, y + 17)
  })
  y += 32
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(8.5)
  doc.setTextColor(...GRIS)
  const enToutes = doc.splitTextToSize(`Arrêtée la présente décharge à la somme de ${lettres} francs CFA.`, W)
  doc.text(enToutes, M, y)
  y += enToutes.length * 4.6 + 4

  if (d.note?.trim()) {
    doc.setFillColor(...FOND)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.8)
    const ln = doc.splitTextToSize(d.note.trim(), W - 10)
    const h = 11 + ln.length * 4.4
    doc.roundedRect(M, y, W, h, 2, 2, 'F')
    etiquette(doc, 'Note', M + 5, y + 6)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.8)
    doc.setTextColor(...TEXTE)
    doc.text(ln, M + 5, y + 11.5)
    y += h + 6
  }

  // ---------- Signatures ----------
  y += 6
  const lS = (W - 8) / 2
  const hS = 52
  const blocs = [
    ['Remis par', d.remisPar?.trim() || '', null],
    ['Signature du propriétaire', d.proprietaire?.trim() || '', d.signature],
  ]
  blocs.forEach(([titre, qui, image], i) => {
    const sx = M + i * (lS + 8)
    doc.setDrawColor(...BORD)
    doc.setLineWidth(0.3)
    doc.roundedRect(sx, y, lS, hS, 2, 2, 'S')
    etiquette(doc, titre, sx + 5, y + 6.5)
    if (qui) {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9)
      doc.setTextColor(...ENCRE)
      doc.text(qui, sx + 5, y + 12)
    }
    if (image) {
      try {
        const props = doc.getImageProperties(image)
        const maxL = lS - 10
        const maxH = hS - 26
        const r = Math.min(maxL / props.width, maxH / props.height)
        const iw = props.width * r
        const ih = props.height * r
        doc.addImage(image, props.fileType, sx + (lS - iw) / 2, y + 14 + (maxH - ih) / 2, iw, ih)
      } catch {
        // image illisible : la case reste vide
      }
    }
    doc.setDrawColor(...BORD)
    doc.line(sx + 5, y + hS - 9, sx + lS - 5, y + hS - 9)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.2)
    doc.setTextColor(...GRIS)
    doc.text(i === 1 ? `Signé le ${formatDateFr(d.date)}` : 'Nom et signature', sx + 5, y + hS - 4)
  })

  piedDePage(doc, nom, `Décharge ${d.numero}`)
  return doc
}

export function telechargerPDFDecharge(d, parametres) {
  construirePDFDecharge(d, parametres).save(nomFichierDecharge(d))
}

// Partage du PDF (téléphone) ; sinon téléchargement
export async function partagerPDFDecharge(d, parametres) {
  const fichier = new File([construirePDFDecharge(d, parametres).output('blob')], nomFichierDecharge(d), { type: 'application/pdf' })
  if (navigator.canShare?.({ files: [fichier] })) {
    try {
      await navigator.share({ files: [fichier], title: fichier.name })
      return 'partage'
    } catch (e) {
      if (e.name === 'AbortError') return 'annule'
    }
  }
  telechargerPDFDecharge(d, parametres)
  return 'telechargement'
}
