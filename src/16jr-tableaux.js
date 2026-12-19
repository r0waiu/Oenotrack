/* ============ TABLEAUX : COLONNES, TRI, FILTRES PAR COLONNE, PÉRIODE (0.143.0-alpha.1) ============ */
// Demande de l'exploitation (18/12/2026) : « à tous les endroits intéressants, personnaliser les en-têtes des tableaux » et « filtrer par
// intervalle de dates et campagne (ou toutes campagnes), par défaut l'intervalle de la campagne utilisée » ; « aussi pour les rapports ».
// Choix validés : colonnes affichées et ordre, tri et filtre par colonne (menu sur l'en-tête) ; gardés par personne sur cet appareil
// (colonnes, ordre, tri, période — jamais les filtres par colonne) ; période sur les listes d'activité datées (jamais sur la fiche d'un lot
// ou d'un contenant) ; une liste de lots montre les lots actifs dans l'intervalle (nés ou travaillés) ; chaque tableau suit la campagne de
// l'en-tête et se change seul (période retenue jusqu'à « ↺ Campagne en cours ») ; les anciens choix « Campagne / Toutes » sont remplacés.
// Rien dans la base : réglages de l'appareil, clé TAB_CLE (dans APPAREIL_PREFS_PURGE).

const TAB_CLE = 'oenotrack-tableaux';
const TAB_MAX_TABLEAUX = 400; // tableaux retenus par personne sur l'appareil (les plus anciens sont oubliés)
const TAB_VALEURS_MAX = 40; // au-delà, le filtre d'une colonne n'est qu'un texte (pas de liste de valeurs à cocher)
const TAB_SENS = ['asc', 'desc'];
const TAB_PERIODES = ['camp', 'tout', 'campagne', 'dates'];
const TAB_PERIODE_LIBELLES = { camp: 'Campagne en cours', tout: 'Toutes les campagnes', campagne: 'Une autre campagne', dates: 'Du … au …' };

// clé d'une colonne : c.k, sinon son titre (texte), sinon son rang ; une colonne sans titre (boutons) n'est ni triée, ni filtrée, ni masquée
const tabColCle = (c, i) => (c && c.k ? String(c.k) : c && typeof c.h === 'string' && c.h.trim() ? c.h.trim() : `#${i}`);
const tabColActions = (c) => !c || (c.h == null || c.h === '') && !c.k;
// identifiant d'un tableau : celui donné, sinon tiré de ses titres de colonnes (deux tableaux aux mêmes colonnes partagent leurs réglages)
const tabIdDe = (cols, id) => (id ? String(id) : `t:${hash36((cols || []).map((c, i) => tabColCle(c, i)).join('|'))}`);

// ---- valeur d'un texte de cellule : date, nombre (volumes ramenés en litres), sinon texte ----
const TAB_DATE_RE = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s|$)/;
const TAB_ISO_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s]|$)/;
const TAB_VOL = { hl: 100, l: 1, cl: 0.01, ml: 0.001 };
function tabDateDeTexte(t) {
  const s = String(t == null ? '' : t).trim(); let m = TAB_DATE_RE.exec(s);
  if (m) { const iso = `${m[3]}-${m[2]}-${m[1]}`; return isoValide(iso) ? iso : ''; }
  m = TAB_ISO_RE.exec(s); if (m) { const iso = `${m[1]}-${m[2]}-${m[3]}`; return isoValide(iso) ? iso : ''; }
  return '';
}
function tabNombreDeTexte(t) {
  const s = String(t == null ? '' : t).replace(/[\u00a0\u202f]/g, ' ').trim(); if (!s) return null;
  const m = /^([−+-]?\s?\d[\d ]*(?:[.,]\d+)?)\s*(%|[a-zA-Zµ°/²³]+(?:\/[a-zA-Z]+)?)?\s*$/.exec(s); if (!m) return null;
  const brut = m[1].replace(/\s/g, '').replace('−', '-').replace(',', '.'); const v = Number(brut); if (!Number.isFinite(v)) return null;
  const u = (m[2] || '').toLowerCase(); return TAB_VOL[u] ? v * TAB_VOL[u] : v;
}
function tabValeur(t) {
  const s = String(t == null ? '' : t).trim(); if (!s || s === '—' || s === '-') return { t: 'v', v: '' };
  const d = tabDateDeTexte(s); if (d) return { t: 'd', v: d };
  const n = tabNombreDeTexte(s); if (n != null) return { t: 'n', v: n };
  return { t: 's', v: s };
}
// comparaison de deux textes de cellule : vides à la fin, dates entre elles, nombres entre eux, sinon ordre alphabétique (n° compris)
function tabComparer(a, b) {
  const A = tabValeur(a); const B = tabValeur(b);
  if (A.t === 'v' || B.t === 'v') return A.t === B.t ? 0 : A.t === 'v' ? 1 : -1;
  if (A.t === B.t && A.t !== 's') return A.v < B.v ? -1 : A.v > B.v ? 1 : 0;
  return frCompareNum(String(a).trim(), String(b).trim());
}
// tri stable ; les vides restent à la fin quel que soit le sens
function tabTrier(lignes, texte, sens) {
  const L = (lignes || []).map((x, i) => ({ x, i, t: texte(x) }));
  L.sort((p, q) => { const vp = tabValeur(p.t).t === 'v'; const vq = tabValeur(q.t).t === 'v'; if (vp !== vq) return vp ? 1 : -1; const c = tabComparer(p.t, q.t); return (sens === 'desc' ? -c : c) || p.i - q.i; });
  return L.map((y) => y.x);
}
// filtre d'une colonne : { q: texte contenu (sans accents ni casse), vals: [textes exacts cochés] } — vide = aucun filtre
const tabFiltreVide = (f) => !f || (!String(f.q || '').trim() && !(Array.isArray(f.vals) && f.vals.length));
function tabFiltreOk(texte, f, autre) {
  if (tabFiltreVide(f)) return true; const s = String(texte == null ? '' : texte).trim();
  if (Array.isArray(f.vals) && f.vals.length && !f.vals.includes(s)) return false;
  const q = norm(String(f.q || '').trim()); if (q && !norm(s).includes(q) && !(autre && norm(autre).includes(q))) return false;
  return true;
}
// valeurs distinctes d'une colonne (pour cocher) : null s'il y en a trop ; triées comme la colonne
function tabValeursDistinctes(textes, max = TAB_VALEURS_MAX) {
  const S = []; const vu = new Set();
  for (const t of textes || []) { const s = String(t == null ? '' : t).trim(); if (vu.has(s)) continue; vu.add(s); S.push(s); if (S.length > max) return null; }
  return S.sort(tabComparer);
}

// ---- réglage d'un tableau (gardé sur l'appareil) ----
function tabPeriodeNorm(p) {
  if (!p || typeof p !== 'object' || !TAB_PERIODES.includes(p.mode)) return null;
  if (p.mode === 'camp') return null; // suit l'en-tête : rien à garder
  if (p.mode === 'tout') return { mode: 'tout' };
  if (p.mode === 'campagne') return p.campId ? { mode: 'campagne', campId: String(p.campId) } : null;
  const du = isoValide(p.du) ? p.du : ''; const au = isoValide(p.au) ? p.au : ''; if (!du && !au) return null;
  return du && au && du > au ? { mode: 'dates', du: au, au: du } : { mode: 'dates', du, au };
}
function tabReglageNorm(r) {
  const x = r && typeof r === 'object' ? r : {}; const out = {};
  const liste = (a) => (Array.isArray(a) ? [...new Set(a.filter((k) => typeof k === 'string' && k))] : []);
  const ordre = liste(x.ordre); if (ordre.length) out.ordre = ordre;
  const masq = liste(x.masquees); if (masq.length) out.masquees = masq;
  if (x.tri && typeof x.tri === 'object' && typeof x.tri.col === 'string' && x.tri.col && TAB_SENS.includes(x.tri.sens)) out.tri = { col: x.tri.col, sens: x.tri.sens };
  const p = tabPeriodeNorm(x.periode); if (p) out.periode = p;
  return out;
}
const tabReglageVide = (r) => !Object.keys(tabReglageNorm(r)).length;
// stockage : { v: 1, u: { [personne]: { [tableau]: { ...réglage, le } } } } — personne = compte, sinon « _ »
function tabStockNorm(s) {
  const x = s && typeof s === 'object' && s.u && typeof s.u === 'object' ? s : { u: {} }; const out = { v: 1, u: {} };
  Object.keys(x.u).forEach((p) => { const T = x.u[p]; if (!T || typeof T !== 'object') return; const o = {}; Object.keys(T).forEach((id) => { const r = tabReglageNorm(T[id]); if (Object.keys(r).length) o[id] = { ...r, le: typeof (T[id] || {}).le === 'string' ? T[id].le : '' }; }); if (Object.keys(o).length) out.u[p] = o; });
  return out;
}
const tabPersonne = (uid) => (uid ? String(uid) : '_');
function tabReglageLire(stock, uid, id) { const S = tabStockNorm(stock); return tabReglageNorm(((S.u[tabPersonne(uid)] || {})[id]) || {}); }
function tabReglageEcrire(stock, uid, id, r, maintenant) {
  const S = tabStockNorm(stock); const p = tabPersonne(uid); const T = { ...(S.u[p] || {}) }; const n = tabReglageNorm(r);
  if (Object.keys(n).length) T[id] = { ...n, le: maintenant || new Date().toISOString() }; else delete T[id];
  const ids = Object.keys(T); if (ids.length > TAB_MAX_TABLEAUX) ids.sort((a, b) => String(T[a].le).localeCompare(String(T[b].le))).slice(0, ids.length - TAB_MAX_TABLEAUX).forEach((k) => { delete T[k]; });
  if (Object.keys(T).length) S.u[p] = T; else delete S.u[p]; return S;
}

// ---- colonnes affichées, dans l'ordre choisi (une nouvelle colonne garde sa place naturelle ; jamais toutes masquées) ----
function tabColonnes(cles, reglage) {
  const K = (cles || []).slice(); const r = tabReglageNorm(reglage); const ordre = (r.ordre || []).filter((k) => K.includes(k));
  let out;
  if (!ordre.length) out = K.slice();
  else {
    out = ordre.slice(); K.forEach((k, i) => { if (out.includes(k)) return; const avant = K.slice(0, i).reverse().find((x) => out.includes(x)); out.splice(avant ? out.indexOf(avant) + 1 : 0, 0, k); });
  }
  const masq = new Set(r.masquees || []); const vis = out.filter((k) => !masq.has(k));
  return { ordre: out, visibles: vis.length ? vis : out.slice(0, 1), masquees: out.filter((k) => masq.has(k)) };
}
// déplacer une colonne d'un rang (sens −1 / +1) dans l'ordre complet
function tabDeplacer(ordre, cle, sens) {
  const L = (ordre || []).slice(); const i = L.indexOf(cle); const j = i + (sens < 0 ? -1 : 1);
  if (i < 0 || j < 0 || j >= L.length) return L; [L[i], L[j]] = [L[j], L[i]]; return L;
}

// ---- période : campagne de l'en-tête (défaut), toutes, une autre campagne, ou du … au … ----
function tabPeriode(db, camp, periode) {
  const p = tabPeriodeNorm(periode); const C = (db && db.campagnes) || [];
  if (!p) return { mode: 'camp', du: camp ? camp.debut : '', au: camp ? camp.fin : '', campId: camp ? camp.id : '', nom: camp ? camp.nom : '' };
  if (p.mode === 'tout') return { mode: 'tout', du: '', au: '' };
  if (p.mode === 'campagne') { const c = C.find((x) => x.id === p.campId); if (!c) return tabPeriode(db, camp, null); return { mode: 'campagne', du: c.debut, au: c.fin, campId: c.id, nom: c.nom }; }
  return { mode: 'dates', du: p.du || '', au: p.au || '' };
}
const tabDateDans = (iso, P) => !iso || !P || ((!P.du || iso >= P.du) && (!P.au || iso <= P.au));
const tabPeriodeOuverte = (P) => !P || (!P.du && !P.au);
function tabPeriodeTexte(P) {
  if (!P || tabPeriodeOuverte(P)) return 'Toutes les dates';
  if (P.mode === 'camp' || P.mode === 'campagne') return `Campagne ${P.nom || ''}`.trim();
  if (P.du && P.au) return `Du ${fmtDate(P.du)} au ${fmtDate(P.au)}`;
  return P.du ? `Depuis le ${fmtDate(P.du)}` : `Jusqu’au ${fmtDate(P.au)}`;
}

// ---- lots actifs dans l'intervalle : nés ou travaillés (une opération qui les touche) entre les deux dates ----
const TAB_LOTS_DATES = new WeakMap();
function tabLotsDates(db, R) {
  let m = TAB_LOTS_DATES.get(db); if (m && m.R === R) return m.dates;
  const ops = {}; (db.ops || []).forEach((o) => { if (o && o.id) ops[o.id] = o; }); const dates = {};
  const ajout = (id, d) => { if (!id || !isoOK(d)) return; (dates[id] = dates[id] || []).push(d); };
  Object.keys((R && R.opsByLot) || {}).forEach((lid) => (R.opsByLot[lid] || []).forEach((oid) => ajout(lid, (ops[oid] || {}).date)));
  Object.values((R && R.lots) || {}).forEach((l) => { if (!l) return; ajout(l.id, l.date); if (l.opId && ops[l.opId]) ajout(l.id, ops[l.opId].date); });
  (db.analyses || []).forEach((a) => { if (a && a.lotId) ajout(a.lotId, a.date); });
  Object.keys(dates).forEach((k) => { dates[k] = [...new Set(dates[k])].sort(); });
  TAB_LOTS_DATES.set(db, { R, dates }); return dates;
}
function tabLotActif(db, R, lotId, P) {
  if (tabPeriodeOuverte(P)) return true; const D = tabLotsDates(db, R)[lotId] || [];
  if (!D.length) return true; // lot sans date connue : jamais caché
  return D.some((d) => tabDateDans(d, P));
}

// ---- traitement commun d'une liste : période, filtres par colonne, tri ----
// o = { texte(ligne, clé), filtres { clé: filtre }, tri { col, sens }, P (période), dateDe(ligne) → ISO, actif(ligne, P) → bool, traduire(texte) }
function tabTraiter(lignes, o) {
  const x = o || {}; let L = (lignes || []).slice();
  if (x.P && !tabPeriodeOuverte(x.P) && (x.actif || x.dateDe)) L = L.filter((l) => (x.actif ? x.actif(l, x.P) : tabDateDans(x.dateDe(l), x.P)));
  const F = Object.keys(x.filtres || {}).filter((k) => !tabFiltreVide(x.filtres[k]));
  if (F.length && x.texte) L = L.filter((l) => F.every((k) => { const t = x.texte(l, k); const f = x.filtres[k]; return tabFiltreOk(t, f, x.traduire && f.q ? x.traduire(t) : ''); }));
  if (x.tri && x.tri.col && x.texte) L = tabTrier(L, (l) => x.texte(l, x.tri.col), x.tri.sens);
  return L;
}
// colonne de dates d'un tableau : la première dont la clé commence par « Date » (ou « Le », « Jour »)
const tabColDate = (cles) => (cles || []).find((k) => /^(date|le|jour)\b/i.test(norm(k))) || '';
const tabFiltresActifs = (filtres) => Object.keys(filtres || {}).filter((k) => !tabFiltreVide(filtres[k])).length;

// ---- clés de colonnes d'un tableau de données (titres en double numérotés) ----
function tabClesDe(titres) { const vus = {}; return (titres || []).map((h, i) => { const b = typeof h === 'string' && h.trim() ? h.trim() : `#${i}`; let k = b; let n = 2; while (vus[k]) k = `${b} (${n++})`; vus[k] = 1; return k; }); }
// texte affiché d'une valeur brute (nombre à la française, le reste tel quel)
const tabTexteValeur = (v) => (v == null ? '' : typeof v === 'number' ? fmt(v, Number.isInteger(v) ? 0 : 2) : String(v));
// tableau de données (titres + lignes de valeurs) → colonnes affichées dans l'ordre choisi, lignes filtrées et triées (exports)
function tabAppliquerDonnees(titres, lignes, reglage, filtres) {
  const cles = tabClesDe(titres); const r = tabReglageNorm(reglage); const C = tabColonnes(cles, r); const idx = C.visibles.map((k) => cles.indexOf(k));
  const texte = (l, k) => tabTexteValeur(l[cles.indexOf(k)]);
  const L = tabTraiter(lignes || [], { texte, filtres: filtres || {}, tri: r.tri && cles.includes(r.tri.col) ? r.tri : null });
  return { titres: idx.map((i) => titres[i]), lignes: L.map((l) => idx.map((i) => l[i])) };
}

// ============ 0.145.0-alpha.1 : RÉGLAGES DANS LA BASE, PAR PERSONNE ============
// Demande de l'exploitation : « réglages des tableaux d'un appareil à l'autre » ; choix validé « dans la base, par personne » : colonnes, ordre,
// tri et période gardés dans la collection TAB_DB (un élément par personne et par tableau, identifiant tiré des deux : deux appareils qui
// règlent le même tableau écrivent le même élément, réuni par la synchronisation — le plus récent l'emporte). Sans identifiants : une seule
// personne « _ » pour tous les appareils. Les réglages gardés sur l'appareil par la 0.143/0.144 restent lus tant que la base n'en a pas.
// Une personne ne change que ses propres réglages (contrôle des droits) ; rien n'est noté au journal des accès.
const TAB_DB = 'tableauxReglages';
const tabRegId = (uid, id) => `tr-${hash36(`${tabPersonne(uid)}|${id}`)}`;
function tabReglageDb(db, uid, id) {
  const L = Array.isArray(db && db[TAB_DB]) ? db[TAB_DB] : []; const p = tabPersonne(uid); const x = L.find((e) => e && e.id === tabRegId(uid, id) && e.personne === p && e.tableau === id);
  return x ? tabReglageNorm(x) : null;
}
const tabReglagesDe = (db, uid) => (Array.isArray(db && db[TAB_DB]) ? db[TAB_DB] : []).filter((e) => e && e.personne === tabPersonne(uid));
// enregistre (ou retire, réglage vide) le réglage d'un tableau pour cette personne ; au plus TAB_MAX_TABLEAUX par personne (les plus anciens oubliés)
function tabReglageDbSet(db, uid, id, r, maintenant) {
  if (!id) return fail('Tableau inconnu.'); if (!Array.isArray(db[TAB_DB])) db[TAB_DB] = [];
  const p = tabPersonne(uid); const rid = tabRegId(uid, id); const n = tabReglageNorm(r); const L = db[TAB_DB];
  const i = L.findIndex((e) => e && e.id === rid);
  if (!Object.keys(n).length) { if (i >= 0) L.splice(i, 1); return okr({ retire: i >= 0 }); }
  const el = { id: rid, personne: p, tableau: String(id), ...n, le: maintenant || new Date().toISOString() };
  if (i >= 0) L[i] = el; else L.push(el);
  const miens = L.filter((e) => e && e.personne === p);
  if (miens.length > TAB_MAX_TABLEAUX) { const trop = new Set(miens.sort((a, b) => String(a.le).localeCompare(String(b.le))).slice(0, miens.length - TAB_MAX_TABLEAUX).map((e) => e.id)); db[TAB_DB] = L.filter((e) => !(e && trop.has(e.id))); }
  return okr({ id: rid });
}
// contrôle des droits : chacun ne change que ses propres réglages (refus = message, sinon '')
function tabGardeRefus(avant, apres, uid) {
  const A = Array.isArray(avant) ? avant : []; const B = Array.isArray(apres) ? apres : []; const p = tabPersonne(uid);
  const parId = (L) => { const m = new Map(); L.forEach((e) => { if (e && e.id) m.set(e.id, e); }); return m; };
  const a = parId(A); const b = parId(B);
  for (const k of new Set([...a.keys(), ...b.keys()])) {
    const x = a.get(k); const y = b.get(k); if (JSON.stringify(x) === JSON.stringify(y)) continue;
    if ((x && x.personne !== p) || (y && (y.personne !== p || y.id !== tabRegId(uid, y.tableau)))) return 'chacun ne règle que ses propres tableaux';
  }
  return '';
}
// ---- période propre à un écran qui a déjà son choix d'année (Pressoir : « Vendanges ») : toutes, ou du … au … dans l'année affichée ----
function tabPeriodeLocale(p) {
  const x = tabPeriodeNorm(p); if (!x || x.mode !== 'dates') return { mode: 'tout', du: '', au: '' };
  return { mode: 'dates', du: x.du || '', au: x.au || '' };
}

// ---- liste en arbre (contenants et leurs compartiments) : chaque enfant reste sous son parent, quels que soient le tri et les filtres ----
// parentDe(ligne) → identifiant du parent ('' = ligne de premier niveau) ; une ligne dont le parent n'est pas dans la liste est de premier niveau.
// Filtre et période : un parent est montré si lui ou l'un de ses enfants passe ; un enfant, s'il passe ou si son parent passe.
// Tri : les parents entre eux, les enfants entre eux sous leur parent (sans tri : ordre d'origine).
function tabTraiterArbre(lignes, parentDe, o) {
  const L = lignes || []; const x = o || {}; const ids = new Set(L.map((l) => l && l.id));
  const pere = (l) => { const p = parentDe ? parentDe(l) : ''; return p && ids.has(p) ? p : ''; };
  const passe = new Set(tabTraiter(L, { ...x, tri: null }));
  const enfants = new Map(); const hauts = [];
  L.forEach((l) => { const p = pere(l); if (!p) { hauts.push(l); return; } if (!enfants.has(p)) enfants.set(p, []); enfants.get(p).push(l); });
  const trier = (G) => (x.tri && x.tri.col && x.texte ? tabTrier(G, (l) => x.texte(l, x.tri.col), x.tri.sens) : G);
  const out = [];
  trier(hauts).forEach((h) => {
    const E = enfants.get(h.id) || []; const ok = passe.has(h); const Ev = E.filter((e) => ok || passe.has(e));
    if (!ok && !Ev.length) return; out.push(h); trier(Ev).forEach((e) => out.push(e));
  });
  return out;
}
