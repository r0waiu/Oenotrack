/* ============ ANALYSES : INDEX DES BULLETINS (0.58.0-alpha.2) ============
   La liste des analyses cherchait le bulletin de chaque ligne en parcourant tous les documents (analyseBulletin, 16f) : avec un millier
   d'analyses, l'onglet devenait lent. L'index se calcule une fois par liste de documents et rend, pour une analyse, exactement le même
   document qu'analyseBulletin (le premier de db.docs dont l'id est bulletinDocId ou dont analyseIds contient l'analyse). */
function analysesBulletinsIndex(db) {
  const parId = new Map(); const parAnalyse = new Map(); // id → rang du premier document (ordre de db.docs)
  (db && Array.isArray(db.docs) ? db.docs : []).forEach((d, i) => {
    if (!d) return;
    if (d.id != null && !parId.has(d.id)) parId.set(d.id, i);
    if (Array.isArray(d.analyseIds)) d.analyseIds.forEach((x) => { if (!parAnalyse.has(x)) parAnalyse.set(x, i); });
  });
  const docs = (db && db.docs) || [];
  return (a) => {
    if (!a) return null;
    const i1 = a.bulletinDocId && parId.has(a.bulletinDocId) ? parId.get(a.bulletinDocId) : Infinity;
    const i2 = parAnalyse.has(a.id) ? parAnalyse.get(a.id) : Infinity;
    const i = Math.min(i1, i2); return i === Infinity ? null : docs[i];
  };
}
// nombre de lignes affichées d'un coup dans la liste des analyses (« Afficher plus » ajoute une page)
const ANALYSES_PAGE = 50;
