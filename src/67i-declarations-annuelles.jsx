/* Œnotrack 0.192.0-alpha.1 — Registres › « 📅 Annuelles » (documents expérimentaux : inventaire annuel, stock au 31 juillet, clôture
   annuelle) et « 🌿 Bilan bio » (bilan matière par revendication, toujours disponible). Moteurs : 16nc-declarations-annuelles.js et
   25i-bilan-bio.js. DeclarationsAnnuellesVue({ quoi }) : quoi = dai | stock | cloture (absent : le premier document activé). */

const daVol = (l) => drHLTexte(l);
const daChampHL = (l) => (l === null || l === undefined ? '' : drHLTxt(l));
const daEnLitres = (v) => (hasNum(v) ? Math.round(num(v) * 1000) / 10 : '');
const daMoisFins = () => Array.from({ length: 12 }, (_, i) => { const f = drmFinMois(`2025-${String(i + 1).padStart(2, '0')}`); return { value: f.slice(5), label: `${f.slice(8)}/${f.slice(5, 7)}` }; });
const DA_MENTIONS = { dai: DA_MENTION, stock: DA_MENTION_STOCK, cloture: DA_MENTION_CLOTURE };

function DeclarationsAnnuellesVue({ quoi }) {
  const { db, nav } = useApp(); const A = daActifs(db); const voulu = (id) => (A.some((x) => x.id === id) ? id : (A[0] || {}).id);
  const [q, setQ] = useState(voulu(quoi || (nav && nav.sub2))); useEffect(() => { if (quoi || (nav && nav.sub2 && daDef(nav.sub2))) setQ(voulu(quoi || nav.sub2)); }, [quoi, nav]);
  if (!A.length) return <Empty>Aucun document annuel activé : un administrateur les active dans Paramètres › Documents expérimentaux.</Empty>;
  const def = daDef(voulu(q));
  return (<div className="space-y-4" data-annuelles={def.id}>
    {A.length > 1 ? <div className="flex flex-wrap gap-2" role="tablist" aria-label="Documents annuels">{A.map((x) => <button key={x.id} type="button" role="tab" aria-selected={x.id === def.id} className={cx('btn btn-sm', x.id === def.id && 'btn-primary')} onClick={() => setQ(x.id)} data-annuelles-choix={x.id}>{x.court}</button>)}</div> : null}
    <DocExpBandeau id={def.doc} />
    <DaDocument key={def.id} def={def} />
  </div>);
}

function DaReglageLigne({ lect }) {
  const { db, act, uid } = useApp(); const r = daReglage(db); const set = (p) => act((x) => daReglageSet(x, p, uid), 'Exercice réglé.'); const M = daMoisFins(); const O = M.some((x) => x.value === r.cloture) ? M : [...M, { value: r.cloture, label: `${r.cloture.slice(3)}/${r.cloture.slice(0, 2)}` }];
  return (<div className="flex flex-wrap items-end gap-3" data-da-reglage={r.type}>
    <Field label="Qui déclare" champ="type"><SI plain value={r.type} onChange={(v) => set({ type: v })} options={DA_TYPES.map((t) => ({ value: t.id, label: t.label }))} disabled={lect} aria-label="Qui déclare" data-da-type="" /></Field>
    <Field label="Clôture de l’exercice" champ="cloture" help={r.type === 'negociant' ? undefined : 'Fixée au 31 juillet pour un récoltant ou une cave coopérative.'}><SI plain value={r.cloture} onChange={(v) => set({ cloture: v })} options={O} disabled={lect || r.type !== 'negociant'} aria-label="Clôture de l’exercice" data-da-cloture="" /></Field>
    <Field label="Taux de pertes" champ="taux" help="Taux global : option à déclarer à la douane avant la campagne."><SI plain value={r.taux} onChange={(v) => set({ taux: v })} options={DA_REGIMES.filter((x) => ['detail', 'global'].includes(x.id)).map((x) => ({ value: x.id, label: x.label }))} disabled={lect} aria-label="Taux de pertes" data-da-taux="" /></Field>
  </div>);
}

function DaDocument({ def }) {
  const { db, act, uid, toast } = useApp(); const lect = useLectureSeule('registres'); const lectP = useLectureSeule('params'); const supprimer = useSupprimer(); const auj = todayISO(); const stock = def.id === 'stock';
  const annees = useMemo(() => { const L = stock ? daAnnees(db, auj).filter((a) => `${a}-07-31` >= ((db.ops || []).filter((o) => o && isoOK(o.date)).map((o) => o.date).sort()[0] || auj)) : daAnnees(db, auj); return uniq([...L, ...daDecls(db).filter((d) => d.quoi === def.id).map((d) => Number(d.fin.slice(0, 4)))]).sort((a, b) => b - a); }, [db, def.id]);
  const fin = (a) => (stock ? `${a}-07-31` : daExercice(db, a).fin); const [a0, setA] = useState(annees.find((a) => fin(a) < auj) || annees[0]); const a = annees.includes(a0) ? a0 : annees[0]; const d = daDeclPour(db, def.id, fin(a)); const depose = !!d && d.statut === 'deposee';
  const L = useMemo(() => (d ? daLignes(db, d) : []), [db, d]); const alertes = useMemo(() => (d && !depose ? daAlertes(db, d, L) : []), [db, d, L]); const exclus = useMemo(() => daStockExclus(db, d), [db, d]);
  const [imp, setImp] = useState(false); const [dep, setDep] = useState(null); const [motif, setMotif] = useState(null); const [det, setDet] = useState(''); const ech = daEcheance(def.id, fin(a)); const enCours = fin(a) >= auj; const nInv = d && !stock ? daInventairesSaisis(db, d) : 0; const ferme = lect || depose; const vue = L.find((x) => x.k === det);
  return (<>
    {stock ? null : <DaReglageLigne lect={lectP} />}
    <div className="flex flex-wrap items-end gap-3">
      <Field label={stock ? 'Stock au 31 juillet' : 'Exercice clos en'}><SI plain value={String(a)} onChange={(v) => setA(num(v))} options={annees.map((x) => ({ value: String(x), label: String(x) }))} aria-label={stock ? 'Année du stock' : 'Exercice clos en'} data-da-annee="" /></Field>
      <p className="help max-w-2xl">{DA_MENTIONS[def.id]}</p>
    </div>
    <p className="text-sm" data-da-echeance={ech}>{stock ? null : <span>{`Du ${fmtDate(daExercice(db, a).debut)} au ${fmtDate(fin(a))}.`}</span>} {ech ? <span>{`Date limite calculée : ${fmtDate(ech)} (à vérifier).`}</span> : null} {enCours ? <span>Période en cours : valeurs provisoires.</span> : null}</p>
    <DeclDoublesBloc coll="declarationsAnnuelles" d={d} lect={lect} />
    <Sec title={<><span>{def.label}</span>{' '}<span translate="no">{a}</span></>} data-da-document={d ? d.statut : 'aucun'}
      right={d ? <>
        <Chip tone={depose ? 'ok' : 'info'} data-da-statut={d.statut}>{depose ? `Figé le ${fmtDate(d.deposeLe)}${d.reference ? ` · ${d.reference}` : ''}` : 'Brouillon'}</Chip>
        <Btn onClick={() => setImp(true)} data-da-imprimer="">🖨 Imprimer</Btn>
        <Btn onClick={() => drExporterExcel(daFeuilles(db, d), `${def.fichier}-${a}`, toast, def.doc)} data-da-tableur="">⬇ Exporter (Excel)</Btn>
        {lect ? null : depose ? <Btn onClick={() => setMotif('')} data-da-rouvrir="">Rouvrir…</Btn> : <>
          <Btn kind="primary" onClick={() => setDep({ deposeLe: auj, reference: '' })} data-da-deposer="">{def.id === 'cloture' ? 'Clore l’exercice…' : 'Marquer déposée…'}</Btn>
          <LigneActions titre={d.numero} onSupprimer={() => supprimer('Supprimer ce brouillon ?', (x) => daDeclDelete(x, d.id), 'Brouillon supprimé.')} /></>}
      </> : null}>
      {d ? <div className="space-y-3">
        {stock ? null : <div className="flex flex-wrap items-end gap-3">
          <Field label="Date de l’inventaire" champ="dateInventaire" help={nInv ? `${nInv} inventaire(s) saisi(s) entre cette date et la clôture : repris ci-dessous.` : 'Aucun inventaire saisi entre cette date et la clôture : écrivez le stock réel de chaque produit.'}><DI value={d.dateInventaire} onChange={(v) => { if (v) act((x) => daDeclInfos(x, d.id, { dateInventaire: v }, uid)); }} disabled={ferme} aria-label="Date de l’inventaire" data-da-date-inventaire="" /></Field>
          <span data-da-inventaires={nInv} /></div>}
        {L.length ? (stock ? <DaStockTable d={d} L={L} lect={ferme} /> : <DaTable d={d} L={L} lect={ferme} onDetail={setDet} />) : <Empty>{stock ? 'Aucun stock à cette date : rien à déclarer.' : 'Aucun produit pour cet exercice.'}</Empty>}{L.length ? <DrmMentions M={daMentions(db, d)} /> : null}
        {exclus.length ? <p className="help" data-da-exclus={exclus.length}><span>Issus des raisins de la même année, non comptés :</span> <span translate="no">{exclus.map((x) => (lotById(db, x) || {}).code || x).join(', ')}</span></p> : null}
        {alertes.length ? <Notice tone="warn" title="Points à vérifier"><ul className="list-disc pl-5" data-da-alertes={alertes.length}>{alertes.map((x, i) => <li key={i} data-da-alerte={`${x.ligne}:${x.k}`}><span translate="no">{x.nom}</span>{' : '}<span>{x.msg}</span></li>)}</ul></Notice> : null}
        <DaSignature d={d} lect={ferme} />
        {def.id === 'dai' ? <p className="help">Un compte de capsules représentatives de droits (CRD) entre aussi dans l’inventaire annuel : Œnotrack ne le tient pas.</p> : null}
        {(d.historique || []).length ? <p className="help" data-da-historique="">{`Déjà figé ${d.historique.length} fois, puis rouvert : ${d.historique.map((h) => `${h.reference || '—'} (${fmtDate(h.deposeLe)}) — ${h.motif}`).join(' ; ')}`}</p> : null}
      </div> : <div className="space-y-2" data-da-apercu="">
        <p className="help">{stock ? 'Vins et moûts détenus le 31 juillet, par produit et par site, d’après votre journal.' : def.id === 'dai' ? 'Pour chaque produit de la DRM : stock théorique, stock réel, écart et pertes de l’exercice.' : 'Pour chaque produit de la DRM : ouverture, entrées, sorties, pertes, stock réel et report.'}</p>
        {lect ? null : <Btn kind="primary" onClick={() => act((x) => ddAppareil(x, 'declarationsAnnuelles', daDeclCreer(x, def.id, a, uid), appareilInfo().nom), 'Brouillon préparé.')} data-da-creer="">{`Préparer ${a}`}</Btn>}
      </div>}
    </Sec>
    {imp && d ? <DaSheet def={def} d={d} L={L} onClose={() => setImp(false)} /> : null}
    {vue ? <DaDetailSheet d={d} x={vue} lect={ferme} onClose={() => setDet('')} /> : null}
    {dep ? <FormSheet title={def.id === 'cloture' ? 'Clore l’exercice' : 'Déclaration déposée'} sub="Le document est figé tel quel ; une correction passe par une réouverture motivée. Rien n’est envoyé." onClose={() => setDep(null)} onSave={() => { const r = act((x) => daDeclDeposer(x, d.id, dep, uid), 'Document figé.'); if (r && r.ok) setDep(null); }}>
      <G><Field label={def.id === 'cloture' ? 'Clos le' : 'Déposée le'} champ="deposeLe"><DI value={dep.deposeLe} onChange={(v) => setDep({ ...dep, deposeLe: v })} aria-label="Date du dépôt" /></Field>
        {def.id === 'cloture' ? null : <Field label="Référence du dépôt" champ="reference"><TI value={dep.reference} onChange={(v) => setDep({ ...dep, reference: v })} aria-label="Référence du dépôt" translate="no" data-da-reference="" /></Field>}</G>
    </FormSheet> : null}
    {motif !== null ? <FormSheet title="Rouvrir le document" onClose={() => setMotif(null)} onSave={() => { const r = act((x) => daDeclRouvrir(x, d.id, motif, uid), 'Document rouvert.'); if (r && r.ok) setMotif(null); }}>
      <Field label="Motif de la réouverture" champ="motif"><TA value={motif} onChange={setMotif} rows={2} aria-label="Motif de la réouverture" data-da-motif="" /></Field>
    </FormSheet> : null}
  </>);
}
function DaSignature({ d, lect }) {
  const { act, uid } = useApp(); const set = (k, v) => act((x) => daDeclInfos(x, d.id, { [k]: v }, uid));
  return (<G>{[['faitA', 'Fait à'], ['signataire', 'Signataire'], ['notes', 'Notes']].map(([k, l]) => <Field key={k} label={l}>{lect ? <span translate="no">{d[k] || '—'}</span> : <DrTexte value={d[k] || ''} onChange={(v) => set(k, v)} aria-label={l} translate="no" data-da-info={k} />}</Field>)}</G>);
}
const daNomLigne = (x) => (x.libelle ? <span translate="no">{x.libelle}</span> : <span className="text-warn">Lots non rattachés à un produit</span>);
// stock réel : inventaire saisi, valeur écrite, ou repris du stock théorique d'un geste
function DaReel({ d, x, lect }) {
  const { act, uid } = useApp(); const set = (v) => act((y) => daDeclValeur(y, d.id, x.k, 'reel', v, uid));
  if (lect) return <span className="num">{x.reel === null ? '—' : daVol(x.reel)}</span>;
  return (<span className="inline-flex items-center gap-1"><NIB valeur={daChampHL(x.reel)} onValide={(v) => { const n = daEnLitres(v); if (n === '' ? x.corrige.reel : x.reel === null || Math.abs(n - x.reel) >= 1) set(n); }} aria-label={`Stock réel — ${x.libelle || 'lots non rattachés'} (hL)`} className="inp num w-24" data-champ={`v:${x.k}:reel`} data-da-reel={x.k} />
    {x.corrige.reel ? <button type="button" className="linkish" title="Revenir à la valeur calculée" aria-label="Revenir à la valeur calculée" onClick={() => set('')} data-da-recalculer={`${x.k}:reel`}>↺</button> : <button type="button" className="linkish" title="Aucun écart constaté : reprendre le stock théorique" aria-label="Aucun écart constaté : reprendre le stock théorique" onClick={() => set(x.theorique)} data-da-egal={x.k}>=</button>}</span>);
}
function DaTable({ d, L, lect, onDetail }) {
  const T = daTotaux(L); const e = (v) => (v === null ? '—' : <span className={cx('num', v < -0.05 && 'text-bad')}>{daVol(v)}</span>); const n = (v) => <span className="num">{daVol(v)}</span>;
  const detail = { h: '', r: (x) => <Btn size="sm" onClick={() => onDetail(x.k)} data-da-detail={x.k}>Pertes par type…</Btn> }; const reel = { h: 'Stock réel (hL)', r: (x) => <DaReel d={d} x={x} lect={lect} /> };
  const cols = d.quoi === 'dai' ? [{ h: 'Produit', r: daNomLigne }, { h: 'Stock théorique (hL)', cls: 'r', r: (x) => n(x.theorique) }, reel, { h: 'Écart (hL)', cls: 'r', r: (x) => e(x.ecart) }, { h: 'Pertes en cours (hL)', cls: 'r', r: (x) => n(x.pertesCours) }, { h: 'Pertes totales (hL)', cls: 'r', r: (x) => n(x.pertesTotales) }, { h: 'Maximum calculé (hL)', cls: 'r', r: (x) => n(x.max) }, { h: 'Au-delà (hL)', cls: 'r', r: (x) => (x.taxables > 0 ? <b className="num text-bad">{daVol(x.taxables)}</b> : n(0)) }, detail]
    : [{ h: 'Produit', r: daNomLigne }, { h: 'Ouverture (hL)', cls: 'r', r: (x) => n(x.ouverture) }, { h: 'Entrées (hL)', cls: 'r', r: (x) => n(x.entrees) }, { h: 'Sorties (hL)', cls: 'r', r: (x) => n(x.sorties) }, { h: 'Pertes (hL)', cls: 'r', r: (x) => n(x.pertesCours) }, { h: 'Stock théorique (hL)', cls: 'r', r: (x) => n(x.theorique) }, reel, { h: 'Écart (hL)', cls: 'r', r: (x) => e(x.ecart) }, { h: 'Report (hL)', cls: 'r', r: (x) => (x.reel === null ? '—' : n(x.reel)) }, detail];
  return (<div data-da-table={L.length}><Tbl perso={false} cols={cols} rows={L.map((x) => ({ ...x, id: x.k }))} rowProps={(x) => ({ 'data-da-ligne': x.k })} />
    <p className="help mt-1" data-da-totaux="">{`Ensemble : théorique ${daVol(T.theorique)} hL, réel ${L.some((x) => x.reel === null) ? '—' : daVol(T.reel)} hL, pertes en cours ${daVol(T.pertesCours)} hL. Chaque produit se compte seul : un excédent ne compense pas un manquant.`}</p></div>);
}
// pertes d'un produit, type par type, avec les taux relevés
function DaDetailSheet({ d, x, lect, onClose }) {
  const { act, uid } = useApp(); const set = (c, v) => act((y) => daDeclValeur(y, d.id, x.k, c, v, uid)); const ret = (c) => (x.corrige[c] && !lect ? <button type="button" className="linkish ml-1" title="Revenir à la valeur calculée" aria-label="Revenir à la valeur calculée" onClick={() => set(c, '')} data-da-recalculer={`${x.k}:${c}`}>↺</button> : null);
  const base = (id) => (DA_POSTES.find((p) => p[0] === id) || ['', '', ''])[2]; const champ = (c, l, label) => (lect ? <span className="num">{daVol(l)}</span> : <span className="inline-flex items-center"><NIB valeur={daChampHL(l)} onValide={(v) => { const n = daEnLitres(v); if (n === '' ? x.corrige[c] : Math.abs(n - num(l)) >= 1) set(c, n); }} aria-label={label} className="inp num w-24" data-champ={`v:${x.k}:${c}`} data-da-champ={c} />{ret(c)}</span>);
  return (<Sheet wide title="Pertes par type" sub={x.libelle || 'Lots non rattachés'} onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}><div className="space-y-3" data-da-detail-fiche={x.k}>
    <Field label="Régime de taux"><SI plain value={x.regime} onChange={(v) => set('regime', v)} options={DA_REGIMES.map((r) => ({ value: r.id, label: r.label }))} disabled={lect} aria-label="Régime de taux" data-da-regime="" /></Field>
    {x.regime === 'perso' ? <Field label="Volume maximum autorisé (hL)">{champ('maxPerso', x.max, 'Volume maximum autorisé (hL)')}</Field> : null}
    <Tbl perso={false} cols={[{ h: 'Type de perte', r: (p) => <span>{daPosteLabel(p.id)}</span> }, { h: 'Volume de base (hL)', r: (p) => (p.taux > 0 ? <span><span className="help mr-1">{base(p.id)}</span>{champ(`base_${p.id}`, p.base, `${base(p.id)} (hL)`)}</span> : '—') }, { h: 'Taux', cls: 'r', r: (p) => (p.taux > 0 ? <span className="num">{`${fmt(p.taux, p.taux % 1 ? 1 : 0)} %`}</span> : '—') }, { h: 'Maximum (hL)', cls: 'r', r: (p) => <span className="num">{daVol(p.max)}</span> }, { h: 'Pertes enregistrées (hL)', cls: 'r', r: (p) => <span className={cx('num', p.taux > 0 && p.pertes > p.max && 'text-warn')}>{daVol(p.pertes)}</span> }]} rows={x.postes} empty="Aucune perte enregistrée." />
    <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
      <Field label="Pertes en cours d’exercice (hL)">{champ('pertes', x.pertesCours, 'Pertes en cours d’exercice (hL)')}</Field>
      <Kpi label="Manquant à l’inventaire" value={`${daVol(x.manquant)} hL`} /><Kpi label="Excédent à l’inventaire" value={`${daVol(x.excedent)} hL`} /><Kpi label="Au-delà du maximum" value={`${daVol(x.taxables)} hL`} tone={x.taxables > 0 ? 'bad' : undefined} />
    </div>
    <Field label="Explication de l’écart">{lect ? <span translate="no">{x.notes || '—'}</span> : <DrTexte value={x.notes} onChange={(v) => set('notes', v)} aria-label="Explication de l’écart" translate="no" data-da-notes="" />}</Field>
    <p className="help">{DA_TAUX_SOURCE}</p><p className="help">Taux détaillés : si votre comptabilité ne sépare pas les cuves et le bois, le taux le plus faible s’applique. Volumes de base proposés d’après votre journal : à vérifier.</p>
  </div></Sheet>);
}
function DaStockTable({ d, L, lect }) {
  const { db, act, uid } = useApp(); const S = uniq([...(db.sites || []).map((s) => s.id), ...daSitesDe(db, L)]); const set = (k, c, v) => act((x) => daDeclValeur(x, d.id, k, c, v, uid));
  const cols = [{ h: 'Produit', r: daNomLigne }, { h: 'Couleur', r: (x) => <span>{x.couleur === 'rouge' ? 'Rouge ou rosé' : 'Blanc'}</span> }, { h: 'Type', r: (x) => (lect ? <span>{daStockType(x.type)}</span> : <SI plain value={x.type} onChange={(v) => set(x.k, 'type', v)} options={DA_STOCK_TYPES.filter((t) => (['aop', 'cepage', 'sans'].includes(t.id)) === (x.nature === 'vin')).map((t) => ({ value: t.id, label: t.label }))} aria-label={`Type — ${x.libelle}`} data-da-stock-type={x.k} />) },
    ...S.map((s) => ({ h: `${daSiteNom(db, s)} (hL)`, r: (x) => (lect ? <span className="num">{daVol(x.sites[s] || 0)}</span> : <span className="inline-flex items-center"><NIB valeur={daChampHL(x.sites[s] || 0)} onValide={(v) => { const n = daEnLitres(v); if (n === '' ? x.corrige[`site:${s}`] : Math.abs(n - num(x.sites[s])) >= 1) set(x.k, `site:${s}`, n); }} aria-label={`${daSiteNom(db, s)} — ${x.libelle} (hL)`} className="inp num w-24" data-champ={`v:${x.k}:site:${s}`} data-da-site={`${x.k}:${s}`} />{x.corrige[`site:${s}`] ? <button type="button" className="linkish ml-1" title="Revenir à la valeur calculée" aria-label="Revenir à la valeur calculée" onClick={() => set(x.k, `site:${s}`, '')} data-da-recalculer={`${x.k}:site:${s}`}>↺</button> : null}</span>) })), { h: 'Total (hL)', cls: 'r', r: (x) => <b className="num">{daVol(x.total)}</b> }];
  return (<div className="space-y-2" data-da-stock={L.length}><Tbl perso={false} cols={cols} rows={L.map((x) => ({ ...x, id: x.k }))} rowProps={(x) => ({ 'data-da-ligne': x.k })} />
    <div className="flex flex-wrap gap-2" data-da-stock-recap="">{daStockRecap(L).map((x) => <Chip key={x.k}><span>{x.nature === 'vin' ? 'Vin' : 'Moût'}</span>{' · '}<span>{x.couleur === 'rouge' ? 'Rouge ou rosé' : 'Blanc'}</span>{' · '}<span>{daStockType(x.type)}</span>{' : '}<span className="num">{`${daVol(x.volL)} hL`}</span></Chip>)}</div></div>);
}

/* ---------- impression ---------- */
function DaRapport({ def, d, L, refEl }) {
  const { db } = useApp(); const dec = (d.instantane && d.instantane.declarant) || d.declarant || drDeclarant(db); const S = d.quoi === 'stock' ? daSitesDe(db, L) : []; const c = (v) => (v === null || v === undefined ? '' : daVol(v)); const N = ({ v }) => <td className="num">{c(v)}</td>;
  return (<div ref={refEl} className="report" data-da-rapport={d.quoi}><DocExpFiligrane id={def.doc} />
    <ReportHead title={def.label} sub={d.statut === 'deposee' ? `Figé le ${fmtDate(d.deposeLe)}${d.reference ? ` · ${d.reference}` : ''}` : 'Brouillon'} />
    <p className="text-sm"><span translate="no">{[d.numero, dec.nom, dec.adresse].filter(Boolean).join(' · ')}</span>{dec.evv ? <span>{' · EVV '}<span translate="no">{dec.evv}</span></span> : null}{dec.accise ? <span>{' · '}<span>N° d’accise</span>{' '}<span translate="no">{dec.accise}</span></span> : null}</p>
    <p className="text-sm">{d.quoi === 'stock' ? <span>{`Stock au ${fmtDate(d.fin)}`}</span> : <><span>{`Exercice du ${fmtDate(d.debut)} au ${fmtDate(d.fin)}`}</span>{' · '}<span>{`inventaire du ${fmtDate(d.dateInventaire)}`}</span></>}</p>
    <p className="help">{DA_MENTIONS[def.id]}</p><DrmMentions M={daMentions(db, d)} />
    {d.quoi === 'stock' ? <><table className="tbl mt-2"><thead><tr><th>Produit</th><th>Code</th><th>Couleur</th><th>Type</th>{S.map((s) => <th key={s}>{s === '_' ? 'Site à préciser' : <span translate="no">{siteName(db, s)}</span>}</th>)}<th>Total (hL)</th></tr></thead><tbody>{L.map((x) => <tr key={x.k}><td>{daNomLigne(x)}</td><td translate="no">{x.code}</td><td>{x.couleur === 'rouge' ? 'Rouge ou rosé' : 'Blanc'}</td><td>{daStockType(x.type)}</td>{S.map((s) => <N key={s} v={x.sites[s] || 0} />)}<N v={x.total} /></tr>)}</tbody></table>
      <h4 className="mt-3 font-semibold">Récapitulatif</h4><table className="tbl"><thead><tr><th>Nature</th><th>Couleur</th><th>Type</th><th>Volume (hL)</th></tr></thead><tbody>{daStockRecap(L).map((x) => <tr key={x.k}><td>{x.nature === 'vin' ? 'Vin' : 'Moût'}</td><td>{x.couleur === 'rouge' ? 'Rouge ou rosé' : 'Blanc'}</td><td>{daStockType(x.type)}</td><N v={x.volL} /></tr>)}</tbody></table></>
      : d.quoi === 'cloture' ? <><table className="tbl mt-2"><thead><tr><th>Produit</th><th>Ouverture (hL)</th><th>Entrées (hL)</th><th>Sorties (hL)</th><th>Pertes (hL)</th><th>Stock théorique (hL)</th><th>Stock réel (hL)</th><th>Écart (hL)</th><th>Report (hL)</th><th>Explication</th></tr></thead><tbody>{L.map((x) => <tr key={x.k}><td>{daNomLigne(x)}</td><N v={x.ouverture} /><N v={x.entrees} /><N v={x.sorties} /><N v={x.pertesCours} /><N v={x.theorique} /><N v={x.reel} /><N v={x.ecart} /><N v={x.reel} /><td translate="no">{x.notes}</td></tr>)}</tbody></table>
        <p className="text-sm mt-2">{`Le stock réel de chaque produit est reporté en entrée de l’exercice qui commence le ${fmtDate(addDays(d.fin, 1))}.`}</p></>
        : <><table className="tbl mt-2"><thead><tr><th>Produit</th><th>Code</th><th>Stock théorique (hL)</th><th>Stock réel (hL)</th><th>Excédent (hL)</th><th>Écart (hL)</th><th>Pertes en cours (hL)</th><th>Pertes totales (hL)</th><th>Maximum calculé (hL)</th><th>Au-delà (hL)</th></tr></thead><tbody>{L.map((x) => <tr key={x.k}><td>{daNomLigne(x)}</td><td translate="no">{x.code}</td><N v={x.theorique} /><N v={x.reel} /><N v={x.excedent} /><N v={x.ecart} /><N v={x.pertesCours} /><N v={x.pertesTotales} /><N v={x.max} /><N v={x.taxables} /></tr>)}</tbody></table>
          <h4 className="mt-3 font-semibold">Pertes par type</h4><table className="tbl"><thead><tr><th>Produit</th><th>Type de perte</th><th>Volume de base (hL)</th><th>Taux</th><th>Maximum (hL)</th><th>Pertes enregistrées (hL)</th></tr></thead><tbody>{L.flatMap((x) => x.postes.filter((p) => p.base > 0 || p.pertes > 0).map((p) => <tr key={`${x.k}${p.id}`}><td>{daNomLigne(x)}</td><td>{daPosteLabel(p.id)}</td><N v={p.base} /><td className="num">{p.taux > 0 ? `${fmt(p.taux, p.taux % 1 ? 1 : 0)} %` : '—'}</td><N v={p.max} /><N v={p.pertes} /></tr>))}</tbody></table><p className="help">{DA_TAUX_SOURCE}</p></>}
    {d.notes ? <p className="text-sm mt-2" translate="no">{d.notes}</p> : null}
    <div className="mt-6 grid grid-cols-2 gap-6 text-sm"><div><span>Fait à</span> <span translate="no">{d.faitA || '…………………'}</span>, <span>le</span> …………………</div><div><span>Signature</span> <span translate="no">{d.signataire || ''}</span></div></div>
  </div>);
}
function DaSheet({ def, d, L, onClose }) {
  const ref = useRef(null); const out = useReportOutput(ref, docExpNomFichier(def.doc, `${def.fichier}-${d.fin.slice(0, 4)}`), { orientation: 'paysage', numeros: true });
  return (<Sheet wide title={def.label} onClose={onClose} footer={<><BoutonsSortie out={out} /><Btn onClick={onClose}>Fermer</Btn></>}><DocExpBandeau id={def.doc} /><div className="overflow-x-auto"><DaRapport def={def} d={d} L={L} refEl={ref} /></div></Sheet>);
}

/* ---------- bilan matière par revendication ---------- */
function BilanBioVue() {
  const { db, toast } = useApp(); const C = useMemo(() => bbCampagnes(db), [db]); const act0 = (db.settings || {}).campagneActive; const [c, setC] = useState(C.some((x) => x.id === act0) ? act0 : (C[0] || {}).id); const B = useMemo(() => bilanBio(db, c), [db, c]);
  const [f, setF] = useState('bio'); const [imp, setImp] = useState(false); if (!B) return <Empty>Aucune campagne.</Empty>;
  const bio = B.lignes.some((x) => x.bio); const choix = f === 'bio' && !bio ? 'toutes' : B.lignes.some((x) => x.qualifId === f) || f === 'bio' ? f : 'toutes'; const L = B.lignes.filter((x) => (choix === 'toutes' ? true : choix === 'bio' ? x.bio : x.qualifId === choix));
  return (<div className="space-y-4" data-bilan-bio={L.length}>
    <div className="flex flex-wrap items-end gap-3">
      <Field label="Campagne"><SI plain value={B.campagne.id} onChange={setC} options={C.map((x) => ({ value: x.id, label: x.nom }))} aria-label="Campagne du bilan" data-bb-campagne="" /></Field>
      <Field label="Revendications"><SI plain value={choix} onChange={setF} options={[...(bio ? [{ value: 'bio', label: 'Bio seulement' }] : []), { value: 'toutes', label: 'Toutes' }, ...B.lignes.map((x) => ({ value: x.qualifId, label: x.label }))]} aria-label="Revendications du bilan" data-bb-filtre={choix} /></Field>
      <Btn onClick={() => setImp(true)} data-bb-imprimer="">🖨 Imprimer</Btn>
      <Btn onClick={() => drExporterExcel(bbFeuilles(db, B, L.map((x) => x.qualifId)), `bilan-revendications-${B.campagne.nom}`, toast, '')} data-bb-tableur="">⬇ Exporter (Excel)</Btn>
    </div>
    <p className="help">Reçu, élaboré, en stock, vendu et perdu, revendication par revendication. Un vin déclassé ou assemblé dans un vin d’une autre revendication change de compte.</p>
    {B.drmManuelle ? <Notice tone="info" title="Ventes saisies dans la DRM">Les ventes de flacons saisies seulement dans la DRM ne sont rattachées à aucun lot : elles ne figurent pas dans ce bilan.</Notice> : null}
    {L.length ? L.map((x) => <BbFiche key={x.qualifId} x={x} B={B} />) : <Empty>Aucun mouvement pour cette campagne.</Empty>}
    {imp ? <BbSheet B={B} L={L} onClose={() => setImp(false)} /> : null}
  </div>);
}
const bbRend = (r) => <span>{r.litres100kg === null ? '—' : `${fmt(r.litres100kg, 1)} L / 100 kg`}</span>;
function BbCompteTable({ x }) { return <table className="tbl" data-bb-compte={x.qualifId}><tbody>{bbCompte(x).map(([l, v, s], i) => <tr key={i} data-bb-poste={s}><td>{s === 'stock' ? <b>{l}</b> : <span>{l}</span>}</td><td className={cx('num text-right', s === 'ecart' && Math.abs(v) > 1 && 'text-bad')}>{s === 'stock' ? <b>{daVol(v)}</b> : daVol(v)}</td></tr>)}</tbody></table>; }
function BbTiers({ L, vide, flacons }) {
  if (!L.length) return <p className="help">—</p>;
  return <table className="tbl"><tbody>{L.map((t, i) => <tr key={i} data-bb-tiers=""><td>{t.nom ? <span translate="no">{t.nom}</span> : <span>{vide}</span>}{t.refs.length ? <div className="text-xs text-ink2" translate="no">{t.refs.join(' ; ')}</div> : null}</td><td className="num text-right whitespace-nowrap">{[t.kg ? `${fmt(t.kg)} kg` : '', t.L ? `${daVol(t.L)} hL` : ''].filter(Boolean).join(' · ')}{flacons && t.nb ? <div className="text-xs text-ink2">{`${fmt(t.nb)} flacons`}</div> : null}</td></tr>)}</tbody></table>;
}
function BbFiche({ x, B }) {
  const { act, uid } = useApp(); const lect = useLectureSeule('registres'); const r = x.rendement;
  return (<Sec title={<span translate="no">{x.label}</span>} right={x.bio ? <Chip tone="ok">bio</Chip> : null}><div className="space-y-3" data-bb-fiche={x.qualifId} data-bb-ecart={x.ecartL}>
    <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))' }}>
      <Kpi label="Raisins reçus" value={`${fmt(x.recu.kg)} kg`} /><Kpi label="Élaboré" value={`${daVol(x.elaboreL)} hL`} /><Kpi label="Vendu" value={`${daVol(x.vendu.L)} hL`} /><Kpi label="En stock à la clôture" value={`${daVol(x.cloture.total)} hL`} sub={<span>{`cuves ${daVol(x.cloture.cuves)} · lattes ${daVol(x.cloture.lattes)} · flacons ${daVol(x.cloture.finis)}`}</span>} /><Kpi label="Pertes" value={`${daVol(x.pertesL)} hL`} /><Kpi label="Rendement au pressurage" value={bbRend(r)} sub={<span>{`année précédente : ${r.prec.litres100kg === null ? '—' : fmt(r.prec.litres100kg, 1)}`}</span>} />
    </div>
    <div className="grid gap-4 md:grid-cols-2"><div><div className="lbl mb-1">Compte de l’année (hL)</div><BbCompteTable x={x} /></div>
      <div className="space-y-3"><div><div className="lbl mb-1">Fournisseurs et apporteurs</div><BbTiers L={x.recu.tiers} vide="Votre récolte ou non indiqué" /></div><div><div className="lbl mb-1">Destinataires</div><BbTiers L={x.vendu.tiers} vide="Destinataire non indiqué" flacons /></div>
        {x.declasses.length ? <div data-bb-declasses={x.declasses.length}><div className="lbl mb-1">Déclassements</div><ul className="list-disc pl-5 text-sm">{x.declasses.map((y, i) => <li key={i}><span translate="no">{`${fmtDate(y.date)} · ${y.lot} → ${qLabel(y.vers)} · ${daVol(y.volL)} hL`}</span></li>)}</ul></div> : null}</div></div>
    <VbBilanBloc c={B.campagne} qualifId={x.qualifId} />
    <ul className="list-disc pl-5 text-sm" data-bb-explications="">{bbExplications(x).map((t, i) => <li key={i}><span>{t}</span></li>)}</ul>
    <Field label="Votre explication de l’écart et des pertes">{lect ? <span translate="no">{x.note || '—'}</span> : <DrTexte value={x.note} onChange={(v) => act((y) => bbNoteSet(y, B.campagne.id, x.qualifId, v, uid), 'Explication enregistrée.')} aria-label={`Explication — ${x.label}`} translate="no" data-bb-note={x.qualifId} />}</Field>
  </div></Sec>);
}
function BbSheet({ B, L, onClose }) {
  const { db } = useApp(); const ref = useRef(null); const out = useReportOutput(ref, `bilan-revendications-${B.campagne.nom}`, { orientation: 'portrait' });
  return (<Sheet wide title="Bilan matière par revendication" onClose={onClose} footer={<><BoutonsSortie out={out} /><Btn onClick={onClose}>Fermer</Btn></>}><div className="overflow-x-auto"><div ref={ref} className="report" data-bb-rapport={L.length}>
    <ReportHead title="Bilan matière par revendication" sub={<span>{`Campagne ${B.campagne.nom}`}</span>} /><p className="text-sm" translate="no">{[(db.entreprise || {}).nom, entrepriseIdentTexte(db)].filter(Boolean).join(' · ')}</p><p className="text-sm">{`Du ${fmtDate(B.campagne.debut)} au ${fmtDate(B.campagne.fin)}.`}</p>
    {L.map((x) => <div key={x.qualifId} className="rpt-item mt-3"><h3 translate="no">{x.label}</h3><table className="tbl"><tbody><tr><td>Raisins reçus (kg)</td><td className="num">{fmt(x.recu.kg)}</td></tr><tr><td>Rendement au pressurage (année, année précédente)</td><td className="num">{bbRend(x.rendement)} · {bbRend(x.rendement.prec)}</td></tr><tr><td>Rendement à la vigne en kg/ha (année, année précédente)</td><td className="num">{`${x.rendement.kgHa === null ? '—' : fmt(x.rendement.kgHa)} · ${x.rendement.prec.kgHa === null ? '—' : fmt(x.rendement.prec.kgHa)}`}</td></tr></tbody></table>
      <h4 className="mt-2">Compte de l’année (hL)</h4><BbCompteTable x={x} /><h4 className="mt-2">Fournisseurs et apporteurs</h4><BbTiers L={x.recu.tiers} vide="Votre récolte ou non indiqué" /><h4 className="mt-2">Destinataires</h4><BbTiers L={x.vendu.tiers} vide="Destinataire non indiqué" flacons />
      {x.declasses.length ? <><h4 className="mt-2">Déclassements</h4><ul className="text-sm">{x.declasses.map((y, i) => <li key={i} translate="no">{`${fmtDate(y.date)} · ${y.lot} → ${qLabel(y.vers)} · ${daVol(y.volL)} hL${y.motif ? ` · ${y.motif}` : ''}`}</li>)}</ul></> : null}
      {vbBilan(db, B.campagne, x.qualifId).filter((a) => !a.ecarte).map((a) => <p key={a.apporteurId} className="text-sm">{vbTexte(a)}</p>)}
      <ul className="text-sm mt-2">{bbExplications(x).map((t, i) => <li key={i}>{t}</li>)}</ul>{x.note ? <p className="text-sm"><b>Explication</b> : <span translate="no">{x.note}</span></p> : null}</div>)}
  </div></div></Sheet>);
}
