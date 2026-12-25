/* ============ DÉGUSTATION — ANALYSES PAR ESSAI (0.121.0-alpha.1, refonte, lot 3) ============
   Moteur : 16zl (cible d'un essai, estimation, mesure, écarts, côte à côte, lien analyses ↔ notes, rappel à la décision). Ici :
   - EssaiAnalyseForm : saisie à la main d'une analyse de l'essai (analyse faite à la cave) ;
   - EssaiAnalysesBloc : estimé / mesuré (simplifié : six valeurs et une phrase ; expert : tous les paramètres, répétitions, bulletins) ;
   - DegAnalysesSec : analyses des essais d'une séance (simplifié : une carte par essai ; expert : essais côte à côte et lien avec les notes) ;
   - EssaiDecisionRappel : rappel des analyses au moment de décider ; EssaiSeuilsCard : seuils d'écart de l'équipe (Dégustation › Réglages). */
const essaiFmt = (v, dec) => (v == null || !Number.isFinite(v) ? '—' : fmt(v, dec));
const essaiEcartFmt = (v, dec) => (v == null || !Number.isFinite(v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt(Math.abs(v), dec)}`);
const ESSAI_SOURCES = { parts: 'moyenne des lots', dose: 'dose visée', lot: 'analyse du lot' };

/* ---------- saisie à la main ---------- */
function EssaiAnalyseForm({ cible, analyseId, onClose }) {
  const { db, defaultDate } = useApp(); const actF = useActFiche(); const a = analyseId ? (db.analyses || []).find((x) => x && x.id === analyseId) : null;
  const [date, setDate] = useState(a ? a.date : defaultDate || todayISO()); const [notes, setNotes] = useState(a ? a.notes || '' : '');
  const [vals, setVals] = useState(() => Object.fromEntries(Object.keys((a && a.valeurs) || {}).map((k) => [k, String(a.valeurs[k]).replace('.', ',')])));
  const P = db.analysesParams || []; const ess = ESSAI_ESSENTIELS.map((k) => P.find((p) => p.id === k)).filter(Boolean); const autres = P.filter((p) => !ESSAI_ESSENTIELS.includes(p.id));
  const champ = (p) => (<Field key={p.id} label={`${p.nom}${p.unite ? ` (${p.unite})` : ''}`}><NI value={vals[p.id] || ''} onChange={(v) => setVals((o) => ({ ...o, [p.id]: v }))} aria-label={p.nom} data-essai-valeur={p.id} /></Field>);
  const enregistrer = () => { const r = actF((b) => analyseSave(b, { date, notes, valeurs: vals, ...cible }, analyseId || null), analyseId ? 'Analyse de l’essai modifiée.' : 'Analyse de l’essai enregistrée.'); if (r && r.ok) onClose(); };
  return (<Sheet title={analyseId ? 'Modifier l’analyse de l’essai' : 'Analyse de l’essai'} sub={<span translate="no">{essaiCibleTexte(db, cible)}</span>} onClose={onClose}
    footer={<><Btn onClick={onClose}>Annuler</Btn><Btn kind="primary" onClick={enregistrer} data-essai-enregistrer="">✓ Enregistrer</Btn></>}>
    <div data-essai-form="">
      <G n={2}><Field label="Date du prélèvement" champ="date"><DI value={date} onChange={setDate} /></Field></G>
      <h4 className="lbl mt-3 mb-1">Valeurs essentielles</h4>
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(180px,1fr))' }} data-champ="valeurs">{ess.map(champ)}</div>
      {autres.length ? <details className="mt-3" data-essai-autres=""><summary className="text-sm">{`Autres paramètres (${autres.length})`}</summary><div className="mt-2 grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(180px,1fr))' }}>{autres.map(champ)}</div></details> : null}
      <Field label="Notes" className="mt-3"><TA rows={2} value={notes} onChange={setNotes} placeholder="Laboratoire de la cave, appareil, remarque…" /></Field>
      {a ? <div className="mt-3"><EcrSuivi kind="analyse" id={a.id} date={a.date} /></div> : null}
      <p className="help mt-2">L’analyse reste attachée à l’essai : elle n’entre jamais dans les analyses d’un lot.</p>
    </div>
  </Sheet>);
}

/* ---------- estimé / mesuré d'un essai ---------- */
function EssaiAnalysesBloc({ cible, expert, lect }) {
  const { db, R, act, confirm } = useApp(); const [saisie, setSaisie] = useState(null); const [ech, setEch] = useState(false);
  const cmp = useMemo(() => essaiComparaison(db, R, cible, { tous: !!expert }), [db, R, cible, expert]); const v = essaiVerdictTexte(cmp);
  const M = useMemo(() => (expert ? essaiMesure(db, cible) : null), [db, cible, expert]);
  const supprimer = async (a) => { if (await confirm({ title: 'Supprimer cette analyse ?', body: `Analyse du ${fmtDate(a.date)} de l’essai : elle est retirée des moyennes.`, ok: 'Supprimer', danger: true })) act((b) => analyseDelete(b, a.id), 'Analyse supprimée.'); };
  const echCode = (a) => { const e = a.echantillonId ? echDe(db, a.echantillonId) : null; return e ? e.code : ''; };
  return (<div data-essai-bloc={essaiCibleVal(cible)}>
    <div className="mb-2" data-essai-verdict={cmp.verdict}><Notice tone={v.ton}>{v.texte}</Notice></div>
    {cmp.lignes.length ? <div className="tblwrap"><table className="tbl" data-essai-analyses={cmp.lignes.length}><thead><tr><th>Paramètre</th><th className="r">Estimé</th><th className="r">Valeur mesurée</th><th className="r">Écart</th>{expert ? <><th className="r">Nombre de mesures</th><th className="r">Écart-type</th><th className="r">Écart toléré</th></> : null}</tr></thead>
      <tbody>{cmp.lignes.map((l) => (<tr key={l.id} data-essai-ligne={l.id} data-essai-alerte={l.alerte || undefined} className={l.alerte ? 'essai-alerte' : undefined}>
        <td><span translate="no">{l.nom}</span>{l.unite ? <span className="text-xs text-ink2" translate="no">{` ${l.unite}`}</span> : null}</td>
        <td className="r"><span className="num">{essaiFmt(l.estime, l.dec)}</span>{l.source ? <span className="block text-xs text-ink2">{ESSAI_SOURCES[l.source]}</span> : null}</td>
        <td className="r"><b className="num">{essaiFmt(l.mesure, l.dec)}</b></td>
        <td className={cx('r', l.alerte && 'text-bad')}><span className="num">{essaiEcartFmt(l.ecart, l.dec)}</span>{l.alerte === 'plafond' ? <span className="block text-xs">{`plafond ${fmt(l.plafond, 0)} mg/L`}</span> : null}</td>
        {expert ? <><td className="r num">{l.nMes || '—'}</td><td className="r num">{l.ecartType == null ? '—' : fmt(l.ecartType, l.dec + 1)}</td><td className="r num">{l.seuil == null ? '—' : `± ${fmt(l.seuil, l.dec)}`}</td></> : null}</tr>))}</tbody></table></div> : null}
    {!expert && cmp.lignes.length ? <p className="help mt-1">TAV, sucres, acidité totale, pH, SO₂ libre et total. Le mode expert montre tous les paramètres et chaque bulletin.</p> : null}
    {expert && M && M.analyses.length ? <div className="mt-3" data-essai-bulletins={M.analyses.length}><h4 className="lbl mb-1">{`Analyses de l’essai (${M.analyses.length})`}</h4>
      <Tbl rows={M.analyses} cols={[{ h: 'Date', r: (a) => <span className="num">{fmtDate(a.date)}</span> }, { h: 'Origine', r: (a) => (a.source && String(a.source).startsWith('bulletin') ? <span>{'Bulletin du laboratoire'}{echCode(a) ? <span className="ml-1 text-xs text-ink2" translate="no">{echCode(a)}</span> : null}</span> : <span>Saisie à la main</span>) },
        { h: 'Valeurs', r: (a) => <span className="text-sm" translate="no">{Object.keys(a.valeurs || {}).map((k) => { const p = essaiParam(db, k) || { nom: k }; return `${p.nom} ${essaiFmt(num(a.valeurs[k]), essaiDec(p))}`; }).join(' · ')}</span> },
        ...(lect ? [] : [{ h: '', cls: 'r', r: (a) => <span className="flex justify-end gap-1">{!a.source ? <Btn size="sm" onClick={() => setSaisie({ id: a.id })} data-essai-modifier={a.id}>Modifier</Btn> : null}<Btn size="sm" kind="ghost" className="text-bad" onClick={() => supprimer(a)} data-essai-supprimer={a.id}>Supprimer…</Btn></span> }])]} /></div> : null}
    {lect ? null : <div className="mt-2 flex flex-wrap gap-2 no-print"><Btn size="sm" onClick={() => setSaisie({})} data-essai-saisir="">＋ Saisir une analyse</Btn>{moduleActif(db, 'analyses') ? <Btn size="sm" onClick={() => setEch(true)} data-essai-echantillon="">🏷 Prélever un échantillon codé</Btn> : null}</div>}
    {saisie ? <EssaiAnalyseForm cible={cible} analyseId={saisie.id || null} onClose={() => setSaisie(null)} /> : null}
    {ech ? <EchantillonForm preset={{ lignes: [cible] }} onClose={() => setEch(false)} /> : null}
  </div>);
}
// fiche seule d'un essai (depuis la séance)
function EssaiAnalysesSheet({ cible, onClose }) {
  const { db } = useApp(); const mode = useDgMode(); const lectD = useLectureSeule('degustation'); const lectA = useLectureSeule('analyses'); const lect = lectD && lectA;
  return (<Sheet wide title="Analyses de l’essai" sub={<span translate="no">{essaiCibleTexte(db, cible)}</span>} onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}>
    <div className="mb-3"><DgModeBascule mode={mode} /></div>
    <EssaiAnalysesBloc cible={cible} expert={mode.expert} lect={lect} />
  </Sheet>);
}

/* ---------- analyses des essais d'une séance ---------- */
function DegAnalysesSec({ d, voir, expert, lect }) {
  const { db, R } = useApp(); const [ouvert, setOuvert] = useState(null);
  const E = (d.echantillons || []).filter((e) => essaiDeDeg(d, e)); const C = useMemo(() => (expert ? degEssaisCote(db, R, d) : null), [db, R, d, expert]);
  const lien = useMemo(() => (expert ? degLienNotesAnalyses(db, R, d) : []), [db, R, d, expert]);
  if (!E.length) return null; const nom = (e) => degEchNom(d, e, voir);
  const cmpDe = (e) => essaiComparaison(db, R, essaiDeDeg(d, e), { tous: false });
  const coteSections = () => (C ? [{ titre: 'Essais côte à côte', head: ['Échantillon', 'Note', 'Rang du jury', ...C.params.map((p) => `${p.nom}${p.unite ? ` (${p.unite})` : ''}`)], rows: C.lignes.map((l) => [l.libelle, l.note == null ? '—' : fmt(l.note, 1), l.rangJury || '—', ...C.params.map((p) => (l.valeurs[p.id] ? `${essaiFmt(l.valeurs[p.id].v, p.dec)}${l.source === 'lot' ? ' (lot)' : ''}${l.alertes[p.id] ? ' !' : ''}` : '—'))]) }] : []);
  return (<Sec title="Analyses des essais" className="mb-4" data-dg-analyses={E.length} right={expert && C ? <ImprimerListe nom="essais-cote-a-cote" titre="Essais côte à côte" sub={`${d.numero || ''} · ${degTitre(d)}`} sections={coteSections} /> : null}>
    {!expert ? (<div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))' }}>{E.map((e) => { const c = cmpDe(e); const v = essaiVerdictTexte(c); return (
      <div key={e.id} className="card p-3" data-dg-essai={e.id} data-essai-verdict={c.verdict}>
        <div className="flex flex-wrap items-center gap-2"><b translate="no">{nom(e)}</b><Chip tone={v.ton}>{c.verdict === 'sans' ? 'sans analyse' : c.verdict === 'conforme' ? 'conforme' : 'écart'}</Chip></div>
        <p className="mt-1 text-sm">{v.texte}</p>
        {c.lignes.some((l) => l.mesure != null) ? <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm" data-dg-essai-valeurs="">{c.lignes.filter((l) => l.mesure != null).map((l) => <span key={l.id} className={cx(l.alerte && 'text-bad')}><span className="text-ink2" translate="no">{`${l.nom} `}</span><b className="num">{essaiFmt(l.mesure, l.dec)}</b></span>)}</div> : null}
        <div className="mt-2"><Btn size="sm" onClick={() => setOuvert(essaiDeDeg(d, e))} data-dg-essai-ouvrir={e.id}>{lect ? 'Voir les analyses' : 'Analyses…'}</Btn></div>
      </div>); })}</div>)
      : (<>
        <div className="tblwrap"><table className="tbl" data-dg-cote={C.lignes.length}><thead><tr><th>Échantillon</th><th className="r">Note</th><th className="r">Rang</th>{C.params.map((p) => <th key={p.id} className="r"><span translate="no">{p.nom}</span>{p.unite ? <span className="th-unite" translate="no">{` ${p.unite}`}</span> : null}</th>)}<th /></tr></thead>
          <tbody>{C.lignes.map((l) => { const e = d.echantillons.find((x) => x.id === l.id); return (<tr key={l.id} data-dg-cote-ligne={l.id}>
            <td><b translate="no">{nom(e)}</b>{l.source === 'lot' ? <span className="block text-xs text-ink2">dernière analyse du lot</span> : l.cible && !l.source ? <span className="block text-xs text-ink2">essai sans analyse</span> : null}</td>
            <td className="r num">{l.note == null ? '—' : fmt(l.note, 1)}</td><td className="r num">{l.rangJury || '—'}</td>
            {C.params.map((p) => <td key={p.id} className={cx('r num', l.alertes[p.id] && 'text-bad')} data-dg-cote-val={`${l.id}:${p.id}`}>{l.valeurs[p.id] ? essaiFmt(l.valeurs[p.id].v, p.dec) : '—'}{l.valeurs[p.id] && l.valeurs[p.id].n > 1 ? <span className="text-xs text-ink2">{` (${l.valeurs[p.id].n})`}</span> : null}</td>)}
            <td className="r">{l.cible ? <Btn size="sm" onClick={() => setOuvert(l.cible)} data-dg-essai-ouvrir={l.id}>Détail</Btn> : null}</td></tr>); })}</tbody></table></div>
        <p className="help mt-1">Moyenne des analyses de chaque essai (nombre de mesures entre parenthèses) ; en rouge, un écart à l’estimation au-delà du seuil réglé. Pour un vin de cave, dernière analyse du lot.</p>
        <div className="mt-3" data-dg-lien={lien.length}><h4 className="lbl mb-1">Analyses et notes du jury</h4>
          {lien.length ? (<><Tbl rows={lien} cols={[{ h: 'Paramètre', r: (x) => <span translate="no">{x.nom}</span> }, { h: 'Essais analysés', cls: 'r', r: (x) => <span className="num">{x.n}</span> }, { h: 'Corrélation des rangs', cls: 'r', r: (x) => <span className="num" data-dg-lien-r={x.id}>{fmt(x.r, 2)}</span> }, { h: 'Sens du lien', r: (x) => <span data-dg-lien-sens={x.sens}>{ESSAI_LIEN_TEXTES[x.sens]}</span> }]} />
            <p className="help mt-1">Indicatif : sur peu de vins, un lien peut être dû au hasard. Corrélation de Spearman entre la valeur mesurée et la note moyenne.</p></>)
            : <p className="text-sm text-ink2">Il faut au moins trois échantillons notés et analysés pour voir un lien.</p>}</div>
      </>)}
    {ouvert ? <EssaiAnalysesSheet cible={ouvert} onClose={() => setOuvert(null)} /> : null}
  </Sec>);
}

/* ---------- décision : rappel des analyses de l'essai choisi ---------- */
function EssaiDecisionRappel({ d, echId }) {
  const { db, R } = useApp(); const rap = useMemo(() => (echId ? degDecisionRappel(db, R, d, echId) : null), [db, R, d, echId]);
  if (!rap) return null; const v = essaiVerdictTexte(rap.cmp); const L = rap.cmp.lignes.filter((l) => ESSAI_ESSENTIELS.includes(l.id) && l.mesure != null);
  return (<div className="mt-2" data-dg-decision-analyse={rap.cmp.verdict}><Notice tone={v.ton}><div>{v.texte}</div>
    {L.length ? <div className="mt-1 flex flex-wrap gap-x-3 text-sm">{L.map((l) => <span key={l.id} className={cx(l.alerte && 'text-bad')}><span translate="no">{`${l.nom} `}</span><b className="num">{essaiFmt(l.mesure, l.dec)}</b>{l.estime != null ? <span className="text-ink2">{` (estimé ${essaiFmt(l.estime, l.dec)})`}</span> : null}</span>)}</div> : null}
    {rap.cmp.verdict !== 'conforme' ? <div className="mt-1 text-xs">Vous pouvez retenir cet essai quand même.</div> : null}</Notice></div>);
}

/* ---------- réglages : seuils d'écart de l'équipe ---------- */
function EssaiSeuilsCard() {
  const { db, act } = useApp(); const lect = useLectureSeule('degustation'); const S = essaiSeuils(db); const P = db.analysesParams || [];
  const ids = uniq([...ESSAI_ESSENTIELS.filter((k) => P.some((p) => p.id === k)), ...Object.keys(S).filter((k) => P.some((p) => p.id === k))]);
  const [plus, setPlus] = useState('');
  const regler = (k, v) => act((b) => essaiSeuilsSet(b, { [k]: v }), 'Écart toléré enregistré.');
  return (<Sec title="Écarts tolérés entre l’estimation et la mesure" data-essai-seuils={ids.length}>
    <p className="help mb-2">Au-delà de ces écarts, l’analyse d’un essai est signalée « à vérifier » (jamais refusée). Valeurs d’origine à vérifier ; laissez vide pour ne rien signaler sur un paramètre. Réglage commun à l’équipe.</p>
    <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))' }}>{ids.map((k) => { const p = P.find((x) => x.id === k) || { nom: k }; return (
      <Field key={k} label={`${p.nom}${p.unite ? ` (± ${p.unite})` : ''}`} champ={`seuil:${k}`}><NIB valeur={S[k] == null ? '' : S[k]} disabled={lect} onValide={(v) => regler(k, v === '' ? '' : v)} aria-label={`Écart toléré ${p.nom}`} data-essai-seuil={k} /></Field>); })}</div>
    {lect ? null : <div className="mt-3 flex flex-wrap items-end gap-2 no-print">
      <Field label="Autre paramètre"><ListeSelect className="inp" value={plus} onChange={(e) => setPlus(e.target.value)} aria-label="Autre paramètre" data-essai-seuil-plus=""><option value="">— Choisir —</option>{P.filter((p) => !ids.includes(p.id)).map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}</ListeSelect></Field>
      <Btn size="sm" disabled={!plus} onClick={() => { regler(plus, ESSAI_SEUILS_DEFAUT[plus] != null ? ESSAI_SEUILS_DEFAUT[plus] : 0); setPlus(''); }} data-essai-seuil-ajouter="">＋ Ajouter</Btn>
      <Btn size="sm" kind="ghost" onClick={() => act((b) => essaiSeuilsSet(b, null), 'Écarts tolérés d’origine rétablis.')} data-essai-seuils-origine="">↺ Valeurs d’origine</Btn></div>}
  </Sec>);
}
