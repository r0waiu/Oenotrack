/* ============ PAGE CONTRÔLES (0.190.0-alpha.1) ============
   Moteur : 27c-controles.js. Un dossier par public (pièces, ce qui manque, PDF, tableur, envoi à distance par les pages chiffrées du mode
   audit), contrôle ouvert sur place (écran simple, en lecture seule, qui remplace l'application sur cet appareil), rappel d'un lot et lots
   bloqués (69g-rappel.jsx), conformité des lots et audits d'avant. Ce qui touche à la douane reste marqué expérimental. */
const CTRL_EVENEMENT = 'oenotrack-controle';
function useControleOuvert() {
  const [e, setE] = useState(() => controleOuvert()); useEffect(() => { const f = () => setE(controleOuvert()); window.addEventListener(CTRL_EVENEMENT, f); window.addEventListener('storage', f); const t = setInterval(f, 60000); return () => { window.removeEventListener(CTRL_EVENEMENT, f); window.removeEventListener('storage', f); clearInterval(t); }; }, []);
  return e;
}
const controleSignaler = () => window.dispatchEvent(new Event(CTRL_EVENEMENT));
/* ---------- expérimental : même bandeau, même filigrane, même nom de fichier que les documents douaniers (68u) ---------- */
const CtrlExpChip = () => <Chip tone="warn" data-ctrl-exp="">🧪 expérimental</Chip>;
// un filigrane par hauteur de page : visible sur chaque feuille d'une longue pièce
function CtrlFiligranes({ dep }) {
  const ref = useRef(null); const [n, setN] = useState(1); useEffect(() => { const el = ref.current && ref.current.parentElement; if (el) setN(clamp(Math.ceil(el.offsetHeight / 700), 1, 60)); }, [dep]);
  return <div ref={ref} aria-hidden="true">{Array.from({ length: n }, (_, i) => <div key={i} style={{ position: 'absolute', left: 0, right: 0, top: `${(i / n) * 100}%`, height: `${100 / n}%`, overflow: 'hidden', pointerEvents: 'none' }}><div className="doc-exp-filigrane" data-doc-exp-filigrane="">EXPÉRIMENTAL — à vérifier</div></div>)}</div>;
}
// dossier entier expérimental : un seul filigrane, repris sur chaque feuille du PDF et de l'impression
const CtrlFiligraneDossier = () => <div className="doc-exp-filigrane multi" aria-hidden="true" data-doc-exp-filigrane="">EXPÉRIMENTAL — à vérifier</div>;
/* ---------- pièces ---------- */
function CtrlTableaux({ id, T }) {
  if (!T.length) return <p className="muted">Rien à présenter.</p>;
  return <>{T.map((t, i) => <div key={i}>{t.titre ? <h4>{t.titre}</h4> : null}{t.cle === 'fiche' ? <table className="reg-garde" data-ctrl-fiche=""><tbody>{t.lignes.map(([k, v]) => <tr key={k}><th>{k}</th><td translate="no">{typeof v === 'number' ? fmt(v, Number.isInteger(v) ? 0 : 2) : v}</td></tr>)}</tbody></table> : <RegTableau id={`${id}-${i}`} titres={t.titres} lignes={t.lignes} totaux={t.total ? ctrlTotaux(t) : t.totaux} tout vide={t.vide} />}</div>)}</>;
}
// pièce propre à un dossier, dans le mode audit (a : l'audit ou le contrôle)
function CtrlPiece({ piece, a }) { const { db, R } = useApp(); const T = useMemo(() => { const pub = ctrlPublic(a.public); return ctrlTables(db, R, piece, { debut: a.debut, fin: a.fin, cible: pub && pub.cible ? ctrlCible(db, R, pub, (a.cible || {}).id) : null }) || []; }, [db, R, piece, a]); return <div className="reg-ecran overflow-x-auto" data-ctrl-piece={piece}><CtrlTableaux id={piece} T={T} /></div>; }
/* ---------- dossier à imprimer ---------- */
const ctrlCourt = (pub) => !!pub.cible;
function CtrlDossierPapier({ D, a, regs, sign, demandeur }) {
  const { db, R } = useApp(); const m = ctrlModele(db, a); const court = ctrlCourt(D.pub); const fin = D.pieces.length; const M = regMentions(db, { titre: D.titre }).filter(([k]) => k !== 'Registre');
  const abrev = useMemo(() => ctrlAbreviations(D.pieces.map((p) => { const r = (regs || []).find((x) => x && x.id === p.id); const T = ctrlTables(db, R, p.id, D.o); return `${p.nom} ${JSON.stringify(T ? T.map((t) => [t.titres, t.lignes]) : r ? [r.headers, r.rows] : '')}`; }).join(' ')), [db, R, D, regs]);
  const corps = (p) => (ctrlPropre(p.id) ? <CtrlTableaux id={p.id} T={ctrlTables(db, R, p.id, D.o) || []} /> : p.id === 'tracabilite' ? <RegTableau id="tracabilite" titres={['Lot recherché', 'Date', 'Temps']} lignes={ctrlExercices(db)} tout vide="Aucun exercice de traçabilité enregistré." /> : <AuditPiece piece={p.id} a={a} m={m} regs={regs} imprime />);
  // 0.199.0-alpha.1 (audit n° 2, I-12) : les pièces sans aucune ligne sont réunies en fin de dossier au lieu d'une feuille blanche chacune
  const vide = (p) => { if (court) return false; if (ctrlPropre(p.id)) { const T = ctrlTables(db, R, p.id, D.o) || []; return T.every((t) => !(t.lignes || []).length); } if (p.id === 'tracabilite') return !ctrlExercices(db).length; const r = (regs || []).find((x) => x && x.id === p.id); return !!(r && Array.isArray(r.rows) && !r.rows.length); };
  const vides = D.pieces.filter(vide); const num = (p) => D.pieces.indexOf(p) + 1;
  return (<div data-ctrl-dossier={D.pub.id}>
    <div style={{ position: 'relative' }}><ReportHead title={D.titre} sub={<span translate="no">{D.sous}</span>} />{D.exp ? <p className="muted" data-ctrl-exp-dossier="">🧪 <span>{CTRL_EXP_MENTION}</span></p> : null}
      <table className="reg-garde"><tbody>{M.map(([k, v]) => <tr key={k}><th>{k}</th><td translate="no">{v}</td></tr>)}{!D.pub.cible ? <tr><th>Période</th><td>{D.sous}</td></tr> : null}{demandeur ? <tr><th>Remis à</th><td translate="no">{demandeur}</td></tr> : null}</tbody></table>
      {court ? null : <><h3>Sommaire</h3><table className="reg-garde" data-ctrl-sommaire={fin}><tbody>{D.pieces.map((p, i) => <tr key={p.id}><td className="reg-n">{i + 1}</td><td>{p.nom}{p.exp && !D.exp ? <> — <span>expérimental, à vérifier</span></> : null}{vides.includes(p) ? <> — <span>rien sur la période</span></> : null}</td></tr>)}</tbody></table></>}
      </div>{D.exp ? <CtrlFiligraneDossier /> : null}
    {D.pieces.map((p, i) => (vides.includes(p) ? null : <div key={p.id} className={court ? 'rpt-section' : 'rpt-section pdf-break'} style={{ position: 'relative', ...(court ? {} : { breakBefore: 'page' }) }} data-ctrl-chapitre={p.id}><h3>{court ? null : `${i + 1}. `}<span>{p.nom}</span></h3>{p.exp ? <p className="muted" data-ctrl-exp-piece="">🧪 <span>{CTRL_EXP_MENTION}</span></p> : null}{corps(p)}{p.exp && !D.exp ? <CtrlFiligranes dep={regs} /> : null}</div>))}
    {vides.length ? <div className="rpt-section" data-ctrl-vides={vides.length}><h3>Rien sur la période</h3><ul>{vides.map((p) => <li key={p.id}>{`${num(p)}. `}<span>{p.nom}</span></li>)}</ul></div> : null}
    {abrev.length ? <div data-ctrl-abreviations={abrev.length}><h3>Abréviations</h3><p className="muted">{abrev.map(([k, v], i) => <React.Fragment key={k}>{i ? ' ; ' : ''}<b translate="no">{k}</b> : <span>{v}</span></React.Fragment>)}</p></div> : null}
    {D.exp || D.pieces.some((p) => p.exp) ? <p className="muted reg-mention" data-reg-mention="">{REG_MENTION}</p> : null}
    {sign ? <RegSignatures /> : null}
  </div>);
}
function CtrlDossierSheet({ s, a, regs, D, auto, onClose }) {
  const ref = useRef(null); const [sign, setSign] = useState(!ctrlCourt(D.pub)); const base = `dossier-${D.pub.id}-${todayISO()}`; const fic = D.exp ? docExpNomFichier(ctrlExpId(), base) : base;
  const out = useReportOutput(ref, fic, { orientation: ctrlCourt(D.pub) ? 'portrait' : 'paysage', numeros: true }); const fait = useRef(false);
  useEffect(() => { if (!auto || fait.current) return; fait.current = true; const h = setTimeout(() => out.pdf(), 400); return () => clearTimeout(h); }, []);
  return (<Sheet wide title={D.titre} sub="Aperçu à imprimer ou à enregistrer en PDF" onClose={onClose} footer={<><Btn onClick={onClose}>Fermer</Btn><BoutonsSortie out={out} html={false} /></>}>
    {D.exp ? <DocExpBandeau id={ctrlExpId()} /> : null}<div className="no-print mb-3"><Check checked={sign} onChange={setSign} label="Place pour les signatures" /></div>
    <div className="fiche-scroll"><div ref={ref} className="report"><CtrlDossierPapier D={D} a={a} regs={regs} sign={sign} demandeur={[s.personne, s.organisme].filter(Boolean).join(' · ')} /></div></div>
  </Sheet>);
}
async function ctrlExporterExcel(db, R, D, regs, toast) {
  try { await loadXlsx(); } catch (e) { /* message ci-dessous */ } if (!window.XLSX) { toast('Export Excel indisponible (bibliothèque non chargée, hors ligne ?).', 'bad'); return; }
  const plus = (id) => (id === 'bilan' ? bilanTables(db, { debut: D.o.debut, fin: D.o.fin, nom: '' }, bilanOf(db, { debut: D.o.debut, fin: D.o.fin, nom: '' })) : null); const wb = window.XLSX.utils.book_new();
  ctrlFeuilles(db, R, D, regs, plus).forEach((f) => { const ws = window.XLSX.utils.aoa_to_sheet(f.lignes); const n = Math.max(1, ...f.lignes.map((l) => l.length)); ws['!cols'] = Array.from({ length: n }, (_, i) => ({ wch: clamp(Math.max(...f.lignes.slice(0, 80).map((l) => String(l[i] ?? '').length)) + 2, 8, 48) })); window.XLSX.utils.book_append_sheet(wb, ws, f.nom); });
  const nom = `dossier-${D.pub.id}-${todayISO()}.xlsx`; const octets = window.XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  const r = await saveFile(D.exp ? docExpNomFichier(ctrlExpId(), nom) : nom, new Blob([octets], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); if (r.ok) toast('Tableur enregistré.'); else if (!r.declined) toast(failMsg(r), 'bad');
}
/* ---------- dossier d'un public : cible, période, pièces, ce qui manque ---------- */
const CTRL_CIBLES = { livraison: 'Livraison', lot: 'Lot proposé', chantier: 'Chantier' };
const ctrlRegsPour = (s, pub) => (pub.cible ? null : { debut: s.debut, fin: s.fin });
function ControleSheet({ publicId, audit, onClose, onAudit }) {
  const { db, R, act, uid, toast, setTab, secu } = useApp(); const lect = useLectureSeule('trace'); const pub = ctrlPublic(publicId); const P = useMemo(() => ctrlPeriode(db, pub), [publicId]);
  const [s, set] = useDraft(() => (audit ? { public: publicId, debut: audit.debut, fin: audit.fin, cible: (audit.cible || {}).id || '', personne: audit.auditeur || '', organisme: audit.organisme || '' } : { public: publicId, debut: P.debut, fin: P.fin, cible: '', personne: '', organisme: '' }));
  const cibles = useMemo(() => (pub.cible ? ctrlCiblesDe(db, R, pub.cible).map((x) => ({ value: x.id, label: x.texte })) : []), [db, R, publicId]); const okPer = isoValide(s.debut) && isoValide(s.fin) && s.debut <= s.fin; const pret = okPer && (!pub.cible || !!s.cible);
  const regs = useAuditRegistres(pret ? ctrlRegsPour(s, pub) : null); const D = useMemo(() => (pret ? ctrlDossier(db, R, s, regs) : null), [db, R, s.debut, s.fin, s.cible, regs, pret]);
  const aa = useMemo(() => ({ ...(audit || {}), nom: pub.nom, public: publicId, debut: s.debut, fin: s.fin, tests: [], ...(pub.cible ? { cible: { type: pub.cible, id: s.cible } } : {}) }), [audit, publicId, s.debut, s.fin, s.cible]);
  const [vue, setVue] = useState(null); const [place, setPlace] = useState(false); const [distance, setDistance] = useState(''); const [occupe, setOccupe] = useState(false); const montrerCible = pub.cible;
  const envoyer = () => { const r = act((d) => ctrlOuvrir(d, R, s, { uid, reprendre: true })); if (r && r.ok) setDistance(r.id); }; const tableur = async () => { setOccupe(true); try { await ctrlExporterExcel(db, R, D, regs, toast); } finally { setOccupe(false); } };
  return (<Sheet wide title={<><span aria-hidden="true">{pub.icone}</span> <span>{pub.nom}</span></>} sub={pub.aide} onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}>
    <div className="space-y-4" data-controle={publicId}>
      {pub.exp ? <DocExpBandeau id={ctrlExpId()} /> : null}
      {montrerCible ? <Field label={CTRL_CIBLES[pub.cible]} champ="cible">{cibles.length ? <SI search value={s.cible} onChange={(v) => set('cible', v)} options={cibles} placeholder="Choisir…" aria-label={CTRL_CIBLES[pub.cible]} /> : <Empty>{pub.cible === 'livraison' ? 'Aucune livraison avec un destinataire.' : pub.cible === 'lot' ? 'Aucun lot en cave.' : 'Aucun chantier de tirage ni de mise en flacons.'}</Empty>}</Field>
        : <G><Field label={pub.periode === 'annee' ? 'Exercice du' : 'Période du'} champ="debut"><DI value={s.debut} onChange={(v) => set('debut', v)} aria-label="Début de la période" data-ctrl-du="" /></Field><Field label="Au"><DI value={s.fin} onChange={(v) => set('fin', v)} aria-label="Fin de la période" data-ctrl-au="" /></Field></G>}
      <G><Field label={pub.groupe === 'organismes' ? 'Contrôleur (facultatif)' : 'Remis à (facultatif)'}><TI value={s.personne} onChange={(v) => set('personne', v)} aria-label="Personne" data-ctrl-personne="" maxLength={120} /></Field><Field label="Organisme ou société (facultatif)"><TI value={s.organisme} onChange={(v) => set('organisme', v)} aria-label="Organisme ou société" maxLength={120} /></Field></G>
      {!okPer ? <p className="help text-bad">Période invalide.</p> : null}
      {D ? <>
        <div className="flex flex-wrap gap-2"><Btn kind="primary" onClick={() => setVue('pdf')} data-ctrl-pdf="">⬇ Dossier PDF</Btn><Btn onClick={() => setVue('apercu')} data-ctrl-apercu="">👁 Aperçu</Btn><Btn onClick={tableur} disabled={occupe} data-ctrl-excel="">⬇ Tableur</Btn>{!lect ? <><Btn onClick={envoyer} data-ctrl-distance="">🔗 Envoyer à distance…</Btn><Btn onClick={() => setPlace(true)} data-ctrl-place="">🔎 Ouvrir sur place…</Btn></> : null}</div>
        {D.manques.length ? <div className="card p-3" data-ctrl-manques={D.manques.length}><b>{`À compléter ou à vérifier (${D.manques.length})`}</b><ul className="mt-1 space-y-1 text-sm">{D.manques.map((x) => <li key={x.id} data-ctrl-manque={x.id}>⚠ <span>{x.texte}</span> {x.tab ? <button type="button" className="linkish" onClick={() => { onClose(); setTab(x.tab, x.sub); }}>Ouvrir</button> : null}</li>)}</ul><p className="help mt-1">Affiché seulement ici : rien de ceci n’est écrit dans le dossier.</p></div> : <div data-ctrl-manques="0"><Notice tone="ok" title="Rien à compléter n’a été repéré">Vérifiez quand même la liste des pièces avec la personne qui les demande.</Notice></div>}
        <Sec title={`Pièces du dossier (${D.pieces.length})`}><div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,260px),1fr))' }}>{D.pieces.map((p, i) => <button key={p.id} type="button" className="card p-3 text-left text-sm" onClick={() => setVue(p.id)} data-ctrl-voir={p.id}><span className="text-ink2 num">{i + 1}.</span> <span>{p.nom}</span> {p.exp && !D.exp ? <CtrlExpChip /> : null}</button>)}</div></Sec>
      </> : montrerCible && cibles.length ? <p className="help">Choisissez de quoi il s’agit : le dossier se limite à ce qui concerne cette personne.</p> : null}
    </div>
    {D && (vue === 'pdf' || vue === 'apercu') ? <CtrlDossierSheet s={s} a={aa} regs={regs} D={D} auto={vue === 'pdf'} onClose={() => setVue(null)} /> : D && vue ? <CtrlPieceSheet p={D.pieces.find((x) => x.id === vue)} a={aa} regs={regs} onClose={() => setVue(null)} /> : null}
    {place ? <ControlePlaceSheet s={s} onClose={() => setPlace(false)} /> : null}
    {distance ? <ControleDistanceSheet id={distance} onClose={() => setDistance('')} /> : null}
  </Sheet>);
}
// une pièce, seule, imprimable
function CtrlPieceSheet({ p, a, regs, onClose }) {
  const { db } = useApp(); const ref = useRef(null); const m = ctrlModele(db, a); const out = useReportOutput(ref, p.exp ? docExpNomFichier(ctrlExpId(), `piece-${p.id}`) : `piece-${p.id}`, { orientation: 'paysage', numeros: true });
  return (<Sheet wide title={p.nom} sub="Lecture seule" onClose={onClose} footer={<><Btn onClick={onClose}>Fermer</Btn><BoutonsSortie out={out} html={false} /></>}>{p.exp ? <DocExpBandeau id={ctrlExpId()} /> : null}
    <div className="fiche-scroll"><div ref={ref} className="report" data-ctrl-piece-vue={p.id} style={{ position: 'relative' }}><ReportHead title={p.nom} sub={a.nom} />{ctrlPropre(p.id) ? <CtrlPiece piece={p.id} a={a} /> : p.id === 'tracabilite' ? <RegTableau id="tracabilite" titres={['Lot recherché', 'Date', 'Temps']} lignes={ctrlExercices(db)} tout vide="Aucun exercice de traçabilité enregistré." /> : <AuditPiece piece={p.id} a={a} m={m} regs={regs} imprime />}{p.exp ? <CtrlFiligranes dep={p.id} /> : null}</div></div></Sheet>);
}
/* ---------- envoi à distance : pages chiffrées du mode audit ---------- */
function ControleDistanceSheet({ id, onClose }) {
  const { db } = useApp(); const a = auditDe(db, id); const pub = a && ctrlPublic(a.public); const regs = useAuditRegistres(a && pub && !pub.cible ? a : null); if (!a) return null; const m = ctrlModele(db, a);
  return (<Sheet wide title="Envoyer à distance" sub={a.nom} onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}><div className="space-y-4" data-ctrl-distance-sheet={id}>
    <Notice tone="info" title="Pages chiffrées">Même envoi que pour un auditeur : « l’auditeur » désigne ici la personne à qui vous remettez le dossier. Ouvrez l’accès, puis « ＋ Communiquer une pièce » : le dossier entier est proposé en premier. Le code se donne à part, par téléphone ou SMS.</Notice>
    <AuditPartageSec a={a} m={m} regs={regs} /></div></Sheet>);
}
/* ---------- ouvrir un contrôle sur place ---------- */
function ControlePlaceSheet({ s, onClose }) {
  const { act, uid, secu, R, toast } = useApp(); const [code, setCode] = useState(''); const [code2, setCode2] = useState(''); const [err, setErr] = useState(null); const [busy, setBusy] = useState(false);
  const ouvrir = async () => {
    if (busy) return; if (!secu) { const x = controleCodeRefus(code, code2); if (x) { setErr(x); return; } } setBusy(true);
    try {
      const empreinte = secu ? null : await mdpEmpreinte(code, 120000); const r = act((d) => ctrlOuvrir(d, R, s, { uid, surPlace: true })); if (!r || !r.ok) { setBusy(false); return; }
      if (!controleEcrire({ v: 1, id: r.id, ouvertLe: new Date().toISOString(), ...(uid ? { uid } : {}), ...(empreinte ? { code: empreinte } : {}) })) { toast('Ce navigateur ne garde pas l’état du contrôle : ouverture impossible.', 'bad'); setBusy(false); return; } controleSignaler();
    } catch (e) { toast(`Ouverture impossible : ${e.message || e}`, 'bad'); setBusy(false); }
  };
  return (<Sheet title="Ouvrir un contrôle sur place" sub={ctrlPublic(s.public).nom} onClose={onClose} footer={<><Btn onClick={onClose}>Annuler</Btn><Btn kind="primary" disabled={busy} onClick={ouvrir} data-place-ok="">{busy ? 'Ouverture…' : 'Ouvrir le contrôle'}</Btn></>}>
    <div className="space-y-3" data-place-ouvrir={secu ? 'session' : 'code'}>
      <p className="text-sm">Œnotrack n’affiche plus que ce contrôle : recherche d’un lot, pièces, stock, demandes notées. Aucune saisie, aucun autre écran.</p>
      {secu ? <p className="help">Fermer le contrôle verrouille votre session : il faut votre mot de passe ou votre clé d’accès pour retrouver Œnotrack.</p>
        : <><G><Field label="Code pour fermer" champ="code"><input className="inp" type="password" autoComplete="new-password" value={code} onChange={(e) => { setCode(e.target.value); setErr(null); }} aria-label="Code pour fermer" data-place-code="" /></Field><Field label="Le même code" champ="code2"><input className="inp" type="password" autoComplete="new-password" value={code2} onChange={(e) => { setCode2(e.target.value); setErr(null); }} aria-label="Le même code" data-place-code2="" /></Field></G>{err ? <p className="champ-erreur" role="alert" data-place-erreur="">{err.msg}</p> : null}<p className="help">Demandé pour fermer. Oublié, il ne bloque pas l’appareil : le contrôle se ferme seul 12 heures après son ouverture.</p></>}
      <Notice tone="warn" title="Restez à côté du poste">Cet écran organise la consultation. Il ne protège pas d’une personne laissée seule : toute la base est sur cet appareil, et les outils du navigateur permettent d’y accéder.</Notice>
    </div>
  </Sheet>);
}
/* ---------- écran du contrôle : remplace toute l'application ---------- */
const CTRL_NEUTRES = /^(open|set|nouvelle|montrer|ranger|import|replace|reset|show|connecter|deconnecter|applyDb)/;
function ControleEcran({ etat }) {
  const ctx = useApp(); const { db, R, act, uid, secu, verrouiller, confirm } = ctx; const a = auditDe(db, etat.id); const pub = a && ctrlPublic(a.public); const [vue, setVue] = useState(null); const [lot, setLot] = useState(''); const [cont, setCont] = useState(''); const [fermer, setFermer] = useState(false); const [dem, setDem] = useState('');
  const regs = useAuditRegistres(a && pub && !pub.cible ? a : null); const D = useMemo(() => (a && pub ? ctrlDossier(db, R, { public: a.public, debut: a.debut, fin: a.fin, cible: (a.cible || {}).id || '' }, regs) : null), [db, R, a, regs]);
  // contexte réduit : aucune ouverture de formulaire ni de module, aucune modification hors des demandes notées
  const lecture = useMemo(() => { const c = { ...ctx }; Object.keys(c).forEach((k) => { if (typeof c[k] === 'function' && CTRL_NEUTRES.test(k)) c[k] = () => {}; }); c.showLot = (id) => setLot(id); c.showCont = (id) => setCont(id); c.act = () => fail('Contrôle en cours : consultation seulement.'); return c; }, [ctx]);
  const terminer = () => { act((d) => (auditDe(d, etat.id) ? ctrlFermer(d, etat.id, uid) : okr())); controleEcrire(null); if (secu && uid) verrouiller(); controleSignaler(); };
  const demanderFin = async () => { if (etat.code) { setFermer(true); return; } if (await confirm({ title: 'Fermer le contrôle ?', body: secu && uid ? 'Votre session sera verrouillée : votre mot de passe ou votre clé d’accès sera demandé.' : 'Œnotrack s’affiche de nouveau en entier.', ok: 'Fermer le contrôle' })) terminer(); };
  const noter = () => { const r = act((d) => auditDemandeSave(d, etat.id, { texte: dem }, uid), 'Demande notée.'); if (r && r.ok) setDem(''); };
  const e = db.entreprise || {}; const id0 = entrepriseIdentTexte(db); const L = (a && a.demandes) || []; const LL = lot ? (R.lots || {})[lot] || lotById(db, lot) : null;
  return (<div className="wrap space-y-5 py-4" data-controle-ecran={a ? a.public : ''}>
    <header className="flex flex-wrap items-center gap-3"><span className="hidden sm:block"><LogoOenotrack variante="complet" hauteur={28} decoratif /></span><div className="min-w-0 flex-1"><h1 className="text-xl font-semibold"><span>Contrôle</span>{pub ? <> — <span>{pub.nom}</span></> : null}</h1><div className="text-sm text-ink2"><span translate="no">{[e.nom, id0].filter(Boolean).join(' · ')}</span></div><div className="text-sm text-ink2">{a ? <span>{pub && pub.cible && D ? D.sous : `Période du ${fmtDate(a.debut)} au ${fmtDate(a.fin)}`}</span> : null} · <span>{`ouvert le ${fmtDateHeure(etat.ouvertLe)}`}</span> · <span>lecture seule</span></div></div><Btn kind="primary" onClick={demanderFin} data-controle-fermer="">🔒 Fermer le contrôle</Btn></header>
    {!a || !D ? <Notice tone="warn" title="Contrôle introuvable">Ce contrôle n’est plus dans la base : fermez cet écran.</Notice> : <>
      {D.exp || D.pieces.some((p) => p.exp) ? <div data-controle-exp=""><DocExpBandeau id={ctrlExpId()} /></div> : null}
      <Ctx.Provider value={lecture}>
        {pub.groupe === 'organismes' ? <Sec title="Chercher un lot, une opération ou un document"><div className="ctrl-recherche" data-controle-recherche=""><TraceEtapes onCible={() => {}} sansDocs /></div></Sec> : null}
        <Sec title={`Pièces du dossier (${D.pieces.length})`}><div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,240px),1fr))' }} data-controle-pieces={D.pieces.length}>{D.pieces.map((p) => <button key={p.id} type="button" className="card p-3 text-left" onClick={() => setVue(p)} data-controle-voir={p.id}><b>{p.nom}</b> {p.exp && !D.exp ? <CtrlExpChip /> : null}</button>)}</div></Sec>
        {vue ? <CtrlPieceSheet p={vue} a={a} regs={regs} onClose={() => setVue(null)} /> : null}
        {LL ? <Sheet title={LL.code} sub={LL.designation || ''} onClose={() => setLot('')}><div className="report" data-controle-lot={lot}><CtrlTableaux id="lot" T={ctrlFicheLot(db, R, { lotId: lot })} /><h3>Analyses</h3><CtrlTableaux id="lot-a" T={ctrlTables(db, R, 'c_analyses_lot', { cible: { lots: [lot] } })} /></div></Sheet> : null}
        {cont ? <Sheet title={contName(db, cont)} sub="Contenu" onClose={() => setCont('')}><RTable head={['Lot', 'Désignation', 'Volume']} rows={Object.values(R.portions || {}).filter((p) => p.contenantId === cont && p.vol > 0.05).map((p) => [regLot(db, R, p.lotId), ((R.lots || {})[p.lotId] || {}).designation || '', fmtL(p.vol)])} empty="Contenant vide." /></Sheet> : null}
      </Ctx.Provider>
      <Sec title={`Demandes (${L.length})`}><div className="mb-2 flex flex-wrap gap-2"><input className="inp" style={{ flex: '1 1 220px', width: 'auto' }} value={dem} onChange={(x) => setDem(x.target.value)} onKeyDown={(x) => { if (x.key === 'Enter' && dem.trim()) noter(); }} placeholder="ex. copie du bon de livraison n°…" aria-label="Nouvelle demande" data-controle-demande="" maxLength={300} /><Btn disabled={!dem.trim()} onClick={noter} data-controle-demande-ok="">＋ Noter la demande</Btn></div>
        {L.length ? <div className="space-y-1">{L.map((d) => <div key={d.id} className="flex flex-wrap items-center gap-2 rounded-md border border-line px-3 py-2" data-controle-demande-ligne={d.id}><span className="min-w-0 flex-1" translate="no">{d.texte}</span><Chip tone={AUDIT_DEMANDE_TONS[d.statut]}>{(AUDIT_DEMANDE_STATUTS.find((x) => x[0] === d.statut) || ['', ''])[1]}</Chip>{d.statut === 'ouverte' ? <Btn size="sm" onClick={() => act((x) => auditDemandeStatut(x, etat.id, d.id, 'repondue'))}>Répondue</Btn> : null}</div>)}</div> : <p className="help">Notez ici ce qui est demandé : la liste reste dans Œnotrack après le contrôle.</p>}</Sec>
    </>}
    {fermer ? <ControleFermerSheet etat={etat} onClose={() => setFermer(false)} onOk={terminer} /> : null}
  </div>);
}
function ControleFermerSheet({ etat, onClose, onOk }) {
  const [code, setCode] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const essais = useRef(essaisNorm(null));
  const ok = async () => { if (busy || !code) return; const at = essaisAttente(essais.current); if (at) { setErr(essaisMessage(at) || `Patientez ${at} s.`); return; } setBusy(true); const bon = await mdpVerifier(code, etat.code); setBusy(false); if (bon) { onOk(); return; } essais.current = essaisEchec(essais.current); setErr('Code incorrect.'); setCode(''); };
  return (<Sheet title="Fermer le contrôle" sub="Code choisi à l’ouverture" onClose={onClose} footer={<><Btn onClick={onClose}>Annuler</Btn><Btn kind="primary" disabled={busy || !code} onClick={ok} data-fermer-ok="">Fermer</Btn></>}><Field label="Code"><input className="inp" type="password" autoComplete="off" value={code} onChange={(e) => { setCode(e.target.value); setErr(''); }} onKeyDown={(e) => { if (e.key === 'Enter') ok(); }} aria-label="Code pour fermer" data-fermer-code="" autoFocus /></Field>{err ? <p className="champ-erreur" role="alert" data-fermer-erreur="">{err}</p> : null}</Sheet>);
}
/* ---------- la page ---------- */
const CTRL_VUES = ['dossiers', 'rappel', 'conformite', 'audit', 'documents'];
// une seule rangée d'onglets : dossiers, rappel, conformité, audits, documents à imprimer (page du module : 69-trace.jsx)
function ControlesVue({ vue0, setVue0 }) {
  const { db, R } = useApp(); const [vueI, setVueI] = useState(vue0); const vue = setVue0 ? (CTRL_VUES.includes(vue0) ? vue0 : 'dossiers') : CTRL_VUES.includes(vueI) ? vueI : 'dossiers'; const setVue = setVue0 || setVueI;
  const nonConf = useMemo(() => lotsNonConformes(db, R, true), [db, R]); const nN = nonConf.filter((x) => x.alertes.some(confCompte)).length; const nB = blocagesActifs(db).length;
  const V = [['dossiers', 'Préparer un dossier'], ['rappel', 'Rappel d’un lot', nB, 'warn', `${nB} lot(s) bloqué(s)`], ['conformite', 'Conformité des lots', nN, 'bad', `${nN} lot(s) non conforme(s)`], ['audit', 'Audits'], ['documents', 'Documents à imprimer']];
  return (<div data-controles={vue}>
    <div className="trace-filtres trace-filtres-ligne mb-4" role="tablist" aria-label="Contrôles" data-controles-vues="">{V.map(([id, l, n, ton, dit]) => <button key={id} type="button" role="tab" aria-selected={vue === id} className={cx('trf', vue === id && 'on')} onClick={() => setVue(id)} data-controles-vue={id}><span>{l}</span>{n ? <span className={`chip chip-${ton}`} title={dit} data-pastille={ton}>{n}</span> : null}</button>)}</div>
    {vue === 'dossiers' ? <ControlesDossiers /> : vue === 'rappel' ? <><RappelVue /><div className="mt-6"><BlocagesSec /><RappelsSec /></div></> : vue === 'conformite' ? <ConformiteRegistre liste={nonConf} /> : vue === 'documents' ? <DocumentsRecherche /> : <AuditsView />}
  </div>);
}
function ControlesDossiers() {
  const { db, act, uid } = useApp(); const lect = useLectureSeule('trace'); const [pub, setPub] = useState(null); const [distance, setDistance] = useState(''); const [suivre, setSuivre] = useState(''); const L = ctrlListe(db);
  return (<div>
    <Aide id="controles" resume="Un dossier prêt pour chaque personne qui vous demande des comptes, limité à ce qui la concerne."><p>Choisissez qui le demande : Œnotrack réunit les pièces, dit ce qui manque, puis les donne en PDF, en tableur, en pages chiffrées à distance, ou sur un écran de consultation ouvert sur place. Ces listes de pièces sont des aide-mémoire : demandez au contrôleur ce qu’il attend.</p></Aide>
    {CTRL_GROUPES.map(([g, nom]) => <Sec key={g} title={nom}><div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,280px),1fr))' }}>{CTRL_PUBLICS.filter((p) => p.groupe === g).map((p) => <button key={p.id} type="button" className="card flex flex-col gap-1.5 p-4 text-left" onClick={() => setPub({ id: p.id })} data-controle-public={p.id}><span className="flex flex-wrap items-center gap-2"><span style={{ fontSize: 20 }} aria-hidden="true">{p.icone}</span><b className="min-w-0 flex-1">{p.nom}</b>{p.exp ? <CtrlExpChip /> : null}</span><span className="text-sm text-ink2">{p.aide}</span></button>)}</div></Sec>)}
    <Sec title={`Contrôles et envois préparés (${L.length})`} data-controles-liste={L.length}><TblCartes rows={L} empty="Aucun contrôle ouvert ni envoi préparé." cols={[{ h: 'Date', r: (a) => <span className="num">{fmtDate(a.date)}</span> }, { h: 'Pour', r: (a) => <><b>{a.nom}</b>{a.auditeur || a.organisme ? <span className="block text-xs text-ink2" translate="no">{[a.auditeur, a.organisme].filter(Boolean).join(' · ')}</span> : null}</> }, { h: 'Sur place', r: (a) => { const x = (a.surPlace || []).slice(-1)[0]; return x ? <span className="num">{x.fermeLe ? `${fmtDateHeure(x.ouvertLe)} → ${fmtDateHeure(x.fermeLe).slice(-5)}` : fmtDateHeure(x.ouvertLe)}</span> : '—'; } }, { h: 'Demandes ouvertes', r: (a) => { const n = auditDemandesOuvertes(a).length; return n ? <Chip tone="warn">{fmt(n)}</Chip> : '—'; } }, { h: 'Pièces envoyées', r: (a) => fmt(auditEnvoisActifs(a).length) },
      { h: '', r: (a) => <span className="flex flex-wrap gap-1"><Btn size="sm" onClick={() => setPub({ id: a.public, audit: a })} data-controle-reprendre={a.id}>Dossier</Btn>{!lect ? <Btn size="sm" onClick={() => setDistance(a.id)}>Demandes et envois</Btn> : null}<Btn size="sm" kind="ghost" onClick={() => setSuivre(a.id)}>Points de contrôle</Btn></span> }]} /></Sec>
    {pub ? <ControleSheet publicId={pub.id} audit={pub.audit} onClose={() => setPub(null)} /> : null}
    {distance ? <ControleDistanceSheet id={distance} onClose={() => setDistance('')} /> : null}
    {suivre ? <ModeAudit id={suivre} onClose={() => setSuivre('')} /> : null}
  </div>);
}
