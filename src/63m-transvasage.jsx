/* ============ DÉGORGEMENT › TRANSVASAGE (0.104.0-alpha.1 — audit des opérations, lot 6, seconde partie) ============
   Transvasages réalisés (registre de transvasement, imprimable), règles relevées dans les cahiers des charges, et déclaration de
   transvasement (document expérimental « transvasage » : préparée, imprimée, marquée déposée, rouverte avec un motif). Moteur : 16jg. */

// règle en clair : bornes des formats par appellation, déclaration et registre quand le cahier les demande
function TransvasageRegleNotice({ regle, delai }) {
  if (!regle || !regle.appellations.length) return null;
  if (!regle.regles.length) return <p className="help" data-transvasage-regle="aucune">Aucune règle de transvasement relevée pour cette appellation : vérifiez son cahier des charges.</p>;
  return (<div className="text-sm text-ink2" data-transvasage-regle={regle.decl ? 'declaration' : 'formats'}>
    {regle.regles.map((x) => <p key={x.refId}>{transvasageBornesTexte(x.label, x.r)}</p>)}
    {regle.decl ? <p>Déclaration de transvasement à adresser à l’organisme de défense et de gestion au plus tard 48 heures après la fin de l’opération ; registre de transvasement à tenir.</p> : <p>Ce cahier des charges ne demande pas de déclaration de transvasement : vérifiez le plan de contrôle de l’appellation.</p>}
    {delai && delai.tard ? <p className="text-warn" data-transvasage-tard="">⚠ Plus de 48 heures se sont écoulées depuis la fin de l’opération.</p> : null}
  </div>);
}

/* ---------- déclaration de transvasement : document ---------- */
function DeclTransvRapport({ db, R, d, refEl }) {
  const dec = d.instantane ? d.instantane.declarant : { ...declRemiseDeclarant(db), ...(d.declarant || {}) }; const L = d.instantane ? d.instantane.lignes : d.lignes || [];
  const regle = transvasageRegle(db, R, uniq(L.map((x) => x.lotId).filter(Boolean))); const dest = declTransvDestinataires(regle);
  const ligne = (l, v) => <tr><th style={{ width: '42%', textAlign: 'left', textTransform: 'none', letterSpacing: 0, fontSize: 11 }}>{l}</th><td translate="no">{v || '—'}</td></tr>;
  return (<div ref={refEl} className="report" data-decl-transv-rapport={d.id}><DocExpFiligrane id="transvasage" />
    <ReportHead title="Déclaration de transvasement" sub="Document à transmettre au plus tard quarante-huit heures après la fin de l’opération" />
    <table className="rtbl"><tbody>
      {ligne('Prénom, nom ou raison sociale du détenteur des lots', dec.nom)}{ligne('Adresse complète du siège social', dec.adresse)}{ligne('Téléphone', [dec.telephone, dec.mobile].filter(Boolean).join(' · '))}
      {ligne('N° EVV', dec.evv)}{dec.civc ? ligne('N° CIVC', dec.civc) : null}{dec.accise ? ligne('N° d’accise', dec.accise) : null}
      {ligne('Opération de transvasement', d.dateDebut && d.dateDebut !== d.dateFin ? `du ${fmtDate(d.dateDebut)} au ${fmtDate(d.dateFin)}${d.heureFin ? ` à ${d.heureFin}` : ''}` : `${fmtDate(d.dateFin)}${d.heureFin ? `, terminée à ${d.heureFin}` : ''}`)}
    </tbody></table>
    <h3>Lots transvasés</h3>
    <RTable head={['Lot', 'Nature (nom de l’AOC ou de l’IG)', 'Qualité', 'Millésime (le cas échéant)', 'Volume avant (hL)', 'Volume après (hL)', 'Type de flacons', 'Revendications particulières']}
      rows={[...L.map((x) => [x.code || '', x.nature || '', x.qualite || '', x.millesime || '', fmt(num(x.volAvantL) / 100, 2), fmt(num(x.volApresL) / 100, 2), x.flacons || '', x.revendications || '']), ['Total', '', '', '', fmt(sum(L, (x) => num(x.volAvantL)) / 100, 2), fmt(sum(L, (x) => num(x.volApresL)) / 100, 2), '', '']]} />
    {d.notes ? <p style={{ fontSize: 11 }} translate="no">{d.notes}</p> : null}
    <p style={{ marginTop: 18 }}><span>Fait à :</span> <span translate="no">{d.faitA || dec.faitA || '……………'}</span> · <span>Le :</span> <span translate="no">{fmtDate(d.date)}</span></p>
    <p><span>Signature :</span> <span translate="no">{[d.signataire || dec.signataire, d.qualiteSignataire].filter(Boolean).join(', ') || '……………'}</span> <span className="muted" style={{ fontSize: 10.5 }}>(prénom, nom et qualité du signataire)</span></p>
    <div className="muted" style={{ fontSize: 10.5 }} data-decl-transv-destinataires=""><div>Déclaration à transmettre :</div><ul style={{ margin: '2px 0 2px 16px', listStyle: 'disc' }}>{dest.map((x, i) => <li key={i}>{x}</li>)}</ul><div>Une copie de ce document est conservée par l’opérateur.</div></div>
    {regle.textes.length ? <p className="muted" style={{ fontSize: 10.5 }}>{regle.textes.map((t, i) => <span key={i}>{i ? ' · ' : ''}<span>Cahier des charges</span>{' « '}<span translate="no">{t.label}</span>{' » : '}<span>{t.v}</span></span>)}</p> : null}
    {d.statut === 'deposee' ? <p className="muted" style={{ fontSize: 10.5 }}><span>{`Déposée le ${fmtDate(d.deposeLe)}`}</span>{d.reference ? <span>{` · référence ${d.reference}`}</span> : null}</p> : null}
  </div>);
}

/* ---------- déclaration de transvasement : saisie ---------- */
function DeclTransvForm({ id, preset, onClose }) {
  const { db, R, uid, defaultDate } = useApp(); const act = useActFiche(); const old = id ? declTransvDe(db, id) : null; const dec0 = declRemiseDeclarant(db);
  const L0 = (L) => (L || []).map((x, i) => ({ cle: `v${i}${Math.random().toString(36).slice(2, 6)}`, ...x, volAvantL: degTxt(x.volAvantL, 2), volApresL: degTxt(x.volApresL, 2) })); const vide = { code: '', nature: '', qualite: '', millesime: '', volAvantL: '', volApresL: '', flacons: '', revendications: '' };
  const [f, setF] = useState(() => (old ? { ...old, lignes: L0(old.lignes), declarant: { ...dec0, ...(old.declarant || {}) } }
    : { date: defaultDate, dateDebut: (preset && preset.dateDebut) || '', dateFin: (preset && preset.dateFin) || '', heureFin: '', lignes: L0((preset && preset.lignes) || [vide]), faitA: dec0.faitA || '', signataire: dec0.signataire || '', qualiteSignataire: '', notes: '', declarant: dec0 }));
  const set = (k, v) => setF((x) => ({ ...x, [k]: v })); const majL = (cle, p) => setF((x) => ({ ...x, lignes: x.lignes.map((l) => (l.cle === cle ? { ...l, ...p } : l)) })); const setD = (k, v) => setF((x) => ({ ...x, declarant: { ...x.declarant, [k]: v } }));
  const regle = transvasageRegle(db, R, uniq(f.lignes.map((x) => x.lotId).filter(Boolean))); const delai = declTransvDelai(f);
  const save = () => { let nid0 = null; const r = act((d) => { const r1 = declTransvSave(d, f, id || null, uid); if (r1.ok) nid0 = r1.id; return r1; }, old ? 'Déclaration mise à jour.' : 'Déclaration préparée : imprimez-la, envoyez-la, puis marquez-la déposée.'); if (r && r.ok) onClose(nid0); };
  return (<FormSheet wide title="Déclaration de transvasement" sub="Un lot transvasé par ligne : volume avant et après, type de flacons, revendications particulières." onClose={() => onClose(null)} onSave={save}>
    <div className="space-y-3" data-decl-transv-form="">
      <TransvasageRegleNotice regle={f.lignes.some((x) => x.lotId) ? regle : null} delai={regle.decl ? delai : null} />
      <G n={3}><Field label="Date de la déclaration" champ="date"><DI value={f.date} onChange={(v) => set('date', v)} /></Field><Field label="Début de l’opération" champ="dateDebut"><DI value={f.dateDebut} onChange={(v) => set('dateDebut', v)} aria-label="Début de l’opération" /></Field><Field label="Fin de l’opération" champ="dateFin"><DI value={f.dateFin} onChange={(v) => set('dateFin', v)} aria-label="Fin de l’opération" /></Field></G>
      <G><Field label="Heure de fin" champ="heureFin" help="Facultative : sert à compter les 48 heures."><TI value={f.heureFin || ''} onChange={(v) => set('heureFin', v)} placeholder="hh:mm" aria-label="Heure de fin de l’opération" /></Field><Field label="Fait à"><TI value={f.faitA} onChange={(v) => set('faitA', v)} /></Field></G>
      <details className="cf-replie" data-decl-transv-declarant="" open={!String(f.declarant.nom || '').trim()}><summary>Détenteur des lots</summary><div className="mt-2 grid gap-2">
        <G><Field label="Prénom, nom ou raison sociale" champ="declarant"><TI value={f.declarant.nom} onChange={(v) => setD('nom', v)} /></Field><Field label="Adresse complète du siège social"><TI value={f.declarant.adresse} onChange={(v) => setD('adresse', v)} /></Field></G>
        <G n={3}><Field label="Téléphone"><TI value={f.declarant.telephone} onChange={(v) => setD('telephone', v)} /></Field><Field label="N° EVV"><TI value={f.declarant.evv} onChange={(v) => setD('evv', v)} /></Field><Field label="N° CIVC (Champagne)"><TI value={f.declarant.civc} onChange={(v) => setD('civc', v)} /></Field></G>
        <p className="help">Repris de Paramètres › Société & opérateurs ; une correction faite ici ne vaut que pour cette déclaration.</p></div></details>
      <div className="grid gap-2" data-champ="lignes">
        <div className="flex flex-wrap items-center gap-2"><span className="lbl" style={{ margin: 0 }}>Lots transvasés</span><Btn size="sm" onClick={() => setF((x) => ({ ...x, lignes: [...x.lignes, ...L0([vide])] }))} data-decl-transv-ligne-ajouter="">＋ Ligne</Btn></div>
        <div className="tblwrap tbl-cartes"><table className="tbl" data-decl-transv-lignes="">
          <thead><tr><th>Lot</th><th>Nature (AOC ou IG)</th><th className="th-unite">Volume avant (L)</th><th className="th-unite">Volume après (L)</th><th>Type de flacons</th><th>Revendications particulières</th><th /></tr></thead>
          <tbody>{f.lignes.map((x, i) => (<tr key={x.cle} data-decl-transv-ligne={i} data-champ={`lignes.${i}`}>
            <td className="tc-titre" style={{ minWidth: 110 }}><span className="tc-l">Lot</span><TI value={x.code || ''} onChange={(v) => majL(x.cle, { code: v })} aria-label={`Lot, ligne ${i + 1}`} /></td>
            <td style={{ minWidth: 140 }}><span className="tc-l">Nature (AOC ou IG)</span><TI value={x.nature || ''} onChange={(v) => majL(x.cle, { nature: v })} aria-label={`Nature, ligne ${i + 1}`} /></td>
            <td style={{ minWidth: 100 }}><span className="tc-l">Volume avant (L)</span><span data-champ={`lignes.${i}.volAvantL`}><NI value={x.volAvantL} onChange={(v) => majL(x.cle, { volAvantL: v })} aria-label={`Volume avant, ligne ${i + 1}`} /></span></td>
            <td style={{ minWidth: 100 }}><span className="tc-l">Volume après (L)</span><span data-champ={`lignes.${i}.volApresL`}><NI value={x.volApresL} onChange={(v) => majL(x.cle, { volApresL: v })} aria-label={`Volume après, ligne ${i + 1}`} data-decl-transv-apres={i} /></span></td>
            <td style={{ minWidth: 170 }}><span className="tc-l">Type de flacons</span><span data-champ={`lignes.${i}.flacons`}><TI value={x.flacons || ''} onChange={(v) => majL(x.cle, { flacons: v })} aria-label={`Type de flacons, ligne ${i + 1}`} /></span></td>
            <td style={{ minWidth: 170 }}><span className="tc-l">Revendications particulières</span><TI value={x.revendications || ''} onChange={(v) => majL(x.cle, { revendications: v })} aria-label={`Revendications particulières, ligne ${i + 1}`} /></td>
            <td className="tc-actions">{f.lignes.length > 1 ? <Btn size="sm" kind="ghost" onClick={() => setF((y) => ({ ...y, lignes: y.lignes.filter((l) => l.cle !== x.cle) }))} aria-label={`Retirer la ligne ${i + 1}`}>✕</Btn> : null}</td>
          </tr>))}</tbody>
        </table></div>
      </div>
      <G><Field label="Signataire (prénom, nom)"><TI value={f.signataire} onChange={(v) => set('signataire', v)} /></Field><Field label="Qualité du signataire"><TI value={f.qualiteSignataire} onChange={(v) => set('qualiteSignataire', v)} placeholder="gérant, chef de cave…" /></Field></G>
      <Field label="Notes (imprimées)"><TA value={f.notes} onChange={(v) => set('notes', v)} rows={2} /></Field>
    </div>
  </FormSheet>);
}

/* ---------- déclaration de transvasement : fiche (impression, dépôt) ---------- */
function DeclTransvSheet({ id, onClose }) {
  const { db, R, act, uid, confirm, defaultDate } = useApp(); const lect = useLectureSeule('degorgement'); const d = declTransvDe(db, id); const ref = useRef(null);
  const [ed, setEd] = useState(false); const [dep, setDep] = useState(null); const [motif, setMotif] = useState(null);
  const out = useReportOutput(ref, docExpNomFichier('transvasage', `declaration-transvasement-${d ? d.numero : ''}`), { orientation: 'paysage', numeros: true });
  if (!d) return <Sheet title="Déclaration introuvable" onClose={onClose}><Empty>Cette déclaration n’existe plus.</Empty></Sheet>;
  const suppr = async () => { if (await confirm({ title: 'Supprimer la déclaration ?', ok: 'Supprimer', danger: true })) { const r = act((x) => declTransvDelete(x, id), 'Déclaration supprimée.'); if (r && r.ok) onClose(); } };
  return (<Sheet wide title="Déclaration de transvasement" sub={d.statut === 'deposee' ? `${d.numero} · déposée le ${fmtDate(d.deposeLe)}` : `${d.numero} · brouillon`} onClose={onClose}
    footer={<>{lect ? null : d.statut === 'deposee' ? <Btn onClick={() => setMotif('')} data-decl-transv-rouvrir="">Rouvrir (rectificative)</Btn> : <><Btn onClick={() => setEd(true)}>Modifier</Btn><Btn onClick={() => setDep({ deposeLe: defaultDate, reference: '' })} data-decl-transv-deposer="">Marquer déposée</Btn><Btn kind="ghost" onClick={suppr}>Supprimer</Btn></>}
      <BoutonsSortie out={out} /><Btn onClick={onClose}>Fermer</Btn></>}>
    <DocExpBandeau id="transvasage" />
    <div data-decl-transv={id} className="overflow-x-auto"><DeclTransvRapport db={db} R={R} d={d} refEl={ref} /></div>
    {dep ? <FormSheet title="Déclaration déposée" sub="La déclaration est figée telle qu’elle a été envoyée ; une rectification passe par une réouverture motivée." onClose={() => setDep(null)} onSave={() => { const r = act((x) => declTransvDeposer(x, id, dep, uid), 'Déclaration marquée déposée.'); if (r && r.ok) setDep(null); }}>
      <G><Field label="Déposée le" champ="deposeLe"><DI value={dep.deposeLe} onChange={(v) => setDep({ ...dep, deposeLe: v })} aria-label="Déposée le" /></Field><Field label="Référence (accusé de réception)"><TI value={dep.reference} onChange={(v) => setDep({ ...dep, reference: v })} aria-label="Référence du dépôt" /></Field></G>
    </FormSheet> : null}
    {motif !== null ? <FormSheet title="Rouvrir la déclaration" onClose={() => setMotif(null)} onSave={() => { const r = act((x) => declTransvRouvrir(x, id, motif, uid), 'Déclaration rouverte.'); if (r && r.ok) setMotif(null); }}>
      <Field label="Motif de la rectification" champ="motif"><TA value={motif} onChange={setMotif} rows={2} aria-label="Motif de la rectification" /></Field>
    </FormSheet> : null}
    {ed ? <DeclTransvForm id={id} onClose={() => setEd(false)} /> : null}
  </Sheet>);
}

/* ---------- Dégorgement › Transvasage : transvasages réalisés (registre) et déclarations ---------- */
function TransvasagesSec({ onForm }) {
  const { db, R, camp } = useApp(); const lect = useLectureSeule('degorgement'); const [form, setForm] = useState(null); const [ouv, setOuv] = useState(null); const [sel, setSel] = useState([]);
  const ops = transvasages(db).slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)); const expOk = docExpActif(db, 'transvasage');
  const D = declTransvs(db).slice().sort((a, b) => String(b.dateFin).localeCompare(String(a.dateFin))); const sans = expOk ? transvasagesSansDeclaration(db) : []; const sansIds = new Set(sans.map((o) => o.id));
  const declDe = (o) => declTransvs(db).find((x) => (x.opIds || []).includes(o.id) || (o.transvasage && o.transvasage.declarationId === x.id));
  const basculer = (id) => setSel((S) => (S.includes(id) ? S.filter((x) => x !== id) : [...S, id]));
  const preparer = (ids) => { const O = ops.filter((o) => ids.includes(o.id)); if (!O.length) { setForm({}); return; } const dates = O.map((o) => o.date).sort(); setForm({ preset: { dateDebut: dates[0], dateFin: dates[dates.length - 1], lignes: declTransvLignes(db, R, O.map((o) => o.id)) } }); setSel([]); };
  const tousLots = uniq(ops.map((o) => o.sourceLotId).filter(Boolean)); const regle = tousLots.length ? transvasageRegle(db, R, tousLots) : null;
  return (<div data-transvasages="">
    <Aide id="transvasage" resume="Transvasage : des flacons dégorgés remplissent d’autres formats">
      Les flacons de la prise de mousse sont dégorgés, puis le vin est transvasé sous contre-pression vers un autre format (quarts, demies, grands formats). Œnotrack sort les flacons vidés du lot de tirage et crée le lot fini avec les flacons remplis. Les formats permis, la déclaration et le registre dépendent du cahier des charges de l’appellation.
    </Aide>
    <Sec title="Transvasages" right={<>{ops.length ? <ImprimerListe nom="registre-transvasement" titre="Registre de transvasement" sub={`${ops.length} opération(s) de transvasement`} sections={() => [{ head: TRANSVASAGE_REGISTRE_ENTETES, rows: transvasageRegistre(db, R).map((r) => r.map((v, i) => (i === 0 ? fmtDate(v) : typeof v === 'number' ? fmt(v, 2) : v))), vide: 'Aucun transvasage.' }]} /> : null}{lect || camp.figee ? null : <Btn kind="primary" onClick={() => onForm({ type: 'transvasage' })} data-transvasage-nouveau="">＋ Transvasage</Btn>}</>}>
      <TblCartes rows={ops} id="transvasages" dates={(o) => o.date} empty="Aucun transvasage enregistré." cols={[
        expOk && !lect ? { h: '', r: (o) => (sansIds.has(o.id) ? <input type="checkbox" className="h-4 w-4" style={{ accentColor: 'var(--accent)' }} checked={sel.includes(o.id)} onClick={(e) => e.stopPropagation()} onChange={() => basculer(o.id)} aria-label="Choisir ce transvasage pour une déclaration" data-transvasage-choisir={o.id} /> : null) } : null,
        { h: 'Date', r: (o) => <span className="num whitespace-nowrap">{fmtDate(o.date)}{(o.transvasage || {}).heure ? ` · ${o.transvasage.heure}` : ''}</span> }, { h: 'Lot fini', r: (o) => <span><b translate="no">{((db.lotsFinis || []).find((f) => f.id === opFiniId(o)) || {}).code || (o.lotFiniSpec || {}).code || ''}</b>{!o.lotFiniId && o.versFiniId ? <span className="block text-xs text-ink2">flacons ajoutés à ce lot</span> : null}</span> }, { h: 'Issu du lot', r: (o) => <LotLink id={o.sourceLotId} /> },
        { h: 'Flacons vidés', cls: 'r', r: (o) => <span className="num">{fmt(o.nb)}</span> }, { h: 'Flacons remplis', r: (o) => <span className="text-sm" translate="no">{transvasageFlaconsTexte(transvasageFormats(o))}</span> },
        { h: 'Volume avant → après (hL)', cls: 'r', r: (o) => <span className="num">{`${fmt(num((o.transvasage || {}).volAvantL) / 100, 2)} → ${fmt(transvasageVolApres(o) / 100, 2)}`}</span> },
        { h: 'Remplissage', r: (o) => { const T = o.transvasage || {}; return <span className="num text-sm">{[hasNum(T.tempC) ? `${degNb(T.tempC)} °C` : '', hasNum(T.pressionBar) ? `${degNb(T.pressionBar)} bar` : ''].filter(Boolean).join(' · ') || '—'}</span>; } },
        expOk ? { h: 'Déclaration', r: (o) => { const d = declDe(o); return d ? <button type="button" className="linkish" onClick={(e) => { e.stopPropagation(); setOuv(d.id); }}>{d.numero}</button> : <span className="text-ink2">—</span>; } } : null,
        { h: 'Opérateur(s)', r: (o) => <OperateursChips ids={o.operateurs} /> }, { h: '', r: (o) => <OpBtns op={o} onEdit={(id) => onForm({ editId: id })} /> }].filter(Boolean)} />
      {regle ? <div className="mt-2"><TransvasageRegleNotice regle={regle} /></div> : <p className="help mt-2" data-transvasage-regles-aide="">Formats de transvasement relevés dans quinze cahiers des charges (Champagne, crémants, Vouvray, Saumur…) : la règle de l’appellation s’affiche dans le formulaire dès qu’un lot est choisi.</p>}
    </Sec>
    {expOk ? <Sec title="Déclarations de transvasement" data-decl-transvs="" right={lect ? null : <Btn onClick={() => preparer(sel.length ? sel : sans.map((o) => o.id))} data-decl-transv-nouvelle="">{sel.length ? `＋ Déclaration (${sel.length})` : '＋ Déclaration de transvasement'}</Btn>}>
      <DocExpBandeau id="transvasage" />
      {sans.length ? <p className="my-2 text-sm text-warn" data-transvasages-sans-declaration={sans.length}>{`⚠ ${sans.length} transvasage(s) sans déclaration.`}</p> : null}
      <Tbl rows={D} onRow={(d) => setOuv(d.id)} empty="Aucune déclaration préparée." cols={[{ h: 'N°', r: (d) => <span translate="no">{d.numero}</span> }, { h: 'Fin de l’opération', r: (d) => <span className="num">{fmtDate(d.dateFin)}</span> },
        { h: 'Lots', cls: 'r', r: (d) => <span className="num">{fmt((d.lignes || []).length)}</span> }, { h: 'Volume après (hL)', cls: 'r', r: (d) => <span className="num">{fmt(sum(d.lignes || [], (x) => num(x.volApresL)) / 100, 2)}</span> },
        { h: 'État', r: (d) => (d.statut === 'deposee' ? <Chip tone="ok">{`déposée le ${fmtDate(d.deposeLe)}`}</Chip> : <Chip tone="warn">brouillon</Chip>) }]} />
    </Sec> : <p className="help" data-transvasage-doc-inactif="">La déclaration de transvasement est un document expérimental : un administrateur l’active dans Paramètres › Documents expérimentaux.</p>}
    {form ? <DeclTransvForm {...form} onClose={(id) => { setForm(null); if (id) setOuv(id); }} /> : null}
    {ouv ? <DeclTransvSheet id={ouv} onClose={() => setOuv(null)} /> : null}
  </div>);
}
