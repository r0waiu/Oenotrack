/* ============ MARQUES : FICHE COMMUNE ET FUSION (0.197.0-alpha.1) — moteur : 16jzz-marques-communes.js ============ */
function FdMarqueCommuneSec({ domaine, id, lect }) {
  const { db, uid, act } = useApp(); const [fus, setFus] = useState(false); const f = fdFournisseurDe(db, domaine, id); if (!f) return null;
  const J = fdMarqueJumelles(db, f).filter((x) => x.domaine !== domaine); const c = fdMarqueCommune(db, f); const n = fdMarquesFusionnables(db, domaine, id).length;
  if (lect) return c ? <Chip tone="info" data-fd-commune="oui">commune à vos trois listes</Chip> : null;
  return (<div className="space-y-1" data-fd-commune={c ? 'oui' : 'non'}>
    <Check checked={c} onChange={(v) => act((d) => fdMarqueCommuneSet(d, domaine, id, v, uid), v ? 'Marque commune : ses documents valent dans toutes vos listes.' : 'Marque de nouveau propre à chaque liste.')} label="Marque commune aux intrants, à l’hygiène et à la maintenance" />
    <p className="help">{J.length ? <><span>Aussi dans : </span>{J.map((x, i) => <span key={x.domaine}>{i ? ', ' : ''}<span>{(fdDomaineDef(x.domaine) || [])[1]}</span></span>)}</> : 'Un document rangé ici vaudra aussi pour ses produits des autres listes.'}</p>
    {n ? <Btn size="sm" onClick={() => setFus(true)} data-fd-fusion-ouvrir={n}>Réunir avec une autre fiche…</Btn> : null}
    {fus ? <FdMarqueFusionForm domaine={domaine} id={id} onClose={() => setFus(false)} /> : null}</div>);
}
function FdMarqueFusionForm({ domaine, id, onClose }) {
  const { db, uid, confirm } = useApp(); const act = useActFiche(); const f = fdFournisseurDe(db, domaine, id); const L = fdMarquesFusionnables(db, domaine, id); const [autre, setAutre] = useState(''); const x = L.find((y) => y.id === autre);
  const np = x ? fdProduitsDuFabricant(db, domaine, x.id).length : 0; const nd = x ? (db.fournisseursDocs || []).filter((y) => y && y.fournisseurId === x.id).length : 0; const nr = x ? fdRevendeurs(db, domaine, x.id).length : 0;
  const save = async () => {
    if (!x) { ficheErreur(fail('Choisissez la fiche à réunir.', { champ: 'autre' })); return; }
    if (!(await confirm({ title: `Réunir « ${x.nom} » à « ${f.nom} » ?`, body: 'Ses produits, ses documents et ses revendeurs rejoignent la fiche gardée ; l’autre fiche disparaît et son nom reste reconnu.', ok: 'Réunir les deux fiches', danger: true }))) return;
    const r = act((d) => fdMarqueFusionner(d, domaine, id, x.id, uid), 'Fiches réunies.'); if (r && r.ok) onClose();
  };
  return (<FormSheet title="Réunir deux fiches d’une même marque" sub={<><span>Fiche gardée : </span><span translate="no">{f.nom}</span></>} onClose={onClose} onSave={save} saveLabel="Réunir…"><div className="space-y-3" data-fd-fusion="">
    <Field label="Fiche à réunir" champ="autre"><SI value={autre} onChange={setAutre} options={L.map((y) => ({ value: y.id, label: y.nom }))} placeholder="Choisir une marque…" aria-label="Fiche à réunir" /></Field>
    {x ? <p className="text-sm" data-fd-fusion-bilan={`${np}/${nd}/${nr}`}>{`${np} produit(s), ${nd} document(s) et ${nr} revendeur(s) rejoignent la fiche gardée.`}</p> : null}
    <p className="help">Seules les marques où vous n’achetez rien en direct sont proposées : vos fournisseurs restent séparés.</p></div></FormSheet>);
}
