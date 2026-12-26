/* Œnotrack 0.186.0-alpha.1 — déclaration de récolte, suite (moteur 16yh) : ce que la cave sait de plus sur votre récolte.
     drVinif(db, R, a) → { [produit « appellation|couleur »]: { liesL, enrichL, alcoolL, moutApteL } } (jamais gardé) :
       liesL     lies et bourbes soutirées (fractions des pressurages, pertes « lies » et « bourbes » des soutirages) → ligne Q proposée ;
       enrichL   hausse de volume des enrichissements → ligne P (« enrichissement compris », notice de la douane) ;
       sortiL    sorties de cave en vrac (0.203.0-alpha.1) : seulement comparées aux moûts vendus de la ligne H ;
       alcoolL, moutApteL   mutages : alcool ajouté (ligne P2) et moût muté (ligne P1), seulement pour une appellation de
                 vins doux naturels ou de vins de liqueur (un ratafia est signalé, jamais compté dans la colonne de l'AOC) ;
     part de chaque lot qui vient de votre récolte : pesées pressées au prorata des kilos, moûts reçus, assemblages (drLotParts).
   Opérations du 1er août au 31 décembre de l'année des vendanges. Lignes P1 et P2 : montrées seulement si un produit est concerné. */
const DR_LIGNES_VDN = ['P1', 'P2'];
const DR_LIGNES_VOL = ['K', 'L', 'M', 'N', 'O', 'P', 'P1', 'P2', 'Q', 'R', 'S', 'T'];
const drVinifFin = (a) => `${num(a)}-12-31`;
// part de chaque lot venue de votre récolte, par produit : { [lotId]: { [clé]: part 0–1 } }
function drLotParts(db, R, a) {
  const recs = drReceptions(db, R, a).filter((r) => r.propre); const parPesee = {}; recs.filter((r) => r.kind === 'pesee').forEach((r) => { parPesee[r.opId] = r.cle; });
  const reg = drReglage(db); const mout = {};
  (db.ops || []).forEach((o) => {
    if (!o || o.type !== 'entree_mout' || !isoOK(o.date) || caCampagneDe(o.date) !== a) return;
    moutLots(o).forEach((l) => { if (!l.lotId || !(l.vol > 0)) return; const m = mout[l.lotId] || (mout[l.lotId] = {});
      l.parts.forEach((x) => { const p = (db.parcelles || []).find((y) => y && y.id === x.e.parcelleId); const cle = drCle((p && p.appellationId) || drAppDuCru(db, x.e.cruId || (p && p.cruId)), x.e.couleur || 'blanc'); const L = ligneApporteurs(x.e, o); const part = L.length ? sum(L.filter((ap) => drEstPropre(db, ap.id, reg)), (ap) => ap.part) : 1; if (part > 0) m[cle] = (m[cle] || 0) + (part * x.vol) / l.vol; }); });
  });
  const memo = {};
  const de = (id) => {
    if (memo[id]) return memo[id]; memo[id] = {}; const lot = (R.lots || {})[id]; if (!lot) return memo[id]; const out = {}; const add = (m, k) => Object.keys(m).forEach((c) => { out[c] = (out[c] || 0) + m[c] * k; });
    const S = compSources(R, lot); const tv = sum(S, (s) => num(s.volL));
    if (mout[id]) add(mout[id], 1);
    else if (S.length && tv > 0) S.forEach((s) => add(de(s.lotId), num(s.volL) / tv));
    else if (lot.type === 'fraction' && (lot.parentIds || []).length && lot.apports == null) add(de(lot.parentIds[0]), 1);
    else if (Array.isArray(lot.apports) && lot.apports.length) { const tk = sum(lot.apports, (x) => num(x.kg)); if (tk > 0) lot.apports.forEach((x) => { const c = parPesee[x.apportId]; if (c) add({ [c]: 1 }, num(x.kg) / tk); }); }
    memo[id] = out; return out;
  };
  return de;
}
function drVinif(db, R, a) {
  const out = {}; const part = drLotParts(db, R, a); const fin = drVinifFin(a); const deb = `${num(a)}-08-01`; const vide = () => ({ liesL: 0, enrichL: 0, alcoolL: 0, moutApteL: 0, sortiL: 0 });
  const add = (lotId, k, L) => { if (!lotId || !(L > 0)) return; const p = part(lotId); Object.keys(p).forEach((c) => { const x = out[c] || (out[c] = vide()); x[k] += L * p[c]; }); };
  const ops = {}; (db.ops || []).forEach((o) => { if (o && isoOK(o.date) && o.date >= deb && o.date <= fin) ops[o.id] = o; });
  const recs = drReceptions(db, R, a).filter((r) => r.propre && r.kind === 'pesee'); const pp = dpPartsPesees(db); recs.forEach((r) => { const L = (pp[r.opId] || {}).liesL || 0; if (L > 0) { const x = out[r.cle] || (out[r.cle] = vide()); x.liesL += L; } });
  (R.flows || []).forEach((f) => { if (f && f.kind === 'perte' && (f.typeId === 'lies' || f.typeId === 'bourbes') && ops[f.opId]) add(f.lotId, 'liesL', -num(f.L)); });
  Object.values(ops).forEach((o) => {
    const lotId = (R.pinfo[o.portionId] || {}).lotId || ((R.apps || []).find((x) => x.opId === o.id) || {}).lotId;
    if (o.type === 'sortie' && lotId) add(lotId, 'sortiL', num(o.volL)); // 0.203.0-alpha.1 : ce qui est sorti de la cave en vrac, comparé aux moûts vendus (ligne H)
    const xe = (R.enrichis || {})[o.id]; const va = opVolumesAjout(R, o); // 0.204.0-alpha.1 (audit L4-04, L5-09) : volumes du rejeu, ajouts de sucre par une autre opération compris
    if (xe && ((va && va.ajoute) || !(o.enrichissement && typeof o.enrichissement === 'object'))) add(lotId, 'enrichL', xe.ajoutL);
    else if (o.enrichissement && typeof o.enrichissement === 'object') { const e = o.enrichissement; const v0 = num(e.volL); const vf = enrichVolFinal(db, o, v0); add(lotId, 'enrichL', num(e.augmentationL) > 0 ? num(e.augmentationL) : vf > v0 && v0 > 0 ? vf - v0 : 0); }
    if (o.mutage && typeof o.mutage === 'object') { add(lotId, 'alcoolL', num(o.mutage.alcoolL)); add(lotId, 'moutApteL', va ? va.avantL : num(o.mutage.volAvantL)); }
  });
  Object.values(out).forEach((x) => Object.keys(x).forEach((k) => { x[k] = Math.round(x[k]); })); return out;
}
// appellation de vins doux naturels ou de vins de liqueur
const DR_CATS_VDN = ['vdn', 'liqueur'];
function drAppVdn(db, appId) { const app = ((db.lists && db.lists.appellations) || []).find((x) => x && x.id === appId); const ref = app && app.ref && app.ref.id ? appRefDef(app.ref.id) : null; return !!(ref && (ref.cats || []).some((x) => DR_CATS_VDN.includes(x))); }
// mutage d'un produit d'une autre appellation (ratafia…) : jamais compté dans ses lignes P, P1 et P2, seulement signalé
const drMutage = (db, c) => { const vi = (c && c.vinif) || {}; return drAppVdn(db, c && c.appellationId) ? { alcoolL: num(vi.alcoolL), moutApteL: num(vi.moutApteL), hors: false } : { alcoolL: 0, moutApteL: 0, hors: num(vi.alcoolL) > 0 }; };
// produit concerné par les lignes P1 et P2 : appellation de vins doux naturels ou de vins de liqueur, ou valeur saisie
const drVdnConcerne = (db, c) => { const v = (c && c.v) || {}; return num(v.P1) > 0 || num(v.P2) > 0 || drAppVdn(db, c && c.appellationId); };
const drLignesVol = (db, cols) => DR_LIGNES_VOL.filter((k) => !DR_LIGNES_VDN.includes(k) || (cols || []).some((c) => drVdnConcerne(db, c)));
