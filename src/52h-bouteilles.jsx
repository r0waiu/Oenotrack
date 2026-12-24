/* ============ BOUTEILLES : champs des étapes de cave, des sorties et du dégorgement ; plusieurs lots en une saisie (0.103.0-alpha.1) ============
   Lot 6 de l'audit des opérations. Moteur : 16jf-bouteilles.js (tas de bouteilles par format, état et emplacement ; emplacements en
   arborescence). Les champs restent facultatifs : sans nombre, l'étape porte sur toutes les bouteilles du lot, comme avant. */

// choix d'un emplacement de cave (arborescence à plat, chemin complet) ; vide = « Indifférent » ou « Inchangé » ; sans = « Sans emplacement »
function PlaceSelect({ value, onChange, vide, sans, disabled, ...rest }) {
  const { db } = useApp();
  const opts = useMemo(() => [{ value: '', label: vide || 'Indifférent', t: true }, ...(sans ? [{ value: BT_SANS_PLACE, label: 'Sans emplacement', t: true }] : []), ...emplacementsOptions(db, value && value !== BT_SANS_PLACE ? value : '').map((o) => ({ value: o.value, label: o.label }))], [db, value, vide, sans]);
  return <SI value={value || ''} onChange={onChange} options={opts} disabled={disabled} {...rest} />;
}
// bouteilles d'un lot par état et par emplacement (résumé d'une ligne)
function BtStock({ db, t, court }) {
  const S = btParStade(db, t); const P = btParPlace(db, t).filter((x) => x.place);
  if (!t || !(t.nb > 0)) return null;
  return (<span className="flex flex-wrap items-center gap-1 text-sm" data-bt-stock={t.lotId}>
    {S.map((x) => <Chip key={x.stade || '-'}><span className="num">{fmt(x.nb)}</span>{' '}<span translate="no">{stadeCourt(db, x.stade) || 'bouteilles'}</span></Chip>)}
    {court ? null : P.map((x) => <Chip key={x.place}><span>📍 </span><span translate="no">{x.chemin || 'Emplacement retiré'}</span>{' : '}<span className="num">{fmt(x.nb)}</span></Chip>)}
    {court ? null : <BtRangementChips db={db} t={t} />}
  </span>);
}
// options « état d'origine » et « emplacement d'origine » d'un lot (seulement ce que le lot contient)
const btOptionsStade = (db, t, vide) => [{ value: '', label: vide || 'Indifférent' }, ...btParStade(db, t).map((x) => ({ value: x.stade, label: `${stadeLabel(db, x.stade) || x.stade} · ${fmt(x.nb)}` }))];
const btOptionsPlace = (db, t) => [{ value: '', label: 'Indifférent' }, ...btParPlace(db, t).map((x) => ({ value: x.place || BT_SANS_PLACE, label: `${x.place ? x.chemin || 'Emplacement retiré' : 'Sans emplacement'} · ${fmt(x.nb)}` }))];
const btOptionsFormat = (t) => tirRestants(t).map((x) => ({ value: x.format, label: `${(tirageFormat(x.format) || {}).label || 'Autre format'} · ${fmt(x.nb)}` }));

/* champs « bouteilles » d'un formulaire : avec = { nb, format, deStade, dePlace, versPlace } (ceux que ce formulaire n'a pas déjà) */
function BtChamps({ db, Rd, type, f, upd, avec, lecture }) {
  const lotId = f[btLotChamp(type)]; const t = lotId ? Rd.tir[lotId] : null; if (!t || !(t.nb > 0)) return null;
  const A = avec || {}; const nS = btParStade(db, t).length; const P = btParPlace(db, t); const nP = P.length > 1 || P.some((x) => x.place); const nF = tirRestants(t).length; const aPlaces = emplacements(db).some((e) => !e.masque);
  const fR = { ...f, ...btDeRangChamp(f.deRangChoix) }; const dispo = btDispo(t, btFiltreOp(fR, type === 'etape' && f.newStade && !f.deStade ? { sauf: f.newStade } : {}));
  const OR = A.deRang ? btDeRangOptions(db, t, btFiltreOp({ format: f.format, deStade: f.deStade, dePlace: f.dePlace })) : []; // 0.148.0-alpha.1 : rangement d'origine au choix
  return (<div className="grid gap-2" data-bt-champs={lotId}>
    <div className="flex flex-wrap items-center gap-2"><span className="lbl" style={{ margin: 0 }}>Flacons du lot</span><BtStock db={db} t={t} /></div>
    <div className="grid2">
      {A.nb ? <Field label="Nombre de flacons" help={`Laisser vide : tous les flacons concernés (${fmt(dispo)}).`} champ="nb"><NI entier value={f.nb || ''} onChange={(v) => upd({ nb: v })} placeholder="toutes" disabled={lecture} data-bt-nb="" /></Field> : null}
      {A.format && nF > 1 ? <Field label="Format des flacons" champ="format"><SI plain value={f.format || ''} onChange={(v) => upd({ format: v })} options={[{ value: '', label: 'Tous les formats' }, ...btOptionsFormat(t)]} disabled={lecture} data-bt-format="" /></Field> : null}
      {A.deStade && nS > 1 ? <Field label="État des flacons" help="Seulement s’il faut préciser : sinon les flacons les moins avancés sont pris d’abord." champ="deStade"><SI plain value={f.deStade || ''} onChange={(v) => upd({ deStade: v })} options={btOptionsStade(db, t)} disabled={lecture} data-bt-de-stade="" /></Field> : null}
      {A.dePlace && nP ? <Field label="Emplacement d’origine" champ="dePlace"><SI plain value={f.dePlace || ''} onChange={(v) => upd({ dePlace: v })} options={btOptionsPlace(db, t)} disabled={lecture} data-bt-de-place="" /></Field> : null}
      {A.deRang && (OR.length > 1 || f.deRangChoix) ? <Field label="Rangement d’origine" help="Seulement s’il faut préciser : flacons pris sur pupitre, dans des caisses ou en vrac." champ="deRang"><SI plain value={f.deRangChoix || ''} onChange={(v) => upd({ deRangChoix: v })} options={[{ value: '', label: 'Indifférent' }, ...OR.map((x) => ({ value: x.value, label: `${x.label} · ${fmt(x.nb)}` })), ...(f.deRangChoix && !OR.some((x) => x.value === f.deRangChoix) ? [{ value: f.deRangChoix, label: btDeRangLibelle(db, f.deRangChoix) }] : [])]} disabled={lecture} aria-label="Rangement d’origine" data-bt-de-rang="" /></Field> : null}
      {A.versPlace && aPlaces ? <Field label="Emplacement de destination" help="Facultatif : les flacons concernés y sont rangés." champ="versPlace"><PlaceSelect value={f.versPlace || ''} onChange={(v) => upd({ versPlace: v })} vide="Inchangé" sans disabled={lecture} placeholder="Emplacement…" data-bt-vers-place="" /></Field> : null}
    </div>
    {A.versPlace && !aPlaces ? <p className="help" data-bt-sans-emplacement="">Pour ranger les flacons dans la cave (cave, galerie, travée, pile), créez vos emplacements dans Cave › Emplacements.</p> : null}
  </div>);
}

/* autres lots de la même saisie (étapes de cave, sorties de bouteilles) : une opération par lot, enregistrées ensemble */
function BtAutres({ db, Rd, type, f, setF, lignesB, sim, lecture, principalKo, versPlace, RdDe, pieces, setPieces }) {
  const M = Array.isArray(f.btLots) ? f.btLots : []; const nb = btRemplies(f).length; const champ = btLotChamp(type);
  const maj = (cle, patch) => setF((x) => ({ ...x, btLots: (Array.isArray(x.btLots) ? x.btLots : []).map((m) => (m.cle === cle ? { ...m, ...patch } : m)) }));
  const ajouter = () => setF((x) => ({ ...x, btLots: [...(Array.isArray(x.btLots) ? x.btLots : []), btLigneVide()].slice(0, BT_MULTI_MAX) }));
  const retirer = (cle) => setF((x) => ({ ...x, btLots: (x.btLots || []).filter((m) => m.cle !== cle) }));
  const lots = btLots(Rd).sort((a, b) => frCompareNum((Rd.lots[a.lotId] || {}).code, (Rd.lots[b.lotId] || {}).code));
  const optLots = () => lots.map((t) => ({ value: t.lotId, label: `${(Rd.lots[t.lotId] || {}).code || ''} · ${fmt(t.nb)} flacons` }));
  const aPlaces = emplacements(db).some((e) => !e.masque);
  // 0.181.0-alpha.1 : date et heure propres à chaque lot, caisses propres à chaque lot (même type de caisse que le premier)
  const TD = useLignesDatees(f, M); const enCaisses = type === 'etape' && !!f.rangement && f.rangement.mode === 'caisse';
  return (
    <div className="grid gap-2" data-bt-autres={nb} data-champ="btLots">
      <div className="flex flex-wrap items-center gap-2">
        <span className="lbl" style={{ margin: 0 }}>Autres lots{nb ? <span className="num"> ({nb})</span> : null}</span>
        {lecture ? null : <Btn size="sm" onClick={ajouter} title="La même opération sur un autre lot de flacons, enregistrée en même temps" data-bt-autre-ajouter="">＋ Autre lot</Btn>}
      </div>
      {!M.length ? <p className="help" data-bt-autres-aide="">La même opération sur plusieurs lots de flacons : une opération est enregistrée par lot, toutes ensemble.</p> : null}
      {M.length ? <DatesLignesChoix T={TD} f={f} setF={setF} lecture={lecture} premier="Heure du premier lot" onEffacer={() => setF((x) => ({ ...x, btLots: (x.btLots || []).map((m) => { const y = { ...m }; delete y.date; delete y.heure; return y; }) }))} /> : null}
      {M.length ? <div className="tblwrap tbl-cartes"><table className="tbl" data-bt-autres-table="">
        <thead><tr><th>Lot</th>{TD.actif ? <><th>Date</th><th>Heure</th></> : null}<th>{enCaisses ? 'Caisses' : 'Flacons'}</th><th>Flacons concernés</th>{versPlace && aPlaces ? <th>Destination</th> : null}<th /></tr></thead>
        <tbody>{M.map((m, i) => {
          const y = lignesB.find((z) => z.a.cle === m.cle) || null; const RL = RdDe ? RdDe(ligneDate(f, m)) : Rd; const t = m.lotId ? RL.tir[m.lotId] : null; const OR = t ? btDeRangOptions(db, t, btFiltreOp({ format: m.format, deStade: m.deStade, dePlace: m.dePlace })) : []; const rg = y ? lignesB.indexOf(y) + 1 : -1; const dep = sim && sim.ok && rg > 0 ? sim.parOp[rg] || [] : [];
          const nS = t ? btParStade(db, t).length : 0; const P = t ? btParPlace(db, t) : []; const nP = P.length > 1 || P.some((x) => x.place); const nF = t ? tirRestants(t).length : 0; const code = (Rd.lots[m.lotId] || {}).code || `lot ${i + 2}`;
          return (<tr key={m.cle} data-bt-autre={i} data-champ={`btLots.${i}`}>
            <td className="tc-titre" style={{ minWidth: 210 }}><span className="tc-l">Lot</span><SI value={m.lotId} onChange={(v) => maj(m.cle, { lotId: v, format: '', deStade: '', dePlace: '', deRangChoix: undefined })} placeholder="Lot de bouteilles…" options={blocOptions(db, optLots(), 'lot')} disabled={lecture || !!m.editId} aria-label={`Lot ${i + 2}`} data-bt-autre-lot={i} /></td>
            {TD.actif ? <DateLigneCellules f={f} x={m} onChange={(v) => maj(m.cle, v)} lecture={lecture} nom={code} i={i} absent={!!m.lotId && !(t && t.nb > 0)} /> : null}
            {enCaisses ? <td style={{ minWidth: 220 }}><span className="tc-l">Caisses</span><BtLigneCaisses db={db} f={f} m={m} t={t} maj={(x) => maj(m.cle, x)} lecture={lecture} code={code} i={i} /></td> : <td style={{ minWidth: 110 }}><span className="tc-l">Flacons</span><NI entier value={m.nb || ''} onChange={(v) => maj(m.cle, { nb: v })} placeholder={type === 'etape' ? 'toutes' : ''} disabled={lecture} aria-label={`Nombre de flacons, ${code}`} data-bt-autre-nb={i} /></td>}
            <td style={{ minWidth: 200 }}><span className="tc-l">Flacons concernés</span><span className="grid gap-1">
              {t ? <BtStock db={db} t={t} court /> : null}
              {nF > 1 ? <SI plain value={m.format || ''} onChange={(v) => maj(m.cle, { format: v })} options={[{ value: '', label: type === 'etape' ? 'Tous les formats' : 'Format…' }, ...btOptionsFormat(t)]} disabled={lecture} aria-label={`Format, ${code}`} /> : null}
              {nS > 1 ? <SI plain value={m.deStade || ''} onChange={(v) => maj(m.cle, { deStade: v })} options={btOptionsStade(db, t, 'État : indifférent')} disabled={lecture} aria-label={`État des flacons, ${code}`} /> : null}
              {nP ? <SI plain value={m.dePlace || ''} onChange={(v) => maj(m.cle, { dePlace: v })} options={btOptionsPlace(db, t).map((o, k) => (k ? o : { ...o, label: 'Emplacement : indifférent' }))} disabled={lecture} aria-label={`Emplacement d’origine, ${code}`} /> : null}
              {OR.length > 1 && f.sousType !== 'mise_gyropalette' ? <SI plain value={m.deRangChoix || ''} onChange={(v) => maj(m.cle, { deRangChoix: v })} options={[{ value: '', label: 'Rangement : indifférent' }, ...OR.map((x) => ({ value: x.value, label: `${x.label} · ${fmt(x.nb)}` }))]} disabled={lecture} aria-label={`Rangement d’origine, ${code}`} data-bt-autre-rang={i} /> : null}
            </span></td>
            {versPlace && aPlaces ? <td style={{ minWidth: 190 }}><span className="tc-l">Destination</span><PlaceSelect value={m.versPlace || ''} onChange={(v) => maj(m.cle, { versPlace: v })} vide="Comme le premier lot" sans disabled={lecture} placeholder="Emplacement…" aria-label={`Emplacement de destination, ${code}`} /></td> : null}
            <td className="tc-actions"><span className="flex flex-wrap items-center gap-1">
              {dep.length ? <Chip tone="bad">dépassement</Chip> : null}
              {y && y.b.error && !principalKo ? <span data-bt-autre-erreur={i}><Chip tone="warn" title={y.b.error}>à compléter</Chip></span> : null}
              <OpLigneDocsBtn a={m} pieces={pieces} setPieces={setPieces} lecture={lecture} nom={code} data={i} />{/* 0.196.0-alpha.1 */}
              {lecture ? null : <Btn size="sm" kind="ghost" onClick={() => retirer(m.cle)} aria-label={`Retirer le lot ${code}`} title="Retirer ce lot de la saisie" data-bt-autre-retirer={i}>✕</Btn>}
            </span></td>
          </tr>); })}</tbody>
      </table></div> : null}
    </div>);
}

// 0.181.0-alpha.1 : caisses d'un autre lot (type et contenance du premier lot, nombre propre au lot ; format par format s'il en a plusieurs)
function BtLigneCaisses({ db, f, m, t, maj, lecture, code, i }) {
  const r = btLigneRangement(f, m); const set = (p) => maj({ rangement: { ...(m.rangement || {}), ...p } }); const F = t ? tirRestants(t) : []; const multi = btFormatsConcernes(t, { ...m, newStade: f.newStade, sousType: f.sousType });
  if (multi) return <BtCaissesFormats db={db} r={r} set={set} L={multi} lecture={lecture} />;
  const fm = m.format || (F.length === 1 ? F[0].format : ''); const cont = r.refId && fm ? caisseContenance(db, r.refId, fm) : null; const par = hasNum(r.par) ? num(r.par) : cont;
  const n = num(r.nbCaisses) > 0 && par > 0 ? btCaissesFlacons({ nbCaisses: num(r.nbCaisses), par, derniere: num(r.derniere) }) : 0;
  return (<span className="grid gap-1" data-bt-autre-caisses={i} data-bt-autre-caisses-total={n}><span className="flex flex-wrap items-center gap-1">
    <span style={{ width: 74 }}><NI value={r.nbCaisses || ''} onChange={(v) => set({ nbCaisses: v })} disabled={lecture} aria-label={`Nombre de caisses, ${code}`} data-bt-autre-caisses-nb={i} /></span><span>×</span>
    <span style={{ width: 74 }}><NI value={(m.rangement || {}).par || ''} onChange={(v) => set({ par: v || undefined })} placeholder={par ? String(par) : ''} disabled={lecture} aria-label={`Flacons par caisse, ${code}`} /></span>
    <span className="text-xs text-ink2">dernière</span><span style={{ width: 74 }}><NI value={r.derniere || ''} onChange={(v) => set({ derniere: v })} placeholder="pleine" disabled={lecture} aria-label={`Flacons dans la dernière caisse, ${code}`} /></span></span>
    {n ? <span className="text-xs"><span className="num">{fmt(n)}</span><span> flacons</span></span> : null}</span>);
}

// dégorgement : rappel des bouteilles sur pointes (seules dégorgeables quand le remuage se saisit)
function BtDegorgeNotice({ db, Rd, f }) {
  const t = f.sourceLotId ? Rd.tir[f.sourceLotId] : null; if (!t || !(t.nb > 0) || !btRegleDegorgement(db)) return null;
  const fm = tirFormatDe(t, f.format); const F = btFiltreOp({ format: fm, dePlace: f.dePlace }); const d = btDegorgeables(db, t, F); const ici = btDispo(t, F);
  if (d >= ici) return null;
  return (<div data-bt-degorge={d}><Notice tone={d > 0 ? 'info' : 'warn'}>
    <span>{d > 0 ? `${fmt(d)} flacon(s) sur pointes peuvent être dégorgés ; les ${fmt(ici - d)} autres ne sont pas encore remués.` : 'Aucun flacon de ce lot n’est sur pointes : le remuage se saisit d’abord (Cave › Flacons).'}</span>
  </Notice></div>);
}

// 0.198.0-alpha.1 (audit E-m3) : le nombre à dégorger n'est plus prérempli (ouvrir puis valider dégorgeait tout le lot) — « Tout (n) » le
// remplit d'un geste avec les flacons dégorgeables du choix en cours (format, emplacement, rangement), moins ceux déjà écartés
function BtDegorgeTout({ db, Rd, f, upd }) {
  const t = f.sourceLotId ? Rd.tir[f.sourceLotId] : null; if (!t || !(t.nb > 0) || (!f.format && tirRestants(t).length > 1)) return null;
  const n = btDegorgeables(db, t, btFiltreOp({ format: tirFormatDe(t, f.format), dePlace: f.dePlace, ...btDeRangChamp(f.deRangChoix) })) - btEcartTotal({ ecartees: btEcartsNorm(f.ecartees || []).ecartees || [] });
  if (!(n > 0)) return null;
  return (<div className="mt-1"><Btn size="sm" onClick={() => upd({ nb: String(n) })} title="Dégorger tous les flacons sur pointes de ce choix" data-bt-degorge-tout={n}>{`Tout (${fmt(n)})`}</Btn></div>);
}

// 0.148.0-alpha.1 : fiche du lot — flacons par emplacement (état, rangement, format), sous-total par emplacement, totaux par état
function BtTasTableauLot({ db, t }) {
  const T = useMemo(() => btTasTableau(db, t), [db, t]); if (!T.total) return null;
  return (<div className="grid gap-2" data-lot-flacons={T.total}>
    <div className="flex flex-wrap items-center gap-1 text-sm" data-lot-flacons-etats=""><span className="lbl" style={{ margin: 0 }}>{`${fmt(T.total)} flacons`}</span>{T.parStade.map((x) => <Chip key={x.stade || '-'}><span className="num">{fmt(x.nb)}</span>{' '}<span translate="no">{stadeCourt(db, x.stade) || 'flacons'}</span></Chip>)}</div>
    <div className="tblwrap"><table className="tbl" data-lot-flacons-table=""><thead><tr><th>Emplacement</th><th>État</th><th>Rangement</th><th>Format</th><th className="r">Flacons</th></tr></thead>
      <tbody>{T.groupes.map((g) => <React.Fragment key={g.place || '-'}>
        {g.lignes.map((l, i) => <tr key={i} data-lot-flacons-ligne={g.place || '-'}>{i === 0 ? <td rowSpan={g.lignes.length} translate={g.place ? 'no' : undefined}>{g.chemin}</td> : null}<td translate="no">{stadeCourt(db, l.stade) || '—'}</td><td>{l.cond === 'caisse' ? <><span className="num">{fmt(l.caisses)}</span>{' × '}<span translate="no">{l.caisseNom}</span></> : <span>{l.rang}</span>}</td><td>{btFormatNom(l.format) || '—'}</td><td className="r num">{fmt(l.nb)}</td></tr>)}
        {g.lignes.length > 1 ? <tr className="text-ink2" data-lot-flacons-sous-total={g.place || '-'}><td colSpan={4}><span>Sous-total</span></td><td className="r num"><b>{fmt(g.nb)}</b></td></tr> : null}
      </React.Fragment>)}</tbody></table></div>
  </div>);
}
// 0.148.0-alpha.1 : caisses vidées par un dégorgement (ou une autre prise) — elles redeviennent libres
function BtCaissesLibereesNotice({ db, Rd, f, lotId, n, sens }) {
  const t = lotId ? (Rd.tir || {})[lotId] : null; const fm = t ? tirFormatDe(t, f.format) : '';
  const L = useMemo(() => (t && n > 0 ? btCaissesLiberees(db, t, n, btFiltreOp({ format: fm, dePlace: f.dePlace, ...btDeRangChamp(f.deRangChoix) }), sens || 'avance') : { total: 0, parRef: [] }), [db, t, n, fm, f.dePlace, f.deRangChoix, sens]);
  if (!L.total) return null;
  return (<div data-bt-caisses-liberees={L.total}><Notice tone="info"><span>{`Caisses vidées : ${fmt(L.total)}`}</span>{' ('}{L.parRef.map((x, i) => <React.Fragment key={x.ref || x.caisse}>{i ? ', ' : ''}<span className="num">{fmt(x.n)}</span>{' × '}<span translate="no">{x.nom}</span></React.Fragment>)}{') — '}<span>elles redeviennent libres dans le stock des caisses.</span></Notice></div>);
}

/* ---------- rangement des flacons : sur lattes, sur pupitre, en caisses (0.146.0-alpha.1) ---------- */
// flacons d'un lot rangés sur pupitre ou en caisses (pastilles)
function BtRangementChips({ db, t }) {
  const L = btParRangement(db, t).filter((x) => x.cond); if (!L.length) return null;
  return (<span className="contents" data-bt-rangements={t.lotId}>{L.map((x) => (<Chip key={x.cle} data-bt-rangement-chip={x.cond}>
    {x.cond === 'pupitre' ? <><span>▦ </span><span>Sur pupitre</span>{' : '}<span className="num">{fmt(x.nb)}</span></>
      : <><span>📦 </span><span className="num">{fmt(x.caisses)}</span>{' × '}{x.ref && caisseRefDe(db, x.ref) ? <span translate="no">{caisseRefDe(db, x.ref).nom}</span> : <span>{caisseTypeNom(x.caisse)}</span>}{' : '}<span className="num">{fmt(x.nb)}</span><span> flacons</span></>}
  </Chip>))}</span>);
}
/* champ « Rangement des flacons » d'une étape de cave ou d'un tirage : inchangé, sur lattes ou en tas, sur pupitre, en caisses
   (caisses × flacons par caisse, dernière caisse incomplète permise) ; catId « mise_caisse » / « mise_pupitre » : rangement imposé */
function BtRangement({ db, Rd, f, upd, catId, format, tirage, lecture, prefixe, multi }) { // multi (0.175.0-alpha.1) : [{ format, nb }] quand les flacons concernés sont de plusieurs formats
  const pf = prefixe || ''; // 0.148.0-alpha.1 : lignes d'une réception (« flacons.<i>. »)
  const id = (opDef(db, catId || '') || {}).id || catId || ''; const r = f.rangement && typeof f.rangement === 'object' ? f.rangement : { mode: '' };
  const force = id === 'mise_caisse' ? 'caisse' : id === 'mise_pupitre' ? 'pupitre' : '';
  const set = (p) => upd({ rangement: { ...r, ...p } });
  useEffect(() => { if (force && r.mode !== force) upd({ rangement: { ...r, mode: force, ...(force === 'caisse' && !r.type && !r.refId ? { type: 'remuage' } : {}) }, ...(force === 'caisse' ? { nb: '' } : {}) }); }, [force]); // eslint-disable-line
  const suivi = caissesActif(db); const refs = suivi ? caisseRefsOptions(db, r.refId) : [];
  const parDef = r.refId && format ? caisseContenance(db, r.refId, format) : null; const par = hasNum(r.par) ? num(r.par) : parDef;
  const total = r.mode === 'caisse' && num(r.nbCaisses) > 0 && par > 0 ? btRangementFlacons({ mode: 'caisse', nbCaisses: num(r.nbCaisses), par, derniere: hasNum(r.derniere) ? num(r.derniere) : 0 }) : null;
  const etat = useMemo(() => (suivi && r.refId && Rd ? caissesEtat(db, Rd, f.date).find((x) => x.ref.id === r.refId) : null), [db, Rd, f.date, suivi, r.refId]);
  const nbC = multi ? sum(Array.isArray(r.formats) ? r.formats : [], (x) => num(x && x.nbCaisses)) : num(r.nbCaisses);
  const modes = [{ value: '', label: tirage ? 'Sur lattes ou en tas' : 'Inchangé' }, ...BT_RANGEMENTS.filter((x) => !tirage || x.id !== 'vrac').map((x) => ({ value: x.id, label: x.label }))];
  const choisirMode = (v) => upd({ rangement: { ...r, mode: v, ...(v === 'caisse' && !r.type && !r.refId ? { type: 'remuage' } : {}) }, ...(v === 'caisse' && !tirage ? { nb: '' } : {}) });
  return (<div className="grid gap-2" data-bt-rangement={r.mode || 'inchange'} data-champ={`${pf}rangement`}>
    <Field label="Rangement des flacons" champ={`${pf}rangement`} help={tirage ? 'Facultatif : flacons tirés mis en caisses (caisses × flacons par caisse = flacons tirés).' : 'Facultatif : sur pupitre pour le remuage à la main, ou en caisses (remuage, fil, bois).'}>
      <SI plain value={r.mode || ''} onChange={choisirMode} options={modes} disabled={lecture || !!force} aria-label="Rangement des flacons" data-bt-rang-mode="" /></Field>
    {r.mode === 'caisse' ? <div className="grid gap-2" data-bt-caisses="">
      <div className="grid2">
        {refs.length ? <Field label="Référence de caisse" champ={`${pf}rangement.refId`}><SI plain value={r.refId || ''} onChange={(v) => set({ refId: v })} options={[{ value: '', label: 'Sans référence (type seulement)' }, ...refs.map((x) => ({ value: x.id, label: x.nom }))]} disabled={lecture} aria-label="Référence de caisse" data-bt-caisse-ref="" /></Field> : null}
        {!r.refId ? <Field label="Type de caisse" champ={`${pf}rangement.type`}><SI plain value={r.type || ''} onChange={(v) => set({ type: v })} options={CAISSE_TYPES.map((x) => ({ value: x.id, label: x.label }))} disabled={lecture} aria-label="Type de caisse" data-bt-caisse-type="" /></Field> : null}
      </div>
      {multi ? <BtCaissesFormats db={db} r={r} set={set} L={multi} tirage={tirage} lecture={lecture} /> : <G n={3}><Field label="Nombre de caisses" champ={`${pf}rangement.nbCaisses`}><NI entier value={r.nbCaisses || ''} onChange={(v) => set({ nbCaisses: v })} disabled={lecture} aria-label="Nombre de caisses" data-bt-caisses-nb="" /></Field>
        <Field label="Flacons par caisse" champ={`${pf}rangement.par`} help={parDef && !hasNum(r.par) ? `Contenance de la référence : ${fmt(parDef)}.` : ''}><NI entier value={r.par || ''} onChange={(v) => set({ par: v })} placeholder={parDef ? String(parDef) : ''} disabled={lecture} aria-label="Flacons par caisse" data-bt-caisses-par="" /></Field>
        <Field label="Flacons dans la dernière caisse" champ={`${pf}rangement.derniere`} help="Laisser vide : caisse pleine."><NI entier value={r.derniere || ''} onChange={(v) => set({ derniere: v })} disabled={lecture} aria-label="Flacons dans la dernière caisse" data-bt-caisses-derniere="" /></Field></G>}
      {total !== null && !multi ? <p className="text-sm" data-bt-caisses-total={total}><span>Flacons concernés : </span><b className="num">{fmt(total)}</b></p> : null}
      {etat && nbC > etat.libres ? <Notice tone="warn"><span data-bt-caisses-libres={etat.libres}>{etat.libres > 0 ? `Seulement ${fmt(etat.libres)} caisse(s) libre(s) de cette référence à cette date : vérifiez le stock des caisses.` : 'Aucune caisse libre de cette référence à cette date : vérifiez le stock des caisses.'}</span></Notice> : null}
    </div> : null}
  </div>);
}
