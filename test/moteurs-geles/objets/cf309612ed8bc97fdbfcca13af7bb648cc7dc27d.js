/* ============ TIRAGE — FOURNITURES (0.42.0-alpha.3 ; 0.44.0-alpha.2 : contrôle de la verrerie et fiche d’enregistrement de la chaîne retirés) ============
   Les fournitures de tirage sont des intrants (db.produits, db.arrivages) : aucun stock en double.
   - produit : fourniture { type (FOURNITURE_TYPES), caracs { verrier, modele, teinte, format, bague, … } }, suiviStock (false = suivi par lot
     fournisseur sans décompte ; absent = décompté comme tout intrant)
   - 0.44.0-alpha.2 : arrivage.controleReception, settings.controleVerre et chantier.haccp (versions 0.42.0-alpha.3 à 0.44.0-alpha.1)
     restent dans la base sans être lus ni modifiés
   - retour au fournisseur : régularisation (db.regulStocks, motif « retour ») avec retour { fournisseurId, bon, raison }
   - opération « tirage » : fournitures [{ produitId, arrivageId, type, format, qty, calc, manuel, decompte }] (trace complète) ;
     les quantités décomptées sont aussi écrites dans op.lignes (fourniture: true) : le rejeu et les versions antérieures les retirent du stock */

const FOURNITURE_TYPES = [
  { id: 'bouteille', label: 'Flacon', caracs: ['verrier', 'modele', 'format', 'teinte', 'bague', 'poids', 'marquage'], mots: /\b(bouteilles?|demi-bouteilles?|magnums?|jeroboams?|rehoboams?|mathusalems?|salmanazars?|balthazars?|nabuchodonosors?|clavelins?|verre|champenoise)\b/i },
  { id: 'obturateur', label: 'Obturateur (bidule)', caracs: ['fabricant', 'modele', 'diametre', 'matiere', 'couleur'], mots: /\b(bidules?|obturateurs?)\b/i },
  { id: 'capsule', label: 'Capsule de tirage', caracs: ['fabricant', 'modele', 'diametre', 'matiere', 'couleur', 'joint', 'marquage'], mots: /\bcapsules?\b/i },
  { id: 'bouchon', label: 'Bouchon de tirage (liège)', caracs: ['fabricant', 'modele', 'diametre', 'matiere'], mots: /\bbouchons?\b.*\btirage\b/i },
  { id: 'agrafe', label: 'Agrafe', caracs: ['fabricant', 'modele', 'matiere'], mots: /\bagrafes?\b/i },
  { id: 'adjuvant', label: 'Adjuvant de remuage', caracs: ['fabricant', 'modele'], mots: /\b(adjuvants?\s+de\s+remuage|bentonite.*remuage|alginate)\b/i },
  { id: 'emballage', label: 'Caisse, palette, intercalaire', caracs: ['fabricant', 'modele', 'matiere', 'contenance'], mots: /\b(caisses?-?fils?|intercalaires?|palettes?|gyropalettes?|cartons?)\b/i },
  // 0.50.0-alpha.2 : fournitures de mise en bouteille (vins tranquilles et doux)
  { id: 'bouchon_mise', label: 'Bouchon ou obturateur de mise (liège, synthétique, vis)', caracs: ['fabricant', 'modele', 'diametre', 'matiere'], mots: /\b(bouchons?\s+(liege|li[eè]ge|synth|technique|colmat|agglo)|capsules?\s+(a|à)\s+vis|stelvin)\b/i },
  { id: 'capsule_surbouchage', label: 'Capsule de surbouchage (CRD ou non)', caracs: ['fabricant', 'modele', 'diametre', 'matiere', 'couleur'], mots: /\b(capsules?\s+(crd|de\s+surbouchage|complexe|etain|étain)|surbouchage)\b/i },
  { id: 'etiquette', label: 'Étiquette, contre-étiquette, collerette', caracs: ['fabricant', 'modele'], mots: /(^|[\s,;(«-])([eé]tiquettes?|collerettes?|contre-?[eé]tiquettes?)(?![a-zà-ÿ])/i },
  // 0.181.0-alpha.1 : conditionnements de la mise (bag-in-box, fûts et kegs)
  { id: 'poche', label: 'Poche de bag-in-box', caracs: ['fabricant', 'modele', 'format', 'matiere'], genre: 'bib', mots: /\b(poches?|outres?)\b/i },
  { id: 'robinet', label: 'Robinet de bag-in-box', caracs: ['fabricant', 'modele', 'couleur'], genre: 'bib', mots: /\brobinets?\b/i },
  { id: 'fut_consigne', label: 'Fût ou keg (consigné ou perdu)', caracs: ['fabricant', 'modele', 'format', 'matiere'], genre: 'fut', mots: /\b(kegs?|futs?\s+(consignes?|perdus?|inox)|key-?kegs?)\b/i },
  { id: 'autre', label: 'Autre fourniture de tirage', caracs: ['fabricant', 'modele'] },
];
const FOURNITURE_CARACS = { verrier: 'Verrier', fabricant: 'Fabricant', modele: 'Modèle', format: 'Format', teinte: 'Teinte', bague: 'Bague (mm)', poids: 'Poids (g)', marquage: 'Marquage', diametre: 'Diamètre (mm)', matiere: 'Matière', couleur: 'Couleur', joint: 'Joint', contenance: 'Contenance (cols)' };
const fournitureTypeDef = (t) => FOURNITURE_TYPES.find((x) => x.id === t) || null;
const FOURNITURE_TYPES_ORDRE = ['robinet', 'poche', 'fut_consigne', 'capsule_surbouchage', 'bouchon_mise', 'etiquette', 'emballage', 'adjuvant', 'bouchon', 'obturateur', 'agrafe', 'capsule', 'bouteille'];
// type d'une fourniture : choisi sur le produit, sinon deviné d'après le nom pour une matière sèche (jamais pour un produit œnologique)
function fournitureTypeDe(p) {
  if (!p) return ''; if (p.fourniture && fournitureTypeDef(p.fourniture.type)) return p.fourniture.type;
  if (p.fourniture && p.fourniture.type === '') return ''; // « pas une fourniture de tirage » choisi explicitement
  if (p.categorie !== 'sec') return '';
  // 0.58.0-alpha.2 : nom sans accents (« Jéroboam ») ; types précis d'abord (« Capsule de surbouchage », « Capsule CRD » ne sont pas des
  // capsules de tirage ; « Carton 6 bouteilles » est un emballage)
  const n = norm(p.nom || ''); const t = FOURNITURE_TYPES_ORDRE.map(fournitureTypeDef).find((x) => x && x.mots && x.mots.test(n)); return t ? t.id : '';
}
const _fProd = (db, id) => ((db && db.produits) || []).find((p) => p && p.id === id) || {};
const fournitureCaracs = (p) => ((p && p.fourniture && p.fourniture.caracs) || {});
const fournitureSuivi = (p) => !(p && p.suiviStock === false);
// format d'une bouteille : choisi, sinon lu dans le nom (« magnum », « 75 cl »)
function fournitureFormat(p) {
  const c = fournitureCaracs(p); if (c.format && tirageFormat(c.format)) return c.format;
  const ge = (fournitureTypeDef(fournitureTypeDe(p)) || {}).genre || '';
  if (ge) { const r = norm(p.nom || '').match(/(\d+(?:[.,]\d+)?)\s*(l|litres?)\b/); const g = r && TIRAGE_FORMATS.find((x) => x.genre === ge && Math.abs(x.L - num(r[1])) < 0.005); return fournitureTypeDe(p) !== 'robinet' && g ? g.id : ''; } // 0.181.0-alpha.1
  if (fournitureTypeDe(p) !== 'bouteille') return '';
  const n = norm(p.nom || ''); const f = TIRAGE_FORMATS.find((x) => n.includes(norm(x.label))); if (f) return f.id;
  // 0.58.0-alpha.2 : contenance en cL ou en L (« Bouteille 1,5 L »), puis nom du format (« Magnum champenois »)
  const m = n.match(/(\d+(?:[.,]\d+)?)\s*(cl|l)\b/); if (m) { const L = num(m[1]) / (m[2] === 'cl' ? 100 : 1); const g = TIRAGE_FORMATS.find((x) => Math.abs(x.L - L) < 0.005); if (g) return g.id; }
  const w = TIRAGE_FORMATS.find((x) => !x.genre && !['bouteille', 'cinquante', 'litre'].includes(x.id) && new RegExp(`\\b${norm(x.label).split(' (')[0]}s?\\b`).test(n)); return w ? w.id : '';
}
const fournituresTirage = (db, type) => (db.produits || []).filter((p) => p && fournitureTypeDe(p) && (!type || fournitureTypeDe(p) === type));
// 0.93.0-alpha.1 (audit E-M7) : fournitures montrées selon le module — Tirages (effervescents) ou Mise en bouteille (vins tranquilles) ;
// bouteilles, emballages et « autres » des deux côtés ; `pour` absent ou inconnu : toutes (Intrants)
const FOURNITURE_POUR = { tirage: ['bouteille', 'obturateur', 'capsule', 'bouchon', 'agrafe', 'adjuvant', 'emballage', 'autre'], mise: ['bouteille', 'bouchon_mise', 'capsule_surbouchage', 'etiquette', 'poche', 'robinet', 'fut_consigne', 'emballage', 'autre'] };
const fournitureTypesPour = (pour) => (FOURNITURE_POUR[pour] ? FOURNITURE_TYPES.filter((t) => FOURNITURE_POUR[pour].includes(t.id)) : FOURNITURE_TYPES);
const fournituresPour = (db, pour, type) => fournituresTirage(db, type).filter((p) => !FOURNITURE_POUR[pour] || FOURNITURE_POUR[pour].includes(fournitureTypeDe(p)));
const fournituresAilleurs = (db, pour) => (FOURNITURE_POUR[pour] ? fournituresTirage(db).filter((p) => !FOURNITURE_POUR[pour].includes(fournitureTypeDe(p))).length : 0);
// fourniture enregistrée sur le produit (type, caractéristiques nettoyées)
function fournitureSpec(f) {
  if (!f || typeof f !== 'object') return null; const t = f.type === '' ? '' : (fournitureTypeDef(f.type) ? f.type : null); if (t === null) return null;
  const caracs = {}; Object.keys(f.caracs || {}).forEach((k) => { if (!FOURNITURE_CARACS[k]) return; const v = String(f.caracs[k] == null ? '' : f.caracs[k]).trim().slice(0, 80); if (v) caracs[k] = v; });
  return t ? { type: t, ...(Object.keys(caracs).length ? { caracs } : {}) } : { type: '' };
}

/* ---------- quantités consommées par un tirage ---------- */
// cols + casse : une bouteille d'un format donné ne compte que les cols de ce format (casse au prorata) ; obturateurs, capsules,
// bouchons et agrafes comptent tous les cols ; les autres fournitures se saisissent à la main
function fournitureQteTirage(db, p, t) {
  const type = fournitureTypeDe(p); const F = (t.formats || []).filter((f) => num(f.nb) > 0); const genre = (f) => (tirageFormat(f.format) || {}).genre || ''; const n = sum(F, (f) => num(f.nb)); const casse = num(t.casse);
  if (!n) return null;
  if (type === 'bouteille') { const fm = fournitureFormat(p); const nf = sum(F.filter((f) => (fm ? (f.format || 'bouteille') === fm : !['bib', 'fut'].includes(genre(f)))), (f) => num(f.nb)); return Math.round(nf + casse * nf / n); }
  // 0.181.0-alpha.1 : poches, robinets et fûts d'après les conditionnements de leur genre ; bouchons et capsules, jamais pour un bag-in-box ni un fût
  const ge = (fournitureTypeDef(type) || {}).genre; if (ge) { const fm = fournitureFormat(p); const k = sum(F.filter((f) => genre(f) === ge && (!fm || f.format === fm)), (f) => num(f.nb)); return Math.round(k + casse * k / n); }
  if (['obturateur', 'capsule', 'bouchon', 'agrafe', 'bouchon_mise', 'capsule_surbouchage'].includes(type)) { const k = sum(F.filter((f) => !['bib', 'fut'].includes(genre(f))), (f) => num(f.nb)); return Math.round(k + casse * k / n); }
  return null;
}
// fournitures proposées pour un tirage : pour chaque format, la bouteille du format la plus en stock ; un obturateur et une capsule
function tirageFournituresProposees(db, R, t, types) {
  const F = (t.formats || []).filter((f) => num(f.nb) > 0); const out = [];
  const meilleur = (P) => { const L = P.map((p) => { const A = (db.arrivages || []).filter((a) => a.produitId === p.id).map((a) => ({ a, rest: arrivalRest(R, a) })).filter((x) => x.rest > 0).sort((x, y) => (x.a.date < y.a.date ? -1 : 1)); return { p, A, tot: sum(A, (x) => x.rest) }; }).filter((x) => x.p.actif !== false).sort((x, y) => y.tot - x.tot); return L[0] || null; };
  uniq(F.map((f) => f.format || 'bouteille')).forEach((fm) => { const P = fournituresTirage(db, 'bouteille').filter((p) => fournitureFormat(p) === fm || (!fournitureFormat(p) && fm === 'bouteille')); const m = meilleur(P); if (m) out.push({ produitId: m.p.id, arrivageId: m.A.length ? m.A[0].a.id : '', type: 'bouteille', format: fm }); });
  const GE = uniq(F.map((f) => (tirageFormat(f.format) || {}).genre || '')); const col = GE.some((g) => !['bib', 'fut'].includes(g)); // 0.181.0-alpha.1
  if (types) F.forEach((f) => { const g = (tirageFormat(f.format) || {}).genre; const ty = g === 'bib' ? 'poche' : g === 'fut' ? 'fut_consigne' : ''; if (!ty) return; const m = meilleur(fournituresTirage(db, ty).filter((p) => { const x = fournitureFormat(p); return !x || x === f.format; })); if (m && !out.some((y) => y.produitId === m.p.id)) out.push({ produitId: m.p.id, arrivageId: m.A.length ? m.A[0].a.id : '', type: ty, format: f.format }); });
  [...(col ? types || ['obturateur', 'capsule'] : []), ...(types && GE.includes('bib') ? ['robinet'] : [])].forEach((ty) => { /* 0.50.0-alpha.2 : mise en bouteille → bouchon de mise, capsule de surbouchage */ const m = meilleur(fournituresTirage(db, ty)); if (m) out.push({ produitId: m.p.id, arrivageId: m.A.length ? m.A[0].a.id : '', type: ty }); });
  return out.map((x) => ({ ...x, calc: fournitureQteTirage(db, _fProd(db, x.produitId), t) }));
}
// fournitures d'un tirage → trace (op.fournitures) et lignes décomptées (op.lignes, fourniture: true)
function tirageFournituresSpec(db, L, t) {
  const fournitures = []; const lignes = [];
  (L || []).filter((x) => x && x.produitId).forEach((x) => {
    const p = _fProd(db, x.produitId); const calc = fournitureQteTirage(db, p, t); const manuel = !!x.manuel || calc == null;
    const qty = manuel ? (hasNum(x.qty) ? Math.max(0, num(x.qty)) : 0) : calc; const decompte = fournitureSuivi(p);
    const y = { produitId: x.produitId, arrivageId: x.arrivageId || '', type: fournitureTypeDe(p) || '', ...(x.format ? { format: x.format } : {}), qty, ...(calc != null ? { calc } : {}), ...(manuel ? { manuel: true } : {}), decompte };
    fournitures.push(y); if (decompte && qty > 0) lignes.push({ produitId: y.produitId, arrivageId: y.arrivageId, qty, fourniture: true });
  });
  return { fournitures, lignes };
}
// fournitures d'une opération (anciennes : lignes de matières sèches devinées)
function tirageFournituresDe(db, op) {
  if (Array.isArray(op && op.fournitures)) return op.fournitures;
  return ((op && op.lignes) || []).filter((l) => fournitureTypeDe(_fProd(db, l.produitId))).map((l) => ({ produitId: l.produitId, arrivageId: l.arrivageId || '', type: fournitureTypeDe(_fProd(db, l.produitId)), qty: num(l.qty), manuel: true, decompte: true, ancienne: true }));
}
// lignes d'intrants d'un tirage hors fournitures (marquées, ou réécrites sans marque par une version antérieure : reconnues une à une)
function tirageLignesHorsFournitures(op) {
  const F = (Array.isArray(op && op.fournitures) ? op.fournitures : []).filter((x) => x.decompte && num(x.qty) > 0).map((x) => ({ ...x }));
  return ((op && op.lignes) || []).filter((l) => { if (!l || l.fourniture) return false; const i = F.findIndex((x) => x.produitId === l.produitId && (x.arrivageId || '') === (l.arrivageId || '') && Math.abs(num(x.qty) - num(l.qty)) < 1e-6); if (i >= 0) { F.splice(i, 1); return false; } return true; });
}
// alertes sur les fournitures d'un tirage (stock, format, lot manquant)
function fournituresAlertes(db, R, L, t) {
  const out = []; const F = uniq(((t && t.formats) || []).filter((f) => num(f.nb) > 0).map((f) => f.format || 'bouteille'));
  (L || []).filter((x) => x && x.produitId).forEach((x) => {
    const p = _fProd(db, x.produitId); const a = (db.arrivages || []).find((y) => y.id === x.arrivageId); const nom = p.nom || 'Fourniture';
    if (!a) { out.push(`${nom} : choisissez le lot fournisseur (traçabilité).`); return; }
    const type = fournitureTypeDe(p);
    const fm = fournitureFormat(p); if (type === 'bouteille' && fm && F.length && !F.includes(fm)) out.push(`${nom} : format ${(tirageFormat(fm) || {}).label || fm} absent de ce tirage.`);
    const q = x.manuel || x.calc == null ? num(x.qty) : num(x.calc); if (fournitureSuivi(p) && R && q > arrivalRest(R, a) + 1e-6) out.push(`${nom} (lot ${a.numLot}) : ${fmt(q)} pour ${fmt(arrivalRest(R, a))} en stock.`);
  });
  return out;
}

/* ---------- retour au fournisseur ---------- */
function fournitureRetourSave(db, s, uid) {
  const a = (db.arrivages || []).find((x) => x.id === s.arrivageId); if (!a) return fail('Choisissez le lot fournisseur à retourner.');
  if (!(num(s.qty) > 0)) return fail('Quantité retournée : valeur supérieure à 0 requise.');
  const raison = String(s.raison || '').trim(); if (!raison) return fail('Indiquez la raison du retour.');
  const r = regulSave(db, { arrivageId: a.id, date: s.date, qty: -Math.abs(num(s.qty)), motif: 'retour', notes: raison }, null, uid); if (!r.ok) return r;
  const x = db.regulStocks.find((y) => y && y.id === r.id); x.retour = { fournisseurId: s.fournisseurId || a.fournisseurId || '', bon: String(s.bon || '').trim().slice(0, 60), raison };
  return okr({ id: r.id });
}
const fournitureRetours = (db, arrivageId) => (db.regulStocks || []).filter((x) => x && x.motif === 'retour' && (!arrivageId || x.arrivageId === arrivageId)).sort(byDate);
