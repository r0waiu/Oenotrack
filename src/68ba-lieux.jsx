/* ============ PARAMÈTRES › LIEUX (0.162.0-alpha.1) : l'endroit unique où se créent les lieux de l'exploitation ============
   Demande de l'exploitation du 22/12/2026 : « ces zones doivent être créées à un endroit de paramétrage unique ». Sites, zones du plan de cave,
   emplacements de cave, locaux et zones de nettoyage (qui sont aussi les lieux d'emploi des produits d'hygiène) ; plans du bâtiment (68bb).
   La Cuverie, la Cave et l'Hygiène y renvoient (useCreerLieu) ; un profil sans accès aux paramètres garde les formulaires sur place.
   Le plan de cuverie reste indépendant : la place et la taille d'une zone s'y règlent toujours à la souris. Moteur : 16co, 16cq, 31b, 16jf. */
let LIEUX_DEMANDE = null; // { quoi: 'zone' | 'emp' | 'serie' | 'local' | 'zones' | 'plans', siteId, id, preset, retour: { tab, sub, nom } }
let LIEUX_PLAN_OUVERT = false; // plan de cuverie déverrouillé au départ : rouvert déverrouillé au retour
// ouvrir(demande) → true si Paramètres › Lieux s'est ouvert, false si le formulaire doit s'ouvrir sur place
function useCreerLieu() {
  const { db, uid, setTab, nav } = useApp(); const possible = !securiteActive(db) || niveauModule(db, uid, 'params') !== 'aucun';
  return { possible, ouvrir: (d) => { if (!possible) return false; LIEUX_DEMANDE = { ...d, retour: nav && nav.tab !== 'params' ? { tab: nav.tab, sub: nav.sub || null, nom: moduleNom(nav.tab) } : null }; setTab('params', 'sites'); return true; } };
}
const lieuxSiteNom = (db, id) => ((db.sites || []).find((s) => s && s.id === id) || {}).nom || '';
// zone de nettoyage d'un lieu : liste, valeur par défaut dite en clair, « ＋ Créer la zone « … » »
function LieuZoneChoix({ nom, value, defaut, onChange, disabled, creer }) {
  const { db } = useApp(); const Z = hygListeItems(db, 'hygZones').filter((z) => (!z.masque || z.id === value) && z.id !== 'autre'); const meme = !nom || Z.some((z) => norm(z.label) === norm(nom));
  return (<ListeSelect className="inp" style={{ width: 'auto', maxWidth: 250 }} value={value || ''} disabled={disabled} onChange={(e) => onChange(e.target.value)} aria-label={`Zone de nettoyage de ${nom}`}>
    <option value="">{defaut ? `Par défaut : ${hygLieuNom(defaut)}` : 'Non précisée'}</option>{Z.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}{creer && !value && !meme ? <option value="_nouveau">{`＋ Créer la zone « ${nom} »`}</option> : null}</ListeSelect>);
}
function LieuPlanChip({ cle }) {
  const { db } = useApp(); const n = lieuNbDessins(db, cle);
  return <span data-lieu-dessins={n}>{n ? <Chip tone="info">{n > 1 ? `${n} parties dessinées` : 'sur un plan'}</Chip> : <span className="text-xs text-ink2">pas sur un plan</span>}</span>;
}
function LieuLocalForm({ id, preset, onClose }) {
  const { db } = useApp(); const act = useActFiche(); const l = id ? locauxDe(db).find((x) => x && x.id === id) : null; const S = (db.sites || []).filter((s) => s && s.id);
  const [f, setF] = useState(() => ({ label: (l && l.label) || '', zone: (l && l.zone) || (preset && preset.zone) || '', siteId: l ? l.siteId || '' : (preset && preset.siteId) || (S.length === 1 ? S[0].id : ''), masque: !!(l && l.masque) })); const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const save = () => { const r = act((d) => lieuLocalSave(d, f, id || null), l ? 'Local modifié.' : 'Local ajouté : il est proposé dans le journal et le plan de nettoyage.'); if (r && r.ok) onClose(r.id); return r; };
  const Z = hygListeItems(db, 'hygZones').filter((z) => (!z.masque || z.id === f.zone) && z.id !== 'autre');
  return (<FormSheet title={l ? 'Modifier le local' : 'Nouveau local à nettoyer'} sub="Bureau, sanitaires, réfectoire, quai… : un local n’a pas besoin d’être dessiné sur un plan." onClose={() => onClose(null)} onSave={save}><div className="space-y-3" data-lieu-local-form="">
    <Field label="Nom" champ="label"><TI value={f.label} onChange={(v) => set('label', v)} placeholder="Bureau de l’étage, Vestiaires…" aria-label="Nom du local" /></Field>
    <Field label="Zone de nettoyage" champ="zone" help="Plusieurs locaux peuvent partager la même zone : des bureaux séparés restent dans la zone des bureaux."><ListeSelect className="inp" value={f.zone} onChange={(e) => set('zone', e.target.value)} aria-label="Zone de nettoyage"><option value="">Non précisée</option>{Z.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}</ListeSelect></Field>
    {S.length > 1 ? <Field label="Site" champ="siteId"><ListeSelect className="inp" value={f.siteId} onChange={(e) => set('siteId', e.target.value)} aria-label="Site du local"><option value="">Non précisé</option>{S.map((s) => <option key={s.id} value={s.id}>{s.nom}</option>)}</ListeSelect></Field> : null}
    {l ? <Check checked={f.masque} onChange={(v) => set('masque', v)} label="Masqué : il n’est plus proposé (l’historique le garde)" /> : null}
  </div></FormSheet>);
}
function LieuxLocauxCourants({ siteId }) {
  const { db, act, uid } = useApp(); const M = hygLocauxCourantsManquants(db); if (!M.length || !(peutModule(db, uid, 'hygiene', 'ecriture') || peutModule(db, uid, 'params', 'ecriture'))) return null;
  return (<div className="mb-3"><Btn onClick={() => act((d) => hygLocauxCourantsAjouter(d), 'Locaux ajoutés à votre liste.')} data-hyg-locaux-courants={M.length}>{`＋ Ajouter les locaux courants (${M.length})`}</Btn><p className="help mt-1" translate="no">{M.map((x) => x.label).join(' · ')}</p></div>);
}
// locaux d'un site ('' = sans site) ; tous : la liste entière
function LieuxLocauxTable({ siteId, tous }) {
  const { db, act, uid } = useApp(); const suppr = useSupprimer(); const [form, setForm] = useState(null); const ecr = peutModule(db, uid, 'hygiene', 'ecriture') || peutModule(db, uid, 'params', 'ecriture');
  const S = (db.sites || []).filter((s) => s && s.id).map((s) => s.id); const rows = locauxDe(db).filter((l) => l && (tous || ((S.includes(l.siteId) ? l.siteId === siteId : !siteId) && !(l.place && hygPlace(db, l.place)))));
  return (<><div className="mb-2">{ecr ? <Btn onClick={() => setForm({ preset: { siteId } })} data-lieu-nouveau="local">＋ Local</Btn> : null}</div><LieuxTable rows={rows.map((l) => ({ id: l.id, cle: `local:${l.id}`, type: 'local', nom: l.label, masque: l.masque, l }))} ecrLocal={ecr} onLocal={(id) => setForm({ id })} onSupprLocal={(l) => suppr(`Supprimer le local « ${l.label} » ?`, (d) => listRemove(d, 'locaux', l.id), 'Local supprimé.')} />
    {form ? <LieuLocalForm {...form} onClose={() => setForm(null)} /> : null}</>);
}
// lieux d'un site, tous types confondus : zone de nettoyage de chacun, local à nettoyer, dessins, actions
function LieuxTable({ rows, ecrLocal, onLocal, onSupprLocal, onZone, onEmp, onEmpSous, onSupprZone, onSupprEmp }) {
  const { db, act, uid } = useApp(); const suppr = useSupprimer(); const ecr = peutModule(db, uid, 'hygiene', 'ecriture') || peutModule(db, uid, 'params', 'ecriture');
  const nett = (r, v) => { if (r.type === 'local') return act((d) => hygLocalZoneSet(d, r.id, v), 'Zone de nettoyage enregistrée.'); return act((d) => (v === '_nouveau' ? hygLieuDepuisPlace(d, r.cle, uid) : hygPlaceLieuSet(d, r.cle, v, uid)), v === '_nouveau' ? 'Zone de nettoyage créée et reliée.' : 'Zone de nettoyage enregistrée.'); };
  return (<Tbl rows={rows} id="lieux-site" page={40} plus="lieux" rowProps={(r) => ({ 'data-lieu': r.cle })} empty="Aucun lieu enregistré ici." cols={[
    { h: 'Lieu', r: (r) => <span style={{ paddingLeft: (r.niveau || 0) * 16 }}><b translate="no">{r.nom}</b>{r.masque ? <Chip className="ml-1">masqué</Chip> : null}</span> },
    { h: 'Type', r: (r) => <span className="text-sm text-ink2">{PLAN_LIEUX_TYPES[r.type]}</span> },
    { h: 'Zone de nettoyage', r: (r) => (r.fin ? <span className="text-xs text-ink2">—</span> : <LieuZoneChoix nom={r.nom} creer={r.type !== 'local'} disabled={!ecr} value={r.type === 'local' ? (hygLieuConnu(r.l.zone) ? r.l.zone : '') : hygPlaceRegle(db, r.cle)} defaut={r.type === 'local' ? (r.l.place ? hygPlaceLieu(db, r.l.place) : '') : hygPlaceLieu(db, r.cle)} onChange={(v) => nett(r, v)} />) },
    { h: 'À nettoyer', r: (r) => (r.type === 'local' ? <Chip tone="ok">oui</Chip> : r.fin ? null : hygPlaceLocal(db, r.cle) ? <span className="inline-flex items-center gap-1"><Chip tone="ok" data-lieu-local={r.cle}>oui</Chip>{ecr ? <Btn size="sm" kind="ghost" onClick={() => suppr(`Retirer « ${r.nom} » des locaux à nettoyer ?`, (d) => listRemove(d, 'locaux', hygPlaceLocal(d, r.cle).id), 'Lieu retiré des locaux à nettoyer.', { corps: 'Le lieu lui-même reste : il n’est plus proposé dans le journal et le plan de nettoyage.', ok: 'Retirer' })} aria-label={`Retirer ${r.nom} des locaux à nettoyer`} data-lieu-local-retirer={r.cle}>✕</Btn> : null}</span> : ecr ? <Btn size="sm" onClick={() => act((d) => hygLocalDepuisPlace(d, r.cle), 'Local ajouté : il est proposé dans le journal et le plan de nettoyage.')} data-lieu-local-ajouter={r.cle}>＋ Local à nettoyer</Btn> : null) },
    { h: 'Plan', r: (r) => (r.type === 'site' ? null : <LieuPlanChip cle={r.cle} />) },
    { h: '', r: (r) => (r.type === 'local' && ecrLocal ? <LigneActions titre={r.nom} onModifier={() => onLocal(r.id)} onSupprimer={() => onSupprLocal(r.l)} /> : r.type === 'zone' && onZone ? <LigneActions titre={r.nom} onModifier={() => onZone(r.id)} onSupprimer={() => onSupprZone(r)} />
      : r.type === 'emp' && onEmp ? <LigneActions titre={r.nom} onModifier={() => onEmp(r.id)} onSupprimer={() => onSupprEmp(r)}>{(fermer) => <><MenuItem ic="＋" onClick={() => { fermer(); onEmpSous(r, false); }} data-emplacement-sous="">Sous-emplacement</MenuItem><MenuItem ic="＋" onClick={() => { fermer(); onEmpSous(r, true); }}>Plusieurs sous-emplacements</MenuItem></>}</LigneActions> : null) }]} />);
}
function LieuxSite({ s, ouvrirForm }) {
  const { db, R, act, uid } = useApp(); const suppr = useSupprimer(); const p = (m) => peutModule(db, uid, m, 'ecriture'); const ecrC = p('cuverie'); const ecrV = p('cave'); const ecrL = p('hygiene') || p('params');
  const cs = (db.contenants || []).filter((c) => c.siteId === s.id); const nc = cs.filter((c) => c.statut !== 'archive').length; const multi = (db.sites || []).length > 1;
  const rows = useMemo(() => {
    const out = [{ id: s.id, cle: `site:${s.id}`, type: 'site', nom: multi ? `${s.nom} (site entier)` : s.nom }];
    (s.zones || []).filter(Boolean).forEach((z) => out.push({ id: z.id, cle: `zone:${s.id}:${z.id}`, type: 'zone', nom: z.label || '—', z }));
    const va = (par, n) => { if (n < 20) emplacementEnfants(db, par, s.id).forEach((e) => { out.push({ id: e.id, cle: `emp:${e.id}`, type: 'emp', nom: e.nom, niveau: n, masque: e.masque, e, fin: !HYG_PLACE_GENRES.includes(e.genre || '') }); va(e.id, n + 1); }); }; va('', 0);
    const S = (db.sites || []).map((x) => x.id); locauxDe(db).filter((l) => l && !(l.place && hygPlace(db, l.place)) && (l.siteId === s.id || (!multi && !S.includes(l.siteId)))).forEach((l) => out.push({ id: l.id, cle: `local:${l.id}`, type: 'local', nom: l.label, masque: l.masque, l })); return out;
  }, [db, s]);
  return (<Sec title={<span translate="no">{s.nom}</span>} data-lieux-site={s.id} right={<>
    <span className="text-sm text-ink2"><span>{`${nc} contenant(s)`}</span>{' · '}<span className="num">{fmtL(sum(cs, (c) => R.contVol[c.id] || 0))}</span></span>
    {ecrC ? <LigneActions titre={s.nom} onModifier={() => ouvrirForm({ quoi: 'site', id: s.id })} onSupprimer={() => suppr(`Supprimer le site ${s.nom} ?`, (d) => siteDelete(d, s.id), 'Site supprimé.', { corps: 'Possible seulement si aucun contenant n’y est rattaché.' })} /> : null}</>}>
    {s.adresse ? <p className="help mb-2" translate="no">{s.adresse}</p> : null}
    <div className="mb-3 flex flex-wrap gap-2">
      {ecrC ? <Btn onClick={() => ouvrirForm({ quoi: 'zone', siteId: s.id })} data-lieu-nouveau="zone">＋ Zone du plan de cave</Btn> : null}
      {ecrV ? <><Btn onClick={() => ouvrirForm({ quoi: 'emp', preset: { siteId: s.id } })} data-lieu-nouveau="emp">＋ Emplacement de cave</Btn><Btn onClick={() => ouvrirForm({ quoi: 'serie', preset: { siteId: s.id } })} data-lieu-nouveau="serie">＋ Plusieurs emplacements</Btn></> : null}
      {ecrL ? <Btn onClick={() => ouvrirForm({ quoi: 'local', preset: { siteId: s.id } })} data-lieu-nouveau="local">＋ Local</Btn> : null}</div>
    <LieuxTable rows={rows} ecrLocal={ecrL} onLocal={(id) => ouvrirForm({ quoi: 'local', id })} onSupprLocal={(l) => suppr(`Supprimer le local « ${l.label} » ?`, (d) => listRemove(d, 'locaux', l.id), 'Local supprimé.')}
      onZone={ecrC ? (id) => ouvrirForm({ quoi: 'zone', siteId: s.id, id }) : null} onSupprZone={(r) => suppr(`Supprimer la zone « ${r.nom} » ?`, (d) => zoneDelete(d, s.id, r.id), 'Zone supprimée.', { corps: 'Ses contenants restent en place sur le plan, hors zone.' })}
      onEmp={ecrV ? (id) => ouvrirForm({ quoi: 'emp', id }) : null} onEmpSous={(r, serie) => ouvrirForm({ quoi: serie ? 'serie' : 'emp', preset: { parentId: r.id, siteId: s.id } })} onSupprEmp={(r) => suppr(`Supprimer l’emplacement « ${r.nom} » ?`, (d) => emplacementDelete(d, r.id), 'Emplacement supprimé.')} />
  </Sec>);
}
// zones de nettoyage (lieux d'emploi des produits d'hygiène) et zones du chai
function LieuxZonesSec() {
  return (<div data-lieux-zones=""><p className="help mb-3">Une zone de nettoyage regroupe des endroits qui se nettoient de la même façon ; elle peut correspondre à plusieurs locaux séparés, et n’a pas besoin d’être dessinée sur un plan. C’est la même liste pour le plan de nettoyage et pour les lieux d’emploi des produits d’hygiène.</p>
    <div className="mb-6"><HygListeCarte def={hygListeDef('hygZones')} /></div><HygChaiCard /></div>);
}
function LieuxView() {
  const { db, uid, setTab } = useApp(); const [dem, setDem] = useState(() => { const d = LIEUX_DEMANDE; LIEUX_DEMANDE = null; return d; }); const S = (db.sites || []).filter((s) => s && s.id);
  const [vue, setVue] = useState(dem && ['zones', 'plans'].includes(dem.quoi) ? dem.quoi : 'liste'); const [form, setForm] = useState(dem && ['zone', 'emp', 'serie', 'local'].includes(dem.quoi) ? dem : null); const [ordre, setOrdre] = useState(false);
  const fin = () => setForm(null); const revenir = () => { const r = dem.retour; LIEUX_PLAN_OUVERT = !!dem.planOuvert; setDem(null); setTab(r.tab, r.sub); };
  const zoneF = form && form.quoi === 'zone' ? (() => { const s = S.find((x) => x.id === form.siteId) || S[0]; return { siteId: s.id, zone: form.id ? (s.zones || []).find((z) => z && z.id === form.id) : null }; })() : null;
  const orphelins = S.length > 1 ? locauxDe(db).filter((l) => l && !S.some((s) => s.id === l.siteId) && !(l.place && hygPlace(db, l.place))).length : 0;
  return (<div data-lieux={vue}>
    {dem && dem.retour ? <div className="mb-3" data-lieux-retour=""><Btn size="sm" onClick={revenir}>{`← Revenir à « ${traduire(dem.retour.nom)} »`}</Btn></div> : null}
    <SubNav value={vue} onChange={setVue} items={[{ id: 'liste', label: 'Sites et lieux' }, { id: 'plans', label: `Plans (${plansLieux(db).length})` }, { id: 'zones', label: 'Zones de nettoyage' }]} />
    {vue === 'liste' ? <>
      <Aide id="lieux" resume="Tous vos lieux se créent ici, une seule fois">Sites, zones du plan de cave, emplacements de cave et locaux servent dans toute l’application : cuverie, cave, plan de nettoyage, produits d’hygiène. La place et la taille d’une zone de cuverie se règlent toujours sur le plan de cuverie, qui reste indépendant des plans du bâtiment. Les sites ne séparent pas les stocks : un transfert peut passer d’un site à l’autre et les registres restent communs.</Aide>
      <div className="my-4 flex flex-wrap items-center justify-end gap-2"><Btn onClick={() => setOrdre(true)} data-ordre-params="">⇅ Ordre d’affichage</Btn>{peutModule(db, uid, 'cuverie', 'ecriture') ? <Btn kind="primary" onClick={() => setForm({ quoi: 'site' })}>＋ Site</Btn> : null}</div>
      <LieuxLocauxCourants />
      {S.map((s) => <LieuxSite key={s.id} s={s} ouvrirForm={setForm} />)}
      {orphelins ? <Sec title="Locaux sans site" data-lieux-sans-site={orphelins}><LieuxLocauxTable siteId="" /></Sec> : null}</> : vue === 'plans' ? <PlansLieuxVue onCreerLieu={setForm} /> : <LieuxZonesSec />}
    {ordre ? <OrdreCuverieSheet vue="sites" onClose={() => setOrdre(false)} /> : null}
    {form && form.quoi === 'site' ? <SiteForm id={form.id || null} onClose={fin} /> : zoneF ? <ZoneForm siteId={zoneF.siteId} zone={zoneF.zone} preset={form.preset} onClose={fin} /> : form && form.quoi === 'emp' ? <EmplacementForm id={form.id} preset={form.preset} onClose={fin} /> : form && form.quoi === 'serie' ? <EmplacementsSerieForm preset={form.preset} onClose={fin} /> : form && form.quoi === 'local' ? <LieuLocalForm id={form.id} preset={form.preset} onClose={fin} /> : null}
  </div>);
}
function LieuxLien() {
  const { setTab } = useApp();
  return (<p className="card mb-4 p-3 text-sm" data-lieux-lien=""><span>Locaux à nettoyer, zones et emplacements : </span><button type="button" className="linkish" onClick={() => setTab('params', 'sites')}>Paramètres › Lieux</button></p>);
}
