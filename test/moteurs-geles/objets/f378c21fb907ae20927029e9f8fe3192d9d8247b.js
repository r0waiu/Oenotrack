/* ============ « DÉBOURBAGE À FROID » MASQUÉ D'OFFICE (0.117.0-alpha.1) ============
   Demande de l'exploitation du 14/12/2026 : « débourbage » et « débourbage à froid », c'est la même opération ; choix validé « une seule
   opération » — « Débourbage » seul dans les propositions (la température se saisit dans son formulaire d'origine), « Débourbage à froid »
   masqué une seule fois, à l'ouverture, dans toute base où il n'a jamais servi (base neuve comprise) (trace
   settings.ops117 SANS DATE, dans SYNC_TRACES) ; une base où il a déjà servi le garde affiché ; rien n'est retiré, il se réaffiche dans le
   catalogue. Une version antérieure garde le masquage (opération du catalogue) et la trace. */
const OPS_117_TRACE = 'ops117';
function ops117Migrer(db) {
  if (!db || typeof db !== 'object') return db;
  const S = db.settings && typeof db.settings === 'object' ? db.settings : {}; if (S[OPS_117_TRACE]) return db;
  const ops = db.lists && Array.isArray(db.lists.operations) ? db.lists.operations : null; let masque = false;
  if (ops) {
    const i = ops.findIndex((x) => x && x.id === 'debourbage_froid');
    const sert = (db.ops || []).some((o) => o && o.sousType === 'debourbage_froid') || (db.previsions || []).some((p) => p && ((p.f && p.f.sousType === 'debourbage_froid') || p.type === 'debourbage_froid'));
    if (i >= 0 && !ops[i].masque && !sert) { ops[i] = { ...ops[i], masque: true }; masque = true; }
  }
  db.settings = { ...S, [OPS_117_TRACE]: { version: '0.117.0-alpha.1', masque } };
  return db;
}
