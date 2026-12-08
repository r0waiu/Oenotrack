/* ============ RECHIFFREMENT EN TÂCHE DE FOND (0.87.0-alpha.1, audit S-m12) ============
   Documents joints, instantanés de synchronisation et points de restauration rangés en clair dans IndexedDB (avant 0.38, ou sur un
   navigateur alors sans coffre) sont chiffrés par le coffre de l'appareil, un à un, pendant les temps morts, une fois par appareil
   (localStorage « oenotrack-rechiffre » = version qui a fini). Rien n'est retiré : chaque élément est réécrit à la même clé, chiffré, et
   relu avant de passer au suivant ; une erreur laisse l'élément tel quel (il reste lisible) et le travail reprend à l'ouverture suivante. */
async function rechiffrerAppareil(o) {
  o = o || {}; const res = { docs: 0, instantanes: 0, points: 0, erreurs: 0 }; if (!coffrePret()) return res;
  const pause = () => new Promise((r) => setTimeout(r, o.pauseMs === undefined ? 30 : o.pauseMs));
  // documents joints
  let cles = []; try { cles = (await docKeys()) || []; } catch (e) { cles = []; }
  for (const id of cles) {
    try {
      const b = await idbRun('readonly', (st) => st.get(id)); if (!b || typeof b.slice !== 'function') continue;
      const tete = new Uint8Array(await b.slice(0, COFFRE_MAGIC.length).arrayBuffer()); if (!coffreOctetsEnClair(tete)) continue;
      const c = await coffreBlobChiffrer(b); await idbRun('readwrite', (st) => st.put(c, id));
      const relu = await coffreBlobDechiffrer(await idbRun('readonly', (st) => st.get(id))); if (!relu || relu.size !== b.size) throw new Error('relecture');
      res.docs += 1;
    } catch (e) { res.erreurs += 1; }
    await pause();
  }
  // instantanés de synchronisation et journal des conflits rangé
  try {
    const L = await sdb().then((d) => new Promise((ok, ko) => { const out = []; const tx = d.transaction('instantanes', 'readonly'); const q = tx.objectStore('instantanes').openCursor(); q.onsuccess = () => { const c = q.result; if (c) { if (c.value && coffreTexteEnClair(c.value.db)) out.push(c.key); c.continue(); } else ok(out); }; q.onerror = () => ko(q.error); }));
    for (const k of L) { try { const x = await sdbRun('instantanes', 'readonly', (st) => st.get(k)); if (x && coffreTexteEnClair(x.db)) { const t = await coffreTexteChiffrer(x.db); await sdbRun('instantanes', 'readwrite', (st) => st.put({ ...x, db: t }, k)); res.instantanes += 1; } } catch (e) { res.erreurs += 1; } await pause(); }
  } catch (e) { /* aucun instantané */ }
  // points de restauration
  try {
    const P = (await gardeRun('readonly', (st) => st.getAll())) || [];
    for (const x of P) { if (!x || !coffreTexteEnClair(x.db)) continue; try { const t = await coffreTexteChiffrer(x.db); await gardeRun('readwrite', (st) => st.put({ ...x, db: t })); res.points += 1; } catch (e) { res.erreurs += 1; } await pause(); }
  } catch (e) { /* aucun point */ }
  return res;
}
// lancé une fois par version sur cet appareil, 20 secondes après l'ouverture, pendant un temps mort
function useRechiffrement() {
  useEffect(() => {
    let fini = false; let deja = ''; try { deja = window.localStorage.getItem(COFFRE_RECHIFFRE_KEY) || ''; } catch (e) { deja = ''; }
    if (deja === APP_VERSION) return undefined; // une fois par version (un document rangé sans coffre entre-temps est repris à la suivante)
    const t = setTimeout(() => { const go = async () => { if (fini || !coffrePret() || (typeof ongletBloque === 'function' && ongletBloque())) return; const r = await rechiffrerAppareil(); if (!r.erreurs) { try { window.localStorage.setItem(COFFRE_RECHIFFRE_KEY, APP_VERSION); } catch (e) { /* refait la prochaine fois */ } } }; const ric = window.requestIdleCallback; if (ric) ric(() => { go(); }, { timeout: 10000 }); else go(); }, (typeof window !== 'undefined' && window.__rechiffreMs) || 20000);
    return () => { fini = true; clearTimeout(t); };
  }, []);
}
