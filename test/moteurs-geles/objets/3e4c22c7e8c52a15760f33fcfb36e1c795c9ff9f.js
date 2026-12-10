/* ============ SYNCHRONISATION DRIVE : fusion à trois voies (version commune · cet appareil · fichier du Drive) ============ */
// Chaque élément (opération, lot, contenant, analyse, réglage…) est comparé à la dernière version commune aux deux côtés :
// ce qui n'a changé que d'un côté est repris tel quel ; ce qui a changé des deux côtés est un conflit : la version la plus
// récente est gardée et l'autre est conservée dans le journal de synchronisation (rien n'est perdu).
const canon = (v) => {
  if (v === null || v === undefined || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
  if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`;
  return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`;
};
const hash36 = (s) => {
  let h1 = 0xdeadbeef ^ s.length; let h2 = 0x41c6ce57 ^ s.length;
  for (let i = 0; i < s.length; i += 1) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36);
};
// réglages propres à chaque appareil (vue en cours) : jamais synchronisés
const SYNC_LOCAL = { settings: ['siteActif', 'campagneActive'] };
// clé d'identité des éléments sans identifiant
const SYNC_CLES = { regles: (x) => `${x.produitId}|${x.qualifId}`, 'lists.stadesMelanges': (x) => [x.a, x.b].sort().join('+') };
const SYNC_NOMS = {
  ops: ['opération', 'opérations'], lots: ['lot', 'lots'], lotsFinis: ['lot fini', 'lots finis'], contenants: ['contenant', 'contenants'], analyses: ['analyse', 'analyses'],
  produits: ['produit', 'produits'], arrivages: ['arrivage', 'arrivages'], fournisseurs: ['fournisseur', 'fournisseurs'], regles: ['règle d’intrant', 'règles d’intrants'],
  docs: ['document', 'documents'], previsions: ['opération à réaliser', 'opérations à réaliser'], fiches: ['fiche', 'fiches'], modelesFiches: ['modèle de fiche', 'modèles de fiches'],
  hygiene: ['entrée d’hygiène', 'entrées d’hygiène'], alertes: ['alerte', 'alertes'], apporteurs: ['partenaire', 'partenaires'], crus: ['cru', 'crus'], parcelles: ['parcelle', 'parcelles'],
  sites: ['site', 'sites'], campagnes: ['campagne', 'campagnes'], operateurs: ['opérateur', 'opérateurs'], utilisateurs: ['utilisateur', 'utilisateurs'], profils: ['profil de droits', 'profils de droits'], audit: ['entrée du journal des accès', 'entrées du journal des accès'], formulaires: ['formulaire d’opération', 'formulaires d’opérations'], analysesParams: ['paramètre d’analyse', 'paramètres d’analyse'], analysesModeles: ['modèle d’analyse', 'modèles d’analyse'],
  catalogues: ['catalogue importé', 'catalogues importés'], catalogueReglage: ['réglage des catalogues', 'réglages des catalogues'], plafonds: ['plafond de revendication', 'plafonds des revendications'], // 0.30.0-alpha.1
  schemas: ['schéma de vinification', 'schémas de vinification'], // 0.31.0-alpha.1
  plansVinif: ['plan de vinification', 'plans de vinification'], // 0.39.0-alpha.1
  chantiersMise: ['chantier de mise en bouteille', 'chantiers de mise en bouteille'], // 0.50.0-alpha.2
  codifRegles: ['règle de codification', 'règles de codification'], codifTables: ['table de codification', 'tables de codification'], codifModelesExpl: ['modèle de codification de l’exploitation', 'modèles de codification de l’exploitation'], habillages: ['habillage ou mise en carton', 'habillages et mises en carton'], // 0.41.0-alpha.1
  chantiersTirage: ['chantier de tirage', 'chantiers de tirage'], // 0.42.0-alpha.2
  declarationsTirage: ['déclaration de tirage', 'déclarations de tirage'], // 0.42.0-alpha.4
  regulStocks: ['régularisation de stock', 'régularisations de stock'], produitsMaintenance: ['produit de maintenance', 'produits de maintenance'], mouvementsMaintenance: ['mouvement de stock de maintenance', 'mouvements de stock de maintenance'], // 0.36.0-alpha.1
  drmProduits: ['produit de la DRM', 'produits de la DRM'], drmRattachements: ['rattachement à la DRM', 'rattachements à la DRM'], drmSorties: ['saisie de la DRM', 'saisies de la DRM'], drmDeclarations: ['DRM déposée', 'DRM déposées'], // 0.32.0-alpha.1
  // 0.58.0-alpha.2 (audit A25) : collections synchronisées depuis longtemps, enfin nommées dans les messages
  journalPressoir: ['entrée du journal du pressoir', 'entrées du journal du pressoir'], planNettoyage: ['ligne du plan de nettoyage', 'lignes du plan de nettoyage'], planMaintenance: ['ligne du plan de maintenance', 'lignes du plan de maintenance'],
  maintenance: ['intervention de maintenance', 'interventions de maintenance'], hygieneAcquits: ['tâche d’hygiène acquittée', 'tâches d’hygiène acquittées'], gardeJournal: ['entrée du journal de sécurité', 'entrées du journal de sécurité'],
  audits: ['audit', 'audits'], auditModeles: ['type d’audit', 'types d’audit'],
  baremes: ['barème de jaugeage', 'barèmes de jaugeage'], produitsHygiene: ['produit d’hygiène', 'produits d’hygiène'], lists: ['élément de liste', 'éléments de listes'], settings: ['réglage', 'réglages'], entreprise: ['information de l’entreprise', 'informations de l’entreprise'], apparence: ['réglage d’apparence', 'réglages d’apparence'],
};
const syncNom = (cle, n) => { const x = SYNC_NOMS[cle.split('.')[0]] || ['élément', 'éléments']; return `${n} ${n > 1 ? x[1] : x[0]}`; };
// empreinte du contenu (sans les métadonnées ni les réglages de vue) : deux bases de même empreinte sont identiques
function syncEmpreinte(db) {
  if (!db) return '';
  const { meta, ...rest } = db; const st = { ...(rest.settings || {}) }; SYNC_LOCAL.settings.forEach((k) => { delete st[k]; });
  return hash36(canon({ ...rest, settings: st }));
}
const syncLibelle = (cle, x) => {
  if (!x || typeof x !== 'object') return '';
  if (cle === 'ops') return `${typeof opNom === 'function' ? opNom(x) : x.type} du ${typeof fmtDate === 'function' ? fmtDate(x.date) : x.date}`;
  if (cle === 'analyses' || cle === 'hygiene') return `${cle === 'analyses' ? 'Analyse' : 'Hygiène'} du ${typeof fmtDate === 'function' ? fmtDate(x.date) : x.date}`;
  if (cle === 'operateurs') return [x.prenom, x.nom].filter(Boolean).join(' ') || x.id || '';
  return x.code || x.nom || x.label || x.titre || x.id || '';
};

// 0.58.0-alpha.2 (audit A19) : gagnant d'un conflit — d'abord les horodatages propres à l'élément (modifieLe, maj, maj.le, le, modifLe)
// quand les deux côtés en ont, sinon la date de la dernière modification de chaque base ; une date à plus de 5 minutes dans le futur
// (horloge d'un appareil en avance) est ignorée
const SYNC_FUTUR_MS = 5 * 60000;
function syncDateOk(s, now) {
  if (typeof s !== 'string' || !/^\d{4}-\d\d-\d\d/.test(s)) return ''; const t = Date.parse(s);
  return isNaN(t) || t > (now || Date.now()) + SYNC_FUTUR_MS ? '' : s;
}
function syncDateElement(x, now) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return '';
  return [x.modifieLe, typeof x.maj === 'string' ? x.maj : x.maj && typeof x.maj === 'object' ? x.maj.le : '', x.le, x.modifLe].map((v) => syncDateOk(v, now)).filter(Boolean).sort().pop() || '';
}
function syncGagnantDe(ctx, l, r) {
  const tl = syncDateElement(l, ctx.now); const tr = syncDateElement(r, ctx.now);
  if (tl && tr && tl !== tr) return tr > tl ? 'drive' : 'appareil'; return ctx.gagnant;
}
// listes de textes (onglets masqués, vignobles, types de vins) : ajouts et retraits des deux côtés réunis (ensembles)
function syncEnsemble(b, l, r) {
  const B = new Set(Array.isArray(b) ? b : []); const Lx = Array.isArray(l) ? l : []; const Rx = Array.isArray(r) ? r : []; const out = [];
  [...Lx, ...Rx].forEach((x) => { if (out.includes(x)) return; if (B.has(x) && (!Lx.includes(x) || !Rx.includes(x))) return; out.push(x); });
  return out;
}
const SYNC_ENSEMBLES = ['settings.modulesOff', 'settings.profilViticole.regions', 'settings.profilViticole.types'];
const syncTextes = (a) => a === undefined || (Array.isArray(a) && a.every((x) => typeof x === 'string'));
// clés interdites (précaution) : jamais recopiées d'un objet reçu
const SYNC_CLES_PIEGE = ['__proto__', 'constructor', 'prototype'];
// fusion à trois voies d'une valeur (b : base commune, ou undefined au premier contact)
function syncValeur(aBase, b, l, r) {
  const cl = canon(l); const cr = canon(r); if (cl === cr) return { v: l, k: 'egal' };
  if (aBase) { const cb = canon(b); if (cl === cb) return { v: r, k: 'recu' }; if (cr === cb) return { v: l, k: 'envoye' }; }
  return { k: 'conflit' };
}
// fiches de catalogue (intrants, fournisseurs, produits d'hygiène) modifiées des deux côtés : fusion champ par champ quand les
// changements portent sur des champs différents (ex. FDS jointe sur un appareil, référence saisie sur l'autre) — 0.20.0-alpha.1
// 0.28.0-alpha.1 : aussi les comptes (mot de passe changé sur un appareil, profil sur l'autre) et les fiches du parc de matériel
const SYNC_PAR_CHAMP = ['produits', 'fournisseurs', 'produitsHygiene', 'utilisateurs', 'lists.equipements'];
// clés d'accès d'un compte ajoutées ou retirées sur deux appareils entre deux synchronisations : réunies clé par clé
function syncSousListe(b, l, r) {
  const ok = (a) => a === undefined || (Array.isArray(a) && a.every((x) => x && typeof x === 'object' && typeof x.id === 'string'));
  if (![b, l, r].every(ok)) return null;
  const M = (a) => new Map((a || []).map((x) => [x.id, x])); const mb = M(b); const ml = M(l); const mr = M(r); const out = [];
  for (const id of new Set([...ml.keys(), ...mr.keys(), ...mb.keys()])) {
    const vl = ml.get(id); const vr = mr.get(id);
    if (!mb.has(id) && (vl === undefined || vr === undefined)) { out.push(vl || vr); continue; } // ajoutée d'un seul côté
    const x = syncValeur(mb.has(id), mb.get(id), vl, vr); if (x.k === 'conflit') return null; if (x.v !== undefined) out.push(x.v); // retirée d'un côté : x.v absent
  }
  return out;
}
function syncChamps(b, l, r) {
  const out = {};
  for (const k of new Set([...Object.keys(l), ...Object.keys(r), ...Object.keys(b)])) {
    if (k === 'modifLe' && typeof l[k] === 'string' && typeof r[k] === 'string') { out[k] = l[k] > r[k] ? l[k] : r[k]; continue; }
    const x = syncValeur(true, b[k], l[k], r[k]);
    if (x.k === 'conflit') { const sl = k === 'cles' ? syncSousListe(b[k], l[k], r[k]) : null; if (!sl) return null; out[k] = sl; continue; }
    if (x.v !== undefined) out[k] = x.v;
  }
  return out;
}
function syncCollection(cle, B, L, R, ctx) {
  const key = SYNC_CLES[cle] || ((x) => x.id); const st = ctx.st;
  const mk = (a) => { const m = new Map(); (a || []).forEach((x) => { if (x && typeof x === 'object') m.set(String(key(x)), x); }); return m; };
  const mb = mk(B); const ml = mk(L); const mr = mk(R); const aBase = !!B;
  const ids = (a) => (a || []).filter((x) => x && typeof x === 'object').map((x) => String(key(x)));
  const iL = ids(L); const iR = ids(R); const iB = ids(B);
  const memeOrdre = (x, y) => { const sx = x.filter((i) => y.includes(i)); const sy = y.filter((i) => x.includes(i)); return sx.join('\u0001') === sy.join('\u0001'); };
  const ordre = aBase && memeOrdre(iL, iB) && !memeOrdre(iR, iB) ? iR : iL; // un ordre changé d'un seul côté (stades, catalogue…) est repris
  const val = new Map(); const tous = [...new Set([...iL, ...iR, ...iB])];
  tous.forEach((id) => {
    const b = mb.get(id); const l = ml.get(id); const r = mr.get(id);
    const res = syncValeur(aBase && mb.has(id), b, l, r);
    if (res.k === 'egal') { if (l !== undefined) val.set(id, l); return; }
    if (res.k === 'recu') { if (res.v !== undefined) val.set(id, res.v); st.recus[cle] = (st.recus[cle] || 0) + 1; return; }
    if (res.k === 'envoye') { if (res.v !== undefined) val.set(id, res.v); st.envoyes[cle] = (st.envoyes[cle] || 0) + 1; return; }
    // l'élément n'existe que d'un côté sans base commune : c'est un ajout
    if (!(aBase && mb.has(id)) && (l === undefined || r === undefined)) { const v = l !== undefined ? l : r; val.set(id, v); const t = l !== undefined ? st.envoyes : st.recus; t[cle] = (t[cle] || 0) + 1; return; }
    // supprimé d'un côté, modifié de l'autre : on garde la version modifiée
    if (l === undefined || r === undefined) { const v = l !== undefined ? l : r; val.set(id, v); ctx.conflit(cle, id, v, null, l !== undefined ? 'appareil' : 'drive', 'suppression'); const t = l !== undefined ? st.envoyes : st.recus; t[cle] = (t[cle] || 0) + 1; return; }
    if (SYNC_PAR_CHAMP.includes(cle) && aBase && mb.has(id) && syncEstObj(b) && syncEstObj(l) && syncEstObj(r)) { const m = syncChamps(b, l, r); if (m) { val.set(id, m); st.recus[cle] = (st.recus[cle] || 0) + 1; st.envoyes[cle] = (st.envoyes[cle] || 0) + 1; return; } }
    const g = syncGagnantDe(ctx, l, r); const v = g === 'drive' ? r : l; val.set(id, v); ctx.conflit(cle, id, v, g === 'drive' ? l : r, g, 'modification');
    if (g === 'drive') st.recus[cle] = (st.recus[cle] || 0) + 1; else st.envoyes[cle] = (st.envoyes[cle] || 0) + 1;
  });
  tous.forEach((id) => { if (val.has(id)) return; if (mr.has(id)) st.supprEnvoyees += 1; if (ml.has(id)) st.supprRecues += 1; }); // suppressions transmises
  // ordre : celui retenu, puis les éléments venus de l'autre côté, placés après leur voisin
  const out = ordre.filter((id) => val.has(id)); const autre = ordre === iL ? iR : iL; const place = new Set(out);
  autre.forEach((id, i) => {
    if (place.has(id) || !val.has(id)) return; let pos = -1;
    for (let j = i - 1; j >= 0 && pos < 0; j -= 1) pos = out.indexOf(autre[j]);
    out.splice(pos + 1, 0, id); place.add(id);
  });
  tous.forEach((id) => { if (!place.has(id) && val.has(id)) { out.push(id); place.add(id); } });
  return out.map((id) => val.get(id));
}
const estCollection = (cle, ...arrs) => {
  if (!arrs.every((a) => a === undefined || Array.isArray(a))) return false; const pleins = arrs.filter((a) => a && a.length); if (!pleins.length) return false;
  const key = SYNC_CLES[cle] || ((x) => x.id);
  return pleins.every((a) => a.every((x) => x && typeof x === 'object' && !Array.isArray(x) && (SYNC_CLES[cle] || typeof x.id === 'string')) && new Set(a.map((x) => String(key(x)))).size === a.length);
};
// sous-objets fusionnés eux aussi clé par clé : couleurs par revendication, par cépage, par niveau (chaque appareil peut en ajouter)
// 0.58.0-alpha.2 (audit A20) : aussi le Vignoble (et ses exceptions), la carte, les documents expérimentaux, le référentiel et ses corrections
const SYNC_SOUS_OBJETS = ['apparence.qualifColors', 'apparence.cepageColors', 'apparence.echelleColors', 'settings.profilViticole', 'settings.profilViticole.forces', 'settings.carto', 'settings.carto.communes',
  'settings.experimental', 'settings.referentiel', 'settings.referentiel.exceptions', 'settings.referentiel.veille'];
// horodatages et auteurs d'un sous-objet : la plus récente des dates, sans conflit au journal
const SYNC_SILENCIEUX = ['le', 'maj', 'modifLe', 'par'];
const syncEstObj = (x) => x !== undefined && x !== null && typeof x === 'object' && !Array.isArray(x);
// objet fusionné clé par clé (réglages, entreprise, apparence, listes)
function syncObjet(cle, B, L, R, ctx) {
  const aBase = !!B; const b0 = B || {}; const l0 = L || {}; const r0 = R || {}; const out = {}; const local = SYNC_LOCAL[cle] || [];
  [...new Set([...Object.keys(l0), ...Object.keys(r0), ...Object.keys(b0)])].forEach((k) => {
    if (SYNC_CLES_PIEGE.includes(k)) return; // 0.58.0-alpha.2 (audit A18)
    if (local.includes(k)) { if (l0[k] !== undefined) out[k] = l0[k]; else if (r0[k] !== undefined) out[k] = r0[k]; return; }
    const sous = `${cle}.${k}`;
    if (SYNC_SOUS_OBJETS.includes(sous) && [l0[k], r0[k]].every((x) => x === undefined || syncEstObj(x)) && (syncEstObj(l0[k]) || syncEstObj(r0[k]))) { out[k] = syncObjet(sous, aBase ? (syncEstObj(b0[k]) ? b0[k] : {}) : null, l0[k], r0[k], ctx); return; }
    if (estCollection(sous, b0[k], l0[k], r0[k])) { out[k] = syncCollection(sous, aBase ? (b0[k] || []) : null, l0[k] || [], r0[k] || [], ctx); return; }
    if (SYNC_ENSEMBLES.includes(sous) && [b0[k], l0[k], r0[k]].every(syncTextes) && (l0[k] !== undefined || r0[k] !== undefined)) { const x = syncValeur(aBase && k in b0, b0[k], l0[k], r0[k]); out[k] = x.k === 'conflit' ? syncEnsemble(aBase ? b0[k] : null, l0[k], r0[k]) : (x.v !== undefined ? x.v : undefined); if (out[k] === undefined) delete out[k]; if (x.k === 'recu' || x.k === 'conflit') ctx.st.recus[cle] = (ctx.st.recus[cle] || 0) + 1; if (x.k === 'envoye' || x.k === 'conflit') ctx.st.envoyes[cle] = (ctx.st.envoyes[cle] || 0) + 1; return; }
    const res = syncValeur(aBase && k in b0, b0[k], l0[k], r0[k]);
    if (res.k === 'egal') { if (l0[k] !== undefined) out[k] = l0[k]; return; }
    if (res.k === 'recu' || res.k === 'envoye') { if (res.v !== undefined) out[k] = res.v; const t = res.k === 'recu' ? ctx.st.recus : ctx.st.envoyes; t[cle] = (t[cle] || 0) + 1; return; }
    if (l0[k] === undefined || r0[k] === undefined) { const v = l0[k] !== undefined ? l0[k] : r0[k]; out[k] = v; if (aBase && k in b0) ctx.conflit(cle, k, v, null, l0[k] !== undefined ? 'appareil' : 'drive', 'suppression'); const t = l0[k] !== undefined ? ctx.st.envoyes : ctx.st.recus; t[cle] = (t[cle] || 0) + 1; return; }
    if (cle.includes('.') && SYNC_SILENCIEUX.includes(k) && typeof l0[k] === 'string' && typeof r0[k] === 'string') { const tl = syncDateOk(l0.le || l0.maj || l0.modifLe, ctx.now); const tr = syncDateOk(r0.le || r0.maj || r0.modifLe, ctx.now); out[k] = k === 'par' ? (tr > tl ? r0[k] : l0[k]) : (syncDateOk(r0[k], ctx.now) > syncDateOk(l0[k], ctx.now) ? r0[k] : l0[k]); return; }
    const g = syncGagnantDe(ctx, l0[k], r0[k]); out[k] = g === 'drive' ? r0[k] : l0[k]; ctx.conflit(cle, k, out[k], g === 'drive' ? l0[k] : r0[k], g, 'modification');
  });
  return out;
}
const SYNC_OBJETS = ['settings', 'entreprise', 'apparence', 'lists'];
const syncMax = (...v) => v.filter((x) => x !== undefined && x !== null && x !== '').sort().pop() || null;
// 0.58.0-alpha.2 (audit A19) : date de dernière modification — jamais une date future (horloge en avance) propagée aux autres appareils
const syncMaxPasse = (now, ...v) => syncMax(...v.map((x) => syncDateOk(x, now)));
/**
 * B : base commune (ou null au premier contact) · L : cette base · R : base du fichier du Drive
 * → { db, recus: { cle: n }, envoyes: { cle: n }, conflits: [...], identique, gagnant, doublons }
 */
// journal des conflits (0.38.0-alpha.3) : les versions écartées reprenables (« autre ») sont toutes gardées — rien n'est perdu —, les
// simples mentions sont limitées aux 60 plus récentes (la liste reçue commence par les plus récentes)
// 0.58.0-alpha.2 (audit A23) : journal borné (200 entrées, 500 Ko au plus, les plus récentes d'abord) ; ce qui dépasse est rendu par
// syncConflitsBorner().debord pour être rangé sur l'appareil (IndexedDB, 68f-drive.jsx) au lieu d'être perdu
const SYNC_CONFLITS_MAX = 200; const SYNC_CONFLITS_OCTETS = 500000;
function syncConflitsBorner(liste) {
  const garde = []; const debord = []; let n = 0; let taille = 0;
  (Array.isArray(liste) ? liste : []).forEach((c) => {
    if (!c || typeof c !== 'object') return;
    if (c.autre == null && n >= 60) return; // simple mention au-delà des 60 plus récentes : rien à reprendre
    let t = 0; try { t = JSON.stringify(c).length; } catch (e) { t = 0; }
    if (garde.length >= SYNC_CONFLITS_MAX || taille + t > SYNC_CONFLITS_OCTETS) { if (c.autre != null) debord.push(c); return; }
    if (c.autre == null) n += 1; garde.push(c); taille += t;
  });
  return { garde, debord };
}
function syncConflitsGarder(liste) { return syncConflitsBorner(liste).garde; }
// journaux des deux appareils réunis (sans doublon : clé, élément, date), les plus récents d'abord ; une entrée retirée sur un appareil
// (présente dans la version commune, absente d'un côté) n'est pas rétablie
const syncConflitCle = (c) => `${c.cle}|${c.id}|${c.date || ''}|${c.nature || ''}`;
function syncConflitsReunir(b, l, r) {
  const ok = (a) => (Array.isArray(a) ? a.filter((c) => c && typeof c === 'object') : []);
  const B = new Set(ok(b).map(syncConflitCle)); const Lk = new Set(ok(l).map(syncConflitCle)); const Rk = new Set(ok(r).map(syncConflitCle)); const vus = new Set(); const out = [];
  [...ok(l), ...ok(r)].forEach((c) => { const k = syncConflitCle(c); if (vus.has(k)) return; vus.add(k); if (B.has(k) && (!Lk.has(k) || !Rk.has(k))) return; out.push(c); });
  return out.sort((x, y) => (String(y.date || '') > String(x.date || '') ? 1 : String(y.date || '') < String(x.date || '') ? -1 : 0));
}
// 0.58.0-alpha.2 (audit A24) : n° et codes en double après une fusion (lots, lots finis, habillages, chantiers, n° des moûts reçus) — signalés
const SYNC_CODES = [['lots', 'code', 'lot'], ['lotsFinis', 'code', 'lot fini'], ['habillages', 'code', 'habillage'], ['chantiersTirage', 'numero', 'chantier de tirage'], ['chantiersMise', 'numero', 'chantier de mise en bouteille']];
function syncCodesDoubles(db) {
  const out = []; const voir = (cle, nom, code) => { const c = String(code || '').trim(); if (!c) return; const k = `${cle}|${c}`; out.push({ k, cle, nom, code: c }); };
  SYNC_CODES.forEach(([cle, champ, nom]) => (Array.isArray(db[cle]) ? db[cle] : []).forEach((x) => { if (x && typeof x === 'object') voir(cle, nom, x[champ]); }));
  (Array.isArray(db.ops) ? db.ops : []).forEach((o) => { if (o && o.type === 'entree_mout' && Array.isArray(o.entrees)) o.entrees.forEach((e) => { if (e && e.numLot) voir('mouts', 'moût reçu', e.numLot); }); });
  const n = {}; out.forEach((x) => { n[x.k] = (n[x.k] || 0) + 1; }); const vus = new Set();
  return out.filter((x) => n[x.k] > 1 && !vus.has(x.k) && vus.add(x.k));
}
// 0.58.0-alpha.2 (audit A22) : élément d'une liste retiré sur un appareil mais utilisé sur l'autre : remis (version de l'appareil, du Drive
// ou commune) et noté au journal
const SYNC_LISTES_USAGE = ['cepages', 'matieres', 'typesContenant', 'typesPerte', 'methodesFiltration', 'equipements', 'actionsHygiene', 'locaux', 'fractions', 'stades', 'couleursVin', 'echelles', 'qualifs', 'appellations'];
function syncListesRemettre(out, B, L, R, ctx) {
  if (!out.lists || typeof out.lists !== 'object' || typeof listUsage !== 'function') return;
  SYNC_LISTES_USAGE.forEach((key) => {
    const cur = out.lists[key]; if (!Array.isArray(cur)) return; const ids = new Set(cur.filter((x) => x && typeof x === 'object').map((x) => x.id));
    const sources = [['appareil', L], ['drive', R], ['appareil', B]]; const ajout = [];
    sources.forEach(([cote, D]) => { const A = D && D.lists && Array.isArray(D.lists[key]) ? D.lists[key] : []; A.forEach((x) => {
      if (!x || typeof x !== 'object' || !x.id || ids.has(x.id)) return; let n = 0; try { n = listUsage(out, key, x.id); } catch (e) { n = 0; }
      if (n > 0) { ids.add(x.id); ajout.push(x); ctx.conflit(`lists.${key}`, x.id, x, null, cote, 'restauration'); }
    }); });
    if (ajout.length) out.lists = { ...out.lists, [key]: [...cur, ...ajout] };
  });
}
// 0.58.0-alpha.2 (audit A21) : appellations du référentiel ou communes ajoutées sur deux appareils (identifiants d'avant, tirés au hasard) :
// le second exemplaire est gardé, masqué et marqué « doublonDe » ; les parcelles et pesées qui le citaient visent le premier (rien n'est supprimé)
function syncDedoublonner(out) {
  const res = { appellations: 0, crus: 0 };
  const L = out.lists && Array.isArray(out.lists.appellations) ? out.lists.appellations : null;
  if (L) {
    const prem = {}; const vers = {}; const nouv = L.map((a) => {
      if (!a || typeof a !== 'object' || !a.ref || !a.ref.id || a.doublonDe) return a; const k = a.ref.id;
      if (!prem[k]) { prem[k] = a.id; return a; } vers[a.id] = prem[k]; res.appellations += 1; return { ...a, doublonDe: prem[k], masque: true };
    });
    if (res.appellations) {
      out.lists = { ...out.lists, appellations: nouv };
      if (Array.isArray(out.parcelles)) out.parcelles = out.parcelles.map((p) => (p && vers[p.appellationId] ? { ...p, appellationId: vers[p.appellationId] } : p));
      if (Array.isArray(out.ops)) out.ops = out.ops.map((o) => (o && o.pesee && vers[o.pesee.appellationId] ? { ...o, pesee: { ...o.pesee, appellationId: vers[o.pesee.appellationId] } } : o));
    }
  }
  if (Array.isArray(out.crus)) {
    const prem = {}; const nouv = out.crus.map((c) => {
      if (!c || typeof c !== 'object' || !c.insee || !c.aire || c.doublonDe) return c; const k = String(c.insee);
      if (!prem[k]) { prem[k] = c.id; return c; } res.crus += 1; return { ...c, doublonDe: prem[k], masque: true };
    });
    if (res.crus) out.crus = nouv;
  }
  return res;
}
function syncFusion(B, L, R, opts) {
  opts = opts || {}; const st = { recus: {}, envoyes: {}, supprEnvoyees: 0, supprRecues: 0 }; const conflits = [];
  const now = opts.maintenant ? Date.parse(opts.maintenant) || Date.now() : Date.now();
  const tl = syncDateOk((L.meta && L.meta.modifLe) || '', now); const tr = syncDateOk((R.meta && R.meta.modifLe) || '', now); // 0.58.0-alpha.2 : date future ignorée
  const gagnant = opts.gagnant || (tr > tl ? 'drive' : 'appareil');
  const ctx = { st, gagnant, now, conflit: (cle, id, garde, autre, cote, nature) => conflits.push({ cle, id, libelle: syncLibelle(cle, garde || autre), garde: cote, nature, autre: autre === undefined ? null : autre }) };
  const out = {};
  [...new Set([...Object.keys(L), ...Object.keys(R), ...Object.keys(B || {})])].forEach((k) => {
    if (k === 'meta' || SYNC_CLES_PIEGE.includes(k)) return;
    const b = B ? B[k] : undefined; const l = L[k]; const r = R[k];
    if (k === 'schema') { out[k] = Math.max(num(l), num(r)) || l; return; }
    if (k === 'app') { out[k] = l !== undefined ? l : r; return; }
    if (SYNC_OBJETS.includes(k) && (l === undefined || (typeof l === 'object' && !Array.isArray(l))) && (r === undefined || (typeof r === 'object' && !Array.isArray(r)))) { out[k] = syncObjet(k, B ? (b || {}) : null, l, r, ctx); return; }
    if (estCollection(k, b, l, r)) { out[k] = syncCollection(k, B ? (b || []) : null, l || [], r || [], ctx); return; }
    const res = syncValeur(!!B && b !== undefined, b, l, r);
    if (res.k === 'egal' || res.k === 'recu' || res.k === 'envoye') { if (res.v !== undefined) out[k] = res.v; if (res.k !== 'egal') { const t = res.k === 'recu' ? st.recus : st.envoyes; t[k] = (t[k] || 0) + 1; } return; }
    const g = syncGagnantDe(ctx, l, r); out[k] = g === 'drive' ? (r !== undefined ? r : l) : (l !== undefined ? l : r);
    if (l !== undefined && r !== undefined) ctx.conflit(k, k, out[k], g === 'drive' ? l : r, g, 'modification');
  });
  syncListesRemettre(out, B, L, R, ctx); const dedoublonnes = syncDedoublonner(out);
  const ml = L.meta || {}; const mr = R.meta || {};
  const versions = [...new Set([...(mr.versions || []), ...(ml.versions || [])])].slice(-30);
  const { syncQuarantaine: q0, ...mr0 } = mr; // 0.58.0-alpha.2 : changements sensibles en attente propres à chaque appareil, jamais repris d'un fichier reçu
  const mb = (B && B.meta) || {};
  out.meta = { ...mr0, ...ml, seq: Math.max(num(ml.seq), num(mr.seq)), opSeq: Math.max(num(ml.opSeq), num(mr.opSeq)), versions,
    creeLe: [ml.creeLe, mr.creeLe].filter(Boolean).sort()[0] || ml.creeLe, exemple: !!(ml.exemple && mr.exemple),
    derniereExport: syncMax(ml.derniereExport, mr.derniereExport), derniereEnLigne: syncMax(ml.derniereEnLigne, mr.derniereEnLigne), modifLe: syncMaxPasse(now, ml.modifLe, mr.modifLe) || ml.modifLe || null };
  // 0.58.0-alpha.2 (audit A23) : journaux des conflits des deux appareils réunis (avant : celui de l'appareil écrasait celui du Drive)
  if (ml.syncConflits || mr.syncConflits) out.meta.syncConflits = syncConflitsReunir(mb.syncConflits, ml.syncConflits, mr.syncConflits);
  if (ml.syncQuarantaine) out.meta.syncQuarantaine = ml.syncQuarantaine; else delete out.meta.syncQuarantaine;
  // lots portant le même code (créés sur deux appareils entre deux synchronisations) ; 0.58.0-alpha.2 : aussi lots finis, habillages,
  // chantiers et n° des moûts reçus — signalés au journal (jamais renumérotés)
  const doublesL = new Set(syncCodesDoubles(L).map((x) => x.k)); const doubles = syncCodesDoubles(out);
  const doublons = doubles.filter((x) => x.cle === 'lots').map((x) => x.code);
  doubles.filter((x) => !doublesL.has(x.k)).forEach((x) => conflits.push({ cle: x.cle === 'mouts' ? 'ops' : x.cle, id: x.code, libelle: `${x.nom} « ${x.code} » en double`, garde: 'appareil', nature: 'doublon', autre: null }));
  const nb = (o) => Object.values(o).reduce((a, n) => a + n, 0);
  return { db: out, recus: st.recus, envoyes: st.envoyes, nRecus: nb(st.recus), nEnvoyes: nb(st.envoyes), supprEnvoyees: st.supprEnvoyees, supprRecues: st.supprRecues, conflits, gagnant, doublons, doublonsCodes: doubles.map((x) => ({ cle: x.cle, nom: x.nom, code: x.code })), dedoublonnes, identique: syncEmpreinte(out) === syncEmpreinte(R) && syncEmpreinte(out) === syncEmpreinte(L) };
}
// journal des conflits : reprendre la version écartée d'un élément
function conflitReprendre(d, c) {
  if (!c || c.autre === null || c.autre === undefined) return fail('Aucune autre version à reprendre.');
  const [k, sk] = String(c.cle).split('.');
  if (!sk && d[k] && typeof d[k] === 'object' && !Array.isArray(d[k])) { d[k] = { ...d[k], [c.id]: clone(c.autre) }; return okr(); }
  const arr = sk ? (d[k] || {})[sk] : d[k]; if (!Array.isArray(arr)) return fail('Élément introuvable.');
  const key = SYNC_CLES[c.cle] || ((x) => x.id); const i = arr.findIndex((x) => x && String(key(x)) === String(c.id));
  if (i >= 0) arr[i] = clone(c.autre); else arr.push(clone(c.autre));
  return okr();
}
// résumé lisible : « 3 opérations, 1 analyse »
const syncResume = (o) => Object.entries(o || {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([k, n]) => syncNom(k, n)).join(', ');
