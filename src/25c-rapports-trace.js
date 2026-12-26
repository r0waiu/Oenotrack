/* ============ RAPPORTS DE TRAÇABILITÉ MODULAIRES (0.129.0-alpha.1) ============
   Demande de l'exploitation du 17/12/2026 : « des rapports plus complets et modulaires, avec une partie l'essentiel (dose et n° de lot
   des intrants), les opérations complètes, les n° de lot des moûts et des vins, pour l'hygiène, un audit bio ou Demeter ».
   Choix validés : quatre points de départ (lots ; lot fini ou habillé ; période ou campagne ; intrant par son n° de lot du fournisseur),
   modèles prêts et modèles de l'exploitation (blocs à cocher et à ordonner), intrants du lot et de ses lots d'origine (une ligne par
   ajout, puis le cumul), sorties : impression et PDF, tableur (une feuille par bloc), pièce du mode audit.

   Tout le rapport est calculé ici, en données simples (colonnes typées, lignes de valeurs brutes) : l'interface l'affiche et l'imprime,
   le tableur l'exporte, les tests le lisent sans navigateur. Rien n'est jamais gardé du résultat : seuls les modèles de l'exploitation
   (db.rapportsTrace) et les rapports préparés pour un audit (audits[].rapports : point de départ et blocs) sont dans la base.

   Colonne : [libellé, type, décimales] — types « t » texte, « d » date ISO, « n » nombre, « L » litres, « p » part (0 à 1). */

const RT_BLOCS = [
  { id: 'identite', label: 'Identification des lots', court: 'Lots', aide: 'N° de lot, nature, millésime, revendication, stade, volume en cave et cuves.' },
  { id: 'essentiel', label: 'L’essentiel : intrants ajoutés (dose et n° de lot du fournisseur)', court: 'Intrants ajoutés', aide: 'Une ligne par ajout : date, cuve, produit, n° de lot du fournisseur, DDM, quantité, dose, opérateur.' },
  { id: 'cumul', label: 'Intrants cumulés par produit et par lot du fournisseur', court: 'Intrants cumulés', aide: 'Quantité totale de chaque lot du fournisseur, allergènes, dose cumulée dans chaque lot.' },
  { id: 'raisins', label: 'Raisins et moûts : pesées, marcs et moûts reçus', court: 'Raisins et moûts', aide: 'N° de pesée, de marc, n° de lot des fractions et des moûts reçus, apporteurs, crus, parcelles.' },
  { id: 'lots', label: 'Lots de vin : filiation du moût au flacon', court: 'Lots de vin', aide: 'Chaque n° de lot, l’opération qui l’a créé, ses lots d’origine et ses lots dérivés.' },
  { id: 'operations', label: 'Opérations complètes', court: 'Opérations', aide: 'Toutes les opérations des lots : date, heure, contenants, détail, opérateurs, notes.' },
  { id: 'analyses', label: 'Analyses', court: 'Analyses', aide: 'Une ligne par analyse, une colonne par paramètre mesuré.' },
  { id: 'composition', label: 'Composition et origines', court: 'Composition', aide: 'Cépages, millésimes, revendications, crus, apporteurs et parcelles de chaque lot.' },
  { id: 'conformite', label: 'Revendications et conformité', court: 'Conformité', aide: 'Labels visés, SO₂ total et son plafond, écarts relevés, déclassements.' },
  { id: 'hygiene', label: 'Hygiène des contenants utilisés', court: 'Hygiène', aide: 'Journal d’hygiène des contenants des lots, avec le dernier passage avant leur utilisation.' },
  { id: 'sorties', label: 'Lots finis, habillages et sorties', court: 'Sorties', aide: 'Lots finis, habillages et mises en carton, sorties de cave et leurs destinataires.' },
  { id: 'documents', label: 'Documents joints', court: 'Documents', aide: 'Fiches techniques, FDS et certificats des intrants utilisés, documents des opérations.' },
];
RT_BLOCS.splice(1, 0, { id: 'contenants', label: 'Contenants : caractéristiques, lots présents et lots passés', court: 'Contenants', aide: 'Chaque cuve ou fût : site, capacité, barème, ce qu’il contient, tous les lots qui y sont passés.' }); // 0.171.0-alpha.1
RT_BLOCS.splice(RT_BLOCS.findIndex((b) => b.id === 'conformite') + 1, 0, { id: 'reserves', label: 'Replis, réserve et propriété', court: 'Replis et réserves', aide: 'Replis de revendication et d’appellation, vin bloqué en réserve, part encore sous réserve de propriété d’un vendeur.' }); // 0.183.0-alpha.1
const RT_BLOCS_IDS = RT_BLOCS.map((b) => b.id);
const rtBloc = (id) => RT_BLOCS.find((b) => b.id === id) || null;

// modèles prêts (dans le code, jamais dans la base) ; « amont » = lots d'origine, « aval » = lots dérivés
const RT_MODELES = [
  { id: 'essentiel', nom: 'L’essentiel', icone: '★', desc: 'Dose et n° de lot des intrants, n° de lot des raisins, des moûts et des vins.', blocs: ['identite', 'essentiel', 'cumul', 'raisins', 'lots'], amont: true, aval: false },
  { id: 'complet', nom: 'Complet', icone: '📚', desc: 'Tous les blocs : du raisin aux sorties, opérations complètes, analyses, hygiène, documents.', blocs: RT_BLOCS_IDS.slice(), amont: true, aval: false },
  { id: 'haccp', nom: 'Hygiène et sécurité des aliments', icone: '🧽', desc: 'Retrait et rappel, maîtrise des dangers : lots, intrants et allergènes, opérations, hygiène, analyses, sorties (règlements (CE) n° 852/2004 et 178/2002).', blocs: ['identite', 'raisins', 'lots', 'essentiel', 'cumul', 'operations', 'hygiene', 'analyses', 'sorties', 'documents'], amont: true, aval: true },
  { id: 'bio', nom: 'Audit bio / Demeter', icone: '🌿', desc: 'Origine des raisins, intrants autorisés et leurs lots, doses cumulées, SO₂, séparation des revendications, sorties.', blocs: ['identite', 'composition', 'raisins', 'lots', 'essentiel', 'cumul', 'conformite', 'analyses', 'sorties', 'documents'], amont: true, aval: false },
  // 0.171.0-alpha.1 : l'ancien « Rapport de contenants » (une cuve par page)
  { id: 'contenant', nom: 'Contenants', icone: '🛢', desc: 'Ce que contient chaque cuve ou fût, d’où vient ce vin, et tout ce qui s’y est fait : opérations, analyses, hygiène.', blocs: ['contenants', 'composition', 'essentiel', 'operations', 'analyses', 'hygiene'], amont: true, aval: false, parLot: true },
];
const RT_MODELES_MAX = 40; const RT_NOM_MAX = 60; const RT_DESC_MAX = 200;
const RT_DEPARTS = [
  { id: 'lots', label: 'Un ou plusieurs lots', icone: '🍷', aide: 'Lots de moût, de vin, d’assemblage ou de tirage.' },
  { id: 'finis', label: 'Un lot fini ou habillé', icone: '🍾', aide: 'Lot dégorgé, mis en flacons, habillage ou mise en carton : tout ce qui est en amont.' },
  { id: 'periode', label: 'Une période ou une campagne', icone: '📅', aide: 'Tous les lots travaillés entre deux dates.' },
  { id: 'intrant', label: 'Un intrant (n° de lot du fournisseur)', icone: '🧪', aide: 'Rappel de lot : où est passé ce lot du fournisseur.' },
  { id: 'conts', label: 'Un ou plusieurs contenants', icone: '🛢', aide: 'Cuves, fûts, belons : leur contenu, son origine et tout ce qui s’y est fait.' }, // 0.171.0-alpha.1
];
const RT_ROLES = { cible: 'lot du rapport', amont: 'lot d’origine', aval: 'lot dérivé' };

// blocs connus d'une liste, sans doublon, dans l'ordre donné (un bloc inconnu — version plus récente — est ignoré à l'affichage)
const rtBlocsNorm = (L) => { const vus = new Set(); return (Array.isArray(L) ? L : []).filter((id) => RT_BLOCS_IDS.includes(id) && !vus.has(id) && vus.add(id)); };
function rtModeleNorm(m) {
  const x = m && typeof m === 'object' ? m : {};
  return { id: x.id || '', nom: String(x.nom || '').trim(), desc: String(x.desc || '').trim(), icone: x.icone || '', blocs: rtBlocsNorm(x.blocs), amont: x.amont !== false, aval: !!x.aval,
    parLot: !!x.parLot, sansGraphes: !!x.sansGraphes, colonnesOff: rtColonnesOffNorm(x.colonnesOff), // 0.171.0-alpha.1
    colonnesOrdre: rtColonnesOffNorm(x.colonnesOrdre) }; // 0.183.0-alpha.1
}
// réglages gardés seulement quand ils servent (un modèle ou un rapport d'avant reste tel quel)
const rtModelePlus = (m) => ({ ...(m.parLot ? { parLot: true } : {}), ...(m.sansGraphes ? { sansGraphes: true } : {}), ...(m.colonnesOff && Object.keys(m.colonnesOff).length ? { colonnesOff: m.colonnesOff } : {}), ...(m.colonnesOrdre && Object.keys(m.colonnesOrdre).length ? { colonnesOrdre: m.colonnesOrdre } : {}) });
const rtModelesExpl = (db) => ((db && Array.isArray(db.rapportsTrace) ? db.rapportsTrace : []).filter((m) => m && m.id));
// modèles proposés : les quatre prêts, puis ceux de l'exploitation
function rtModeles(db) {
  return [...RT_MODELES.map((m) => ({ ...rtModeleNorm(m), pret: true })), ...rtModelesExpl(db).map((m) => ({ ...rtModeleNorm(m), pret: false })).filter((m) => m.blocs.length)];
}
const rtModeleDe = (db, id) => rtModeles(db).find((m) => m.id === id) || null;
function rtModeleSave(db, s, id, uid, maintenant) {
  s = s || {}; const nom = String(s.nom || '').trim().replace(/\s+/g, ' ');
  if (!nom) return fail('Indiquez le nom du modèle.', { champ: 'nom' });
  if (nom.length > RT_NOM_MAX) return fail(`Nom du modèle : ${RT_NOM_MAX} caractères au plus.`, { champ: 'nom' });
  const cle = (t) => norm(String(t || '')).trim();
  if (RT_MODELES.some((m) => cle(m.nom) === cle(nom))) return fail('Ce nom est celui d’un modèle prêt : choisissez-en un autre.', { champ: 'nom' });
  if (!Array.isArray(db.rapportsTrace)) db.rapportsTrace = [];
  if (db.rapportsTrace.some((m) => m && m.id !== id && cle(m.nom) === cle(nom))) return fail('Un modèle porte déjà ce nom.', { champ: 'nom' });
  const blocs = rtBlocsNorm(s.blocs); if (!blocs.length) return fail('Cochez au moins un bloc.', { champ: 'blocs' });
  const le = maintenant || new Date().toISOString(); const desc = String(s.desc || '').trim().slice(0, RT_DESC_MAX);
  const av = id ? db.rapportsTrace.find((m) => m && m.id === id) : null;
  if (id && !av) return fail('Modèle introuvable.');
  if (!av && db.rapportsTrace.length >= RT_MODELES_MAX) return fail(`Au plus ${RT_MODELES_MAX} modèles de rapport.`);
  // une version plus récente peut avoir enregistré des blocs inconnus ici : ils sont gardés à leur place, en fin de liste
  const inconnus = av && Array.isArray(av.blocs) ? av.blocs.filter((b) => typeof b === 'string' && !RT_BLOCS_IDS.includes(b)) : [];
  const plus = rtModelePlus({ parLot: !!s.parLot, sansGraphes: !!s.sansGraphes, colonnesOff: rtColonnesOffNorm(s.colonnesOff), colonnesOrdre: rtColonnesOffNorm(s.colonnesOrdre) });
  const item = { nom, desc, blocs: [...blocs, ...inconnus], amont: s.amont !== false, aval: !!s.aval, ...plus, maj: le, majPar: uid || '' };
  if (av) { delete av.parLot; delete av.sansGraphes; delete av.colonnesOff; delete av.colonnesOrdre; Object.assign(av, item); return okr({ id: av.id }); }
  const nid_ = nid(db, 'rt'); db.rapportsTrace.push({ id: nid_, ...item, par: uid || '', le });
  return okr({ id: nid_ });
}
function rtModeleDelete(db, id) {
  const L = Array.isArray(db.rapportsTrace) ? db.rapportsTrace : []; const i = L.findIndex((m) => m && m.id === id);
  if (i < 0) return fail('Modèle introuvable.');
  L.splice(i, 1); return okr({});
}

// ---------- point de départ → périmètre (lots du rapport, lots d'origine, lots dérivés, lots finis, habillages)
const rtLot = (db, R, id) => (R && R.lots && R.lots[id]) || lotById(db, id) || null;
const rtFini = (db, id) => (db.lotsFinis || []).find((f) => f && f.id === id) || null;
const rtHab = (db, id) => (db.habillages || []).find((h) => h && h.id === id) || null;
function rtPerimetre(db, R, depart, opt) {
  const d = depart && typeof depart === 'object' ? depart : {}; const o = { amont: !(opt && opt.amont === false), aval: !!(opt && opt.aval) };
  let cibles = []; let finis = []; let habs = []; let du = ''; let au = ''; let intrant = null; let conts = []; let titre = ''; let sous = '';
  const avalForce = new Set(); const habSuite = (src, vus) => (db.habillages || []).filter((h) => h && h.source && h.source.type === src.type && h.source.id === src.id).forEach((h) => { if (vus.has(h.id)) return; vus.add(h.id); habs.push(h); habSuite({ type: 'habillage', id: h.id }, vus); });
  if (d.type === 'lots') {
    cibles = uniq((Array.isArray(d.ids) ? d.ids : []).filter((id) => rtLot(db, R, id)));
    if (!cibles.length) return fail('Choisissez au moins un lot.', { champ: 'ids' });
    titre = cibles.length === 1 ? `Traçabilité du lot ${rtLot(db, R, cibles[0]).code || ''}` : `Traçabilité de ${cibles.length} lots`;
    sous = cibles.length === 1 ? rtLot(db, R, cibles[0]).designation || '' : cibles.map((id) => rtLot(db, R, id).code).join(', ');
    // 0.183.0-alpha.1 : une page d'un rapport de période — ce lot, entre ces dates
    if (isoValide(String(d.du || '')) && isoValide(String(d.au || '')) && d.du <= d.au) { du = d.du; au = d.au; sous = [sous, `du ${fmtDate(du)} au ${fmtDate(au)}`].filter(Boolean).join(' · '); }
  } else if (d.type === 'finis') {
    const F = uniq((Array.isArray(d.finis) ? d.finis : []).filter((id) => rtFini(db, id))); const H = uniq((Array.isArray(d.habs) ? d.habs : []).filter((id) => rtHab(db, id)));
    if (!F.length && !H.length) return fail('Choisissez au moins un lot fini ou un habillage.', { champ: 'ids' });
    const vus = new Set(); finis = F.map((id) => rtFini(db, id)); finis.forEach((f) => habSuite({ type: 'fini', id: f.id }, vus));
    H.forEach((id) => { let h = rtHab(db, id); const f = habillageFini(db, h); if (f && !finis.some((x) => x.id === f.id)) finis.push(f);
      // l'habillage choisi et ceux dont il vient (réétiquetage, mise en carton d'un habillage)
      for (let n = 0; h && n < 20; n += 1) { if (!vus.has(h.id)) { vus.add(h.id); habs.push(h); } h = h.source && h.source.type === 'habillage' ? rtHab(db, h.source.id) : null; } });
    cibles = uniq(finis.map((f) => f.sourceLotId).filter((id) => id && rtLot(db, R, id)));
    const noms = [...F.map((id) => rtFini(db, id).code), ...H.map((id) => rtHab(db, id).code || rtHab(db, id).ref || '')].filter(Boolean);
    titre = F.length + H.length === 1 ? (F.length ? `Traçabilité amont du lot fini ${noms[0] || ''}` : `Traçabilité amont de l’habillage ${noms[0] || ''}`) : `Traçabilité amont de ${F.length + H.length} lots finis ou habillés`;
    sous = F.length + H.length === 1 ? (F.length ? rtFini(db, F[0]).designation || '' : rtHab(db, H[0]).designation || '') : noms.join(', ');
  } else if (d.type === 'periode') {
    du = String(d.du || ''); au = String(d.au || '');
    if (!isoValide(du) || !isoValide(au)) return fail('Indiquez le début et la fin de la période.', { champ: !isoValide(du) ? 'du' : 'au' });
    if (au < du) return fail('La fin de la période précède son début.', { champ: 'au' });
    const dates = {}; (db.ops || []).forEach((x) => { if (x && x.id) dates[x.id] = x.date; });
    cibles = Object.keys(R.opsByLot || {}).filter((lid) => rtLot(db, R, lid) && (R.opsByLot[lid] || []).some((oid) => dates[oid] >= du && dates[oid] <= au));
    titre = `Traçabilité de la période du ${fmtDate(du)} au ${fmtDate(au)}`; sous = d.campagne ? String(d.campagne) : '';
  } else if (d.type === 'intrant') {
    const p = (db.produits || []).find((x) => x && x.id === d.produitId); if (!p) return fail('Choisissez un produit.', { champ: 'produitId' });
    const arrIds = (Array.isArray(d.arrivageIds) ? d.arrivageIds : []).filter((id) => (db.arrivages || []).some((a) => a && a.id === id && a.produitId === p.id));
    const res = traceIntrant(db, R, { produitId: p.id, arrivageIds: arrIds });
    cibles = res.lots.filter((r) => r.direct).map((r) => r.lotId); res.lots.filter((r) => !r.direct).forEach((r) => avalForce.add(r.lotId));
    finis = res.finis.map((x) => x.fini); const vus = new Set(); finis.forEach((f) => habSuite({ type: 'fini', id: f.id }, vus));
    intrant = { produitId: p.id, arrIds: new Set(res.arrs.map((x) => x.a.id)), res };
    const nums = res.arrs.map((x) => x.a.numLot).filter(Boolean);
    titre = `Rappel de lot : ${p.nom || ''}`; sous = arrIds.length ? nums.join(', ') : '';
  } else if (d.type === 'conts') { // 0.171.0-alpha.1 : le vin présent aujourd'hui dans ces contenants
    conts = rtContsDe(db, d.ids); if (!conts.length) return fail('Choisissez au moins un contenant.', { champ: 'ids' });
    cibles = uniq(conts.flatMap((id) => contParts(R, id).map((p) => p.lotId))).filter((id) => rtLot(db, R, id));
    const c0 = (db.contenants || []).find((c) => c && c.id === conts[0]) || {};
    titre = conts.length === 1 ? `Contenant ${contName(db, conts[0])}` : `Rapport de ${conts.length} contenants`;
    sous = conts.length === 1 ? [lbl(db, 'typesContenant', c0.type), siteName(db, c0.siteId)].filter(Boolean).join(' · ') : conts.map((id) => contName(db, id)).join(', ');
  } else return fail('Choisissez le point de départ du rapport.', { champ: 'type' });
  const amont = new Set(); const aval = new Set(avalForce);
  if (o.amont && d.type !== 'intrant') {
    cibles.forEach((id) => ancestors(db, id, amont));
    // lot fini : aussi le vin des liqueurs et des levains qu'il a reçus
    if (d.type === 'finis') finis.forEach((f) => finiAmont(db, f).forEach((id) => { if (rtLot(db, R, id)) { amont.add(id); ancestors(db, id, amont); } }));
  }
  if (o.aval && d.type !== 'intrant') cibles.forEach((id) => descendants(db, id, aval));
  cibles.forEach((id) => { amont.delete(id); aval.delete(id); }); [...amont].forEach((id) => aval.delete(id));
  const enAval = [...cibles, ...aval];
  if (d.type === 'lots' || d.type === 'periode' || d.type === 'conts') {
    const F = new Map(); enAval.forEach((id) => (o.aval ? finisAval(db, id) : finisOf(db, id)).forEach((f) => { if (f && (!du || (f.date >= du && f.date <= au))) F.set(f.id, f); }));
    finis = [...F.values()]; const vus = new Set(); finis.forEach((f) => habSuite({ type: 'fini', id: f.id }, vus));
    if (du) habs = habs.filter((h) => h.date >= du && h.date <= au);
  }
  const role = {}; cibles.forEach((id) => { role[id] = 'cible'; }); amont.forEach((id) => { role[id] = 'amont'; }); aval.forEach((id) => { role[id] = 'aval'; });
  const rang = (l) => { const r = etapeRang(etapeLot(l)); return r < 0 ? 99 : r; };
  const lots = Object.keys(role).map((id) => rtLot(db, R, id)).filter(Boolean).sort((a, b) => rang(a) - rang(b) || String(a.date || '').localeCompare(String(b.date || '')) || frCompareNum(a.code || '', b.code || ''));
  return okr({ depart: d, type: d.type, titre, sous, cibles, amont: [...amont], aval: [...aval], lots, role, finis, habs, conts, du, au, intrant, opt: o });
}

// ---------- éléments communs aux blocs : opérations, ajouts d'intrants, contenants des lots du périmètre
function rtCommun(db, R, P, opts) {
  const set = new Set(P.lots.map((l) => l.id)); const finisSet = new Set(P.finis.map((f) => f.id));
  const opDe = {}; (db.ops || []).forEach((o) => { if (o && o.id) opDe[o.id] = o; });
  const dans = (date) => !P.du || (date >= P.du && date <= P.au);
  const opIds = new Set(); P.lots.forEach((l) => ((R.opsByLot || {})[l.id] || []).forEach((id) => opIds.add(id)));
  P.finis.forEach((f) => { if (f.opId) opIds.add(f.opId); });
  // 0.171.0-alpha.1 : contenants — tout ce qui s'est fait sur eux, quel que soit le lot
  const K = P.type === 'conts' ? new Set(P.conts) : null; if (K) { opIds.clear(); (db.ops || []).forEach((o) => { if (o && o.id && opConts(o, R).some((id) => K.has(id))) opIds.add(o.id); }); }
  const ops = [...opIds].map((id) => opDe[id]).filter((o) => o && dans(o.date)).sort(byDate);
  // préparations (liqueurs, levains) versées dans les lots du périmètre ou reçues par ses lots finis : leurs intrants comptent aussi
  const prepLots = {}; (R.prepUse || []).forEach((u) => { if (u && u.prepId && u.lotId && set.has(u.lotId)) (prepLots[u.prepId] = prepLots[u.prepId] || new Set()).add(u.lotId); });
  const prepFinis = {}; P.finis.forEach((f) => (f.prepIds || []).forEach((pid) => { (prepFinis[pid] = prepFinis[pid] || new Set()).add(f.id); }));
  const I = P.intrant;
  const apps = (R.apps || []).filter((a) => a && a.produitId && dans(a.date)
    && ((a.lotId && set.has(a.lotId)) || (a.finiId && finisSet.has(a.finiId)) || (a.kind === 'prep' && a.prepId && (prepLots[a.prepId] || prepFinis[a.prepId])))
    && (!I || (a.produitId === I.produitId && a.arrivageId && I.arrIds.has(a.arrivageId))))
    .sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : (num((opDe[x.opId] || {}).seq) - num((opDe[y.opId] || {}).seq))));
  const conts = K ? P.conts.slice() : uniq(Object.values(R.pinfo || {}).filter((p) => p && set.has(p.lotId)).map((p) => p.contenantId).filter(Boolean));
  const code = (id) => (rtLot(db, R, id) || {}).code || '';
  return { set, finisSet, opDe, dans, ops, apps, conts, code, prepLots, prepFinis, opts: opts || {} };
}
const rtArr = (db, id) => (db.arrivages || []).find((a) => a && a.id === id) || {};
const rtNomDe = (L, id) => ((L || []).find((x) => x && x.id === id) || {}).nom || '';
const rtCuves = (db, R, lotId) => uniq(Object.values(R.portions || {}).filter((p) => p.lotId === lotId && p.vol > 0.005).map((p) => p.contenantId)).map((id) => contName(db, id)).join(', ');
const rtNature = (db, l) => `${LOT_TYPES[l.type] || l.type || ''}${l.fractionId ? ` · ${fracLabel(db, l.fractionId)}` : ''}`;
const rtFormats = (f) => (Array.isArray(f.formats) && f.formats.length ? f.formats.map((x) => `${fmt(x.nb)} × ${(tirageFormat(x.format) || {}).label || x.format || ''}`).join(', ') : '');
const rtFiniNature = (f) => (f.mise ? 'mis en flacons' : f.reception ? 'reçu en flacons' : f.transvasage ? 'transvasé' : 'dégorgé');

// ---------- contexte (toujours en tête du rapport) : ce que l'on a cherché
function rtContexte(db, R, P, C) {
  const T = [];
  if (P.intrant) {
    const res = P.intrant.res; const p = prodOf(db, P.intrant.produitId);
    T.push({ titre: 'Lots du fournisseur recherchés', cols: [['Produit'], ['Fournisseur'], ['N° de lot fournisseur'], ['DDM', 'd'], ['Reçu le', 'd'], ['Quantité reçue', 'n', 2], ['Utilisée', 'n', 2], ['Reste', 'n', 2], ['Unité'], ['Ajouts', 'n', 0]],
      rows: res.arrs.map((x) => [p.nom || '', fournisseurNom(db, x.a.fournisseurId || p.fournisseurId), x.a.numLot || '', x.a.dluo || '', x.a.date || '', num(x.a.qty), x.utilise, Math.max(0, x.reste), p.unite || '', x.nApps]), vide: 'Aucun lot du fournisseur pour ce produit.' });
    T.push({ titre: 'Lots de vin concernés', cols: [['N° de lot'], ['Désignation'], ['Portée'], ['Part concernée', 'p'], ['Volume en cave', 'L'], ['Flacons sur lattes', 'n', 0], ['Cuves']],
      rows: res.lots.map((r) => [r.lot.code || '', r.lot.designation || '', r.direct ? 'a reçu le produit' : 'lot dérivé', r.share, r.vol, r.bottles, rtCuves(db, R, r.lotId)]), vide: 'Ce lot du fournisseur n’a été ajouté à aucun lot.' });
    T.push({ titre: 'Lots finis concernés', cols: [['N° de lot fini'], ['Désignation'], ['Date', 'd'], ['Flacons', 'n', 0], ['Portée'], ['Part concernée', 'p']],
      rows: res.finis.map((x) => [x.fini.code || '', x.fini.designation || '', x.fini.date || '', num(x.fini.nb), x.direct ? 'a reçu le produit' : 'issu d’un lot concerné', x.share]), vide: 'Aucun lot fini concerné.' });
  }
  return T;
}

// ---------- blocs
function rtBlocIdentite(db, R, P) {
  const T = [{ cols: [['Rôle'], ['N° de lot'], ['Désignation'], ['Nature'], ['Millésime'], ['Revendication'], ['Couleur'], ['Stade'], ['Créé le', 'd'], ['Volume en cave', 'L'], ['Flacons sur lattes', 'n', 0], ['Cuves']],
    rows: P.lots.map((l) => [RT_ROLES[P.role[l.id]] || '', l.code || '', l.designation || '', rtNature(db, l), millesimeAffiche(l.millesime) || '', l.qualif ? qLabel(l.qualif) : '', l.couleur ? couleurLabel(db, l.couleur) : '', l.stade ? stadeLabel(db, l.stade) : '', l.date || '', (R.lotVol || {})[l.id] || 0, ((R.tir || {})[l.id] || {}).nb || 0, rtCuves(db, R, l.id)]), vide: 'Aucun lot.' }];
  if (P.type === 'finis') T.unshift(rtTableFinis(db, R, P));
  return T;
}
function rtTableFinis(db, R, P) {
  return { titre: 'Lots finis', cols: [['N° de lot fini'], ['Désignation'], ['Nature'], ['Lot d’origine'], ['Date', 'd'], ['Flacons', 'n', 0], ['Formats'], ['Dosage (g/L)', 'n', 1], ['DDM', 'd'], ['Revendication']],
    rows: P.finis.map((f) => [f.code || '', f.designation || '', rtFiniNature(f), (rtLot(db, R, f.sourceLotId) || {}).code || '', f.date || '', num(f.nb), rtFormats(f), hasNum(f.dosageGL) ? num(f.dosageGL) : '', f.ddm || '', f.qualif ? qLabel(f.qualif) : '']), vide: 'Aucun lot fini.' };
}
function rtBlocEssentiel(db, R, P, C) {
  const rows = C.apps.map((a) => {
    const o = C.opDe[a.opId] || {}; const p = prodOf(db, a.produitId); const ar = rtArr(db, a.arrivageId); const prep = a.kind === 'prep' && a.prepId ? (R.preps || {})[a.prepId] || {} : null;
    const versLots = prep ? [...(C.prepLots[a.prepId] || [])].map(C.code) : []; const versFinis = prep ? [...(C.prepFinis[a.prepId] || [])].map((id) => (rtFini(db, id) || {}).code || '') : [];
    const fini = a.finiId ? rtFini(db, a.finiId) : null;
    const traite = prep ? `${prep.code || '?'} → ${[...versLots, ...versFinis].filter(Boolean).join(', ')}` : fini ? fini.code || '' : C.code(a.lotId);
    const portee = prep ? 'préparation (liqueur, levain)' : fini ? 'lot fini' : RT_ROLES[P.role[a.lotId]] || '';
    const qty = a.nonDecompte ? num(a.nonDecompte) : num(a.qty);
    const ctrl = [a.unauth ? 'non autorisé' : '', a.over ? 'dose maximale dépassée' : '', a.nonDecompte ? 'non décompté du stock' : ''].filter(Boolean).join(' · ');
    return [a.date || '', opNom(o), traite, portee, a.contenantId ? contName(db, a.contenantId) : '', p.nom || '?', fournisseurNom(db, ar.fournisseurId || p.fournisseurId), a.numLot || ar.numLot || '', ar.dluo || '', qty, a.unite || p.unite || '', a.vol || '', a.dose != null ? a.dose : '', a.dose != null ? doseUnit(a.unite || p.unite) : '', operateursNoms(db, o.operateurs), ctrl];
  });
  return [{ cols: [['Date', 'd'], ['Opération'], ['Lot traité'], ['Portée'], ['Cuve'], ['Produit'], ['Fournisseur'], ['N° de lot fournisseur'], ['DDM', 'd'], ['Quantité', 'n', 2], ['Unité'], ['Volume traité', 'L'], ['Dose', 'n', 2], ['Unité de dose'], ['Opérateur(s)'], ['Contrôle']], rows, vide: 'Aucun intrant ajouté.' }];
}
function rtBlocCumul(db, R, P, C) {
  const G = {};
  C.apps.forEach((a) => { const k = `${a.produitId}|${a.arrivageId || ''}`; const g = (G[k] = G[k] || { a, qty: 0, n: 0, lots: new Set(), unauth: 0 });
    g.qty += a.nonDecompte ? num(a.nonDecompte) : num(a.qty); g.n += 1; if (a.unauth) g.unauth += 1;
    if (a.lotId) g.lots.add(C.code(a.lotId)); else if (a.finiId) g.lots.add((rtFini(db, a.finiId) || {}).code || ''); else if (a.prepId) g.lots.add(((R.preps || {})[a.prepId] || {}).code || ''); });
  const L = Object.values(G).map((g) => { const p = prodOf(db, g.a.produitId); const ar = rtArr(db, g.a.arrivageId); return { g, p, ar }; }).sort((x, y) => frCompareNum(x.p.nom || '', y.p.nom || '') || String(x.ar.numLot || '').localeCompare(String(y.ar.numLot || '')));
  const T = [{ titre: 'Par produit et par lot du fournisseur', cols: [['Produit'], ['Catégorie'], ['Fournisseur'], ['N° de lot fournisseur'], ['DDM', 'd'], ['Quantité totale', 'n', 2], ['Unité'], ['Ajouts', 'n', 0], ['Lots traités'], ['Allergènes'], ['Contrôle']],
    rows: L.map(({ g, p, ar }) => [p.nom || '?', CATEGORIES[p.categorie] || '', fournisseurNom(db, ar.fournisseurId || p.fournisseurId), g.a.numLot || ar.numLot || '', ar.dluo || '', g.qty, p.unite || '', g.n, [...g.lots].filter(Boolean).join(', '), allergenesTexte(p), g.unauth ? 'non autorisé' : '']), vide: 'Aucun intrant ajouté.' }];
  const I = P.intrant; const rows = [];
  P.cibles.forEach((id) => lotIntrantsCumul(db, R, id).filter((x) => !I || x.produitId === I.produitId).sort((x, y) => frCompareNum((x.p || {}).nom || '', (y.p || {}).nom || '')).forEach((x) => {
    rows.push([C.code(id), (x.p || {}).nom || '?', x.dose, x.herite, x.unite || '', x.max != null ? x.max : '', x.interdit ? 'non autorisé' : x.depasse ? 'dose maximale dépassée' : x.so2 ? 'contrôlé par le SO₂ total' : '']); }));
  T.push({ titre: 'Dose cumulée dans chaque lot du rapport', cols: [['N° de lot'], ['Produit'], ['Dose cumulée', 'n', 2], ['dont lots d’origine', 'n', 2], ['Unité de dose'], ['Dose maximale', 'n', 2], ['Contrôle']], rows, vide: 'Aucune dose cumulée.' });
  return T;
}
function rtBlocRaisins(db, R, P, C) {
  const crea = uniq(P.lots.map((l) => l.opId).filter(Boolean)).map((id) => C.opDe[id]).filter(Boolean);
  const press = crea.filter((o) => o.type === 'pressurage').sort(byDate); const entrees = crea.filter((o) => o.type === 'entree_mout').sort(byDate);
  const idsP = new Set(press.flatMap((p) => (p.charges || []).map((c) => c.apportId)));
  // période : aussi les pesées de la période qui ne sont pas encore pressées
  if (P.du) (db.ops || []).forEach((o) => { if (o && o.type === 'apport' && C.dans(o.date)) idsP.add(o.id); });
  const marcsDe = {}; press.forEach((p) => (p.charges || []).forEach((c) => { (marcsDe[c.apportId] = marcsDe[c.apportId] || []).push(p.marc && p.marc.num ? String(regNum(p)) : (p.parentSpec || {}).code || ''); }));
  const pesees = [...idsP].map((id) => C.opDe[id]).filter((o) => o && o.type === 'apport' && !estVenteRaisins(o)).sort(byDate);
  const T = []; const ventes = P.du ? ventesRaisins(db).filter((o) => C.dans(o.date)) : []; // 0.200.0-alpha.1 : raisins vendus de la période
  T.push({ titre: 'Pesées', cols: [['N° de pesée'], ['Date', 'd'], ['Heure'], ['Apporteur'], ['Cru'], ['Parcelle'], ['Cépage'], ['Revendication'], ['Poids net (kg)', 'n', 0], ['TAP (% vol)', 'n', 1], ['Ticket de pesée'], ['Marc n°'], ['État']],
    rows: pesees.map((o) => { const ps = o.pesee || {}; return [ps.num != null ? String(ps.num) : '', o.date || '', ps.heure || '', rtNomDe(db.apporteurs, o.apporteurId), rtNomDe(db.crus, o.cruId), rtNomDe(db.parcelles, o.parcelleId), apportCepageTexte(db, o), o.qualifId ? qLabel(o.qualifId) : '', num(o.kg), hasNum(ps.tap) ? num(ps.tap) : '', o.ref || '', uniq((marcsDe[o.id] || []).filter(Boolean)).join(', '), ps.refus ? 'refusée' : ps.etat || '']; }), vide: 'Aucune pesée.' });
  const rowsM = []; press.forEach((o) => { const kg = sum(o.charges || [], (c) => c.kg); const nums = uniq((o.charges || []).map((c) => { const a = C.opDe[c.apportId]; return a && a.pesee && a.pesee.num != null ? String(regNum(a)) : ''; }).filter(Boolean)).join(', ');
    (o.fractions || []).filter((f) => num(f.volL) > 0).forEach((f) => rowsM.push([o.marc && o.marc.num != null ? String(regNum(o)) : '', o.date || '', (o.parentSpec || {}).code || '', nums, kg, f.code || C.code(f.lotId), fracLabel(db, f.fractionId), num(f.volL), f.contenantId ? contName(db, f.contenantId) : ''])); });
  T.push({ titre: 'Marcs et fractions', cols: [['N° de marc'], ['Date', 'd'], ['Lot du marc'], ['Pesées n°'], ['Poids pressé (kg)', 'n', 0], ['N° de lot'], ['Fraction'], ['Volume', 'L'], ['Cuve']], rows: rowsM, vide: 'Aucun pressurage.' });
  const rowsE = []; entrees.forEach((o) => (o.entrees || []).forEach((e) => { const dests = (e.dests || []).filter((d) => num(d.volL) > 0).map((d) => { const l = (o.lots || []).find((x) => x.contenantId === d.contenantId); return `${contName(db, d.contenantId)}${l && l.code ? ` (${l.code})` : ''}`; }).join(', ');
    const aps = ligneApporteurs(e, o).map((a) => `${rtNomDe(db.apporteurs, a.id)}${a.pct != null && a.pct !== '' && num(a.pct) < 100 ? ` ${fmt(a.pct)} %` : ''}`).filter(Boolean).join(', ');
    rowsE.push([o.date || '', ligneRef(o, e) || o.ref || '', e.numLot || '', e.compartiment || '', aps, lbl(db, 'cepages', e.cepageId), fracLabel(db, e.fractionId), rtNomDe(db.crus, e.cruId), e.qualifId ? qLabel(e.qualifId) : '', num(e.volL), e.analyses && hasNum(e.analyses.tap) ? num(e.analyses.tap) : '', dests]); }));
  T.push({ titre: 'Moûts reçus', cols: [['Date', 'd'], ['N° de bon'], ['N° de lot du moût'], ['Compartiment'], ['Apporteur'], ['Cépage'], ['Fraction'], ['Cru'], ['Revendication'], ['Volume', 'L'], ['TAP (% vol)', 'n', 1], ['Cuve et lot de cuve']], rows: rowsE, vide: 'Aucun moût reçu.' });
  if (ventes.length) T.push({ titre: 'Raisins vendus', cols: VENTE_RAISINS_ENTETES.map((h, i) => (i === 0 ? [h, 'd'] : i === 9 ? [h, 'n', 0] : [h])), rows: ventes.map((o) => venteRaisinsLigne(db, o)), vide: 'Aucune vente de raisins.' });
  return T;
}
function rtBlocLots(db, R, P, C) {
  const L = liensLots(db); const via = { liqueur: 'liqueur', levain: 'levain', ouillage: 'ouillage', lies: 'lies' };
  const rows = P.lots.map((l) => {
    const o = C.opDe[l.opId]; const src = Array.isArray(l.sources) && l.sources.length ? l.sources.map((s) => `${C.code(s.lotId)}${num(s.volL) > 0 ? ` (${fmtL(s.volL)})` : ''}`) : parentsOf(db, l.id).map(C.code);
    const liens = (L.amont[l.id] || []).map((x) => `${C.code(x.id)} (${via[x.via] || x.via || 'lien'})`);
    const enf = uniq([...childrenOf(db, l.id).map((c) => c.code), ...(L.aval[l.id] || []).map((x) => C.code(x.id))].filter(Boolean));
    const E = ETAPES_TRACE.find((x) => x[0] === etapeLot(l));
    return [E ? E[1] : '', l.code || '', l.designation || '', rtNature(db, l), l.date || '', o ? [opNom(o), tiragePrestaTexte(db, o)].filter(Boolean).join(' — ') : '', [...src, ...liens].filter(Boolean).join(', '), enf.join(', '), finisOf(db, l.id).map((f) => f.code).join(', '), (l.codesPrecedents || []).map((x) => x && x.code).filter(Boolean).join(', '), l.codeFournisseur || '', RT_ROLES[P.role[l.id]] || ''];
  });
  return [{ cols: [['Étape'], ['N° de lot'], ['Désignation'], ['Nature'], ['Créé le', 'd'], ['Créé par'], ['Lots d’origine'], ['Lots dérivés'], ['Lots finis'], ['Anciens n° de lot'], ['N° de lot fournisseur'], ['Rôle']], rows, vide: 'Aucun lot.' }];
}
// résumé de secours d'une opération (hors de l'interface) : produits, volumes, pertes
function rtOpResume(db, R, o) {
  const L = (o.lignes || []).map((l) => { const p = prodOf(db, l.produitId); const a = rtArr(db, l.arrivageId); return `${p.nom || '?'} ${fmt(l.qty, 2)} ${p.unite || ''}${a.numLot ? ` (lot ${a.numLot})` : ''}`; }).join(' · ');
  return [num(o.volL) > 0 ? fmtL(o.volL) : '', num(o.kg) > 0 ? `${fmt(o.kg)} kg` : '', estVenteRaisins(o) ? `${fmt(venteRaisinsKg(o))} kg vendus à ${venteAcheteurNom(db, o)}` : '', num(o.nb) > 0 ? `${fmt(o.nb)} flacons` : '', tiragePrestaTexte(db, o), o.motif || '', L, (o.pertes || []).length ? `pertes : ${fmtL(sum(o.pertes, (p) => p.volL))}` : ''].filter(Boolean).join(' · ');
}
function rtBlocOperations(db, R, P, C) {
  const resume = typeof C.opts.resume === 'function' ? C.opts.resume : (o) => rtOpResume(db, R, o);
  const rows = C.ops.map((o) => [o.date || '', o.heure || (o.pesee && o.pesee.heure) || '', opNom(o), opLots(o, R).map(C.code).filter(Boolean).join(', '), opConts(o, R).map((id) => contName(db, id)).join(', '), resume(o) || '', operateursNoms(db, o.operateurs), o.notes || '']);
  return [{ cols: [['Date', 'd'], ['Heure'], ['Opération'], ['Lots'], ['Contenants'], ['Détail'], ['Opérateur(s)'], ['Notes']], rows, vide: 'Aucune opération.' }];
}
function rtBlocAnalyses(db, R, P, C) {
  const A = (db.analyses || []).filter((a) => a && (P.type === 'conts' ? C.conts.includes(a.contenantId) : a.lotId && C.set.has(a.lotId)) && C.dans(a.date)).sort(byDate);
  const params = (db.analysesParams || []).filter((p) => p && A.some((a) => a.valeurs && a.valeurs[p.id] != null && a.valeurs[p.id] !== ''));
  return [{ cols: [['Date', 'd'], ['N° de lot'], ['Contenant'], ...params.map((p) => [`${p.nom}${p.unite ? ` (${p.unite})` : ''}`, 'n', hasNum(p.dec) ? num(p.dec) : 2]), ['N° du laboratoire'], ['Notes']],
    rows: A.map((a) => [a.date || '', C.code(a.lotId), a.contenantId ? contName(db, a.contenantId) : '', ...params.map((p) => (a.valeurs && hasNum(a.valeurs[p.id]) ? num(a.valeurs[p.id]) : (a.valeurs && a.valeurs[p.id]) || '')), a.numeroLabo || '', a.notes || '']), vide: 'Aucune analyse.' }];
}
const RT_COMP = [['cepages', 'Cépages'], ['millesimes', 'Millésimes'], ['qualifs', 'Revendications'], ['echelles', 'Échelle des crus'], ['crus', 'Crus'], ['apporteurs', 'Apporteurs'], ['parcelles', 'Parcelles']];
function rtCompNom(db, k, id) {
  if (id === '?' || id === 'inconnu' || id === '') return 'non renseigné';
  if (k === 'cepages') return lbl(db, 'cepages', id); if (k === 'millesimes') return millesimeAffiche(id) || id; if (k === 'qualifs') return qLabel(id); if (k === 'echelles') return eLabel(id);
  return rtNomDe(k === 'crus' ? db.crus : k === 'apporteurs' ? db.apporteurs : db.parcelles, id) || id;
}
function rtBlocComposition(db, R, P, C) {
  const rows = [];
  P.cibles.forEach((id) => { const comp = composition(db, R, id) || {}; RT_COMP.forEach(([k, titre]) => Object.keys(comp[k] || {}).filter((x) => comp[k][x] > 0.0005).sort((a, b) => comp[k][b] - comp[k][a]).forEach((x) => rows.push([C.code(id), titre, rtCompNom(db, k, x), comp[k][x]])));
    if (comp.complantation && Object.keys(comp.complantation).length) rows.push([C.code(id), 'Cépages', 'dont en complantation (proportions non connues)', sum(Object.values(comp.complantation))]); });
  if (P.type === 'conts') { // contenu de chaque contenant (mélange de ses lots)
    const L = []; P.conts.forEach((id) => { const comp = contentComp(db, R, id); if (!comp) return; RT_COMP.forEach(([k, titre]) => Object.keys(comp[k] || {}).filter((x) => comp[k][x] > 0.0005).sort((a, b) => comp[k][b] - comp[k][a]).forEach((x) => L.push([contName(db, id), titre, rtCompNom(db, k, x), comp[k][x]]))); });
    const T = [{ titre: 'Composition du contenu', cols: [['Contenant'], ['Rubrique'], ['Élément'], ['Part', 'p']], rows: L, vide: 'Contenant vide.' }];
    if (!P.conts.some((id) => contParts(R, id).length > 1)) return T; // un seul lot par cuve : son contenu est ce lot
    return [...T, { titre: 'Composition de chaque lot présent', cols: [['N° de lot'], ['Rubrique'], ['Élément'], ['Part', 'p']], rows, vide: 'Contenant vide.' }];
  }
  return [{ cols: [['N° de lot'], ['Rubrique'], ['Élément'], ['Part', 'p']], rows, vide: 'Composition non connue.' }];
}
const RT_ECARTS = { interdit: 'intrant non autorisé', cumul: 'dose cumulée dépassée', teneur: 'teneur maximale dépassée', so2t: 'SO₂ total au-delà du plafond', traitement: 'dose d’un traitement dépassée', fournisseurBio: 'certificat bio du fournisseur non valable', vendeurBio: 'certificat bio du vendeur non valable', enrichissement: 'enrichissements cumulés au-delà de la limite' }; // 0.148.0-alpha.1 : traitement (0.142) et certificat bio
function rtBlocConformite(db, R, P, C) {
  const ecarts = []; const nb = {};
  P.lots.forEach((l) => lotConformite(db, R, l.id).forEach((x) => { nb[l.id] = (nb[l.id] || 0) + 1; ecarts.push([l.code || '', RT_ECARTS[x.type] || x.type, x.p ? x.p.nom || '' : x.partenaire || x.libelle || (x.type === 'so2t' ? 'SO₂ total' : ''), hasNum(x.valeur) ? num(x.valeur) : '', hasNum(x.max) ? num(x.max) : '', x.unite || '', x.label ? refLabelNom(x.label) : '', x.justifie ? 'justifié' : 'non justifié', x.type === 'fournisseurBio' ? `fournisseur : ${x.fournisseur}${x.fin ? `, certificat expiré le ${fmtDate(x.fin)}` : ''}${bioPrepTexte(x)}` : x.type === 'vendeurBio' ? vbTexte(x) : x.aVerifier ? 'règle à vérifier' : '']); }));
  const T = [{ titre: 'Revendications et labels', cols: [['N° de lot'], ['Rôle'], ['Revendication'], ['Labels visés'], ['Appellations'], ['SO₂ total estimé (mg/L)', 'n', 0], ['Plafond de SO₂ total (mg/L)', 'n', 0], ['Écarts', 'n', 0]],
    rows: P.lots.map((l) => { const e = P.role[l.id] === 'cible' ? so2TotalEstime(db, R, l.id) || {} : {}; const ap = P.role[l.id] === 'cible' ? lotAppellations(db, R, l.id).filter((x) => x.label).map((x) => `${x.label}${x.niveauLabel ? ` ${x.niveauLabel}` : ''}`).join(', ') : '';
      return [l.code || '', RT_ROLES[P.role[l.id]] || '', l.qualif ? qLabel(l.qualif) : '', (Array.isArray(l.labelsVises) ? l.labelsVises : []).map(refLabelNom).join(', '), ap, hasNum(e.estime) ? num(e.estime) : '', e.plafond && hasNum(e.plafond.valeur) ? num(e.plafond.valeur) : '', nb[l.id] || 0]; }), vide: 'Aucun lot.' }];
  T.push({ titre: 'Écarts relevés', cols: [['N° de lot'], ['Écart'], ['Produit ou substance'], ['Valeur', 'n', 2], ['Maximum', 'n', 2], ['Unité'], ['Référentiel'], ['Justification'], ['Remarque']], rows: ecarts, vide: 'Aucun écart relevé.' });
  T.push({ titre: 'Déclassements et changements de revendication', cols: [['Date', 'd'], ['N° de lot'], ['Nouvelle revendication'], ['Opérateur(s)'], ['Notes']],
    rows: C.ops.filter((o) => o.type === 'declassement').map((o) => [o.date || '', opLots(o, R).map(C.code).filter(Boolean).join(', ') || C.code(o.lotId), o.qualifId ? qLabel(o.qualifId) : '', operateursNoms(db, o.operateurs), o.notes || '']), vide: 'Aucun déclassement.' });
  return T;
}
function rtBlocHygiene(db, R, P, C) {
  if (!C.conts.length) return [{ cols: [['Date', 'd'], ['Cible'], ['Action'], ['Produit'], ['Lots des produits'], ['Contrôle'], ['Opérateur(s)'], ['Repère']], rows: [], vide: 'Aucune entrée d’hygiène.' }];
  // fenêtre : la période demandée, sinon de la première à la dernière opération des lots (jusqu'à aujourd'hui s'ils sont encore en cave)
  const dates = C.ops.map((o) => o.date).filter(Boolean).sort(); const enCave = P.lots.some((l) => ((R.lotVol || {})[l.id] || 0) > 0.5 || (((R.tir || {})[l.id] || {}).nb || 0) > 0);
  const du = P.type === 'conts' ? '' : P.du || dates[0] || ''; const au = P.type === 'conts' ? '9999-12-31' : P.au || (enCave ? '9999-12-31' : dates[dates.length - 1] || '9999-12-31');
  const H = (db.hygiene || []).filter((h) => h && hygVise(h, 'contenant', C.conts)).sort(byDate);
  const dedans = H.filter((h) => (!du || h.date >= du) && h.date <= au);
  // dernier passage de chaque contenant avant la fenêtre : l'état de la cuve à son premier remplissage
  const avant = new Map(); if (du) C.conts.forEach((cid) => { const h = H.filter((x) => x.date < du && hygVise(x, 'contenant', cid)).pop(); if (h) avant.set(h.id || `${h.date}|${cid}`, h); });
  const ligne = (h, rep) => [h.date || '', hygCiblesTexte(db, h), hygActionsTexte(db, h), h.produit || '', hygLotsTexte(db, h) || '', h.controle && h.controle.resultat ? (h.controle.resultat === 'non_conforme' ? 'non conforme' : 'conforme') : '', operateursNoms(db, h.operateurs) || h.operateur || '', rep];
  return [{ cols: [['Date', 'd'], ['Cible'], ['Action'], ['Produit'], ['Lots des produits'], ['Contrôle'], ['Opérateur(s)'], ['Repère']], rows: [...[...avant.values()].sort(byDate).map((h) => ligne(h, 'dernier passage avant')), ...dedans.map((h) => ligne(h, ''))], vide: 'Aucune entrée d’hygiène.' }];
}
function rtBlocSorties(db, R, P, C) {
  const T = []; if (P.type !== 'finis' || !P.opt.identite) T.push(rtTableFinis(db, R, P));
  const avecCh = P.habs.some((h) => champsTexte(h, false)); // 0.179.0-alpha.1 : champs ajoutés aux formulaires d'habillage et de mise en carton
  T.push({ titre: 'Habillages et mises en carton', cols: [['Date', 'd'], ['Type'], ['Code'], ['Lot fini'], ['Flacons', 'n', 0], ['Cartons', 'n', 0], ['Destinataire'], ['Référence'], ['Désignation'], ['Encore en stock', 'n', 0], ...(avecCh ? [['Champs ajoutés']] : [])],
    rows: P.habs.slice().sort(byDate).map((h) => { const f = habillageFini(db, h); return [h.date || '', h.type === 'carton' ? 'mise en carton' : 'habillage', h.code || '', f ? f.code || '' : '', num(h.nb), num(h.nbCartons), h.destinataire || '', h.ref || '', h.designation || '', habStock(db, { type: 'habillage', id: h.id }), ...(avecCh ? [champsTexte(h, false)] : [])]; }), vide: 'Aucun habillage.' });
  const rows = [];
  C.ops.forEach((o) => {
    if (o.type === 'sortie') rows.push([o.date || '', C.code(((R.pinfo || {})[o.portionId] || {}).lotId), lotEstLies(R.lots[((R.pinfo || {})[o.portionId] || {}).lotId]) ? 'lies et bourbes' : 'vin en vrac', num(o.volL), '', o.motif || '', o.destinataire || '', o.ref || '']);
    else if (o.type === 'casse' && !btInventaireAjout(o)) { const nat = btSortieNature(db, o); if (nat !== 'casse' && nat !== 'inventaire') rows.push([o.date || '', o.finiId ? [(rtFini(db, o.finiId) || {}).code || '', o.habId ? (rtHab(db, o.habId) || {}).code || '' : ''].filter(Boolean).join(' · ') : C.code(o.sourceLotId || o.lotId), ({ prelevement: 'flacons prélevés', vente: 'flacons vendus ou cédés', destruction: 'flacons détruits', ecart: 'flacons écartés' })[nat] || 'flacons', '', num(o.nb), o.motif || '', o.sortie && o.sortie.destinataireId ? rtNomDe(db.apporteurs, o.sortie.destinataireId) : '', (o.sortie && o.sortie.ref) || '']); }
  });
  distDirects(db, R, (o) => C.ops.includes(o)).forEach((x) => x.lots.forEach((s) => rows.push([x.op.date || '', C.code(s.lotId), x.d.typeId === 'bourbes' ? 'bourbes (envoi direct)' : 'lies (envoi direct)', s.volL, '', 'Prestations viniques', x.d.envoiDist.destinataire || '', x.d.envoiDist.ref || '']))); // 0.170.0-alpha.1
  T.push({ titre: 'Sorties de cave', cols: [['Date', 'd'], ['N° de lot'], ['Nature'], ['Volume', 'L'], ['Flacons', 'n', 0], ['Motif'], ['Destinataire'], ['Document']], rows, vide: 'Aucune sortie.' });
  // 0.165.0-alpha.1 : expéditions des cartons (une ligne par expédition : date, flacons, destinataire, référence)
  { const X = P.habs.flatMap((h) => { const f = habillageFini(db, h); return habExpeditions(h).map((e) => [e.date || h.date || '', h.code || '', f ? f.code || '' : '', num(e.nb), e.nbCartons != null ? num(e.nbCartons) : '', e.destinataire || '', e.ref || '']); }).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
    { const V = new Set(P.habs.map((h) => h.id)); const F = new Set(P.finis.map((f) => (f && f.id) || f)); const U = consoUsages(db).filter((u) => (u.kind === 'hab' ? V.has(u.id) : C.ops.includes(u.x)) || (u.finiId && F.has(u.finiId))); // 0.182.0-alpha.1
      if (U.length) T.push({ titre: 'Consommables des flacons', cols: CONSO_ENTETES.map((h, i) => (i === 0 || i === 6 ? [h, 'd'] : i === 7 ? [h, 'n', 2] : [h])), rows: consoRegistreLignes(db, U), vide: 'Aucun consommable.' }); }
    T.push({ titre: 'Expéditions de flacons', cols: [['Date', 'd'], ['Mise en carton'], ['Lot fini'], ['Flacons', 'n', 0], ['Cartons', 'n', 0], ['Destinataire'], ['Référence']], rows: X, vide: 'Aucune expédition.' }); }
  return T;
}
function rtBlocDocuments(db, R, P, C) {
  const prods = new Set(C.apps.map((a) => a.produitId)); const arrs = new Set(C.apps.map((a) => a.arrivageId).filter(Boolean)); const ops = new Set(C.ops.map((o) => o.id));
  const cat = typeof C.opts.docCat === 'function' ? C.opts.docCat : (type, id) => id || '';
  const rows = [];
  (db.docs || []).forEach((d) => { if (!d || !d.cible || d.archive) return; const c = d.cible; let t = ''; let a = '';
    if (c.type === 'produit' && prods.has(c.id)) { t = 'produit'; a = prodOf(db, c.id).nom || ''; }
    else if (c.type === 'arrivage' && arrs.has(c.id)) { const ar = rtArr(db, c.id); t = 'lot du fournisseur'; a = `${ar.numLot || ''} (${prodOf(db, ar.produitId).nom || ''})`; }
    else if (c.type === 'op' && ops.has(c.id)) { const o = C.opDe[c.id] || {}; t = 'opération'; a = `${opNom(o)} — ${fmtDate(o.date)}`; }
    else if (c.type === 'lot' && C.set.has(c.id)) { t = 'lot'; a = C.code(c.id); }
    else if (c.type === 'fini' && C.finisSet.has(c.id)) { t = 'lot fini'; a = (rtFini(db, c.id) || {}).code || ''; }
    else if (c.type === 'contenant' && P.type === 'conts' && C.conts.includes(c.id)) { t = 'contenant'; a = contName(db, c.id); }
    if (t) rows.push([t, a, docNom(d), cat(c.type, d.cat) || '', d.date || '', d.garde && d.garde.statut === 'suspect' ? 'signalé à l’import' : '']); });
  rows.sort((x, y) => frCompareNum(x[0], y[0]) || frCompareNum(x[1], y[1]) || frCompareNum(x[2], y[2]));
  return [{ cols: [['Type'], ['Rattaché à'], ['Document'], ['Catégorie'], ['Date', 'd'], ['Remarque']], rows, vide: 'Aucun document joint.' }];
}
const RT_FABRIQUES = { identite: rtBlocIdentite, contenants: rtBlocContenants, essentiel: rtBlocEssentiel, cumul: rtBlocCumul, raisins: rtBlocRaisins, lots: rtBlocLots, operations: rtBlocOperations, analyses: rtBlocAnalyses, composition: rtBlocComposition, conformite: rtBlocConformite, reserves: rtBlocReserves, hygiene: rtBlocHygiene, sorties: rtBlocSorties, documents: rtBlocDocuments };

// ---------- le rapport : { titre, sous, perimetre, contexte [tables], blocs [{ id, titre, tables }] }
// opts : { resume(op) → détail d'une opération (interface), docCat(type, id) → nom d'une catégorie de document }
function rtConstruire(db, R, depart, modele, opts) {
  const m = rtModeleNorm(modele); if (!m.blocs.length) return fail('Cochez au moins un bloc.', { champ: 'blocs' });
  const P = rtPerimetre(db, R, depart, m); if (!P.ok) return P;
  P.opt.identite = m.blocs.includes('identite');
  const C = rtCommun(db, R, P, opts);
  // 0.171.0-alpha.1 : un élément par page — une partie par lot, lot fini ou contenant ; les blocs sont alors dans les parties
  // 0.183.0-alpha.1 : une période a trop de lots → d'un seul tenant, et le rapport le dit
  const D0 = m.parLot ? rtParties(db, R, P.depart, P) : []; const trop = P.type === 'periode' && D0.length > RT_PARTIES_MAX; const D = trop ? [] : D0;
  const parties = D.length > 1 ? D.map((x) => rtConstruire(db, R, x, { ...m, parLot: false }, opts)).filter((x) => x.ok) : [];
  const blocs = parties.length ? [] : m.blocs.map((id) => ({ id, titre: rtBloc(id).label, court: rtBloc(id).court, tables: RT_FABRIQUES[id](db, R, P, C).map((t) => rtColonnesAppliquer(id, rtColonnesOrdonner(id, t, m.colonnesOrdre), m.colonnesOff)), ...(id === 'composition' && !m.sansGraphes ? { graphes: rtGraphes(db, R, P, C) } : {}) }));
  return okr({ titre: P.titre, sous: P.sous, type: P.type, modele: { id: m.id, nom: m.nom, blocs: m.blocs, amont: P.opt.amont, aval: P.opt.aval, ...rtModelePlus(m) }, depart: P.depart, ...(parties.length ? { parties } : {}), ...(trop ? { partiesTrop: { n: D0.length, max: RT_PARTIES_MAX } } : {}),
    perimetre: { cibles: P.cibles.length, amont: P.amont.length, aval: P.aval.length, finis: P.finis.length, habs: P.habs.length, ops: C.ops.length, ajouts: C.apps.length, du: P.du, au: P.au },
    contexte: rtContexte(db, R, P, C), blocs });
}
// nombre de lignes d'un rapport (tous blocs)
const rtNbLignes = (rap) => sum(rap.parties || [], rtNbLignes) + sum([...(rap.contexte || []), ...(rap.blocs || []).flatMap((b) => b.tables)], (t) => t.rows.length);
// valeur affichée d'une cellule (écran, impression) ; le tableur garde les nombres
function rtCellule(v, col) {
  if (v === '' || v == null) return ''; const t = col && col[1];
  if (t === 'd') return isoValide(String(v)) ? fmtDate(v) : String(v);
  if (t === 'L') return hasNum(v) ? fmtL(v) : String(v);
  if (t === 'p') return hasNum(v) ? pct(num(v), num(v) < 0.1 ? 1 : 0) : String(v);
  if (t === 'n') return hasNum(v) && typeof v === 'number' ? fmt(v, col[2] != null ? col[2] : 2) : String(v);
  return String(v);
}
// ---------- tableur : une feuille « Rapport » puis une feuille par bloc (ses tableaux l'un sous l'autre) ; volumes en hL comme les registres
function rtFeuilleNom(nom, pris) { let n = String(nom || 'Feuille').replace(/[:\\/?*[\]]/g, ' ').slice(0, 28).trim() || 'Feuille'; while (pris.has(n)) n = `${n.slice(0, 26)}_`; pris.add(n); return n; }
function rtTableLignes(t) {
  const tete = t.cols.map((c) => (c[1] === 'L' ? `${c[0]} (hL)` : c[1] === 'p' ? `${c[0]} (%)` : c[0]));
  const val = (v, c) => (v === '' || v == null ? '' : c[1] === 'd' ? (isoValide(String(v)) ? fmtDate(v) : String(v)) : c[1] === 'L' ? (hasNum(v) ? r2(num(v) / 100) : v) : c[1] === 'p' ? (hasNum(v) ? r2(num(v) * 100) : v) : c[1] === 'n' ? (hasNum(v) && typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v) : String(v));
  return [tete, ...t.rows.map((r) => r.map((v, i) => val(v, t.cols[i] || [])))];
}
function rtFeuilles(rap, info) {
  const pris = new Set(); const i = info || {}; const p = rap.perimetre || {};
  const tete = [[rap.titre || ''], [rap.sous || ''], [], ['Exploitation', i.exploitation || ''], ['Modèle de rapport', (rap.modele && rap.modele.nom) || 'Blocs choisis'], ['Édité le', i.date ? fmtDate(i.date) : ''], ['Lots du rapport', p.cibles || 0], ['Lots d’origine', p.amont || 0], ['Lots dérivés', p.aval || 0], ['Lots finis', p.finis || 0], ['Opérations', p.ops || 0], ['Ajouts d’intrants', p.ajouts || 0]];
  if (p.du) tete.push(['Période', `${fmtDate(p.du)} – ${fmtDate(p.au)}`]);
  (rap.contexte || []).forEach((t) => { tete.push([], [t.titre || ''], ...rtTableLignes(t)); });
  const F = [{ nom: rtFeuilleNom('Rapport', pris), lignes: tete }];
  if ((rap.parties || []).length) { // 0.171.0-alpha.1 : une feuille par bloc, chaque lot ou contenant l'un sous l'autre
    rap.parties[0].blocs.forEach((b0, i) => { const L = []; rap.parties.forEach((p1, n) => { const b = p1.blocs[i]; if (n) L.push([]); L.push([p1.titre || '']); b.tables.forEach((t) => { if (t.titre) L.push([t.titre]); rtTableLignes(t).forEach((r) => L.push(r)); if (t.note) L.push([t.note]); }); }); F.push({ nom: rtFeuilleNom(b0.court || b0.titre, pris), lignes: L }); });
  }
  (rap.blocs || []).forEach((b) => { const L = []; b.tables.forEach((t, k) => { if (k) L.push([]); if (t.titre) L.push([t.titre]); rtTableLignes(t).forEach((r) => L.push(r)); if (t.note) L.push([t.note]); }); F.push({ nom: rtFeuilleNom(b.court || b.titre, pris), lignes: L }); });
  return F;
}
// ---------- éléments proposés pour chaque point de départ
function rtChoixLots(db, R, garder) {
  const g = new Set(garder || []);
  return Object.values(R.lots || {}).filter((l) => l && l.code && (((R.lotVol || {})[l.id] || 0) > 0.5 || (((R.tir || {})[l.id] || {}).nb || 0) > 0 || g.has(l.id)))
    .sort((a, b) => frCompareNum(a.code, b.code)).map((l) => ({ id: l.id, label: l.code, sub: [codeEtapeCote(db, l.id), l.designation || '', l.qualif ? qDef(l.qualif).court : ''].filter(Boolean).join(' · '), enCave: true }));
}
// tous les lots, y compris ceux qui ne sont plus en cave (assemblés, tirés, sortis) : audit d'une campagne passée
function rtChoixLotsTous(db, R) {
  return Object.values(R.lots || {}).filter((l) => l && l.code).sort((a, b) => frCompareNum(a.code, b.code)).map((l) => ({ id: l.id, label: l.code, sub: [codeEtapeCote(db, l.id), l.designation || '', l.qualif ? qDef(l.qualif).court : ''].filter(Boolean).join(' · ') }));
}
function rtChoixFinis(db) {
  const F = (db.lotsFinis || []).filter((f) => f && f.id && f.code).map((f) => ({ id: `f:${f.id}`, label: f.code, sub: [rtFiniNature(f), f.designation || '', f.date ? fmtDate(f.date) : ''].filter(Boolean).join(' · '), date: f.date || '' }));
  const H = (db.habillages || []).filter((h) => h && h.id && (h.code || h.ref)).map((h) => ({ id: `h:${h.id}`, label: h.code || h.ref, sub: [h.type === 'carton' ? 'mise en carton' : 'habillage', h.destinataire || '', h.date ? fmtDate(h.date) : ''].filter(Boolean).join(' · '), date: h.date || '' }));
  return [...F, ...H].sort((a, b) => String(b.date).localeCompare(String(a.date)) || frCompareNum(a.label, b.label));
}
// identifiants cochés (« f:… », « h:… ») → point de départ
const rtDepartFinis = (ids) => ({ type: 'finis', finis: (ids || []).filter((x) => String(x).startsWith('f:')).map((x) => String(x).slice(2)), habs: (ids || []).filter((x) => String(x).startsWith('h:')).map((x) => String(x).slice(2)) });
// produits qui ont au moins un lot du fournisseur, et leurs lots (les plus récents d'abord)
function rtChoixIntrants(db, R) {
  const used = new Set((R.apps || []).map((a) => a.arrivageId).filter(Boolean));
  return (db.produits || []).filter((p) => p && (db.arrivages || []).some((a) => a && a.produitId === p.id)).sort((a, b) => frCompareNum(a.nom || '', b.nom || ''))
    .map((p) => ({ id: p.id, nom: p.nom || '', lots: (db.arrivages || []).filter((a) => a && a.produitId === p.id).sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).map((a) => ({ id: a.id, numLot: a.numLot || '', date: a.date || '', dluo: a.dluo || '', utilise: used.has(a.id) })) }));
}
// point de départ réduit à ses champs connus (gardé avec un rapport préparé pour un audit)
function rtDepartNet(d) {
  d = d && typeof d === 'object' ? d : {}; const L = (x) => (Array.isArray(x) ? x.filter((v) => typeof v === 'string' && v).slice(0, 500) : []);
  if (d.type === 'lots' || d.type === 'conts') return { type: d.type, ids: L(d.ids) };
  if (d.type === 'finis') return { type: 'finis', finis: L(d.finis), habs: L(d.habs) };
  if (d.type === 'periode') return { type: 'periode', du: String(d.du || ''), au: String(d.au || ''), ...(d.campagne ? { campagne: String(d.campagne).slice(0, 80) } : {}) };
  if (d.type === 'intrant') return { type: 'intrant', produitId: String(d.produitId || ''), arrivageIds: L(d.arrivageIds) };
  return { type: '' };
}
// résumé d'un point de départ (liste des rapports préparés pour un audit)
function rtDepartTexte(db, R, depart) { const P = rtPerimetre(db, R, depart, { amont: false, aval: false }); return P.ok ? [P.titre, P.sous].filter(Boolean).join(' — ') : ''; }

// ---------- 0.143.0-alpha.1 : tableaux du rapport réglés comme à l'écran (colonnes, tri, filtres, période) — aperçu, impression, PDF, tableur
const rtTableId = (blocId, k) => `rt:${blocId}:${k}`;
function rtTableReglee(t, reglage, filtres, P) {
  const cles = tabClesDe(t.cols.map((c) => c[0])); const r = tabReglageNorm(reglage); const C = tabColonnes(cles, r); const idx = C.visibles.map((k) => cles.indexOf(k));
  const iD = t.cols.findIndex((c) => c[1] === 'd');
  const texte = (row, k) => { const i = cles.indexOf(k); return i < 0 ? '' : rtCellule(row[i], t.cols[i]); };
  const L = tabTraiter(t.rows || [], { P: iD >= 0 ? P : null, dateDe: iD >= 0 ? (row) => (isoValide(String(row[iD] || '')) ? row[iD] : '') : null, texte, filtres: filtres || {}, tri: r.tri && cles.includes(r.tri.col) ? r.tri : null });
  return { ...t, cles: idx.map((i) => cles[i]), cols: idx.map((i) => t.cols[i]), rows: L.map((row) => idx.map((i) => row[i])), total: (t.rows || []).length };
}
// reglage(id) → réglage gardé ; filtres { id: filtres } ; P = période du rapport
function rtRapportRegle(rap, reglage, filtres, P, part) {
  const F = part ? Object.fromEntries(Object.entries(filtres || {}).filter(([k]) => k.startsWith(part)).map(([k, v]) => [k.slice(part.length), v])) : filtres || {}; const g = (id) => (reglage ? reglage(id) : {});
  return { ...rap, ...(rap.parties ? { parties: rap.parties.map((x, i) => rtRapportRegle(x, reglage, filtres, P, `${i}#`)) } : {}), contexte: (rap.contexte || []).map((t, k) => rtTableReglee(t, g(rtTableId('ctx', k)), F[rtTableId('ctx', k)], P)), blocs: (rap.blocs || []).map((b) => ({ ...b, tables: b.tables.map((t, k) => rtTableReglee(t, g(rtTableId(b.id, k)), F[rtTableId(b.id, k)], P)) })) };
}
