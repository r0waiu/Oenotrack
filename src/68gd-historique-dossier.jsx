/* ============ REVENIR À UNE COPIE DE LA BASE GARDÉE DANS LE DOSSIER RELIÉ (0.203.0-alpha.1, audit L2-04) ============
   Sauvegarde & Drive › Stockage sur votre Drive : copies de historique/ (33i), de la plus récente à la plus ancienne. Réservé aux
   administrateurs. La copie choisie passe par l'import d'une sauvegarde (useRestaurer) : même contrôle du fichier, même confirmation, point
   de restauration écrit avant, comptes et sécurité gardés, dossier délié — les autres appareils ne changent donc pas d'eux-mêmes. */
function HistoriqueDossierBtn() {
  const { cloud, db, uid } = useApp(); const [ouvert, setOuvert] = useState(false); const P = cloud && cloud.F;
  if (!cloud || !cloud.lie || !P || !P.listerHistorique || (securiteActive(db) && !estAdmin(db, uid))) return null;
  return <><Btn size="sm" onClick={() => setOuvert(true)} data-histo-ouvrir="">Revenir à une copie du dossier…</Btn>{ouvert ? <HistoriqueDossierSheet onClose={() => setOuvert(false)} /> : null}</>;
}
function HistoriqueDossierSheet({ onClose }) {
  const { cloud } = useApp(); const restaurer = useRestaurer(); const [L, setL] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState('');
  const P = cloud.F; const dossier = cloud.etat.dossier; const auj = todayISO();
  const lire = async () => { setL(null); setErr(''); try { setL(histoListe(await P.listerHistorique(dossier))); } catch (er0) { const er = cloudErreur(er0); setErr(er.auth ? 'Reconnectez-vous au dossier pour lire ses copies.' : er.reseau ? 'Une connexion est nécessaire pour lire les copies du dossier.' : 'Les copies du dossier n’ont pas pu être lues.'); setL([]); } };
  useEffect(() => { lire(); }, []);
  const reprendre = async (x) => {
    setBusy(x.nom); let texte = '';
    try { texte = await P.lireHistorique(dossier, x.ref); } catch (er0) { setErr('Cette copie n’a pas pu être lue. Réessayez.'); setBusy(''); return; }
    try { const ok = await restaurer(texte, `« ${x.nom} »`); if (ok) onClose(); } finally { setBusy(''); }
  };
  return (
    <Sheet title="Revenir à une copie du dossier" sub={dossier ? dossier.nom : ''} onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}>
      <div className="space-y-3" data-histo-sheet={L ? L.length : ''}>
        <Notice tone="info" title="Avant de reprendre une copie">
          <span className="block">Les données de cet appareil sont remplacées par celles de la copie. Œnotrack garde d’abord un point de restauration.</span>
          <span className="mt-1 block">Cet appareil n’est ensuite plus relié au dossier, et les autres appareils ne changent pas. Pour leur donner cette copie, reliez de nouveau le dossier et choisissez « Remplacer le contenu du dossier… ».</span>
        </Notice>
        {err ? <Notice tone="bad"><span>{err}</span>{' '}<button type="button" className="linkish" onClick={lire}>Réessayer</button></Notice> : null}
        {L === null ? <p className="help">Lecture des copies…</p> : !L.length && !err ? <p className="help" data-histo-vide="">Le dossier ne contient encore aucune copie.</p> : (
          <ul className="divide-y divide-line">{L.map((x) => (
            <li key={x.nom} className="flex flex-wrap items-center gap-2 py-2" data-histo-copie={x.nom}>
              <span className="min-w-0 flex-1"><b>{fmtDate(x.date)}</b>{x.heure ? <span> {x.heure}</span> : null} <span className="text-sm text-ink2">{x.type === 'avant' ? 'avant un remplacement du dossier' : x.date === auj ? 'copie du jour' : 'copie quotidienne'}</span></span>
              <Btn size="sm" disabled={!!busy} onClick={() => reprendre(x)} data-histo-reprendre={x.nom}>{busy === x.nom ? 'Lecture…' : 'Reprendre cette copie…'}</Btn>
            </li>))}</ul>)}
        <p className="help">Copies gardées : les 30 dernières, puis une par mois pendant un an et une par campagne. Les plus anciennes vont à la corbeille du service.</p>
      </div>
    </Sheet>
  );
}
