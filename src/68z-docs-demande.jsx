/* ============ DOCUMENTS « À LA DEMANDE » : ce qui occupe l'appareil, libérer de la place, rapatrier (0.100.0-alpha.1) ============
   Paramètres › Sauvegarde & Drive › Documents joints. Moteur : 30d-docs-demande.js ; branchements : 45-docs.jsx (DOC_DISTANT),
   68g-stockage.jsx (useCloud : docsLiberer, docsRapatrier). Choix validés : « libération automatique + bouton », « FDS en vigueur +
   épingle ». Rien dans la base : les copies libérées sont notées dans l'état de la synchronisation de cet appareil. */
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
