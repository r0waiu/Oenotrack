/* ============ PLUSIEURS VIGNOBLES : RÉGLAGES SELON L'ORIGINE (0.57.0-alpha.1) ============
   Une exploitation peut produire dans plusieurs vignobles à la fois (settings.profilViticole.regions, tous égaux ; `region` = le premier,
   lu par les versions antérieures). Quand il y en a plusieurs, les réglages qui dépendent du vignoble suivent l'origine de la vendange :
   - origine d'une pesée : son appellation (pesee.appellationId), sinon l'appellation de sa parcelle, sinon le vignoble de son cru
     (crus[].region, posé quand le cru vient d'une aire géographique) ; d'un marc : celle de ses pesées ; d'un lot : ses appellations
     (lotAppellations, au prorata des parcelles) ;
   - profil de pressurage d'un marc (pressoirParams(db, op)) : AOC Champagne si la vendange est champenoise, « Crémant » pour un
     effervescent français, sinon libre ; valeurs réglées de chaque profil reprises (settings.pressoir.valeursProfils) ;
   - enrichissement maximal (chaptalMaxPour) : zone viticole de l'UE de l'origine (la plus stricte si plusieurs), sinon le réglage commun ;
   - référentiel de l'appellation (AOC Champagne) d'un lot : seulement si le lot vient de Champagne (refAppellationLot).
   Avec un seul vignoble, rien ne change (réglages communs, comme avant). Fonctions pures, sans donnée nouvelle dans la base. */

// vignoble d'une appellation de la liste de l'exploitation (référence du référentiel, région corrigée par les cahiers) ; '' si inconnu
function appellationRegion(db, appId) {
  const a = ((db && db.lists && db.lists.appellations) || []).find((x) => x && x.id === appId); if (!a) return '';
  const r = a.ref && a.ref.id && typeof appRefDef === 'function' ? appRefDef(a.ref.id) : null; const g = (r && r.region) || (a.ref && a.ref.region) || '';
  return profilRegionDef(g) ? g : '';
}
const cruRegion = (db, cruId) => { const c = ((db && db.crus) || []).find((x) => x && x.id === cruId); return c && profilRegionDef(c.region) ? c.region : ''; };
// vignoble d'origine d'une pesée (opération « apport »)
function peseeRegion(db, op) {
  if (!op) return ''; const p = op.pesee || {};
  const a = p.appellationId ? appellationRegion(db, p.appellationId) : ''; if (a) return a;
  const par = op.parcelleId ? ((db.parcelles || []).find((x) => x && x.id === op.parcelleId) || null) : null;
  const b = par && par.appellationId ? appellationRegion(db, par.appellationId) : ''; if (b) return b;
  return cruRegion(db, op.cruId || (par && par.cruId)) || '';
}
// vignobles d'origine d'un marc (pressurage) ou d'une pesée : liste sans doublon, régions inconnues écartées
function opRegions(db, op) {
  if (!op) return [];
  if (op.type === 'apport') { const g = peseeRegion(db, op); return g ? [g] : []; }
  if (op.type === 'pressurage') return uniq((op.charges || []).map((c) => peseeRegion(db, (db.ops || []).find((x) => x.id === c.apportId))).filter(Boolean));
  return [];
}
// vignobles d'un lot d'après ses appellations (au prorata de ses parcelles)
function lotRegions(db, R, lotId) {
  if (typeof lotAppellations !== 'function' || !R) return [];
  try { return uniq(lotAppellations(db, R, lotId).map((x) => (x.appId ? appellationRegion(db, x.appId) : '')).filter(Boolean)); } catch (e) { return []; }
}
// profil de pressurage voulu pour des vignobles d'origine
function pressoirProfilPour(db, regions) {
  const RR = (regions || []).filter((g) => profilRegionDef(g)); if (!RR.length) return '';
  if (RR.includes('champagne')) return 'champagne';
  const T = profilViticole(db).types || []; const mousse = T.includes('effervescent') || T.includes('ancestrale');
  return mousse && RR.every((g) => (profilRegionDef(g) || {}).pays === 'France') ? 'cremant' : 'libre';
}
// enrichissement maximal (% vol) : réglage commun avec un seul vignoble ; sinon zone de l'origine (la plus stricte), réglage commun à défaut
function chaptalMaxPour(db, regions) {
  const g = chaptalReglages(db).max; if (!profilMulti(db)) return g;
  const RR = (regions || []).filter((x) => profilRegionDef(x)); const st = (db.settings || {}); const pv = profilViticole(db);
  const regleMain = hasNum(st.chaptalMax) && !(hasNum(pv.chaptalMax) && num(pv.chaptalMax) === num(st.chaptalMax)); // réglé à la main : gardé
  if (regleMain || !RR.length) return g; const m = profilEnrichMax(RR); return m > 0 ? m : g;
}
// référentiel d'appellation d'un lot : un seul vignoble → celui du profil ; plusieurs → celui des vignobles du lot (origine inconnue : celui du profil)
function refAppellationLot(db, R, lotId) {
  if (!profilMulti(db)) return refAppellation(db);
  const RR = lotRegions(db, R, lotId); if (!RR.length) return refAppellation(db); // origine inconnue : comme avant (le plus prudent)
  const l = REG_LABELS.find((x) => x.type === 'appellation' && (x.regions || []).some((g) => RR.includes(g))); return l ? l.id : null;
}
