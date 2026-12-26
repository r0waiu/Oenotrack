/* ============ PARAMÈTRES › STRUCTURE & AFFICHAGE (0.200.0-alpha.1) ============
   Endroit unique : activité (vigneron, négoce, coopérative, prestataire), niveau commun, niveau de chacun, options et documents de l'activité,
   et chaque page à montrer ou cacher. Moteur : 16oq-structure.js.
   0.202.0-alpha.1 (demande de l'exploitation : « trop fouillis et peu compréhensible ») : « Afficher ou cacher » devient une carte par module,
   dépliable, avec un interrupteur par ligne (structureArbre, structureBasculer) ; même réglage qu'avant (settings.structure.forces).
   setTab('params', 'structure', <clé>) : l'élément est amené à l'écran (recherche de l'en-tête, « Afficher »). */
function StChoix({ valeur, options, onChange, disabled, nom, data }) {
  return (<div className="flex flex-wrap gap-1" role="radiogroup" aria-label={nom}>{options.map(([v, l]) => (
    <button key={v || 'auto'} type="button" role="radio" aria-checked={valeur === v} disabled={disabled} className={cx('btn btn-sm', valeur === v && 'btn-primary')} onClick={() => { if (valeur !== v) onChange(v); }} {...{ [`data-${data}`]: v || 'auto' }}>{l}</button>))}</div>);
}
// interrupteur d'une ligne : même piste que Paramètres › Modules et le plan de nettoyage (.mod-sw) ; nom lu = les textes affichés (ids)
function StInterrupteur({ on, noms, disabled, onChange, cle, title }) {
  return (<button type="button" role="switch" aria-checked={!!on} aria-labelledby={noms} disabled={disabled} title={title} className={cx('st-sw', on && 'on')} onClick={() => onChange(!on)} data-structure-interrupteur={cle}>
    <span className={cx('mod-sw', on && 'on')} aria-hidden="true"><span className="mod-sw-k" /></span><span className="st-sw-l" aria-hidden="true">{on ? 'affiché' : 'caché'}</span></button>);
}
// « réglé à la main » et « ↺ » : retour au choix automatique (selon l'activité et le niveau)
function StMain({ e, lect, onAuto, court }) {
  return (<>{court ? null : <Chip className="st-main" data-structure-main={e.cle}>réglé à la main</Chip>}{lect ? null : <button type="button" className="btn btn-sm st-auto" onClick={onAuto} aria-label={`Remettre « ${e.label} » en automatique`} title="Remettre en automatique : selon votre activité et le niveau" data-structure-auto={e.cle}>↺</button>}</>);
}
function StLigne({ e, lect, vise, onBascule, onAuto }) {
  const r = structureRaisonClaire(e); const main = e.main && !e.verrou;
  return (<div className={cx('st-ligne', !e.montre && 'st-cache', vise && 'repere-vise')} data-structure-element={e.cle} data-structure-ligne={e.groupe} data-structure-visible={e.montre ? 'oui' : 'non'} data-structure-verrou={e.verrou || undefined}>
    <div className="min-w-0 flex-1"><div className="st-nom" id={`st-n-${e.cle}`}>{e.label}</div>
      {r || main ? <div className="st-raison" data-structure-raison={e.verrou ? 'module' : e.raison}>{r ? <span>{r}</span> : null}{main ? <StMain e={e} lect={lect} onAuto={onAuto} /> : null}</div> : null}</div>
    <StInterrupteur on={e.montre} noms={`st-t-${e.carte} st-n-${e.cle}`} disabled={lect || !!e.verrou} onChange={onBascule} cle={e.cle} />
  </div>);
}
const ST_CARTES = { params: ['⚙', 'Paramètres'], options: ['🧩', 'Options de votre activité'] };
const stCarteNom = (c) => (c.genre === 'module' ? moduleNom(c.id) : ST_CARTES[c.id][1]);
// une carte : le module (icône, nom, résumé, interrupteur), puis ses pages, ses opérations et ses registres une fois dépliée
function StCarte({ c, lignes, filtre, lect, ouvert, vise, onOuvrir, onBascule, onAuto }) {
  const m = c.etat; const nom = stCarteNom(c); const n = lignes.reduce((a, g) => a + g.lignes.length, 0); const cache = !!m && !m.montre; const rm = m ? structureRaisonClaire(m) : '';
  const resume = filtre ? (n ? `${n} ligne(s) trouvée(s)` : '') : cache || !c.n ? '' : c.caches ? `${c.caches} caché(s) sur ${c.n}` : 'tout est affiché';
  return (<div className={cx('card st-carte', cache && 'st-off')} data-structure-carte={c.id} data-structure-ouvert={ouvert && n ? 'oui' : 'non'}>
    <div className={cx('st-tete', m && vise === m.cle && 'repere-vise')} {...(m ? { 'data-structure-element': m.cle, 'data-structure-ligne': 'modules', 'data-structure-visible': m.montre ? 'oui' : 'non' } : {})}>
      <button type="button" className="st-deplier" aria-expanded={n ? !!ouvert : undefined} aria-controls={n && ouvert ? `st-corps-${c.id}` : undefined} disabled={!n} onClick={() => onOuvrir(c.id, !ouvert)} data-structure-deplier={c.id}>
        <span className="st-chevron" aria-hidden="true">{n ? (ouvert ? '▾' : '▸') : ''}</span><span className="st-ic" aria-hidden="true">{c.genre === 'module' ? moduleIcone(c.id) : ST_CARTES[c.id][0]}</span>
        <span className="min-w-0"><span className="st-titre" id={`st-t-${c.id}`}>{nom}</span>
          <span className="st-resume" data-structure-resume={c.id}>{rm ? <span data-structure-raison={m.raison}>{rm}</span> : null}{m && m.main ? <>{' ('}<span data-structure-main={m.cle}>réglé à la main</span>{')'}</> : null}{rm && resume ? ' · ' : ''}{resume ? <span>{resume}</span> : null}</span></span>
      </button>
      {m && m.main ? <StMain e={m} lect={lect} onAuto={() => onAuto(m)} court /> : null}
      {m ? <StInterrupteur on={m.montre} noms={`st-t-${c.id}`} disabled={lect} onChange={(v) => onBascule(m, v)} cle={m.cle} title="Affiche ou cache ce module dans les menus de toute l’équipe" /> : c.genre === 'module' ? <span className="st-fixe" data-structure-fixe={c.id}>toujours affiché</span> : null}
    </div>
    {ouvert && n ? <div className="st-corps" id={`st-corps-${c.id}`}>
      {cache ? <p className="help mb-1" data-structure-carte-cachee={c.id}>Ce module est caché pour toute l’équipe : ses pages le sont avec lui et ses opérations sont mises de côté. Réaffichez-le pour les régler une à une.</p> : null}
      {lignes.map((g) => (<div key={g.id} className="st-groupe" data-structure-sous-groupe={g.id}>
        <div className="st-groupe-t"><span>{(STRUCTURE_CARTE_GROUPES.find((x) => x[0] === g.id) || [])[1]}</span>{cache && g.id === 'registres' ? <span className="st-groupe-n">{' — '}<span>ils restent dans la page Registres</span></span> : null}</div>
        {g.lignes.map((e) => <StLigne key={e.cle} e={e} lect={lect} vise={vise === e.cle} onBascule={(v) => onBascule(e, v)} onAuto={() => onAuto(e)} />)}</div>))}
    </div> : null}
  </div>);
}
// « Afficher ou cacher, module par module » : recherche, filtre, cartes
function StElements({ lect, vise }) {
  const { db, act, uid, confirm, nav } = useApp(); const A = useMemo(() => structureArbre(db), [db]); const [q, setQ] = useState(''); const [filtre, setFiltre] = useState(''); const [ouverts, setOuverts] = useState({}); const mots = norm(q).trim();
  const garde = (e, nomCarte) => (filtre === 'caches' ? !e.montre : filtre === 'main' ? e.main : true) && (!mots || norm([e.label, traduire(e.label), nomCarte, traduire(nomCarte)].join(' ')).includes(mots));
  const actif = !!(mots || filtre); const V = A.cartes.map((c) => { const nom = stCarteNom(c); const lignes = c.groupes.map((g) => ({ id: g.id, lignes: actif ? g.lignes.filter((e) => garde(e, nom)) : g.lignes })).filter((g) => g.lignes.length); return { c, lignes, tete: !!c.etat && garde(c.etat, nom) }; }).filter((x) => !actif || x.tete || x.lignes.length);
  useEffect(() => { if (!vise) return undefined; setQ(''); setFiltre(''); const k = structureModuleDe(db, vise); setOuverts((o) => ({ ...o, [k]: true })); const h = setTimeout(() => { const el = document.querySelector(`[data-structure-element="${vise}"]`); if (el) el.scrollIntoView({ block: 'center' }); }, 250); return () => clearTimeout(h); }, [vise, nav]);
  const bascule = (e, v) => act((d) => structureBasculer(d, e.cle, v, uid), v ? 'Affiché.' : 'Caché : rien n’est supprimé.'); const auto = (e) => act((d) => structureForcer(d, e.cle, '', uid), 'Remis en automatique.');
  const toutAuto = async () => { if (await confirm({ title: 'Tout remettre en automatique ?', body: `${A.main} réglage(s) fait(s) à la main seront retirés : Œnotrack choisira de nouveau selon votre activité et le niveau. Aucune donnée n’est supprimée.`, ok: 'Tout remettre en automatique' })) act((d) => structureToutAuto(d, uid), 'Tout est remis en automatique.'); };
  const pliables = A.cartes.filter((c) => c.n); const toutOuvert = pliables.every((c) => ouverts[c.id]);
  return (<Sec title="Afficher ou cacher, module par module" data-structure-elements={A.total} data-structure-caches={A.caches} data-structure-mains={A.main}>
    <p className="help mb-2" data-structure-intro=""><span>Chaque interrupteur affiche ou cache un écran, pour toute l’équipe. Cacher ne supprime rien : les données restent, et tout se réaffiche ici.</span> <span>Tant que vous n’y touchez pas, Œnotrack choisit selon votre activité et le niveau.</span> <span>Dépliez un module pour régler ses pages, ses opérations et ses registres.</span></p>
    <Aide id="structure-interrupteurs" replie titre="ℹ Ce que cache chaque interrupteur" className="mb-2">
      <ul className="st-aide" data-structure-effets="">
        <li><b>Module</b> : <span>il disparaît des menus de toute l’équipe, et ses pages avec lui. C’est le même réglage que Paramètres › Modules (et que Vignoble › Adaptations pour Tirages, Cave, Dégorgement et Mise en flacons).</span></li>
        <li><b>Page</b> : <span>un onglet du module est caché.</span></li>
        <li><b>Opération</b> : <span>elle n’est plus proposée dans les listes de choix ; la recherche la trouve toujours. Une opération masquée dans le catalogue des opérations n’est pas listée ici.</span></li>
        <li><b>Registre</b> : <span>il n’est plus proposé dans la page Registres ; la recherche le trouve toujours.</span></li>
      </ul>
      <p className="mt-1"><span>Les pages indispensables (journal des opérations, traçabilité, registres, sauvegarde) ne sont pas listées : elles restent toujours affichées.</span> <span>« Pour moi », plus haut, ne change que votre niveau : ces interrupteurs valent pour tous.</span></p>
    </Aide>
    <div className="mb-2 flex flex-wrap items-center gap-2"><input className="inp min-w-0 flex-1" style={{ minWidth: 200 }} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher une page, un registre, une opération" aria-label="Chercher une page, un registre, une opération" data-structure-recherche="" />
      <StChoix valeur={filtre} options={[['', 'Tout'], ['caches', `Ce qui est caché (${A.caches})`], ['main', `Réglé à la main (${A.main})`]]} onChange={setFiltre} nom="Filtrer" data="structure-filtre" /></div>
    {actif && !(A.main && !lect) ? null : <div className="mb-2 flex flex-wrap items-center gap-2">{actif ? null : <Btn size="sm" kind="ghost" onClick={() => setOuverts(toutOuvert ? {} : Object.fromEntries(pliables.map((c) => [c.id, true])))} data-structure-tout-deplier={toutOuvert ? 'replier' : 'deplier'}>{toutOuvert ? 'Tout replier' : 'Tout déplier'}</Btn>}
      {A.main && !lect ? <Btn size="sm" onClick={toutAuto} data-structure-tout-auto={A.main}>{`↺ Tout remettre en automatique (${A.main})`}</Btn> : null}</div>}
    {V.length ? <div className="space-y-2" data-structure-cartes={V.length}>{V.map(({ c, lignes }) => <StCarte key={c.id} c={c} lignes={lignes} filtre={actif} lect={lect} ouvert={actif || !!ouverts[c.id]} vise={vise} onOuvrir={(id, v) => { if (!actif) setOuverts((o) => ({ ...o, [id]: v })); }} onBascule={bascule} onAuto={auto} />)}</div> : <Empty>Rien ne correspond : essayez un autre mot.</Empty>}
  </Sec>);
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
      <StElements lect={lect} vise={vise} />
    </div>
  );
}
