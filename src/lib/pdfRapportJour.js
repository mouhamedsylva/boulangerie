// Rapport journalier en PDF (même charte que le rapport mensuel et l'inventaire)
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { aujourdhui, formatDateFr, formatFCFA, formatNombre, formatPourcent } from './format'
import { heureTicket } from './caisse'
import { ACCENT, BORD, DANGER, ENCRE, FOND, GRIS, M, TEXTE, enTeteDocument, etiquette, piedDePage } from './pdf'
import { caisseJour, compositionJour, kpisJour, nomFichierRapportJour } from './rapportJour'
import { rapportJour } from './rapport'

const VERT = [21, 128, 61]
// La police du PDF n'a pas le signe moins typographique
const signe = (n) => (n > 0 ? '+ ' : n < 0 ? '- ' : '') + formatFCFA(Math.abs(n))
const pluriel = (n, mot) => `${formatNombre(n)} ${mot}${n > 1 ? 's' : ''}`

// r : donneesRapportJour(...)
export function construirePDFRapportJour(r) {
  const doc = new jsPDF({ format: 'a4', unit: 'mm' })
  const L = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const W = L - 2 * M
  doc.setProperties({ title: `Rapport journalier ${r.nomBoulangerie} - ${formatDateFr(r.date)}`, author: r.nomBoulangerie })
  doc.setLineHeightFactor(1.35)

  enTeteDocument(doc, { nomBoulangerie: r.nomBoulangerie, adresse: r.adresse, telephone: r.telephone, titre: 'RAPPORT JOURNALIER', sousTitre: `${formatDateFr(r.date)}  ·  Réf. ${r.reference}` })

  // ---------- Bandeau d'informations ----------
  const infos = [
    ['Journée', r.libelleDate],
    ['Statut', r.cloture ? `Clôturée à ${heureTicket(r.cloture.le)}` : 'Non clôturée', r.cloture ? null : DANGER],
    ['Production', pluriel(r.production.fabrique, r.mot || 'pain')],
    ['Établi le', formatDateFr(aujourdhui())],
  ]
  doc.setFillColor(...FOND)
  doc.roundedRect(M, 41, W, 15, 2, 2, 'F')
  const largeurs = [0.34, 0.24, 0.2, 0.22].map((f) => f * W)
  let x = M + 5
  infos.forEach(([lib, val, couleur], i) => {
    etiquette(doc, lib, x, 46.3)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.3)
    doc.setTextColor(...(couleur || ENCRE))
    doc.text(val, x, 51.8)
    x += largeurs[i]
  })

  // ---------- Indicateurs ----------
  const lk = (W - 3 * 4) / 4
  kpisJour(r, '-').forEach(([lib, val, unite, sous, ton], i) => {
    const couleur = ton === 'danger' ? DANGER : ton === 'succes' ? VERT : null
    const kx = M + i * (lk + 4)
    if (couleur) {
      doc.setFillColor(...(couleur === DANGER ? [253, 244, 243] : [242, 251, 245]))
      doc.roundedRect(kx, 61, lk, 22, 2, 2, 'F')
    }
    doc.setDrawColor(...(couleur ? (couleur === DANGER ? [243, 199, 194] : [187, 229, 200]) : BORD))
    doc.setLineWidth(0.3)
    doc.roundedRect(kx, 61, lk, 22, 2, 2, 'S')
    etiquette(doc, lib, kx + 4, 67)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(14)
    doc.setTextColor(...(couleur || ENCRE))
    doc.text(val, kx + 4, 75)
    if (unite) {
      const lv = doc.getTextWidth(val)
      doc.setFontSize(7)
      doc.text(unite, kx + 5.2 + lv, 75)
    }
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(...GRIS)
    doc.text(sous, kx + 4, 79.8)
  })

  // ---------- Deux colonnes : composition des ventes | caisse et production ----------
  let y = 93
  const lc = (W - 8) / 2
  const xD = M + lc + 8
  etiquette(doc, 'Composition des ventes', M, y)
  etiquette(doc, 'Caisse et production', xD, y)
  if (r.caisse.le) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.2)
    doc.setTextColor(...GRIS)
    doc.text(`Comptée à ${heureTicket(r.caisse.le)}`, L - M, y, { align: 'right' })
  }
  const composition = compositionJour(r)
  autoTable(doc, {
    startY: y + 3,
    margin: { left: M, right: L - M - lc, top: 18, bottom: 24 },
    theme: 'plain',
    body: composition.map(([lib, det, mt]) => [`${lib}\n${det}`, mt < 0 ? `- ${formatNombre(-mt)}` : formatNombre(mt)]),
    foot: [['Total des ventes', formatNombre(r.ventes)]],
    showFoot: 'lastPage',
    styles: { font: 'helvetica', fontSize: 8.4, textColor: TEXTE, valign: 'middle', cellPadding: { top: 2.2, bottom: 2.2, left: 2.6, right: 2.6 } },
    bodyStyles: { lineWidth: { bottom: 0.2 }, lineColor: BORD },
    footStyles: { fillColor: [242, 238, 231], textColor: ENCRE, fontStyle: 'bold' },
    columnStyles: { 0: { textColor: ENCRE, fontStyle: 'bold' }, 1: { halign: 'right', cellWidth: 28, textColor: ENCRE } },
    didParseCell: (data) => {
      if (data.section === 'foot' && data.column.index === 1) data.cell.styles.halign = 'right'
      if (data.section === 'body' && data.column.index === 1 && composition[data.row.index]?.[2] < 0) data.cell.styles.textColor = DANGER
    },
    didDrawCell: (data) => {
      // Détail en petit gris sous le libellé
      if (data.section === 'body' && data.column.index === 0) {
        const [lib, det] = composition[data.row.index]
        doc.setFillColor(255, 255, 255)
        doc.rect(data.cell.x + 0.5, data.cell.y + 0.5, data.cell.width - 1, data.cell.height - 1, 'F')
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(8.4)
        doc.setTextColor(...ENCRE)
        doc.text(lib, data.cell.x + 2.6, data.cell.y + 5)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(6.8)
        doc.setTextColor(...GRIS)
        doc.text(det, data.cell.x + 2.6, data.cell.y + 8.8)
      }
    },
  })
  let yGauche = doc.lastAutoTable.finalY
  if (r.activites) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.2)
    doc.setTextColor(...GRIS)
    r.activites.forEach((a) => {
      yGauche += 4.5
      doc.text(`${a.libelle} : ${formatFCFA(a.ventes)}${a.compte == null ? ' (caisse non comptée)' : ` (caisse ${formatFCFA(a.compte)}, écart ${signe(a.ecart)})`}`, M, yGauche)
    })
    yGauche += 1.5
  }

  let yD = y + 3
  caisseJour(r, '-').forEach(([lib, val, style]) => {
    const hL = 7.4
    if (style === 'fort') {
      doc.setFillColor(...FOND)
      doc.rect(xD, yD, lc, hL, 'F')
    }
    doc.setFont('helvetica', style === 'fort' ? 'bold' : 'normal')
    doc.setFontSize(8.2)
    doc.setTextColor(...(style === 'fort' ? ENCRE : GRIS))
    doc.text(lib, xD + 1.5, yD + 4.9)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...(style === 'danger' ? DANGER : style === 'succes' ? VERT : ENCRE))
    doc.text(val, xD + lc - 1.5, yD + 4.9, { align: 'right' })
    doc.setDrawColor(...BORD)
    doc.setLineWidth(0.2)
    doc.line(xD, yD + hL, xD + lc, yD + hL)
    yD += hL
  })
  let yCourant = Math.max(yGauche, yD)

  // ---------- Tableaux pleine largeur ----------
  function titreSection(titre, sousTitre, besoin = 30) {
    let yt = yCourant + 10
    if (yt + besoin > H - 24) {
      doc.addPage()
      yt = 20
    }
    etiquette(doc, titre, M, yt)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.2)
    doc.setTextColor(...GRIS)
    doc.text(sousTitre, L - M, yt, { align: 'right' })
    return yt + 3
  }
  const stylesTableau = {
    theme: 'plain',
    margin: { left: M, right: M, top: 18, bottom: 24 },
    styles: { font: 'helvetica', fontSize: 8.4, textColor: TEXTE, valign: 'middle', cellPadding: { top: 2.6, bottom: 2.6, left: 2.6, right: 2.6 } },
    headStyles: { fillColor: ENCRE, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.4 },
    bodyStyles: { lineWidth: { bottom: 0.2 }, lineColor: BORD },
    alternateRowStyles: { fillColor: [252, 251, 249] },
    footStyles: { fillColor: [242, 238, 231], textColor: ENCRE, fontStyle: 'bold' },
    showFoot: 'lastPage',
  }

  if (r.produits.length) {
    const startY = titreSection('Ventes par produit', `Quantités en unités · montants en FCFA · écoulement ${formatPourcent(r.ecoulement)}`, 11 * Math.min(r.produits.length + 1, 4))
    autoTable(doc, {
      ...stylesTableau,
      startY,
      head: [['Produit', 'Boutique', 'Vendu', 'Livré', 'Restant', 'Montant']],
      body: r.produits.map((p) => [p.nom, formatNombre(p.fabrique), formatNombre(p.vendu), formatNombre(p.livre), formatNombre(p.restant), formatNombre(p.montant)]),
      columnStyles: { 0: { textColor: ENCRE, fontStyle: 'bold' }, 5: { textColor: ENCRE, fontStyle: 'bold', cellWidth: 28 } },
      didParseCell: (data) => {
        if (data.column.index >= 1) data.cell.styles.halign = 'right'
        if (data.section === 'body' && data.column.index === 4 && r.produits[data.row.index].restant < 0) data.cell.styles.textColor = DANGER
      },
    })
    yCourant = doc.lastAutoTable.finalY
  }

  if (r.listeLivraisons.length) {
    const startY = titreSection('Livraisons du jour', 'Payées en fin de mois, sauf règlement indiqué', 11 * Math.min(r.listeLivraisons.length + 1, 4))
    autoTable(doc, {
      ...stylesTableau,
      startY,
      head: [['N°', 'Client', `Origine des ${r.mot || 'pain'}s`, r.mot === 'produit' ? 'Produits' : 'Pains', 'Montant', 'Règlement']],
      body: r.listeLivraisons.map((l) => [l.numero || '-', l.client, l.boutique ? 'Stock de la boutique' : 'Produits à part', formatNombre(l.pains), formatNombre(l.montant), l.paye ? 'Payée' : 'À encaisser']),
      columnStyles: { 0: { cellWidth: 34, fontSize: 7.6, textColor: GRIS }, 1: { textColor: ENCRE, fontStyle: 'bold' }, 3: { halign: 'right', cellWidth: 16 }, 4: { halign: 'right', cellWidth: 24, textColor: ENCRE, fontStyle: 'bold' }, 5: { cellWidth: 26 } },
      didParseCell: (data) => {
        if (data.section === 'head' && (data.column.index === 3 || data.column.index === 4)) data.cell.styles.halign = 'right'
        if (data.section === 'body' && data.column.index === 5) {
          data.cell.styles.textColor = r.listeLivraisons[data.row.index].paye ? VERT : DANGER
          data.cell.styles.fontStyle = 'bold'
        }
      },
    })
    yCourant = doc.lastAutoTable.finalY
  }

  // Dépenses du jour, avec barre de part
  const startDep = titreSection('Dépenses du jour', 'Sommes payées, en FCFA', 11 * Math.min(r.depensesLignes.length + 2, 5))
  if (!r.depensesLignes.length) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...GRIS)
    doc.text('Aucune dépense payée ce jour-là.', M, startDep + 5)
    yCourant = startDep + 8
  } else {
    const total = r.depenses.total || 1
    autoTable(doc, {
      ...stylesTableau,
      startY: startDep,
      head: [['Article', 'Part', 'Montant']],
      body: r.depensesLignes.map((d) => [d.article, formatPourcent(d.montant / total), formatNombre(d.montant)]),
      foot: [['Total payé', '', formatNombre(r.depenses.total)]],
      columnStyles: { 0: { textColor: ENCRE, fontStyle: 'bold' }, 1: { cellWidth: 70 }, 2: { cellWidth: 30, halign: 'right', textColor: ENCRE, fontStyle: 'bold' } },
      didParseCell: (data) => {
        if (data.column.index === 1 && data.section === 'body') data.cell.styles.textColor = [255, 255, 255] // texte remplacé par la barre
        if (data.section !== 'body' && data.column.index === 2) data.cell.styles.halign = 'right'
      },
      didDrawCell: (data) => {
        if (data.section === 'body' && data.column.index === 1) {
          const part = r.depensesLignes[data.row.index].montant / total
          const bx = data.cell.x + 2.6
          const lbar = data.cell.width - 18
          const by = data.cell.y + data.cell.height / 2 - 1
          doc.setFillColor(239, 233, 225)
          doc.roundedRect(bx, by, lbar, 2, 1, 1, 'F')
          if (part > 0) {
            doc.setFillColor(...ACCENT)
            doc.roundedRect(bx, by, Math.max(1.2, lbar * part), 2, 1, 1, 'F')
          }
          doc.setFont('helvetica', 'normal')
          doc.setFontSize(7.6)
          doc.setTextColor(...GRIS)
          doc.text(formatPourcent(part), data.cell.x + data.cell.width - 2.6, data.cell.y + data.cell.height / 2 + 1.2, { align: 'right' })
        }
      },
    })
    yCourant = doc.lastAutoTable.finalY
  }

  // ---------- À retenir + synthèse ----------
  const lObs = W * 0.52
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.8)
  const observations = [...r.observations, ...(r.cloture?.note ? [`Note de clôture : ${r.cloture.note}`] : [])]
  const lignesObs = observations.flatMap((o) => doc.splitTextToSize(o, lObs - 14).map((t, i) => [t, i === 0]))
  const recap = [
    ['Ventes du jour', formatFCFA(r.ventes)],
    ['Dépenses payées', `${r.depenses.total ? '- ' : ''}${formatFCFA(r.depenses.total)}`],
    ...(r.veille ? [[`Ventes de la veille (${formatDateFr(r.veille.date)})`, formatFCFA(r.veille.ventes)]] : []),
  ]
  const hBas = Math.max(12 + lignesObs.length * 3.9 + 4, recap.length * 6 + 26)
  let yB = yCourant + 10
  if (yB + hBas + 36 > H - 24) {
    doc.addPage()
    yB = 20
  }
  doc.setFillColor(...FOND)
  doc.roundedRect(M, yB, lObs, hBas, 2, 2, 'F')
  etiquette(doc, 'À retenir', M + 5, yB + 6.5)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.8)
  doc.setTextColor(...TEXTE)
  lignesObs.forEach(([t, puce], i) => {
    const ly = yB + 12.5 + i * 3.9
    if (puce) {
      doc.setFillColor(...ACCENT)
      doc.circle(M + 6, ly - 1, 0.6, 'F')
    }
    doc.text(t, M + 8.5, ly)
  })

  const xT = M + lObs + 8
  const lT = L - M - xT
  recap.forEach(([lib, val], i) => {
    const ly = yB + 4 + i * 6
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(...GRIS)
    doc.text(lib, xT, ly)
    doc.setTextColor(...ENCRE)
    doc.text(val, L - M, ly, { align: 'right' })
  })
  const yBoite = yB + hBas - 18
  doc.setFillColor(...ENCRE)
  doc.roundedRect(xT, yBoite, lT, 18, 2, 2, 'F')
  doc.setFillColor(...(r.resultat < 0 ? DANGER : ACCENT))
  doc.rect(xT, yBoite + 3, 1.4, 12, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7)
  doc.setTextColor(200, 195, 190)
  doc.text('RÉSULTAT DU JOUR', xT + 6, yBoite + 7.3)
  doc.setFontSize(15)
  doc.setTextColor(255, 255, 255)
  doc.text(signe(r.resultat), xT + 6, yBoite + 14)

  // ---------- Signatures ----------
  const ySig = yB + hBas + 10
  const lS = (W - 8) / 2
  ;['Établi par', 'Visa du propriétaire'].forEach((titre, i) => {
    const sx = M + i * (lS + 8)
    doc.setDrawColor(...BORD)
    doc.setLineWidth(0.3)
    doc.roundedRect(sx, ySig, lS, 26, 2, 2, 'S')
    etiquette(doc, titre, sx + 5, ySig + 6.5)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.2)
    doc.setTextColor(...GRIS)
    doc.text('Nom, date et signature', sx + 5, ySig + 22)
    doc.line(sx + 5, ySig + 18, sx + lS - 5, ySig + 18)
  })

  piedDePage(doc, r.nomBoulangerie, `Rapport journalier ${r.reference}`)
  return doc
}

export function telechargerPDFRapportJour(r) {
  construirePDFRapportJour(r).save(nomFichierRapportJour(r.date))
}

// Partage du PDF (téléphone) ; sinon téléchargement + WhatsApp avec le texte du rapport
export async function partagerPDFRapportJour(r, donnees) {
  const fichier = new File([construirePDFRapportJour(r).output('blob')], nomFichierRapportJour(r.date), { type: 'application/pdf' })
  const texte = rapportJour(donnees, r.date)
  if (navigator.canShare?.({ files: [fichier] })) {
    try {
      await navigator.share({ files: [fichier], title: fichier.name, text: texte })
      return 'partage'
    } catch (e) {
      if (e.name === 'AbortError') return 'annule'
    }
  }
  const url = URL.createObjectURL(fichier)
  const a = document.createElement('a')
  a.href = url
  a.download = fichier.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  window.open(`https://wa.me/?text=${encodeURIComponent(texte)}`, '_blank', 'noopener')
  return 'repli'
}
