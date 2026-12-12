// Statistiques en PDF (même charte que les rapports) : chiffres clés, graphiques et tableaux
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { aujourdhui, formatDateFr, formatNombre, formatPourcent, libellePeriode } from './format'
import { formatKg } from './farine'
import { ACCENT, BORD, DANGER, ENCRE, FOND, GRIS, M, TEXTE, enTeteDocument, etiquette, piedDePage } from './pdf'
import { JOURS_SEMAINE, regrouperParts } from './statistiques'
import { Mots } from './activite'

const VERT = [21, 128, 61]
const ACCENT_FONCE = [148, 80, 26]
const GRILLE = [236, 232, 226]
// Couleurs des parts (mêmes que la page)
const PARTS = [[37, 125, 224], [244, 114, 48], [0, 184, 148], [242, 166, 0], [238, 127, 172], [0, 138, 23]]
const GRIS_AUTRES = [168, 162, 158]
// Couleur fixe de chaque activité (mêmes que la page)
const ACTIVITE = { boulangerie: [180, 98, 32], patisserie: [163, 55, 95] }
const fcfa = (n) => `${formatNombre(n)} FCFA`
const signe = (n) => (n > 0 ? '+ ' : n < 0 ? '- ' : '') + fcfa(Math.abs(n))
const pct = (x) => formatPourcent(x)
const court = (n) => (Math.abs(n) >= 1e6 ? `${String(Math.round(n / 1e4) / 100).replace('.', ',')} M` : Math.abs(n) >= 1e4 ? `${String(Math.round(n / 100) / 10).replace('.', ',')} k` : formatNombre(n))
const jourAxe = (iso, n) => (n > 10 ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : `${JOURS_SEMAINE[(new Date(iso + 'T12:00:00').getDay() + 6) % 7].slice(0, 3)}. ${Number(iso.slice(8, 10))}`)

function maxArrondi(v) {
  if (v <= 0) return 1
  const p = 10 ** Math.floor(Math.log10(v))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p
}

// Tangentes d'une courbe monotone (pas de dépassement entre deux points)
function tangentes(pts) {
  const n = pts.length
  const d = []
  const m = []
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1].y - pts[i].y) / (pts[i + 1].x - pts[i].x))
  m[0] = d[0]
  m[n - 1] = d[n - 2]
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue }
    const a = m[i] / d[i]
    const b = m[i + 1] / d[i]
    const s = a * a + b * b
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i] }
  }
  return m
}

// Barres + courbe passant par le sommet des barres, pic mis en avant, moyenne en pointillé
function barresCourbe(doc, x, y, w, h, points, { moyenne = null, courbe = true, format = court, couleur = ACCENT } = {}) {
  const G = 14
  const B = 7
  const zx = x + G
  const zw = w - G
  const zh = h - B - 6
  const top = y + 6
  const max = maxArrondi(Math.max(0, ...points.map((p) => p.valeur ?? 0), moyenne || 0))
  const py = (v) => top + zh - (Math.max(0, v) / max) * zh
  const bande = zw / Math.max(1, points.length)
  const ep = Math.min(6, bande * 0.56)
  const cx = (i) => zx + bande * i + bande / 2
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.2)
  ;[0, 0.5, 1].forEach((t) => {
    const v = max * t
    doc.setDrawColor(...(t === 0 ? [194, 188, 180] : GRILLE))
    doc.setLineWidth(t === 0 ? 0.3 : 0.15)
    doc.line(zx, py(v), x + w, py(v))
    doc.setTextColor(...GRIS)
    doc.text(format(v), zx - 2, py(v) + 1, { align: 'right' })
  })
  const iPic = points.reduce((m, p, i) => ((p.valeur ?? -Infinity) > (points[m]?.valeur ?? -Infinity) ? i : m), 0)
  points.forEach((p, i) => {
    if (p.valeur == null) return
    const hb = py(0) - py(p.valeur)
    if (hb <= 0) return
    // Vue « Tout » : barre empilée, une couleur par activité
    if (p.parts) {
      const positives = p.parts.filter((a) => a.valeur > 0)
      const somme = positives.reduce((t, a) => t + a.valeur, 0)
      let bas = py(0)
      positives.forEach((a, k) => {
        const ha = (hb * a.valeur) / somme
        const blanc = k > 0 ? Math.min(0.4, ha / 2) : 0
        doc.setFillColor(...ACTIVITE[a.id])
        doc.rect(cx(i) - ep / 2, bas - ha, ep, ha - blanc, 'F')
        bas -= ha
      })
      return
    }
    doc.setFillColor(...(i === iPic ? ACCENT_FONCE : couleur))
    doc.roundedRect(cx(i) - ep / 2, py(p.valeur), ep, hb, Math.min(1, hb / 2), Math.min(1, hb / 2), 'F')
    if (hb > 1) doc.rect(cx(i) - ep / 2, py(p.valeur) + Math.min(1, hb / 2), ep, hb - Math.min(1, hb / 2), 'F')
  })
  if (moyenne > 0) {
    doc.setDrawColor(...GRIS)
    doc.setLineWidth(0.25)
    doc.setLineDashPattern([1.2, 1], 0)
    doc.line(zx, py(moyenne), x + w, py(moyenne))
    doc.setLineDashPattern([], 0)
    doc.setTextColor(...GRIS)
    doc.text(`Moyenne ${format(moyenne)}`, x + w, py(moyenne) - 1.2, { align: 'right' })
  }
  const sommets = points.map((p, i) => ({ x: cx(i), y: py(p.valeur ?? 0) }))
  // Courbe en morceaux : interrompue les jours sans donnée (valeur null)
  const morceaux = [[]]
  points.forEach((p, i) => (p.valeur == null ? morceaux.push([]) : morceaux[morceaux.length - 1].push(sommets[i])))
  if (courbe) {
    doc.setDrawColor(...ENCRE)
    doc.setLineWidth(0.45)
    for (const pts of morceaux.filter((x) => x.length > 1)) {
      const m = tangentes(pts)
      const segs = []
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i]
        const b = pts[i + 1]
        const k = (b.x - a.x) / 3
        segs.push([k, m[i] * k, b.x - k - a.x, b.y - m[i + 1] * k - a.y, b.x - a.x, b.y - a.y])
      }
      doc.lines(segs, pts[0].x, pts[0].y, [1, 1], 'S')
    }
    sommets.forEach((s, i) => {
      if (!(points[i].valeur > 0)) return
      doc.setFillColor(255, 255, 255)
      doc.circle(s.x, s.y, i === iPic ? 1.15 : 0.85, 'F')
      doc.setFillColor(...ENCRE)
      doc.circle(s.x, s.y, i === iPic ? 0.8 : 0.55, 'F')
    })
  }
  if (points[iPic]?.valeur > 0) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6.6)
    doc.setTextColor(...ENCRE)
    doc.text(`Pic · ${format(points[iPic].valeur)}`, Math.min(Math.max(sommets[iPic].x, zx + 10), x + w - 10), sommets[iPic].y - 2.6, { align: 'center' })
  }
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6)
  doc.setTextColor(...GRIS)
  const pas = Math.ceil(points.length / Math.max(1, Math.floor(zw / 11)))
  points.forEach((p, i) => { if (i % pas === 0) doc.text(p.libelle, cx(i), y + h - 1, { align: 'center' }) })
}

// Écart de caisse : barres au-dessus (vert) ou en dessous (rouge) de zéro
function barresEcart(doc, x, y, w, h, points) {
  const G = 14
  const B = 7
  const zx = x + G
  const zw = w - G
  const zh = h - B - 4
  const top = y + 3
  const max = maxArrondi(Math.max(1, ...points.map((p) => Math.abs(p.valeur ?? 0))))
  const py = (v) => top + zh / 2 - (v / max) * (zh / 2)
  const bande = zw / Math.max(1, points.length)
  const ep = Math.min(6, bande * 0.56)
  const cx = (i) => zx + bande * i + bande / 2
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.2)
  ;[-max, 0, max].forEach((v) => {
    doc.setDrawColor(...(v === 0 ? [194, 188, 180] : GRILLE))
    doc.setLineWidth(v === 0 ? 0.3 : 0.15)
    doc.line(zx, py(v), x + w, py(v))
    doc.setTextColor(...GRIS)
    doc.text(`${v > 0 ? '+' : v < 0 ? '-' : ''}${court(Math.abs(v))}`, zx - 2, py(v) + 1, { align: 'right' })
  })
  points.forEach((p, i) => {
    if (p.valeur == null) {
      doc.setDrawColor(...GRIS_AUTRES)
      doc.setLineWidth(0.4)
      doc.line(cx(i) - 1, py(0), cx(i) + 1, py(0))
      return
    }
    if (p.valeur === 0) {
      doc.setFillColor(...VERT)
      doc.circle(cx(i), py(0), 0.8, 'F')
      return
    }
    doc.setFillColor(...(p.valeur > 0 ? VERT : DANGER))
    const y1 = Math.min(py(0), py(p.valeur))
    doc.rect(cx(i) - ep / 2, y1, ep, Math.abs(py(p.valeur) - py(0)), 'F')
  })
  doc.setFontSize(6)
  doc.setTextColor(...GRIS)
  const pas = Math.ceil(points.length / Math.max(1, Math.floor(zw / 11)))
  points.forEach((p, i) => { if (i % pas === 0) doc.text(p.libelle, cx(i), y + h - 1, { align: 'center' }) })
}

// Camembert ou anneau, avec légende (libellé, valeur, %)
function camembert(doc, x, y, taille, toutes, { anneau = false, format = fcfa, centre = null, largeurLegende = 70 } = {}) {
  const parts = toutes.filter((p) => p.valeur > 0)
  const total = parts.reduce((s, p) => s + p.valeur, 0)
  if (!total) return
  const R = taille / 2
  const c = { x: x + R, y: y + R }
  let a0 = -Math.PI / 2
  parts.forEach((p, i) => {
    if (p.valeur <= 0) return
    const a1 = a0 + (p.valeur / total) * Math.PI * 2
    const pas = Math.max(2, Math.ceil(((a1 - a0) / (Math.PI * 2)) * 72))
    const pts = [[c.x, c.y]]
    for (let k = 0; k <= pas; k++) {
      const a = a0 + ((a1 - a0) * k) / pas
      pts.push([c.x + R * Math.cos(a), c.y + R * Math.sin(a)])
    }
    const rel = []
    for (let k = 1; k < pts.length; k++) rel.push([pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]])
    doc.setFillColor(...(p.autres ? GRIS_AUTRES : p.couleur || PARTS[i % PARTS.length]))
    doc.setDrawColor(255, 255, 255)
    doc.setLineWidth(0.5)
    doc.lines(rel, pts[0][0], pts[0][1], [1, 1], 'FD', true)
    a0 = a1
  })
  if (anneau) {
    doc.setFillColor(255, 255, 255)
    doc.circle(c.x, c.y, R * 0.6, 'F')
    if (centre) {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9.5)
      doc.setTextColor(...ENCRE)
      doc.text(centre.valeur, c.x, c.y + 0.5, { align: 'center' })
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(6.2)
      doc.setTextColor(...GRIS)
      doc.text(centre.libelle, c.x, c.y + 4.2, { align: 'center' })
    }
  }
  // Légende
  const lx = x + taille + 6
  let ly = y + Math.max(3, R - (parts.length * 5.6) / 2 + 2)
  parts.forEach((p, i) => {
    doc.setFillColor(...(p.autres ? GRIS_AUTRES : p.couleur || PARTS[i % PARTS.length]))
    doc.roundedRect(lx, ly - 2.4, 2.8, 2.8, 0.6, 0.6, 'F')
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.4)
    doc.setTextColor(...TEXTE)
    const lib = doc.splitTextToSize(p.libelle, largeurLegende - 40)[0]
    doc.text(lib, lx + 4.5, ly)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...ENCRE)
    doc.text(format(p.valeur), lx + largeurLegende - 12, ly, { align: 'right' })
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(...GRIS)
    doc.text(pct(p.valeur / total), lx + largeurLegende, ly, { align: 'right' })
    ly += 5.6
  })
}

export const nomFichierStatistiques = (s) => `statistiques${s.activite === 'tout' ? '' : `_${s.activite}`}_${s.debut}_${s.fin}.pdf`

export function construirePDFStatistiques(s, parametres) {
  // « pain » en Boulangerie, « produit » en Pâtisserie
  const mot = s.mot || 'pain'
  const Mot = Mots(mot)
  const doc = new jsPDF({ format: 'a4', unit: 'mm' })
  const L = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const W = L - 2 * M
  const nom = parametres.nomBoulangerie
  const titreAct = s.activite === 'patisserie' ? 'Pâtisserie' : s.activite === 'boulangerie' ? 'Boulangerie' : 'Boulangerie et Pâtisserie'
  const n = s.jours.length
  doc.setProperties({ title: `Statistiques ${nom} - ${libellePeriode(s.debut, s.fin)}`, author: nom })
  doc.setLineHeightFactor(1.35)
  enTeteDocument(doc, { nomBoulangerie: nom, adresse: parametres.adresse, telephone: parametres.telephone, titre: 'STATISTIQUES', sousTitre: `${titreAct}  ·  ${libellePeriode(s.debut, s.fin)}` })

  // ---------- Bandeau ----------
  const infos = [
    ['Période', `${formatDateFr(s.debut)} au ${formatDateFr(s.fin)}`],
    ['Activité', `${s.nbActifs} jour${s.nbActifs > 1 ? 's' : ''} sur ${n}`],
    ['Comparé à', s.comparaison ? `${formatDateFr(s.comparaison.debut)} - ${formatDateFr(s.comparaison.fin)}` : '-'],
    ['Établi le', formatDateFr(aujourdhui())],
  ]
  doc.setFillColor(...FOND)
  doc.roundedRect(M, 41, W, 15, 2, 2, 'F')
  const largeurs = [0.3, 0.2, 0.3, 0.2].map((f) => f * W)
  let x = M + 5
  infos.forEach(([lib, val], i) => {
    etiquette(doc, lib, x, 46.3)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.1)
    doc.setTextColor(...ENCRE)
    doc.text(val, x, 51.8)
    x += largeurs[i]
  })

  // ---------- Chiffres clés ----------
  const evo = (v) => (v == null || !Number.isFinite(v) ? null : `${v > 0 ? '+' : ''}${Math.round(v * 100)} % vs période précédente`)
  const c = s.comparaison
  const kpis = [
    ['Chiffre d’affaires', formatNombre(s.ventes.total), 'FCFA', evo(c?.ventes) || `${fcfa(s.ventes.moyenne)} / jour`],
    s.depenses.visible
      ? ['Résultat', (s.depenses.resultat > 0 ? '+' : s.depenses.resultat < 0 ? '-' : '') + formatNombre(Math.abs(s.depenses.resultat)), 'FCFA', `Dépenses ${fcfa(s.depenses.total)}`, s.depenses.resultat < 0 ? DANGER : VERT]
      : ['Résultat', '-', '', 'Dépenses communes : voir Tout'],
    [`${Mot} vendus`, formatNombre(s.ventes.vendu), `/ ${formatNombre(s.production.fabrique)}`, `Écoulement ${s.ventes.ecoulement == null ? '-' : pct(s.ventes.ecoulement)}`],
    ['Pertes', formatNombre(s.invendus.valeurPerdue), 'FCFA', `${pct(s.invendus.tauxPerte)} des ${mot}s fabriqués`, DANGER],
  ]
  const lk = (W - 12) / 4
  kpis.forEach(([lib, val, unite, sous, couleur], i) => {
    const kx = M + i * (lk + 4)
    if (i === 0) {
      doc.setFillColor(...ENCRE)
      doc.roundedRect(kx, 61, lk, 25, 2, 2, 'F')
      doc.setFillColor(...ACCENT)
      doc.rect(kx, 65, 1.3, 17, 'F')
    } else {
      doc.setDrawColor(...BORD)
      doc.setLineWidth(0.3)
      doc.roundedRect(kx, 61, lk, 25, 2, 2, 'S')
    }
    etiquette(doc, lib, kx + 5, 67.5, undefined, i === 0 ? [200, 195, 190] : GRIS)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(14)
    doc.setTextColor(...(i === 0 ? [255, 255, 255] : couleur || ENCRE))
    doc.text(val, kx + 5, 76)
    const lv = doc.getTextWidth(val)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(...(i === 0 ? [200, 195, 190] : GRIS))
    doc.text(unite, kx + 6.5 + lv, 76)
    doc.text(doc.splitTextToSize(sous, lk - 8)[0], kx + 5, 82)
  })

  let yc = 90
  function section(numero, titre, sousTitre, besoin = 40) {
    let yt = yc + 9
    if (yt + besoin > H - 24) {
      doc.addPage()
      yt = 20
    }
    doc.setFillColor(...ENCRE)
    doc.roundedRect(M, yt - 4.2, 6, 6, 1.2, 1.2, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(255, 255, 255)
    doc.text(String(numero), M + 3, yt - 0.1, { align: 'center' })
    doc.setFontSize(11)
    doc.setTextColor(...ENCRE)
    doc.text(titre, M + 9, yt)
    if (sousTitre) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7.4)
      doc.setTextColor(...GRIS)
      doc.text(sousTitre, L - M, yt, { align: 'right' })
    }
    yc = yt + 4
    return yc
  }
  function sousTitre(t, besoin = 30) {
    if (yc + 6 + besoin > H - 24) { doc.addPage(); yc = 18 }
    etiquette(doc, t, M, yc + 5)
    yc += 7
  }
  const styles = {
    theme: 'plain',
    margin: { left: M, right: M, top: 18, bottom: 24 },
    styles: { font: 'helvetica', fontSize: 8.2, textColor: TEXTE, valign: 'middle', cellPadding: { top: 2.3, bottom: 2.3, left: 2.6, right: 2.6 } },
    headStyles: { fillColor: ENCRE, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.2 },
    bodyStyles: { lineWidth: { bottom: 0.2 }, lineColor: BORD },
    alternateRowStyles: { fillColor: [252, 251, 249] },
    footStyles: { fillColor: [242, 238, 231], textColor: ENCRE, fontStyle: 'bold' },
    showFoot: 'lastPage',
    didParseCell: (d) => { if (d.column.index >= 1) d.cell.styles.halign = 'right' },
  }
  const tableau = (opts) => {
    autoTable(doc, { ...styles, startY: yc + 1, ...opts })
    yc = doc.lastAutoTable.finalY
  }
  const graphique = (hauteur, dessin) => {
    if (yc + hauteur + 4 > H - 24) { doc.addPage(); yc = 18 }
    dessin(yc + 2)
    yc += hauteur + 4
  }
  const parJour = (cle, vide = (j) => !j.actif) => s.parJour.map((j) => ({ libelle: jourAxe(j.date, n), valeur: vide(j) ? null : j[cle] ?? 0, parts: j.parts?.[cle] }))
  // Légende Boulangerie / Pâtisserie, à droite du sous-titre (vue « Tout »)
  const legendeActivites = () => {
    if (!s.parJour.some((j) => j.parts)) return
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    ;[['Boulangerie', 'boulangerie', 44], ['Pâtisserie', 'patisserie', 18]].forEach(([lib, id, dx]) => {
      doc.setFillColor(...ACTIVITE[id])
      doc.circle(M + W - dx, yc - 2.8, 1, 'F')
      doc.setTextColor(...GRIS)
      doc.text(lib, M + W - dx + 2.2, yc - 2)
    })
  }

  // ---------- 1. Ventes ----------
  section(1, 'Ventes et chiffre d’affaires', `Moyenne ${fcfa(s.ventes.moyenne)} par jour d’activité`, 70)
  sousTitre('Chiffre d’affaires par jour (la courbe relie les sommets)', 56)
  legendeActivites()
  graphique(52, (y) => barresCourbe(doc, M, y, W, 52, parJour('ventes'), { moyenne: s.ventes.moyenne }))
  sousTitre('D’où vient l’argent', 42)
  graphique(40, (y) => {
    camembert(doc, M, y, 38, s.ventes.composition.map((p, i) => ({ ...p, couleur: PARTS[i] })), { anneau: true, centre: { valeur: court(s.ventes.composition.reduce((t, p) => t + p.valeur, 0)), libelle: 'FCFA' }, largeurLegende: 66 })
    // Jours marquants à droite
    const bx = M + 38 + 6 + 66 + 12
    const lignes = [
      s.ventes.meilleur && ['Meilleur jour', `${formatDateFr(s.ventes.meilleur.date)} · ${fcfa(s.ventes.meilleur.ventes)}`],
      s.ventes.plusFaible && ['Jour le plus faible', `${formatDateFr(s.ventes.plusFaible.date)} · ${fcfa(s.ventes.plusFaible.ventes)}`],
      s.ventes.meilleurJourSemaine && ['Jour de la semaine le plus fort', s.ventes.meilleurJourSemaine.libelle],
      s.ventes.repas > 0 && ['Repas du personnel (retirés)', fcfa(s.ventes.repas)],
    ].filter(Boolean)
    lignes.forEach(([a, b], i) => {
      etiquette(doc, a, bx, y + 6 + i * 9)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8.6)
      doc.setTextColor(...ENCRE)
      doc.text(b, bx, y + 10.5 + i * 9)
    })
  })
  sousTitre('Moyenne par jour de la semaine', 30)
  tableau({
    head: [['Jour', 'Jours comptés', 'Ventes moyennes']],
    body: s.ventes.semaine.map((j) => [j.libelle, String(j.jours), j.jours ? fcfa(j.moyenne) : '-']),
    columnStyles: { 0: { textColor: ENCRE, fontStyle: 'bold' } },
  })

  // ---------- 2. Produits ----------
  section(2, 'Produits', 'Classement par montant rapporté', 60)
  graphique(40, (y) => camembert(doc, M, y, 38, regrouperParts(s.produits.map((p) => ({ libelle: p.nom, valeur: p.montant }))), { largeurLegende: 100 }))
  const totalProduits = s.produits.reduce((t, p) => t + p.montant, 0) || 1
  tableau({
    head: [['Produit', 'Fabriqués', 'Vendus', 'Livrés', 'Restants', 'Écoulement', 'Montant', 'Part']],
    body: s.produits.map((p) => [p.nom, formatNombre(p.fabrique), formatNombre(p.vendu), formatNombre(p.livre), formatNombre(p.restant), p.ecoulement == null ? '-' : pct(p.ecoulement), formatNombre(p.montant), pct(p.montant / totalProduits)]),
    columnStyles: { 0: { textColor: ENCRE, fontStyle: 'bold' }, 6: { textColor: ENCRE, fontStyle: 'bold' } },
  })
  if (s.conseils.length) {
    yc += 3
    s.conseils.forEach((x) => {
      const t = doc.splitTextToSize(`${x.produit} : ${x.texte}.`, W - 8)
      if (yc + t.length * 4 + 4 > H - 24) { doc.addPage(); yc = 18 }
      doc.setFillColor(...(x.ton === 'succes' ? [242, 251, 245] : [255, 250, 235]))
      doc.roundedRect(M, yc, W, t.length * 4 + 3, 1.5, 1.5, 'F')
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7.8)
      doc.setTextColor(...TEXTE)
      doc.text(t, M + 4, yc + 4.4)
      yc += t.length * 4 + 5
    })
  }

  // ---------- 3. Production et farine ----------
  section(3, 'Production et farine', `${formatNombre(s.production.fabrique)} ${mot}s fabriqués · ${formatNombre(s.production.moyenne)} par jour`, 60)
  sousTitre(`${Mot} fabriqués par jour`, 46)
  legendeActivites()
  graphique(44, (y) => barresCourbe(doc, M, y, W, 44, parJour('fabrique'), { moyenne: s.production.moyenne, format: formatNombre }))
  tableau({
    head: [['Farine', 'Valeur']],
    body: [
      ['Farine utilisée', `${formatKg(s.production.farineKg)} kg`],
      ['Moyenne par jour', s.production.kgParJour ? `${formatKg(Math.round(s.production.kgParJour * 10) / 10)} kg` : '-'],
      ['Rendement', s.production.rendement ? `${formatKg(Math.round(s.production.rendement * 10) / 10)} ${mot}s / kg` : '-'],
      ['Farine restante', s.production.restant != null ? `${formatKg(s.production.restant)} kg (au ${formatDateFr(s.production.dateRestant)})` : '-'],
      ['Il reste environ', s.production.joursRestants == null ? '-' : s.production.joursRestants < 1 ? 'Moins d’un jour' : `${s.production.joursRestants} jours`],
    ],
    columnStyles: { 0: { textColor: ENCRE, fontStyle: 'bold' } },
  })

  // ---------- 4. Invendus et pertes ----------
  section(4, 'Invendus et pertes', `${formatNombre(s.invendus.restant)} ${mot}s restants · ${fcfa(s.invendus.valeurPerdue)} perdus`, 50)
  graphique(40, (y) => camembert(doc, M, y, 38, [...s.invendus.destinations.map((d, i) => ({ libelle: d.libelle, valeur: d.valeur, couleur: PARTS[i] })), { libelle: 'Sans destination', valeur: s.invendus.nonRenseigne, autres: true }], { anneau: true, format: (v) => `${formatNombre(v)} ${mot}s`, centre: { valeur: formatNombre(s.invendus.restant), libelle: 'restants' }, largeurLegende: 80 }))
  if (s.invendus.parProduit.length) {
    tableau({
      head: [['Produit', 'Jetés', 'Donnés', 'Mis en sac', 'Transformés', 'Valeur perdue']],
      body: s.invendus.parProduit.map((p) => [p.nom, formatNombre(p.jete), formatNombre(p.donne), formatNombre(p.revendu), formatNombre(p.transforme), fcfa(p.pertes)]),
      columnStyles: { 0: { textColor: ENCRE, fontStyle: 'bold' } },
    })
  }

  // ---------- 5. Livraisons et clients ----------
  if (s.livraisons.nombre) {
    section(5, 'Livraisons et clients', `${s.livraisons.nombre} livraisons · ${formatNombre(s.livraisons.pains)} ${mot}s · ${fcfa(s.livraisons.montant)}`, 50)
    tableau({
      head: [['Client', 'Livraisons', Mot, 'Montant', 'À encaisser']],
      body: s.livraisons.clients.map((x) => [x.client, String(x.livraisons), formatNombre(x.pains), fcfa(x.montant), x.aEncaisser ? fcfa(x.aEncaisser) : '-']),
      foot: [['Total', String(s.livraisons.nombre), formatNombre(s.livraisons.pains), fcfa(s.livraisons.montant), fcfa(s.livraisons.aEncaisser)]],
      columnStyles: { 0: { textColor: ENCRE, fontStyle: 'bold' } },
    })
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.4)
    doc.setTextColor(...GRIS)
    doc.text(`Encaissé : ${fcfa(s.livraisons.encaisse)}  ·  ${mot}s pris en boutique : ${formatNombre(s.livraisons.painsBoutique)}  ·  produits à part : ${formatNombre(s.livraisons.painsAPart)}`, M, yc + 5)
    yc += 6
  }

  // ---------- 6. Caisse ----------
  section(6, 'Caisse', `${s.caisse.joursComptes} jours comptés · différence cumulée ${signe(s.caisse.ecartTotal)}`, 60)
  sousTitre('Différence de caisse par jour (vert : surplus · rouge : manque)', 40)
  graphique(38, (y) => barresEcart(doc, M, y, W, 38, s.parJour.map((j) => ({ libelle: jourAxe(j.date, n), valeur: j.caisse ? j.caisse.ecart : null }))))
  tableau({
    head: [['Caisse', 'Valeur']],
    body: [
      ['Jours justes / en manque / en surplus', `${s.caisse.joursJuste} / ${s.caisse.joursManque} / ${s.caisse.joursSurplus}`],
      ...(s.caisse.plusGrosManque ? [['Plus gros manque', `${signe(s.caisse.plusGrosManque.caisse.ecart)} (${formatDateFr(s.caisse.plusGrosManque.date)})`]] : []),
      ['Emporté de la caisse', `${fcfa(s.caisse.emporte)} (${s.caisse.fermetures} fermetures)`],
      ['Laissé dans la caisse', fcfa(s.caisse.laisse)],
      ['Payé par Wave', `${fcfa(s.caisse.wave)}${s.caisse.partWave != null ? ` (${pct(s.caisse.partWave)} de l’encaissé)` : ''}`],
      ...(s.caisse.waveParActivite || []).map((a) => [`   dont Wave ${a.libelle}`, `${fcfa(a.montant)}${a.part != null ? ` (${pct(a.part)} du Wave)` : ''}`]),
      ['Versé par le propriétaire', fcfa(s.caisse.versements)],
      ['Remis au propriétaire (décharges)', `${fcfa(s.caisse.decharges.remis)} (${s.caisse.decharges.nombre})`],
    ],
    columnStyles: { 0: { textColor: ENCRE, fontStyle: 'bold' } },
  })

  // Chronologie depuis le premier jour d'activité (indépendante de la période)
  const ch = s.caisse.chronologie
  if (ch.lignes.length) {
    const deux = s.activite === 'tout' && !!s.activites
    yc += 3
    sousTitre(`Chronologie de la caisse du ${formatDateFr(ch.debut)} au ${formatDateFr(ch.fin)}`, 40)
    tableau({
      head: [['Date', ...(deux ? ['Caisse'] : []), 'Versé (propriétaire)', 'Compté', 'Emporté', 'Laissé', 'Emporté par']],
      body: ch.lignes.map((l) => [
        formatDateFr(l.date),
        ...(deux ? [l.libelle] : []),
        l.verse ? fcfa(l.verse) : '-',
        l.compte === null ? '-' : fcfa(l.compte),
        l.emporte === null ? '-' : fcfa(l.emporte),
        l.laisse === null ? (l.compte === null ? '-' : 'Non noté') : fcfa(l.laisse),
        l.emportePar || '-',
      ]),
      foot: [['Total', ...(deux ? [''] : []), fcfa(ch.verse), '', fcfa(ch.emporte), '', '']],
      columnStyles: { 0: { textColor: ENCRE, fontStyle: 'bold' } },
    })
  }

  // ---------- 7. Dépenses et résultat ----------
  if (s.depenses.visible) {
    section(7, 'Dépenses et résultat', `Résultat ${signe(s.depenses.resultat)}`, 60)
    const postes = regrouperParts(s.depenses.parArticle.map((a) => ({ libelle: a.article, valeur: a.montant })))
    graphique(40, (y) => camembert(doc, M, y, 38, postes, { anneau: true, centre: { valeur: court(s.depenses.total), libelle: 'FCFA' }, largeurLegende: 100 }))
    tableau({
      head: [['Poste', 'Achats', 'Part', 'Montant']],
      body: s.depenses.parArticle.map((a) => [a.article, String(a.achats), pct(a.montant / (s.depenses.total || 1)), fcfa(a.montant)]),
      foot: [
        ['Total des dépenses payées', String(s.depenses.nombre), '', fcfa(s.depenses.total)],
        ['Ventes de la période', '', '', fcfa(s.ventes.total)],
        ['Résultat (ventes - dépenses)', '', s.depenses.resultat >= 0 && s.depenses.marge != null ? pct(s.depenses.marge) : '', signe(s.depenses.resultat)],
      ],
      columnStyles: { 0: { textColor: ENCRE, fontStyle: 'bold' } },
    })
  }

  // ---------- 8. Boulangerie et Pâtisserie ----------
  if (s.activites) {
    section(8, 'Boulangerie et Pâtisserie', 'Part de chaque activité', 50)
    graphique(40, (y) => camembert(doc, M, y, 38, s.activites.map((a) => ({ libelle: a.libelle, valeur: a.ventes, couleur: ACTIVITE[a.id] })), { anneau: true, largeurLegende: 80 }))
  }

  piedDePage(doc, nom, `Statistiques ${libellePeriode(s.debut, s.fin)}`)
  return doc
}

export function telechargerPDFStatistiques(s, parametres) {
  construirePDFStatistiques(s, parametres).save(nomFichierStatistiques(s))
}
