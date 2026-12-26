/* ============ PARAMÈTRES › 🍇 VIGNOBLE (0.33.0-alpha.1 « Région & types de vins » ; 0.50.0-alpha.1 : fusion avec « Crus & parcelles ») ============
   Une seule rubrique, appellations d'abord : 1. région (carte de France ou liste) → 2. appellations produites (référentiel officiel,
   dénominations rattachées, Vin de France) → 3. types de vins (déduits des appellations ou cochés) → 4. communes et crus → 5. parcelles →
   6. adaptations (onglets, opérations, fractions, spécificités champenoises : automatiques, ou forcées « toujours affiché / masqué »).
   Tout changement s'applique aussitôt (profilEnregistrer, profilForcer, vignobleAppellationAjouter… — 16oe) ; rien n'est supprimé, les
   réglages faits à la main restent. Identifiants gardés : setTab('params', 'profil') et setTab('params', 'crus') ouvrent cette rubrique
   (« crus » à l'étape des communes, nav.sub2 « parcelles » à celle des parcelles). Raccourcis retirés (0.50.0-alpha.1). */
const VIGNOBLE_ETAPES = [['region', '1. Région'], ['appellations', '2. Appellations'], ['types', '3. Types de vins'], ['crus', '4. Communes & crus'], ['parcelles', '5. Parcelles'], ['adaptations', '6. Adaptations']];
const VIGNOBLE_GENRES = { aop: 'AOP', igp: 'IGP', dgc: 'dénomination', vsig: 'Vin de France', main: 'saisie à la main' };
const vignobleGenre = (a) => (!a.ref ? 'main' : a.ref.genre === 'dgc' ? 'dgc' : a.ref.genre === 'vsig' ? 'vsig' : a.ref.eu === 'IGP' ? 'igp' : 'aop');
const typeLabel = (t) => (PROFIL_TYPES.find((x) => x[0] === t) || [t, t])[1];
const TYPES_COURTS = { blanc: 'blanc', rose: 'rosé', rouge: 'rouge', effervescent: 'effervescent', ancestrale: 'ancestrale', doux: 'doux' };

function ProfilViticoleView({ etape }) {
  const { db, nav } = useApp(); useLangue(); const pv = profilViticole(db);
  const depart = etape || (nav && nav.sub === 'crus' ? (nav.sub2 === 'parcelles' ? 'parcelles' : 'crus') : (nav && VIGNOBLE_ETAPES.some((x) => x[0] === nav.sub2) ? nav.sub2 : 'region'));
  const [e, setE] = useState(depart); useEffect(() => { setE(depart); }, [depart]);
  const nApp = ((db.lists && db.lists.appellations) || []).length; const champ = champenois(db);
  const items = VIGNOBLE_ETAPES.map(([id, l]) => ({ id, label: id === 'crus' ? (champ ? '4. Crus (villages)' : l) : id === 'appellations' ? `${l} · ${nApp}` : id === 'parcelles' ? `${l} · ${(db.parcelles || []).length}` : l }));
  return (
    <div className="space-y-4" data-profil="" data-vignoble="">
      <Aide id="vignoble" resume="Région, appellations, types de vins, communes et parcelles : Œnotrack s’adapte aussitôt.">
        <span>Choisissez votre région puis vos appellations : les types de vins en sont déduits, et Œnotrack affiche aussitôt les onglets, opérations et fractions qui vous concernent.</span>{' '}
        <span>Rien n’est supprimé : un élément masqué revient dès qu’il redevient utile, et chacun peut être forcé « toujours affiché » ou « toujours masqué » à l’étape des adaptations.</span>
      </Aide>
      <VignobleResume />
      <div className="no-print"><SubNav value={e} onChange={setE} items={items} /></div>
      <div data-vignoble-etape={e}>
        {e === 'region' ? <VignobleRegion onSuite={() => setE('appellations')} /> : e === 'appellations' ? <VignobleAppellationsEtape /> : e === 'types' ? <VignobleTypes />
          : e === 'crus' ? <CrusView /> : e === 'parcelles' ? <ParcellesView /> : <VignobleAdaptations />}
      </div>
      {pv.defini && !profilEstDirect(db) ? <p className="help" data-profil-ancien="">Profil appliqué avec la liste à cocher d’une version précédente : le prochain changement passe au réglage en direct.</p> : null}
    </div>
  );
}
// 0.58.0-alpha.2 : vignobles affichés — ceux du profil, sinon la région de la base (settings.region) tant que le profil n'est pas défini
const vignoblesAffiches = (pv) => (pv.defini ? pv.regions : [pv.region]).filter((g) => profilRegionDef(g));
// 0.184.0-alpha.1 : chaque type de vin dans son propre texte (un libellé contient des virgules : la liste entière n'était pas traduite)
const TypesTexte = ({ L }) => (<>{L.map((t, i) => <React.Fragment key={t}>{i ? ' ; ' : ''}<span>{typeLabel(t)}</span></React.Fragment>)}</>);
const vignoblesNoms = (pv) => vignoblesAffiches(pv).map((g) => profilRegionDef(g).nom).join(', ');
function VignobleDefautNote({ pv }) { return pv.defini ? null : <>{' '}<Chip tone="warn" title="Région de la base, pas encore confirmée dans le Vignoble" data-vignoble-defaut="">par défaut, à confirmer</Chip></>; }
function VignobleResume() {
  const { db } = useApp(); const pv = profilViticole(db);
  return (<p className="text-sm text-ink2" data-profil-actuel=""><span>Profil actuel :</span> <b translate="no">{vignoblesNoms(pv)}</b><VignobleDefautNote pv={pv} />{' · '}<TypesTexte L={pv.types} />{pv.typesAuto ? <>{' '}<Chip tone="info">déduits des appellations</Chip></> : null}{pv.le ? <span>{` · ${fmtDate(pv.le)}`}</span> : null}</p>);
}

/* ---------- 1. Région : carte de France schématique (sans réseau) + liste ---------- */
// position des bassins (longitude, latitude) sur la carte ; contour simplifié de la France métropolitaine et de la Corse
// 0.58.0-alpha.2 : étiquettes placées à côté du point quand elles se chevauchaient (CARTE_ETIQUETTES : décalage x, y, ancrage) ; zone de clic de 44 px
const CARTE_REGIONS = { champagne: [4.0, 49.05], alsace: [7.35, 48.25], bourgogne: [4.75, 47.1], beaujolais: [4.6, 46.1], jura_savoie: [6.0, 46.35], rhone: [4.85, 44.6], provence: [6.15, 43.5], languedoc: [3.1, 43.35], sud_ouest: [0.9, 44.0], bordeaux: [-0.55, 44.85], charentes: [-0.3, 45.75], loire: [0.4, 47.35], normandie: [-0.4, 49.05], corse: [9.1, 42.15] };
const CARTE_FRANCE = [[2.54, 51.09], [3.1, 50.78], [4.0, 50.35], [4.85, 50.15], [5.0, 49.8], [5.8, 49.55], [6.4, 49.45], [7.0, 49.15], [8.2, 48.97], [7.8, 48.55], [7.55, 47.6], [7.0, 47.5], [6.95, 47.25], [6.1, 46.6], [6.1, 46.2], [6.8, 46.4], [6.85, 45.85], [7.1, 45.25], [6.65, 45.0], [7.0, 44.2], [7.5, 43.78], [7.0, 43.55], [6.65, 43.25], [5.93, 43.1], [5.37, 43.3], [4.6, 43.4], [3.9, 43.5], [3.1, 43.1], [3.05, 42.6], [3.17, 42.43], [2.5, 42.35], [1.75, 42.5], [0.7, 42.8], [-0.3, 42.85], [-1.4, 43.1], [-1.78, 43.37], [-1.55, 43.5], [-1.25, 44.2], [-1.25, 44.65], [-1.1, 45.55], [-1.2, 46.15], [-1.8, 46.5], [-2.2, 47.1], [-2.5, 47.3], [-3.1, 47.5], [-3.4, 47.7], [-4.4, 47.8], [-4.7, 48.05], [-4.75, 48.35], [-4.6, 48.6], [-3.9, 48.7], [-3.0, 48.85], [-2.0, 48.65], [-1.55, 48.65], [-1.6, 49.2], [-1.9, 49.7], [-1.25, 49.7], [-1.1, 49.35], [-0.3, 49.3], [0.1, 49.5], [1.0, 49.9], [1.6, 50.2], [1.6, 50.7], [1.85, 50.95]];
const CARTE_CORSE = [[9.4, 43.0], [9.55, 42.6], [9.55, 42.1], [9.25, 41.4], [8.85, 41.55], [8.6, 42.0], [8.6, 42.4], [9.0, 42.75], [9.3, 42.7]];
const CARTE_ETIQUETTES = { bourgogne: [-14, 4, 'end'], beaujolais: [-14, 4, 'end'], jura_savoie: [14, 4, 'start'], languedoc: [0, 24, 'middle'], sud_ouest: [-6, 24, 'middle'], provence: [13, 4, 'start'], rhone: [14, 4, 'start'], alsace: [-2, -13, 'end'] };
const carteXY = ([lon, lat]) => [Math.round(((lon + 5.2) * 0.69 * 40) * 10) / 10, Math.round(((51.4 - lat) * 40) * 10) / 10];
const cartePoly = (L) => L.map((p) => carteXY(p).join(',')).join(' ');
function CarteVignobles({ value, onChoisir, disabled }) {
  const choisir = (id) => { if (!disabled) onChoisir(id); }; const V = Array.isArray(value) ? value : [value]; // 0.57.0-alpha.1 : plusieurs vignobles
  return (
    <svg viewBox="0 0 440 420" className="w-full" style={{ maxWidth: 460 }} role="group" aria-label="Carte des régions viticoles de France" data-carte-vignobles="">
      <polygon points={cartePoly(CARTE_FRANCE)} fill="var(--surface2)" stroke="var(--line)" strokeWidth="1.5" />
      <polygon points={cartePoly(CARTE_CORSE)} fill="var(--surface2)" stroke="var(--line)" strokeWidth="1.5" />
      {Object.entries(CARTE_REGIONS).map(([id, pos]) => { const R = profilRegionDef(id); if (!R) return null; const [x, y] = carteXY(pos); const on = V.includes(id); return (
        <g key={id} role="button" tabIndex={disabled ? -1 : 0} aria-pressed={on} aria-label={R.nom} data-carte-region={id} style={{ cursor: disabled ? 'default' : 'pointer' }}
          onClick={() => choisir(id)} onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); choisir(id); } }}>
          <circle cx={x} cy={y} r={22} fill="transparent" data-carte-cible="" />
          <circle cx={x} cy={y} r={on ? 11 : 8} fill={on ? 'var(--gold)' : 'var(--surface)'} stroke={on ? 'var(--ink)' : 'var(--ink2)'} strokeWidth={on ? 2.5 : 1.5} />
          <text x={x + (CARTE_ETIQUETTES[id] || [0])[0]} y={y + (CARTE_ETIQUETTES[id] || [0, -13])[1]} textAnchor={(CARTE_ETIQUETTES[id] || [0, 0, 'middle'])[2]} fontSize="12" fontWeight={on ? 700 : 500} fill="var(--ink)" style={{ paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 3 }} translate="no">{R.nom}</text>
        </g>); })}
    </svg>
  );
}
/* 0.57.0-alpha.1 : plusieurs vignobles, tous égaux (settings.profilViticole.regions) — la carte et les cases ajoutent ou retirent un
   vignoble ; la liste « Un seul vignoble » remplace le tout. Profil encore indéfini : le premier choix remplace la région par défaut. */
function VignobleRegion({ onSuite }) {
  const { db, act, uid, confirm, toast } = useApp(); const lect = useLectureSeule('params'); const pv = profilViticole(db); const RR = vignoblesAffiches(pv); // 0.58.0-alpha.2 : région de la base montrée tant que le profil n'est pas défini
  const enregistrer = (L, msg) => { const r = act((d) => profilEnregistrer(d, { regions: L, ...(profilViticole(d).defini ? {} : { types: uniq(L.flatMap((g) => profilRegionDef(g).types)) }) }, uid), msg);
    if (r && r.ok && r.retirees && r.retirees.length) toast(`${r.retirees.length} appellation(s) du vignoble quitté retirée(s) de votre liste (inutilisées).`); return r; };
  const remplacer = async (id) => {
    if (pv.defini && RR.length === 1 && RR[0] === id) return; const R = profilRegionDef(id); if (!R) return; // profil non défini : choisir la région par défaut la confirme
    if (pv.defini && !(await confirm({ title: `Passer en ${R.nom} ?`, body: 'Œnotrack ne gardera que ce vignoble : onglets, opérations, fractions, pressoir et échelle de classement sont adaptés aussitôt. Vos réglages faits à la main sont gardés, rien n’est supprimé.', ok: 'Changer de région' }))) return;
    const r = enregistrer([id], `Région : ${R.nom}.`); if (r && r.ok) onSuite();
  };
  const basculer = async (id) => {
    const R = profilRegionDef(id); if (!R) return; if (!pv.defini) { remplacer(id); return; }
    if (RR.includes(id)) { if (RR.length === 1) return; if (!(await confirm({ title: `Retirer le vignoble ${R.nom} ?`, body: 'Ses appellations restent dans votre liste (retirez-les à l’étape suivante si besoin) ; les onglets et opérations qui ne servent plus qu’à ce vignoble sont masqués. Rien n’est supprimé.', ok: 'Retirer' }))) return; enregistrer(RR.filter((x) => x !== id), `Vignoble retiré : ${R.nom}.`); return; }
    enregistrer([...RR, id], `Vignoble ajouté : ${R.nom}.`);
  };
  const groupes = [['France', 'France'], ['Étranger', 'Étranger'], ['Autre', 'Autre']];
  return (
    <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))' }}>
      <div className="card p-3"><CarteVignobles value={RR} onChoisir={basculer} disabled={lect} /><p className="help mt-1">Carte schématique : cliquez sur chaque bassin où vous produisez (un second clic le retire).</p></div>
      <div className="space-y-3">
        <div data-vignoble-regions=""><div className="lbl">{`Vos vignobles (${RR.length})`}</div>
          {RR.length ? <ul className="mt-1 space-y-1">{RR.map((g) => { const R = profilRegionDef(g); return (<li key={g} className="flex flex-wrap items-center gap-2 text-sm" data-vignoble-regions-item={g}><b translate="no">{R.nom}</b><VignobleDefautNote pv={pv} />
            {R.enrichMax > 0 ? <span className="text-xs text-ink2">{`enrichissement maximal +${fmt(R.enrichMax, 1)} % vol`}</span> : null}
            <span className="ml-auto" />{!lect && RR.length > 1 ? <Btn size="sm" kind="ghost" onClick={() => basculer(g)} data-vignoble-region-retirer={g}>Retirer</Btn> : null}</li>); })}</ul> : <p className="help">Aucun vignoble choisi : cliquez sur la carte.</p>}
          {RR.length > 1 ? <p className="help mt-1" data-vignoble-multi="">Plusieurs vignobles : le profil de pressurage d’un marc et l’enrichissement maximal d’un lot suivent l’origine de la vendange (appellation de la pesée ou de la parcelle) ; les appellations, cépages et communes de chaque vignoble sont proposés.</p> : null}
        </div>
        {!lect ? <Field label="Ajouter un vignoble">
          <ListeSelect className="inp" value="" onChange={(ev) => { if (ev.target.value) basculer(ev.target.value); }} aria-label="Ajouter un vignoble" data-vignoble-region-ajouter="">
            <option value="">Choisir…</option>{groupes.map(([g, l]) => <optgroup key={g} label={traduire(l)}>{PROFIL_REGIONS.filter((r) => r.pays === g && !RR.includes(r.id) && r.id !== 'autre').map((r) => <option key={r.id} value={r.id}>{r.nom}</option>)}</optgroup>)}
          </ListeSelect></Field> : null}
        <Field label="Un seul vignoble" help="Remplace la liste par ce seul vignoble.">
          <ListeSelect className="inp" value={RR.length === 1 ? RR[0] : RR.length ? '' : pv.region} disabled={lect} onChange={(ev) => { if (ev.target.value) remplacer(ev.target.value); }} aria-label="Région viticole" data-vignoble-region="">
            {RR.length > 1 ? <option value="">—</option> : null}{groupes.map(([g, l]) => <optgroup key={g} label={traduire(l)}>{PROFIL_REGIONS.filter((r) => r.pays === g).map((r) => <option key={r.id} value={r.id}>{r.nom}</option>)}</optgroup>)}
          </ListeSelect>
        </Field>
        <p className="help">Enrichissement maximal de la zone viticole : règlement (UE) 1308/2013, annexe VIII ; relevable de 0,5 % vol les années exceptionnelles, éventuellement restreint par le cahier des charges.</p>
        <Btn onClick={onSuite} data-vignoble-suite="">Choisir les appellations ›</Btn>
      </div>
    </div>
  );
}

// une appellation du référentiel (case à cocher : ajout à la liste de l'exploitation)
function VignobleRefLigne({ a, sous, deja, lect, onAjouter }) {
  return (
    <li className={cx('vignoble-ref text-sm', sous && 'pl-6')} data-vignoble-ref={a.id}>
      <input type="checkbox" checked={deja} disabled={lect || deja} onChange={() => onAjouter(a.id)} aria-label={a.nom} id={`vref-${a.id}`} />
      <span className="vignoble-ref-c"><label htmlFor={`vref-${a.id}`} translate="no"><b>{a.nom}</b></label>{' '}
      <Chip>{a.genre === 'dgc' ? 'dénomination' : a.genre === 'vsig' ? 'Vin de France' : a.eu}</Chip>
      <span className="text-xs text-ink2">{a.libre ? 'tous types' : appTypes(a).map((t) => TYPES_COURTS[t]).join(' · ')}</span>
      {a.alias && a.alias.length && a.genre !== 'dgc' ? <span className="text-xs text-ink2" translate="no">{`(${a.alias.join(', ')})`}</span> : null}
      {!a.verifie ? <Chip tone="warn" title="Ajout écrit à la main : à vérifier dans le cahier des charges.">à vérifier</Chip> : null}</span>
    </li>);
}
/* ---------- 2. Appellations produites ---------- */
function VignobleAppellationsEtape() {
  const { db, act, uid } = useApp(); const lect = useLectureSeule('params'); const pv = profilViticole(db);
  const [q, setQ] = useState(''); const [tout, setTout] = useState(false); const [cdcOuv, setCdcOuv] = useState(null);
  const mes = useMemo(() => vignobleAppellations(db), [db]); const pris = new Set(mes.filter((a) => a.ref).map((a) => a.ref.id)); const prisNom = new Set(mes.map((a) => norm(a.label)));
  const aRelier = useMemo(() => vignobleAReliers(db), [db]);
  const ajouter = (id) => act((d) => vignobleAppellationAjouter(d, id, uid), 'Appellation ajoutée.');
  const suppr = useSupprimer(); // 0.93.0-alpha.1 (audit E-M1) : confirmation — les types de vins, onglets et opérations proposés en dépendent
  const retirer = (id) => { const a = mes.find((x) => x.id === id); return suppr(`Retirer « ${a ? a.label : ''} » de vos appellations ?`, (d) => vignobleAppellationRetirer(d, id, uid), 'Appellation retirée de la liste.', { ok: 'Retirer', corps: 'Les types de vins, les onglets et les opérations proposés suivent la liste des appellations : ils peuvent changer.' }); };
  // 0.57.0-alpha.1 : une liste par vignoble de l'exploitation
  const RR = pv.regions; const cleR = RR.join();
  const parRegion = useMemo(() => RR.map((g) => { const L = appRefRegion(g).filter(appEnVigueur); const tete = L.filter((a) => !a.parentId).sort((a, b) => (a.eu === b.eu ? a.nom.localeCompare(b.nom, 'fr') : a.eu === 'AOP' ? -1 : 1));
    return { g, region: tete.map((a) => ({ a, dgc: L.filter((x) => x.parentId === a.id).sort((x, y) => x.nom.localeCompare(y.nom, 'fr')) })) }; }), [cleR]);
  const nq = appCle(q); const filtre = (a) => !nq || appCleCorrespond(a.nom, nq) || (a.alias || []).some((x) => appCleCorrespond(x, nq)); // 0.58.0-alpha.2 : « St-Émilion », « Côte-Rôtie »
  const autres = useMemo(() => (q.trim() ? appChercher(q, { region: RR[0], limite: 20 }).filter((a) => !RR.includes(a.region)) : []), [q, cleR]);
  const dejaDe = (a) => pris.has(a.id) || prisNom.has(norm(a.nom));
  const vdf = appVinDeFrance(); const france = RR.some((g) => (profilRegionDef(g) || {}).pays === 'France');
  return (
    <div className="space-y-4">
      <Sec title={`Vos appellations (${mes.length})`}>
        {!mes.length ? <Empty>Aucune appellation : cochez celles que vous produisez ci-dessous.</Empty> : (
          <ul className="space-y-1" data-vignoble-mes="">{mes.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-2 text-sm" data-vignoble-app={a.id}>
              <b translate="no">{a.label}</b><Chip tone={a.genre === 'main' ? 'warn' : 'info'}>{VIGNOBLE_GENRES[vignobleGenre(a)]}</Chip>
              {a.types.length ? <span className="text-xs text-ink2">{a.types.map((t) => TYPES_COURTS[t]).join(' · ')}</span> : null}
              {a.usage ? <span className="text-xs text-ink2">{`${a.usage} parcelle(s)`}</span> : null}
              <span className="ml-auto" />{a.ref && cdcDe(a.ref.id) ? <Btn size="sm" onClick={() => setCdcOuv({ refId: a.ref.id, appId: a.id })} data-vignoble-cdc={a.id}>📜 Cahier des charges</Btn> : null}{lect ? null : <Btn size="sm" kind="ghost" disabled={a.usage > 0} title={a.usage ? 'Rattachée à des parcelles : retirez-la d’abord des parcelles.' : undefined} onClick={() => retirer(a.id)} data-vignoble-retirer={a.id}>Retirer</Btn>}
            </li>))}</ul>)}
        {aRelier && !lect ? <div className="mt-2 flex flex-wrap items-center gap-2 text-sm"><span>{`${aRelier} appellation(s) saisie(s) à la main portent le nom d’une appellation du référentiel.`}</span><Btn size="sm" onClick={() => act((d) => vignobleAppellationsRelier(d, uid), 'Appellations reliées au référentiel.')} data-vignoble-relier="">Relier au référentiel</Btn></div> : null}
      </Sec>
      {RR.includes('champagne') ? <div className="card grid gap-1 p-3" data-champagne-rose="">{/* 0.63.0-alpha.1 */}
        <Check checked={!!(db.settings.profilViticole || {}).champagneRose} disabled={lect} onChange={(v) => act((d) => champagneRoseSet(d, v, uid), v ? 'Champagne rosé : vinification en rouge proposée.' : 'Option Champagne rosé retirée.')} label="Champagne rosé (rosé d’assemblage et rosé de saignée)" />
        <p className="help">Propose les opérations de vinification en rouge et du rosé (macération, saignée, pigeage, remontage, délestage, écoulage, pressurage des marcs…) et le sous-onglet Pressoir › « Encuvage & écoulage », sans ajouter les Coteaux champenois.</p></div> : null}
      {lect ? null : <VignobleAppSaisie />}
      {mes.length ? <Sec title="Échelle des crus et hiérarchie de chaque appellation"><VignobleEchelleCrus /><AppEchellesSec /></Sec> : null}
      <input className="inp" value={q} onChange={(ev) => setQ(ev.target.value)} placeholder="Rechercher (nom, ancien nom, dénomination)…" aria-label="Rechercher une appellation" data-vignoble-recherche="" />
      {france && vdf ? <ul><VignobleRefLigne a={vdf} deja={dejaDe(vdf)} lect={lect} onAjouter={ajouter} /></ul> : null}
      {parRegion.map(({ g, region }) => (<Sec key={g} title={`Appellations de la région ${(profilRegionDef(g) || {}).nom || ''}`}>
        {!region.length ? <Empty>Aucune appellation de cette région dans le référentiel : recherchez-la ci-dessus ou saisissez-la à la main (« Appellation absente du référentiel »).</Empty> : (
          <ul className="space-y-1" data-vignoble-region-liste={g}>{region.filter(({ a, dgc }) => filtre(a) || dgc.some(filtre)).slice(0, tout || nq ? 9999 : 40).map(({ a, dgc }) => (
            <Fragment key={a.id}><VignobleRefLigne a={a} deja={dejaDe(a)} lect={lect} onAjouter={ajouter} />{dgc.filter((x) => !nq || filtre(x) || filtre(a)).map((x) => <VignobleRefLigne key={x.id} a={x} sous deja={dejaDe(x)} lect={lect} onAjouter={ajouter} />)}</Fragment>))}</ul>)}
        {!nq && region.length > 40 && !tout ? <Btn size="sm" className="mt-2" onClick={() => setTout(true)} data-vignoble-tout="">{`Voir les ${region.length} appellations`}</Btn> : null}
      </Sec>))}
      {autres.length ? <Sec title="Autres régions"><ul className="space-y-1">{autres.map((a) => <VignobleRefLigne key={a.id} a={a} deja={dejaDe(a)} lect={lect} onAjouter={ajouter} />)}</ul></Sec> : null}
      <p className="help">Référentiel officiel (INAO, registre de l’UE) complété des dénominations, mentions, couleurs et contenu technique lus dans les cahiers des charges en vigueur.</p>
      {cdcOuv ? <CdcSheet refId={cdcOuv.refId} appId={cdcOuv.appId} onClose={() => setCdcOuv(null)} /> : null}
    </div>
  );
}

// 0.57.0-alpha.1 : échelle des crus de l'exploitation (composition, plafonds, déclarations) adaptée aux appellations retenues (profilEchelleVoulue)
// 0.58.0-alpha.1 : appellation absente du référentiel saisie ici (la liste n'est plus dans Paramètres › Listes)
function VignobleAppSaisie() {
  const { act, uid } = useApp(); const [nom, setNom] = useState('');
  const ok = () => { const r = act((d) => vignobleAppellationSaisir(d, nom, uid), 'Appellation ajoutée.'); if (r && r.ok) setNom(''); };
  return (<div className="flex flex-wrap items-end gap-2" data-vignoble-saisie=""><Field label="Appellation absente du référentiel (dénomination non relevée…)"><TI value={nom} onChange={setNom} onKeyDown={(e) => { if (e.key === 'Enter') ok(); }} placeholder="ex. nom exact de l’appellation" aria-label="Appellation absente du référentiel" /></Field><Btn disabled={!nom.trim()} onClick={ok}>＋ Ajouter</Btn></div>);
}
function VignobleEchelleCrus() {
  const { db } = useApp(); const pv = profilViticole(db); const cur = (db.settings || {}).echellePreset || 'champagne'; const voulue = profilEchelleVoulue(db, pv.regions);
  const nom = (id) => (ECHELLE_PRESETS.find((x) => x.id === id) || {}).nom || id; const P = ECHELLE_PRESETS.find((x) => x.id === cur);
  return (<div className="text-sm" data-vignoble-echelle-crus={cur}><span>Échelle des crus :</span> <b translate="no">{nom(cur)}</b>{P ? <span className="text-xs text-ink2">{` (${P.items.map((i) => i.label).join(' < ')})`}</span> : null}
    {voulue && voulue !== cur ? <p className="help" data-vignoble-echelle-ecart="">{`Vos appellations proposent l’échelle « ${nom(voulue)} » : elle n’a pas été appliquée car des crus portent un niveau qui n’y existe pas (changez-les d’abord dans Communes & crus).`}</p> : <p className="help">Proposée d’après vos vignobles et vos appellations ; chaque appellation garde en plus sa propre hiérarchie ci-dessous.</p>}</div>);
}
/* ---------- 3. Types de vins ---------- */
function VignobleTypes() {
  const { db, act, uid } = useApp(); const lect = useLectureSeule('params'); const pv = profilViticole(db);
  const AT = useMemo(() => appTypesRegion(pv.regions), [pv.regions.join()]); const D = useMemo(() => profilTypesDeduits(db), [db]);
  const basculer = (t) => { const T = pv.types.includes(t) ? pv.types.filter((x) => x !== t) : [...pv.types, t]; act((d) => profilEnregistrer(d, { types: T, typesAuto: false }, uid), 'Types de vins enregistrés.'); };
  const auto = (on) => act((d) => profilEnregistrer(d, { typesAuto: on, types: pv.types }, uid), on ? 'Types déduits des appellations.' : 'Types cochés à la main.');
  return (
    <div className="space-y-3">
      <label className="flex flex-wrap items-center gap-2 text-sm"><input type="checkbox" checked={!!pv.typesAuto} disabled={lect || (!D.types.length && !pv.typesAuto)} onChange={(ev) => auto(ev.target.checked)} data-types-auto="" />
        <span><b>Déduire les types de vins de mes appellations</b></span>{!D.types.length ? <span className="text-xs text-ink2">(aucune appellation du référentiel dans votre liste)</span> : null}</label>
      <div className="space-y-2" data-profil-types="">{PROFIL_TYPES.map(([t, l]) => { const hors = !AT.libre && !AT.possibles.includes(t); const par = D.parType[t] || []; return (
        <div key={t} className="flex flex-wrap items-center gap-2 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={pv.types.includes(t)} disabled={lect || !!pv.typesAuto} onChange={() => basculer(t)} data-type={t} /><span>{l}</span></label>
          {par.length ? <span className="text-xs text-ink2" translate="no">{par.slice(0, 4).join(', ')}{par.length > 4 ? ` +${par.length - 4}` : ''}</span> : null}
          {hors ? <Chip tone={pv.types.includes(t) ? 'warn' : ''} title="Aucune appellation de la région n’autorise ce type de vin : vin sans indication géographique." data-hors-appellation={t}>hors appellation</Chip> : null}
        </div>); })}</div>
      <VignobleMaceration />{/* 0.204.0-alpha.1 (audit L6c-06) */}
      <p className="help" data-profil-appellations="">{AT.nb.total ? (AT.libre ? `${AT.nb.total} appellation(s) dans le référentiel ; elles ne restreignent pas le type de vin.` : `${AT.nb.total} appellation(s) dans le référentiel (AOP : ${AT.nb.aop}, IGP : ${AT.nb.igp}) : un type qu’aucune n’autorise est signalé « hors appellation » (vins sans IG), sans être interdit.`) : 'Aucune appellation de cette région dans le référentiel.'}</p>
    </div>
  );
}

/* ---------- 6. Adaptations : automatiques ou forcées ---------- */
const ADAPT_ETATS = { onglets: ['affiché', 'masqué'], operations: ['proposée', 'masquée'], fractions: ['au pressurage', 'hors pressurage'], champagne: ['activées', 'désactivées'] };
function VignobleAdaptations() {
  const { db, act, uid } = useApp(); const lect = useLectureSeule('params'); const C = useMemo(() => profilCibles(db), [db]);
  const forcer = (cle, v) => act((d) => profilForcer(d, cle, v, uid), v ? 'Exception enregistrée.' : 'Retour à l’automatique.');
  return (
    <div className="space-y-3" data-vignoble-adaptations="">
      <p className="help">Chaque élément suit votre région et vos types de vins. Forcez-le si vous voulez le garder affiché ou masqué quoi qu’il arrive.</p>
      {PROFIL_CIBLE_GROUPES.filter(([g]) => C.some((x) => x.groupe === g)).map(([g, titre]) => (
        <div key={g} className="card p-3" data-profil-groupe={g}><h4 className="mb-2 font-semibold">{titre}</h4>
          <ul className="space-y-2">{C.filter((x) => x.groupe === g).map((x) => { const et = ADAPT_ETATS[g] || ADAPT_ETATS.onglets; return (
            <li key={x.cle} className="flex flex-wrap items-center gap-2 text-sm" data-adaptation={x.cle}>
              <b>{x.label}</b><Chip tone={x.effectif ? 'ok' : ''}>{x.effectif ? et[0] : et[1]}</Chip>
              {x.force ? <Chip tone="warn">forcé</Chip> : x.main ? <Chip tone="info" title="Réglé à la main dans le catalogue : gardé tel quel.">réglé à la main</Chip> : x.pour.length ? <span className="text-xs text-ink2">{x.pour.map((p) => traduire(PROFIL_POUR[p] || p)).join(' · ')}</span> : null}
              <span className="ml-auto" />
              <ListeSelect className="inp" style={{ width: 'auto' }} value={x.force} disabled={lect} onChange={(ev) => forcer(x.cle, ev.target.value)} aria-label={`Réglage : ${x.label}`} data-adaptation-force={x.cle}>
                <option value="">Automatique</option><option value="affiche">Toujours affiché</option><option value="masque">Toujours masqué</option>
              </ListeSelect>
            </li>); })}</ul>
        </div>))}
    </div>
  );
}

/* 0.46.0-alpha.1 — résumé (identité de la société, réglages du pressoir) avec un lien vers le réglage Vignoble */
function ProfilResume() {
  const { db, setTab } = useApp(); const pv = profilViticole(db);
  return (<div className="flex flex-wrap items-center gap-3" data-profil-resume="">
    <div className="text-sm"><b translate="no">{vignoblesNoms(pv)}</b><VignobleDefautNote pv={pv} />{pv.types.length ? <span className="text-ink2"> · <TypesTexte L={pv.types} /></span> : null}
      <div className="help">{champenois(db) ? 'Spécificités champenoises actives (cahier des charges de l’AOC Champagne au pressoir, échelle des crus).' : 'Spécificités champenoises désactivées.'}</div></div>
    <Btn className="ml-auto" onClick={() => setTab('params', 'profil')} data-profil-regler="">🍇 Régler le vignoble</Btn>
  </div>);
}
