/* ============ COULEUR DES MOÛTS, VENDANGE EN CUVE, ALERTES DE LA SAISIE (0.204.0-alpha.1, audit : L6c-03, L6c-06, L6c-10, L6c-11,
   L6c-22, L4-11, L4-14, L4-18) ============
   - couleur proposée au pressurage direct et à la réception de moûts d'après les cépages, l'appellation et les vins du Vignoble ;
   - réglage « vendange en cuve avec ses peaux » (settings.profilViticole.maceration) : vin orange, mutage sur grains ;
   - catalogue d'origine corrigé (aide et couleurs de la saignée, phases) : une base existante est mise à jour UNE fois, seulement pour les
     valeurs encore d'origine (trace settings.catalogue204 SANS DATE, dans SYNC_TRACES) ;
   - alertes de vraisemblance et d'ordre : une phrase au plus par saisie, JAMAIS un refus. */

/* ---------- couleur des moûts ---------- */
const MOUT_NOIRS_PART = 0.5; // part des kilos en raisins noirs à partir de laquelle un pressurage direct est proposé rosé
const PROFIL_TYPES_MOUSSANTS = ['effervescent', 'ancestrale', 'cuve_close'];
// lettre d'un cépage de la liste ; un nom seul qui existe en plusieurs couleurs dans les cahiers (« Grenache », « Muscat ») ou absent des
// cahiers français prend sa couleur la plus courante
const CEPAGES_NOM_SEUL = [['N', /^(grenache|carignan|cinsault|mondeuse|barbera|baga|zinfandel|terret|picardan noir)$/], ['B', /^(muscat|piquepoul|picpoul|chasselas|macabeo|macabeu|xarel ?lo|albarino|arinto|petite arvine|gruner veltliner)( a petits grains| d'alexandrie)?$/]];
function cepageLettre(db, id) {
  const c = ((db.lists && db.lists.cepages) || []).find((x) => x && x.id === id); const nom = c ? c.label : id === 'chard' ? 'Chardonnay' : id; const l = cepageCouleurCdc(nom); if (l && l !== 'mixte') return l;
  const n = norm(String(nom || '')).replace(/[·.]/g, ' ').replace(/\s+/g, ' ').trim(); const x = CEPAGES_NOM_SEUL.find(([, re]) => re.test(n)); return x ? x[0] : / noire?$/.test(n) ? 'N' : l;
}
// items : [{ cepages: [ids], kg, appellationId }] ; RR : vignobles d'origine (vide = ceux de l'exploitation) → { couleur, motif }
// motif : '' (couleur par défaut réglée) | 'appellation' (l'appellation n'est qu'en rosé, ou jamais en blanc) | 'noirs' (raisins noirs, Vignoble avec des rosés)
const MOUT_COULEUR_POURQUOI = { appellation: 'raisins noirs et appellation en rosé', noirs: 'raisins noirs pressés directement, et votre Vignoble produit des rosés' };
function moutCouleur(db, items, RR) {
  const def = couleurDefaut(db); const non = { couleur: def, motif: '' };
  if (def !== 'blanc' || !couleurDef(db, 'rose')) return non; // une autre couleur par défaut réglée par l'exploitation est suivie
  const L = (items || []).filter((x) => x && num(x.kg) > 0); if (!L.length) return non;
  const total = sum(L, (x) => num(x.kg)); const noirs = sum(L, (x) => { const C = (x.cepages || []).filter(Boolean); return C.length ? num(x.kg) * C.filter((id) => cepageLettre(db, id) === 'N').length / C.length : 0; });
  if (!(noirs / total >= MOUT_NOIRS_PART)) return non;
  const V = RR && RR.length ? RR : profilRegions(db); if (V.includes('champagne')) return non; // blanc de noirs
  const refs = L.map((x) => { const a = x.appellationId ? ((db.lists && db.lists.appellations) || []).find((y) => y && y.id === x.appellationId) : null; const r = a && a.ref && a.ref.id ? appRefDef(a.ref.id) : null; return r && !r.libre && (r.couleurs || []).length ? r : null; });
  if (refs.every((r) => r && r.couleurs.includes('rose') && !r.couleurs.includes('blanc'))) return { couleur: 'rose', motif: 'appellation' };
  if (refs.some((r) => r && !r.couleurs.includes('rose'))) return non; // appellation sans rosé
  const T = profilViticole(db).types; if (!T.includes('rose') || T.some((t) => PROFIL_TYPES_MOUSSANTS.includes(t))) return non; // avec des effervescents : blanc de noirs possible, rien n'est deviné
  return { couleur: 'rose', motif: 'noirs' };
}
// pressurage : charges [{ apportId, kg }] (pesées de la base)
function pressurageCouleur(db, charges) {
  const C = (charges || []).filter((c) => c && c.apportId && num(c.kg) > 0); const ops = C.map((c) => (db.ops || []).find((o) => o && o.id === c.apportId)).filter(Boolean);
  const app = (o) => (o.pesee || {}).appellationId || (((db.parcelles || []).find((x) => x && x.id === o.parcelleId)) || {}).appellationId || '';
  return moutCouleur(db, C.map((c) => { const o = ops.find((x) => x.id === c.apportId); return o ? { cepages: apportCepages(o), kg: c.kg, appellationId: app(o) } : null; }).filter(Boolean), uniq(ops.map((o) => peseeRegion(db, o)).filter(Boolean)));
}
// une ligne de la réception de moûts : cépage et cru
const moutLigneCouleur = (db, e) => moutCouleur(db, e && e.cepageId ? [{ cepages: [e.cepageId], kg: 1 }] : [], e && e.cruId ? [cruRegion(db, e.cruId)].filter(Boolean) : []).couleur;

/* ---------- vendange en cuve avec ses peaux : vin orange, mutage sur grains (L6c-06) ---------- */
// appellation de vin doux qui existe en rouge (Banyuls, Maury, Rasteau…) dans la liste de l'exploitation
const profilDouxRouge = (db, T) => (T || []).includes('doux') && ((db && db.lists && db.lists.appellations) || []).some((a) => { const r = a && !a.masque && a.ref && a.ref.id ? appRefDef(a.ref.id) : null; return !!(r && !r.libre && (r.cats || []).some((c) => c === 'doux' || c === 'vdn') && (r.couleurs || []).includes('rouge')); });
const profilMacerationChoisie = (db) => (((db && db.settings) || {}).profilViticole || {}).maceration === true;
const profilVeutMaceration = (db, T) => profilMacerationChoisie(db) || profilDouxRouge(db, T || profilViticole(db).types);
function profilMacerationSet(db, on, uid) {
  const pv = profilViticole(db); if (!db.settings.profilViticole || typeof db.settings.profilViticole !== 'object') db.settings.profilViticole = {};
  const s = db.settings.profilViticole; if (on) s.maceration = true; else if (s.maceration !== undefined) s.maceration = false; // false écrit : la synchronisation reprend le retrait
  if (!s.direct && pv.defini) s.direct = true;
  const r = profilSynchroniser(db, uid); return r && r.ok === false ? r : okr({ actif: !!on });
}
// opération « Macération de raisins blancs (vin orange) » affichée dans le catalogue : la page Pressoir › « Encuvage & écoulage » l'est aussi
const vinOrangeAffiche = (db) => { const o = opDef(db, 'mac_blancs'); return !!o && !o.masque && !o.interne; };
// vin de voile : Jura, ou appellation de la liste dont le cahier des charges parle d'un élevage sous voile (Rivesaltes ambré…)
const PROFIL_VOILE_MEMO = new Map();
function appSousVoile(refId) {
  if (PROFIL_VOILE_MEMO.has(refId)) return PROFIL_VOILE_MEMO.get(refId); const r = appRefDef(refId); let v = !!(r && (r.cats || []).includes('sous_voile'));
  if (!v && r && !r.libre) { const c = cdcDe(refId); v = !!c && /\bvoile\b/.test(norm(JSON.stringify(c))); }
  PROFIL_VOILE_MEMO.set(refId, v); return v;
}
const profilVeutVoile = (db, RR) => (RR || []).includes('jura_savoie') || ((db && db.lists && db.lists.appellations) || []).some((a) => !!(a && !a.masque && a.ref && a.ref.id && appSousVoile(a.ref.id)));
// familles d'opérations voulues par un Vignoble (clés de PROFIL_OPS) — commun au plan du profil (16o) et aux adaptations (16oe)
function profilOpsVeulent(db, RR, T) {
  const cRose = champagneRoseActif(db, RR); const seule = profilChampagneSeul(RR); const mac = profilVeutMaceration(db, T); // Champagne rosé (0.63) ; vignoble de Champagne seule (0.113)
  return { rouge: T.includes('rouge') || cRose, rose: T.includes('rose') || cRose, mousse: T.includes('effervescent') || T.includes('ancestrale'), doux: T.includes('doux'), jura: profilVeutVoile(db, RR), cuve_close: T.includes('cuve_close'),
    blanc: (T.includes('blanc') || T.includes('rose')) && !seule, tranquille: profilVeutTranquille(T) && !seule, ancestrale: T.includes('ancestrale'), vendange: T.length > 0 && !seule, macere: mac, orange: profilMacerationChoisie(db) && T.includes('blanc') };
}

/* ---------- catalogue d'origine corrigé (L4-14, L6c-10, L6c-11) : une base existante suit, une fois ---------- */
// [opération, champ, valeur d'origine d'avant la 0.204] — la nouvelle valeur vient de DEFAULT_OPERATIONS
const SAISIE_204_ORIGINE = [
  ['saignee', 'aide', 'Rosé de saignée : jus tiré d’une cuve de macération de raisins noirs après quelques heures de contact. Vers une cuve vide, cochez « Créer un sous-lot » pour lui donner son n°, et précisez la couleur rosé.'],
  ['saignee', 'couleurs', ['rose']],
  ['eraflage', 'phases', ['mout']], ['mpf_froid', 'phases', ['mout']], ['thermovinification', 'phases', ['mout']], ['flash_detente', 'phases', ['mout']], ['tri_vendange', 'phases', ['mout']],
  ['elevage_bois', 'phases', ['vin']],
];
// opérations que le Vignoble propose depuis cette version : affichées une fois dans une base réglée en direct
const SAISIE_204_PROPOSEES = ['tri_vendange', 'refroidissement', 'arret_fermentation', 'elevage_voile'];
const SAISIE_204_TRACE = 'catalogue204';
function opsMigrer204(db) {
  if (!db || typeof db !== 'object') return db;
  const S = db.settings && typeof db.settings === 'object' ? db.settings : {}; if (S[SAISIE_204_TRACE]) return db;
  const J = (x) => JSON.stringify(x == null ? '' : x); const L = db.lists && Array.isArray(db.lists.operations) ? db.lists.operations : null; const ch = []; const proposees = [];
  if (L) {
    const D = DEFAULT_OPERATIONS();
    SAISIE_204_ORIGINE.forEach(([id, f, de]) => { const i = L.findIndex((x) => x && x.id === id); const d = D.find((x) => x.id === id); if (i < 0 || !d) return; const a = d[f]; if (J(a) === J(de) || J(L[i][f]) !== J(de)) return;
      L[i] = { ...L[i], [f]: clone(a) }; ch.push({ cle: `lists.operations.${id}.${f}`, de, a: clone(a) }); });
    if (typeof profilEstDirect === 'function' && profilEstDirect(db)) {
      let C = []; try { C = profilCibles(db); } catch (e) { C = []; }
      SAISIE_204_PROPOSEES.forEach((id) => { const c = C.find((x) => x.cle === `op:${id}`); if (!c || !c.voulu || c.force || c.main) return; const i = L.findIndex((x) => x && x.id === id); if (i < 0 || !L[i].masque) return;
        if (L.some((x, j) => x && j !== i && !x.masque && norm(x.label) === norm(L[i].label))) return; // même nom chez l'exploitation
        L[i] = { ...L[i], masque: false }; proposees.push(id); });
      if (proposees.length) db.settings.profilViticole = { ...db.settings.profilViticole, ops: uniq([...(Array.isArray(db.settings.profilViticole.ops) ? db.settings.profilViticole.ops : []), ...proposees]) };
    }
  }
  db.settings = { ...(db.settings || S), [SAISIE_204_TRACE]: { version: '0.204.0-alpha.1', changements: ch, proposees } };
  return db;
}

/* ---------- alertes de couleur et de phase qui sonnaient à tort (L6c-11) ---------- */
// vendange blanche en cuve avec ses peaux (vin orange) : les opérations de macération des rouges lui conviennent
function lotBlancEnMaceration(db, R, lotId) { const l = (R && R.lots && R.lots[lotId]) || ((db && db.lots) || []).find((x) => x && x.id === lotId) || null; return !!l && l.fractionId === 'vendange' && l.couleur === 'blanc'; }
// couleur qui filtre les opérations proposées pour un lot ('' = toutes)
const opCouleurMenuLot = (db, R, lotId) => (lotBlancEnMaceration(db, R, lotId) ? '' : opCouleurLot(db, R, lotId));

/* ---------- vraisemblance (L4-11) ---------- */
const VENDANGE_L_MAX = 95; // L de moût ou de vin pour 100 kg : au-delà, un volume ou un poids est faux (borne aussi du rendement d'encuvage)
const MUTAGE_TAV_MAX = 22; // % vol acquis : au plus, pour un vin de liqueur (règlement (UE) n° 1308/2013, annexe VII, partie II, 3 — à vérifier)
const TIRAGE_EXCES_PCT = 5; // volume tiré au-delà du vin et de la liqueur pris, en %
const TIRAGE_PERTE_PCT = 1; // perte ordinaire d'un tirage : en dessous, le VRTP négatif n'est pas signalé
const vendangeTropTexte = (l100) => `${fmt(l100, 0)} L pour 100 kg de raisin : c’est plus que la vendange ne peut donner. Vérifiez les volumes et les kilos.`;
// écoulage et pressurage des marcs : tout le vin tiré de la cuve rapporté aux kilos encuvés ; s : { portionId, volL }, editId exclu
function rougeSortieVraisemblance(db, R, s, editId) {
  const p = R && R.portions && R.portions[s.portionId]; if (!p || !(num(s.volL) > 0)) return null;
  const enc = (db.ops || []).find((o) => estEncuvage(o) && (o.fractions || []).some((f) => f.lotId === p.lotId)); if (!enc) return null;
  const kg = num((enc.encuvage || {}).kg) || sum(enc.charges, (c) => num(c.kg)); if (!(kg > 0)) return null;
  const autres = sum((db.ops || []).filter((o) => (estEcoulage(o) || estPresseMarcs(o)) && o.id !== editId), (o) => sum((o.sources || []).filter((x) => x.lotId === p.lotId), (x) => num(x.volL)));
  const l100 = (autres + num(s.volL)) / kg * 100; return l100 > VENDANGE_L_MAX ? { l100, msg: vendangeTropTexte(l100) } : null;
}
const mutageVraisemblance = (calc) => (calc && calc.ok && num(calc.tavObtenu) > MUTAGE_TAV_MAX + 1e-9 ? { msg: `TAV de ${fmt(calc.tavObtenu, 1)} % vol après mutage : au-delà de ${MUTAGE_TAV_MAX} % vol. Vérifiez l’alcool versé et le TAV du vin.` } : null);
const tirageVraisemblance = (bil) => (bil && !bil.vrtpInconnu && num(bil.volMisEnOeuvreL) > 0 && bil.vrtpPct > TIRAGE_EXCES_PCT ? { msg: `${fmtL(bil.tireL)} tirés pour ${fmtL(bil.volMisEnOeuvreL)} de vin et de liqueur : vérifiez le nombre de flacons, le vin pris ou la liqueur oubliée.` } : null);

/* ---------- ordre des opérations (L4-18) : une phrase au plus, seulement quand elle est utile ---------- */
const ORDRE_CLARIFIE = ['soutirage', 'collage', 'filtration', 'froid', 'stab_tartrique', 'stab_electrodialyse', 'stab_cations', 'centrifugation', 'stab_proteique'];
const opsDesLots = (db, R, ids) => { const S = new Set((ids || []).flatMap((id) => ((R && R.opsByLot) || {})[id] || [])); return (db.ops || []).filter((o) => o && S.has(o.id)); };
const lotEtAncetres = (db, id) => [id, ...ancestors(db, id)];
// lot reçu d'ailleurs (réception de vin, stock de départ) : ce qui s'est passé avant n'est pas connu
const ordreInconnu = (db, L) => (db.ops || []).some((o) => o && o.type === 'reprise' && o.sousType !== 'remise_cercle' && L.includes(o.lotId));
// vin rouge mis en flacons : une fin de FML a-t-elle été notée (étape, stade, analyse de l'acide malique) ?
function fmlFinie(db, R, lotId, date) {
  const L = lotEtAncetres(db, lotId); const fin = stadeRole(db, 'finfml'); if (ordreInconnu(db, L)) return true;
  if (L.some((id) => ((R && R.lots && R.lots[id]) || {}).stade === fin)) return true;
  if (opsDesLots(db, R, L).some((o) => o.sousType === 'fin_fml' || (fin && (o.newStade === fin || o.stade === fin)) || estMutage(o) || o.sousType === 'arret_fermentation')) return true;
  return (db.analyses || []).some((a) => a && L.includes(a.lotId) && a.valeurs && hasNum(a.valeurs.malique) && num(a.valeurs.malique) <= 0.4 && (!date || String(a.date || '') <= date));
}
function ordreAlerte(db, R, catId, s) {
  const x = s || {}; const lots = opLotsVises(R, x); const l = (id) => (R && R.lots && R.lots[id]) || {};
  if (catId === 'sulfitage') {
    const id = lots.find((k) => l(k).stade && l(k).stade === stadeRole(db, 'levurage') && !opsDesLots(db, R, [k]).some((o) => o.sousType === 'arret_fermentation' || estMutage(o) || (hasNum(o.densite) && num(o.densite) > 0 && num(o.densite) <= fermReglages(db).fin)));
    return id ? { type: 'sulfitage', lotId: id, msg: `Le lot ${l(id).code || ''} est en fermentation alcoolique : le SO₂ freine les levures. À faire seulement pour arrêter la fermentation.` } : null;
  }
  if (catId === 'tirage' && x.mode !== 'ancestrale') {
    const id = lots.find((k) => { if (!l(k).stade || l(k).stade !== stadeRole(db, 'finfa')) return false; const A = lotEtAncetres(db, k); return !ordreInconnu(db, A) && !opsDesLots(db, R, A).some((o) => ORDRE_CLARIFIE.includes(o.sousType || o.type) || ORDRE_CLARIFIE.includes(o.type)); });
    return id ? { type: 'tirage', lotId: id, msg: `Le lot ${l(id).code || ''} sort de fermentation : aucun soutirage, collage, filtration ni stabilisation n’est enregistré avant ce tirage.` } : null;
  }
  if (catId === 'mise_bouteille') {
    const id = lots.find((k) => l(k).couleur === 'rouge' && !fmlFinie(db, R, k, x.date));
    return id ? { type: 'mise', lotId: id, msg: `Vin rouge ${l(id).code || ''} : la fin de la fermentation malolactique n’est pas enregistrée. Si elle n’est pas faite, elle peut repartir en flacon.` } : null;
  }
  return null;
}

/* ---------- vin d'un client mélangé avec un autre (L6c-22) : information, une fois par saisie ---------- */
const PC_MELANGE_TYPES = ['assemblage', 'tirage', 'transfert', 'soutirage', 'debourbage', 'reprise', 'entree_mout'];
function pcMelangeInfo(db, R, type, s) {
  if (!pcActif(db) || !PC_MELANGE_TYPES.includes(type)) return null; const x = s || {}; let lots = opLotsVises(R, x);
  const cuve = x.destId || (type === 'reprise' ? x.contenantId : ''); if (cuve && (lots.length || type === 'reprise')) lots = uniq([...lots, ...Object.values((R && R.portions) || {}).filter((p) => p && p.contenantId === cuve && p.vol > 0.5).map((p) => p.lotId)]);
  const nouveau = type === 'reprise' ? 1 : 0; if (lots.length + nouveau < 2) return null;
  const qui = (id) => { const A = pcAttributionsCible(db, 'lot', id); return A.length ? uniq(A.map((a) => a.partenaireId)) : []; };
  const Q = lots.map((id) => ({ id, q: qui(id) })); const a = Q.find((y) => y.q.length); if (!a) return null; const cle = a.q.slice().sort().join();
  const entrant = nouveau && x.apporteurId && pcClient(pcPartenaire(db, x.apporteurId) || {}) ? x.apporteurId : '';
  if (Q.every((y) => y.q.slice().sort().join() === cle) && (!nouveau || entrant === cle)) return null; // tout est au même client
  const n = (pcPartenaire(db, a.q[0]) || {}).nom || ''; const code = ((R && R.lots && R.lots[a.id]) || {}).code || '';
  return { lotId: a.id, partenaireId: a.q[0], nom: n, msg: `Le lot ${code} est au client « ${n} » : il va être mélangé avec du vin qui n’est pas à lui. Son compte ne change pas tout seul : voir Registres › Vins de vos clients.` };
}
