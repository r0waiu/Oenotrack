/* ============ REMPLIR LES CUVES EN TOTALITÉ (0.75.0-alpha.1) ============
   Demande de l'exploitation : un bouton qui remplit en totalité la ou les cuves d'une opération, puis les volumes restent modifiables
   à la main. Choix validés : « entrées + transferts » (entrée de vin et reprise de stock — avec « ＋ Autre contenant » et la sélection
   multiple —, entrée de moûts, transfert, soutirage, débourbage), « global + par cuve » (« ⤒ Remplir … » au-dessus des cuves et
   « ⤒ Plein » à côté de chaque volume), et « il la complète avec le volume nécessaire afin qu'elle soit pleine » : le volume d'une
   ligne devient ce qu'il faut pour que la cuve soit pleine, compte tenu de ce qu'elle contient déjà à la date de l'opération
   (autres lots compris) et des autres lignes de la même saisie qui la remplissent.
   Capacité = `volMax` du contenant, sinon celle de son barème de jaugeage. Transfert : volume repris = place libre + pertes, jamais
   plus que le stock de la portion source. Rien n'est gardé dans la base : simple aide à la saisie. */
const REMPLIR_TOLERANCE_L = 0.5;
const REMPLIR_RAISONS = ['ok', 'sans_contenant', 'inconnu', 'sans_capacite', 'pleine', 'meme_contenant', 'sans_source', 'source_vide'];
// contenu d'un contenant dans un état rejoué (somme des portions)
function remplirContenu(R, cid) {
  let t = 0; Object.values((R && R.portions) || {}).forEach((p) => { if (p && p.contenantId === cid) t += num(p.vol) || 0; }); return r2(t);
}
// capacité en litres (volMax, sinon barème) ; 0 si inconnue
function remplirCapacite(db, c) {
  if (!c) return 0; const v = num(c.volMax); if (v > 0) return v;
  const b = typeof baremeDe === 'function' ? baremeDe(db, c.id) : null; const cap = b ? baremeCapacite(b) : 0; return cap > 0 ? cap : 0;
}
/* place libre d'un contenant : autresL = volumes déjà prévus vers ce contenant dans la même saisie (autres lignes).
   → { cid, nom, cap, contenu, autres, place, raison } ; place en litres (arrondie au centilitre, jamais négative) */
function remplirPlace(db, R, cid, autresL) {
  const autres = r2(num(autresL) || 0);
  if (!cid) return { cid: '', nom: '', cap: 0, contenu: 0, autres, place: 0, raison: 'sans_contenant' };
  const c = (db.contenants || []).find((x) => x && x.id === cid);
  if (!c) return { cid, nom: '', cap: 0, contenu: 0, autres, place: 0, raison: 'inconnu' };
  const cap = remplirCapacite(db, c); const contenu = remplirContenu(R, cid);
  if (!(cap > 0)) return { cid, nom: c.nom || '', cap: 0, contenu, autres, place: 0, raison: 'sans_capacite' };
  const place = Math.max(0, Math.floor((cap - contenu - autres) * 100) / 100);
  return { cid, nom: c.nom || '', cap, contenu, autres, place, raison: place > REMPLIR_TOLERANCE_L ? 'ok' : 'pleine' };
}
/* lignes = [{ cid, volL }] dans l'ordre du formulaire ; i = ligne à remplir.
   → { volL (texte en litres, comme les champs du formulaire, ou null si rien à changer), ...remplirPlace } */
function remplirLigne(db, R, lignes, i) {
  const L = Array.isArray(lignes) ? lignes : []; const l = L[i] || {};
  let autres = 0; L.forEach((x, k) => { if (k !== i && x && x.cid && x.cid === l.cid) autres += num(x.volL) || 0; });
  const p = remplirPlace(db, R, l.cid, autres);
  return { ...p, i, volL: p.raison === 'ok' ? String(p.place) : null }; // cuve déjà pleine : volume saisi laissé tel quel
}
/* bouton global : chaque contenant de la saisie est complété ; quand plusieurs lignes visent le même contenant, les premières gardent
   leur volume et la dernière complète (choix validé « il la complète »).
   → { vols: [texte | inchangé], lignes: [résultat par ligne], resume: { remplies, pleines, sansCapacite, sansContenant, cuves } } */
function remplirToutes(db, R, lignes) {
  const L = Array.isArray(lignes) ? lignes : []; const derniere = {};
  L.forEach((x, k) => { if (x && x.cid) derniere[x.cid] = k; });
  const vols = L.map((x) => (x ? x.volL : '')); const res = [];
  const resume = { remplies: 0, pleines: 0, sansCapacite: 0, sansContenant: 0, cuves: 0 }; const vus = new Set();
  L.forEach((x, k) => {
    if (!x || !x.cid) { resume.sansContenant += 1; res.push({ i: k, raison: 'sans_contenant', volL: null }); return; }
    if (derniere[x.cid] !== k) { res.push({ i: k, cid: x.cid, raison: 'gardee', volL: null }); return; }
    const r = remplirLigne(db, R, vols.map((v, j) => ({ cid: (L[j] || {}).cid, volL: v })), k); res.push(r);
    if (!vus.has(x.cid)) { vus.add(x.cid); resume.cuves += 1; }
    if (r.raison === 'ok') { vols[k] = r.volL; resume.remplies += 1; } else if (r.raison === 'pleine') resume.pleines += 1; else if (r.raison === 'sans_capacite' || r.raison === 'inconnu') resume.sansCapacite += 1;
  });
  return { vols, lignes: res, resume };
}
/* transfert, soutirage, débourbage : volume repris de la portion source pour remplir le contenant de destination
   (place libre + pertes, plafonné au stock de la portion). → { volL, place, limite: 'source' | '', raison, … } */
function remplirTransfert(db, R, { portionId, destId, pertesL }) {
  const pertes = Math.max(0, r2(num(pertesL) || 0));
  const p = portionId ? ((R && R.portions) || {})[portionId] : null;
  if (!destId) return { ...remplirPlace(db, R, ''), volL: null, limite: '' };
  if (!p) return { ...remplirPlace(db, R, destId), raison: 'sans_source', volL: null, limite: '' };
  if (p.contenantId === destId) return { ...remplirPlace(db, R, destId), raison: 'meme_contenant', volL: null, limite: '' };
  const pl = remplirPlace(db, R, destId);
  if (pl.raison !== 'ok') return { ...pl, volL: null, limite: '' };
  const stock = r2(num(p.vol) || 0);
  if (!(stock > REMPLIR_TOLERANCE_L)) return { ...pl, raison: 'source_vide', volL: null, limite: '' };
  const voulu = r2(pl.place + pertes);
  return voulu > stock ? { ...pl, volL: String(stock), limite: 'source', stock } : { ...pl, volL: String(voulu), limite: '', stock };
}
// morceaux du résultat du bouton global (chacun traduit par motif) ; [] si rien à dire
function remplirResumeParts(r) {
  const s = (r && r.resume) || {}; const out = [];
  if (s.remplies) out.push(s.remplies > 1 ? `${s.remplies} cuves remplies` : '1 cuve remplie');
  if (s.pleines) out.push(s.pleines > 1 ? `${s.pleines} cuves déjà pleines` : '1 cuve déjà pleine');
  if (s.sansCapacite) out.push(s.sansCapacite > 1 ? `${s.sansCapacite} cuves sans capacité connue` : '1 cuve sans capacité connue');
  if (s.sansContenant) out.push(s.sansContenant > 1 ? `${s.sansContenant} lignes sans cuve choisie` : '1 ligne sans cuve choisie');
  return out;
}
const remplirResumeTexte = (r) => remplirResumeParts(r).join(' · ');
// lignes d'une entrée de vin / reprise de stock : premier contenant puis « ＋ Autre contenant » (f.autres)
const repriseRemplirLignes = (f) => [{ cid: (f && f.contenantId) || '', volL: (f && f.volL) || '' }, ...((f && Array.isArray(f.autres)) ? f.autres : []).map((a) => ({ cid: (a && a.contenantId) || '', volL: (a && a.volL) || '' }))];

/* ---------- 0.198.0-alpha.1 (audit n° 2, E-C1, E-C2) ---------- */
// ce qu'une cuve contient déjà, pour les listes de destination : « vide », « 4,80 hL de P25-02-T blanc », « 0,60 hL de liqueur LT26-01 »
function contContenuTexte(db, R, cid) {
  const q = typeof liqEnContenant === 'function' ? liqEnContenant(R, cid) : null; if (q) return `${fmtL(q.vol)} de liqueur ${q.code || ''}`.trim();
  const P = Object.values((R && R.portions) || {}).filter((p) => p && p.contenantId === cid && num(p.vol) > REMPLIR_TOLERANCE_L).sort((a, b) => num(b.vol) - num(a.vol));
  if (!P.length) return 'vide'; const l = (R.lots || {})[P[0].lotId] || {}; const coul = l.couleur && typeof couleurLabel === 'function' ? couleurLabel(db, l.couleur).toLowerCase() : '';
  return `${fmtL(sum(P, (p) => p.vol))} de ${[l.code || '?', coul].filter(Boolean).join(' ')}${P.length > 1 ? ` + ${P.length - 1}` : ''}`;
}
// volume proposé d'office pour un mouvement : jamais plus que la place libre de la destination ; pour un ouillage, jamais le stock de la source
// → { volL (texte, '' = rien à proposer), raison : '' | 'pleine' | 'sans_capacite' | 'attente' }
function mouvementPropose(db, R, { portionId, destId, pertesL, ouillage }) {
  const p = portionId ? ((R && R.portions) || {})[portionId] : null; if (!p) return { volL: '', raison: '' }; const stock = String(r2(num(p.vol)));
  if (!destId) return ouillage ? { volL: '', raison: 'attente' } : { volL: stock, raison: '' };
  if (destId === p.contenantId) return { volL: ouillage ? '' : stock, raison: '' };
  const pl = remplirPlace(db, R, destId); if (pl.raison === 'pleine') return { volL: '', raison: 'pleine' };
  if (pl.raison !== 'ok') return { volL: ouillage ? '' : stock, raison: 'sans_capacite' };
  return { volL: String(Math.min(r2(num(p.vol)), r2(pl.place + Math.max(0, num(pertesL) || 0)))), raison: '' };
}

/* ---------- 0.199.0-alpha.1 : « Ouiller ces fûts » en un geste (audit n° 2, E-M8), dose d'un intrant (E-m1) ---------- */
/* contenants à ouiller réunis par vin : un groupe par lot (le plus gros du contenant), avec le vin proposé pour ouiller = une autre cuve qui
   contient le même lot (jamais un autre vin d'office : il se choisit dans le formulaire). Contenant déjà plein d'après les volumes
   enregistrés : gardé dans la saisie sans volume, il n'est pas ouillé tant qu'aucun volume n'est écrit.
   → [{ lotId, contIds, pleins: [ids], manqueL, sourceId (cuve · lot) | '', preset }] */
function ouillageGroupes(db, R, contIds) {
  const G = {}; const vus = new Set(); const P = Object.values((R && R.portions) || {}).filter((p) => p && num(p.vol) > REMPLIR_TOLERANCE_L);
  (contIds || []).forEach((cid) => { if (!cid || vus.has(cid)) return; vus.add(cid);
    const p = P.filter((x) => x.contenantId === cid).sort((a, b) => num(b.vol) - num(a.vol))[0]; if (!p) return;
    (G[p.lotId] = G[p.lotId] || { lotId: p.lotId, contIds: [] }).contIds.push(cid); });
  return Object.values(G).map((g) => {
    const vol = {}; const pleins = []; g.contIds.forEach((cid) => { const pl = remplirPlace(db, R, cid); if (pl.raison === 'ok') vol[cid] = r2(pl.place); else if (pl.raison === 'pleine') pleins.push(cid); });
    const ordre = [...g.contIds.filter((c) => vol[c]), ...g.contIds.filter((c) => !vol[c])]; const manqueL = r2(sum(Object.values(vol), (v) => v));
    const S = P.filter((p) => p.lotId === g.lotId && !g.contIds.includes(p.contenantId)).sort((a, b) => num(b.vol) - num(a.vol)); const src = S.find((p) => num(p.vol) >= manqueL) || S[0] || null;
    // jamais plus que le vin de la source
    let reste = src ? num(src.vol) : Infinity; const v = (cid) => { if (!vol[cid]) return ''; const x = r2(Math.min(vol[cid], reste)); reste -= x; return x > 0.005 ? String(x) : ''; };
    const vols = ordre.map(v);
    return { lotId: g.lotId, contIds: ordre, pleins, manqueL, sourceId: src ? src.id : '', preset: { ...(src ? { portionId: src.id } : {}), destId: ordre[0], volL: vols[0], mouvs: ordre.slice(1, MOUV_MAX).map((cid, i) => mouvLigneVide('source', { destId: cid, volL: vols[i + 1] })) } };
  }).sort((a, b) => b.contIds.length - a.contIds.length);
}
// ligne d'un ouillage sans volume vers un contenant déjà plein : laissée de côté, elle n'empêche pas d'enregistrer les autres
const ouillageLignePleine = (db, R, f, m) => !!m && !hasNum(m.volL) && !!mouvDest(f, m) && remplirPlace(db, R, mouvDest(f, m)).raison === 'pleine';
// quantité (dans l'unité du produit) pour une dose en g/hL ou mL/hL et un volume → texte, '' si impossible
function doseVersQte(dose, unite, volL) {
  if (!doseUnit(unite) || !(num(volL) > 0) || !hasNum(dose) || !(num(dose) >= 0)) return '';
  const un = toBase(1, unite); return un > 0 ? String(Math.round((num(dose) * (num(volL) / 100) / un) * 1000) / 1000) : '';
}
// produits de l'opération d'abord (sulfitage : sulfitants, levurage : levures…), puis les autres
function intrantOrdreOp(L, catId) {
  const fam = typeof PLANV_OP_FAMILLE !== 'undefined' ? PLANV_OP_FAMILLE[catId] : ''; if (!fam) return L;
  const de = (p) => !!p && (p.famille || (typeof catFamilleDevine === 'function' ? catFamilleDevine(p.nom) : '')) === fam;
  return [...L.filter(de), ...L.filter((p) => !de(p))];
}
