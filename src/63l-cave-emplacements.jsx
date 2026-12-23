/* ============ CAVE › EMPLACEMENTS : arborescence (cave › galerie › travée › pile), bouteilles rangées (0.103.0-alpha.1) ============
   Lot 6 de l'audit des opérations (OP46). Moteur : 16jf-bouteilles.js. Un emplacement n'est jamais obligatoire à la saisie ; les
   bouteilles « sans emplacement » restent comptées à part. */

// choix du parent d'un emplacement : racine du site, ou un emplacement du même site (jamais lui-même ni l'un de ses sous-emplacements)
function EmplacementParentSelect({ siteId, value, onChange, sauf }) {
  const { db } = useApp(); const interdits = sauf ? [sauf, ...emplacementDescendants(db, sauf)] : [];
  const opts = [{ value: '', label: 'Premier niveau du site' }, ...emplacementsArbre(db, siteId, value).filter((x) => !interdits.includes(x.e.id)).map((x) => ({ value: x.e.id, label: x.chemin }))];
  return <SI value={value || ''} onChange={onChange} options={opts} placeholder="Rangé dans…" aria-label="Rangé dans" />;
}
function EmplacementForm({ id, preset, onClose, entete }) { // entete (0.164.0-alpha.1) : « un seul / une série » de Paramètres › Lieux
  const { db, uid } = useApp(); const act = useActFiche(); const old = id ? emplacementDe(db, id) : null; const sites = (db.sites || []).filter((s) => s && s.id);
  const [f, setF] = useState(() => (old ? { nom: old.nom, parentId: old.parentId || '', siteId: old.siteId, genre: old.genre || '', capacite: hasNum(old.capacite) ? String(old.capacite) : '', notes: old.notes || '', masque: !!old.masque }
    : { nom: '', parentId: (preset && preset.parentId) || '', siteId: (preset && preset.siteId) || (sites[0] || {}).id || '', genre: (preset && preset.genre) || '', capacite: '', notes: '', masque: false }));
  const set = (k, v) => setF((x) => ({ ...x, [k]: v })); const parent = f.parentId ? emplacementDe(db, f.parentId) : null; const siteId = parent ? parent.siteId : f.siteId;
  const save = () => { const r = act((d) => emplacementSave(d, { ...f, siteId }, id || null, uid), old ? 'Emplacement mis à jour.' : 'Emplacement créé.'); if (r && r.ok) onClose(r.id); };
  return (<FormSheet title={old ? 'Modifier l’emplacement' : 'Nouvel emplacement'} sub="Cave, galerie, travée, pile, caisse-palette… : chaque niveau se range dans le précédent." onClose={() => onClose(null)} onSave={save}>
    <div className="space-y-3" data-emplacement-form="">{entete || null}
      <G><Field label="Nom" champ="nom"><TI value={f.nom} onChange={(v) => set('nom', v)} placeholder="Cave 2, Travée 14…" aria-label="Nom de l’emplacement" /></Field>
        <Field label="Type" champ="genre"><SI plain value={f.genre} onChange={(v) => set('genre', v)} options={[{ value: '', label: 'Non précisé' }, ...EMPLACEMENT_GENRES.map((g) => ({ value: g.id, label: g.label }))]} aria-label="Type d’emplacement" /></Field></G>
      {sites.length > 1 && !f.parentId ? <Field label="Site" champ="siteId"><SI plain value={f.siteId} onChange={(v) => setF((x) => ({ ...x, siteId: v, parentId: '' }))} options={sites.map((s) => ({ value: s.id, label: s.nom }))} aria-label="Site" /></Field> : null}
      <Field label="Rangé dans" champ="parentId" help="Laisser « Premier niveau du site » pour une cave ou un bâtiment."><EmplacementParentSelect siteId={siteId} value={f.parentId} onChange={(v) => set('parentId', v)} sauf={old ? old.id : ''} /></Field>
      <G><Field label="Capacité (flacons)" champ="capacite" help="Facultative : un dépassement est signalé, jamais refusé."><NI value={f.capacite} onChange={(v) => set('capacite', v)} aria-label="Capacité en flacons" /></Field>
        <Field label="Notes"><TI value={f.notes} onChange={(v) => set('notes', v)} /></Field></G>
      {old ? <Check checked={f.masque} onChange={(v) => set('masque', v)} label="Masqué : il n’est plus proposé à la saisie (l’historique le garde)" /> : null}
    </div>
  </FormSheet>);
}
function EmplacementsSerieForm({ preset, onClose, entete }) {
  const { db, uid } = useApp(); const act = useActFiche(); const sites = (db.sites || []).filter((s) => s && s.id);
  const [f, setF] = useState({ parentId: (preset && preset.parentId) || '', siteId: (preset && preset.siteId) || (sites[0] || {}).id || '', prefixe: (preset && preset.prefixe) || 'Travée ', de: '1', a: '10', chiffres: '2', genre: (preset && preset.genre) || 'travee', capacite: '' }); // 0.146.0-alpha.1 : série de pupitres ou de gyropalettes
  const set = (k, v) => setF((x) => ({ ...x, [k]: v })); const parent = f.parentId ? emplacementDe(db, f.parentId) : null; const siteId = parent ? parent.siteId : f.siteId;
  const ap = emplacementsSerieNoms(db, { ...f, siteId });
  const save = () => { const r = act((d) => emplacementsCreerSerie(d, { ...f, siteId }, uid), 'Emplacements créés.'); if (r && r.ok) onClose(true); };
  return (<FormSheet title="Plusieurs emplacements" sub="Une série de travées, de piles ou de caisses-palettes numérotées, rangées au même endroit." onClose={() => onClose(false)} onSave={save} saveLabel={ap.noms ? `Créer (${ap.noms.length})` : 'Créer'}>
    <div className="space-y-3" data-emplacements-serie="">{entete || null}
      {sites.length > 1 && !f.parentId ? <Field label="Site" champ="siteId"><SI plain value={f.siteId} onChange={(v) => setF((x) => ({ ...x, siteId: v, parentId: '' }))} options={sites.map((s) => ({ value: s.id, label: s.nom }))} aria-label="Site" /></Field> : null}
      <Field label="Rangés dans" champ="parentId"><EmplacementParentSelect siteId={siteId} value={f.parentId} onChange={(v) => set('parentId', v)} /></Field>
      <G n={3}><Field label="Début du nom" champ="prefixe"><TI value={f.prefixe} onChange={(v) => set('prefixe', v)} aria-label="Début du nom" /></Field><Field label="Du n°" champ="de"><input className="inp" inputMode="numeric" value={f.de} onChange={(e) => set('de', e.target.value)} aria-label="Premier numéro" /></Field><Field label="Au n°" champ="a"><input className="inp" inputMode="numeric" value={f.a} onChange={(e) => set('a', e.target.value)} aria-label="Dernier numéro" /></Field></G>
      <G n={3}><Field label="Chiffres du n°" help="2 : 01, 02… ; 0 : 1, 2…"><input className="inp" inputMode="numeric" value={f.chiffres} onChange={(e) => set('chiffres', e.target.value)} aria-label="Nombre de chiffres" /></Field>
        <Field label="Type"><SI plain value={f.genre} onChange={(v) => set('genre', v)} options={[{ value: '', label: 'Non précisé' }, ...EMPLACEMENT_GENRES.map((g) => ({ value: g.id, label: g.label }))]} aria-label="Type d’emplacement" /></Field>
        <Field label="Capacité de chacun (flacons)" champ="capacite"><NI value={f.capacite} onChange={(v) => set('capacite', v)} aria-label="Capacité de chacun" /></Field></G>
      {ap.msg ? <p className="help">{ap.msg}</p> : <p className="help" data-emplacements-serie-apercu={ap.noms.length}><span>{`${ap.noms.length} emplacement(s) : `}</span><span translate="no">{ap.noms.slice(0, 4).join(', ')}{ap.noms.length > 4 ? ` … ${ap.noms[ap.noms.length - 1]}` : ''}</span>{ap.sautes.length ? <span>{` — ${ap.sautes.length} nom(s) déjà pris, laissé(s) de côté.`}</span> : null}</p>}
    </div>
  </FormSheet>);
}
// bouteilles d'un emplacement (et de ses sous-emplacements) : tas, déplacement
function EmplacementSheet({ id, onClose, onForm }) {
  const { db, R, camp } = useApp(); const lect = useLectureSeule('cave'); const e = emplacementDe(db, id); const occ = useMemo(() => emplacementsOccupation(db, R), [db, R]);
  if (!e) return <Sheet title="Emplacement introuvable" onClose={onClose}><Empty>Cet emplacement n’existe plus.</Empty></Sheet>;
  const ids = [id, ...emplacementDescendants(db, id)]; const rows = ids.flatMap((p) => ((occ.par[p] || {}).tas || []).map((c, k) => ({ id: `${p}|${k}`, place: p, ...c }))).sort((a, b) => frCompareNum(emplacementChemin(db, a.place), emplacementChemin(db, b.place)));
  return (<Sheet title={emplacementChemin(db, id)} sub={[emplacementGenreNom(e.genre), `${fmt(occ.total(id))} flacon(s)`, hasNum(e.capacite) ? `capacité ${fmt(e.capacite)}` : ''].filter(Boolean).join(' · ')} onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}>
    <div data-emplacement-fiche={id}>
      <TblCartes rows={rows} empty="Aucun flacon rangé ici à ce jour." cols={[
        { h: 'Emplacement', r: (c) => <span translate="no">{emplacementChemin(db, c.place)}</span> }, { h: 'Lot', r: (c) => <LotLink id={c.lotId} /> }, { h: 'État', r: (c) => <StadeChip id={c.stade} compact /> },
        { h: 'Format', r: (c) => btFormatNom(c.format) || '—' }, { h: 'Flacons', cls: 'r', r: (c) => <b className="num">{fmt(c.nb)}</b> },
        { h: '', r: (c) => (lect || camp.figee ? null : <Btn size="sm" onClick={() => { onClose(); onForm({ type: 'deplacement_bouteilles', preset: { lotId: c.lotId, dePlace: c.place, deStade: '', format: '' } }); }} data-emplacement-deplacer="">Déplacer</Btn>) }]} />
    </div>
  </Sheet>);
}

function EmplacementsVue({ onForm }) {
  const { db, R } = useApp(); const lect = useLectureSeule('cave'); const suppr = useSupprimer(); const act = useActFiche(); const creerLieu = useCreerLieu();
  const sites = (db.sites || []).filter((s) => s && s.id); const [siteId, setSiteId] = useState(() => (sites[0] || {}).id || ''); const [form, setForm] = useState(null); const [serie, setSerie] = useState(null); const [ouv, setOuv] = useState(null); const [masques, setMasques] = useState(false);
  // 0.162.0-alpha.1 : un emplacement se crée et se modifie dans Paramètres › Lieux (sur place sans accès aux paramètres)
  const ouvrirEmp = (d) => { if (!creerLieu.ouvrir({ quoi: 'emp', ...d })) setForm(d); }; const ouvrirSerie = (p) => { if (!creerLieu.ouvrir({ quoi: 'serie', preset: p })) setSerie(p); };
  const occ = useMemo(() => emplacementsOccupation(db, R), [db, R]); const pleins = useMemo(() => emplacementsTropPleins(db, R), [db, R]);
  const arbre = useMemo(() => { const out = []; const va = (p, n) => emplacementEnfants(db, p, siteId).forEach((e) => { if (e.masque && !masques) return; out.push({ e, niveau: n }); va(e.id, n + 1); }); va('', 0); return out; }, [db, siteId, masques]);
  const nMasques = emplacements(db).filter((e) => e.masque && e.siteId === siteId).length; const tot = sum(Object.values(R.tir || {}), (t) => Math.max(0, t.nb));
  const lotsDe = (id) => { const m = {}; ((occ.par[id] || {}).tas || []).forEach((c) => { m[c.lotId] = (m[c.lotId] || 0) + c.nb; }); return Object.keys(m).map((k) => ({ lotId: k, nb: m[k] })); };
  return (<div data-emplacements={arbre.length}>
    <Aide id="emplacements-cave" resume="Emplacements : où sont rangés les flacons">
      Décrivez votre cave niveau par niveau — cave, galerie, travée, pile ou caisse-palette — puis indiquez l’emplacement à la saisie d’un tirage, d’un remuage ou d’un déplacement. L’emplacement n’est jamais obligatoire : les flacons sans emplacement restent comptés à part.
    </Aide>
    <div className="mb-3 grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
      <Kpi label="Flacons en cave" value={fmt(tot)} sub="lots de tirage" /><Kpi label="Rangées dans un emplacement" value={fmt(tot - occ.sans)} /><Kpi label="Sans emplacement" value={fmt(occ.sans)} />
    </div>
    {pleins.length ? <div className="mb-3" data-emplacements-pleins={pleins.length}><Notice tone="warn" title="Capacité dépassée">{pleins.map((p) => <div key={p.id}><span translate="no">{p.chemin}</span>{' : '}<span>{`${fmt(p.nb)} flacons pour ${fmt(p.capacite)} places.`}</span></div>)}</Notice></div> : null}
    <Sec title="Emplacements de cave" right={<>
      {sites.length > 1 ? <SI plain value={siteId} onChange={setSiteId} options={sites.map((s) => ({ value: s.id, label: s.nom }))} style={{ width: 'auto' }} aria-label="Site" /> : null}
      {nMasques ? <Check checked={masques} onChange={setMasques} label={`Afficher les masqués (${nMasques})`} /> : null}
      {lect ? null : <><Btn onClick={() => ouvrirSerie({ siteId })} data-emplacements-serie-ouvrir="">＋ Plusieurs emplacements</Btn><Btn kind="primary" onClick={() => ouvrirEmp({ preset: { siteId } })} data-emplacement-nouveau="">＋ Emplacement</Btn></>}</>}>
      {arbre.length ? <div className="tblwrap"><table className="tbl" data-emplacements-arbre="">
        <thead><tr><th>Emplacement</th><th>Type</th><th className="r">Flacons</th><th className="r">Capacité</th><th>Lots rangés ici</th><th /></tr></thead>
        <tbody>{arbre.map(({ e, niveau }) => { const t = occ.total(e.id); const L = lotsDe(e.id); const trop = hasNum(e.capacite) && e.capacite > 0 && t > e.capacite;
          return (<tr key={e.id} className={cx('clk', e.masque ? 'estompe' : '')} data-emplacement={e.id} data-niveau={niveau} {...ligneClavier(() => setOuv(e.id))} onClick={() => setOuv(e.id)}>
            <td><span style={{ paddingLeft: niveau * 18 }} className="inline-flex items-center gap-1"><span className="text-ink2" aria-hidden="true">{niveau ? '◦' : '▪'}</span><b translate="no">{e.nom}</b>{e.masque ? <Chip>masqué</Chip> : null}</span></td>
            <td>{emplacementGenreNom(e.genre) || '—'}</td>
            <td className="r"><b className="num" data-emplacement-nb={e.id}>{fmt(t)}</b></td>
            <td className="r">{hasNum(e.capacite) ? <span className={cx('num', trop ? 'text-bad' : '')}>{fmt(e.capacite)}</span> : '—'}</td>
            <td><span className="flex flex-wrap gap-1">{L.slice(0, 4).map((x) => <Chip key={x.lotId}><span translate="no">{lotCode(db, R, x.lotId)}</span>{' · '}<span className="num">{fmt(x.nb)}</span></Chip>)}{L.length > 4 ? <Chip>{`+ ${L.length - 4}`}</Chip> : null}</span></td>
            <td>{lect ? null : <LigneActions titre={e.nom} onModifier={() => ouvrirEmp({ id: e.id })} onSupprimer={() => suppr(`Supprimer l’emplacement « ${e.nom} » ?`, (d) => emplacementDelete(d, e.id), 'Emplacement supprimé.')}>
              {(fermer) => (<><MenuItem ic="＋" onClick={() => { fermer(); ouvrirEmp({ preset: { parentId: e.id, siteId: e.siteId } }); }} data-emplacement-sous="">Sous-emplacement</MenuItem>
                <MenuItem ic="＋" onClick={() => { fermer(); ouvrirSerie({ parentId: e.id, siteId: e.siteId }); }}>Plusieurs sous-emplacements</MenuItem>
                <MenuItem ic={e.masque ? '👁' : '✕'} onClick={() => { fermer(); act((d) => emplacementSave(d, { nom: e.nom, masque: !e.masque }, e.id), e.masque ? 'Emplacement réaffiché.' : 'Emplacement masqué.'); }}>{e.masque ? 'Réafficher' : 'Masquer'}</MenuItem></>)}
            </LigneActions>}</td>
          </tr>); })}</tbody>
      </table></div> : <VideAction data="emplacements" titre="Aucun emplacement de cave" texte="Créez d’abord la cave, puis ses galeries, ses travées et ses piles : les flacons pourront y être rangés à chaque opération." action="＋ Emplacement" onAction={lect ? null : () => ouvrirEmp({ preset: { siteId } })} />}
    </Sec>
    {form ? <EmplacementForm {...form} onClose={() => setForm(null)} /> : null}
    {serie ? <EmplacementsSerieForm preset={serie} onClose={() => setSerie(null)} /> : null}
    {ouv ? <EmplacementSheet id={ouv} onClose={() => setOuv(null)} onForm={onForm} /> : null}
  </div>);
}
