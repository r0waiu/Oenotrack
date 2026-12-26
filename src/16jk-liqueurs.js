/* ============ LIQUEURS (0.109.0-alpha.1) : moteur commun de la fonte, cuve de stockage ============
   Étude docs/etude-liqueurs/RAPPORT.md (13/12/2026), décisions de l'exploitation : formulaire propre par liqueur, vraie occupation de
   la cuve, liqueurs d'avant sans cuve ; deux versions (0.109 : moteur commun + liqueur de tirage ; 0.110 : expédition, chaptalisation).
   - Titre d'une liqueur = sa teneur en sucre en g/L, exprimée en saccharose (fiches de fonte). Gardé dans la préparation (op.fonte.titreGL),
     repris partout où elle sert (mixtion, correction, dégorgement).
   - Volume = vin (ou moût) + sucre en kg × 0,6329 L/kg (valeur physique, réglable dans le profil de tirage).
   - Masse volumique facultative, toujours en g/mL à 20 °C ; une valeur en kg/m³ (« 1 178 ») est reconnue et convertie.
   - Une liqueur peut occuper une cuve (op.contenantId de la préparation) : la cuve ne reçoit pas de vin tant qu'il en reste, la
     capacité est contrôlée, chaque prise retire du volume (jamais au-delà du restant : refus à la saisie, 21-volumes.js).
   - Vider la cuve ou transférer la liqueur dans une autre cuve : opération « alimentation » (suivi d'une préparation, rejouée par
     toutes les versions) — étape « vidage » (volume mesuré 0) ou « transfert » (versContenantId, lu seulement à partir de 0.109).
   Les contrôles réglementaires sont des alertes, jamais des refus. */
const LIQ_PTYPES = ['liqueur_tirage', 'liqueur_exp', 'liqueur_chaptal']; // 0.110.0-alpha.1 : liqueur de chaptalisation
const liqEstType = (t) => LIQ_PTYPES.includes(t);
const LIQ_DENSITE_VIN = 0.992; // g/mL à 20 °C : vin de base (repère, à vérifier sur la fiche du vin)
const LIQ_ECART_VOL_PCT = 2; // écart toléré entre le volume saisi et vin + sucre (ou le titre saisi et le titre recalculé)
const LIQ_ECART_DENS_PCT = 0.5; // 0.204.0-alpha.1 (audit L4-19) : 1 % laissait passer une erreur de titre de 30 g/L ; écart toléré entre la masse volumique mesurée et celle attendue
const LIQ_RESTE_MIN_L = 0.05; // en dessous, la liqueur est épuisée et la cuve libre
const LIQ_COULEUR = '#D9A441'; // couleur d'une liqueur sur le plan et les cartes
const LIQ_TIRAGE_TAV_MAX = 1.5; // % vol : hausse du TAV total de la cuvée par la liqueur de tirage (règlement (UE) 2019/934, annexe II, A, 5)
const LIQ_TIRAGE_VOL_PAR_TAV = 1.12; // % de volume par % vol gagné (cahier des charges AOC Champagne du 31/07/2025, IX 2° d) ; avec du saccharose : ≈ 1,03 % (16,0 g × 0,6329 L/kg, rapporté à la cuvée sans le sucre)
const LIQ_ETAPES_CUVE = [['vidage', 'Cuve vidée (liqueur terminée ou jetée)'], ['transfert', 'Liqueur transférée dans une autre cuve']];

// masse volumique saisie → g/mL (null si illisible ou hors de toute liqueur)
function liqDensiteLire(v) { if (!hasNum(v)) return null; const x = num(v); if (!(x > 0)) return null; const g = x > 10 ? x / 1000 : x; return g > 0.8 && g < 1.6 ? Math.round(g * 100000) / 100000 : null; }
// masse volumique attendue d'une liqueur (g/mL à 20 °C) : 1 L = vin (1 000 − titre × k mL) + sucre (titre g)
function liqDensiteAttendue(titreGL, k, densVin) {
  const t = num(titreGL); const kk = hasNum(k) ? num(k) : SUCRE_VOL_PHYSIQUE_LKG; const dv = liqDensiteLire(densVin) || LIQ_DENSITE_VIN;
  if (!(t > 0) || t * kk >= 1000) return null; return (dv * (1000 - t * kk) + t) / 1000;
}
// titre (g/L) d'une liqueur d'après sa masse volumique (inverse de liqDensiteAttendue) — 0.204.0-alpha.1
const liqTitreDeDensite = (d, k) => { const kk = hasNum(k) ? num(k) : SUCRE_VOL_PHYSIQUE_LKG; return Math.max(0, (num(d) - LIQ_DENSITE_VIN) * 1000 / (1 - LIQ_DENSITE_VIN * kk)); };
// recette : à partir du titre et d'un volume, d'une masse de sucre ou d'un volume de vin → { volL, sucreKg, vinL, augmentationL, titreGL }
const liqRecette = (e, titreGL, k) => liqueurFonte(e, titreGL, k);
// fonte d'une préparation (op ou formulaire) : titre, sucre, vin ; volume préparé en litres
const liqFonteDe = (o) => (o && o.fonte && typeof o.fonte === 'object' ? o.fonte : {});
const liqTitreOp = (o) => { const t = num(liqFonteDe(o).titreGL); return t > 0 ? t : null; };

// contrôles de cohérence d'une fonte → liste de phrases (alertes, jamais un refus)
function liqControle(o, k) {
  const fo = liqFonteDe(o); const out = []; const kk = hasNum(k) ? num(k) : hasNum(fo.volSucreLkg) ? num(fo.volSucreLkg) : SUCRE_VOL_PHYSIQUE_LKG;
  const vol = num(o && o.volL); const s = num(fo.sucreKg); const t = num(fo.titreGL); const vin = hasNum(fo.vinL) ? num(fo.vinL) : null;
  const mcr = fo.base === 'mcr'; const mout = fo.methode === 'liqueur_mout'; // 0.110.0-alpha.1 : MCR (son volume, pas le sucre seul), liqueur de moût (titre des tables en sucres du moût)
  if (vol > 0 && (s > 0 || mcr) && vin != null) { const att = mcr ? vin + num(fo.mcrL) : vin + s * kk; if (Math.abs(att - vol) > vol * LIQ_ECART_VOL_PCT / 100) out.push(mcr ? `Volume préparé ${fmtL(vol)} différent du vin et du MCR réunis (${fmtL(att)}).` : `Volume préparé ${fmtL(vol)} différent du vin et du sucre réunis (${fmtL(att)} : ${fmtL(vin)} de vin + ${fmt(s, 1)} kg × ${fmt(kk, 4)} L/kg).`); }
  if (vol > 0 && s > 0 && t > 0 && !mout) { const tr = s * 1000 / vol; if (Math.abs(tr - t) > t * LIQ_ECART_VOL_PCT / 100) out.push(`Titre recalculé ${fmt(tr, 0)} g/L (${fmt(s, 1)} kg dans ${fmtL(vol)}) différent du titre noté (${fmt(t, 0)} g/L).`); }
  if (vin != null && o && o.sourcePortionId && num(o.sourceVolL) > 0 && Math.abs(num(o.sourceVolL) - vin) > vin * LIQ_ECART_VOL_PCT / 100) out.push(`Vin prélevé ${fmtL(o.sourceVolL)} différent du vin de fonte calculé (${fmtL(vin)}).`);
  const d = liqDensiteLire(hasNum(fo.densite20) ? fo.densite20 : fo.densite); const da = t > 0 && !mout && !mcr ? liqDensiteAttendue(t, kk) : null;
  if (d && da && Math.abs(d - da) > da * LIQ_ECART_DENS_PCT / 100) out.push(`Masse volumique mesurée ${fmt(d, 4)} g/mL, attendue ${fmt(da, 4)} g/mL pour ${fmt(t, 0)} g/L : elle correspond plutôt à ${fmt(liqTitreDeDensite(d, kk), 0)} g/L.`);
  return out;
}

// liqueur présente dans une cuve d'un état rejoué (ou null)
const liqEnContenant = (R, cid) => (cid ? Object.values((R && R.preps) || {}).find((p) => p && p.contenantId === cid && p.remaining > LIQ_RESTE_MIN_L) || null : null);
// texte court d'une liqueur en cuve : « Liqueur LT-26-01 · 3,20 hL · 500 g/L »
const liqCuveTexte = (p) => (p ? [`Liqueur ${p.code || ''}`.trim(), fmtL(p.remaining), p.titreGL ? `${fmt(p.titreGL, 0)} g/L` : ''].filter(Boolean).join(' · ') : '');
// cuves libres à une date pour stocker une liqueur : ni vin ni autre liqueur, non archivées (la cuve choisie reste proposée)
function liqCuvesLibres(db, R, garder, prepId) {
  return (db.contenants || []).filter((c) => c && c.id && (c.id === garder || (c.statut !== 'archive' && !(R.contVol && R.contVol[c.id] > LIQ_RESTE_MIN_L) && !Object.values(R.portions || {}).some((p) => p.contenantId === c.id && p.vol > LIQ_RESTE_MIN_L) && !(liqEnContenant(R, c.id) && liqEnContenant(R, c.id).id !== prepId))));
}
// destinations d'une opération qui versent du vin (ou du moût) dans un contenant : [{ cid, champ }]
function liqDestinations(spec) {
  const out = []; const A = (cid, champ) => { if (cid) out.push({ cid, champ }); }; const L0 = (a) => (Array.isArray(a) ? a.filter((x) => x && typeof x === 'object') : []);
  if (!spec || spec.type === 'preparation' || spec.type === 'alimentation') return out;
  A(spec.destId, 'destId'); if (['reprise', 'encuvage'].includes(spec.type) || spec.sousType === 'encuvage') A(spec.contenantId, 'contenantId');
  L0(spec.fractions).forEach((f, i) => A(f.contenantId, `fractions.${i}.contenantId`));
  L0(spec.lots).forEach((l, i) => A(l.contenantId, `lots.${i}.contenantId`));
  L0(spec.entrees).forEach((e, i) => L0(e.dests).forEach((d, j) => A(d.contenantId, `entrees.${i}.dests.${j}.contenantId`)));
  L0(spec.repartition).forEach((x, i) => A(x.destId, `repartition.${i}.destId`)); if (spec.envoi && typeof spec.envoi === 'object') A(spec.envoi.destId, 'envoi.destId');
  L0(spec.pertes).forEach((x, i) => A(x.recupId, `pertes.${i}.recupId`));
  return out;
}
// contenants qui ont un jour reçu une liqueur (contrôle rapide avant tout rejeu)
const liqCuvesConnues = (db) => new Set((db.ops || []).filter((o) => o && o.type === 'preparation' && o.contenantId).map((o) => o.contenantId).concat((db.ops || []).filter((o) => o && o.type === 'alimentation' && o.versContenantId).map((o) => o.versContenantId)));

// contrôle de saisie (appelé par opVolumesControle) → { msg, champ } ou null
function liqSaisieControle(db, spec, old, seq) {
  if (!spec || !isoOK(spec.date)) return null; const T = VOL_TOLERANCE_L; const t = spec.type; let R = null; const etat = () => (R = R || volEtatAvant(db, spec, old, seq));
  const contNom = (cid) => ((db.contenants || []).find((c) => c.id === cid) || {}).nom || 'Cette cuve';
  // 1. liqueur stockée dans une cuve : vide de vin, pas d'autre liqueur, capacité
  if (t === 'preparation' && spec.contenantId) {
    const c = (db.contenants || []).find((x) => x.id === spec.contenantId); if (!c) return { msg: 'Cuve de stockage introuvable.', champ: 'contenantId' };
    const chg = !old || old.contenantId !== spec.contenantId || old.date !== spec.date || num(old.volL) !== num(spec.volL);
    if (chg) { const Ra = etat(); const vin = sum(Object.values(Ra.portions || {}).filter((p) => p.contenantId === c.id), (p) => p.vol);
      if (vin > T) return { msg: `${c.nom} contient ${fmtL(vin)} de vin à cette date : choisissez une cuve vide pour la liqueur.`, champ: 'contenantId' };
      const autre = liqEnContenant(Ra, c.id); if (autre && autre.id !== spec.prepId) return { msg: `${c.nom} contient déjà la liqueur ${autre.code} (${fmtL(autre.remaining)} restants) à cette date.`, champ: 'contenantId' };
      if (num(c.volMax) > 0 && num(spec.volL) > num(c.volMax) + T) return { msg: `Volume préparé (${fmtL(spec.volL)}) supérieur à la capacité de ${c.nom} (${fmtL(c.volMax)}).`, champ: 'volL' }; }
  }
  // 2. transfert d'une liqueur dans une autre cuve
  if (t === 'alimentation' && spec.versContenantId) {
    const c = (db.contenants || []).find((x) => x.id === spec.versContenantId); if (!c) return { msg: 'Cuve de destination introuvable.', champ: 'versContenantId' };
    const Ra = etat(); const p = (Ra.preps || {})[spec.prepId]; if (p && p.contenantId === c.id) return { msg: 'La liqueur est déjà dans cette cuve.', champ: 'versContenantId' };
    const vin = sum(Object.values(Ra.portions || {}).filter((x) => x.contenantId === c.id), (x) => x.vol); if (vin > T) return { msg: `${c.nom} contient ${fmtL(vin)} de vin à cette date : choisissez une cuve vide pour la liqueur.`, champ: 'versContenantId' };
    const autre = liqEnContenant(Ra, c.id); if (autre && autre.id !== spec.prepId) return { msg: `${c.nom} contient déjà la liqueur ${autre.code} (${fmtL(autre.remaining)} restants) à cette date.`, champ: 'versContenantId' };
    if (p && num(c.volMax) > 0 && p.remaining > num(c.volMax) + T) return { msg: `Liqueur restante (${fmtL(p.remaining)}) supérieure à la capacité de ${c.nom} (${fmtL(c.volMax)}).`, champ: 'versContenantId' };
  }
  // 3. vin versé dans une cuve qui contient une liqueur
  const D = liqDestinations(spec); if (D.length) { const K = liqCuvesConnues(db); const Dk = D.filter((d) => K.has(d.cid));
    if (Dk.length && (!old || volEmpreinte(old) !== volEmpreinte(spec) || JSON.stringify(liqDestinations(old)) !== JSON.stringify(D))) { const Ra = etat(); for (const d of Dk) { const p = liqEnContenant(Ra, d.cid); if (p) return { msg: `${contNom(d.cid)} contient la liqueur ${p.code} (${fmtL(p.remaining)}) à cette date : videz-la ou transférez-la avant d’y mettre du vin.`, champ: d.champ }; } } }
  // 4. liqueur ou levain pris au-delà de ce qui reste à cette date
  const U = (Array.isArray(spec.prepUses) ? spec.prepUses : []).map((u, i) => ({ u, i })).filter((x) => x.u && x.u.prepId && num(x.u.volL) > 0);
  if (U.length && (!old || JSON.stringify(old.prepUses || []) !== JSON.stringify(spec.prepUses || []) || old.date !== spec.date)) {
    const Ra = etat(); const par = {}; U.forEach(({ u, i }) => { (par[u.prepId] = par[u.prepId] || { v: 0, i }).v += num(u.volL); });
    for (const id of Object.keys(par)) { const p = (Ra.preps || {})[id]; if (!p) continue; if (par[id].v > p.remaining + T) return { msg: `${PREP_TYPES[p.ptype] || 'Préparation'} ${p.code} : ${fmtL(par[id].v)} demandés, ${fmtL(Math.max(0, p.remaining))} restants à cette date.`, champ: 'prepUses' }; }
  }
  // 6. (0.110.0-alpha.1, étude L9) un enrichissement ne prend que des liqueurs de chaptalisation
  if (t === 'intrant' && (spec.sousType === 'enrichissement' || spec.enrichissement) && U.length && (!old || JSON.stringify(old.prepUses || []) !== JSON.stringify(spec.prepUses || []))) {
    const Ra = etat(); const autre = U.map(({ u }) => (Ra.preps || {})[u.prepId]).find((p) => p && p.ptype !== 'liqueur_chaptal');
    if (autre) return { msg: `${PREP_TYPES[autre.ptype] || 'Préparation'} ${autre.code} : un enrichissement ne prend qu’une liqueur de chaptalisation.`, champ: 'prepUses' };
  }
  // 5. volume d'une préparation corrigé sous ce qui en a déjà été pris
  if (t === 'preparation' && old && old.prepId && num(spec.volL) < num(old.volL) - 1e-9) {
    const pris = sum((db.ops || []).filter((o) => o && o.id !== old.id), (o) => sum((Array.isArray(o.prepUses) ? o.prepUses : []).filter((u) => u && u.prepId === old.prepId), (u) => num(u.volL)));
    const ajout = sum((db.ops || []).filter((o) => o && o.type === 'alimentation' && o.prepId === old.prepId), (o) => num(o.sourceVolL) + num(o.eauL) + num(o.autreL) + sum(o.prepUses || [], (u) => num(u.volL)));
    if (num(spec.volL) + ajout < pris - T) return { msg: `${fmtL(pris)} de cette préparation ont déjà servi : le volume préparé ne peut pas être plus petit.`, champ: 'volL' };
  }
  return null;
}

// SO₂ total d'une préparation d'après sa dernière analyse à une date (mg/L) ou null — 0.108 : préparations analysées
function liqSo2Analyse(db, prepId, date) {
  let best = null; (db.analyses || []).forEach((a) => { if (!a || a.prepId !== prepId || (date && a.date > date)) return; const v = a.valeurs && a.valeurs.so2t; if (!hasNum(v)) return; if (!best || a.date >= best.date) best = { date: a.date, v: num(v) }; });
  return best ? best.v : null;
}

/* ---------- liqueur de tirage : besoin d'après la cuvée, alertes ---------- */
// 0.203.0-alpha.1 (audit L4-07) : % vol donné par du saccharose. 16,83 g/L vaut pour le glucose et le fructose ; 342,3 g de saccharose en
// donnent 360,3 (hydrolyse) : 24 g/L de saccharose = 25,3 g/L de sucres fermentescibles = 1,50 % vol (avant : 1,43)
const SACCHAROSE_INVERSION = 360.31 / 342.3;
const saccharoseTav = (db, gL) => num(gL) * SACCHAROSE_INVERSION / num(chaptalReglages(db).sucresTap || 16.83);
// besoin : { vinL, pointGL } (cuvée prévue ou saisie) → liqueur à préparer, levain compris, et hausse de TAV et de volume
function liqTirageBesoin(db, e) {
  const p = { ...tirageProfil(db), pointGL: num(e && e.pointGL), ...(e && num(e.titreGL) > 0 ? { titreLiqueurGL: num(e.titreGL) } : {}) };
  const k = tirageCalcul({ mode: 'vin', vinL: num(e && e.vinL) }, p); if (!k.ok) return k;
  const tav = saccharoseTav(db, p.pointGL); /* 0.203.0-alpha.1 (audit L4-07) : inversion du saccharose comprise */ const sucreKg = k.liqueurTotaleL * num(p.titreLiqueurGL) / 1000;
  // hausse de volume due à la liqueur = volume apporté par le sucre (le vin de fonte est déjà du vin) : sucre × L/kg, rapportée à la cuvée sans lui
  const sv = k.liqueurL * num(p.titreLiqueurGL) / 1000 * num(p.volSucreLkg || SUCRE_VOL_PHYSIQUE_LKG); const volPct = k.mixL - sv > 0 ? sv / (k.mixL - sv) * 100 : 0; // sucre de la liqueur de la mixtion (celui du levain est fermenté avant le tirage), rapporté à la cuvée sans lui
  return okr({ liqueurL: k.liqueurTotaleL, liqueurMixL: k.liqueurL, liqueurLevainL: k.liqLevainL, sucreKg, mixL: k.mixL, tavGagne: tav, volPct, titreGL: num(p.titreLiqueurGL), pointGL: num(p.pointGL) });
}
// alertes d'une liqueur de tirage (jamais un refus) : hausse de TAV, hausse de volume en Champagne, vin de fonte d'une autre appellation
function liqTirageAlertes(db, R, e) {
  const out = []; const b = e && e.besoin;
  if (b && Math.round(b.tavGagne * 100) / 100 > LIQ_TIRAGE_TAV_MAX + 1e-9) out.push(/* au centième, comme affiché : 24 g/L = 1,50 % vol, sans alerte */ `Point de tirage ${fmt(b.pointGL, 1)} g/L : la liqueur ajoute ${fmt(b.tavGagne, 2)} % vol à la cuvée, au-delà de ${fmt(LIQ_TIRAGE_TAV_MAX, 1)} % vol (règlement (UE) 2019/934).`);
  if (b && b.tavGagne > 0 && e.champagne && b.volPct / b.tavGagne > LIQ_TIRAGE_VOL_PAR_TAV + 1e-9) out.push(`Hausse de volume ${fmt(b.volPct, 2)} % pour ${fmt(b.tavGagne, 2)} % vol : au-delà de ${fmt(LIQ_TIRAGE_VOL_PAR_TAV, 2)} % par % vol (cahier des charges AOC Champagne).`);
  if (e && e.sourceLotId && Array.isArray(e.cuveeLotIds) && e.cuveeLotIds.length && typeof lotAppellations === 'function') {
    const ap = (id) => new Set((lotAppellations(db, R, id) || []).map((x) => x.appId).filter(Boolean)); const s = ap(e.sourceLotId); const c = new Set(); e.cuveeLotIds.forEach((id) => ap(id).forEach((x) => c.add(x)));
    if (s.size && c.size && ![...s].some((x) => c.has(x))) out.push('Vin de fonte d’une autre appellation que la cuvée : il doit être apte à donner le même vin mousseux (règlement (UE) 2019/934).');
  }
  return out;
}

/* ---------- sucre de la fonte → ligne d'intrant (plus de double saisie) ---------- */
const LIQ_UNITES_SUCRE = { kg: 1, g: 1000, t: 0.001 };
// ligne d'intrant du sucre d'une fonte : { ligne } | { erreur } | null (aucun produit choisi)
function liqLigneSucre(db, fo) {
  if (!fo || !fo.sucreProduitId) return null; const p = (db.produits || []).find((x) => x && x.id === fo.sucreProduitId); if (!p) return { erreur: 'Sucre de la fonte introuvable dans les intrants.' };
  const k = LIQ_UNITES_SUCRE[String(p.unite || '').toLowerCase()]; if (!k) return { erreur: `${p.nom} n’est pas compté en kg ou en g : notez le sucre dans les autres ingrédients.` };
  if (!(num(fo.sucreKg) > 0)) return { erreur: 'Indiquez la masse de sucre de la fonte.' };
  return { ligne: { produitId: p.id, arrivageId: fo.sucreArrivageId || '', qty: Math.round(num(fo.sucreKg) * k * 1000) / 1000 } };
}
// lignes d'une préparation sans la ligne du sucre de la fonte (formulaire rouvert : le sucre est montré dans la fonte)
function liqLignesSansSucre(lignes, fo) {
  const L = Array.isArray(lignes) ? lignes.filter((x) => x && typeof x === 'object') : []; if (!fo || !fo.sucreProduitId) return L;
  const i = L.findIndex((l) => l.produitId === fo.sucreProduitId && (l.arrivageId || '') === (fo.sucreArrivageId || '')); return i < 0 ? L : L.filter((_, k) => k !== i);
}
// sucres (saccharose) proposés pour une fonte : produits comptés en kg, g ou t dont le nom parle de sucre
const liqSucresProposes = (db) => (db.produits || []).filter((p) => p && p.actif !== false && LIQ_UNITES_SUCRE[String(p.unite || '').toLowerCase()] && /sucre|saccharose/i.test(String(p.nom || '')));
