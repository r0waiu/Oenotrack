/* ============ ÉCHANTILLONS CODÉS ET FICHIER DU LABORATOIRE (0.108.0-alpha.1, étude des concurrents, lot A3 + E1) ============
   Choix validés par l'exploitation : « prélèvement + code » (un n° EC26-0001 par échantillon, étiquette à imprimer, repris tel quel
   par le laboratoire), « revue avant d'enregistrer » (ligne inconnue rattachée à la main, analyse déjà présente signalée et jamais
   remplacée), « les deux » (import générique : colonnes indiquées une fois et retenues pour le laboratoire ; format long d'export
   reconnu d'office).
   - db.echantillons = [{ id, code, date, heure?, lotId?, contenantId?, prepId?, demandes?, labo?, notes?, statut (ECH_STATUTS),
     envoyeLe?, recuLe?, numeroLabo?, analyseIds?, par, le, maj }] : une cuve (lot + contenant), un lot, ou une préparation
     (liqueur, levain) ; rien n'est déduit ni gardé d'autre ;
   - analyses : prepId (analyse d'une préparation, sans lot), echantillonId, numeroLabo (n° de l'échantillon au laboratoire), dossierLabo ;
   - settings.labos = { correspondances: { [libellé du laboratoire, normalisé]: id du paramètre | ECH_IGNORER }, formats: [{ id, nom,
     signature, forme: long | large, ligne (rang de l'en-tête), colonnes { echantillon, refs [], parametre, resultat, unite, date,
     dossier }, par, le }], par, le } — réglage commun (droit des Analyses ou des paramètres). */
const ECH_STATUTS = [['preleve', 'Prélevé', 'info'], ['envoye', 'Envoyé au laboratoire', 'warn'], ['recu', 'Résultats reçus', 'ok'], ['annule', 'Annulé', 'neutre']];
const ECH_STATUT_IDS = ECH_STATUTS.map((s) => s[0]);
const ECH_CODE_RE = /^EC(\d{2})-(\d{4,})$/;
const ECH_CODE_LIBRE_RE = /^[A-Za-z0-9][A-Za-z0-9 ._/-]{1,29}$/;
const ECH_DEMANDES_MAX = 200; const ECH_LABO_MAX = 80; const ECH_NOTES_MAX = 600; const ECH_LOT_MAX = 100;
const ECH_IGNORER = '-';
const LABO_FORMATS_MAX = 30; const LABO_CORR_MAX = 300;
const echantillons = (db) => (Array.isArray(db && db.echantillons) ? db.echantillons.filter((e) => e && e.id) : []);
const echDe = (db, id) => echantillons(db).find((e) => e.id === id) || null;
const echStatutDef = (s) => ECH_STATUTS.find((x) => x[0] === s) || ECH_STATUTS[0];
const echCodeCle = (c) => String(c || '').trim().toUpperCase().replace(/\s+/g, ' ');
// n° suivant de l'année de la date (EC26-0001, EC26-0002…) ; codes déjà réservés par la même saisie sautés
function echCodeSuivant(db, date, reserves) {
  const aa = String(isoOK(date) ? date : todayISO()).slice(2, 4); let max = 0;
  [...echantillons(db).map((e) => e.code), ...(reserves || [])].forEach((c) => { const m = ECH_CODE_RE.exec(echCodeCle(c)); if (m && m[1] === aa) max = Math.max(max, parseInt(m[2], 10)); });
  return `EC${aa}-${String(max + 1).padStart(4, '0')}`;
}
// cible d'un échantillon : préparation, sinon cuve (lot = le plus gros de la cuve à la date), sinon lot (cuve s'il n'en occupe qu'une)
function echCibleResoudre(db, s, date, champ) {
  const ch = champ || 'lotId';
  // 0.121.0-alpha.1 : essai d'assemblage (assemblage fictif) ou essai de dosage d'une séance
  const essai = essaiCible(s); if (essai) { const m = essaiCibleControle(db, essai); if (m) return { msg: m, champ: ch }; return { lotId: '', contenantId: '', prepId: '', fictifId: essai.fictifId || '', degId: essai.degId || '', degEchId: essai.degEchId || '' }; }
  const Rd = getR(db, isoOK(date) ? date : undefined); const RR = getR(db);
  if (s.prepId) { if (!(RR.preps || {})[s.prepId]) return { msg: 'Préparation introuvable.', champ: ch }; return { prepId: s.prepId, lotId: '', contenantId: '' }; }
  const portions = Object.values(Rd.portions || {}).filter((p) => p && p.vol > 0.0001);
  if (s.contenantId) {
    if (!(db.contenants || []).some((c) => c && c.id === s.contenantId)) return { msg: 'Contenant introuvable.', champ: ch };
    const ps = portions.filter((p) => p.contenantId === s.contenantId).sort((a, b) => b.vol - a.vol);
    const lotId = s.lotId || (ps[0] && ps[0].lotId) || ''; if (!lotId) return { msg: 'Ce contenant est vide à cette date : choisissez le lot prélevé.', champ: ch };
    if (!(RR.lots || {})[lotId]) return { msg: 'Lot introuvable.', champ: ch }; return { lotId, contenantId: s.contenantId, prepId: '' };
  }
  if (s.lotId) { if (!(RR.lots || {})[s.lotId]) return { msg: 'Lot introuvable.', champ: ch }; const cs = uniq(portions.filter((p) => p.lotId === s.lotId).map((p) => p.contenantId)); return { lotId: s.lotId, contenantId: cs.length === 1 ? cs[0] : '', prepId: '' }; }
  return { msg: 'Choisissez la cuve, le lot ou la préparation prélevée.', champ: ch };
}
const echHeureOk = (h) => !h || /^([01]\d|2[0-3]):[0-5]\d$/.test(String(h));
const echTexte = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
function echCodeControle(db, code, sauf, reserves, champ) {
  const c = echCodeCle(code); if (!ECH_CODE_LIBRE_RE.test(c)) return { msg: 'Code de l’échantillon : 2 à 30 lettres, chiffres, tirets ou points.', champ: champ || 'code' };
  if (echantillons(db).some((e) => e.id !== sauf && echCodeCle(e.code) === c) || (reserves || []).some((r) => echCodeCle(r) === c)) return { msg: `Le code ${c} est déjà pris par un autre échantillon.`, champ: champ || 'code' };
  return null;
}
// enregistrement d'un échantillon (nouveau ou modifié) ; s = { date, heure, code?, lotId?, contenantId?, prepId?, demandes, labo, notes }
function echantillonSave(db, s, id, uid, maintenant) {
  const x = s || {}; const old = id ? echDe(db, id) : null; if (id && !old) return fail('Échantillon introuvable.');
  if (!isoOK(x.date)) return fail('Date du prélèvement invalide.', { champ: 'date' });
  if (isLocked(db, x.date)) return fail('Cette date appartient à une campagne figée.', { champ: 'date' });
  if (!echHeureOk(x.heure)) return fail('Heure invalide (hh:mm).', { champ: 'heure' });
  const c = echCibleResoudre(db, x, x.date); if (c.msg) return fail(c.msg, { champ: c.champ });
  const code = echTexte(x.code, 30) ? echCodeCle(x.code) : (old ? old.code : echCodeSuivant(db, x.date));
  const k = echCodeControle(db, code, id); if (k) return fail(k.msg, { champ: k.champ });
  const le = maintenant || new Date().toISOString();
  const item = { code, date: x.date, heure: x.heure || '', lotId: c.lotId, contenantId: c.contenantId, prepId: c.prepId, fictifId: c.fictifId || '', degId: c.degId || '', degEchId: c.degEchId || '', demandes: echTexte(x.demandes, ECH_DEMANDES_MAX), labo: echTexte(x.labo, ECH_LABO_MAX), notes: echTexte(x.notes, ECH_NOTES_MAX), maj: le };
  if (old) { Object.assign(old, item); return okr({ id, code }); }
  if (!Array.isArray(db.echantillons)) db.echantillons = [];
  const nid0 = nid(db, 'ec'); db.echantillons.push({ id: nid0, ...item, statut: 'preleve', par: uid || '', le }); return okr({ id: nid0, code });
}
// plusieurs échantillons d'un coup (sélection de la Cuverie) : commun = { date, heure, demandes, labo, notes } ; lignes = [{ contenantId | lotId | prepId, code? }]
// tout ou rien ; codes suivis
function echantillonsCreer(db, lignes, commun, uid, maintenant) {
  const C = commun || {}; const L = (lignes || []).filter(Boolean);
  if (!L.length) return fail('Ajoutez au moins une cuve, un lot ou une préparation.', { champ: 'lignes' });
  if (L.length > ECH_LOT_MAX) return fail(`Au plus ${ECH_LOT_MAX} échantillons en une saisie.`, { champ: 'lignes' });
  if (!isoOK(C.date)) return fail('Date du prélèvement invalide.', { champ: 'date' });
  if (isLocked(db, C.date)) return fail('Cette date appartient à une campagne figée.', { champ: 'date' });
  if (!echHeureOk(C.heure)) return fail('Heure invalide (hh:mm).', { champ: 'heure' });
  const reserves = []; const prets = [];
  for (let i = 0; i < L.length; i += 1) {
    const c = echCibleResoudre(db, L[i], C.date, `lignes.${i}.cible`); if (c.msg) return fail(`Ligne ${i + 1} : ${c.msg}`, { champ: c.champ });
    const code = echTexte(L[i].code, 30) ? echCodeCle(L[i].code) : echCodeSuivant(db, C.date, reserves);
    const k = echCodeControle(db, code, null, reserves, `lignes.${i}.code`); if (k) return fail(`Ligne ${i + 1} : ${k.msg}`, { champ: k.champ });
    reserves.push(code); prets.push({ ...c, code });
  }
  const le = maintenant || new Date().toISOString(); if (!Array.isArray(db.echantillons)) db.echantillons = [];
  const ids = prets.map((p) => { const id = nid(db, 'ec'); db.echantillons.push({ id, code: p.code, date: C.date, heure: C.heure || '', lotId: p.lotId, contenantId: p.contenantId, prepId: p.prepId, ...(p.fictifId ? { fictifId: p.fictifId } : {}), ...(p.degId ? { degId: p.degId, degEchId: p.degEchId } : {}), demandes: echTexte(C.demandes, ECH_DEMANDES_MAX), labo: echTexte(C.labo, ECH_LABO_MAX), notes: echTexte(C.notes, ECH_NOTES_MAX), statut: 'preleve', par: uid || '', le, maj: le }); return id; });
  return okr({ ids, codes: prets.map((p) => p.code), n: ids.length });
}
// analyses rattachées à un échantillon
const echAnalyses = (db, id) => (db.analyses || []).filter((a) => a && a.echantillonId === id);
// statut affiché : « résultats reçus » dès qu'une analyse y est rattachée
// 0.196.0-alpha.1 : résultats reportés dans une entrée de moûts (op.entrees[].echantillonId, posé par le bulletin de l'entrée) : reçu aussi
const ECH_MOUTS = new WeakMap();
function echMouts(db) {
  const ops = (db && db.ops) || []; const c = ECH_MOUTS.get(ops); if (c && c.n === ops.length && c.d === (ops[ops.length - 1] || null)) return c.M;
  const M = new Map(); ops.forEach((o) => { if (o && o.type === 'entree_mout') (o.entrees || []).forEach((e, i) => { if (e && e.echantillonId && Object.keys(e.analyses || {}).length) M.set(e.echantillonId, { op: o, i }); }); });
  ECH_MOUTS.set(ops, { n: ops.length, d: ops[ops.length - 1] || null, M }); return M;
}
const echMoutDe = (db, id) => { const x = echMouts(db).get(id); return x && (db.ops || []).includes(x.op) ? x : null; };
const echStatut = (db, e) => (e && e.statut !== 'annule' && (echAnalyses(db, e.id).length || echMoutDe(db, e.id)) ? 'recu' : (e && ECH_STATUT_IDS.includes(e.statut) ? e.statut : 'preleve'));
// changement de statut (envoi au laboratoire, annulation, retour à « prélevé ») ; « reçu » est posé par l'import des résultats
function echantillonsStatut(db, ids, statut, uid, maintenant) {
  if (!['preleve', 'envoye', 'annule'].includes(statut)) return fail('Statut inconnu.');
  const L = (ids || []).map((id) => echDe(db, id)).filter(Boolean); if (!L.length) return fail('Aucun échantillon choisi.');
  const le = maintenant || new Date().toISOString(); let n = 0;
  L.forEach((e) => { if (echStatut(db, e) === 'recu') return; e.statut = statut; e.maj = le; if (statut === 'envoye') { e.envoyeLe = le.slice(0, 10); e.envoyePar = uid || ''; } n += 1; });
  if (!n) return fail('Ces échantillons ont déjà leurs résultats.'); return okr({ n });
}
function echantillonDelete(db, id) {
  const e = echDe(db, id); if (!e) return fail('Échantillon introuvable.');
  if (echAnalyses(db, id).length) return fail(`L’échantillon ${e.code} a des analyses rattachées : annulez-le plutôt que de le supprimer.`);
  db.echantillons = db.echantillons.filter((x) => x !== e); return okr();
}
const echEnAttente = (db) => echantillons(db).filter((e) => ['preleve', 'envoye'].includes(echStatut(db, e)));
// texte de la cible : « Cuve 12 · M26-01-C », « Lot AS25-01 », « Préparation LT26-01 »
function echCibleTexte(db, R, e) {
  if (!e) return ''; if (essaiCible(e)) return essaiCibleTexte(db, essaiCible(e)); const RR = R || getR(db);
  if (e.prepId) { const p = (RR.preps || {})[e.prepId]; return `Préparation ${(p && p.code) || '?'}`; }
  const l = (RR.lots || {})[e.lotId]; const lc = (l && l.code) || '?';
  return e.contenantId ? `${contName(db, e.contenantId)} · ${lc}` : `Lot ${lc}`;
}
const echParCode = (db, code) => { const c = echCodeCle(code); return c ? echantillons(db).find((e) => echCodeCle(e.code) === c) || null : null; };
const echParNumeroLabo = (db, n) => { const k = bulNorm(n); return k ? echantillons(db).find((e) => e.numeroLabo && bulNorm(e.numeroLabo) === k) || null : null; };

/* ---------- import : analyse déjà enregistrée (même n° du laboratoire, ou même lot / préparation, même date et mêmes valeurs) ---------- */
function bulletinDejaImporte(db, a) {
  const A = (db.analyses || []).filter(Boolean); const num0 = bulNorm(a && a.numero);
  if (num0) { const x = A.find((y) => y.numeroLabo && bulNorm(y.numeroLabo) === num0); if (x) return { analyseId: x.id, date: x.date, raison: 'numero' }; }
  const V = (a && a.valeurs) || {}; const ks = Object.keys(V).filter((k) => !k.startsWith('+') && hasNum(V[k])); if (!ks.length || !a.date) return null;
  const ea = essaiCible(a); const x = A.find((y) => y.date === a.date && ((a.prepId && y.prepId === a.prepId) || (a.lotId && y.lotId === a.lotId) || (ea && essaiMeme(essaiCible(y), ea))) && ks.every((k) => y.valeurs && y.valeurs[k] != null && Math.abs(num(y.valeurs[k]) - num(V[k])) < 1e-6));
  return x ? { analyseId: x.id, date: x.date, raison: 'valeurs' } : null;
}

/* ---------- correspondances des libellés du laboratoire ---------- */
const labosReglage = (db) => { const s = ((db && db.settings) || {}).labos; return s && typeof s === 'object' ? s : {}; };
const labosCorrespondances = (db) => { const c = labosReglage(db).correspondances; return c && typeof c === 'object' ? c : {}; };
const laboCleLibelle = (label) => bulNorm(label).slice(0, 80);
// paramètre retenu pour un libellé : id existant, ECH_IGNORER, ou undefined
function laboCorrespondance(db, label) { const k = laboCleLibelle(label); if (!k) return undefined; const v = labosCorrespondances(db)[k]; if (v === ECH_IGNORER) return v; return v && (db.analysesParams || []).some((p) => p.id === v) ? v : undefined; }
// enregistre des correspondances (map { libellé: id | ECH_IGNORER | '' (retirée) }) ; id inconnu refusé
function labosCorrespondancesSet(db, map, uid, maintenant) {
  const cur = { ...labosCorrespondances(db) }; const ids = new Set((db.analysesParams || []).map((p) => p.id));
  for (const lab of Object.keys(map || {})) {
    const k = laboCleLibelle(lab); if (!k) continue; const v = map[lab];
    if (!v) { delete cur[k]; continue; }
    if (v !== ECH_IGNORER && !ids.has(v)) return fail(`Paramètre inconnu pour « ${lab} ».`, { champ: `corr:${k}` });
    cur[k] = v;
  }
  if (Object.keys(cur).length > LABO_CORR_MAX) return fail(`Au plus ${LABO_CORR_MAX} correspondances.`);
  db.settings.labos = { ...labosReglage(db), correspondances: cur, par: uid || '', le: maintenant || new Date().toISOString() }; return okr({ n: Object.keys(cur).length });
}

/* ---------- formats de colonnes retenus (import générique) ---------- */
const LABO_ROLES = [['echantillon', 'N° de l’échantillon au laboratoire'], ['refs', 'Référence (votre code d’échantillon, cuve, lot)'], ['parametre', 'Paramètre'], ['resultat', 'Résultat'], ['unite', 'Unité'], ['date', 'Date du prélèvement'], ['dossier', 'N° du dossier ou du bulletin']];
const labosFormats = (db) => (Array.isArray(labosReglage(db).formats) ? labosReglage(db).formats.filter((f) => f && f.id) : []);
// signature d'une ligne d'en-tête : libellés normalisés de chaque case, dans l'ordre
const laboSignature = (ligne) => ((ligne && ligne.cells) || []).map((c) => `${c.x}=${bulNorm(c.s)}`).join('|');
// contrôle d'un format ; f = { nom, forme, ligne, colonnes }
function laboFormatControle(f) {
  const F = f || {}; const C = F.colonnes || {}; const n = (v) => v != null && v !== '' && Number.isFinite(Number(v));
  if (!echTexte(F.nom, 60)) return { msg: 'Donnez un nom à ce format (le laboratoire).', champ: 'nom' };
  if (!['long', 'large'].includes(F.forme)) return { msg: 'Choisissez la forme du fichier.', champ: 'forme' };
  if (!n(C.echantillon) && !(Array.isArray(C.refs) && C.refs.length)) return { msg: 'Indiquez la colonne du n° d’échantillon ou de la référence.', champ: 'col:echantillon' };
  if (F.forme === 'long' && !n(C.parametre)) return { msg: 'Indiquez la colonne des paramètres.', champ: 'col:parametre' };
  if (F.forme === 'long' && !n(C.resultat)) return { msg: 'Indiquez la colonne des résultats.', champ: 'col:resultat' };
  return null;
}
// lecture d'un tableau selon un format retenu → même forme que bulletinFormatLong ({ echantillons [{ ref, numero, date, vals, lignes }], date, numero, inconnus })
function laboFormatLire(db, lignes, f) {
  const C = f.colonnes || {}; const h = Math.max(0, parseInt(f.ligne, 10) || 0); const H = lignes[h]; if (!H) return null;
  const v = (l, x) => (x == null || x === '' ? '' : ((l.cells.find((c) => c.x === Number(x)) || {}).s || ''));
  const refsDe = (l) => uniq((C.refs || []).map((x) => v(l, x)).filter(Boolean)).join(' · ');
  const G = new Map(); let date = ''; let numero = ''; const inc = new Map();
  const groupe = (l) => { const num0 = v(l, C.echantillon); const ref = refsDe(l); const k = num0 || ref; if (!k) return null; if (!G.has(k)) { const dp = bulletinDates(v(l, C.date))[0]; G.set(k, { ref: ref || num0, numero: num0, date: dp ? dp.iso : '', vals: [], lignes: [] }); } if (!numero && v(l, C.dossier)) numero = v(l, C.dossier).slice(0, 40); return G.get(k); };
  const inconnu = (label, unite, n, g) => { const k = laboCleLibelle(label); if (!k || laboCorrespondance(db, label) === ECH_IGNORER) return; if (!inc.has(k)) inc.set(k, { cle: k, label: String(label).slice(0, 80), unite: String(unite || '').slice(0, 30), n: 0 }); inc.get(k).n += 1; (g.inconnus = g.inconnus || []).push({ cle: k, label: String(label).slice(0, 80), unite: String(unite || '').slice(0, 30), ...n }); };
  if (f.forme === 'long') {
    lignes.slice(h + 1).forEach((l) => { const n = bulletinNombre(v(l, C.resultat)); const lab = v(l, C.parametre); if (!n || !lab) return; const g = groupe(l); if (!g) return; const p = bulletinParam(db, lab); g.lignes.push(l.texte); if (!p) { inconnu(lab, v(l, C.unite), n, g); return; } g.vals.push({ ...p, ...n, label: lab, unite: `${v(l, C.unite)} ${lab}` }); });
  } else {
    const exclus = new Set([C.echantillon, C.date, C.dossier, ...(C.refs || [])].filter((x) => x != null && x !== '').map(Number));
    const cols = H.cells.filter((c) => !exclus.has(c.x)).map((c) => ({ x: c.x, label: c.s, p: bulletinParam(db, c.s) }));
    lignes.slice(h + 1).forEach((l) => { const g = groupe(l); if (!g) return; let k = 0; cols.forEach((c) => { const n = bulletinNombre(v(l, c.x)); if (!n) return; k += 1; if (!c.p) { inconnu(c.label, '', n, g); return; } g.vals.push({ ...c.p, ...n, label: c.label, unite: c.label }); }); if (k) g.lignes.push(l.texte); });
  }
  const E = [...G.values()].filter((g) => g.vals.length || (g.inconnus || []).length); if (!E.length) return null;
  return { echantillons: E, date, numero, inconnus: [...inc.values()] };
}
// format retenu qui correspond à ce tableau (même en-tête, à la même ligne ou plus bas)
function laboFormatPour(db, lignes) { const F = labosFormats(db); if (!F.length) return null; for (let i = 0; i < Math.min((lignes || []).length, 15); i += 1) { const s = laboSignature(lignes[i]); const f = F.find((x) => x.signature === s); if (f) return { ...f, ligne: i }; } return null; }
function labosFormatSave(db, f, uid, maintenant, lignes) {
  const k = laboFormatControle(f); if (k) return fail(k.msg, { champ: k.champ });
  const h = Math.max(0, parseInt(f.ligne, 10) || 0); const sig = lignes ? laboSignature(lignes[h]) : f.signature; if (!sig) return fail('Ligne d’en-tête introuvable.', { champ: 'ligne' });
  const F = labosFormats(db).filter((x) => x.signature !== sig && x.id !== f.id); if (F.length >= LABO_FORMATS_MAX) return fail(`Au plus ${LABO_FORMATS_MAX} formats retenus.`);
  const le = maintenant || new Date().toISOString(); const C = f.colonnes || {}; const nb = (v) => (v == null || v === '' ? '' : Number(v));
  const item = { id: f.id || nid(db, 'lf'), nom: echTexte(f.nom, 60), signature: sig, forme: f.forme, ligne: h, colonnes: { echantillon: nb(C.echantillon), refs: (C.refs || []).map(Number).filter(Number.isFinite).slice(0, 6), parametre: nb(C.parametre), resultat: nb(C.resultat), unite: nb(C.unite), date: nb(C.date), dossier: nb(C.dossier) }, par: uid || '', le };
  db.settings.labos = { ...labosReglage(db), formats: [...F, item], par: uid || '', le }; return okr({ id: item.id });
}
function labosFormatDelete(db, id, uid, maintenant) { const F = labosFormats(db); if (!F.some((x) => x.id === id)) return fail('Format introuvable.'); db.settings.labos = { ...labosReglage(db), formats: F.filter((x) => x.id !== id), par: uid || '', le: maintenant || new Date().toISOString() }; return okr(); }
// libellés de paramètres non reconnus dans le format long automatique (rien à cocher tant qu'ils ne sont pas rattachés)
function bulletinFormatLongInconnus(db, lignes) {
  for (let h = 0; h < Math.min((lignes || []).length, 12); h += 1) {
    const H = lignes[h].cells.map((c) => ({ x: c.x, t: bulNorm(c.s) })); const col = (re) => { const c = H.find((x) => re.test(x.t)); return c ? c.x : null; };
    const xP = col(/^(?:parametres?|analyses?|determinations?|criteres?|code parametre)$/); const xR = col(/^(?:resultats?|valeurs?|results?)\b/); if (xP == null || xR == null) continue;
    const xE = col(/^(?:echantillons?|n echantillon|numero d echantillon|n labo|samples?)\b/); const xU = col(/^unites?\b/);
    const xRefs = H.filter((c) => /^(?:identification|references?|ref client|reference client|designation|cuve|lot|contenant|libelle)\b/.test(c.t) && !/commande/.test(c.t)).map((c) => c.x);
    return laboFormatLire(db, lignes, { forme: 'long', ligne: h, colonnes: { echantillon: xE, refs: xRefs, parametre: xP, resultat: xR, unite: xU } });
  }
  return null;
}
// valeur d'une cible dans une liste de choix : « c:<contenant> », « l:<lot> », « p:<préparation> »
const echCibleVal = (e) => (!e ? '' : essaiCible(e) ? essaiCibleVal(essaiCible(e)) : e.prepId ? `p:${e.prepId}` : e.contenantId ? `c:${e.contenantId}` : e.lotId ? `l:${e.lotId}` : '');
function echCibleDe(v) { const es = essaiCibleDeVal(v); if (es) return es; const m = /^([clp]):(.+)$/.exec(String(v || '')); if (!m) return {}; return m[1] === 'c' ? { contenantId: m[2] } : m[1] === 'l' ? { lotId: m[2] } : { prepId: m[2] }; }
// choix proposés à une date : contenants qui contiennent du vin (avec leurs lots), puis préparations encore disponibles
function echCiblesOptions(db, Rd) {
  const R0 = Rd || getR(db); const parC = {}; Object.values(R0.portions || {}).forEach((p) => { if (p && p.vol > 0.0001) (parC[p.contenantId] = parC[p.contenantId] || []).push(p); });
  const conts = (db.contenants || []).filter((c) => c && c.statut !== 'archive' && parC[c.id]).map((c) => ({ value: `c:${c.id}`, label: `${c.nom} · ${parC[c.id].sort((a, b) => b.vol - a.vol).map((p) => (R0.lots[p.lotId] || {}).code || '?').join(' + ')}` })).sort((a, b) => frCompareNum(a.label, b.label));
  const jour = R0.upTo || todayISO(); const ECH_PREP_JOURS = 120; // préparations encore en stock, ou préparées depuis moins de 120 jours (liqueur déjà utilisée)
  const preps = Object.values(R0.preps || {}).filter((p) => p && p.code && (!isoOK(p.date) || !isoOK(jour) || p.date <= jour) && (p.remaining > 0.0001 || (isoOK(p.date) && isoOK(jour) && daysBetween(p.date, jour) <= ECH_PREP_JOURS))).map((p) => ({ value: `p:${p.id}`, label: `Préparation ${p.code}` })).sort((a, b) => frCompareNum(a.label, b.label));
  return [...conts, ...preps, ...essaiCiblesOptions(db, null, jour)]; // 0.121.0-alpha.1 : essais d'assemblage et de dosage
}
// lignes de la feuille d'envoi au laboratoire
const ECH_ENVOI_ENTETES = ['Code', 'Date du prélèvement', 'Cuve, lot ou préparation', 'Analyses demandées', 'Notes'];
const echEnvoiLignes = (db, R, ids) => ids.map((id) => echDe(db, id)).filter(Boolean).map((e) => [e.code, `${fmtDate(e.date)}${e.heure ? ` ${e.heure}` : ''}`, echCibleTexte(db, R, e), e.demandes || '', e.notes || '']);
