/* ============ CODIFICATION — EXEMPLE FICTIF DE L'APERÇU ET MODÈLES DE L'EXPLOITATION (0.63.0-alpha.1, choix validés) ============
   1. Aperçu en direct sur un « Exemple fictif » réglable (choix validé) : aucune donnée lue dans la base (utile sur une base vide) —
      cépages de la cuvée et des tailles en %, millésimes en %, revendication, fraction, couleur, n° de marc, n° interne du partenaire,
      dosage, nombre de cols, code de l'étape précédente, code du fournisseur. codifFictifDefaut(db, stade) → valeurs proposées,
      codifCtxFictif(db, stade, f) → contexte de codifGenerer.
   2. Modèles de l'exploitation (choix validé « dans la base, jamais dans le code ») : db.codifModelesExpl = [{ id, nom, desc, regles
      [{ stade, briques ('@cle' = table du modèle), unicite, note, exemple }], tables [{ cle, nom, source, lignes [{ cle?, par?, libelle,
      code }] }], par, le, maj }] — proposés à chaque stade dans « D'après un modèle » (codifModelesExplPour, id « expl:<id>:<stade> »),
      chargés par codifModeleCharger (tables reprises par leur nom ou créées), importés d'un fichier JSON (format CODIF_MODELE_FORMAT),
      exportés, ou enregistrés depuis les règles en vigueur. Synchronisés (SYNC_NOMS) ; droits : paramètres (GARDE_PARAMS). */

/* ---------- 1. exemple fictif ---------- */
const CODIF_FICTIF_PARENTS = { fraction: 'P{aa}-01', tirage: 'AS{aa}-01', degorgement: 'T{aa}-01', habillage: 'LF-{aa}-001', expedition: 'H{aa}-001', vinification: 'M{aa}-01', cuve: 'M{aa}-01', assemblage: 'M{aa}-01', mise: 'M{aa}-01', goutte: 'V{aa}-01', presse: 'V{aa}-01' };
// valeurs proposées : premier cépage de la liste en cuvée, millésime de l'année, première revendication, fraction de rôle cuvée
// 0.69.0-alpha.1 : cépages de l'exemple cohérents avec le Vignoble — ceux des parcelles d'abord (du plus planté au moins planté),
// puis ceux des vignobles du profil (Merlot et Cabernet à Bordeaux, plus de Chardonnay par défaut), jamais « Autre (…) » ni masqués
function codifFictifCepages(db) {
  const L = ((db && db.lists && db.lists.cepages) || []).filter((c) => c && c.id && !c.masque && !/^autre\b/i.test(String(c.label || '').trim()) && c.id !== 'autre');
  const surf = {}; ((db && db.parcelles) || []).forEach((p) => { if (p && p.cepageId && !p.masque) { const L = parcelleCepages(p); L.forEach((c) => { surf[c] = (surf[c] || 0) + (num(p.surface) || 1) / L.length; }); } }); // 0.71.0-alpha.1 : complantation
  let regs = []; try { regs = typeof profilRegions === 'function' ? profilRegions(db) : []; } catch (e) { regs = []; }
  const duVignoble = []; (regs || []).forEach((r) => { const def = typeof profilRegionDef === 'function' ? profilRegionDef(r) : null; ((def && def.cepages) || []).forEach((c) => { const id = Array.isArray(c) ? c[0] : c && c.id; if (id && !duVignoble.includes(id)) duVignoble.push(id); }); });
  const rang = (c) => (surf[c.id] ? -1e9 - surf[c.id] : duVignoble.includes(c.id) ? duVignoble.indexOf(c.id) : 1e6 + L.indexOf(c));
  const prop = L.filter((c) => surf[c.id] || duVignoble.includes(c.id)); return (prop.length ? prop : L).slice().sort((a, b) => rang(a) - rang(b));
}
function codifFictifDefaut(db, stade) {
  const ceps = codifFictifCepages(db); const an = String(yearOf(todayISO()));
  const frs = typeof fracPress === 'function' ? fracPress(db) : []; const frC = (frs.find((f) => fracRole(db, f.id) === 'cuvee') || frs[0] || {}).id || '';
  const q = (typeof qualifList === 'function' ? qualifList(db) : []).find((x) => x && !x.masque) || { id: 'conv' };
  const p = CODIF_FICTIF_PARENTS[stade];
  // cuvée : deux cépages (60 / 40) quand le vignoble en compte plusieurs ; tailles : un cépage noir s'il existe une fraction « taille »
  const cuvee = ceps.length > 1 ? { [ceps[0].id]: 60, [ceps[1].id]: 40 } : ceps[0] ? { [ceps[0].id]: 100 } : {};
  const avecTailles = !['marc', 'fraction', 'mout_recu', 'vendange_cuve', 'goutte', 'presse'].includes(stade) && frs.some((f) => fracRole(db, f.id) === 'taille');
  const noir = avecTailles ? ceps.find((c) => typeof cepageEstBlanc === 'function' && !cepageEstBlanc(db, c.id) && !(c.id in cuvee)) || ceps.find((c) => typeof cepageEstBlanc === 'function' && !cepageEstBlanc(db, c.id)) : null;
  return { cuvee, tailles: noir ? { [noir.id]: 100 } : {}, millesimes: { [an]: 100 }, qualif: q.id, fractionId: frC, couleur: (typeof couleurDefaut === 'function' ? couleurDefaut(db) : '') || '',
    marc: 12, apporteurNum: '5', apporteurIdent: '', dosage: 7, nb: 1000, nbCartons: 0, parent: p ? p.replace('{aa}', an.slice(2)) : '', codeFournisseur: '', choix: {} };
}
// contexte de codifGenerer d'après l'exemple fictif (rien n'est lu dans la base hormis les listes)
function codifCtxFictif(db, stade, f0, date, heure) {
  const f = { ...codifFictifDefaut(db, stade), ...(f0 || {}) }; const cep = {}; const frac = {}; const cepfrac = {};
  const frC = f.fractionId || ''; const frT = ((typeof fracPress === 'function' ? fracPress(db) : []).find((x) => fracRole(db, x.id) === 'taille') || {}).id || '';
  const ajoute = (m, role) => Object.keys(m || {}).forEach((c) => { const v = num(m[c]); if (!(v > 0)) return; cep[c] = (cep[c] || 0) + v; const fr = role === 'taille' ? frT : frC; if (fr) { frac[fr] = (frac[fr] || 0) + v; cepfrac[`${c}|${fr}`] = (cepfrac[`${c}|${fr}`] || 0) + v; } });
  ajoute(f.cuvee, 'cuvee'); ajoute(f.tailles, 'taille');
  const mil = {}; Object.keys(f.millesimes || {}).forEach((m) => { if (/^\d{4}$/.test(m) && num(f.millesimes[m]) > 0) mil[m] = num(f.millesimes[m]); });
  const parent = String(f.parent || '').trim();
  return { date: isoOK(date) ? date : todayISO(), heure: heure || '', choix: f.choix || {}, comp: { cepages: cep, fractions: frac, qualifs: { [f.qualif || 'conv']: 1 } }, cepfrac, millesimes: mil,
    qualif: f.qualif || 'conv', couleur: f.couleur || '', fractionId: ['fraction', 'mout_recu'].includes(stade) ? frC : '', marc: hasNum(f.marc) ? num(f.marc) : '', dosage: f.dosage, nb: f.nb, nbCartons: f.nbCartons,
    codeFournisseur: f.codeFournisseur || '', fictif: { apporteurNum: f.apporteurNum ?? '', apporteurIdent: f.apporteurIdent ?? '' }, ...(parent ? { parent: { code: parent, codif: null } } : {}), exclure: [] };
}

/* ---------- 2. modèles de l'exploitation ---------- */
const CODIF_MODELE_FORMAT = 'oenotrack-modele-codification';
const codifModelesExpl = (db) => (Array.isArray(db && db.codifModelesExpl) ? db.codifModelesExpl.filter((m) => m && m.id) : []);
const codifModeleExplDef = (db, id) => codifModelesExpl(db).find((m) => m.id === id) || null;
// modèles d'un stade : une entrée par règle du modèle pour ce stade (id « expl:<modèle>:<stade> »)
function codifModelesExplPour(db, stade) {
  return codifModelesExpl(db).flatMap((m) => (m.regles || []).filter((r) => r && r.stade === stade).map((r) => ({ id: `expl:${m.id}:${stade}`, expl: m.id, label: m.nom, exemple: r.exemple || '', desc: r.note || m.desc || '', stades: [stade],
    tables: (m.tables || []).filter((t) => codifPropTablesUtilisees(r.briques).includes(t.cle)), briques: r.briques, unicite: r.unicite })));
}
const codifModeleExplDe = (db, id) => { const m = /^expl:([^:]+):(.+)$/.exec(String(id || '')); return m ? codifModelesExplPour(db, m[2]).find((x) => x.expl === m[1]) || null : null; };
// contrôle d'un modèle reçu (fichier) → modèle propre ou erreur ; les briques sont contrôlées au chargement (tables résolues)
function codifModeleExplNorm(m0) {
  const m = m0 && typeof m0 === 'object' ? m0 : {}; const nom = String(m.nom || '').trim().slice(0, 80); if (!nom) return fail('Le modèle n’a pas de nom.');
  const regles = []; const vus = new Set();
  for (const r of Array.isArray(m.regles) ? m.regles : []) {
    if (!r || !codifStadeDef(r.stade) || codifStadeDef(r.stade).perso) return fail(`Stade inconnu dans le modèle (${(r && r.stade) || '?'}).`);
    if (vus.has(r.stade)) return fail(`Deux règles pour le même stade dans le modèle (${r.stade}).`); vus.add(r.stade);
    if (!Array.isArray(r.briques) || !r.briques.length) return fail(`Règle vide dans le modèle (${r.stade}).`);
    regles.push({ stade: r.stade, briques: clone(r.briques), ...(['refus', 'avert', 'aucune'].includes(r.unicite) ? { unicite: r.unicite } : {}), note: String(r.note || '').slice(0, 300), exemple: String(r.exemple || '').slice(0, 60) });
  }
  if (!regles.length) return fail('Le modèle ne contient aucune règle.');
  const tables = (Array.isArray(m.tables) ? m.tables : []).filter((t) => t && t.cle && t.nom).map((t) => ({ cle: String(t.cle), nom: String(t.nom).slice(0, 80), source: String(t.source || 'libre'), ...(t.par ? { par: t.par } : {}),
    lignes: (Array.isArray(t.lignes) ? t.lignes : []).filter(Boolean).map((l) => ({ ...(l.cle !== undefined ? { cle: String(l.cle) } : {}), ...(l.par ? { par: String(l.par) } : {}), libelle: String(l.libelle || '').slice(0, 120), code: String(l.code ?? '').slice(0, 20) })) }));
  const manque = uniq(regles.flatMap((r) => codifPropTablesUtilisees(r.briques))).filter((c) => !tables.some((t) => t.cle === c)); if (manque.length) return fail(`Table absente du modèle (${manque.join(', ')}).`);
  return okr({ modele: { nom, desc: String(m.desc || '').slice(0, 400), regles, tables } });
}
// import d'un fichier : un modèle du même nom est remplacé (identifiant gardé)
function codifModeleExplImporter(db, obj, opts) {
  opts = opts || {}; const o = obj && typeof obj === 'object' ? obj : null;
  if (!o || o.format !== CODIF_MODELE_FORMAT || !o.modele) return fail('Ce fichier n’est pas un modèle de codification d’Œnotrack.');
  const r = codifModeleExplNorm(o.modele); if (!r.ok) return r;
  if (!Array.isArray(db.codifModelesExpl)) db.codifModelesExpl = [];
  const ex = db.codifModelesExpl.find((x) => x && norm(x.nom).trim() === norm(r.modele.nom).trim()); const le = new Date().toISOString();
  if (ex) { Object.assign(ex, r.modele, { maj: le, par: opts.par || '' }); return okr({ id: ex.id, remplace: true, regles: r.modele.regles.length }); }
  let id = nid(db, 'cmod'); while (db.codifModelesExpl.some((x) => x && x.id === id)) id = nid(db, 'cmod');
  db.codifModelesExpl.push({ id, ...r.modele, par: opts.par || '', le, maj: le }); return okr({ id, remplace: false, regles: r.modele.regles.length });
}
function codifModeleExplExporter(db, id) {
  const m = codifModeleExplDef(db, id); if (!m) return fail('Modèle introuvable.');
  return okr({ fichier: { format: CODIF_MODELE_FORMAT, version: 1, exporteLe: new Date().toISOString(), modele: { nom: m.nom, desc: m.desc || '', regles: clone(m.regles || []), tables: clone(m.tables || []) } } });
}
function codifModeleExplSupprimer(db, id) {
  if (!codifModeleExplDef(db, id)) return fail('Modèle introuvable.'); db.codifModelesExpl = codifModelesExpl(db).filter((m) => m.id !== id); return okr();
}
// règles en vigueur à une date → nouveau modèle (tables utilisées copiées, référencées par « @<id de table> »)
function codifModeleExplDepuisRegles(db, nom, opts) {
  opts = opts || {}; const n = String(nom || '').trim(); if (!n) return fail('Donnez un nom au modèle.'); const date = isoOK(opts.date) ? opts.date : todayISO();
  const regles = []; const ids = new Set();
  CODIF_STADES.forEach((st) => { const v = codifVersion(db, st.id, date); if (!v) return; const B = codifBriquesMap(clone(v.briques), (b) => { const x = { ...b }; if (x.tableId) { ids.add(x.tableId); x.tableId = `@${x.tableId}`; } if (x.si && String(x.si.variable || '').startsWith('choix:')) { const t = x.si.variable.slice(6); ids.add(t); x.si = { ...x.si, variable: `choix:@${t}` }; } return x; });
    regles.push({ stade: st.id, briques: B, unicite: (codifRegleDe(db, st.id) || {}).unicite || 'refus', note: v.note || '' }); });
  if (!regles.length) return fail('Aucune règle en vigueur à enregistrer comme modèle.');
  const tables = [...ids].map((id) => codifTable(db, id)).filter(Boolean).map((t) => ({ cle: t.id, nom: t.nom, source: t.source || 'libre', lignes: (t.lignes || []).map((l) => ({ cle: l.cle, libelle: l.libelle, code: l.code })) }));
  return codifModeleExplImporter(db, { format: CODIF_MODELE_FORMAT, modele: { nom: n, desc: String(opts.desc || ''), regles, tables } }, opts);
}
// tout le modèle → propositions pour la revue stade par stade (CodifRevue) ; stades déjà réglés signalés par la revue
function codifModeleExplPropositions(db, id) {
  const m = codifModeleExplDef(db, id); if (!m) return fail('Modèle introuvable.');
  return okr({ propositions: (m.regles || []).map((r) => ({ stade: r.stade, briques: clone(r.briques), note: r.note || m.nom, source: 'modele' })), tables: (m.tables || []).map((t) => ({ cle: t.cle, ...(t.par ? codifTableModeleResoudre(db, t) : { nom: t.nom, source: t.source || 'libre', lignes: (t.lignes || []).map((l) => ({ ...l })) }) })) });
}
