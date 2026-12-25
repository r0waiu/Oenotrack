/* ============ ASSISTANT « COMMENT FAIRE… ? » (0.49.0-alpha.1, audit IA validé : IA07, usage aide, niveau 0) ============
   Une question → réponse fondée sur la documentation intégrée envoyée avec elle (chapitres et étapes de la visite guidée VISITE_CHAPITRES,
   modules MODULE_DEFS, rubriques de Paramètres PARAMS_ITEMS / PARAMS_GROUPES, notes de version récentes CHANGELOG) : rien de l'exploitation.
   La réponse (schéma IA_AIDE_SCHEMA, moteur 17ad-ia-regle.js) donne un texte et des liens { module, sub, libelle } transformés en boutons
   setTab(module, sub), seulement vers des modules affichés et autorisés. Historique de la conversation en mémoire seulement (jamais
   enregistré, perdu au rechargement). Ouvert par « 💬 Comment faire ? » (en-tête) et depuis Paramètres › Affichage & application.
   0.56.0-alpha.1 : la fenêtre s'ouvre sur les guides pas à pas (sans IA) ; la question à l'assistant IA y figure quand un service est réglé. */
const AIDE_HISTORIQUE = { L: [] }; // [{ q, reponse, liens, le }] — en mémoire seulement
const AIDE_LANGUES = { en: 'anglais', es: 'espagnol', it: 'italien', de: 'allemand', pt: 'portugais' };
// modules vers lesquels un lien est permis : affichés et autorisés (Paramètres : niveau params)
function aideModulesPermis(db, niveau) {
  return Object.keys(MODULE_DEFS).filter((id) => id !== 'declass' && (id === 'params' || moduleActif(db, id)) && niveau(id) !== 'aucun');
}
function aideDocumentation(db, permis, niveau) {
  const voir = (m) => niveau(m) !== 'aucun';
  const groupe = (id) => (PARAMS_GROUPES.find((g) => g.items.includes(id)) || {}).label || '';
  return iaAideDoc({ modules: permis.map((id) => ({ id, label: MODULE_DEFS[id].label, desc: MODULE_DEFS[id].desc })), chapitres: visiteChapitres(db, voir), guides: guidesListe(db, voir),
    rubriques: permis.includes('params') ? PARAMS_ITEMS.filter((x) => !x.module).map((x) => ({ id: x.id, label: x.label, groupe: groupe(x.id) })) : [], notes: CHANGELOG.slice(0, 3) });
}
/* 0.56.0-alpha.1 : « Comment faire ? » = bibliothèque de guides (GUIDES, 16za-guides.js), lisible sans IA : recherche, thèmes, guide
   pas à pas avec « Ouvrir l'écran » (setTab) et « Me montrer » (visite guidée sur les étapes du guide : montrerGuide, retour au guide
   à la fin) ; l'assistant IA (question en une phrase) au-dessus quand un service est réglé et l'usage « aide » permis. */
function GuideEtapes({ g, onAller, onMontrer }) {
  return (<ol className="grid gap-2" data-guide-etapes={g.id}>{g.etapes.map((e, i) => <li key={i} className="rounded-md border border-line p-3" data-guide-etape={i}>
    <div className="font-semibold"><span className="num">{`${i + 1}. `}</span>{e.titre}</div>
    <p className="text-sm">{e.texte}</p>
    {e.module || e.cible ? <div className="mt-2 flex flex-wrap gap-2">
      {e.module && e.ouvrable ? <Btn size="sm" onClick={() => onAller(e)} data-guide-ouvrir={i}>Ouvrir l’écran ↗</Btn> : null}
      {e.cible && e.ouvrable ? <Btn size="sm" kind="ghost" onClick={() => onMontrer(i)} data-guide-montrer={i}>👁 Me montrer</Btn> : null}
      {e.module && !e.ouvrable ? <span className="text-xs text-ink2">Module non affiché ou non autorisé.</span> : null}
    </div> : null}
  </li>)}</ol>);
}
function AideQuestionIa({ db, permis, niveau, onAller }) {
  const ia = useIaUsage(); const [q, setQ] = useState(''); const [busy, setBusy] = useState(false); const [L, setL] = useState(() => [...AIDE_HISTORIQUE.L]); const [coupee, setCoupee] = useState(false);
  const finRef = useRef(null);
  useEffect(() => { if (finRef.current && finRef.current.scrollIntoView && L.length) finRef.current.scrollIntoView({ block: 'nearest' }); }, [L.length, busy]);
  const demander = async () => {
    const question = q.trim(); if (!question || busy) return; setBusy(true);
    try {
      const doc = aideDocumentation(db, permis, niveau); setCoupee(iaAideDocCoupee(doc));
      const P = iaAidePrompt(question, doc, L.map((x) => ({ q: x.q, reponse: x.reponse })));
      if (LANGUE !== 'fr' && AIDE_LANGUES[LANGUE]) P.system += `\n\nRédige la réponse et les libellés des liens en ${AIDE_LANGUES[LANGUE]}.`;
      const r = await ia.demander('aide', P); if (!r) return;
      const x = iaAideLire(r.valeur, permis); const e = { q: question, reponse: x.reponse, liens: x.liens, le: new Date().toISOString() };
      AIDE_HISTORIQUE.L = [...AIDE_HISTORIQUE.L, e].slice(-20); setL(AIDE_HISTORIQUE.L); setQ('');
    } finally { setBusy(false); }
  };
  const effacer = () => { AIDE_HISTORIQUE.L = []; setL([]); };
  if (ia.refus('aide')) return <p className="help" data-aide-sans-ia="">Avec un service d’IA réglé (Paramètres › Assistant IA), vous pourrez aussi poser votre question en une phrase ; les guides ci-dessous se lisent sans IA.</p>;
  return (<div className="rounded-md border border-line p-3" data-assistant-aide="">
    <div className="font-semibold">🤖 Poser une question à l’assistant IA</div>
    <div className="aide-fil">
      {!L.length ? <p className="help">Par exemple « comment enregistrer un sulfitage ? » ou « où régler les codes de lots ? ». La réponse s’appuie sur les guides, la visite guidée, les rubriques de Paramètres et les dernières nouveautés ; rien de votre exploitation n’est envoyé.</p> : null}
      {L.map((x, k) => <div key={k} className="aide-echange" data-aide-echange={k}>
        <div className="aide-q" translate="no">{x.q}</div>
        <div className="aide-r"><p translate="no" style={{ whiteSpace: 'pre-wrap' }}>{x.reponse || '—'}</p>
          {x.liens.length ? <div className="mt-2 flex flex-wrap gap-2">{x.liens.map((l, j) => <Btn key={j} size="sm" onClick={() => onAller(l)} data-aide-lien={`${l.module}${l.sub ? `|${l.sub}` : ''}`}><span translate="no">{`${l.libelle} ↗`}</span></Btn>)}</div> : null}</div>
      </div>)}
      {busy ? <p className="help"><Sablier />L’assistant cherche dans la documentation…</p> : null}
      {coupee ? <p className="help" data-aide-doc-coupee="">La documentation est trop longue pour être envoyée en entier : la fin n’a pas été lue par l’assistant. Les guides ci-dessous restent complets.</p> : null}
      <div ref={finRef} />
    </div>
    <form className="mt-2 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); demander(); }}>
      <div className="min-w-0 flex-1" style={{ minWidth: 200 }}><Field label="Votre question"><TI value={q} onChange={setQ} placeholder="Comment faire… ?" aria-label="Votre question" maxLength={600} /></Field></div>
      <IaBouton usage="aide" busy={busy} disabled={!q.trim()} onClick={demander} data-aide-envoyer="">Demander</IaBouton>
      {L.length ? <Btn size="sm" kind="ghost" onClick={effacer} data-aide-effacer="">Effacer la conversation</Btn> : null}
    </form>
    <p className="help mt-1">La conversation reste en mémoire le temps de la session ; elle n’est jamais enregistrée.</p>
  </div>);
}
function AssistantAide({ onClose, guide0 }) {
  const { db, setTab, niveau, montrerGuide, uid } = useApp(); const [q, setQ] = useState(''); const [gid, setGid] = useState(guide0 || null);
  const voir = (m) => niveau(m) !== 'aucun';
  const permis = useMemo(() => aideModulesPermis(db, niveau), [db]); // eslint-disable-line react-hooks/exhaustive-deps
  const guides = useMemo(() => { const G = guidesListe(db, voir, (m, s) => structurePageVisible(db, uid, m, s)); return guide0 && !G.some((x) => x.id === guide0) ? [...G, ...guidesListe(db, voir).filter((x) => x.id === guide0)] : G; }, [db]); /* 0.200.0-alpha.1 : guides des écrans affichés, plus celui qu'on demande */ // eslint-disable-line react-hooks/exhaustive-deps
  const trouves = useMemo(() => guidesChercher(guides, q, (x) => traduire(x, LANGUE)), [guides, q]);
  const g = gid ? guides.find((x) => x.id === gid) : null;
  const aller = (l) => { onClose(); setTab(l.module, l.sub || undefined); };
  const montrer = (depuis) => { const P = guideParcours(g, depuis); if (P.length && montrerGuide) montrerGuide(P, g.id); };
  const nMontrer = g ? guideParcours(g).length : 0;
  // 0.198.0-alpha.1 : pendant une recherche, une seule liste, du plus proche au plus lointain
  const bouton = (x) => <button key={x.id} type="button" className="btn btn-sm justify-between text-left" style={{ width: '100%', whiteSpace: 'normal', height: 'auto' }} onClick={() => setGid(x.id)} data-guide-ouvrir-guide={x.id}>
              <span><b className="block">{x.titre}</b><span className="text-xs text-ink2">{x.resume}</span></span><span aria-hidden="true">›</span></button>;
  return (<Sheet title="💬 Comment faire ?" sub="Guides pas à pas, lisibles sans IA ; « Me montrer » désigne chaque élément à l’écran." onClose={onClose}
    footer={<Btn onClick={onClose}>Fermer</Btn>}>
    <div data-comment-faire="">
      {g ? <div data-guide={g.id}>
        <div className="mb-2 flex flex-wrap items-center gap-2"><Btn size="sm" kind="ghost" onClick={() => setGid(null)} data-guide-retour="">← Tous les guides</Btn><span className="ml-auto" />{nMontrer ? <Btn size="sm" kind="primary" onClick={() => montrer(0)} data-guide-montrer-tout="">{`▶ Me montrer tout le guide (${nMontrer})`}</Btn> : null}</div>
        <div className="text-xs text-ink2"><span aria-hidden="true">{`${guideTheme(g.theme).icone} `}</span><span>{guideTheme(g.theme).label}</span></div>
        <h3 className="text-lg font-semibold">{g.titre}</h3>
        <p className="help mb-3">{g.resume}</p>
        <GuideEtapes g={g} onAller={aller} onMontrer={montrer} />
      </div> : <>
        <AideQuestionIa db={db} permis={permis} niveau={niveau} onAller={aller} />
        <div className="mt-3"><Field label="Chercher un guide"><TI value={q} onChange={setQ} placeholder="levain, codification, clé d’accès…" aria-label="Chercher un guide" data-guides-recherche="" /></Field></div>
        {!trouves.length ? <p className="help mt-2" data-guides-aucun="">Aucun guide ne correspond : essayez un autre mot, ou la visite guidée.</p> : null}
        {q.trim() && trouves.length ? <div className="mt-3 grid gap-1" data-guides-resultats={trouves.length}>{trouves.map(bouton)}</div> : GUIDES_THEMES.map((t) => { const L = trouves.filter((x) => x.theme === t.id); if (!L.length) return null;
          return (<section key={t.id} className="mt-3" data-guides-theme={t.id}><div className="lbl mb-1"><span aria-hidden="true">{`${t.icone} `}</span><span>{t.label}</span></div>
            <div className="grid gap-1">{L.map(bouton)}</div></section>); })}
      </>}
    </div>
  </Sheet>);
}
