// Rapport PDF des dépenses d'un mois (même charte que l'inventaire)
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { formatDateFr, formatDateLongue, formatFCFA, formatMois, formatNombre, aujourdhui } from './format'
import { articlesDe } from './depenses'
import { ACCENT, BORD, ENCRE, FOND, GRIS, M, TEXTE, enTeteDocument, etiquette, piedDePage, signatures } from './pdf'

export const nomFichierDepenses = (mois) => `depenses_${mois.slice(0, 7)}.pdf`

// mois : 'AAAA-MM-01' ; depenses : dépenses du mois ; repartition : par article
export function construirePDFDepenses({ nomBoulangerie, adresse, telephone, mois, depenses, repartition, totalPrevu }) {
  const doc = new jsPDF({ format: 'a4', unit: 'mm' })
  const L = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const W = L - 2 * M
  const ref = `DEP-${mois.slice(0, 7).replace('-', '')}`
  const libelleMois = formatMois(mois)
  const total = depenses.reduce((t, d) => t + d.montant, 0)
  const heure = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  doc.setProperties({ title: `Dépenses ${nomBoulangerie} - ${libelleMois}`, author: nomBoulangerie })
  doc.setLineHeightFactor(1.35)

  enTeteDocument(doc, { nomBoulangerie, adresse, telephone, titre: 'DÉPENSES', sousTitre: `Achats et charges du mois  ·  Réf. ${ref}` })

  // ---------- Bandeau d'informations ----------
  const infos = [
    ['Mois', libelleMois],
    ['Achats', `${depenses.length} achat${depenses.length > 1 ? 's' : ''}`],
    ['Articles', `${repartition.length} article${repartition.length > 1 ? 's' : ''}`],
    ['Généré le', `${formatDateFr(aujourdhui())} à ${heure}`],
  ]
  const largeurs = [0.33, 0.2, 0.2, 0.27].map((f) => f * W)
  doc.setFillColor(...FOND)
  doc.roundedRect(M, 41, W, 15, 2, 2, 'F')
  let x = M + 5
  infos.forEach(([lib, val], i) => {
    etiquette(doc, lib, x, 46.3)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.3)
    doc.setTextColor(...ENCRE)
    doc.text(val, x, 51.8)
    x += largeurs[i]
  })

  // ---------- Total des dépenses ----------
  const yK = 61
  const hK = 24
  const lHero = W

  // Carte principale : total des dépenses
  doc.setFillColor(...ENCRE)
  doc.roundedRect(M, yK, lHero, hK, 2.5, 2.5, 'F')
  doc.setFillColor(...ACCENT)
  doc.rect(M, yK + 4, 1.4, hK - 8, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(6.8)
  doc.setTextColor(200, 195, 190)
  doc.text('TOTAL DES DÉPENSES', M + 6, yK + 7)
  doc.setFontSize(18)
  doc.setTextColor(255, 255, 255)
  doc.text(formatNombre(total), M + 6, yK + 16)
  const lTotal = doc.getTextWidth(formatNombre(total))
  doc.setFontSize(8)
  doc.setTextColor(200, 195, 190)
  doc.text('FCFA', M + 7.5 + lTotal, yK + 16)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.8)
  doc.text(`${depenses.length} achat${depenses.length > 1 ? 's' : ''} en ${libelleMois.toLowerCase()}`, M + 6, yK + 20.5)

  // ---------- Détail des dépenses, regroupé par jour ----------
  const yT = yK + hK + 11
  etiquette(doc, 'Détail des dépenses par jour', M, yT)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.2)
  doc.text('Montants en FCFA', L - M, yT, { align: 'right' })

  // Colonne « Facture » seulement si le mois en compte au moins une
  const avecFactures = depenses.some((d) => d.facture)
  const colSomme = avecFactures ? 3 : 2
  const jours = []
  for (const d of depenses) {
    const j = jours.at(-1)
    if (j && j.date === d.date) j.lignes.push(d)
    else jours.push({ date: d.date, lignes: [d] })
  }
  const body = []
  for (const j of jours) {
    const sousTotal = j.lignes.reduce((t, d) => t + d.montant, 0)
    body.push([
      { content: formatDateLongue(j.date), colSpan: colSomme, styles: { jour: true } },
      { content: formatNombre(sousTotal), styles: { jour: true } },
    ])
    for (const d of j.lignes) {
      body.push([d.article, d.quantite || '-', ...(avecFactures ? [d.facture || '-'] : []), formatNombre(d.montant)])
      // Achat de plusieurs articles : le détail, sous la ligne
      for (const a of articlesDe(d) || []) {
        body.push([
          { content: a.achete ? a.nom : `${a.nom} (à acheter)`, colSpan: colSomme, styles: { detail: true } },
          { content: formatNombre(a.montant), styles: { detail: true } },
        ])
      }
    }
  }
  if (!body.length) body.push([{ content: 'Aucune dépense ce mois-ci', colSpan: colSomme + 1 }])

  autoTable(doc, {
    startY: yT + 3,
    margin: { left: M, right: M, top: 18, bottom: 24 },
    theme: 'plain',
    showFoot: 'lastPage',
    head: [['Article', 'Quantité', ...(avecFactures ? ['Facture'] : []), 'Somme']],
    body,
    foot: [
      [{ content: `Total payé du mois (${depenses.length} achat${depenses.length > 1 ? 's' : ''})`, colSpan: colSomme }, formatFCFA(total)],
      ...(totalPrevu > total ? [[{ content: 'Total prévu (dont reste à acheter ' + formatFCFA(totalPrevu - total) + ')', colSpan: colSomme }, formatFCFA(totalPrevu)]] : []),
    ],
    styles: { font: 'helvetica', fontSize: 8.6, textColor: TEXTE, valign: 'middle', cellPadding: { top: 2.6, bottom: 2.6, left: 4, right: 3 } },
    headStyles: { fillColor: ENCRE, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.4, cellPadding: { top: 3.2, bottom: 3.2, left: 4, right: 3 } },
    bodyStyles: { lineWidth: { bottom: 0.15 }, lineColor: BORD },
    footStyles: { fillColor: [242, 238, 231], textColor: ENCRE, fontStyle: 'bold', fontSize: 9.4, cellPadding: { top: 3.6, bottom: 3.6, left: 4, right: 3 } },
    columnStyles: {
      0: { textColor: ENCRE, fontStyle: 'bold', cellPadding: { top: 2.6, bottom: 2.6, left: 8, right: 3 } },
      1: { cellWidth: avecFactures ? 42 : 62 },
      ...(avecFactures ? { 2: { cellWidth: 34 } } : {}),
      [colSomme]: { cellWidth: 32, halign: 'right', textColor: ENCRE },
    },
    didParseCell: (data) => {
      if (data.column.index === colSomme) data.cell.styles.halign = 'right'
      // Ligne d'en-tête de jour : fond doux, date en accent, sous-total du jour
      if (data.section === 'body' && data.cell.raw?.styles?.jour) {
        data.cell.styles.fillColor = FOND
        data.cell.styles.fontStyle = 'bold'
        data.cell.styles.fontSize = 7.8
        data.cell.styles.textColor = data.column.index === 0 ? ACCENT : GRIS
        data.cell.styles.cellPadding = { top: 2.4, bottom: 2.4, left: 4, right: 3 }
        data.cell.styles.lineWidth = 0
      }
      if (data.section === 'body' && data.cell.raw?.styles?.detail) {
        data.cell.styles.fontStyle = 'normal'
        data.cell.styles.fontSize = 7.6
        data.cell.styles.textColor = GRIS
        data.cell.styles.cellPadding = { top: 1.5, bottom: 1.5, left: data.column.index === 0 ? 12 : 4, right: data.column.index === 0 ? 3 : 14 }
      }
      if (data.section === 'foot' && data.column.index === 0) data.cell.styles.cellPadding = { top: 3.6, bottom: 3.6, left: 4, right: 3 }
    },
    didDrawCell: (data) => {
      // Petite pastille devant chaque article
      if (data.section === 'body' && data.column.index === 0 && !data.cell.raw?.styles && typeof data.cell.raw === 'string') {
        doc.setFillColor(...ACCENT)
        doc.circle(data.cell.x + 4.6, data.cell.y + data.cell.height / 2, 0.75, 'F')
      }
    },
  })

  // Filet continu au-dessus du total
  const tableau = doc.lastAutoTable
  const hTotal = (tableau.foot || []).reduce((t, l) => t + l.height, 0)
  if (hTotal) {
    doc.setDrawColor(...ENCRE)
    doc.setLineWidth(0.5)
    doc.line(M, tableau.finalY - hTotal, L - M, tableau.finalY - hTotal)
  }

  // Signatures (nouvelle page si la place manque)
  let ySig = tableau.finalY + 12
  if (ySig + 28 > H - 24) {
    doc.addPage()
    ySig = 20
  }
  signatures(doc, ySig)
  piedDePage(doc, nomBoulangerie, `Dépenses ${libelleMois.toLowerCase()} (${ref})`)
  return doc
}

export function telechargerPDFDepenses(params) {
  construirePDFDepenses(params).save(nomFichierDepenses(params.mois))
}
