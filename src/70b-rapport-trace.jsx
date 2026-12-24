/* ============ RAPPORT DE TRAÇABILITÉ MODULAIRE (0.129.0-alpha.1) : fenêtre, rendu, tableur, pièce d'audit ============
   Le rapport est calculé par le moteur (25c-rapports-trace.js) ; ici : le choix du point de départ, du modèle et des blocs,
   l'aperçu à imprimer (A4 paysage), le tableur (une feuille par bloc) et l'ajout aux pièces d'un audit. */
const RT_PREF_CLE = 'oenotrack-rapport-trace';
const rtPrefLire = () => { try { const x = JSON.parse(window.localStorage.getItem(RT_PREF_CLE) || 'null'); return x && typeof x === 'object' ? x : {}; } catch (e) { return {}; } };
const rtPrefEcrire = (x) => { try { window.localStorage.setItem(RT_PREF_CLE, JSON.stringify(x)); } catch (e) { /* ignoré */ } };
// détail d'une opération et nom d'une catégorie de document : fournis au moteur par l'interface
const rtOptsInterface = (db, R) => ({ resume: (o) => opSummary(db, R, o), docCat: (type, id) => docCatLabel(type, id) });
const rtColDroite = (c) => !!c && (c[1] === 'n' || c[1] === 'L' || c[1] === 'p');
// n° de lot, code, date : jamais coupé au trait d'union
const rtCourt = (v) => typeof v === 'string' && v.length <= 16 && !/\s/.test(v);

// 0.143.0-alpha.1 : perso = { P, filtresRef } → titres cliquables (colonnes, tri, filtres), période du rapport ; sans perso (pièce d'audit) : tel quel
function RtTable({ t, id, perso }) { if (perso && id) return <RtTablePerso t={t} id={id} perso={perso} />; return <RtTableNu t={t} />; }
function RtTablePerso({ t, id, perso }) { // perso.part : partie du rapport (un lot par page) — mêmes colonnes, filtres propres à chaque partie
  const cles0 = tabClesDe(t.cols.map((c) => c[0])); const T = useTableau(id, cles0); const [colonnesOuvert, setColonnesOuvert] = useState(false);
  perso.filtresRef.current[`${perso.part || ''}${id}`] = T.filtres; const x = rtTableReglee(t, T.reglage, T.filtres, perso.P);
  const libelles = {}; cles0.forEach((k, i) => { libelles[k] = t.cols[i][0]; });
  const valeurs = (k) => () => { const i = cles0.indexOf(k); return tabValeursDistinctes((t.rows || []).map((r) => rtCellule(r[i], t.cols[i]))); };
  if (!t.rows.length) return <div className="muted">{t.vide || 'Aucune donnée.'}</div>;
  return (<>
    <TabBarre T={T} n={x.rows.length} total={x.total} onColonnes={() => setColonnesOuvert(true)}><button type="button" className="linkish text-sm" data-tab-colonnes-ouvrir="" onClick={() => setColonnesOuvert(true)}>Colonnes, tri et filtres…</button></TabBarre>
    {!x.rows.length ? <div className="muted" data-tab-vide="">Aucune ligne pour cette période ou ces filtres.</div> : (<table className="rt-table" data-tab={id}><thead><tr>{x.cols.map((c, i) => <TabTh key={x.cles[i]} T={T} cle={x.cles[i]} label={c[0]} style={rtColDroite(c) ? { textAlign: 'right' } : undefined} valeurs={valeurs(x.cles[i])} onColonnes={() => setColonnesOuvert(true)}>{c[0]}</TabTh>)}</tr></thead>
      <tbody>{x.rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} style={rtColDroite(x.cols[j]) ? { textAlign: 'right', whiteSpace: 'nowrap' } : rtCourt(v) ? { whiteSpace: 'nowrap' } : undefined}>{rtCellule(v, x.cols[j])}</td>)}</tr>)}</tbody></table>)}
    {colonnesOuvert ? <TabColonnesSheet T={T} libelles={libelles} actions={[]} onClose={() => setColonnesOuvert(false)} /> : null}
  </>);
}
function RtTableNu({ t }) {
  if (!t.rows.length) return <div className="muted">{t.vide || 'Aucune donnée.'}</div>;
  return (<table className="rt-table"><thead><tr>{t.cols.map((c, i) => <th key={i} style={rtColDroite(c) ? { textAlign: 'right' } : undefined}>{c[0]}</th>)}</tr></thead>
    <tbody>{t.rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} style={rtColDroite(t.cols[j]) ? { textAlign: 'right', whiteSpace: 'nowrap' } : rtCourt(v) ? { whiteSpace: 'nowrap' } : undefined}>{rtCellule(v, t.cols[j])}</td>)}</tr>)}</tbody></table>);
}
// le rapport tel qu'il s'imprime : en-tête de l'exploitation, ce qui a été cherché, puis les blocs dans l'ordre du modèle
function RapportTraceRendu({ rap, sous, perso, noir }) {
  const { db: dbR } = useApp();
  const p = rap.perimetre || {}; const m = rap.modele || {}; const pret = RT_MODELES.some((x) => x.id === m.id);
  const R_ = [['Contenants :', rap.type === 'conts' && rap.depart ? rtContsDe(dbR, rap.depart.ids).length : 0], ['Lots du rapport :', p.cibles], ['Lots d’origine :', p.amont], ['Lots dérivés :', p.aval], ['Lots finis :', p.finis], ['Opérations :', p.ops], ['Ajouts d’intrants :', p.ajouts]];
  return (<>
    <ReportHead title={rap.titre} sub={sous || 'rapport de traçabilité'} noir={noir} />
    {rap.sous ? <p className="muted" style={{ marginTop: -6 }} translate="no" data-rt-sous="">{rap.sous}</p> : null}
    <div className="rt-resume" data-rt-resume="">
      <span><span>Modèle :</span> <b translate={pret ? undefined : 'no'}>{m.nom || 'Blocs choisis'}</b></span>
      {R_.filter((x) => x[1] > 0).map(([l, n]) => <span key={l}><span>{l}</span> <b>{fmt(n)}</b></span>)}
    </div>
    {rap.partiesTrop ? <p className="muted" data-rt-trop={rap.partiesTrop.n}>{`Rapport d’un seul tenant : ${fmt(rap.partiesTrop.n)} lots dans cette période, une page par lot jusqu’à ${rap.partiesTrop.max} lots. Choisissez une période plus courte.`}</p> : null}
    {(rap.parties || []).map((x, i) => <div key={i} className={cx('rt-partie rpt-item', i > 0 && 'pdf-break')} data-rt-partie={i}><h1 className="rt-partie-t">{x.titre}</h1>{x.sous ? <p className="muted" translate="no">{x.sous}</p> : null}<RtBlocsRendus rap={x} perso={perso ? { ...perso, part: `${i}#` } : null} /></div>)}
    {(rap.contexte || []).map((t, k) => <div key={k} className="rt-contexte" data-rt-contexte={k}>{t.titre ? <h3>{t.titre}</h3> : null}<RtTable t={t} id={rtTableId('ctx', k)} perso={perso} /></div>)}
    <RtBlocsRendus rap={rap} perso={perso} />
  </>);
}
function RtBlocsRendus({ rap, perso }) {
  return rap.blocs.map((b, i) => (<section key={b.id} className="rt-bloc" data-rt-bloc-rendu={b.id}><h2><span>{i + 1}. </span><span>{b.titre}</span></h2>
    <RtGraphes graphes={b.graphes} />
    {b.tables.map((t, k) => <div key={k} data-rt-table={k}>{t.titre ? <h3>{t.titre}</h3> : null}<RtTable t={t} id={rtTableId(b.id, k)} perso={perso} />{t.note ? <p className="muted" data-rt-note="">{t.note}</p> : null}</div>)}</section>));
}
// tableur : une feuille « Rapport » puis une feuille par bloc
async function rtExporterExcel(rap, db, toast) {
  try { await loadXlsx(); } catch (e) { /* message ci-dessous */ }
  if (!window.XLSX) { toast('Export Excel indisponible (bibliothèque non chargée, hors ligne ?).', 'bad'); return; }
  const wb = window.XLSX.utils.book_new();
  rtFeuilles(rap, { exploitation: (db.entreprise || {}).nom || '', date: todayISO() }).forEach((f) => {
    const ws = window.XLSX.utils.aoa_to_sheet(f.lignes); const n = Math.max(1, ...f.lignes.map((l) => l.length));
    ws['!cols'] = Array.from({ length: n }, (_, i) => ({ wch: clamp(Math.max(...f.lignes.slice(0, 80).map((l) => String(l[i] ?? '').length)) + 2, 8, 48) }));
    window.XLSX.utils.book_append_sheet(wb, ws, f.nom);
  });
  const buf = window.XLSX.write(wb, { bookType: 'xlsx', type: 'array' }); const nom = `${nomFichierPropre(`oenotrack-${rap.titre}-${todayISO()}`)}.xlsx`;
  const r = await saveFile(nom, buf, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); r.ok ? toast(`Export Excel : ${nom}`) : r.declined ? toast('Export annulé.') : toast(failMsg(r), 'bad');
}

// liste à cocher avec filtre (lots, lots finis et habillages)
function RtListe({ items, sel, setSel, nom, vide }) {
  const [q, setQ] = useState(''); const vus = items.filter((x) => !q.trim() || norm(`${x.label} ${x.sub || ''}`).includes(norm(q))); const MAX = 300;
  const tog = (id) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  return (<div>
    <div className="mb-2 flex flex-wrap gap-2"><input className="inp" style={{ flex: '1 1 160px', width: 'auto' }} placeholder="Filtrer…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filtrer la liste" data-rt-filtre="" />
      <Btn size="sm" onClick={() => setSel(uniq([...sel, ...vus.slice(0, MAX).map((x) => x.id)]))} data-rt-tout="">Tout cocher</Btn><Btn size="sm" onClick={() => setSel([])} data-rt-aucun="">Aucun</Btn></div>
    <div className="card max-h-64 overflow-y-auto p-2" data-rt-liste={nom}>{vus.length ? vus.slice(0, MAX).map((x) => (
      <label key={x.id} className="check-l flex cursor-pointer items-center gap-2 py-1 text-sm"><input type="checkbox" className="h-4 w-4" style={{ accentColor: 'var(--accent)' }} checked={sel.includes(x.id)} onChange={() => tog(x.id)} data-rt-element={x.id} />
        <span><span translate="no">{x.label}</span>{x.sub ? <span className="text-xs text-ink2" translate="no"> · {x.sub}</span> : null}</span></label>)) : <div className="text-sm text-ink2">{vide}</div>}
      {vus.length > MAX ? <div className="help">Les {MAX} premiers sont affichés : précisez le filtre.</div> : null}</div>
  </div>);
}

// enregistrer les blocs choisis comme modèle de l'exploitation (un modèle de même nom est mis à jour)
function RtModeleSheet({ def, courant, onClose, onFait }) {
  const { db, uid } = useApp(); const act = useActFiche(); const [nom, setNom] = useState(courant && !courant.pret ? courant.nom : ''); const [desc, setDesc] = useState(courant && !courant.pret ? courant.desc : '');
  const cle = (t) => norm(String(t || '')).trim(); const meme = rtModelesExpl(db).find((m) => cle(m.nom) === cle(nom)) || null;
  const ok = () => { const r = act((d) => rtModeleSave(d, { nom, desc, ...def }, meme ? meme.id : null, uid), meme ? 'Modèle mis à jour.' : 'Modèle enregistré.'); if (r && r.ok) { onFait(r.id); onClose(); } };
  return (<Sheet title="Enregistrer comme modèle" sub="Pour toute l’équipe" onClose={onClose} footer={<><Btn onClick={onClose}>Annuler</Btn><Btn kind="primary" onClick={ok} data-rt-modele-ok="">{meme ? 'Mettre à jour le modèle' : 'Enregistrer le modèle'}</Btn></>}>
    <div className="space-y-3" data-rt-modele-form="">
      <Field label="Nom du modèle" champ="nom"><input className="inp" value={nom} maxLength={RT_NOM_MAX} onChange={(e) => setNom(e.target.value)} aria-label="Nom du modèle" data-rt-modele-nom="" /></Field>
      <Field label="Description (facultative)"><input className="inp" value={desc} maxLength={RT_DESC_MAX} onChange={(e) => setDesc(e.target.value)} aria-label="Description du modèle" /></Field>
      <p className="help">{def.blocs.length} bloc(s) dans l’ordre choisi. Un modèle qui porte déjà ce nom est mis à jour.</p>
    </div>
  </Sheet>);
}
// ajouter le rapport aux pièces d'un audit en cours : il se communique ensuite depuis l'audit (lien, fichiers ou sur place)
function RtAuditSheet({ rap, def, aid0, onClose }) {
  const { db, R, uid } = useApp(); const act = useActFiche(); const A = (db.audits || []).filter((a) => a && a.id && a.statut !== 'clos'); const [aid, setAid] = useState(aid0 && A.some((a) => a.id === aid0) ? aid0 : A.length === 1 ? A[0].id : '');
  const ok = () => { const r = act((d) => auditRapportAjouter(d, aid, { titre: rap.titre, depart: def.depart, modele: def.modele }, uid, R), 'Rapport ajouté aux pièces de l’audit : communiquez-le depuis l’audit.'); if (r && r.ok) onClose(true); };
  return (<Sheet title="Ajouter aux pièces d’un audit" sub={rap.titre} onClose={() => onClose(false)} footer={<><Btn onClick={() => onClose(false)}>Annuler</Btn><Btn kind="primary" disabled={!aid} onClick={ok} data-rt-audit-ok="">Ajouter aux pièces</Btn></>}>
    <div className="space-y-2" data-rt-audit-choix="">
      {A.length ? A.map((a) => <label key={a.id} className="flex cursor-pointer items-center gap-2 py-1 text-sm"><input type="radio" name="rt-audit" checked={aid === a.id} onChange={() => setAid(a.id)} data-rt-audit-id={a.id} /><span translate="no">{a.nom}</span><span className="text-xs text-ink2">{fmtDate(a.debut)} – {fmtDate(a.fin)}</span></label>)
        : <Notice tone="info">Aucun audit en cours : créez-en un dans Traçabilité › Mode audit.</Notice>}
      <p className="help">Le rapport est recalculé à chaque communication : il suit les corrections faites entre-temps.</p>
    </div>
  </Sheet>);
}

function RapportTraceDialog({ init, onClose }) {
  const { db, R, toast, camp, uid } = useApp(); const lect = useLectureSeule('trace'); const suppr = useSupprimer();
  const rtTp = useTableau('rapport-trace', [], { dates: true, periodeDefaut: 'tout' }); const rtFiltresRef = useRef({}); // 0.143.0-alpha.1 : période et filtres des tableaux du rapport
  const i0 = init || {}; const d0 = i0.depart || {}; const pref = useMemo(rtPrefLire, []);
  const M = useMemo(() => rtModeles(db), [db]);
  const [dt, setDt] = useState(RT_DEPARTS.some((x) => x.id === d0.type) ? d0.type : 'lots');
  const [ids, setIds] = useState(() => (d0.type === 'lots' && Array.isArray(d0.ids) ? d0.ids.slice() : []));
  const [fIds, setFIds] = useState(() => (d0.type === 'finis' ? [...(d0.finis || []).map((x) => `f:${x}`), ...(d0.habs || []).map((x) => `h:${x}`)] : []));
  const [cIds, setCIds] = useState(() => (d0.type === 'conts' && Array.isArray(d0.ids) ? d0.ids.slice() : [])); // 0.171.0-alpha.1 : contenants
  const [tous, setTous] = useState(false);
  const [du, setDu] = useState(d0.du || (camp && camp.debut) || ''); const [au, setAu] = useState(d0.au || (camp && camp.fin && camp.fin < todayISO() ? camp.fin : todayISO())); const [cid, setCid] = useState(d0.du ? '' : (camp && camp.id) || '');
  const [pid, setPid] = useState(d0.produitId || ''); const [arrs, setArrs] = useState(() => (Array.isArray(d0.arrivageIds) ? d0.arrivageIds.slice() : []));
  const libre = i0.modeleLibre ? rtModeleNorm(i0.modeleLibre) : null; const m0 = libre && libre.blocs.length ? { ...libre, id: '' } : M.find((m) => m.id === (i0.modele || (d0.type === 'conts' ? 'contenant' : pref.modele))) || M[0];
  const [mid, setMid] = useState(m0.id); const [blocs, setBlocs] = useState(m0.blocs.slice()); const [amont, setAmont] = useState(m0.amont); const [aval, setAval] = useState(m0.aval);
  const [parLot, setParLot] = useState(!!m0.parLot); const [sansGraphes, setSansGraphes] = useState(!!m0.sansGraphes); const [colOff, setColOff] = useState(m0.colonnesOff || {}); const [colOrdre, setColOrdre] = useState(m0.colonnesOrdre || {}); const [colBloc, setColBloc] = useState(null); // 0.171.0-alpha.1 ; ordre des colonnes : 0.183.0-alpha.1
  const [rap, setRap] = useState(null); const [err, setErr] = useState(null); const [dlg, setDlg] = useState(null);
  const ref = useRef(null);
  const courant = M.find((m) => m.id === mid) || null;
  const modifie = !!courant && (courant.blocs.join() !== blocs.join() || courant.amont !== amont || courant.aval !== aval || courant.parLot !== parLot || courant.sansGraphes !== sansGraphes || JSON.stringify(courant.colonnesOff) !== JSON.stringify(rtColonnesOffNorm(colOff)) || JSON.stringify(courant.colonnesOrdre) !== JSON.stringify(rtColonnesOffNorm(colOrdre)));
  const choisir = (m) => { setMid(m.id); setBlocs(m.blocs.slice()); setAmont(m.amont); setAval(m.aval); setParLot(m.parLot); setSansGraphes(m.sansGraphes); setColOff(m.colonnesOff); setColOrdre(m.colonnesOrdre || {}); if (m.id !== 'contenant') rtPrefEcrire({ ...rtPrefLire(), modele: m.id }); setErr(null); };
  // contenants : leur modèle est proposé tant que celui d'avant n'a pas été retouché
  const choisirDepart = (id) => { setDt(id); setErr(null); if (modifie) return; if (id === 'conts' && mid !== 'contenant') choisir(M.find((m) => m.id === 'contenant') || M[0]); else if (id !== 'conts' && mid === 'contenant') choisir(M.find((m) => m.id === rtPrefLire().modele) || M[0]); };
  const tog = (id) => setBlocs(blocs.includes(id) ? blocs.filter((x) => x !== id) : [...blocs, id]);
  const bouger = (id, sens) => { const i = blocs.indexOf(id); const j = i + sens; if (i < 0 || j < 0 || j >= blocs.length) return; const L = blocs.slice(); L[i] = L[j]; L[j] = id; setBlocs(L); };
  const lots = useMemo(() => (dt === 'lots' ? (tous ? rtChoixLotsTous(db, R) : rtChoixLots(db, R, ids)) : []), [db, R, dt, tous, ids.length ? 1 : 0]);
  const finis = useMemo(() => (dt === 'finis' ? rtChoixFinis(db) : []), [db, dt]);
  const conts = useMemo(() => (dt === 'conts' ? rtChoixConts(db, R, cIds) : []), [db, R, dt]);
  const intrants = useMemo(() => (dt === 'intrant' ? rtChoixIntrants(db, R) : []), [db, R, dt]);
  const prod = intrants.find((p) => p.id === pid) || null;
  const depart = dt === 'lots' ? { type: 'lots', ids } : dt === 'conts' ? { type: 'conts', ids: cIds } : dt === 'finis' ? rtDepartFinis(fIds) : dt === 'periode' ? { type: 'periode', du, au, ...(cid ? { campagne: (db.campagnes.find((c) => c.id === cid) || {}).nom || '' } : {}) } : { type: 'intrant', produitId: pid, arrivageIds: arrs };
  const modele = { id: modifie ? '' : mid, nom: courant && !modifie ? courant.nom : libre && !courant ? libre.nom : '', blocs, amont, aval, parLot, sansGraphes, colonnesOff: colOff, colonnesOrdre: colOrdre };
  const apercu = () => { const r = rtConstruire(db, R, depart, modele, rtOptsInterface(db, R)); if (!r.ok) { setErr(r); return; } setErr(null); setRap(r); };
  useEffect(() => { if (i0.direct) apercu(); }, []); // 0.171.0-alpha.1 : ouvert depuis une cuve ou un audit
  // 0.183.0-alpha.1 : mise en page du rapport (papier, marges, en-tête répété…) — sans réglage, l'impression d'avant
  const boiteRef = useRef(null); const mp = useMiseEnPage('rapport', ref, boiteRef, rap ? rap.titre : '', 'paysage', rap ? rap.titre : 'Rapport de traçabilité');
  const out = useReportOutput(ref, rap ? `oenotrack-${rap.titre}-${todayISO()}` : 'oenotrack-rapport', { orientation: 'paysage', numeros: true, ...mp.sortie });
  const audits = (db.audits || []).filter((a) => a && a.statut !== 'clos');
  const campagne = (id) => { setCid(id); const c = db.campagnes.find((x) => x.id === id); if (c) { setDu(c.debut || ''); setAu(c.fin && c.fin < todayISO() ? c.fin : todayISO()); } };
  const supprimer = (m) => suppr(`Supprimer le modèle « ${m.nom} » ?`, (d) => rtModeleDelete(d, m.id), 'Modèle supprimé.', { corps: 'Les rapports déjà imprimés et les rapports préparés pour un audit ne changent pas.', apres: () => { if (mid === m.id) choisir(M[0]); } });
  const nSel = dt === 'lots' ? ids.length : dt === 'finis' ? fIds.length : dt === 'conts' ? cIds.length : 0;
  return (
    <Sheet wide title="Rapport de traçabilité" sub={rap ? rap.titre : 'Point de départ, modèle et blocs du rapport'} onClose={onClose}
      footer={rap ? <><Btn onClick={() => setRap(null)} className="mr-auto" data-rt-retour="">← Modifier le rapport</Btn>
        {!lect ? <Btn onClick={() => setDlg('audit')} disabled={!audits.length} title={audits.length ? 'Ajouter ce rapport aux pièces d’un audit en cours' : 'Aucun audit en cours'} data-rt-audit="">📎 Pièce d’audit…</Btn> : null}
        <Btn onClick={() => rtExporterExcel(rtRapportRegle(rap, (id) => tabReglageApp(db, uid, id), rtFiltresRef.current, rtTp.P), db, toast)} title="Tableur : une feuille par bloc" data-rt-excel="">⬇ Exporter (Excel)</Btn><BoutonsSortie out={out} /></>
        : <><Btn onClick={onClose}>Annuler</Btn><Btn kind="primary" onClick={apercu} data-rt-apercu="">Aperçu du rapport</Btn></>}>
      {!rap ? (
        <div className="space-y-5" data-rt-composer="">
          <section data-rt-departs="">
            <h3 className="sec-t mb-2 text-lg font-semibold">1. Point de départ</h3>
            <div className="mb-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Point de départ du rapport">{RT_DEPARTS.map((x) => <button key={x.id} type="button" role="radio" aria-checked={dt === x.id} className={cx('btn', dt === x.id && 'btn-primary')} onClick={() => choisirDepart(x.id)} title={x.aide} data-rt-depart={x.id}><span>{x.icone}</span> <span>{x.label}</span></button>)}</div>
            {dt === 'lots' ? <div data-champ="ids"><RtListe items={lots} sel={ids} setSel={setIds} nom="lots" vide="Aucun lot." />
              <div className="mt-2"><Check checked={tous} onChange={setTous} label="Aussi les lots qui ne sont plus en cave (assemblés, tirés, sortis)" /></div>
              <p className="help">{nSel} lot(s) coché(s). Les lots d’origine et les lots dérivés s’ajoutent selon les options du modèle.</p></div> : null}
            {dt === 'finis' ? <div data-champ="ids"><RtListe items={finis} sel={fIds} setSel={setFIds} nom="finis" vide="Aucun lot fini ni habillage." />
              <p className="help">{nSel} élément(s) coché(s). Le rapport remonte du flacon aux raisins : lot de tirage ou de mise, vins d’origine, liqueurs et levains reçus.</p></div> : null}
            {dt === 'conts' ? <div data-champ="ids"><RtListe items={conts} sel={cIds} setSel={setCIds} nom="conts" vide="Aucun contenant." />
              <p className="help">{nSel} contenant(s) coché(s). Le rapport montre ce qu’ils contiennent, d’où vient ce vin et tout ce qui s’est fait sur eux.</p></div> : null}
            {dt === 'periode' ? <div className="grid3" data-rt-periode="">
              <Field label="Campagne"><SI plain value={cid} onChange={campagne} options={[{ value: '', label: '— autre période —' }, ...db.campagnes.map((c) => ({ value: c.id, label: c.nom || c.id }))]} aria-label="Campagne du rapport" data-rt-campagne="" /></Field>
              <Field label="Du" champ="du"><input type="date" className="inp" value={du} onChange={(e) => { setDu(e.target.value); setCid(''); }} aria-label="Début de la période" data-rt-du="" /></Field>
              <Field label="Au" champ="au"><input type="date" className="inp" value={au} onChange={(e) => { setAu(e.target.value); setCid(''); }} aria-label="Fin de la période" data-rt-au="" /></Field>
            </div> : null}
            {dt === 'intrant' ? <div className="space-y-2" data-rt-intrant="">
              <Field label="Produit" champ="produitId"><span data-rt-produit=""><SI value={pid} onChange={(v) => { setPid(v); setArrs([]); }} options={[{ value: '', label: '— choisir —' }, ...intrants.map((p) => ({ value: p.id, label: p.nom }))]} aria-label="Produit recherché" /></span></Field>
              {prod ? <div className="card max-h-52 overflow-y-auto p-2" data-rt-arrivages="">{prod.lots.map((a) => (
                <label key={a.id} className="check-l flex cursor-pointer items-center gap-2 py-1 text-sm"><input type="checkbox" className="h-4 w-4" style={{ accentColor: 'var(--accent)' }} checked={arrs.includes(a.id)} onChange={() => setArrs(arrs.includes(a.id) ? arrs.filter((x) => x !== a.id) : [...arrs, a.id])} data-rt-arrivage={a.id} />
                  <span><span translate="no">{a.numLot || '—'}</span><span className="text-xs text-ink2"> · <span>reçu le</span> {fmtDate(a.date)}{a.dluo ? <> · <span>DDM</span> {fmtDate(a.dluo)}</> : null}{a.utilise ? null : <> · <span>jamais utilisé</span></>}</span></span></label>))}</div> : null}
              <p className="help">Sans lot coché, tous les lots du fournisseur de ce produit sont cherchés.</p>
            </div> : null}
          </section>
          <section data-rt-modeles="">
            <h3 className="sec-t mb-2 text-lg font-semibold">2. Modèle</h3>
            <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,220px),1fr))' }}>{M.map((m) => (
              <div key={m.id} className={cx('card rt-modele p-3', mid === m.id && 'actif')} data-rt-modele-carte={m.id}>
                <button type="button" className="w-full text-left" aria-pressed={mid === m.id} onClick={() => choisir(m)} data-rt-modele={m.id}>
                  <div className="font-semibold">{m.pret ? <><span>{m.icone}</span> <span>{m.nom}</span></> : <span translate="no">{m.nom}</span>}{m.pret ? null : <span className="chip ml-2">de l’exploitation</span>}</div>
                  <div className="mt-1 text-sm text-ink2" translate={m.pret ? undefined : 'no'}>{m.desc}</div>
                  <div className="mt-1 text-xs text-ink2">{m.blocs.length} bloc(s)</div></button>
                {!m.pret && !lect ? <div className="mt-2 text-right"><Btn size="sm" kind="danger" onClick={() => supprimer(m)} data-rt-modele-supprimer={m.id}>Supprimer…</Btn></div> : null}
              </div>))}</div>
          </section>
          <section data-rt-blocs="">
            <h3 className="sec-t mb-2 text-lg font-semibold">3. Blocs du rapport {modifie ? <span className="chip chip-accent ml-2" data-rt-modifie="">modèle modifié</span> : null}</h3>
            <div className="card p-2" data-champ="blocs">{[...blocs.map((id) => rtBloc(id)).filter(Boolean), ...RT_BLOCS.filter((b) => !blocs.includes(b.id))].map((b) => { const i = blocs.indexOf(b.id); const on = i >= 0; return (
              <div key={b.id} className={cx('flex items-start gap-2 py-1', !on && 'estompe')} data-rt-bloc={b.id} data-rt-bloc-coche={on ? 'oui' : 'non'}>
                <label className="check-l flex min-w-0 flex-1 cursor-pointer items-start gap-2 text-sm"><input type="checkbox" className="mt-1 h-4 w-4" style={{ accentColor: 'var(--accent)' }} checked={on} onChange={() => tog(b.id)} data-rt-bloc-case={b.id} />
                  <span><span className="font-semibold">{on ? `${i + 1}. ` : ''}</span><span className="font-semibold">{b.label}</span><span className="block text-xs text-ink2">{b.aide}</span></span></label>
                {on ? <span className="flex shrink-0 gap-1"><Btn size="sm" onClick={() => setColBloc(b)} title="Colonnes à imprimer" aria-label={`Colonnes du bloc ${b.court}`} data-rt-bloc-colonnes={b.id}>Colonnes{(() => { const n = Object.keys(colOff).filter((k) => k.startsWith(`${b.id}|`)).reduce((x, k) => x + colOff[k].length, 0); return n ? <span data-rt-colonnes-n={n}>{` −${n}`}</span> : null; })()}{Object.keys(colOrdre).some((k) => k.startsWith(`${b.id}|`)) ? <span data-rt-colonnes-ordre={b.id}> ⇅</span> : null}</Btn><Btn size="sm" disabled={i === 0} onClick={() => bouger(b.id, -1)} aria-label={`Monter le bloc ${b.court}`} data-rt-bloc-monter={b.id}>↑</Btn><Btn size="sm" disabled={i === blocs.length - 1} onClick={() => bouger(b.id, 1)} aria-label={`Descendre le bloc ${b.court}`} data-rt-bloc-descendre={b.id}>↓</Btn></span> : null}
              </div>); })}</div>
            {dt !== 'intrant' ? <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2" data-rt-options="">
              <label className="check-l inline-flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" style={{ accentColor: 'var(--accent)' }} checked={amont} onChange={(e) => setAmont(e.target.checked)} data-rt-amont="" /><span>Inclure les lots d’origine (en amont)</span></label>
              <label className="check-l inline-flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" style={{ accentColor: 'var(--accent)' }} checked={aval} onChange={(e) => setAval(e.target.checked)} data-rt-aval="" /><span>Inclure les lots dérivés (en aval)</span></label>
            </div> : <p className="help mt-3">Rappel de lot : le rapport suit toujours les lots dérivés et les lots finis ; les blocs des intrants ne montrent que le produit cherché.</p>}
            <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2" data-rt-options-page="">
              {RT_PARTIES_DEPARTS.includes(dt) ? <label className="check-l inline-flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" style={{ accentColor: 'var(--accent)' }} checked={parLot} onChange={(e) => setParLot(e.target.checked)} data-rt-parlot="" /><span>{dt === 'conts' ? 'Un contenant par page' : dt === 'finis' ? 'Un lot fini par page' : 'Un lot par page'}</span></label> : null}
              {blocs.includes('composition') ? <label className="check-l inline-flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" style={{ accentColor: 'var(--accent)' }} checked={!sansGraphes} onChange={(e) => setSansGraphes(!e.target.checked)} data-rt-graphiques="" /><span>Graphiques de composition</span></label> : null}
            </div>
            {!lect ? <div className="mt-3"><Btn onClick={() => setDlg('modele')} disabled={!blocs.length} data-rt-modele-enregistrer="">💾 Enregistrer comme modèle…</Btn></div> : null}
          </section>
          {err ? <div data-rt-erreur={err.champ || ''}><Notice tone="bad">{err.msg}</Notice></div> : null}
        </div>
      ) : (
        <><div className="no-print mb-2 flex flex-wrap items-center gap-2" data-rt-tableaux-periode=""><span className="text-sm text-ink2">Période des tableaux :</span><TabPeriodeChoix T={rtTp} /></div>
        <MiseEnPagePanneau mp={mp} />
        <div className="fiche-scroll" ref={boiteRef}><MiseEnPageApercu mp={mp}><div ref={ref} className={cx('report rt-report', ...mp.classes)} style={mp.style} data-rt-rapport={rap.type}><RapportTraceRendu rap={rap} noir={mp.noir} perso={{ P: rtTp.P, filtresRef: rtFiltresRef }} /></div></MiseEnPageApercu></div></>
      )}
      {dlg === 'modele' ? <RtModeleSheet def={{ blocs, amont, aval, parLot, sansGraphes, colonnesOff: colOff, colonnesOrdre: colOrdre }} courant={courant} onClose={() => setDlg(null)} onFait={(id) => { setMid(id); rtPrefEcrire({ ...rtPrefLire(), modele: id }); }} /> : null}
      {colBloc ? <RtColonnesSheet bloc={colBloc} depart={depart} modele={modele} off={colOff} setOff={setColOff} ordre={colOrdre} setOrdre={setColOrdre} onClose={() => setColBloc(null)} /> : null}
      {dlg === 'audit' && rap ? <RtAuditSheet rap={rap} def={{ depart: rap.depart, modele: rap.modele }} aid0={i0.auditId} onClose={() => setDlg(null)} /> : null}
    </Sheet>
  );
}
