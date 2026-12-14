import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { formatNombre, formatFCFA, formatDateFr, formatDateLongue, formatPourcent, libellePeriode, aujourdhui } from './format'
import { estPayee, montantBoutique, montantLivraison, resumeLignes } from './livraisons'
import { Mots, activiteDepense, libelleActivite, titreActivite } from './activite'
import { depensesParJour } from './depenses'
import { heureTicket as heureCourte } from './caisse'
import { libelleRestant, texteFarineUtilisee } from './farine'
import { RAPPEL_CALCUL, calculsLivraisons, indicateurs, capitaliser, coordonnees, initiales, nbJours, observations, reference, sectionsComplementaires, taux } from './document'

// Palette du document (partagée avec les autres documents PDF)
export const ENCRE = [28, 25, 23]
export const TEXTE = [68, 64, 60]
export const GRIS = [120, 113, 108]
export const BORD = [228, 223, 216]
export const FOND = [248, 246, 242]
export const ACCENT = [180, 98, 32]
export const DANGER = [180, 35, 24]
export const BLEU = [37, 99, 235]
export const BLEU_ENCRE = [30, 58, 138]
export const BLEU_FOND = [239, 246, 255]
const PAT_FOND = [251, 237, 242] // Pâtisserie
const PAT_ENCRE = [133, 43, 76]

export const M = 16 // marge

// Libellé en petites capitales grises
export function etiquette(doc, texte, x, y, options, couleur = GRIS) {
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(6.8)
  doc.setTextColor(...couleur)
  doc.text(texte.toUpperCase(), x, y, options)
}


// ---------- Éléments communs des documents ----------
export function enTeteDocument(doc, { nomBoulangerie, adresse, telephone, titre, sousTitre }) {
  const L = doc.internal.pageSize.getWidth()
  doc.setFillColor(...ACCENT)
  doc.rect(0, 0, L, 3, 'F')

  doc.setFillColor(...ENCRE)
  doc.roundedRect(M, 13, 17, 17, 3, 3, 'F')
  doc.setFillColor(...ACCENT)
  doc.rect(M + 4, 26.2, 9, 0.9, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11.5)
  doc.setTextColor(255, 255, 255)
  doc.text(initiales(nomBoulangerie), M + 8.5, 23.4, { align: 'center' })

  doc.setFontSize(15)
  doc.setTextColor(...ENCRE)
  doc.text(nomBoulangerie, M + 22, 19.5)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(...GRIS)
  const coord = coordonnees({ adresse, telephone })
  ;(coord.length ? coord : ['Boulangerie']).forEach((t, i) => doc.text(t, M + 22, 24.5 + i * 4))

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  doc.setTextColor(...ENCRE)
  doc.text(titre, L - M, 20.5, { align: 'right' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(...GRIS)
  doc.text(sousTitre, L - M, 26, { align: 'right' })

  doc.setDrawColor(...BORD)
  doc.setLineWidth(0.3)
  doc.line(M, 36, L - M, 36)
}

export function signatures(doc, y) {
  const L = doc.internal.pageSize.getWidth()
  const W = L - 2 * M
  const lS = (W - 8) / 2
  ;[['Établi par', 'Nom, date et signature'], ['Visa du responsable', 'Nom, date et signature']].forEach(([titre, aide], i) => {
    const sx = M + i * (lS + 8)
    doc.setDrawColor(...BORD)
    doc.setLineWidth(0.3)
    doc.roundedRect(sx, y, lS, 26, 2, 2, 'S')
    etiquette(doc, titre, sx + 5, y + 6.5)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.2)
    doc.setTextColor(...GRIS)
    doc.text(aide, sx + 5, y + 22)
    doc.setDrawColor(...BORD)
    doc.line(sx + 5, y + 18, sx + lS - 5, y + 18)
  })
}

export function piedDePage(doc, nomBoulangerie, libelle) {
  const L = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setDrawColor(...BORD)
    doc.setLineWidth(0.3)
    doc.line(M, H - 15, L - M, H - 15)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.2)
    doc.setTextColor(...GRIS)
    doc.text(`${nomBoulangerie}  ·  ${libelle}`, M, H - 10)
    doc.text('Document généré automatiquement', L / 2, H - 10, { align: 'center' })
    doc.text(`Page ${i} / ${pages}`, L - M, H - 10, { align: 'right' })
  }
}

function construirePDF({ nomBoulangerie, adresse, telephone, debut, fin, inventaire, abonnements = [], depenses = [], depensesMois, livraisons = [], caisse, retraits, farine, invendus, activite, parActivite, mot = 'pain', patisserie = null }) {
  const Mot = Mots(mot)
  const doc = new jsPDF({ format: 'a4', unit: 'mm' })
  const L = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const W = L - 2 * M
  const { lignes, total } = inventaire
  const ref = reference(debut, fin)
  const heure = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  doc.setProperties({ title: `Inventaire ${titreActivite(activite)} ${nomBoulangerie} - ${ref}`, author: nomBoulangerie })
  doc.setLineHeightFactor(1.35)

  enTeteDocument(doc, { nomBoulangerie, adresse, telephone, titre: 'INVENTAIRE', sousTitre: `${titreActivite(activite)}  ·  Réf. ${ref}` })

  // ---------- Bandeau d'informations ----------
  const jours = nbJours(debut, fin)
  const infos = [
    ['Période', capitaliser(libellePeriode(debut, fin))],
    ['Durée', `${jours} jour${jours > 1 ? 's' : ''}`],
    ['Produits', `${lignes.length} référence${lignes.length > 1 ? 's' : ''}`],
    ['Généré le', `${formatDateFr(aujourdhui())} à ${heure}`],
  ]
  const largeursInfos = [0.4, 0.17, 0.18, 0.25].map((f) => f * W)
  doc.setFillColor(...FOND)
  doc.roundedRect(M, 41, W, 15, 2, 2, 'F')
  let x = M + 5
  infos.forEach(([lib, val], i) => {
    etiquette(doc, lib, x, 46.3)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.3)
    doc.setTextColor(...ENCRE)
    doc.text(val, x, 51.8)
    x += largeursInfos[i]
  })

  // ---------- Indicateurs ----------
  const kpis = indicateurs(total, caisse, debut === fin, farine, fin, mot)
  // Plus de 6 cartes : deux rangées (production, puis farine et caisse)
  const rangees = kpis.length > 6 ? [kpis.slice(0, 4), kpis.slice(4)] : [kpis]
  const decalage = (rangees.length - 1) * 26
  rangees.forEach((rangee, r) => {
    const n = rangee.length
    const ecart = n > 4 ? 3 : 4
    const lk = (W - ecart * (n - 1)) / n
    const y = r * 26
    rangee.forEach(([lib, val, sous, alerte, ton, unite], i) => {
      const kx = M + i * (lk + ecart)
      const bleu = ton === 'bleu'
      if (bleu) {
        // Total en caisse : carte bleue encadrée
        doc.setFillColor(...BLEU_FOND)
        doc.setDrawColor(...BLEU)
        doc.setLineWidth(0.6)
        doc.roundedRect(kx, 61 + y, lk, 22, 2, 2, 'FD')
      } else {
        doc.setDrawColor(...BORD)
        doc.setLineWidth(0.3)
        doc.roundedRect(kx, 61 + y, lk, 22, 2, 2, 'S')
      }
      etiquette(doc, lib, kx + 4, 67 + y, undefined, bleu ? BLEU : GRIS)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(n > 5 ? 12.5 : n > 4 ? 13.5 : 15)
      doc.setTextColor(...(alerte ? DANGER : bleu ? BLEU_ENCRE : ENCRE))
      doc.text(val, kx + 4, 75 + y)
      if (unite) {
        const lv = doc.getTextWidth(val)
        doc.setFontSize(7)
        doc.text(unite, kx + 5.2 + lv, 75 + y)
      }
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7)
      doc.setTextColor(...(bleu ? BLEU : GRIS))
      doc.text(sous, kx + 4, 79.8 + y)
    })
  })

  // ---------- Tableau ----------
  etiquette(doc, 'Détail par produit', M, 92 + decalage)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.2)
  doc.text('Quantités en unités · montants en FCFA', L - M, 92 + decalage, { align: 'right' })
  if (patisserie) {
    // Légende : lignes roses = Pâtisserie
    const xl = M + 42
    doc.setFillColor(...PAT_FOND)
    doc.setDrawColor(...PAT_ENCRE)
    doc.setLineWidth(0.2)
    doc.rect(xl, 92 + decalage - 2.6, 5, 3, 'FD')
    doc.setTextColor(...PAT_ENCRE)
    doc.text('Pâtisserie', xl + 6.5, 92 + decalage)
    doc.setTextColor(...GRIS)
  }

  // Colonne « Livré » seulement s'il y a eu des livraisons sur la période
  const avecLivre = total.livre > 0
  const sansLivre = (cols) => (avecLivre ? cols : cols.filter((_, i) => i !== 6))
  const iRestant = 5
  const iMontant = avecLivre ? 8 : 7

  autoTable(doc, {
    startY: 95 + decalage,
    margin: { left: M, right: M, top: 18, bottom: 24 },
    head: [sansLivre(['N°', 'Produit', 'Prix unit.', 'Boutique', 'Vendu', 'Restant', 'Livré', 'Écoul.', 'Montant'])],
    body: lignes.map((l, i) => sansLivre([
      String(i + 1).padStart(2, '0'),
      l.nom,
      l.prix == null ? 'variable' : formatNombre(l.prix),
      formatNombre(l.fabrique),
      formatNombre(l.vendu),
      formatNombre(l.restant),
      formatNombre(l.livre),
      formatPourcent(taux(l.vendu, l.fabrique)),
      formatNombre(montantBoutique(l)),
    ])),
    foot: [sansLivre([
      '', avecLivre ? 'Total boutique' : 'Total',
      '',
      formatNombre(total.fabrique),
      formatNombre(total.vendu),
      formatNombre(total.restant),
      formatNombre(total.livre),
      formatPourcent(taux(total.vendu, total.fabrique)),
      formatNombre(total.montantBrut - total.montantLivre),
    ]),
    // Les livraisons ne sont pas dans les lignes des produits : ajoutées sous le total
    ...(avecLivre ? [
      ['', { content: '+ Livraisons', colSpan: 7 }, formatNombre(total.montantLivre)],
      ['', { content: 'Total boutique + livraisons', colSpan: 7 }, formatNombre(total.montantBrut)],
    ] : [])],
    showFoot: 'lastPage',
    theme: 'plain',
    styles: {
      font: 'helvetica', fontSize: 8.6, textColor: TEXTE, valign: 'middle',
      cellPadding: { top: 3.2, bottom: 3.2, left: 2.6, right: 2.6 },
    },
    headStyles: { fillColor: ENCRE, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.4 },
    bodyStyles: { lineWidth: { bottom: 0.2 }, lineColor: BORD },
    alternateRowStyles: { fillColor: [252, 251, 249] },
    footStyles: { fillColor: [242, 238, 231], textColor: ENCRE, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 10, textColor: GRIS },
      1: { cellWidth: 'auto', textColor: ENCRE, fontStyle: 'bold' },
      [iMontant]: { cellWidth: 30, textColor: ENCRE, fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.column.index >= 2) data.cell.styles.halign = 'right'
      if (data.section === 'foot' && data.row.index > 0) data.cell.styles.cellPadding = { top: 1.2, bottom: 3.2, left: 2.6, right: 2.6 }
      if (data.section === 'head' && data.column.index === 0) data.cell.styles.textColor = [200, 195, 190]
      // Vue « Tout » : produits de pâtisserie aux couleurs de la Pâtisserie
      if (data.section === 'body' && patisserie?.has(lignes[data.row.index]?.id)) {
        data.cell.styles.fillColor = PAT_FOND
        if (data.column.index === 1) data.cell.styles.textColor = PAT_ENCRE
      }
      // Stock négatif (vente supérieure au stock) en rouge
      if (data.section === 'body' && data.column.index === iRestant && lignes[data.row.index]?.restant < 0) {
        data.cell.styles.textColor = DANGER
        data.cell.styles.fontStyle = 'bold'
      }
    },
  })

  // Filet continu au-dessus de la ligne Total
  const tableau = doc.lastAutoTable
  const hTotal = (tableau.foot || []).reduce((t, l) => t + l.height, 0)
  if (hTotal) {
    doc.setDrawColor(...ENCRE)
    doc.setLineWidth(0.5)
    doc.line(M, tableau.finalY - hTotal, L - M, tableau.finalY - hTotal)
  }

  // ---------- Sections complémentaires (seulement si non vides) ----------
  const sup = sectionsComplementaires(abonnements, depenses, livraisons)
  let yCourant = tableau.finalY

  // rose(i) : la ligne i est de la Pâtisserie (coloriée en vue « Tout »)
  function tableauAnnexe(titre, sousTitre, head, body, foot, colonnesNum, largeurs = {}, rose = null) {
    let yt = yCourant + 10
    // Titre + en-tête + jusqu'à 3 lignes + total sur la même page (pas d'en-tête orphelin)
    const besoin = 3 + 11 * (Math.min(body.length, 3) + 2)
    if (yt + besoin > H - 24) {
      doc.addPage()
      yt = 20
    }
    etiquette(doc, titre, M, yt)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.2)
    doc.text(sousTitre, L - M, yt, { align: 'right' })
    autoTable(doc, {
      startY: yt + 3,
      margin: { left: M, right: M, top: 18, bottom: 24 },
      head: [head],
      body,
      foot: foot ? [foot] : undefined,
      showFoot: 'lastPage',
      theme: 'plain',
      styles: {
        font: 'helvetica', fontSize: 8.6, textColor: TEXTE, valign: 'middle',
        cellPadding: { top: 2.8, bottom: 2.8, left: 2.6, right: 2.6 },
      },
      headStyles: { fillColor: [242, 238, 231], textColor: ENCRE, fontStyle: 'bold', fontSize: 7.4 },
      bodyStyles: { lineWidth: { bottom: 0.2 }, lineColor: BORD },
      footStyles: { fillColor: [242, 238, 231], textColor: ENCRE, fontStyle: 'bold' },
      columnStyles: { 0: { textColor: ENCRE, fontStyle: 'bold' }, ...largeurs },
      didParseCell: (data) => {
        if (colonnesNum.includes(data.column.index)) data.cell.styles.halign = 'right'
        if (rose && data.section === 'body' && rose(data.row.index)) {
          data.cell.styles.fillColor = PAT_FOND
          if (data.column.index === 0) data.cell.styles.textColor = PAT_ENCRE
        }
      },
    })
    yCourant = doc.lastAutoTable.finalY
  }

  // Comment sont obtenus le restant et le montant des lignes avec livraison
  const calculs = calculsLivraisons(lignes)
  if (calculs.length) {
    const pdfTexte = (t) => t.replaceAll('−', '-')
    tableauAnnexe(
      'Calcul des lignes avec livraison',
      'Restant = boutique - vendu - livrés depuis la boutique',
      ['Produit', 'Restant', 'Montant boutique', 'Livraisons (à part)'],
      calculs.map((c) => [c.nom, pdfTexte(c.restant), pdfTexte(c.montant), pdfTexte(c.livraisons)]),
      null,
      [],
      { 0: { cellWidth: 30, textColor: ENCRE, fontStyle: 'bold' }, 1: { cellWidth: 46 }, 2: { cellWidth: 52 } },
    )
  }

  if (sup.avecLivraisons) {
    const avecDate = debut !== fin
    const ligne = (l) => [
      l.numero,
      ...(avecDate ? [formatDateFr(l.date)] : []),
      l.client,
      resumeLignes(l),
      estPayee(l) ? 'Payée' : 'Fin de mois',
      montantLivraison(l) > 0 ? formatNombre(montantLivraison(l)) : 'À encaisser',
    ]
    const iMt = avecDate ? 5 : 4
    tableauAnnexe(
      'Livraisons de la période',
      'Bons de livraison effectués, en FCFA',
      ['Bon', ...(avecDate ? ['Date'] : []), 'Client', `${Mot} livrés`, 'Paiement', 'Montant'],
      sup.livraisons.map(ligne),
      [`Total (${sup.livraisons.length} livraison${sup.livraisons.length > 1 ? 's' : ''})`, ...(avecDate ? [''] : []), '', '', '', formatNombre(sup.totalLivraisons)],
      [iMt],
      { 0: { cellWidth: 34, textColor: ENCRE, fontStyle: 'bold' }, [iMt]: { cellWidth: 26, textColor: ENCRE, fontStyle: 'bold' }, [iMt - 1]: { cellWidth: 22 } },
    )
  }

  if (invendus?.lignes.length) {
    const t = invendus.total
    tableauAnnexe(
      'Invendus et pertes',
      `${Mot} invendus par produit · pertes = jetés + donnés, en FCFA`,
      ['Produit', 'Jetés', 'Donnés', 'Mis en sac', 'Transformés', 'Total', 'Pertes'],
      invendus.lignes.map((l) => [l.nom, formatNombre(l.jete), formatNombre(l.donne), formatNombre(l.revendu), formatNombre(l.transforme), formatNombre(l.total), formatNombre(l.pertes)]),
      ['Total', formatNombre(t.jete), formatNombre(t.donne), formatNombre(t.revendu), formatNombre(t.transforme), formatNombre(t.total), formatNombre(t.pertes)],
      [1, 2, 3, 4, 5, 6],
      { 5: { fontStyle: 'bold' }, 6: { cellWidth: 24, textColor: ENCRE, fontStyle: 'bold' } },
    )
  }

  if (invendus?.sacs?.liste.length) {
    const s = invendus.sacs
    tableauAnnexe(
      `Sacs de pains invendus vendus : ${formatNombre(s.sacs)} sac${s.sacs > 1 ? 's' : ''} · ${formatFCFA(s.montant)}`,
      'Sacs de 50 kg · compris dans le chiffre d’affaires, en FCFA',
      ['Date', 'Sacs', 'Prix d’un sac', 'Total'],
      s.liste.map((x) => [formatDateFr(x.date), formatNombre(x.sacs), formatNombre(x.prix), formatNombre(x.montant)]),
      ['Total', formatNombre(s.sacs), '', formatNombre(s.montant)],
      [1, 2, 3],
      { 3: { cellWidth: 30, textColor: ENCRE, fontStyle: 'bold' } },
    )
  }

  if (sup.avecAbonnements) {
    tableauAnnexe(
      'Abonnements en cours',
      'Somme payée par abonnement, en FCFA',
      ['Abonné', 'Pains', 'Depuis le', 'Somme'],
      sup.abonnements.map((a) => [a.nom, a.pains, formatDateFr(a.debut), formatNombre(a.montant)]),
      [`Total (${sup.abonnements.length} abonnement${sup.abonnements.length > 1 ? 's' : ''})`, '', '', formatNombre(sup.totalAbonnements)],
      [3],
      { 3: { cellWidth: 30, textColor: ENCRE, fontStyle: 'bold' } },
    )
  }

  // Fermetures de caisse : somme laissée dans la caisse et somme emportée (traçabilité)
  if (retraits?.liste.length) {
    const col = retraits.plusieurs
    tableauAnnexe(
      'Fermetures de caisse',
      'Laissé dans la caisse et emporté, en FCFA',
      ['Date', ...(col ? ['Caisse'] : []), 'Compté', 'Laissé en caisse', 'Emporté', 'Emporté par'],
      retraits.liste.map((r) => [`${formatDateFr(r.date)} ${heureCourte(r.le)}`, ...(col ? [libelleActivite(r.activite)] : []), formatNombre(r.compte), formatNombre(r.laisse), formatNombre(r.emporte), r.emportePar || '-']),
      ['Total', ...(col ? [''] : []), formatNombre(retraits.compte), formatNombre(retraits.laisse), formatNombre(retraits.emporte), ''],
      col ? [2, 3, 4] : [1, 2, 3],
      { [col ? 4 : 3]: { textColor: ENCRE, fontStyle: 'bold' } },
    )
  }

  // Dépenses du mois : toujours listées, regroupées par jour, avec leur total.
  // Un petit tableau par jour, dont l'en-tête est la date : elle est répétée (« suite »)
  // quand les achats du jour continuent sur la page suivante.
  if (depensesMois) {
    const jours = depensesParJour(depensesMois.liste)
    const colonnes = { 0: { textColor: ENCRE }, 1: { cellWidth: 50 }, 2: { cellWidth: 30, textColor: ENCRE, halign: 'right' } }
    const marges = { top: 2, bottom: 2 }
    const bande = { fillColor: FOND, textColor: ACCENT, fontStyle: 'bold', fontSize: 8.4 }
    const entete = { fillColor: [242, 238, 231], textColor: ENCRE, fontStyle: 'bold', fontSize: 7.4 }
    const H_LIGNE = 8
    let yt = yCourant + 10
    const place = (hauteur) => {
      if (yt + hauteur <= H - 24) return
      doc.addPage()
      yt = 20
    }
    place(3 + H_LIGNE * 5)
    etiquette(doc, depensesMois.titre, M, yt)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.2)
    doc.text('Sommes payées, en FCFA', L - M, yt, { align: 'right' })
    yt += 3
    const total = [['Total des dépenses du mois', '', formatNombre(depensesMois.total)]]
    const groupes = jours.length ? jours : [null]
    groupes.forEach((j, n) => {
      const dernier = n === groupes.length - 1
      // La date, au moins deux achats (et le total s'il suit) restent ensemble
      if (j && n > 0) place(H_LIGNE * (1 + Math.min(2, j.depenses.length) + (dernier && j.depenses.length <= 2 ? 1 : 0)))
      autoTable(doc, {
        startY: yt,
        margin: { left: M, right: M, top: 18, bottom: 24 },
        theme: 'plain',
        head: [
          ...(n === 0 ? [['Article', 'Quantité', { content: 'Somme', styles: { halign: 'right' } }].map((c) => ({ ...(c.content ? c : { content: c }), styles: { ...entete, ...(c.styles || {}) } }))] : []),
          ...(j ? [[{ content: formatDateLongue(j.date), colSpan: 2, styles: bande }, { content: formatNombre(j.paye), styles: { ...bande, textColor: ENCRE, halign: 'right' } }]] : []),
        ],
        body: j ? j.depenses.map((d) => [d.article, d.quantite || '-', formatNombre(d.montant)]) : [[{ content: 'Aucune dépense ce mois-ci', colSpan: 3 }]],
        foot: dernier ? total : undefined,
        showFoot: 'lastPage',
        styles: { font: 'helvetica', fontSize: 8.6, textColor: TEXTE, valign: 'middle', cellPadding: { ...marges, left: 2.6, right: 2.6 } },
        bodyStyles: { lineWidth: { bottom: 0.2 }, lineColor: BORD },
        footStyles: { fillColor: [242, 238, 231], textColor: ENCRE, fontStyle: 'bold' },
        columnStyles: colonnes,
        didParseCell: (data) => {
          if (data.section === 'foot' && data.column.index === 2) data.cell.styles.halign = 'right'
          if (data.section !== 'body' || !j) return
          if (data.column.index === 0) data.cell.styles.cellPadding = { ...marges, left: 6, right: 2.6 }
          if (patisserie && activiteDepense(j.depenses[data.row.index]) === 'patisserie') {
            data.cell.styles.fillColor = PAT_FOND
            if (data.column.index === 0) data.cell.styles.textColor = PAT_ENCRE
          }
        },
        willDrawCell: (data) => {
          if (j && data.section === 'head' && data.pageNumber > 1 && data.cell.colSpan === 2) data.cell.text = [`${formatDateLongue(j.date)} (suite)`]
        },
      })
      yt = doc.lastAutoTable.finalY
    })
    yCourant = yt
  }

  // ---------- Observations + total ----------
  let y = yCourant + 9
  const hauteurBas = 46 + 38 // bloc total/observations + signatures
  if (y + hauteurBas > H - 24) {
    doc.addPage()
    y = 20
  }

  const lObs = W * 0.5
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  const texteObs = doc.splitTextToSize(`${observations(lignes)} ${RAPPEL_CALCUL}`, lObs - 10)
  const resultat = total.montant - sup.totalDepenses
  const recap = [
    ...(parActivite || []).map((a) => [`Ventes ${a.libelle}`, formatFCFA(a.montant)]),
    [`${Mot} vendus`, formatNombre(total.vendu)],
    ...(avecLivre ? [[`${Mot} livrés`, formatNombre(total.livre)]] : []),
    ['Prix moyen', formatFCFA(taux(total.montantBrut, total.sortis))],
    ...(total.repas > 0 ? [['Repas du personnel', `- ${formatFCFA(total.repas)}`, DANGER]] : []),
    ...(total.wave > 0 ? [['Dont payé par Wave', formatFCFA(total.wave)]] : []),
    ...(caisse?.versements > 0 ? [['Versé par le propriétaire (caisse)', formatFCFA(caisse.versements)]] : []),
    ...(retraits?.liste.length ? [['Emporté de la caisse', formatFCFA(retraits.emporte)]] : []),
    ...(sup.resteAEncaisser > 0 ? [['Livraisons à encaisser', formatFCFA(sup.resteAEncaisser), DANGER]] : []),
    ...(sup.avecDepenses
      ? [
          [`Dépenses de la période${activite && activite !== 'tout' ? ' (hors communes)' : ''}`, formatFCFA(sup.totalDepenses)],
          ['Résultat (ventes - dépenses)', `${resultat > 0 ? '+' : ''}${formatFCFA(resultat)}`, resultat < 0 ? DANGER : [21, 128, 61]],
        ]
      : []),
  ]
  const hObs = Math.max(30, 12 + texteObs.length * 4, recap.length * 6 + 22)
  doc.setFillColor(...FOND)
  doc.roundedRect(M, y, lObs, hObs, 2, 2, 'F')
  etiquette(doc, 'Observations', M + 5, y + 6.5)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...TEXTE)
  doc.text(texteObs, M + 5, y + 12)

  const xT = M + lObs + 8
  const lT = L - M - xT
  recap.forEach(([lib, val, couleur], i) => {
    const ly = y + 4 + i * 6
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(...GRIS)
    doc.text(lib, xT, ly)
    doc.setTextColor(...(couleur || ENCRE))
    if (couleur) doc.setFont('helvetica', 'bold')
    doc.text(val, L - M, ly, { align: 'right' })
  })
  const yBoite = y + hObs - 18
  doc.setFillColor(...ENCRE)
  doc.roundedRect(xT, yBoite, lT, 18, 2, 2, 'F')
  doc.setFillColor(...ACCENT)
  doc.rect(xT, yBoite + 3, 1.4, 12, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7)
  doc.setTextColor(200, 195, 190)
  doc.text('TOTAL VENDU', xT + 6, yBoite + 7.3)
  doc.setFontSize(15)
  doc.setTextColor(255, 255, 255)
  doc.text(formatFCFA(total.montant), xT + 6, yBoite + 14)

  // ---------- Signatures + pied de page ----------
  signatures(doc, y + hObs + 10)
  piedDePage(doc, nomBoulangerie, `Inventaire ${ref}`)

  return doc
}

export const nomFichierPDF = (activite) => `inventaire${activite === 'boulangerie' || activite === 'patisserie' ? `_${activite}` : ''}_${aujourdhui()}.pdf`

export function telechargerPDF(params) {
  construirePDF(params).save(nomFichierPDF(params.activite))
}

// Résumé texte de l'inventaire (mise en forme WhatsApp : *gras*)
export function resumeTexte({ nomBoulangerie, debut, fin, inventaire, abonnements = [], depenses = [], depensesMois, livraisons = [], caisse, retraits, farine, invendus, activite, parActivite }) {
  const sup = sectionsComplementaires(abonnements, depenses, livraisons)
  const lignes = inventaire.lignes
    .filter((l) => l.fabrique || l.sortis)
    .map((l) => `• ${l.nom} : ${formatNombre(l.vendu)} vendus${l.livre ? ` + ${formatNombre(l.livre)} livrés` : ''} / ${formatNombre(l.fabrique)} · ${formatFCFA(montantBoutique(l))}`)
  return [
    `*Inventaire ${nomBoulangerie} · ${titreActivite(activite)}*`,
    `Période : ${libellePeriode(debut, fin)}`,
    '',
    ...lignes,
    '',
    ...(inventaire.total.livre > 0 ? [`Livraisons (${formatNombre(inventaire.total.livre)}) : ${formatFCFA(inventaire.total.montantLivre)}`] : []),
    `Stock restant : ${formatNombre(inventaire.total.restant)}`,
    ...(inventaire.total.repas > 0 ? [`Repas du personnel : - ${formatFCFA(inventaire.total.repas)}`] : []),
    ...(inventaire.total.wave > 0 ? [`Dont payé par Wave : ${formatFCFA(inventaire.total.wave)}`] : []),
    `*Total vendu${inventaire.total.repas > 0 ? ' (après repas)' : ''} : ${formatFCFA(inventaire.total.montant)}*`,
    ...(parActivite || []).map((a) => `• ${a.libelle} : ${formatFCFA(a.montant)}`),
    ...(farine?.jours ? [`Farine utilisée : ${texteFarineUtilisee(farine)}`] : []),
    ...(farine?.restant != null ? [`Farine ${libelleRestant(farine, fin).replace('Reste', 'restante')}`] : []),
    ...(caisse?.jours ? [`${caisse.waveJours ? 'Espèces en caisse' : 'Total en caisse'} : ${formatFCFA(caisse.montant)}`] : []),
    ...(caisse?.waveJours ? [`*Total encaissé (espèces + Wave) : ${formatFCFA(caisse.montant + caisse.wave)}*`] : []),
    ...(caisse?.versements > 0 ? [`Versé par le propriétaire (caisse) : ${formatFCFA(caisse.versements)}`] : []),
    ...(retraits?.liste.length ? [`Fermetures de caisse : laissé ${formatFCFA(retraits.laisse)} · emporté ${formatFCFA(retraits.emporte)}`] : []),
    ...(invendus?.sacs?.liste.length ? [`Sacs d’invendus vendus : ${formatNombre(invendus.sacs.sacs)} (${formatFCFA(invendus.sacs.montant)})`] : []),
    ...(invendus?.lignes.length
      ? [`Invendus : ${formatNombre(invendus.total.jete)} jetés, ${formatNombre(invendus.total.donne)} donnés, ${formatNombre(invendus.total.revendu)} mis en sac, ${formatNombre(invendus.total.transforme)} transformés · pertes ${formatFCFA(invendus.total.pertes)}`]
      : []),
    ...(sup.avecLivraisons
      ? [
          '',
          `Livraisons : ${sup.livraisons.length} (${formatFCFA(sup.totalLivraisons)})`,
          ...sup.livraisons.map((l) => `• ${l.client} : ${resumeLignes(l)}${estPayee(l) ? '' : ' (fin de mois)'}`),
          ...(sup.resteAEncaisser > 0 ? [`Reste à encaisser : ${formatFCFA(sup.resteAEncaisser)}`] : []),
        ]
      : []),
    ...(sup.avecAbonnements
      ? ['', `Abonnements en cours : ${sup.abonnements.length} (${formatFCFA(sup.totalAbonnements)})`]
      : []),
    ...(sup.avecDepenses
      ? [
          `Dépenses : ${formatFCFA(sup.totalDepenses)}`,
          `*Résultat : ${formatFCFA(inventaire.total.montant - sup.totalDepenses)}*`,
        ]
      : []),
    ...(depensesMois && !depensesMois.memeQuePeriode
      ? [`${depensesMois.titre.replace(' · ', ' (')}) : ${formatFCFA(depensesMois.total)}`]
      : []),
  ].join('\n')
}

// Partage du PDF : menu de partage natif (WhatsApp, etc.) si l'appareil
// sait partager des fichiers ; sinon téléchargement + WhatsApp avec le résumé.
// Renvoie 'partage', 'annule' ou 'repli'.
export async function partagerPDF(params) {
  const fichier = new File([construirePDF(params).output('blob')], nomFichierPDF(params.activite), { type: 'application/pdf' })
  const texte = resumeTexte(params)

  if (navigator.canShare?.({ files: [fichier] })) {
    try {
      await navigator.share({ files: [fichier], title: fichier.name, text: texte })
      return 'partage'
    } catch (e) {
      if (e.name === 'AbortError') return 'annule'
      // autre erreur : on passe au repli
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
