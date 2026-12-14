/* ============ EXPORT / IMPORT DU CATALOGUE DES OPÉRATIONS (0.118.0-alpha.1, audit des opérations OP56, lot 7) ============
   Demande de l'exploitation du 14/12/2026, choix validés : le fichier contient les opérations de l'exploitation, les réglages des
   opérations d'origine (seulement ce qui diffère d'Œnotrack) et les formulaires personnalisés (conditions comprises) ; à l'import, revue à
   cocher (ajout, remplacement, identique, refus) — rien n'est changé sans validation, tout ou rien ; équipements : seuls les types passent,
   les équipements choisis un par un sont gardés par leur nom et rattachés à ceux du même nom dans l'autre base.
   Fichier : { format: 'oenotrack-catalogue-operations', version: 1, appVersion, le, operations [...], formulaires [{ id, champs, perso }] }.
   Aucune donnée de l'exploitation (lots, cuves, partenaires) n'y figure. */
const CAT_ECHANGE_FORMAT = 'oenotrack-catalogue-operations';
const CAT_ECHANGE_VERSION = 1;
const CAT_ECHANGE_MAX_OCTETS = 2000000;
const CAT_ECHANGE_CHAMPS = ['label', 'groupe', 'icone', 'aide', 'motif', 'masque', 'menu', 'couleurs', 'phases', 'stadeAuto', 'equipements', 'ensuite', 'sortie'];
const catEchJ = (x) => JSON.stringify(x === undefined ? null : x);
// réglages d'une opération à exporter (équipements par leur nom)
function catEchOp(db, o) {
  const x = {}; CAT_ECHANGE_CHAMPS.forEach((k) => { if (o[k] !== undefined) x[k] = clone(o[k]); });
  if (x.equipements) { const E = (db.lists && db.lists.equipements) || []; x.equipements = { types: x.equipements.types || [], noms: (x.equipements.ids || []).map((id) => (E.find((e) => e && e.id === id) || {}).label).filter(Boolean) }; }
  return x;
}
function catalogueExporter(db, maintenant) {
  const D = DEFAULT_OPERATIONS(); const ops = [];
  opList(db).forEach((o) => {
    if (!o || !o.id) return; const r = catEchOp(db, o);
    if (o.custom) { ops.push({ id: o.id, base: o.base, custom: true, ...r }); return; }
    const d = D.find((y) => y.id === o.id); if (!d) return; const dr = catEchOp(db, d); const diff = {};
    CAT_ECHANGE_CHAMPS.forEach((k) => { if (catEchJ(r[k]) !== catEchJ(dr[k])) diff[k] = r[k] === undefined ? null : r[k]; });
    // « Débourbage à froid » masqué par Œnotrack lui-même (0.117.0-alpha.1) : ce n'est pas un réglage de l'exploitation
    if (o.id === 'debourbage_froid' && diff.masque === true && ((db.settings || {}).ops117 || {}).masque) delete diff.masque;
    if (Object.keys(diff).length) ops.push({ id: o.id, ...diff });
  });
  const ids = new Set(opList(db).map((o) => o.id));
  const formulaires = (db.formulaires || []).filter((f) => f && f.id && (ids.has(f.id) || FORMULAIRES_HORS_CATALOGUE[f.id])).map((f) => ({ id: f.id, champs: clone(f.champs || {}), perso: clone(f.perso || []) }));
  return { format: CAT_ECHANGE_FORMAT, version: CAT_ECHANGE_VERSION, appVersion: APP_VERSION, le: maintenant || new Date().toISOString(), operations: ops, formulaires };
}
// lecture d'un fichier (texte) → { ok, data } ou refus
function catalogueLire(texte) {
  if (String(texte || '').length > CAT_ECHANGE_MAX_OCTETS) return fail('Fichier trop volumineux pour un catalogue d’opérations.');
  let o; try { o = JSON.parse(texte); } catch (e) { return fail('Ce fichier n’est pas un catalogue d’opérations d’Œnotrack.'); }
  if (!o || o.format !== CAT_ECHANGE_FORMAT || !Array.isArray(o.operations)) return fail('Ce fichier n’est pas un catalogue d’opérations d’Œnotrack.');
  if (num(o.version) > CAT_ECHANGE_VERSION) return fail('Ce catalogue a été exporté par une version plus récente d’Œnotrack : mettez l’application à jour pour l’importer.');
  return okr({ data: { ...o, operations: o.operations.filter((x) => x && typeof x === 'object' && x.id), formulaires: Array.isArray(o.formulaires) ? o.formulaires.filter((x) => x && x.id) : [] } });
}
// comparaison d'un champ : les équipements se comparent par leur nom sans tenir compte de la casse, et seulement ceux qui existent
// dans cette base (rattachés par leur nom à l'import, les autres laissés)
function catEchEgal(db, k, a, b) {
  const E = ((db.lists && db.lists.equipements) || []).filter(Boolean).map((e) => norm(e.label));
  const v = (x) => (x === undefined ? null : (k === 'equipements' && x && typeof x === 'object' ? { types: x.types || [], noms: uniq((x.noms || []).map((n) => norm(n)).filter((n) => E.includes(n))) } : x));
  return catEchJ(v(a)) === catEchJ(v(b));
}
// revue : une ligne par opération et par formulaire — action ajout | remplacement | identique | refus ; cible = identifiant dans cette base
function catalogueAnalyser(db, data) {
  const L = opList(db); const D = DEFAULT_OPERATIONS(); const lignes = []; const carte = {}; const refusees = new Set();
  (data.operations || []).forEach((x) => {
    const cle = `op:${x.id}`; refusees.add(x.id); const lab = String(x.label || (D.find((y) => y.id === x.id) || {}).label || x.id);
    if (!x.custom) {
      const cur = L.find((y) => y.id === x.id) || D.find((y) => y.id === x.id); if (!cur) { lignes.push({ cle, kind: 'op', id: x.id, label: lab, action: 'refus', motif: 'Opération d’origine inconnue de cette version.' }); return; }
      carte[x.id] = x.id; refusees.delete(x.id); const r = catEchOp(db, cur); const egal = Object.keys(x).filter((k) => k !== 'id').every((k) => catEchEgal(db, k, r[k], x[k]));
      lignes.push({ cle, kind: 'op', id: x.id, cible: x.id, label: cur.label, action: egal ? 'identique' : 'remplacement', origine: true }); return;
    }
    if (!opComportementsTous().some((c) => c[0] === x.base)) { lignes.push({ cle, kind: 'op', id: x.id, label: lab, action: 'refus', motif: 'Comportement inconnu de cette version.' }); return; }
    const parId = L.find((y) => y.id === x.id && y.custom && y.base === x.base); const parNom = L.find((y) => norm(y.label) === norm(lab));
    const cible = parId || (parNom && parNom.custom && parNom.base === x.base ? parNom : null);
    if (!cible && parNom) { lignes.push({ cle, kind: 'op', id: x.id, label: lab, action: 'refus', motif: `Une opération « ${parNom.label} » existe déjà dans cette base.` }); return; }
    if (cible) { carte[x.id] = cible.id; refusees.delete(x.id); const r = catEchOp(db, cible); const egal = Object.keys(x).filter((k) => !['id', 'base', 'custom'].includes(k)).every((k) => catEchEgal(db, k, r[k], x[k])); lignes.push({ cle, kind: 'op', id: x.id, cible: cible.id, label: lab, action: egal ? 'identique' : 'remplacement' }); return; }
    carte[x.id] = null; refusees.delete(x.id); lignes.push({ cle, kind: 'op', id: x.id, label: lab, action: 'ajout' });
  });
  (data.formulaires || []).forEach((f) => {
    const cle = `form:${f.id}`;
    if (refusees.has(f.id)) { lignes.push({ cle, kind: 'form', id: f.id, label: String((data.operations || []).find((y) => y.id === f.id).label || f.id), action: 'refus', motif: 'Son opération est refusée.' }); return; }
    const cible = carte[f.id] !== undefined ? carte[f.id] : (opDef(db, f.id) || FORMULAIRES_HORS_CATALOGUE[f.id] ? f.id : undefined);
    const lab = (opDef(db, f.id) || (data.operations || []).find((y) => y.id === f.id) || FORMULAIRES_HORS_CATALOGUE[f.id] || { label: f.id }).label;
    if (cible === undefined) { lignes.push({ cle, kind: 'form', id: f.id, label: lab, action: 'refus', motif: 'Opération introuvable : importez-la avec son formulaire.' }); return; }
    const cur = cible ? formulaireBrut(db, cible) : null; const egal = !!cur && catEchJ(cur.champs || {}) === catEchJ(f.champs || {}) && catEchJ(cur.perso || []) === catEchJ(f.perso || []);
    lignes.push({ cle, kind: 'form', id: f.id, cible: cible || null, label: lab, action: egal ? 'identique' : cur ? 'remplacement' : 'ajout', lie: cible ? '' : `op:${f.id}` });
  });
  return lignes.map((l) => ({ ...l, coche: l.action === 'ajout' || l.action === 'remplacement' }));
}
// import des lignes cochées (tout ou rien : à appeler dans act) → okr({ ajoutees, remplacees, formulaires })
function catalogueImporter(db, data, cles) {
  const C = new Set(cles || []); const lignes = catalogueAnalyser(db, data); const carte = {}; let ajoutees = 0; let remplacees = 0; let nForm = 0;
  const E = (db.lists && db.lists.equipements) || [];
  const eqDe = (x) => (x ? { types: x.types || [], ids: uniq((x.noms || []).map((n) => (E.find((e) => e && norm(e.label) === norm(n)) || {}).id).filter(Boolean)) } : undefined);
  lignes.filter((l) => l.kind === 'op' && l.cible).forEach((l) => { carte[l.id] = l.cible; });
  // 1. opérations (sans les enchaînements : ils visent peut-être des opérations ajoutées ensuite)
  for (const l of lignes.filter((y) => y.kind === 'op' && C.has(y.cle) && ['ajout', 'remplacement'].includes(y.action))) {
    const x = (data.operations || []).find((y) => y.id === l.id); const p = {}; CAT_ECHANGE_CHAMPS.forEach((k) => { if (k in x && k !== 'ensuite') p[k] = x[k] === null ? undefined : clone(x[k]); });
    if ('equipements' in x) p.equipements = x.equipements ? eqDe(x.equipements) : null;
    if (l.action === 'ajout') { const r = opCatSave(db, { base: x.base, label: x.label, ...p }); if (!r.ok) return fail(`« ${l.label} » : ${r.msg}`); carte[x.id] = r.id; ajoutees += 1; }
    else { const cur = opDef(db, l.cible); const r = opCatSave(db, { id: l.cible, ...p, label: p.label || cur.label }); if (!r.ok) return fail(`« ${l.label} » : ${r.msg}`); remplacees += 1; }
  }
  // 2. enchaînements (identifiants remis à ceux de cette base)
  for (const l of lignes.filter((y) => y.kind === 'op' && C.has(y.cle) && ['ajout', 'remplacement'].includes(y.action))) {
    const x = (data.operations || []).find((y) => y.id === l.id); if (!('ensuite' in x)) continue;
    const L = x.ensuite === null ? null : (x.ensuite || []).map((e) => ({ ...e, catId: carte[e.catId] || e.catId })).filter((e) => opDef(db, e.catId));
    const r = ensuiteSet(db, carte[x.id], L); if (!r.ok) return fail(`« ${l.label} » : ${r.msg}`);
  }
  // 3. formulaires (champs à planifier remis aux identifiants de cette base)
  for (const l of lignes.filter((y) => y.kind === 'form' && C.has(y.cle) && ['ajout', 'remplacement'].includes(y.action))) {
    const f = (data.formulaires || []).find((y) => y.id === l.id); const cible = l.cible || carte[l.id]; if (!cible) return fail(`Formulaire « ${l.label} » : importez aussi son opération.`);
    const perso = (f.perso || []).map((p) => (p && p.planifier ? { ...p, planifier: carte[p.planifier] || p.planifier } : p));
    const r = formulaireSave(db, cible, { champs: f.champs || {}, perso }); if (!r.ok) return fail(`Formulaire « ${l.label} » : ${r.msg}`); nForm += 1;
  }
  return okr({ ajoutees, remplacees, formulaires: nForm });
}
