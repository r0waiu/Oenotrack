/* ============ VINS DOUX : MUTAGE ET TRIES (0.54.0-alpha.1) ============
   Mutage (vins doux naturels, vins de liqueur) : l'alcool est un intrant tracé (produit, lot fournisseur, titre) qui sort du stock ;
   le volume d'alcool ajouté entre dans la cuve par un jaugeage tracé (sousType « ajout_mutage », op.recalageId) enregistré juste
   avant l'opération — une version antérieure rejoue donc les mêmes volumes. Calcul dans les deux sens (alcool → TAV obtenu, TAV visé
   → alcool), sucres après mutage, TAV total ; contraction du mélange eau-alcool négligée (à vérifier).
   Tries (liquoreux, vendanges tardives) : pesées marquées « trie n° » (pesee.trie, pesee.sucres en g/L, pesee.etatTrie), bilan par
   parcelle et par trie. Cahiers des charges : alertes non bloquantes (jamais un refus) — TAV acquis minimal (ta), TAV total et sucres
   minimaux lus dans le texte (sr), richesse en sucre minimale des raisins (su), TAV naturel minimal (tn).
   Versions antérieures : voient un traitement (intrant) et un jaugeage ; une pesée garde ses champs inconnus (pesee.trie…). */

const MUTAGE_TITRE_DEFAUT = 96; // alcool neutre d'origine viticole (% vol) — à vérifier selon le produit
const MUTAGE_MOTIF = 'Alcool de mutage ajouté (volume)';
const TRIE_ETATS = [{ id: 'botrytis', label: 'Pourriture noble (botrytis)' }, { id: 'passerille', label: 'Passerillé' }, { id: 'surmuri', label: 'Surmûri' }];
const estMutage = (op) => !!op && op.type === 'intrant' && op.sousType === 'mutage' && !!op.mutage;
const mutageSucresTap = (db) => { const c = typeof chaptalReglages === 'function' ? chaptalReglages(db).sucresTap : 16.83; return num(c) > 0 ? num(c) : 16.83; };
// produits liquides proposés pour le mutage (ceux dont le nom évoque l'alcool d'abord)
// 0.58.0-alpha.2 : un produit n'est présélectionné que si son nom désigne de l'alcool (mutageEstAlcool) ; sinon champ vide
const mutageEstAlcool = (p) => !!p && /\b(alcool|alcohol|eau[- ]de[- ]vie|eaux[- ]de[- ]vie|esprit[- ]de[- ]vin|spiritueux|brandy|distillat)/i.test(String(p.nom || ''));
function mutageProduits(db) {
  const L = (db.produits || []).filter((p) => p && !p.archive && ['L', 'hL', 'mL', 'cL'].includes(p.unite));
  const a = (p) => (mutageEstAlcool(p) ? 0 : 1);
  return L.slice().sort((x, y) => a(x) - a(y) || String(x.nom).localeCompare(String(y.nom)));
}
const mutageProduitDefaut = (db) => (mutageProduits(db).find(mutageEstAlcool) || {}).id || '';
const MUTAGE_UNITE_L = { L: 1, hL: 100, mL: 0.001, cL: 0.01 };
const MUTAGE_TAV_REQUIS = 'Indiquez le TAV acquis du vin : sans lui, la dose d’alcool serait fausse (0 pour un moût qui n’a pas fermenté).';
// calcul : { volL, tav, sucres, titre, alcoolL | tavVise } → alcool, volume, TAV obtenu, sucres après, TAV total
function mutageCalcul(o, db) {
  // 0.203.0-alpha.1 (audit L4-02) : un TAV non saisi n'est plus compté à 0 % vol (dose d'alcool presque triplée) ; 0 se saisit exprès pour un moût
  const V = num(o.volL); const t = hasNum(o.tav) ? num(o.tav) : null; const A = num(o.titre) || MUTAGE_TITRE_DEFAUT; const S = hasNum(o.sucres) ? num(o.sucres) : null;
  if (!(V > 0)) return { ok: false, msg: 'Volume du vin à muter inconnu.' };
  if (!(A > 0 && A <= 100)) return { ok: false, msg: 'Titre de l’alcool invalide (% vol).' };
  if (t === null) return { ok: false, champ: 'tav', msg: MUTAGE_TAV_REQUIS };
  let a = hasNum(o.alcoolL) && num(o.alcoolL) > 0 ? num(o.alcoolL) : null;
  if (a === null && hasNum(o.tavVise)) { const T = num(o.tavVise); if (!(T > t) || !(T < A)) return { ok: false, msg: 'Le TAV visé doit être supérieur au TAV du vin et inférieur au titre de l’alcool.' }; a = (V * (T - t)) / (A - T); }
  if (!(a > 0)) return { ok: false, msg: 'Indiquez le volume d’alcool ou le TAV visé.' };
  const Vf = V + a; const tav = (V * t + a * A) / Vf; const sucres = S === null ? null : (S * V) / Vf; const k = mutageSucresTap(db || {});
  return { ok: true, alcoolL: Math.round(a * 10) / 10, alcoolPur: Math.round(a * A) / 100, volApresL: Math.round(Vf * 10) / 10, tavObtenu: Math.round(tav * 100) / 100,
    sucresApres: sucres === null ? null : Math.round(sucres * 10) / 10, tavTotal: sucres === null ? null : Math.round((tav + sucres / k) * 100) / 100 };
}
// 0.204.0-alpha.1 (audit L4-12) : contraction eau-alcool dite à l'écran — borne haute, environ 7 % de l'alcool pur versé (mélange eau pure)
const MUTAGE_CONTRACTION = 0.07;
const mutageContraction = (c) => Math.round(num(c && c.alcoolPur) * MUTAGE_CONTRACTION * 10) / 10;
const mutageTavContracte = (c) => { const V = num(c && c.volApresL); const d = mutageContraction(c); return V > d ? Math.round(num(c.tavObtenu) * V / (V - d) * 100) / 100 : num(c && c.tavObtenu); };
// seuils d'un bloc de cahier des charges : TAV acquis minimal, TAV total et sucres minimaux (texte « sr »)
const cdcNombre = (s) => num(String(s || '').replace(',', '.'));
function cdcSeuilsDoux(b) {
  const sr = String((b && b.sr) || ''); const tt = sr.match(/TAV total\s*(?:≥|>=|minimum(?: de)?)\s*([\d,.]+)/i); const su = sr.match(/(?:sucres?[^;≥]*?|^)\s*(?:≥|>=)\s*([\d,.]+)\s*g\s*\/\s*L/i);
  return { ta: hasNum(b && b.ta) ? num(b.ta) : null, ttMin: tt ? cdcNombre(tt[1]) : null, sucresMin: su ? cdcNombre(su[1]) : null };
}
// alertes du mutage pour un lot (TAV obtenu, TAV total, sucres) — jamais bloquantes
function mutageAlertes(db, R, lotId, calc) {
  const out = []; if (!calc || !calc.ok) return out; const lot = (R && R.lots && R.lots[lotId]) || lotById(db, lotId); if (!lot) return out;
  (typeof lotAppellations === 'function' ? lotAppellations(db, R, lotId) : []).filter((x) => x.appId).forEach((x) => {
    const cdc = typeof cdcDeListe === 'function' ? cdcDeListe(db, x.appId) : null; if (!cdc) return;
    const B = cdcBlocs(cdc, { couleur: lot.couleur || '' }).map(cdcSeuilsDoux); const mx = (k) => { const v = B.map((s) => s[k]).filter((n) => n !== null); return v.length ? Math.min(...v) : null; };
    const ta = mx('ta'); const tt = mx('ttMin'); const su = mx('sucresMin');
    if (ta !== null && calc.tavObtenu < ta - 1e-9) out.push({ type: 'tav', appellation: x.label, msg: `TAV acquis après mutage de ${fmt(calc.tavObtenu, 2)} % vol, en dessous du minimum (${fmt(ta, 1)} % vol) du cahier des charges « ${x.label} ».` });
    if (tt !== null && calc.tavTotal !== null && calc.tavTotal < tt - 1e-9) out.push({ type: 'tavTotal', appellation: x.label, msg: `TAV total après mutage de ${fmt(calc.tavTotal, 2)} % vol, en dessous du minimum (${fmt(tt, 1)} % vol) du cahier des charges « ${x.label} ».` });
    if (su !== null && calc.sucresApres !== null && calc.sucresApres < su - 1e-9) out.push({ type: 'sucres', appellation: x.label, msg: `Sucres après mutage de ${fmt(calc.sucresApres, 1)} g/L, en dessous du minimum (${fmt(su, 0)} g/L) du cahier des charges « ${x.label} ».` });
  });
  return out;
}
// TAV et sucres du lot à une date : dernière analyse (tav, sucres) — valeurs proposées dans le formulaire
// 0.203.0-alpha.1 : jamais une analyse d'après le mutage (date) ; tavLe = date de l'analyse d'où vient le TAV
// 0.204.0-alpha.1 (audit L4-10) : contId = cuve visée — ses analyses d'abord (ou celles du lot sans cuve notée) ; à défaut celles d'une autre cuve, alors nommée (cuve)
// 0.204.0-alpha.1 : R (état juste avant le mutage) — TAV et sucres obtenus par un mutage ou une désalcoolisation enregistrés après l'analyse (16lb) ; R et contId dans l'ordre voulu
function mutageValeursLot(db, lotId, date, x, y) {
  const R = [x, y].find((z) => z && typeof z === 'object') || null; const contId = [x, y].find((z) => z && typeof z === 'string') || '';
  const A = (db.analyses || []).filter((a) => a && a.lotId === lotId && a.valeurs && (!date || String(a.date || '') <= date)).sort(byDate);
  const der = (k) => { const T = A.filter((a) => hasNum(a.valeurs[k])); const P = contId ? T.filter((a) => !a.contenantId || a.contenantId === contId) : T; const L = P.length ? P : T; return L.length ? L[L.length - 1] : null; }; const val = (k) => { const a = der(k); return a ? num(a.valeurs[k]) : null; };
  const v = { tav: val('tav'), sucres: val('sucres') !== null ? val('sucres') : val('sucresReducteurs'), tavLe: (der('tav') || {}).date || '', ...(contId ? { cuve: analyseAutreCuve(db, der('tav'), contId) } : {}) }; if (!R) return v;
  // valeur d'une opération plus récente que l'analyse, ou des lots d'origine quand le lot n'a pas d'analyse
  const t = lotTitre(db, R, lotId, 'tav', date); const sR = lotTitre(db, R, lotId, 'sucres', date); const prend = (z, w) => !!z && (w === null || z.source === 'operation');
  if (prend(t, v.tav)) { v.tav = t.v; v.tavLe = t.date; v.tavSource = t.source; delete v.cuve; } else v.tavSource = v.tav !== null ? 'analyse' : '';
  if (prend(sR, v.sucres)) v.sucres = sR.v; return v;
}
// enregistrement : jaugeage d'ajout puis traitement avec la ligne d'alcool (quantité dans l'unité du produit)
function mutageSave(db, s, editId, opts) {
  const old = editId ? (db.ops || []).find((o) => o.id === editId) : null; if (editId && !estMutage(old)) return fail('Opération introuvable.');
  if (!isoOK(s.date)) return fail('Date invalide.', { champ: 'date' });
  const seqM = opSeqPour(db, s, old, old ? [old.recalageId] : []); const R0 = replayAvant(db, { date: s.date, seq: seqM }, old ? [editId, old.recalageId] : []); // 0.58.0-alpha.2 : état juste avant le mutage (avant : fin de journée)
  const p = R0.portions[s.portionId]; if (!p || !(p.vol > 0)) return fail('Choisissez la cuve à muter.', { champ: 'portionId' });
  const pr = (db.produits || []).find((x) => x.id === s.produitId); if (!pr) return fail('Choisissez l’alcool de mutage (produit des intrants).', { champ: 'produitId' });
  const f = MUTAGE_UNITE_L[pr.unite]; if (!f) return fail('L’alcool de mutage doit être un produit liquide (L, hL, cL ou mL).', { champ: 'produitId' });
  const ar = (db.arrivages || []).find((a) => a.id === s.arrivageId && a.produitId === pr.id); if (!ar) return fail('Choisissez le lot fournisseur de l’alcool.', { champ: 'arrivageId' });
  const titre = num(s.titre) || MUTAGE_TITRE_DEFAUT; if (!(titre >= 40 && titre <= 100)) return fail('Titre de l’alcool entre 40 et 100 % vol.', { champ: 'titre' });
  if (hasNum(s.tav) && !(num(s.tav) >= 0 && num(s.tav) < 25)) return fail('TAV du vin invalide.', { champ: 'tav' });
  if (hasNum(s.sucres) && !(num(s.sucres) >= 0 && num(s.sucres) <= 600)) return fail('Sucres du vin invalides (g/L).', { champ: 'sucres' });
  const an = mutageValeursLot(db, p.lotId, s.date, p.contenantId, R0); const repris = !hasNum(s.tav) && an.tav !== null; if (repris) s = { ...s, tav: an.tav }; // TAV non saisi : celui de la dernière analyse, daté
  const c = mutageCalcul({ volL: p.vol, tav: s.tav, sucres: s.sucres, titre, alcoolL: s.alcoolL, tavVise: s.tavVise }, db); if (!c.ok) return fail(c.msg, { champ: c.champ || 'alcoolL' });
  const opsAvant = db.ops.slice(); // 0.58.0-alpha.2 : rien n'est changé si l'enregistrement est refusé
  if (old && old.recalageId) db.ops = db.ops.filter((o) => o.id !== old.recalageId);
  const qui = Array.isArray(s.operateurs) ? s.operateurs : [];
  // 0.58.0-alpha.2 : recalage.ajoutL — le rejeu ajoute l'alcool au volume de la cuve à cette date (une sortie saisie ensuite, plus tôt, compte) ;
  // volMesure (volume absolu) reste écrit pour les versions antérieures
  const r = opSave(db, { type: 'jaugeage', sousType: 'ajout_mutage', date: s.date, heure: s.heure || '', portionId: s.portionId, volMesure: Math.round((p.vol + c.alcoolL) * 100) / 100, motif: MUTAGE_MOTIF, recalage: { avantL: Math.round(p.vol * 10) / 10, pour: 'mutage', ajoutL: Math.round(c.alcoolL * 100) / 100 }, operateurs: qui });
  if (!r.ok) { db.ops = opsAvant; return r; } const recalageId = r.op.id;
  if (old) { const i = db.ops.findIndex((o) => o.id === recalageId); const j = db.ops.findIndex((o) => o.id === old.id); const rec = db.ops[i]; rec.seq = opSeqAvant(db, s.date, seqM, [rec.id, old.id]); if (i > j) { db.ops.splice(i, 1); db.ops.splice(j, 0, rec); } }
  const spec = { type: 'intrant', sousType: 'mutage', date: s.date, heure: s.heure || '', portionId: s.portionId, lignes: [{ produitId: pr.id, arrivageId: ar.id, qty: Math.round((c.alcoolL / f) * 1000) / 1000 }],
    mutage: { titre, alcoolL: c.alcoolL, alcoolPur: c.alcoolPur, volAvantL: Math.round(p.vol * 10) / 10, volApresL: c.volApresL, ...(hasNum(s.tav) ? { tav: num(s.tav) } : {}), ...(an.tavLe && num(s.tav) === an.tav ? { tavAnalyse: an.tavLe } : {}), ...(hasNum(s.sucres) ? { sucres: num(s.sucres) } : {}),
      ...(hasNum(s.tavVise) && !(num(s.alcoolL) > 0) ? { tavVise: num(s.tavVise) } : {}), tavObtenu: c.tavObtenu, ...(c.sucresApres !== null ? { sucresApres: c.sucresApres, tavTotal: c.tavTotal } : {}) },
    recalageId, operateurs: qui, notes: String(s.notes || '').slice(0, 1000), ...(s.motifDepassement ? { motifDepassement: s.motifDepassement } : {}) };
  // 0.204.0-alpha.1 (audit L4-15, L6c-05) : le vin muté passe au stade « Vin muté » (il restait en fermentation) ; seulement si la cuve mutée fait
  // l'essentiel du lot ; un mutage d'avant corrigé garde ce qu'il avait
  if (old) { if (old.stade) spec.stade = old.stade; } else { const st = stadeOrigine(db, 'mute'); const vl = sum(Object.values(R0.portions).filter((x) => x.lotId === p.lotId), (x) => x.vol); if (st && vl > 0 && p.vol >= vl / 2) spec.stade = st; }
  formPropreSpec(db, spec, 'mutage', 'mutage', s, old); // 0.115.0-alpha.1 : champs personnalisés
  const r2 = opSave(db, spec, editId, opts); if (!r2.ok) db.ops = opsAvant; return r2;
}

/* ---------- tries ---------- */
const estTrie = (op) => !!op && op.type === 'apport' && !!op.pesee && num(op.pesee.trie) > 0;
// le profil produit-il des vins doux (moelleux, liquoreux) ? (sections « Trie » du pressoir)
const profilVeutTries = (db) => { const pv = (db.settings && db.settings.profilViticole) || {}; return (pv.types || []).includes('doux') || (db.ops || []).some(estTrie); };
// numéro de trie suivant pour une parcelle (campagne) : dernier + 1 si la dernière trie est d'un autre jour
function trieSuivante(db, parcelleId, date, camp) {
  const L = (db.ops || []).filter((o) => estTrie(o) && o.parcelleId === parcelleId && (!camp || (o.date >= camp.debut && o.date <= camp.fin)));
  if (!L.length) return 1; const der = L.slice().sort((a, b) => num(b.pesee.trie) - num(a.pesee.trie))[0];
  return der.date === date ? num(der.pesee.trie) : num(der.pesee.trie) + 1;
}
// bilan des tries : par parcelle, par trie (kg, sucres et TAP moyens pondérés, états, dates) + alertes des cahiers des charges
function triesBilan(db, camp) {
  const L = (db.ops || []).filter((o) => estTrie(o) && (!camp || (o.date >= camp.debut && o.date <= camp.fin)));
  const k = mutageSucresTap(db); const par = {};
  L.forEach((o) => { const pid = o.parcelleId || ''; const n = num(o.pesee.trie); const P = (par[pid] = par[pid] || {}); const T = (P[n] = P[n] || { n, kg: 0, kgS: 0, sS: 0, kgT: 0, tS: 0, etats: [], dates: [], ops: [] });
    const kg = num(o.kg); T.kg += kg; T.ops.push(o.id); if (!T.dates.includes(o.date)) T.dates.push(o.date); if (o.pesee.etatTrie && !T.etats.includes(o.pesee.etatTrie)) T.etats.push(o.pesee.etatTrie);
    const s = hasNum(o.pesee.sucres) ? num(o.pesee.sucres) : hasNum(o.pesee.tap) ? num(o.pesee.tap) * k : null; if (s !== null) { T.kgS += kg; T.sS += s * kg; }
    const t = hasNum(o.pesee.tap) ? num(o.pesee.tap) : s !== null ? s / k : null; if (t !== null) { T.kgT += kg; T.tS += t * kg; } });
  return Object.keys(par).map((pid) => { const p = (db.parcelles || []).find((x) => x.id === pid);
    const cdc = p && p.appellationId && typeof cdcDeListe === 'function' ? cdcDeListe(db, p.appellationId) : null; const app = p && p.appellationId ? ((db.lists.appellations || []).find((x) => x.id === p.appellationId) || {}).label || '' : '';
    const B = cdc ? cdcBlocs(cdc, {}) : []; const mn = (kk) => { const v = B.map((b) => b[kk]).filter(hasNum).map(num); return v.length ? Math.min(...v) : null; }; const suMin = mn('su'); const tnMin = mn('tn');
    const tries = Object.values(par[pid]).sort((a, b) => a.n - b.n).map((T) => { const sucres = T.kgS ? Math.round((T.sS / T.kgS) * 10) / 10 : null; const tap = T.kgT ? Math.round((T.tS / T.kgT) * 100) / 100 : null; const alertes = [];
      if (suMin !== null && sucres !== null && sucres < suMin - 1e-9) alertes.push({ type: 'sucres', msg: `Trie ${T.n} : richesse en sucre de ${fmt(sucres, 0)} g/L, en dessous du minimum (${fmt(suMin, 0)} g/L) du cahier des charges « ${app} ».` });
      if (tnMin !== null && tap !== null && tap < tnMin - 1e-9) alertes.push({ type: 'tap', msg: `Trie ${T.n} : TAV naturel de ${fmt(tap, 1)} % vol, en dessous du minimum (${fmt(tnMin, 1)} % vol) du cahier des charges « ${app} ».` });
      return { n: T.n, kg: Math.round(T.kg), sucres, tap, etats: T.etats, dates: T.dates.sort(), ops: T.ops, alertes }; });
    return { parcelleId: pid, parcelle: p ? p.nom || p.label || pid : '', appellation: app, suMin, tnMin, kg: Math.round(sum(tries, (t) => t.kg)), tries }; }).sort((a, b) => String(a.parcelle).localeCompare(String(b.parcelle)));
}
