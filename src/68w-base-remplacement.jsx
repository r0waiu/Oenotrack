/* ============ 0.82.0-alpha.1 — REMPLACEMENT DE LA BASE : ce qui est effacé de l'appareil (interface) ============
   Moteur : 30b-base-remplacement.js. Réinitialisation à vide (« purge, sécurité gardée ») : documents joints, instantanés et journal des
   conflits de la synchronisation, cache du cadastre, préférences d'affichage effacés ; un seul point de restauration gardé (celui écrit
   juste avant, pour pouvoir annuler) ; comptes, coffre, réglages de l'IA et connexion aux services gardés. Import d'une sauvegarde ou
   reprise de la base d'un dossier partagé : documents que la nouvelle base ne cite plus effacés, instantanés de synchronisation oubliés. */

// documents de l'appareil qu'aucune fiche de la base ne cite (base remplacée)
async function appareilDocsPurger(db) {
  let n = 0;
  try { const cles = await docKeys(); for (const k of docsOrphelins(cles, db)) { try { await docDel(k); n += 1; } catch (e) { /* suivant */ } } } catch (e) { /* stockage indisponible */ }
  try { await docsTextePurger(db); } catch (e) { /* jamais lu */ } // 0.183.0-alpha.1 : texte des documents retirés
  return n;
}
// instantanés (versions communes) et journal des conflits rangé sur l'appareil : le prochain dossier relié est un premier contact
async function appareilSyncOublier() {
  for (const st of ['instantanes', 'lien']) { try { await sdbRun(st, 'readwrite', (s) => s.clear()); } catch (e) { /* magasin absent */ } }
  try { window.sessionStorage.removeItem(SYNC_OUVERTURE_CLE); } catch (e) { /* ignoré */ }
}
async function appareilCartoVider() {
  try {
    const d = await cartoIdb();
    await new Promise((res) => { try { const tx = d.transaction('donnees', 'readwrite'); tx.objectStore('donnees').clear(); tx.oncomplete = () => res(); tx.onerror = () => res(); } catch (e) { res(); } });
    try { d.close(); } catch (e) { /* ignoré */ }
  } catch (e) { /* jamais téléchargé */ }
}
function appareilPrefsPurger() {
  let n = 0; try { const L = []; for (let i = 0; i < window.localStorage.length; i += 1) { const k = window.localStorage.key(i); if (k && appareilPrefAPurger(k)) L.push(k); } L.forEach((k) => { window.localStorage.removeItem(k); n += 1; }); } catch (e) { /* stockage indisponible */ }
  return n;
}
// points de restauration : seul le plus récent (écrit juste avant la réinitialisation) reste
async function pointsRetourGarderDernier() {
  try { const L = ((await gardeRun('readonly', (s) => s.getAll())) || []).sort((a, b) => (a.date < b.date ? 1 : -1)); for (const p of L.slice(1)) await pointRetourSuppr(p.id); return L.length ? 1 : 0; } catch (e) { return 0; }
}
// réinitialisation à vide : tout ce qui appartient à l'ancienne base sur cet appareil
async function appareilReinitialiser(nd) {
  const docs = await appareilDocsPurger(nd); await appareilSyncOublier(); await appareilCartoVider(); const prefs = appareilPrefsPurger(); await pointsRetourGarderDernier();
  return { docs, prefs };
}
// import d'une sauvegarde (remplacement total) : documents de l'ancienne base, instantanés de synchronisation
async function appareilApresImport(nd) { const docs = await appareilDocsPurger(nd); await appareilSyncOublier(); return { docs }; }
