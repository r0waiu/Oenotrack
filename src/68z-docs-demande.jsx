/* ============ DOCUMENTS « À LA DEMANDE » : ce qui occupe l'appareil, libérer de la place, rapatrier (0.100.0-alpha.1) ============
   Paramètres › Sauvegarde & Drive › Documents joints. Moteur : 30d-docs-demande.js ; branchements : 45-docs.jsx (DOC_DISTANT),
   68g-stockage.jsx (useCloud : docsLiberer, docsRapatrier). Choix validés : « libération automatique + bouton », « FDS en vigueur +
   épingle ». Rien dans la base : les copies libérées sont notées dans l'état de la synchronisation de cet appareil. */
// 0.197.0-alpha.1 : taille réelle des autres réserves de l'appareil, mesurée à la demande (moteur : cachesLignes, octetsDe)
async function idbMesurer(nom, magasins, n) {
  if (typeof indexedDB === 'undefined') return null; if (indexedDB.databases) { try { if (!(await indexedDB.databases()).some((x) => x.name === nom)) return { n: 0, octets: 0 }; } catch (e) { /* liste refusée : ouverture directe */ } }
  return new Promise((res) => { const r = indexedDB.open(nom); let neuf = false; r.onupgradeneeded = () => { neuf = true; r.transaction.abort(); }; r.onerror = () => res(neuf ? { n: 0, octets: 0 } : null);
    r.onsuccess = () => { const b = r.result; const M = magasins.filter((x) => b.objectStoreNames.contains(x)); if (!M.length) { b.close(); res({ n: 0, octets: 0 }); return; } const tx = b.transaction(M, 'readonly'); const T = { n: 0, octets: 0 };
      M.forEach((x) => { const q = tx.objectStore(x).openCursor(); q.onsuccess = () => { const c = q.result; if (!c) return; T.octets += octetsDe(c.value); if (!n || n(c.key)) T.n += 1; c.continue(); }; });
      tx.oncomplete = () => { b.close(); res(T); }; tx.onerror = () => { b.close(); res(null); }; tx.onabort = () => { b.close(); res(null); }; }; });
}
async function cachesMesurer() {
  const m = {};
  try { if (typeof caches !== 'undefined') { const T = { n: 0, octets: 0 }; for (const k of (await caches.keys()).filter((x) => x.startsWith('oenotrack-'))) { const c = await caches.open(k); for (const q of await c.keys()) { const r = await c.match(q); if (r) { T.n += 1; T.octets += (await r.blob()).size; } } } m.application = T; } } catch (e) { /* page ouverte depuis un fichier */ }
  const cad = await idbMesurer(CARTO_IDB, ['donnees'], (k) => String(k).startsWith('commune:')); if (cad) m.cadastre = cad;
  const tx = await idbMesurer('oenotrack-docs-texte', ['textes']); if (tx) m.textes = tx;
  const P = [await idbMesurer(GARDE_DB, [GARDE_RETOURS]), await idbMesurer(SYNC_DB, ['instantanes'])].filter(Boolean); if (P.length) m.restauration = { n: P.reduce((s, x) => s + x.n, 0), octets: P.reduce((s, x) => s + x.octets, 0) };
  return m;
}
function CachesMesure() {
  const { toast } = useApp(); const [m, setM] = useState(null); const [busy, setBusy] = useState(false);
  const mesurer = async () => { setBusy(true); try { setM(await cachesMesurer()); } catch (e) { toast('Mesure impossible dans ce navigateur.', 'bad'); } setBusy(false); };
  return (<div className="mt-2" data-caches-mesure={m ? 'oui' : 'non'}>
    {m ? <ul className="list-disc pl-5 text-sm">{cachesLignes(m).map((x) => <li key={x.id} data-cache={x.id} data-cache-octets={x.octets}><span>{x.label}</span>{' : '}<span>{x.texte}</span></li>)}</ul> : null}
    <Btn size="sm" kind="ghost" disabled={busy} onClick={mesurer} data-caches-mesurer="">{busy ? 'Mesure en cours…' : m ? '↻ Mesurer de nouveau' : 'Mesurer le reste (application, cadastre, copies)'}</Btn>
  </div>);
}
function DocsEspaceBloc() {
  const { db, cloud, toast, confirm, stockage, setTab } = useApp(); const DD = useDocsDemande();
  const [locaux, setLocaux] = useState(null); const [busy, setBusy] = useState('');
  const lie = !!(cloud && cloud.lie && !(cloud.etat || {}).suspendu); const nomS = lie && cloud.F ? cloud.F.nom : '';
  const relire = useCallback(async () => { try { setLocaux(new Set(await docKeys())); } catch (e) { setLocaux(new Set()); } }, []);
  const sigLib = Object.keys(DD.liberes).length;
  useEffect(() => { relire(); }, [relire, (db.docs || []).length, sigLib]);
  if (!locaux) return null;
  const a = { locaux, distants: (cloud && cloud.etat && cloud.etat.docsDistants) || {}, liberes: DD.liberes, gardes: DD.gardes, ouverts: DD.ouverts };
  const oc = docsOccupation(db, a); const resume = docsDemandeResume(oc, lie);
  const liberer = async (quoi) => {
    const cible = quoi === 'archives' ? oc.archives : oc.liberables;
    if (!(await confirm({ title: quoi === 'archives' ? `Libérer ${cible.n} version(s) archivée(s) ?` : `Libérer ${cible.n} document(s) ?`, ok: 'Libérer la place',
      body: `Leur copie sur cet appareil est retirée (${docTaille(cible.octets)}). Ils restent listés et dans le dossier « ${cloud.etat.dossier.nom} » (${nomS}) : ils se téléchargent à l’ouverture. Sans connexion, ils ne s’ouvrent pas.` }))) return;
    setBusy('liberer'); try { const n = await cloud.docsLiberer({ quoi: quoi === 'archives' ? 'archives' : undefined }); toast(n ? `${n} document(s) libéré(s) sur cet appareil : ils restent dans ${nomS}.` : 'Rien à libérer : les documents ne sont pas encore dans le dossier, ou une synchronisation est en cours.', n ? undefined : 'warn'); }
    catch (e) { toast((e && e.message) || 'Libération impossible.', 'bad'); }
    setBusy(''); relire(); if (stockage && stockage.relire) stockage.relire();
  };
  const rapatrier = async () => {
    setBusy('rapatrier'); let x = null; try { x = await cloud.docsRapatrier(); } catch (e) { x = { n: 0, reste: oc.liberes.n, message: (e && e.message) || '' }; }
    toast(x.reste ? `${x.n} document(s) remis sur cet appareil, ${x.reste} restent dans le dossier (connexion ou place insuffisante).` : `${x.n} document(s) remis sur cet appareil.`, x.reste ? 'warn' : undefined);
    setBusy(''); relire(); if (stockage && stockage.relire) stockage.relire();
  };
  const LIB = { whiteSpace: 'normal', textAlign: 'left', maxWidth: '100%', height: 'auto' }; // libellés longs : retour à la ligne au téléphone (jamais plus large que l'écran)
  return (
    <div className="min-w-0 rounded-md border border-line p-3" data-docs-espace={lie ? 'lie' : 'non-lie'}>
      <div className="mb-1 text-sm font-semibold">Place prise par les documents sur cet appareil</div>
      <ul className="list-disc pl-5 text-sm" data-docs-espace-resume="">{resume.map((x, i) => <li key={i}>{x}</li>)}</ul>
      {stockage && stockage.pct !== null ? <p className="help mt-1" data-docs-espace-navigateur="">{`Espace du navigateur utilisé : ${fmt(stockage.pct, 1)} % (${docTaille(stockage.usage)} sur ${docTaille(stockage.quota)}).`}</p> : null}
      <CachesMesure />
      {lie ? <>
        <p className="help mt-2">Quand la place manque, Œnotrack libère de lui-même la copie locale des documents déjà envoyés dans le dossier relié : les versions archivées d’abord, puis les documents les moins ouverts. Les FDS en vigueur et les documents épinglés « Garder ici » restent toujours sur cet appareil.</p>
        <div className="mt-2 flex min-w-0 flex-wrap gap-2">
          <Btn style={LIB} disabled={!!busy || !oc.archives.n} onClick={() => liberer('archives')} data-docs-liberer="archives">{`Libérer les versions archivées (${oc.archives.n} · ${docTaille(oc.archives.octets)})`}</Btn>
          <Btn style={LIB} disabled={!!busy || !oc.liberables.n} onClick={() => liberer('tout')} data-docs-liberer="tout">{`Libérer tout ce qui est déjà dans le dossier (${oc.liberables.n} · ${docTaille(oc.liberables.octets)})`}</Btn>
          {oc.liberes.n ? <Btn style={LIB} kind="ghost" disabled={!!busy} onClick={rapatrier} data-docs-rapatrier="">{busy === 'rapatrier' ? 'Téléchargement…' : `Tout remettre sur cet appareil (${oc.liberes.n})`}</Btn> : null}
        </div>
      </> : <p className="help mt-2" data-docs-espace-sans-dossier="">Pour libérer de la place sans rien perdre, reliez un dossier (Google Drive, OneDrive, Dropbox, dossier de l’ordinateur ou du réseau) : les documents déjà envoyés dans ce dossier pourront alors quitter cet appareil et se télécharger à l’ouverture. <button type="button" className="linkish" onClick={() => setTab('params', 'sauvegarde')}>Synchronisation entre appareils</button>{oc.liberes.n ? <span className="block">{`${oc.liberes.n} document(s) ne sont que dans le dossier relié avant : reliez-le de nouveau pour les ouvrir.`}</span> : null}</p>}
    </div>
  );
}
