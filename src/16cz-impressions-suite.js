/* ============ IMPRESSIONS : LES RESTES (0.197.0-alpha.1) ============
   Restes des 0.168 et 0.183 : plan de maintenance en couleur, mise en page propre à chaque liste.
   Données : db.impressionsPlans[] — un élément « listes:<nom> » par liste qui a sa mise en page (mêmes champs que « listes » ; sans lui, la
   liste suit la mise en page commune) ; l'élément « maintenance » reçoit couleur { param, rev, etendue, legende } (paramètres des produits
   de maintenance, plus « type » : préventive ou réglementaire). Une version antérieure garde ces champs et imprime comme avant. */
const IMP_LISTE_RE = /^listes:[a-z0-9-]{1,60}$/;
const impListeCle = (nom) => `listes:${String(nom || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 60)}`;
// la liste a-t-elle sa propre mise en page ?
const impListePropre = (db, nom) => !!impEnregistre(db, impListeCle(nom));

// ---------- couleurs du plan de maintenance ----------
const PMC_TYPES = { preventive: '#2f6fb3', reglementaire: '#d64541', curative: '#e8a13a' };
const PMC_TYPE = { id: 'type', label: 'Type de maintenance' };
const planMaintCouleurParams = () => [CP_PARAMS[0], PMC_TYPE, ...cpParams('maintenance').filter((p) => p.id)];
// 0.202.0-alpha.1 : fond et bandeau peuvent chacun suivre le type de maintenance ou un paramètre des produits
function planMaintCouleurNorm(x, copie) {
  return cpReglageNorm('maintenance', x, copie, planMaintCouleurParams().map((p) => p.id));
}
const planMaintCouleur = (db) => { const e = impEnregistre(db, 'maintenance') || {}; return planMaintCouleurNorm(e.couleur, e[CP_COPIE]); };
function planMaintCouleurSet(db, c, uid, maintenant) {
  const v = planMaintCouleurNorm(c); if (!Array.isArray(db.impressionsPlans)) db.impressionsPlans = [];
  const i = db.impressionsPlans.findIndex((x) => x && x.id === 'maintenance'); const av = i >= 0 ? db.impressionsPlans[i] : { id: 'maintenance', ...impDefaut() };
  const ap = { ...av, couleur: v, ...cpCopieChamp(v, av), par: uid || av.par || '', le: maintenant || new Date().toISOString() };
  if (i >= 0) db.impressionsPlans[i] = ap; else db.impressionsPlans.push(ap); return okr({ couleur: v });
}
// couleurs d'une ligne du plan : son type, ou ses produits prévus ; [{ id, label, couleur }]
function planMaintCouleursDe(db, e, c) {
  if (!c || !c.param || !e) return [];
  if (c.param === 'type') { const k = e.type || 'preventive'; return [{ id: k, label: hygLib(MAINT_TYPES, k), couleur: PMC_TYPES[k] || '#8a9199' }]; }
  const vus = new Set(); return (e.produits || []).map((p) => maintProdDef(db, p.produitId)).filter(Boolean).flatMap((p) => cpDe(db, 'maintenance', p, c)).filter((x) => !vus.has(x.id) && vus.add(x.id));
}
function planMaintLegende(db, listes, c) {
  if (!c || c.param !== 'type') return cpLegende(db, 'maintenance', listes, c);
  const vus = new Set(listes.flat().map((x) => x.id)); const V = MAINT_TYPES.filter((x) => vus.has(x[0])).map(([id, label]) => ({ id, label, couleur: PMC_TYPES[id] || '#8a9199' }));
  return V.length ? { titre: PMC_TYPE.label, rev: '', valeurs: V, param: 'type' } : null;
}
const planMaintTeintes = (db, e, c) => cpTeintesPar(c, (k) => planMaintCouleursDe(db, e, k));
const planMaintLegendes = (db, T, c) => cpLegendesPar(db, c, T, (listes, k) => planMaintLegende(db, listes, k));
// produits prévus dans les lignes actives (réglage des couleurs)
function planMaintProduits(db) { const vus = new Set(); return planMaintenance(db).filter((e) => e.actif !== false).flatMap((e) => e.produits || []).map((p) => maintProdDef(db, p.produitId)).filter((p) => p && !vus.has(p.id) && vus.add(p.id)); }
