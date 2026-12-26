/* ============ MODULES TIRAGES · CAVE · DÉGORGEMENT : des préparations et de la mixtion jusqu'au lot fini ============
   Trois onglets indépendants (chacun peut être désactivé ou déplacé dans Paramètres › Modules) qui lisent les mêmes données :
   R.preps (préparations), R.tir (bouteilles par lot de tirage), db.lotsFinis (dégorgements).
   0.48.0-alpha.1 : préparations créées dans « Préparer » seulement (lien depuis « Tirer »), tableaux en cartes au téléphone (TblCartes),
   « 🖨 Imprimer / PDF » des listes de Cave et de Dégorgement, sous-onglet de Tirages ouvert par setTab('tirage', sous-onglet). */
function OpBtns({ op, onEdit }) {
  const { db, R, act, confirm } = useApp();
  if (isLocked(db, op.date)) return <Chip title="Campagne figée">🔒 figée</Chip>;
  const del = () => opSupprimerDemander({ db, confirm, act }, op, { corps: `${opNom(op)} du ${fmtDate(op.date)} — ${opSummaryEcran(db, R, op)}.`, msg: 'Opération supprimée.' }); // 0.58.0-alpha.2 : éléments rattachés confirmés
  return <LigneActions titre={`${opNom(op)} du ${fmtDate(op.date)}`} onModifier={() => onEdit(op.id)} onSupprimer={del} />; // 0.76.0-alpha.1 : « Supprimer… » dans « ⋯ »
}

const PREPS_DEGORGEMENT = ['liqueur_exp']; // les autres préparations (levain, pied de cuve, liqueur de tirage) sont au module Tirages
const desc_ = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
// âge en mois révolus depuis une date (bouteilles sur lattes)
const moisDepuis = (d, ref) => {
  if (!d) return null; const a = new Date(`${d}T00:00:00`), b = new Date(`${ref || todayISO()}T00:00:00`);
  let m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()); if (b.getDate() < a.getDate()) m -= 1; return Math.max(0, m);
};
const ageTxt = (m) => (m == null ? '—' : m < 1 ? 'moins d’un mois' : m < 24 ? `${m} mois` : `${Math.floor(m / 12)} ans${m % 12 ? ` ${m % 12} mois` : ''}`);
function useBouteilles() {
  const { db, R } = useApp();
  const opOf = (id) => db.ops.find((o) => o.id === id);
  return {
    opOf, prepIn: (id) => R.prepUse.filter((u) => u.prepId === id),
    preps: Object.values(R.preps).sort(desc_), tirs: Object.values(R.tir).sort(desc_),
    tirOps: db.ops.filter((o) => o.type === 'tirage' && !estMise(o)).sort(desc_), finis: [...(db.lotsFinis || [])].filter((f) => !f.mise).sort(desc_), // 0.50.0-alpha.2 : mises en bouteille dans leur onglet
    // continuité de la traçabilité (0.39.0-alpha.1) : mixtion qui a créé un lot de tirage → vins de base (lots de la vinification)
    tirageDe: (lotId) => db.ops.find((o) => o.type === 'tirage' && o.lotId === lotId) || null,
  };
}
// lien discret vers un autre module (seulement s'il est actif)
function VersModule({ id, children }) {
  const { db, setTab } = useApp(); if (!moduleActif(db, id)) return null;
  return <button type="button" className="linkish" onClick={() => setTab(id)}>{children}</button>;
}

// tableau présenté en cartes au téléphone (0.48.0-alpha.1, U33 ; comme le journal des opérations) : chaque cellule porte son
// en-tête (texte de la page, donc traduit), visible seulement en cartes ; la 1re colonne sert de titre, la colonne sans en-tête (boutons) va en bas
// 0.143.0-alpha.1 : même tableau personnalisable que Tbl (1re colonne affichée = titre de la carte)
function TblCartes(p) { return <TblPerso cartes titreCol={0} {...p} />; }

// vins de base d'un lot de tirage (lots de la cuverie), avec leur volume dans la mixtion
function VinsDeBase({ lotId }) {
  const { tirageDe } = useBouteilles(); const o = tirageDe(lotId);
  if (!o) return <span className="text-xs text-ink2">—</span>;
  return <span className="flex flex-wrap gap-x-2" data-vins-base={lotId}>{(o.sources || []).map((x, i) => <span key={i}><LotLink id={x.lotId} /> <span className="num text-xs">{fmtL(x.volL)}</span></span>)}</span>;
}
// autres opérations du catalogue saisies dans ce module (opérations personnalisées du groupe « Tirage & bouteilles »)
function AutresOpsModule({ mod, sauf, onForm }) {
  const { db, camp, uid } = useApp(); const L = opsDuModule(db, mod).filter((x) => !(sauf || []).includes(x.id) && structureOpVisible(db, uid, x.id)); // 0.200.0-alpha.1 : opérations gardées pour le niveau Complet
  if (!L.length) return null;
  return <div className="card p-3" data-autres-ops={mod}><div className="lbl">Autres opérations</div><div className="flex flex-wrap gap-2">{L.map((x) => <Btn key={x.id} disabled={camp.figee} title={x.aide || ''} onClick={() => onForm({ type: x.id })}><span aria-hidden="true" className="mr-1 opacity-70">{opIcone(db, x.id)}</span>{x.label}</Btn>)}</div></div>;
}
function PrepsTable({ rows, onEdit, empty }) {
  const { db, R } = useApp(); const { opOf, prepIn } = useBouteilles();
  return (
    <TblCartes rows={rows} empty={empty} cols={[
      { h: 'Code', r: (p) => <b translate="no">{p.code}</b> }, { h: 'Type', r: (p) => PREP_TYPES[p.ptype] }, { h: 'Revendication', r: (p) => <QChip id={p.qualif} /> }, { h: 'Date', r: (p) => <span className="num">{fmtDate(p.date)}</span> },
      { h: 'Préparé', cls: 'r', r: (p) => <span className="num">{fmtL(p.vol)}</span> }, { h: 'Reste', cls: 'r', r: (p) => <b className={`num ${p.remaining < -0.01 ? 'text-bad' : ''}`}>{fmtL(p.remaining)}</b> },
      { h: 'Ingrédients (lots fournisseurs)', r: (p) => <span className="text-xs">{lignesText(db, (opOf(p.opId) || {}).lignes) || '—'}</span> },
      { h: 'Utilisée pour', r: (p) => <span className="flex flex-wrap gap-x-2">{uniq(prepIn(p.id).map((u) => u.lotId).filter(Boolean)).map((id) => <LotLink key={id} id={id} />)}</span> },
      { h: 'Opérateur(s)', r: (p) => <OperateursChips ids={(opOf(p.opId) || {}).operateurs} /> },
      { h: '', r: (p) => (opOf(p.opId) ? <OpBtns op={opOf(p.opId)} onEdit={onEdit} /> : null) }]} />
  );
}

/* ---------- Tirages : préparations par revendication et mixtions ---------- */
// 0.42.0-alpha.1 : sous-onglets « Préparer » (calculateur, levains, liqueurs) et « Tirer » (mixtions, lots de tirage)
function TabTirage() {
  const { db, camp, nav, uid, secu } = useApp(); const VUES = ['preparer', 'tirer', 'fournitures', 'declarations', 'reglages'];
  // 0.93.0-alpha.1 (audit E-M8) : « ⚙ Réglages » du module (profil de tirage : levain, liqueur, calculateur), visible si les paramètres sont consultables
  const regl = !secu || niveauModule(db, uid, 'params') !== 'aucun';
  const [vue, setVue] = useState(() => { if (nav && VUES.includes(nav.sub)) return nav.sub; try { return window.localStorage.getItem('oenotrack-tirage-vue') || 'preparer'; } catch (e) { return 'preparer'; } });
  const [form, setForm] = useState(null);
  const choisir = (v) => { setVue(v); try { window.localStorage.setItem('oenotrack-tirage-vue', v); } catch (e) { /* stockage indisponible */ } };
  useEffect(() => { if (nav && VUES.includes(nav.sub)) choisir(nav.sub); }, [nav]); // setTab('tirage', 'declarations'…) : sommaire des documents imprimables (0.48.0-alpha.1)
  // 0.50.0-alpha.1 : déclarations de tirage (AIDAC, Innov OI) propres à la Champagne — sous-onglet selon le réglage Vignoble (exception possible)
  const decl = profilElementVisible(db, 'sub:declarationsTirage') && docExpActif(db, 'declarationsTirage'); /* 0.52.0-alpha.1 : document expérimental activé par un administrateur */ const vueV = (vue === 'declarations' && !decl) || (vue === 'reglages' && !regl) ? 'preparer' : vue;
  return (<div>
    <div className="no-print"><SubNav module="tirage" value={vueV} onChange={choisir} items={[{ id: 'preparer', label: '⚗ Préparer' }, { id: 'tirer', label: '🍾 Tirer' }, { id: 'fournitures', label: '📦 Fournitures' }, ...(decl ? [{ id: 'declarations', label: '📄 Déclarations' }] : []), ...(regl ? [{ id: 'reglages', label: '⚙ Réglages' }] : [])]} /></div>
    {vueV === 'reglages' ? <div data-tirage-reglages=""><ParamsLecture /><Sec title="Tirage : levain, liqueur et calculateur"><TirageProfilCard /></Sec><p className="help">Les coefficients communs (sucre par point de densité, enrichissement, fin de fermentation) sont dans Paramètres › Calculs œnologiques.</p></div> : vueV === 'declarations' ? <TirageDeclarations /> : vueV === 'fournitures' ? <TirageFournitures pour="tirage" /> : vueV === 'tirer' ? <TabTirageTirer onPreparer={() => choisir('preparer')} /> : <TiragePreparer onForm={camp.figee ? () => {} : setForm} />}
    {form ? <OpForm type={form.type} editId={form.editId} preset={form.preset} onClose={() => setForm(null)} /> : null}
  </div>);
}
// 0.48.0-alpha.1 (U07) : les préparations (levain, pied de cuve, liqueur de tirage) se créent et se suivent dans « Préparer » seulement ;
// « Tirer » n'en garde qu'un lien et le tableau des tirages
// 0.141.0-alpha.1 : les lots tirés ne sont plus listés dans Tirages (demande de l'exploitation) : le tableau des tirages enregistrés
// est dans la Cave (repli dans Tirages si la Cave n'est pas affichée) ; chaque lot reste traçable
function TiragesEnregistres({ onForm, onEdit }) {
  const { db, R, camp } = useApp(); const { tirOps } = useBouteilles();
  return (
    <Sec title={`Tirages enregistrés (${tirOps.length})`} data-tirages=""><TblCartes rows={tirOps} id="tirages" dates={(o) => o.date} empty={<VideAction data="tirages" titre="Aucun tirage enregistré" texte="Le lot de tirage se crée depuis une cuve de mixtion, une pompe doseuse ou en méthode ancestrale." action="＋ Nouveau tirage" onAction={camp.figee ? null : () => onForm({ type: 'tirage' })} />} cols={[
      { h: 'Lot', r: (o) => <LotLink id={o.lotId} /> }, { h: 'Date', r: (o) => <span className="num">{fmtDate(o.date)}</span> }, { h: 'Flacons', cls: 'r', r: (o) => <span className="num">{fmt(o.nbBouteilles)}</span> }, { h: 'Formats, VRTP', r: (o) => <span className="text-xs">{tirageFormatsDe(o).map((x) => `${fmt(x.nb)} × ${((tirageFormat(x.format) || { label: x.format }).label)}`).join(' · ')}<br /><TirageBilanBox db={db} R={R} op={o} /></span> }, { h: 'Mode', r: (o) => tirageModeLabel(tirageModeDe(o)) },
      { h: 'Sucre mixtion', cls: 'r', r: (o) => <span className="num">{(() => { const v = tirageSucreMixtion(db, o); return v != null ? `${fmt(v, 1)} g/L` : '—'; })()}</span> },
      { h: 'Vin de base', r: (o) => <span className="flex flex-wrap gap-x-2">{(o.sources || []).map((s, i) => <span key={i}><LotLink id={s.lotId} /> <span className="num text-xs">{fmtL(s.volL)}</span></span>)}</span> },
      { h: 'Préparations', r: (o) => (tirageParPrestataire(o) ? <TiragePrestaTexte op={o} /> : (o.prepUses || []).map((u) => `${prepOf(R, u.prepId).code || '?'} ${fmtL(u.volL)}`).join(' · ') || '—') },
      { h: 'Adjuvants & matières sèches', r: (o) => <span className="text-xs">{lignesText(db, o.lignes) || '—'}</span> },
      { h: 'Suite (cave, dégorgement)', r: (o) => { const t = R.tir[o.lotId]; return t ? <span className="num whitespace-nowrap text-sm" data-suite-tirage={o.lotId}>{`En cave : ${fmt(t.nb)} · dégorgées : ${fmt(t.deg || 0)}`}</span> : '—'; } },
      { h: 'Opérateur(s)', r: (o) => <OperateursChips ids={o.operateurs} /> }, { h: '', r: (o) => <OpBtns op={o} onEdit={onEdit} /> }]} /></Sec>
  );
}
function TabTirageTirer({ onPreparer }) {
  const { db, R, camp } = useApp(); const [form, setForm] = useState(null); const edit = (id) => setForm({ editId: id });
  const { preps, tirOps } = useBouteilles();
  const pT = preps.filter((p) => !PREPS_DEGORGEMENT.includes(p.ptype)); const tirC = tirOps.filter((o) => o.date >= camp.debut && o.date <= camp.fin);
  const nDispo = pT.filter((p) => p.remaining > 0.05).length;
  return (
    <div>
      <div className="mb-5 grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
        <Kpi label={`Tirages ${camp.nom}`} value={fmt(tirC.length)} /><Kpi label="Flacons tirés" value={fmt(sum(tirC, (o) => num(o.nbBouteilles)))} sub={`campagne ${camp.nom}`} />
        <Kpi label="Tirages (toutes campagnes)" value={fmt(tirOps.length)} />
      </div>
      <ChantiersSec onForm={setForm} />
      <Sec title="Saisir" right={camp.figee ? <Chip tone="bad">Campagne figée : saisie impossible</Chip> : null}>
        <RepliTel titre="＋ Saisir une opération" className="repli-saisir" data-saisir-tel="">
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,260px),1fr))' }}>
          <div className="card p-3" data-vg="tirage-nouveau"><div className="lbl">Lot de tirage</div><Btn kind="primary" disabled={camp.figee} onClick={() => setForm({ type: 'tirage' })}>＋ Nouveau tirage</Btn><p className="help">Mixtion en cuve, pompe doseuse, méthode ancestrale ou prestataire (une seule façon à la fois) → lot de tirage, en flacons sur lattes ; à rattacher de préférence à un chantier.</p></div>
          <div className="card p-3" data-preparations-lien=""><div className="lbl">Préparations</div><button type="button" className="linkish text-left" onClick={onPreparer}>{`Préparations disponibles (${nDispo}) → Préparer`}</button><p className="help">Levains, pieds de cuve et liqueurs de tirage se créent et se suivent dans « Préparer ».</p></div>
          <AutresOpsModule mod="tirage" sauf={['tirage', 'preparation']} onForm={setForm} />
        </div>
        <p className="help mt-2">Les flacons tirés se suivent ensuite dans <VersModule id="cave">la Cave</VersModule>{moduleActif(db, 'cave') ? null : 'la Cave'} puis au <VersModule id="degorgement">Dégorgement</VersModule>{moduleActif(db, 'degorgement') ? null : 'Dégorgement'}.</p>
        </RepliTel>
      </Sec>
      {moduleActif(db, 'cave') ? null : <TiragesEnregistres onForm={setForm} onEdit={edit} />}
      {form ? <OpForm type={form.type} editId={form.editId} preset={form.preset} onClose={() => setForm(null)} /> : null}
    </div>
  );
}
TABS_REG.tirage = TabTirage;

/* ---------- Cave : bouteilles sur lattes, âge, remuage et mise sur pointes ---------- */
// 0.103.0-alpha.1 (lot 6 de l'audit des opérations) : Cave en sous-onglets — Bouteilles · Emplacements · Remise en cercle — retenu sur cet
// appareil (oenotrack-cave-vue) ; les bouteilles sont suivies par état et par emplacement (remuage partiel, déplacements)
const CAVE_VUES = ['bouteilles', 'emplacements', 'remise', 'caisses']; // 0.146.0-alpha.1 : page « Caisses & pupitres »
function TabCave() {
  const { db, R, camp, nav } = useApp(); const [form, setForm] = useState(null); const [tous, setTous] = useState(false); const edit = (id) => setForm({ editId: id }); const [inv, setInv] = useState(false); /* 0.104.0-alpha.1 : inventaire des bouteilles */ const lectCave = useLectureSeule('cave');
  const [vue, setVue] = useState(() => { if (nav && CAVE_VUES.includes(nav.sub)) return nav.sub; try { const v = window.localStorage.getItem('oenotrack-cave-vue'); return CAVE_VUES.includes(v) ? v : 'bouteilles'; } catch (e) { return 'bouteilles'; } });
  const choisir = (v) => { setVue(v); try { window.localStorage.setItem('oenotrack-cave-vue', v); } catch (e) { /* stockage indisponible */ } };
  useEffect(() => { if (nav && CAVE_VUES.includes(nav.sub)) choisir(nav.sub); }, [nav]);
  const { tirs } = useBouteilles(); const SP = btStadesDegorgeables(db) || []; const surP = (t) => (btTas(t).length ? btDispo(t, { stades: SP }) : (R.lots[t.lotId] || {}).stade === pointe ? t.nb : 0);
  const pointe = ((opDef(db, 'remuage') || {}).stadeAuto || {}).stade || 'sur_pointes';
  const enCave = tirs.filter((t) => t.nb > 0); const vus = tous ? tirs : enCave;
  const stade = (t) => (R.lots[t.lotId] || {}).stade; const nRemises = (db.ops || []).filter(estRemise).length;
  const plusVieux = enCave.length ? enCave.reduce((a, b) => (a.date < b.date ? a : b)) : null;
  const lotsCave = new Set(tirs.map((t) => t.lotId));
  const mouvements = db.ops.filter((o) => (o.type === 'tirage' && lotsCave.has(o.lotId)) || (o.type === 'reprise' && (num(o.nbBouteilles) > 0 || estRemise(o))) || (o.type === 'etape' && lotsCave.has(o.lotId)) || ((o.type === 'degorgement' || o.type === 'casse') && lotsCave.has(o.sourceLotId)))
    .sort((a, b) => desc_(a, b) || (b.seq || 0) - (a.seq || 0)).slice(0, 40);
  const remuage = (lotId) => setForm({ type: 'remuage', preset: lotId ? { lotId } : {} });
  return (
    <div data-cave={vue}>
      <div className="no-print"><SubNav module="cave" value={vue} onChange={choisir} items={[{ id: 'bouteilles', label: 'Flacons' }, { id: 'emplacements', label: 'Emplacements', badge: emplacements(db).filter((e) => !e.masque).length || undefined, tone: 'info', badgeTitre: 'Emplacements de cave créés' }, { id: 'remise', label: 'Remise en cercle', badge: nRemises || undefined, tone: 'info', badgeTitre: 'Remises en cercle enregistrées' }, { id: 'caisses', label: 'Caisses & pupitres' }]} /></div>
      {vue === 'emplacements' ? <EmplacementsVue onForm={camp.figee ? () => {} : setForm} /> : vue === 'remise' ? <RemisesSec onForm={camp.figee ? () => {} : setForm} /> : vue === 'caisses' ? <CaissesVue onForm={camp.figee ? () => {} : setForm} /> : <>
      <div className="mb-5 grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
        <Kpi label="Flacons sur lattes" value={fmt(sum(enCave, (t) => t.nb))} sub={`${enCave.length} lot${enCave.length > 1 ? 's' : ''} de tirage`} />
        <Kpi label="Sur pointes" value={fmt(sum(enCave, surP))} sub="remués, prêts à dégorger" />
        <Kpi label="Plus ancien tirage" value={plusVieux ? ageTxt(moisDepuis(plusVieux.date)) : '—'} sub={plusVieux ? `${lotCode(db, R, plusVieux.lotId)} · ${fmtDate(plusVieux.date)}` : ''} />
        <Kpi label="Flacons dégorgés" value={fmt(sum(tirs, (t) => t.deg || 0))} sub="sorties de la cave" />
      </div>
      <Sec title="Saisir" data-vg="cave-saisir" right={camp.figee ? <Chip tone="bad">Campagne figée : saisie impossible</Chip> : null}>
        <RepliTel titre="＋ Saisir une opération" className="repli-saisir" data-saisir-tel="">
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,260px),1fr))' }}>
          <div className="card p-3"><div className="lbl">Remuage</div><Btn kind="primary" disabled={camp.figee || !enCave.length} onClick={() => remuage('')}>Remuage / mise sur pointes</Btn><p className="help">Gyropalettes ou pupitres : les flacons remués passent au stade « {stadeLabel(db, pointe)} » — tout le lot, ou seulement un nombre de flacons.</p></div>
          <div className="card p-3"><div className="lbl">Entrée de flacons</div><Btn disabled={camp.figee} onClick={() => setForm({ type: 'entree_vin', preset: { kind: 'bouteilles', origine: 'depart' } })} data-cave-reception="">Réception de flacons</Btn><p className="help">Stock de départ, achat ou retour de flacons sur lattes, sur pointes, dégorgés ou mis en flacons, de tout format : l’origine se choisit dans le formulaire.</p></div>
          <div className="card p-3"><div className="lbl">Changement de stade</div><Btn disabled={camp.figee || !enCave.length} onClick={() => setForm({ type: 'etape' })}>Autre étape en cave</Btn><p className="help">Mise en cave, retournement, contrôle… sur un lot de tirage.</p></div>
          <AutresOpsModule mod="cave" sauf={['remuage']} onForm={setForm} />
        </div>
        </RepliTel>
      </Sec>
      <Sec title="Flacons en cave (lots de tirage)" data-vg="cave-bouteilles" right={<><Check checked={tous} onChange={setTous} label="Afficher aussi les lots soldés" />{lectCave ? null : <Btn disabled={camp.figee || !enCave.length} onClick={() => setInv(true)} title="Compter les flacons par lot et par emplacement : seuls les écarts sont enregistrés" data-bt-inventaire-ouvrir="">📋 Inventaire</Btn>}<ImprimerListe nom="cave-bouteilles" titre="Flacons en cave" sub={`${fmt(sum(enCave, (t) => t.nb))} flacons sur lattes · ${enCave.length} lot(s) de tirage`} sections={() => [
          { titre: 'Flacons en cave (lots de tirage)', head: ['Lot de tirage', 'Revendication', 'Stade', 'Emplacements', 'Tirage / entrée', 'Âge', 'Mises', 'Dégorgés', 'Cassés', 'En stock'], rows: vus.map((t) => [lotCode(db, R, t.lotId), qLabel((R.lots[t.lotId] || {}).qualif), btParStade(db, t).length > 1 ? btParStade(db, t).map((x) => `${fmt(x.nb)} ${stadeCourt(db, x.stade)}`).join(' · ') : stadeLabel(db, stade(t)), btParPlace(db, t).filter((x) => x.place).map((x) => `${x.chemin} : ${fmt(x.nb)}`).join(' · '), `${fmtDate(t.date)}${t.reprise ? ' (reprise)' : ''}`, ageTxt(moisDepuis(t.date)), fmt(t.mis), fmt(t.deg || 0), fmt(t.casseLattes || 0), fmt(t.nb)]) },
          { titre: 'Mouvements en cave', head: ['Date', 'Opération', 'Lot', 'Détail'], rows: mouvements.map((o) => [fmtDate(o.date), opNom(o), lotCode(db, R, o.type === 'degorgement' || o.type === 'casse' ? o.sourceLotId : o.lotId), opSummary(db, R, o)]) }]} /></>}>
        <TblCartes rows={vus.map((t) => ({ ...t, id: t.lotId }))} empty={tous ? 'Aucun lot de tirage.' : 'Aucun flacon sur lattes. Enregistrez un tirage ou une reprise de flacons.'} cols={[
          { h: 'Lot de tirage', r: (t) => <LotLink id={t.lotId} /> }, { h: 'Vins de base', cls: 'hm', r: (t) => <VinsDeBase lotId={t.lotId} /> }, { h: 'Revendication', r: (t) => <QChip id={(R.lots[t.lotId] || {}).qualif} /> }, { h: emplacements(db).length ? 'Stade et emplacement' : 'Stade', r: (t) => { const P = btParPlace(db, t).filter((x) => x.place); /* 0.103.0-alpha.1 : états et emplacements dans la même colonne (tableau moins large) */
            return (<span className="block">{btParStade(db, t).length > 1 ? <span data-cave-etats={t.lotId}><BtStock db={db} t={t} court /></span> : <StadeChip id={stade(t)} compact />}
              {P.length ? <span className="mt-1 flex flex-wrap gap-1 text-xs" data-cave-places={t.lotId}>{P.slice(0, 3).map((x) => <Chip key={x.place}><span translate="no">{x.chemin || 'Emplacement retiré'}</span>{' · '}<span className="num">{fmt(x.nb)}</span></Chip>)}{P.length > 3 ? <Chip>{`+ ${P.length - 3}`}</Chip> : null}</span> : null}{btParRangement(db, t).some((x) => x.cond) ? <span className="mt-1 flex flex-wrap gap-1 text-xs"><BtRangementChips db={db} t={t} /></span> : null}</span>); } },
          { h: 'Tirage / entrée', r: (t) => <span className="num">{fmtDate(t.date)}{t.reprise ? <span className="text-xs text-ink2"> (reprise)</span> : null}</span> },
          { h: 'Âge', r: (t) => <span className="num whitespace-nowrap">{ageTxt(moisDepuis(t.date))}</span> },
          { h: 'Mises', cls: 'r', r: (t) => <span className="num">{fmt(t.mis)}</span> }, { h: 'Dégorgées', cls: 'r', r: (t) => <span className="num">{fmt(t.deg || 0)}</span> }, { h: 'Cassées', cls: 'r', r: (t) => <span className="num" data-cave-cassees={t.lotId}>{fmt(t.casseLattes || 0)}</span> },
          vus.some((t) => sum(Object.values(t.sortis || {}), (x) => x) + num(t.remis) > 0) && { h: 'Autres sorties', cls: 'r hm', r: (t) => { const n = sum(Object.values(t.sortis || {}), (x) => x) + num(t.remis); return <span className="num" data-cave-sorties={t.lotId} title="Prélèvements, ventes ou cessions sur lattes, remises en cercle">{fmt(n)}</span>; } },
          { h: 'En stock', cls: 'r', r: (t) => <span data-cave-stock={t.lotId}><b className="num">{fmt(t.nb)}</b>{tirRestants(t).length > 1 ? <span className="block text-xs text-ink2">{tirRestants(t).map((x, i) => <span key={x.format} className="whitespace-nowrap">{i ? ' · ' : ''}<span className="num">{fmt(x.nb)}</span>{' × '}<span>{(tirageFormat(x.format) || {}).label || 'Autre format'}</span></span>)}</span> : null}</span> },
          { h: '', r: (t) => (t.nb > 0 ? <div className="flex flex-wrap gap-1">{surP(t) < t.nb ? <Btn size="sm" disabled={camp.figee} onClick={() => remuage(t.lotId)}>Remuage</Btn> : null}{moduleActif(db, 'degorgement') && (surP(t) > 0 || !btRegleDegorgement(db)) ? <Btn size="sm" disabled={camp.figee} onClick={() => setForm({ type: 'degorgement', preset: { sourceLotId: t.lotId } })}>Dégorger</Btn> : null}{moduleActif(db, 'degorgement') ? <SansDegorgementBtn t={t} onForm={setForm} /> : null}</div> : <Chip>soldé</Chip>) }].filter(Boolean)} />
      </Sec>
      <Sec title="Mouvements en cave" data-vg="cave-mouvements"><TblCartes rows={mouvements} id="cave-mouvements" dates={(o) => o.date} empty="Aucun mouvement." cols={[
        { h: 'Opération', r: (o) => <Chip tone={OP_TONE[o.type]}>{opNom(o)}</Chip> }, { h: 'Date', r: (o) => <span className="num whitespace-nowrap">{fmtDate(o.date)}</span> },
        { h: 'Lot', r: (o) => <span className="whitespace-nowrap"><LotLink id={o.type === 'degorgement' || o.type === 'casse' ? o.sourceLotId : o.lotId} /></span> }, { h: 'Détail', r: (o) => <span className="text-sm"><OpResume db={db} R={R} op={o} /></span> },
        { h: 'Opérateur(s)', r: (o) => <OperateursChips ids={o.operateurs} /> }, { h: '', r: (o) => <OpBtns op={o} onEdit={edit} /> }]} /></Sec>
      <TiragesEnregistres onForm={setForm} onEdit={edit} />
      </>}
      {form ? <OpForm type={form.type} editId={form.editId} preset={form.preset} onClose={() => setForm(null)} /> : null}
      {inv ? <BtInventaireSheet onClose={() => setInv(false)} /> : null}
    </div>
  );
}
TABS_REG.cave = TabCave;
// 0.204.0-alpha.1 (audit L6c-20) : pétillant ou méthode ancestrale vendu sur ses lies — ses flacons deviennent un lot fini sans être dégorgés
function SansDegorgementBtn({ t, onForm }) {
  const { db, R, camp } = useApp(); if (!sansDegorgementPropose(db, R, t.lotId)) return null;
  return <Btn size="sm" disabled={camp.figee} onClick={() => onForm({ type: SANS_DEGORGEMENT, preset: { sourceLotId: t.lotId } })} data-sans-degorgement-btn={t.lotId}>Sans dégorgement…</Btn>;
}

/* ---------- Dégorgement : liqueurs d'expédition, dégorgements, lots finis ---------- */
// 0.93.0-alpha.1 (audit E-M7) : Dégorgement en sous-onglets (Dégorger · Liqueurs d'expédition · Habillage & expédition), retenu sur cet
// appareil (oenotrack-degorgement-vue) ; les habillages des vins mis en bouteille sont dans Mise en bouteille
const DEG_VUES = ['degorger', 'liqueurs', 'habillage', 'transvasage']; // 0.104.0-alpha.1 : page « Transvasage »
function TabDegorgement() {
  const { db, R, camp, showFini, nav } = useApp(); const [form, setForm] = useState(null); const edit = (id) => setForm({ editId: id });
  const [vue, setVue] = useState(() => { if (nav && DEG_VUES.includes(nav.sub)) return nav.sub; try { const v = window.localStorage.getItem('oenotrack-degorgement-vue'); return DEG_VUES.includes(v) ? v : 'degorger'; } catch (e) { return 'degorger'; } });
  const choisir = (v) => { setVue(v); try { window.localStorage.setItem('oenotrack-degorgement-vue', v); } catch (e) { /* stockage indisponible */ } };
  useEffect(() => { if (nav && DEG_VUES.includes(nav.sub)) choisir(nav.sub); }, [nav]);
  const { preps, tirs, finis, opOf } = useBouteilles();
  const pD = preps.filter((p) => PREPS_DEGORGEMENT.includes(p.ptype)); const aDeg = tirs.filter((t) => t.nb > 0);
  const pointe = ((opDef(db, 'remuage') || {}).stadeAuto || {}).stade || 'sur_pointes'; const stade = (t) => (R.lots[t.lotId] || {}).stade;
  const finC = finis.filter((f) => f.date >= camp.debut && f.date <= camp.fin);
  const degorger = (t) => setForm({ type: 'degorgement', preset: t ? { sourceLotId: t.lotId } : undefined }); // 0.198.0-alpha.1 (audit E-m3) : nombre à saisir, « Tout (n) » dans le formulaire
  const liqDispo = pD.filter((p) => p.remaining > 0.05).length;
  const tvOK = !((opDef(db, 'transvasage') || {}).masque) || transvasages(db).length > 0; const tvSans = tvOK && docExpActif(db, 'transvasage') ? transvasagesSansDeclaration(db).length : 0; // 0.104.0-alpha.1
  return (
    <div data-degorgement={vue}>
      <div className="no-print"><SubNav module="degorgement" value={vue} onChange={choisir} items={[{ id: 'degorger', label: 'Dégorger', badge: aDeg.length || undefined, tone: 'info', badgeTitre: aDeg.length ? `${aDeg.length} lot(s) à dégorger` : undefined }, { id: 'liqueurs', label: 'Liqueurs d’expédition' }, { id: 'habillage', label: 'Habillage & expédition' }, ...(tvOK ? [{ id: 'transvasage', label: 'Transvasage', badge: tvSans || undefined, tone: 'info', badgeTitre: tvSans ? `${tvSans} transvasage(s) sans déclaration` : undefined }] : [])]} /></div>
      {vue === 'transvasage' && tvOK ? <TransvasagesSec onForm={setForm} /> : vue === 'habillage' ? <HabillageSec source={moduleActif(db, 'mise') ? 'degorgement' : undefined} /> : vue === 'liqueurs' ? <Sec title="Liqueurs d’expédition" data-vg="liqueurs-expedition" right={<Btn kind="primary" disabled={camp.figee} onClick={() => setForm({ type: 'preparation', preset: { ptype: 'liqueur_exp' } })} data-liqueur-exp-nouvelle="">＋ {PREP_TYPES.liqueur_exp}</Btn>}>
        <p className="help mb-2">Saccharose dissous dans du vin de réserve, ou MCR ; SO₂ et intrants autorisés ; distillat de vin éventuel (signalé). Jamais d’eau. Le titre et le TAV sont gardés et repris au dégorgement ; son SO₂ va au lot fini dégorgé, jamais au lot de tirage.</p>
        <LiqueursTable ptype="liqueur_exp" module="degorgement" onEdit={edit} empty="Aucune liqueur d’expédition enregistrée." /></Sec> : <>
      <div className="mb-5 grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
        <Kpi label={`Dégorgées ${camp.nom}`} value={fmt(sum(finC, (f) => f.nb))} sub={`${finC.length} lot${finC.length > 1 ? 's' : ''} fini${finC.length > 1 ? 's' : ''}`} />
        <Kpi label="Flacons dégorgés" value={fmt(sum(finis, (f) => f.nb))} sub="toutes campagnes, tracées" />
        <Kpi label="À dégorger" value={fmt(sum(aDeg, (t) => t.nb))} sub={`dont ${fmt(sum(aDeg.filter((t) => stade(t) === pointe), (t) => t.nb))} sur pointes`} />
        <Kpi label="Liqueurs disponibles" value={fmt(liqDispo)} sub="liqueurs d’expédition" onClick={() => choisir('liqueurs')} va="Voir les liqueurs" />
      </div>
      <Sec title="Saisir" data-vg="degorgement-saisir" right={camp.figee ? <Chip tone="bad">Campagne figée : saisie impossible</Chip> : null}>
        <RepliTel titre="＋ Saisir une opération" className="repli-saisir" data-saisir-tel="">
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,260px),1fr))' }}>
          <div className="card p-3"><div className="lbl">Dégorgement</div><Btn kind="primary" disabled={camp.figee || !aDeg.length} onClick={() => degorger(null)}>＋ Nouveau dégorgement</Btn><p className="help">Sort les flacons de la cave et crée un lot fini tracé (dosage, liqueur, bouchage).</p></div>
          <div className="card p-3" data-liqueurs-lien=""><div className="lbl">Liqueur d’expédition</div><Btn onClick={() => choisir('liqueurs')}>Liqueurs d’expédition →</Btn><p className="help">{liqDispo ? `${liqDispo} liqueur(s) disponible(s) : elles se préparent et se suivent dans « Liqueurs d’expédition ».` : 'Aucune liqueur disponible : préparez-la dans « Liqueurs d’expédition ».'}</p></div>
          <AutresOpsModule mod="degorgement" sauf={['degorgement']} onForm={setForm} />
        </div>
        <p className="help mt-2">Parcours de chaque lot fini : vins de base (Vinification) → tirage → cave → dégorgement ; la fiche du lot fini retrace toutes les étapes.</p>
        </RepliTel>
      </Sec>
      <Sec title="Lots à dégorger" data-vg="degorgement-lots" right={<ImprimerListe nom="degorgement" titre="Dégorgement" sub={`${fmt(sum(aDeg, (t) => t.nb))} flacons à dégorger · ${finis.length} lot(s) fini(s)`} sections={() => [
        { titre: 'Lots à dégorger', head: ['Lot de tirage', 'Revendication', 'Stade', 'Âge', 'En stock'], rows: aDeg.map((t) => [lotCode(db, R, t.lotId), qLabel((R.lots[t.lotId] || {}).qualif), stadeLabel(db, stade(t)), ageTxt(moisDepuis(t.date)), fmt(t.nb)]) },
        { titre: 'Lots finis (dégorgements)', head: ['Lot fini', 'Désignation', 'Date', 'Issu du lot', 'Flacons', 'Dosage', 'Revendication', 'Liqueur d’expédition'], rows: finis.map((f) => [f.code, f.designation || '', fmtDate(f.date), lotCode(db, R, f.sourceLotId), fmt(f.nb), f.dosageGL != null ? `${fmt(f.dosageGL, 1)} g/L` : '—', qLabel(f.qualif), (f.prepIds || []).map((id) => prepOf(R, id).code).filter(Boolean).join(', ') || '—']) }]} />}><TblCartes rows={aDeg.map((t) => ({ ...t, id: t.lotId }))} empty="Aucun flacon en cave." cols={[
        { h: 'Lot de tirage', r: (t) => <LotLink id={t.lotId} /> }, { h: 'Revendication', r: (t) => <QChip id={(R.lots[t.lotId] || {}).qualif} /> }, { h: 'Stade', r: (t) => <StadeChip id={stade(t)} compact /> },
        { h: 'Âge', r: (t) => <span className="num whitespace-nowrap">{ageTxt(moisDepuis(t.date))}</span> }, { h: 'En stock', cls: 'r', r: (t) => <b className="num">{fmt(t.nb)}</b> },
        { h: '', r: (t) => <div className="flex flex-wrap gap-1"><Btn size="sm" disabled={camp.figee} onClick={() => degorger(t)}>Dégorger</Btn><SansDegorgementBtn t={t} onForm={setForm} /></div> }]} /></Sec>
      <Sec title="Lots finis (dégorgements)"><TblCartes rows={finis} id="lots-finis" dates={(f) => f.date} onRow={(f) => showFini(f.id)} empty="Aucun dégorgement enregistré." cols={[
        { h: 'Lot fini', r: (f) => <b>{f.code}</b> }, { h: 'Désignation', r: (f) => f.designation }, { h: 'Date', r: (f) => <span className="num">{fmtDate(f.date)}</span> }, { h: 'Issu du lot', r: (f) => <LotLink id={f.sourceLotId} /> }, { h: 'Vins de base', cls: 'hm', r: (f) => <VinsDeBase lotId={f.sourceLotId} /> },
        { h: 'Flacons', cls: 'r', r: (f) => <span className="num">{fmt(f.nb)}</span> }, { h: 'Dosage', cls: 'r', r: (f) => <span className="num">{f.dosageGL != null ? `${fmt(f.dosageGL, 1)} g/L` : '—'}</span> }, { h: 'Revendication', r: (f) => <QChip id={f.qualif} /> },
        { h: 'Liqueur d’expédition', r: (f) => (f.prepIds || []).map((id) => prepOf(R, id).code).filter(Boolean).join(', ') || '—' }, { h: 'Bouchon, muselet…', r: (f) => <span className="text-xs">{lignesText(db, (opOf(f.opId) || {}).lignes) || '—'}</span> }, { h: 'Opérateur(s)', r: (f) => <OperateursChips ids={(opOf(f.opId) || {}).operateurs} /> },
        { h: '', r: (f) => (opOf(f.opId) ? <div onClick={(e) => e.stopPropagation()}><OpBtns op={opOf(f.opId)} onEdit={edit} /></div> : null) }]} /></Sec>
      </>}
      {form ? <OpForm type={form.type} editId={form.editId} preset={form.preset} onClose={() => setForm(null)} /> : null}
    </div>
  );
}
TABS_REG.degorgement = TabDegorgement;
