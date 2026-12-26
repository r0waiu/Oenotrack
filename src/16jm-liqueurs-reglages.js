/* ============ LIQUEURS : RÉGLAGES, DOSAGE PAR MENTION, BILAN, FICHE DE FONTE (0.111.0-alpha.1) ============
   Décisions de l'exploitation du 14/12/2026 (questionnaire de fin de la 0.110) :
   - valeurs proposées réglables pour toute l'équipe (Paramètres › Calculs œnologiques) : sucres du MCR (844 g/L d'origine) et titre de
     la liqueur d'expédition (600 g/L d'origine) — settings.liqueurs = { mcrTeneurGL, titreExpGL, dosages { mention: g/L }, par, le } ;
   - dosage proposé au dégorgement d'après la mention visée : dose réglable par mention, par défaut le milieu de la plage légale (règlement
     délégué (UE) 2019/33, annexe III, partie B — bornes à vérifier ; brut nature : 0, sans sucre ajouté ; doux : 60 g/L, plage ouverte) ;
     la dose est la teneur en sucre du vin fini (sucre résiduel compris, comme le dosage du formulaire) ;
   - bilan matière : section « Liqueurs » à part (stock au début, fontes, vin de fonte pris aux lots, sucre et MCR, liqueur versée au
     tirage, au dégorgement, à l'enrichissement, vidée ou écarts de mesure, stock à la fin) par type de liqueur ;
   - fiche de fonte imprimable : recette et quantités, lots des ingrédients, signatures (opérateur, vérificateur, date et heure) ;
   - plus d'alerte de date limite d'enrichissement (16jl) ; la règle des 1,12 % par % vol reste rapportée au volume enrichi.
   Réglages : droit d'écriture des paramètres ; une version antérieure garde le champ et propose ses valeurs d'origine. */

const LIQ_REGLAGE_DEFAUT = { mcrTeneurGL: LIQ_MCR_TENEUR_DEFAUT, titreExpGL: LIQ_EXP_TITRE_DEFAUT };
const LIQ_REGLAGE_BORNES = { mcrTeneurGL: [600, 1000], titreExpGL: [DEG_TITRE_MIN, DEG_TITRE_MAX] };
const LIQ_REGLAGE_LIBELLES = { mcrTeneurGL: 'Sucres du MCR proposés (g/L)', titreExpGL: 'Titre proposé de la liqueur d’expédition (g/L)' };
// plages des mentions de dosage (teneur en sucre du vin fini, g/L) et dose proposée d'origine : seulement les teneurs qui donnent cette
// mention (effDosageMention : une teneur à la limite de deux mentions prend la plus sèche — 6 g/L = extra brut), dose au milieu
const LIQ_DOSAGE_PLAGES = { brut_nature: [0, 0, 0], extra_brut: [0.1, 6, 3], brut: [6.1, 11.9, 9], extra_dry: [12, 17, 14.5], sec: [17.1, 32, 24.5], demi_sec: [32.1, 50, 41], doux: [50.1, 150, 60] };
const liqDosagePlage = (id) => LIQ_DOSAGE_PLAGES[id] || null;
const liqDosageDefaut = (id) => { const p = liqDosagePlage(id); return p ? p[2] : null; };
const liqDosageOk = (id, v) => { const p = liqDosagePlage(id); if (!p || !Number.isFinite(v) || v < p[0] - 1e-9 || v > p[1] + 1e-9) return false; const m = effDosageMention(v, { sansAjout: id === 'brut_nature' }); return !!m && m.id === id; };
const liqReglageOk = (k, v) => { const b = LIQ_REGLAGE_BORNES[k]; return !!b && Number.isFinite(v) && v >= b[0] && v <= b[1]; };

// réglages en vigueur (valeurs gardées valides, sinon d'origine)
function liqReglage(db) {
  const s = ((db && db.settings) || {}).liqueurs || {}; const o = { dosages: {} };
  Object.keys(LIQ_REGLAGE_DEFAUT).forEach((k) => { const v = hasNum(s[k]) ? num(s[k]) : null; o[k] = v != null && liqReglageOk(k, v) ? v : LIQ_REGLAGE_DEFAUT[k]; });
  const D = s.dosages && typeof s.dosages === 'object' ? s.dosages : {};
  EFF_DOSAGES.forEach((m) => { const v = hasNum(D[m.id]) ? num(D[m.id]) : null; o.dosages[m.id] = v != null && liqDosageOk(m.id, v) ? v : liqDosageDefaut(m.id); });
  return o;
}
const liqMcrTeneur = (db) => liqReglage(db).mcrTeneurGL;
const liqTitreExp = (db) => liqReglage(db).titreExpGL;
const liqDosagePropose = (db, mentionId) => (liqDosagePlage(mentionId) ? liqReglage(db).dosages[mentionId] : null);
const liqDosageTexte = (id) => { const p = liqDosagePlage(id); if (!p) return ''; const f = (x) => fmt(x, x % 1 ? 1 : 0); return id === 'brut_nature' ? 'moins de 3 g/L, sans sucre ajouté' : id === 'doux' ? 'plus de 50 g/L' : `de ${f(p[0])} à ${f(p[1])} g/L`; };

// contrôle d'une saisie complète → null | { msg, champ }
function liqReglageControle(s) {
  for (const k of Object.keys(LIQ_REGLAGE_DEFAUT)) {
    const t = s ? s[k] : undefined; const b = LIQ_REGLAGE_BORNES[k];
    if (!hasNum(t)) return { msg: `${LIQ_REGLAGE_LIBELLES[k]} : indiquez un nombre.`, champ: k };
    if (!liqReglageOk(k, num(t))) return { msg: `${LIQ_REGLAGE_LIBELLES[k]} : de ${b[0]} à ${b[1]} g/L.`, champ: k };
  }
  const D = (s && s.dosages) || {};
  for (const m of EFF_DOSAGES) {
    const t = D[m.id]; if (!hasNum(t)) return { msg: `Dose proposée pour « ${m.label} » : indiquez un nombre.`, champ: `dosage:${m.id}` };
    if (!liqDosageOk(m.id, num(t))) return { msg: m.id === 'brut_nature' ? 'Brut nature : sans sucre ajouté, la dose proposée est 0 g/L.' : `Dose proposée pour « ${m.label} » : ${liqDosageTexte(m.id)}.`, champ: `dosage:${m.id}` };
  }
  return null;
}
// enregistrement : champs non envoyés repris des réglages en vigueur ; champs inconnus d'une version plus récente gardés
function liqReglageSet(db, s, uid, maintenant) {
  const R0 = liqReglage(db); const x = s || {}; const S = { ...R0, ...x, dosages: { ...R0.dosages, ...(x.dosages || {}) } };
  const pb = liqReglageControle(S); if (pb) return fail(pb.msg, { champ: pb.champ });
  const av = (db.settings || {}).liqueurs || {}; const o = { ...av, dosages: { ...(av.dosages || {}) } };
  Object.keys(LIQ_REGLAGE_DEFAUT).forEach((k) => { o[k] = num(S[k]); }); EFF_DOSAGES.forEach((m) => { o.dosages[m.id] = num(S.dosages[m.id]); });
  o.par = uid || ''; o.le = maintenant || new Date().toISOString();
  db.settings = db.settings || {}; db.settings.liqueurs = o; return okr({ reglage: liqReglage(db) });
}
const liqReglageRetablir = (db, uid, maintenant) => liqReglageSet(db, { ...LIQ_REGLAGE_DEFAUT, dosages: Object.fromEntries(EFF_DOSAGES.map((m) => [m.id, liqDosageDefaut(m.id)])) }, uid, maintenant);

/* ---------- bilan des liqueurs d'une campagne ---------- */
const LIQ_BILAN_DEST = ['tirage', 'degorgement', 'enrichissement', 'autre'];
const LIQ_BILAN_DEST_LABELS = { tirage: 'Versée au tirage (mixtion, levain)', degorgement: 'Versée au dégorgement', enrichissement: 'Versée à l’enrichissement', autre: 'Autres utilisations' };
const liqBilanDest = (op) => { if (!op) return 'autre'; if (op.type === 'degorgement') return 'degorgement'; if (op.type === 'tirage' || op.type === 'assemblage' || op.type === 'preparation' || op.type === 'alimentation') return 'tirage'; if (op.type === 'intrant') return 'enrichissement'; return 'autre'; };
const liqBilanVide = () => ({ ouv: 0, prepare: 0, vinFonte: 0, sucreKg: 0, mcrL: 0, verse: { tirage: 0, degorgement: 0, enrichissement: 0, autre: 0 }, vide: 0, clo: 0, n: 0 });
// c = { debut, fin } → { types: { ptype: B }, total: B } ; vide = ouverture + préparé − versé − clôture (vidées, pertes, écarts de mesure)
function liqBilan(db, c) {
  const R0 = getR(db, addDays(c.debut, -1)); const R1 = getR(db, c.fin); const inC = (d) => d >= c.debut && d <= c.fin;
  const types = {}; LIQ_PTYPES.forEach((t) => { types[t] = liqBilanVide(); }); const P = R1.preps || {}; const typeDe = (id) => ((P[id] || (R0.preps || {})[id] || {}).ptype);
  Object.values(R0.preps || {}).forEach((p) => { if (liqEstType(p.ptype)) types[p.ptype].ouv += Math.max(0, num(p.remaining)); });
  Object.values(P).forEach((p) => { if (liqEstType(p.ptype)) types[p.ptype].clo += Math.max(0, num(p.remaining)); });
  const opsById = {}; (db.ops || []).forEach((o) => { if (o && o.id) opsById[o.id] = o; });
  (db.ops || []).forEach((o) => {
    if (!o || !inC(o.date)) return;
    if (o.type === 'preparation' && liqEstType(o.ptype)) { const B = types[o.ptype]; const fo = liqFonteDe(o); B.prepare += num(o.volL); B.n += 1; B.vinFonte += o.sourcePortionId ? num(o.sourceVolL) : 0; B.sucreKg += o.ptype === 'liqueur_chaptal' || fo.base !== 'mcr' ? num(fo.sucreKg) : 0; B.mcrL += num(fo.mcrL); }
    if (o.type === 'alimentation' && liqEstType(typeDe(o.prepId))) { const B = types[typeDe(o.prepId)]; const vin = o.sourcePortionId ? num(o.sourceVolL) : 0; B.prepare += vin + sum(Array.isArray(o.prepUses) ? o.prepUses : [], (u) => num(u && u.volL)) + num(o.eauL) + num(o.autreL); B.vinFonte += vin; }
  });
  (R1.prepUse || []).forEach((u) => { if (!inC(u.date)) return; const t = typeDe(u.prepId); if (!liqEstType(t)) return; types[t].verse[liqBilanDest(opsById[u.opId])] += num(u.volL); });
  const total = liqBilanVide();
  LIQ_PTYPES.forEach((t) => { const B = types[t]; const v = sum(LIQ_BILAN_DEST, (d) => B.verse[d]); B.vide = B.ouv + B.prepare - v - B.clo; ['ouv', 'prepare', 'vinFonte', 'sucreKg', 'mcrL', 'vide', 'clo', 'n'].forEach((k) => { total[k] += B[k]; }); LIQ_BILAN_DEST.forEach((d) => { total.verse[d] += B.verse[d]; }); });
  return { types, total };
}
const liqBilanUtile = (B) => !!B && (B.n > 0 || Math.abs(B.ouv) > 0.005 || Math.abs(B.clo) > 0.005 || LIQ_BILAN_DEST.some((d) => B.verse[d] > 0.005));
// lignes du bilan (L, kg) : [{ id, label, cle, kind: open | plus | minus | info | total }]
function liqBilanLignes() {
  return [{ id: 'ouv', label: 'Stock de liqueurs au début', kind: 'open' }, { id: 'prepare', label: 'Liqueurs préparées (fontes, ajouts)', kind: 'plus' },
    { id: 'vinFonte', label: 'dont vin ou moût de fonte pris aux lots', kind: 'info' }, { id: 'sucreKg', label: 'Sucre des fontes (kg)', kind: 'info', kg: true }, { id: 'mcrL', label: 'MCR des fontes', kind: 'info' },
    ...LIQ_BILAN_DEST.map((d) => ({ id: `verse.${d}`, label: LIQ_BILAN_DEST_LABELS[d], kind: 'minus' })), { id: 'vide', label: 'Vidées, pertes et écarts de mesure', kind: 'minus' }, { id: 'clo', label: 'Stock de liqueurs à la fin', kind: 'total' }];
}
const liqBilanValeur = (B, id) => (id.startsWith('verse.') ? B.verse[id.slice(6)] : B[id]);

/* ---------- fiche de fonte imprimable ---------- */
// prepId → données de la fiche : recette, quantités, vin de fonte, ingrédients avec leurs lots, cuve, opérateurs
function liqFicheFonte(db, R, prepId) {
  const op = (db.ops || []).find((o) => o && o.type === 'preparation' && o.prepId === prepId); if (!op) return null;
  const p = (R.preps || {})[prepId] || {}; const fo = liqFonteDe(op); const k = hasNum(fo.volSucreLkg) ? num(fo.volSucreLkg) : sucreVolPhysique(db);
  const src = op.sourcePortionId ? (R.portions || {})[op.sourcePortionId] : null; const lotVin = src ? src.lotId : (R.prepLots && R.prepLots[prepId] || [])[0];
  const lot = lotVin ? (R.lots || {})[lotVin] || (db.lots || []).find((l) => l && l.id === lotVin) : null;
  const ingredients = (Array.isArray(op.lignes) ? op.lignes : []).filter((l) => l && l.produitId).map((l) => {
    const pr = (db.produits || []).find((x) => x && x.id === l.produitId) || {}; const a = l.arrivageId ? (db.arrivages || []).find((x) => x && x.id === l.arrivageId) : null;
    const f = a && a.fournisseurId ? (db.fournisseurs || []).find((x) => x && x.id === a.fournisseurId) : null;
    return { produit: pr.nom || '—', qty: num(l.qty), unite: pr.unite || '', numLot: a ? a.numLot || '' : '', ddm: a ? a.dluo || a.ddm || '' : '', fournisseur: (f && f.nom) || pr.fournisseur || '' };
  });
  (Array.isArray(op.prepUses) ? op.prepUses : []).filter((u) => u && u.prepId).forEach((u) => { const q = (R.preps || {})[u.prepId] || {}; ingredients.push({ produit: `Préparation ${q.code || ''}`.trim(), qty: num(u.volL), unite: 'L', numLot: q.code || '', ddm: '', fournisseur: '' }); });
  const base = op.ptype === 'liqueur_exp' ? (fo.base === 'mcr' ? 'mcr' : 'saccharose') : op.ptype === 'liqueur_chaptal' ? (fo.methode || 'liqueur_mout') : 'saccharose';
  const cid = op.contenantId || p.contenantId;
  return { prepId, opId: op.id, code: op.code || p.code || '', ptype: op.ptype, type: PREP_TYPES[op.ptype] || op.ptype, date: op.date, heure: op.heure || '', qualif: op.qualifId || p.qualif || '',
    alertes: liqControle(op), titreReel: liqTitrePerime(op), // 0.204.0-alpha.1 (audit L4-04)
    titreGL: hasNum(fo.titreGL) ? num(fo.titreGL) : null, teneurGL: hasNum(fo.teneurGL) ? num(fo.teneurGL) : null, base, volL: num(op.volL), sucreKg: hasNum(fo.sucreKg) ? num(fo.sucreKg) : null, mcrL: hasNum(fo.mcrL) ? num(fo.mcrL) : null,
    mcrTeneurGL: hasNum(fo.mcrTeneurGL) ? num(fo.mcrTeneurGL) : null, augmentationL: hasNum(fo.sucreKg) ? num(fo.sucreKg) * k : null, k, sMout: hasNum(fo.sMout) ? num(fo.sMout) : null,
    vin: src || op.sourcePortionId ? { contenant: src ? contName(db, src.contenantId) : '', lot: lot ? lot.code || '' : '', volL: num(op.sourceVolL) } : null,
    vinPrevuL: hasNum(fo.vinL) ? num(fo.vinL) : null, tavVin: hasNum(fo.tavVin) ? num(fo.tavVin) : null, tavLiqueur: hasNum(fo.tavLiqueur) ? num(fo.tavLiqueur) : null,
    densite: hasNum(fo.densite20) ? num(fo.densite20) : hasNum(fo.densite) ? num(fo.densite) : null, cuve: cid ? contName(db, cid) : '', ingredients,
    operateurs: typeof operateursNoms === 'function' ? operateursNoms(db, op.operateurs) : '', notes: [op.notes, fo.notes].filter(Boolean).join(' — ') };
}
