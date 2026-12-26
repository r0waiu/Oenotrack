/* ============ BASE ABÎMÉE : LA RÉPARATION FAITE À L'OUVERTURE EST DITE (0.203.0-alpha.1, audit L2-10) ============
   normSansVides (30-store) retire les éléments vides ou illisibles d'une collection et met de côté une collection qui n'est pas une liste
   (« <nom>Illisible », rien n'est effacé). C'était fait sans un mot. La base lue est comparée avant réparation ; le compte est montré une
   fois, à l'ouverture (la base réparée est enregistrée aussitôt). Rien de nouveau dans la base. */
function baseReparations(j) {
  if (!j || typeof j !== 'object') return []; const L = [];
  NORM_COLLECTIONS.forEach((k) => {
    const v = j[k]; if (v === undefined || v === null) return;
    if (!Array.isArray(v)) { L.push({ coll: k, n: 1, liste: true }); return; }
    const n = v.filter((x) => !normObj(x)).length; if (n) L.push({ coll: k, n });
  });
  return L;
}
const baseReparationNom = (x) => { const N = SYNC_NOMS[x.coll] || []; return (x.n > 1 || x.liste ? N[1] : N[0]) || x.coll; };
