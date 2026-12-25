/* ============ DROITS LIMITÉS À UN SITE (0.201.0-alpha.1) ============
   Choix validé par l'exploitation (25/12/2026) : « au choix par personne » — chaque compte reçoit ses sites et, pour les autres sites,
   le réglage « lecture seule » ou « masqué ».
   - utilisateurs[].sites = { ids: [sites permis], ailleurs: 'lecture' | 'masque' } ; absent = tous les sites (comme avant) ;
     administrateurs : toujours tous les sites ; sans identifiants : aucune limite ; `siteId` (site habituel, 0.200) reste à part et doit
     faire partie des sites permis quand la limite existe.
   - un élément sans site connu est permis : rien n'est bloqué par manque d'information ; un mouvement entre deux sites exige les deux.
   - « lecture seule » et « masqué » : même refus d'écriture (gardeDroits) ; seul l'affichage diffère (interface : 40g-sites-droits.jsx).
   - comme les autres droits, cela organise le travail : cela ne protège pas d'une personne laissée seule devant le poste, et la
     synchronisation transporte toujours toute la base.
   Une version antérieure garde le champ et ne limite rien. */
const SITES_AILLEURS = [['lecture', 'Lecture seule'], ['masque', 'Masqué']];
const SITES_AILLEURS_AIDE = { lecture: 'Les autres sites restent visibles ; leurs boutons de saisie sont grisés.', masque: 'Les cuves, pesées, opérations, tâches d’hygiène et emplacements des autres sites ne sont pas montrés. La traçabilité, les registres et les rapports restent complets, en lecture.' };
const SITES_HONNETETE = 'Comme les autres droits, ce réglage organise le travail : il ne protège pas d’une personne laissée seule devant le poste, et la synchronisation transporte toujours toute la base sur chaque appareil.';
// réglage d'un compte tel qu'il est gardé : null = tous les sites
function sitesLimiteNorm(s) {
  if (!s || typeof s !== 'object' || !Array.isArray(s.ids)) return null;
  const ids = uniq(s.ids.filter((id) => id && typeof id === 'string')); if (!ids.length) return null;
  return { ids, ailleurs: s.ailleurs === 'masque' ? 'masque' : 'lecture' };
}
// limite en vigueur pour une personne : null = aucune (sans identifiants, administrateur, compte sans réglage)
function sitesLimite(db, uid) {
  if (!securiteActive(db)) return null; const u = utilisateurDe(db, uid); if (!u || estAdmin(db, uid)) return null;
  const n = sitesLimiteNorm(u.sites); if (!n) return null; const S = quaiSites(db);
  return { ids: n.ids.filter((id) => S.some((s) => s.id === id)), ailleurs: n.ailleurs, permis: new Set(n.ids), connus: new Set(S.map((s) => s.id)), masque: n.ailleurs === 'masque' };
}
const sitesLimiteDe = (db, x) => (x && typeof x === 'object' ? x : x === null ? null : sitesLimite(db, x)); // uid ou limite déjà calculée
// site permis en écriture / visible à l'écran ; site vide ou inconnu : permis
const sitePermisL = (L, siteId) => !L || !siteId || !L.connus.has(siteId) || L.permis.has(siteId);
const siteVisibleL = (L, siteId) => sitePermisL(L, siteId) || !L.masque;
const sitePermis = (db, uid, siteId) => sitePermisL(sitesLimiteDe(db, uid), siteId);
const siteVisible = (db, uid, siteId) => siteVisibleL(sitesLimiteDe(db, uid), siteId);
const sitesPermisNoms = (db, uid) => { const L = sitesLimiteDe(db, uid); return L ? L.ids.map((id) => quaiSiteNom(db, id)).filter(Boolean) : []; };
// résumé d'un compte (liste des comptes, journal des accès) : '' = tous les sites
function sitesResume(db, u) {
  const n = sitesLimiteNorm(u && u.sites); if (!n) return '';
  const noms = n.ids.map((id) => quaiSiteNom(db, id)).filter(Boolean);
  return `${noms.length ? noms.join(', ') : 'aucun site connu'} — ailleurs : ${n.ailleurs === 'masque' ? 'masqué' : 'lecture seule'}`;
}

/* ---------- site(s) d'un élément : une seule fonction ---------- */
const SITES_SANS_PLACE = '-';
function siteElementListe(db, kind, x, R) {
  const S = new Set(); if (!x) return [];
  const ok = (id) => { if (id && quaiSiteOk(db, id)) S.add(id); };
  const C = (cid) => { const c = cid && (db.contenants || []).find((y) => y && y.id === cid); if (c) ok(c.siteId); };
  const E = (pid) => { const e = pid && pid !== SITES_SANS_PLACE && (db.emplacements || []).find((y) => y && y.id === pid); if (e) ok(e.siteId); };
  const Q = (eid) => { const e = eid && ((db.lists && db.lists.equipements) || []).find((y) => y && y.id === eid); if (e) ok(e.siteId); };
  const P = (pid) => { const pi = pid && R && R.pinfo && R.pinfo[pid]; if (pi) C(pi.contenantId); };
  if (kind === 'site') ok(typeof x === 'string' ? x : x.id);
  else if (kind === 'contenant') { if (typeof x === 'string') C(x); else ok(x.siteId); }
  else if (kind === 'emplacement') { if (typeof x === 'string') E(x); else ok(x.siteId); }
  else if (kind === 'equipement') { if (typeof x === 'string') Q(x); else ok(x.siteId); }
  else if (kind === 'analyse' || kind === 'echantillon') C(x.contenantId);
  else if (kind === 'hygiene') hygCiblesDe(x).forEach((c) => { if (c.type === 'contenant') C(c.id); else if (c.type === 'equipement') Q(c.id); else if (c.type === 'local') { const l = ((db.lists && db.lists.locaux) || []).find((y) => y && y.id === c.id); if (l) ok(l.siteId); } });
  else if (kind === 'plan') { ok(x.siteId); const c = x.cible || {}; const ids = Array.isArray(c.ids) ? c.ids : []; if (c.type === 'contenants') ids.forEach(C); else if (c.type === 'equipements') ids.forEach(Q); }
  else if (kind === 'maintenance') { Q(x.equipementId); (Array.isArray(x.equipementIds) ? x.equipementIds : []).forEach(Q); }
  else if (kind === 'tache') { const c = x.cible || {}; if (c.type === 'contenant') C(c.id); else if (c.type === 'equipement') Q(c.id); else if (c.type === 'local') { const l = ((db.lists && db.lists.locaux) || []).find((y) => y && y.id === c.id); if (l) ok(l.siteId); } Q(x.equipementId); C(x.contenantId); }
  else if (kind === 'prevision') { const f = x.f || {}; [f.portionId, f.sourcePortionId, x.portionId].forEach(P); (Array.isArray(f.sources) ? f.sources : []).forEach((s) => s && P(s.portionId)); [f.destId, f.contenantId, x.contenantId].forEach(C); }
  else if (kind === 'lot') { const id = typeof x === 'string' ? x : x.id; Object.values((R && R.portions) || {}).forEach((p) => { if (p && p.lotId === id) C(p.contenantId); }); const t = R && R.tir && R.tir[id]; ((t && t.tas) || []).forEach((a) => a && num(a.nb) > 0 && E(a.place));
    // lot qui n'est plus en cave : sites de son histoire (ses opérations)
    if (!S.size && R && R.opsByLot) (R.opsByLot[id] || []).forEach((oid) => { const o = (db.ops || []).find((y) => y && y.id === oid); if (o) siteElementListe(db, 'op', o, R).forEach(ok); }); }
  else if (kind === 'op' || kind === 'pesee') {
    const o = x;
    if (o.type === 'apport') ok(o.pesee && o.pesee.siteId);
    if (o.type === 'pressurage') ok(marcSiteDe(db, o));
    if (R && R.pinfo) { try { opConts(o, R).forEach(C); } catch (e) { /* opération de forme inattendue : contenants directs seulement */ } }
    [o.destId, o.contenantId, o.versContenantId, o.envoi && o.envoi.destId].forEach(C);
    (Array.isArray(o.fractions) ? o.fractions : []).forEach((f) => f && C(f.contenantId)); (Array.isArray(o.lots) ? o.lots : []).forEach((l) => l && C(l.contenantId));
    (Array.isArray(o.repartition) ? o.repartition : []).forEach((r) => r && C(r.destId)); (Array.isArray(o.pertes) ? o.pertes : []).forEach((p) => p && C(p.recupId));
    (Array.isArray(o.contenantsSel) ? o.contenantsSel : []).forEach(C);
    [o.placeId, o.dePlace, o.versPlace, o.inventaire && o.inventaire.place].forEach(E); (Array.isArray(o.flacons) ? o.flacons : []).forEach((f) => f && E(f.place));
    // changement de stade sans cuve choisie : il vaut pour le lot partout où il se trouve
    if (o.type === 'etape' && !S.size && o.lotId && R && R.portions) Object.values(R.portions).forEach((p) => { if (p && p.lotId === o.lotId) C(p.contenantId); });
  }
  return [...S];
}
// premier site d'un élément (le plus souvent le seul) ; '' = inconnu
const siteElement = (db, kind, x, R) => siteElementListe(db, kind, x, R)[0] || '';
// premier site de l'élément hors des sites de la personne ('' = aucun : écriture permise)
function siteElementHors(db, uid, kind, x, R) { const L = sitesLimiteDe(db, uid); if (!L) return ''; return siteElementListe(db, kind, x, R).find((id) => !sitePermisL(L, id)) || ''; }
const siteElementPermis = (db, uid, kind, x, R) => !siteElementHors(db, uid, kind, x, R);
// visible à l'écran : sans site connu, ou au moins un site visible (un lot réparti sur plusieurs sites reste visible)
function siteElementVisible(db, uid, kind, x, R) { const L = sitesLimiteDe(db, uid); if (!L || !L.masque) return true; const S = siteElementListe(db, kind, x, R); return !S.length || S.some((id) => sitePermisL(L, id)); }
// l'élément est aussi sur des sites que la personne ne voit pas (mention « aussi sur d'autres sites »)
function siteElementAilleurs(db, uid, kind, x, R) { const L = sitesLimiteDe(db, uid); if (!L) return false; return siteElementListe(db, kind, x, R).some((id) => !sitePermisL(L, id)); }

/* ---------- messages ---------- */
const SITES_MSG = {
  site: (s) => `Le site « ${s} » est hors de vos sites.`,
  contenant: (s) => `Ce contenant est sur le site « ${s} », hors de vos sites.`,
  emplacement: (s) => `Cet emplacement de cave est sur le site « ${s} », hors de vos sites.`,
  equipement: (s) => `Cet équipement est sur le site « ${s} », hors de vos sites.`,
  analyse: (s) => `Cette analyse vise une cuve du site « ${s} », hors de vos sites.`,
  echantillon: (s) => `Cet échantillon vise une cuve du site « ${s} », hors de vos sites.`,
  hygiene: (s) => `Cette entrée d’hygiène vise le site « ${s} », hors de vos sites.`,
  plan: (s) => `Cette ligne du plan de nettoyage vise le site « ${s} », hors de vos sites.`,
  maintenance: (s) => `Cette intervention vise un équipement du site « ${s} », hors de vos sites.`,
  tache: (s) => `Cette tâche vise le site « ${s} », hors de vos sites.`,
  prevision: (s) => `Cette opération à réaliser touche le site « ${s} », hors de vos sites.`,
  pesee: (s) => `Cette pesée est rattachée au site « ${s} », hors de vos sites.`,
  lot: (s) => `Ce lot est aussi sur le site « ${s} », hors de vos sites.`,
  op: (s) => `Cette opération touche le site « ${s} », hors de vos sites.`,
};
const SITES_MSG_NOUVEAU = 'Vos droits sont limités à certains sites : un nouveau site se crée par un administrateur.';
// raison du refus d'écrire sur un élément ('' = permis) : la même phrase pour gardeDroits, les boutons grisés et les fiches
function siteRaison(db, uid, kind, x, R) {
  const s = siteElementHors(db, uid, kind, x, R); if (!s) return '';
  const k = kind === 'op' && x && x.type === 'apport' ? 'pesee' : kind; return (SITES_MSG[k] || SITES_MSG.op)(quaiSiteNom(db, s));
}

/* ---------- contrôle de toute modification (appelé par gardeDroits) : '' = permis ---------- */
const SITES_GARDE = [['contenants', 'contenant'], ['emplacements', 'emplacement'], ['analyses', 'analyse'], ['echantillons', 'echantillon'], ['hygiene', 'hygiene'], ['planNettoyage', 'plan'], ['maintenance', 'maintenance'], ['previsions', 'prevision']];
function sitesGardeRefus(avant, apres, uid) {
  const L = sitesLimite(avant, uid); if (!L) return '';
  const change = (k) => JSON.stringify(avant[k]) !== JSON.stringify(apres[k]);
  let Ra = null; const R = () => { if (Ra === null) { try { Ra = getR(avant); } catch (e) { Ra = {}; } } return Ra; };
  // un site créé pendant la modification n'est pas dans la liste de la personne
  const L2 = { ...L, connus: new Set([...L.connus, ...quaiSites(apres).map((s) => s.id)]) };
  const hors = (base, kind, x) => { const s = siteElementListe(base, kind, x, kind === 'op' || kind === 'prevision' ? R() : null).find((id) => !sitePermisL(L2, id)); return s ? { s, nom: quaiSiteNom(base, s) || quaiSiteNom(apres, s) || quaiSiteNom(avant, s) } : null; };
  if (change('sites')) {
    const d = diffParId(avant.sites, apres.sites); if (d.cree.length) return SITES_MSG_NOUVEAU;
    for (const x of [...d.modif.map((m) => m.avant), ...d.suppr]) if (!sitePermisL(L, x.id)) return SITES_MSG.site(x.nom || x.id);
  }
  if (change('ops')) {
    const d = diffParId(avant.ops, apres.ops, OP_MARQUES);
    const voir = (base, o) => { const h = hors(base, 'op', o); if (!h) return ''; return o.type === 'apport' ? SITES_MSG.pesee(h.nom) : `« ${opNom(o)} du ${fmtDate(o.date)} » touche le site « ${h.nom} », hors de vos sites.`; };
    for (const o of d.cree) { const m = voir(apres, o); if (m) return m; }
    for (const x of d.modif) { const m = voir(avant, x.avant) || voir(apres, x.apres); if (m) return m; }
    for (const o of d.suppr) { const m = voir(avant, o); if (m) return m; }
  }
  for (const [k, kind] of SITES_GARDE) {
    if (!change(k)) continue; const d = diffParId(avant[k], apres[k]);
    const voir = (base, x) => { const h = hors(base, kind, x); return h ? SITES_MSG[kind](h.nom) : ''; };
    for (const x of d.cree) { const m = voir(apres, x); if (m) return m; }
    for (const x of d.modif) { const m = voir(avant, x.avant) || voir(apres, x.apres); if (m) return m; }
    for (const x of d.suppr) { const m = voir(avant, x); if (m) return m; }
  }
  return '';
}
// journal des accès : ce qui a changé dans les sites d'un compte ('' = rien)
function sitesAuditTexte(db, a, b) { const x = sitesResume(db, a); const y = sitesResume(db, b); return x === y ? '' : ` — sites : ${y || 'tous'}`; }

/* ---------- réglage d'un compte (appelé par utilisateurSave) ---------- */
// s.sites : undefined = inchangé ; null = tous les sites ; { ids, ailleurs } = limite. Rend un refus (fail) ou null ; `item` reçoit le champ.
function utilisateurSitesRegler(db, item, s, u) {
  const S = quaiSites(db); let lim = u ? sitesLimiteNorm(u.sites) : null;
  if (s.sites !== undefined) {
    if (s.sites === null) { item.sites = null; lim = null; }
    else {
      if (!s.sites || typeof s.sites !== 'object' || !Array.isArray(s.sites.ids)) return fail('Sites de cette personne : réglage illisible.', { champ: 'sites' });
      const deja = lim ? lim.ids : []; const ids = uniq(s.sites.ids.filter(Boolean)).filter((id) => S.some((x) => x.id === id) || !deja.includes(id)); // un site supprimé depuis est retiré sans bruit
      const inconnu = ids.find((id) => !S.some((x) => x.id === id));
      if (inconnu) return fail('Site introuvable.', { champ: 'sites' });
      if (!ids.length) return fail('Cochez au moins un site, ou choisissez « Tous les sites ».', { champ: 'sites' });
      if (s.sites.ailleurs !== undefined && !SITES_AILLEURS.some((a) => a[0] === s.sites.ailleurs)) return fail('Choisissez « lecture seule » ou « masqué » pour les autres sites.', { champ: 'sites.ailleurs' });
      lim = { ids: S.filter((x) => ids.includes(x.id)).map((x) => x.id), ailleurs: s.sites.ailleurs === 'masque' ? 'masque' : 'lecture' };
      item.sites = { ...((u && u.sites && typeof u.sites === 'object') ? u.sites : {}), ...lim }; // champs inconnus d'une version plus récente gardés
    }
  }
  const hab = item.siteId !== undefined ? item.siteId : (u && u.siteId) || '';
  if (lim && hab && quaiSiteOk(db, hab) && !lim.ids.includes(hab)) return fail('Le site habituel doit faire partie des sites de cette personne.', { champ: s.sites !== undefined ? 'sites' : 'siteId' });
  return null;
}

/* ---------- « Ma journée » et recherche : sans les éléments des sites masqués ---------- */
function journeeSites(db, R, J, uid) {
  const L = sitesLimiteDe(db, uid); if (!J || !L || !L.masque) return J;
  const vu = (l) => {
    const S = new Set(); const add = (k, x) => siteElementListe(db, k, x, R).forEach((s) => S.add(s));
    if (l.contId) add('contenant', l.contId); if (l.tache) add('tache', l.tache);
    [l.prevId, ...(Array.isArray(l.prevIds) ? l.prevIds : [])].filter(Boolean).forEach((id) => { const p = (db.previsions || []).find((x) => x && x.id === id); if (p) add('prevision', p); });
    return !S.size || [...S].some((s) => sitePermisL(L, s));
  };
  const sections = J.sections.map((s) => { const lignes = s.lignes.filter(vu); return { ...s, lignes, n: lignes.length }; });
  const tons = { bad: 0, warn: 0, info: 0 }; sections.forEach((s) => s.lignes.forEach((l) => { if (l.tone in tons) tons[l.tone] += 1; }));
  const n = sections.reduce((a, s) => a + s.n, 0);
  return { ...J, sections, n, tons, tone: tons.bad ? 'bad' : tons.warn ? 'warn' : n ? 'info' : '' };
}
// résultat de la recherche globale ({ type: cont | lot | op | …, id }) : montré ou non
function siteRechercheVisible(db, uid, x, R) {
  const L = sitesLimiteDe(db, uid); if (!L || !L.masque || !x) return true;
  if (x.type === 'cont') return siteElementVisible(db, L, 'contenant', x.id, R);
  if (x.type === 'lot') return siteElementVisible(db, L, 'lot', x.id, R);
  if (x.type === 'op') { const o = (db.ops || []).find((y) => y && y.id === x.id); return !o || siteElementVisible(db, L, 'op', o, R); }
  if (x.type === 'ech') { const e = (db.echantillons || []).find((y) => y && y.id === x.id); return !e || siteElementVisible(db, L, 'echantillon', e, R); }
  if (x.type === 'doc') { const d = (db.docs || []).find((y) => y && y.id === x.id); const c = d && d.cible; return !c || (c.type === 'contenant' ? siteElementVisible(db, L, 'contenant', c.id, R) : c.type === 'op' ? siteRechercheVisible(db, L, { type: 'op', id: c.id }, R) : true); }
  return true;
}
// fiche d'un contenant ou d'un emplacement d'un site masqué : elle ne s'ouvre pas (recherche, lien d'une étiquette QR « #cuve= », lien
// depuis une autre fiche) ; '' = elle s'ouvre. « Lecture seule » : toujours ouverte.
const SITES_MSG_MASQUE = { contenant: 'Ce contenant est sur un site masqué pour votre compte : sa fiche ne s’ouvre pas.', emplacement: 'Cet emplacement est sur un site masqué pour votre compte : sa fiche ne s’ouvre pas.' };
function siteFicheRefus(db, uid, kind, x) {
  const L = sitesLimiteDe(db, uid); if (!L || !L.masque || !SITES_MSG_MASQUE[kind]) return '';
  return siteElementVisible(db, L, kind, x, null) ? '' : SITES_MSG_MASQUE[kind];
}
// tableau des fermentations ({ lignes, n, aSurveiller, comptes }) sans les cuves des sites masqués
function fermTableauSites(db, F, uid) {
  const L = sitesLimiteDe(db, uid); if (!F || !L || !L.masque) return F;
  const lignes = F.lignes.filter((l) => siteElementVisible(db, L, 'contenant', l.contId)); const comptes = {}; lignes.forEach((l) => { comptes[l.etat] = (comptes[l.etat] || 0) + 1; });
  return { ...F, lignes, n: lignes.length, aSurveiller: lignes.filter((l) => l.surveiller).length, comptes };
}
