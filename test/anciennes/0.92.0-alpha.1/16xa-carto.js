/* ============ CARTE DU CADASTRE ET AIRES DES AOC (0.55.0-alpha.1) ============
   Local par défaut : contours, référence et surface cadastrales des parcelles de l'exploitation dans la base ; données publiques
   d'une commune (parcelles du cadastre Etalab, aires parcellaires des AOC viticoles) gardées sur cet appareil (IndexedDB
   « oenotrack-carto », jamais dans la base ni la synchronisation). Rien ne part sans geste : « Télécharger / mettre à jour » une
   commune (après confirmation) n'envoie que le code de la commune (cadastre) ou son emprise (aires AOC) ; mise à jour proposée
   au bout de CARTO_MAJ_JOURS jours ou quand un millésime plus récent du cadastre est connu. Fond de carte IGN (plan, photographie
   aérienne) : seulement s'il est activé par un administrateur (settings.carto.fondIgn, gardeDroits).
   Sources (Licence Ouverte 2.0) : cadastre DGFiP / Etalab ; aires AOC INAO / IGN (indicatives : la délimitation qui fait foi est
   celle de l'INAO — appellation toujours proposée « à vérifier », jamais imposée) ; fond © IGN.
   0.57.0-alpha.1 : fond de carte choisi sur la carte de Vignoble › Parcelles (droit d'écriture sur les paramètres) ; une parcelle culturale
   sur plusieurs parcelles cadastrales (cadastreRefs) ; à la création d'une parcelle, cadastre de la commune du cru proposé au téléchargement
   et parcelles cadastrales détectées (références saisies, aire AOC de l'appellation choisie) pour validation. */
const CARTO_MAJ_JOURS = 180;
const CAD_S3 = 'https://cadastre.s3.rbx.io.cloud.ovh.net/';
const CARTO_WFS = 'https://data.geopf.fr/wfs/ows';
const CARTO_WMTS = 'https://data.geopf.fr/wmts';
const CARTO_SOURCES = {
  cadastre: { label: 'Cadastre : DGFiP / Etalab', licence: 'Licence Ouverte 2.0', url: 'https://cadastre.data.gouv.fr' },
  aoc: { label: 'Aires des AOC viticoles : INAO / IGN', licence: 'Licence Ouverte 2.0', url: 'https://www.inao.gouv.fr', note: 'Indicatives : la délimitation qui fait foi est celle de l’INAO.' },
  fond: { label: '© IGN — Géoplateforme', licence: 'Licence Ouverte 2.0', url: 'https://geoservices.ign.fr' },
};
const CARTO_FONDS = [{ id: 'plan', label: 'Plan IGN', couche: 'GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', format: 'image/png' }, { id: 'ortho', label: 'Photographie aérienne', couche: 'ORTHOIMAGERY.ORTHOPHOTOS', format: 'image/jpeg' }];

/* ---------- codes et adresses ---------- */
const cadInseeValide = (c) => /^(\d{5}|2[AB]\d{3})$/i.test(String(c || '').trim());
const cadDep = (c) => { const s = String(c || '').trim().toUpperCase(); return s.startsWith('97') ? s.slice(0, 3) : s.slice(0, 2); };
const cadDepValide = (d) => /^(\d{2}|2[AB]|97\d)$/i.test(String(d || '').trim());
const cadListeUrl = () => `${CAD_S3}?list-type=2&prefix=etalab-cadastre/&delimiter=/`;
// millésime le plus récent du cadastre Etalab (liste des dossiers datés du stockage)
function cadMillesimeDernier(xml) { const L = (String(xml || '').match(/etalab-cadastre\/(\d{4}-\d{2}-\d{2})\//g) || []).map((x) => x.slice(16, 26)).filter(isoOK).sort(); return L.length ? L[L.length - 1] : ''; }
const cadUrlParcelles = (mill, code) => `${CAD_S3}etalab-cadastre/${mill}/geojson/communes/${cadDep(code)}/${String(code).toUpperCase()}/cadastre-${String(code).toUpperCase()}-parcelles.json.gz`;
const cadUrlCommunesDep = (mill, dep) => `${CAD_S3}etalab-cadastre/${mill}/geojson/departements/${String(dep).toUpperCase()}/cadastre-${String(dep).toUpperCase()}-communes.json.gz`;
// aires AOC sur l'emprise d'une commune (bbox [ouest, sud, est, nord]) : WFS public de la Géoplateforme, réponse en longitude / latitude
const cadUrlAires = (bbox, debut) => `${CARTO_WFS}?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=AOC-VITICOLES:aire_parcellaire&OUTPUTFORMAT=application/json&SRSNAME=urn:ogc:def:crs:EPSG::4326&BBOX=${bbox[1]},${bbox[0]},${bbox[3]},${bbox[2]},urn:ogc:def:crs:EPSG::4326&COUNT=2000&STARTINDEX=${debut || 0}`;
const cartoTuileUrl = (fond) => { const f = CARTO_FONDS.find((x) => x.id === fond) || CARTO_FONDS[0]; return `${CARTO_WMTS}?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${f.couche}&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=${encodeURIComponent(f.format)}`; };

/* ---------- géométrie (GeoJSON en longitude / latitude) ---------- */
function cadArrondir(g, d) { const k = Math.pow(10, d || 7); const r = (c) => (typeof c[0] === 'number' ? [Math.round(c[0] * k) / k, Math.round(c[1] * k) / k] : c.map(r)); return g && g.coordinates ? { type: g.type, coordinates: r(g.coordinates) } : null; }
const cadPolys = (g) => (!g || !Array.isArray(g.coordinates) ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates.filter(Array.isArray) : []); // 0.58.0-alpha.2 : contour sans coordonnées ignoré
function cadBbox(g) { let o = Infinity, s = Infinity, e = -Infinity, n = -Infinity; cadPolys(g).forEach((p) => p.forEach((r) => r.forEach(([x, y]) => { if (x < o) o = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }))); return o === Infinity ? null : [o, s, e, n]; }
const cadBboxUnion = (L) => (L || []).filter(Boolean).reduce((a, b) => (a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : b.slice()), null);
const cadDansAnneau = (pt, r) => { let dedans = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i]; const [xj, yj] = r[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) dedans = !dedans; } return dedans; };
const cadPointDans = (pt, g) => cadPolys(g).some((p) => p.length && cadDansAnneau(pt, p[0]) && !p.slice(1).some((h) => cadDansAnneau(pt, h)));
// point représentatif : centre de gravité du plus grand anneau extérieur, sinon un point intérieur trouvé sur la ligne médiane
function cadCentre(g) {
  const P = cadPolys(g); if (!P.length) return null; const aire = (r) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return a / 2; };
  const poly = P.slice().sort((a, b) => Math.abs(aire(b[0])) - Math.abs(aire(a[0])))[0]; const r = poly[0]; const A = aire(r); let cx = 0; let cy = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const f = r[j][0] * r[i][1] - r[i][0] * r[j][1]; cx += (r[j][0] + r[i][0]) * f; cy += (r[j][1] + r[i][1]) * f; }
  const c = A ? [cx / (6 * A), cy / (6 * A)] : r[0]; if (cadPointDans(c, g)) return c;
  const b = cadBbox({ type: 'Polygon', coordinates: poly }); const y = (b[1] + b[3]) / 2; const X = []; poly.forEach((q) => { for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [xi, yi] = q[i]; const [xj, yj] = q[j]; if ((yi > y) !== (yj > y)) X.push(((xj - xi) * (y - yi)) / (yj - yi) + xi); } });
  X.sort((a, b2) => a - b2); return X.length >= 2 ? [(X[0] + X[1]) / 2, y] : c;
}

/* ---------- lecture des fichiers publics ---------- */
// communes d'un département (Etalab) : [{ code, nom, bbox }]
function cadCommunesLire(gj) {
  const F = (gj && Array.isArray(gj.features)) ? gj.features : null; if (!F) return fail('Fichier des communes illisible (GeoJSON attendu).');
  return okr({ communes: F.map((f) => { const p = f.properties || {}; const code = String(p.id || f.id || '').toUpperCase(); return cadInseeValide(code) ? { code, nom: String(p.nom || code), bbox: cadBbox(f.geometry) } : null; }).filter(Boolean).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')) });
}
// parcelles d'une commune (Etalab) : [{ idu, commune, prefixe, section, numero, contenance (m²), geo, bbox }]
function cadParcellesLire(gj, code) {
  const F = (gj && Array.isArray(gj.features)) ? gj.features : null; if (!F) return fail('Fichier du cadastre illisible (GeoJSON attendu).');
  const L = F.map((f) => { const p = f.properties || {}; const geo = cadArrondir(f.geometry, 7); if (!geo || !cadPolys(geo).length || !p.section || !p.numero) return null;
    return { idu: String(p.id || f.id || ''), commune: String(p.commune || code || '').toUpperCase(), prefixe: String(p.prefixe || '000'), section: String(p.section).toUpperCase(), numero: String(p.numero), contenance: hasNum(p.contenance) ? num(p.contenance) : null, geo, bbox: cadBbox(geo) }; }).filter(Boolean);
  if (code && L.some((x) => x.commune !== String(code).toUpperCase())) return fail(`Ce fichier ne correspond pas à la commune ${code}.`);
  return okr({ parcelles: L, bbox: cadBboxUnion(L.map((x) => x.bbox)) });
}
// aires parcellaires des AOC (WFS) : [{ denoms, geo }] — « denom » liste les appellations séparées par des virgules
function cadAiresLire(gj) {
  const F = (gj && Array.isArray(gj.features)) ? gj.features : null; if (!F) return fail('Réponse des aires AOC illisible (GeoJSON attendu).');
  return okr({ aires: F.map((f) => { const d = String((f.properties || {}).denom || '').split(',').map((x) => x.trim()).filter(Boolean); const geo = cadArrondir(f.geometry, 6); return d.length && geo ? { denoms: d, geo, bbox: cadBbox(geo) } : null; }).filter(Boolean), total: hasNum(gj.numberMatched) ? num(gj.numberMatched) : F.length });
}
const cadAiresAuPoint = (aires, pt) => (pt ? uniq((aires || []).filter((a) => (!a.bbox || (pt[0] >= a.bbox[0] && pt[0] <= a.bbox[2] && pt[1] >= a.bbox[1] && pt[1] <= a.bbox[3])) && cadPointDans(pt, a.geo)).flatMap((a) => a.denoms)).sort((a, b) => a.localeCompare(b, 'fr')) : []);
const cadRefTexte = (f) => (f ? `${f.prefixe && f.prefixe !== '000' ? `${f.prefixe} ` : ''}${f.section} ${String(f.numero).padStart(4, '0')}` : '');
const cadSurfaceAres = (f) => (f && hasNum(f.contenance) ? Math.round(num(f.contenance)) / 100 : null);

/* ---------- appellations proposées d'après les aires ---------- */
// pour chaque nom d'aire : appellation de la liste de l'exploitation, sinon du référentiel (à ajouter)
function cadAppellationsPour(db, denoms) {
  const pv = ((db.settings || {}).profilViticole || {}); const L = ((db.lists && db.lists.appellations) || []).filter((a) => a && !a.masque);
  return uniq(denoms || []).map((d) => { const k = typeof appNomCle === 'function' ? appNomCle(d) : norm(d);
    const a = L.find((x) => appNomCle(x.label) === k || (x.ref && typeof appRefDef === 'function' && (appRefDef(x.ref.id) || {}).nom && appNomCle(appRefDef(x.ref.id).nom) === k));
    const r = !a && typeof appRefParNom === 'function' ? appRefParNom(d, pv.region) : null; return { denom: d, appId: a ? a.id : '', refId: r ? r.id : '' }; });
}

/* ---------- réglages communs ---------- */
function cartoReglage(db) { const c = ((db && db.settings) || {}).carto || {}; return { fondIgn: c.fondIgn === true, fond: CARTO_FONDS.some((x) => x.id === c.fond) ? c.fond : 'ortho', communes: c.communes && typeof c.communes === 'object' ? c.communes : {}, par: c.par || '', le: c.le || '' }; }
// fond IGN : administrateurs seulement (gardeDroits, journal d'audit)
function cartoFondSet(db, on, uid, fond) { const c = { ...(db.settings.carto || {}) }; c.fondIgn = !!on; if (fond) { if (!CARTO_FONDS.some((x) => x.id === fond)) return fail('Fond de carte inconnu.'); c.fond = fond; } c.par = uid || ''; c.le = new Date().toISOString(); db.settings.carto = c; return okr(); }
// commune téléchargée sur un appareil : notée dans la base (nom, millésime, date) pour proposer la mise à jour partout
function cartoCommuneNoter(db, x, uid) {
  if (!cadInseeValide(x && x.code)) return fail('Code INSEE de la commune invalide (5 caractères, ex. 51230).');
  const c = { ...(db.settings.carto || {}) }; const L = { ...(c.communes || {}) }; const k = String(x.code).toUpperCase(); const o = L[k] || {};
  L[k] = { ...o, nom: String(x.nom || o.nom || k).slice(0, 80), ...(x.millesime ? { millesime: x.millesime } : {}), ...(x.aires ? { airesLe: x.aires } : {}), le: x.le || new Date().toISOString(), par: uid || '' };
  c.communes = L; db.settings.carto = c; return okr();
}
function cartoCommuneRetirer(db, code) { const c = { ...(db.settings.carto || {}) }; const L = { ...(c.communes || {}) }; delete L[String(code).toUpperCase()]; c.communes = L; db.settings.carto = c; return okr(); }
// mise à jour proposée : données de l'appareil absentes, trop anciennes (CARTO_MAJ_JOURS) ou millésime plus récent connu
function cartoMajProposee(local, aujourdhui, dernier) {
  if (!local || !local.millesime) return { proposee: true, raison: 'absente' };
  if (dernier && dernier > local.millesime) return { proposee: true, raison: 'millesime' };
  // 0.58.0-alpha.2 : aires des AOC non téléchargées (erreur de l'IGN, fichier importé) : téléchargement reproposé sans attendre 180 jours
  if (local.airesErreur || !Array.isArray(local.aires)) return { proposee: true, raison: 'aires' };
  const j = isoOK(String(local.le || '').slice(0, 10)) && isoOK(aujourdhui) ? Math.round((new Date(aujourdhui) - new Date(String(local.le).slice(0, 10))) / 86400000) : Infinity;
  return j > CARTO_MAJ_JOURS ? { proposee: true, raison: 'ancienne', jours: j } : { proposee: false, jours: j };
}

/* ---------- parcelles de l'exploitation ---------- */
// relier une parcelle à une parcelle cadastrale : référence structurée, contour, surface proposée (ares) ; le champ texte « cadastre »
// (versions antérieures) est rempli s'il est vide
// 0.57.0-alpha.1 : une parcelle culturale peut regrouper plusieurs parcelles cadastrales — p.cadastreRefs = [{ idu, commune, prefixe, section,
// numero, contenance, millesime, geo }] ; p.cadastreRef (la première) et p.geo (contour réuni en MultiPolygon) restent écrits pour les
// versions antérieures ; une parcelle d'avant (cadastreRef seule) se lit comme une liste d'un élément
// 0.58.0-alpha.2 (audit, lot B) : une version antérieure (0.55, 0.56) ne connaît que cadastreRef et geo — elle délie (cadastreRef retiré) ou
// relie à une autre parcelle cadastrale (cadastreRef changé) sans toucher la liste : la liste ne vaut que si sa première référence est
// cadastreRef ; sinon cadastreRef (et geo) font foi (parcellesCadastreRapprocher, à l'ouverture, garde l'ancienne liste dans cadastreRefsAvant)
function parcelleCadastreRefs(p) {
  if (!p) return []; const L = Array.isArray(p.cadastreRefs) ? p.cadastreRefs.filter((x) => x && x.idu) : [];
  const r0 = p.cadastreRef && p.cadastreRef.idu ? p.cadastreRef : null;
  if (L.length && r0 && L[0].idu === r0.idu) return L;
  return r0 ? [{ ...r0, ...(p.geo ? { geo: p.geo } : {}) }] : [];
}
// à l'ouverture (normalizeDb) : liste rapprochée de cadastreRef ; l'ancienne liste est gardée (cadastreRefsAvant : rien n'est perdu)
function parcellesCadastreRapprocher(db) {
  if (!Array.isArray(db.parcelles)) return 0; let n = 0;
  db.parcelles = db.parcelles.map((p) => {
    if (!p || typeof p !== 'object' || !Array.isArray(p.cadastreRefs)) return p; const L = p.cadastreRefs.filter((x) => x && x.idu); const r0 = p.cadastreRef && p.cadastreRef.idu ? p.cadastreRef : null;
    if (!L.length || (r0 && L[0].idu === r0.idu)) return p;
    n += 1; const { cadastreRefs: _c, ...q } = p; void _c; return { ...q, cadastreRefsAvant: p.cadastreRefs, ...(r0 ? { cadastreRefs: [{ ...r0, ...(p.geo ? { geo: p.geo } : {}) }] } : {}) };
  });
  return n;
}
const parcelleDuCadastre = (db, idu, sauf) => (db.parcelles || []).find((x) => x && x.id !== sauf && parcelleCadastreRefs(x).some((r) => r.idu === idu)) || null;
function parcelleCadastreEcrire(p, refs, o) {
  if (!refs.length) { p.cadastre = cadTexteFusion(p.cadastre, o && o.avant, []); delete p.cadastreRefs; delete p.cadastreRef; delete p.geo; delete p.aireAoc; return; }
  p.cadastreRefs = refs; const { geo: _g, ...r0 } = refs[0]; void _g; p.cadastreRef = r0;
  const polys = refs.flatMap((r) => cadPolys(r.geo)); p.geo = polys.length === 1 ? { type: 'Polygon', coordinates: polys[0] } : polys.length ? { type: 'MultiPolygon', coordinates: polys } : null; if (!p.geo) delete p.geo;
  // 0.58.0-alpha.1 : synchronisation complète — le texte « Référence cadastrale » est réécrit depuis les parcelles reliées ; les morceaux
  // du texte qui ne désignent pas une parcelle reliée (référence introuvable, note libre) sont gardés à la suite
  p.cadastre = cadTexteFusion(p.cadastre, o && o.avant, refs);
  if (o && o.surface) { const S = refs.map((r) => (hasNum(r.contenance) ? num(r.contenance) : null)); if (S.every((x) => x !== null)) p.surface = Math.round(sum(S, (x) => x)) / 100; }
}
const cadRefDe = (f, o) => ({ idu: f.idu, commune: f.commune, prefixe: f.prefixe, section: f.section, numero: f.numero, ...(hasNum(f.contenance) ? { contenance: num(f.contenance) } : {}), ...(o && o.millesime ? { millesime: o.millesime } : {}), geo: cadArrondir(f.geo, 7) });
// relier (remplace les parcelles cadastrales déjà reliées) : comportement d'avant 0.57
function parcelleCadastreLier(db, parcelleId, f, o) {
  const p = (db.parcelles || []).find((x) => x.id === parcelleId); if (!p) return fail('Parcelle introuvable.');
  if (!f || !f.geo || !f.section || !f.numero) return fail('Parcelle cadastrale invalide.');
  const deja = parcelleDuCadastre(db, f.idu, parcelleId); if (deja) return fail(`Cette parcelle cadastrale est déjà reliée à « ${deja.nom} ».`);
  parcelleCadastreEcrire(p, [cadRefDe(f, o)], { surface: o && o.surface, avant: parcelleCadastreRefs(p) }); return okr({ id: p.id });
}
// ajouter une parcelle cadastrale de plus (surface : somme des contenances si o.surface ; référence texte réécrite si o.texte)
function parcelleCadastreAjouter(db, parcelleId, f, o) {
  const p = (db.parcelles || []).find((x) => x.id === parcelleId); if (!p) return fail('Parcelle introuvable.');
  if (!f || !f.geo || !f.section || !f.numero) return fail('Parcelle cadastrale invalide.');
  const deja = parcelleDuCadastre(db, f.idu, parcelleId); if (deja) return fail(`La parcelle cadastrale ${cadRefTexte(f)} est déjà reliée à « ${deja.nom} ».`);
  const refs = parcelleCadastreRefs(p); if (refs.some((r) => r.idu === f.idu)) return okr({ id: p.id, deja: true }); if (refs.length >= 60) return fail('60 parcelles cadastrales au plus par parcelle.');
  parcelleCadastreEcrire(p, [...refs, cadRefDe(f, o)], { surface: o && o.surface, avant: refs }); return okr({ id: p.id });
}
function parcelleCadastreRetirer(db, parcelleId, idu, o) {
  const p = (db.parcelles || []).find((x) => x.id === parcelleId); if (!p) return fail('Parcelle introuvable.'); const refs = parcelleCadastreRefs(p);
  if (!refs.some((r) => r.idu === idu)) return fail('Parcelle cadastrale non reliée.');
  parcelleCadastreEcrire(p, refs.filter((r) => r.idu !== idu), { surface: o && o.surface, avant: refs }); return okr();
}
function parcelleCadastreDelier(db, parcelleId) { const p = (db.parcelles || []).find((x) => x.id === parcelleId); if (!p) return fail('Parcelle introuvable.'); p.cadastre = cadTexteFusion(p.cadastre, parcelleCadastreRefs(p), []); delete p.cadastreRefs; delete p.cadastreRef; delete p.geo; delete p.aireAoc; return okr(); }

/* ---------- 0.57.0-alpha.1 : détection des parcelles cadastrales à la création d'une parcelle ---------- */
// références saisies (« AB 12, AB 13 ; ZC 0004 », « 000 AB 12 », « AB12 ») → [{ prefixe, section, numero }]
// 0.58.0-alpha.2 : « AB 12 (Les Chétillons) », « Section AB n° 12 », « AB-12 », « AB 12 - 0,25 ha » ; « AB 12, 13, 14 » = AB 12, AB 13, AB 14
// (un numéro seul reprend la dernière section) ; la virgule d'un nombre décimal (0,25 ha) ne coupe pas la référence
const CAD_REF_RE = /^(?:SECTION\s*)?(?:(\d{3})\s+)?(\d?[A-Z]{1,2})\s*[-\s]?\s*(?:N[°O]\s*)?0*(\d{1,4})\b/;
const cadTexteMorceaux = (t) => String(t || '').split(/[;\n]+|(?<!\d),|,(?!\d)/).map((x) => x.trim()).filter(Boolean);
// [{ m (morceau du texte), r (référence ou null) }]
// 0.90.0-alpha.1 (audit, lot 5) : « AB12-AB13 » = deux références ; « AB 12 à 15 », « AB 12 au AB 15 » = une référence par numéro
// (même section, CAD_PLAGE_MAX au plus) ; ce qui suit une référence dans son morceau (« AB 12-15 », « AB 12 (vieilles vignes) ») est gardé
// dans « reste » : cadTexteFusion ne l'efface plus quand la référence est reliée
const CAD_PLAGE_MAX = 30;
const CAD_COUPE_RE = /\/|\bET\b|\s*[-–]\s*(?=(?:\d{3}\s+)?\d?[A-Z]{1,2}\s*[-\s]?\s*(?:N[°O]\s*)?\d)/i;
function cadRefsMorceaux(t) {
  let der = null;
  const lire = (m, d) => { const x = m.toUpperCase(); const k = x.match(CAD_REF_RE);
    if (k) { const s = { prefixe: k[1] || '', section: k[2].length === 1 ? `0${k[2]}` : k[2] }; return { r: { ...s, numero: k[3] }, d: s, reste: m.slice(k[0].length).trim() }; }
    const n = d && x.match(/^(?:N[°O]\s*)?0*(\d{1,4})\b(?!\s*[,.]\d)(?!\s*(?:HA|A|CA|M2|M²)\b)/); return { r: n ? { ...d, numero: n[1] } : null, d, reste: n ? m.slice(n[0].length).trim() : '' }; };
  // plage : → [{ m, r }] ou null
  const plage = (m, d) => { const g = m.toUpperCase().match(/^(.*?\d)\s+(?:À|AU|JUSQU.?\s?(?:À|AU))\s+(\S.*)$/); if (!g) return null;
    const a = lire(m.slice(0, g[1].length), d); if (!a.r || a.reste) return null; const b = lire(m.slice(m.length - g[2].length), a.d); if (!b.r || b.r.section !== a.r.section || b.r.prefixe !== a.r.prefixe) return null;
    const n1 = Number(a.r.numero); const n2 = Number(b.r.numero); if (!(n2 > n1) || n2 - n1 >= CAD_PLAGE_MAX) return null;
    return { d: a.d, L: Array.from({ length: n2 - n1 + 1 }, (_, i) => { const r = { ...a.d, numero: String(n1 + i) }; return { m: `${r.prefixe ? `${r.prefixe} ` : ''}${r.section.replace(/^0(?=[A-Z])/, '')} ${r.numero}`, r, ...(i === n2 - n1 && b.reste ? { reste: b.reste } : {}) }; }) }; };
  const out = [];
  cadTexteMorceaux(t).forEach((m0) => { // « AB 12 / AB 13 », « AB 12 et 13 » : coupés seulement si chaque morceau est une référence (une note libre reste entière)
    const pl = plage(m0, der); if (pl) { der = pl.d; out.push(...pl.L); return; }
    const P = m0.split(CAD_COUPE_RE).map((x) => x.trim()).filter(Boolean);
    if (P.length > 1) { let d = der; const L = P.map((m) => { const y = lire(m, d); d = y.d; return { m, r: y.r, ...(y.r && y.reste ? { reste: y.reste } : {}) }; }); if (L.every((y) => y.r)) { der = d; out.push(...L); return; } }
    const y = lire(m0, der); der = y.d; out.push({ m: m0, r: y.r, ...(y.r && y.reste ? { reste: y.reste } : {}) });
  });
  return out;
}
function cadRefsParse(t) { return cadRefsMorceaux(t).map((x) => x.r).filter(Boolean); }
const cadMemeRef = (p, r) => (p.section === r.section || p.section === r.section.replace(/^0/, '')) && Number(p.numero) === Number(r.numero) && (!r.prefixe || p.prefixe === r.prefixe);
// propositions : parcelles des références saisies, puis parcelles de la commune dans l'aire AOC de l'appellation choisie (indicatif)
function cadDetecter(commune, o) {
  const P = (commune && commune.parcelles) || []; const x = o || {}; const refs = cadRefsParse(x.texte);
  const parRef = refs.map((r) => ({ r, f: P.find((p) => cadMemeRef(p, r)) || null }));
  let parAire = null;
  if (x.appellation && commune && Array.isArray(commune.aires)) { const k = typeof appNomCle === 'function' ? appNomCle(x.appellation) : norm(x.appellation);
    const A = commune.aires.filter((a) => a.denoms.some((d) => (typeof appNomCle === 'function' ? appNomCle(d) : norm(d)) === k));
    parAire = A.length ? P.filter((p) => { const c = cadCentre(p.geo); return c && A.some((a) => (!a.bbox || (c[0] >= a.bbox[0] && c[0] <= a.bbox[2] && c[1] >= a.bbox[1] && c[1] <= a.bbox[3])) && cadPointDans(c, a.geo)); }) : []; }
  return { refs: parRef, introuvables: parRef.filter((y) => !y.f).map((y) => `${y.r.section} ${y.r.numero}`), parAire };
}
// commune (code INSEE) d'un cru : crus[].insee (posé par l'aire géographique ou retrouvé dans les communes du département)
const cruInsee = (db, cruId) => { const c = ((db && db.crus) || []).find((x) => x && x.id === cruId); return c && cadInseeValide(c.insee) ? String(c.insee).toUpperCase() : ''; };
function cruInseeSet(db, cruId, insee) { const c = (db.crus || []).find((x) => x && x.id === cruId); if (!c) return fail('Cru introuvable.'); if (!cadInseeValide(insee)) return fail('Code INSEE invalide.'); c.insee = String(insee).toUpperCase(); return okr(); }
// départements de métropole et d'outre-mer : nom → numéro (cru sans code INSEE : commune retrouvée dans le fichier du département)
const CAD_DEPARTEMENTS = '01:Ain|02:Aisne|03:Allier|04:Alpes-de-Haute-Provence|05:Hautes-Alpes|06:Alpes-Maritimes|07:Ardèche|08:Ardennes|09:Ariège|10:Aube|11:Aude|12:Aveyron|13:Bouches-du-Rhône|14:Calvados|15:Cantal|16:Charente|17:Charente-Maritime|18:Cher|19:Corrèze|2A:Corse-du-Sud|2B:Haute-Corse|21:Côte-d’Or|22:Côtes-d’Armor|23:Creuse|24:Dordogne|25:Doubs|26:Drôme|27:Eure|28:Eure-et-Loir|29:Finistère|30:Gard|31:Haute-Garonne|32:Gers|33:Gironde|34:Hérault|35:Ille-et-Vilaine|36:Indre|37:Indre-et-Loire|38:Isère|39:Jura|40:Landes|41:Loir-et-Cher|42:Loire|43:Haute-Loire|44:Loire-Atlantique|45:Loiret|46:Lot|47:Lot-et-Garonne|48:Lozère|49:Maine-et-Loire|50:Manche|51:Marne|52:Haute-Marne|53:Mayenne|54:Meurthe-et-Moselle|55:Meuse|56:Morbihan|57:Moselle|58:Nièvre|59:Nord|60:Oise|61:Orne|62:Pas-de-Calais|63:Puy-de-Dôme|64:Pyrénées-Atlantiques|65:Hautes-Pyrénées|66:Pyrénées-Orientales|67:Bas-Rhin|68:Haut-Rhin|69:Rhône|70:Haute-Saône|71:Saône-et-Loire|72:Sarthe|73:Savoie|74:Haute-Savoie|75:Paris|76:Seine-Maritime|77:Seine-et-Marne|78:Yvelines|79:Deux-Sèvres|80:Somme|81:Tarn|82:Tarn-et-Garonne|83:Var|84:Vaucluse|85:Vendée|86:Vienne|87:Haute-Vienne|88:Vosges|89:Yonne|90:Territoire de Belfort|91:Essonne|92:Hauts-de-Seine|93:Seine-Saint-Denis|94:Val-de-Marne|95:Val-d’Oise|971:Guadeloupe|972:Martinique|973:Guyane|974:La Réunion|976:Mayotte'.split('|').map((x) => x.split(':'));
const cadDepDeNom = (nom) => { const k = norm(String(nom || '')).replace(/[’']/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim(); if (cadDepValide(k.toUpperCase())) return k.toUpperCase(); const d = CAD_DEPARTEMENTS.find((x) => norm(x[1]).replace(/[’']/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim() === k); return d ? d[0] : ''; };
const cadNomCle = (s) => norm(String(s || '')).replace(/[’']/g, ' ').replace(/\bst\b/g, 'saint').replace(/\bste\b/g, 'sainte').replace(/[^a-z0-9]+/g, ' ').trim();
// commune d'un cru dans la liste des communes d'un département : [{ code, nom }] → code ou ''
const cadCommuneDuCru = (cru, communes) => { const k = cadNomCle(cru && cru.nom); const L = (communes || []).filter((c) => cadNomCle(c.nom) === k); return L.length === 1 ? L[0].code : ''; };
// nouvelle parcelle depuis le cadastre (nom proposé : référence cadastrale)
// 0.57.0-alpha.1 : f peut être une liste de parcelles cadastrales (une parcelle culturale sur plusieurs numéros)
function parcelleDepuisCadastre(db, f, s, o) {
  const F = Array.isArray(f) ? f : [f]; if (!F.length || F.some((x) => !x || !x.geo)) return fail('Parcelle cadastrale invalide.');
  const r = parcelleSave(db, { nom: String((s && s.nom) || '').trim() || cadRefTexte(F[0]), cruId: s && s.cruId, cepageId: (s && s.cepageId) || '', lieuDit: (s && s.lieuDit) || '', cadastre: F.map((x) => cadRefTexte(x)).join(', '), surface: cadSurfaceAres(F[0]) }); if (!r.ok) return r;
  for (let i = 0; i < F.length; i += 1) { const l = i === 0 ? parcelleCadastreLier(db, r.id, F[0], { ...(o || {}), surface: true }) : parcelleCadastreAjouter(db, r.id, F[i], { ...(o || {}), surface: true }); if (!l.ok) { db.parcelles = db.parcelles.filter((x) => x.id !== r.id); return l; } }
  return okr({ id: r.id });
}
// aire AOC lue à l'emplacement de la parcelle : proposition gardée (jamais l'appellation de la parcelle sans confirmation)
function parcelleAireNoter(db, parcelleId, denoms, le) { const p = (db.parcelles || []).find((x) => x.id === parcelleId); if (!p) return fail('Parcelle introuvable.'); p.aireAoc = { denoms: uniq(denoms || []), le: le || new Date().toISOString(), source: 'INAO / IGN' }; return okr(); }
// parcelles de l'exploitation dessinées (GeoJSON)
function cartoParcellesGeo(db) { return { type: 'FeatureCollection', features: (db.parcelles || []).filter((p) => p && p.geo).map((p) => ({ type: 'Feature', id: p.id, properties: { id: p.id, nom: p.nom, ref: parcelleCadastreRefs(p).length ? parcelleCadastreRefs(p).map((r) => cadRefTexte(r)).join(', ') : p.cadastre || '' }, geometry: p.geo })) }; }

/* ---------- 0.58.0-alpha.1 : référence cadastrale (texte de la fiche) ⇄ parcelles cadastrales reliées (carte), dans les deux sens ----------
   cadTexteFusion : texte réécrit = références reliées, puis les morceaux de l'ancien texte qui ne désignent ni une parcelle reliée avant
   ni une parcelle reliée maintenant (référence introuvable dans le cadastre, cadastre absent de l'appareil, note libre) ;
   cadastreSynchroPlan : ce que le texte saisi dans la fiche change (à relier, à délier, introuvables, déjà reliées ailleurs) ;
   parcelleCadastreSynchroniser : l'applique (le formulaire demande confirmation avant de délier). */
function cadTexteFusion(ancien, avant, refs) {
  const R = [...(avant || []), ...(refs || [])]; const garde = [];
  const ajoute = (x) => { if (x && !garde.some((g) => norm(g) === norm(x))) garde.push(x); };
  cadRefsMorceaux(ancien).forEach(({ m, r, reste }) => { if (r && R.some((x) => cadMemeRef(x, r))) { ajoute(reste); return; } ajoute(m); }); // 0.90.0-alpha.1 : le reste d'un morceau relié est gardé
  const txt = [...(refs || []).map((x) => cadRefTexte(x)), ...garde].join(', '); return txt;
}
function cadastreSynchroPlan(db, parcelleId, texte, commune) {
  const p = parcelleId ? (db.parcelles || []).find((x) => x.id === parcelleId) : null; const liees = parcelleCadastreRefs(p); const P = (commune && commune.parcelles) || [];
  const saisies = cadRefsMorceaux(texte).filter((x) => x.r); // 0.58.0-alpha.2 : section reprise pour un numéro seul, texte libre après la référence
  const retirer = liees.filter((l) => !saisies.some((x) => cadMemeRef(l, x.r)));
  const ajouter = []; const introuvables = []; const ailleurs = [];
  saisies.forEach((x) => {
    if (liees.some((l) => cadMemeRef(l, x.r))) return;
    const f = P.find((y) => cadMemeRef(y, x.r)) || null; if (!f) { introuvables.push(x.m); return; }
    const deja = parcelleDuCadastre(db, f.idu, parcelleId); if (deja) { ailleurs.push({ f, nom: deja.nom }); return; }
    if (!ajouter.some((y) => y.idu === f.idu)) ajouter.push(f);
  });
  return { ajouter, retirer, introuvables, ailleurs, change: !!(ajouter.length || retirer.length) };
}
function parcelleCadastreSynchroniser(db, parcelleId, texte, commune, o) {
  const p = (db.parcelles || []).find((x) => x.id === parcelleId); if (!p) return fail('Parcelle introuvable.');
  const plan = cadastreSynchroPlan(db, parcelleId, texte, commune); const opt = { millesime: commune && commune.millesime, surface: !!(o && o.surface) };
  p.cadastre = String(texte || '');
  for (const r of plan.retirer) { const x = parcelleCadastreRetirer(db, parcelleId, r.idu, opt); if (!x.ok) return x; }
  for (const f of plan.ajouter) { const x = parcelleCadastreAjouter(db, parcelleId, f, opt); if (!x.ok) return x; }
  if (!plan.change) p.cadastre = cadTexteFusion(texte, [], parcelleCadastreRefs(p));
  return okr({ ajoutees: plan.ajouter.length, retirees: plan.retirer.length, introuvables: plan.introuvables, ailleurs: plan.ailleurs });
}
// parcelle à montrer sur la carte : commune (code INSEE) et emprise de ses parcelles cadastrales reliées
function parcelleCarteCible(db, parcelleId) {
  const p = (db.parcelles || []).find((x) => x && x.id === parcelleId); if (!p) return null; const refs = parcelleCadastreRefs(p);
  const commune = (refs[0] && refs[0].commune) || cruInsee(db, p.cruId) || ''; const bbox = p.geo ? cadBbox(p.geo) : null;
  return refs.length || p.geo ? { id: p.id, commune: String(commune).slice(0, 5).toUpperCase(), bbox, idus: refs.map((r) => r.idu) } : null;
}
// couleurs du tracé selon le fond (contraste ≥ 3:1 sur le fond neutre et le plan ; trait clair cerné sur la photographie aérienne)
const CARTO_COULEURS = {
  neutre: { fond: '#f3f0e8', cadastre: '#5f5748', cadastreHalo: '', largeur: 0.8, expl: '#8c2f45', explTrait: '#5e1f2e', selection: '#0057d9', selectionHalo: '#ffffff', panier: '#d97706', aire: '#7b4f9e' },
  plan: { fond: '#f2efe9', cadastre: '#5f5748', cadastreHalo: '', largeur: 0.8, expl: '#8c2f45', explTrait: '#5e1f2e', selection: '#0057d9', selectionHalo: '#ffffff', panier: '#d97706', aire: '#7b4f9e' },
  ortho: { fond: '#4b5a3c', cadastre: '#ffe14d', cadastreHalo: '#1a1a1a', largeur: 1, expl: '#ff4fa3', explTrait: '#ffffff', selection: '#00e5ff', selectionHalo: '#000000', panier: '#ff9f1c', aire: '#d6a6ff' },
};
const cartoCouleurs = (fond) => CARTO_COULEURS[fond === 'ortho' || fond === 'plan' ? fond : 'neutre'];
// contraste (WCAG) entre deux couleurs #rrggbb
function cartoContraste(a, b) {
  const lum = (h) => { const n = String(h).replace('#', ''); const c = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
