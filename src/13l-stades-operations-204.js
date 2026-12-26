/* ============ STADES ET OPÉRATIONS DES AUTRES CATÉGORIES DE VIN (0.204.0-alpha.1 — audit L4-15, L6c-05, L6c-13, L6c-14, L6c-21) ============
   Décision F de l'exploitation : toutes les catégories de vin. Base existante, à l'ouverture, UNE fois (trace settings.stades204 SANS DATE,
   dans SYNC_TRACES) :
   - stades « Vin muté » (rôle mutage) et « Sous voile » (rôle voile) ajoutés à leur place dans la liste des stades, sauf si l'exploitation
     en a déjà un (même identifiant, même rôle ou même nom : le sien est gardé tel quel et sert à la place) ; un stade retiré ensuite ne
     revient pas ;
   - aides des opérations d'apport d'oxygène, de l'arrêt de fermentation, de l'élevage sous voile et de la désalcoolisation : mises à jour
     seulement si elles sont encore celles d'origine.
   Les opérations « Édulcoration », « Gazéification » et « Flacons finis sans dégorgement » arrivent masquées, comme toute opération ajoutée au
   catalogue (30-store) ; le stade automatique de l'arrêt de fermentation et de l'élevage sous voile ne remplace jamais un réglage de
   l'exploitation. Rien n'est retiré, aucun lot n'est modifié. */
const STADES_204 = ['mute', 'sous_voile'];
const STADES_204_TRACE = 'stades204';
// opérations dont le stade automatique s'applique même à un vin encore en fermentation (arrêt voulu : fin de la fermentation)
const OPS_STADE_FORCE = ['arret_fermentation'];
const stadeNomCle = (x) => norm(String(x == null ? '' : x)).replace(/[^a-z0-9]+/g, ' ').trim();
// stade d'origine (identifiant) dans la liste de l'exploitation : le même, sinon celui du même rôle, sinon celui du même nom ('' : aucun)
function stadeOrigine(db, id) {
  if (stadeDef(db, id)) return id; const d = DEFAULT_STADES().find((x) => x.id === id); if (!d) return '';
  const s = (d.role && stadeRole(db, d.role)) || (stadeList(db).find((x) => [d.label, d.court].map(stadeNomCle).includes(stadeNomCle(x.label))) || {}).id; return s || '';
}
// stade automatique d'une opération pour un lot ('' : le lot garde le sien)
function opStadeAuto(db, catId, stadeLot) {
  const c = opDef(db, catId); const a = (c && c.stadeAuto) || null; if (!a || !a.actif) return ''; const st = stadeOrigine(db, a.stade); if (!st) return '';
  if (stadeAutoOK(db, stadeLot, st)) return st;
  return OPS_STADE_FORCE.includes(catId) && ['mout', 'ferm'].includes(stadePhase(db, stadeLot)) && stadePhase(db, st) === 'vin' ? st : '';
}
// [opération, champ, valeur d'origine d'avant] — la nouvelle valeur est celle du catalogue d'origine (DEFAULT_OPERATIONS)
const OPS_204_ORIGINE = [
  ['arret_fermentation', 'aide', 'Vins moelleux et liquoreux : fermentation arrêtée par le froid (puis sulfitage, filtration) pour garder des sucres : température et durée.'],
  ['elevage_voile', 'aide', 'Vin jaune et vins sous voile : fût non ouillé, voile de levures en surface ; état du voile, éthanal, niveau relevés.'],
  ['hyperoxygenation', 'aide', 'Moût blanc fortement oxygéné avant la fermentation pour faire précipiter les composés oxydables (brunissement plus tard évité) : dose d’oxygène et méthode.'],
  ['aeration_fa', 'aide', 'Apport d’oxygène pendant la fermentation alcoolique (remontage à l’air, cliquage, injection) pour soutenir les levures : moment, méthode et dose.'],
  ['cliquage', 'aide', 'Apport ponctuel d’oxygène dosé en élevage (injection par diffuseur) : dose et durée.'],
  ['micro_oxygenation', 'aide', 'Apport d’oxygène dosé et continu pour stabiliser la couleur et assouplir les tanins : dose (mL/L/mois) et durée relevées.'],
  ['desalcoolisation', 'aide', 'Alcool retiré du vin, partiellement ou totalement (osmose inverse, distillation sous vide, colonne à cônes rotatifs) : l’alcool retiré est enregistré comme « Alcool retiré », avec le TAV avant et après ; règles d’étiquetage à vérifier selon l’appellation.'],
];
function stades204Migrer(db) {
  if (!db || typeof db !== 'object') return db;
  const S = db.settings && typeof db.settings === 'object' ? db.settings : {}; if (S[STADES_204_TRACE]) return db;
  const cle = stadeNomCle; const ajoutes = []; const changements = [];
  if (db.lists && Array.isArray(db.lists.stades) && db.lists.stades.length) {
    const L = db.lists.stades.slice(); const D = DEFAULT_STADES();
    STADES_204.forEach((id) => {
      const i = D.findIndex((x) => x.id === id); const d = D[i];
      if (L.some((x) => x && (x.id === id || x.role === d.role || [d.label, d.court].map(cle).includes(cle(x.label))))) return;
      let pos = -1; for (let k = i - 1; k >= 0 && pos < 0; k -= 1) pos = L.findIndex((x) => x && x.id === D[k].id);
      // stades d'avant absents de la liste : juste avant le premier stade en flacons
      if (pos < 0) { const b = L.findIndex((x) => x && x.phase === 'bout'); pos = b < 0 ? L.length - 1 : b - 1; }
      // champs dans l'ordre que leur donne la normalisation des stades : base identique au second passage
      L.splice(pos + 1, 0, { phase: d.phase, role: d.role, ...d }); ajoutes.push(id);
    });
    if (ajoutes.length) db.lists.stades = L;
  }
  const O = db.lists && Array.isArray(db.lists.operations) ? db.lists.operations : null;
  if (O) {
    const D = DEFAULT_OPERATIONS();
    OPS_204_ORIGINE.forEach(([id, f, de]) => { const i = O.findIndex((x) => x && x.id === id); const d = D.find((x) => x.id === id); if (i < 0 || !d || O[i][f] !== de || d[f] === de) return; O[i] = { ...O[i], [f]: d[f] }; changements.push({ cle: `lists.operations.${id}.${f}`, de, a: d[f] }); });
  }
  // sans date : même trace sur tous les appareils
  db.settings = { ...S, [STADES_204_TRACE]: { version: '0.204.0-alpha.1', ajoutes, changements } };
  return db;
}
