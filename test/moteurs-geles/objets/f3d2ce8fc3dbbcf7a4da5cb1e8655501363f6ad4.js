/* ============ MÊME N° DE LOT À DEUX ÉTAPES (0.127.0-alpha.1) ============
   Demande de l'exploitation : « j'ai deux mêmes numéros de lots sur deux stades différents : cela doit être accepté ».
   Choix validés : « étapes différentes » (un n° n'est refusé que deux fois à la même étape, selon la règle de codification de cette
   étape) et « un avis discret » dans le formulaire.
   Étape d'un lot = étape de codification à laquelle il est né (pressurage, fraction, entrée de moûts, lot de cuve, réception de vin,
   assemblage, tirage, mise en flacons…) : trace de codification du lot, sinon opération qui l'a créé, sinon nature du lot. Un lot qui
   reçoit un nouveau code à un changement de stade garde l'étape où il est né.
   Rien n'est gardé dans la base. */
const CODE_ETAPES = {
  marc: 'Pressurage', fraction: 'Fraction de pressurage', mout: 'Entrée de moûts', cuve: 'Lot de cuve', vin: 'Réception de vin',
  vendange_cuve: 'Encuvage', goutte: 'Écoulage', presse: 'Pressurage des marcs',
  assemblage: 'Assemblage', tirage: 'Tirage', mise: 'Mise en flacons', lattes_achat: 'Réception de flacons', remise: 'Remise en cercle', lies: 'Lies et bourbes', jus: 'Filtration des bourbes',
};
const CODE_ETAPE_TYPE = { pressee: 'marc', fraction: 'fraction', mout: 'mout', assemblage: 'assemblage', cuvee_tirage: 'tirage', mise_bouteille: 'mise', vendange: 'vendange_cuve', goutte: 'goutte', presse: 'presse', lies: 'lies', vin_clair: 'vin', vin_reserve: 'vin' };
const codeEtapeConnue = (e) => !!e && (!!CODE_ETAPES[e] || String(e).startsWith('op:'));
const codeCle = (code) => norm(String(code == null ? '' : code)).trim();
// étape d'un lot ; opDe(id) : accès rapide à une opération (facultatif)
function codeEtapeLot(db, lot, opDe) {
  if (!lot) return '';
  const s = lot.codif && lot.codif.stade; if (codeEtapeConnue(s)) return s;
  if (lot.type === 'lies') return 'lies';
  const o = lot.opId ? (opDe ? opDe(lot.opId) : (db.ops || []).find((x) => x && x.id === lot.opId)) : null;
  if (o) { let e = codifStadePourOp(db, o.type, o); if (e === 'marc' && lot.type === 'fraction') e = 'fraction'; if (codeEtapeConnue(e)) return e; }
  return CODE_ETAPE_TYPE[lot.type] || 'vin';
}
function codeEtapeNom(db, etape) {
  if (CODE_ETAPES[etape]) return CODE_ETAPES[etape];
  if (String(etape || '').startsWith('op:')) { const id = String(etape).slice(3); const o = ((db.lists || {}).operations || []).find((x) => x && x.id === id); return (o && o.label) || id; }
  return String(etape || '');
}
// lots qui portent ce n° (casse et accents ignorés), sauf ceux de l'opération corrigée
function codeLotsDe(db, code, exclure) {
  const c = codeCle(code); if (!c) return []; const ex = exclure || [];
  return (db.lots || []).filter((l) => l && !ex.includes(l.id) && codeCle(l.code) === c);
}
// n° déjà porté par un lot né à la même étape
function codePrisEtape(db, etape, code, exclure) { return codeLotsDe(db, code, exclure).some((l) => codeEtapeLot(db, l) === etape); }
// lots qui portent ce n° à une autre étape (avis du formulaire, jamais un refus)
function codeAutresEtapes(db, etape, code, exclure) {
  return codeLotsDe(db, code, exclure).map((l) => { const e = codeEtapeLot(db, l); return { id: l.id, code: l.code, etape: e, nom: codeEtapeNom(db, e), date: l.date || '' }; }).filter((x) => x.etape !== etape);
}
// lots créés par une opération (exclus quand on la corrige)
function codeLotsDeOp(db, op) {
  if (!op) return [];
  const ids = [op.lotId, op.parentLotId, ...(op.fractions || []).map((f) => f && f.lotId), ...(op.lots || []).map((x) => x && x.lotId)].filter(Boolean);
  (db.lots || []).forEach((l) => { if (l && l.opId === op.id && !ids.includes(l.id)) ids.push(l.id); });
  return ids;
}
// groupes de lots qui portent le même n° à la même étape (synchronisation) : [{ code, etape, ids }] ; une étape dont la règle de
// codification autorise les doublons (« aucune unicité », « avertir ») n'est jamais signalée
function codeDoublesEtape(db) {
  const par = new Map(); (Array.isArray(db.lots) ? db.lots : []).forEach((l) => { if (!l || typeof l !== 'object') return; const c = String(l.code || '').trim(); if (!c) return; if (!par.has(c)) par.set(c, []); par.get(c).push(l); });
  const out = []; let idx = null;
  const opDe = (id) => { if (!idx) { idx = new Map(); (Array.isArray(db.ops) ? db.ops : []).forEach((o) => { if (o && o.id) idx.set(o.id, o); }); } return idx.get(id); };
  par.forEach((L, code) => {
    if (L.length < 2) return; const g = {};
    L.forEach((l) => {
      // code gardé d'un lot de cuve (0.64) : le nouveau lot porte exprès le n° du lot qu'il remplace
      const o = l.opId ? opDe(l.opId) : null; if ((l.codif && l.codif.repris) || (o && o.cuveAuto && o.cuveAuto.mode === 'garde')) return;
      const e = codeEtapeLot(db, l, opDe); (g[e] = g[e] || []).push(l.id);
    });
    Object.keys(g).forEach((e) => { if (g[e].length < 2) return; const uni = (codifRegleDe(db, e) || {}).unicite; if (uni === 'aucune' || uni === 'avert') return; out.push({ code, etape: e, ids: g[e] }); });
  });
  return out;
}
