/* ============ REGISTRES À PRÉSENTER (0.189.0-alpha.1) ============
   Lot 2 de la refonte de la traçabilité et des registres (docs/audit-tracabilite/RAPPORT.md, relevé B § 4). Tout est déduit des opérations et
   de l'état rejoué ; rien n'est gardé dans la base, sauf quatre champs facultatifs : fournisseurs[].adresse, arrivages[].bon (n° de bon),
   ops[].echantillonConserve (tirage ou mise), ops[].refDeclaration (enrichissement, acidification, désacidification).
   Documents EXPÉRIMENTAUX (demande de l'exploitation) : REG_DOUANIERS de 25f-registres.js, toujours affichés avec leur mention, jamais
   présentés comme officiels.

     regExJournal(db, R) → { lignes, touches } : mouvements par compte (nature, couleur, appellation) et par site, relevés opération par
       opération pendant un rejeu ; par construction, la somme des mouvements d'un compte = son stock ;
     regExComptes(db, R, { P, ok }) → comptes de la période : stock d'ouverture, lignes avec leur solde, stock de clôture ;
     regExCoherence(db, R, au) → comparaison avec le bilan matière et avec la DRM ;
     regExiges(db, R, ok, { P, want }) → registres au format de buildRegisters, avec groupe, court, aide, liens, manques, aCompleter,
       aCompleterLignes, derniere, vue ; regExigesAjouter(regs, …) les place dans une liste (même identifiant : remplacé). */
const RX_NATURES = [{ id: 'raisin', label: 'Raisins' }, { id: 'mout', label: 'Moûts' }, { id: 'vin', label: 'Vins en cuve' }, { id: 'lies', label: 'Lies et bourbes' }, { id: 'tirage', label: 'Flacons sur lattes' }, { id: 'flacons', label: 'Flacons finis' }];
const RX_SANS_IG = '~sans';
const RX_TOLERANCE_L = 0.02;
const RX_REF_MAX = 60;
const RX_TEXTE_MAX = 120;
const RX_ADRESSE_MAX = 200;
const RX_PART_MENTION = 0.85;
const RX_MEMO = new WeakMap(); const RX_CRUS = new WeakMap(); const RX_APPS = new WeakMap();
// appellation déduite d'un cru (aires géographiques) : lue une fois par base
const rxAppCru = (db, cru) => { let m = RX_CRUS.get(db); if (!m) { m = {}; RX_CRUS.set(db, m); } if (m[cru] === undefined) m[cru] = drAppDuCru(db, cru) || ''; return m[cru]; };
const rxNature = (id) => (RX_NATURES.find((n) => n.id === id) || {}).label || '';
const rxTexte = (v, max) => String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max || RX_TEXTE_MAX);

/* ---------- compte d'un lot : nature, couleur, appellation ---------- */
// appellation la plus présente (plus de la moitié) : { id } ; parts sans appellation connue lues d'après le cru
function rxAppParts(db, R, parts, crus) {
  const m = { ...parts }; const inc = num(m['?']); delete m['?'];
  if (inc > 0) { const C = crus || {}; const tot = sum(Object.values(C)); if (tot > 0) Object.keys(C).forEach((c) => { const a = c === '?' ? '' : rxAppCru(db, c); if (a) m[a] = (m[a] || 0) + (inc * C[c]) / tot; }); }
  const parApp = {}; Object.keys(m).forEach((k) => { const id = k === RX_SANS_IG ? k : k.split('|')[0]; parApp[id] = (parApp[id] || 0) + num(m[k]); });
  const best = Object.keys(parApp).sort((a, b) => parApp[b] - parApp[a])[0]; return best && parApp[best] > 0.5 - 1e-9 ? best : '';
}
function rxAppLot(db, R, lotId) {
  const fini = R_FINIS.has(R); let m = fini ? RX_APPS.get(R) : null; if (fini && !m) { m = {}; RX_APPS.set(R, m); } if (m && m[lotId] !== undefined) return m[lotId]; let v = '';
  try { const r = appellationsRepliees(db, R, lotId); v = rxAppParts(db, R, r || appellationsParcelles(db, R, lotId), (composition(db, R, lotId) || {}).crus); } catch (e) { v = ''; }
  if (m) m[lotId] = v; return v;
}
const rxAppNom = (db, id) => { if (id === RX_SANS_IG) return 'sans indication géographique'; const a = id && ((db.lists || {}).appellations || []).find((x) => x && x.id === id); if (!a) return id ? `(${id})` : ''; const s = String((a.ref && a.ref.signe) || '').toUpperCase(); return /^(AOP|IGP)$/.test(s) && !norm(a.label).includes(norm(s)) ? `${s} ${a.label}` : a.label; };
const rxCompte = (nature, couleur, app) => ({ cle: `${nature}|${couleur || ''}|${app || ''}`, nature, couleur: couleur || '', app: app || '' });
const rxCompteDeCle = (cle) => { const p = String(cle || '').split('|'); return rxCompte(p[0], p[1], p.slice(2).join('|')); };
const rxCompteNom = (db, c) => [rxNature(c.nature), c.couleur ? couleurLabel(db, c.couleur) : '', rxAppNom(db, c.app) || 'appellation à compléter'].filter(Boolean).join(' · ');
const rxNatureVrac = (db, l) => (lotEstLies(l) ? 'lies' : stadePhase(db, (l || {}).stade) === 'mout' ? 'mout' : 'vin');
const rxSiteDuCont = (C, id) => (C[id] || {}).siteId || '';
const rxSiteNom = (db, id) => { const s = (db.sites || []).find((x) => x && x.id === id); return s ? s.nom : ''; };
// désignation complète d'un lot : appellation, couleur, millésime, revendication
function rxDesignation(db, R, lotId) {
  const l = ((R || {}).lots || {})[lotId] || lotById(db, lotId); if (!l) return '';
  return [rxAppNom(db, rxAppLot(db, R, lotId)), couleurLabel(db, l.couleur), millesimeAffiche(l.millesime), qLabel(l.qualif)].filter(Boolean).join(' · ');
}

/* ---------- mouvements par compte et par site ---------- */
function regExJournal(db, R) {
  const deja = RX_MEMO.get(db); if (deja) return deja;
  const RF = getR(db); const C = {}; (db.contenants || []).forEach((c) => { if (c && c.id) C[c.id] = c; });
  const seul = (db.sites || []).length === 1 ? db.sites[0].id : ''; const place = {}; (db.emplacements || []).forEach((e) => { if (e && e.id) place[e.id] = e.siteId || ''; });
  const parNomSite = {}; (db.sites || []).forEach((s) => { if (s) parNomSite[s.nom] = s.id; });
  const vrac = {}; const lattes = {}; const finis = []; const pesees = {};
  regMouvements(db, RF, () => true).forEach((m) => { if (m.stock === 'finis') finis.push(m); else if (m.stock === 'lattes') (lattes[m.opId] = lattes[m.opId] || []).push(m); else if (m.kg != null) pesees[m.opId] = m; else if (m.volL != null) (vrac[m.opId] = vrac[m.opId] || []).push(m); });
  const lignes = []; const touches = {}; const siteLot = {}; const memoApp = {}; let etat = new Map(); let nReplis = 0;
  const appVu = (Rl, lotId) => { const k = `${nReplis}|${lotId}`; if (memoApp[k] !== undefined) return memoApp[k]; if (nReplis) Rl._cm = {}; const v = nReplis ? rxAppLot(db, Rl, lotId) : rxAppParts(db, RF, appellationsParcelles(db, RF, lotId), (composition(db, RF, lotId) || {}).crus); memoApp[k] = v; return v; };
  const appSur = (Rl, lotId) => { try { return appVu(Rl, lotId); } catch (e) { return ''; } };
  const appRaisin = (r) => { const o = pesees[r.id] && (db.ops || []).find((x) => x && x.id === r.id); const p = r.parcelleId && (db.parcelles || []).find((x) => x && x.id === r.parcelleId); return (o && o.pesee && o.pesee.appellationId) || (o && o.appellationId) || (p && p.appellationId) || (r.cruId ? rxAppCru(db, r.cruId) : ''); };
  const memoR = {};
  const relever = (Rl) => {
    const E = new Map(); const mettre = (k, x) => { const a = E.get(k); if (a) { a.vol += x.vol; a.nb += x.nb; } else E.set(k, x); };
    Object.values(Rl.raisins || {}).forEach((r) => { const kg = num(r.kg) - num(r.used); if (!(Math.abs(kg) > 0.01)) return; const cpt = memoR[r.id] || (memoR[r.id] = rxCompte('raisin', '', appRaisin(r))); E.set(`r|${r.id}`, { compte: cpt, siteId: seul, lotId: '', vol: kg, nb: 0 }); });
    Object.values(Rl.portions).forEach((p) => { if (!(p.vol > 0.001)) return; const l = Rl.lots[p.lotId] || {}; mettre(`v|${p.lotId}|${p.contenantId}`, { compte: rxCompte(rxNatureVrac(db, l), l.couleur, appSur(Rl, p.lotId)), siteId: rxSiteDuCont(C, p.contenantId), lotId: p.lotId, cid: p.contenantId, vol: p.vol, nb: 0 }); });
    Object.values(Rl.tir).forEach((t) => { if (!t || !(num(t.nb) > 0)) return; const l = Rl.lots[t.lotId] || {}; const cpt = rxCompte('tirage', l.couleur, appSur(Rl, t.lotId)); const v = drmStockLattesL(Rl, t); const parSite = {}; let n = 0;
      btTas(t).forEach((c) => { const s = (c.place && place[c.place]) || siteLot[t.lotId] || seul; parSite[s] = (parSite[s] || 0) + num(c.nb); n += num(c.nb); }); if (!(n > 0)) { parSite[siteLot[t.lotId] || seul] = num(t.nb); n = num(t.nb); }
      Object.keys(parSite).forEach((s) => E.set(`t|${t.lotId}|${s}`, { compte: cpt, siteId: s, lotId: t.lotId, vol: (v * parSite[s]) / n, nb: (num(t.nb) * parSite[s]) / n })); });
    return E;
  };
  const codeLot = (id) => (id ? regLot(db, RF, id) : '');
  const apresOp = (op, Rl) => {
    if (op.type === 'tirage' && op.lotId) { const s = (op.sources || []).map((x) => rxSiteDuCont(C, ((RF.pinfo || {})[x && x.portionId] || {}).contenantId || (x && x.contenantId))).filter(Boolean)[0]; if (s) siteLot[op.lotId] = s; }
    if (op.type === 'reprise' && op.lotId && !siteLot[op.lotId]) { const s = (op.placeId && place[op.placeId]) || rxSiteDuCont(C, op.contenantId); if (s) siteLot[op.lotId] = s; }
    const nr = Object.keys(Rl.appReplis || {}).length; if (nr !== nReplis) nReplis = nr;
    const N = opSansVolume(op) && !op.stade && etat.size ? etat : relever(Rl); const ch = []; // 0.198.0-alpha.1 (audit T-06)
    new Set([...etat.keys(), ...N.keys()]).forEach((k) => { const a = etat.get(k); const b = N.get(k); if (a && b && a.compte.cle === b.compte.cle && Math.abs(a.vol - b.vol) < 1e-6 && Math.abs(a.nb - b.nb) < 1e-6) return; ch.push({ k, a, b }); });
    const cible = op.portionId && (RF.pinfo || {})[op.portionId]; const kc = cible ? `v|${cible.lotId}|${cible.contenantId}` : '';
    if (ch.length || kc) touches[op.id] = { ch: ch.map((x) => ({ type: x.k[0], lotId: (x.b || x.a).lotId, cid: (x.b || x.a).cid || '', avant: x.a ? x.a.vol : 0, apres: x.b ? x.b.vol : 0, nbAvant: x.a ? x.a.nb : 0, nbApres: x.b ? x.b.nb : 0, cptAvant: x.a ? x.a.compte : null, cptApres: x.b ? x.b.compte : null })), sur: kc && (etat.get(kc) || N.get(kc)) ? { lotId: cible.lotId, cid: cible.contenantId, avant: (etat.get(kc) || {}).vol || 0, apres: (N.get(kc) || {}).vol || 0, cptAvant: (etat.get(kc) || N.get(kc)).compte, cptApres: (N.get(kc) || etat.get(kc)).compte } : null };
    etat = N; if (!ch.length && !(vrac[op.id] || lattes[op.id])) return;
    // variation de chaque compte × site, et part de chaque lot
    const G = {}; const groupe = (cpt, siteId) => { const k = `${cpt.cle}@@${siteId}`; return G[k] || (G[k] = { compte: cpt, siteId, vol: 0, nb: 0, lots: {} }); };
    const varier = (x, sens) => { if (!x) return; const g = groupe(x.compte, x.siteId); g.vol += sens * x.vol; g.nb += sens * x.nb; const l = g.lots[x.lotId] || (g.lots[x.lotId] = { vol: 0, nb: 0 }); l.vol += sens * x.vol; l.nb += sens * x.nb; };
    ch.forEach((x) => { varier(x.a, -1); varier(x.b, 1); });
    const seq = num(op.seq); const poser = (g, x) => { lignes.push({ date: op.date, seq, rang: lignes.length, opId: op.id, habId: '', finiId: '', lotId: '', lot: '', nature: '', detail: '', tiers: '', doc: '', cuve: '', nb: 0, interne: false, compte: g.compte, siteId: g.siteId, ...x }); };
    const choisir = (nature, lotId, v, nomSite) => {
      const T = Object.values(G).filter((g) => (nature === 'tirage') === (g.compte.nature === 'tirage') && g.compte.nature !== 'raisin' && g.lots[lotId]); const s = T.filter((g) => (nature === 'tirage' ? g.lots[lotId].nb : g.lots[lotId].vol) * v > 0); const L = s.length ? s : T;
      const bon = L.find((g) => parNomSite[nomSite] === g.siteId) || L.sort((x, y) => Math.abs(y.lots[lotId].vol) - Math.abs(x.lots[lotId].vol))[0]; if (bon) return bon;
      const l = Rl.lots[lotId] || {}; return groupe(rxCompte(nature === 'tirage' ? 'tirage' : rxNatureVrac(db, l), l.couleur, appSur(Rl, lotId)), parNomSite[nomSite] || siteLot[lotId] || seul);
    };
    if (op.type === 'apport') { const g = Object.values(G)[0]; const m = pesees[op.id]; if (g && m) { poser(g, { vol: g.vol, nature: m.nature, detail: m.detail, tiers: m.tiers, doc: m.doc }); g.vol = 0; } }
    (vrac[op.id] || []).forEach((m) => { const g = choisir('vrac', m.lotId, m.volL, m.site); poser(g, { vol: m.volL, nature: m.nature, detail: m.detail, tiers: m.tiers, doc: m.doc, cuve: m.cuve, lotId: m.lotId, lot: m.lot }); g.vol -= m.volL; });
    (lattes[op.id] || []).forEach((m) => { const g = choisir('tirage', m.lotId, m.nb, m.site); const l = g.lots[m.lotId]; const v = l && Math.abs(l.nb) > 1e-9 ? (m.nb * l.vol) / l.nb : num(m.flL); poser(g, { vol: v, nb: m.nb, nature: m.nature, detail: m.detail, tiers: m.tiers, doc: m.doc, lotId: m.lotId, lot: m.lot }); g.vol -= v; g.nb -= m.nb; });
    // reste : passages d'un compte ou d'un site à l'autre (assemblage, moût devenu vin, transfert entre sites, repli, tirage…)
    const reste = Object.values(G).filter((g) => Math.abs(g.vol) > RX_TOLERANCE_L || Math.abs(g.nb) > 0.001);
    reste.forEach((g) => {
      const autres = reste.filter((o) => o !== g && o.vol * g.vol < 0); const nom = (o) => [o.compte.cle !== g.compte.cle ? rxCompteNom(db, o.compte) : '', o.siteId !== g.siteId ? rxSiteNom(db, o.siteId) : ''].filter(Boolean).join(', ');
      const ids = Object.keys(g.lots).filter((id) => id && g.lots[id].vol * g.vol > 0); const devenu = autres.some((o) => (o.compte.nature === 'vin' && g.compte.nature === 'mout') || (o.compte.nature === 'mout' && g.compte.nature === 'vin'));
      poser(g, { vol: g.vol, nb: Math.round(g.nb), interne: true, nature: op.type === 'etape' && devenu ? 'Moût devenu vin' : regOpNom(op), detail: autres.length ? `${g.vol < 0 ? 'vers' : 'depuis'} ${autres.map(nom).filter(Boolean).join(' + ')}` : '', lotId: ids.length === 1 ? ids[0] : '', lot: g.compte.nature === 'raisin' ? codeLot(op.parentLotId) : ids.map(codeLot).filter(Boolean).join(' + '), cuve: uniq(ch.map((x) => { const y = g.vol < 0 ? x.a : x.b; return y && y.cid && y.compte.cle === g.compte.cle && y.siteId === g.siteId ? contName(db, y.cid) : ''; }).filter(Boolean)).join(' + ') });
    });
  };
  replay(db, null, { apresOp }); syncConfig(db);
  // flacons finis : production, réceptions, sorties et expéditions (mêmes lignes que « Entrées et sorties »)
  const siteFini = {}; finis.forEach((m) => { const l = RF.lots[m.lotId] || {}; const f = m.finiId ? finiDe(db, m.finiId) : null; const cle = m.finiId || `l:${m.lotId}`; const s = siteFini[cle] !== undefined ? siteFini[cle] : (siteFini[cle] = (m.nb > 0 && parNomSite[m.site]) || siteLot[m.lotId] || seul);
    lignes.push({ date: m.date, seq: m.seq, rang: lignes.length, opId: m.opId, habId: m.habId, finiId: m.finiId, lotId: m.lotId, lot: (f && f.code) || m.lot, nature: m.nature, detail: m.detail, tiers: m.tiers, doc: m.doc, cuve: '', vol: num(m.flL), nb: m.nb, interne: false, compte: rxCompte('flacons', (f && f.couleur) || l.couleur, m.lotId ? appSur(RF, m.lotId) : ''), siteId: s }); });
  lignes.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.seq - b.seq || a.rang - b.rang));
  const J = { lignes, touches }; RX_MEMO.set(db, J); return J;
}
// n° d'ordre d'une écriture : donné par la validation du mois (lot « écritures ») quand elle est utilisée
const rxNumero = (db, x) => { if (typeof ecrDe !== 'function') return ''; try { const e = x.habId ? ecrDe(db, 'hab', x.habId) : x.opId ? ecrDe(db, 'op', x.opId) : null; return e && e.valide && e.n ? e.n : ''; } catch (err) { return ''; } };
const rxLien = (x) => (x.habId ? { kind: 'hab', id: x.habId } : x.opId ? { kind: 'op', id: x.opId } : x.arrivageId ? { kind: 'arrivage', id: x.arrivageId } : null);
// ce qu'il manque sur un mouvement avec l'extérieur : provenance ou destinataire, document
function rxManquesMouv(db, P, x) {
  if (x.interne) return []; const o = P[x.opId] || {}; const M = []; const add = (sens) => { if (!x.tiers) M.push(sens); if (!x.doc) M.push('document'); };
  { const h = x.habId ? habDe(db, x.habId) : null; const E = h ? habExpeditions(h) : []; if (regDocumentEcart(db, h ? { hab: h, exp: E[0], ref: E.length === 1 ? E[0].ref : '' } : { op: o, ref: regRef(o) })) M.push('n° de document différent du titre'); } // 0.204.0-alpha.1 (audit L5-23)
  if (x.habId) add('destinataire');
  else if (o.type === 'apport') add('provenance');
  else if (o.type === 'entree_mout') { if (x.vol > 0) add('provenance'); }
  else if (o.type === 'reprise' && !estRemise(o) && !lieEst(o) && x.vol > 0) { if (receptionOrigineDe(o) !== 'depart') add('provenance'); }
  else if (o.type === 'sortie' && x.vol < 0) { if (!/^(perte|destruction|echantillon|consommation_interne)$/.test(o.sousType || '') && !/perte|destruction|casse/.test(norm(o.motif || ''))) add('destinataire'); }
  else if (o.type === 'casse' && x.vol < 0 && btSortieNature(db, o) === 'vente') add('destinataire');
  else if (liesEnvoisDirects(o).length && /distillerie/.test(norm(x.nature))) add('destinataire');
  return M;
}
const rxOps = (db) => { const P = {}; (db.ops || []).forEach((o) => { if (o) P[o.id] = o; }); return P; };
// 0.204.0-alpha.1 (audit L5-16) : pesées dont il reste des raisins à presser bien après la récolte, à une date : [{ op, reste }]
const RAISINS_DELAI_J = 15; const RAISINS_RESTE_KG = 0.5;
function raisinsNonPresses(db, R, date) {
  const D = date && date < todayISO() ? date : todayISO(); const RD = !date || date >= todayISO() ? R || getR(db) : getR(db, date);
  return Object.values((RD || {}).raisins || {}).filter((r) => r && isoOK(r.date) && addDays(r.date, RAISINS_DELAI_J) < D).map((r) => ({ op: (db.ops || []).find((o) => o && o.id === r.id) || null, reste: r2(num(r.kg) - num(r.used)) })).filter((x) => x.op && x.reste > RAISINS_RESTE_KG).sort((a, b) => byDate(a.op, b.op));
}
function regExComptes(db, R, o) {
  const x = o || {}; const du = (x.P && x.P.du) || ''; const ok = x.ok || ((d) => tabDateDans(d, x.P)); const J = regExJournal(db, R); const P = rxOps(db); const T = {};
  J.lignes.forEach((l) => { const avant = du && l.date < du; if (!avant && !ok(l.date)) return; const k = `${l.compte.cle}@@${l.siteId}`; const c = T[k] || (T[k] = { cle: k, compte: l.compte, siteId: l.siteId, site: rxSiteNom(db, l.siteId), nom: rxCompteNom(db, l.compte), unite: l.compte.nature === 'raisin' ? 'kg' : 'L', flacons: l.compte.nature === 'tirage' || l.compte.nature === 'flacons', ouv: { vol: 0, nb: 0 }, clo: { vol: 0, nb: 0 }, entree: 0, sortie: 0, lignes: [] });
    if (l.compte.nature === 'raisin' && l.opId && l.vol > 0) (c.pesees = c.pesees || new Set()).add(l.opId);
    c.clo.vol += l.vol; c.clo.nb += l.nb; if (avant) { c.ouv.vol += l.vol; c.ouv.nb += l.nb; return; }
    if (l.vol > 0) c.entree += l.vol; else c.sortie -= l.vol; c.lignes.push({ ...l, solde: c.clo.vol, soldeNb: Math.round(c.clo.nb), n: rxNumero(db, l), designation: l.lotId ? rxDesignation(db, getR(db), l.lotId) : '', manques: rxManquesMouv(db, P, l), lien: rxLien(l) }); });
  const rN = (n) => RX_NATURES.findIndex((y) => y.id === n); const oublies = Object.values(T).some((c) => c.pesees && c.clo.vol > RAISINS_RESTE_KG) ? raisinsNonPresses(db, R, (x.P && x.P.au) || '') : [];
  return Object.values(T).filter((c) => c.lignes.length || Math.abs(c.ouv.vol) > 0.5).map((c) => ({ ...c, sansApp: !c.compte.app, oublies: c.pesees ? oublies.filter((y) => c.pesees.has(y.op.id)) : [], manques: c.lignes.filter((l) => l.manques.length).length }))
    .sort((a, b) => a.site.localeCompare(b.site, 'fr') || rN(a.compte.nature) - rN(b.compte.nature) || a.nom.localeCompare(b.nom, 'fr', { numeric: true }));
}
/* comparaison des comptes avec le bilan matière (vin en cuve, flacons sur lattes) et la DRM (tous les stocks, au dernier mois terminé) :
   { date, vracComptes, vracBilan, lattesComptes, lattesBilan, moisDrm, totalComptes, totalDrm, ecarts: ['bilan' | 'lattes' | 'drm'] } */
function regExCoherence(db, R, au) {
  const J = regExJournal(db, R).lignes; const der = J.reduce((m, l) => (l.date > m ? l.date : m), ''); const date = au && au < todayISO() ? au : der || todayISO(); const RD = getR(db, date);
  const somme = (d, f, k) => sum(J.filter((l) => l.date <= d && f(l.compte.nature)), (l) => l[k]);
  const c = { date, vracComptes: somme(date, (n) => /^(mout|vin|lies)$/.test(n), 'vol'), vracBilan: RD.totalVol, lattesComptes: Math.round(somme(date, (n) => n === 'tirage', 'nb')), lattesBilan: Math.round(sum(Object.values(RD.tir), (t) => num(t.nb))), moisDrm: '', totalComptes: null, totalDrm: null, ecarts: [] };
  if (Math.abs(c.vracComptes - c.vracBilan) > 1) c.ecarts.push('bilan'); if (c.lattesComptes !== c.lattesBilan) c.ecarts.push('lattes');
  try {
    let ym = date.slice(0, 7); if (drmFinMois(ym) > date) { const [y, m] = ym.split('-').map(Number); ym = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; }
    const D = drmCalcul(db, `M:${ym}`); if (D) { const fin = D.periode.d2; const saisies = sum((db.drmSorties || []).filter((x) => x && String(x.periode).startsWith('M:') && drmFinPeriode(db, x.periode) && drmFinPeriode(db, x.periode) <= fin), (x) => (num(x.entrees) - num(x.ventesFrance) - num(x.ventesFranceAnt) - num(x.definitives) - num(x.degustation) - num(x.autres)) * DRM_BOUTEILLE_L) - sum(drmCartonsComptes(db, '', fin), (x) => x.volL); // 0.204.0-alpha.1 : cartons dont le régime est choisi
      // les expéditions en cartons n'entrent dans la DRM qu'une fois leur régime choisi : comptées à part des deux côtés
      const exp = sum(J.filter((l) => l.habId && l.date <= fin), (l) => l.vol);
      c.moisDrm = ym; c.totalComptes = somme(fin, (n) => n !== 'raisin', 'vol') - exp; c.totalDrm = sum(D.lignes, (l) => l.s1) - saisies; c.expedieL = -exp; c.saisiesDrmL = -saisies; if (Math.abs(c.totalComptes - c.totalDrm) > 5) c.ecarts.push('drm'); }
  } catch (e) { /* DRM indisponible : comparaison laissée de côté */ }
  return c;
}

/* ---------- construction d'un registre ---------- */
// L : [{ cells, lien, manques, date }]
function rxRegistre(o, L) {
  const lignes = L || []; const ac = []; lignes.forEach((l, i) => { if (l.manques && l.manques.length) ac.push(i); });
  return { groupe: 'exiges', ...o, rows: lignes.map((l) => l.cells), liens: lignes.map((l) => l.lien || null), manques: lignes.map((l) => l.manques || []), aCompleter: ac.length, aCompleterLignes: ac, derniere: lignes.reduce((m, l) => (l.date && l.date > m ? l.date : m), '') };
}
const rxCuve = (db, cid) => { const c = (db.contenants || []).find((x) => x && x.id === cid); return c ? `${contName(db, cid)}${num(c.volMax) > 0 ? ` (${fmt(num(c.volMax) / 100, 1)} hL)` : ''}` : ''; };
const rxProduits = (db, R, op) => [...appsDe(R, op.id).map((a) => `${prodOf(db, a.produitId).nom || ''} ${fmt(a.qty, 2)} ${a.unite || ''}${a.numLot ? ` (lot ${a.numLot})` : ''}`.trim()), ...(op.prepUses || []).filter((u) => u && u.prepId && num(u.volL) > 0).map((u) => `${regPrep(R, u.prepId) || '?'} ${fmtL(u.volL)}`)].join(' ; ');
const appsDe = (R, opId) => (R.apps || []).filter((a) => a.opId === opId && a.produitId);
const rxAnalyseDe = (db, lotIds, date) => (db.analyses || []).filter((a) => a && a.lotId && lotIds.includes(a.lotId) && (!date || a.date <= date)).sort(byDate).slice(-1)[0] || null;
const rxValeur = (db, lotIds, k, date) => { const A = (db.analyses || []).filter((a) => a && lotIds.includes(a.lotId) && (!date || a.date <= date) && a.valeurs && hasNum(a.valeurs[k])).sort(byDate); return A.length ? num(A[A.length - 1].valeurs[k]) : null; };
const rxParts = (m, nom) => Object.keys(m || {}).filter((k) => m[k] > 0.0005).sort((a, b) => m[b] - m[a]).map((k) => `${nom(k)} ${fmt(m[k] * 100, 0)} %`).join(', ');

/* ---------- produits œnologiques suivis en compte ---------- */
const RX_DETENTION = [['saccharose', 'Saccharose'], ['mout_concentre', 'Moût concentré'], ['mcr', 'Moût concentré rectifié'], ['acidifiant', 'Produit d’acidification'], ['desacidifiant', 'Produit de désacidification'], ['alcool', 'Alcool ou eau-de-vie de vin']];
function regExDetentionClasse(p) {
  if (!p || p.categorie === 'sec') return ''; const n = norm(p.nom || ''); if (/\bmcr\b|rectifie/.test(n)) return 'mcr'; if (/concentr/.test(n) && /mout/.test(n)) return 'mout_concentre'; if (mutageEstAlcool(p)) return 'alcool';
  const C = refComposesDe(p).map((c) => c.id); if (C.includes('desacidifiants')) return 'desacidifiant'; if (C.some((c) => /^acide-(tartrique|malique|lactique)$/.test(c))) return 'acidifiant'; if (C.includes('sucre')) return 'saccharose'; return '';
}
const arrivageBon = (a) => rxTexte(a && a.bon, RX_REF_MAX);
const fournisseurAdresse = (f) => rxTexte(f && f.adresse, RX_ADRESSE_MAX);
// comptes de détention d'une période : [{ produit, classe, unite, ouv, clo, lignes [{ m, entree, sortie, solde, tiers, adresse, doc, usage, manques, lien }] }]
function regExDetention(db, R, o) {
  const x = o || {}; const du = (x.P && x.P.du) || ''; const ok = x.ok || (() => true); const P = rxOps(db); const F = (id) => (db.fournisseurs || []).find((f) => f && f.id === id) || null;
  const docArr = new Set((db.docs || []).filter((d) => d && d.cible && d.cible.type === 'arrivage').map((d) => d.cible.id));
  return (db.produits || []).filter((p) => p && regExDetentionClasse(p)).map((p) => {
    const c = { produit: p, classe: regExDetentionClasse(p), unite: p.unite || '', ouv: 0, clo: 0, lignes: [] };
    intrantMouvements(db, R, { produitId: p.id }).forEach((m) => { c.clo = m.solde; if (du && m.date < du) { c.ouv = m.solde; return; } if (!ok(m.date)) return;
      const a = (db.arrivages || []).find((y) => y && y.id === m.arrivageId) || {}; const f = F(a.fournisseurId); const l = { m, entree: m.qty > 0 ? m.qty : null, sortie: m.qty < 0 ? -m.qty : null, solde: m.solde, tiers: '', adresse: '', doc: '', usage: '', manques: [], lien: null };
      if (m.type === 'arrivage') { l.tiers = f ? f.nom : ''; l.adresse = fournisseurAdresse(f); l.doc = arrivageBon(a) ? regDocRef(arrivageBon(a), 'Bon') : docArr.has(a.id) ? 'document joint' : ''; l.usage = 'Réception'; l.lien = { kind: 'arrivage', id: a.id }; if (!l.tiers) l.manques.push('fournisseur'); else if (!l.adresse) l.manques.push('adresse du fournisseur'); if (!l.doc) l.manques.push('document'); }
      else if (m.type === 'utilisation') { const op = P[m.opId]; l.usage = [op ? regOpNom(op) : m.libelle, m.detail].filter(Boolean).join(' · '); l.lien = { kind: 'op', id: m.opId }; }
      else { const g = (db.regulStocks || []).find((y) => y && y.id === m.id) || {}; const r = g.retour || {}; l.usage = [m.libelle, m.detail].filter(Boolean).join(' · '); if (g.motif === 'retour') { const fr = F(r.fournisseurId); l.tiers = fr ? fr.nom : ''; l.adresse = fournisseurAdresse(fr); l.doc = regDocRef(r.bon, 'Bon'); } l.lien = { kind: 'arrivage', id: m.arrivageId }; }
      c.lignes.push(l); });
    return c;
  }).filter((c) => c.lignes.length || Math.abs(c.ouv) > 1e-6);
}

/* ---------- registres ---------- */
const rxEstEnrichissement = (o) => !!o && o.type === 'intrant' && (o.sousType === 'enrichissement' || (!!o.enrichissement && typeof o.enrichissement === 'object'));
const rxEstAcidite = (o) => !!o && o.type === 'intrant' && (o.sousType === 'acidification' || o.sousType === 'desacidification');
const opRefDeclaration = (o) => rxTexte(o && o.refDeclaration, RX_REF_MAX);
const opEchantillonConserve = (o) => rxTexte(o && o.echantillonConserve, RX_TEXTE_MAX);
const RX_MANIP_TYPES = ['assemblage', 'tirage', 'degorgement', 'intrant', 'filtration', 'declassement', 'froid'];
// manipulations : { avant [{ lotId, cid, vol, nb, cpt }], apres [...] } d'une opération ; quantités mises en œuvre et obtenues
function regExManipulation(db, J, o) {
  const t = J.touches[o.id]; if (!t) return null;
  // 0.204.0-alpha.1 (audit L4-01) : mutage et enrichissement — le volume ajouté par leur jaugeage lié fait partie de la manipulation
  const tj = t.sur && o.recalageId && (o.type === 'intrant' || o.type === 'suivi') && J.touches[o.recalageId] ? J.touches[o.recalageId].sur : null;
  if (t.sur && o.type !== 'assemblage') { const s0 = t.sur; const s = tj && tj.lotId === s0.lotId && tj.cid === s0.cid ? { ...s0, avant: Math.min(s0.avant, tj.avant), apres: Math.max(s0.apres, tj.apres) } : s0; return { surPlace: true, avant: [{ lotId: s.lotId, cid: s.cid, vol: s.avant, nb: 0, cpt: s.cptAvant }], apres: [{ lotId: s.lotId, cid: s.cid, vol: s.apres, nb: 0, cpt: s.cptApres }] }; }
  const avant = []; const apres = []; t.ch.filter((x) => x.type !== 'r').forEach((x) => { const change = x.cptAvant && x.cptApres && x.cptAvant.cle !== x.cptApres.cle; const base = { lotId: x.lotId, cid: x.cid };
    if (change) { avant.push({ ...base, vol: x.avant, nb: x.nbAvant, cpt: x.cptAvant }); apres.push({ ...base, vol: x.apres, nb: x.nbApres, cpt: x.cptApres }); } else if (x.apres < x.avant) avant.push({ ...base, vol: x.avant - x.apres, nb: x.nbAvant - x.nbApres, cpt: x.cptAvant || x.cptApres }); else apres.push({ ...base, vol: x.apres - x.avant, nb: x.nbApres - x.nbAvant, cpt: x.cptApres }); });
  return avant.length || apres.length ? { avant, apres } : null;
}
const rxManipCategorie = (m) => !!m && m.avant.some((a) => a.cpt && m.apres.some((b) => b.cpt && b.lotId === a.lotId && b.cpt.cle !== a.cpt.cle));
const rxTexteTri = (L) => uniq(L.filter(Boolean)).join(' + ');
// composants d'une cuvée de vin mousseux : { datePrep, composants [{ lotId, volL }], prepUses }
function regExCuvee(db, R, o) {
  const pris = (id) => ((R.prises || {})[id] || []).map((y) => ({ lotId: y.lotId, volL: num(y.vol) })); const src = pris(o.id).length ? pris(o.id) : (o.sources || []).map((s) => ({ lotId: s.lotId || ((R.pinfo || {})[s.portionId] || {}).lotId, volL: num(s.volL) })); const S = {}; src.forEach((s) => { if (s && s.lotId) S[s.lotId] = (S[s.lotId] || 0) + num(s.volL); }); const ids = Object.keys(S);
  if (ids.length === 1) { const a = (db.ops || []).find((x) => x && x.type === 'assemblage' && x.lotId === ids[0]); if (a) { const p = pris(a.id).length ? pris(a.id) : (a.sources || []).map((s) => ({ lotId: ((R.pinfo || {})[s.portionId] || {}).lotId, volL: num(s.volL) })); const T = {}; p.forEach((s) => { if (s && s.lotId) T[s.lotId] = (T[s.lotId] || 0) + num(s.volL); }); 
    // 0.203.0-alpha.1 (audit L5-13) : seule la part tirée de l'assemblage compte (58,25 hL listés pour 49 hL tirés), vins et liqueurs de la mixtion
    const obtenu = sum(Object.keys(T), (id) => T[id]) + sum(a.prepUses || [], (u) => num(u && u.volL)) - sum(a.pertes || [], (x) => num(x && x.volL)); const part = obtenu > 0 ? Math.min(1, S[ids[0]] / obtenu) : 1;
    return { datePrep: a.date, opPrep: a.id, composants: Object.keys(T).map((id) => ({ lotId: id, volL: T[id] * part })), prepUses: [...(a.prepUses || []).map((u) => (u && part < 1 ? { ...u, volL: num(u.volL) * part } : u)), ...(o.prepUses || [])] }; } }
  return { datePrep: o.date, opPrep: o.id, composants: ids.map((id) => ({ lotId: id, volL: S[id] })), prepUses: o.prepUses || [] };
}
const rxPrepsTexte = (R, U, types) => (U || []).filter((u) => u && num(u.volL) > 0 && (!types || types.includes(((R.preps || {})[u.prepId] || {}).ptype))).map((u) => `${regPrep(R, u.prepId) || '?'} ${fmtL(u.volL)}`).join(' ; ');
// règle des 85 % d'un coupage : { millesime, partMillesime, cepage, partCepage, texte }
function regExRegle85(db, R, lotId) {
  const l = R.lots[lotId] || {}; const c = composition(db, R, lotId) || {}; const m = String(l.millesime == null ? '' : l.millesime).trim(); const nv = !m || millesimeAffiche(m) === 'non millésimé'; const pm = nv ? null : num((c.millesimes || {})[m]); const C = c.cepages || {}; const cep = Object.keys(C).sort((a, b) => C[b] - C[a])[0] || ''; const pc = cep && cep !== '?' ? C[cep] : null; const ok = (p) => p >= RX_PART_MENTION - 1e-6;
  return { millesime: nv ? '' : m, partMillesime: pm, cepage: cep && cep !== '?' ? cep : '', partCepage: pc, alerte: pm !== null && !ok(pm), texte: [pm === null ? '' : `millésime : ${ok(pm) ? '85 % ou plus' : 'moins de 85 %'}`, pc === null ? '' : `cépage : ${ok(pc) ? '85 % ou plus' : 'moins de 85 %'}`].filter(Boolean).join(' ; ') };
}
function regExiges(db, R, ok, opts) {
  const x = opts || {}; const want = x.want || (() => true); const regs = []; const P = rxOps(db); const O = (f) => (db.ops || []).filter((o) => o && ok(o.date) && f(o)).sort(byDate); const h = (o) => opHeureTexte(o); const qui = (o) => operateursNoms(db, o.operateurs); const code = (id) => regLot(db, R, id); const lien = (o) => ({ kind: 'op', id: o.id });
  const ajouter = (id, def, f) => regs.push(rxRegistre({ id, ...def }, want(id) ? f() : []));
  // entrées et sorties par produit et par site
  { const K = want('comptes_produits') ? regExComptes(db, R, { P: x.P, ok }) : []; const L = [];
    K.forEach((c) => { const kg = c.unite === 'kg'; const v3 = (e, s, z) => (kg ? ['', '', '', '', '', e, s, z] : null); const n2 = (v) => (v ? r2(v) : '');
      const quant = (e, s, z, nb, znb) => v3(e, s, z) || [e, s, z, c.flacons ? nb : '', c.flacons ? znb : '', '', '', ''];
      L.push({ cells: [c.nom, c.site, (x.P && x.P.du) || '', '', '', 'Stock d’ouverture', '', '', '', ...quant('', '', r2(c.ouv.vol), '', Math.round(c.ouv.nb)), '', '', ''], manques: c.sansApp ? ['appellation'] : [] });
      c.lignes.forEach((l) => L.push({ cells: [c.nom, c.site, l.date, h(P[l.opId]), l.n, l.nature, l.detail, l.lot, l.designation, ...quant(l.vol > 0 ? n2(l.vol) : '', l.vol < 0 ? n2(-l.vol) : '', r2(l.solde), l.nb || '', l.soldeNb), l.tiers, l.doc, l.cuve], lien: l.lien, manques: l.manques, date: l.date }));
      L.push({ cells: [c.nom, c.site, (x.P && x.P.au) || '', '', '', 'Stock de clôture', '', '', '', ...quant(n2(c.entree), n2(c.sortie), r2(c.clo.vol), '', Math.round(c.clo.nb)), '', '', ''], ...(c.oublies.length ? { lien: { kind: 'op', id: c.oublies[0].op.id }, manques: ['raisins jamais pressés'] } : {}) }); });
    regs.push({ ...rxRegistre({ id: 'comptes_produits', title: 'Entrées et sorties par produit', court: 'Comptes par produit', vue: 'RegistreCompte', desc: 'Un compte par produit et par site : stock d’ouverture, mouvements, solde après chaque ligne, stock de clôture.', aide: 'Un compte réunit une nature (raisins, moûts, vins en cuve, flacons…), une couleur et une appellation. Chaque ligne porte son lot, son document, sa provenance ou son destinataire et sa cuve ; un clic ouvre l’opération.',
      headers: ['Compte', 'Site', 'Date', 'Heure', 'N°', 'Nature', 'Détail', 'Lot', 'Désignation', 'Entrée (L)', 'Sortie (L)', 'Solde (L)', 'Flacons', 'Solde en flacons', 'Raisin entré (kg)', 'Raisin sorti (kg)', 'Solde du raisin (kg)', 'Provenance ou destinataire', 'Document (nature et n°)', 'Cuve'] }, L), comptes: K }); }
  // manipulations : désignation, cuves et quantités avant et après
  ajouter('manipulations', { title: 'Manipulations', court: 'Manipulations', desc: 'Coupages, ajouts de produits, filtrations, froid, tirages, dégorgements, déclassements et moûts devenus vins : cuves, désignations et quantités avant et après.', aide: 'Les cuves portent leur capacité. « Moût devenu vin » vient des changements de stade.',
    headers: ['Date', 'Heure', 'N°', 'Manipulation', 'Lots avant', 'Désignation avant', 'Cuves avant', 'Volume avant (L)', 'Produits ajoutés', 'Lots après', 'Désignation après', 'Cuves après', 'Volume après (L)', 'Flacons obtenus', 'Opérateur(s)', 'Observations'] }, () => {
    const J = regExJournal(db, R); const RD = getR(db); const des = (L) => rxTexteTri(L.map((a) => (a.cpt ? `${rxNature(a.cpt.nature)} · ${rxDesignation(db, RD, a.lotId)}` : '')));
    return O((o) => RX_MANIP_TYPES.includes(o.type) || o.type === 'etape').map((o) => { const m = regExManipulation(db, J, o); if (!m) return null; if (!RX_MANIP_TYPES.includes(o.type) && !rxManipCategorie(m)) return null;
      const deg = o.type === 'degorgement' ? regDegorgement(db, o) : null; const mise = estMise(o); const fl = deg ? deg.nbF : o.type === 'tirage' ? num(o.nbBouteilles) : ''; const f = opFiniId(o) ? finiDe(db, opFiniId(o)) : null;
      const devenu = rxManipCategorie(m) && m.apres.some((a) => a.cpt.nature === 'vin') && m.avant.some((a) => a.cpt && a.cpt.nature === 'mout'); const av = m.avant.filter((a) => a.vol > 0.005); const ap = m.apres.filter((a) => a.vol > 0.005);
      const volAp = deg ? deg.volF : mise ? tirageVolFormats(tirageFormatsDe(o)) : sum(ap, (a) => a.vol);
      const per = o.mutage ? opValeursPerimees(db, R, o) : [];
      return { lien: lien(o), date: o.date, ...(per.length ? { manques: ['valeurs à recalculer'] } : {}), cells: [o.date, h(o), rxNumero(db, { opId: o.id }), o.type === 'etape' && devenu ? 'Moût devenu vin' : regOpNom(o), rxTexteTri(av.map((a) => code(a.lotId))), des(av), rxTexteTri(av.map((a) => rxCuve(db, a.cid))), av.length ? r2(sum(av, (a) => a.vol)) : '', rxProduits(db, R, o), f ? f.code : rxTexteTri(ap.map((a) => code(a.lotId))), f ? [f.designation, rxDesignation(db, RD, f.sourceLotId)].filter(Boolean).join(' · ') : des(ap), rxTexteTri(ap.map((a) => rxCuve(db, a.cid))), volAp ? r2(volAp) : '', fl || '', qui(o), o.notes || ''] }; }).filter(Boolean); });
  // enrichissements (mêmes colonnes qu'avant, puis l'heure et la référence de la déclaration)
  ajouter('enrichissement', { title: 'Registre d’enrichissement', court: 'Enrichissement', desc: 'Enrichissements (saccharose, liqueur de chaptalisation, MCR) : lot, volume traité, titre avant et titre visé, méthode, produits, liqueur versée, volume final, heure et référence de la déclaration.', aide: 'L’heure et la référence de la déclaration se saisissent dans l’opération « Enrichissement ».',
    headers: ['Date', 'Campagne', 'Lot', 'Contenant', 'Volume traité (L)', 'TAP avant (% vol)', 'TAV visé (% vol)', 'Augmentation (% vol)', 'Méthode', 'Titre ou sucres (g/L)', 'Produit(s) et quantités', 'Liqueur versée', 'Volume final estimé (L)', 'Opérateur(s)', 'Observations', 'Heure', 'Référence de la déclaration'] }, () => O((o) => rxEstEnrichissement(o) || !!(R.enrichis || {})[o.id]).map((o) => {
    const e = o.enrichissement || {}; const A = (R.apps || []).filter((a) => a.opId === o.id); const a0 = A[0] || {}; const pi = (R.pinfo || {})[o.portionId] || {}; const lotId = a0.lotId || pi.lotId; const cid = a0.contenantId || pi.contenantId;
    const tap = hasNum(e.tap) && num(e.tap) > 0 ? r2(num(e.tap)) : ''; const tav = hasNum(e.tav) && num(e.tav) > 0 ? r2(num(e.tav)) : ''; const vT = a0.vol || (hasNum(e.volL) ? num(e.volL) : 0); const vf = enrichVolFinal(db, o, vT, R); const ti = num(e.teneur) > 0 && e.methode === 'mcr' ? num(e.teneur) : num(e.titre) > 0 ? num(e.titre) : ''; const ref = opRefDeclaration(o); const M = [];
    const per = opValeursPerimees(db, R, o); if (per.length) M.push('valeurs à recalculer'); // 0.204.0-alpha.1 (audit L4-04)
    if (!h(o)) M.push('heure'); if (tap === '') M.push('titre avant'); if (tav === '') M.push('titre visé'); if (!ref) M.push('référence de la déclaration');
    return { lien: lien(o), date: o.date, manques: M, cells: [o.date, (campOf(db, o.date) || {}).nom || '—', lotId ? code(lotId) : '', cid ? contName(db, cid) : '', vT ? r2(vT) : '', tap, tav, tap !== '' && tav !== '' ? r2(tav - tap) : '', enrichMethodeTexte(e, A, db), ti === '' ? '' : r2(ti), A.map((a) => `${prodOf(db, a.produitId).nom} ${fmt(a.qty, 2)} ${a.unite}${a.numLot ? ` (lot ${a.numLot})` : ''}`).join(' ; '), (o.prepUses || []).filter((u) => u && u.prepId).map((u) => `${regPrep(R, u.prepId) || '?'} ${fmtL(u.volL)}`).join(' ; '), vf ? r2(vf) : '', qui(o), [o.notes || '', enrSansVolume(db, o) ? 'Volume du sucre ou du MCR non compté au stock (saisie antérieure à la règle).' : ''].filter(Boolean).join(' · '), h(o), ref] }; }));
  if (O(rxEstAcidite).length) ajouter('acidite', { title: 'Acidification et désacidification', court: 'Acidité', desc: 'Lot, cuve, volume traité, produit et quantité, acidité et pH avant et après, heure et référence de la déclaration.', aide: 'Les acidités et le pH viennent des analyses du lot : la dernière avant l’opération, la première après.',
    headers: ['Date', 'Heure', 'Pratique', 'Lot', 'Désignation', 'Cuve', 'Volume traité (L)', 'Produit(s) et quantités', 'Acidité totale avant', 'Acidité totale après', 'pH avant', 'pH après', 'Référence de la déclaration', 'Opérateur(s)', 'Observations'] }, () => O(rxEstAcidite).map((o) => {
    const pi = (R.pinfo || {})[o.portionId] || {}; const a0 = (R.apps || []).find((a) => a.opId === o.id) || {}; const lotId = pi.lotId || a0.lotId; const apres = (k) => { const A = (db.analyses || []).filter((a) => a && a.lotId === lotId && a.date > o.date && a.valeurs && hasNum(a.valeurs[k])).sort(byDate); return A.length ? num(A[0].valeurs[k]) : ''; }; const avant = (k) => { const v = rxValeur(db, [lotId], k, o.date); return v === null ? '' : v; }; const ref = opRefDeclaration(o); const M = []; if (!h(o)) M.push('heure'); if (!ref) M.push('référence de la déclaration');
    return { lien: lien(o), date: o.date, manques: M, cells: [o.date, h(o), regOpNom(o), code(lotId), rxDesignation(db, R, lotId), pi.contenantId ? contName(db, pi.contenantId) : '', a0.vol ? r2(a0.vol) : '', rxProduits(db, R, o), avant('at'), apres('at'), avant('ph'), apres('ph'), ref, qui(o), o.notes || ''] }; }));
  // détention des produits suivis en compte
  { const K = want('detention') ? regExDetention(db, R, { P: x.P, ok }) : []; const L = []; const cl = (c) => (RX_DETENTION.find((y) => y[0] === c.classe) || [])[1] || '';
    K.forEach((c) => { const t = [cl(c), c.produit.nom]; L.push({ cells: [...t, (x.P && x.P.du) || '', '', 'Stock d’ouverture', '', '', r2(c.ouv), c.unite, '', '', '', ''] }); c.lignes.forEach((l) => L.push({ cells: [...t, l.m.date, l.m.type === 'utilisation' ? h(P[l.m.opId]) : '', l.usage, l.entree === null ? '' : r2(l.entree), l.sortie === null ? '' : r2(l.sortie), r2(l.solde), c.unite, l.m.numLot || '', l.tiers, l.adresse, l.doc], lien: l.lien, manques: l.manques, date: l.m.date })); });
    regs.push({ ...rxRegistre({ id: 'detention', title: 'Détention de produits œnologiques', court: 'Produits détenus', vue: 'RegistreCompte', desc: 'Saccharose, moût concentré, MCR, produits d’acidification et de désacidification, alcool : entrées, utilisations et solde après chaque ligne.', aide: 'Les produits sont reconnus d’après leur nom et leur composition. Le n° de bon se saisit avec l’arrivage, l’adresse dans la fiche du fournisseur.',
      headers: ['Catégorie', 'Produit', 'Date', 'Heure', 'Nature ou usage', 'Entrée', 'Sortie', 'Solde', 'Unité', 'N° de lot', 'Fournisseur ou destinataire', 'Adresse', 'Document (nature et n°)'] }, L), detentions: K }); }
  // cuvées de vins mousseux : composants, titres, liqueurs
  if (O((o) => o.type === 'tirage' && (!estMise(o) || estMiseIsobaro(o))).length) ajouter('cuvees_mousseux', { title: 'Cuvées de vins mousseux', court: 'Cuvées', desc: 'Préparation et tirage de chaque cuvée : composants avec leur volume et leurs titres alcoométriques, liqueurs de tirage et d’expédition, flacons par mention de sucre.', aide: 'Une ligne par composant. Les titres viennent de la dernière analyse du composant avant la préparation ; le titre en puissance est déduit des sucres.',
    headers: ['Date de préparation', 'Date de tirage', 'Lot de tirage', 'Désignation', 'Volume tiré (L)', 'Flacons', 'Composant', 'Désignation du composant', 'Volume du composant (L)', 'Titre acquis (% vol)', 'Titre en puissance (% vol)', 'Liqueur de tirage et levain', 'Liqueur d’expédition', 'Flacons par mention de sucre'] }, () => O((o) => o.type === 'tirage' && (!estMise(o) || estMiseIsobaro(o))).flatMap((o) => {
    const c = regExCuvee(db, R, o); const F = (db.lotsFinis || []).filter((f) => f && f.sourceLotId === o.lotId); const degs = (db.ops || []).filter((y) => y && y.type === 'degorgement' && y.sourceLotId === o.lotId); const men = {}; F.forEach((f) => { const d = hasNum(f.dosageGL) ? effDosageMention(f.dosageGL) : null; const k = d ? d.label : 'dosage à compléter'; men[k] = (men[k] || 0) + num(f.nb); });
    const sucTap = num(chaptalReglages(db).sucresTap) || 16.83; const exp = {}; degs.forEach((y) => (y.prepUses || []).forEach((u) => { if (u && u.prepId) exp[u.prepId] = (exp[u.prepId] || 0) + num(u.volL); })); const LE = Object.keys(exp).map((k) => ({ prepId: k, volL: exp[k] }));
    const tete = [c.datePrep, o.date, code(o.lotId), (lotById(db, o.lotId) || {}).designation || '', r2(tirageVolFormats(tirageFormatsDe(o))), num(o.nbBouteilles)]; const fin = [tirageParPrestataire(o) ? tiragePrestaTexte(db, o) : rxPrepsTexte(R, c.prepUses), rxPrepsTexte(R, LE), Object.keys(men).map((k) => `${k} : ${fmt(men[k])}`).join(' ; ')];
    return (c.composants.length ? c.composants : [{ lotId: '', volL: 0 }]).map((k) => { const tav = k.lotId ? rxValeur(db, [k.lotId], 'tav', c.datePrep) : null; const su = k.lotId ? rxValeur(db, [k.lotId], 'sucres', c.datePrep) : null; const M = []; if (tav === null) M.push('titre acquis'); if (su === null) M.push('titre en puissance'); if (F.some((f) => !hasNum(f.dosageGL))) M.push('dosage');
      return { lien: lien(o), date: o.date, manques: M, cells: [...tete, k.lotId ? code(k.lotId) : '', k.lotId ? rxDesignation(db, R, k.lotId) : '', k.volL ? r2(k.volL) : '', tav === null ? '' : tav, su === null ? '' : r2(su / sucTap), ...fin] }; }); }));
  // conditionnement : une ligne par format
  ajouter('conditionnement', { title: 'Conditionnement', court: 'Conditionnement', desc: 'Tirages et mises en flacons : cuves, lot, contenance, nombre, volume, conditionneur à façon, analyse rattachée et échantillon conservé.', aide: 'Le conditionneur à façon est le prestataire du chantier de tirage ou de mise. L’échantillon conservé se saisit dans le tirage ou la mise ; il est facultatif.',
    headers: ['Date', 'Heure', 'Nature', 'N° de lot', 'Désignation', 'Cuves', 'Volume pris en cuve (L)', 'Contenance', 'Flacons', 'Volume conditionné (L)', 'Conditionneur à façon', 'Adresse du conditionneur', 'Analyse rattachée', 'Échantillon conservé', 'Opérateur(s)'] }, () => O((o) => o.type === 'tirage').flatMap((o) => {
    const mise = estMise(o); const ch = o.chantierId ? (mise ? chantierMise(db, o.chantierId) : chantierTirage(db, o.chantierId)) : null; const pr = ch && ch.realisation === 'prestataire' ? (db.fournisseurs || []).find((f) => f && f.id === ch.prestataireId) || { nom: '' } : null; const srcLots = uniq((o.sources || []).map((s) => (s && s.lotId) || ((R.pinfo || {})[s && s.portionId] || {}).lotId).filter(Boolean)); const an = rxAnalyseDe(db, [o.lotId, ...srcLots]); const M = [];
    if (pr && !pr.nom) M.push('conditionneur'); if (pr && pr.nom && !fournisseurAdresse(pr)) M.push('adresse du conditionneur'); if (!an) M.push('analyse');
    const anT = an ? [fmtDate(an.date), an.dossierLabo || an.numeroLabo || '', ['tav', 'so2t', 'av'].filter((k) => hasNum((an.valeurs || {})[k])).map((k) => { const p = (db.analysesParams || []).find((y) => y.id === k) || {}; return `${p.nom || k} ${fmt(an.valeurs[k], p.dec == null ? 2 : p.dec)}${p.unite ? ` ${p.unite}` : ''}`; }).join(', ')].filter(Boolean).join(' · ') : '';
    const cuves = uniq((o.sources || []).map((s) => ((R.pinfo || {})[s && s.portionId] || {}).contenantId).filter(Boolean)).map((cid) => contName(db, cid)).join(' + ');
    return tirageFormatsDe(o).filter((f) => num(f.nb) > 0).map((f, i) => ({ lien: lien(o), date: o.date, manques: i ? [] : M, cells: [o.date, h(o), mise ? 'Mise en flacons' : 'Tirage', code(o.lotId), [(lotById(db, o.lotId) || {}).designation || '', rxDesignation(db, R, o.lotId)].filter(Boolean).join(' · '), cuves, i ? '' : r2(sum(o.sources || [], (s) => num(s && s.volL))), `${fmt(num(f.L) * 100, num(f.L) * 100 % 1 ? 1 : 0)} cL`, num(f.nb), r2(num(f.nb) * num(f.L)), pr ? pr.nom : '', pr ? fournisseurAdresse(pr) : '', anT, opEchantillonConserve(o), qui(o)] })); }));
  // coupages : cuves et désignations d'origine, parts et règle des 85 %
  ajouter('coupages', { title: 'Coupages et assemblages', court: 'Coupages', desc: 'Cuve finale, volume, lots, cuves et désignations d’origine, parts de millésime et de cépage comparées à 85 %.', aide: 'Le millésime ou le cépage d’un coupage se mentionne en général à partir de 85 % : règle à vérifier dans le cahier des charges de votre appellation, qui peut demander plus.',
    headers: ['Date', 'Heure', 'Lot obtenu', 'Désignation', 'Cuve finale', 'Volume (L)', 'Lots et volumes d’origine', 'Désignations d’origine', 'Cuves d’origine', 'Millésimes', 'Cépages', 'Millésime du lot', 'Part du millésime (%)', 'Cépage principal', 'Part du cépage (%)', 'Comparaison à 85 %', 'Opérateur(s)'] }, () => O((o) => o.type === 'assemblage' && !['ecoulage', 'pressurage_marcs'].includes(o.sousType)).map((o) => {
    const S = (o.sources || []).map((s) => { const p = (R.pinfo || {})[s && s.portionId] || {}; return { lotId: p.lotId || (s && s.lotId) || '', cid: p.contenantId || '', volL: num(s && s.volL) }; }).filter((s) => s.lotId && s.volL > 0); if (uniq(S.map((s) => s.lotId)).length < 2) return null;
    const g = regExRegle85(db, R, o.lotId); const c = composition(db, R, o.lotId) || {}; const M = []; if (num((c.cepages || {})['?']) > 0.0005 || !Object.keys(c.cepages || {}).length) M.push('cépages'); const cid = o.destId || o.contenantId || '';
    return { lien: lien(o), date: o.date, manques: M, alerte: g.alerte, cells: [o.date, h(o), code(o.lotId), rxDesignation(db, R, o.lotId), cid ? contName(db, cid) : '', r2(sum(S, (s) => s.volL)), S.map((s) => `${code(s.lotId)} ${fmtL(s.volL)}`).join(' ; '), uniq(S.map((s) => rxDesignation(db, R, s.lotId))).join(' + '), uniq(S.map((s) => (s.cid ? contName(db, s.cid) : '')).filter(Boolean)).join(' + '), rxParts(c.millesimes, (k) => (k === '?' ? 'à compléter' : millesimeAffiche(k))), rxParts(c.cepages, (k) => (k === '?' ? 'à compléter' : lbl(db, 'cepages', k))), g.millesime ? millesimeAffiche(g.millesime) : 'non millésimé', g.partMillesime === null ? '' : r2(g.partMillesime * 100), g.cepage ? lbl(db, 'cepages', g.cepage) : '', g.partCepage === null ? '' : r2(g.partCepage * 100), g.texte, qui(o)] }; }).filter(Boolean));
  // sous-produits : lies et bourbes gardées, envoyées, avec leur alcool
  ajouter('sous_produits', { title: 'Sous-produits', court: 'Sous-produits', desc: 'Lies, bourbes, rebêches et marcs de raisin : ce qui est gardé en cuve, ce qui part, ce qui est compté en pertes, destinataire, document et alcool contenu, avec le solde en cave.', aide: 'L’alcool est calculé d’après le titre saisi dans la prestation vinique. Chaque pressurage a sa ligne de marcs de raisin : quantité et destination se notent au pressurage ; une quantité non pesée est dite « estimation » (kilos chargés moins le poids des moûts). Des bourbes ou des lies comptées en pertes attendent leur destination : elle se choisit dans l’opération. Ce qui part sans passer par une cuve à lies est écrit en entrée et en sortie.',
    headers: ['Date', 'Nature', 'Lot', 'Cuve', 'Entrée (L)', 'Sortie (L)', 'Solde en cave (L)', 'Destinataire', 'Document (nature et n°)', 'Valorisation', 'Titre (% vol)', 'Alcool pur (hL)', 'Marcs (kg)', 'Observations'] }, () => {
    const du = (x.P && x.P.du) || ''; let solde = 0; const L = []; const vus = {}; const bon = (o) => { const k = distBonCle(o); if (vus[k] === undefined) vus[k] = distBon(db, R, k); return vus[k]; }; const voie = (o) => { const c = (Array.isArray(o.champs) ? o.champs : []).find((y) => y && y.id === 'odestination'); return c ? champValeurTexte(c) : o.sousType === 'vinaigrerie' ? 'Vinaigrerie' : 'Distillerie'; };
    regExJournal(db, R).lignes.filter((l) => l.compte.nature === 'lies').forEach((l) => { solde += l.vol; if (du && l.date < du) return; if (!ok(l.date)) return; const o = P[l.opId] || {}; const env = distEstEnvoi(o); const b = env ? bon(o) : null; const y = b ? b.lignes.find((z) => z.opId === o.id) : null; const M = rxManquesMouv(db, P, l); if (env && (!y || y.tav === null)) M.push('titre alcoométrique');
      L.push({ lien: rxLien(l), date: l.date, seq: l.seq, manques: M, cells: [l.date, y ? y.nature : l.nature, l.lot, l.cuve, l.vol > 0 ? r2(l.vol) : '', l.vol < 0 ? r2(-l.vol) : '', r2(solde), l.tiers, l.doc, env ? voie(o) : '', y && y.tav !== null ? y.tav : '', y && y.apHL !== null ? y.apHL : '', '', o.notes || ''] }); });
    distDirects(db, R, (o) => ok(o.date)).forEach((d) => d.lots.forEach((s) => { const e = d.d.envoiDist || {}; const M = []; if (!e.destinataire) M.push('destinataire'); if (!e.ref && !e.document) M.push('document'); if (!hasNum(e.tav)) M.push('titre alcoométrique'); const t = hasNum(e.tav) ? num(e.tav) : null; L.push({ lien: lien(d.op), date: d.op.date, seq: num(d.op.seq), manques: M, cells: [d.op.date, d.d.typeId === 'bourbes' ? 'Bourbes' : 'Lies', code(s.lotId), '', r2(num(s.volL)), r2(num(s.volL)), '', e.destinataire || '', regDocRef(e.ref, e.document), 'Distillerie', t === null ? '' : t, t === null ? '' : Math.round(num(s.volL) * t) / 10000, '', 'Envoi direct, sans passer en cuve'] }); }));
    // 0.199.0-alpha.1 : marcs de raisin notés au pressurage
    marcsLignes(db, ok).forEach(({ op, m }) => { const M = []; if (m.kg === null) M.push('quantité'); if (!m.dest) M.push('destination'); if (m.dest === 'distillerie' && !m.destinataire) M.push('destinataire'); if (m.dest === 'distillerie' && !m.ref && !m.document) M.push('document'); const l = lotById(db, op.type === 'pressurage' ? op.parentLotId : op.lotId);
      L.push({ lien: lien(op), date: op.date, seq: num(op.seq), manques: M, cells: [op.date, 'Marcs de raisin', (l && l.code) || (op.parentSpec || {}).code || '', '', '', '', '', m.destinataire || '', regDocRef(m.ref, m.document), marcsDestNom(m.dest), '', '', m.kg === null ? '' : m.kg, [m.estime ? 'estimation (kilos chargés moins le poids des moûts)' : '', m.note || ''].filter(Boolean).join(' · ')] }); });
    // ce qui part sans passer par une cuve à lies : écrit en entrée et en sortie, pour que entrées − sorties = solde en cave
    // 0.204.0-alpha.1 (audit L5-10) : marcs jamais notés, rebêches et vins envoyés aux prestations viniques, bourbes et lies comptées en pertes
    const notes = new Set(marcsLignes(db, ok).map((y) => y.op.id));
    O((o) => !notes.has(o.id) && ((o.type === 'pressurage' && o.sousType !== 'encuvage' && !(o.marc || {}).enCours && sum(o.charges || [], (c) => num(c && c.kg)) > 0) || estPresseMarcs(o))).forEach((o) => { const e = marcsEstimation(o); const l = lotById(db, o.type === 'pressurage' ? o.parentLotId : o.lotId);
      L.push({ lien: lien(o), date: o.date, seq: num(o.seq), manques: ['quantité', 'destination'], cells: [o.date, 'Marcs de raisin', (l && l.code) || (o.parentSpec || {}).code || '', '', '', '', '', '', '', '', '', '', '', e ? `à noter au pressurage (estimation : ${fmt(e)} kg)` : 'à noter au pressurage'] }); });
    O(distEstEnvoi).forEach((o) => { const pi = (R.pinfo || {})[o.portionId] || {}; if (!pi.lotId || lotEstLies((R.lots || {})[pi.lotId] || lotById(db, pi.lotId))) return; const b = bon(o); const y = b ? b.lignes.find((z) => z.opId === o.id) : null; const tiers = regTiersOp(db, o); const doc = regDocument(db, { op: o, ref: regRef(o) }); const M = []; if (!tiers) M.push('destinataire'); if (!doc) M.push('document'); if (!y || y.tav === null) M.push('titre alcoométrique');
      L.push({ lien: lien(o), date: o.date, seq: num(o.seq), manques: M, cells: [o.date, regEstRebeche(db, R, pi.lotId) ? 'Rebêches' : 'Vin envoyé aux prestations viniques', code(pi.lotId), pi.contenantId ? contName(db, pi.contenantId) : '', r2(num(o.volL)), r2(num(o.volL)), '', tiers, doc, voie(o), y && y.tav !== null ? y.tav : '', y && y.apHL !== null ? y.apHL : '', '', o.notes || ''] }); });
    (R.flows || []).filter((f) => f.kind === 'perte' && !f.recup && ['bourbes', 'lies'].includes(f.typeId) && ok(f.date) && P[f.opId]).forEach((f) => { const o = P[f.opId]; L.push({ lien: lien(o), date: f.date, seq: num(o.seq), manques: ['destination'], cells: [f.date, f.typeId === 'bourbes' ? 'Bourbes' : 'Lies', code(f.lotId), regConts(db, regContenants(o, R, f.lotId, false)).cuve, r2(-f.L), r2(-f.L), '', '', '', '', '', '', '', 'comptées en pertes'] }); });
    // bourbes notées au carnet : les mêmes que celles d'un débourbage de ses moûts, jamais comptées deux fois
    const debourbes = new Set((R.flows || []).filter((f) => f.kind === 'perte' && f.typeId === 'bourbes').flatMap((f) => [f.lotId, ...(((R.lots || {})[f.lotId] || {}).parentIds || [])]));
    O((o) => o.type === 'pressurage' && o.sousType !== 'encuvage' && num((o.marc || {}).bourbesL) > 0 && !liesDepots(o).length && !(o.fractions || []).some((f) => f && debourbes.has(f.lotId))).forEach((o) => { const l = lotById(db, o.parentLotId); L.push({ lien: lien(o), date: o.date, seq: num(o.seq), manques: ['destination'], cells: [o.date, 'Bourbes', (l && l.code) || (o.parentSpec || {}).code || '', '', r2(num(o.marc.bourbesL)), r2(num(o.marc.bourbesL)), '', '', '', '', '', '', '', 'notées au carnet de pressoir'] }); });
    return L.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : num(a.seq) - num(b.seq))); });
  // 0.204.0-alpha.1 (audit L5-35) : volume complémentaire individuel des déclarations de récolte, seulement s'il y en a
  { const D = uniq(drDecls(db).map((d) => num(d.campagne))).map((a) => drDeclCampagne(db, a)).filter((d) => d && (Object.values(d.valeurs || {}).some((v) => num(v && v.T) > 0) || (((d.instantane || {}).colonnes) || []).some((c) => num(((c || {}).v || {}).T) > 0)));
    if (D.length) ajouter('vci', { title: 'Volume complémentaire individuel (VCI)', court: 'VCI', desc: 'VCI constitué à chaque récolte, d’après la ligne T de vos déclarations de récolte.', aide: 'Le VCI se saisit dans la déclaration de récolte. Son emploi, son remplacement et sa destruction ne sont pas suivis ici : à tenir avec votre organisme de gestion.',
      headers: ['Récolte', 'Date', 'Déclaration', 'Statut', 'Produit', 'Code du produit', 'Superficie (ares)', 'Volume revendicable (L)', 'VCI constitué (L)', 'Dépassement ou lies (L)', 'Référence du dépôt'] }, () => D.filter((d) => ok(d.deposeLe || d.date)).flatMap((d) => drColonnes(db, R, d).filter((c) => num((c.v || {}).T) > 0).map((c) => ({ date: d.deposeLe || d.date, lien: null, manques: [], cells: [String(d.campagne), d.deposeLe || d.date, d.numero || '', d.statut === 'deposee' ? 'déposée' : 'brouillon', c.libelle || '', c.code || '', c.ares || '', num(c.v.P), num(c.v.T), num(c.v.Q), d.reference || ''] })))); }
  return regs;
}
// place les registres dans la liste de buildRegisters (même identifiant : remplacé, à sa place) ; « Entrées et sorties » reçoit ses liens
function regExigesAjouter(regs, db, R, ok, opts) {
  const o = opts || {}; const want = o.want || (() => true);
  regExiges(db, R, ok, o).forEach((r) => { const i = regs.findIndex((y) => y.id === r.id); if (i >= 0) regs[i] = r; else regs.push(r); });
  // registres déjà là : liens de chaque ligne vers son opération
  // (mêmes filtres et même ordre que leurs lignes ; nombre différent : pas de liens plutôt que de faux liens)
  const by = (a, b) => (a < b ? -1 : a > b ? 1 : 0); const relier = (id, f) => { const r = regs.find((y) => y.id === id); if (!r || r.liens || !want(id)) return; const L = f(); if (L.length !== r.rows.length) return; r.liens = L.map((l) => l.lien); r.derniere = L.reduce((m, l) => (l.date && l.date > m ? l.date : m), ''); };
  relier('entrees_sorties', () => regMouvements(db, R, ok).map((m) => ({ lien: rxLien(m), date: m.date })));
  relier('sorties', () => regSorties(db, R, ok).map((y) => { const p = String(y.id).split(':'); return { lien: p[0] === 'exp' ? { kind: 'hab', id: p[1] } : { kind: 'op', id: p[1] }, date: y.date }; }));
  relier('operations', () => (db.ops || []).filter((y) => ok(y.date)).sort(byDate).map((y) => ({ lien: { kind: 'op', id: y.id }, date: y.date })));
  relier('intrants', () => (R.apps || []).filter((a) => a.produitId && ok(a.date)).sort((a, b) => by(a.date, b.date)).map((a) => ({ lien: { kind: 'op', id: a.opId }, date: a.date })));
  return regs;
}

/* ---------- champs facultatifs d'une opération ---------- */
const rxChampsForm = (type, o) => (type === 'intrant' ? { refDeclaration: opRefDeclaration(o) } : type === 'tirage' ? { echantillonConserve: opEchantillonConserve(o) } : {});
// valeurs écrites dans l'opération : rien pour un champ vide jamais rempli ; vidé : '' (sinon l'ancienne valeur serait gardée)
function rxChampsSpec(type, f, old) {
  const k = type === 'intrant' ? 'refDeclaration' : type === 'tirage' ? 'echantillonConserve' : ''; if (!k || !f || f[k] === undefined) return {};
  const v = rxTexte(f[k], k === 'refDeclaration' ? RX_REF_MAX : RX_TEXTE_MAX); return v || (old && old[k] !== undefined) ? { [k]: v } : {};
}

/* ---------- tables à imprimer : un tableau par compte ---------- */
function regExTables(r) {
  const seul = [{ id: r.id, titres: r.headers, lignes: r.rows, totaux: regTotaux(r.id, r.headers, r.rows) }]; const cles = r.id === 'comptes_produits' ? ['Compte', 'Site'] : r.id === 'detention' ? ['Catégorie', 'Produit'] : null; if (!cles) return seul;
  const ix = cles.map((h) => r.headers.indexOf(h)); if (ix.some((i) => i < 0)) return seul; const G = []; const parCle = {}; const reste = r.headers.map((h, i) => i).filter((i) => !ix.includes(i));
  r.rows.forEach((row) => { const t = ix.map((i) => row[i]).filter(Boolean).join(' — '); if (!parCle[t]) { parCle[t] = { id: r.id, titre: t, titres: reste.map((i) => r.headers[i]), lignes: [], totaux: [] }; G.push(parCle[t]); } parCle[t].lignes.push(reste.map((i) => row[i])); });
  return G.length ? G : seul;
}
/* où se saisit ce qui manque : 'op' (l'opération), 'arrivage', 'fournisseur', 'conditionneur', 'analyses', 'vignoble' */
const RX_MANQUES_OU = { 'adresse du fournisseur': 'fournisseur', fournisseur: 'arrivage', 'adresse du conditionneur': 'conditionneur', conditionneur: 'op', 'valeurs à recalculer': 'op', analyse: 'analyses', 'titre acquis': 'analyses', 'titre en puissance': 'analyses', appellation: 'vignoble', 'cépages': 'vignoble' };
const regExManqueOu = (m, lien) => RX_MANQUES_OU[m] || (lien && lien.kind === 'arrivage' ? 'arrivage' : lien && lien.kind === 'hab' ? 'hab' : 'op');
// ce qui manque dans un registre, par nature : [{ manque, n }]
function regExManques(reg) { const N = {}; ((reg && reg.manques) || []).forEach((L) => (L || []).forEach((m) => { N[m] = (N[m] || 0) + 1; })); return Object.keys(N).map((m) => ({ manque: m, n: N[m] })).sort((a, b) => b.n - a.n); }

/* ---------- guide « Comment faire ? » propre à ces registres ----------
   0.198.0-alpha.1 (audit E-m17) : chaque étape a sa cible (« Me montrer ») */
GUIDES.push({ id: 'registres-a-presenter', theme: 'intrants', modules: ['registres'], titre: 'Tenir les registres à présenter', resume: 'Comptes par produit et par site avec leur solde, manipulations, produits détenus, cuvées, conditionnement, coupages, sous-produits : tout vient de vos saisies.', mots: 'registre douane entrées sorties solde compte manipulation détention saccharose mcr cuvée conditionnement coupage 85 lies bourbes expérimental à compléter bon adresse',
  etapes: [
    { titre: 'Lire un compte', texte: 'Registres › « Comptes par produit » : un compte par nature (raisins, moûts, vins en cuve, flacons…), couleur, appellation et site. Ouvrez un compte : stock d’ouverture, chaque mouvement avec son solde, stock de clôture. La phrase du haut compare les comptes au bilan matière et à la DRM.', module: 'registres', sub: 'reg:comptes_produits', cible: '[data-compte] || [data-reg-entete]' },
    { titre: 'Aller de la ligne à l’opération', texte: 'Cliquez sur une ligne : l’opération, ses documents et ses lots s’affichent. « Ouvrir l’opération » mène à la saisie ; une expédition ouvre la mise en carton, un arrivage ouvre sa fiche.', module: 'registres', sub: 'reg:comptes_produits', cible: '[data-compte] || [data-registre-exige] || [data-reg-entete]' },
    { titre: 'Compléter ce qui manque', texte: '« … ligne(s) à compléter » dit ce qui manque (document, destinataire, heure, titre…) : cliquez sur un manque, puis sur la ligne, pour aller à la bonne saisie. Rien n’est obligatoire.', module: 'registres', sub: 'reg:comptes_produits', cible: '[data-reg-manques] || [data-registre-exige] || [data-reg-entete]' },
    { titre: 'Renseigner les informations facultatives', texte: 'Adresse d’un fournisseur ou d’un conditionneur : Intrants › Fournisseurs. N° du bon de livraison : dans l’arrivage. Référence de la déclaration : dans l’enrichissement, l’acidification ou la désacidification. Échantillon conservé : dans le tirage ou la mise en flacons.', module: 'intrants', sub: 'fourn', cible: '[data-fd-vue] || @onglets' },
    { titre: 'Imprimer ou exporter', texte: 'Ces registres sont expérimentaux : l’écran, le papier et les fichiers le disent. Contrôlez-les avant de les présenter ; Œnotrack prépare vos registres, il ne remplace pas une comptabilité matières informatisée.', module: 'registres', sub: 'reg:comptes_produits', cible: '[data-reg-entete]' },
  ] });
