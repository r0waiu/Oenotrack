/* Œnotrack 0.177.0-alpha.1 — comptes des partenaires : saisies d'avant reliées après coup.
   Avant la 0.138, une réception, une entrée de moûts, une expédition ou une mise en carton d'un client n'alimentait pas son compte ; le
   mouvement était saisi à part, ou pas du tout. Œnotrack liste ces saisies et propose, ligne par ligne, à cocher :
   - « relier » : un mouvement déjà saisi à la main décrit la même chose → il est relié à la saisie, sans être modifié (jamais de doublon) ;
   - « créer » : rien ne lui ressemble → le mouvement est créé d'après la saisie ;
   - « à vérifier » (décoché) : un mouvement proche, un solde d'ouverture, un contrat d'achat ou un compte qui deviendrait négatif.
   La propriété reste une donnée annexe : **l'opération n'est jamais modifiée** (une campagne figée se relie aussi). Le lien est porté par
   le mouvement : comptesMouvements[].apresCoup = { kind: 'op' | 'hab', id, rang, saisi? } (saisi : mouvement tapé à la main) et
   comptesAttributions[].apresCoup = { kind, id }. Une version antérieure y voit un mouvement ordinaire et garde le champ.
   Quand la saisie est corrigée ici, ses mouvements suivent (pcLieAppliquer, 16yfa) ; quand elle est supprimée, le mouvement créé part avec
   elle, le mouvement tapé à la main reste (délié).
   Saisies que l'on ne veut plus voir : settings.partenairesComptes.ecartes = { 'op:<id>:<client>': 1 }. */

const PC_APRES_JOURS = 31;
const PC_APRES_TOL_PCT = 0.02;
const PC_APRES_TOL_L = 5;
const PC_APRES_MAX = 200;
const PC_APRES_RAISONS = {
  proche: 'Un mouvement proche existe déjà dans le compte : vérifiez avant de créer.',
  ouverture: 'Antérieure à un ajustement du compte : le solde d’ouverture la contient peut-être déjà.',
  contrat: 'Rattachée à un contrat d’achat : ce vin est peut-être à vous.',
  negatif: 'Le compte deviendrait négatif : enregistrez d’abord ce qui manque (vin confié, changement de catégorie).',
  vide: 'Aucun vin trouvé dans cette saisie à sa date : vérifiez l’opération, ou ne la proposez plus.' };
const pcApresLien = (x) => (x && x.apresCoup && x.apresCoup.id ? x.apresCoup : null);
const pcApresMouvs = (db, kind, id) => (id ? pcMouvements(db).filter((m) => { const a = pcApresLien(m); return a && a.kind === kind && a.id === id; }) : []);
const pcApresAttrs = (db, kind, id) => (id ? pcAttributions(db).filter((m) => { const a = pcApresLien(m); return a && a.kind === kind && a.id === id; }) : []);
const pcApresEcartes = (db) => { const e = ((db && db.settings && db.settings.partenairesComptes) || {}).ecartes; return e && typeof e === 'object' ? e : {}; };
const pcApresCle = (kind, id, pid) => `${kind}:${id}:${pid}`;

// client d'une expédition ou d'une mise en carton d'avant : le destinataire écrit porte exactement son nom (casse, accents, ponctuation ignorés)
function pcApresClientNom(db, texte) {
  const k = fdCleNom(texte); if (!k) return '';
  const L = ((db && db.apporteurs) || []).filter((a) => pcClient(a) && fdCleNom(a.nom) === k); return L.length === 1 ? L[0].id : '';
}
// saisies sans compte qui concernent un client : [{ cle, kind, src, date, partenaireId }] (sans calcul de cave : sert aussi au nombre affiché)
function pcApresSaisies(db) {
  if (!pcActif(db)) return []; const E = pcApresEcartes(db); const out = []; const pris = new Set();
  pcMouvements(db).forEach((m) => { const l = m.lie && m.lie.id ? m.lie : pcApresLien(m); if (l) pris.add(pcApresCle(l.kind, l.id, m.partenaireId)); });
  const add = (kind, src, pid) => { const cle = pcApresCle(kind, src.id, pid); if (!E[cle] && !pris.has(cle)) out.push({ cle, kind, src, date: src.date, partenaireId: pid }); };
  ((db && db.ops) || []).forEach((o) => {
    if (!o || !o.id || !isoOK(o.date) || (o.compte !== undefined && o.compte !== null)) return;
    if (!['reprise', 'entree_mout', 'casse', 'sortie'].includes(o.type)) return;
    // lies récupérées, remise en cercle, opérations liées, écarts d'inventaire : le vin ne vient pas du client et ne lui revient pas
    if ((o.lie && o.lie.id) || (o.lie && o.lie.origineId) || o.inventaire || (typeof estRemise === 'function' && estRemise(o))) return;
    const nom = o.type === 'sortie' ? pcApresClientNom(db, o.destinataire) : '';
    pcOpClients(db, nom ? { ...o, compte: { actif: true, partenaireId: nom } } : o).forEach((pid) => add('op', o, pid));
  });
  ((db && db.habillages) || []).forEach((h) => { if (!h || !h.id || h.type !== 'carton' || !isoOK(h.date) || (h.compte !== undefined && h.compte !== null)) return; const pid = pcApresClientNom(db, h.destinataire); if (pid) add('hab', h, pid); });
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.cle.localeCompare(b.cle));
}
const pcApresNombre = (db) => pcApresSaisies(db).length;
const pcApresEffets = (db, R, x) => { const s = { ...x.src, compte: { actif: true, partenaireId: x.partenaireId } }; const e = x.kind === 'hab' ? pcHabEffets(db, R, s) : pcOpEffets(db, R, s); return { mouvs: e.mouvs.filter((m) => m.partenaireId === x.partenaireId), attrs: e.attrs.filter((a) => a.partenaireId === x.partenaireId) }; };
const pcApresNom = (x) => (x.kind === 'hab' ? 'Mise en carton' : opNom(x.src));

// ressemblance d'un mouvement tapé à la main : 0 (rien), 1 (proche, à vérifier), 2 (le même)
function pcApresRessemble(x, eff, m) {
  if (!eff.mouvs.length) return 0; const type = eff.mouvs[0].type; if (m.partenaireId !== x.partenaireId || m.type !== type) return 0;
  const vol = sum(eff.mouvs, (y) => num(y.volL)); const j = Math.max(pcJours(m.date, x.date), pcJours(x.date, m.date));
  const memeVol = Math.abs(num(m.volL) - vol) <= Math.max(PC_APRES_TOL_L, vol * PC_APRES_TOL_PCT);
  if (m.opId && m.opId === x.src.id) return 2;
  const lots = new Set(eff.mouvs.flatMap((y) => y.lotIds || [])); const memeLot = (m.lotIds || []).some((l) => lots.has(l));
  const piece = String((eff.mouvs[0] || {}).piece || ''); const memePiece = !!piece && fdCleNom(piece) === fdCleNom(m.piece);
  if (memeVol && (memeLot || memePiece || j <= 1)) return 2;
  if (memeLot || memePiece || (j <= PC_APRES_JOURS && (memeVol || num(m.volL) > vol))) return 1;
  return 0;
}
// propositions : [{ cle, kind, id, date, nom, partenaireId, mouvs, attrs, volL, semblables [{ id, sur }], choix: '' | 'creer' | <mouvement>, coche, raisons [] }]
function pcApresPropositions(db, o) {
  const opt = o || {}; const S = pcApresSaisies(db).filter((x) => !opt.partenaireId || x.partenaireId === opt.partenaireId); const total = S.length;
  const libres = pcMouvements(db).filter((m) => !(m.lie && m.lie.id) && !m.transfert && !pcApresLien(m)); const pris = new Set();
  const contrats = new Set(); if (typeof caActif === 'function' && caContrats(db).length) uniq(caReceptions(db).map((r) => r.campagne)).forEach((a) => { Object.values(caRattachement(db, a).par).forEach((L) => L.forEach((r) => contrats.add(`${r.opId}:${r.partenaireId}`))); });
  const out = S.slice(0, opt.max || PC_APRES_MAX).map((x) => {
    const eff = pcApresEffets(db, getR(db, x.date), x);
    return { cle: x.cle, kind: x.kind, id: x.src.id, date: x.date, nom: pcApresNom(x), code: x.kind === 'hab' ? x.src.code || '' : '', partenaireId: x.partenaireId, mouvs: eff.mouvs, attrs: eff.attrs, volL: pcRond(sum(eff.mouvs, (m) => num(m.volL))), semblables: [], raisons: eff.mouvs.length ? [] : ['vide'], choix: 'creer', coche: true, x, eff };
  });
  // 1. les mêmes d'abord : un mouvement ne se relie qu'à une seule saisie (la plus proche en date)
  const paires = out.flatMap((p) => libres.map((m) => ({ p, m, n: pcApresRessemble(p.x, p.eff, m) })).filter((y) => y.n > 0));
  paires.filter((y) => y.n === 2).sort((a, b) => (b.m.opId === b.p.id) - (a.m.opId === a.p.id) || Math.abs(pcJours(a.m.date, a.p.date) - pcJours(a.p.date, a.m.date)) - Math.abs(pcJours(b.m.date, b.p.date) - pcJours(b.p.date, b.m.date)) || String(a.p.cle).localeCompare(b.p.cle))
    .forEach(({ p, m }) => { if (p.choix !== 'creer' || pris.has(m.id)) return; pris.add(m.id); p.choix = m.id; });
  // 2. les autres : à vérifier
  out.forEach((p) => {
    p.semblables = paires.filter((y) => y.p === p && (!pris.has(y.m.id) || y.m.id === p.choix)).map((y) => ({ id: y.m.id, sur: y.n === 2 }));
    if (p.choix !== 'creer') return;
    if (p.semblables.length) p.raisons.push('proche');
    if (libres.some((m) => m.partenaireId === p.partenaireId && m.type === 'ajustement' && num(m.volL) > 0 && m.date >= p.date)) p.raisons.push('ouverture');
    if (contrats.has(`${p.id}:${p.partenaireId}`)) p.raisons.push('contrat');
  });
  // 3. comptes négatifs : simulés dans l'ordre, sans rien écrire
  const sim = { apporteurs: db.apporteurs, comptesMouvements: pcMouvements(db).slice() };
  out.filter((p) => p.choix === 'creer' && !p.raisons.length).sort(pcApresTri).forEach((p) => {
    const plus = p.mouvs.map((m, i) => ({ ...m, id: `~${p.cle}:${i}`, le: '~' })); sim.comptesMouvements.push(...plus);
    if (pcPremierDecouvert(sim, p.partenaireId)) { p.raisons.push('negatif'); sim.comptesMouvements = sim.comptesMouvements.filter((m) => !plus.includes(m)); }
  });
  out.forEach((p) => { p.coche = p.choix !== 'creer' || !p.raisons.length; delete p.x; delete p.eff; });
  return { lignes: out, total, reste: Math.max(0, total - (opt.max || PC_APRES_MAX)) };
}
// ordre d'application : les dates, puis les entrées avant les sorties du même jour
const pcApresTri = (a, b) => String(a.date).localeCompare(String(b.date)) || (pcApresSortie(a) - pcApresSortie(b)) || String(a.cle).localeCompare(String(b.cle));
const pcApresSortie = (p) => ((p.mouvs[0] || {}).type === 'restitue' ? 1 : 0);

// relie les saisies choisies : choix [{ cle, choix: 'creer' | <identifiant d'un mouvement> }] ; tout ou rien (refus : champ `apres.<cle>`)
function pcApresRelier(db, choix, o) {
  const opt = o || {}; const le = opt.maintenant || new Date().toISOString(); const uid = opt.uid || '';
  if (!pcActif(db)) return fail('Les comptes des partenaires sont désactivés.');
  const S = new Map(pcApresSaisies(db).map((x) => [x.cle, x])); const L = (choix || []).filter((c) => c && c.cle && c.choix);
  if (!L.length) return fail('Cochez au moins une saisie à relier.', { champ: 'apres' });
  const sauve = { cm: db.comptesMouvements, ca: db.comptesAttributions, seq: db.meta && db.meta.seq };
  const ko = (msg, cle) => { db.comptesMouvements = sauve.cm; db.comptesAttributions = sauve.ca; if (db.meta) db.meta.seq = sauve.seq; return fail(msg, { champ: `apres.${cle}` }); };
  const plan = [];
  for (const c of L) {
    const x = S.get(c.cle); if (!x) return ko('Cette saisie est déjà reliée, écartée ou introuvable.', c.cle);
    const eff = pcApresEffets(db, getR(db, x.date), x); if (!eff.mouvs.length) return ko('Rien à mettre au compte pour cette saisie.', c.cle);
    plan.push({ x, eff, c, date: x.date, cle: x.cle, mouvs: eff.mouvs });
  }
  plan.sort(pcApresTri);
  db.comptesMouvements = (db.comptesMouvements || []).slice(); db.comptesAttributions = (db.comptesAttributions || []).slice();
  const deja = new Set(); let relies = 0; let crees = 0; let attribues = 0;
  // mouvements déjà saisis d'abord (rien n'y change que le lien), puis les mouvements créés dans l'ordre des dates
  for (const p of plan.filter((y) => y.c.choix !== 'creer')) {
    const i = db.comptesMouvements.findIndex((m) => m && m.id === p.c.choix); const m = i < 0 ? null : db.comptesMouvements[i];
    if (!m || m.partenaireId !== p.x.partenaireId || m.type !== p.eff.mouvs[0].type) return ko('Choisissez un mouvement du même client et du même sens.', p.cle);
    if ((m.lie && m.lie.id) || m.transfert || pcApresLien(m) || deja.has(m.id)) return ko('Ce mouvement est déjà relié à une autre saisie.', p.cle);
    deja.add(m.id); db.comptesMouvements[i] = { ...m, apresCoup: { kind: p.x.kind, id: p.x.src.id, rang: p.eff.mouvs[0].rang, saisi: true }, maj: le, majPar: uid }; relies += 1;
  }
  for (const p of plan.filter((y) => y.c.choix === 'creer')) {
    for (const m of p.eff.mouvs) {
      const r = pcMouvSave(db, { ...m, ...(p.x.kind === 'op' ? { opId: p.x.src.id } : {}) }, null, uid, le, { interne: true });
      if (!r.ok) return ko(`La saisie du ${fmtDate(p.date)} ne peut pas être reliée : ${r.msg}`, p.cle);
      const i = db.comptesMouvements.findIndex((y) => y.id === r.id); db.comptesMouvements[i] = { ...db.comptesMouvements[i], apresCoup: { kind: p.x.kind, id: p.x.src.id, rang: m.rang } }; crees += 1;
    }
  }
  // lots reçus attribués au client : seulement ceux qui sont encore en cave et que rien n'attribue
  if (opt.attribuer) { const R = getR(db); plan.forEach((p) => p.eff.attrs.forEach((a) => {
    const e = pcEtat(db, R, { kind: a.kind, id: a.id }); if (!e || !(e.volL > PC_TOLERANCE_L || e.nb > 0) || pcAttributionsCible(db, a.kind, a.id).some((y) => y.partenaireId === a.partenaireId)) return;
    const r = pcAttribuer(db, getR(db, p.date), { partenaireId: a.partenaireId, kind: a.kind, id: a.id, date: p.date, ...(a.volL != null ? { volL: a.volL } : {}) }, uid, le); if (!r.ok) return;
    const y = db.comptesAttributions[db.comptesAttributions.length - 1]; y.apresCoup = { kind: p.x.kind, id: p.x.src.id }; attribues += 1; })); }
  return okr({ n: plan.length, relies, crees, attribues });
}
// délie un mouvement : le compte ne change pas, la saisie est de nouveau proposée
function pcApresDelier(db, id) {
  const i = (db.comptesMouvements || []).findIndex((m) => m && m.id === id); if (i < 0 || !pcApresLien(db.comptesMouvements[i])) return fail('Mouvement introuvable.');
  const m = { ...db.comptesMouvements[i] }; delete m.apresCoup; db.comptesMouvements = db.comptesMouvements.slice(); db.comptesMouvements[i] = m; return okr();
}
// saisies à ne plus proposer (cles), ou à proposer de nouveau (null = toutes)
function pcApresEcarter(db, cles) {
  const L = (cles || []).filter(Boolean); if (!L.length) return fail('Cochez au moins une saisie à écarter.', { champ: 'apres' });
  db.settings = db.settings || {}; const e = { ...pcApresEcartes(db) }; L.forEach((k) => { e[k] = 1; });
  db.settings.partenairesComptes = { ...(db.settings.partenairesComptes || {}), ecartes: e }; return okr({ n: L.length });
}
function pcApresRemettre(db) {
  const n = Object.keys(pcApresEcartes(db)).length; if (!n) return fail('Aucune saisie écartée.');
  // chaque clé est gardée à 0 : la synchronisation reprend le changement
  db.settings.partenairesComptes = { ...db.settings.partenairesComptes, ecartes: Object.fromEntries(Object.keys(pcApresEcartes(db)).map((k) => [k, 0])) }; return okr({ n });
}
const pcApresEcartesNb = (db) => Object.values(pcApresEcartes(db)).filter(Boolean).length;
// le changement des réglages ne porte-t-il que sur les saisies écartées ? (droit d'écriture des Registres suffisant)
const pcApresEcartesSeuls = (a, b) => { const x = { ...(a || {}) }; const y = { ...(b || {}) }; delete x.ecartes; delete y.ecartes; return JSON.stringify(x) === JSON.stringify(y); };

/* ---------- suite des corrections d'une saisie reliée après coup (appelé par pcLieAppliquer) ---------- */
// avant : les liens « après coup » deviennent, le temps du calcul, des liens ordinaires ; rend { src, auto, pids, saisis, fin() }
function pcApresOuvrir(db, kind, src) {
  const M = pcApresMouvs(db, kind, src.id); const A = pcApresAttrs(db, kind, src.id); if (!M.length && !A.length) return { src, pids: null, fin: () => {} };
  const auto = src.compte === undefined || src.compte === null; const pids = new Set(M.map((m) => m.partenaireId)); const saisis = new Set(M.filter((m) => m.apresCoup.saisi).map((m) => m.id));
  const delie = !auto && src.compte.actif !== true; // case décochée : le mouvement tapé à la main reste, sans lien
  db.comptesMouvements = db.comptesMouvements.map((m) => { if (!M.includes(m)) return m; const y = { ...m }; delete y.apresCoup; if (!(delie && saisis.has(m.id))) y.lie = { kind, id: src.id, rang: m.apresCoup.rang }; return y; });
  db.comptesAttributions = (db.comptesAttributions || []).map((a) => { if (!A.includes(a)) return a; const y = { ...a }; delete y.apresCoup; y.lie = { kind, id: src.id }; return y; });
  const fin = () => { if (!auto) return;
    db.comptesMouvements = db.comptesMouvements.map((m) => { if (!(m && m.lie && m.lie.kind === kind && m.lie.id === src.id)) return m; const y = { ...m, apresCoup: { kind, id: src.id, rang: m.lie.rang, ...(saisis.has(m.id) ? { saisi: true } : {}) } }; delete y.lie; return y; });
    db.comptesAttributions = (db.comptesAttributions || []).map((a) => { if (!(a && a.lie && a.lie.kind === kind && a.lie.id === src.id)) return a; const y = { ...a, apresCoup: { kind, id: src.id } }; delete y.lie; return y; }); };
  return { src: auto ? { ...src, compte: { actif: true, partenaireId: [...pids][0] || (A[0] || {}).partenaireId || '' } } : src, pids: auto ? pids : null, fin };
}
// suppression de la saisie : mouvements créés retirés avec elle, mouvements tapés à la main déliés
function pcApresFermer(db, kind, id) {
  db.comptesMouvements = (db.comptesMouvements || []).map((m) => { const a = pcApresLien(m); if (!(a && a.kind === kind && a.id === id)) return m; const y = { ...m }; delete y.apresCoup; if (y.opId === id) delete y.opId; return y; });
}
