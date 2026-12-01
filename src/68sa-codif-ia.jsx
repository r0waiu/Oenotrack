/* ============ PARAMÈTRES › CODIFICATION DES LOTS — ASSISTANT IA ET CHAÎNES TYPES (0.60.0-alpha.1, choix validés) ============
   Description de la codification (toute la chaîne ou un stade) et documents joints (procédures .docx, .odt, .pdf, .txt, lus sur
   l'appareil et jamais gardés : le temps de la demande et de sa revue) → l'IA propose des règles (usage `codificationDocs`, niveau 2,
   aperçu et accord à chaque envoi) ; chaînes types anonymisées (CODIF_CHAINES). Revue stade par stade : une carte par règle proposée
   (code d'exemple en étiquette, éléments en tuiles, règle en clair, tables à créer) — accepter, refuser, ajuster dans l'atelier,
   préciser à l'IA ; « Enregistrer les règles acceptées » à une date d'effet (codifPropositionsAppliquer, tout ou rien). Moteur : 16uc. */

const CODIF_GROUPE_ICONES = { vendange: '🍇', reception: '🚚', vinification: '🛢', tirage: '⚗', lattes: '🍾', degorgement: '❄', habillage: '🏷', expedition: '📦', perso: '⚙' };
const codifIconeStade = (id) => CODIF_GROUPE_ICONES[(codifStadeDef(id) || {}).groupe] || '🏷';

/* ---------- lecture d'un document joint (sur l'appareil) ---------- */
async function codifDocLireFichier(f) {
  const nom = f.name || 'document'; const u8 = new Uint8Array(await f.arrayBuffer());
  if (docTypeOctets(u8) === 'pdf') {
    return pdfAvecDocument(f, async (doc) => {
      const n = Math.min(doc.numPages, 40); const pages = [];
      for (let i = 1; i <= n; i += 1) { const pg = await doc.getPage(i); pages.push({ n: i, ...(await pdfPageItems(pg)) }); }
      const texte = fdsTexteDePages(pages).trim();
      return texte.replace(/\s/g, '').length > 40 ? okr({ texte, genre: 'pdf' }) : fail(`« ${nom} » est un PDF sans texte (scan) : joignez la version Word ou un PDF texte.`);
    });
  }
  return codifDocTexte(u8, nom);
}

/* ---------- formulaire : description, documents, portée ---------- */
function CodifIaForm({ stadeFixe, onRevue }) {
  const { db, toast } = useApp(); const ia = useIaUsage(); const verifier = useGarde();
  const [desc, setDesc] = useState(''); const [stade, setStade] = useState(stadeFixe || ''); const [docs, setDocs] = useState([]); const [busy, setBusy] = useState(false); const ref = useRef(null);
  const ajouter = async (fs, verifies) => {
    const ok = verifies ? fs : await verifier(fs, 'codificationDoc'); const L = [];
    for (const f of ok) { try { const r = await codifDocLireFichier(f); L.push(r.ok ? { nom: f.name, texte: r.texte, genre: r.genre } : { nom: f.name, erreur: r.msg }); } catch (e) { L.push({ nom: f.name, erreur: `« ${f.name} » n’a pas pu être lu.` }); } }
    setDocs((D) => [...D, ...L]);
  };
  const dep = useDepot((fs) => ajouter(fs, true), { multiple: true, accept: '.docx,.odt,.pdf,.txt,.md,.csv,application/pdf,text/*', refus: 'Joignez un document Word (.docx), OpenDocument (.odt), PDF ou texte.', garde: 'codificationDoc' });
  const lisibles = docs.filter((d) => d.texte);
  const envoyer = async () => {
    if (busy || (!desc.trim() && !lisibles.length)) return; setBusy(true);
    try {
      const P = iaCodifGlobalPrompt(db, { description: desc, documents: lisibles, stade }); const r = await ia.demander('codificationDocs', P); if (!r) return;
      const x = iaCodifGlobalLire(db, r.valeur, P.codes, { stade });
      if (!x.propositions.length) { toast('L’IA n’a proposé aucune règle utilisable : précisez la description ou joignez la procédure.', 'bad'); }
      onRevue({ ...x, origine: 'ia', ia: r.trace, contexte: { description: desc, documents: lisibles, stade } });
    } finally { setBusy(false); }
  };
  return (<div className="grid min-w-0 gap-3" data-codif-ia-form="">
    <Field label={stadeFixe ? 'Décrivez la règle de ce stade' : 'Décrivez votre codification'} help="Ex. « Au tirage : L, le dépôt, le millésime sur 2 chiffres, C / B / D selon la revendication, puis le code de la cuvée choisie. »">
      <TA value={desc} onChange={setDesc} rows={4} aria-label="Description de la codification" data-codif-ia-description="" /></Field>
    {stadeFixe ? null : <Field label="Portée"><select className="inp w-full" style={{ minWidth: 0 }} value={stade} onChange={(e) => setStade(e.target.value)} aria-label="Portée de la demande" data-codif-ia-portee="">
      <option value="">Toute la chaîne (tous les stades décrits)</option>
      {CODIF_GROUPES.map((g) => <optgroup key={g.id} label={g.label}>{CODIF_STADES.filter((x) => x.groupe === g.id).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</optgroup>)}
    </select></Field>}
    <div {...dep.props} className={cx('codif-depot grid gap-2 rounded-xl border border-dashed border-line p-3', dep.sur && 'sur')} data-codif-ia-docs="">
      <div className="flex flex-wrap items-center gap-2"><span className="text-sm">📎 Documents explicatifs, facultatifs (procédure, tableau des codes…) : glissez-les ici ou</span><Btn size="sm" onClick={() => ref.current && ref.current.click()}>Choisir des fichiers…</Btn>
        <input ref={ref} type="file" multiple accept=".docx,.odt,.pdf,.txt,.md,.csv" hidden onChange={(e) => { const fs = [...(e.target.files || [])]; e.target.value = ''; if (fs.length) ajouter(fs); }} aria-label="Documents explicatifs" data-codif-ia-fichier="" /></div>
      <p className="help">Lus sur cet appareil, envoyés seulement après votre accord, jamais gardés. Word protégé par un mot de passe : enregistrez-le sans mot de passe.</p>
      {docs.length ? <ul className="grid gap-1">{docs.map((d, i) => <li key={i} className="flex flex-wrap items-center gap-2 text-sm" data-codif-ia-doc={d.texte ? 'ok' : 'refuse'}>
        <span>{d.texte ? '📄' : '⚠'}</span><b translate="no">{d.nom}</b>{d.texte ? <span className="text-ink2">{`${fmt(d.texte.length)} caractères lus`}</span> : <span className="text-bad">{d.erreur}</span>}
        <button type="button" className="linkish ml-auto" onClick={() => setDocs(docs.filter((x, k) => k !== i))} aria-label={`Retirer ${d.nom}`}>✕</button></li>)}</ul> : null}
    </div>
    <div className="flex flex-wrap items-center gap-2"><IaBouton usage="codificationDocs" explique busy={busy} disabled={!desc.trim() && !lisibles.length} onClick={envoyer}>{stadeFixe ? 'Proposer la règle' : 'Proposer les règles'}</IaBouton>
      <span className="help" data-codif-ia-condition="">{!desc.trim() && !lisibles.length ? 'Décrivez la règle, ou joignez un document : l’un ou l’autre suffit.' : 'Ce qui part vous est montré avant chaque envoi.'}</span></div>
  </div>);
}

/* ---------- revue stade par stade ---------- */
const codifExCtx = (db, R, stade) => { const E = codifExemples(db, R, stade); return codifCtxExemple(db, R, stade, (E[0] || {}).value || 'fictif', todayISO(), '08:30', {}); };
// tuiles d'un code (aperçu fixe, sans réglage)
function CodifTuiles({ briques, g }) {
  const parts = (g && g.parts) || {};
  return (<div className="codif-tuiles flex flex-wrap items-end gap-1" data-codif-tuiles="">{briques.map((b, i) => { const v = parts[codifNomBrique(b, i)];
    return (<span key={i} className="codif-tuile" style={{ background: codifFond(b.type, true) }}><span className="codif-tuile-v num" translate="no">{v === undefined || v === '' ? '∅' : v}</span><span className="codif-tuile-l">{CODIF_ICONES[b.type]} {b.nom ? <span translate="no">{b.nom}</span> : (CODIF_BRIQUES.find((x) => x.id === b.type) || {}).label}</span></span>); })}</div>);
}
function CodifPropCarte({ p, i, sim, etat, setEtat, onAjuster, onPreciser, R, revue }) {
  const { db } = useApp(); const T = useCodifT(); const st = codifStadeDef(p.stade) || { label: p.stade };
  const B = useMemo(() => codifPropBriques(p.briques, sim.ren), [p.briques, sim]);
  const g = useMemo(() => { try { return codifGenerer(sim.db, p.stade, codifExCtx(sim.db, R, p.stade), { briques: B }); } catch (e) { return null; } }, [sim, B, p.stade, R]);
  const ctl = useMemo(() => codifPropositionControle(db, p, revue.tables), [db, p, revue.tables]);
  const tables = codifPropTablesUtilisees(p.briques).map((c) => revue.tables.find((t) => t.cle === c)).filter(Boolean);
  const existe = (t) => codifTables(db).some((y) => norm(y.nom).trim() === norm(t.nom).trim());
  const [prec, setPrec] = useState(''); const [ouvP, setOuvP] = useState(false); const [busy, setBusy] = useState(false);
  return (<div className={cx('codif-carte card grid min-w-0 content-start gap-2 p-3', etat === 'accepte' && 'codif-carte-ok', etat === 'refuse' && 'codif-carte-non')} data-codif-prop={p.stade} data-codif-prop-etat={etat || 'attente'}>
    <div className="flex flex-wrap items-start gap-2"><span className="codif-pastille" aria-hidden="true">{codifIconeStade(p.stade)}</span>
      <div className="min-w-0 flex-1"><div className="font-semibold">{st.label}</div>{p.note ? <div className="help" translate={p.source === 'ia' ? 'no' : undefined}>{p.note}</div> : null}</div>
      {etat === 'accepte' ? <Chip tone="ok">✓ Acceptée</Chip> : etat === 'refuse' ? <Chip tone="bad">Refusée</Chip> : <Chip>À décider</Chip>}</div>
    <div className="codif-etiquette" data-codif-prop-code=""><span className="codif-etiquette-l">Exemple</span><span className="disp num" translate="no">{g && g.ok ? g.code : '—'}</span></div>
    <CodifTuiles briques={B} g={g} />
    <p className="text-sm" translate="no">{codifRegleResume(sim.db, B, T)}</p>
    {tables.length ? <div className="flex flex-wrap gap-1 text-xs">{tables.map((t) => <Chip key={t.cle} title={(t.lignes || []).map((l) => `${l.libelle} → ${l.code}`).join(' ; ')}><span>{existe(t) ? '↺' : '＋'}</span> <span translate="no">{t.nom}</span>{` · ${(t.lignes || []).length}`}</Chip>)}</div> : null}
    {!ctl.ok ? <Notice tone="bad">{ctl.msg}</Notice> : null}
    <div className="flex flex-wrap gap-1">
      <Btn size="sm" kind={etat === 'accepte' ? 'primary' : undefined} disabled={!ctl.ok} onClick={() => setEtat(etat === 'accepte' ? '' : 'accepte')} data-codif-prop-accepter="">✓ Accepter</Btn>
      <Btn size="sm" onClick={() => setEtat(etat === 'refuse' ? '' : 'refuse')} data-codif-prop-refuser="">✕ Refuser</Btn>
      <Btn size="sm" onClick={() => onAjuster(i)} data-codif-prop-ajuster="">✏ Ajuster dans l’atelier</Btn>
      {revue.origine === 'ia' ? <Btn size="sm" onClick={() => setOuvP(!ouvP)} data-codif-prop-preciser="">💬 Préciser</Btn> : null}</div>
    {ouvP ? <div className="grid gap-2"><TA value={prec} onChange={setPrec} rows={2} aria-label={`Précision pour ${st.label}`} placeholder="ex. le compteur repart à 1 à chaque vendange, pas chaque année" />
      <div><IaBouton usage="codificationDocs" busy={busy} disabled={!prec.trim()} onClick={async () => { setBusy(true); try { if (await onPreciser(i, prec)) { setPrec(''); setOuvP(false); } } finally { setBusy(false); } }}>Redemander pour ce stade</IaBouton></div></div> : null}
  </div>);
}
// tables d'une nouvelle réponse réunies à celles de la revue (même nom : reprise ; code déjà pris : renommé)
function codifRevueFusion(revue, x) {
  const T = [...revue.tables]; const ren = {};
  x.tables.forEach((t) => { const meme = T.find((y) => norm(y.nom).trim() === norm(t.nom).trim()); if (meme) { ren[t.cle] = meme.cle; return; } let c = t.cle; let k = 2; while (T.some((y) => y.cle === c)) { c = `${t.cle}_${k}`; k += 1; } ren[t.cle] = c; T.push({ ...t, cle: c }); });
  const P = x.propositions.map((p) => ({ ...p, briques: codifBriquesMap(p.briques, (b) => ({ ...b, ...(codifRefTable(b.tableId) && ren[b.tableId.slice(1)] ? { tableId: `@${ren[b.tableId.slice(1)]}` } : {}), ...(b.si && String(b.si.variable || '').startsWith('choix:@') && ren[b.si.variable.slice(7)] ? { si: { ...b.si, variable: `choix:@${ren[b.si.variable.slice(7)]}` } } : {}) })) }));
  return { tables: T, propositions: P };
}
function CodifRevue({ revue, setRevue, onFini }) {
  const { db, R, act, uid, toast } = useApp(); const ia = useIaUsage();
  const sim = useMemo(() => codifPropositionsSimuler(db, revue.tables), [db, revue.tables]);
  const [etats, setEtats] = useState({}); const [des, setDes] = useState(todayISO()); const [aj, setAj] = useState(null);
  const acceptees = revue.propositions.filter((p, i) => etats[i] === 'accepte');
  const enregistrer = () => { const r = act((d) => codifPropositionsAppliquer(d, { propositions: acceptees, tables: revue.tables, des, par: uid, ...(revue.ia ? { ia: revue.ia } : {}), ...(revue.chaine ? { modele: revue.chaine } : {}) }), null);
    if (r && r.ok) { toast(`${r.regles} règle(s) enregistrée(s) à partir du ${fmtDate(des)}${r.tables.length ? ` ; table(s) créée(s) : ${r.tables.join(', ')}` : ''}.`); onFini(); } };
  const preciser = async (i, precision) => {
    const p = revue.propositions[i]; const c = revue.contexte || {};
    const P = iaCodifGlobalPrompt(db, { description: c.description, documents: c.documents, stade: p.stade, precedent: p.briques, precision }); const r = await ia.demander('codificationDocs', P); if (!r) return false;
    const x = iaCodifGlobalLire(db, r.valeur, P.codes, { stade: p.stade }); if (!x.propositions.length) { toast('Aucune règle utilisable dans la réponse : rien n’a changé.', 'bad'); return false; }
    const F = codifRevueFusion(revue, x); setRevue({ ...revue, tables: F.tables, propositions: revue.propositions.map((y, k) => (k === i ? F.propositions[0] : y)), remarques: [...(revue.remarques || []), ...x.remarques] }); setEtats({ ...etats, [i]: '' }); return true;
  };
  const ajuster = (i) => { const p = revue.propositions[i]; setAj({ i, ed: { des, briques: codifPropBriques(p.briques, sim.ren), note: p.note || '' } }); };
  const finAjuster = () => {
    const inv = Object.fromEntries(Object.entries(sim.ren).map(([c, id]) => [id, c])); const nouv = revue.tables.map((t) => t.cle);
    const B = codifBriquesMap(aj.ed.briques, (b) => ({ ...b, ...(b.tableId && inv[b.tableId] && nouv.includes(inv[b.tableId]) && !codifTable(db, b.tableId) ? { tableId: `@${inv[b.tableId]}` } : {}), ...(b.si && String(b.si.variable || '').startsWith('choix:') && inv[b.si.variable.slice(6)] && !codifTable(db, b.si.variable.slice(6)) ? { si: { ...b.si, variable: `choix:@${inv[b.si.variable.slice(6)]}` } } : {}) }));
    const c = codifValider(sim.db, revue.propositions[aj.i].stade, aj.ed.briques); if (!c.ok) { toast(c.msg, 'bad'); return; }
    setRevue({ ...revue, propositions: revue.propositions.map((y, k) => (k === aj.i ? { ...y, briques: B, note: aj.ed.note } : y)) }); setEtats({ ...etats, [aj.i]: 'accepte' }); setAj(null);
  };
  return (<div className="grid gap-4" data-codif-revue="">
    <div className="flex flex-wrap items-center gap-2"><h4 className="text-lg font-semibold">{revue.origine === 'ia' ? '🤖 Règles proposées par l’IA' : '📋 Règles de la chaîne type'}</h4>{revue.ia ? <IaTrace propose ia={revue.ia} /> : null}
      <span className="help">Décidez stade par stade ; rien n’est enregistré avant « Enregistrer les règles acceptées ».</span></div>
    {(revue.remarques || []).length ? <Notice tone="info" title="Remarques de l’IA"><ul className="list-disc pl-5">{revue.remarques.map((x, k) => <li key={k} translate="no">{x}</li>)}</ul></Notice> : null}
    {(revue.ignores || []).length ? <details className="text-sm"><summary className="cursor-pointer">{`${revue.ignores.length} élément(s) de la réponse écarté(s)`}</summary><ul className="list-disc pl-5">{revue.ignores.map((x, k) => <li key={k} translate="no">{x}</li>)}</ul></details> : null}
    <div className="flex flex-wrap gap-2"><Btn size="sm" onClick={() => setEtats(Object.fromEntries(revue.propositions.map((p, i) => [i, codifPropositionControle(db, p, revue.tables).ok ? 'accepte' : etats[i] || ''])))} data-codif-revue-tout="">✓ Tout accepter</Btn></div>
    <div className="codif-cartes grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,300px),1fr))' }}>
      {revue.propositions.map((p, i) => <CodifPropCarte key={`${p.stade}-${i}`} p={p} i={i} sim={sim} R={R} revue={revue} etat={etats[i] || ''} setEtat={(v) => setEtats({ ...etats, [i]: v })} onAjuster={ajuster} onPreciser={preciser} />)}
    </div>
    {!revue.propositions.length ? <Empty>Aucune règle proposée.</Empty> : null}
    <div className="card flex flex-wrap items-end gap-3 p-3" data-codif-revue-pied="">
      <Field label="Règles valables à partir du"><DI value={des} onChange={setDes} aria-label="Date d’effet des règles acceptées" /></Field>
      <Btn kind="primary" disabled={!acceptees.length} onClick={enregistrer} data-codif-revue-enregistrer="">{`Enregistrer les règles acceptées (${acceptees.length})`}</Btn>
      <Btn onClick={onFini}>Abandonner</Btn></div>
    {aj ? <Sheet wide title={`Ajuster : ${(codifStadeDef(revue.propositions[aj.i].stade) || {}).label}`} onClose={() => setAj(null)}>
      <CodifAtelier db={sim.db} R={R} stade={revue.propositions[aj.i].stade} ed={aj.ed} setEd={(f) => setAj((a) => ({ ...a, ed: typeof f === 'function' ? f(a.ed) : f }))} onEnregistrer={finAjuster} onAnnuler={() => setAj(null)} libelleOk="Garder cette règle" />
    </Sheet> : null}
  </div>);
}

/* ---------- onglet « Assistant IA & chaînes types » ---------- */
// 0.63.0-alpha.1 : modèles de l'exploitation (dans la base, jamais dans le code) — importer, exporter, enregistrer les règles en vigueur, appliquer
function CodifModelesExplSec({ setRevue }) {
  const { db, act, toast, uid, confirm } = useApp(); const verifier = useGarde(); const ref = useRef(null); const [nom, setNom] = useState(''); const M = codifModelesExpl(db);
  const onFile = async (e) => { const f0 = e.target.files && e.target.files[0]; e.target.value = ''; if (!f0) return; const [f] = await verifier([f0], 'codification'); if (!f) return; let o;
    try { o = JSON.parse(await lectureFichier(f)); } catch (er) { toast('Ce fichier n’est pas un modèle de codification d’Œnotrack.', 'bad'); return; }
    const r = act((d) => codifModeleExplImporter(d, o, { par: uid }), null); if (r && r.ok) toast(r.remplace ? `Modèle remplacé : ${r.regles} règle(s).` : `Modèle importé : ${r.regles} règle(s), proposé à chaque stade dans « D’après un modèle ».`); };
  const exporter = async (m) => { const r = codifModeleExplExporter(db, m.id); if (!r.ok) return; const n = `modele-codification-${nomFichierPropre(m.nom)}.json`; const x = await saveFile(n, new Blob([JSON.stringify(r.fichier, null, 2)], { type: 'application/json' }), 'application/json'); if (x && x.ok) toast(`Modèle exporté : ${n}.`); };
  const supprimer = async (m) => { if (await confirm({ title: `Retirer le modèle « ${m.nom} » ?`, body: 'Les règles déjà enregistrées d’après lui ne changent pas.', ok: 'Retirer', danger: true })) act((d) => codifModeleExplSupprimer(d, m.id), 'Modèle retiré.'); };
  const enregistrer = () => { const r = act((d) => codifModeleExplDepuisRegles(d, nom, { par: uid }), null); if (r && r.ok) { setNom(''); toast(`Modèle enregistré : ${r.regles} règle(s).`); } };
  return (<div className="grid gap-2" data-codif-modeles-expl="">
    <div className="flex flex-wrap items-center gap-2"><span className="codif-pastille" aria-hidden="true">🏠</span><h4 className="text-lg font-semibold">Modèles de l’exploitation</h4></div>
    <p className="help">Vos propres façons de coder, gardées dans votre base (jamais publiées) : proposées à chaque stade dans « 📋 D’après un modèle ».</p>
    {M.length ? <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,320px),1fr))' }}>{M.map((m) => <div key={m.id} className="card grid min-w-0 content-start gap-2 p-3" data-codif-modele-expl-carte={m.id}>
      <div className="font-semibold" translate="no">{m.nom}</div>{m.desc ? <p className="help">{m.desc}</p> : null}
      <div className="flex flex-wrap gap-1 text-xs">{(m.regles || []).map((r) => <Chip key={r.stade} style={{ whiteSpace: 'normal', maxWidth: '100%' }}>{codifIconeStade(r.stade)} {(codifStadeDef(r.stade) || {}).label}{r.exemple ? <> · <span translate="no">{r.exemple}</span></> : null}</Chip>)}</div>
      <div className="flex flex-wrap gap-2"><Btn size="sm" kind="primary" onClick={() => { const r = codifModeleExplPropositions(db, m.id); if (r.ok) setRevue({ ...r, origine: 'modele', chaine: `expl:${m.id}`, remarques: [], ignores: [] }); }} data-codif-modele-expl-revue={m.id}>Voir les règles proposées</Btn>
        <Btn size="sm" onClick={() => exporter(m)}>⬇ Exporter</Btn><Btn size="sm" kind="ghost" onClick={() => supprimer(m)}>Retirer</Btn></div></div>)}</div> : <p className="help">Aucun modèle de l’exploitation pour l’instant.</p>}
    <div className="flex flex-wrap items-end gap-2"><Btn onClick={() => ref.current && ref.current.click()} data-codif-modele-importer="">⬆ Importer un modèle…</Btn><input ref={ref} type="file" accept=".json,application/json" className="hidden" onChange={onFile} aria-label="Fichier du modèle de codification" data-codif-modele-fichier="" />
      <Field label="Ou enregistrer les règles en vigueur comme modèle"><TI value={nom} onChange={setNom} placeholder="Nom du modèle" aria-label="Nom du nouveau modèle" /></Field><Btn onClick={enregistrer} disabled={!nom.trim()} data-codif-modele-enregistrer="">Enregistrer comme modèle</Btn></div>
  </div>);
}
function CodifIaVue() {
  const { db } = useApp(); const [revue, setRevue] = useState(null);
  if (revue) return <CodifRevue revue={revue} setRevue={setRevue} onFini={() => setRevue(null)} />;
  return (<div className="grid min-w-0 gap-4" data-codif-ia="">
    <div className="card grid min-w-0 gap-3 p-4"><div className="flex flex-wrap items-center gap-2"><span className="codif-pastille" aria-hidden="true">🤖</span><h4 className="text-lg font-semibold">Décrire votre codification à l’IA</h4></div>
      <p className="help">Expliquez votre façon de coder les lots, pour toute la chaîne ou pour un stade, et joignez vos procédures : l’IA propose une règle par stade, que vous relisez une à une.</p>
      <CodifIaForm onRevue={setRevue} /></div>
    <CodifModelesExplSec setRevue={setRevue} />
    <div className="grid gap-2"><div className="flex flex-wrap items-center gap-2"><span className="codif-pastille" aria-hidden="true">📋</span><h4 className="text-lg font-semibold">Partir d’une chaîne type complète</h4></div>
      <p className="help">Toute une chaîne de codes, du marc à l’expédition, avec des tables d’exemple à compléter (aucune marque réelle).</p>
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,320px),1fr))' }}>
        {CODIF_CHAINES.map((c) => <div key={c.id} className="card grid min-w-0 content-start gap-2 p-3" data-codif-chaine={c.id}>
          <div className="font-semibold">{c.label}</div><div className="codif-etiquette"><span className="codif-etiquette-l">Exemples</span><span className="disp num" translate="no">{c.exemple}</span></div>
          <p className="help">{c.desc}</p><div className="flex flex-wrap gap-1 text-xs">{c.regles.map((r) => <Chip key={r.stade} style={{ whiteSpace: 'normal', maxWidth: '100%' }}>{codifIconeStade(r.stade)} {(codifStadeDef(r.stade) || {}).label}</Chip>)}</div>
          <div><Btn size="sm" kind="primary" onClick={() => { const r = codifChaineProposition(db, c.id); if (r.ok) setRevue({ ...r, origine: 'modele', remarques: [], ignores: [] }); }} data-codif-chaine-ok={c.id}>Voir les règles proposées</Btn></div></div>)}
      </div></div>
  </div>);
}
// un stade : description et documents → revue d'une seule règle
function CodifIaStadeSheet({ stade, onClose }) {
  const [revue, setRevue] = useState(null); const st = codifStadeDef(stade) || { label: stade };
  return (<Sheet wide title="🤖 Règle proposée par l’IA" sub={st.label} onClose={onClose}>
    {revue ? <CodifRevue revue={revue} setRevue={setRevue} onFini={onClose} /> : <CodifIaForm stadeFixe={stade} onRevue={setRevue} />}
  </Sheet>);
}
