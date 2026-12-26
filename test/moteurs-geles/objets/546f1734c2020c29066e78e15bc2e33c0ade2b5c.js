/* ============ RAPPEL D'UN LOT ET LOTS BLOQUÉS (0.190.0-alpha.1) ============
   Lot 4 de la refonte Traçabilité et Registres (docs/audit-tracabilite/RAPPORT.md, § 5 ; choix validé « alerte à la saisie ») :
   - rappel : depuis un lot d'intrant, un lot de vin ou un lot fini — clients livrés avec quantités et documents, ce qui reste en cave et en
     stock, liste des personnes à prévenir ; rappel ou exercice de traçabilité gardé avec sa date et son temps ;
     db.rappels [{ id, numero (RL-AAAA-NN), type ('exercice' | 'rappel'), date, depart { type, … }, titre, secondes?, resultat { lots, finis,
     clients, livraisons, sansNom, resteL, resteNb }, motif, conclusion, par, le,
     0.199.0-alpha.1 : clients [noms livrés ce jour-là], prevenus [{ id, tiers, date, moyen, qui (qui a prévenu), note, par, le, retireLe?,
     retirePar? }] (client par client, rien n'est effacé), complements [{ id, texte, par, le }] (conclusion complétée après coup) }] ;
   - blocage : un lot de vin, un lot fini ou un lot de fournisseur marqué bloqué avec son motif ;
     db.blocages [{ id, kind ('lot' | 'fini' | 'arrivage'), cibleId, motif, rappelId?, par, le, leveLe?, levePar?, leveMotif? }] ;
     une expédition ou un emploi saisi ensuite demande une confirmation avec son motif — jamais un refus — gardée avec la saisie :
     ops[].blocages, habillages[].blocages et habillages[].expeditions[].blocages = [{ id (du blocage), motif, par, le }].
   Une version antérieure garde ces champs et n'avertit pas. */
// 0.203.0-alpha.1 (audit L5-03) : « prep » = liqueur ou levain encore en stock (identifiant de la préparation) ; une version antérieure garde ce blocage sans l'afficher
const BLOC_KINDS = { lot: 'Lot de vin', fini: 'Lot fini', arrivage: 'Lot d’un fournisseur', prep: 'Liqueur ou levain' };
const BLOC_MOTIF_MAX = 300; const BLOC_MAX = 5000; const RAPPELS_MAX = 2000;
const RAPPEL_TYPES = { exercice: 'Exercice de traçabilité', rappel: 'Rappel d’un lot' };
const blocages = (db) => (Array.isArray(db && db.blocages) ? db.blocages.filter((b) => b && b.id && BLOC_KINDS[b.kind]) : []);
const blocagesActifs = (db) => blocages(db).filter((b) => !b.leveLe);
// l'élément lui-même : lot, lot fini ou arrivage
function blocCible(db, kind, id) {
  if (kind === 'prep') { const o = (db.ops || []).find((x) => x && x.type === 'preparation' && x.prepId === id); return o ? { id, code: o.code || '', ptype: o.ptype || '' } : null; }
  const L = kind === 'lot' ? db.lots : kind === 'fini' ? db.lotsFinis : kind === 'arrivage' ? db.arrivages : [];
  return (L || []).find((x) => x && x.id === id) || null;
}
function blocNom(db, kind, id) {
  const x = blocCible(db, kind, id); if (!x) return '—'; if (kind !== 'arrivage') return x.code || x.id;
  return [prodOf(db, x.produitId).nom || '', x.numLot || ''].filter(Boolean).join(' · ') || x.id;
}
// blocage en vigueur d'un élément ; un lot fini suit aussi le blocage de son lot d'origine
function blocageDe(db, kind, id) {
  const B = blocagesActifs(db); if (!B.length) return null;
  const direct = B.find((b) => b.kind === kind && b.cibleId === id); if (direct) return direct;
  if (kind !== 'fini') return null; const f = blocCible(db, 'fini', id); return (f && B.find((b) => b.kind === 'lot' && b.cibleId === f.sourceLotId)) || null;
}
// 0.199.0-alpha.1 : options d'une liste de choix — un élément bloqué y est dit, jamais retiré ; qui = nature, ou fonction (valeur) → [nature, id]
const BLOC_OPTION = '🔒 bloqué';
function blocOptions(db, L, qui) {
  if (!blocagesActifs(db).length) return L; return L.map((o) => { if (!o || !o.value) return o; const c = typeof qui === 'function' ? qui(String(o.value)) : [qui, o.value]; return c && blocageDe(db, c[0], c[1]) ? { ...o, sub: [BLOC_OPTION, o.sub].filter(Boolean).join(' · ') } : o; });
}
// marque des éléments bloqués : items [{ kind, id }] ; un élément déjà bloqué est laissé tel quel
function blocagePoser(db, items, motif, o) {
  const x = o || {}; const m = String(motif || '').trim(); const L = (Array.isArray(items) ? items : []).filter((i) => i && BLOC_KINDS[i.kind]);
  if (!L.length) return fail('Choisissez au moins un lot à bloquer.', { champ: 'items' });
  if (!m) return fail('Indiquez le motif du blocage.', { champ: 'motif' });
  if (L.some((i) => !blocCible(db, i.kind, i.id))) return fail('Lot introuvable.', { champ: 'items' });
  if (!Array.isArray(db.blocages)) db.blocages = [];
  if (db.blocages.length + L.length > BLOC_MAX) return fail(`Au plus ${BLOC_MAX} blocages gardés.`);
  const le = x.maintenant || new Date().toISOString(); const ids = [];
  L.forEach((i) => { if (blocagesActifs(db).some((b) => b.kind === i.kind && b.cibleId === i.id)) return; const id = nid(db, 'bl'); ids.push(id); db.blocages.push({ id, kind: i.kind, cibleId: i.id, motif: m.slice(0, BLOC_MOTIF_MAX), ...(x.rappelId ? { rappelId: x.rappelId } : {}), par: x.uid || '', le }); });
  return ids.length ? okr({ ids, n: ids.length }) : fail('Déjà bloqué : levez d’abord le blocage en cours.', { champ: 'items' });
}
function blocageLever(db, ids, motif, o) {
  const x = o || {}; const m = String(motif || '').trim(); if (!m) return fail('Indiquez pourquoi le blocage est levé.', { champ: 'motif' });
  const L = blocagesActifs(db).filter((b) => (ids || []).includes(b.id)); if (!L.length) return fail('Blocage introuvable ou déjà levé.');
  const le = x.maintenant || new Date().toISOString(); L.forEach((b) => Object.assign(b, { leveLe: le, levePar: x.uid || '', leveMotif: m.slice(0, BLOC_MOTIF_MAX) }));
  return okr({ n: L.length });
}

/* ---------- emplois et expéditions d'un élément bloqué ---------- */
const BLOC_SANS_ALERTE = /^(perte|destruction|casse_lattes|inventaire_bouteilles)$/;
// lots de fournisseur employés par une opération : lignes d'intrants, et préparations (liqueur, levain) versées
function blocArrivagesOp(db, op, vus) {
  const V = vus || new Set(); const out = new Set((op.lignes || []).map((l) => l && l.arrivageId).filter(Boolean)); (op.fournitures || []).forEach((f) => { if (f && f.arrivageId) out.add(f.arrivageId); });
  (op.prepUses || []).forEach((u) => { if (!u || !u.prepId || V.has(u.prepId)) return; V.add(u.prepId); (db.ops || []).filter((p) => p && (p.prepId === u.prepId) && (p.type === 'preparation' || p.type === 'alimentation')).forEach((p) => blocArrivagesOp(db, p, V).forEach((a) => out.add(a))); });
  return [...out];
}
// éléments employés ou expédiés par une opération : [{ kind, id }] ; un simple déplacement du même lot d'une cuve à l'autre n'en est pas un
function blocEmploisOp(db, R, op) {
  if (!op) return []; const lots = new Set(); const finis = new Set(); const L = (id) => { if (id) lots.add(id); }; const P = (pid) => { const pi = pid && R && R.pinfo && R.pinfo[pid]; if (pi) L(pi.lotId); };
  if (op.type === 'sortie' && !BLOC_SANS_ALERTE.test(op.sousType || '')) P(op.portionId);
  if (op.type === 'assemblage' || op.type === 'tirage') { (op.sources || []).forEach((s) => { if (s && s.lotId) L(s.lotId); else P(s && s.portionId); }); P(op.sourcePortionId); }
  if (op.type === 'degorgement') L(op.sourceLotId);
  if (op.type === 'preparation' || op.type === 'alimentation') P(op.sourcePortionId);
  if (op.type === 'transfert' && op.sousType === 'ouillage') P(op.portionId);
  if (op.type === 'casse' && op.sortie && /^(vente|prelevement)$/.test(op.sortie.nature || '')) { if (op.finiId) finis.add(op.finiId); else L(op.sourceLotId); }
  if (op.type === 'reprise' && op.remise) (op.remise.sources || []).forEach((s) => { if (s && s.kind === 'fini') finis.add(s.finiId); else if (s) L(s.lotId); });
  return [...[...lots].map((id) => ({ kind: 'lot', id })), ...[...finis].map((id) => ({ kind: 'fini', id })), ...uniq((op.prepUses || []).map((u) => u && u.prepId).filter(Boolean)).map((id) => ({ kind: 'prep', id })), ...blocArrivagesOp(db, op).map((id) => ({ kind: 'arrivage', id }))];
}
// emplois nouveaux d'éléments bloqués entre deux états de la base, pas encore confirmés : [{ b, kind, id, nature ('emploi' | 'expedition'), ou ('op' | 'hab' | 'exp'), objet }]
function blocUsagesNouveaux(avant, apres) {
  const B = blocagesActifs(apres); if (!B.length) return []; const out = []; const trace = (x, b) => (x.blocages || []).some((t) => t && t.id === b.id);
  const O = new Map((avant.ops || []).map((o) => [o && o.id, o])); let R = null; let Rv = null; const Ra = () => (R = R || getR(apres)); const Rb = () => (Rv = Rv || getR(avant));
  (apres.ops || []).forEach((o) => {
    if (!o) return; const o0 = O.get(o.id); if (o0 && JSON.stringify(o0) === JSON.stringify(o)) return;
    const E = blocEmploisOp(apres, Ra(), o); if (!E.length) return; const deja = o0 ? new Set(blocEmploisOp(avant, Rb(), o0).map((e) => `${e.kind}|${e.id}`)) : new Set();
    E.forEach((e) => { if (deja.has(`${e.kind}|${e.id}`)) return; const b = blocageDe(apres, e.kind, e.id); if (b && !trace(o, b)) out.push({ b, ...e, nature: o.type === 'sortie' || o.type === 'casse' ? 'expedition' : 'emploi', ou: 'op', objet: o }); });
  });
  const H = new Map((avant.habillages || []).map((h) => [h && h.id, h]));
  (apres.habillages || []).forEach((h) => {
    if (!h) return; const h0 = H.get(h.id); if (h0 && JSON.stringify(h0) === JSON.stringify(h)) return; const f = habillageFini(apres, h); const b = f && blocageDe(apres, 'fini', f.id); if (!b) return;
    if (!h0 && !trace(h, b)) out.push({ b, kind: 'fini', id: f.id, nature: habExpeditions(h).length ? 'expedition' : 'emploi', ou: 'hab', objet: h });
    if (h0) { const E0 = new Set(habExpeditions(h0).map((e) => e.id)); habExpeditions(h).forEach((e) => { if (!E0.has(e.id) && !trace(e, b)) out.push({ b, kind: 'fini', id: f.id, nature: 'expedition', ou: 'exp', objet: (Array.isArray(h.expeditions) && h.expeditions.find((y) => y && y.id === e.id)) || h }); }); }
  });
  return out;
}
// confirmation d'un emploi : trace posée sur la saisie elle-même
function blocageConfirmer(usages, motif, uid, maintenant) {
  const le = maintenant || new Date().toISOString(); (usages || []).forEach((u) => { if ((u.objet.blocages || []).some((t) => t && t.id === u.b.id)) return; u.objet.blocages = [...(Array.isArray(u.objet.blocages) ? u.objet.blocages : []), { id: u.b.id, motif: String(motif || '').trim().slice(0, BLOC_MOTIF_MAX), par: uid || '', le }]; });
}
// emplois confirmés d'un blocage : [{ date, nature, nom, motif, par, le }]
function blocageEmplois(db, id) {
  const out = []; const T = (x, date, nom) => (x.blocages || []).filter((t) => t && t.id === id).forEach((t) => out.push({ date, nom, motif: t.motif || '', par: t.par || '', le: t.le || '' }));
  (db.ops || []).forEach((o) => { if (o && Array.isArray(o.blocages)) T(o, o.date, opNom(o)); });
  (db.habillages || []).forEach((h) => { if (!h) return; if (Array.isArray(h.blocages)) T(h, h.date, h.type === 'carton' ? 'Mise en carton' : 'Habillage'); (h.expeditions || []).forEach((e) => { if (e && Array.isArray(e.blocages)) T(e, e.date, 'Expédition de flacons'); }); });
  return out.sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

/* ---------- rappel ---------- */
// départ : { type: 'intrant', produitId, arrivageIds } | { type: 'lot', id } | { type: 'fini', id }
function rappelDepartDe(db, s) {
  const x = s || {}; if (x.type === 'lot' && blocCible(db, 'lot', x.id)) return { type: 'lot', id: x.id }; if (x.type === 'fini' && blocCible(db, 'fini', x.id)) return { type: 'fini', id: x.id };
  let arr = x.arrivageIds || (x.arrivageId ? [x.arrivageId] : []); let pid = x.produitId || '';
  if (!arr.length && String(x.numLot || '').trim()) { const c = norm(String(x.numLot).trim()); const L = (db.arrivages || []).filter((a) => a && norm(String(a.numLot || '').trim()) === c && (!pid || a.produitId === pid)); arr = L.map((a) => a.id); if (!pid && L[0]) { pid = L[0].produitId; arr = L.filter((a) => a.produitId === pid).map((a) => a.id); } }
  if (!pid && arr.length) pid = (blocCible(db, 'arrivage', arr[0]) || {}).produitId || '';
  return pid && (db.produits || []).some((p) => p && p.id === pid) ? { type: 'intrant', produitId: pid, arrivageIds: arr.filter((a) => (blocCible(db, 'arrivage', a) || {}).produitId === pid) } : null;
}
function rappelTitre(db, d) {
  if (!d) return ''; if (d.type !== 'intrant') return `Lot ${blocNom(db, d.type, d.id)}`; const p = prodOf(db, d.produitId);
  return `${p.nom || ''}${(d.arrivageIds || []).length ? ` · lot(s) ${d.arrivageIds.map((a) => (blocCible(db, 'arrivage', a) || {}).numLot || '—').join(', ')}` : ' · tous lots fournisseurs'}`;
}
// lots de vin et lots finis touchés, au format de traceIntrant
function rappelTrace(db, R, d) {
  if (d.type === 'intrant') return traceIntrant(db, R, d);
  const f0 = d.type === 'fini' ? blocCible(db, 'fini', d.id) : null; const ids = d.type === 'lot' ? [d.id, ...descendants(db, d.id)] : (db.ops || []).filter((o) => o && o.type === 'reprise' && o.remise && o.lotId && (o.remise.sources || []).some((x) => x && x.finiId === d.id)).flatMap((o) => [o.lotId, ...descendants(db, o.lotId)]);
  const lots = uniq(ids).map((id) => ({ lotId: id, direct: false, principal: d.type === 'lot' && id === d.id, apps: [], share: 1, from: [], ...stockOfLot(R, id), lot: (R.lots || {})[id] || lotById(db, id) || {} }));
  const finis = {}; if (f0) finis[f0.id] = { fini: f0, share: 1, apps: [], via: f0.sourceLotId, direct: true }; lots.forEach((r) => finisAval(db, r.lotId).forEach((f) => { if (!finis[f.id]) finis[f.id] = { fini: f, share: 1, apps: [], via: r.lotId, direct: false }; }));
  return { arrs: [], apps: [], lots, finis: Object.values(finis) };
}
/* 0.203.0-alpha.1 (audit L5-03) : liqueurs et levains encore en stock qui contiennent ce qui est rappelé — fondus ou nourris avec le lot du
   fournisseur, faits avec un vin touché, ou faits avec une autre préparation touchée. Rend les préparations rejouées (R.preps). */
const RAPPEL_PREP_MIN_L = 0.05;
function rappelPreps(db, R, d, T) {
  const O = (db.ops || []).filter((o) => o && o.prepId && (o.type === 'preparation' || o.type === 'alimentation') && R.preps && R.preps[o.prepId]); if (!O.length) return [];
  const arr = d.type === 'intrant' ? new Set(T.arrs.map((x) => x.a.id)) : new Set(); const vins = new Set(T.lots.map((r) => r.lotId)); const touches = new Set();
  const deVin = (o) => { const p = o.sourcePortionId && R.pinfo && R.pinfo[o.sourcePortionId]; return !!p && vins.has(p.lotId); };
  const deLot = (o) => (o.lignes || []).some((l) => l && l.arrivageId && arr.has(l.arrivageId));
  O.forEach((o) => { if (deLot(o) || deVin(o)) touches.add(o.prepId); });
  for (let encore = true; encore;) { encore = false; O.forEach((o) => { if (!touches.has(o.prepId) && (o.prepUses || []).some((u) => u && touches.has(u.prepId))) { touches.add(o.prepId); encore = true; } }); }
  return [...touches].map((id) => R.preps[id]).filter((p) => num(p.remaining) > RAPPEL_PREP_MIN_L).sort((a, b) => frCompareNum(a.code || '', b.code || ''));
}
// tout ce qu'il faut pour un rappel ; null si le départ est inconnu
function rappelEtat(db, R, depart) {
  const d = rappelDepartDe(db, depart); if (!d) return null; const T = rappelTrace(db, R, d); const liv = regLivraisons(db, R, T); const par = new Map();
  liv.forEach((x) => { const k = norm(x.tiers || ''); if (!par.has(k)) par.set(k, { tiers: x.tiers || '', livraisons: [], volL: 0, nb: 0, docs: [], contact: rappelContact(db, x.tiers) }); const c = par.get(k); c.livraisons.push(x); c.volL += num(x.volL); c.nb += num(x.nb); if (x.doc && !c.docs.includes(x.doc)) c.docs.push(x.doc); });
  const clients = [...par.values()].sort((a, b) => (!a.tiers ? 1 : !b.tiers ? -1 : frCompareNum(a.tiers, b.tiers))); const restes = [];
  T.lots.forEach((r) => { if (r.vol > 0.5 || r.bottles > 0) restes.push({ kind: 'lot', id: r.lotId, nom: r.lot.code || '', designation: r.lot.designation || '', lieu: r.conts.map((c) => contName(db, c)).join(', '), volL: r.vol > 0.5 ? r.vol : null, nb: r.bottles || null, etat: r.vol > 0.5 ? 'En cuve' : 'Sur lattes' }); });
  T.finis.forEach((x) => { const nb = finiStock(db, x.fini.id); if (nb > 0) restes.push({ kind: 'fini', id: x.fini.id, nom: x.fini.code || '', designation: x.fini.designation || '', lieu: '', volL: null, nb, etat: 'Flacons finis' }); });
  rappelPreps(db, R, d, T).forEach((p) => restes.push({ kind: 'prep', id: p.id, nom: p.code || '', designation: PREP_TYPES[p.ptype] || '', lieu: p.contenantId ? contName(db, p.contenantId) : '', volL: r2(num(p.remaining)), nb: null, etat: 'Liqueur ou levain en stock' }));
  T.arrs.forEach((x) => { if (x.reste > 0.005) restes.push({ kind: 'arrivage', id: x.a.id, nom: x.a.numLot || '—', designation: prodOf(db, x.a.produitId).nom || '', lieu: '', volL: null, nb: null, qte: r2(x.reste), unite: prodOf(db, x.a.produitId).unite || '', etat: 'Stock d’intrants' }); });
  restes.forEach((r) => { r.blocage = blocageDe(db, r.kind, r.id); });
  return { depart: d, titre: rappelTitre(db, d), T, livraisons: liv, clients, restes,
    resume: { lots: T.lots.length, finis: T.finis.length, clients: clients.filter((c) => c.tiers).length, livraisons: liv.length, sansNom: liv.filter((x) => !x.tiers).length, resteL: r2(sum(restes, (r) => num(r.volL))), resteNb: sum(restes, (r) => num(r.nb)) } };
}
// coordonnées connues d'un destinataire : partenaire du même nom
function rappelContact(db, nom) {
  if (!String(nom || '').trim()) return ''; const p = (db.apporteurs || []).find((a) => a && norm(a.nom) === norm(nom)); if (!p) return ''; const t = p.titre || {};
  return [p.contact, p.tel || p.telephone, p.email, [t.rue, [t.cp, t.ville].filter(Boolean).join(' ')].filter(Boolean).join(', ') || p.commune].filter((x) => String(x || '').trim()).join(' · ');
}
const RAPPEL_ENTETES = ['Destinataire', 'Coordonnées', 'Livraisons', 'Volume (hL)', 'Flacons', 'Documents', 'Prévenu le', 'Par'];
const rappelListe = (E) => E.clients.map((c) => [c.tiers || 'Destinataire non renseigné', c.contact, c.livraisons.map((x) => `${fmtDate(x.date)} · ${x.lot}${x.designation ? ` ${x.designation}` : ''}`).join(' ; '), c.volL ? r2(c.volL / 100) : '', c.nb || '', c.docs.join(' ; '), '', '']);
const RAPPEL_RESTES_ENTETES = ['Nature', 'Lot', 'Désignation', 'Où', 'Volume (hL)', 'Flacons', 'Quantité', 'État'];
const rappelRestes = (E) => E.restes.map((r) => [r.etat, r.nom, r.designation, r.lieu, r.volL ? r2(r.volL / 100) : '', r.nb || '', r.qte ? `${fmt(r.qte, 2)} ${r.unite}` : '', r.blocage ? 'bloqué' : 'non bloqué']);
const rappelDe = (db, id) => (db.rappels || []).find((x) => x && x.id === id) || null;
function rappelNumero(db, date) {
  const a = String(date || todayISO()).slice(0, 4); let n = 0; (db.rappels || []).forEach((r) => { const m = r && new RegExp(`^RL-${a}-(\\d+)$`).exec(r.numero || ''); if (m) n = Math.max(n, Number(m[1])); }); return `RL-${a}-${String(n + 1).padStart(2, '0')}`;
}
// garde un rappel ou un exercice : ce qui a été trouvé ce jour-là, jamais recalculé ensuite
function rappelSave(db, R, s, uid, maintenant) {
  const x = s || {}; if (!RAPPEL_TYPES[x.type]) return fail('Choisissez : exercice ou rappel.', { champ: 'type' });
  const date = x.date || todayISO(); if (!isoValide(date) || date > todayISO()) return fail('Date invalide.', { champ: 'date' });
  const E = rappelEtat(db, R, x.depart); if (!E) return fail('Choisissez le lot recherché.', { champ: 'depart' }); const motif = String(x.motif || '').trim();
  if (x.type === 'rappel' && !motif) return fail('Indiquez le motif du rappel.', { champ: 'motif' });
  if (!Array.isArray(db.rappels)) db.rappels = []; if (db.rappels.length >= RAPPELS_MAX) return fail(`Au plus ${RAPPELS_MAX} rappels et exercices gardés.`);
  const id = nid(db, 'ra'); const it = { id, numero: rappelNumero(db, date), type: x.type, date, depart: E.depart, titre: E.titre, resultat: E.resume, clients: E.clients.map((c) => c.tiers).filter(Boolean).slice(0, RAPPEL_CLIENTS_MAX), motif: motif.slice(0, BLOC_MOTIF_MAX), conclusion: String(x.conclusion || '').trim().slice(0, 2000), par: uid || '', le: maintenant || new Date().toISOString() };
  if (num(x.secondes) > 0) it.secondes = Math.round(num(x.secondes)); db.rappels.push(it); return okr({ id, numero: it.numero });
}
function rappelConclure(db, id, conclusion) { const r = rappelDe(db, id); if (!r) return fail('Rappel introuvable.'); r.conclusion = String(conclusion || '').trim().slice(0, 2000); return okr({ id }); }
/* ---------- 0.199.0-alpha.1 : clients prévenus un par un, conclusion complétée ---------- */
const RAPPEL_CLIENTS_MAX = 1000; const RAPPEL_MOYENS = [['telephone', 'Téléphone'], ['courriel', 'Courriel'], ['courrier', 'Courrier'], ['visite', 'Visite'], ['autre', 'Autre']];
const rappelMoyenNom = (m) => (RAPPEL_MOYENS.find((x) => x[0] === m) || ['', 'Autre'])[1];
const rappelPrevenusDe = (r, tiers) => (Array.isArray(r && r.prevenus) ? r.prevenus : []).filter((p) => p && !p.retireLe && (tiers === undefined || norm(p.tiers) === norm(tiers))).sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.le).localeCompare(String(b.le)));
// clients d'un rappel gardé : ceux du jour du rappel, plus ceux livrés depuis ; E = rappelEtat du même départ (null : le lot n'existe plus)
function rappelSuivi(db, R, r) {
  const E = r ? rappelEtat(db, R, r.depart) : null; const par = new Map(); const mettre = (tiers, c) => { const k = norm(tiers); if (k && !par.has(k)) par.set(k, { tiers, contact: rappelContact(db, tiers), livraisons: [], volL: 0, nb: 0, docs: [], ...c }); };
  ((E && E.clients) || []).forEach((c) => mettre(c.tiers, c)); ((r && r.clients) || []).forEach((n) => mettre(n)); rappelPrevenusDe(r).forEach((p) => mettre(p.tiers));
  const clients = [...par.values()].map((c) => ({ ...c, prevenus: rappelPrevenusDe(r, c.tiers) })).sort((a, b) => frCompareNum(a.tiers, b.tiers)); return { E, clients, n: clients.length, prevenus: clients.filter((c) => c.prevenus.length).length, sansNom: E ? E.resume.sansNom : 0 };
}
function rappelPrevenir(db, id, s, uid, maintenant) {
  const r = rappelDe(db, id); if (!r) return fail('Rappel introuvable.'); const x = s || {}; const L = (Array.isArray(x.tiers) ? x.tiers : [x.tiers]).map((t) => String(t || '').trim()).filter(Boolean); if (!L.length) return fail('Choisissez au moins un client.', { champ: 'tiers' });
  if (!isoValide(x.date) || x.date > todayISO()) return fail('Date invalide.', { champ: 'date' }); if (x.date < r.date) return fail(`Le rappel est du ${fmtDate(r.date)} : date antérieure impossible.`, { champ: 'date' }); if (!RAPPEL_MOYENS.some((m) => m[0] === x.moyen)) return fail('Indiquez comment le client a été prévenu.', { champ: 'moyen' });
  if (!Array.isArray(r.prevenus)) r.prevenus = []; if (r.prevenus.length + L.length > RAPPELS_MAX) return fail(`Au plus ${RAPPELS_MAX} lignes par rappel.`); const le = maintenant || new Date().toISOString();
  L.forEach((tiers) => r.prevenus.push({ id: nid(db, 'rp'), tiers, date: x.date, moyen: x.moyen, qui: String(x.qui || '').trim().slice(0, 80), note: String(x.note || '').trim().slice(0, 300), par: uid || '', le })); return okr({ n: L.length });
}
// ligne saisie par erreur : elle n'est plus comptée, sa trace reste
function rappelPrevenuRetirer(db, id, pid, uid, maintenant) { const r = rappelDe(db, id); const p = r && (r.prevenus || []).find((x) => x && x.id === pid && !x.retireLe); if (!p) return fail('Ligne introuvable.'); p.retireLe = maintenant || new Date().toISOString(); p.retirePar = uid || ''; return okr(); }
function rappelCompleter(db, id, texte, uid, maintenant) {
  const r = rappelDe(db, id); if (!r) return fail('Rappel introuvable.'); const t = String(texte || '').trim(); if (!t) return fail('Écrivez le complément.', { champ: 'complement' }); if (!Array.isArray(r.complements)) r.complements = []; if (r.complements.length >= 200) return fail('Au plus 200 compléments par rappel.');
  r.complements.push({ id: nid(db, 'rc'), texte: t.slice(0, 2000), par: uid || '', le: maintenant || new Date().toISOString() }); return okr();
}
const rappelPrevenuTexte = (p) => [fmtDate(p.date), rappelMoyenNom(p.moyen), p.qui, p.note].filter(Boolean).join(' · ');
const rappelListeSuivi = (S) => rappelListe({ clients: S.clients }).map((l, i) => { const P = S.clients[i].prevenus; const l2 = l.slice(); l2[6] = P.map((p) => `${fmtDate(p.date)} (${rappelMoyenNom(p.moyen).toLowerCase()})`).join(' ; '); l2[7] = uniq(P.map((p) => p.qui).filter(Boolean)).join(', '); return [...l2, P.map((p) => p.note).filter(Boolean).join(' ; ')]; });
const rappelDureeTexte = (s) => (!(num(s) > 0) ? '' : num(s) < 60 ? `${Math.round(num(s))} s` : `${Math.floor(num(s) / 60)} min ${String(Math.round(num(s) % 60)).padStart(2, '0')} s`);
