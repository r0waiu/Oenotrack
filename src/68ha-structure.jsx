/* ============ PARAMÈTRES › STRUCTURE & AFFICHAGE (0.200.0-alpha.1) ============
   Endroit unique : activité (vigneron, négoce, coopérative, prestataire), niveau commun, niveau de chacun, options et documents de l'activité,
   et chaque page à montrer ou cacher (automatique, toujours affichée, toujours masquée). Moteur : 16oq-structure.js.
   setTab('params', 'structure', <clé>) : l'élément est amené à l'écran (recherche de l'en-tête, « Afficher »). */
const ST_VALEURS = [['', 'Automatique'], ['affiche', 'Toujours affiché'], ['masque', 'Toujours masqué']];
function StChoix({ valeur, options, onChange, disabled, nom, data }) {
  return (<div className="flex flex-wrap gap-1" role="radiogroup" aria-label={nom}>{options.map(([v, l]) => (
    <button key={v || 'auto'} type="button" role="radio" aria-checked={valeur === v} disabled={disabled} className={cx('btn btn-sm', valeur === v && 'btn-primary')} onClick={() => { if (valeur !== v) onChange(v); }} {...{ [`data-${data}`]: v || 'auto' }}>{l}</button>))}</div>);
}
function StLigne({ e, lect, vise, onChange }) {
  const m = e.module ? moduleNom(e.module) : '';
  return (<div className={cx('flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line py-2', vise && 'repere-vise')} data-structure-element={e.cle} data-structure-visible={e.visible ? 'oui' : 'non'}>
    <div className="min-w-0 flex-1" style={{ minWidth: 200 }}><b className="font-semibold">{e.label}</b>{m ? <span className="text-sm text-ink2">{' · '}<span>{m}</span></span> : null}<div className="text-xs text-ink2" data-structure-raison={e.raison}>{structureRaisonTexte(e)}</div></div>
    <StChoix valeur={e.force} options={ST_VALEURS} disabled={lect} onChange={onChange} nom={e.label} data="structure-force" />
  </div>);
}
// documents administratifs de l'activité : cochés ou non, activés en un geste par un administrateur (jamais d'office)
function StDocuments() {
  const { db, act, uid, secu, setTab } = useApp(); const admin = !secu || estAdmin(db, uid); const S = structureReglage(db); const P = structureDocsProposes(db, S.types);
  const [choix, setChoix] = useState({}); const reste = P.filter((id) => !docExpActif(db, id)); const L = reste.filter((id) => choix[id]);
  return (<div className="rounded-md border border-line p-3" data-structure-docs={P.length}>
    <div className="font-semibold">Documents administratifs 🧪</div>
    <p className="help mb-2">Expérimentaux : ils n’ont été approuvés ni par la douane ni par un organisme, chaque chiffre est à vérifier. Rien n’est activé d’office ; un administrateur coche ceux qu’il veut essayer.</p>
    <div className="space-y-1">{P.map((id) => { const d = docExpDef(id); const on = docExpActif(db, id); return (<div key={id} data-structure-doc={id}><Check checked={on || !!choix[id]} disabled={on || !admin} onChange={(v) => setChoix({ ...choix, [id]: v })} label={<span>{d.label}{on ? <> <Chip tone="ok">activé</Chip></> : null}</span>} /></div>); })}</div>
    <div className="mt-2 flex flex-wrap items-center gap-2">{admin && reste.length ? <><Btn size="sm" onClick={() => setChoix(Object.fromEntries(reste.map((id) => [id, true])))} data-structure-docs-tout="">Tout cocher</Btn><Btn size="sm" kind="primary" disabled={!L.length} onClick={() => { const r = act((d) => structureDocsActiver(d, L, uid), 'Documents expérimentaux activés.'); if (r && r.ok) setChoix({}); }} data-structure-docs-ok="">{`Activer les documents cochés (${L.length})`}</Btn></> : null}
      <Btn size="sm" kind="ghost" onClick={() => setTab('params', 'experimental')}>Tous les documents expérimentaux</Btn></div>
    {admin ? null : <p className="help mt-2">Seul un administrateur peut activer ou désactiver ces documents.</p>}
  </div>);
}
// choix de la personne : ici et dans la fiche de son compte (48-acces), pour les profils sans accès aux Paramètres
function StPourMoi() {
  const { db, act, uid } = useApp(); const moi = structureChoixDe(db, uid);
  return (<><StChoix valeur={moi} options={[['', 'Comme l’équipe'], ['essentiel', 'Essentiel'], ['complet', 'Complet']]} onChange={(v) => act((d) => structureChoixSet(d, uid, v), 'Votre niveau d’affichage est enregistré.')} nom="Mon niveau d’affichage" data="structure-pour-moi" /><p className="help mt-2">Ce choix ne vaut que pour vous, sur tous vos appareils. Les droits de votre profil ne changent pas.</p></>);
}
function StructureView() {
  const { db, act, uid, secu, nav } = useApp(); const lect = useLectureSeule('params'); const S = structureReglage(db); const moi = structureChoixDe(db, uid);
  const vise = nav && nav.tab === 'params' && nav.sub === 'structure' && nav.sub2 && structureElement(nav.sub2) ? nav.sub2 : '';
  const [q, setQ] = useState(''); const [filtre, setFiltre] = useState(''); const E = useMemo(() => structureEtats(db), [db]); const mots = norm(q).trim();
  const caches = E.filter((e) => !e.visible); const main = E.filter((e) => e.force);
  const L = E.filter((e) => (filtre === 'caches' ? !e.visible : filtre === 'main' ? !!e.force : true) && (!mots || norm([e.label, traduire(e.label), e.module ? moduleNom(e.module) : '', e.module ? traduire(moduleNom(e.module)) : ''].join(' ')).includes(mots)));
  useEffect(() => { if (!vise) return undefined; setQ(''); setFiltre(''); const h = setTimeout(() => { const el = document.querySelector(`[data-structure-element="${vise}"]`); if (el) { const d = el.closest('details'); if (d) d.open = true; el.scrollIntoView({ block: 'center' }); } }, 200); return () => clearTimeout(h); }, [vise, nav]);
  const regler = (o, msg) => act((d) => structureSet(d, o, uid), msg); const bascule = (id, v) => regler({ types: v ? [...S.types, id] : S.types.filter((x) => x !== id) }, 'Activité enregistrée.');
  const nCaches = (n) => structureCaches(db, S.types, n).length; const options = structureOptionsPour(S.types);
  return (
    <div className="space-y-6" data-structure={S.defini ? S.niveau : 'libre'}>
      {S.defini ? null : <div data-structure-libre=""><Notice tone="info" title="Rien n’est encore réglé : tous les écrans sont affichés">Cochez votre activité et choisissez un niveau : Œnotrack cache ce qui ne vous sert pas. Aucune donnée n’est supprimée, et chaque page cachée se réaffiche ici.</Notice></div>}
      {lect ? <Notice tone="info" title="Consultation des paramètres">Le réglage de l’équipe est fait par une personne qui peut modifier les paramètres ; votre propre niveau reste à votre choix.</Notice> : null}
      <Sec title="Votre activité">
        <div className="card p-3"><div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }}>{STRUCTURE_TYPES.map((x) => (<div key={x.id} data-structure-type={x.id} data-structure-coche={S.types.includes(x.id) ? 'oui' : 'non'}><Check checked={S.types.includes(x.id)} disabled={lect} onChange={(v) => bascule(x.id, v)} label={<span><b>{x.label}</b><span className="block text-xs text-ink2">{x.aide}</span></span>} /></div>))}</div>
          <p className="help mt-2">Plusieurs choix possibles. Le statut de la société (repris par les déclarations) suit ce choix.</p></div>
      </Sec>
      <Sec title="Niveau de l’équipe">
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))' }} role="radiogroup" aria-label="Niveau de l’équipe">{STRUCTURE_NIVEAUX.map((n) => { const on = S.defini && S.niveau === n.id; const c = nCaches(n.id); return (
          <button key={n.id} type="button" role="radio" aria-checked={on} disabled={lect} className={cx('card perso-mode p-4 text-left', on && 'perso-choix-on')} onClick={() => regler({ niveau: n.id }, `Niveau de l’équipe : ${n.label}.`)} data-structure-niveau={n.id}>
            <div className="text-lg font-semibold">{on ? '✓ ' : ''}<span>{n.label}</span></div><p className="mt-1 text-sm">{n.aide}</p><p className="mt-1 text-xs text-ink2">{c ? `${c} page(s) ou réglage(s) caché(s)` : 'rien de caché'}</p></button>); })}</div>
      </Sec>
      <p className="help" data-structure-formulaires="">{/* 0.201.0-alpha.1 */}<span>Au niveau « Essentiel », les formulaires d’opération sont aussi allégés : les champs peu utilisés (heure, équipements, documents joints, relevés secondaires…) sont rangés dans « Plus de champs », au bas du formulaire, et s’ouvrent d’office dès qu’ils sont remplis.</span> <span>Rien n’est retiré ; un formulaire que vous avez personnalisé n’est pas touché.</span></p>
      <Sec title="Pour moi">
        <div className="card p-3" data-structure-moi={moi || 'equipe'}>{secu && uid ? <StPourMoi />
          : <p className="help">Quand chacun a son identifiant (Utilisateurs & droits), chaque personne peut choisir son propre niveau. Pour l’instant, le niveau de l’équipe vaut pour tous.</p>}</div>
      </Sec>
      <Sec title="Options de votre activité">
        <div className="space-y-3" data-structure-options={options.join(' ')}>
          {options.length ? <p className="help"><span>Proposé pour votre activité</span> : {options.map((o, i) => <span key={o}>{i ? ', ' : ''}<span>{structureElement(`option:${o}`).label}</span></span>)}.</p> : null}
          <CaReglageCard /><PcReglageCard /><StDocuments />
        </div>
      </Sec>
      <Sec title="Afficher ou cacher, page par page" data-structure-elements={E.length}>
        <p className="help mb-2"><span>Automatique : selon l’activité et le niveau de l’équipe ; une page qui contient des données reste affichée. Cacher ne supprime rien.</span> <span>Les pages indispensables (journal des opérations, traçabilité, registres, sauvegarde) ne sont pas listées : elles restent toujours affichées.</span></p>
        <div className="mb-2 flex flex-wrap items-center gap-2"><input className="inp min-w-0 flex-1" style={{ minWidth: 200 }} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher une page, un registre, une opération" aria-label="Chercher une page, un registre, une opération" data-structure-recherche="" />
          <StChoix valeur={filtre} options={[['', 'Tout'], ['caches', `Cachés (${caches.length})`], ['main', `Réglés à la main (${main.length})`]]} onChange={setFiltre} nom="Filtrer" data="structure-filtre" /></div>
        {L.length ? STRUCTURE_GROUPES.map(([g, lib]) => { const G = L.filter((e) => e.groupe === g); return G.length ? (<details key={`${g}${mots || filtre ? 1 : 0}`} className="card mb-2 p-3" open={mots || filtre || g === 'modules' ? true : undefined} data-structure-groupe={g}><summary className="cursor-pointer font-semibold"><span>{lib}</span> <span className="text-sm font-normal text-ink2">{`${G.filter((e) => !e.visible).length} caché(s) sur ${G.length}`}</span></summary>
          <div className="mt-2">{G.map((e) => <StLigne key={e.cle} e={e} lect={lect} vise={vise === e.cle} onChange={(v) => act((d) => structureForcer(d, e.cle, v, uid), 'Affichage enregistré.')} />)}</div></details>) : null; }) : <Empty>Rien ne correspond : essayez un autre mot.</Empty>}
      </Sec>
    </div>
  );
}
