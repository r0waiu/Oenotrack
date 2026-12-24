/* ============ TEXTE DES DOCUMENTS (0.183.0-alpha.1) : lecture, réglage, résultats ; nommer avant de joindre ; libérer un document ============
   Moteur : 30e-docs-texte.js. Rien ne quitte l'appareil ; un document gardé seulement dans le dossier relié n'est jamais téléchargé pour cela. */
const DOCS_TEXTE_EVT = 'oenotrack-docs-texte'; let _dtx = null; const DTX = { m: new Map(), charge: null, lecture: null };
const docsTexteSignaler = () => { try { window.dispatchEvent(new Event(DOCS_TEXTE_EVT)); } catch (e) { /* ignoré */ } };
const docsTexteMode = () => { try { return docsTexteModeNorm(window.localStorage.getItem(DOCS_TEXTE_CLE)); } catch (e) { return 'non'; } };
function dtxOuvrir() {
  if (_dtx) return _dtx;
  _dtx = new Promise((res, rej) => { try { const r = window.indexedDB.open('oenotrack-docs-texte', 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('textes')) r.result.createObjectStore('textes'); }; r.onsuccess = () => { r.result.onclose = () => { _dtx = null; }; r.result.onversionchange = () => { r.result.close(); _dtx = null; }; res(r.result); }; r.onerror = () => rej(r.error || new Error('IndexedDB indisponible')); } catch (e) { rej(e); } });
  _dtx.catch(() => { _dtx = null; }); return _dtx;
}
const dtxRun = (mode, fn) => dtxOuvrir().then((d) => new Promise((res, rej) => { const tx = d.transaction('textes', mode); const rq = fn(tx.objectStore('textes')); tx.oncomplete = () => res(rq ? rq.result : undefined); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); }));
const dtxPoser = (id, t) => { const p = docsTextePli(t); DTX.m.set(id, { t, p }); };
// textes gardés, déchiffrés une fois par session ; une entrée illisible (coffre reparti de zéro) est effacée et sera relue
function docsTexteCharger() {
  if (DTX.charge) return DTX.charge;
  DTX.charge = (async () => {
    let cles = []; try { cles = await dtxRun('readonly', (s) => s.getAllKeys()); } catch (e) { return DTX.m; }
    for (const k of cles) {
      let x = null; try { x = await dtxRun('readonly', (s) => s.get(k)); const t = JSON.parse(await coffreTexteDechiffrer(x.texte)); dtxPoser(k, String(t.t || '')); } catch (e) { if (e && e.coffre) { DTX.charge = null; return DTX.m; } try { await dtxRun('readwrite', (s) => s.delete(k)); } catch (e2) { /* ignoré */ } continue; }
      if (coffreTexteEnClair(x.texte) && coffrePret()) { try { const c = await coffreTexteChiffrer(x.texte); await dtxRun('readwrite', (s) => s.put({ ...x, texte: c }, k)); } catch (e) { /* la prochaine fois */ } }
    }
    docsTexteSignaler(); return DTX.m;
  })();
  return DTX.charge;
}
async function docsTexteOublier(ids) { for (const k of ids || []) { DTX.m.delete(k); try { await dtxRun('readwrite', (s) => s.delete(k)); } catch (e) { /* ignoré */ } } if ((ids || []).length) docsTexteSignaler(); }
async function docsTexteVider() { DTX.m.clear(); DTX.charge = null; try { await dtxRun('readwrite', (s) => s.clear()); } catch (e) { /* jamais lu */ } docsTexteSignaler(); }
// documents de la base remplacée ou retirés : leur texte aussi
async function docsTextePurger(db) { let cles = []; try { cles = await dtxRun('readonly', (s) => s.getAllKeys()); } catch (e) { return; } await docsTexteOublier(docsTexteOrphelins(cles, db)); }
// texte d'un document (null : pas présent ici ; '' : sans texte)
async function docsTexteLire(d) {
  const b = await docGetLocal(d.id); if (!b) return null; const u8 = new Uint8Array(await b.arrayBuffer());
  if (docTypeOctets(u8) === 'pdf') return pdfAvecDocument(new Blob([u8], { type: 'application/pdf' }), async (doc) => {
    const n = Math.min(doc.numPages, DOCS_TEXTE_PAGES); let t = '';
    for (let i = 1; i <= n && t.length < DOCS_TEXTE_MAX; i += 1) { const pg = await doc.getPage(i); t += `${fdsTexteDePages([{ n: i, ...(await pdfPageItems(pg)) }])}\n`; try { pg.cleanup(); } catch (e) { /* ignoré */ } }
    return docsTexteNet(t);
  });
  const r = await codifDocTexte(u8, d.nom); return r.ok ? docsTexteNet(r.texte) : '';
}
// lit ce qui manque, un document à la fois ; une seule lecture à la fois ; o = { max, progres(k, n), arret() } → { lus, sans, echecs, message }
async function docsTexteConstruire(db, o) {
  if (DTX.lecture) return DTX.lecture; o = o || {};
  DTX.lecture = (async () => {
    const res = { lus: 0, sans: 0, echecs: 0, message: '' }; await docsTexteCharger(); await docsTextePurger(db);
    let locaux; try { locaux = new Set(await docKeys()); } catch (e) { res.message = 'Le rangement des documents de ce navigateur n’a pas répondu.'; return res; }
    const ids = docsTexteEtat(db, { lus: new Set(DTX.m.keys()), locaux }).aLire.slice(0, o.max || 5000); const de = (id) => (db.docs || []).find((d) => d && d.id === id);
    if (ids.some((id) => /pdf/i.test(`${de(id).mime} ${de(id).nom}`))) { try { await chargerPdfjs(); } catch (e) { res.message = 'Le lecteur de PDF n’a pas pu être chargé (hors ligne ?) : réessayez avec une connexion.'; return res; } }
    for (let i = 0; i < ids.length; i += 1) {
      if ((o.arret && o.arret()) || docsTexteMode() === 'non') break; if (o.progres) o.progres(i, ids.length);
      let t = null; try { t = await docsTexteLire(de(ids[i])); } catch (e) { t = ''; res.echecs += 1; }
      if (t === null) continue;
      try { const c = await coffreTexteChiffrer(JSON.stringify({ t })); await dtxRun('readwrite', (s) => s.put({ texte: c, le: new Date().toISOString() }, ids[i])); dtxPoser(ids[i], t); res.lus += 1; if (!t) res.sans += 1; } catch (e) { res.message = docErreurCause(e) === 'quota' ? 'Plus assez de place sur cet appareil pour garder le texte des documents.' : 'Le texte des documents n’a pas pu être gardé.'; break; }
      await new Promise((r) => setTimeout(r, 0));
    }
    if (o.progres) o.progres(ids.length, ids.length); docsTexteSignaler(); return res;
  })();
  try { return await DTX.lecture; } finally { DTX.lecture = null; }
}
function useDocsTexte() {
  const [, maj] = useState(0); useEffect(() => { const f = () => maj((n) => n + 1); window.addEventListener(DOCS_TEXTE_EVT, f); return () => window.removeEventListener(DOCS_TEXTE_EVT, f); }, []);
  return { mode: docsTexteMode(), textes: DTX.m };
}
// résultats pour une recherche (documents déjà lus) ; sauf : documents déjà trouvés par leur nom
function useDocsTexteRecherche(q, sauf, max) {
  const { db, uid } = useApp(); const T = useDocsTexte(); const actif = T.mode !== 'non' && String(q || '').trim().length >= DOCS_TEXTE_MIN; const n = T.textes.size;
  useEffect(() => { if (actif) docsTexteCharger(); }, [actif]);
  return useMemo(() => (actif && n ? docsTexteChercher(db, T.textes, q, { sauf, max, voir: (m) => moduleActif(db, m) && moduleAutorise(db, uid, m) }) : []), [db, uid, q, actif, n, (sauf || []).join()]);
}
// lecture pendant les temps morts (réglage « Automatiquement »)
function DocsTexteAuto() {
  const { db } = useApp(); const T = useDocsTexte(); const ref = useRef(db); ref.current = db; const sig = ((db && db.docs) || []).length;
  useEffect(() => {
    if (T.mode !== 'auto') return undefined; let fini = false;
    const t = setTimeout(() => { const go = () => { if (!fini && !(typeof ongletBloque === 'function' && ongletBloque())) docsTexteConstruire(ref.current, { arret: () => fini }).catch(() => null); }; if (window.requestIdleCallback) window.requestIdleCallback(go, { timeout: 15000 }); else go(); }, window.__docsTexteMs || 30000);
    return () => { fini = true; clearTimeout(t); };
  }, [T.mode, sig]);
  return null;
}
// Paramètres › Sauvegarde & Drive › Documents joints
function DocsTexteBloc() {
  const { db, toast, confirm } = useApp(); const T = useDocsTexte(); const [loc, setLoc] = useState(null); const [prog, setProg] = useState(null); const arret = useRef(false);
  useEffect(() => { let v = true; (async () => { if (T.mode !== 'non') await docsTexteCharger(); try { const k = await docKeys(); if (v) setLoc(new Set(k)); } catch (e) { if (v) setLoc(new Set()); } })(); return () => { v = false; arret.current = true; }; }, [T.mode, (db.docs || []).length]);
  if (!loc) return null; const e = docsTexteEtat(db, { lus: new Set(T.textes.keys()), locaux: loc }); let sans = 0; T.textes.forEach((x) => { if (!x.t) sans += 1; });
  const choisir = async (v) => { if (v === T.mode) return; if (v === 'non' && T.textes.size && !(await confirm({ title: 'Effacer le texte des documents de cet appareil ?', body: 'Les documents eux-mêmes ne changent pas : ils restent trouvés par leur nom. Le texte pourra être relu plus tard.', ok: 'Effacer', danger: true }))) return;
    try { if (v === 'demande') window.localStorage.removeItem(DOCS_TEXTE_CLE); else window.localStorage.setItem(DOCS_TEXTE_CLE, v); } catch (er) { /* stockage indisponible */ } if (v === 'non') await docsTexteVider(); docsTexteSignaler(); };
  const lire = async () => { arret.current = false; setProg([0, e.aLire.length]); const r = await docsTexteConstruire(db, { progres: (k, n) => setProg([k, n]), arret: () => arret.current }); setProg(null); if (r.message) toast(r.message, 'warn'); else toast(`Texte de ${r.lus} document(s) lu sur cet appareil.`); };
  return (
    <div className="min-w-0 rounded-md border border-line p-3" data-docs-texte={T.mode}>
      <div className="mb-1 text-sm font-semibold">Recherche dans le texte des documents</div>
      <p className="help">Le texte des PDF et des documents Word, OpenDocument ou texte est lu sur cet appareil, chiffré comme les documents, et jamais envoyé ni synchronisé. Un document scanné n’a pas de texte : il se trouve par son nom.</p>
      <div className="mt-2 flex flex-wrap items-end gap-2"><Field label="Lire le texte"><ListeSelect className="inp" value={T.mode} onChange={(ev) => choisir(ev.target.value)} aria-label="Lecture du texte des documents" data-docs-texte-mode="">{DOCS_TEXTE_MODES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</ListeSelect></Field>
        {T.mode !== 'non' ? prog ? <Btn onClick={() => { arret.current = true; }} data-docs-texte-arret="">{`Arrêter (${prog[0]} sur ${prog[1]})`}</Btn> : <Btn disabled={!e.aLire.length} onClick={lire} data-docs-texte-lire="">{`Lire le texte de ${e.aLire.length} document(s)`}</Btn> : null}</div>
      {T.mode !== 'non' ? <ul className="mt-2 list-disc pl-5 text-sm" data-docs-texte-resume="">{docsTexteResume(e, sans).map((x, i) => <li key={i}>{x}</li>)}</ul> : null}
    </div>);
}
// Traçabilité › Recherche : documents trouvés par leur nom, puis par leur texte
function DocsTrouvesSec({ q }) {
  const { db, uid } = useApp(); const [view, setView] = useState(null); const voir = (m) => moduleActif(db, m) && moduleAutorise(db, uid, m);
  const noms = useMemo(() => docsChercher(db, q, { voir, max: 20 }), [db, uid, q]); const txt = useDocsTexteRecherche(q, noms.map((x) => x.id), 20); if (!noms.length && !txt.length) return null;
  return (<div className="mt-3" data-trace-docs={noms.length + txt.length}><div className="lbl mb-1">📄 Documents</div>
    <ul className="space-y-1">{[...noms, ...txt].map((x) => <li key={x.id} className="text-sm" data-trace-doc={x.id} data-trace-doc-par={x.extrait !== undefined ? 'texte' : 'nom'}><button type="button" className="linkish" onClick={() => setView((db.docs || []).find((d) => d && d.id === x.id) || null)}><span translate="no">{x.titre}</span></button>{x.sous ? <span className="text-xs text-ink2" translate="no"> · {x.sous}</span> : null}{x.extrait ? <span className="block text-xs text-ink2" translate="no" data-trace-doc-extrait="">{x.extrait}</span> : null}</li>)}</ul>
    {view ? <DocViewer doc={view} onClose={() => setView(null)} /> : null}</div>);
}

/* ---------- nommer les fichiers avant de les joindre ---------- */
const DOCS_NOMMER_CLE = 'oenotrack-docs-nommer'; // 1 = demander le nom avant de joindre (cet appareil)
const docsNommerLire = () => { try { return window.localStorage.getItem(DOCS_NOMMER_CLE) === '1'; } catch (e) { return false; } };
// joindre(fichiers, noms) ; rend { deposer (à donner à la zone de dépôt), bloc (case et liste à nommer) }
function useDocsNommer(joindre) {
  const [on, setOn] = useState(docsNommerLire); const [L, setL] = useState(null); const [busy, setBusy] = useState(false);
  const basculer = (v) => { setOn(v); try { if (v) window.localStorage.setItem(DOCS_NOMMER_CLE, '1'); else window.localStorage.removeItem(DOCS_NOMMER_CLE); } catch (e) { /* ignoré */ } };
  const deposer = (fs) => { if (!fs || !fs.length) return undefined; if (!on) return joindre(fs, null); setL((X) => [...(X || []), ...Array.from(fs).map((f) => ({ f, nom: f.name }))]); return undefined; };
  const ok = async () => { const X = L; setBusy(true); try { await joindre(X.map((x) => x.f), X.map((x) => x.nom)); } finally { setBusy(false); setL(null); } };
  const bloc = (<div className="w-full" data-docs-nommer={on ? 'oui' : 'non'}>
    <label className="check-l inline-flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" style={{ accentColor: 'var(--accent)' }} checked={on} onChange={(e) => basculer(e.target.checked)} data-docs-nommer-case="" /><span>Choisir le nom avant de joindre</span></label>
    {L ? <div className="mt-2 space-y-2 rounded-md border border-line p-3" data-docs-nommer-liste={L.length}>
      {L.map((x, i) => <div key={i} className="flex flex-wrap items-center gap-2"><input className="inp" style={{ flex: '1 1 200px', width: 'auto' }} value={x.nom} maxLength={DOC_TITRE_MAX} onChange={(e) => setL(L.map((y, k) => (k === i ? { ...y, nom: e.target.value } : y)))} aria-label={`Nom du document ${i + 1}`} data-docs-nommer-nom={i} /><span className="text-xs text-ink2"><span>fichier :</span>{' '}<span translate="no">{x.f.name}</span></span><Btn size="sm" kind="ghost" onClick={() => setL(L.length > 1 ? L.filter((_, k) => k !== i) : null)} aria-label={`Ne pas joindre ${x.f.name}`}>✕</Btn></div>)}
      <div className="flex flex-wrap gap-2"><Btn kind="primary" disabled={busy} onClick={ok} data-docs-nommer-ok="">{`✓ Joindre (${L.length})`}</Btn><Btn disabled={busy} onClick={() => setL(null)}>Annuler</Btn></div>
    </div> : null}</div>);
  return { deposer, bloc, attente: !!L };
}

/* ---------- libérer la copie d'un seul document (dossier relié) ---------- */
function DocLiberer({ d }) {
  const DD = useDocsDemande(); const { toast, confirm } = useApp(); const [busy, setBusy] = useState(false);
  if (!DD.lie || DD.liberes[d.id] || DD.gardes[d.id] || docFdsEnVigueur(d) || !DOC_DISTANT.envoye || !DOC_DISTANT.envoye(d.id)) return null;
  const go = async () => {
    if (!(await confirm({ title: 'Libérer la copie de ce document ?', body: `« ${docNom(d)} » quitte cet appareil (${docTaille(d.taille)}) et reste dans ${DD.nom || 'le dossier relié'} : il se télécharge à l’ouverture. Sans connexion, il ne s’ouvre pas.`, ok: 'Libérer' }))) return;
    setBusy(true); let n = 0; let msg = ''; try { n = await DOC_DISTANT.liberer({ ids: [d.id] }); } catch (e) { msg = (e && e.message) || 'Libération impossible.'; } setBusy(false);
    if (n) toast('Copie libérée : le document reste dans le dossier relié.'); else toast(msg || 'Rien à libérer : le document n’est pas encore dans le dossier, ou une synchronisation est en cours.', 'warn');
  };
  return <button type="button" className="chip" disabled={busy} onClick={go} title="Retirer la copie de cet appareil : le document reste dans le dossier relié" data-doc-liberer={d.id}>{busy ? 'Libération…' : 'Libérer'}</button>;
}
