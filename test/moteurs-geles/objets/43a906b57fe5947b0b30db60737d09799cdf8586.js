/* ============ SYNCHRONISATION SÛRE (0.203.0-alpha.1, audit L2-01, L2-05, L2-12) ============
   Constat : Google Drive et un dossier de l'ordinateur ou du réseau n'offrent pas d'écriture « seulement si le fichier n'a pas changé ».
   Deux appareils qui envoient au même moment passent tous deux le contrôle ; le second écrase le premier. Plus tard, l'appareil écrasé
   prenait sa propre version, jamais entrée dans l'histoire du fichier, pour une version commune : sa saisie était lue comme « supprimée
   ailleurs » et retirée de son propre appareil, sans message.
   Google Drive v3 (documentation lue le 26/12/2026) : files.update n'a ni etag ni condition documentée ; version et headRevisionId se
   lisent seulement ; chaque envoi laisse l'ancienne version dans revisions.list. Deux protections, la seconde suffit à elle seule :
   1. après chaque envoi, relecture après une attente au hasard (cloudEnvoiVerifier) : le fichier n'est plus le nôtre → réunion refaite ;
      notre envoi en a recouvert un autre → sa version est reprise dans les révisions (adaptateur : ecrases) et réunie ;
   2. un élément n'est « supprimé ailleurs » que si c'est prouvé :
      - la version commune est dans l'histoire du fichier reçu (sync.ancetres, 20, et sync.histoire, CLOUD_HISTOIRE_MAX) ;
      - histoire qui rejoint la nôtre plus haut que notre dernière version (« fourche ») : réunion sans version commune, rien n'est retiré ;
      - histoire trop longue pour se rejoindre (même fil, « incertaine ») : version commune = la dernière version sûre (e.solide), et un
        élément absent du dossier n'est retiré que si le dossier porte sa marque de suppression (32-sync.js).
   Version sûre : version restée dans l'histoire du fichier CLOUD_SOLIDE_MS après avoir été vue ; un envoi parti avant elle a abouti ou
   échoué (délai d'une requête : 5 minutes). Son instantané n'est jamais élagué.
   État de l'appareil (oenotrack-cloud), jamais dans la base : solide, candidate = { id, le }, averifier, doubles, modif, chaines. */
const CLOUD_HISTOIRE_MAX = 300; const CLOUD_SOLIDE_MS = 10 * 60000; const CLOUD_VERIF_MIN_MS = 250; const CLOUD_VERIF_MAX_MS = 1400;
const CLOUD_A_RELIRE = '__a_relire__';
const cloudUniques = (L, max) => [...new Set((L || []).filter((x) => typeof x === 'string' && x))].slice(0, max || CLOUD_HISTOIRE_MAX);
// histoire d'un fichier : sa version, puis ses ancêtres connus, du plus récent au plus ancien
const cloudChaine = (id, sync) => cloudUniques([id, ...((sync && sync.ancetres) || []), ...((sync && sync.histoire) || [])], CLOUD_HISTOIRE_MAX + 1);
// nouveau départ (dossier relié, repris, remplacé) : plus aucune version sûre ni vérification en attente
function cloudSuiviOublier(e) { ['solide', 'candidate', 'averifier', 'doubles', 'modif', 'chaines'].forEach((k) => { e[k] = null; }); return e; }
// instantanés à ne jamais élaguer sur cet appareil
const cloudSnapsGardes = (e, ...plus) => cloudUniques([e && e.syncId, e && e.solide && e.solide.id, e && e.candidate && e.candidate.id, ...plus], 8);
// histoire de chaque version dont cet appareil garde un instantané (les CLOUD_CHAINES_MAX dernières, écourtées) : dit si deux versions
// communes sont l'une dans l'histoire de l'autre
const CLOUD_CHAINES_MAX = 12;
function cloudChaineNoter(e, id, chaine) {
  const c = { ...(e.chaines || {}) }; delete c[id]; c[id] = cloudUniques(chaine, 60); const garde = cloudSnapsGardes(e, id);
  for (const k of Object.keys(c)) { if (Object.keys(c).length <= CLOUD_CHAINES_MAX) break; if (!garde.includes(k)) delete c[k]; }
  e.chaines = c;
}
/**
 * Version commune « virtuelle » : après deux envois au même moment, l'appareil et le dossier peuvent avoir plusieurs dernières versions
 * communes, dont aucune ne contient l'autre. Pour chaque élément (puis chaque champ), cs = ses valeurs dans ces versions, l = celle de
 * l'appareil, r = celle du dossier. Une valeur égale à celle de l'appareil dit que l'appareil n'y a rien changé ; égale à celle du
 * dossier, que le dossier n'y a rien changé. Un élément absent d'une version commune ne prouve rien : il a pu naître dans l'autre.
 */
function cloudBaseVirtuelle(cs, l, r, cle) {
  const D = cs.filter((c) => c !== undefined); if (!D.length) return undefined; const cc = D.map(canon); if (cc.every((c) => c === cc[0]) && (D.length === cs.length || !syncEstObj(D[0]))) return D[0];
  const obj = D.every(syncEstObj) && (l === undefined || syncEstObj(l)) && (r === undefined || syncEstObj(r));
  if (obj) { const out = {}; new Set(D.flatMap((c) => Object.keys(c))).forEach((k) => { if (SYNC_CLES_PIEGE.includes(k)) return; const v = cloudBaseVirtuelle(D.map((c) => c[k]), l ? l[k] : undefined, r ? r[k] : undefined, cle ? `${cle}.${k}` : k); if (v !== undefined) out[k] = v; }); return out; }
  const key = SYNC_CLES[cle] || ((x) => x.id); const listes = [...D, l, r].filter((x) => x !== undefined);
  if (listes.every(Array.isArray) && listes.some((a) => a.length) && listes.every((a) => a.every((x) => syncEstObj(x) && key(x) !== undefined))) {
    const M = (a) => new Map((a || []).map((x) => [String(key(x)), x])); const ms = D.map(M); const ml = M(l); const mr = M(r); const out = [];
    new Set(ms.flatMap((m) => [...m.keys()])).forEach((id) => { const v = cloudBaseVirtuelle(ms.map((m) => m.get(id)), ml.get(id), mr.get(id), `${cle}#`); if (v !== undefined) out.push(v); }); return out;
  }
  const cl = canon(l); if (l !== undefined && cc.includes(cl)) return l; const cr = canon(r); if (r !== undefined && cc.includes(cr)) return r; return D[0];
}
// chaine : histoire de la version qui est dans le dossier en ce moment ; quand : ISO
function cloudSolideSuivre(e, chaine, quand) {
  const t = Date.parse(quand) || Date.now(); const dedans = new Set(chaine || []); if (!dedans.size) return e;
  const c = e.candidate; if (c && t < c.le) c.le = t;
  if (c && !dedans.has(c.id)) e.candidate = null;
  else if (c && t - c.le >= CLOUD_SOLIDE_MS) { e.solide = { id: c.id, le: c.le }; e.candidate = null; }
  if (!e.candidate) e.candidate = { id: chaine[0], le: t };
  return e;
}
/**
 * Version commune entre cet appareil et une version reçue d'histoire « chaine ».
 * → { base, bases (plusieurs dernières versions communes), fil (retrouvée au-delà des vingt ancêtres), fourche (histoires séparées, version commune perdue), incertaine }
 */
async function cloudBaseCommune(h, e, sync, chaine, autre) {
  for (let i = 0; i < chaine.length; i += 1) { const b = await h.snapLire(chaine[i]); if (!b) continue;
    const C = e.chaines || {}; const vues = [chaine[i]]; const bases = [b];
    if (C[chaine[i]]) for (const id of chaine.slice(i + 1)) { if (bases.length >= 4) break; if (!C[id] || vues.some((v) => (C[v] || []).includes(id))) continue; const x = await h.snapLire(id); if (x) { vues.push(id); bases.push(x); } }
    return { base: b, fil: i > 20, ...(bases.length > 1 ? { bases } : {}) };
  }
  if (!e.syncId) return { base: null };
  const miennes = new Set([e.syncId, ...(e.lignee || [])]); const commun = chaine.find((id) => miennes.has(id));
  if (commun) return { base: null, fourche: commun !== e.syncId };
  if (autre) return { base: null, fourche: true };
  // 0.103.0-alpha.2 : même fil (le fichier n'a jamais été réécrit sans être lu), histoire trop longue pour se rejoindre
  if (e.fil && sync && sync.fil === e.fil) {
    for (const id of cloudUniques([e.solide && e.solide.id, e.syncId])) { let b = null; try { b = await h.snapLire(id); } catch (er) { b = null; } if (b) return { base: b, fil: true, incertaine: true }; }
  }
  return { base: null };
}

/* ---------- heure du service (L2-05) ----------
   h.ecart() : millisecondes à ajouter à l'horloge de cet appareil pour obtenir l'heure du service (0 : inconnue ou juste). Les dates
   écrites dans les données ne sont jamais corrigées : l'écart ne sert qu'à comparer deux versions. */
const cloudEcartDe = (h) => { try { return h.ecart ? num(h.ecart()) : 0; } catch (er) { return 0; } };
const cloudIsoPlus = (iso, ms) => { const t = Date.parse(iso || ''); return isNaN(t) ? '' : new Date(t + (ms || 0)).toISOString(); };
const cloudServiceMaintenant = (h) => { const x = cloudEcartDe(h); return x ? cloudIsoPlus(h.maintenant(), x) : h.maintenant(); };
// dernière modification de la base de cet appareil, à l'heure du service (celle reçue d'un autre appareil garde l'heure qu'il a donnée)
function cloudModifService(db, e, h) {
  const m = ((db && db.meta) || {}).modifLe || ''; if (!m) return ''; if (e.modif && e.modif.brut === m) return e.modif.service || m;
  const x = cloudEcartDe(h); return x ? cloudIsoPlus(m, x) || m : m;
}

/**
 * Réunit une version reçue (x : { R, sync, idR, com, chaine }) avec la base de cet appareil, et l'applique.
 * res : résultat de la synchronisation (recu, premier, protege, quarantaine) ; null si la synchronisation a été mise en pause entre-temps
 */
async function cloudReunir(h, e, res, x) {
  const { R, sync, com } = x; let base = com.base;
  // 0.87.0-alpha.1 (audit F-M3) : point de restauration avant une réunion sans version commune
  if (!base && h.pointRetour) { try { await h.pointRetour(h.lireLocale(), 'Avant réunion sans version commune avec le dossier'); } catch (er) { /* réunion quand même */ } }
  // 0.87.0-alpha.1 (audit F-C2) : sans version commune sûre, le dernier instantané de cet appareil dit ce qui y a été supprimé depuis
  let baseLocale = null; if ((!base || com.incertaine) && e.syncId) { try { baseLocale = await h.snapLire(e.syncId); } catch (er) { baseLocale = null; } }
  // versions que cet appareil a vues mais dont la version reçue ne vient pas (deux envois au même moment)
  const dedans = new Set(x.chaine || []); const horsHistoire = [];
  for (const id of Object.keys(e.chaines || {}).filter((k) => !dedans.has(k)).slice(-6)) { let s = null; try { s = await h.snapLire(id); } catch (er) { s = null; } if (s) horsHistoire.push(s); }
  if (h.interrompu && h.interrompu()) return null;
  // la base de l'appareil est lue ici, et plus rien n'attend jusqu'à h.appliquer : une saisie faite pendant les lectures n'est pas perdue
  const L = h.lireLocale(); if (com.bases) base = cloudBaseVirtuelle(com.bases, L, R, '');
  // 0.69.0-alpha.1 : base vide ou amputée d'un côté → fusion sans base commune (aucune suppression transmise)
  const protege = base ? syncBaseProtegee(base, L, R) : null; if (protege) res.protege = protege;
  const mL = cloudModifService(L, e, h); const mR = (sync && sync.modifService) || ((R.meta || {}).modifLe) || '';
  const fu = syncFusion(protege ? null : base, L, R, { maintenant: cloudServiceMaintenant(h), baseLocale: protege ? null : baseLocale, incertaine: !!com.incertaine && !protege, fourche: !!com.fourche, croisees: base ? { ici: horsHistoire, bases: com.bases || [base] } : null, modifL: mL, modifR: mR, ecartL: cloudEcartDe(h), ecartR: num(sync && sync.ecart) });
  res.recu = fu.identique && res.recu ? res.recu : fu; if (!base) res.premier = true;
  if (!fu.identique) {
    const nd = normalizeDb(clone(fu.db)); const de = (sync && sync.appareilNom) || ''; let debord = [];
    const q = syncQuarantaine(base, L, nd, R, { le: h.maintenant(), source: `${de || 'autre appareil'} · ${CLOUD_BASE}` }); if (q && (q.n || !res.quarantaine)) res.quarantaine = q;
    if (fu.conflits.length) { const b = syncConflitsBorner([...fu.conflits.map((c) => ({ ...c, date: h.maintenant(), fichier: CLOUD_BASE, appareil: de, ici: (h.appareil && h.appareil.nom) || '' })), ...((nd.meta && nd.meta.syncConflits) || [])]); nd.meta.syncConflits = b.garde; debord = b.debord; }
    h.appliquer(nd); if (debord.length && h.conflitsArchiver) { try { await h.conflitsArchiver(debord); } catch (er) { /* journal gardé tel quel */ } }
  }
  const m = ((h.lireLocale().meta) || {}).modifLe || ''; if (m) e.modif = { brut: m, service: [mL, mR].filter((v) => Date.parse(v)).sort((a, b) => Date.parse(b) - Date.parse(a))[0] || m };
  return fu;
}

/**
 * Autres versions à réunir avant d'envoyer : versions recouvertes par notre envoi ({ texte }), fichiers en double du même dossier
 * ({ texte, ref, rev }). Une version déjà dans notre histoire n'apporte rien ; une autre base (jeu d'exemple, remise à zéro, import) n'est
 * jamais réunie d'office. → références des doubles traités
 */
async function cloudAutresReunir(h, e, res, L) {
  const faits = [];
  for (const x of L) {
    if (h.interrompu && h.interrompu()) break;
    let lu = null; try { lu = await h.lire(x.texte); } catch (er) { continue; }
    const { db: R, sync } = lu; const idR = (sync && sync.id) || `r${hash36(String(x.texte))}`;
    if (idR === e.syncId || (e.lignee || []).includes(idR)) { if (x.ref) faits.push(x); continue; }
    const Lc = h.lireLocale(); if ((Lc.meta && Lc.meta.exemple) || (R.meta && R.meta.exemple)) continue;
    const chaine = cloudChaine(idR, sync); const com = await cloudBaseCommune(h, e, sync, chaine, true);
    if (syncRemplacementInfo({ L: Lc, R, base: com.base, syncId: e.syncId || idR })) continue;
    if (h.interrompu && h.interrompu()) break;
    if (!(await cloudReunir(h, e, res, { R, sync, idR, com, chaine }))) break; await h.snapEcrire(idR, R, cloudSnapsGardes(e, idR)); cloudChaineNoter(e, idR, chaine);
    e.lignee = cloudUniques([idR, ...(e.lignee || []), ...chaine]); res.recuperes = (res.recuperes || 0) + 1; if (x.ref) faits.push(x);
  }
  return faits;
}
// fichiers en double (deux appareils ont créé le fichier en même temps dans un dossier vide) : lus une fois par version, réunis, puis mis à la
// corbeille du service à une synchronisation suivante, quand notre version, qui les contient, est bien celle du dossier
async function cloudDoubles(f, dossier, e, h, res, info, stable) {
  if (!info || !Array.isArray(info.doubles) || !info.doubles.length || !f.lireDouble) { if (e.doubles) e.doubles = null; return; }
  const vus = { ...(e.doubles || {}) }; const aLire = [];
  for (const d of info.doubles.slice(0, 5)) {
    if (vus[d.ref] === d.rev) { if (stable && f.jeterDouble) { try { if (await f.jeterDouble(dossier, d.ref, d.rev)) { delete vus[d.ref]; res.doublesRetires = (res.doublesRetires || 0) + 1; } } catch (er) { if (er && (er.auth || er.reseau)) throw er; } } continue; }
    const r = await f.lireDouble(dossier, d.ref); if (r) aLire.push({ ref: d.ref, rev: r.rev, texte: r.texte });
  }
  if (aLire.length) (await cloudAutresReunir(h, e, res, aLire)).forEach((x) => { vus[x.ref] = x.rev; });
  e.doubles = Object.keys(vus).length ? vus : null;
}

/* ---------- après un envoi ----------
   w : { rev, tete?, avant?, sha?, id?, averifier? } rendu par l'adaptateur ; f.conditionnel : écriture refusée par le service quand le
   fichier a changé (Dropbox, OneDrive) → rien à vérifier. → { relire, textes [versions recouvertes par notre envoi] } */
async function cloudEnvoiControler(f, dossier, e) {
  const a = e.averifier; const res = { relire: false, textes: [] }; if (!a) return res;
  try {
    const i = await f.infoBase(dossier);
    if (i) { const meme = a.sha && i.sha ? a.sha === i.sha : String(i.rev) === String(a.rev); if (meme) { if (String(e.rev) === String(a.rev)) e.rev = i.rev; } else { e.rev = CLOUD_A_RELIRE; res.relire = true; } }
    if (f.ecrases) { try { res.textes = (await f.ecrases(dossier, a)) || []; } catch (er) { if (er && (er.auth || er.reseau)) throw er; res.textes = []; } }
    e.averifier = null;
  } catch (er) { /* réseau coupé : contrôle refait au début de la synchronisation suivante (e.averifier gardé) */ }
  return res;
}
async function cloudEnvoiVerifier(f, dossier, e, h, w) {
  const faire = w && w.averifier !== undefined ? w.averifier : !f.conditionnel; if (!faire || !w) return { relire: false, textes: [] };
  e.averifier = { rev: w.rev, ...(w.id ? { id: w.id } : {}), ...(w.tete ? { tete: w.tete, avant: w.avant || '' } : {}), ...(w.sha ? { sha: w.sha } : {}) };
  if (h.pause) await h.pause(Math.round(CLOUD_VERIF_MIN_MS + Math.random() * (CLOUD_VERIF_MAX_MS - CLOUD_VERIF_MIN_MS)));
  return cloudEnvoiControler(f, dossier, e);
}
