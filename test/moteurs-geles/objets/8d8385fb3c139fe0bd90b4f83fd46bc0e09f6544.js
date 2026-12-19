/* ============ 0.144.0-alpha.1 — contenants à compartiments (belon, citerne, cuve à plusieurs étages) ============
   Un belon, une citerne ou une cuve (verticale ou tronconique, à plusieurs étages) peut porter des compartiments : chaque
   compartiment est un vrai contenant (nom, capacité, barème de jaugeage propre, lots et opérations comme une cuve), lié à son
   contenant par compDe et rangé par compRang. Le contenant qui porte des compartiments est un cadre : il ne reçoit jamais de vin
   (refus à la saisie : choisir un compartiment), sa capacité est la somme de ses compartiments actifs, son site, son type, sa
   matière et son archivage sont suivis par ses compartiments. Des compartiments ne s'ajoutent qu'à un contenant vide.
   Rien d'autre dans la base : une version antérieure voit des contenants ordinaires (le cadre vide, les compartiments placés
   sur son plan) et garde compDe / compRang. */
const COMP_FORMES = ['belon', 'citerne', 'cuve', 'conique'];
const COMP_MAX = 12;
// zone du dessin où se partagent les compartiments : [x0, x1, y0, y1, sens] (h : côte à côte, v : étages, le 1er en haut)
const COMP_GEO = { belon: [6, 74, 14, 47, 'h'], citerne: [7, 133, 18, 60, 'h'], cuve: [10, 70, 14, 88, 'v'], conique: [14, 66, 14, 88, 'v'] };
const compEst = (c) => !!(c && c.compDe);
const compParent = (db, c) => (c && c.compDe ? ((db && db.contenants) || []).find((x) => x && x.id === c.compDe) || null : null);
function compDe(db, parentId) {
  return ((db && db.contenants) || []).filter((c) => c && c.compDe && c.compDe === parentId).sort((a, b) => num(a.compRang) - num(b.compRang) || frCompareNum(a.nom, b.nom));
}
// identifiants des cadres (contenants qui portent au moins un compartiment)
function compCadres(db) { const S = new Set(); ((db && db.contenants) || []).forEach((c) => { if (c && c.compDe) S.add(c.compDe); }); return S; }
const contEstCadre = (db, c) => !!(c && !c.compDe && ((db && db.contenants) || []).some((x) => x && x.compDe === c.id));
// exclu des calculs du plan de cave : masqué du plan, ou compartiment (dessiné dans son cadre)
const contPlanExclu = (c) => contHorsPlan(c) || compEst(c);
// le type choisi a une forme qui peut porter des compartiments
function compPossible(db, typeId) { const t = ((db && db.lists && db.lists.typesContenant) || []).find((x) => x && x.id === typeId); return COMP_FORMES.includes(typeFormeDe(t)); }
// libellé d'un compartiment : son nom s'il commence par celui du cadre (« Belon 3 · 1 »), sinon « Cadre › Nom »
function compLibelle(db, c) {
  const p = compParent(db, c); if (!p) return (c && c.nom) || '—';
  return norm(c.nom).startsWith(norm(p.nom)) ? c.nom : `${p.nom} › ${c.nom}`;
}
// nom court sous son cadre : le nom sans celui du cadre (« Belon 3 · 2 » → « 2 »), « Compartiment n » s'il ne reste que son rang
function compCourt(db, c) {
  const p = compParent(db, c); if (!p) return (c && c.nom) || '—';
  const reste = norm(c.nom).startsWith(norm(p.nom)) ? String(c.nom).slice(String(p.nom).length).replace(/^[\s·\-–—›:.,/]+/, '').trim() : c.nom;
  return !reste || reste === String(num(c.compRang)) ? `Compartiment ${num(c.compRang) || reste}` : reste;
}
// nom proposé pour le compartiment n
function compNomPropose(db, nomCadre, n, pris) {
  const base = String(nomCadre || '').trim() || 'Compartiment'; const P = new Set((pris || []).map((x) => norm(x)));
  let nom = `${base} · ${n}`; let k = n; while (nameTaken(db.contenants || [], nom) || P.has(norm(nom))) { k += 1; nom = `${base} · ${k}`; if (k > n + 200) break; }
  return nom;
}
// volume du cadre : son contenu propre (écrit par une version antérieure) et celui de ses compartiments
function compVolCadre(db, R, c) { return (R.contVol[c.id] || 0) + sum(compDe(db, c.id), (x) => R.contVol[x.id] || 0); }
const compHistorique = (db, id) => (db.ops || []).some((o) => JSON.stringify(o).includes(`"${id}"`)) || (db.analyses || []).some((a) => a && a.contenantId === id) || (db.hygiene || []).some((h) => hygVise(h, 'contenant', id)) || contDocs(db, id).length > 0 || refsPendantes(db, 'contenant', id).total > 0;

// contrôle des lignes de compartiments d'un cadre → { lignes } | { msg, champ }
function compLignesNorm(db, parentId, lignes, nomCadre) {
  const L = (Array.isArray(lignes) ? lignes : []).filter((x) => x && typeof x === 'object');
  if (!L.length) return { lignes: [] };
  if (L.length < 2) return { msg: 'Au moins deux compartiments (ou aucun).', champ: 'comps' };
  if (L.length > COMP_MAX) return { msg: `Au plus ${COMP_MAX} compartiments.`, champ: 'comps' };
  const vus = new Set(); const out = [];
  for (let i = 0; i < L.length; i += 1) {
    const x = L[i]; const nom = String(x.nom || '').trim();
    if (!nom) return { msg: `Compartiment ${i + 1} : nom obligatoire.`, champ: `comps.${i}.nom` };
    if (nom.length > CONT_NOM_MAX) return { msg: `Compartiment ${i + 1} : ${CONT_NOM_MAX} caractères au plus.`, champ: `comps.${i}.nom` };
    if (norm(nom) === norm(nomCadre || '')) return { msg: `Compartiment ${i + 1} : choisissez un autre nom que celui du contenant.`, champ: `comps.${i}.nom` };
    if (vus.has(norm(nom))) return { msg: `Compartiment ${i + 1} : « ${nom} » est déjà donné à un autre compartiment.`, champ: `comps.${i}.nom` };
    const exclure = x.id || ''; if ((db.contenants || []).some((c) => c && c.id !== exclure && c.id !== parentId && norm(c.nom) === norm(nom))) return { msg: `Compartiment ${i + 1} : le nom « ${nom} » est déjà utilisé : il doit être unique.`, champ: `comps.${i}.nom` };
    if (!(num(x.volMax) > 0)) return { msg: `Compartiment ${i + 1} : capacité supérieure à 0 L obligatoire.`, champ: `comps.${i}.volMax` };
    if (x.id && !(db.contenants || []).some((c) => c && c.id === x.id && c.compDe === parentId)) return { msg: `Compartiment ${i + 1} introuvable.`, champ: `comps.${i}.nom` };
    vus.add(norm(nom)); out.push({ id: x.id || '', nom, volMax: num(x.volMax) });
  }
  return { lignes: out };
}
// le cadre contient-il du vin ou une liqueur (état complet de la base) ?
function compCadreContenu(db, id) {
  const R = replay(db); const vin = sum(Object.values(R.portions || {}).filter((p) => p.contenantId === id), (p) => p.vol);
  return vin + (((R.contLiq || {})[id] || {}).vol || 0);
}
// le cadre suit ses compartiments (capacité) ; ses compartiments suivent le cadre (site, type, matière, archivage)
function compsSuivre(db, parent) {
  const C = compDe(db, parent.id); if (!C.length) return;
  C.forEach((x) => { x.siteId = parent.siteId; x.type = parent.type; x.matiere = parent.matiere; if (parent.statut === 'archive') x.statut = 'archive'; delete x.zoneId; });
  const actifs = C.filter((x) => x.statut !== 'archive'); parent.volMax = r2(sum(actifs.length ? actifs : C, (x) => num(x.volMax)));
}
// compartiments d'un cadre enregistrés (créés, modifiés, retirés) — appelé par contSave quand s.compartiments est donné
function compsAppliquer(db, parent, lignes) {
  if (compEst(parent) && !(Array.isArray(lignes) && lignes.length)) return okr({ n: 0, retires: 0 });
  if (compEst(parent)) return fail('Un compartiment ne peut pas avoir lui-même des compartiments.', { champ: 'comps' });
  const n = compLignesNorm(db, parent.id, lignes, parent.nom); if (n.msg) return fail(n.msg, { champ: n.champ });
  const avant = compDe(db, parent.id);
  if (n.lignes.length && !compPossible(db, parent.type)) return fail('Seuls un belon, une citerne ou une cuve (à étages) peuvent avoir des compartiments.', { champ: 'type' });
  if (n.lignes.length && !avant.length && compCadreContenu(db, parent.id) > VOL_TOLERANCE_L) return fail(`« ${parent.nom} » contient du vin : videz-le d’abord par un transfert, puis ajoutez ses compartiments.`, { champ: 'comps' });
  const gardes = new Set(n.lignes.map((x) => x.id).filter(Boolean));
  for (const x of avant) if (!gardes.has(x.id) && compHistorique(db, x.id)) return fail(`Le compartiment « ${x.nom} » a un historique : il ne peut pas être retiré (archivez-le dans sa fiche).`, { champ: 'comps' });
  const retires = new Set(avant.filter((x) => !gardes.has(x.id)).map((x) => x.id));
  if (retires.size) { db.contenants = db.contenants.filter((c) => !retires.has(c.id)); (db.baremes || []).forEach((b) => { if (retires.has(b.contenantId)) b.contenantId = ''; }); }
  n.lignes.forEach((x, i) => {
    const c = x.id ? db.contenants.find((k) => k.id === x.id) : null;
    if (c) { c.nom = x.nom; c.volMax = x.volMax; c.compRang = i + 1; return; }
    db.contenants.push({ id: nid(db, 'ct'), nom: x.nom, type: parent.type, matiere: parent.matiere, annee: parent.annee || null, volMax: x.volMax, statut: parent.statut || 'actif', notes: '', siteId: parent.siteId, ...(parent.fabricant ? { fabricant: parent.fabricant } : {}), x: null, y: null, compDe: parent.id, compRang: i + 1 });
  });
  compsSuivre(db, parent);
  return okr({ n: n.lignes.length, retires: retires.size });
}

// contrôle de saisie (appelé par opVolumesControle) : le vin va dans un compartiment, jamais dans son cadre → { msg, champ } | null
function compSaisieControle(db, spec, old) {
  if (!spec) return null; const C = compCadres(db); if (!C.size) return null;
  const noms = (id) => compDe(db, id).filter((x) => x.statut !== 'archive').map((x) => x.nom).join(', ');
  const nomDe = (id) => ((db.contenants || []).find((c) => c.id === id) || {}).nom || '—';
  const msg = (id) => `« ${nomDe(id)} » a des compartiments : choisissez celui qui reçoit le vin (${noms(id)}).`;
  if (spec.type === 'preparation' && spec.contenantId && C.has(spec.contenantId) && (!old || old.contenantId !== spec.contenantId)) return { msg: msg(spec.contenantId), champ: 'contenantId' };
  if (spec.type === 'alimentation' && spec.versContenantId && C.has(spec.versContenantId) && (!old || old.versContenantId !== spec.versContenantId)) return { msg: msg(spec.versContenantId), champ: 'versContenantId' };
  const D = liqDestinations(spec).filter((d) => C.has(d.cid)); if (!D.length) return null;
  if (old && JSON.stringify(liqDestinations(old)) === JSON.stringify(liqDestinations(spec))) return null; // opération d'une version antérieure corrigée sans changer ses destinations
  return { msg: msg(D[0].cid), champ: D[0].champ };
}

// régions des compartiments dans le dessin du cadre (unités du viewBox) : [{ c, x, y, w, h, sens }]
function compRegions(db, cadre) {
  const forme = formeOf(db, cadre); const g = COMP_GEO[forme]; const C = compDe(db, cadre.id); if (!g || !C.length) return [];
  const [x0, x1, y0, y1, sens] = g; const tot = sum(C, (x) => Math.max(num(x.volMax), 1)) || 1; let acc = 0;
  return C.map((c) => {
    const part = Math.max(num(c.volMax), 1) / tot; const a = acc; acc += part;
    return sens === 'h' ? { c, x: x0 + a * (x1 - x0), y: y0, w: part * (x1 - x0), h: y1 - y0, sens } : { c, x: x0, y: y0 + a * (y1 - y0), w: x1 - x0, h: part * (y1 - y0), sens };
  });
}
// options d'une liste de contenants : les cadres remplacés par leurs compartiments, à leur place
function compOrdonner(db, liste) {
  const cad = compCadres(db); const vus = new Set(liste.map((c) => c.id)); const out = [];
  liste.forEach((c) => {
    if (compEst(c) && cad.has(c.compDe) && vus.has(c.compDe)) return; // rangé sous son cadre
    if (cad.has(c.id)) { compDe(db, c.id).forEach((x) => { if (vus.has(x.id)) out.push(x); }); return; }
    out.push(c);
  });
  return out;
}
