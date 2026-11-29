/* ============ CARTE DU CADASTRE ET AIRES DES AOC (0.55.0-alpha.1) ============
   Local par défaut : contours, référence et surface cadastrales des parcelles de l'exploitation dans la base ; données publiques
   d'une commune (parcelles du cadastre Etalab, aires parcellaires des AOC viticoles) gardées sur cet appareil (IndexedDB
   « oenotrack-carto », jamais dans la base ni la synchronisation). Rien ne part sans geste : « Télécharger / mettre à jour » une
   commune (après confirmation) n'envoie que le code de la commune (cadastre) ou son emprise (aires AOC) ; mise à jour proposée
   au bout de CARTO_MAJ_JOURS jours ou quand un millésime plus récent du cadastre est connu. Fond de carte IGN (plan, photographie
   aérienne) : seulement s'il est activé par un administrateur (settings.carto.fondIgn, gardeDroits).
   Sources (Licence Ouverte 2.0) : cadastre DGFiP / Etalab ; aires AOC INAO / IGN (indicatives : la délimitation qui fait foi est
   celle de l'INAO — appellation toujours proposée « à vérifier », jamais imposée) ; fond © IGN. */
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
const cadPolys = (g) => (!g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);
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
  const j = isoOK(String(local.le || '').slice(0, 10)) && isoOK(aujourdhui) ? Math.round((new Date(aujourdhui) - new Date(String(local.le).slice(0, 10))) / 86400000) : Infinity;
  return j > CARTO_MAJ_JOURS ? { proposee: true, raison: 'ancienne', jours: j } : { proposee: false, jours: j };
}

/* ---------- parcelles de l'exploitation ---------- */
// relier une parcelle à une parcelle cadastrale : référence structurée, contour, surface proposée (ares) ; le champ texte « cadastre »
// (versions antérieures) est rempli s'il est vide
function parcelleCadastreLier(db, parcelleId, f, o) {
  const p = (db.parcelles || []).find((x) => x.id === parcelleId); if (!p) return fail('Parcelle introuvable.');
  if (!f || !f.geo || !f.section || !f.numero) return fail('Parcelle cadastrale invalide.');
  const deja = (db.parcelles || []).find((x) => x.id !== parcelleId && x.cadastreRef && x.cadastreRef.idu && x.cadastreRef.idu === f.idu);
  if (deja) return fail(`Cette parcelle cadastrale est déjà reliée à « ${deja.nom} ».`);
  p.cadastreRef = { idu: f.idu, commune: f.commune, prefixe: f.prefixe, section: f.section, numero: f.numero, ...(hasNum(f.contenance) ? { contenance: num(f.contenance) } : {}), ...(o && o.millesime ? { millesime: o.millesime } : {}) };
  p.geo = cadArrondir(f.geo, 7); if (!String(p.cadastre || '').trim()) p.cadastre = cadRefTexte(f);
  if (o && o.surface && cadSurfaceAres(f) !== null) p.surface = cadSurfaceAres(f);
  return okr({ id: p.id });
}
function parcelleCadastreDelier(db, parcelleId) { const p = (db.parcelles || []).find((x) => x.id === parcelleId); if (!p) return fail('Parcelle introuvable.'); delete p.cadastreRef; delete p.geo; delete p.aireAoc; return okr(); }
// nouvelle parcelle depuis le cadastre (nom proposé : référence cadastrale)
function parcelleDepuisCadastre(db, f, s, o) {
  const r = parcelleSave(db, { nom: String((s && s.nom) || '').trim() || cadRefTexte(f), cruId: s && s.cruId, cepageId: (s && s.cepageId) || '', lieuDit: (s && s.lieuDit) || '', cadastre: cadRefTexte(f), surface: cadSurfaceAres(f) }); if (!r.ok) return r;
  const l = parcelleCadastreLier(db, r.id, f, { ...(o || {}), surface: true }); if (!l.ok) { db.parcelles = db.parcelles.filter((x) => x.id !== r.id); return l; } return okr({ id: r.id });
}
// aire AOC lue à l'emplacement de la parcelle : proposition gardée (jamais l'appellation de la parcelle sans confirmation)
function parcelleAireNoter(db, parcelleId, denoms, le) { const p = (db.parcelles || []).find((x) => x.id === parcelleId); if (!p) return fail('Parcelle introuvable.'); p.aireAoc = { denoms: uniq(denoms || []), le: le || new Date().toISOString(), source: 'INAO / IGN' }; return okr(); }
// parcelles de l'exploitation dessinées (GeoJSON)
function cartoParcellesGeo(db) { return { type: 'FeatureCollection', features: (db.parcelles || []).filter((p) => p && p.geo).map((p) => ({ type: 'Feature', id: p.id, properties: { id: p.id, nom: p.nom, ref: p.cadastreRef ? cadRefTexte(p.cadastreRef) : p.cadastre || '' }, geometry: p.geo })) }; }
