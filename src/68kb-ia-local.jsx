/* ============ PARAMÈTRES › ASSISTANT IA — MODÈLE INSTALLÉ SUR L'ORDINATEUR (0.58.0-alpha.1) ============
   IaLocalCarte : encart simple (« sans compte ni clé, rien ne sort de l'ordinateur ») et état ; IaLocalGuide : guide pas à pas (outil,
   système, installation, modèle conseillé, autorisation d'Œnotrack avec la commande à copier, détection, choix du modèle, test).
   Réglage de cet appareil seulement (iaConfigEcrire) ; l'assistant commun « modèle de chaque poste » se règle dans IaEspaceCard. */
function IaLocalCarte({ config, onConfig, poste }) {
  const [ouvert, setOuvert] = useState(false); const L = iaLocalDeConfig(config); const actif = L && config.source !== 'espace' && iaActivePerso(config).url === L.url;
  return (
    <div className="card space-y-2 p-4" data-ia-local="">
      <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">🖥 Modèle d’IA installé sur cet ordinateur</h3>{L ? <Chip tone={actif || poste ? 'ok' : ''}><span>{actif || poste ? 'relié' : 'réglé, non utilisé'}</span><span translate="no">{` · ${(iaLocalDef(L.outil) || { nom: '' }).nom} · ${L.modele}`}</span></Chip> : null}</div>
      <p className="text-sm">{poste ? 'Votre administrateur a choisi un modèle installé sur chaque ordinateur : installez-le ici en suivant le guide (gratuit, sans compte ni clé).' : 'Sans compte ni clé : un logiciel gratuit (Ollama ou LM Studio) fait tourner l’IA sur votre ordinateur. Rien ne sort de l’exploitation ; il faut un ordinateur assez récent (8 Go de mémoire au moins) et quelques Go d’espace disque.'}</p>
      <div className="flex flex-wrap gap-2"><Btn kind={L ? undefined : 'primary'} onClick={() => setOuvert(true)} data-ia-local-guide="">{L ? 'Revoir le guide pas à pas…' : 'Installer et relier pas à pas…'}</Btn>
        {L && !actif && !poste ? <Btn onClick={() => { const r = iaLocalAppliquer(iaConfigLire(), L.outil || 'ollama', L.url, L.modele, L.le); if (r.ok) onConfig(r.config); }} data-ia-local-utiliser="">Utiliser ce modèle</Btn> : null}</div>
      {ouvert ? <IaLocalGuide config={config} onConfig={onConfig} onClose={() => setOuvert(false)} /> : null}
    </div>
  );
}
function IaLocalGuide({ config, onConfig, onClose }) {
  const { toast } = useApp(); const L0 = iaLocalDeConfig(config);
  const [outil, setOutil] = useState((L0 && L0.outil) || 'ollama'); const [os, setOs] = useState(() => iaLocalOs(typeof navigator !== 'undefined' ? navigator.userAgent : ''));
  const [det, setDet] = useState(null); const [busy, setBusy] = useState(''); const [modele, setModele] = useState((L0 && L0.modele) || ''); const [test, setTest] = useState(null);
  const origine = typeof location !== 'undefined' ? location.origin : ''; const E = useMemo(() => iaLocalEtapes(outil, os, origine), [outil, os, origine]);
  const T = iaLocalDef(outil); const trouve = det && det.find((x) => x.outil === outil);
  const copier = async (t) => { try { await navigator.clipboard.writeText(t); toast('Commande copiée : collez-la dans le terminal.'); } catch (e) { toast('Copie impossible : sélectionnez la commande et copiez-la.', 'bad'); } };
  const detecter = async () => { setBusy('det'); setTest(null); try { const r = await iaLocalDetecter(); setDet(r); const x = r.find((y) => y.outil === outil && y.etat === 'ok') || r.find((y) => y.etat === 'ok'); if (x) { setOutil(x.outil); if (!x.modeles.includes(modele)) setModele(x.modeles[0] || ''); } } finally { setBusy(''); } };
  const utiliser = async () => {
    const r = iaLocalAppliquer(iaConfigLire(), outil, (trouve && trouve.url) || T.url, modele); if (!r.ok) { toast(r.msg, 'bad'); return; }
    onConfig(r.config); setBusy('test'); setTest(null);
    try { const R = await iaDemander({ ...iaActivePerso(r.config), pret: true }, { system: 'Tu réponds en français, en une phrase courte.', texte: 'Test de connexion depuis Œnotrack : réponds « Connexion réussie ».', max: 60, delai: 120000 }); setTest({ ok: true, msg: R.texte.slice(0, 240) || 'Connexion établie.' }); }
    catch (e) { setTest({ ok: false, msg: (e && e.message) || String(e) }); }
    setBusy('');
  };
  const etat = (x) => (x.etat === 'ok' ? `${x.nom} trouvé : ${x.modeles.length} modèle(s)` : x.etat === 'bloque' ? `${x.nom} est démarré mais n’autorise pas encore Œnotrack (étape 3)` : `${x.nom} introuvable (pas installé ou pas démarré)`);
  return (
    <Sheet title="Modèle d’IA installé sur cet ordinateur" sub="Quatre étapes, une seule fois. Gardez cette fenêtre ouverte pendant l’installation." onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}>
      <div className="space-y-4" data-ia-local-etapes="">
        <div className="grid2">
          <Field label="Logiciel"><div className="flex flex-wrap gap-2" role="group" aria-label="Logiciel">{IA_LOCAUX.map((x) => <Btn key={x.id} size="sm" kind={outil === x.id ? 'primary' : undefined} aria-pressed={outil === x.id} onClick={() => setOutil(x.id)} data-ia-local-outil={x.id}><span translate="no">{x.nom}</span></Btn>)}</div></Field>
          <Field label="Système de l’ordinateur"><SI plain value={os} onChange={setOs} options={IA_LOCAL_OS.map(([v, l]) => ({ value: v, label: l, donnee: true }))} aria-label="Système de l’ordinateur" /></Field>
        </div>
        <p className="help">{outil === 'ollama' ? 'Ollama : le plus simple, il tourne discrètement en arrière-plan.' : 'LM Studio : une fenêtre pour choisir et essayer les modèles, puis un serveur à démarrer.'}</p>
        <ol className="space-y-3">{E.map((e, i) => (
          <li key={e.id} className="rounded-md border border-line p-3" data-ia-local-etape={e.id}>
            <div className="font-semibold"><span>{`${i + 1}. `}</span><span>{e.titre}</span></div>
            <p className="mt-1 text-sm">{e.texte}</p>
            {e.lien ? <p className="mt-1"><a className="btn btn-sm" href={e.lien} target="_blank" rel="noopener noreferrer">{`Télécharger ${T.nom} ↗`}</a></p> : null}
            {e.modeles ? <ul className="mt-1 space-y-1 text-sm">{e.modeles.map((m) => <li key={m.id}><b translate="no">{m.label}</b>{' · '}<span>{m.taille}</span>{' · '}<span>{m.pour}</span></li>)}</ul> : null}
            {e.avert ? <div className="mt-2" data-ia-local-avert=""><Notice tone="warn">{e.avert}</Notice></div> : null}
            {e.commande ? <div className="mt-2 flex flex-wrap items-start gap-2"><pre className="min-w-0 flex-1 overflow-x-auto rounded bg-surface2 p-2 text-xs" translate="no" data-ia-local-commande="">{e.commande}</pre><Btn size="sm" onClick={() => copier(e.commande)}>Copier</Btn></div> : null}
            {e.id === 'relier' ? <div className="mt-2 space-y-2">
              <Btn kind="primary" disabled={busy === 'det'} onClick={detecter} data-ia-local-detecter="">{busy === 'det' ? 'Recherche…' : '🔎 Détecter'}</Btn>
              {det ? <ul className="space-y-1 text-sm" data-ia-local-resultat="">{det.map((x) => <li key={x.outil} className={x.etat === 'ok' ? 'text-ok' : x.etat === 'bloque' ? 'text-warn' : 'text-ink2'} data-ia-local-etat={`${x.outil}:${x.etat}`}>{x.etat === 'ok' ? '✓ ' : x.etat === 'bloque' ? '⚠ ' : '○ '}{etat(x)}</li>)}</ul> : null}
              {det && !det.some((x) => x.etat === 'ok') ? <p className="help">{det.some((x) => x.etat === 'bloque') ? 'Refaites l’étape 3, puis quittez et rouvrez le logiciel avant de détecter à nouveau.' : 'Vérifiez que le logiciel est installé et ouvert (étapes 1 et 2), puis détectez à nouveau. Navigateurs conseillés : Chrome, Edge ou Firefox.'}</p> : null}
              <Field label="Modèle"><ComboLibre value={modele} onChange={setModele} options={(trouve && trouve.modeles) || []} placeholder={T.modeles[0].id} aria-label="Modèle local" data-ia-local-modele="" /></Field>
              <Btn kind="primary" disabled={!modele.trim() || busy === 'test'} onClick={utiliser} data-ia-local-ok="">{busy === 'test' ? 'Test en cours…' : 'Utiliser ce modèle'}</Btn>
              {test ? <Notice tone={test.ok ? 'ok' : 'bad'} title={test.ok ? 'Connexion réussie : l’assistant utilise ce modèle' : 'Échec de la connexion'}>{test.msg}</Notice> : null}
            </div> : null}
          </li>))}</ol>
        <p className="help">Un modèle local est plus lent qu’un service en ligne, et parfois moins précis : l’IA ne fait que proposer, vous relisez toujours. Les usages de niveau 2 (données de l’exploitation) sont les plus sûrs avec un modèle local.</p>
      </div>
    </Sheet>
  );
}
