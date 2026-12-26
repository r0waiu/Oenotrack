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
  materielPrete: ['matériel prêté ou consigné', 'matériels prêtés ou consignés'], // 0.199.0-alpha.1
  ecritures: ['correction gardée', 'corrections gardées'], ecrituresChaine: ['écriture numérotée', 'écritures numérotées'], // 0.191.0-alpha.1
  blocages: ['lot bloqué', 'lots bloqués'], rappels: ['rappel ou exercice de traçabilité', 'rappels et exercices de traçabilité'], // 0.190.0-alpha.1
  impressionsPlans: ['mise en page de l’impression d’un plan', 'mises en page des impressions des plans'], // 0.101.0-alpha.1
  planNettoyageImpression: ['réglage d’impression du plan de nettoyage', 'réglages d’impression du plan de nettoyage'], // 0.69.0-alpha.1
  reglesMaintenance: ['règle de maintenance', 'règles de maintenance'], // 0.182.0-alpha.1
  reglesFrequence: ['règle de fréquence', 'règles de fréquence'], // 0.78.0-alpha.1
  degustations: ['dégustation', 'dégustations'], // 0.97.0-alpha.1
  fichesDegustation: ['fiche de dégustation', 'fiches de dégustation'], // 0.122.0-alpha.1
  assemblagesFictifs: ['projet d’assemblage', 'projets d’assemblage'], // 0.98.0-alpha.1
  titresMouvement: ['titre de mouvement', 'titres de mouvement'] /* 0.130.0-alpha.1 */, declarationsRecolte: ['déclaration de récolte', 'déclarations de récolte'] /* 0.136.0-alpha.1 */, declarationsProduction: ['déclaration de production', 'déclarations de production'], declarationsAnnuelles: ['déclaration annuelle', 'déclarations annuelles'], bilansBio: ['explication de bilan', 'explications de bilan'], conformiteEcarts: ['alerte de conformité écartée', 'alertes de conformité écartées'] /* 0.142.0-alpha.1 */ /* 0.139.0-alpha.1 */, contratsAchat: ['contrat d’achat', 'contrats d’achat'] /* 0.135.0-alpha.1 */, comptesMouvements: ['mouvement d’un compte de partenaire', 'mouvements des comptes de partenaires'], comptesAttributions: ['lot attribué à un partenaire', 'lots attribués aux partenaires'] /* 0.134.0-alpha.1 */, emplacements: ['emplacement de cave', 'emplacements de cave'], caissesRefs: ['référence de caisse', 'références de caisses'], caissesMouvements: ['mouvement de caisses', 'mouvements de caisses'] /* 0.146.0-alpha.1 */, fournisseursHygiene: ['fournisseur de produits d’hygiène', 'fournisseurs de produits d’hygiène'], fournisseursMaintenance: ['fournisseur de produits de maintenance', 'fournisseurs de produits de maintenance'], fournisseursDocs: ['document de fournisseur', 'documents de fournisseurs'] /* 0.147.0-alpha.1 */, declarationsRemise: ['déclaration de remise en cercle', 'déclarations de remise en cercle'], declarationsTransvasage: ['déclaration de transvasement', 'déclarations de transvasement'] /* 0.104.0-alpha.1 */, // 0.103.0-alpha.1
  dossiersFacon: ['dossier de travail à façon', 'dossiers de travail à façon'], // 0.193.0-alpha.1
  soleras: ['réserve perpétuelle', 'réserves perpétuelles'], // 0.176.0-alpha.1
  echantillons: ['échantillon de laboratoire', 'échantillons de laboratoire'], // 0.108.0-alpha.1
  journeeEcartes: ['ligne écartée de « Ma journée »', 'lignes écartées de « Ma journée »'], // 0.128.0-alpha.1
  tableauxReglages: ['réglage d’un tableau', 'réglages des tableaux'], // 0.145.0-alpha.1
  ticketsImprimes: ['tickets de pesée imprimés', 'tickets de pesée imprimés'], // 0.200.0-alpha.1
  structureChoix: ['niveau d’affichage d’une personne', 'niveaux d’affichage des personnes'], // 0.200.0-alpha.1
  listesProduits: ['modèle de liste de produits', 'modèles de liste de produits'], // 0.167.0-alpha.1
  registresQuestions: ['question aux registres', 'questions aux registres'], // 0.197.0-alpha.1
  rapportsTrace: ['modèle de rapport de traçabilité', 'modèles de rapport de traçabilité'], // 0.129.0-alpha.1
  auditArchives: ['archive du journal des accès', 'archives du journal des accès'], // 0.86.0-alpha.1
  ops: ['opération', 'opérations'], lots: ['lot', 'lots'], lotsFinis: ['lot fini', 'lots finis'], contenants: ['contenant', 'contenants'], analyses: ['analyse', 'analyses'],
  produits: ['produit', 'produits'], arrivages: ['arrivage', 'arrivages'], fournisseurs: ['fournisseur', 'fournisseurs'], regles: ['règle d’intrant', 'règles d’intrants'],
  docs: ['document', 'documents'], previsions: ['opération à réaliser', 'opérations à réaliser'], fiches: ['fiche', 'fiches'], modelesFiches: ['modèle de fiche', 'modèles de fiches'],
  hygiene: ['entrée d’hygiène', 'entrées d’hygiène'], alertes: ['alerte', 'alertes'], apporteurs: ['partenaire', 'partenaires'], crus: ['cru', 'crus'], parcelles: ['parcelle', 'parcelles'],
  plansLieux: ['plan des lieux', 'plans des lieux'], plansCuverie: ['fond du plan de cuverie', 'fonds du plan de cuverie'], sites: ['site', 'sites'], campagnes: ['campagne', 'campagnes'], operateurs: ['opérateur', 'opérateurs'], utilisateurs: ['utilisateur', 'utilisateurs'], profils: ['profil de droits', 'profils de droits'], audit: ['entrée du journal des accès', 'entrées du journal des accès'], formulaires: ['formulaire d’opération', 'formulaires d’opérations'], analysesParams: ['paramètre d’analyse', 'paramètres d’analyse'], analysesModeles: ['modèle d’analyse', 'modèles d’analyse'],
  catalogues: ['catalogue importé', 'catalogues importés'], catalogueReglage: ['réglage des catalogues', 'réglages des catalogues'], plafonds: ['plafond de revendication', 'plafonds des revendications'], // 0.30.0-alpha.1
  schemas: ['schéma de vinification', 'schémas de vinification'], // 0.31.0-alpha.1
  plansVinif: ['plan de vinification', 'plans de vinification'], // 0.39.0-alpha.1
  chantiersMise: ['chantier de mise en flacons', 'chantiers de mise en flacons'], // 0.50.0-alpha.2
  codifRegles: ['règle de codification', 'règles de codification'], codifTables: ['table de codification', 'tables de codification'], codifModelesExpl: ['modèle de codification de l’exploitation', 'modèles de codification de l’exploitation'], habillages: ['habillage ou mise en carton', 'habillages et mises en carton'], // 0.41.0-alpha.1
  chantiersTirage: ['chantier de tirage', 'chantiers de tirage'], // 0.42.0-alpha.2
  declarationsTirage: ['déclaration de tirage', 'déclarations de tirage'], // 0.42.0-alpha.4
  mouvementsHygiene: ['réception ou inventaire de produit d’hygiène', 'réceptions et inventaires de produits d’hygiène'], // 0.172.0-alpha.1
  regulStocks: ['régularisation de stock', 'régularisations de stock'], produitsMaintenance: ['produit de maintenance', 'produits de maintenance'], mouvementsMaintenance: ['mouvement de stock de maintenance', 'mouvements de stock de maintenance'], // 0.36.0-alpha.1
  drmProduits: ['produit de la DRM', 'produits de la DRM'], drmRattachements: ['rattachement à la DRM', 'rattachements à la DRM'], drmSorties: ['saisie de la DRM', 'saisies de la DRM'], drmDeclarations: ['DRM déposée', 'DRM déposées'], drmHistorique: ['DRM déposée puis rouverte', 'DRM déposées puis rouvertes'], drmCartons: ['régime d’un carton expédié (DRM)', 'régimes des cartons expédiés (DRM)'], // 0.32.0-alpha.1
  // 0.58.0-alpha.2 (audit A25) : collections synchronisées depuis longtemps, enfin nommées dans les messages
  journalPressoir: ['entrée du journal du pressoir', 'entrées du journal du pressoir'], planNettoyage: ['ligne du plan de nettoyage', 'lignes du plan de nettoyage'], planMaintenance: ['ligne du plan de maintenance', 'lignes du plan de maintenance'],
  compteursReleves: ['relevé de compteur', 'relevés de compteur'], /* 0.160.0-alpha.1 */ maintenance: ['intervention de maintenance', 'interventions de maintenance'], hygieneAcquits: ['tâche d’hygiène acquittée', 'tâches d’hygiène acquittées'], gardeJournal: ['entrée du journal de sécurité', 'entrées du journal de sécurité'],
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
// 0.203.0-alpha.1 (audit L2-05) : dates comparées à l'heure du service — écart d'horloge de cet appareil (ecartL) et de celui qui a écrit le
// fichier (ecartR), en millisecondes ; les dates gardées dans les données ne changent pas
function syncDateElementMs(x, now, ecart) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return 0;
  return [x.modifieLe, typeof x.maj === 'string' ? x.maj : x.maj && typeof x.maj === 'object' ? x.maj.le : '', x.le, x.modifLe].map((v) => (typeof v === 'string' && /^\d{4}-\d\d-\d\d/.test(v) ? (Date.parse(v) || 0) + (Date.parse(v) && v.length > 10 ? ecart || 0 : 0) : 0)).filter((t) => t && t <= now + SYNC_FUTUR_MS).sort((a, b) => b - a)[0] || 0;
}
function syncGagnantDe(ctx, l, r) {
  if (ctx.ecartL || ctx.ecartR) { const a = syncDateElementMs(l, ctx.now, ctx.ecartL); const b = syncDateElementMs(r, ctx.now, ctx.ecartR); return a && b && a !== b ? (b > a ? 'drive' : 'appareil') : ctx.gagnant; }
  const tl = syncDateElement(l, ctx.now); const tr = syncDateElement(r, ctx.now);
  if (tl && tr && tl !== tr) return tr > tl ? 'drive' : 'appareil'; return ctx.gagnant;
}
// listes de textes (onglets masqués, vignobles, types de vins) : ajouts et retraits des deux côtés réunis (ensembles)
function syncEnsemble(b, l, r) {
  const B = new Set(Array.isArray(b) ? b : []); const Lx = Array.isArray(l) ? l : []; const Rx = Array.isArray(r) ? r : []; const out = [];
  [...Lx, ...Rx].forEach((x) => { if (out.includes(x)) return; if (B.has(x) && (!Lx.includes(x) || !Rx.includes(x))) return; out.push(x); });
  return out;
}
const SYNC_ENSEMBLES = ['catalogueReglage.masques', 'settings.recolte.propres' /* 0.203.0-alpha.1 (audit L1-05) */, 'settings.structure.types' /* 0.200.0-alpha.1 */, 'settings.modulesOff', 'settings.profilViticole.regions', 'settings.profilViticole.types'];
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
// 0.69.0-alpha.1 : toute liste d'objets portant un identifiant (id, idu des références cadastrales, uid) est réunie élément par élément
// (ajouts des deux côtés gardés, retraits faits d'un côté transmis, élément modifié des deux côtés fusionné champ par champ)
const SYNC_SOUS_CLES = ['id', 'idu', 'uid'];
function syncSousCle(...arrs) {
  const tous = arrs.filter((a) => a !== undefined && a !== null); if (!tous.every(Array.isArray)) return null; const els = tous.flat(); if (!els.length) return null;
  return SYNC_SOUS_CLES.find((k) => els.every((x) => x && typeof x === 'object' && !Array.isArray(x) && (typeof x[k] === 'string' || typeof x[k] === 'number') && String(x[k]) !== '')) || null;
}
function syncSousListe(b, l, r, o) {
  const k = syncSousCle(b, l, r); if (!k) return null; const aBase = !o || o.aBase !== false;
  const M = (a) => new Map((a || []).map((x) => [String(x[k]), x])); const mb = M(b); const ml = M(l); const mr = M(r); const out = [];
  const ordre = [...new Set([...(l || []).map((x) => String(x[k])), ...(r || []).map((x) => String(x[k])), ...mb.keys()])];
  for (const id of ordre) {
    const vl = ml.get(id); const vr = mr.get(id); const enBase = aBase && mb.has(id);
    if (!enBase && (vl === undefined || vr === undefined)) { out.push(vl !== undefined ? vl : vr); continue; } // ajouté d'un seul côté
    const x = syncValeur(enBase, mb.get(id), vl, vr);
    if (x.k !== 'conflit') { if (x.v !== undefined) out.push(x.v); continue; } // retiré d'un côté : x.v absent
    if (vl === undefined || vr === undefined) { out.push(vl !== undefined ? vl : vr); continue; } // retiré d'un côté, modifié de l'autre : gardé
    const m = syncEstObj(vl) && syncEstObj(vr) ? syncChampsDetail(enBase ? mb.get(id) : undefined, vl, vr, { aBase: enBase }) : null;
    if (!m || m.conflits.length) return null; out.push(m.v);
  }
  return out;
}
// fusion champ par champ d'un élément. o : { aBase (false : premier contact, sans base commune), gagnant ('drive' | 'appareil' :
// pour les champs modifiés des deux côtés ; absent : aucun gagnant, le champ reste en conflit) } → { v, conflits: [champs], fusion }
function syncChampsDetail(b, l, r, o) {
  o = o || {}; const aBase = o.aBase !== false && syncEstObj(b); const B0 = aBase ? b : {}; const out = {}; const conflits = []; let fusion = false;
  for (const k of new Set([...Object.keys(l), ...Object.keys(r), ...Object.keys(B0)])) {
    if (SYNC_CLES_PIEGE.includes(k)) continue;
    if ((k === 'modifLe' || k === 'modifieLe' || k === 'maj') && typeof l[k] === 'string' && typeof r[k] === 'string') { out[k] = l[k] > r[k] ? l[k] : r[k]; continue; }
    if (k === 'maj' && syncEstObj(l[k]) && syncEstObj(r[k]) && typeof l[k].le === 'string' && typeof r[k].le === 'string') { out[k] = l[k].le >= r[k].le ? l[k] : r[k]; continue; } // date de la dernière modification : la plus récente
    const enBase = aBase && k in B0; const x = syncValeur(enBase, B0[k], l[k], r[k]);
    if (x.k !== 'conflit') { if (x.v !== undefined) out[k] = x.v; continue; }
    if (!enBase && (l[k] === undefined || r[k] === undefined)) { out[k] = l[k] !== undefined ? l[k] : r[k]; fusion = true; continue; } // champ ajouté d'un seul côté
    const sl = syncSousListe(enBase ? B0[k] : undefined, l[k], r[k], { aBase: enBase }); if (sl) { out[k] = sl; fusion = true; continue; }
    if (syncTextes(l[k]) && syncTextes(r[k]) && Array.isArray(l[k]) && Array.isArray(r[k]) && syncTextes(enBase ? B0[k] : undefined)) { out[k] = syncEnsemble(enBase ? B0[k] : [], l[k], r[k]); fusion = true; continue; }
    if (syncEstObj(l[k]) && syncEstObj(r[k]) && !(enBase && B0[k] !== undefined && !syncEstObj(B0[k]))) { const m = syncChampsDetail(enBase ? B0[k] : undefined, l[k], r[k], o); out[k] = m.v; m.conflits.forEach((c) => conflits.push(`${k}.${c}`)); fusion = true; continue; }
    conflits.push(k); if (o.gagnant) { const v = o.gagnant === 'drive' ? (r[k] !== undefined ? r[k] : l[k]) : (l[k] !== undefined ? l[k] : r[k]); if (v !== undefined) out[k] = v; }
  }
  return { v: out, conflits, fusion };
}
// fusion stricte (avant 0.69 : fiches du catalogue, comptes, matériel) : null si un même champ a changé des deux côtés
function syncChamps(b, l, r) { const m = syncChampsDetail(b, l, r, { aBase: true }); return m.conflits.length ? null : m.v; }
// 0.69.0-alpha.1 : références cadastrales réunies → la première référence, le contour et le texte sont réécrits depuis la liste réunie
function syncParcelleRecaler(b, l, r, v) {
  if (!v || !Array.isArray(v.cadastreRefs) || typeof parcelleCadastreEcrire !== 'function') return v;
  const memes = (x) => canon(x && x.cadastreRefs) === canon(v.cadastreRefs);
  if (memes(l) || memes(r)) return v;
  const p = { ...v }; const avant = typeof parcelleCadastreRefs === 'function' ? parcelleCadastreRefs(b) : [];
  p.cadastre = [l && l.cadastre, r && r.cadastre].filter((x) => typeof x === 'string' && x.trim()).join(', ');
  try { parcelleCadastreEcrire(p, v.cadastreRefs.filter((x) => x && x.idu), { avant }); } catch (e) { return v; }
  return p;
}
const SYNC_RECALER = { parcelles: syncParcelleRecaler };
// collections dont un élément doit rester entier quand un même champ a changé des deux côtés (une opération à moitié de chaque
// appareil pourrait ne plus se rejouer) : fusion champ par champ seulement sans champ en conflit
const SYNC_ENTIERS = ['ops'];
// champs d'une opération sans effet sur le rejeu : réunis même quand l'autre appareil a changé les volumes
const SYNC_OPS_LIBRES = ['notes', 'operateurs', 'champs', 'ia', 'verifie', 'verifiePar', 'verifieLe', 'modifLe', 'modifieLe', 'modifPar', 'par', 'le', 'motif', 'ref', 'documents'];
function syncOpsFusionnables(b, l, r) {
  if (!syncEstObj(b)) return false; const ch = (x) => [...new Set([...Object.keys(x), ...Object.keys(b)])].filter((k) => canon(x[k]) !== canon(b[k]) && !SYNC_OPS_LIBRES.includes(k));
  return !(ch(l).length && ch(r).length); // un seul appareil a touché aux volumes, dates ou contenants
}
function syncCollection(cle, B, L, R, ctx) {
  const key = SYNC_CLES[cle] || ((x) => x.id); const st = ctx.st;
  const mk = (a) => { const m = new Map(); (a || []).forEach((x) => { if (x && typeof x === 'object') m.set(String(key(x)), x); }); return m; };
  const mb = mk(B); const ml = mk(L); const mr = mk(R); const aBase = !!B;
  const ids = (a) => (a || []).filter((x) => x && typeof x === 'object').map((x) => String(key(x)));
  const iL = ids(L); const iR = ids(R); const iB = ids(B);
  const memeOrdre = (x, y) => { const X = new Set(x); const Y = new Set(y); const sx = x.filter((i) => Y.has(i)); const sy = y.filter((i) => X.has(i)); return sx.join('\u0001') === sy.join('\u0001'); }; // 0.86.0-alpha.3 (audit F-M4) : ensembles au lieu de recherches imbriquées (×10 sur 20 000 opérations), même résultat
  const ordre = aBase && memeOrdre(iL, iB) && !memeOrdre(iR, iB) ? iR : iL; // un ordre changé d'un seul côté (stades, catalogue…) est repris
  const val = new Map(); const tous = [...new Set([...iL, ...iR, ...iB])];
  tous.forEach((id) => {
    const b = mb.get(id); const l = ml.get(id); const r = mr.get(id);
    const res = syncValeur(aBase && mb.has(id), b, l, r);
    if (res.k === 'egal') { if (l !== undefined) val.set(id, l); return; }
    // 0.203.0-alpha.1 : remis exprès d'un côté après une suppression connue de l'autre → gardé
    if (aBase && mb.has(id) && (l === undefined) !== (r === undefined) && !cle.includes('.')) { const k = `${cle}|${id}`; if (l === undefined ? ctx.remisLa(k) : ctx.remisIci(k)) { val.set(id, l === undefined ? r : l); const t = l === undefined ? st.recus : st.envoyes; t[cle] = (t[cle] || 0) + 1; return; } }
    // 0.203.0-alpha.1 (audit L2-01) : version commune non prouvée → un élément absent du dossier n'est retiré que si le dossier porte sa marque
    if (res.k === 'recu' && res.v === undefined && ctx.incertaine && !cle.includes('.') && !SYNC_MARQUES_HORS.includes(cle) && typeof l.id === 'string' && !ctx.marquesR[`${cle}|${l.id}`]) { val.set(id, l); ctx.retenus += 1; st.envoyes[cle] = (st.envoyes[cle] || 0) + 1; return; }
    if (res.k === 'recu') { if (res.v !== undefined) val.set(id, res.v); st.recus[cle] = (st.recus[cle] || 0) + 1; return; }
    if (res.k === 'envoye') { if (res.v !== undefined) val.set(id, res.v); st.envoyes[cle] = (st.envoyes[cle] || 0) + 1; return; }
    // l'élément n'existe que d'un côté sans base commune : c'est un ajout
    if (!(aBase && mb.has(id)) && (l === undefined || r === undefined)) { if (ctx.croise && !(l === undefined ? ctx.remisLa : ctx.remisIci)(`${cle}|${id}`) && syncCroiseSupprime(ctx.croise, `${cle}|${id}`, l, r)) return; const v = l !== undefined ? l : r; val.set(id, v); const t = l !== undefined ? st.envoyes : st.recus; t[cle] = (t[cle] || 0) + 1; return; }
    // supprimé d'un côté, modifié de l'autre : on garde la version modifiée
    if (l === undefined || r === undefined) { const v = l !== undefined ? l : r; val.set(id, v); ctx.conflit(cle, id, v, null, l !== undefined ? 'appareil' : 'drive', 'suppression'); const t = l !== undefined ? st.envoyes : st.recus; t[cle] = (t[cle] || 0) + 1; return; }
    // 0.69.0-alpha.1 : fusion champ par champ pour toutes les collections (avant : fiches du catalogue, comptes, matériel) — un champ
    // modifié sur un seul appareil n'est plus jamais perdu ; un champ modifié des deux côtés : version la plus récente, l'autre au journal
    if (syncEstObj(l) && syncEstObj(r) && (!aBase || !mb.has(id) || syncEstObj(b)) && (!SYNC_ENTIERS.includes(cle) || (aBase && mb.has(id) && syncOpsFusionnables(b, l, r)))) {
      const enBase = aBase && mb.has(id); const g0 = syncGagnantDe(ctx, l, r);
      const m = syncChampsDetail(enBase ? b : undefined, l, r, { aBase: enBase, gagnant: SYNC_ENTIERS.includes(cle) ? undefined : g0 });
      if (!m.conflits.length || !SYNC_ENTIERS.includes(cle)) {
        const v = SYNC_RECALER[cle] ? SYNC_RECALER[cle](enBase ? b : undefined, l, r, m.v) : m.v; val.set(id, v);
        if (m.conflits.length) ctx.conflit(cle, id, v, g0 === 'drive' ? l : r, g0, 'modification', m.conflits);
        st.recus[cle] = (st.recus[cle] || 0) + 1; st.envoyes[cle] = (st.envoyes[cle] || 0) + 1; return;
      }
    }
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
// 0.203.0-alpha.1 (audit L1-05) : réglages réunis d'un seul bloc jusque-là (une saisie sur deux écartée) — champ par champ
const SYNC_SOUS_203 = ['settings.drm', 'settings.rendementsEncuvage', 'settings.pressoir', 'settings.pressoir.valeurs', 'settings.pressoir.rebechesPct', 'settings.pressoir.valeursProfils', 'settings.pressoir.dates', 'settings.tirageProfil', 'settings.declarationTirage', 'settings.contratsAchat', 'settings.recolte', 'settings.qr', 'settings.lotsCuveAuto', 'settings.fermentation', 'settings.partenairesNum', 'settings.caisses', 'planNettoyageImpression.entete', 'planNettoyageImpression.sections'];
// profil de pressurage changé d'un côté : ses valeurs vont avec lui, le bloc reste entier (version la plus récente, l'autre au journal)
const SYNC_SOUS_SI = { 'settings.pressoir': (l, r) => !l || !r || (l.profil || '') === (r.profil || '') };
const SYNC_SOUS_OBJETS = [...SYNC_SOUS_203, 'settings.structure', 'settings.structure.forces' /* 0.200.0-alpha.1 */, 'settings.ensuitePlus', 'apparence.qualifColors', 'apparence.cepageColors', 'apparence.echelleColors', 'settings.profilViticole', 'settings.profilViticole.forces', 'settings.carto', 'settings.carto.communes',
  'settings.exercice' /* 0.192.0-alpha.1 */, 'settings.experimental', 'settings.nsf' /* 0.163.0-alpha.1 */, 'settings.referentiel', 'settings.referentiel.exceptions', 'settings.referentiel.veille', 'settings.suiviSeuils' /* 0.107.0-alpha.1 */, 'settings.titres' /* 0.130.0-alpha.1 */, 'settings.travailFacon' /* 0.193.0-alpha.1 */, 'settings.travailFacon.postes', 'settings.suiviSeuils.rappels' /* 0.128.0-alpha.1 */, 'settings.labos', 'settings.labos.correspondances' /* 0.108.0-alpha.1 */, 'settings.liqueurs', 'settings.liqueurs.dosages' /* 0.111.0-alpha.1 */, 'settings.degustation', 'settings.degustation.seuilsEcart' /* 0.121.0-alpha.1 */, 'settings.degustation.aromesPlus' /* 0.180.0-alpha.1 */, 'settings.degustation.fichesEtapes' /* 0.123.0-alpha.1 */, 'settings.docsRechiffrement', 'settings.docsRechiffrement.faits' /* 0.124.0-alpha.1 */, 'settings.partenairesComptes', 'settings.partenairesComptes.ecartes' /* 0.177.0-alpha.1 */, 'settings.hygieneLieux', 'settings.hygieneLieux.places' /* 0.162.0-alpha.1 */, 'settings.couleursProduits', ...['nature', 'natureMaint', 'lieux', 'mention', 'rev', 'contact', 'classe'].map((k) => `settings.couleursProduits.${k}`) /* 0.168.0-alpha.1 */];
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
    if (SYNC_SOUS_OBJETS.includes(sous) && (!SYNC_SOUS_SI[sous] || SYNC_SOUS_SI[sous](l0[k], r0[k])) && [l0[k], r0[k]].every((x) => x === undefined || syncEstObj(x)) && (syncEstObj(l0[k]) || syncEstObj(r0[k]))) { out[k] = syncObjet(sous, aBase ? (syncEstObj(b0[k]) ? b0[k] : {}) : null, l0[k], r0[k], ctx); return; }
    if (estCollection(sous, b0[k], l0[k], r0[k])) { out[k] = syncCollection(sous, aBase ? (b0[k] || []) : null, l0[k] || [], r0[k] || [], ctx); return; }
    if (SYNC_ENSEMBLES.includes(sous) && [b0[k], l0[k], r0[k]].every(syncTextes) && (l0[k] !== undefined || r0[k] !== undefined)) { const x = syncValeur(aBase && k in b0, b0[k], l0[k], r0[k]); out[k] = x.k === 'conflit' ? syncEnsemble(aBase ? b0[k] : null, l0[k], r0[k]) : (x.v !== undefined ? x.v : undefined); if (out[k] === undefined) delete out[k]; if (x.k === 'recu' || x.k === 'conflit') ctx.st.recus[cle] = (ctx.st.recus[cle] || 0) + 1; if (x.k === 'envoye' || x.k === 'conflit') ctx.st.envoyes[cle] = (ctx.st.envoyes[cle] || 0) + 1; return; }
    const res = syncValeur(aBase && k in b0, b0[k], l0[k], r0[k]);
    if (res.k === 'egal') { if (l0[k] !== undefined) out[k] = l0[k]; return; }
    if (res.k === 'recu' || res.k === 'envoye') { if (res.v !== undefined) out[k] = res.v; const t = res.k === 'recu' ? ctx.st.recus : ctx.st.envoyes; t[cle] = (t[cle] || 0) + 1; return; }
    if (SYNC_TRACES.includes(sous)) { const v = syncTraceGarder(l0[k], r0[k]); if (v !== undefined) out[k] = v; return; } // 0.87.0-alpha.1 : trace de migration
    if (l0[k] === undefined || r0[k] === undefined) { const v = l0[k] !== undefined ? l0[k] : r0[k]; out[k] = v; if (aBase && k in b0) ctx.conflit(cle, k, v, null, l0[k] !== undefined ? 'appareil' : 'drive', 'suppression'); const t = l0[k] !== undefined ? ctx.st.envoyes : ctx.st.recus; t[cle] = (t[cle] || 0) + 1; return; }
    if ((cle.includes('.') || cle === 'catalogueReglage' || cle === 'planNettoyageImpression') && SYNC_SILENCIEUX.includes(k) && typeof l0[k] === 'string' && typeof r0[k] === 'string') { const tl = syncDateOk(l0.le || l0.maj || l0.modifLe, ctx.now); const tr = syncDateOk(r0.le || r0.maj || r0.modifLe, ctx.now); out[k] = k === 'par' ? (tr > tl ? r0[k] : l0[k]) : (syncDateOk(r0[k], ctx.now) > syncDateOk(l0[k], ctx.now) ? r0[k] : l0[k]); return; }
    const g = syncGagnantDe(ctx, l0[k], r0[k]); out[k] = g === 'drive' ? r0[k] : l0[k]; ctx.conflit(cle, k, out[k], g === 'drive' ? l0[k] : r0[k], g, 'modification');
  });
  return out;
}
// 0.87.0-alpha.1 (audit, migrations datées) : traces d'une migration faite une fois par chaque appareil (même conversion, autre date) —
// la plus ancienne est gardée, sans conflit au journal
const SYNC_TRACES = ['settings.stades204', 'settings.catalogue204' /* 0.204.0-alpha.1 */, 'settings.profils200' /* 0.200.0-alpha.1 */, 'settings.ops131', 'settings.ops117', 'settings.ops113', 'settings.termes047', 'settings.termes095', 'settings.termes105', 'settings.nomsCasse076', 'settings.frequences077', 'settings.eauHygiene083', 'settings.typeBelon097', 'settings.moduleMise050', 'settings.stadeMise050', 'settings.bioLibelle', 'settings.schemasConvertis'];
const syncTraceDate = (x) => (x && typeof x === 'object' && typeof x.le === 'string' ? x.le : '');
function syncTraceGarder(l, r) { if (l === undefined) return r; if (r === undefined) return l; const a = syncTraceDate(l); const b = syncTraceDate(r); return a && b ? (b < a ? r : l) : a ? l : b ? r : l; }
const SYNC_OBJETS = ['settings', 'entreprise', 'apparence', 'lists', 'catalogueReglage', 'planNettoyageImpression' /* 0.203.0-alpha.1 (audit L1-05) */];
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
// 0.198.0-alpha.1 (audit S-02) : comptes, profils, sécurité, chiffrement, assistant IA commun, journaux — jamais repris depuis le journal des
// conflits (ils passent par la mise en attente) ; un conflit de ce genre écrit dans le fichier du dossier est écarté à la réception
const SYNC_CONFLIT_RESERVES = ['utilisateurs', 'profils', 'audit', 'auditArchives', 'ecritures', 'ecrituresChaine', 'meta', 'gardeJournal'];
function syncConflitReserve(c) {
  const cle = String((c && c.cle) || ''); if (SYNC_CONFLIT_RESERVES.includes(cle.split('.')[0])) return true; const ch = `${cle}.${(c && c.id) || ''}`;
  return SYNC_SENSIBLES.some((s) => cle === s || ch === s || cle.startsWith(`${s}.`) || ch.startsWith(`${s}.`));
}
function syncConflitsReunir(b, l, r) {
  const ok = (a) => (Array.isArray(a) ? a.filter((c) => c && typeof c === 'object') : []);
  const B = new Set(ok(b).map(syncConflitCle)); const Lk = new Set(ok(l).map(syncConflitCle)); const Rk = new Set(ok(r).map(syncConflitCle)); const vus = new Set(); const out = [];
  [...ok(l), ...ok(r).filter((c) => !syncConflitReserve(c))].forEach((c) => { const k = syncConflitCle(c); if (vus.has(k)) return; vus.add(k); if (B.has(k) && (!Lk.has(k) || !Rk.has(k))) return; out.push(c); });
  return out.sort((x, y) => (String(y.date || '') > String(x.date || '') ? 1 : String(y.date || '') < String(x.date || '') ? -1 : 0));
}
// 0.58.0-alpha.2 (audit A24) : n° et codes en double après une fusion (lots, lots finis, habillages, chantiers, n° des moûts reçus) — signalés
const SYNC_CODES = [['lots', 'code', 'lot'], ['lotsFinis', 'code', 'lot fini'], ['habillages', 'code', 'habillage'], ['chantiersTirage', 'numero', 'chantier de tirage'], ['chantiersMise', 'numero', 'chantier de mise en flacons'],
  // 0.198.0-alpha.1 (audit T-02, T-03) : numéros tirés sur deux appareils hors ligne
  ['echantillons', 'code', 'échantillon'], ['titresMouvement', 'numero', 'titre de mouvement'], ['contratsAchat', 'numero', 'contrat d’achat'], ['degustations', 'numero', 'dégustation'], ['assemblagesFictifs', 'numero', 'projet d’assemblage'], ['rappels', 'numero', 'rappel de lot'], ['dossiersFacon', 'numero', 'dossier à façon'],
  ['declarationsTirage', 'numero', 'déclaration de tirage'], ['declarationsRemise', 'numero', 'déclaration de remise en cercle'], ['declarationsTransvasage', 'numero', 'déclaration de transvasement'], ['declarationsRecolte', 'numero', 'déclaration de récolte'], ['declarationsProduction', 'numero', 'déclaration de production'], ['declarationsAnnuelles', 'numero', 'déclaration annuelle']];
function syncCodesDoubles(db) {
  const out = []; const voir = (cle, nom, code) => { const c = String(code || '').trim(); if (!c) return; const k = `${cle}|${c}`; out.push({ k, cle, nom, code: c }); };
  SYNC_CODES.forEach(([cle, champ, nom]) => { if (cle !== 'lots') (Array.isArray(db[cle]) ? db[cle] : []).forEach((x) => { if (x && typeof x === 'object' && !x.rangeLe) voir(cle, nom, x[champ]); }); }); // 0.199.0-alpha.1 : une déclaration rangée n'est plus un doublon
  // 0.127.0-alpha.1 : lots — le même n° à deux étapes différentes est accepté ; seuls deux lots nés à la même étape sont signalés
  codeDoublesEtape(db).forEach((g) => { const k = `lots|${g.etape}|${g.code}`; out.push({ k, cle: 'lots', nom: 'lot', code: g.code }, { k, cle: 'lots', nom: 'lot', code: g.code }); });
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
// 0.69.0-alpha.1 : protection contre l'écrasement par une base vide ou amputée (appareil réinitialisé, stockage du navigateur vidé
// alors que la base commune est restée, fichier du dossier remplacé par une base neuve) : plus de la moitié des éléments de la base
// commune absents d'un côté (au moins 20) → ce ne sont pas des suppressions voulues ; la fusion se fait sans base commune (rien n'est
// supprimé, tout est réuni) et l'appareil le signale
const SYNC_PERTE_MIN = 20;
function syncCompterElements(db) {
  const ids = new Set(); if (!db || typeof db !== 'object') return ids;
  Object.keys(db).forEach((k) => { if (k === 'meta' || k === 'audit' || !Array.isArray(db[k])) return; db[k].forEach((x) => { if (x && typeof x === 'object' && x.id !== undefined) ids.add(`${k}|${x.id}`); }); });
  return ids;
}
function syncPerteMassive(B, X) {
  if (!B || !X) return null; const b = syncCompterElements(B); if (b.size < SYNC_PERTE_MIN) return null; const x = syncCompterElements(X);
  let manquants = 0; b.forEach((id) => { if (!x.has(id)) manquants += 1; });
  return manquants >= SYNC_PERTE_MIN && manquants * 2 > b.size ? { manquants, total: b.size } : null;
}
function syncBaseProtegee(B, L, R) {
  const l = syncPerteMassive(B, L); const r = syncPerteMassive(B, R);
  return l || r ? { cote: l ? 'appareil' : 'drive', ...(l || r) } : null;
}
// 0.87.0-alpha.1 (audit F-C2) : marques de suppression synchronisées — meta.supprimes = { 'collection|id': { le, h } } (h = empreinte de
// l'élément supprimé). Notées à chaque synchronisation qui a une version commune (ou, sans elle, d'après le dernier instantané de cet
// appareil : opts.baseLocale), réunies d'un appareil à l'autre (la plus récente), élaguées après SYNC_MARQUES_MOIS mois (0.203.0-alpha.1, audit L2-06 : 36 au lieu de 12, une tablette de vendange peut rester éteinte plus d'un an). Une fusion sans
// version commune (appareil resté longtemps sans synchroniser, chaîne des versions perdue) retire l'élément marqué s'il est resté tel
// qu'il était au moment de la suppression (même empreinte) ou s'il n'a pas changé depuis (date propre ≤ marque) ; modifié depuis : gardé,
// et noté au journal des conflits (rien n'est perdu). Une fusion avec une version commune n'est pas changée.
const SYNC_MARQUES_MOIS = 36; const SYNC_MARQUES_MAX = 40000; const SYNC_MARQUES_HORS = ['meta', 'audit', 'auditArchives', 'ecritures', 'ecrituresChaine'];
const syncMarqueEmpreinte = (x) => hash36(canon(x));
function syncElementsPar(db) {
  const m = new Map(); if (!db || typeof db !== 'object') return m;
  Object.keys(db).forEach((k) => { if (SYNC_MARQUES_HORS.includes(k) || SYNC_CLES_PIEGE.includes(k) || !Array.isArray(db[k])) return; db[k].forEach((x) => { if (x && typeof x === 'object' && !Array.isArray(x) && typeof x.id === 'string' && x.id) m.set(`${k}|${x.id}`, x); }); });
  return m;
}
function syncMarquesNorm(m) {
  const out = {}; if (!m || typeof m !== 'object' || Array.isArray(m)) return out;
  Object.keys(m).forEach((k) => { const v = m[k]; if (SYNC_CLES_PIEGE.includes(k) || !/^[^|]+\|.+/.test(k) || !v || typeof v !== 'object' || typeof v.le !== 'string' || !/^\d{4}-\d\d-\d\d/.test(v.le)) return; out[k] = { le: v.le, h: typeof v.h === 'string' ? v.h : '' }; });
  return out;
}
// éléments présents avant et absents après : supprimés (marqués à la date le)
function syncMarquesNouvelles(avant, apres, le) {
  const a = syncElementsPar(avant); const b = syncElementsPar(apres); const out = {};
  a.forEach((x, k) => { if (!b.has(k)) out[k] = { le, h: syncMarqueEmpreinte(x) }; });
  return out;
}
function syncMarquesReunir(...listes) {
  const out = {};
  listes.forEach((m) => { const n = syncMarquesNorm(m); Object.keys(n).forEach((k) => { if (!out[k] || n[k].le > out[k].le) out[k] = n[k]; }); });
  return out;
}
function syncMarquesElaguer(m, now) {
  const lim = new Date(now || Date.now()); lim.setMonth(lim.getMonth() - SYNC_MARQUES_MOIS); const iso = lim.toISOString();
  const e = Object.entries(syncMarquesNorm(m)).filter(([, v]) => v.le >= iso).sort((x, y) => (x[1].le < y[1].le ? 1 : x[1].le > y[1].le ? -1 : 0)).slice(0, SYNC_MARQUES_MAX);
  const out = {}; e.forEach(([k, v]) => { out[k] = v; }); return out;
}
// dernier instantané de l'appareil utilisable pour noter ses suppressions : jamais si l'appareil a été vidé ou amputé (perte massive,
// aucune donnée de l'exploitation, ou plus de SYNC_PERTE_MIN éléments et plus du quart disparus depuis : stockage effacé, base remplacée)
function syncBaseLocaleSure(bl, L) {
  if (!bl || !L || syncPerteMassive(bl, L)) return false;
  if (typeof baseNbDonnees === 'function' && !baseNbDonnees(L)) return false;
  const a = syncElementsPar(bl); const b = syncElementsPar(L); let n = 0; a.forEach((x, k) => { if (!b.has(k)) n += 1; });
  return !(n > SYNC_PERTE_MIN && n * 4 > a.size);
}
// envoi au dossier sans rien recevoir avant : suppressions faites ici depuis la dernière version envoyée ou reçue (prev) marquées dans
// la base envoyée (S, copie) ; marques déjà connues (ici et dans prev) gardées
// suppression déduite d'une version « d » qui la portait déjà marquée : la date de la marque reste celle de la suppression (une date plus
// récente l'emporterait sur un élément remis exprès entre-temps), sauf élément remis puis supprimé de nouveau
function syncMarquesDeja(m, d) { const x = (d && d.meta) || {}; const s = syncMarquesNorm(x.supprimes); const r = syncMarquesNorm(x.remis); Object.keys(m).forEach((k) => { if (s[k] && !(r[k] && r[k].le > s[k].le)) delete m[k]; }); return m; }
// marques « m » qu'aucune des bases ne connaît encore (ni marque, ni élément remis) : une marque connue garde sa date
function syncMarquesSans(m, ...bases) { bases.forEach((d) => { const x = (d && d.meta) || {}; [x.supprimes, x.remis].forEach((s) => Object.keys(s || {}).forEach((k) => { delete m[k]; })); }); return m; }
function syncMarquesSortie(prev, S, now) {
  if (!S || typeof S !== 'object') return S; const le = new Date(now || Date.now()).toISOString();
  const m = syncMarquesElaguer(syncMarquesReunir((S.meta || {}).supprimes, prev && prev.meta ? prev.meta.supprimes : null, prev && syncBaseLocaleSure(prev, S) ? syncMarquesDeja(syncMarquesNouvelles(prev, S, le), S) : null), now || Date.now());
  const presents = syncElementsPar(S); Object.keys(m).forEach((k) => { if (presents.has(k)) delete m[k]; });
  const remis = syncRemisDe(S, prev ? [prev] : [], le); Object.keys(remis).forEach((k) => { if (!presents.has(k)) delete remis[k]; }); // 0.203.0-alpha.1 : remis exprès
  const avecR = Object.keys(remis).length; if (!Object.keys(m).length && !avecR && !(S.meta || {}).supprimes && !(S.meta || {}).remis) return S;
  const meta = { ...(S.meta || {}) }; if (Object.keys(m).length) meta.supprimes = m; else delete meta.supprimes; if (avecR) meta.remis = remis; else delete meta.remis; return { ...S, meta };
}
// fusion sans version commune : éléments marqués retirés (voir plus haut) → { retires, gardes }
function syncMarquesAppliquer(out, marques, ctx) {
  let retires = 0; let gardes = 0; const n = syncMarquesNorm(marques);
  Object.keys(out).forEach((k) => {
    if (SYNC_MARQUES_HORS.includes(k) || !Array.isArray(out[k])) return;
    const reste = out[k].filter((x) => {
      if (!x || typeof x !== 'object' || typeof x.id !== 'string') return true; const m = n[`${k}|${x.id}`]; if (!m) return true;
      const d = syncDateElement(x, ctx.now);
      if ((m.h && syncMarqueEmpreinte(x) === m.h) || (d && d <= m.le)) { retires += 1; return false; }
      gardes += 1; ctx.conflit(k, x.id, x, null, 'appareil', 'suppression'); return true;
    });
    if (reste.length !== out[k].length) out[k] = reste;
  });
  return { retires, gardes };
}
// 0.203.0-alpha.1 (audit L2-01) : deux envois au même moment — un élément absent des versions communes n'est pas toujours un ajout. Présent
// seulement dans le dossier : supprimé ici s'il était, identique, dans une version vue par cet appareil et dont celle du dossier ne vient
// pas (o.ici). Présent seulement ici : supprimé là-bas si le dossier porte la marque de cette même version, qu'aucune version vue par cet
// appareil ne portait (sinon il a été remis exprès ici, « Annuler »).
function syncCroisePreparer(o, L, R) {
  if (!o) return null; const mL = syncMarquesNorm((L.meta || {}).supprimes); const mR = syncMarquesNorm((R.meta || {}).supprimes); if (!o.ici.length && o.bases.length < 2 && !Object.keys(mL).length && !Object.keys(mR).length) return null;
  const presents = o.ici.length ? syncElementsPar(L) : new Map(); const retires = new Map(); o.ici.forEach((s) => syncElementsPar(s).forEach((x, k) => { if (!presents.has(k)) { const v = retires.get(k) || []; v.push(canon(x)); retires.set(k, v); } }));
  const connues = new Set(); [...o.ici, ...o.bases].forEach((s) => Object.keys(((s && s.meta) || {}).supprimes || {}).forEach((k) => connues.add(k)));
  // marques que la version commune ne connaissait pas : la suppression est arrivée d'un côté sans que l'autre l'ait vue
  const communes = new Set(); o.bases.forEach((s) => Object.keys(((s && s.meta) || {}).supprimes || {}).forEach((k) => communes.add(k)));
  return { retires, connues, communes, marquesL: mL, marques: mR };
}
function syncCroiseSupprime(c, k, l, r) {
  if (l === undefined) { const ml = c.marquesL[k]; return (c.retires.get(k) || []).includes(canon(r)) || (!!ml && !!ml.h && !c.communes.has(k) && syncMarqueEmpreinte(r) === ml.h); }
  const m = c.marques[k]; return !!m && !!m.h && !c.connues.has(k) && syncMarqueEmpreinte(l) === m.h;
}
// éléments remis exprès après une suppression déjà transmise (« Annuler », point de restauration) : meta.remis = { 'collection|id': { le } } —
// sans cette note, un autre appareil qui a appris la suppression la referait. avant : versions d'où vient db
function syncRemisDe(db, avant, le, recue) { // recue : version reçue — ses propres marques ne disent rien (une version d'avant 0.87 garde la marque et l'élément)
  const out = {}; const r0 = syncMarquesNorm((db.meta || {}).remis); Object.keys(r0).forEach((k) => { out[k] = { le: r0[k].le }; });
  const marques = syncMarquesReunir(recue ? null : (db.meta || {}).supprimes, ...(avant || []).map((a) => ((a && a.meta) || {}).supprimes)); const cles = Object.keys(marques); if (!cles.length) return out;
  const presents = syncElementsPar(db); cles.forEach((k) => { if (presents.has(k) && !(out[k] && out[k].le >= marques[k].le)) out[k] = { le }; }); return out;
}
function syncFusion(B, L, R, opts) {
  opts = opts || {}; const st = { recus: {}, envoyes: {}, supprEnvoyees: 0, supprRecues: 0 }; const conflits = [];
  const now = opts.maintenant ? Date.parse(opts.maintenant) || Date.now() : Date.now();
  const tl = syncDateOk(opts.modifL || (L.meta && L.meta.modifLe) || '', now); const tr = syncDateOk(opts.modifR || (R.meta && R.meta.modifLe) || '', now); // 0.58.0-alpha.2 : date future ignorée
  // 0.69.0-alpha.1 : premier contact (aucune base commune : appareil qui rejoint un dossier existant) → la version du dossier partagé
  // l'emporte pour un élément modifié des deux côtés (avant : la base la plus récente, souvent celle de l'appareil neuf) ; les éléments
  // et les champs propres à l'appareil sont ajoutés
  // 0.203.0-alpha.1 : « fourche » (deux envois au même moment, version commune perdue) : les deux côtés se valent, la date départage
  const gagnant = opts.gagnant || (!B && !opts.fourche ? 'drive' : tr > tl ? 'drive' : 'appareil');
  // 0.156.0-alpha.1 : heure de chaque version (horodatage propre à l'élément, sinon date de modification de sa base)
  const leBase = (cote) => ((cote === 'drive' ? R : L).meta || {}).modifLe || '';
  const incertaine = !!B && !!opts.incertaine; const ctx = { st, gagnant, now, incertaine, retenus: 0, croise: B ? syncCroisePreparer(opts.croisees, L, R) : null, marquesR: incertaine ? syncMarquesNorm((R.meta || {}).supprimes) : {}, ecartL: num(opts.ecartL), ecartR: num(opts.ecartR), conflit: (cle, id, garde, autre, cote, nature, champs) => conflits.push({ cle, id, libelle: syncLibelle(cle, garde || autre), garde: cote, nature, autre: autre === undefined ? null : autre, ...(champs && champs.length ? { champs: champs.slice(0, 20) } : {}),
    leGarde: syncDateElement(garde) || leBase(cote), leAutre: syncDateElement(autre) || leBase(cote === 'drive' ? 'appareil' : 'drive') }) };
  // 0.203.0-alpha.1 : éléments remis exprès d'un côté, que l'autre ne le savait pas encore remis
  { const isoN = new Date(now).toISOString(); const avantL = [B, opts.baseLocale, ...((opts.croisees || {}).ici || []), ...((opts.croisees || {}).bases || [])].filter(Boolean); ctx.remisL = syncRemisDe(L, avantL, isoN); ctx.remisR = syncRemisDe(R, B ? [B] : [], isoN, true);
    const mL = syncMarquesNorm((L.meta || {}).supprimes); const mR = syncMarquesNorm((R.meta || {}).supprimes);
    const plus = (a, b, m, k) => !!a[k] && !(b[k] && b[k].le >= a[k].le) && !(m[k] && m[k].le >= a[k].le); ctx.remisLa = (k) => plus(ctx.remisR, ctx.remisL, mL, k); ctx.remisIci = (k) => plus(ctx.remisL, ctx.remisR, mR, k); }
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
  // 0.87.0-alpha.1 (audit F-C2) : marques de suppression — nouvelles (version commune, sinon dernier instantané de cet appareil s'il
  // n'a pas été vidé), réunies, appliquées seulement sans version commune
  const leM = new Date(now).toISOString(); const bl = (!B || incertaine) && opts.baseLocale && syncBaseLocaleSure(opts.baseLocale, L) ? opts.baseLocale : null;
  const marques = syncMarquesElaguer(syncMarquesReunir((L.meta || {}).supprimes, (R.meta || {}).supprimes, B ? syncMarquesDeja(syncMarquesNouvelles(B, L, leM), L) : null, B && !incertaine ? syncMarquesDeja(syncMarquesNouvelles(B, R, leM), R) : null, bl ? syncMarquesDeja(syncMarquesNouvelles(bl, L, leM), L) : null,
    // 0.203.0-alpha.1 (audit L2-01) : supprimé ici alors que l'envoi qui le portait a été recouvert — la marque est posée malgré tout
    ...((opts.croisees || {}).ici || []).map((s) => (syncBaseLocaleSure(s, L) ? syncMarquesSans(syncMarquesNouvelles(s, L, leM), L, R, ...(opts.croisees.ici || []), ...(opts.croisees.bases || [])) : null))), now);
  // base restaurée exprès d'un côté (point de restauration, sauvegarde importée : meta.restaureLe) : ses éléments ne sont pas retirés par
  // une marque plus ancienne, et la marque est oubliée (l'élément est voulu de nouveau)
  if (!B || incertaine) [[L, (L.meta || {}).restaureLe], [R, (R.meta || {}).restaureLe]].forEach(([X, rl]) => { const d = syncDateOk(rl || '', now); if (!d) return; const ids = syncElementsPar(X); Object.keys(marques).forEach((k) => { if (ids.has(k) && marques[k].le < d) delete marques[k]; }); });
  // remis plus récemment que la marque : la marque ne vaut plus ; supprimé de nouveau depuis : la note « remis » est oubliée
  const remis = syncMarquesElaguer(syncMarquesReunir(ctx.remisL, ctx.remisR), now); Object.keys(remis).forEach((k) => { if (marques[k] && marques[k].le < remis[k].le && out[k.split('|')[0]] && syncElementsPar({ [k.split('|')[0]]: out[k.split('|')[0]] }).has(k)) delete marques[k]; else if (marques[k]) delete remis[k]; });
  const parMarques = (B && !incertaine) || opts.marques === false ? { retires: 0, gardes: 0 } : syncMarquesAppliquer(out, marques, ctx); st.supprRecues += parMarques.retires;
  { const presents = syncElementsPar(out); Object.keys(marques).forEach((k) => { if (presents.has(k)) delete marques[k]; }); } // une marque ne décrit qu'un élément absent : élément gardé ou remis → marque oubliée
  if (typeof ecrSyncReunir === 'function') ecrSyncReunir(out, L, R); // 0.191.0-alpha.1 : corrections et écritures numérotées, en ajout seul
  syncListesRemettre(out, B, L, R, ctx); const dedoublonnes = syncDedoublonner(out);
  const ml = L.meta || {}; const mr = R.meta || {};
  const versions = [...new Set([...(mr.versions || []), ...(ml.versions || [])])].slice(-30);
  const { syncQuarantaine: q0, ...mr0 } = mr; // 0.58.0-alpha.2 : changements sensibles en attente propres à chaque appareil, jamais repris d'un fichier reçu
  const mb = (B && B.meta) || {};
  out.meta = { ...mr0, ...ml, seq: Math.max(num(ml.seq), num(mr.seq)), opSeq: Math.max(num(ml.opSeq), num(mr.opSeq)), versions,
    creeLe: [ml.creeLe, mr.creeLe].filter(Boolean).sort()[0] || ml.creeLe, exemple: !!(ml.exemple && mr.exemple),
    derniereExport: syncMax(ml.derniereExport, mr.derniereExport), derniereEnLigne: syncMax(ml.derniereEnLigne, mr.derniereEnLigne), modifLe: syncMaxPasse(now, ml.modifLe, mr.modifLe) || ml.modifLe || null };
  // 0.103.0-alpha.2 : souche de la base (remise à zéro, import) — la plus récente des deux, pour que les autres appareils la voient aussi
  { const sl = ml.souche && ml.souche.id ? ml.souche : null; const sr = mr.souche && mr.souche.id ? mr.souche : null; const sx = sl && sr ? (String(sr.le || '') > String(sl.le || '') ? sr : sl) : sl || sr; if (sx) out.meta.souche = { ...sx }; }
  // 0.58.0-alpha.2 (audit A23) : journaux des conflits des deux appareils réunis (avant : celui de l'appareil écrasait celui du Drive)
  if (ml.syncConflits || mr.syncConflits) out.meta.syncConflits = syncConflitsReunir(mb.syncConflits, ml.syncConflits, mr.syncConflits);
  if (ml.syncQuarantaine) out.meta.syncQuarantaine = ml.syncQuarantaine; else delete out.meta.syncQuarantaine;
  if (Object.keys(marques).length) out.meta.supprimes = marques; else delete out.meta.supprimes;
  { const m = {}; Object.keys(remis).forEach((k) => { m[k] = { le: remis[k].le }; }); if (Object.keys(m).length) out.meta.remis = m; else delete out.meta.remis; }
  // lots portant le même code (créés sur deux appareils entre deux synchronisations) ; 0.58.0-alpha.2 : aussi lots finis, habillages,
  // chantiers et n° des moûts reçus — signalés au journal (jamais renumérotés)
  // 0.127.0-alpha.1 : un doublon déjà présent sur l'appareil ou dans le dossier n'est pas né de cette réunion — ni message, ni journal
  const doublesL = new Set(syncCodesDoubles(L).map((x) => x.k)); const doublesR = new Set(syncCodesDoubles(R).map((x) => x.k)); const doubles = syncCodesDoubles(out).filter((x) => !doublesL.has(x.k) && !doublesR.has(x.k));
  const doublons = uniq(doubles.filter((x) => x.cle === 'lots').map((x) => x.code));
  doubles.forEach((x) => conflits.push({ cle: x.cle === 'mouts' ? 'ops' : x.cle, id: x.code, libelle: `${x.nom} « ${x.code} » en double`, garde: 'appareil', nature: 'doublon', autre: null }));
  const nb = (o) => Object.values(o).reduce((a, n) => a + n, 0);
  return { db: out, recus: st.recus, envoyes: st.envoyes, nRecus: nb(st.recus), nEnvoyes: nb(st.envoyes), supprEnvoyees: st.supprEnvoyees, supprRecues: st.supprRecues, conflits, gagnant, marquesRetirees: parMarques.retires, marquesGardees: parMarques.gardes, retenus: ctx.retenus, doublons, doublonsCodes: doubles.map((x) => ({ cle: x.cle, nom: x.nom, code: x.code })), dedoublonnes, identique: syncEmpreinte(out) === syncEmpreinte(R) && syncEmpreinte(out) === syncEmpreinte(L) };
}
// journal des conflits : reprendre la version écartée d'un élément
const k0Interdit = (c) => [c.cle, c.id].some((x) => /(^|\.)(__proto__|constructor|prototype)(\.|$)/.test(String(x)));
function conflitReprendre(d, c) {
  if (!c || c.autre === null || c.autre === undefined) return fail('Aucune autre version à reprendre.');
  if (syncConflitReserve(c)) return fail('Les comptes, la sécurité et les journaux ne se reprennent pas depuis le journal des conflits.'); // 0.198.0-alpha.1 (audit S-02)
  if (k0Interdit(c)) return fail('Élément introuvable.');
  // 0.203.0-alpha.1 (audit L1-05) : champ d'un réglage réuni champ par champ (« settings.drm » › « evv ») — seul ce champ est repris
  if (SYNC_SOUS_OBJETS.includes(c.cle)) { const ch = String(c.cle).split('.'); let o = d; for (const p of ch) { if (!syncEstObj(o[p])) o[p] = {}; else o[p] = { ...o[p] }; o = o[p]; } o[c.id] = clone(c.autre); return okr(); }
  const [k, sk] = String(c.cle).split('.');
  if (!sk && d[k] && typeof d[k] === 'object' && !Array.isArray(d[k])) { d[k] = { ...d[k], [c.id]: clone(c.autre) }; return okr(); }
  const arr = sk ? (d[k] || {})[sk] : d[k]; if (!Array.isArray(arr)) return fail('Élément introuvable.');
  const key = SYNC_CLES[c.cle] || ((x) => x.id); const i = arr.findIndex((x) => x && String(key(x)) === String(c.id));
  if (i >= 0) arr[i] = clone(c.autre); else arr.push(clone(c.autre));
  return okr();
}
// résumé lisible : « 3 opérations, 1 analyse »
const syncResume = (o) => Object.entries(o || {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([k, n]) => syncNom(k, n)).join(', ');
