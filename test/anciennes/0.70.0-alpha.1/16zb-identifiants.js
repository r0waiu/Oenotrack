/* ============ IDENTIFIANTS DE LA SOCIÉTÉ ET N° INTERNE DES PARTENAIRES (0.59.0-alpha.1, choix validés) ============
   Identifiants officiels de la société (choix « champs dédiés + impression ») : n° EVV (CVI), n° d’accise et n° de récoltant
   (CIVC, Champagne seulement) — une seule donnée, celle de la DRM (settings.drm.cvi / accise / civc) et des déclarations de tirage
   (settings.declarationTirage.codeRecoltant), lue et modifiée aussi dans Paramètres › Identité de la société ; le questionnaire
   y écrit déjà. Le texte libre « Identifiants officiels » (entreprise.identifiants) est gardé ; s’il est vide, les bons de pesée et
   de pressoir et l’audit impriment « EVV … · Accise … · CIVC … » (entrepriseIdentTexte).
   N° interne des partenaires (choix « proposé, modifiable ») : apporteur.numInterne, proposé à la création (préfixe et longueur
   réglables : settings.partenairesNum = { prefixe, chiffres }), modifiable, unique ; l’identifiant officiel (apporteur.ident) reste
   celui des bons de pesée. Les deux sont des données de la codification des lots (apporteurNum, apporteurIdent). Une version
   antérieure garde les champs (apporteurSave n’écrase que ce qu’il reçoit). */

/* ---------- identifiants de la société ---------- */
const ENTREPRISE_IDENTS = [
  { id: 'evv', label: 'N° EVV (CVI)', court: 'EVV', aide: 'Repris par la DRM et les déclarations de tirage.', max: 20 },
  { id: 'accise', label: 'N° d’accise', court: 'Accise', aide: 'Entrepositaire agréé : 13 caractères, 2 lettres puis 11 lettres ou chiffres (ex. FR012345E6789).', max: 13 },
  { id: 'recoltant', label: 'N° de récoltant (CIVC)', court: 'CIVC', aide: 'N° de ressortissant du Comité Champagne : DRM (CIVC) et déclarations de tirage (code récoltant).', max: 20, champagne: true },
];
function entrepriseIdentifiants(db) {
  const d = typeof drmReglage === 'function' ? drmReglage(db) : {}; const s = (db && db.settings && db.settings.declarationTirage) || {};
  return { evv: d.cvi || '', accise: d.accise || '', recoltant: String(s.codeRecoltant || '') || d.civc || '', civc: d.civc || '', codeRecoltant: String(s.codeRecoltant || '') };
}
// champs proposés : n° de récoltant seulement si la Champagne fait partie du Vignoble, ou s’il est déjà enregistré
const entrepriseIdentsChamps = (db) => { const v = entrepriseIdentifiants(db); return ENTREPRISE_IDENTS.filter((c) => !c.champagne || (typeof profilAChampagne === 'function' && profilAChampagne(db)) || !!v.recoltant); };
// enregistre un identifiant (même donnée que la DRM et les déclarations de tirage) ; le n° de récoltant remplit les deux
function entrepriseIdentifiantSet(db, id, valeur) {
  const v = String(valeur == null ? '' : valeur).trim(); const c = ENTREPRISE_IDENTS.find((x) => x.id === id); if (!c) return fail('Identifiant inconnu.');
  if (v.length > c.max) return fail(`${c.label} : ${c.max} caractères au plus.`, { champ: `ident:${id}` });
  if (id === 'evv') { const r = drmReglageSet(db, { cvi: v }); return r.ok ? okr() : { ...r, champ: 'ident:evv' }; }
  if (id === 'accise') { const r = drmReglageSet(db, { accise: v }); return r.ok ? okr() : fail(r.msg, { champ: 'ident:accise' }); }
  const r = drmReglageSet(db, { civc: v }); if (!r.ok) return fail(r.msg, { champ: 'ident:recoltant' });
  declarationTirageReglagesSet(db, { codeRecoltant: v }); return okr();
}
// texte imprimé (bons de pesée et de pressoir, audit) : texte libre de la société, sinon les identifiants enregistrés
function entrepriseIdentTexte(db) {
  const e = (db && db.entreprise) || {}; const t = String(e.identifiants || '').trim(); if (t) return t;
  const v = entrepriseIdentifiants(db);
  return [['EVV', v.evv], ['Accise', v.accise], ['CIVC', v.recoltant]].filter((x) => x[1]).map((x) => `${x[0]} ${x[1]}`).join(' · ');
}

/* ---------- n° interne des partenaires ---------- */
const PARTENAIRE_NUM_DEFAUT = { prefixe: 'P', chiffres: 3 };
function partenaireNumReglage(db) {
  const s = (db && db.settings && db.settings.partenairesNum) || {};
  const ch = Math.round(num(s.chiffres)); return { prefixe: s.prefixe === undefined ? PARTENAIRE_NUM_DEFAUT.prefixe : String(s.prefixe).slice(0, 10), chiffres: ch >= 1 && ch <= 8 ? ch : PARTENAIRE_NUM_DEFAUT.chiffres };
}
function partenaireNumReglageSet(db, s) {
  const prefixe = String((s && s.prefixe) == null ? '' : s.prefixe).trim(); const ch = Math.round(num(s && s.chiffres));
  if (prefixe.length > 10) return fail('Préfixe : 10 caractères au plus.', { champ: 'prefixe' });
  if (/\d$/.test(prefixe)) return fail('Le préfixe ne peut pas finir par un chiffre (le numéro le suit).', { champ: 'prefixe' });
  if (!(ch >= 1 && ch <= 8)) return fail('Longueur du numéro : de 1 à 8 chiffres.', { champ: 'chiffres' });
  db.settings.partenairesNum = { ...((db.settings && db.settings.partenairesNum) || {}), prefixe, chiffres: ch }; return okr();
}
const partenaireNumNorm = (x) => norm(String(x || '').trim()).replace(/\s+/g, '');
// n° pris par un autre partenaire
const partenaireNumPris = (db, v, saufId) => !!String(v || '').trim() && ((db && db.apporteurs) || []).some((a) => a && a.id !== saufId && partenaireNumNorm(a.numInterne) === partenaireNumNorm(v));
// n° suivant : plus grand numéro de même préfixe + 1 (les autres n° sont ignorés), jamais un n° déjà pris
function partenaireNumSuivant(db, reserves) {
  const g = partenaireNumReglage(db); const P = norm(g.prefixe); const L = [...((db && db.apporteurs) || []).map((a) => a && a.numInterne), ...(reserves || [])];
  let n = 0; L.forEach((x) => { const s = String(x || '').trim(); if (norm(s.slice(0, g.prefixe.length)) !== P) return; const m = s.slice(g.prefixe.length).match(/^0*(\d+)$/); if (m) n = Math.max(n, Number(m[1])); });
  for (let k = n + 1; k < n + 10000; k += 1) { const c = `${g.prefixe}${pad(k, g.chiffres)}`; if (!partenaireNumPris(db, c) && !(reserves || []).some((r) => partenaireNumNorm(r) === partenaireNumNorm(c))) return c; }
  return '';
}
// contrôle du n° saisi (apporteurSave) : '' accepté (pas de n°)
function partenaireNumControle(db, v, id) {
  const s = String(v == null ? '' : v).trim(); if (!s) return okr({ v: '' });
  if (s.length > 40) return fail('N° interne : 40 caractères au plus.', { champ: 'numInterne' });
  if (partenaireNumPris(db, s, id)) { const a = db.apporteurs.find((x) => x && x.id !== id && partenaireNumNorm(x.numInterne) === partenaireNumNorm(s)); return fail(`Le n° interne « ${s} » est déjà celui de ${a ? a.nom : 'un autre partenaire'}.`, { champ: 'numInterne' }); }
  return okr({ v: s });
}
// numérote les partenaires sans n° interne (ordre alphabétique) ; idempotente
function partenairesNumeroter(db) {
  const sans = ((db && db.apporteurs) || []).filter((a) => a && !String(a.numInterne || '').trim()).sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr'));
  sans.forEach((a) => { a.numInterne = partenaireNumSuivant(db); }); return okr({ n: sans.length });
}
const partenairesSansNum = (db) => ((db && db.apporteurs) || []).filter((a) => a && !String(a.numInterne || '').trim()).length;
