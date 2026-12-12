import { useLayoutEffect, useRef, useState } from 'react'
import { formatFCFA } from '../lib/format'
import { COULEURS, COULEURS_ACTIVITE, GRIS_AUTRES, formatCourt } from '../lib/graphiques'

// Graphiques en SVG (sans bibliothèque) : barres + courbe, camembert / anneau,
// barres horizontales classées, barres d'écart (positif / négatif).
// Couleurs des parts : ordre fixe, palette vérifiée (daltonisme) ; valeurs toujours écrites
// dans la légende ou au survol, et un tableau caché pour les lecteurs d'écran.

const pct = (x) => `${Math.round(x * 100)} %`


function maxArrondi(v) {
  if (v <= 0) return 1
  const p = 10 ** Math.floor(Math.log10(v))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p
}

function useLargeur() {
  const ref = useRef(null)
  const [l, setL] = useState(640)
  useLayoutEffect(() => {
    if (!ref.current) return
    const o = new ResizeObserver(([e]) => setL(Math.max(240, Math.round(e.contentRect.width))))
    o.observe(ref.current)
    return () => o.disconnect()
  }, [])
  return [ref, l]
}

// Courbe lisse qui passe par chaque point sans dépasser (monotone, Fritsch-Carlson)
function cheminLisse(pts) {
  if (pts.length < 2) return ''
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
    if (s > 9) {
      const t = 3 / Math.sqrt(s)
      m[i] = t * a * d[i]
      m[i + 1] = t * b * d[i]
    }
  }
  let p = `M${pts[0].x},${pts[0].y}`
  for (let i = 0; i < n - 1; i++) {
    const h = (pts[i + 1].x - pts[i].x) / 3
    p += ` C${pts[i].x + h},${pts[i].y + m[i] * h} ${pts[i + 1].x - h},${pts[i + 1].y - m[i + 1] * h} ${pts[i + 1].x},${pts[i + 1].y}`
  }
  return p
}

function Infobulle({ x, y, largeur, children }) {
  const gauche = x > largeur * 0.62
  return (
    <div className="graphe-infobulle" style={{ left: x, top: y, transform: `translate(${gauche ? 'calc(-100% - 12px)' : '12px'}, -50%)` }} role="status">
      {children}
    </div>
  )
}

function TableCachee({ titre, colonnes, lignes }) {
  return (
    <div className="visuellement-cache">{/* le bloc masque le tableau : un tableau seul élargirait la page sur téléphone */}
    <table>
      <caption>{titre}</caption>
      <thead><tr>{colonnes.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
      <tbody>{lignes.map((l, i) => <tr key={i}>{l.map((v, j) => (j === 0 ? <th key={j} scope="row">{v}</th> : <td key={j}>{v}</td>))}</tr>)}</tbody>
    </table>
    </div>
  )
}

// Légende des activités : [{ id, libelle }]
export function LegendeActivites({ parts }) {
  return (
    <div className="legende-activites graphe-legende">
      {parts.map((a) => <span key={a.id}><span className={`point-activite point-${a.id}`} aria-hidden="true" />{a.libelle}</span>)}
    </div>
  )
}

// ---------- Barres verticales + courbe qui relie le sommet des barres ----------
// points : [{ cle, libelle (axe), titre (infobulle), valeur, lignes?: [texte], parts?: [{ id, libelle, valeur }] }]
// parts (vue « Tout ») : barre empilée, une couleur par activité ; leur somme = valeur
// moyenne : trace une ligne pointillée « moyenne » ; pic : met en avant la plus haute barre
export function BarresCourbe({ titre, points, format = formatFCFA, hauteur = 260, moyenne = null, courbe = true, pic = true, unite = '' }) {
  const [ref, largeur] = useLargeur()
  const [survol, setSurvol] = useState(null)
  const G = 46
  const D = 10
  const H = 34
  const B = 28
  const zoneL = largeur - G - D
  const zoneH = hauteur - H - B
  const maxV = maxArrondi(Math.max(0, ...points.map((p) => p.valeur ?? 0), moyenne || 0))
  const bande = zoneL / Math.max(1, points.length)
  const ep = Math.max(4, Math.min(24, bande * 0.56))
  const y = (v) => H + zoneH - (Math.max(0, v) / maxV) * zoneH
  const cx = (i) => G + bande * i + bande / 2
  const sommets = points.map((p, i) => ({ x: cx(i), y: y(p.valeur ?? 0) }))
  // Courbe : morceaux de jours consécutifs avec une valeur (null = pas de donnée)
  const morceaux = []
  points.forEach((p, i) => {
    if (p.valeur == null) { morceaux.push([]); return }
    if (!morceaux.length) morceaux.push([])
    morceaux[morceaux.length - 1].push(sommets[i])
  })
  const iPic = points.reduce((m, p, i) => ((p.valeur ?? -Infinity) > (points[m]?.valeur ?? -Infinity) ? i : m), 0)
  const pas = Math.ceil(points.length / Math.max(1, Math.floor(zoneL / 46)))
  const graduations = [0, 0.25, 0.5, 0.75, 1].map((t) => t * maxV)
  const fmt = (v) => `${format(v)}${unite}`
  // Activités présentes sur la période (« Commune » n'apparaît que s'il y en a)
  const premieres = points.find((p) => p.parts)?.parts
  const activites = premieres?.filter((a, k) => a.id !== 'commune' || points.some((p) => p.parts?.[k].valeur > 0))
  const partsDe = (p) => p.parts?.filter((a) => activites.some((x) => x.id === a.id)) || []

  return (
    <div className="graphe" ref={ref}>
      {activites && <LegendeActivites parts={activites} />}
      <div className="graphe-zone">
      <svg width={largeur} height={hauteur} role="img" aria-label={titre} onMouseLeave={() => setSurvol(null)}>
        {graduations.map((v) => (
          <g key={v}>
            <line x1={G} x2={largeur - D} y1={y(v)} y2={y(v)} className={v === 0 ? 'graphe-base' : 'graphe-grille'} />
            <text x={G - 8} y={y(v)} className="graphe-axe" textAnchor="end" dominantBaseline="middle">{formatCourt(v)}</text>
          </g>
        ))}
        {survol !== null && <rect x={G + bande * survol} y={H} width={bande} height={zoneH} className="graphe-survol" />}
        {points.map((p, i) => {
          if (p.valeur == null) return null
          const h = Math.max(0, y(0) - y(p.valeur))
          const r = Math.min(4, h, ep / 2)
          const x0 = cx(i) - ep / 2
          const y0 = y(p.valeur)
          if (p.parts && h > 0) {
            // Parts empilées du bas vers le haut ; 2 px de blanc entre deux parts
            const positives = p.parts.filter((a) => a.valeur > 0)
            const somme = positives.reduce((t, a) => t + a.valeur, 0)
            const haut = (k) => y(0) - (h * positives.slice(0, k).reduce((t, a) => t + a.valeur, 0)) / somme
            return (
              <g key={p.cle} className={`graphe-pile${survol === i ? ' actif' : ''}`}>
                {positives.map((a, k) => {
                  const bas = haut(k) - (k > 0 ? 2 : 0)
                  const som = Math.min(haut(k + 1), bas - 1)
                  const rk = k === positives.length - 1 ? Math.min(r, bas - som) : 0
                  return <path key={a.id} fill={COULEURS_ACTIVITE[a.id]} d={`M${x0},${bas} V${som + rk} Q${x0},${som} ${x0 + rk},${som} H${x0 + ep - rk} Q${x0 + ep},${som} ${x0 + ep},${som + rk} V${bas} Z`} />
                })}
              </g>
            )
          }
          return h > 0 ? (
            <path key={p.cle}
              d={`M${x0},${y(0)} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} H${x0 + ep - r} Q${x0 + ep},${y0} ${x0 + ep},${y0 + r} V${y(0)} Z`}
              className={`graphe-barre${survol === i ? ' actif' : ''}${pic && i === iPic && p.valeur > 0 ? ' pic' : ''}`} />
          ) : null
        })}
        {moyenne > 0 && (
          <g>
            <line x1={G} x2={largeur - D} y1={y(moyenne)} y2={y(moyenne)} className="graphe-moyenne" />
            <text x={largeur - D} y={y(moyenne) - 6} textAnchor="end" className="graphe-moyenne-texte">Moyenne {formatCourt(moyenne)}</text>
          </g>
        )}
        {courbe && morceaux.filter((m) => m.length > 1).map((m, k) => <path key={k} d={cheminLisse(m)} className="graphe-courbe" />)}
        {courbe && sommets.map((s, i) => points[i].valeur != null && (points[i].valeur > 0 || survol === i) && (
          <circle key={i} cx={s.x} cy={s.y} r={survol === i || (pic && i === iPic) ? 5 : 3.5} className={`graphe-point${pic && i === iPic ? ' pic' : ''}`} />
        ))}
        {pic && points[iPic]?.valeur > 0 && survol === null && (
          <g className="graphe-pic">
            <text x={Math.min(Math.max(sommets[iPic].x, G + 40), largeur - D - 40)} y={sommets[iPic].y - 13} textAnchor="middle">
              Pic · {formatCourt(points[iPic].valeur)}
            </text>
          </g>
        )}
        {points.map((p, i) => i % pas === 0 && (
          <text key={p.cle} x={cx(i)} y={hauteur - 9} textAnchor="middle" className={`graphe-axe${survol === i ? ' actif' : ''}`}>{p.libelle}</text>
        ))}
        {points.map((p, i) => (
          <rect key={p.cle} x={G + bande * i} y={H} width={bande} height={zoneH + B} fill="transparent"
            onMouseEnter={() => setSurvol(i)} onFocus={() => setSurvol(i)} onBlur={() => setSurvol(null)} tabIndex={0}
            aria-label={`${p.titre || p.libelle} : ${p.valeur == null ? 'pas de donnée' : fmt(p.valeur)}`} />
        ))}
      </svg>
      {survol !== null && (
        <Infobulle x={cx(survol)} y={Math.max(40, sommets[survol].y)} largeur={largeur}>
          <span>{points[survol].titre || points[survol].libelle}</span>
          <strong>{points[survol].valeur == null ? 'Pas de donnée' : fmt(points[survol].valeur)}</strong>
          {points[survol].valeur != null && partsDe(points[survol]).map((a) => (
            <span key={a.id}><span className={`point-activite point-${a.id}`} aria-hidden="true" />{a.libelle} : {fmt(a.valeur)}</span>
          ))}
          {points[survol].lignes?.map((l) => <span key={l}>{l}</span>)}
        </Infobulle>
      )}
      </div>
      <TableCachee titre={titre} colonnes={['', 'Valeur', ...(activites || []).map((a) => a.libelle)]}
        lignes={points.map((p) => [p.titre || p.libelle, p.valeur == null ? '-' : fmt(p.valeur), ...(activites || []).map((a) => (p.valeur == null || !p.parts ? '-' : fmt(p.parts.find((x) => x.id === a.id).valeur)))])} />
    </div>
  )
}

// ---------- Camembert (anneau = true : diagramme circulaire évidé, total au centre) ----------
// parts : [{ libelle, valeur, couleur? }] (6 au plus, voir regrouperParts)
export function Camembert({ titre, parts: toutes, format = formatFCFA, anneau = false, centre = null, taille = 190 }) {
  const [survol, setSurvol] = useState(null)
  const parts = toutes.filter((p) => p.valeur > 0)
  const total = parts.reduce((s, p) => s + Math.max(0, p.valeur), 0)
  const R = taille / 2 - 4
  const r = anneau ? R * 0.6 : 0
  const c = taille / 2
  const angles = parts.map((p) => (total ? (Math.max(0, p.valeur) / total) * Math.PI * 2 : 0))
  const arcs = parts.map((p, i) => {
    const debut = -Math.PI / 2 + angles.slice(0, i).reduce((t, a) => t + a, 0)
    return { ...p, i, debut, fin: debut + angles[i], couleur: p.couleur || (p.autres ? GRIS_AUTRES : COULEURS[i % COULEURS.length]) }
  })
  const point = (rad, a) => [c + rad * Math.cos(a), c + rad * Math.sin(a)]
  function chemin({ debut, fin }) {
    if (fin - debut >= Math.PI * 2 - 1e-6) {
      return anneau
        ? `M${c - R},${c} A${R},${R} 0 1 1 ${c + R},${c} A${R},${R} 0 1 1 ${c - R},${c} M${c - r},${c} A${r},${r} 0 1 0 ${c + r},${c} A${r},${r} 0 1 0 ${c - r},${c} Z`
        : `M${c - R},${c} A${R},${R} 0 1 1 ${c + R},${c} A${R},${R} 0 1 1 ${c - R},${c} Z`
    }
    const grand = fin - debut > Math.PI ? 1 : 0
    const [x1, y1] = point(R, debut)
    const [x2, y2] = point(R, fin)
    if (!anneau) return `M${c},${c} L${x1},${y1} A${R},${R} 0 ${grand} 1 ${x2},${y2} Z`
    const [x3, y3] = point(r, fin)
    const [x4, y4] = point(r, debut)
    return `M${x1},${y1} A${R},${R} 0 ${grand} 1 ${x2},${y2} L${x3},${y3} A${r},${r} 0 ${grand} 0 ${x4},${y4} Z`
  }
  const actif = survol !== null ? arcs[survol] : null

  if (!total) return <p className="graphe-vide">Aucune donnée sur la période.</p>
  return (
    <div className="camembert">
      <div className="camembert-figure" style={{ width: taille, height: taille }}>
        <svg width={taille} height={taille} role="img" aria-label={titre} onMouseLeave={() => setSurvol(null)}>
          {arcs.filter((a) => a.valeur > 0).map((a) => {
            const milieu = (a.debut + a.fin) / 2
            const dec = survol === a.i ? 5 : 0
            return (
              <path key={a.i} d={chemin(a)} fill={a.couleur} className={`camembert-part${survol !== null && survol !== a.i ? ' estompe' : ''}`}
                transform={`translate(${dec * Math.cos(milieu)},${dec * Math.sin(milieu)})`}
                onMouseEnter={() => setSurvol(a.i)} tabIndex={0} onFocus={() => setSurvol(a.i)} onBlur={() => setSurvol(null)}
                aria-label={`${a.libelle} : ${format(a.valeur)} (${pct(a.valeur / total)})`} />
            )
          })}
        </svg>
        {anneau && (
          <div className="camembert-centre">
            {actif ? (
              <>
                <strong>{pct(actif.valeur / total)}</strong>
                <span>{actif.libelle}</span>
              </>
            ) : (
              <>
                <strong>{centre?.valeur ?? formatCourt(total)}</strong>
                <span>{centre?.libelle ?? 'Total'}</span>
              </>
            )}
          </div>
        )}
      </div>
      <ul className="camembert-legende">
        {arcs.map((a) => (
          <li key={a.i} className={survol === a.i ? 'actif' : ''} onMouseEnter={() => setSurvol(a.i)} onMouseLeave={() => setSurvol(null)}>
            <span className="pastille" style={{ background: a.couleur }} aria-hidden="true" />
            <span className="legende-libelle">{a.libelle}</span>
            <span className="legende-valeur">{format(a.valeur)}</span>
            <span className="legende-pct">{pct(a.valeur / total)}</span>
          </li>
        ))}
      </ul>
      <TableCachee titre={titre} colonnes={['Part', 'Valeur', '%']} lignes={arcs.map((a) => [a.libelle, format(a.valeur), pct(a.valeur / total)])} />
    </div>
  )
}

// ---------- Barres horizontales classées (une couleur) ----------
// lignes : [{ libelle, valeur, detail?, ton?, couleur? }] ; max : valeur de la barre pleine (sinon la plus grande)
export function BarresHorizontales({ titre, lignes, format = formatFCFA, max = null, couleur = null }) {
  const m = max ?? Math.max(1, ...lignes.map((l) => l.valeur))
  if (!lignes.length) return <p className="graphe-vide">Aucune donnée sur la période.</p>
  return (
    <div className="barres-h" role="list" aria-label={titre}>
      {lignes.map((l, i) => (
        <div key={`${l.libelle}-${i}`} className="barres-h-ligne" role="listitem">
          <div className="barres-h-entete">
            <span className="barres-h-libelle">{l.libelle}</span>
            <span className="barres-h-valeur">{format(l.valeur)}</span>
          </div>
          <div className="barres-h-piste">
            <div className={`barres-h-barre${l.ton ? ` ton-${l.ton}` : ''}`} style={{ width: `${Math.max(0, Math.min(1, l.valeur / m)) * 100}%`, background: l.couleur || couleur || undefined }} />
          </div>
          {l.detail && <span className="barres-h-detail">{l.detail}</span>}
        </div>
      ))}
    </div>
  )
}

// ---------- Écart de caisse par jour : barres au-dessus (surplus) ou en dessous (manque) de zéro ----------
// points : [{ cle, libelle, titre, valeur | null (non compté) }]
export function BarresEcart({ titre, points, hauteur = 220 }) {
  const [ref, largeur] = useLargeur()
  const [survol, setSurvol] = useState(null)
  const G = 46
  const D = 10
  const H = 14
  const B = 28
  const zoneL = largeur - G - D
  const zoneH = hauteur - H - B
  const maxV = maxArrondi(Math.max(1, ...points.map((p) => Math.abs(p.valeur ?? 0))))
  const y = (v) => H + zoneH / 2 - (v / maxV) * (zoneH / 2)
  const bande = zoneL / Math.max(1, points.length)
  const ep = Math.max(4, Math.min(24, bande * 0.56))
  const cx = (i) => G + bande * i + bande / 2
  const pas = Math.ceil(points.length / Math.max(1, Math.floor(zoneL / 46)))
  return (
    <div className="graphe" ref={ref}>
      <svg width={largeur} height={hauteur} role="img" aria-label={titre} onMouseLeave={() => setSurvol(null)}>
        {[-maxV, -maxV / 2, 0, maxV / 2, maxV].map((v) => (
          <g key={v}>
            <line x1={G} x2={largeur - D} y1={y(v)} y2={y(v)} className={v === 0 ? 'graphe-base' : 'graphe-grille'} />
            <text x={G - 8} y={y(v)} className="graphe-axe" textAnchor="end" dominantBaseline="middle">{v > 0 ? '+' : ''}{formatCourt(v)}</text>
          </g>
        ))}
        {survol !== null && <rect x={G + bande * survol} y={H} width={bande} height={zoneH} className="graphe-survol" />}
        {points.map((p, i) => {
          if (p.valeur === null) return <line key={p.cle} x1={cx(i) - 4} x2={cx(i) + 4} y1={y(0)} y2={y(0)} className="graphe-non-compte" />
          if (p.valeur === 0) return <circle key={p.cle} cx={cx(i)} cy={y(0)} r={3.5} className="graphe-juste" />
          const haut = p.valeur > 0
          const h = Math.abs(y(p.valeur) - y(0))
          const r = Math.min(4, h, ep / 2)
          const x0 = cx(i) - ep / 2
          const y0 = y(p.valeur)
          const d = haut
            ? `M${x0},${y(0)} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} H${x0 + ep - r} Q${x0 + ep},${y0} ${x0 + ep},${y0 + r} V${y(0)} Z`
            : `M${x0},${y(0)} V${y0 - r} Q${x0},${y0} ${x0 + r},${y0} H${x0 + ep - r} Q${x0 + ep},${y0} ${x0 + ep},${y0 - r} V${y(0)} Z`
          return <path key={p.cle} d={d} className={`graphe-ecart ${haut ? 'plus' : 'moins'}${survol === i ? ' actif' : ''}`} />
        })}
        {points.map((p, i) => (i % pas === 0) && (
          <text key={p.cle} x={cx(i)} y={hauteur - 9} textAnchor="middle" className="graphe-axe">{p.libelle}</text>
        ))}
        {points.map((p, i) => (
          <rect key={p.cle} x={G + bande * i} y={H} width={bande} height={zoneH + B} fill="transparent" tabIndex={0}
            onMouseEnter={() => setSurvol(i)} onFocus={() => setSurvol(i)} onBlur={() => setSurvol(null)}
            aria-label={`${p.titre} : ${p.valeur === null ? 'caisse non comptée' : formatFCFA(p.valeur)}`} />
        ))}
      </svg>
      {survol !== null && (
        <Infobulle x={cx(survol)} y={points[survol].valeur === null ? y(0) : y(points[survol].valeur)} largeur={largeur}>
          <span>{points[survol].titre}</span>
          <strong>{points[survol].valeur === null ? 'Caisse non comptée' : `${points[survol].valeur > 0 ? '+' : ''}${formatFCFA(points[survol].valeur)}`}</strong>
          {points[survol].valeur !== null && <span>{points[survol].valeur === 0 ? 'Caisse juste' : points[survol].valeur > 0 ? 'Plus d’argent que prévu' : 'Il manque de l’argent'}</span>}
        </Infobulle>
      )}
      <TableCachee titre={titre} colonnes={['Jour', 'Différence']} lignes={points.map((p) => [p.titre, p.valeur === null ? 'Non comptée' : formatFCFA(p.valeur)])} />
    </div>
  )
}

// ---------- Jauge circulaire (un pourcentage, ex. écoulement) ----------
export function Jauge({ valeur, libelle, taille = 92 }) {
  const r = taille / 2 - 7
  const l = 2 * Math.PI * r
  const v = Math.max(0, Math.min(1, valeur ?? 0))
  return (
    <div className="jauge-ronde" style={{ width: taille, height: taille }} role="img" aria-label={`${libelle} : ${valeur == null ? 'non calculé' : pct(v)}`}>
      <svg width={taille} height={taille}>
        <circle cx={taille / 2} cy={taille / 2} r={r} className="jauge-piste" />
        <circle cx={taille / 2} cy={taille / 2} r={r} className="jauge-valeur" strokeDasharray={`${v * l} ${l}`} transform={`rotate(-90 ${taille / 2} ${taille / 2})`} />
      </svg>
      <strong>{valeur == null ? '—' : pct(v)}</strong>
    </div>
  )
}
