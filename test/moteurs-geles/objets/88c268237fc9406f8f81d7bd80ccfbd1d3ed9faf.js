/* ============ CODIFICATION À DEUX NIVEAUX EN CAVE (0.58.0-alpha.1, choix validé « deux règles distinctes ») ============
   1er niveau — lots de moûts : chaque moût d'une entrée de moûts (compartiment, citerne : e.numLot, règle « mout_recu », trace e.codif
   gardée avec la ligne) et chaque fraction d'un pressurage (règle « fraction », inchangée) ;
   2e niveau — lot de cuve : les moûts réunis dans une cuve à l'entrée (règle « mout », inchangée) et la réunion, dans une même cuve, de
   lots de moûts déjà en cuve (opération « Réunion en lot de cuve » = assemblage de sous-type lot_cuve, règle « cuve ») : les lots de
   moûts restent les sources tracées ; une version antérieure voit un assemblage (mêmes volumes rejoués).
   Surcharge ponctuelle (choix validé « partout à la saisie ») : le code proposé reste modifiable pour ce lot seulement ; la règle n'est
   pas changée, la trace porte « manuel » (codifTrace). */
// contexte d'un moût reçu (variables de la règle : cépage, fraction, cru, partenaire, revendication, couleur, cuve, millésime)
function codifCtxMout(db, f, e, o) {
  e = e || {}; const comp = { cepages: e.cepageId ? { [e.cepageId]: 1 } : {}, fractions: e.fractionId ? { [e.fractionId]: 1 } : {}, crus: e.cruId ? { [e.cruId]: 1 } : {}, apporteurs: {} };
  const aps = Array.isArray(e.apporteurs) && e.apporteurs.length ? e.apporteurs.map((a) => a && a.id).filter(Boolean) : [e.apporteurId || (f && f.apporteurId)].filter(Boolean); aps.forEach((a) => { comp.apporteurs[a] = 1; });
  const ech = e.cruId && typeof cruEchelle === 'function' ? cruEchelle(db, e.cruId) : ''; const dest = (Array.isArray(e.dests) ? e.dests : []).find((d) => d && d.contenantId) || {};
  const mil = String(e.millesime || (f && f.millesime) || yearOf((f && f.date) || todayISO()));
  return { date: (f && f.date) || todayISO(), choix: (f && f.codifChoix) || {}, comp, ...(ech ? { echelle: ech } : {}), qualif: e.qualifId || 'conv', couleur: e.couleur || '', fractionId: e.fractionId || '', apporteurId: aps[0] || '', contenantId: dest.contenantId || '', millesimes: /^\d{4}$/.test(mil) ? { [mil]: 1 } : {}, codeFournisseur: String(e.numFournisseur || ''), exclure: (o && o.exclure) || [] };
}
// identifiants des moûts d'une opération (exclus des codes déjà pris quand on la modifie)
const codifMoutsDe = (op) => (op && op.type === 'entree_mout' ? (op.entrees || []).map((_, i) => `${op.id}:${i}`) : []);
// n° proposé pour chaque moût de l'entrée : lignes déjà numérotées à la main gardées ; les codes de la même saisie sont réservés
// → [{ i, code, g (génération, pour la trace) }] ; règle absente : []
function codifMoutsNumeroter(db, f, old) {
  const date = (f && f.date) || todayISO(); if (!codifActif(db, 'mout_recu', date)) return [];
  const E = (f && f.entrees) || []; const reserves = []; const out = []; const ex = codifMoutsDe(old);
  E.forEach((e, i) => { const t = String((e && e.numLot) || '').trim(); if (t && !(e.codifAuto && t === e.codifAuto)) { reserves.push({ code: t }); return; } });
  E.forEach((e, i) => {
    const t = String((e && e.numLot) || '').trim(); if (t && !(e.codifAuto && t === e.codifAuto)) return;
    const g = codifGenerer(db, 'mout_recu', { ...codifCtxMout(db, f, e, { exclure: ex }), reserves });
    if (g && g.ok && g.code) { reserves.push({ code: g.code, cpt: g.cpt, cle: g.cle }); out.push({ i, code: g.code, g }); }
  });
  return out;
}
// trace d'un moût enregistré : parties et rang si le n° est celui proposé, sinon « manuel » (rang gardé)
const codifMoutTrace = (e) => (e && e.codifG ? codifTrace(e.codifG, String(e.numLot || '').trim(), null) : (e && e.codif) || null);
// n° de moût déjà pris dans une autre entrée (règle « refus » par défaut)
function codifMoutPris(db, code, old) { const ex = codifMoutsDe(old); return codifCodePris(db, 'mout_recu', code, ex); }

/* ---------- réunion en lot de cuve ---------- */
// cuves qui contiennent plusieurs lots de moûts (stade moût ou en fermentation) à la date : réunion proposée
// → [{ contenantId, nom, portions: [{ id, lotId, code, vol }], vol }]
function cuvesAReunir(db, R) {
  if (!R || !R.portions) return []; const par = {};
  Object.values(R.portions).forEach((p) => { if (!p || !p.contenantId || !(num(p.vol) > 0.5)) return; const l = R.lots[p.lotId]; if (!l || l.mixtion || l.type === 'tirage' || l.type === 'mise_bouteille') return; const ph = (stadeDef(db, l.stade) || {}).phase; if (ph && ph !== 'mout' && ph !== 'ferm') return; /* lots de moûts (reçus ou pressurés) seulement */ (par[p.contenantId] = par[p.contenantId] || []).push(p); });
  return Object.keys(par).map((cid) => { const P = par[cid]; const lots = uniq(P.map((p) => p.lotId)); if (lots.length < 2) return null; const c = (db.contenants || []).find((x) => x.id === cid) || {};
    if (c.type === 'fut' || /f[uû]t|barrique/i.test(String(c.typeId || ''))) return null;
    return { contenantId: cid, nom: c.nom || cid, portions: P.map((p) => ({ id: p.id, lotId: p.lotId, code: (R.lots[p.lotId] || {}).code || '', vol: r2(num(p.vol)) })), vol: r2(sum(P, (p) => num(p.vol))) }; })
    .filter(Boolean).sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr', { numeric: true }));
}
// préremplissage du formulaire « Réunion en lot de cuve » : toutes les portions de la cuve, destination = la même cuve
function reunionCuvePreset(db, R, contenantId) {
  const c = cuvesAReunir(db, R).find((x) => x.contenantId === contenantId); if (!c) return null;
  return { sousType: 'lot_cuve', sources: c.portions.map((p) => ({ portionId: p.id, volL: String(p.vol) })), destId: contenantId, ltype: 'assemblage' };
}
