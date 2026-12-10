/* ============ SYNCHRONISATION : magasins IndexedDB de l'appareil (0.94.0-alpha.1) ============ */
// Base IndexedDB « oenotrack-sync » : magasins « instantanes » (versions communes) et « lien » (dossiers choisis, journal des conflits).
// Déplacé de l'interface (68f-drive.jsx) vers le moteur : le connecteur des dossiers de l'ordinateur et du réseau
// (34-cloud-fournisseurs.js) l'appelle, et le moteur ne dépend d'aucune fonction de l'interface (tools/verifier-moteur.cjs).
// Hors d'un navigateur (Node, tests du moteur), sdb() échoue proprement : la promesse est rejetée, rien n'est écrit.
const SYNC_DB = 'oenotrack-sync';
let _sdb = null;
function sdb() {
  if (_sdb) return _sdb;
  _sdb = new Promise((res, rej) => {
    try { const r = window.indexedDB.open(SYNC_DB, 1); r.onupgradeneeded = () => { const d = r.result; ['instantanes', 'lien'].forEach((n) => { if (!d.objectStoreNames.contains(n)) d.createObjectStore(n); }); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error || new Error('IndexedDB')); } catch (e) { rej(e); }
  });
  _sdb.catch(() => { _sdb = null; });
  return _sdb;
}
const sdbRun = (store, mode, fn) => sdb().then((d) => new Promise((res, rej) => { const tx = d.transaction(store, mode); const rq = fn(tx.objectStore(store)); tx.oncomplete = () => res(rq ? rq.result : undefined); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); }));
