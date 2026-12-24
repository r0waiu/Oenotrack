/* ============ ÉCRITURES : CORRECTIONS, DÉLAIS, MOIS VALIDÉS (0.191.0-alpha.1) ============
   Moteur : 34e-ecritures.js. Page Registres › « Écritures et corrections » (EcrituresVue), suivi d'une écriture (EcrChip, EcrSuivi), motif demandé
   quand une écriture d'un mois validé est corrigée (EcrMotifHote, monté une fois dans App). Délais et validation : documents expérimentaux,
   désactivés par défaut (Paramètres › Documents expérimentaux). */
const ECR_HOTE = { ouvrir: null };
// motif manquant : fenêtre, puis le geste refusé est refait (bouton cliqué encore là → cliqué de nouveau, sinon la modification est relancée)
function ecrMotifDemander(relancer) {
  if (typeof document === 'undefined' || !ECR_HOTE.ouvrir) return; if ([...document.querySelectorAll('[data-champ="ecrMotif"]')].some(visibleEl)) return;
  const ev = window.event; const t = ev && ev.target && ev.target.closest ? (ev.type === 'submit' ? ev.target : ev.target.closest('button')) : null; ECR_HOTE.ouvrir({ relancer, cible: t });
}
function EcrMotifHote() {
  const [x, setX] = useState(null); const [m, setM] = useState(''); useEffect(() => { ECR_HOTE.ouvrir = (o) => { setM(''); setX(o); }; return () => { ECR_HOTE.ouvrir = null; }; }, []); const err = useErreurFiche(); if (!x) return null;
  const ok = () => { if (!m.trim()) { err('Indiquez le motif de la correction.', 'motifEcr'); return; } const c = x.cible; setX(null); ecrMotifPoser('*', m); setTimeout(() => { if (c && c.isConnected && c.requestSubmit) c.requestSubmit(); else if (c && c.isConnected && !c.disabled) c.click(); else x.relancer(); }, 60); };
  return (<Sheet title="Motif de la correction" sub="Cette écriture appartient à un mois validé : l’original reste lisible, la correction est numérotée à la suite." onClose={() => setX(null)} footer={<><Btn onClick={() => setX(null)}>Annuler</Btn><Btn kind="primary" onClick={ok} data-ecr-motif-ok="">Enregistrer la correction</Btn></>}>
    <Field label="Motif" champ="motifEcr"><input className="inp" value={m} maxLength={ECR_MOTIF_MAX} onChange={(e) => setM(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); ok(); } }} autoFocus data-ecr-motif="" /></Field>
  </Sheet>);
}
// chemin d'un champ en morceaux (chaque nom est traduit seul)
const EcrChamp = ({ k }) => <>{String(k).split('.').map((p, i) => { const [a, n] = p.split('#'); return <Fragment key={i}>{i ? ' › ' : ''}<span>{ecrChampLibelle(a)}</span>{n ? ` ${n}` : ''}</Fragment>; })}</>;
const EcrChange = ({ c, suppr }) => <span><EcrChamp k={c[0]} />{suppr && c.length > 2 ? <>{' : '}<span translate="no">{c[1]}</span></> : c.length > 2 ? <>{' : '}<span translate="no">{c[1]}</span>{' → '}<b translate="no">{c[2]}</b></> : null}</span>;
const EcrAction = ({ e }) => <Chip tone={e.action === 'suppr' ? 'bad' : e.action === 'retour' ? 'ok' : 'info'}>{ECR_ACTIONS[e.action] || e.action}</Chip>;
function EcrChangements({ e, max }) {
  const L = e.ch || []; const n = max && L.length > max ? max : L.length; const reste = L.length - n + (e.plus || 0);
  return (<div className="space-y-0.5 text-sm" data-ecr-changements={L.length}>{e.inconnu ? <div className="text-ink2">Écart constaté : valeurs d’avant inconnues.</div> : null}{L.slice(0, n).map((c, i) => <div key={i} className="break-words"><EcrChange c={c} suppr={e.action === 'suppr'} /></div>)}{reste > 0 ? <div className="text-ink2">{`… et ${reste} autre(s) champ(s)`}</div> : null}</div>);
}
// historique d'une écriture
function EcrHistorique({ kind, id, titre, onClose }) {
  const { db, openOp } = useApp(); const s = ecrDe(db, kind, id); const op = kind === 'op' ? (db.ops || []).find((o) => o.id === id) : null; const C = s ? [...s.corrections].reverse() : [];
  return (<Sheet title="Suivi de l’écriture" sub={titre} onClose={onClose} footer={<>{op && openOp ? <Btn onClick={() => { onClose(); openOp(op.type, null, op.id); }}>Ouvrir l’opération</Btn> : null}<Btn kind="primary" onClick={onClose}>Fermer</Btn></>}>
    <div data-ecr-historique={`${kind}|${id}`}>
      {s && s.valide ? <p className="mb-2 text-sm">{`Écriture n° ${s.n}`}{s.tardive ? <> · <span>écriture tardive</span></> : null}</p> : null}
      {s && s.retard ? <p className="mb-2 text-sm text-warn">{`Inscrite le ${fmtDate(s.retard.inscrite)}, délai jusqu’au ${fmtDate(s.retard.limite)}.`}</p> : null}
      {C.length ? C.map((e) => (<div key={e.id} className="card mb-2 p-3" data-ecr-correction={e.id}><div className="mb-1 flex flex-wrap items-center gap-2 text-sm"><EcrAction e={e} /><b>{fmtDateHeure(e.le)}</b>{ecrQui(db, e) ? <span translate="no">{ecrQui(db, e)}</span> : null}{e.n ? <Chip>{`n° ${e.n}`}</Chip> : null}</div><EcrChangements e={e} />{e.motif ? <div className="mt-1 text-sm"><span>Motif</span>{' : '}<span translate="no">{e.motif}</span></div> : null}</div>)) : <p className="text-sm text-ink2">Aucune correction.</p>}
    </div>
  </Sheet>);
}
function EcrChip({ kind, id }) {
  const { db } = useApp(); const [ouvert, setOuvert] = useState(false); const s = ecrDe(db, kind, id); if (!s) return null; const n = s.corrections.length; const ouvrir = (e) => { e.preventDefault(); e.stopPropagation(); setOuvert(true); };
  return (<span className="inline-flex flex-wrap items-center gap-1" data-ecr-chip={`${kind}|${id}`} onClick={(e) => e.stopPropagation()}>
    {s.valide ? <button type="button" className="chip" onClick={ouvrir} title="Mois validé : écriture numérotée" data-ecr-n={s.n}>{`n° ${s.n}`}</button> : null}{s.tardive ? <Chip tone="warn">écriture tardive</Chip> : null}
    {n ? <button type="button" className="chip chip-info" onClick={ouvrir} title="Voir les corrections gardées" data-ecr-corrigee={n}>{`corrigée (${n})`}</button> : null}{s.retard ? <Chip tone="warn"><span data-ecr-retard={s.retard.jours}>{`hors délai (${s.retard.jours} j)`}</span></Chip> : null}
    {ouvert ? <EcrHistorique kind={kind} id={id} onClose={() => setOuvert(false)} /> : null}
  </span>);
}
// dans le formulaire d'une écriture enregistrée : suivi, et motif de la correction (obligatoire quand le mois est validé)
function EcrSuivi({ kind, id, date }) {
  const { db } = useApp(); const [m, setM] = useState(''); const cle = `${kind}|${id}`; const valide = !!id && ecrMoisValide(db, date) && (!!ECR_SUIVIS[kind] || !!(ecrDe(db, kind, id) || {}).valide); useEffect(() => () => ecrMotifPoser(cle, ''), [cle]); if (!id) return null;
  return (<div className="rounded-md border border-line p-3" data-ecr-suivi={cle}>
    <Field label={valide ? 'Motif de la correction' : 'Motif de la correction (facultatif)'} champ="ecrMotif" help={valide ? 'Mois validé : obligatoire. L’original reste lisible, la correction est numérotée à la suite.' : 'L’ancienne et la nouvelle valeur de chaque champ changé sont gardées.'}><input className="inp" value={m} maxLength={ECR_MOTIF_MAX} onChange={(e) => { setM(e.target.value); ecrMotifPoser(cle, e.target.value); }} data-ecr-motif-champ="" /></Field>
    <div className="mt-1"><EcrChip kind={kind} id={id} /></div>
  </div>);
}

// ---------- impression (filigrane pour ce qui est expérimental) ----------
function EcrImpression({ nom, titre, sub, sections, exp, onClose }) {
  const ref = useRef(null); const out = useReportOutput(ref, exp ? docExpNomFichier(exp, `oenotrack-${nom}-${todayISO()}`) : `oenotrack-${nom}-${todayISO()}`, { orientation: 'paysage', numeros: true });
  return (<Sheet wide title={titre} sub={sub} onClose={onClose} footer={<><Btn onClick={onClose}>Fermer</Btn><BoutonsSortie out={out} /></>}><div className="fiche-scroll"><div ref={ref} className="report" data-ecr-impression={nom}><ReportHead title={titre} sub={sub} />{exp ? <DocExpFiligrane id={exp} /> : null}
    {sections.map((x, i) => <div key={i}>{x.titre ? <h3>{x.titre}</h3> : null}<RTable head={x.head} rows={x.rows} empty={x.vide || 'Aucun.'} /></div>)}
    {exp === 'ecrituresValidation' ? <p className="muted">{ECR_AVERTISSEMENT}</p> : null}</div></div></Sheet>);
}
const ECR_AVERTISSEMENT = 'Expérimental, à vérifier : cette numérotation ne remplace pas votre registre et ne suffit pas sans engagement auprès de la douane.';
const EcrQuoi = ({ e, onOuvrir }) => <div className="min-w-0"><button type="button" className="linkish text-left font-semibold" onClick={onOuvrir}>{e.nom}</button><div className="break-words text-sm text-ink2">{e.date ? `${fmtDate(e.date)} · ` : ''}<span translate="no">{e.detail}</span></div></div>;
const ecrImpChangements = (e) => <EcrChangements e={e} />;

function EcrCorrections({ onOuvrir }) {
  const { db } = useApp(); const L = useMemo(() => ecrCorrections(db), [db.ecritures, db.ecrituresChaine]); const T = useTableau('ecritures-corrections', [], { dates: true }); const vues = useMemo(() => (T.P ? L.filter((e) => tabDateDans(ecrJour(e.le), T.P)) : L), [L, T.P && T.P.du, T.P && T.P.au]); const [imp, setImp] = useState(false);
  return (<Sec title="Corrections et suppressions" right={L.length ? <Btn onClick={() => setImp(true)} data-ecr-imprimer="corrections">🖨 Imprimer / PDF</Btn> : null}><div data-ecr-corrections={L.length}>
    <p className="help mb-2">Opérations, habillages, expéditions, arrivages, analyses, hygiène, maintenance, régularisations de stock et codes de lots : chaque correction garde l’ancienne et la nouvelle valeur, la date, la personne et le motif. Rien ne s’efface.</p>
    <Tbl id="ecritures-corrections" rows={L} dates={(e) => ecrJour(e.le)} page={50} plus="ecritures" empty="Aucune correction gardée : elles s’inscrivent ici d’elles-mêmes." cols={[
      { h: 'Écriture', r: (e) => <EcrQuoi e={e} onOuvrir={() => onOuvrir(e)} /> }, { h: 'Corrigée le', r: (e) => fmtDateHeure(e.le) }, { h: 'Par', r: (e) => <span translate="no">{ecrQui(db, e) || '—'}</span> }, { h: 'Action', r: (e) => <EcrAction e={e} /> }, { h: 'Ancienne valeur → nouvelle', r: (e) => <EcrChangements e={e} max={4} /> },
      { h: 'Motif', r: (e) => <span className="break-words" translate="no">{e.motif || '—'}</span> }, ...(ecrEtat(db).mois.size ? [{ h: 'N°', r: (e) => e.n || '—' }] : [])]} />
    {imp ? <EcrImpression nom="corrections" titre="Corrections et suppressions" sub={T.P ? tabPeriodeTexte(T.P) : ''} onClose={() => setImp(false)} sections={[{ head: ['Corrigée le', 'Par', 'Écriture', 'Action', 'Ancienne valeur → nouvelle', 'Motif', 'N°'], rows: vues.map((e) => [fmtDateHeure(e.le), ecrQui(db, e), <><span>{e.nom}</span>{` ${fmtDate(e.date)} · ${e.detail}`}</>, <span>{ECR_ACTIONS[e.action]}</span>, ecrImpChangements(e), e.motif || '', e.n || '']), vide: 'Aucune correction sur cette période.' }]} /> : null}
  </div></Sec>);
}
function EcrDelaisSheet({ onClose }) {
  const { db, uid } = useApp(); const act = useActFiche(); const [f, setF] = useState(() => { const d = ecrDelais(db); return Object.fromEntries(Object.entries(d).map(([k, v]) => [k, String(v)])); }); const save = () => { const r = act((d) => ecrDelaisSet(d, f, uid), 'Délais enregistrés.'); if (r && r.ok) onClose(); return r; };
  return (<FormSheet title="Délais d’inscription" sub="En jours ouvrables (du lundi au vendredi, hors jours fériés) après la date de l’écriture ; 0 = le jour même." onClose={onClose} onSave={save}><div className="grid2" data-ecr-delais-form="">{Object.keys(ECR_DELAIS).map((k) => <Field key={k} label={ECR_DELAIS_NOMS[k]} champ={`delai:${k}`}><NI entier value={f[k]} onChange={(v) => setF((x) => ({ ...x, [k]: v }))} aria-label={ECR_DELAIS_NOMS[k]} data-ecr-delai={k} /></Field>)}</div></FormSheet>);
}
function EcrDelais({ onOuvrir, params }) {
  const { db } = useApp(); const L = useMemo(() => ecrRetards(db), [db]); const [regl, setRegl] = useState(false); const [imp, setImp] = useState(false); const D = ecrDelais(db);
  return (<Sec title="Inscrites après leur délai" right={<div className="flex flex-wrap gap-2">{params ? <Btn onClick={() => setRegl(true)} data-ecr-delais-regler="">⚙ Délais</Btn> : null}{L.length ? <Btn onClick={() => setImp(true)} data-ecr-imprimer="delais">🖨 Imprimer / PDF</Btn> : null}</div>}><div data-ecr-retards={L.length}>
    <DocExpBandeau id="ecrituresDelais" />
    <div className="mb-2 flex flex-wrap gap-1">{Object.keys(ECR_DELAIS).map((k) => <Chip key={k}><span>{ECR_DELAIS_NOMS[k]}</span>{' : '}<span>{D[k] === 0 ? 'jour même' : `${D[k]} jour(s) ouvrable(s)`}</span></Chip>)}</div>
    <Tbl id="ecritures-delais" rows={L} dates={(x) => x.date} page={50} plus="ecr-delais" empty="Aucune écriture inscrite hors délai (la date de saisie n’est connue que depuis cette version, ou avec des identifiants)." cols={[
      { h: 'Écriture', r: (x) => <EcrQuoi e={x} onOuvrir={() => onOuvrir(x)} /> }, { h: 'Nature', r: (x) => ECR_DELAIS_NOMS[x.nature] }, { h: 'À inscrire avant le', r: (x) => fmtDate(x.limite) }, { h: 'Inscrite le', r: (x) => fmtDate(x.inscrite) }, { h: 'Retard', r: (x) => `${x.jours} j` }]} />
    {regl ? <EcrDelaisSheet onClose={() => setRegl(false)} /> : null}
    {imp ? <EcrImpression nom="delais-inscription" titre="Écritures inscrites après leur délai" exp="ecrituresDelais" onClose={() => setImp(false)} sections={[{ head: ['Date', 'Écriture', 'Nature', 'À inscrire avant le', 'Inscrite le', 'Retard'], rows: L.map((x) => [fmtDate(x.date), <><span>{x.nom}</span>{` ${x.detail}`}</>, <span>{ECR_DELAIS_NOMS[x.nature]}</span>, fmtDate(x.limite), fmtDate(x.inscrite), `${x.jours} j`]) }]} /> : null}
  </div></Sec>);
}
const ECR_ECARTS_NOMS = { modifiee: 'changée sans correction', disparue: 'disparue sans suppression', tardive: 'écriture tardive sans numéro' };
const ECR_ANOM_NOMS = { altere: 'Contenu d’un bloc changé hors d’Œnotrack', rupture: 'Suite interrompue avant ce bloc', ecarte: 'Bloc d’un autre appareil écarté : ses écritures sont à inscrire de nouveau' };
function EcrBlocSheet({ b, onClose }) {
  const { db } = useApp(); const L = useMemo(() => ecrBlocLignes(db, b), [db, b]); const Q = { T: 'Écriture tardive', C: 'Correction', S: 'Suppression' };
  return (<EcrImpression nom={`ecritures-${b.mois || 'suite'}`} exp="ecrituresValidation" titre={b.mois ? `Écritures du mois ${ecrMoisTexte(b.mois)}` : 'Écritures inscrites à la suite'} sub={`Validé le ${fmtDateHeure(b.le)} · empreinte ${b.h.slice(0, 12)}`} onClose={onClose} sections={[{ head: ['N°', 'Date', 'Écriture', 'Détail', 'Suivi'], vide: 'Aucune écriture ce mois-là.',
    rows: L.map((l) => { const s = ecrDe(db, l.kind, l.id); return [l.n, fmtDate(l.date), <span>{l.nom || ECR_KIND_NOMS[l.kind]}</span>, l.detail, l.q ? <span>{ECR_SUIVIS[l.kind] && l.corr ? ECR_ACTIONS[l.corr.action] : Q[l.q]}</span> : !l.present ? <span>Supprimée depuis</span> : s && s.corrections.some((c) => c.n) ? <><span>Corrigée depuis</span>{` (n° ${s.corrections.filter((c) => c.n).map((c) => c.n).join(', ')})`}</> : '']; }) }]} />);
}
function EcrMois({ admin, onOuvrir }) {
  const { db, uid, confirm } = useApp(); const act = useActFiche(); const actif = ecrValidationActive(db); const E = ecrEtat(db); const P = useMemo(() => (actif ? ecrMoisAValider(db) : []), [db, actif]); const [mois, setMois] = useState(''); const m = P.includes(mois) ? mois : P[0] || ''; const [voir, setVoir] = useState(null); const [motif, setMotif] = useState('');
  const A = useMemo(() => ecrAInscrire(db), [db]); const N = useMemo(() => ecrAnomalies(db), [db.ecrituresChaine]); const ctx = () => ({ par: uid || '', op: uid ? '' : moiLire() }); const suites = E.blocs.filter((b) => b.t === 'suite'); const ecarts = A.some((x) => x.k !== 'tardive'); const R = useMemo(() => (A.length ? getR(db) : null), [db, A]);
  const valider = async () => { if (await confirm({ title: `Valider le mois ${ecrMoisTexte(m)} ?`, body: 'Chaque écriture du mois reçoit un numéro définitif. Une validation ne s’annule pas : ensuite, une modification passe par une correction avec son motif.', ok: 'Valider le mois' })) act((d) => ecrValiderMois(d, m, ctx()), 'Mois validé.'); };
  return (<Sec title="Mois validés"><div data-ecr-mois={E.mois.size}>
    <DocExpBandeau id="ecrituresValidation" /><Notice tone="info">{ECR_AVERTISSEMENT}</Notice>
    {actif ? <div className="my-3 flex flex-wrap items-end gap-2">{P.length > 1 ? <Field label="Mois à valider" champ="mois"><SI plain value={m} onChange={setMois} options={P.map((x) => ({ value: x, label: ecrMoisTexte(x) }))} aria-label="Mois à valider" data-ecr-mois-choix="" /></Field> : null}
      {m ? <Btn kind="primary" onClick={valider} disabled={!admin} title={admin ? undefined : 'Réservé aux administrateurs'} data-ecr-valider={m}>{`Valider le mois ${ecrMoisTexte(m)}`}</Btn> : <span className="text-sm text-ink2">Aucun mois terminé à valider.</span>}</div> : <p className="my-2 text-sm text-ink2">Validation désactivée : aucun nouveau mois ne peut être validé. Les mois déjà validés le restent.</p>}
    {A.length ? <div className="card mb-3 p-3" data-ecr-a-inscrire={A.length}><b>{`${A.length} écriture(s) à inscrire`}</b><p className="help">Saisies ou changées depuis un autre appareil ou une version antérieure d’Œnotrack, dans un mois déjà validé.</p>
      <ul className="my-2 space-y-1 text-sm">{A.slice(0, 12).map((x) => <li key={`${x.kind}|${x.id}`} data-ecr-ecart={x.k}>{x.n ? `n° ${x.n} · ` : ''}<span>{x.x ? ecrNom(x.kind, x.x) : ECR_KIND_NOMS[x.kind]}</span>{x.x ? <span translate="no">{` ${fmtDate(x.x.date)} ${ecrDetail(db, x.kind, x.x, R)}`}</span> : null}{' — '}<span>{ECR_ECARTS_NOMS[x.k]}</span></li>)}</ul>{A.length > 12 ? <p className="help">{`… et ${A.length - 12} autre(s).`}</p> : null}
      <div className="flex flex-wrap items-end gap-2">{ecarts ? <Field label="Motif" champ="motif" className="flex-1"><input className="inp" value={motif} onChange={(e) => setMotif(e.target.value)} maxLength={ECR_MOTIF_MAX} data-ecr-inscrire-motif="" /></Field> : null}<Btn onClick={() => { const r = act((d) => ecrInscrire(d, { ...ctx(), motif }), 'Écritures inscrites à la suite.'); if (r && r.ok) setMotif(''); }} disabled={ecarts && !motif.trim()} data-ecr-inscrire="">Inscrire à la suite</Btn></div></div> : null}
    {N.length ? <div className="mb-3" data-ecr-anomalies={N.length}><Notice tone="bad" title="Anomalie dans la suite des écritures"><ul>{N.slice(0, 20).map((x, i) => <li key={i}><span>{ECR_ANOM_NOMS[x.k]}</span>{x.bloc && x.bloc.le ? ` · ${x.bloc.mois ? ecrMoisTexte(x.bloc.mois) : `n° ${x.bloc.n0}`} · ${fmtDateHeure(x.bloc.le)}` : ''}</li>)}</ul></Notice></div> : null}
    <Tbl id="ecritures-mois" perso={false} rows={[...E.blocs].reverse().filter((b) => b.t === 'mois')} empty="Aucun mois validé." onRow={(b) => setVoir(b)} cols={[{ h: 'Mois', r: (b) => <b>{ecrMoisTexte(b.mois)}</b> }, { h: 'N°', r: (b) => (b.nb ? `${b.n0} – ${b.n0 + b.nb - 1}` : '—') }, { h: 'Écritures', r: (b) => fmt(b.nb) }, { h: 'Validé le', r: (b) => fmtDateHeure(b.le) }, { h: 'Par', r: (b) => <span translate="no">{ecrQui(db, b) || '—'}</span> }, { h: '', r: (b) => <Btn size="sm" onClick={(e) => { e.stopPropagation(); setVoir(b); }} data-ecr-mois-voir={b.mois}>Voir / imprimer</Btn> }]} />
    {suites.length ? <details className="mt-3" data-ecr-suites={suites.length}><summary className="linkish">{`Écritures inscrites à la suite (${suites.reduce((s, b) => s + b.nb, 0)})`}</summary><ul className="mt-2 space-y-1 text-sm">{suites.slice(-50).reverse().map((b) => <li key={b.id}><button type="button" className="linkish" onClick={() => setVoir(b)}>{`n° ${b.n0}${b.nb > 1 ? ` – ${b.n0 + b.nb - 1}` : ''}`}</button>{` · ${fmtDateHeure(b.le)}`}</li>)}</ul></details> : null}
    {voir ? <EcrBlocSheet b={voir} onClose={() => setVoir(null)} /> : null}
  </div></Sec>);
}
function EcrituresVue() {
  const { db, uid, secu, setTab } = useApp(); const [h, setH] = useState(null); const admin = !secu || estAdmin(db, uid); const params = !secu || niveauModule(db, uid, 'params') === 'ecriture'; const val = ecrValidationActive(db); const del = docExpActif(db, 'ecrituresDelais'); const ouvrir = (e) => setH({ kind: e.kind, id: e.cid, titre: `${e.nom} — ${e.detail}` });
  return (<div data-ecritures="">
    <EcrCorrections onOuvrir={ouvrir} />
    {del ? <EcrDelais onOuvrir={ouvrir} params={params} /> : null}
    {val || ecrEtat(db).mois.size ? <EcrMois admin={admin} onOuvrir={ouvrir} /> : null}
    {!val || !del ? <div className="card flex flex-wrap items-center gap-3 p-3" data-ecr-options=""><Chip tone="warn">🧪 Expérimental</Chip><p className="min-w-0 flex-1 text-sm">Délais d’inscription et validation des mois : désactivés par défaut, à activer par un administrateur.</p>{setTab ? <Btn size="sm" onClick={() => setTab('params', 'experimental')} data-ecr-options-ouvrir="">Documents expérimentaux</Btn> : null}</div> : null}
    {h ? <EcrHistorique {...h} onClose={() => setH(null)} /> : null}
  </div>);
}
