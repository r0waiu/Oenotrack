/* ============ 0.184.0-alpha.1 — « Ces données sont les miennes » (moteur : 30e-base-mienne.js) ============
   Bouton proposé là où le jeu d'exemple est annoncé (bandeau de tous les écrans, Sauvegarde & Drive, choix d'un dossier, synchronisation en
   attente). Fenêtre : ce qui a été saisi, ce qui vient du jeu d'exemple, case à cocher, point de restauration écrit avant. */
let BASE_MIENNE_EX = null; // jeux d'exemple connus, relus une seule fois
const baseMienneExemples = () => { if (!BASE_MIENNE_EX) { const L = []; try { L.push(exempleDonnees()); } catch (e) { /* ignoré */ } try { L.push(sampleDb()); } catch (e) { /* ignoré */ } BASE_MIENNE_EX = L; } return BASE_MIENNE_EX; };
function BaseMienneSheet({ onClose }) {
  const { db, act, uid, cloud, toast } = useApp(); const [compris, setCompris] = useState(false); const [busy, setBusy] = useState(false);
  const bilan = useMemo(() => { const B = baseMienneBilan(db, baseMienneExemples()); syncConfig(db); return B; }, [db]);
  const faire = async () => {
    setBusy(true); const ok = await pointRetourEcrire(db, 'Avant « Ces données sont les miennes »');
    if (!ok) { setBusy(false); toast('Le point de restauration n’a pas pu être écrit : rien n’a été changé.', 'bad'); return; }
    const r = act((d) => baseMienne(d, { uid, compris, bilan, appareil: appareilNom() }), 'Ces données sont maintenant les vôtres.'); setBusy(false);
    if (!r || !r.ok) return; onClose();
    const a = cloud && cloud.lie && cloud.etat && cloud.etat.suspendu ? cloud.etat.attente : null; if (a && a.motif === 'exempleSeul') cloud.reprendreMienne();
  };
  return (<Sheet title="Ces données sont les miennes" sub="La base ne sera plus considérée comme le jeu d’exemple" onClose={onClose}
    footer={<><Btn onClick={onClose}>Annuler</Btn><Btn kind="danger" disabled={busy || !compris || !bilan.nouveaux} onClick={faire} data-base-mienne-ok="">Reprendre ces données comme les miennes</Btn></>}>
    <div className="space-y-3" data-base-mienne={bilan.nouveaux}>
      <p className="text-sm">À utiliser si vous avez saisi vos vraies données par-dessus le jeu d’exemple. Elles pourront ensuite être synchronisées dans un dossier et réunies avec vos autres appareils.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <Kpi label="Éléments saisis par vous" value={fmt(bilan.nouveaux)} /><Kpi label="Éléments du jeu d’exemple encore présents" value={fmt(bilan.exemple)} />
      </div>
      {bilan.exemple ? <Notice tone="warn" title="Les données d’exemple restantes partiront avec les vôtres">Rien n’est supprimé : les cuves, lots, opérations et partenaires fictifs encore présents seront envoyés dans le dossier relié et comptés dans vos registres. Supprimez-les d’abord si vous n’en voulez pas.</Notice> : null}
      {!bilan.nouveaux ? <Notice tone="info">Aucune donnée saisie par vous : cette base ne contient que le jeu d’exemple. Réinitialisez à vide pour commencer la vôtre.</Notice> : null}
      <p className="text-sm">Vérifiez ensuite l’identité de la société et les documents expérimentaux (Paramètres) : le jeu d’exemple les a remplis avec des valeurs fictives.</p>
      <span data-base-mienne-compris=""><Check checked={compris} disabled={!bilan.nouveaux} onChange={setCompris} label="J’ai compris que les données d’exemple restantes seront traitées comme les miennes" /></span>
      <p className="help">Un point de restauration est gardé avant : Paramètres › Sécurité des importations › Points de restauration.</p>
    </div>
  </Sheet>);
}
// lien : texte cliquable dans une phrase ; sinon un bouton
function BaseMienneBtn({ lien, size }) {
  const { db, uid } = useApp(); const [ouv, setOuv] = useState(false); if (!baseMiennePermis(db, uid)) return null;
  return (<>{lien ? <button type="button" className="linkish" onClick={() => setOuv(true)} data-base-mienne-ouvrir="">Ces données sont les miennes…</button> : <Btn size={size} onClick={() => setOuv(true)} data-base-mienne-ouvrir="">Ces données sont les miennes…</Btn>}{ouv ? ReactDOM.createPortal(<BaseMienneSheet onClose={() => setOuv(false)} />, document.body) : null}</>);
}
