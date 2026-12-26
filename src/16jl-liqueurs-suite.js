/* ============ LIQUEURS D'EXPÉDITION ET DE CHAPTALISATION, ENRICHISSEMENT RELIÉ (0.110.0-alpha.1 ; 0.112.0-alpha.1 : plafond de SO₂ selon la mention) ============
   Étude docs/etude-liqueurs/RAPPORT.md, décisions de l'exploitation du 13/12/2026 :
   - liqueur d'expédition (Dégorgement › Liqueurs d'expédition, formulaire propre) : base sucrée saccharose ou moût concentré rectifié
     (MCR), vin de réserve, SO₂ et intrants autorisés ; le distillat de vin reste un intrant ordinaire, signalé ; titre, TAV de la liqueur
     gardés (op.fonte) ; au dégorgement : titre repris, sucre résiduel du vin (dernière analyse) déduit, mention proposée avec la tolérance
     de ± 3 g/L, alertes (hausse de TAV ≤ 0,5 % vol, SO₂ total ≤ 185 mg/L, volume ajouté de la formule du cahier AOC Champagne) ;
   - liqueur de chaptalisation (Vinification › Opérations & Assemblages › Liqueurs de chaptalisation) : liqueur de moût (600 ou 700 g/L)
     ou de vin (500 ou 613,5 g/L) des tables de chaptalisation, cuve à part ; ou préparée directement dans la cuve à enrichir (sucre dissous
     dans une partie de son moût puis réincorporé), en une seule saisie d'enrichissement ;
   - enrichissement : ne prend que des liqueurs de chaptalisation, quantité d'après les tables, sucre apporté, TAV visé et volume final
     recalculés et modifiables, registre juste ; alertes (zone viticole, 13 % vol après prise de mousse et 1,12 % de volume par % vol en
     Champagne) ; pas de déclaration d'intention (choix de l'exploitation) ; 0.111.0-alpha.1 : plus d'alerte de date limite (choix de l'exploitation).
   Les contrôles réglementaires sont des alertes, jamais des refus. */

/* ---------- liqueur d'expédition : recette ---------- */
const LIQ_EXP_BASES = [['saccharose', 'Saccharose (sucre)'], ['mcr', 'Moût concentré rectifié (MCR)']];
const LIQ_EXP_TITRE_DEFAUT = 600; // g/L, repère courant (fiches de fonte)
const LIQ_MCR_TENEUR_DEFAUT = 844; // g/L de sucres d'un MCR à 63 °Brix (tables de chaptalisation du Comité Champagne)
const LIQ_UNITES_MCR = { l: 1, ml: 1000, hl: 0.01 };
const LIQ_EXP_TAV_MAX = 0.5; // % vol : hausse du TAV acquis par la liqueur d'expédition (règlement (UE) 2019/934, annexe II, A, 6)
const LIQ_EXP_SO2_MAX = 185; // mg/L : SO₂ total des vins mousseux de qualité (règlement (UE) 2019/934, annexe I, B)
const LIQ_EXP_TOLERANCE_GL = 3; // g/L : tolérance de la mention de dosage (règlement délégué (UE) 2019/33, annexe III)
const LIQ_EXP_VOL_A = 1.266; const LIQ_EXP_VOL_S = 0.0666; // V % = 1,266 A + 0,0666 S (cahier des charges AOC Champagne, IX 2° f)
const LIQ_DISTILLAT_RE = /distillat|eau.de.vie|brandy|cognac|fine champagne|marc de champagne|alcool vinique|alcool neutre/i;

// recette d'une liqueur d'expédition : e = { volL | sucreKg, titreGL, base, mcrTeneurGL, k } → okr({ volL, sucreKg, vinL, mcrL, augmentationL, titreGL })
function liqExpRecette(e) {
  const x = e || {}; const t = num(x.titreGL) || LIQ_EXP_TITRE_DEFAUT;
  if (x.base !== 'mcr') { const r = liqRecette(x.sucreKg > 0 ? { sucreKg: x.sucreKg } : { volL: x.volL }, t, x.k); return r.ok ? okr({ ...r, mcrL: 0, base: 'saccharose' }) : r; }
  const S = num(x.mcrTeneurGL) > 0 ? num(x.mcrTeneurGL) : LIQ_MCR_TENEUR_DEFAUT; const V = num(x.volL);
  if (!(V > 0)) return fail('Indiquez le volume de liqueur.'); if (t >= S) return fail(`Titre impossible avec ce MCR (${fmt(S, 0)} g/L de sucres) : il faut un titre plus bas.`);
  const mcrL = V * t / S; return okr({ volL: V, sucreKg: V * t / 1000, mcrL, vinL: V - mcrL, augmentationL: 0, titreGL: t, base: 'mcr' });
}
// TAV d'une liqueur (% vol) : vin de réserve × son TAV ÷ volume (le sucre et le MCR n'apportent pas d'alcool)
const liqTavLiqueur = (vinL, tavVin, volL) => (num(volL) > 0 && hasNum(tavVin) && num(vinL) >= 0 ? Math.round(num(vinL) * num(tavVin) / num(volL) * 100) / 100 : null);
// distillat de vin cité dans les ingrédients (intrant ordinaire, signalé)
const liqDistillatDans = (db, lignes) => (Array.isArray(lignes) ? lignes : []).some((l) => l && l.produitId && LIQ_DISTILLAT_RE.test(String(((db.produits || []).find((p) => p.id === l.produitId) || {}).nom || '')));
// ligne d'intrant du MCR d'une fonte : { ligne } | { erreur } | null
function liqLigneMcr(db, fo) {
  if (!fo || fo.base !== 'mcr' || !fo.sucreProduitId) return null; const p = (db.produits || []).find((x) => x && x.id === fo.sucreProduitId); if (!p) return { erreur: 'MCR de la fonte introuvable dans les intrants.' };
  const k = LIQ_UNITES_MCR[String(p.unite || '').toLowerCase()]; if (!k) return { erreur: `${p.nom} n’est pas compté en L ou en mL : notez le MCR dans les autres ingrédients.` };
  if (!(num(fo.mcrL) > 0)) return { erreur: 'Indiquez le volume de MCR de la fonte.' };
  return { ligne: { produitId: p.id, arrivageId: fo.sucreArrivageId || '', qty: Math.round(num(fo.mcrL) * k * 1000) / 1000 } };
}
// MCR proposés : produits comptés en L ou mL dont le nom parle de MCR ou de moût concentré
const liqMcrProposes = (db) => (db.produits || []).filter((p) => p && p.actif !== false && LIQ_UNITES_MCR[String(p.unite || '').toLowerCase()] && /\bmcr\b|concentr/i.test(String(p.nom || '')));
// SO₂ d'une préparation (mg/L) : dernière analyse, sinon calculé d'après ses ingrédients et son vin (état rejoué)
function liqSo2Prep(db, R, prepId, date) {
  const a = liqSo2Analyse(db, prepId, date); if (a != null) return { v: a, source: 'analyse' };
  const c = ((R && R.concPrep) || {})[prepId]; if (c && hasNum(c['@so2'])) return { v: Math.round(num(c['@so2']) * 10 * 10) / 10, source: 'calcul' };
  return R && R.preps && R.preps[prepId] ? { v: 0, source: 'calcul' } : null; // préparation connue sans SO₂ (ni vin sulfité ni produit sulfité)
}

/* ---------- au dégorgement : sucre résiduel, mL par flacon, mention, alertes ---------- */
// nom de la cuve analysée quand ce n'est pas la cuve visée (0.204.0-alpha.1, audit L4-10) ; '' sinon
const analyseAutreCuve = (db, a, contId) => (a && a.contenantId && a.contenantId !== contId ? contName(db, a.contenantId) : '');
// dernière valeur d'un paramètre analysé pour un lot à une date
function liqDerniereValeur(db, lotId, param, date) {
  let best = null; (db.analyses || []).forEach((a) => { if (!a || a.lotId !== lotId || (date && a.date > date) || !a.valeurs || !hasNum(a.valeurs[param])) return; if (!best || a.date >= best.date) best = { date: a.date, v: num(a.valeurs[param]) }; });
  return best;
}
// 0.112.0-alpha.1 — plafond de SO₂ total du vin fini selon sa teneur en sucre (dosage, donc mention) et les labels du lot : plafond de la
// revendication et du référentiel au palier de ces sucres (refSo2Palier : Demeter 70 → 100 dès 12 g/L, Biodyvin 96 → 104 au-delà de 15 g/L ;
// UE 185 et bio UE 155 sans palier pour les vins mousseux) ; 185 mg/L (UE, vins mousseux de qualité) à défaut de lot ou de plafond
// → { valeur, source: 'ue' | 'label' | 'revendication', label, qualifId, palier, sucres, aVerifier }
function liqSo2Plafond(db, R, lotId, sucres) {
  const S = hasNum(sucres) ? num(sucres) : null; const defaut = { valeur: LIQ_EXP_SO2_MAX, source: 'ue', label: 'ue', qualifId: '', palier: false, sucres: S, aVerifier: false };
  let p = null; try { p = lotId && typeof plafondSo2Lot === 'function' ? plafondSo2Lot(db, R, lotId, S != null ? { sucres: S } : null) : null; } catch (e) { p = null; }
  if (!p || !(num(p.valeur) > 0)) return defaut;
  let ref = p.referentiel ? p : null;
  if (!ref && p.exemple && typeof refSo2Plafonds === 'function') { // exemple de la revendication égal à un plafond du référentiel : décrit par ce référentiel
    try { const c0 = refSo2Contexte(db, R, lotId); const ctx = S != null ? { ...c0, sucres: S } : c0; ref = refSo2Plafonds(db, R, lotId, p.typeVin, false, ctx).filter((x) => x.valeur === num(p.valeur)).sort((a, b) => (a.referentiel === 'ue' ? 1 : 0) - (b.referentiel === 'ue' ? 1 : 0))[0] || null; } catch (e) { ref = null; }
  }
  const label = ref ? ref.referentiel : ''; const source = label === 'ue' ? 'ue' : label ? 'label' : 'revendication';
  return { valeur: num(p.valeur), source, label, qualifId: p.qualifId || '', palier: !!((ref && ref.palier) || p.palier), sucres: S, aVerifier: !!p.aVerifier && !(ref && !ref.aVerifier) };
}
// origine du plafond, dite entre parenthèses (texte d'avant gardé pour l'UE)
function liqSo2PlafondTexte(pl) {
  if (!pl || pl.source === 'ue') return 'règlement (UE) 2019/934, vins mousseux de qualité';
  if (pl.source === 'label') return refLabelNom(pl.label);
  return `plafond réglé pour la revendication ${qLabel(pl.qualifId)}`;
}
// Champagne pour un lot : son vignoble d'origine, sinon le profil
const liqLotChampagne = (db, R, lotId) => { const RR = typeof lotRegions === 'function' && lotId ? lotRegions(db, R, lotId) : []; return RR.length ? RR.includes('champagne') : profilAChampagne(db); };
// mentions voisines d'une teneur en sucre avec la tolérance de ± 3 g/L
function liqMentionVoisines(gL, opts) {
  if (!hasNum(gL)) return []; const g = num(gL); const m = effDosageMention(g, opts); if (!m) return [];
  return uniq([g - LIQ_EXP_TOLERANCE_GL, g + LIQ_EXP_TOLERANCE_GL].filter((x) => x >= 0).map((x) => effDosageMention(x, { sansAjout: false })).filter((x) => x && x.id !== m.id && x.id !== 'brut_nature').map((x) => x.label));
}
// e : { lotId, prepId, titreGL, doseGL, residuelGL, mlCol, contenanceL, date } → calcul du dégorgement (jamais un refus)
function liqDegorgement(db, R, e) {
  const x = e || {}; const cL = num(x.contenanceL) || 0.75; const titre = num(x.titreGL) > 0 ? num(x.titreGL) : (x.prepId ? degLiqueurTitre(db, x.prepId) : null);
  const resA = x.lotId ? liqDerniereValeur(db, x.lotId, 'sucres', x.date) : null; const res = hasNum(x.residuelGL) ? num(x.residuelGL) : null;
  const c = degLiqueurCalcul({ doseGL: x.doseGL, mlCol: x.mlCol, titreGL: titre, contenanceL: cL, residuelGL: res });
  const f = c.mlCol != null ? c.mlCol / (cL * 1000) : null; const S = c.mlCol != null && titre > 0 ? c.mlCol * titre / (cL * 1000) : null;
  const op = x.prepId ? (db.ops || []).find((o) => o && o.type === 'preparation' && o.prepId === x.prepId) : null; const fo = liqFonteDe(op);
  const tavLiq = hasNum(fo.tavLiqueur) ? num(fo.tavLiqueur) : null; const tavA = x.lotId ? liqDerniereValeur(db, x.lotId, 'tav', x.date) : null;
  const deltaTav = f != null && tavLiq != null && tavA ? Math.round(f * (tavLiq - tavA.v) * 1000) / 1000 : null;
  const so2Liq = x.prepId ? liqSo2Prep(db, R, x.prepId, x.date) : null; const so2A = x.lotId ? liqDerniereValeur(db, x.lotId, 'so2t', x.date) : null;
  const so2Apres = f != null && so2Liq && so2A ? Math.round(((1 - f) * so2A.v + f * so2Liq.v) * 10) / 10 : null;
  const k = sucreVolPhysique(db); // 0.204.0-alpha.1 (audit L4-09) : volume réellement ajouté = part de la liqueur qui n'est pas du vin (sucre, ou MCR en entier) ; recette inconnue : le sucre seul
  const horsVin = op && num(op.volL) > 0 && num(fo.vinL) > 0 && num(fo.vinL) < num(op.volL) ? (num(op.volL) - num(fo.vinL)) / num(op.volL) : null;
  const sucreVolPct = S != null ? Math.round((fo.base === 'mcr' && horsVin != null ? f * horsVin * 100 : S * k / 10) * 1000) / 1000 : null;
  const volAutorisePct = S != null ? Math.round((LIQ_EXP_VOL_A * Math.max(0, deltaTav || 0) + LIQ_EXP_VOL_S * S) * 1000) / 1000 : null;
  const champagne = liqLotChampagne(db, R, x.lotId); const mention = hasNum(c.doseGL) ? effDosageMention(c.doseGL, { sansAjout: !(S > 0) }) : null;
  const alertes = [];
  if (deltaTav != null && deltaTav > LIQ_EXP_TAV_MAX + 1e-9) alertes.push(`La liqueur ajoute ${fmt(deltaTav, 2)} % vol au vin, au-delà de ${fmt(LIQ_EXP_TAV_MAX, 1)} % vol (règlement (UE) 2019/934).`);
  const so2Plafond = x.lotId ? liqSo2Plafond(db, R, x.lotId, hasNum(c.doseGL) ? c.doseGL : null) : null; // 0.112.0-alpha.1 : selon la mention
  const plMax = so2Plafond ? so2Plafond.valeur : LIQ_EXP_SO2_MAX;
  if (so2Apres != null && so2Apres > plMax + 1e-9) alertes.push(`SO₂ total prévu ${fmt(so2Apres, 0)} mg/L après la liqueur : au-delà de ${fmt(plMax, 0)} mg/L (${liqSo2PlafondTexte(so2Plafond)}).`);
  if (champagne && sucreVolPct != null && volAutorisePct != null && sucreVolPct > volAutorisePct + 1e-6) alertes.push(`Volume ajouté par la liqueur, hors vin : ${fmt(sucreVolPct, 2)} % : au-delà des ${fmt(volAutorisePct, 2)} % de la formule du cahier des charges AOC Champagne (1,266 A + 0,0666 S).`);
  if (fo && liqDistillatDans(db, (op || {}).lignes) && deltaTav == null) alertes.push('Liqueur avec du distillat de vin : vérifiez que la hausse du TAV reste sous 0,5 % vol (TAV du vin ou de la liqueur inconnu).');
  return { titreGL: titre, contenanceL: cL, doseGL: c.doseGL, mlCol: c.mlCol, deduit: c.deduit, residuelGL: res, residuelAnalyse: resA, sucreAjouteGL: S, fraction: f, tavLiqueur: tavLiq, tavVin: tavA, deltaTav, so2Liqueur: so2Liq, so2Vin: so2A, so2Apres,
    so2Plafond, sucreVolPct, volAutorisePct, champagne, mention, mentionsVoisines: hasNum(c.doseGL) ? liqMentionVoisines(c.doseGL, { sansAjout: !(S > 0) }) : [], alertes };
}

/* ---------- liqueur de chaptalisation : recette ---------- */
const LIQ_CHAPTAL_METHODES = ['liqueur_mout', 'liqueur_vin']; // méthodes des tables (CHAPTAL_METHODES) qui se préparent en cuve
const LIQ_CHAPTAL_TITRE_DEFAUT = { liqueur_mout: 600, liqueur_vin: 500 };
// e : { methode, titreGL (nominal des tables), volL, sMout (sucres du moût, g/L), k } → okr({ volL, sucreKg, baseL, augmentationL, titreGL, teneurGL, methode })
function liqChaptalRecette(db, e) {
  const x = e || {}; const m = LIQ_CHAPTAL_METHODES.includes(x.methode) ? x.methode : 'liqueur_mout'; const t = num(x.titreGL) > 0 ? num(x.titreGL) : LIQ_CHAPTAL_TITRE_DEFAUT[m];
  const V = num(x.volL); if (!(V > 0)) return fail('Indiquez le volume de liqueur.'); const k = hasNum(x.k) ? num(x.k) : sucreVolPhysique(db);
  const teneur = chaptalTeneur(m, t, x.teneurGL); if (teneur == null) return fail('Titre absent des tables de chaptalisation : indiquez la teneur réelle de la liqueur.');
  if (m === 'liqueur_vin') { const r = liqRecette({ volL: V }, t, k); return r.ok ? okr({ volL: V, sucreKg: r.sucreKg, baseL: r.vinL, augmentationL: r.augmentationL, titreGL: t, teneurGL: teneur, methode: m }) : r; }
  if (!hasNum(x.sMout)) return fail('Indiquez les sucres du moût de fonte (g/L) : ils donnent la masse de sucre à dissoudre.', { champ: 'sMout' });
  const X = chaptalLiqueurMout(1, x.sMout, teneur, db); if (!(X > 0)) return fail('Moût déjà plus sucré que la liqueur visée.', { champ: 'sMout' });
  const baseL = V / (1 + X * k / 100); const sucreKg = X * baseL / 100;
  return okr({ volL: V, sucreKg, baseL, augmentationL: sucreKg * k, titreGL: t, teneurGL: teneur, methode: m });
}
// sucres d'un moût (g/L) d'après les analyses de sa cuve à l'entrée (TAP × 16,83) ou sa dernière analyse
function liqSucresMout(db, R, portionId) {
  const p = (R && R.portions || {})[portionId]; if (!p) return null;
  const m = moyennesPonderees(moutAnalysesCuve(db, R, p.contenantId)); const t = tapMoyen(db, m); if (t != null) return Math.round(t * chaptalReglages(db).sucresTap * 10) / 10;
  const s = liqDerniereValeur(db, p.lotId, 'sucres'); if (s) return s.v; const a = liqDerniereValeur(db, p.lotId, 'tap'); return a ? Math.round(a.v * chaptalReglages(db).sucresTap * 10) / 10 : null;
}

/* ---------- enrichissement relié aux liqueurs ---------- */
const ENRICH_METHODES = [['sucre', 'Saccharose (sucrage à sec)'], ['directe', 'Liqueur de moût préparée dans la cuve'], ['liqueur', 'Liqueur de chaptalisation en cuve'], ['mcr', 'Moût concentré rectifié (MCR)']];
const ENRICH_TAV_APRES_MOUSSE_MAX = 13; // % vol après prise de mousse (cahier des charges AOC Champagne, IX 1° f)
const ENRICH_POINT_TIRAGE_REPERE = 24; // g/L : repère pour estimer le TAV après prise de mousse
const ENRICH_VOL_PAR_TAV = 1.12; // % de volume par % vol (cahier des charges AOC Champagne)
// calcul d'un enrichissement : e = { volL, tap | sMout | masseVol, tav, methode, prepId, titre, teneur } → résultat de chaptalCalcul complété
function enrichCalcul(db, R, e) {
  const x = e || {}; let methode = x.methode || 'sucre'; let titre = x.titre; let teneur = x.teneur; let prep = null;
  if (methode === 'liqueur') { prep = x.prepId ? (db.ops || []).find((o) => o && o.type === 'preparation' && o.prepId === x.prepId) : null; const fo = liqFonteDe(prep); if (!prep) return null; titre = fo.titreGL; teneur = fo.teneurGL; methode = LIQ_CHAPTAL_METHODES.includes(fo.methode) ? fo.methode : 'liqueur_vin'; }
  const tablesM = methode === 'directe' ? 'liqueur_mout' : methode; const ti = methode === 'directe' ? (num(titre) > 0 ? titre : LIQ_CHAPTAL_TITRE_DEFAUT.liqueur_mout) : titre;
  const c = chaptalCalcul(db, { volL: x.volL, ...(hasNum(x.masseVol) ? { masseVol: x.masseVol } : hasNum(x.sMout) ? { sMout: x.sMout } : { tap: x.tap }), tav: x.tav, methode: tablesM, titre: ti, teneur, ...(x.regions && x.regions.length ? { regions: x.regions } : {}) });
  if (!c) return null; const k = sucreVolPhysique(db); const out = { ...c, methodeSaisie: x.methode || 'sucre', prepId: prep ? x.prepId : '' };
  if (c.impossible) return out;
  if (x.methode === 'directe') { const X = chaptalLiqueurMout(1, c.sMout, c.teneur, db); const L = c.liqueurL || 0; const moutL = X > 0 ? L / (1 + X * k / 100) : 0; out.moutL = moutL; out.sucreKg = X > 0 ? X * moutL / 100 : 0; out.augmentationL = out.sucreKg * k; out.volFinalL = c.volL + out.augmentationL; }
  else if (methode === 'sucre') out.augmentationL = (c.sucreKg || 0) * k;
  else if (methode === 'liqueur_mout') { const fo = liqFonteDe(prep); const fr = prep && num(prep.volL) > 0 && num(fo.sucreKg) > 0 ? Math.min(1, num(fo.sucreKg) * k / num(prep.volL)) : 1; out.augmentationL = (c.liqueurL || 0) * fr; } // liqueur de moût : seul son sucre augmente le volume du moût
  else out.augmentationL = c.liqueurL || 0; // liqueur de vin, MCR : tout le volume ajouté
  return out;
}
// alertes d'un enrichissement (jamais un refus) : e = { lotId, date, calc (enrichCalcul), champagne? }
function enrichAlertes(db, R, e) {
  const x = e || {}; const c = x.calc; const out = []; if (!c || c.impossible) return out; const champ = x.champagne != null ? x.champagne : liqLotChampagne(db, R, x.lotId);
  if (c.depasse) out.push(`Enrichissement de ${fmt(c.ecart, 2)} % vol : au-delà de ${fmt(c.max, 1)} % vol pour la zone viticole (règlement (UE) n° 1308/2013, annexe VIII).`);
  // 0.204.0-alpha.1 (audit L4-03) : enrichissements déjà reçus par cette cuve, additionnés
  const deja = x.portionId ? enrCumulCuve(R, x.portionId) : x.lotId ? enrCumulLot(R, x.lotId) : 0; if (deja > 0.02 && !c.depasse && num(c.max) > 0 && deja + num(c.ecart) > num(c.max) + 0.02) out.push(`Enrichissements cumulés de ${fmt(deja + num(c.ecart), 2)} % vol (${fmt(deja, 2)} % vol déjà reçus par ce vin) : au-delà de ${fmt(c.max, 1)} % vol pour la zone viticole (règlement (UE) n° 1308/2013, annexe VIII).`);
  if (champ) { const apres = Math.round((num(c.tav) + ENRICH_POINT_TIRAGE_REPERE * SACCHAROSE_INVERSION / num(c.coef || 16.83)) * 100) / 100; /* 0.203.0-alpha.1 : inversion du saccharose (L4-07) */ if (apres > ENRICH_TAV_APRES_MOUSSE_MAX + 1e-9) out.push(`TAV total estimé après prise de mousse ${fmt(apres, 2)} % vol (TAV visé + ${ENRICH_POINT_TIRAGE_REPERE} g/L de tirage) : au-delà de ${ENRICH_TAV_APRES_MOUSSE_MAX} % vol (cahier des charges AOC Champagne).`);
    // hausse rapportée au volume enrichi (avec du saccharose : ≈ 1,11 % par % vol ; rapportée au volume d'avant, la dilution par le sucre
    // donnerait ≈ 1,13 % et une alerte pour tout enrichissement ordinaire) — 0.111.0-alpha.1 : convention confirmée par l'exploitation
    // 0.204.0-alpha.1 (audit L4-03) : les tables donnent elles-mêmes 1,10 à 1,20 % avec du saccharose — alerte au-delà seulement (MCR)
    const vf = c.volL + num(c.augmentationL); const pct = vf > 0 ? num(c.augmentationL) / vf * 100 : 0; if (c.ecart > 0 && pct / c.ecart > ENR_VOL_PAR_TAV_ALERTE + 1e-9) out.push(`Hausse de volume ${fmt(pct, 2)} % pour ${fmt(c.ecart, 2)} % vol : au-delà de ${fmt(ENRICH_VOL_PAR_TAV, 2)} % par % vol (cahier des charges AOC Champagne).`); }
  return out;
}
// libellé d'une méthode d'enrichissement enregistrée (registre)
function enrichMethodeTexte(e, A, db) {
  const x = e || {}; if (x.methodeSaisie === 'directe' || x.directe) return `Liqueur de moût préparée dans la cuve${num(x.titre) > 0 ? ` (${fmt(num(x.titre), 0)} g/L)` : ''}`;
  if (x.methodeSaisie === 'liqueur' || x.prepId) return `Liqueur de chaptalisation${num(x.titre) > 0 ? ` (${fmt(num(x.titre), 0)} g/L)` : ''}`;
  if (x.methode && x.methode !== 'sucre') return `${chaptalMethode(x.methode).label}${num(x.titre) > 0 && x.methode !== 'mcr' ? ` (${fmt(num(x.titre), 0)} g/L)` : ''}`;
  if (x.methode === 'sucre') return 'Saccharose';
  return (A || []).some((a) => /mcr|concentr/.test(norm(prodOf(db, a.produitId).nom))) ? 'MCR (moût concentré rectifié)' : (A || []).length ? 'Saccharose' : '';
}
// volume final d'un enrichissement enregistré (registre ; étude L8 : avant, le volume initial était écrit comme « volume final ») :
// gardé par le formulaire de 0.110, sinon volume traité + liqueur, MCR versés ou sucre × L/kg
// 0.204.0-alpha.1 (audit L4-01, L4-04) : R (état rejoué) → volume réel de la cuve quand celui des produits y est entré ; le volume gardé
// n'est plus repris si le volume traité a changé depuis la saisie
function enrichVolFinal(db, o, volTraite, R) {
  const va = R ? opVolumesAjout(R, o) : null; const xe = va ? (R.enrichis || {})[o.id] : null; if (va && (va.ajoute || (xe && xe.liqL > 0 && !(xe.ajoutL > 0)))) return va.apresL;
  const e = (o && o.enrichissement) || {}; const change = !!R && num(volTraite) > 0 && num(e.volL) > 0 && Math.abs(num(volTraite) - num(e.volL)) > ENR_ECART_VOL_L;
  if (!change && hasNum(e.volFinalL) && num(e.volFinalL) > 0) return num(e.volFinalL);
  const v0 = num(volTraite) > 0 ? num(volTraite) : num(e.volL); if (!(v0 > 0)) return null;
  const preps = sum((o && Array.isArray(o.prepUses) ? o.prepUses : []).filter((u) => u && u.prepId), (u) => num(u.volL));
  const aj = preps > 0 ? preps : num(e.liqueurL) > 0 ? num(e.liqueurL) : num(e.mcrL) > 0 ? num(e.mcrL) : num(e.sucreKg) > 0 ? num(e.sucreKg) * sucreVolPhysique(db) : R ? enrApport(db, o).ajoutL : 0;
  return v0 + aj;
}
