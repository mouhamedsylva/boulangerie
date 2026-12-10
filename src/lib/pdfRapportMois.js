// Rapport mensuel en PDF (même charte que l'inventaire et les dépenses)
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { aujourdhui, formatDateFr, formatFCFA, formatNombre, formatPourcent } from './format'
import { formatKg, texteFarineUtilisee } from './farine'
import { ACCENT, BORD, DANGER, ENCRE, FOND, GRIS, M, TEXTE, enTeteDocument, etiquette, piedDePage } from './pdf'
import { evolution, nomFichierRapport } from './rapportMois'
import { rapportMois } from './rapport'

const VERT = [21, 128, 61]
const ACCENT_CLAIR = [217, 164, 122]
// La police du PDF n'a pas le signe moins typographique
const signe = (n) => (n > 0 ? '+ ' : n < 0 ? '- ' : '') + formatFCFA(Math.abs(n))
const pct = (x) => formatPourcent(x)

// r : donneesRapportMois(...)
export function construirePDFRapportMois(r) {
  const doc = new jsPDF({ format: 'a4', unit: 'mm' })
  const L = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const W = L - 2 * M
  const v = r.ventes
  doc.setProperties({ title: `Rapport mensuel ${r.nomBoulangerie} - ${r.libelleMois}`, author: r.nomBoulangerie })
  doc.setLineHeightFactor(1.35)

  enTeteDocument(doc, { nomBoulangerie: r.nomBoulangerie, adresse: r.adresse, telephone: r.telephone, titre: 'RAPPORT MENSUEL', sousTitre: `${r.libelleMois}  ·  Réf. ${r.reference}` })

  // ---------- Bandeau d'informations ----------
  const infos = [
    ['Mois', `${r.libelleMois}${r.moisEnCours ? ' (en cours)' : ''}`],
    ['Activité', `${r.jours} jour${r.jours > 1 ? 's' : ''}`],
    ['Clôtures', `${r.clotures} / ${r.jours}`],
    ['Établi le', formatDateFr(aujourdhui())],
  ]
  doc.setFillColor(...FOND)
  doc.roundedRect(M, 41, W, 15, 2, 2, 'F')
  const largeurs = [0.36, 0.2, 0.2, 0.24].map((f) => f * W)
  let x = M + 5
  infos.forEach(([lib, val], i) => {
    etiquette(doc, lib, x, 46.3)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.3)
    doc.setTextColor(...ENCRE)
    doc.text(val, x, 51.8)
    x += largeurs[i]
  })

  // ---------- Indicateurs ----------
  const evo = r.precedent ? evolution(v.total, r.precedent.ventes) : null
  const kpis = [
    ['Ventes du mois', formatNombre(v.total), 'FCFA', evo != null ? `${evo > 0 ? '+' : ''}${evo} % vs mois précédent` : 'Chiffre d’affaires total'],
    ['Dépenses payées', formatNombre(r.depenses.total), 'FCFA', `${r.depenses.nombre} achat${r.depenses.nombre > 1 ? 's' : ''}`],
    ['Résultat', (r.resultat > 0 ? '+' : r.resultat < 0 ? '-' : '') + formatNombre(Math.abs(r.resultat)), 'FCFA', r.resultat >= 0 ? 'Bénéfice' : 'Déficit', r.resultat < 0 ? DANGER : VERT],
    [`${r.mot === 'produit' ? 'Produits' : 'Pains'} vendus`, formatNombre(r.pains.vendu), 'en boutique', `${r.pains.livre ? `+ ${formatNombre(r.pains.livre)} livrés · ` : ''}écoulement ${pct(r.pains.ecoulement)}`],
  ]
  const lk = (W - 3 * 4) / 4
  kpis.forEach(([lib, val, unite, sous, couleur], i) => {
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

  // ---------- Ventes jour par jour ----------
  let y = 92
  etiquette(doc, 'Ventes jour par jour', M, y)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.2)
  doc.setTextColor(...GRIS)
  doc.text(`En FCFA · moyenne ${formatFCFA(v.moyenne)} par jour de vente${r.meilleur ? ` · meilleur jour le ${formatDateFr(r.meilleur.date)}` : ''}`, L - M, y, { align: 'right' })
  const yBase = y + 40
  const n = r.parJour.length
  const max = Math.max(0, ...r.parJour.map((j) => j.ventes))
  if (!n || max === 0) {
    doc.setFontSize(8)
    doc.text('Aucune vente enregistrée ce mois-ci.', M, y + 10)
  } else {
    const pas = W / Math.max(n, 7)
    const lb = Math.min(6.5, pas * 0.62)
    const hMax = 30
    doc.setDrawColor(214, 208, 200)
    doc.setLineWidth(0.25)
    doc.line(M, yBase, L - M, yBase)
    r.parJour.forEach((j, i) => {
      const bx = M + i * pas + (pas - lb) / 2
      const h = j.ventes ? Math.max(0.6, (hMax * j.ventes) / max) : 0
      const meilleur = r.meilleur?.date === j.date
      if (h) {
        doc.setFillColor(...(meilleur ? ACCENT : ACCENT_CLAIR))
        doc.roundedRect(bx, yBase - h, lb, h, Math.min(0.9, lb / 4), Math.min(0.9, lb / 4), 'F')
        doc.rect(bx, yBase - Math.min(h, 1), lb, Math.min(h, 1), 'F') // base carrée, posée sur l'axe
      }
      if (meilleur) {
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(7)
        doc.setTextColor(...ENCRE)
        doc.text(formatNombre(j.ventes), bx + lb / 2, yBase - h - 1.8, { align: 'center' })
      }
      const jour = Number(j.date.slice(8))
      if (n <= 16 || jour % 2 === 1) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(6.6)
        doc.setTextColor(...GRIS)
        doc.text(String(jour), bx + lb / 2, yBase + 4, { align: 'center' })
      }
    })
  }

  // ---------- Deux colonnes : composition des ventes | caisse et production ----------
  y = yBase + 13
  const lc = (W - 8) / 2
  const xD = M + lc + 8
  etiquette(doc, 'Composition des ventes', M, y)
  etiquette(doc, 'Caisse et production', xD, y)
  const composition = [
    ['Ventes boutique', `${formatNombre(r.pains.vendu)} ${r.mot || 'pain'}s${v.wave ? ' · en espèces' : ''}`, v.boutique - (v.wave || 0)],
    ...(v.livraisons || r.pains.livre ? [['Livraisons aux clients', `${formatNombre(r.pains.livre)} ${r.mot || 'pain'}s`, v.livraisons]] : []),
    ...(v.revente ? [['Revente d’invendus', `${formatNombre(r.pains.revendu)} ${r.mot || 'pain'}s`, v.revente]] : []),
    ...(v.sacs ? [['Sacs de pains invendus', `${formatNombre(r.pains.sacs)} sac${r.pains.sacs > 1 ? 's' : ''}`, v.sacs]] : []),
    ...(v.wave ? [['Payé par Wave', `${r.mot || 'pain'}s vendus payés par Wave`, v.wave]] : []),
    ...(v.repas ? [['Repas du personnel', 'retiré des ventes', -v.repas]] : []),
  ]
  autoTable(doc, {
    startY: y + 3,
    margin: { left: M, right: L - M - lc, top: 18, bottom: 24 },
    theme: 'plain',
    body: composition.map(([lib, det, mt]) => [`${lib}\n${det}`, mt < 0 ? `- ${formatNombre(-mt)}` : formatNombre(mt)]),
    foot: [['Total des ventes', formatNombre(v.total)]],
    showFoot: 'lastPage',
    styles: { font: 'helvetica', fontSize: 8.4, textColor: TEXTE, valign: 'middle', cellPadding: { top: 2.2, bottom: 2.2, left: 2.6, right: 2.6 } },
    bodyStyles: { lineWidth: { bottom: 0.2 }, lineColor: BORD },
    footStyles: { fillColor: [242, 238, 231], textColor: ENCRE, fontStyle: 'bold' },
    columnStyles: { 0: { textColor: ENCRE, fontStyle: 'bold' }, 1: { halign: 'right', cellWidth: 30, textColor: ENCRE } },
    didParseCell: (data) => {
      if (data.section === 'foot' && data.column.index === 1) data.cell.styles.halign = 'right'
      if (data.section === 'body' && data.column.index === 1 && composition[data.row.index]?.[2] < 0) data.cell.styles.textColor = DANGER
    },
    didDrawCell: (data) => {
      // Détail en petit gris sous le libellé (dessiné par-dessus la 2e ligne)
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
  if (r.parActivite) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.2)
    doc.setTextColor(...GRIS)
    doc.text(r.parActivite.map((a) => `${a.libelle} : ${formatFCFA(a.montant)}`).join(' · '), M, yGauche + 4.5)
    yGauche += 6
  }

  const caisse = [
    ['Espèces comptées', r.caisse.especes == null ? 'Aucun comptage' : formatFCFA(r.caisse.especes)],
    ...(r.caisse.wave > 0 ? [['Reçu par Wave', formatFCFA(r.caisse.wave)]] : []),
    ['Total encaissé', formatFCFA(r.caisse.encaisse), 'fort'],
    ...(r.caisse.versements > 0 ? [['Versé par le propriétaire', formatFCFA(r.caisse.versements)]] : []),
    ...(r.caisse.fermetures > 0 ? [['Emporté de la caisse', formatFCFA(r.caisse.emporte)]] : []),
    ...(r.livraisons.aEncaisser > 0 ? [['Livraisons à encaisser', formatFCFA(r.livraisons.aEncaisser), 'danger']] : []),
    [`${r.mot === 'produit' ? 'Produits' : 'Pains'} mis en vente`, formatNombre(r.pains.fabrique)],
    ['Farine utilisée', `${texteFarineUtilisee(r.farine)}${r.farine.restant != null ? ` · reste ${formatKg(r.farine.restant)} kg` : ''}`],
    ['Invendus', `${formatNombre(r.invendus.restant)} ${r.mot || 'pain'}s${r.invendus.valeurPerdue > 0 ? ` · pertes ${formatFCFA(r.invendus.valeurPerdue)}` : ''}`],
  ]
  let yD = y + 3
  caisse.forEach(([lib, val, style]) => {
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
    doc.setTextColor(...(style === 'danger' ? DANGER : ENCRE))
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
    styles: { font: 'helvetica', fontSize: 8.4, textColor: TEXTE, valign: 'middle', cellPadding: { top: 2.8, bottom: 2.8, left: 2.6, right: 2.6 } },
    headStyles: { fillColor: ENCRE, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.4 },
    bodyStyles: { lineWidth: { bottom: 0.2 }, lineColor: BORD },
    alternateRowStyles: { fillColor: [252, 251, 249] },
    footStyles: { fillColor: [242, 238, 231], textColor: ENCRE, fontStyle: 'bold' },
    showFoot: 'lastPage',
  }

  if (r.produits.length) {
    const brut = v.boutique + v.livraisons + v.revente || 1
    const startY = titreSection('Ventes par produit', 'Quantités en unités · montants en FCFA', 11 * Math.min(r.produits.length + 1, 4))
    autoTable(doc, {
      ...stylesTableau,
      startY,
      head: [['Produit', 'Boutique', 'Vendu', 'Livré', 'Restant', 'Montant', 'Part']],
      body: r.produits.map((p) => [p.nom, formatNombre(p.fabrique), formatNombre(p.vendu), formatNombre(p.livre), formatNombre(p.restant), formatNombre(p.montant), pct(p.montant / brut)]),
      columnStyles: { 0: { textColor: ENCRE, fontStyle: 'bold' }, 5: { textColor: ENCRE, fontStyle: 'bold', cellWidth: 26 } },
      didParseCell: (data) => { if (data.column.index >= 1) data.cell.styles.halign = 'right' },
    })
    yCourant = doc.lastAutoTable.finalY
  }

  // Dépenses par poste, avec barre de part
  const postes = r.depenses.postes.slice(0, 8)
  const autres = r.depenses.postes.slice(8).reduce((t, p) => t + p.montant, 0)
  const startDep = titreSection('Dépenses par poste', 'Sommes payées, en FCFA', 11 * Math.min(postes.length + 2, 5))
  if (!postes.length) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...GRIS)
    doc.text('Aucune dépense payée ce mois-ci.', M, startDep + 5)
    yCourant = startDep + 8
  } else {
    const lignesDep = [
      ...postes.map((p) => [p.article, String(p.achats), p.montant / r.depenses.total, formatNombre(p.montant)]),
      ...(autres > 0 ? [[`Autres postes (${r.depenses.postes.length - 8})`, '', autres / r.depenses.total, formatNombre(autres)]] : []),
    ]
    autoTable(doc, {
      ...stylesTableau,
      startY: startDep,
      head: [['Poste', 'Achats', 'Part', 'Montant']],
      body: lignesDep.map(([a, n2, part, mt]) => [a, n2, pct(part), mt]),
      foot: [
        ['Total payé', '', '', formatNombre(r.depenses.total)],
        ...(r.depenses.resteAAcheter > 0 ? [['Reste à acheter (prévu)', '', '', formatNombre(r.depenses.resteAAcheter)]] : []),
      ],
      columnStyles: { 0: { textColor: ENCRE, fontStyle: 'bold' }, 1: { cellWidth: 18, halign: 'right' }, 2: { cellWidth: 62 }, 3: { cellWidth: 30, halign: 'right', textColor: ENCRE, fontStyle: 'bold' } },
      didParseCell: (data) => {
        if (data.column.index === 2 && data.section === 'body') data.cell.styles.textColor = [255, 255, 255] // texte remplacé par la barre
        if (data.section !== 'body' && (data.column.index === 3 || data.column.index === 1)) data.cell.styles.halign = 'right'
        if (data.section === 'foot' && data.row.index === 1) { data.cell.styles.fillColor = [250, 248, 245]; data.cell.styles.textColor = GRIS }
      },
      didDrawCell: (data) => {
        if (data.section === 'body' && data.column.index === 2) {
          const part = lignesDep[data.row.index][2]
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
          doc.text(pct(part), data.cell.x + data.cell.width - 2.6, data.cell.y + data.cell.height / 2 + 1.2, { align: 'right' })
        }
      },
    })
    yCourant = doc.lastAutoTable.finalY
  }

  // ---------- À retenir + synthèse ----------
  const lObs = W * 0.52
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.8)
  const lignesObs = r.observations.flatMap((o) => doc.splitTextToSize(o, lObs - 14).map((t, i) => [t, i === 0]))
  const recap = [
    ['Ventes du mois', formatFCFA(v.total)],
    ['Dépenses payées', `- ${formatFCFA(r.depenses.total)}`],
    ...(r.couverture != null ? [['Dépenses couvertes par les ventes', pct(r.couverture), r.couverture < 1 ? DANGER : VERT]] : []),
    ...(r.precedent ? [['Résultat du mois précédent', signe(r.precedent.resultat)]] : []),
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
  recap.forEach(([lib, val, couleur], i) => {
    const ly = yB + 4 + i * 6
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(...GRIS)
    doc.text(lib, xT, ly)
    doc.setTextColor(...(couleur || ENCRE))
    if (couleur) doc.setFont('helvetica', 'bold')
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
  doc.text('RÉSULTAT DU MOIS', xT + 6, yBoite + 7.3)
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

  piedDePage(doc, r.nomBoulangerie, `Rapport mensuel ${r.reference}`)
  return doc
}

export function telechargerPDFRapportMois(r) {
  construirePDFRapportMois(r).save(nomFichierRapport(r.mois))
}

// Partage du PDF (téléphone) ; sinon téléchargement + WhatsApp avec le texte du rapport
export async function partagerPDFRapportMois(r, donnees) {
  const fichier = new File([construirePDFRapportMois(r).output('blob')], nomFichierRapport(r.mois), { type: 'application/pdf' })
  const texte = rapportMois(donnees, r.mois)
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
