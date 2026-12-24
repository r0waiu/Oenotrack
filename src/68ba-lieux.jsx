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
// 0.164.0-alpha.1 : pièce ou élément à nettoyer (16cs) — endroits reliés, zones de nettoyage, suivi par endroit
const LieuTog = ({ on, onClick, children, ...o }) => <button type="button" className={cx('opr-tog lieu-tog', on && 'on')} aria-pressed={!!on} onClick={onClick} {...o}>{children}</button>;
function LieuEndroitsChoix({ value, onChange, sauf }) {
  const { db } = useApp(); const P = elemLieuxPossibles(db).filter((x) => x.cle !== `local:${sauf}`); const S = (db.sites || []).filter((s) => s && s.id); const basc = (c) => onChange(value.includes(c) ? value.filter((x) => x !== c) : [...value, c]);
  const G = [...S.map((s) => [s.id, s.nom, P.filter((x) => x.siteId === s.id)]), ['', '', P.filter((x) => !x.siteId)]].filter((g) => g[2].length);
  return (<div className="space-y-2" data-lieu-endroits={value.length}>{G.map(([id, nom, L]) => <div key={id || '_'} className="rounded-md border border-line p-2"><div className="mb-1 text-xs font-semibold text-ink2">{id ? <span translate="no">{nom}</span> : 'Pièces sans site'}</div>
    <div className="flex flex-wrap gap-1.5">{L.map((x) => <LieuTog key={x.cle} on={value.includes(x.cle)} onClick={() => basc(x.cle)} data-lieu-endroit={x.cle}>{x.type === 'site' ? 'Tout le site' : <span translate="no">{x.nom}</span>}</LieuTog>)}</div></div>)}</div>);
}
function LieuSuiviChoix({ value, onChange, n }) {
  const O = [['', 'Une seule tâche pour l’ensemble', 'Un passage noté au journal vaut pour tous les endroits.'], ['separe', 'Chaque endroit séparément', `${n} tâches et ${n} traces au journal : une par endroit.`]];
  return (<div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Suivi du nettoyage" data-lieu-suivi={value || 'ensemble'}>{O.map(([k, l, a]) => <button key={k || 'e'} type="button" role="radio" aria-checked={value === k} className={cx('lieu-carte', value === k && 'on')} onClick={() => onChange(k)} data-lieu-suivi-choix={k || 'ensemble'}><b>{l}</b><span className="block text-xs text-ink2">{a}</span></button>)}</div>);
}
function LieuLocalForm({ id, preset, onClose }) {
  const { db } = useApp(); const act = useActFiche(); const l = id ? locauxDe(db).find((x) => x && x.id === id) : null; const S = (db.sites || []).filter((s) => s && s.id); const p = preset || {};
  const [f, setF] = useState(() => ({ label: (l && l.label) || '', genre: l ? lieuGenre(l) : p.genre || 'piece', lieux: l ? elemCles(db, l) : p.siteId ? [`site:${p.siteId}`] : S.length === 1 ? [`site:${S[0].id}`] : [], zones: l ? uniq([l.zone, ...(l.zones || [])].filter(hygLieuConnu)) : p.zone ? [p.zone] : [], suivi: (l && l.suivi) || '', masque: !!(l && l.masque) })); const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const piece = f.genre === 'piece'; const n = f.lieux.length; const site = (f.lieux.find((c) => c.startsWith('site:')) || '').slice(5) || (n ? (elemLieu(db, f.lieux[0]) || {}).siteId || '' : '');
  const save = () => { const r = act((d) => elemSave(d, { ...f, suivi: !piece && n > 1 ? f.suivi : '' }, id || null), l ? 'Lieu modifié.' : piece ? 'Pièce ajoutée : elle est proposée dans le journal et le plan de nettoyage.' : 'Élément ajouté : il est proposé dans le journal et le plan de nettoyage.'); if (r && r.ok) onClose(r.id); return r; };
  const Z = hygListeItems(db, 'hygZones').filter((z) => (!z.masque || f.zones.includes(z.id)) && z.id !== 'autre'); const heritees = f.zones.length ? [] : elemZones(db, { lieux: f.lieux });
  return (<FormSheet title={l ? (piece ? 'Modifier la pièce' : 'Modifier l’élément à nettoyer') : piece ? 'Nouvelle pièce' : 'Nouvel élément à nettoyer'} sub={piece ? 'Bureau, sanitaires, réfectoire, quai…' : 'Sol, murs, trémie, goulotte, caniveau, petit matériel… : il peut se trouver à plusieurs endroits.'} onClose={() => onClose(null)} onSave={save}><div className="space-y-4" data-lieu-local-form={f.genre}>
    <Field label="Nom" champ="label"><TI value={f.label} onChange={(v) => set('label', v)} placeholder={piece ? 'Bureau de l’étage, Vestiaires…' : 'Sols et caniveaux, Trémie de remplissage…'} aria-label="Nom du lieu" /></Field>
    {l ? <Group label="C’est…" champ="genre"><div className="flex flex-wrap gap-1.5"><LieuTog on={piece} onClick={() => set('genre', 'piece')} data-lieu-genre="piece">Une pièce</LieuTog><LieuTog on={!piece} onClick={() => set('genre', 'element')} data-lieu-genre="element">Un élément à nettoyer</LieuTog></div></Group> : null}
    {piece ? (S.length > 1 ? <Field label="Site" champ="lieux"><ListeSelect className="inp" value={site} onChange={(e) => set('lieux', e.target.value ? [`site:${e.target.value}`] : [])} aria-label="Site de la pièce"><option value="">Non précisé</option>{S.map((s) => <option key={s.id} value={s.id}>{s.nom}</option>)}</ListeSelect></Field> : null)
      : <Group label={`Où se trouve-t-il ? (${n})`} champ="lieux" help="Cochez tous ses endroits : sites, zones de cuverie, caves, pièces."><LieuEndroitsChoix value={f.lieux} onChange={(v) => set('lieux', v)} sauf={id} /></Group>}
    {!piece && n > 1 ? <Group label="Suivi du nettoyage" champ="suivi"><LieuSuiviChoix value={f.suivi} onChange={(v) => set('suivi', v)} n={n} /></Group> : null}
    <Group label="Zones de nettoyage (facultatif)" champ="zones" help={heritees.length ? `D’après ses endroits : ${hygLieuxTexte(heritees)}.` : 'Elles servent aux produits d’hygiène proposés et aux filtres.'}><div className="flex flex-wrap gap-1.5" data-lieu-zones={f.zones.length}>{Z.map((z) => <LieuTog key={z.id} on={f.zones.includes(z.id)} onClick={() => set('zones', f.zones.includes(z.id) ? f.zones.filter((x) => x !== z.id) : [...f.zones, z.id])} data-lieu-zone={z.id}>{z.label}</LieuTog>)}</div></Group>
    {l ? <Check checked={f.masque} onChange={(v) => set('masque', v)} label="Masqué : il n’est plus proposé (l’historique le garde)" /> : null}
  </div></FormSheet>);
}
// « ＋ Ajouter un lieu » : une seule entrée, décrite par l'usage (choix validé)
const LIEUX_AJOUT = [['zone', '🛢', 'Un endroit où sont rangés des cuves ou des fûts', 'Cuverie, chai à barriques, quai… Il apparaît sur le plan de cuverie.'], ['emp', '🍾', 'Un endroit où sont rangés des flacons', 'Cave, galerie, travée, pile, pupitre… Un seul ou toute une série.'], ['piece', '🚪', 'Une pièce', 'Bureau, vestiaires, réfectoire, laboratoire…'], ['element', '🧽', 'Un élément à nettoyer', 'Sol, murs, trémie, goulotte, caniveau… Il peut se trouver à plusieurs endroits.']];
function LieuAjoutSheet({ siteId, onChoix, onClose }) {
  const { db, uid } = useApp(); const S = (db.sites || []).filter((s) => s && s.id); const [s, setS] = useState(siteId || (S[0] || {}).id || ''); const p = (m) => peutModule(db, uid, m, 'ecriture'); const ecrL = p('hygiene') || p('params'); const droit = { zone: p('cuverie'), emp: p('cave'), piece: ecrL, element: ecrL };
  return (<Sheet title="Que voulez-vous ajouter ?" sub="Choisissez d’après l’usage : le formulaire s’adapte." onClose={onClose}><div className="space-y-3" data-lieu-ajout="">
    {S.length > 1 ? <Field label="Dans quel site ?"><ListeSelect className="inp" value={s} onChange={(e) => setS(e.target.value)} aria-label="Site du lieu">{S.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</ListeSelect></Field> : null}
    <div className="grid gap-2 sm:grid-cols-2">{LIEUX_AJOUT.filter((x) => droit[x[0]]).map(([k, ic, l, a]) => <button key={k} type="button" className="lieu-carte" onClick={() => onChoix(k, s)} data-lieu-ajout-choix={k}><span className="flex items-start gap-3"><span aria-hidden="true" style={{ fontSize: 24, lineHeight: '28px' }}>{ic}</span><span><b>{l}</b><span className="block text-xs text-ink2">{a}</span></span></span></button>)}</div></div></Sheet>);
}
// un seul emplacement de flacons, ou une série numérotée : même entrée
function LieuFlaconsForm({ serie, preset, onClose }) {
  const [s, setS] = useState(!!serie); const e = (<Group label="Combien ?"><div className="flex flex-wrap gap-1.5" data-lieu-combien={s ? 'serie' : 'un'}><LieuTog on={!s} onClick={() => setS(false)} data-lieu-combien-choix="un">Un seul</LieuTog><LieuTog on={s} onClick={() => setS(true)} data-lieu-combien-choix="serie">Une série numérotée</LieuTog></div></Group>);
  return s ? <EmplacementsSerieForm preset={preset} onClose={onClose} entete={e} /> : <EmplacementForm preset={preset} onClose={onClose} entete={e} />;
}
function LieuxLocauxCourants({ siteId }) {
  const { db, act, uid } = useApp(); const M = hygLocauxCourantsManquants(db); if (!M.length || !(peutModule(db, uid, 'hygiene', 'ecriture') || peutModule(db, uid, 'params', 'ecriture'))) return null;
  return (<div className="mb-3"><Btn onClick={() => act((d) => hygLocauxCourantsAjouter(d), 'Pièces ajoutées à vos lieux.')} data-hyg-locaux-courants={M.length}>{`＋ Ajouter les pièces courantes (${M.length})`}</Btn><p className="help mt-1" translate="no">{M.map((x) => x.label).join(' · ')}</p></div>);
}
// lieux d'un site : zone de nettoyage de chacun, à nettoyer ou non, dessins, actions
function LieuxTable({ rows, ecrLocal, onLocal, onSupprLocal, onZone, onEmp, onEmpSous, onSupprZone, onSupprEmp }) {
  const { db, act, uid } = useApp(); const suppr = useSupprimer(); const ecr = peutModule(db, uid, 'hygiene', 'ecriture') || peutModule(db, uid, 'params', 'ecriture');
  const nett = (r, v) => { if (r.type === 'local') return act((d) => hygLocalZoneSet(d, r.id, v), 'Zone de nettoyage enregistrée.'); return act((d) => (v === '_nouveau' ? hygLieuDepuisPlace(d, r.cle, uid) : hygPlaceLieuSet(d, r.cle, v, uid)), v === '_nouveau' ? 'Zone de nettoyage créée et reliée.' : 'Zone de nettoyage enregistrée.'); };
  const nEl = (cle) => { const L = elemDuLieu(db, cle); return L.length ? <span className="block text-xs text-ink2" title={L.map((x) => x.label).join(', ')} data-lieu-elements={L.length}>{`${L.length} élément(s) à nettoyer`}</span> : null; };
  return (<Tbl rows={rows} id="lieux-site" page={40} plus="lieux" rowProps={(r) => ({ 'data-lieu': r.cle })} empty="Aucun lieu enregistré ici." cols={[
    { h: 'Lieu', r: (r) => <span style={{ paddingLeft: (r.niveau || 0) * 16 }}><b translate="no">{r.nom}</b>{r.masque ? <Chip className="ml-1">masqué</Chip> : null}{nEl(r.cle)}</span> },
    { h: 'Usage', r: (r) => <span className="text-sm text-ink2">{planLieuTypeNom(db, r)}</span> },
    { h: 'Zone de nettoyage', r: (r) => (r.fin ? <span className="text-xs text-ink2">—</span> : <LieuZoneChoix nom={r.nom} creer={r.type !== 'local'} disabled={!ecr} value={r.type === 'local' ? (hygLieuConnu(r.l.zone) ? r.l.zone : '') : hygPlaceRegle(db, r.cle)} defaut={r.type === 'local' ? (r.l.zone ? '' : hygLocalLieu(db, r.l)) : hygPlaceLieu(db, r.cle)} onChange={(v) => nett(r, v)} />) },
    { h: 'À nettoyer', r: (r) => (r.type === 'local' ? <Chip tone="ok">oui</Chip> : r.fin ? null : hygPlaceLocal(db, r.cle) ? <span className="inline-flex items-center gap-1"><Chip tone="ok" data-lieu-local={r.cle}>oui</Chip>{ecr ? <Btn size="sm" kind="ghost" onClick={() => suppr(`Retirer « ${r.nom} » des lieux à nettoyer ?`, (d) => listRemove(d, 'locaux', hygPlaceLocal(d, r.cle).id), 'Lieu retiré des lieux à nettoyer.', { corps: 'Le lieu lui-même reste : il n’est plus proposé dans le journal et le plan de nettoyage.', ok: 'Retirer' })} aria-label={`Retirer ${r.nom} des lieux à nettoyer`} data-lieu-local-retirer={r.cle}>✕</Btn> : null}</span> : ecr ? <Btn size="sm" onClick={() => act((d) => hygLocalDepuisPlace(d, r.cle), 'Lieu ajouté : il est proposé dans le journal et le plan de nettoyage.')} title="Proposer ce lieu dans le journal et le plan de nettoyage" data-lieu-local-ajouter={r.cle}>À nettoyer aussi</Btn> : null) },
    { h: 'Plan', r: (r) => (r.type === 'site' ? null : <LieuPlanChip cle={r.cle} />) },
    { h: '', r: (r) => (r.type === 'local' && ecrLocal ? <LigneActions titre={r.nom} onModifier={() => onLocal(r.id)} onSupprimer={() => onSupprLocal(r.l)} /> : r.type === 'zone' && onZone ? <LigneActions titre={r.nom} onModifier={() => onZone(r.id)} onSupprimer={() => onSupprZone(r)} />
      : r.type === 'emp' && onEmp ? <LigneActions titre={r.nom} onModifier={() => onEmp(r.id)} onSupprimer={() => onSupprEmp(r)}>{(fermer) => <MenuItem ic="＋" onClick={() => { fermer(); onEmpSous(r); }} data-emplacement-sous="">Ajouter à l’intérieur…</MenuItem>}</LigneActions> : null) }]} />);
}
function LieuxSite({ s, ouvrirForm }) {
  const { db, R, act, uid } = useApp(); const suppr = useSupprimer(); const p = (m) => peutModule(db, uid, m, 'ecriture'); const ecrC = p('cuverie'); const ecrV = p('cave'); const ecrL = p('hygiene') || p('params');
  const cs = (db.contenants || []).filter((c) => c.siteId === s.id); const nc = cs.filter((c) => c.statut !== 'archive').length; const multi = (db.sites || []).length > 1;
  const rows = useMemo(() => {
    const out = [{ id: s.id, cle: `site:${s.id}`, type: 'site', nom: s.nom }];
    (s.zones || []).filter(Boolean).forEach((z) => out.push({ id: z.id, cle: `zone:${s.id}:${z.id}`, type: 'zone', nom: z.label || '—', z }));
    const va = (par, n) => { if (n < 20) emplacementEnfants(db, par, s.id).forEach((e) => { out.push({ id: e.id, cle: `emp:${e.id}`, type: 'emp', nom: e.nom, niveau: n, masque: e.masque, e, fin: !HYG_PLACE_GENRES.includes(e.genre || '') }); va(e.id, n + 1); }); }; va('', 0);
    lieuxLocaux(db).pieces.filter((l) => { const S = elemSites(db, l); return S.includes(s.id) || (!multi && !S.length); }).forEach((l) => out.push({ id: l.id, cle: `local:${l.id}`, type: 'local', nom: l.label, masque: l.masque, l })); return out;
  }, [db, s]);
  return (<Sec title={<span translate="no">{s.nom}</span>} data-lieux-site={s.id} right={<>
    <span className="text-sm text-ink2"><span>{`${nc} contenant(s)`}</span>{' · '}<span className="num">{fmtL(sum(cs, (c) => R.contVol[c.id] || 0))}</span></span>
    {ecrC || ecrV || ecrL ? <Btn onClick={() => ouvrirForm({ quoi: 'ajout', siteId: s.id })} data-lieu-ajouter={s.id}>＋ Ajouter un lieu</Btn> : null}
    {ecrC ? <LigneActions titre={s.nom} onModifier={() => ouvrirForm({ quoi: 'site', id: s.id })} onSupprimer={() => suppr(`Supprimer le site ${s.nom} ?`, (d) => siteDelete(d, s.id), 'Site supprimé.', { corps: 'Possible seulement si aucun contenant n’y est rattaché.' })} /> : null}</>}>
    {s.adresse ? <p className="help mb-2" translate="no">{s.adresse}</p> : null}
    <LieuxTable rows={rows} ecrLocal={ecrL} onLocal={(id) => ouvrirForm({ quoi: 'local', id })} onSupprLocal={(l) => suppr(`Supprimer la pièce « ${l.label} » ?`, (d) => listRemove(d, 'locaux', l.id), 'Pièce supprimée.')}
      onZone={ecrC ? (id) => ouvrirForm({ quoi: 'zone', siteId: s.id, id }) : null} onSupprZone={(r) => suppr(`Supprimer la zone « ${r.nom} » ?`, (d) => zoneDelete(d, s.id, r.id), 'Zone supprimée.', { corps: 'Ses contenants restent en place sur le plan, hors zone.' })}
      onEmp={ecrV ? (id) => ouvrirForm({ quoi: 'emp', id }) : null} onEmpSous={(r) => ouvrirForm({ quoi: 'emp', preset: { parentId: r.id, siteId: s.id } })} onSupprEmp={(r) => suppr(`Supprimer l’emplacement « ${r.nom} » ?`, (d) => emplacementDelete(d, r.id), 'Emplacement supprimé.')} />
  </Sec>);
}
// éléments à nettoyer : reliés à autant d'endroits qu'on veut, un par un ou par sélection
function LieuxElementsSec({ ouvrirForm, pieces }) {
  const { db, act, uid } = useApp(); const suppr = useSupprimer(); const ecr = peutModule(db, uid, 'hygiene', 'ecriture') || peutModule(db, uid, 'params', 'ecriture'); const [form, setForm] = useState(null); const ouvrir = ouvrirForm || setForm; const [sel, setSel] = useState([]); const [relier, setRelier] = useState(false);
  const X = lieuxLocaux(db); const L = pieces ? [...X.elements, ...X.pieces] : X.elements; const S = sel.filter((id) => L.some((l) => l.id === id)); const basc = (id, v) => setSel((x) => (v ? uniq([...x, id]) : x.filter((y) => y !== id))); const sans = L.filter((l) => localActif(l) && !elemEndroits(db, l).length);
  return (<Sec title={pieces ? 'Pièces et éléments à nettoyer' : 'Éléments à nettoyer'} data-lieux-elements={L.length} right={ecr ? <Btn onClick={() => ouvrir({ quoi: 'local', preset: { genre: 'element' } })} data-lieu-nouveau="element">＋ Élément à nettoyer</Btn> : null}>
    <p className="help mb-2">Sols, murs, trémies, goulottes, petit matériel… : chacun peut se trouver sur plusieurs sites, dans plusieurs zones ou pièces.</p>
    {ecr && L.length > 1 ? <div className="mb-2 flex flex-wrap items-center gap-2" data-lieux-selection={S.length}><Btn kind={S.length ? 'primary' : undefined} disabled={!S.length} onClick={() => setRelier(true)} data-lieux-relier="">{`Relier à des endroits… (${S.length})`}</Btn>{sans.length ? <Btn size="sm" onClick={() => setSel(sans.map((l) => l.id))} data-lieux-sans-endroit={sans.length}>{`Cocher ceux qui ne sont reliés à rien (${sans.length})`}</Btn> : null}{S.length ? <Btn size="sm" kind="ghost" onClick={() => setSel([])}>Tout décocher</Btn> : null}</div> : null}
    <Tbl rows={L} id="lieux-elements" page={40} plus="elements" rowProps={(l) => ({ 'data-element': l.id })} empty="Aucun élément à nettoyer : ajoutez les sols, murs et matériels que vous suivez." cols={[
      { h: '', r: (l) => (ecr ? <Check checked={S.includes(l.id)} onChange={(v) => basc(l.id, v)} label="" aria-label={`Choisir ${l.label}`} /> : null) },
      { h: 'Élément', r: (l) => <span><b translate="no">{l.label}</b>{l.masque ? <Chip className="ml-1">masqué</Chip> : null}</span> },
      { h: 'Où', r: (l) => { const E = elemEndroits(db, l); return E.length ? <span className="flex flex-wrap gap-1" data-element-lieux={E.length}>{E.slice(0, 6).map((x) => <Chip key={x.cle}><span translate="no">{elemLieuNom(db, x)}</span></Chip>)}{E.length > 6 ? <Chip>{`+ ${E.length - 6}`}</Chip> : null}</span> : ecr ? <Btn size="sm" onClick={() => ouvrir({ quoi: 'local', id: l.id })} data-element-relier={l.id}>Relier à un endroit</Btn> : <span className="text-xs text-ink2">non précisé</span>; } },
      { h: 'Suivi', r: (l) => (elemSepare(db, l) ? <Chip tone="info" data-element-separe={sousElements(db, l.id).filter(localActif).length}>chaque endroit</Chip> : <span className="text-sm text-ink2">ensemble</span>) },
      { h: 'Zones de nettoyage', r: (l) => { const Z = elemZones(db, l); return Z.length ? <span className="text-sm">{hygLieuxTexte(Z)}</span> : <span className="text-xs text-ink2">—</span>; } },
      { h: '', r: (l) => (ecr ? <LigneActions titre={l.label} onModifier={() => ouvrir({ quoi: 'local', id: l.id })} onSupprimer={() => suppr(`Supprimer « ${l.label} » ?`, (d) => listRemove(d, 'locaux', l.id), 'Élément supprimé.')} /> : null) }]} />
    {relier ? <LieuRelierSheet ids={S} onClose={(ok) => { setRelier(false); if (ok) setSel([]); }} /> : null}{form ? <LieuLocalForm {...form} onClose={() => setForm(null)} /> : null}</Sec>);
}
function LieuRelierSheet({ ids, onClose }) {
  const { db } = useApp(); const act = useActFiche(); const [f, setF] = useState({ lieux: [], remplacer: false, suivi: '' });
  const save = () => { const r = act((d) => elemRelier(d, ids, f.lieux, { remplacer: f.remplacer, ...(f.lieux.length > 1 ? { separe: f.suivi === 'separe' } : {}) }), 'Éléments reliés à leurs endroits.'); if (r && r.ok) onClose(true); return r; };
  return (<FormSheet title={`Relier ${ids.length} élément(s)`} sub={<span translate="no">{ids.map((id) => localNom(db, id)).join(', ')}</span>} onClose={() => onClose(false)} onSave={save} saveLabel="Relier"><div className="space-y-4" data-lieu-relier={ids.length}>
    <Group label={`Endroits (${f.lieux.length})`} champ="lieux"><LieuEndroitsChoix value={f.lieux} onChange={(v) => setF((x) => ({ ...x, lieux: v }))} /></Group>
    {f.lieux.length > 1 ? <Group label="Suivi du nettoyage"><LieuSuiviChoix value={f.suivi} onChange={(v) => setF((x) => ({ ...x, suivi: v }))} n={f.lieux.length} /></Group> : null}
    <Check checked={f.remplacer} onChange={(v) => setF((x) => ({ ...x, remplacer: v }))} label="Remplacer leurs endroits actuels (sinon, ceux-ci s’ajoutent)" /></div></FormSheet>);
}
// zones de nettoyage (lieux d'emploi des produits d'hygiène) et zones du chai
function LieuxZonesSec() {
  return (<div data-lieux-zones=""><p className="help mb-3">Une zone de nettoyage regroupe des endroits qui se nettoient de la même façon ; elle peut correspondre à plusieurs locaux séparés, et n’a pas besoin d’être dessinée sur un plan. C’est la même liste pour le plan de nettoyage et pour les lieux d’emploi des produits d’hygiène.</p>
    <div className="mb-6"><HygListeCarte def={hygListeDef('hygZones')} /></div><HygChaiCard /></div>);
}
function LieuxView() {
  const { db, uid, setTab } = useApp(); const suppr = useSupprimer(); const [dem, setDem] = useState(() => { const d = LIEUX_DEMANDE; LIEUX_DEMANDE = null; return d; }); const S = (db.sites || []).filter((s) => s && s.id);
  const [vue, setVue] = useState(dem && ['zones', 'plans'].includes(dem.quoi) ? dem.quoi : 'liste'); const [form, setForm] = useState(dem && ['ajout', 'zone', 'emp', 'serie', 'local'].includes(dem.quoi) ? dem : null); const [ordre, setOrdre] = useState(false); const [etiq, setEtiq] = useState(false);
  const fin = () => setForm(null); const revenir = () => { const r = dem.retour; LIEUX_PLAN_OUVERT = !!dem.planOuvert; setDem(null); setTab(r.tab, r.sub); };
  const zoneF = form && form.quoi === 'zone' ? (() => { const s = S.find((x) => x.id === form.siteId) || S[0]; return { siteId: s.id, zone: form.id ? (s.zones || []).find((z) => z && z.id === form.id) : null }; })() : null;
  const orphelins = S.length > 1 ? lieuxLocaux(db).pieces.filter((l) => !elemSites(db, l).length) : []; const ajout = ['cuverie', 'cave', 'hygiene', 'params'].some((m) => peutModule(db, uid, m, 'ecriture'));
  const choix = (k, siteId) => setForm(k === 'zone' ? { quoi: 'zone', siteId } : k === 'emp' ? { quoi: 'emp', preset: { siteId } } : { quoi: 'local', preset: { genre: k, siteId } });
  return (<div data-lieux={vue}>
    {dem && dem.retour ? <div className="mb-3" data-lieux-retour=""><Btn size="sm" onClick={revenir}>{`← Revenir à « ${traduire(dem.retour.nom)} »`}</Btn></div> : null}
    <SubNav value={vue} onChange={setVue} items={[{ id: 'liste', label: 'Sites et lieux' }, { id: 'plans', label: `Plans (${plansLieux(db).length})` }, { id: 'zones', label: 'Zones de nettoyage' }]} />
    {vue === 'liste' ? <>
      <Aide id="lieux" resume="Tous vos lieux se créent ici, une seule fois">Les endroits où sont rangés cuves, fûts et flacons, les pièces et les éléments à nettoyer servent dans toute l’application : cuverie, cave, plan de nettoyage, produits d’hygiène. La place et la taille d’une zone de cuverie se règlent toujours sur le plan de cuverie, qui reste indépendant des plans du bâtiment. Les sites ne séparent pas les stocks : un transfert peut passer d’un site à l’autre et les registres restent communs.</Aide>
      <div className="my-4 flex flex-wrap items-center justify-end gap-2">{S.length ? <Btn onClick={() => setEtiq(true)} data-lieux-etiquettes-ouvrir="">🖨 Étiquettes QR</Btn> : null}<Btn onClick={() => setOrdre(true)} data-ordre-params="">⇅ Ordre d’affichage</Btn>{peutModule(db, uid, 'cuverie', 'ecriture') ? <Btn onClick={() => setForm({ quoi: 'site' })}>＋ Site</Btn> : null}{ajout ? <Btn kind="primary" onClick={() => setForm({ quoi: 'ajout' })} data-lieu-ajouter="">＋ Ajouter un lieu</Btn> : null}</div>
      <LieuxLocauxCourants />
      {S.map((s) => <LieuxSite key={s.id} s={s} ouvrirForm={setForm} />)}
      <LieuxElementsSec ouvrirForm={setForm} />
      {orphelins.length ? <Sec title="Pièces sans site" data-lieux-sans-site={orphelins.length}><LieuxTable rows={orphelins.map((l) => ({ id: l.id, cle: `local:${l.id}`, type: 'local', nom: l.label, masque: l.masque, l }))} ecrLocal={peutModule(db, uid, 'hygiene', 'ecriture') || peutModule(db, uid, 'params', 'ecriture')} onLocal={(id) => setForm({ quoi: 'local', id })} onSupprLocal={(l) => suppr(`Supprimer la pièce « ${l.label} » ?`, (d) => listRemove(d, 'locaux', l.id), 'Pièce supprimée.')} /></Sec> : null}</> : vue === 'plans' ? <PlansLieuxVue onCreerLieu={setForm} plan0={dem && dem.quoi === 'plans' ? dem.id : ''} /> : <LieuxZonesSec />}
    {etiq ? <LieuxEtiquettesSheet onClose={() => setEtiq(false)} /> : null}
    {ordre ? <OrdreCuverieSheet vue="sites" onClose={() => setOrdre(false)} /> : null}
    {form && form.quoi === 'ajout' ? <LieuAjoutSheet siteId={form.siteId} onChoix={choix} onClose={fin} /> : form && form.quoi === 'site' ? <SiteForm id={form.id || null} onClose={fin} /> : zoneF ? <ZoneForm siteId={zoneF.siteId} zone={zoneF.zone} preset={form.preset} onClose={fin} /> : form && form.quoi === 'emp' && form.id ? <EmplacementForm id={form.id} onClose={fin} /> : form && ['emp', 'serie'].includes(form.quoi) ? <LieuFlaconsForm serie={form.quoi === 'serie'} preset={form.preset} onClose={fin} /> : form && form.quoi === 'local' ? <LieuLocalForm id={form.id} preset={form.preset} onClose={fin} /> : null}
  </div>);
}
function LieuxLien() {
  const { setTab } = useApp();
  return (<p className="card mb-4 p-3 text-sm" data-lieux-lien=""><span>Pièces, éléments à nettoyer, zones et emplacements : </span><button type="button" className="linkish" onClick={() => setTab('params', 'sites')}>Paramètres › Lieux</button></p>);
}
