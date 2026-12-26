/* ============ DRM — interface (0.32.0-alpha.1) : Registres › 📮 DRM ============
   Période (mois ou campagne), balance par produit (produits en colonnes, comme dans CIEL), saisie des bouteilles finies sorties du chai,
   contrôles, impression, CSV, fichier XML DTI+ pour CIEL et pour le CIVC, « ✓ Marquer comme déposée ». Réglages : identifiants, produits
   (exemples à vérifier), rattachement manuel des lots. */
const drmPeriodeLabel = (db, key) => {
  const p = drmPeriode(db, key); if (!p) return key; if (p.type === 'A') return `DRA ${p.campagne.nom}`;
  try { return new Date(`${p.ym}-15T12:00:00Z`).toLocaleDateString(LANGUE, { month: 'long', year: 'numeric', timeZone: 'UTC' }); } catch (e) { return p.ym; }
};
const drmHlTexte = (L) => fmt(L / 100, 2);
const drmBt = (L) => fmt(Math.round(L / DRM_BOUTEILLE_L));
// règle de rattachement lisible (chaque mot dans son nœud, pour la traduction)
function DrmRegle({ p }) {
  const { db } = useApp(); if (p.manuel) return <span>rattachement manuel seulement</span>;
  const liste = (L) => L.map((x, i) => <span key={x}>{i ? ', ' : ''}<span>{fracNom(db, x)}</span></span>);
  const parts = [p.nature ? <span key="n">{p.nature === 'tranquille' ? 'vins tranquilles' : p.nature === 'mute' ? 'vins mutés' : 'vins mousseux'}</span> : null, (p.fractions || []).length ? <span key="f"><span>fractions :</span> {liste(p.fractions)}</span> : null, (p.sansFractions || []).length ? <span key="s"><span>sauf</span> {liste(p.sansFractions)}</span> : null].filter(Boolean);
  return parts.length ? <>{parts.map((x, i) => <React.Fragment key={i}>{i ? ' · ' : null}{x}</React.Fragment>)}</> : <span>tous les lots</span>;
}
// message de contrôle : le libellé du produit est une donnée (jamais traduit), la suite est traduite
function DrmMsg({ c }) {
  const lg = useLangue(); if (!c.nom) return <span>{c.msg}</span>;
  return <span><b translate="no">{c.nom}</b>{lg === 'fr' ? ' : ' : ': '}{c.texte}</span>;
}
// 0.186.0-alpha.1 : contrôle avant envoi — points à vérifier avec le chemin vers la saisie, jamais bloquants
function DrmPoints({ calc, onPeriode, onReglages }) {
  const { db, openOp } = useApp(); const P = useMemo(() => drmControlePlus(db, calc), [db, calc]); const [vus, setVus] = useState(null);
  const ouvrir = (c, i) => { const l = c.lien; if (l.type === 'periode') onPeriode(l.cle); else if (l.type === 'reglages') onReglages(); else if (l.type === 'saisies') { const el = (l.cartons && document.querySelector('[data-drm-cartons]')) || document.querySelector('[data-drm-saisies]'); if (el) el.scrollIntoView({ block: 'center' }); } else setVus(vus === i ? null : i); };
  const LIB = { periode: 'Voir cette période', reglages: 'Ouvrir les réglages', saisies: 'Voir les saisies', ops: 'Voir les opérations' };
  if (!P.length) return <p className="help mb-3" data-drm-points="0">Contrôle avant envoi : aucun autre point à vérifier.</p>;
  return (<div className="mb-3"><Notice tone="warn" title="Contrôle avant envoi : points à vérifier"><p className="help mb-1">Ces points ne bloquent pas le dépôt : à vous de les vérifier.</p>
    <ul className="ml-4 list-disc space-y-1" data-drm-points={P.length}>{P.map((c, i) => <li key={i} data-drm-point={c.k}><DrmMsg c={c} />{c.lien ? <button type="button" className="linkish ml-1" onClick={() => ouvrir(c, i)} aria-expanded={c.lien.type === 'ops' ? vus === i : undefined} data-drm-point-ouvrir={c.k}>{c.lien.cartons ? 'Voir les cartons' : LIB[c.lien.type]}</button> : null}
      {vus === i && c.lien && c.lien.type === 'ops' ? <ul className="mt-1 space-y-1">{c.lien.ids.map((id) => (db.ops || []).find((o) => o && o.id === id)).filter(Boolean).map((o) => <li key={o.id}><button type="button" className="linkish text-left" onClick={() => openOp(o.type, null, o.id)} data-drm-point-op={o.id}><span className="num">{fmtDate(o.date)}</span>{' · '}<span translate="no">{opNom(o)}</span>{o.volL ? <span className="num">{` · ${fmt(num(o.volL) / 100, 2)} hL`}</span> : null}</button></li>)}</ul> : null}</li>)}</ul></Notice></div>);
}
// case de saisie (bouteilles) : enregistrée à la sortie du champ
function DrmCase({ valeur, onCommit, disabled, label }) {
  const [v, setV] = useState(valeur ? String(valeur) : ''); useEffect(() => { setV(valeur ? String(valeur) : ''); }, [valeur]);
  return <input className="inp num" style={{ width: 92 }} inputMode="numeric" value={v} disabled={disabled} aria-label={label} placeholder="0" onChange={(e) => setV(e.target.value.replace(/[^\d]/g, ''))} onBlur={() => { if (String(v || '') !== String(valeur || '')) onCommit(v); }} />;
}

// 0.204.0-alpha.1 (audit L5-01) : cartons expédiés pendant la période, régime à choisir pour chacun ; jamais ajoutés sans choix
function DrmCartons({ calc, lect }) {
  const { db, act, uid, confirm } = useApp(); const E = useMemo(() => drmCartonsEtat(db, calc.periode), [db, calc]); if (!E.lignes.length) return null; const nomP = (id) => { const x = calc.lignes.find((y) => y.produitId === id); return x && x.produit ? x.produit.libelle : ''; };
  const poser = async (ids, regime, enPlus) => {
    const essai = !enPlus && drmRegimeK(regime) ? drmCartonSet(clone(db), ids, regime, uid) : null;
    if (essai && !essai.ok && essai.double) {
      if (!(await confirm({ title: 'Des flacons sont déjà saisis à la main', body: <><p>{`${fmt(essai.nb)} bouteilles (équivalent 75 cl) sont déjà saisies à la main pour ce produit sur cette période.`}</p><p className="mt-2">Si ces cartons en font partie, annulez et choisissez « Déjà comptée dans mes saisies ». Sinon, ils s’ajoutent.</p></>, ok: 'Ce sont d’autres flacons : ajouter' }))) return;
      act((d) => drmCartonSet(d, ids, regime, uid, { enPlus: true }), 'Régime enregistré.'); return;
    }
    act((d) => drmCartonSet(d, ids, regime, uid, { enPlus }), regime ? 'Régime enregistré.' : 'Régime retiré.');
  };
  const reste = E.lignes.filter((x) => !x.regime && !x.deposee).map((x) => x.id);
  return (<Sec title="Flacons expédiés en cartons" className="mt-5"><div data-drm-cartons={E.lignes.length} data-drm-cartons-a-choisir={E.aChoisir}>
    <p className="help mb-2">Chaque expédition de cartons est proposée ici : choisissez son régime, elle entre alors dans la DRM. Les rubriques sont à vérifier avec votre service des douanes.</p>
    {E.aChoisir ? <div className="mb-2 flex flex-wrap items-center gap-2"><Chip tone="warn">{`${E.aChoisir} expédition(s) sans régime`}</Chip>{!lect && reste.length > 1 ? <><span className="text-sm">Toutes celles qui restent :</span>{DRM_REGIMES.slice(0, 2).map(([id, , ]) => <Btn key={id} size="sm" onClick={() => poser(reste, id)} data-drm-cartons-tout={id}>{id === 'acquittes' ? 'Droits acquittés' : 'Droits suspendus'}</Btn>)}</> : null}</div> : null}
    <Tbl perso={false} rows={E.lignes} cols={[{ h: 'Date', r: (x) => fmtDate(x.date) }, { h: 'Carton', r: (x) => <><b translate="no">{x.h.code || ''}</b><span className="block text-xs text-ink2" translate="no">{[x.e.destinataire, x.titre || x.e.ref].filter(Boolean).join(' · ')}</span></> }, { h: 'Produit', r: (x) => (nomP(x.produitId) ? <span translate="no">{nomP(x.produitId)}</span> : <span>Non rattaché</span>) },
      { h: 'Flacons', cls: 'r', r: (x) => <span className="num">{fmt(x.nb)}</span> }, { h: 'Volume (hL)', cls: 'r', r: (x) => <span className="num">{drmHlTexte(x.volL)}</span> },
      { h: 'Régime', r: (x) => <span className="block min-w-60" data-drm-carton={x.id} data-drm-carton-regime={x.regime}><SI value={x.regime} onChange={(v) => poser([x.id], v)} plain disabled={lect || x.deposee} options={[{ value: '', label: 'À choisir' }, ...DRM_REGIMES.map(([value, label]) => ({ value, label }))]} aria-label={`Régime de l’expédition ${x.h.code || ''} du ${fmtDate(x.date)}`} />{x.deposee && !x.regime ? <span className="help block">DRM déposée : rouvrez-la pour choisir.</span> : null}</span> }]} />
  </div></Sec>);
}
// ce que les volumes comptent (0.204.0-alpha.1 : flacons sur lattes, liqueurs, vendange en cuve)
const DrmMentions = ({ db, date, M: M0 }) => { const M = M0 || drmMentions(db, date); return M.length ? <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink2" data-drm-mentions={M.length}>{M.map((m) => <li key={m}>{m}</li>)}</ul> : null; };
// « dont… » : ce qui compose une rubrique
const DrmDont = ({ L, sens, k, td }) => { const C = uniq(L.flatMap((x) => (x.det || []).filter((d) => d.sens === sens && d.k === k).map((d) => d.code))); return C.map((c) => { const de = (x) => (x.det || []).find((d) => d.sens === sens && d.k === k && d.code === c); const lab = de(L.find(de)).label; return <tr key={c} className="text-ink2" data-drm-dont={c}><td className="pl-6" style={td && td.g}><span>dont</span> <span>{lab}</span></td>{L.map((x) => { const d = de(x); return <td key={x.produitId || 'nr'} className="r num" style={td && td.d}>{d ? drmHlTexte(d.L) : ''}</td>; })}</tr>; }); };
function DrmView() {
  const { db, act, toast, uid, confirm } = useApp(); const lect = useLectureSeule('registres'); const lectP = useLectureSeule('params');
  const reg = drmReglage(db); const [mode, setMode] = useState(reg.periodicite); const [cle, setCle] = useState(''); const [reglages, setReglages] = useState(false); const [imp, setImp] = useState(false);
  const periodes = useMemo(() => drmPeriodes(db, mode === 'annuelle' ? 'annuelle' : 'mensuelle'), [db, mode]);
  const defaut = mode === 'annuelle' ? (periodes.find((k) => drmFinPeriode(db, k) < todayISO()) || periodes[0]) : (periodes[1] || periodes[0]); // mois précédent, ou dernière campagne close
  const key = periodes.includes(cle) ? cle : defaut;
  const calc = useMemo(() => (key ? drmCalcul(db, key) : null), [db, key]);
  if (!calc) return <Empty>Aucune période à déclarer : enregistrez d’abord des opérations.</Empty>;
  const ctl = drmControles(db, calc); const bl = ctl.filter((c) => c.niveau === 'bloquant'); const al = ctl.filter((c) => c.niveau === 'alerte');
  const actifs = calc.lignes.filter((x) => x.actif); const depose = !!calc.declaration;
  const saisissables = calc.lignes.filter((x) => x.produit && (x.produit.nature === 'mousseux' || x.f0 > 0.005 || x.f1 > 0.005 || drmSaisieDe(db, key, x.produitId)));
  const telecharger = async (civc) => {
    const b = drmControles(db, calc, { civc }).filter((c) => c.niveau === 'bloquant'); if (b.length) { toast(b[0].nom ? 'À compléter avant le dépôt : voyez la liste en haut de la DRM.' : b[0].msg, 'bad'); return; }
    const r = await saveFile(docExpNomFichier('drm', drmNomFichier(calc, 'xml', civc)), drmXml(db, calc, { civc }), 'application/xml');
    if (r.ok) toast(civc ? 'Fichier DRM pour le CIVC enregistré : à déposer sur la plateforme du CIVC.' : 'Fichier DRM enregistré : à déposer dans CIEL (import d’un fichier DTI+).'); else if (!r.declined) toast(failMsg(r), 'bad');
  };
  const csv = async () => { const r = await saveFile(docExpNomFichier('drm', drmNomFichier(calc, 'csv')), toCSV(drmCsvLignes(db, calc).map((row) => row.map(csvNum))), 'text/csv;charset=utf-8'); if (r.ok) toast(`Export CSV : ${drmNomFichier(calc, 'csv')}`); else if (!r.declined) toast(failMsg(r), 'bad'); };
  const deposer = async () => {
    if (!(await confirm({ title: 'Marquer cette DRM comme déposée ?', body: 'Ses chiffres sont gardés tels quels : la DRM suivante doit repartir de ses stocks de fin, et une modification ultérieure d’une opération de la période sera signalée.', ok: 'Marquer comme déposée' }))) return;
    act((d) => drmDeposer(d, key, uid), 'DRM marquée comme déposée.');
  };
  const [motif, setMotif] = useState(null); // 0.203.0-alpha.1 (audit L5-07) : réouverture motivée, version déposée gardée
  const saisir = (pid, k, v) => act((d) => drmSaisieSet(d, key, pid, { [k]: v }));
  const lignesS = DRM_SORTIES.filter(([k]) => actifs.some((x) => x.S[k])); const lignesE = DRM_ENTREES.filter(([k]) => actifs.some((x) => x.E[k]));
  return (
    <div data-drm=""><DocExpBandeau id="drm" />
      <Notice tone="info" title="DRM : déclaration récapitulative des entrées et sorties de vins">
        <span>Calculée d’après vos opérations : stocks de début et de fin (vrac, bouteilles sur lattes, bouteilles finies), récolte, achats, transferts entre produits (tirage, assemblage), pertes et sorties. Les bouteilles finies sorties du chai se saisissent ici, à chaque DRM.</span>{' '}
        <span>Trois moyens : le fichier XML pour CIEL (douane), le même fichier avec vos codes CIVC, ou l’impression et le CSV pour reporter les chiffres. Pas de compte CRD.</span>
      </Notice>
      <div className="my-3 flex flex-wrap items-end gap-3">
        <Field label="Déclaration" className="w-56"><SI value={mode} onChange={(v) => { setMode(v); setCle(''); }} plain options={[{ value: 'mensuelle', label: 'DRM mensuelle' }, { value: 'annuelle', label: 'DRA annuelle (petits producteurs)' }]} aria-label="Périodicité" /></Field>
        <Field label="Période" className="w-56"><SI value={key} onChange={setCle} plain options={periodes.map((k) => ({ value: k, label: drmPeriodeLabel(db, k) }))} aria-label="Période de la DRM" /></Field>
        <span className="pb-2 text-sm text-ink2">{`du ${fmtDate(calc.periode.d1)} au ${fmtDate(calc.periode.d2)}`}</span>
        {depose ? <Chip tone="ok" data-drm-deposee="">{`déposée le ${fmtDate(calc.declaration.deposeeLe)}`}</Chip> : <Chip tone="warn">à déposer</Chip>}
        <span className="ml-auto flex flex-wrap gap-2"><Btn onClick={() => setReglages(true)} data-drm-reglages="">⚙ Réglages de la DRM</Btn></span>
      </div>
      {bl.length ? <div className="mb-3"><Notice tone="bad" title="À compléter avant le dépôt"><ul className="ml-4 list-disc">{bl.map((c, i) => <li key={i}><DrmMsg c={c} /></li>)}</ul></Notice></div> : null}
      {al.length ? <div className="mb-3"><Notice tone="warn" title="À vérifier"><ul className="ml-4 list-disc" data-drm-alertes="">{al.map((c, i) => <li key={i}><DrmMsg c={c} /></li>)}</ul></Notice></div> : null}
      <DrmPoints calc={calc} onPeriode={(k) => { if (periodes.includes(k)) setCle(k); }} onReglages={() => setReglages(true)} />
      <Sec title="Balance des stocks en droits suspendus (hL)">
        {!actifs.length ? <Empty>Aucun stock ni mouvement sur cette période.</Empty> : (
          <div className="tblwrap"><table className="tbl" data-drm-balance="">
            <thead><tr><th style={{ minWidth: 190 }}>Rubrique</th>{actifs.map((x) => <th key={x.produitId || 'nr'} className="r" style={{ minWidth: 120 }} data-drm-produit={x.produitId}>{x.produit ? <><span translate="no">{x.produit.libelle}</span><div className="text-xs font-normal normal-case text-ink2" translate="no">{drmCode(x.produit)}</div></> : <span>Non rattaché</span>}</th>)}</tr></thead>
            <tbody>
              <tr className="font-semibold" data-drm-ligne="s0"><td>Stock de début</td>{actifs.map((x) => <td key={x.produitId} className="r num">{drmHlTexte(x.s0)}</td>)}</tr>
              {lignesE.map(([k, label]) => <Fragment key={k}><tr data-drm-ligne={k}><td><span>+</span> <span>{label}</span></td>{actifs.map((x) => <td key={x.produitId} className="r num">{x.E[k] ? drmHlTexte(x.E[k]) : '—'}</td>)}</tr><DrmDont L={actifs} sens="E" k={k} /></Fragment>)}
              {lignesS.map(([k, label]) => <Fragment key={k}><tr data-drm-ligne={k}><td><span>−</span> <span>{label}</span></td>{actifs.map((x) => <td key={x.produitId} className="r num">{x.S[k] ? drmHlTexte(x.S[k]) : '—'}</td>)}</tr><DrmDont L={actifs} sens="S" k={k} /></Fragment>)}
              {actifs.some((x) => x.S.ventesFranceAnt) ? <tr data-drm-ligne="ventesFranceAnt"><td><span>−</span> <span>Ventes France sous CRD, année précédente</span></td>{actifs.map((x) => <td key={x.produitId} className="r num">{x.S.ventesFranceAnt ? drmHlTexte(x.S.ventesFranceAnt) : '—'}</td>)}</tr> : null}
              <DrmDont L={actifs} sens="S" k="ventesFranceAnt" />
              <tr className="font-semibold" data-drm-ligne="s1"><td>Stock de fin</td>{actifs.map((x) => <td key={x.produitId} className={cx('r num', x.negatif && 'text-bad')}>{drmHlTexte(x.s1)}</td>)}</tr>
              {actifs.some((x) => x.f1 > 0.005 || x.f0 > 0.005) ? <tr className="text-ink2"><td><span>dont bouteilles finies (équivalent 75 cl)</span></td>{actifs.map((x) => <td key={x.produitId} className="r num"><span translate="no">{x.f1 ? drmBt(x.f1) : '—'}</span></td>)}</tr> : null}
            </tbody></table></div>)}
        {actifs.length ? <DrmMentions db={db} date={calc.periode.d2} /> : null}
        {actifs.some((x) => x.obs.length) ? <div className="mt-2 text-sm"><b>Observations</b>{actifs.filter((x) => x.obs.length).map((x) => <div key={x.produitId}><span translate="no">{x.produit ? x.produit.libelle : ''}</span> : {x.obs.map((o, i) => <span key={i}>{i ? ' ; ' : ''}<span>{o}</span></span>)}</div>)}</div> : null}
      </Sec>
      <DrmCartons calc={calc} lect={lect} />
      <Sec title="Bouteilles finies sorties du chai (équivalent 75 cl)" className="mt-5">
        <p className="help mb-2">À saisir à chaque DRM, sauf les cartons dont le régime est choisi ci-dessus : ils sont déjà comptés. Les bouteilles dégorgées restent dans votre stock (droits suspendus) jusqu’à leur sortie : ventes en France sous capsules (CRD), expéditions export ou UE (DAE), dégustations. Un magnum compte pour 2.</p>
        {!saisissables.length ? <Empty>Aucun produit de vins mousseux : ajoutez-en un dans les réglages de la DRM.</Empty> : (
          <div className="tblwrap"><table className="tbl" data-drm-saisies="">
            <thead><tr><th style={{ minWidth: 200 }}>Produit</th><th className="r" style={{ whiteSpace: 'normal' }}>En stock au début</th>{DRM_SAISIES.map(([k, l]) => <th key={k} className="r" style={{ whiteSpace: 'normal' }}>{l}</th>)}{calc.periode.type === 'A' ? <th className="r" style={{ whiteSpace: 'normal' }}>Ventes France, année précédente</th> : null}<th>Observations</th></tr></thead>
            <tbody>{saisissables.map((x) => { const s = drmSaisieDe(db, key, x.produitId) || {}; const dis = lect || depose;
              return (<tr key={x.produitId} data-drm-saisie={x.produitId}><td><span translate="no">{x.produit.libelle}</span></td><td className="r num"><span translate="no">{drmBt(x.f0 || 0)}</span></td>
                {DRM_SAISIES.map(([k, l]) => <td key={k} className="r"><DrmCase valeur={s[k]} disabled={dis} label={`${l} — ${x.produit.libelle}`} onCommit={(v) => saisir(x.produitId, k, v)} /></td>)}
                {calc.periode.type === 'A' ? <td className="r"><DrmCase valeur={s.ventesFranceAnt} disabled={dis} label="Ventes France, année précédente" onCommit={(v) => saisir(x.produitId, 'ventesFranceAnt', v)} /></td> : null}
                <td><DrmObs valeur={s.obs || ''} disabled={dis} onCommit={(v) => saisir(x.produitId, 'obs', v)} /></td></tr>); })}</tbody></table></div>)}
      </Sec>
      <div className="mt-5 flex flex-wrap gap-2" data-drm-actions="">
        <Btn onClick={() => setImp(true)}>🖨 Imprimer…</Btn><Btn onClick={csv}>⬇ Exporter (CSV)</Btn>
        <Btn kind="primary" onClick={() => telecharger(false)} data-drm-xml="" title="Fichier DTI+ à importer dans CIEL (douane)">⬇ XML douane (CIEL)</Btn>
        <Btn onClick={() => telecharger(true)} data-drm-xml-civc="" title="Le même fichier, avec vos codes produits CIVC, pour la plateforme du CIVC">⬇ XML CIVC</Btn>
        <span className="ml-auto" />
        {lect ? null : depose ? <Btn kind="danger" onClick={() => setMotif('')} data-drm-rouvrir="">Rouvrir la déclaration…</Btn> : <Btn kind="primary" onClick={deposer} disabled={bl.length > 0} title={bl.length ? 'À compléter avant le dépôt' : 'Figer les chiffres de cette DRM'} data-drm-deposer="">✓ Marquer comme déposée</Btn>}
      </div>
      <p className="help mt-2">Le format du fichier suit la documentation de la douane (DTI+, entrepositaires agréés viticoles). Vérifiez les chiffres dans CIEL avant de valider la déclaration : vous restez responsable de son contenu.</p>
      <DrmVersions db={db} versions={drmVersions(db, key)} />
      {motif !== null ? <FormSheet title="Rouvrir cette DRM ?" sub="Elle redevient modifiable (saisies des bouteilles) ; ses chiffres seront recalculés. La version déposée est gardée." onClose={() => setMotif(null)} onSave={() => { const r = act((d) => drmRouvrir(d, key, motif, uid), 'DRM rouverte.'); if (r && r.ok) setMotif(null); }}>
        <Field label="Motif de la réouverture" champ="motif"><TA value={motif} onChange={setMotif} rows={2} aria-label="Motif de la réouverture" data-drm-motif="" /></Field>
      </FormSheet> : null}
      <PcDrmVue d1={calc.periode.d1} d2={calc.periode.d2} />
      {reglages ? <DrmReglagesSheet lect={lectP} onClose={() => setReglages(false)} /> : null}
      {imp ? <DrmImpression calc={calc} onClose={() => setImp(false)} /> : null}
    </div>
  );
}
// versions déposées puis rouvertes, telles qu'elles ont été déposées (0.203.0-alpha.1)
function DrmVersions({ db, versions }) {
  const [vue, setVue] = useState(null); if (!versions.length) return null;
  const nom = (k, sens) => ((sens === 'E' ? DRM_ENTREES : [...DRM_SORTIES, ['ventesFranceAnt', 'Ventes France sous CRD, année précédente']]).find((x) => x[0] === k) || [k, k])[1];
  return (<Sec title={`Versions déposées puis rouvertes (${versions.length})`} className="mt-3"><ul className="space-y-1 text-sm" data-drm-versions={versions.length}>{versions.map((v) => <li key={v.id} data-drm-version={v.id}>
    <span>{`Déposée le ${fmtDate(v.deposeeLe)}, rouverte le ${fmtDateHeure(v.rouvertLe)}`}</span>{v.rouvertPar ? <span translate="no">{` · ${utilisateurNom(db, v.rouvertPar)}`}</span> : null} — <span>Motif :</span> <span translate="no">{v.motif}</span>
    <Btn size="sm" kind="ghost" className="ml-2" onClick={() => setVue(v)} data-drm-version-voir="">Voir les chiffres déposés</Btn></li>)}</ul>
    {vue ? <Sheet title="Chiffres déposés" sub={drmPeriodeLabel(db, vue.periode)} onClose={() => setVue(null)} footer={<Btn kind="primary" onClick={() => setVue(null)}>Fermer</Btn>}><div data-drm-version-chiffres="">{(vue.produits || []).map((p) => <div key={p.produitId} className="card mb-2 p-3 text-sm"><b translate="no">{p.libelle}</b>
      <RTable head={['Rubrique', 'Volume (hL)']} rows={[['Stock de début', drmHlTexte(p.s0)], ...Object.keys(p.E || {}).map((k) => [<><span>+</span> <span>{nom(k, 'E')}</span></>, drmHlTexte(p.E[k])]), ...Object.keys(p.S || {}).map((k) => [<><span>−</span> <span>{nom(k, 'S')}</span></>, drmHlTexte(p.S[k])]), ['Stock de fin', drmHlTexte(p.s1)]]} /></div>)}</div></Sheet> : null}
  </Sec>);
}
function DrmObs({ valeur, onCommit, disabled }) {
  const [v, setV] = useState(valeur); useEffect(() => { setV(valeur); }, [valeur]);
  return <input className="inp" style={{ minWidth: 160 }} value={v} disabled={disabled} aria-label="Observations" placeholder="ex. casse au transport" maxLength={250} onChange={(e) => setV(e.target.value)} onBlur={() => { if (v !== valeur) onCommit(v); }} />;
}

/* ---------- impression ---------- */
function DrmImpression({ calc, onClose }) {
  const { db } = useApp(); const ref = useRef(null); const r = drmReglage(db); const actifs = calc.lignes.filter((x) => x.actif && x.produit);
  const out = useReportOutput(ref, docExpNomFichier('drm', drmNomFichier(calc, 'x').replace(/\.x$/, '')), { orientation: actifs.length > 3 ? 'paysage' : 'portrait', numeros: true });
  const th = { textAlign: 'right', fontSize: 11 }; const td = { textAlign: 'right', fontSize: 11 }; const tl = { fontSize: 11 }; const dt = { g: { fontSize: 10, paddingLeft: 16 }, d: { textAlign: 'right', fontSize: 10 } };
  const ligne = (k, label, f, gras) => <tr key={k} style={gras ? { fontWeight: 700 } : undefined}><td style={tl}>{label}</td>{actifs.map((x) => <td key={x.produitId} style={td}>{f(x)}</td>)}</tr>;
  const plus = (l) => <><span>+</span> <span>{l}</span></>; const moins = (l) => <><span>−</span> <span>{l}</span></>;
  const ctl = [...drmControles(db, calc), ...drmControlePlus(db, calc)]; // 0.186.0-alpha.1
  return (
    <Sheet wide title="Imprimer la DRM" sub={drmPeriodeLabel(db, calc.periode.key)} onClose={onClose} footer={<><Btn onClick={onClose} className="mr-auto">Fermer</Btn><BoutonsSortie out={out} /></>}>
      <div className="fiche-scroll"><div ref={ref} className="report" data-drm-impression=""><DocExpFiligrane id="drm" />
        <ReportHead title={calc.periode.type === 'A' ? `DRA — ${drmPeriodeLabel(db, calc.periode.key)}` : `DRM — ${drmPeriodeLabel(db, calc.periode.key)}`} sub={`N° d’accise ${r.accise || '—'} · CVI ${r.cvi || '—'} · CIVC ${r.civc || '—'}`} />
        <p style={{ fontSize: 11 }}><span>{`Période du ${fmtDate(calc.periode.d1)} au ${fmtDate(calc.periode.d2)}`}</span> · <span>Balance des stocks en droits suspendus, en hectolitres</span></p>
        <table><thead><tr><th style={{ textAlign: 'left', fontSize: 11 }}>Rubrique</th>{actifs.map((x) => <th key={x.produitId} style={th}><span translate="no">{x.produit.libelle}</span><br /><span translate="no" style={{ fontWeight: 400 }}>{drmCode(x.produit)}{x.produit.codeCivc ? ` · CIVC ${x.produit.codeCivc}` : ''}</span></th>)}</tr></thead>
          <tbody>
            {ligne('s0', <span>Stock de début</span>, (x) => drmHlTexte(x.s0), true)}
            {DRM_ENTREES.filter(([k]) => actifs.some((x) => x.E[k])).map(([k, label]) => ligne(k, plus(label), (x) => (x.E[k] ? drmHlTexte(x.E[k]) : '—'))).flatMap((l) => [l, <DrmDont key={`d${l.key}`} L={actifs} sens="E" k={l.key} td={dt} />])}
            {DRM_SORTIES.filter(([k]) => actifs.some((x) => x.S[k])).map(([k, label]) => ligne(k, moins(label), (x) => (x.S[k] ? drmHlTexte(x.S[k]) : '—'))).flatMap((l) => [l, <DrmDont key={`d${l.key}`} L={actifs} sens="S" k={l.key} td={dt} />])}
            {actifs.some((x) => x.S.ventesFranceAnt) ? ligne('ant', moins('Ventes France sous CRD, année précédente'), (x) => (x.S.ventesFranceAnt ? drmHlTexte(x.S.ventesFranceAnt) : '—')) : null}
            <DrmDont L={actifs} sens="S" k="ventesFranceAnt" td={dt} />
            {ligne('s1', <span>Stock de fin</span>, (x) => drmHlTexte(x.s1), true)}
          </tbody></table>
        <DrmMentions db={db} date={calc.periode.d2} />
        {actifs.some((x) => x.obs.length) ? <div style={{ fontSize: 11, marginTop: 8 }}><b>Observations</b>{actifs.filter((x) => x.obs.length).map((x) => <div key={x.produitId}><span translate="no">{x.produit.libelle}</span> : {x.obs.map((o, i) => <span key={i}>{i ? ' ; ' : ''}<span>{o}</span></span>)}</div>)}</div> : null}
        {ctl.length ? <div style={{ fontSize: 10, marginTop: 8 }}><b>Contrôles</b><ul>{ctl.map((c, i) => <li key={i}><DrmMsg c={c} /></li>)}</ul></div> : null}
        <p className="muted" style={{ fontSize: 10, marginTop: 10 }}>{calc.declaration ? <span>{`Déposée le ${fmtDate(calc.declaration.deposeeLe)}.`}</span> : <span>Non déposée.</span>} <span>Chiffres calculés par Œnotrack d’après les opérations enregistrées : à vérifier avant leur report dans CIEL.</span></p>
      </div></div>
    </Sheet>
  );
}

/* ---------- réglages : identifiants, produits, rattachement manuel des lots ---------- */
function DrmReglagesSheet({ lect, onClose }) {
  const { db, R, act, uid } = useApp(); const r = drmReglage(db); const P = drmProduitsDe(db); const ask = useRetirer(); const [form, setForm] = useState(null);
  const [ids, setIds] = useState({ accise: r.accise, cvi: r.cvi, civc: r.civc });
  const enr = (k) => { if (ids[k] !== r[k]) act((d) => drmReglageSet(d, { [k]: ids[k] }), 'Réglage de la DRM enregistré.'); };
  const dbAuto = { ...db, drmRattachements: [] }; const cacheAuto = {}; const lots = Object.values(R.lots).filter((l) => (R.lotVol[l.id] || 0) > 0.5 || (R.tir[l.id] && R.tir[l.id].nb > 0)).sort((a, b) => String(a.code).localeCompare(String(b.code), 'fr'));
  const manuel = (id) => ((db.drmRattachements || []).find((x) => x.id === id) || {}).produitId || '';
  const nomP = (id) => (P.find((p) => p.id === id) || {}).libelle || '';
  return (
    <Sheet wide title="Réglages de la DRM" sub="Identifiants, produits déclarés et rattachement des lots" onClose={onClose} footer={<Btn kind="primary" onClick={onClose}>Fermer</Btn>}>
      <div className="space-y-5" data-drm-reglages-feuille="">
        <Sec title="Identifiants">
          <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>
            <Field label="N° d’accise (entrepositaire agréé)" help="13 caractères, ex. FR012345E6789"><input className="inp" value={ids.accise} disabled={lect} onChange={(e) => setIds({ ...ids, accise: e.target.value.toUpperCase().replace(/\s/g, '') })} onBlur={() => enr('accise')} aria-label="N° d’accise" maxLength={13} /></Field>
            <Field label="N° CVI"><input className="inp" value={ids.cvi} disabled={lect} onChange={(e) => setIds({ ...ids, cvi: e.target.value })} onBlur={() => enr('cvi')} aria-label="N° CVI" /></Field>
            <Field label="N° CIVC (identifiant interprofessionnel)"><input className="inp" value={ids.civc} disabled={lect} onChange={(e) => setIds({ ...ids, civc: e.target.value })} onBlur={() => enr('civc')} aria-label="N° CIVC" /></Field>
            <Field label="Déclaration par défaut"><SI value={r.periodicite} disabled={lect} onChange={(v) => act((d) => drmReglageSet(d, { periodicite: v }), 'Réglage de la DRM enregistré.')} plain options={[{ value: 'mensuelle', label: 'DRM mensuelle' }, { value: 'annuelle', label: 'DRA annuelle (petits producteurs)' }]} aria-label="Déclaration par défaut" /></Field>
          </div>
        </Sec>
        <Sec title="Produits déclarés" right={lect ? null : <Btn kind="primary" onClick={() => setForm({})}>＋ Nouveau produit</Btn>}>
          <p className="help mb-2">Chaque produit reprend exactement le libellé personnalisé de votre compte CIEL et son code INAO (à défaut, le libellé fiscal). Les exemples sont à vérifier. Un lot va au premier produit dont la règle lui convient (la plus précise d’abord), sauf rattachement manuel ci-dessous.</p>
          <div data-drm-produits=""><Tbl rows={P} empty="Aucun produit." cols={[
            { h: 'Produit (libellé CIEL)', r: (p) => <b translate="no">{p.libelle}</b> }, { h: 'Code', r: (p) => <span translate="no">{drmCode(p) || '—'}</span> }, { h: 'Code CIVC', r: (p) => <span translate="no">{p.codeCivc || '—'}</span> },
            { h: 'Rattachement', r: (p) => <span className="text-sm"><DrmRegle p={p} /></span> }, { h: 'État', r: (p) => (p.aVerifier ? <Chip tone="warn">{p.exemple ? 'exemple à vérifier' : 'à vérifier'}</Chip> : <Chip tone="good">vérifié</Chip>) },
            { h: '', r: (p) => (lect ? null : <div className="flex flex-wrap gap-1" style={{ minWidth: 172 }}><Btn size="sm" aria-label="Monter" onClick={() => act((d) => drmProduitDeplacer(d, p.id, -1))}>▲</Btn><Btn size="sm" aria-label="Descendre" onClick={() => act((d) => drmProduitDeplacer(d, p.id, 1))}>▼</Btn>
              <Btn size="sm" onClick={() => setForm({ id: p.id })}>Modifier</Btn><Btn size="sm" kind="danger" onClick={() => ask('Retirer ce produit ?', (d) => drmProduitSupprimer(d, p.id), 'Produit retiré.', 'Ses lots iront au produit suivant qui leur convient.')}>Retirer</Btn></div>) },
          ]} /></div>
        </Sec>
        <Sec title="Rattachement des lots en stock">
          <p className="help mb-2">Automatique d’après les règles des produits ; choisissez un produit pour un lot particulier (Coteaux champenois, Rosé des Riceys…).</p>
          <div data-drm-lots=""><Tbl rows={lots} empty="Aucun lot en stock." cols={[
            { h: 'Lot', r: (l) => <b translate="no">{l.code}</b> }, { h: 'Désignation', r: (l) => <span className="text-sm" translate="no">{l.designation || ''}</span> },
            { h: 'Volume', cls: 'r', r: (l) => <span className="num" translate="no">{R.tir[l.id] && R.tir[l.id].nb > 0 ? `${fmt(R.tir[l.id].nb)} bt` : fmtL(R.lotVol[l.id] || 0)}</span> },
            { h: 'Produit (automatique)', r: (l) => { const a = drmProduitDuLot(dbAuto, P, [R], l.id, cacheAuto); return a ? <span translate="no">{nomP(a)}</span> : <Chip tone="warn">aucun</Chip>; } },
            { h: 'Rattachement', r: (l) => <SI value={manuel(l.id)} disabled={lect} plain onChange={(v) => act((d) => drmRattacher(d, l.id, v), v ? 'Lot rattaché.' : 'Rattachement automatique.')} aria-label={`Rattachement du lot ${l.code}`} options={[{ value: '', label: 'Automatique' }, ...P.map((p) => ({ value: p.id, label: p.libelle, donnee: true }))]} /> },
          ]} /></div>
        </Sec>
      </div>
      {form ? <DrmProduitForm id={form.id} onClose={() => setForm(null)} /> : null}
    </Sheet>
  );
}
function DrmProduitForm({ id, onClose }) {
  const { db, act, uid } = useApp(); const p0 = id ? drmProduitsDe(db).find((x) => x.id === id) : null;
  const [f, set] = useDraft(p0 ? { libelle: p0.libelle, codeInao: p0.codeInao || '', libelleFiscal: p0.libelleFiscal || '', codeCivc: p0.codeCivc || '', tav: p0.tav == null ? '' : String(p0.tav), nature: p0.nature || '', fractions: [...(p0.fractions || [])], sansFractions: [...(p0.sansFractions || [])], manuel: !!p0.manuel, verifie: !p0.aVerifier }
    : { libelle: '', codeInao: '', libelleFiscal: '', codeCivc: '', tav: '', nature: '', fractions: [], sansFractions: [], manuel: false, verifie: true });
  const tog = (k, v, on) => set(k, on ? uniq([...f[k], v]) : f[k].filter((x) => x !== v));
  const save = () => { const r = act((d) => drmProduitSave(d, { ...f, aVerifier: !f.verifie }, id, uid), id ? 'Produit modifié.' : 'Produit ajouté.'); if (r && r.ok !== false) onClose(); };
  const fr = fracList(db);
  return (
    <FormSheet title={id ? 'Modifier le produit' : 'Nouveau produit de la DRM'} onClose={onClose} onSave={save}>
      <Field label="Libellé personnalisé" help="Exactement comme dans votre compte CIEL : c’est l’identifiant du produit."><ComboLibre value={f.libelle} onChange={(v) => set('libelle', v.slice(0, 100))} autoFocus options={((db.lists || {}).appellations || []).map((x) => x.label)} aria-label="Libellé personnalisé" /></Field>
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))' }}>
        <Field label="Code INAO" help="6 à 8 caractères, celui du produit dans CIEL"><TI value={f.codeInao} onChange={(v) => set('codeInao', v.toUpperCase())} maxLength={8} /></Field>
        <Field label="Libellé fiscal (sans code INAO)"><SI value={f.libelleFiscal} onChange={(v) => set('libelleFiscal', v)} plain options={[{ value: '', label: '—' }, ...DRM_LIBELLES_FISCAUX.map(([k, l]) => ({ value: k, label: l }))]} /></Field>
        <Field label="Code CIVC" help="5 à 8 caractères"><TI value={f.codeCivc} onChange={(v) => set('codeCivc', v.toUpperCase())} maxLength={8} /></Field>
        <Field label="TAV (facultatif)"><NI value={f.tav} onChange={(v) => set('tav', v)} placeholder="ex. 12" /></Field>
      </div>
      <Group label="Rattachement automatique des lots">
        <Check checked={f.manuel} onChange={(v) => set('manuel', v)} label="Rattachement manuel seulement (aucun lot n’y va de lui-même)" />
        {f.manuel ? null : <>
          <Field label="Nature"><SI value={f.nature} onChange={(v) => set('nature', v)} plain options={[{ value: '', label: 'Toutes' }, ...DRM_NATURES.map(([k, l]) => ({ value: k, label: l }))]} /></Field>
          <div className="text-sm"><b>Seulement les fractions</b> <span className="text-ink2">(rien de coché : toutes)</span></div>
          <div className="flex flex-wrap gap-x-4 gap-y-1">{fr.map((x) => <Check key={x.id} checked={f.fractions.includes(x.id)} onChange={(v) => tog('fractions', x.id, v)} label={x.label} />)}</div>
          <div className="text-sm"><b>Sauf les fractions</b></div>
          <div className="flex flex-wrap gap-x-4 gap-y-1">{fr.map((x) => <Check key={x.id} checked={f.sansFractions.includes(x.id)} onChange={(v) => tog('sansFractions', x.id, v)} label={x.label} />)}</div>
        </>}
      </Group>
      <Check checked={!!f.verifie} onChange={(v) => set('verifie', v)} label="Vérifié (sinon : à vérifier)" />
    </FormSheet>
  );
}
