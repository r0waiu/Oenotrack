/* ============ CONFIGURATION GUIDÉE ET VISITE GUIDÉE (0.43.0-alpha.3) ============
   - Questionnaire (moteur 16z-personnalisation.js) : à la toute première ouverture (après la page de présentation) ou depuis Paramètres ;
     mode Basique ou Avancé (durée estimée d'après les questions qui s'appliquent), une question par écran, barre de progression, aperçu des
     changements, application en une fois (base vide ou actuelle), compte administrateur créé si l'équipe se connecte, code de secours.
   - Visite guidée : bulles qui pointent les vrais onglets et boutons de l'écran (Suivant, Précédent, Passer ; Échap), lancée à la fin du
     questionnaire ou par « ❓ Visite guidée » (en-tête, Paramètres). */

// 0.57.0-alpha.1 : appellations produites, cochées dans le référentiel des vignobles choisis (recherche, dénominations sous leur appellation)
function PersoAppellations({ r, v, set }) {
  const L = Array.isArray(v) ? v : []; const [q, setQ] = useState(''); const RR = persoRegionsDe(r); const nq = norm(q);
  const parR = useMemo(() => RR.map((g) => ({ g, items: appRefRegion(g).filter(appEnVigueur).sort((a, b) => (a.parentId ? 1 : 0) - (b.parentId ? 1 : 0) || (a.eu === b.eu ? a.nom.localeCompare(b.nom, 'fr') : a.eu === 'AOP' ? -1 : 1)) })), [RR.join()]);
  const vdf = appVinDeFrance(); const bascule = (id) => set(L.includes(id) ? L.filter((x) => x !== id) : [...L, id]);
  const ligne = (a) => (<label key={a.id} className={cx('perso-choix', L.includes(a.id) && 'perso-choix-on', a.parentId && 'ml-6')} data-perso-app={a.id}><input type="checkbox" checked={L.includes(a.id)} onChange={() => bascule(a.id)} /> <span translate="no">{a.nom}</span> <span className="text-xs text-ink2">{a.genre === 'dgc' ? 'dénomination' : a.eu}</span></label>);
  return (<div className="grid gap-2" data-perso-appellations="">
    <input className="inp" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une appellation…" aria-label="Rechercher une appellation" />
    {L.length ? <p className="help" data-perso-app-n="">{`${L.length} appellation(s) cochée(s)`}</p> : null}
    {vdf && RR.some((g) => (profilRegionDef(g) || {}).pays === 'France') ? ligne(vdf) : null}
    {parR.map(({ g, items }) => { const I = items.filter((a) => !nq || norm(a.nom).includes(nq) || (a.alias || []).some((x) => norm(x).includes(nq)) || L.includes(a.id)); return I.length ? (<div key={g} className="grid gap-1"><div className="lbl" translate="no">{profilRegionDef(g).nom}</div>
      <div className="grid gap-1" style={{ maxHeight: 320, overflow: 'auto' }}>{I.slice(0, nq ? 200 : 120).map(ligne)}</div></div>) : null; })}
  </div>);
}
function QuestionChamp({ q, v, set, err, r }) {
  const opts = persoOptions(q, r);
  if (q.type === 'appellations') return <PersoAppellations r={r || {}} v={v} set={set} />;
  if (q.type === 'groupe') { const o = v && typeof v === 'object' ? v : {}; return (<div className="grid max-w-xl gap-2" data-perso-groupe={q.id}>{persoAdminChamps(r).map((c) => <Field key={c.id} label={c.label} help={c.aide}><TI value={o[c.id] || ''} onChange={(x) => set({ ...o, [c.id]: x })} aria-label={c.label} data-perso-champ={c.id} /></Field>)}</div>); }
  if (q.type === 'choix') return <div className="grid gap-2" role="radiogroup" aria-label={q.texte}>{opts.map((o) => <label key={o.id} className={cx('perso-choix', v === o.id && 'perso-choix-on')}><input type="radio" name={q.id} checked={v === o.id} onChange={() => set(o.id)} /> <span>{o.label}</span></label>)}</div>;
  if (q.type === 'multi') { const L = Array.isArray(v) ? v : []; return <div className="grid gap-2" aria-label={q.texte}>{opts.map((o) => <label key={o.id} className={cx('perso-choix', L.includes(o.id) && 'perso-choix-on')}><input type="checkbox" checked={L.includes(o.id)} onChange={(e) => set(e.target.checked ? uniq([...L, o.id]) : L.filter((x) => x !== o.id))} /> <span>{o.label}</span></label>)}</div>; }
  if (q.type === 'oui_non') return <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={q.texte}>{[...(q.auto ? [[null, q.auto]] : []), [true, 'Oui'], [false, 'Non']].map(([b, l]) => { const on = b === null ? v == null || v === '' : v === b; return <label key={l} className={cx('perso-choix', on && 'perso-choix-on')}><input type="radio" name={q.id} checked={on} onChange={() => set(b)} /> <span>{l}</span></label>; })}</div>;
  if (q.type === 'liste') return <TA value={v || ''} onChange={set} rows={5} placeholder="ex. Julien Morel" aria-label={q.texte} />;
  if (q.type === 'nombre') return <NI value={v ?? ''} onChange={set} aria-label={q.texte} style={{ maxWidth: 160 }} />;
  if (q.type === 'date') return <DI value={v || ''} onChange={set} aria-label={q.texte} style={{ maxWidth: 200 }} />;
  if (q.type === 'compte') { const c = v || {}; const sc = (k, x) => set({ ...c, [k]: x }); return (<div className="grid max-w-md gap-2" data-perso-compte="">
    <Field label="Identifiant"><TI value={c.identifiant || ''} onChange={(x) => sc('identifiant', x)} placeholder="ex. julien" autoComplete="username" aria-label="Identifiant" /></Field>
    <Field label="Nom affiché"><TI value={c.nom || ''} onChange={(x) => sc('nom', x)} placeholder="ex. Julien Morel" aria-label="Nom affiché" /></Field>
    <Field label="Mot de passe"><MdpInput value={c.mdp || ''} onChange={(x) => sc('mdp', x)} label="Mot de passe" autoComplete="new-password" /><MdpJauge mdp={c.mdp || ''} min={8} /></Field>
    <Field label="Confirmer le mot de passe"><MdpInput value={c.mdp2 || ''} onChange={(x) => sc('mdp2', x)} label="Confirmer le mot de passe" autoComplete="new-password" /></Field>
  </div>); }
  return <TI value={v || ''} onChange={set} aria-label={q.texte} autoFocus />;
}

// 0.49.0-alpha.1 (IA11, usage configuration, niveau 0 : moteur 17ad-ia-regle.js) : description facultative de l'exploitation → réponses
// proposées (contrôlées par persoValider ; jamais le compte ni le choix de la base) qui préremplissent le questionnaire, relu écran par écran.
// La description n'est pas enregistrée.
// 0.57.0-alpha.1 : sans clé d'IA utilisable, la description se fait après avoir saisi une clé ici (service et clé, gardée dans le coffre de
// cet appareil comme dans Paramètres › Assistant IA) ; sans clé, le questionnaire se remplit à la main
function PersoIaCle({ onPret }) {
  const [c, setC] = useState(() => iaConfigLire()); const [guide, setGuide] = useState(false); /* 0.58.0-alpha.2 : guide du modèle installé sur l'ordinateur (68kb) */ const P = iaActivePerso(c); const F = iaFournisseur(P.fournisseur); const [cle, setCle] = useState(''); const [err, setErr] = useState('');
  const enregistrer = () => { const k = cle.trim(); if (!k && F.id !== 'perso') { setErr('Collez la clé API du service choisi.'); return; } const n0 = iaConfigLire(); const la = iaAssistants(n0).find((a) => a.id === iaAssistantPlace(F.id)); const r = iaAssistantEnregistrer(n0, { nom: la ? la.nom : '', fournisseur: F.id, modele: la ? la.modele : '', url: la ? la.url : '', cle: k }, la ? la.id : ''); /* 0.169.0-alpha.1 : un assistant de l'appareil, par défaut */ const rd = r.ok ? iaAssistantDefautSet(r.config, r.id) : r; if (!rd.ok) { setErr(rd.msg); return; } const n = ['configuration', 'configurationParcours'].reduce((x, u) => iaChoixRetenir(x, u, ''), rd.config); if (!iaConfigEcrire(n)) { setErr('Impossible d’enregistrer la clé dans ce navigateur.'); return; } setC(iaConfigLire()); setCle(''); setErr(''); onPret(); };
  return (<div className="grid gap-2" data-perso-ia-cle="">
    <p className="text-sm"><b>Préremplir avec l’IA (facultatif)</b>{' '}<span>Œnotrack ne fournit pas d’IA : avec votre propre compte (Claude, ChatGPT, Gemini, Mistral…), collez sa clé API pour décrire votre exploitation en quelques phrases. Sinon, répondez simplement aux questions.</span></p>
    <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }}>
      <Field label="Service d’IA"><SI plain value={F.id} onChange={(id) => setC({ ...c, fournisseur: id, defaut: '' })} options={IA_FOURNISSEURS.filter((x) => x.id !== 'perso').map((x) => ({ value: x.id, label: x.nom }))} aria-label="Service d’IA" /></Field>
      <Field label={`Clé API ${F.court}`} help={F.aide}><input className="inp" type="password" autoComplete="off" spellCheck={false} value={cle} onChange={(e) => setCle(e.target.value)} placeholder={F.id === 'anthropic' ? 'sk-ant-…' : 'clé API'} aria-label="Clé API" data-perso-ia-cle-champ="" /></Field>
    </div>
    <div className="flex flex-wrap items-center gap-2"><Btn size="sm" onClick={enregistrer} data-perso-ia-cle-ok="">Enregistrer la clé sur cet appareil</Btn>{F.console ? <a className="linkish text-sm" href={F.console} target="_blank" rel="noopener noreferrer">Créer une clé ↗</a> : null}<span className="text-xs text-ink2">Chiffrée dans le coffre de cet appareil, jamais dans la base ; modifiable dans Paramètres › Assistant IA.</span></div>
    <p className="text-sm"><span>Sans compte ni clé :</span>{' '}<button type="button" className="linkish" onClick={() => setGuide(true)} data-perso-ia-local="">🖥 utiliser un modèle d’IA installé sur cet ordinateur…</button></p>
    {err ? <div className="login-err" role="alert">{err}</div> : null}
    {guide ? <IaLocalGuide config={c} onConfig={(n) => { if (iaConfigEcrire({ ...iaConfigLire(), ...n })) { setC(iaConfigLire()); onPret(); } }} onClose={() => setGuide(false)} /> : null}
  </div>);
}
function PersoDescription({ onReponses }) {
  const ia = useIaUsage(); const [txt, setTxt] = useState(''); const [busy, setBusy] = useState(false); const [res, setRes] = useState(null); const [pret, setPret] = useState(() => iaPour('configuration').pret);
  if (!pret) return <PersoIaCle onPret={() => setPret(iaPour('configuration').pret)} />;
  const preremplir = async () => {
    if (busy || !txt.trim()) return; setBusy(true);
    try { const r = await ia.demander('configuration', iaPersoPrompt(txt)); if (!r) return; const x = iaPersoReponses(r.valeur); onReponses(x.reponses); setRes({ n: Object.keys(x.reponses).length, refusees: x.refusees }); }
    finally { setBusy(false); }
  };
  return (<div className="grid gap-2" data-perso-description="">
    <Field label="Décrivez votre exploitation en quelques phrases (facultatif)" help="ex. « Récoltant en Champagne, 8 ha, bio, tirage par un prestataire, nous sommes trois »"><TA value={txt} onChange={setTxt} rows={3} aria-label="Description de l’exploitation" /></Field>
    <div><IaBouton usage="configuration" busy={busy} disabled={!txt.trim()} onClick={preremplir}>Préremplir</IaBouton></div>
    {res ? <Notice tone={res.n ? 'info' : 'warn'} title={`${res.n} réponse(s) préremplie(s)`}><span>Choisissez un mode : chaque réponse proposée est marquée « 🤖 » et se relit écran par écran ; rien n’est appliqué avant « Appliquer et commencer ».</span>{res.refusees.length ? <span>{` ${res.refusees.length} proposition(s) écartée(s) (réponse non valable).`}</span> : null}</Notice> : null}
  </div>);
}
function Questionnaire({ premiere, onClose, onVisite }) {
  const app = useApp(); const { db, act, uid, toast, connecter } = app; const ctxQ = useMemo(() => ({ premiere: !!premiere }), [premiere]);
  const [mode, setMode] = useState(''); const [rep, setRep] = useState(() => persoDefauts(db, ctxQ)); const [i, setI] = useState(0); const [err, setErr] = useState('');
  const [fin, setFin] = useState(null); const [busy, setBusy] = useState(false);
  const [proposees, setProposees] = useState([]); // 0.49.0-alpha.1 (IA11) : réponses préremplies par l'IA, à relire écran par écran
  const [parcours, setParcours] = useState(false); const [extras, setExtras] = useState(null); // 0.62.0-alpha.1 : parcours de questions-réponses avec l'IA, propositions hors questionnaire
  const nExtras = extras ? (extras.operations || []).length + (extras.fractions || []).length : 0;
  const Q = mode ? persoQuestions(mode, rep, ctxQ) : []; const q = Q[i] || null; const apercu = mode && i >= Q.length;
  const plan = useMemo(() => (apercu ? persoPlan(db, mode, rep, ctxQ) : null), [apercu, db, mode, rep, ctxQ]);
  // 0.57.0-alpha.1 : vignobles ou appellations changés → types de vins recalculés (déduits des appellations cochées, sinon limités aux possibles)
  const set = (v) => { setRep((x) => { const n = { ...x, [q.id]: v }; if (q.id === 'statut') { const av = structureOptionsPour(structureTypesPerso(x)); const O = structureOptionsPour(structureTypesPerso(n)); n.suivis = O.filter((o) => !av.includes(o) || persoListe(x.suivis).includes(o)); } /* 0.200.0-alpha.1 : options de l'activité proposées, à décocher */ if (q.id === 'regions' || q.id === 'appellations') { const P = persoTypesPossibles(n); const A = Array.isArray(n.appellations) ? n.appellations.filter((id) => appRefDef(id) && persoRegionsDe(n).includes(appRefDef(id).region) || appEstVsig(appRefDef(id) || {})) : []; if (q.id === 'regions') n.appellations = A;
    const ded = A.length ? uniq(A.flatMap((id) => { const a = appRefDef(id); return a && !a.libre && !appEstVsig(a) ? appTypes(a) : []; })) : []; n.types = ded.length ? P.filter((t) => ded.includes(t)) : (x.types || []).filter((t) => P.includes(t)); } return n; }); setErr(''); setProposees((L) => L.filter((x) => x !== q.id)); };
  const preremplir = (reponses) => { setRep((x) => ({ ...x, ...reponses })); setProposees(Object.keys(reponses)); };
  const suivant = () => { const m = persoValider(q, rep[q.id], rep); if (m) { setErr(m); return; } setErr(''); setI(i + 1); };
  const appliquer = async () => {
    const v = persoValiderTout(mode, rep, ctxQ); if (!v.ok) { const k = Object.keys(v.erreurs)[0]; setI(Math.max(0, Q.findIndex((x) => x.id === k))); setErr(v.erreurs[k]); return; }
    if (busy) return; setBusy(true); let nb = 0; // 0.203.0-alpha.1 : réglages vraiment changés
    try {
      if (plan.baseVide) { const nd = normalizeDb(emptyDb()); syncConfig(nd); const r = persoAppliquer(nd, plan, uid); if (!r.ok) { toast(r.msg, 'bad'); return; } nb = r.n; if (nExtras) { const e = iaParcoursAppliquer(nd, extras, { par: uid }); if (!e.ok) { toast(e.msg, 'bad'); return; } } persoMemoriser(nd, mode, rep, uid); if (!app.replaceDb(nd, null, 'Configuration guidée : base vide')) return; }
      else { const r = act((d) => { const x = persoAppliquer(d, plan, uid); if (!x.ok) return x; nb = x.n; if (nExtras) { const e = iaParcoursAppliquer(d, extras, { par: uid }); if (!e.ok) return e; } return persoMemoriser(d, mode, rep, uid); }); if (!r || !r.ok) return; }
      let code = '';
      if (rep.acces === 'equipe' && rep.compte && !securiteActive(db)) {
        const c = rep.compte; const h = await mdpEmpreinte(c.mdp); code = codeSecoursNouveau(); const hs = await mdpEmpreinte(codeSecoursNorm(code));
        const r = act((d) => { const r1 = securiteActiver(d, { identifiant: c.identifiant, nom: c.nom, mdp: h, secours: hs }); if (r1.ok) { if (plan.verrouMin != null && plan.verrouMin !== securiteReglages(d).verrouMin) securiteRegler(d, { verrouMin: plan.verrouMin }); auditAjouter(d, [{ uid: r1.id, action: 'securite', resume: 'Identifiants activés (configuration guidée)' }]); } return r1; }, null, { systeme: true });
        if (r && r.ok) { nb += 1; dernierIdentEcrire(String(c.identifiant).trim()); connecter(r.id, false, { rester: true }); } else code = '';
      }
      setFin({ n: nb + nExtras, code });
    } finally { setBusy(false); }
  };
  if (fin) return (<Sheet title="Œnotrack est configuré" onClose={onClose} footer={<><Btn onClick={onClose}>Plus tard</Btn><Btn kind="primary" onClick={() => { onClose(); onVisite(); }} data-perso-visite="">❓ Lancer la visite guidée</Btn></>}>
    <div data-perso-fin={fin.n}><p>{fin.n ? `${fmt(fin.n)} réglage(s) appliqué(s). Vous les retrouvez et les modifiez dans Paramètres ; le questionnaire peut être relancé à tout moment.` : 'Vos réponses correspondent déjà aux réglages en place : rien n’a changé.'}</p>
      {fin.code ? <div className="mt-3"><Notice tone="warn" title="Code de secours de l’administrateur">Notez ce code et gardez-le en lieu sûr : il permet de reprendre la main si le mot de passe est perdu. Il ne sera plus affiché.</Notice><CodeSecoursBloc code={fin.code} /></div> : null}
      <p className="mt-3 text-sm text-ink2">La visite guidée montre les principaux onglets et boutons de l’écran (moins d’une minute).</p></div>
  </Sheet>);
  return (<Sheet wide title="🧭 Configurer Œnotrack" sub={mode ? `${PERSO_MODES.find((m) => m.id === mode).label} · environ ${persoDuree(mode, rep, ctxQ)} min` : 'Quelques questions pour régler l’application d’avance, sans aller chercher dans les paramètres.'} onClose={onClose}
    footer={!mode ? <Btn onClick={onClose}>{premiere ? 'Plus tard (garder le jeu d’exemple)' : 'Fermer'}</Btn> : apercu ? <><Btn onClick={() => setI(Q.length - 1)}>← Modifier mes réponses</Btn><Btn kind="primary" onClick={appliquer} disabled={busy} data-perso-appliquer="">✓ Appliquer et commencer</Btn></>
      : <><Btn onClick={() => (i ? setI(i - 1) : setMode(''))}>← Précédent</Btn><Btn kind="primary" onClick={suivant} data-perso-suivant="">Suivant →</Btn></>}>
    <div data-questionnaire={parcours ? 'ia' : mode || 'mode'}>
      {parcours ? <ParcoursIa onRetour={() => setParcours(false)} onTermine={({ reponses, extras: ex }) => { preremplir(reponses); setExtras(ex); setParcours(false); setMode('avance'); setI(0); }} /> : !mode ? <><div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))' }} data-perso-modes="">
        {PERSO_MODES.map((m) => <button key={m.id} type="button" className="card perso-mode p-4 text-left" onClick={() => { setMode(m.id); setI(0); }} data-perso-mode={m.id}>
          <div className="text-lg font-semibold">{m.label}</div><div className="text-sm text-ink2">{`${persoQuestions(m.id, rep, ctxQ).length} questions · environ ${persoDuree(m.id, rep, ctxQ)} min`}</div>
          <p className="mt-2 text-sm">{m.id === 'basique' ? 'L’essentiel : votre exploitation, vos vins, vos revendications, votre chai et votre équipe.' : 'En plus : identifiants douaniers, cave et dégorgement, plan de vinification, alertes de conformité, opérateurs, campagne, onglet d’ouverture.'}</p></button>)}
      </div>
        <button type="button" className="card perso-mode mt-3 w-full p-4 text-left" onClick={() => setParcours(true)} data-perso-mode="ia">
          <div className="text-lg font-semibold">🎲 Avec l’IA : questions-réponses</div><div className="text-sm text-ink2">{`${IA_PARCOURS_TOURS_MAX} séries de questions au plus · à votre rythme`}</div>
          <p className="mt-2 text-sm">Un assistant virtuel pose des questions adaptées à vos réponses et propose, en plus du questionnaire avancé, les opérations à afficher et les sous-fractions de pressurage.</p></button>
        {/* 0.58.0-alpha.2 : choix du mode d'abord ; préremplissage par l'IA (service et clé, ou modèle installé sur l'ordinateur) replié en dessous */}
        <Aide id="perso-ia" replie className="mt-3" titre="🤖 Préremplir avec l’IA (facultatif)" resume="Décrivez l’exploitation en quelques phrases : les réponses proposées se relisent écran par écran."><PersoDescription onReponses={preremplir} /></Aide></> : apercu ? <div data-perso-apercu="">
        <h3 className="mb-2 font-semibold">Voici ce qui sera réglé</h3>
        {PERSO_SECTIONS.concat([['onglets', 'Onglets']]).map(([sid, slib]) => { const L = plan.changements.filter((c) => c.groupe === sid); return L.length ? <div key={sid} className="mb-2"><div className="lbl">{slib}</div><ul className="list-disc pl-5 text-sm">{L.map((c, k) => <li key={k}><span>{c.label}</span> : <span translate="no">{c.apres}</span></li>)}</ul></div> : null; })}
        {plan.structure ? (() => { const d0 = plan.baseVide ? emptyDb() : db; const C = structureCaches({ ...d0, settings: { ...(d0.settings || {}), modulesOff: Object.keys(plan.modules).filter((m) => !plan.modules[m]), profilViticole: null, structure: { forces: plan.structure.forces } } }, plan.structure.types, plan.structure.niveau).filter((x) => x.raison === 'niveau' || x.raison === 'activite'); const M = C.filter((x) => x.groupe === 'modules'); return C.length ? (<div className="mb-2" data-perso-caches={C.length}><div className="lbl">Caché pour commencer</div><p className="text-sm">{M.map((x, i) => <span key={x.cle}>{i ? ', ' : ''}<span>{x.label}</span></span>)}{M.length ? ' ; ' : ''}<span>{`${C.length - M.length} page(s) ou réglage(s) moins courant(s)`}</span>. <span>Chacun revient dès qu’il contient des données.</span></p></div>) : null; })() : null}
        {nExtras ? <div className="mb-2" data-perso-extras=""><div className="lbl">Proposé par le parcours avec l’IA</div><ul className="list-disc pl-5 text-sm">
          {(extras.operations || []).map((o) => <li key={o.id}><span>{o.afficher ? 'Opération affichée' : 'Opération masquée'}</span> : <span translate="no">{o.label}</span></li>)}
          {(extras.fractions || []).map((f) => <li key={f.label}><span>Fraction de pressurage ajoutée</span> : <span translate="no">{f.label}</span></li>)}
</ul></div> : null}
        <p className="help"><span>Rien n’est supprimé : ce qui est caché se réaffiche dans Paramètres › Structure & affichage.</span>{plan.baseVide ? <span>{' '}Le jeu d’exemple est remplacé par une base vide.</span> : null}</p>
      </div> : <div data-perso-question={q.id}>
        <div className="perso-progres" aria-hidden="true"><div style={{ width: `${Math.round((i / Q.length) * 100)}%` }} /></div>
        <div className="mb-1 text-xs text-ink2"><span>{(PERSO_SECTIONS.find((s) => s[0] === q.section) || ['', ''])[1]}</span> · <span>{`question ${i + 1} / ${Q.length}`}</span></div>
        <h3 className="mb-1 text-lg font-semibold">{q.texte}</h3>{proposees.includes(q.id) ? <div className="mb-1"><Chip tone="info" data-perso-propose={q.id}>🤖 proposé par l’IA, à relire</Chip></div> : null}{q.aide ? <p className="help mb-3">{q.aide}</p> : <div className="mb-3" />}
        <form onSubmit={(e) => { e.preventDefault(); suivant(); }}><QuestionChamp q={q} v={rep[q.id]} set={set} err={err} r={rep} /><button type="submit" hidden /></form>
        {err ? <div className="login-err mt-2" role="alert">{err}</div> : null}
      </div>}
    </div>
  </Sheet>);
}

/* ---------- visite guidée par chapitres (0.45.0-alpha.1 ; chapitres : VISITE_CHAPITRES, 16z) ----------
   Sommaire des chapitres (modules affichés et autorisés), « L’essentiel » ou « Tout voir » ; chaque étape ouvre l'onglet et le sous-onglet
   voulus, puis met la cible en avant (bulle et halo) ; une cible absente est sautée. Suivant / Précédent / flèches, Échap pour fermer.
   0.48.0-alpha.1 : sommaire toujours dans l'écran (centré d'après sa hauteur réelle, en haut sous 600 px, boutons dans un pied collant),
   fermé au toucher du voile ; bulle placée sous, au-dessus ou à côté de la cible, jamais dessus quand il y a la place (au téléphone :
   feuille basse) ; cible « A || B » (repli) ; nombre d'étapes et durée annoncés ; parcours « L’essentiel » (VISITE_ESSENTIEL, 16z). */
const visiteAttendre = (ms) => new Promise((r) => setTimeout(r, ms));
const visiteOnglets = () => [...document.querySelectorAll('main [role=tablist]')].find((x) => !x.closest('[data-onglet-groupe]') && x.getClientRects().length > 0) || null;
// 0.158.0-alpha.1 : une liste de choix est mise en avant par son champ visible (la liste native, invisible, reste dans la page)
const visiteCible1 = (sel) => { try { let el = sel === '@onglets' ? visiteOnglets() : document.querySelector(sel); if (el && el.classList && el.classList.contains('liste-natif') && el.parentElement) el = el.parentElement; return el && el.getClientRects().length > 0 ? el : null; } catch (x) { return null; } };
const visiteCible = (sel) => { for (const s of String(sel || '').split('||')) { const el = visiteCible1(s.trim()); if (el) return el; } return null; };
const VISITE_MARGE = 12;
// position de la bulle (largeur W, hauteur h) autour du rectangle r de la cible, dans un écran vw × vh
function visitePlacer(r, W, h, vw, vh) {
  const m = VISITE_MARGE; const tel = vw < 640;
  if (!r) return { top: Math.max(m, (vh - h) / 2), left: Math.max(m, (vw - W) / 2), cote: 'centre' };
  const cx0 = Math.max(m, Math.min(vw - W - m, r.x + r.w / 2 - W / 2));
  const haut = Math.max(m, Math.min(vh - h - m, Math.max(r.y, m)));
  if (vh - (r.y + r.h) >= h + 2 * m) return { top: r.y + r.h + m, left: cx0, cote: 'dessous' };
  if (r.y >= h + 2 * m) return { top: r.y - h - m, left: cx0, cote: 'dessus' };
  if (!tel && vw - (r.x + r.w) >= W + 2 * m) return { top: haut, left: r.x + r.w + m, cote: 'droite' };
  if (!tel && r.x >= W + 2 * m) return { top: haut, left: r.x - W - m, cote: 'gauche' };
  // 0.203.0-alpha.1 (L6b-05) : la feuille va du côté où elle cache le moins la cible (en haut quand la cible est dans le bas de l'écran)
  if (tel) { const hf = Math.min(h, vh * 0.45); const cache = (a, b) => Math.max(0, Math.min(b, r.y + r.h) - Math.max(a, r.y)); return cache(0, hf) < cache(vh - hf, vh) ? { feuille: true, enHaut: true, cote: 'feuille' } : { feuille: true, cote: 'feuille' }; }
  return { top: vh - h - m, left: vw - W - m, cote: 'coin' };
}
// 0.56.0-alpha.1 : `parcours` (chapitres déjà choisis : un guide « Comment faire ? » montré à l'écran) lance la visite sans sommaire ;
// `onFin` est appelé à la dernière étape ou par « Revenir au guide ». Bouton `ouvrir` d'une étape (« ⋯ » de l'en-tête au téléphone) :
// ouvert quand la cible est rangée, refermé à l'étape suivante ou à la fermeture.
const visiteVisible = (sel) => { try { const el = document.querySelector(sel); return el && el.getClientRects().length > 0 ? el : null; } catch (x) { return null; } };
function visiteRefermer(ref) { const sel = ref.current; ref.current = null; const b = sel ? visiteVisible(sel) : null; if (b && b.getAttribute('aria-expanded') === 'true') b.click(); }
// 0.158.0-alpha.1 : cible rangée dans un repli fermé (filtres au téléphone) : le repli est ouvert le temps de l'étape, puis refermé
const visiteReplier = (ref) => { const d = ref.current; ref.current = null; if (d && d.open && document.body.contains(d)) { const s = d.querySelector(':scope > summary'); if (s) s.click(); else d.open = false; } };
function VisiteGuidee({ onClose, parcours, onFin }) {
  const { db, nav, setTab, niveau, uid } = useApp(); const ouvertRef = useRef(null); const cibleRef = useRef(''); const replRef = useRef(null);
  useRetourCouche(true, onClose); // 0.152.0-alpha.1
  useEffect(() => () => { visiteRefermer(ouvertRef); visiteReplier(replRef); }, []);
  const voir = (m) => niveau(m) !== 'aucun';
  const chapitres = useMemo(() => visiteChapitres(db, voir, (m, s) => structurePageVisible(db, uid, m, s)), [db]); // eslint-disable-line react-hooks/exhaustive-deps
  const essentiel = useMemo(() => visiteEssentiel(db, voir, (m, s) => structurePageVisible(db, uid, m, s)), [db]); // eslint-disable-line react-hooks/exhaustive-deps
  const [file, setFile] = useState(parcours || null); const [pos, setPos] = useState({ c: 0, e: 0, dir: 1 }); const [r, setR] = useState(null); const [pret, setPret] = useState(false); const [fin, setFin] = useState(false);
  const [hB, setHB] = useState(0); const bulleRef = useRef(null);
  const navRef = useRef(nav); navRef.current = nav; const elRef = useRef(null);
  const ch = file ? file[pos.c] : null; const et = ch ? ch.etapes[pos.e] : null;
  const total = file ? sum(file, (c) => c.etapes.length) : 0; const rangE = file ? sum(file.slice(0, pos.c), (c) => c.etapes.length) + pos.e + 1 : 0;
  const nTout = sum(chapitres, (c) => c.etapes.length);
  const deplacer = (dir) => { setPret(false); setHB(0); /* 0.203.0-alpha.1 : hauteur mesurée à chaque étape (celle du sommaire envoyait toute la visite en bas du téléphone) */ setPos((p) => { const F = file || []; let c = p.c; let e = p.e + dir;
    if (e >= ((F[c] || {}).etapes || []).length) { c += 1; e = 0; } else if (e < 0) { c -= 1; e = c >= 0 ? F[c].etapes.length - 1 : 0; }
    if (c >= F.length) { if (parcours && onFin) { setTimeout(onFin, 0); return p; } setFin(true); return p; } if (c < 0) return { c: 0, e: 0, dir: 1 }; return { c, e, dir }; }); };
  const mesurer = () => { let el = elRef.current; if ((!el || !document.body.contains(el)) && cibleRef.current) { el = visiteCible(cibleRef.current); elRef.current = el; } /* cible remplacée par un nouveau rendu : retrouvée */
    if (!el || !document.body.contains(el)) { setR(null); return; } const b = el.getBoundingClientRect(); setR((x) => (x && x.x === b.left && x.y === b.top && x.w === b.width && x.h === b.height ? x : { x: b.left, y: b.top, w: b.width, h: b.height })); };
  useEffect(() => { if (!file || fin || !et) return undefined; let annule = false; setPret(false);
    (async () => {
      const sub = et.sub || null;
      if (ch.module && (navRef.current.tab !== ch.module || (sub && navRef.current.sub !== sub))) { setTab(ch.module, sub || undefined); await visiteAttendre(380); }
      if (et.clic != null) { const T = visiteOnglets(); const b = T ? T.querySelectorAll('[role=tab]')[et.clic] : null; if (b && b.getAttribute('aria-selected') !== 'true') { b.click(); await visiteAttendre(320); } }
      if (ouvertRef.current && ouvertRef.current !== et.ouvrir) { visiteRefermer(ouvertRef); await visiteAttendre(120); }
      if (replRef.current) { visiteReplier(replRef); await visiteAttendre(80); }
      if (annule) return; cibleRef.current = et.cible || ''; let el = visiteCible(et.cible);
      if (!el && et.ouvrir) { const b = visiteVisible(et.ouvrir); if (b && b.getAttribute('aria-expanded') !== 'true') { b.click(); ouvertRef.current = et.ouvrir; await visiteAttendre(200); el = visiteCible(et.cible); } }
      if (!el) { await visiteAttendre(250); el = visiteCible(et.cible); }
      if (annule) return; if (!el) { deplacer(pos.dir || 1); return; }
      { const dd = el.closest('details:not([open])'); const sm = dd && dd.querySelector(':scope > summary'); if (sm && sm !== el && !sm.contains(el)) { sm.click(); replRef.current = dd; await visiteAttendre(150); if (annule) return; el = visiteCible(et.cible) || el; } }
      elRef.current = el; const haute = el.getBoundingClientRect().height > window.innerHeight * 0.55; // cible haute : son début en haut de l'écran
      try { el.scrollIntoView({ block: haute ? 'start' : 'center', inline: 'nearest' }); } catch (x) { /* ignoré */ } await visiteAttendre(60); if (!annule) { mesurer(); setPret(true); }
    })();
    return () => { annule = true; };
  }, [file, pos, fin]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const f = () => mesurer(); window.addEventListener('resize', f); window.addEventListener('scroll', f, true); return () => { window.removeEventListener('resize', f); window.removeEventListener('scroll', f, true); }; }, []);
  useEffect(() => { if (!pret) return undefined; const h = setInterval(mesurer, 350); return () => clearInterval(h); }, [pret]); /* la page peut encore bouger après la mesure (images, polices) */
  React.useLayoutEffect(() => { const b = bulleRef.current; if (!b || b.classList.contains('visite-feuille')) return; const h = Math.ceil(b.offsetHeight); if (h && Math.abs(h - hB) > 1) setHB(h); }); // hauteur réelle de la bulle (0.56.0-alpha.1 : jamais celle de la feuille basse, plus large, qui faisait osciller le placement)
  useEffect(() => { const k = (ev) => { if (ev.key === 'Escape') onClose(); else if (file && !fin && pret && ev.key === 'ArrowRight') deplacer(1); else if (file && !fin && pret && ev.key === 'ArrowLeft') deplacer(-1); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }); // eslint-disable-line react-hooks/exhaustive-deps
  const lancer = (L) => { setHB(0); setFin(false); setR(null); elRef.current = null; setPos({ c: 0, e: 0, dir: 1 }); setFile(L); };
  const sommaire = () => { setFile(null); setFin(false); setR(null); };
  const vw = typeof window !== 'undefined' ? window.innerWidth : 800; const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  if (!file || fin) {
    const W = Math.min(460, vw - 2 * VISITE_MARGE); const h = hB || Math.min(560, vh - 2 * VISITE_MARGE);
    const top = vh < 600 || vw < 600 ? VISITE_MARGE : Math.max(VISITE_MARGE, (vh - h) / 2);
    const nE = sum(essentiel, (c) => c.etapes.length);
    return ReactDOM.createPortal(<div className="visite" role="dialog" aria-modal="true" aria-label="Visite guidée" data-visite-sommaire="">
      <div className="visite-voile" onClick={onClose} data-visite-voile="" />
      <div ref={bulleRef} className="visite-bulle visite-sommaire card" style={{ top, left: Math.max(VISITE_MARGE, (vw - W) / 2), width: W, maxHeight: vh - 2 * VISITE_MARGE }}>
        <div className="visite-corps">
          <div className="font-semibold">{fin ? 'Fin de la visite' : '❓ Visite guidée'}</div>
          <p className="text-sm text-ink2">{fin ? 'Choisissez un autre chapitre, ou fermez la visite.' : 'Choisissez un chapitre (un module), ou faites tout le tour. Seuls les modules affichés sont présentés.'}</p>
          {essentiel.length ? <button type="button" className="btn btn-sm mt-2 justify-between" style={{ width: '100%' }} onClick={() => lancer(essentiel)} data-visite-essentiel=""><span>★ L’essentiel</span><span className="text-xs text-ink2">{`${nE} étapes · ~${visiteDuree(nE)} min`}</span></button> : null}
          <div className="my-2 grid gap-1" data-visite-chapitres="">{chapitres.map((c) => <button key={c.id} type="button" className="btn btn-sm justify-between" style={{ width: '100%' }} onClick={() => lancer([c])} data-visite-chapitre={c.id}><span>{c.titre}</span><span className="text-xs text-ink2">{`${c.etapes.length} étape(s)`}</span></button>)}</div>
        </div>
        <div className="visite-pied flex flex-wrap items-center gap-2"><Btn size="sm" kind="ghost" onClick={onClose} data-visite-passer="">Fermer</Btn><span className="ml-auto" /><Btn size="sm" kind="primary" onClick={() => lancer(chapitres)} data-visite-tout="">{`Tout voir · ${nTout} étapes · ~${visiteDuree(nTout)} min →`}</Btn></div>
      </div>
    </div>, document.body);
  }
  const W = Math.min(340, vw - 2 * VISITE_MARGE); const P = visitePlacer(r, W, hB || 200, vw, vh);
  const halo = r ? (() => { const y0 = Math.max(r.y - 6, 4); const y1 = Math.min(r.y + r.h + 6, vh - 4); return { left: r.x - 6, top: y0, width: r.w + 12, height: Math.max(0, y1 - y0) }; })() : null; // halo limité à l'écran
  const dernier = pos.c === file.length - 1 && pos.e === ch.etapes.length - 1;
  return ReactDOM.createPortal(<div className="visite" data-visite={rangE} data-visite-chap={ch.id} role="dialog" aria-modal="true" aria-label="Visite guidée">
    {pret && halo ? <div className="visite-cible" style={halo} /> : <div className="visite-voile" />}
    {pret ? <div ref={bulleRef} className={cx('visite-bulle card', P.feuille && 'visite-feuille', P.enHaut && 'visite-feuille-haut')} style={P.feuille ? undefined : { top: P.top, left: P.left, width: W }} data-visite-cote={P.cote}>
      <div className="text-xs text-ink2"><span>{ch.titre}</span>{` · étape ${rangE} / ${total}`}</div>
      <div className="font-semibold">{et.titre}</div><p className="text-sm">{et.texteTel && vw <= 900 ? et.texteTel : et.texte}</p>
      <div className="mt-2 flex flex-wrap gap-2"><Btn size="sm" kind="ghost" onClick={onClose} data-visite-passer="">Passer</Btn>{parcours ? (onFin ? <Btn size="sm" kind="ghost" onClick={onFin} data-visite-retour-guide="">Revenir au guide</Btn> : null) : <Btn size="sm" kind="ghost" onClick={sommaire} data-visite-retour="">Sommaire</Btn>}<span className="ml-auto" />{rangE > 1 ? <Btn size="sm" onClick={() => deplacer(-1)}>← Précédent</Btn> : null}<Btn size="sm" kind="primary" onClick={() => deplacer(1)} data-visite-suivant="">{dernier ? 'Terminer' : 'Suivant →'}</Btn></div>
    </div> : null}
  </div>, document.body);
}
// Paramètres : relancer la configuration guidée ou la visite
function ConfigurationGuideeCard() {
  const { db, openQuestionnaire, openVisite, openAide } = useApp(); const lect = useLectureSeule('params'); const p = (db.settings || {}).personnalisation;
  return (<div className="card mb-4 p-4" data-config-guidee="">
    <div className="mb-1 font-semibold">🧭 Configuration guidée</div>
    <p className="text-sm text-ink2">{p ? `Dernière configuration : ${fmtDate(String(p.le).slice(0, 10))} (mode ${(PERSO_MODES.find((m) => m.id === p.mode) || { label: p.mode }).label}). Vos réponses sont reprises si vous la relancez.` : 'Quelques questions pour régler l’application d’avance (basique ou avancé).'}</p>
    <div className="mt-2 flex flex-wrap gap-2">{lect ? null : <Btn onClick={() => openQuestionnaire({ premiere: false })} data-config-relancer="">Relancer le questionnaire</Btn>}<Btn onClick={() => openVisite()}>❓ Visite guidée</Btn>{openAide ? <Btn onClick={() => openAide()} data-aide-params="">💬 Comment faire ?</Btn> : null}</div>
  </div>);
}
