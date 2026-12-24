/* ============ RAPPORT ET RECHERCHE, SUITE (0.171.0-alpha.1, lot T3) ============
   Complète 25c-rapports-trace.js :
   - point de départ « contenants » : ce que contient une cuve, d'où vient ce vin, tout ce qui s'est fait sur elle (opérations, analyses,
     hygiène, lots passés) — l'ancien « Rapport de contenants » est fondu dans le rapport de traçabilité ;
   - un élément (lot, lot fini, contenant) par page : le rapport est fait de parties, une par élément coché ;
   - graphiques de composition (barres) à côté du tableau ;
   - colonnes au choix : un modèle garde les colonnes retirées de chaque tableau, pour toute l'équipe et pour l'auditeur ;
   - rapport de la période préparé d'office à la création d'un audit ;
   - documents trouvés par leur nom dans la recherche de l'en-tête ;
   - étape montrée à côté d'un n° que portent deux lots.
   Dans la base : seulement des champs de plus dans rapportsTrace[] et audits[].rapports[] (parLot, sansGraphes, colonnesOff, office). */

// ---------- point de départ « contenants »
// contenants connus ; un contenant à compartiments est remplacé par ses compartiments
function rtContsDe(db, ids) {
  const L = []; (Array.isArray(ids) ? ids : []).forEach((id) => { const c = (db.contenants || []).find((x) => x && x.id === id); if (!c) return; if (contEstCadre(db, c)) compDe(db, c.id).forEach((x) => L.push(x.id)); else L.push(c.id); });
  return uniq(L);
}
function rtChoixConts(db, R, garder) {
  const g = new Set(garder || []);
  return (db.contenants || []).filter((c) => c && (c.statut !== 'archive' || g.has(c.id)) && !contEstCadre(db, c)).sort((a, b) => frCompareNum(contName(db, a.id), contName(db, b.id)))
    .map((c) => ({ id: c.id, label: contName(db, c.id), sub: [siteName(db, c.siteId), fmtL((R.contVol || {})[c.id] || 0), contParts(R, c.id).map((p) => (rtLot(db, R, p.lotId) || {}).code).filter(Boolean).join(', ')].filter(Boolean).join(' · ') }));
}
// bloc « Contenants » : fiche, lots présents, lots passés (première et dernière opération du lot dans ce contenant)
function rtBlocContenants(db, R, P, C) {
  const conts = C.conts.map((id) => (db.contenants || []).find((c) => c && c.id === id)).filter(Boolean).sort((a, b) => frCompareNum(contName(db, a.id), contName(db, b.id)));
  const zone = (c) => { const s = (db.sites || []).find((x) => x && x.id === c.siteId); const z = contZoneId(db, c); return ((((s && s.zones) || []).find((x) => x && x.id === z) || {}).label) || ''; };
  const T = [{ titre: 'Caractéristiques', cols: [['Contenant'], ['Type'], ['Matière'], ['Site'], ['Zone'], ['Capacité', 'L'], ['Volume présent', 'L'], ['Remplissage', 'p'], ['Fabricant'], ['Année'], ['Barème de jaugeage'], ['Statut']],
    rows: conts.map((c) => { const v = (R.contVol || {})[c.id] || 0; return [contName(db, c.id), lbl(db, 'typesContenant', c.type), lbl(db, 'matieres', c.matiere), siteName(db, c.siteId), zone(c), num(c.volMax) || '', v, num(c.volMax) > 0 ? v / num(c.volMax) : '', c.fabricant || '', c.annee ? String(c.annee) : '', baremeResume(db, c.id) || '', c.statut === 'archive' ? 'archivé' : 'actif']; }), vide: 'Aucun contenant.' }];
  T.push({ titre: 'Lots présents', cols: [['Contenant'], ['N° de lot'], ['Désignation'], ['Revendication'], ['Couleur'], ['Stade'], ['Volume', 'L'], ['Part du contenu', 'p'], ['Depuis', 'd']],
    rows: conts.flatMap((c) => { const tot = (R.contVol || {})[c.id] || 0; return contParts(R, c.id).map((p) => { const l = rtLot(db, R, p.lotId) || {}; return [contName(db, c.id), l.code || '', l.designation || '', l.qualif ? qLabel(l.qualif) : '', l.couleur ? couleurLabel(db, l.couleur) : '', l.stade ? stadeLabel(db, l.stade) : '', p.vol, tot > 0 ? p.vol / tot : '', p.since || '']; }); }), vide: 'Contenant vide.' });
  const G = new Map(); const set = new Set(conts.map((c) => c.id)); const deCont = {}; Object.values(R.pinfo || {}).forEach((p) => { if (p && set.has(p.contenantId)) (deCont[p.contenantId] = deCont[p.contenantId] || new Set()).add(p.lotId); });
  (db.ops || []).filter((o) => o && C.dans(o.date)).sort(byDate).forEach((o) => { const cs = opConts(o, R).filter((id) => set.has(id)); if (!cs.length) return; const ls = opLots(o, R);
    cs.forEach((cid) => ls.filter((lid) => deCont[cid] && deCont[cid].has(lid)).forEach((lid) => { const k = `${cid}|${lid}`; const g = G.get(k); if (g) { g.au = o.date; g.n += 1; } else G.set(k, { cid, lid, du: o.date, au: o.date, n: 1 }); })); });
  T.push({ titre: 'Lots passés dans ce contenant', cols: [['Contenant'], ['N° de lot'], ['Désignation'], ['Revendication'], ['Première opération', 'd'], ['Dernière opération', 'd'], ['Opérations', 'n', 0], ['Volume présent', 'L']],
    rows: [...G.values()].sort((a, b) => frCompareNum(contName(db, a.cid), contName(db, b.cid)) || String(a.du).localeCompare(String(b.du))).map((g) => { const l = rtLot(db, R, g.lid) || {}; const p = contParts(R, g.cid).find((x) => x.lotId === g.lid); return [contName(db, g.cid), l.code || '', l.designation || '', l.qualif ? qLabel(l.qualif) : '', g.du, g.au, g.n, p ? p.vol : 0]; }), vide: 'Aucun lot.' });
  return T;
}

// ---------- graphiques de composition : [{ nom, comp }] — un contenant pour un rapport de contenants, sinon un lot du rapport
const RT_GRAPHES_MAX = 60;
const RT_GRAPHES_CLES = ['cepages', 'millesimes', 'fractions', 'qualifs', 'echelles', 'crus', 'apporteurs'];
function rtGraphes(db, R, P, C) {
  const plein = (c) => c && RT_GRAPHES_CLES.some((k) => Object.keys(c[k] || {}).some((x) => c[k][x] > 0.0005));
  const L = P.type === 'conts' ? P.conts.map((id) => ({ nom: contName(db, id), comp: contentComp(db, R, id) })) : P.cibles.map((id) => ({ nom: C.code(id), comp: composition(db, R, id) }));
  return L.filter((x) => plein(x.comp)).slice(0, RT_GRAPHES_MAX);
}

// ---------- colonnes au choix : { '<bloc>|<titre du tableau>': [titres des colonnes retirées] }
const rtColCle = (blocId, t) => `${blocId}|${(t && t.titre) || ''}`;
function rtColonnesOffNorm(x) {
  const o = {}; if (!x || typeof x !== 'object' || Array.isArray(x)) return o;
  Object.keys(x).slice(0, 80).sort().forEach((k) => { const L = uniq((Array.isArray(x[k]) ? x[k] : []).filter((v) => typeof v === 'string' && v)).slice(0, 80); if (L.length) o[k] = L; }); return o;
}
// tableau sans les colonnes retirées (jamais toutes : la première reste)
function rtColonnesAppliquer(blocId, t, off) {
  const L = (off || {})[rtColCle(blocId, t)]; if (!L || !L.length) return t;
  let idx = t.cols.map((_, i) => i).filter((i) => !L.includes(t.cols[i][0])); if (!idx.length) idx = [0];
  return idx.length === t.cols.length ? t : { ...t, cols: idx.map((i) => t.cols[i]), rows: t.rows.map((r) => idx.map((i) => r[i])) };
}
// tableaux et colonnes d'un bloc pour l'éditeur : ceux du point de départ choisi, sinon ceux d'un rapport vide
function rtBlocColonnes(db, R, blocId, depart, modele) {
  if (!RT_FABRIQUES[blocId]) return [];
  let P = rtPerimetre(db, R, depart, modele); if (!P.ok) P = { depart: depart || {}, type: (depart && depart.type) || 'lots', cibles: [], amont: [], aval: [], lots: [], role: {}, finis: [], habs: [], conts: [], du: '', au: '', intrant: null, opt: { amont: true, aval: false } };
  P.opt.identite = ((modele && modele.blocs) || []).includes('identite');
  return RT_FABRIQUES[blocId](db, R, P, rtCommun(db, R, P, {})).map((t) => ({ cle: rtColCle(blocId, t), titre: t.titre || '', cols: t.cols.map((c) => c[0]) }));
}

// ---------- un élément par page : points de départ de chaque partie (un seul élément, un intrant : pas de partie)
const RT_PARTIES_DEPARTS = ['lots', 'finis', 'conts', 'periode']; // 0.183.0-alpha.1 : une période, lot par lot
function rtParties(db, R, depart, P) {
  const d = depart || {}; const par = (L, nom) => L.slice().sort((a, b) => frCompareNum(nom(a), nom(b)));
  if (d.type === 'lots') return par(uniq((d.ids || []).filter((id) => rtLot(db, R, id))), (id) => rtLot(db, R, id).code || '').map((id) => ({ type: 'lots', ids: [id] }));
  if (d.type === 'conts') return par(rtContsDe(db, d.ids), (id) => contName(db, id)).map((id) => ({ type: 'conts', ids: [id] }));
  if (d.type === 'finis') return [...uniq((d.finis || []).filter((id) => rtFini(db, id))).map((id) => ({ type: 'finis', finis: [id], habs: [] })), ...uniq((d.habs || []).filter((id) => rtHab(db, id))).map((id) => ({ type: 'finis', finis: [], habs: [id] }))];
  if (d.type === 'periode' && P && P.ok) return par(P.cibles, (id) => rtLot(db, R, id).code || '').map((id) => ({ type: 'lots', ids: [id], du: P.du, au: P.au }));
  return [];
}

// ---------- rapport préparé d'office à la création d'un audit : la période de l'audit, le modèle du type d'audit
const RT_MODELE_AUDIT = { bio: 'bio', demeter: 'bio', haccp: 'haccp' };
const rtModelePourAudit = (a, m) => RT_MODELE_AUDIT[(a && a.modeleId) || ''] || RT_MODELE_AUDIT[(m && m.base) || ''] || 'essentiel';
function auditRapportOffice(db, auditId, uid, R, maintenant) {
  const a = auditDe(db, auditId); if (!a) return fail('Audit introuvable.');
  const mod = RT_MODELES.find((x) => x.id === rtModelePourAudit(a, auditModele(db, a.modeleId)));
  const r = auditRapportAjouter(db, auditId, { depart: { type: 'periode', du: a.debut, au: a.fin }, modele: mod }, uid, R, maintenant); if (!r.ok) return r;
  auditRapportDe(a, r.id).office = true; return r;
}

// ---------- documents trouvés par leur nom : { type: 'doc', id, titre, sous } ; voir(module) : modules ouverts à la personne
// modules où un document se lit (l'un d'eux suffit)
function docModulesDe(db, d) {
  const c = (d && d.cible) || {}; const T = { produit: ['intrants'], arrivage: ['intrants'], equipement: ['equipements'], produitMaintenance: ['equipements', 'hygiene'], produitHygiene: ['hygiene'], maintenance: ['hygiene', 'equipements'], contenant: ['cuverie'], planImpression: ['hygiene'], planCuverie: ['cuverie'], planLieux: ['params', 'cuverie', 'hygiene'], bareme: ['params', 'cuverie'], bulletin: ['analyses'], prev: ['previsions'], chantier: ['tirage'], chantierMise: ['mise'], lot: ['cuverie'], fini: ['degorgement', 'mise'], titre: ['registres'] };
  if (c.type === 'fournisseurDoc') { const x = (db.fournisseursDocs || []).find((y) => y && y.id === c.id); return x ? [fdModule(x.domaine)] : ['intrants']; }
  if (T[c.type]) return T[c.type]; const o = (db.ops || []).find((x) => x && x.id === c.id); return o ? [moduleDeType(o.type, o), 'ops'] : ['ops'];
}
// à quoi le document est rattaché, en clair
function docCibleNom(db, d) {
  const c = (d && d.cible) || {}; const de = (L, k) => { const x = (Array.isArray(L) ? L : []).find((y) => y && y.id === c.id); return x ? String(x[k || 'nom'] || '') : ''; };
  if (c.type === 'produit') return de(db.produits); if (c.type === 'arrivage') { const a = rtArr(db, c.id); return a.id ? [prodOf(db, a.produitId).nom, a.numLot].filter(Boolean).join(' · ') : ''; }
  if (c.type === 'equipement') return lbl(db, 'equipements', c.id); if (c.type === 'produitHygiene') return de(db.produitsHygiene); if (c.type === 'produitMaintenance') return de(db.produitsMaintenance);
  if (c.type === 'contenant') return contName(db, c.id); if (c.type === 'lot') return (lotById(db, c.id) || {}).code || ''; if (c.type === 'fini') return (rtFini(db, c.id) || {}).code || '';
  if (c.type === 'chantier') return de(db.chantiersTirage, 'numero'); if (c.type === 'chantierMise') return de(db.chantiersMise, 'numero');
  if (c.type === 'fournisseurDoc') { const x = (db.fournisseursDocs || []).find((y) => y && y.id === c.id); const f = x ? fdFournisseur(db, x.domaine, x.fournisseurId) : null; return f ? f.nom || '' : ''; }
  if (c.type === 'titre') return de(db.titresMouvement, 'numero'); // 0.186.0-alpha.1
  if (c.type === 'op') { const o = (db.ops || []).find((x) => x && x.id === c.id); return o ? `${opNom(o)} — ${fmtDate(o.date)}` : ''; }
  return '';
}
const DOCS_CHERCHER_MAX = 8;
function docsChercher(db, q, opts) {
  const o = opts || {}; const mots = norm(String(q || '')).trim().split(/\s+/).filter(Boolean); if (mots.join('').length < 2) return [];
  const L = []; (db.docs || []).forEach((d) => { if (!d || !d.id || d.archive) return; const t = norm(`${docNom(d)} ${d.nom || ''}`); if (!mots.every((m) => t.includes(m))) return;
    if (typeof o.voir === 'function' && !docModulesDe(db, d).some((m) => o.voir(m))) return; L.push({ type: 'doc', id: d.id, titre: docNom(d), sous: docCibleNom(db, d), date: d.date || '', debut: norm(docNom(d)).startsWith(mots[0]) }); });
  return L.sort((a, b) => Number(b.debut) - Number(a.debut) || String(b.date).localeCompare(String(a.date)) || frCompareNum(a.titre, b.titre)).slice(0, o.max || DOCS_CHERCHER_MAX).map(({ debut, ...x }) => x);
}

// ---------- n° porté par deux lots : étape à côté du n° (seulement dans ce cas) ; index par liste de lots
const _codesDoubles = new WeakMap();
function codesDoublesIdx(db) {
  const L = (db && Array.isArray(db.lots)) ? db.lots : []; const e = _codesDoubles.get(L); if (e && e.n === L.length) return e.m;
  const par = new Map(); L.forEach((l) => { if (!l || !l.id) return; const c = codeCle(l.code); if (!c) return; if (par.has(c)) par.get(c).push(l); else par.set(c, [l]); });
  const m = new Map(); par.forEach((G) => { if (G.length > 1) G.forEach((l) => m.set(l.id, codeEtapeNom(db, codeEtapeLot(db, l)))); }); _codesDoubles.set(L, { n: L.length, m }); return m;
}
const codeEtapeCote = (db, lotId) => codesDoublesIdx(db).get(lotId) || '';
