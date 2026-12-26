/* ============ OPÉRATIONS SUR PLUSIEURS CONTENANTS ET INVENTAIRE DE CAVE (0.99.0-alpha.1 — lot 3 de l'audit des opérations,
   constats OP27 à OP29, OP31, OP32 ; choix validés le 11/12/2026 : « même dose ou même quantité, au choix à la saisie », « tout
   modifiable par contenant », ajout rapide « même lot », inventaire « seulement les écarts ») ============
   Un seul formulaire : l'opération saisie sur un contenant reçoit des « autres contenants ». Chaque autre contenant reprend les valeurs
   du premier (date, opérateurs, méthode, durée, matériel, notes, champs du formulaire), sauf :
   – les valeurs relevées sur chaque contenant (densité, température d'un relevé, volume jaugé, pertes), jamais reprises ;
   – les quantités d'intrants, calculées pour chaque contenant à la même dose (au prorata du volume) ou à la même quantité ;
   – ses « valeurs propres » (ov), saisies dans le tableau ou dans le détail du contenant : elles ne suivent plus le premier.
   À l'enregistrement : une opération par contenant, reliées par op.groupe (existant depuis 0.29 : tout ou rien, journal regroupé,
   fiche multi-lignes) — rien de nouveau dans le rejeu, une version antérieure rejoue les mêmes opérations.
   État du formulaire (jamais gardé dans la base, sauf dans une opération à réaliser) :
   f.multi = [{ cle, portionId, ov { champ: valeur, champs { id: valeur } }, qtes { cléDeLigne: quantité }, pertes { rang: volume },
   editId?, prevId? }] ; f.repart = { cléDeLigne: 'dose' | 'qte' } (absent = même dose). */

const OPS_MULTI_TYPES = ['intrant', 'suivi', 'froid', 'filtration', 'jaugeage', 'sortie'];
const OPS_MULTI_MAX = 200;
const OPS_MULTI_REPARTS = ['dose', 'qte'];
// valeurs relevées sur chaque contenant : jamais reprises du premier
const OPS_MULTI_MESURES = { suivi: ['densite', 'tempC'], jaugeage: ['volMesure', 'hauteurMesure', 'baremeId', 'mesureJauge'], froid: ['envoiDestId', 'envoiVolL'], filtration: ['envoiDestId', 'envoiVolL'] }; // 0.102.0-alpha.1 : la destination du vin traité est propre à chaque contenant
// champs de l'état du formulaire qui ne décrivent pas un contenant
const OPS_MULTI_HORS = ['multi', 'repart', 'portionId', 'lignes', 'prepUses', 'pertes', 'champs', 'jauges', 'ia', 'codifChoix', 'motifRegistre'];

const opMultiTypeOK = (type) => OPS_MULTI_TYPES.includes(type);
// l'opération du catalogue accepte-t-elle « ＋ Autre contenant » ? (jamais les opérations à formulaire propre)
function opMultiPossible(db, type, catId) {
  if (!opMultiTypeOK(type)) return false;
  return !(typeof GROUPE_EXCLUS !== 'undefined' && GROUPE_EXCLUS.includes(catId)) && !['recalage_encuvage', 'ajout_mutage', 'ajout_enrichissement'].includes(catId);
}
// action gardée dans op.groupe : `op:<id>` pour les ajouts d'intrants et les relevés (lus par les versions 0.73 à 0.98), `multi:<id>`
// pour les autres comportements (une version antérieure ne propose alors pas « Corriger le groupe », qu'elle ferait en ajout d'intrant)
function opMultiAction(db, type, catId) {
  const a = `op:${catId || type}`;
  return (type === 'intrant' || type === 'suivi') && typeof groupeActionDef === 'function' && groupeActionDef(db, a) ? a : `multi:${catId || type}`;
}
const opMultiActionCat = (action) => { const m = /^(?:op|multi):(.+)$/.exec(String(action || '')); return m ? m[1] : ''; };

// opérations du catalogue proposées à la sélection de plusieurs contenants (non internes, non masquées, hors boutons de la barre)
function opMultiOpsSelection(db) {
  const deja = new Set(['sulfitage', 'levurage', 'collage', 'intrant', 'suivi']);
  return (typeof opList === 'function' ? opList(db) : []).filter((c) => c && !c.interne && !c.masque && !deja.has(c.id) && opMultiPossible(db, c.base || c.id, c.id)).map((c) => ({ id: `op:${c.id}`, label: c.label, icone: c.icone || '', couleurs: c.couleurs }));
}
// clé d'une ligne d'intrant : le produit et son rang parmi les lignes du même produit (stable quand une autre ligne est retirée)
function opMultiCleLigne(lignes, k) {
  const L = Array.isArray(lignes) ? lignes : []; const l = L[k] || {}; let rang = 0;
  for (let i = 0; i < k; i += 1) if ((L[i] || {}).produitId === l.produitId) rang += 1;
  return `${l.produitId || ''}|${rang}`;
}
const opMultiRepart = (f, cle) => (((f || {}).repart || {})[cle] === 'qte' ? 'qte' : 'dose');
const opMultiNombre = (q) => String(Math.round(q * 1000) / 1000).replace('.', ','); // forme française des champs de nombre (lue par num)
// quantité d'un autre contenant : même dose (au prorata du volume, arrondie comme en saisie groupée) ou même quantité
function opMultiQte(mode, qty0, vol0, vol, unite) {
  if (!hasNum(qty0)) return '';
  const q0 = num(qty0); if (mode === 'qte' || unite === 'u') return opMultiNombre(q0);
  if (!(vol0 > 0) || !(vol > 0)) return '';
  const q = (q0 * vol) / vol0;
  return opMultiNombre(unite === 'kg' || unite === 'L' || q < 1 ? q : q >= 10 ? Math.round(q) : Math.round(q * 10) / 10); // 0.204.0-alpha.1 (audit L4-16) : sous 1, au millième (0,225 g par fût devenait 0,2 ; 0,045 g devenait 0)
}
const opMultiVol = (Rd, portionId) => { const p = portionId && Rd && Rd.portions ? Rd.portions[portionId] : null; return p ? p.vol : 0; };
const opMultiUnite = (db, produitId) => { const p = produitId ? (db.produits || []).find((x) => x && x.id === produitId) : null; return p ? p.unite || '' : ''; };

// état du formulaire d'un autre contenant (valeurs du premier, mesures vides, quantités calculées, valeurs propres par-dessus)
// RdA (0.173.0-alpha.1) : état rejoué à la date propre de cette ligne (volume du contenant ce jour-là) ; absent = celui de la première
function opMultiLigneForm(db, type, f, a, Rd, sansPropres, RdA) {
  const g = { ...f }; delete g.multi; delete g.repart; delete g.ia;
  const x = a || {}; g.portionId = x.portionId || '';
  (OPS_MULTI_MESURES[type] || []).forEach((k) => { g[k] = ''; });
  g.jauges = [];
  const v0 = opMultiVol(Rd, f.portionId); const v = opMultiVol(RdA || Rd, g.portionId);
  if (Array.isArray(f.lignes)) g.lignes = f.lignes.map((l, k) => { const cle = opMultiCleLigne(f.lignes, k); const q = !sansPropres && x.qtes && x.qtes[cle] !== undefined ? x.qtes[cle] : opMultiQte(opMultiRepart(f, cle), l.qty, v0, v, opMultiUnite(db, l.produitId)); return { ...l, qty: q }; });
  if (Array.isArray(f.prepUses)) g.prepUses = f.prepUses.map((u) => ({ ...u, volL: hasNum(u.volL) && v0 > 0 && v > 0 ? opMultiNombre(Math.round(((num(u.volL) * v) / v0) * 100) / 100) : '' }));
  if (Array.isArray(f.pertes)) g.pertes = f.pertes.map((p, k) => ({ ...p, volL: !sansPropres && x.pertes && x.pertes[k] !== undefined ? x.pertes[k] : '' }));
  g.champs = { ...(f.champs || {}) };
  if (!sansPropres && x.ov) { Object.keys(x.ov).forEach((k) => { if (k === 'champs') Object.assign(g.champs, x.ov.champs || {}); else g[k] = x.ov[k]; });
    // 0.173.0-alpha.1 : l'heure du premier contenant ne vaut que pour le même jour
    if (isoOK(x.ov.date) && x.ov.date !== f.date && !x.ov.heure) g.heure = ''; }
  return g;
}
const opMultiEgal = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);
// valeurs propres d'un contenant d'après son formulaire complet g2 (détail du contenant, opération ou opération à réaliser existante) ;
// `explicite` : toutes les quantités et pertes sont gardées telles quelles (opération déjà enregistrée : rien n'est recalculé)
function opMultiDepuisForm(db, type, f, a, g2, Rd, explicite, RdA) {
  const out = { cle: (a && a.cle) || '', portionId: g2.portionId || '', ov: {}, qtes: {}, pertes: {} };
  if (a && a.editId) out.editId = a.editId; if (a && a.prevId) out.prevId = a.prevId;
  const base = opMultiLigneForm(db, type, f, { portionId: out.portionId }, Rd, true, RdA);
  // intrants : mêmes produits et mêmes lots fournisseurs que le premier → quantités ; sinon la liste entière devient propre à ce contenant
  const L0 = Array.isArray(f.lignes) ? f.lignes : null; const L2 = Array.isArray(g2.lignes) ? g2.lignes : null;
  if (L0 && L2) {
    const memes = L0.length === L2.length && L0.every((l, k) => (l.produitId || '') === ((L2[k] || {}).produitId || '') && (l.arrivageId || '') === ((L2[k] || {}).arrivageId || ''));
    if (memes) L2.forEach((l, k) => { const q = String(l.qty === undefined || l.qty === null ? '' : l.qty).replace('.', ','); if (explicite ? (l.produitId || q !== '') : !opMultiEgal(num(q), num(base.lignes[k].qty)) || hasNum(q) !== hasNum(base.lignes[k].qty)) out.qtes[opMultiCleLigne(L0, k)] = q; });
    else out.ov.lignes = L2.map((l) => ({ ...l }));
  }
  const P0 = Array.isArray(f.pertes) ? f.pertes : null; const P2 = Array.isArray(g2.pertes) ? g2.pertes : null;
  if (P0 && P2) {
    const memes = P0.length === P2.length && P0.every((p, k) => (p.typeId || '') === ((P2[k] || {}).typeId || ''));
    if (memes) P2.forEach((p, k) => { if (hasNum(p.volL)) out.pertes[k] = String(p.volL).replace('.', ','); });
    else out.ov.pertes = P2.map((p) => ({ ...p }));
  }
  if (Array.isArray(g2.prepUses) && !opMultiEgal(g2.prepUses, base.prepUses)) out.ov.prepUses = g2.prepUses.map((u) => ({ ...u }));
  if (Array.isArray(g2.jauges) && g2.jauges.length) out.ov.jauges = g2.jauges;
  const C0 = f.champs || {}; const C2 = g2.champs || {}; const ch = {};
  uniq([...Object.keys(C0), ...Object.keys(C2)]).forEach((k) => { if (!opMultiEgal(C0[k] === '' ? undefined : C0[k], C2[k] === '' ? undefined : C2[k])) ch[k] = C2[k] === undefined ? '' : C2[k]; });
  if (Object.keys(ch).length) out.ov.champs = ch;
  Object.keys(g2).forEach((k) => { if (OPS_MULTI_HORS.includes(k)) return; if (!opMultiEgal(g2[k], base[k])) out.ov[k] = g2[k]; });
  // 0.173.0-alpha.1 : heure vide d'un contenant daté d'un autre jour = pas une valeur propre
  if (out.ov.heure === '' && isoOK(out.ov.date)) delete out.ov.heure;
  return out;
}
// valeurs propres d'un contenant, hors mesures et hors colonnes du tableau (pour la pastille « n valeur(s) propre(s) »)
function opMultiPropres(type, a, colonnes) {
  const ov = (a && a.ov) || {}; const hors = new Set([...(OPS_MULTI_MESURES[type] || []), ...(colonnes || [])]);
  const L = Object.keys(ov).filter((k) => k !== 'champs' && !hors.has(k));
  Object.keys(ov.champs || {}).forEach((k) => { if (!/:(u|plan)$/.test(k) && !hors.has(`champs.${k}`)) L.push(`champs.${k}`); });
  return L;
}
// retire les valeurs propres d'un contenant (les mesures et les quantités saisies dans le tableau restent)
function opMultiReprendre(type, a, colonnes) {
  const garde = new Set([...(OPS_MULTI_MESURES[type] || []), ...(colonnes || [])]); const ov = {}; const src = (a && a.ov) || {};
  Object.keys(src).forEach((k) => { if (k !== 'champs' && garde.has(k)) ov[k] = src[k]; });
  const ch = {}; Object.keys(src.champs || {}).forEach((k) => { if (garde.has(`champs.${k}`)) ch[k] = src.champs[k]; }); if (Object.keys(ch).length) ov.champs = ch;
  return { ...a, ov };
}

// autres contenants du même lot (ajout rapide « Tous les contenants de ce lot ») : portions non vides, pas encore dans la saisie
function opMultiMemeLot(db, Rd, portionId, prises) {
  const p = portionId && Rd && Rd.portions ? Rd.portions[portionId] : null; if (!p) return [];
  const deja = new Set([portionId, ...(prises || [])]);
  return Object.values(Rd.portions).filter((x) => x && x.lotId === p.lotId && x.vol > 0.5 && !deja.has(x.id))
    .sort((a, b) => String(contName(db, a.contenantId)).localeCompare(String(contName(db, b.contenantId)), 'fr', { numeric: true })).map((x) => x.id);
}
// portions des contenants choisis (sélection de la Cuverie), dans l'ordre de la sélection ; contenants vides à part
function opMultiPortionsDe(Rd, contIds) {
  const portions = []; const vides = [];
  (contIds || []).forEach((cid) => { const P = Object.values(Rd.portions || {}).filter((p) => p && p.contenantId === cid && p.vol > 0.5).sort((a, b) => (String(a.since || '') < String(b.since || '') ? -1 : 1)); if (!P.length) vides.push(cid); P.forEach((p) => portions.push(p.id)); });
  return { portions, vides };
}
let OPS_MULTI_CLE = 0;
const opMultiCle = () => { OPS_MULTI_CLE += 1; return `a${OPS_MULTI_CLE}`; };
const opMultiLigneVide = (portionId) => ({ cle: opMultiCle(), portionId: portionId || '', ov: {}, qtes: {}, pertes: {} });
// état de départ d'une saisie sur plusieurs contenants (sélection de la Cuverie)
function opMultiPreset(Rd, contIds) {
  const r = opMultiPortionsDe(Rd, contIds); if (!r.portions.length) return { preset: {}, vides: r.vides };
  return { preset: { portionId: r.portions[0], multi: r.portions.slice(1, OPS_MULTI_MAX).map((id) => opMultiLigneVide(id)) }, vides: r.vides };
}
// lignes remplies d'une saisie (un contenant choisi), contrôle des doublons
function opMultiLignes(f) { return (Array.isArray((f || {}).multi) ? f.multi : []).filter((a) => a && a.portionId); }
function opMultiControle(f) {
  const L = Array.isArray((f || {}).multi) ? f.multi : []; const vus = new Set(f.portionId ? [f.portionId] : []);
  if (L.length > OPS_MULTI_MAX) return { msg: `Au plus ${OPS_MULTI_MAX} contenants par saisie.`, champ: 'multi' };
  for (let i = 0; i < L.length; i += 1) { const a = L[i]; if (!a || !a.portionId) continue; if (vus.has(a.portionId)) return { msg: 'Ce contenant figure déjà dans la saisie.', champ: `multi.${i}` }; vus.add(a.portionId); }
  return null;
}

// dépassements d'une saisie groupée, simulés sur une copie de la base : { ok, deps, parOp { rang: [dépassements] }, R, msg, champ }
function opsGroupeSimuler(db, gid, lignes, anciensIds) {
  try {
    const d = clone(db); const r1 = opsGroupeEnregistrer(d, gid || groupeNouvelId(d), (lignes || []).map((x) => ({ ...x, spec: { ...x.spec, depassement: undefined } })), anciensIds || [], { apercu: true });
    if (!r1.ok) return { ok: false, deps: [], parOp: {}, R: null, msg: r1.msg, champ: r1.champ, ligne: r1.ligne };
    const R2 = replay(d); const ids = r1.ids || []; const deps = []; const parOp = {};
    ids.forEach((id, i) => (R2.depass[id] || []).forEach((x) => { deps.push(x); (parOp[i] = parOp[i] || []).push(x); }));
    Object.keys(R2.so2Ev || {}).forEach((lotId) => { const ev = R2.so2Ev[lotId].filter((x) => ids.includes(x.opId)); if (!ev.length) return; const e = so2TotalEstime(d, R2, lotId); if (!e.depasse) return;
      const x = { type: 'so2t', lotId, valeur: e.estime, max: e.plafond.valeur, unite: 'mg/L', qualif: (R2.lots[lotId] || {}).qualif, aVerifier: !!e.plafond.aVerifier }; deps.push(x); uniq(ev.map((y) => ids.indexOf(y.opId))).forEach((i) => { (parOp[i] = parOp[i] || []).push(x); }); });
    const avert = []; ids.forEach((id, i) => { const w = (R2.warn || {})[id]; if (Array.isArray(w) && w.length) avert.push({ rang: i, messages: w }); });
    return { ok: true, deps, parOp, R: R2, ids, avert, db: d };
  } catch (e) { return { ok: false, deps: [], parOp: {}, R: null, msg: String((e && e.message) || e) }; }
}

/* ---------- inventaire de cave (OP31) : volume attendu → volume mesuré par contenant ; seuls les écarts deviennent des jaugeages ---------- */
const INVENTAIRE_TOLERANCE_L = 0.5;
const INVENTAIRE_MAX = 500;
// contenants à inventorier à une date : ceux qui contiennent du vin (site ou liste de contenants au choix), avec leurs lots
function inventaireLignes(db, R, o) {
  const opt = o || {}; const ids = Array.isArray(opt.contIds) && opt.contIds.length ? new Set(opt.contIds) : null; const out = [];
  (db.contenants || []).forEach((c) => {
    if (!c || c.statut === 'archive') return; if (ids ? !ids.has(c.id) : opt.siteId && c.siteId !== opt.siteId) return;
    const P = Object.values(R.portions || {}).filter((p) => p && p.contenantId === c.id && p.vol > 0.5).sort((a, b) => b.vol - a.vol); if (!P.length) return;
    out.push({ contId: c.id, nom: c.nom, siteId: c.siteId || '', portions: P.map((p) => ({ portionId: p.id, lotId: p.lotId, code: (R.lots[p.lotId] || {}).code || '', vol: p.vol })), attenduL: sum(P, (p) => p.vol), principal: P[0].id });
  });
  return typeof contenantsTries === 'function' ? (() => { const ordre = contenantsTries(db, db.contenants || []).map((c) => c.id); return out.sort((a, b) => ordre.indexOf(a.contId) - ordre.indexOf(b.contId)); })() : out;
}
// écarts d'un inventaire : mesures { contId: litres mesurés (nombre ou texte) } ; une ligne sans mesure n'est pas comptée
function inventaireEcarts(db, R, lignes, mesures) {
  const M = mesures || {}; const ecarts = []; let mesurees = 0; const erreurs = [];
  (lignes || []).forEach((l) => {
    const v = M[l.contId]; if (v === undefined || v === null || v === '' || !hasNum(v)) return;
    const m = num(v); if (m < 0) { erreurs.push({ contId: l.contId, msg: `${l.nom} : le volume mesuré ne peut pas être négatif.` }); return; }
    mesurees += 1; const ecart = m - l.attenduL; if (Math.abs(ecart) <= INVENTAIRE_TOLERANCE_L) return;
    const p = l.portions[0]; const autres = l.attenduL - p.vol; const volMesure = m - autres;
    if (volMesure < 0) { erreurs.push({ contId: l.contId, msg: `${l.nom} : le volume mesuré est inférieur au volume des autres lots du contenant ; jaugez ce contenant lot par lot.` }); return; }
    ecarts.push({ contId: l.contId, nom: l.nom, portionId: p.portionId, lotId: p.lotId, attenduL: l.attenduL, mesureL: m, ecartL: ecart, volMesure: Math.round(volMesure * 100) / 100, plusieursLots: l.portions.length > 1 });
  });
  return { ecarts, mesurees, erreurs };
}
// enregistre l'inventaire : un jaugeage par contenant en écart, réunis en une saisie groupée ; aucun écart → rien n'est enregistré
function inventaireEnregistrer(db, s, opts) {
  const x = s || {}; if (!isoOK(x.date)) return fail('Choisissez la date de l’inventaire.', { champ: 'date' });
  const R = getR(db, x.date); const L = inventaireLignes(db, R, { siteId: x.siteId, contIds: x.contIds });
  if (L.length > INVENTAIRE_MAX) return fail(`Au plus ${INVENTAIRE_MAX} contenants par inventaire.`);
  const r = inventaireEcarts(db, R, L, x.mesures);
  if (r.erreurs.length) return fail(r.erreurs[0].msg, { champ: `mesures.${r.erreurs[0].contId}` });
  if (!r.mesurees) return fail('Saisissez le volume mesuré d’au moins un contenant.', { champ: 'mesures' });
  if (!r.ecarts.length) return okr({ ids: [], n: 0, mesurees: r.mesurees });
  const TP = ((db.lists || {}).typesPerte || []); const typeId = x.typeId || (TP.some((t) => t && t.id === 'ecart') ? 'ecart' : (TP[0] || {}).id || ''); const note = `Inventaire de cave${String(x.notes || '').trim() ? ` — ${String(x.notes).trim()}` : ''}`;
  const qui = Array.isArray(x.operateurs) ? x.operateurs.filter(Boolean) : [];
  const lignes = r.ecarts.map((e) => ({ titre: e.nom, spec: { type: 'jaugeage', date: x.date, portionId: e.portionId, volMesure: e.volMesure, typeId, notes: note, ...(qui.length ? { operateurs: qui } : {}),
    inventaire: { contenantId: e.contId, attenduL: Math.round(e.attenduL * 100) / 100, mesureL: Math.round(e.mesureL * 100) / 100 }, groupe: { action: 'multi:jaugeage', inventaire: true } } }));
  const gid = groupeNouvelId(db); const r1 = opsGroupeEnregistrer(db, gid, lignes, [], opts); if (!r1.ok) return r1;
  return okr({ ids: r1.ids, gid, n: r1.ids.length, mesurees: r.mesurees });
}
/* ---------- champs conditionnels d'un autre contenant (0.179.0-alpha.1) ----------
   La condition d'un champ est évaluée pour chaque contenant (couleur, phase, revendication du vin de CE contenant, valeurs de sa ligne) :
   une valeur reprise du premier contenant n'est pas écrite là où le champ ne s'affiche pas ; une valeur propre au contenant est gardée. */
const opMultiConditionnels = (cfg) => { const C = (cfg && cfg.champs) || {}; return [...Object.keys(C).filter((k) => fcNorm((C[k] || {}).si)), ...((cfg && cfg.perso) || []).filter((p) => p && fcNorm(p.si)).map((p) => `perso:${p.id}`)]; };
function opMultiConditions(db, type, cfg, g, a, RL) {
  const etat = fcEtat(cfg, type, g, fcContexte(db, RL, g)); const caches = opMultiConditionnels(cfg).filter((k) => !etat.actif(k));
  if (!caches.length) return { g, etat };
  const ov = (a && a.ov) || {}; const h = { ...g, champs: { ...(g.champs || {}) } };
  caches.forEach((k) => {
    if (k.startsWith('perso:')) { const id = k.slice(6); if ((ov.champs || {})[id] !== undefined) return; [id, `${id}:u`, `${id}:plan`].forEach((c) => { delete h.champs[c]; }); return; }
    if (ov[k] === undefined && typeof h[k] === 'string') h[k] = '';
  });
  return { g: h, etat };
}
// valeurs propres relues d'un formulaire (détail, opération enregistrée) : une valeur vide d'un champ caché n'est pas une valeur propre
function opMultiSansCaches(db, type, cfg, out, g2, RL) {
  const L = opMultiConditionnels(cfg); if (!L.length || !out || !out.ov) return out;
  const etat = fcEtat(cfg, type, g2, fcContexte(db, RL, g2)); const ov = { ...out.ov }; const ch = { ...(ov.champs || {}) }; const vide = (v) => v === '' || v === undefined || v === null || v === false;
  L.filter((k) => !etat.actif(k)).forEach((k) => { if (k.startsWith('perso:')) { const id = k.slice(6); [id, `${id}:u`, `${id}:plan`].forEach((c) => { if (vide(ch[id]) && c in ch) delete ch[c]; }); } else if (k in ov && vide(ov[k])) delete ov[k]; });
  if (Object.keys(ch).length) ov.champs = ch; else delete ov.champs;
  return { ...out, ov };
}
