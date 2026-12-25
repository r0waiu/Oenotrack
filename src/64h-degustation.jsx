/* ============ DÉGUSTATION — fiche de saisie et création d'une dégustation (0.97.0-alpha.1) ============
   Moteur : 16zf (statistiques), 16zg (référentiel), 16zh (séances). Ici : échelles à crans, descripteurs à cocher, notes par partie,
   fiche d'un dégustateur sur un échantillon (DegFicheSaisie), création et modification d'une dégustation (DegForm).
   Tout est facultatif dans une fiche : une note et un mot suffisent ; la fiche complète reste à un geste. */
const DG_COULEURS = [['blanc', 'Blanc'], ['rose', 'Rosé'], ['rouge', 'Rouge']];
const DG_ALPHAS = [[0.1, '10 %'], [0.05, '5 %'], [0.01, '1 %'], [0.001, '0,1 %']];
const dgDecision = (id) => DG_DECISIONS.find((x) => x[0] === id) || null;
// échelle à crans : un seul choix, un second appui le retire
function DgEchelle({ c, value, onChange, lect, teintes }) {
  // 0.119.0-alpha.1 : couleur du vin — nuancier sur un dégradé des vraies teintes, une pastille par niveau
  if (teintes) return (<div className="dg-nuancier" role="radiogroup" aria-label={c.label} data-dg-critere={c.id} data-dg-nuancier={c.id}>
    <div className="dg-nuancier-barre" aria-hidden="true" style={{ background: `linear-gradient(90deg, ${teintes.join(', ')})`, marginLeft: `calc(100% / ${2 * teintes.length})`, marginRight: `calc(100% / ${2 * teintes.length})` }} />
    <div className="dg-nuancier-crans">{c.niveaux.map((n, i) => <button key={i} type="button" role="radio" aria-checked={value === i} aria-label={n} disabled={lect} className={cx('dg-teinte', value === i && 'on')} onClick={() => onChange(value === i ? null : i)} data-dg-niveau={i}><span className="dg-teinte-pastille" style={{ background: teintes[i] }} /><span className="dg-teinte-nom">{n}</span></button>)}</div>
  </div>);
  return (<div className="dg-echelle" role="radiogroup" aria-label={c.label} data-dg-critere={c.id}>
    {c.niveaux.map((n, i) => <button key={i} type="button" role="radio" aria-checked={value === i} disabled={lect} className={cx('dg-cran', value === i && 'on')} onClick={() => onChange(value === i ? null : i)} data-dg-niveau={i}>{n}</button>)}
  </div>);
}
/* 0.120.0-alpha.1 : famille de couleur du vin (blanc, rosé, rouge) — reprise de l'échantillon (couleur du lot), changeable dans la fiche ;
   un changement de famille retire la couleur déjà choisie (ses teintes ne sont plus les mêmes) */
const dgEchFamille = (ech, f) => (f && f.famille && DG_FAMILLES.includes(f.famille) ? { ...ech, couleur: f.famille } : ech);
function DgFamille({ ech, f, set, lect }) {
  const cur = (f && f.famille) || (ech && ech.couleur) || 'blanc';
  return (<div className="dg-famille-choix" role="radiogroup" aria-label="Famille du vin" data-dg-famille-vin={cur}>{DG_COULEURS.map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={cur === v} disabled={lect} className={cx('dg-famille-btn', `dg-famille-${v}`, cur === v && 'on')} onClick={() => { if (cur === v) return; const n = { ...f.valeurs }; delete n.teinte; delete n.couleur; set({ famille: v === ((ech && ech.couleur) || 'blanc') ? '' : v, valeurs: n }); }} data-dg-famille-vin-choix={v}><span className="dg-famille-pastille" aria-hidden="true" />{l}</button>)}</div>);
}
// critère à échelle d'une fiche : nuancier pour la couleur (avec la famille) et son intensité, crans pour le reste
function DgCritereEchelle({ c, ech, f, set, lect, gros }) {
  const e2 = dgEchFamille(ech, f); const T = dgTeintes(c, e2, f.valeurs);
  const ch = (v) => { const n = { ...f.valeurs }; if (v == null) delete n[c.id]; else n[c.id] = v; set({ valeurs: n }); };
  return (<>{c.id === 'teinte' ? <DgFamille ech={ech} f={f} set={set} lect={lect} /> : null}<DgEchelle c={c} teintes={T} value={f.valeurs[c.id]} lect={lect} onChange={ch} /></>);
}
// descripteurs à cocher, par famille (arômes, altérations) : recherche, familles repliées, compteur de ce qui est coché
function DgDescripteurs({ familles, value, onChange, lect, nom, vide, exemple }) {
  const [q, setQ] = useState(''); const sel = Array.isArray(value) ? value : []; const k = norm(q);
  const basc = (cle) => onChange(sel.includes(cle) ? sel.filter((x) => x !== cle) : [...sel, cle]);
  const F = familles.map((f) => ({ ...f, vus: f.descripteurs.filter((x) => !k || norm(`${f.label} ${x}`).includes(k)), n: sel.filter((x) => x.startsWith(`${f.id}:`)).length })).filter((f) => f.vus.length);
  return (<div className="dg-desc" data-dg-descripteurs={nom}>
    <div className="mb-2 flex flex-wrap items-center gap-2">
      <input className="inp" style={{ maxWidth: 260 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder={exemple} aria-label={`Chercher : ${nom}`} data-dg-desc-recherche={nom} />
      {sel.length ? <span className="flex flex-wrap gap-1" data-dg-desc-choisis={nom}>{sel.map((x) => <button key={x} type="button" className="chip chip-accent" disabled={lect} onClick={() => basc(x)} title="Retirer">{x.split(':').slice(1).join(':')} ✕</button>)}</span> : <span className="text-sm text-ink2">{vide}</span>}
    </div>
    <div className="dg-familles">{F.map((f) => (<details key={f.id} className="dg-famille" open={!!k || f.n > 0 || undefined} data-dg-famille={f.id}>
      <summary><span>{f.label}</span>{f.n ? <span className="chip chip-accent">{f.n}</span> : null}</summary>
      {f.cause ? <p className="help mb-1">{`À rechercher : ${f.cause}`}</p> : null}
      <div className="flex flex-wrap gap-1.5">{f.vus.map((x) => { const cle = `${f.id}:${x}`; const on = sel.includes(cle); return <button key={x} type="button" className={cx('opr-tog', on && 'on')} aria-pressed={on} disabled={lect} onClick={() => basc(cle)} data-dg-desc={cle}>{x}</button>; })}</div>
    </details>))}{!F.length ? <p className="text-sm text-ink2">Aucun descripteur pour cette recherche.</p> : null}</div>
  </div>);
}
// notes : une par partie du barème (total calculé), ou une note unique
function DgNotes({ B, notes, note, onNotes, onNote, lect }) {
  if (!B.parties.length) return (<Field label={`Note sur ${B.total}`} champ="note" className="dg-note-unique"><NI value={note} onChange={onNote} disabled={lect} aria-label={`Note sur ${B.total}`} data-dg-note="" /></Field>);
  const vals = B.parties.map(([k]) => notes[k]); const complet = vals.every((v) => hasNum(v)); const total = complet ? r2(vals.reduce((s, v) => s + num(v), 0)) : null;
  return (<div className="dg-notes" data-dg-notes="">
    {B.parties.map(([k, lab, max]) => <Field key={k} label={`${lab} / ${max}`} champ={`notes.${k}`}><NI value={notes[k]} onChange={(v) => onNotes({ ...notes, [k]: v })} disabled={lect} aria-label={`${lab}, sur ${max}`} data-dg-note-partie={k} /></Field>)}
    <div className="dg-total" data-dg-total={total == null ? '' : total}><span className="lbl">{`Total / ${B.total}`}</span><b className="disp text-2xl num">{total == null ? '—' : fmt(total, 1)}</b></div>
  </div>);
}
/* ---------- fiche d'un dégustateur sur un échantillon ---------- */
// 0.122.0-alpha.1 : valeurs de tous les critères réunies (« valeurs » et « valeursPlus » : critères de l'exploitation, ajouts de 0.122)
const dgFicheVide = () => ({ valeurs: {}, aromes: [], defauts: [], aromesIntensite: {}, notes: {}, note: '', commentaire: '', decision: '', famille: '', preference: null, jar: {} });
const dgFicheDe = (v) => (v ? { valeurs: { ...(v.valeurs || {}), ...(v.valeursPlus || {}) }, aromes: [...(v.aromes || [])], defauts: [...(v.defauts || [])], aromesIntensite: { ...(v.aromesIntensite || {}) }, notes: Object.fromEntries(Object.entries(v.notes || {}).map(([k, x]) => [k, String(x)])), note: Number.isFinite(v.note) ? String(v.note) : '', commentaire: v.commentaire || '', decision: v.decision || '', famille: v.famille || '', preference: v.preference || null, jar: { ...(v.jar || {}), ...(v.jarPlus || {}) } } : dgFicheVide());
function DegFicheSaisie({ degId, ech0, dg0, voir, seul, onClose, niveau0, f0 }) {
  const { db } = useApp(); const actF = useActFiche(); const lectM = useLectureSeule('degustation'); const d = degDe(db, degId);
  const [echId, setEchId] = useState(ech0 || ''); const [dgId, setDgId] = useState(dg0 || ''); const [f, setF] = useState(() => f0 || dgFicheVide()); const [sale, setSale] = useState(!!f0);
  const cle = `${echId}|${dgId}`; const charge = useRef(f0 ? cle : '');
  const dg00 = d ? (d.degustateurs || []).find((x) => x.id === dgId) || d.degustateurs[0] : null;
  const [niveau, setNiveau0] = useState(() => niveau0 || ftNiveauPropose(d, dg00, ftNiveauMemoLire())); // 0.122.0-alpha.1 : fiche choisie par le dégustateur
  useEffect(() => { if (!d || charge.current === cle) return; charge.current = cle; const v = (d.evaluations || []).find((x) => x.echantillonId === echId && x.degustateurId === dgId); setF(dgFicheDe(v)); setSale(false); if (v && v.niveau) setNiveau0(ftNiveau(v.niveau)); }, [cle, d]);
  if (!d) return <Sheet title="Dégustation introuvable" onClose={onClose}><Empty>Cette dégustation n’existe plus.</Empty></Sheet>;
  const E = d.echantillons || []; const G = d.degustateurs || []; const ech = E.find((x) => x.id === echId) || E[0]; const dg = G.find((x) => x.id === dgId) || G[0];
  const setNiveau = (v) => { setNiveau0(v); ftNiveauMemoEcrire(ftNiveauCle(d, dg), v); };
  const def = ftDef(db, d); const B0 = degBareme(d, db); const B = niveau === 'simple' ? { ...B0, parties: [], label: `Note sur ${fmt(B0.total)}` } : B0;
  const lect = (lectM && !seul) || d.statut === 'cloturee' || isLocked(db, d.date); const R0 = degCriteres(db, d, dgEchFamille(ech, f), { anciens: Number.isInteger(f.valeurs.couleur), niveau }); // 0.120.0-alpha.1 : famille choisie dans la fiche ; ancienne échelle de couleur seulement pour une fiche déjà notée avec elle ; 0.119.0-alpha.1 : un dégustateur remplit sa fiche même en lecture seule du module
  // 0.123.0-alpha.1 : critères affichés selon une condition (valeur d'un autre critère, couleur du vin) — un critère caché n'est jamais exigé, sa valeur est gardée
  // 0.126.0-alpha.1 : aussi la revendication, l'étape et la phase du vin dégusté
  const echC = dgEchFamille(ech, f); const etatC = ftCondEtat(degCriteres(db, d, echC, { anciens: true, tous: true }).flatMap((r) => r.criteres), f, echC.couleur, degEchContexte(db, d, ech));
  const R0v = R0.map((r) => ({ ...r, criteres: r.criteres.filter((c) => etatC.actif(c.id)) })).filter((r) => r.criteres.length);
  const set = (p) => { setF((x) => ({ ...x, ...p })); setSale(true); }; const fait = (e, g) => (d.evaluations || []).some((x) => x.echantillonId === e && x.degustateurId === g);
  const enregistrer = () => { const r = actF((b) => degEvalSave(b, d.id, { echantillonId: ech.id, degustateurId: dg.id, ...f, niveau, ...(niveau === 'simple' ? { notes: {} } : {}) }), 'Fiche enregistrée.'); if (r && r.ok) setSale(false); return r && r.ok; };
  const aller = (e, g) => { if (sale && !lect && !enregistrer()) return; charge.current = ''; setEchId(e); setDgId(g); };
  const suivant = () => { const i = E.findIndex((x) => x.id === ech.id); const nx = E.slice(i + 1).find((x) => !fait(x.id, dg.id)) || E.find((x) => x.id !== ech.id && !fait(x.id, dg.id)); return nx || null; };
  const nx = suivant(); const intens = niveau === 'expert' && def.intensiteDescripteurs;
  const lab = (c) => `${c.label}${c.obligatoire ? ' *' : ''}`;
  const rub = (r) => r.criteres.map((c) => {
    if (c.type === 'aromes') return <Group key={c.id} label={lab(c)} className="dg-large" champ="aromes"><DgDescripteurs nom="aromes" familles={ftAromes(db, def)} value={f.aromes} lect={lect} onChange={(v) => set({ aromes: v })} vide="Cochez les arômes perçus, famille par famille." exemple="Chercher (citron, brioche…)" />{intens && f.aromes.length ? <DgIntensites value={f.aromesIntensite} aromes={f.aromes} lect={lect} onChange={(v) => set({ aromesIntensite: v })} /> : null}{c.aide ? <p className="help">{c.aide}</p> : null}</Group>;
    if (c.type === 'defauts') return <Group key={c.id} label={lab(c)} className="dg-large"><DgDescripteurs nom="defauts" familles={ftDefauts(db, def)} value={f.defauts} lect={lect} onChange={(v) => set({ defauts: v })} vide="Aucune altération cochée." exemple="Chercher (réduit, bouchon…)" />{c.aide ? <p className="help">{c.aide}</p> : null}</Group>;
    if (c.type === 'note') return <div key={c.id} className="dg-large"><DgNotes B={B} notes={f.notes} note={f.note} lect={lect} onNotes={(v) => set({ notes: v })} onNote={(v) => set({ note: v })} />{c.aide ? <p className="help">{c.aide}</p> : null}</div>;
    if (c.ftType === 'commentaire') return <Field key={c.id} label={lab(c)} className="dg-large" champ="commentaire" help={c.aide || undefined}><TA rows={3} value={f.commentaire} disabled={lect} onChange={(v) => set({ commentaire: v })} placeholder="Impression d’ensemble, équilibre, évolution, suite à donner…" data-dg-commentaire="" /></Field>;
    if (c.type === 'decision') return <Group key={c.id} label={lab(c)} className="dg-large" champ="decision"><div className="flex flex-wrap gap-1.5" role="group" aria-label="Avis" data-dg-decision="">{DG_DECISIONS.map(([id, lb]) => <button key={id} type="button" className={cx('opr-tog', f.decision === id && 'on')} aria-pressed={f.decision === id} disabled={lect} onClick={() => set({ decision: f.decision === id ? '' : id })} data-dg-avis={id}>{lb}</button>)}</div>{c.aide ? <p className="help">{c.aide}</p> : null}</Group>;
    return <DgCritereSaisie key={c.id} c={c} ech={ech} f={f} set={set} lect={lect} />;
  });
  const titreFiche = ftEstType(d.ficheTypeId) && d.ficheType ? d.ficheType.nom : DG_FICHES[d.fiche] ? DG_FICHES[d.fiche].label : '';
  return (<Sheet wide title={<span><span>Dégustation · </span><span translate="no">{degEchNom(d, ech, voir)}</span></span>} sub={`${degEtape(d.etape).label} · ${fmtDate(d.date)} · ${titreFiche} · ${B.label}`} onClose={onClose}
    footer={lect ? <Btn onClick={onClose}>Fermer</Btn> : <><Btn onClick={onClose}>Fermer</Btn>{nx ? <Btn onClick={() => { if (enregistrer()) aller(nx.id, dg.id); }} data-dg-suivant="">Enregistrer et passer au suivant →</Btn> : null}<Btn kind="primary" onClick={enregistrer} data-dg-enregistrer="">✓ Enregistrer la fiche</Btn></>}>
    <div data-dg-fiche={`${ech.id}:${dg.id}`} data-dg-fiche-niveau={niveau}>
      <FtNiveauChoix niveau={niveau} onChange={setNiveau} lect={lect} />
      <div className="dg-qui no-print">
        {G.length > 1 && !seul ? <Field label="Dégustateur"><ListeSelect className="inp" value={dg.id} onChange={(e) => aller(ech.id, e.target.value)} aria-label="Dégustateur" data-dg-qui="">{G.map((g) => <option key={g.id} value={g.id} translate="no">{g.nom}</option>)}</ListeSelect></Field> : <div><span className="lbl">Dégustateur</span><b translate="no">{dg.nom}</b></div>}
        {E.length > 1 ? <Group label="Échantillon"><div className="flex flex-wrap gap-1.5" role="group" aria-label="Échantillons" data-dg-echantillons="">{E.map((e) => <button key={e.id} type="button" className={cx('opr-tog', e.id === ech.id && 'on')} aria-pressed={e.id === ech.id} onClick={() => aller(e.id, dg.id)} data-dg-ech={e.id}>{fait(e.id, dg.id) ? '✓ ' : ''}<span translate="no">{degEchNom(d, e, voir)}</span></button>)}</div></Group> : null}
      </div>
      {ech.composition && (voir || !d.aveugle) ? <p className="help mb-2">{'Composition : '}<span translate="no">{ech.composition}</span></p> : null}
      {ech.dosage && (voir || !d.aveugle) ? <p className="help mb-2">{'Dosage : '}<DgDosage e={ech} /></p> : null}
      {R0v.map((r) => (<section key={r.id} className="dg-rubrique" data-dg-rubrique={r.id}><h3 className="dg-rubrique-t"><span aria-hidden="true">{`${r.icone} `}</span>{r.label}</h3>{r.aide ? <p className="help mb-1">{r.aide}</p> : null}<div className="dg-criteres">{rub(r)}</div></section>))}
      {degQuestions(d) ? <section className="dg-rubrique" data-dg-rubrique="questions"><h3 className="dg-rubrique-t"><span aria-hidden="true">{'★ '}</span>Questions de la séance</h3><DegQuestionsSaisie d={d} f={f} set={set} lect={lect} /></section> : null}{/* 0.180.0-alpha.1 */}
    </div>
  </Sheet>);
}
/* ---------- création et modification d'une dégustation ---------- */
function degFormInit(db, R, d, preset, moi, uid) {
  const g = degReglage(db); const p = preset || {};
  if (d) return { date: d.date, heure: d.heure || '', etape: d.etape, titre: d.titre || '', genre: d.genre, aveugle: !!d.aveugle, fiche: d.ficheTypeId || d.fiche, bareme: d.bareme, niveauDefaut: d.niveauDefaut || 'expert', ficheMain: true, notes: d.notes || '', echantillons: (d.echantillons || []).map((e) => ({ ...e })), degustateurs: (d.degustateurs || []).map((x) => ({ ...x, ...(degRoleDe(d, x.id).uid ? { uid: degRoleDe(d, x.id).uid } : {}), ...(degRoleDe(d, x.id).invite ? { invite: true } : {}) })), animateurId: d.animateurId || '', choix: degChoixActif(d), choixMain: true, questions: degQuestions(d) || {},
    essai: { type: (d.essai || {}).type || 'triangulaire', attribut: (d.essai || {}).attribut || '', alpha: (d.essai || {}).alpha || g.alpha, sim: !!(d.essai || {}).similitude, pd: (d.essai || {}).similitude ? String(Math.round(d.essai.similitude.pd * 100)) : '30', beta: (d.essai || {}).similitude ? d.essai.similitude.beta : 0.05 }, classement: { critere: (d.classement || {}).critere || '' } };
  const etapes = degEtapes(db); const etape = etapes.some((e) => e.id === p.etape) ? p.etape : (etapes.find((e) => e.id === 'vin_clair') || etapes[0]).id; const op = moi ? operateurDe(db, moi) : null;
  return { date: p.date || todayISO(), heure: '', etape, titre: '', genre: p.genre || 'fiche', aveugle: g.aveugle, ...degFicheProposee(db, etape), bareme: '', ficheMain: false, // 0.123.0-alpha.1 : fiche proposée d'après l'étape (réglage de l'exploitation)
    notes: '', echantillons: (p.echantillons || []).map((e) => ({ ...e })), degustateurs: securiteActive(db) && uid ? [{ uid, nom: utilisateurNom(db, uid) }] : op ? [{ operateurId: op.id, nom: operateurPlein(op) }] : [], animateurId: securiteActive(db) ? uid || '' : '', choix: p.choix !== undefined ? !!p.choix : etape === 'assemblage', choixMain: p.choix !== undefined, questions: {},
    essai: { type: 'triangulaire', attribut: '', alpha: g.alpha, sim: false, pd: '30', beta: 0.05 }, classement: { critere: '' } };
}
function DegForm({ id, preset, onClose, onFait }) {
  const { db, R, moi, uid } = useApp(); const actF = useActFiche(); const d0 = id ? degDe(db, id) : null;
  const [f, setF] = useState(() => degFormInit(db, R, d0, preset, moi, uid)); const [choix, setChoix] = useState(false); const [q, setQ] = useState(''); const [nomLibre, setNomLibre] = useState(''); const [fictifForm, setFictifForm] = useState(false);
  const set = (p) => setF((x) => ({ ...x, ...p })); const etapes = degEtapes(db); const E = degEtape(f.etape);
  // 0.98.0-alpha.1 : essais d'assemblage — les assemblages fictifs en cours d'abord, puis les cuves ; essais de dosage — les lots sur lattes (un échantillon par dose)
  const proposes = useMemo(() => { const L = degEchantillonsProposes(db, R, f.etape); return ['assemblage', 'dosage'].includes(f.etape) ? [...L, ...degEchantillonsProposes(db, R, 'autre').filter((x) => x.kind === 'portion')] : L.length ? L : degEchantillonsProposes(db, R, 'autre'); }, [db, R, f.etape]);
  const memeRef = (x, e) => (x.kind === 'fictif' ? e.fictifId === x.fictifId : x.dosage ? false : (x.portionId && e.portionId === x.portionId) || (x.finiId && e.finiId === x.finiId) || (x.kind === 'tirage' && e.kind === 'tirage' && e.lotId === x.lotId));
  const dejaRef = (x) => f.echantillons.some((e) => memeRef(x, e));
  const setEch = (i, p) => set({ echantillons: f.echantillons.map((e, j) => (j === i ? { ...e, ...p } : e)) });
  const ajouter = (x) => set({ echantillons: dejaRef(x) ? f.echantillons.filter((e) => !memeRef(x, e)) : [...f.echantillons, { kind: x.kind, lotId: x.lotId, portionId: x.portionId, contenantId: x.contenantId, finiId: x.finiId, libelle: x.libelle, couleur: x.couleur, effervescent: x.effervescent, ...(x.fictifId ? { fictifId: x.fictifId, composition: x.composition } : {}), ...(x.dosage ? { dosage: { gL: '', titre: '' }, base: x.libelle } : {}) }] });
  const dosageOn = f.etape === 'dosage'; const liqs = useMemo(() => degLiqueursDosage(db, R, ''), [db, R]);
  const libre = () => set({ echantillons: [...f.echantillons, { kind: E.objets.includes('essai') ? 'essai' : 'externe', libelle: E.objets.includes('essai') ? `Essai ${String.fromCharCode(65 + f.echantillons.length)}` : '', couleur: (f.echantillons[0] || {}).couleur || 'blanc', effervescent: !!ftDef(db, f.fiche).effervescent, ...(dosageOn ? { dosage: { gL: '', titre: ((f.echantillons.find((e) => e.dosage && e.dosage.titre) || {}).dosage || {}).titre || '', prepId: ((f.echantillons.find((e) => e.dosage && e.dosage.prepId) || {}).dosage || {}).prepId || '' } } : {}) }] });
  // dose d'un essai : le libellé proposé suit la dose (« Lot · 6 g/L ») tant qu'il n'a pas été retapé
  const setDose = (i, p) => { const e = f.echantillons[i]; const dz = { ...(e.dosage || {}), ...p }; const auto = e.base && (e.libelle === e.base || e.libelle === `${e.base} · ${e.dosage && e.dosage.gL !== '' ? `${String(e.dosage.gL).replace('.', ',')} g/L` : ''}`.replace(/ · $/, '')); setEch(i, { dosage: dz, ...(auto && p.gL !== undefined ? { libelle: p.gL !== '' ? `${e.base} · ${String(p.gL).replace('.', ',')} g/L` : e.base } : {}) }); };
  const ajouterFictif = (fid) => { const x = fictifDe(db, fid); if (!x) return; const e = fictifEchantillon(db, getR(db), x); setF((s) => (s.echantillons.some((y) => y.fictifId === fid) ? s : { ...s, echantillons: [...s.echantillons, { kind: 'fictif', fictifId: fid, libelle: e.libelle, couleur: e.couleur, composition: e.composition }] })); };
  const secuF = securiteActive(db); const comptes = secuF ? degComptesDegustateurs(db) : []; const aCpt = (id) => f.degustateurs.some((x) => x.uid === id);
  const bascCpt = (u) => set({ degustateurs: aCpt(u.id) ? f.degustateurs.filter((x) => x.uid !== u.id) : [...f.degustateurs, { uid: u.id, nom: u.nom || u.identifiant }] });
  const ops = operateursTries(db, false).filter((o) => !secuF || !comptes.some((u) => u.operateurId === o.id)); const aOp = (oid) => f.degustateurs.some((x) => x.operateurId === oid);
  const bascOp = (o) => set({ degustateurs: aOp(o.id) ? f.degustateurs.filter((x) => x.operateurId !== o.id) : [...f.degustateurs, { operateurId: o.id, nom: operateurPlein(o) }] });
  const ajouterNom = () => { const n = nomLibre.trim(); if (!n) return; set({ degustateurs: [...f.degustateurs, { nom: n, invite: true }] }); setNomLibre(''); };
  const changerEtape = (eid) => set({ etape: eid, ...(f.ficheMain ? {} : degFicheProposee(db, eid)), ...(f.choixMain ? {} : { choix: eid === 'assemblage' }) });
  // 0.120.0-alpha.1 : travail par cuve — toutes les cuves d'un lot réparti en un geste
  const lotsMulti = useMemo(() => { const M = {}; proposes.filter((x) => x.kind === 'portion' && x.lotId).forEach((x) => { M[x.lotId] = (M[x.lotId] || 0) + 1; }); return Object.keys(M).filter((k) => M[k] > 1).map((k) => ({ lotId: k, n: M[k], code: (((R || {}).lots || {})[k] || {}).code || k })); }, [proposes, R]);
  const ajouterCuves = (lotId) => { const L = degCuvesDuLot(db, R, lotId).filter((x) => !dejaRef(x)); set({ echantillons: [...f.echantillons, ...L.map((x) => ({ kind: x.kind, lotId: x.lotId, portionId: x.portionId, contenantId: x.contenantId, libelle: x.libelle, couleur: x.couleur, effervescent: x.effervescent }))] }); };
  const valider = () => {
    const s = { date: f.date, heure: f.heure, etape: f.etape, titre: f.titre, genre: f.genre, choix: f.genre === 'fiche' && f.choix, questions: f.genre === 'fiche' ? f.questions : null, aveugle: f.aveugle, fiche: f.fiche, bareme: f.bareme, niveauDefaut: f.niveauDefaut, notes: f.notes, echantillons: f.echantillons, degustateurs: f.degustateurs, ...(secuF ? { animateurId: f.animateurId } : {}),
      essai: { type: f.essai.type, attribut: f.essai.attribut, alpha: f.essai.alpha, ...((d0 && d0.essai) ? { a: d0.essai.a } : {}), ...(f.essai.sim && DG_ESSAIS[f.essai.type] ? { similitude: { pd: num(f.essai.pd) / 100, beta: f.essai.beta } } : {}) }, classement: { ...((d0 && d0.classement) || {}), critere: f.classement.critere } };
    const r = actF((b) => degSave(b, s, id || null, uid), id ? 'Dégustation modifiée.' : 'Dégustation créée.'); if (r && r.ok) { if (onFait) onFait(r.id, { genre: f.genre, unSeul: f.echantillons.length === 1 && f.degustateurs.length === 1 }); onClose(); }
  };
  const vus = proposes.filter((x) => !q || norm(`${x.libelle} ${x.detail}`).includes(norm(q)));
  const nEss = f.genre === 'essai' && DG_ESSAIS[f.essai.type] ? dgEffectif(f.essai.type, 0.5, f.essai.alpha, 0.8) : null;
  return (<Sheet wide title={id ? 'Modifier la dégustation' : 'Nouvelle dégustation'} sub={d0 ? d0.numero : 'Étape, échantillons, dégustateurs : la fiche se remplit ensuite, un échantillon après l’autre.'} onClose={onClose}
    footer={<><Btn onClick={onClose}>Annuler</Btn><Btn kind="primary" onClick={valider} data-dg-creer="">{id ? '✓ Valider' : '✓ Créer la dégustation'}</Btn></>}>
    <div data-dg-form="">
      <Group label="Étape" champ="etape"><div className="dg-etapes" role="radiogroup" aria-label="Étape de la dégustation">{etapes.map((e) => <button key={e.id} type="button" role="radio" aria-checked={f.etape === e.id} className={cx('dg-etape', f.etape === e.id && 'on')} onClick={() => changerEtape(e.id)} data-dg-etape={e.id}><span aria-hidden="true" className="dg-etape-ic">{e.icone}</span><span>{e.label}</span></button>)}</div></Group>
      <div className="mt-3 grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>
        <Group label="Genre" champ="genre"><div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Genre de dégustation">{[['fiche', 'Fiche de dégustation'], ['essai', 'Essai comparatif'], ['classement', 'Classement des vins']].map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={f.genre === v} className={cx('opr-tog', f.genre === v && 'on')} onClick={() => set({ genre: v })} data-dg-genre={v}>{l}</button>)}</div></Group>
        <Field label="Date" champ="date"><DI value={f.date} onChange={(v) => set({ date: v })} /></Field>
        <Field label="Intitulé (facultatif)" champ="titre"><TI value={f.titre} onChange={(v) => set({ titre: v })} placeholder={E.label} data-dg-titre="" /></Field>
      </div>
      <div className="mt-3"><Check checked={f.aveugle} onChange={(v) => set({ aveugle: v })} label="À l’aveugle : les dégustateurs ne voient que le code de chaque échantillon (tiré au sort)" /></div>
      {f.genre === 'fiche' ? <div className="mt-2" data-dg-choix-option={f.choix ? 'oui' : 'non'}><Check checked={f.choix} onChange={(v) => set({ choix: v, choixMain: true })} label="Choix d’assemblage : chacun classe les essais et donne son avis, puis un responsable retient l’essai" /></div> : null}
      {f.genre === 'essai' ? (<Sec title="Essai comparatif" className="mt-4 mb-2">
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }}>
          <Field label="Type d’essai" champ="essai.type"><ListeSelect className="inp" value={f.essai.type} onChange={(e) => set({ essai: { ...f.essai, type: e.target.value } })} data-dg-essai-type="">{DG_ESSAI_TYPES().map((t) => { const n = (DG_ESSAIS[t] || DG_ESSAIS_PLUS[t]).norme; return <option key={t} value={t}>{`${dgEssaiNom(t)}${n ? ` (${n})` : ''}`}</option>; })}</ListeSelect></Field>
          <Field label="Caractère comparé (facultatif)" champ="essai.attribut"><TI value={f.essai.attribut} onChange={(v) => set({ essai: { ...f.essai, attribut: v } })} placeholder="sucrosité, acidité, réduction…" /></Field>
          <Field label="Risque d’erreur accepté (α)" champ="essai.alpha"><ListeSelect className="inp" value={String(f.essai.alpha)} onChange={(e) => set({ essai: { ...f.essai, alpha: Number(e.target.value) } })} aria-label="Risque d’erreur accepté">{DG_ALPHAS.map(([v, l]) => <option key={v} value={String(v)}>{l}</option>)}</ListeSelect></Field>
        </div>
        {DG_ESSAIS[f.essai.type] ? <div className="mt-2 flex flex-wrap items-end gap-3"><Check checked={f.essai.sim} onChange={(v) => set({ essai: { ...f.essai, sim: v } })} label="Vérifier aussi la similitude (les deux vins ne se distinguent pas)" />
          {f.essai.sim ? <Field label="Part de dégustateurs qui percevraient la différence, au plus (%)" champ="essai.similitude.pd"><NI value={f.essai.pd} onChange={(v) => set({ essai: { ...f.essai, pd: v } })} style={{ maxWidth: 120 }} /></Field> : null}</div> : null}
        <p className="help mt-2" data-dg-essai-aide="">{f.essai.type === 'a_non_a' ? 'A – non A : chaque dégustateur apprend à reconnaître A, puis dit de chaque verre s’il est A ou non. Le tableau des réponses se saisit ensuite.' : f.essai.type === 'preference' ? 'Préférence : chacun dit lequel des deux vins il préfère (ou qu’il n’a pas de préférence).' : 'Deux vins (A et B) : Œnotrack tire au sort l’ordre des verres de chaque dégustateur et leur code.'}{nEss && DG_ESSAIS[f.essai.type] ? <>{' '}<span>{`Pour détecter une différence perçue par la moitié des dégustateurs (puissance 80 %) : ${nEss.n} dégustateurs conseillés.`}</span></> : null}</p>
      </Sec>) : null}
      {f.genre === 'classement' ? <div className="mt-3"><Field label="Critère du classement" champ="classement.critere"><TI value={f.classement.critere} onChange={(v) => set({ classement: { critere: v } })} placeholder="du moins sucré au plus sucré, par ordre de préférence…" data-dg-critere-classement="" /></Field></div> : null}
      <Sec title={`Échantillons (${f.echantillons.length})`} className="mt-4 mb-2" data-champ="echantillons" right={<><Btn size="sm" onClick={() => setChoix(!choix)} data-dg-choisir="">{choix ? 'Fermer la liste' : '＋ Choisir en cave'}</Btn>{f.etape === 'assemblage' ? <Btn size="sm" onClick={() => setFictifForm(true)} data-dg-fictif-nouveau="">＋ Projet d’assemblage</Btn> : null}<Btn size="sm" onClick={libre} data-dg-libre="">{dosageOn ? '＋ Essai de dosage' : E.objets.includes('essai') ? '＋ Essai (échantillon préparé)' : '＋ Échantillon libre'}</Btn></>}>
        {choix ? (<div className="dg-choix card p-2 mb-2" data-dg-proposes="">
          <input className="inp mb-2" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher une cuve, un lot…" aria-label="Chercher un échantillon" />
          {lotsMulti.length ? <div className="mb-2 flex flex-wrap gap-1.5" data-dg-lots-cuves="">{lotsMulti.map((x) => <Btn key={x.lotId} size="sm" onClick={() => ajouterCuves(x.lotId)} data-dg-lot-cuves={x.lotId}><span>{`＋ Toutes les cuves (${x.n}) : `}</span><span translate="no">{x.code}</span></Btn>)}</div> : null}
          <div className="dg-choix-liste">{vus.slice(0, 80).map((x) => { const on = dejaRef(x); return <button key={`${x.kind}:${x.ref}`} type="button" className={cx('dg-choix-item', on && 'on')} aria-pressed={on} onClick={() => ajouter(x)} data-dg-propose={`${x.kind}:${x.ref}`}><b translate="no">{x.libelle}</b><span className="text-xs text-ink2">{x.detail}</span></button>; })}{!vus.length ? <p className="p-2 text-sm text-ink2">Rien à proposer : ajoutez un échantillon libre.</p> : null}</div>
        </div>) : null}
        {f.echantillons.length ? <div className="grid gap-2">{f.echantillons.map((e, i) => (<div key={i} className="dg-ech-ligne" data-dg-ech-ligne={i}>
          <Field label={`Échantillon ${i + 1}`} champ={`echantillons.${i}.libelle`} className="dg-ech-nom"><TI value={e.libelle} onChange={(v) => setEch(i, { libelle: v })} translate="no" placeholder="Cuve, lot, flacon, fournisseur…" aria-label={`Échantillon ${i + 1}`} /></Field>
          <Field label="Couleur"><ListeSelect className="inp" value={e.couleur || 'blanc'} onChange={(ev) => setEch(i, { couleur: ev.target.value })} aria-label={`Couleur, échantillon ${i + 1}`}>{DG_COULEURS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</ListeSelect></Field>
          {e.kind === 'fictif' ? <div className="dg-ech-nom text-sm" data-dg-ech-fictif={i}><span className="lbl">Recette du projet d’assemblage</span><span translate="no">{e.fictif ? degFictifTexte(e) : e.composition || ''}</span></div> : null}
          {e.dosage || (dosageOn && e.kind !== 'fictif') ? (<><Field label="Dose (g/L)" champ={`echantillons.${i}.dosage`}><NI value={(e.dosage || {}).gL == null ? '' : String((e.dosage || {}).gL)} onChange={(v) => setDose(i, { gL: v })} style={{ maxWidth: 110 }} aria-label={`Dose en grammes par litre, échantillon ${i + 1}`} data-dg-dose={i} /></Field>
            {liqs.length || (e.dosage || {}).prepId ? <Field label="Liqueur d’expédition (facultatif)"><ListeSelect className="inp" value={(e.dosage || {}).prepId || ''} onChange={(ev) => { const L = liqs.find((x) => x.prepId === ev.target.value); setDose(i, { prepId: ev.target.value, ...(L && L.titreGL ? { titre: String(Math.round(L.titreGL)) } : {}) }); }} aria-label={`Liqueur d’expédition, échantillon ${i + 1}`} data-dg-dose-liqueur={i}><option value="">— Aucune —</option>{(e.dosage || {}).prepId && !liqs.some((x) => x.prepId === e.dosage.prepId) ? <option value={e.dosage.prepId} translate="no">{(degPrepOp(db, e.dosage.prepId) || {}).code || e.dosage.prepId}</option> : null}{liqs.map((x) => <option key={x.prepId} value={x.prepId} translate="no">{`${x.code}${x.titreGL ? ` · ${fmt(x.titreGL)} g/L` : ''}`}</option>)}</ListeSelect></Field> : null}{/* 0.180.0-alpha.1 : liqueur de l’essai, titre repris */}
            <Field label="Titre de la liqueur (g/L, facultatif)"><NI value={(e.dosage || {}).titre == null ? '' : String((e.dosage || {}).titre)} onChange={(v) => setDose(i, { titre: v })} style={{ maxWidth: 130 }} aria-label={`Titre de la liqueur d’expédition, échantillon ${i + 1}`} data-dg-titre-liqueur={i} /></Field>
            {degDosageInfo(e) ? <div className="text-xs text-ink2 self-end pb-2" data-dg-dose-info={i}><DgDosage e={e} /></div> : null}</>) : null}
          {['essai', 'externe'].includes(e.kind) ? <Field label={e.kind === 'essai' ? 'Composition de l’essai' : 'Origine, précisions'} className="dg-ech-nom"><TI value={e.composition || ''} onChange={(v) => setEch(i, { composition: v })} placeholder={e.kind === 'essai' ? (e.dosage || dosageOn ? 'vin de base, liqueur utilisée…' : '60 % cuve 4, 40 % cuve 7…') : 'fournisseur, référence, millésime…'} aria-label={`Précisions, échantillon ${i + 1}`} /></Field> : null}
          <div className="flex items-end gap-2"><Check checked={!!e.effervescent} onChange={(v) => setEch(i, { effervescent: v })} label="Effervescent" /><Btn size="sm" kind="ghost" onClick={() => set({ echantillons: f.echantillons.filter((_, j) => j !== i) })} aria-label={`Retirer l’échantillon ${i + 1}`} data-dg-ech-retirer={i}>✕</Btn></div>
        </div>))}</div> : <Empty>Choisissez les vins à déguster dans la cave, ou ajoutez un échantillon libre (achat, essai préparé).</Empty>}
      </Sec>
      {secuF ? <div className="mt-4"><Field label="Animateur de la séance" champ="animateurId" help="Il invite les dégustateurs, saisit pour les invités, voit toutes les fiches et clôture la séance."><ListeSelect className="inp" value={f.animateurId} onChange={(e) => set({ animateurId: e.target.value })} data-dg-animateur=""><option value="">— Tout profil qui peut animer —</option>{degAnimateursPossibles(db).map((u) => <option key={u.id} value={u.id} translate="no">{u.nom || u.identifiant}</option>)}</ListeSelect></Field></div> : null}
      <Sec title={`Dégustateurs (${f.degustateurs.length})`} className="mt-4 mb-2" data-champ="degustateurs">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Dégustateurs" data-dg-degustateurs="">
          {comptes.map((u) => <button key={u.id} type="button" className={cx('opr-tog', aCpt(u.id) && 'on')} aria-pressed={aCpt(u.id)} onClick={() => bascCpt(u)} translate="no" data-dg-compte={u.id}>{u.nom || u.identifiant}</button>)}
          {ops.map((o) => <button key={o.id} type="button" className={cx('opr-tog', aOp(o.id) && 'on')} aria-pressed={aOp(o.id)} onClick={() => bascOp(o)} translate="no" data-dg-operateur={o.id}>{operateurPlein(o)}</button>)}
          {f.degustateurs.filter((x) => !x.operateurId && !x.uid).map((x, i) => <button key={`l${i}`} type="button" className="opr-tog on" aria-pressed="true" onClick={() => set({ degustateurs: f.degustateurs.filter((y) => y !== x) })} title="Retirer" translate="no">{`${x.nom} ✕`}</button>)}
        </div>
        <div className="mt-2 flex flex-wrap items-end gap-2"><Field label="Autre dégustateur (invité, client, œnologue-conseil)" help={secuF ? 'Un invité sans compte déguste sur l’appareil de l’animateur, avec un code de séance.' : undefined}><input className="inp" value={nomLibre} onChange={(e) => setNomLibre(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); ajouterNom(); } }} placeholder="Nom" aria-label="Autre dégustateur" data-dg-invite="" /></Field><Btn size="sm" onClick={ajouterNom} data-dg-invite-ajouter="">＋ Ajouter</Btn></div>
      </Sec>
      {f.genre === 'fiche' ? (<div className="mt-3 grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }}>
        <Field label="Fiche" champ="fiche" help={ftEstType(f.fiche) ? (ftDe(db, f.fiche) || {}).description || 'Fiche de l’exploitation (Dégustation › Réglages).' : 'Fiche rapide : arômes, acidité, altérations, note. Fiche complète : œil, nez, bouche.'}><ListeSelect className="inp" value={f.fiche} onChange={(e) => { const v = e.target.value; const t = ftDe(db, v); set({ fiche: v, ficheMain: true, ...(t ? { niveauDefaut: t.niveauDefaut || 'simple' } : {}) }); }} data-dg-modele="">
          <optgroup label="Fiches d’origine">{Object.keys(DG_FICHES).map((k) => <option key={k} value={k}>{DG_FICHES[k].label}</option>)}</optgroup>
          {fichesDegustation(db).length || (ftEstType(f.fiche) && !ftDe(db, f.fiche)) ? <optgroup label="Fiches de l’exploitation">{fichesDegustation(db).map((x) => <option key={x.id} value={x.id} translate="no">{x.nom}</option>)}{ftEstType(f.fiche) && !ftDe(db, f.fiche) && d0 && d0.ficheType ? <option value={f.fiche} translate="no">{d0.ficheType.nom}</option> : null}</optgroup> : null}</ListeSelect></Field>
        {!f.ficheMain && degFichesEtapes(db)[f.etape] ? <p className="help" data-dg-fiche-etape={f.etape}>Fiche proposée pour cette étape (Dégustation › Réglages).</p> : null}
        {ftEstType(f.fiche) ? <Field label="Notation"><div className="inp" style={{ background: 'var(--surface2)' }} data-dg-bareme-fiche="">{ftBareme(ftDe(db, f.fiche) || (d0 && d0.ficheType) || {}).label}</div></Field>
          : <Field label="Notation" champ="bareme"><ListeSelect className="inp" value={f.bareme} onChange={(e) => set({ bareme: e.target.value })} data-dg-bareme=""><option value="">Selon la fiche</option>{Object.keys(DG_BAREMES).map((k) => <option key={k} value={k}>{DG_BAREMES[k].label}</option>)}</ListeSelect></Field>}
        <Field label="Fiche proposée aux dégustateurs" help="Chacun peut changer en ouvrant sa fiche ; son choix est retenu sur l’appareil."><ListeSelect className="inp" value={f.niveauDefaut || 'simple'} onChange={(e) => set({ niveauDefaut: e.target.value })} data-dg-niveau-defaut="">{FT_NIVEAUX.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</ListeSelect></Field>
      </div>) : null}
      {f.genre === 'fiche' ? <DegQuestionsChamps f={f} set={set} /> : null}{/* 0.180.0-alpha.1 */}
      <div className="mt-3"><Field label="Conditions, remarques (facultatif)"><TA rows={2} value={f.notes} onChange={(v) => set({ notes: v })} placeholder="Température de service, verres, lieu, objectif de la dégustation…" /></Field></div>
    </div>
    {fictifForm ? <FictifForm onClose={() => setFictifForm(false)} onFait={ajouterFictif} /> : null}
  </Sheet>);
}
