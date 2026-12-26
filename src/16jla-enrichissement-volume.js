/* ============ ENRICHISSEMENT : VOLUME ENTRÉ EN CUVE, CUMUL, VALEURS GARDÉES (0.204.0-alpha.1, audit L4-01, L4-03, L4-04, L5-09) ============
   Décision E de l'exploitation (26/12/2026) : le volume du sucre ou du MCR entre au stock de la cuve.
   - même mécanisme que le mutage : un jaugeage d'ajout lié (sousType « ajout_enrichissement », op.recalageId), placé juste APRÈS
     l'enrichissement ; recalage = { avantL, pour: 'mutage', cause: 'enrichissement', opId, ajoutL } — `pour: 'mutage'` est la marque
     « ajout relatif » lue par toutes les versions depuis 0.58 : une version antérieure rejoue donc les mêmes volumes ;
   - volume d'après les produits réellement saisis (saccharose × L/kg du profil, MCR et moût concentré en litres), jamais d'après le calcul ;
     la liqueur de chaptalisation versée ajoutait déjà le sien ;
   - un enrichissement déjà enregistré garde ses volumes : rien à l'ouverture ; il ne suit la règle que si sa date, sa cuve ou ses
     quantités changent, ou sur demande (op.enrichissement.compteVolume, bouton du formulaire) ;
   - tout ajout de sucre ou de moût concentré à un moût ou à un vin en fermentation compte comme enrichissement, quelle que soit
     l'opération (L5-09), sauf mutage, cuve close et édulcoration ;
   - R.enrichis[op.id] = { portionId, lotId, contenantId, avantL, liqL, sucreKg, mcrL, ajoutL, ecart, declare } et R.volAjouts[jaugeage] =
     { avantL, apresL } : rejoués, jamais gardés ; le cumul (% vol) suit chaque cuve comme les doses (clé « @enr » de R.concP). */
const ENR_SOUS_TYPE = 'ajout_enrichissement';
const ENR_MOTIF = 'Volume apporté par l’enrichissement';
// opérations qui peuvent apporter du sucre à un moût ; volume ajouté par un jaugeage lié pour les seules opérations sur place
const ENR_TYPES = ['intrant', 'suivi', 'froid', 'filtration', 'transfert', 'soutirage', 'debourbage'];
const ENR_TYPES_VOLUME = ['intrant', 'suivi'];
const ENR_VOL_PAR_TAV_ALERTE = 1.2; // % par % vol : les tables donnent 1,10 à 1,20 avec du saccharose (12 % vol visés et moins) — au-delà seulement, l'alerte des 1,12 % sort
const ENR_ECART_VOL_L = 1; // L : le volume noté à la saisie est arrondi au litre
const enrDeclare = (o) => !!o && o.type === 'intrant' && (o.sousType === 'enrichissement' || (!!o.enrichissement && typeof o.enrichissement === 'object'));
const enrExclu = (o) => !o || !ENR_TYPES.includes(o.type) || !!o.mutage || o.sousType === 'mutage' || !!o.cuveClose || /cuve_close|prise_mousse|edulcor/.test(String(o.sousType || ''));
// classe d'un produit : 'sucre' | 'mcr' | '' (mêmes règles que le registre de détention), gardée tant que la fiche ne change pas
const ENR_CLASSES = new WeakMap();
function enrClasse(p) {
  if (!p || typeof p !== 'object') return ''; const m = ENR_CLASSES.get(p); if (m && m.nom === p.nom && m.categorie === p.categorie && m.composes === p.composes) return m.v;
  const c = regExDetentionClasse(p); const v = c === 'saccharose' ? 'sucre' : c === 'mcr' || c === 'mout_concentre' ? 'mcr' : ''; ENR_CLASSES.set(p, { nom: p.nom, categorie: p.categorie, composes: p.composes, v }); return v;
}
// sucre et MCR des lignes d'intrants d'une opération → { sucreKg, mcrL, liqL, ajoutL, inconnus (unité non convertible) } ; prodDe : accès à un produit
function enrApport(db, op, prodDe) {
  const de = prodDe || ((id) => (db.produits || []).find((x) => x && x.id === id)); const out = { sucreKg: 0, mcrL: 0, liqL: 0, ajoutL: 0, inconnus: [] };
  (Array.isArray(op && op.lignes) ? op.lignes : []).forEach((l) => { if (!l || !l.produitId || !(num(l.qty) > 0)) return; const p = de(l.produitId); const c = enrClasse(p); if (!c) return;
    const u = String(p.unite || '').toLowerCase(); const k = c === 'sucre' ? LIQ_UNITES_SUCRE[u] : LIQ_UNITES_MCR[u]; if (!k) { if (!out.inconnus.includes(p.nom)) out.inconnus.push(p.nom); return; }
    if (c === 'sucre') out.sucreKg += num(l.qty) / k; else out.mcrL += num(l.qty) / k; });
  out.liqL = sum((Array.isArray(op && op.prepUses) ? op.prepUses : []).filter((u) => u && u.prepId), (u) => num(u.volL));
  out.ajoutL = Math.round((out.sucreKg * sucreVolPhysique(db) + out.mcrL) * 100) / 100; return out;
}
// hausse de TAV réellement apportée (% vol), d'après les tables inversées (inversion et dilution comprises) ; sucres du moût inconnus :
// déduits du TAV visé réglé
function enrTavApport(db, volL, ap, e) {
  const V = num(volL); if (!(V > 0)) return null; const g = chaptalReglages(db); const c = num(g.sucresTap) || 16.83; const x = e || {}; const kT = sucreVolPhysique(db);
  const T = num(x.teneur) > 0 && ap.mcrL > 0 ? num(x.teneur) : LIQ_MCR_TENEUR_DEFAUT; const TL = num(x.teneur) > 0 ? num(x.teneur) : num(x.titre) || LIQ_CHAPTAL_TITRE_DEFAUT.liqueur_mout;
  const apport = ap.sucreKg * 1000 / 0.94 + ap.mcrL * T + (enrDeclareLiq(x) ? ap.liqL * TL : 0); const Vf = V + ap.sucreKg / 0.94 * kT + ap.mcrL + (enrDeclareLiq(x) ? ap.liqL : 0); if (!(apport > 0)) return null;
  const S0 = hasNum(x.tap) && num(x.tap) > 0 ? num(x.tap) * c : Math.max(0, (num(g.tav) || 10.5) * c * Vf / V - apport / V); const S1 = (S0 * V + apport) / Vf;
  return { avant: S0 / c, apres: S1 / c, ecart: Math.max(0, (S1 - S0) / c) };
}
const enrDeclareLiq = (e) => !!e && (e.methodeSaisie === 'liqueur' || !!e.prepId);
// ajout vu par le rejeu : enrichissement déclaré, ou sucre versé dans un moût ou un vin en fermentation → fiche R.enrichis (null sinon)
function enrRejeu(db, R, op, tg, prodDe) {
  if (enrExclu(op) || !tg || !(tg.vol > 0)) return null; const dec = enrDeclare(op); const L = Array.isArray(op.lignes) ? op.lignes : []; if (!dec && !L.length) return null;
  const ap = enrApport(db, op, prodDe); if (!dec) { if (!(ap.sucreKg > 0 || ap.mcrL > 0)) return null; const ph = stadePhase(db, (R.lots[tg.lotId] || {}).stade); if (ph !== 'mout' && ph !== 'ferm') return null; }
  const e = op.enrichissement && typeof op.enrichissement === 'object' ? op.enrichissement : {}; const vis = hasNum(e.tap) && hasNum(e.tav) && num(e.tav) > num(e.tap) ? num(e.tav) - num(e.tap) : null; const reel = vis === null ? enrTavApport(db, tg.vol, ap, e) : null;
  return { portionId: tg.portionId, lotId: tg.lotId, contenantId: tg.contenantId, avantL: tg.vol, liqL: ap.liqL, sucreKg: ap.sucreKg, mcrL: ap.mcrL, ajoutL: ap.ajoutL, inconnus: ap.inconnus, ecart: vis !== null ? vis : reel ? reel.ecart : 0, declare: dec };
}
// cumul des enrichissements d'une cuve (% vol) dans un état rejoué ; d'un lot : sa cuve la plus chargée
const enrCumulCuve = (R, portionId) => num((((R && R.concP) || {})[((R && R.alias) || {})[portionId] || portionId] || {})['@enr']);
const enrCumulLot = (R, lotId) => num((((R && R.conc) || {})[lotId] || {})['@enr']);
// limite de la zone (% vol) d'un lot : réglage, ou vignoble d'origine quand il y en a plusieurs
const enrMaxLot = (db, R, lotId) => { const RR = typeof lotRegions === 'function' && profilMulti(db) ? lotRegions(db, R, lotId) : []; return num(chaptalMaxPour(db, RR)); };
// alerte de conformité du lot : enrichissements cumulés au-delà de la limite
function enrConformite(db, R, lotId) { const v = enrCumulLot(R, lotId); if (!(v > 0)) return null; const max = enrMaxLot(db, R, lotId); return max > 0 && v > max + 0.02 ? { type: 'enrichissement', valeur: Math.round(v * 100) / 100, max, unite: '% vol', aVerifier: true } : null; }

/* ---------- jaugeage d'ajout lié ---------- */
const enrAjoutDe = (db, op) => { const r = op && op.recalageId ? (db.ops || []).find((o) => o && o.id === op.recalageId) : null; return r && r.recalage && r.recalage.cause === 'enrichissement' ? r : null; };
// identifiants à écarter d'un état « avant l'opération » : les opérations et leurs volumes d'enrichissement
const enrIdsLies = (db, ids) => { if (!ids.length) return ids; const S = new Set(ids); const plus = (db.ops || []).filter((o) => o && S.has(o.id) && o.recalageId && enrAjoutDe(db, o)).map((o) => o.recalageId); return plus.length ? [...ids, ...plus] : ids; };
const enrEmpreinte = (o) => JSON.stringify([o.date, o.portionId || '', (Array.isArray(o.lignes) ? o.lignes : []).filter((l) => l && l.produitId).map((l) => [l.produitId, num(l.qty)])]);
// place juste après une opération dans la journée
function opSeqApres(db, date, seq, sauf) {
  const ex = new Set((sauf || []).filter(Boolean)); let m = null; (db.ops || []).forEach((o) => { if (o && o.date === date && !ex.has(o.id) && num(o.seq) > seq && (m === null || num(o.seq) < m)) m = num(o.seq); });
  return m === null ? seq + 0.5 : (m + seq) / 2;
}
// appelé par opSave (op déjà dans db.ops) : crée, corrige ou retire le jaugeage d'ajout
function enrVolAppliquer(db, op, old) {
  const rec = enrAjoutDe(db, old) || enrAjoutDe(db, op); const retirer = () => { if (!rec) return; db.ops = db.ops.filter((o) => o !== rec); delete op.recalageId; };
  if (enrExclu(op) || !ENR_TYPES_VOLUME.includes(op.type)) return retirer();
  const e = op.enrichissement && typeof op.enrichissement === 'object' ? op.enrichissement : null; const ap = enrApport(db, op); if (!(ap.ajoutL > 0)) return retirer();
  // enregistré avant la règle et corrigé sans toucher à la date, à la cuve ni aux quantités : ses volumes restent ceux d'aujourd'hui
  if (old && !rec && !(e && e.compteVolume) && enrEmpreinte(old) === enrEmpreinte(op)) return undefined;
  const R = replay({ ...db, ops: db.ops.filter((o) => o && o !== rec && !(o.date === op.date && num(o.seq) > num(op.seq))) }, op.date); const x = R.enrichis[op.id]; if (!x) return retirer();
  const avant = x.avantL + x.liqL; const seq = opSeqApres(db, op.date, num(op.seq), [op.id, rec && rec.id]);
  const n = { ...(rec || {}), id: rec ? rec.id : nid(db, 'op'), seq, type: 'jaugeage', sousType: ENR_SOUS_TYPE, date: op.date, heure: op.heure || '', portionId: x.portionId, volMesure: Math.round((avant + ap.ajoutL) * 100) / 100, motif: ENR_MOTIF,
    recalage: { avantL: Math.round(avant * 10) / 10, pour: 'mutage', cause: 'enrichissement', opId: op.id, ajoutL: ap.ajoutL }, operateurs: Array.isArray(op.operateurs) ? [...op.operateurs] : [], av: Math.max(APP_NUM, rec ? num(rec.av) : 0) };
  if (rec) db.ops = db.ops.filter((o) => o !== rec); db.ops.splice(db.ops.indexOf(op) + 1, 0, n); op.recalageId = n.id; return n;
}
// une opération d'enrichissement d'avant dont le volume n'est pas au stock (produits sucrants saisis, aucun jaugeage lié)
const enrSansVolume = (db, op) => !!op && !enrExclu(op) && enrDeclare(op) && !enrAjoutDe(db, op) && enrApport(db, op).ajoutL > 0;

/* ---------- valeurs gardées comparées au rejeu (L4-04) ---------- */
// volumes d'une opération avec son jaugeage d'ajout (mutage : avant l'opération, enrichissement : après) → { avantL, apresL } ou null
function opVolumesAjout(R, op) {
  const j = op && op.recalageId ? ((R && R.volAjouts) || {})[op.recalageId] : null; const x = op ? ((R && R.enrichis) || {})[op.id] : null;
  if (x) return { avantL: x.avantL, apresL: j ? j.apresL : x.avantL + x.liqL, ajoute: !!j }; return j ? { avantL: j.avantL, apresL: j.apresL, ajoute: true } : null;
}
// valeurs notées à la saisie qui ne tiennent plus après une correction en amont → [{ cle, garde, actuel, unite }] ([] : rien à recalculer)
function opValeursPerimees(db, R, op) {
  const v = opVolumesAjout(R, op); const out = []; if (!op || !v) return out; const p = (cle, garde, actuel, unite) => out.push({ cle, garde: num(garde), actuel, unite });
  if (op.mutage && typeof op.mutage === 'object') {
    const m = op.mutage; if (!hasNum(m.volAvantL) || Math.abs(num(m.volAvantL) - v.avantL) <= 0.5) return out;
    p('volume', m.volAvantL, Math.round(v.avantL * 10) / 10, 'L'); const c = mutageCalcul({ volL: v.avantL, tav: m.tav, sucres: m.sucres, titre: m.titre, alcoolL: m.alcoolL }, db);
    if (c.ok) { if (hasNum(m.tavObtenu)) p('tavObtenu', m.tavObtenu, c.tavObtenu, '% vol'); if (hasNum(m.tavTotal) && c.tavTotal !== null) p('tavTotal', m.tavTotal, c.tavTotal, '% vol'); } return out;
  }
  const e = op.enrichissement; if (!e || typeof e !== 'object' || !(num(e.volL) > 0) || Math.abs(num(e.volL) - v.avantL) <= ENR_ECART_VOL_L) return out;
  p('volume', e.volL, Math.round(v.avantL * 10) / 10, 'L'); if (hasNum(e.volFinalL)) p('volFinal', e.volFinalL, Math.round(enrichVolFinal(db, op, v.avantL, R) * 10) / 10, 'L');
  const t = hasNum(e.tap) && hasNum(e.tav) ? enrTavApport(db, v.avantL, enrApport(db, op), e) : null; if (t) p('tav', e.tav, Math.round(t.apres * 100) / 100, '% vol'); return out;
}
const OP_PERIMEES_NOMS = { volume: 'Volume de la cuve', volFinal: 'Volume final', tav: 'TAV après l’ajout', tavObtenu: 'TAV obtenu', tavTotal: 'TAV total' };
// titre réel d'une liqueur au saccharose d'après sa recette (g/L) quand il s'écarte du titre noté ; null sinon
function liqTitrePerime(o) {
  const fo = liqFonteDe(o); if (!o || fo.base === 'mcr' || fo.methode === 'liqueur_mout') return null; const v = num(o.volL); const s = num(fo.sucreKg); const t = num(fo.titreGL); if (!(v > 0 && s > 0 && t > 0)) return null;
  const r = s * 1000 / v; return Math.abs(r - t) > t * LIQ_ECART_VOL_PCT / 100 ? Math.round(r * 10) / 10 : null;
}
