/* ============ ONGLET 2 : OPÉRATIONS & ASSEMBLAGES · ONGLET DÉCLASSEMENTS ============
   0.48.0-alpha.1 : « ＋ Nouvelle opération » (sélecteur : recherche, favoris, dernières), journal (50 lignes puis « Afficher plus »),
   actions de ligne dans « ⋯ », filtre « à vérifier », états vides, aide repliable, sous-onglet « Journal »
   0.49.0-alpha.1 : « Décrire l'opération… » (IA01, saisie en langage courant, dictée), pastille « 🤖 IA » des opérations proposées par l'IA (S4)
   0.74.0-alpha.5 : saisies groupées sur une ligne repliable du journal (journalRegrouper, 16jb), bascule « Grouper / Détailler » (60d) */
function OpWarns({ r, open, setOpen }) {
  const { act } = useApp(); const op = r.op;
  if (!r.warns.length) return <span className="text-xs text-ink2">—</span>;
  return (
    <div>
      <button type="button" className="rounded-full" onClick={(e) => { e.stopPropagation(); setOpen(!open); }} aria-expanded={open} title="Afficher le détail des avertissements"><WarnChip n={r.warns.length} verified={op.verifie} /></button>
      {open ? <div className="mt-1 space-y-1"><ul className="list-disc pl-4 text-xs text-warn">{r.warns.map((w, i) => <li key={i}>{w}</li>)}</ul>{!r.locked ? <Btn size="sm" onClick={() => act((d) => opToggleVerified(d, op.id), op.verifie ? 'Marqueur « à vérifier » rétabli.' : 'Opération marquée comme vérifiée.')}>{op.verifie ? 'Remettre « à vérifier »' : '✓ Marquer comme vérifiée'}</Btn> : null}</div> : null}
    </div>
  );
}

/* 0.48.0-alpha.1 — sélecteur « ＋ Nouvelle opération » : recherche, favoris et dernières opérations choisies (souvenir de cet appareil,
   localStorage oenotrack-ops-choix = { favoris: [id], recentes: [id] }, jamais dans la base) ; les familles restent dans le sélecteur. */
const OPS_CHOIX_KEY = 'oenotrack-ops-choix'; const OPS_RECENTES_MAX = 6;
const opsChoixLire = () => { try { const o = JSON.parse(window.localStorage.getItem(OPS_CHOIX_KEY) || '{}'); return { favoris: Array.isArray(o && o.favoris) ? o.favoris.filter((x) => typeof x === 'string') : [], recentes: Array.isArray(o && o.recentes) ? o.recentes.filter((x) => typeof x === 'string') : [], couleur: OP_COULEURS_IDS.includes(o && o.couleur) ? o.couleur : '', phase: OP_PHASES_IDS.includes(o && o.phase) ? o.phase : '' }; } catch (e) { return { favoris: [], recentes: [], couleur: '', phase: '' }; } }; // 0.95.0-alpha.2 : phase choisie // 0.70.0-alpha.1 : couleur choisie (pastilles)
const opsChoixEcrire = (o) => { try { window.localStorage.setItem(OPS_CHOIX_KEY, JSON.stringify(o)); } catch (e) { /* stockage indisponible : souvenir de la session seulement */ } };
const JOURNAL_PAGE = 50;
// 0.143.0-alpha.1 : colonnes du journal (clés = titres) et texte de chacune pour le tri et les filtres
const JOURNAL_COLS = ['Date', 'Opération', 'Lots', 'Contenants', 'Détail', 'Volume', 'Opérateur(s)', 'Contrôle'];
function journalTexte(db, R, r, k) {
  if (k === 'Date') return fmtDate(r.op.date); if (k === 'Opération') return opNom(r.op);
  if (k === 'Lots') return r.lots.map((l) => lotCode(db, R, l)).join(' '); if (k === 'Contenants') return r.conts.map((c) => contName(db, c)).join(' ');
  if (k === 'Détail') return `${r.text || ''}${r.op.notes && !r.op.repli ? ` ${r.op.notes}` : ''}`; if (k === 'Volume') return r.vol != null ? fmtL(r.vol) : '';
  if (k === 'Opérateur(s)') return operateursNoms(db, r.op.operateurs) || ''; if (k === 'Contrôle') return r.warns.length ? (r.op.verifie ? 'vérifié' : 'à vérifier') : '';
  return '';
}

// bouton d'une opération du sélecteur, avec son étoile de favori ; raccourci (favori, dernière) : « ★ Libellé » / « ↺ Libellé » d'un seul texte
function OpChoixBtn({ t, prefixe, fav, onChoisir, onFav, disabled }) {
  const { db } = useApp(); const x = opDef(db, t); if (!x) return null; const coul = opCouleursDe(db, x);
  return (
    <span className="op-choix">
      <Btn disabled={disabled} title={x.aide || OP_HELP[x.base] || ''} onClick={() => onChoisir(t)} data-op-choix={t} data-op-raccourci={prefixe ? '' : undefined} data-op-couleurs={coul.join(' ')}>{prefixe ? `${prefixe} ${x.label}` : <><span aria-hidden="true" className="mr-1 opacity-70">{opIcone(db, t)}</span>{x.label}</>}{coul.length && !prefixe ? <OpCouleursPoints db={db} c={coul} /> : null}</Btn>
      {onFav ? <button type="button" className="op-fav" aria-pressed={fav} aria-label={fav ? `Retirer ${x.label} des favoris` : `Ajouter ${x.label} aux favoris`} title={fav ? 'Retirer des favoris' : 'Épingler en favori'} onClick={() => onFav(t)}>{fav ? '★' : '☆'}</button> : null}
    </span>
  );
}

// 0.70.0-alpha.1 : pastilles de couleur d'une opération réservée à certains vins (rouge, rosé, blanc)
function OpCouleursPoints({ db, c }) {
  return (<span className="ml-1 inline-flex items-center gap-0.5" aria-hidden="true">{c.map((id) => <i key={id} style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: (couleurDef(db, id) || {}).couleur || '#999', border: '1px solid var(--line)' }} />)}</span>);
}
// pastilles « Toutes · Blanc · Rosé · Rouge » (choix des opérations, catalogue) : les opérations communes restent toujours proposées
function OpCouleursFiltre({ value, onChange, comptes }) {
  const L = [['', 'Toutes'], ...OP_COULEURS];
  return (<div className="flex flex-wrap items-center gap-1" role="group" aria-label="Couleur du vin" data-ops-couleurs-filtre="">
    <span className="mr-1 text-sm text-ink2">Couleur du vin :</span>
    {L.map(([id, l]) => <button key={id || 'tous'} type="button" className={cx('btn btn-sm', value === id && 'btn-primary')} aria-pressed={value === id} onClick={() => onChange(id)} data-ops-couleur={id || 'tous'}>{l}{comptes ? <span className="ml-1 font-normal">{`(${comptes[id || 'tous']})`}</span> : null}</button>)}
  </div>);
}

// 0.95.0-alpha.2 : pastilles « Moût · Fermentation · Vin » (phase « Bouteilles » seulement si une opération de la liste lui est propre)
function OpPhasesFiltre({ value, onChange, comptes, bouteilles }) {
  const L = [['', 'Toutes'], ...OP_PHASES.filter(([id]) => id !== 'bout' || bouteilles || value === 'bout')];
  return (<div className="flex flex-wrap items-center gap-1" role="group" aria-label="Phase du vin" data-ops-phases-filtre="">
    <span className="mr-1 text-sm text-ink2">Phase du vin :</span>
    {L.map(([id, l]) => <button key={id || 'tous'} type="button" className={cx('btn btn-sm', value === id && 'btn-primary')} aria-pressed={value === id} onClick={() => onChange(id)} data-ops-phase={id || 'tous'}>{l}{comptes ? <span className="ml-1 font-normal">{`(${comptes[id || 'tous']})`}</span> : null}</button>)}
  </div>);
}

/* 0.49.0-alpha.1 (IA01, usage « saisie », niveau 2) — « Décrire l'opération… » : phrase tapée ou dictée (reconnaissance vocale du navigateur),
   l'IA choisit l'opération, les contenants et les produits dans les listes envoyées (codes courts, 17ab-ia-chai) ; le formulaire s'ouvre
   prérempli (encadré « Prérempli par l'IA », trace « ia » gardée à la validation) ; opération inconnue ou ambiguë : liste de choix. */
const IA_PREREMPLI = {}; // trace.le → { phrase, notes } (souvenir de la session, jamais dans la base) : encadré du formulaire prérempli
const iaReconnaissanceVocale = () => (typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)) || null;
function useDictee(onTexte) {
  const [ecoute, setEcoute] = useState(false); const ref = useRef(null); const R0 = iaReconnaissanceVocale();
  useEffect(() => () => { try { if (ref.current) ref.current.abort(); } catch (e) { /* déjà arrêtée */ } }, []);
  const basculer = () => {
    if (!R0) return; if (ecoute && ref.current) { try { ref.current.stop(); } catch (e) { /* déjà arrêtée */ } return; }
    let r; try { r = new R0(); } catch (e) { return; }
    r.lang = (LANGUES.find((l) => l.id === LANGUE) || LANGUES[0]).locale; r.interimResults = false; r.continuous = false; r.maxAlternatives = 1;
    r.onresult = (e) => { const t = Array.from(e.results || []).map((x) => (x[0] ? x[0].transcript : '')).join(' ').trim(); if (t) onTexte(t); };
    r.onend = () => setEcoute(false); r.onerror = () => setEcoute(false);
    ref.current = r; setEcoute(true); try { r.start(); } catch (e) { setEcoute(false); }
  };
  return { dispo: !!R0, ecoute, basculer };
}
// 0.203.0-alpha.1 (audit L7-08) : où part le son d'une dictée, dit à côté du micro (avant : seulement au survol, invisible au toucher)
const DicteeAide = () => <p className="help mt-1" data-dictee-aide="">🎤 Dictée : votre navigateur peut envoyer le son à son éditeur (Google pour Chrome, Microsoft pour Edge, Apple pour Safari) pour le changer en texte. Œnotrack ne garde pas le son.</p>;
// encadré du formulaire prérempli par l'IA (52-opform, nouvelle opération ou opération à réaliser ouverte avec la trace « ia »)
function IaPrerempliNotice({ ia }) {
  const x = (ia && IA_PREREMPLI[ia.le]) || {};
  return (
    <div className="ia-prerempli mb-3" data-ia-prerempli="">
      <Notice tone="warn" title="Prérempli par l’IA : relisez avant de valider">
        {x.phrase ? <div><span>D’après : </span><q translate="no">{x.phrase}</q></div> : null}
        {x.source === 'fiche' ? <div>Valeurs lues sur la photo de la fiche remplie.</div> : null}
        {(x.notes || []).length ? <ul className="mt-1 list-disc pl-4">{x.notes.map((n, i) => <li key={i}>{n}</li>)}</ul> : null}
        <div className="mt-1 text-xs">Vérifiez l’opération, les contenants, les produits et les quantités : rien n’est enregistré avant « ✓ Valider », et l’opération gardera la mention « 🤖 IA ».</div>
      </Notice>
    </div>
  );
}
// champ « Décrire l'opération… » : opIds = opérations proposées par le sélecteur ; onOuvrir(type, preset) ouvre le formulaire prérempli
function IaSaisieChamp({ opIds, onOuvrir, disabled, contId }) {
  const { db, defaultDate } = useApp(); const ia = useIaUsage();
  const [phrase, setPhrase] = useState(''); const [busy, setBusy] = useState(false); const [res, setRes] = useState(null);
  const dictee = useDictee((t) => setPhrase((p) => (p ? `${p} ${t}` : t)));
  const raison = ia.refus('saisie');
  const ouvrir = (r, type) => {
    const R1 = getR(db, iaChaiIso(r.lu.lu.date) || defaultDate);
    const x = iaSaisiePreset(db, R1, r.codes, r.lu.lu, type, r.trace);
    const notes = [...x.notes, ...(r.lu.question ? [r.lu.question] : [])];
    if (x.preset.ia) IA_PREREMPLI[x.preset.ia.le] = { phrase: r.phrase, notes };
    setRes(null); setPhrase(''); onOuvrir(type, x.preset);
  };
  const lancer = async () => {
    const t = phrase.trim(); if (!t || busy) return;
    const P = iaSaisiePrompt(db, getR(db, defaultDate), contId ? `${t} (contenant : ${(db.contenants.find((c) => c.id === contId) || {}).nom || ''})` : t, { opIds, date: defaultDate });
    setBusy(true); const r = await ia.demander('saisie', { system: P.system, texte: P.texte, schema: P.schema, nom: P.nom }); setBusy(false);
    if (!r) return;
    const lu = iaSaisieLire(P.codes, r.valeur); const rr = { lu, codes: P.codes, trace: r.trace, phrase: t };
    if (lu.type) ouvrir(rr, lu.type); else setRes(rr);
  };
  return (
    <div className="ia-saisie" data-ia-saisie="">
      <div className="flex flex-wrap items-center gap-2">
        <input className="inp min-w-0 flex-1" style={{ minWidth: 200 }} value={phrase} onChange={(e) => setPhrase(e.target.value)} placeholder="Décrire l’opération…" aria-label="Décrire l’opération en langage courant" disabled={disabled || !!raison} title={raison || 'ex. « sulfitage de la cuve 08 à 3 g/hL », « soutirage de la cuve 05 vers la cuve 06, 20 hL »'} data-ia-saisie-phrase=""
          onKeyDown={(e) => { if (e.key === 'Enter' && phrase.trim()) { e.preventDefault(); e.stopPropagation(); lancer(); } }} />
        {dictee.dispo ? <Btn kind={dictee.ecoute ? 'primary' : undefined} onClick={dictee.basculer} disabled={disabled || !!raison} aria-pressed={dictee.ecoute} aria-label={dictee.ecoute ? 'Arrêter la dictée' : 'Dicter l’opération'} title="Dictée par la reconnaissance vocale du navigateur (selon le navigateur, le son peut être traité par son éditeur)" data-ia-dictee="">{dictee.ecoute ? '⏹' : '🎤'}</Btn> : null}
        <IaBouton usage="saisie" busy={busy} disabled={disabled || !phrase.trim()} onClick={lancer} data-ia-saisie-ok="">Préremplir</IaBouton>
      </div>
      {dictee.dispo && !disabled && !raison ? <DicteeAide /> : null}
      {res ? <div className="mt-2" data-ia-saisie-choix="">
        <Notice tone="info" title={res.lu.choix.length ? 'Plusieurs opérations possibles : choisissez' : 'Opération non reconnue'}>
          {res.lu.question ? <div translate="no">{res.lu.question}</div> : null}
          {res.lu.choix.length ? <div className="mt-2 flex flex-wrap gap-2">{res.lu.choix.map((t) => <Btn key={t} size="sm" onClick={() => ouvrir(res, t)} data-ia-choix-op={t}>{(opDef(db, t) || {}).label || t}</Btn>)}</div>
            : <div>Choisissez l’opération dans la liste ci-dessous, ou précisez la phrase.</div>}
        </Notice>
      </div> : null}
    </div>
  );
}

function NouvelleOpChoix({ groupes, cachees, horsModules, versBouteilles, onChoisir, onChoisirPreset, onFermer, figee }) {
  const { db, uid, setTab } = useApp();
  useRetourCouche(true, onFermer); // 0.152.0-alpha.1
  const [q, setQ] = useState(''); const [choix, setChoixS] = useState(opsChoixLire); const champ = useRef(null);
  const montrees = useMemo(() => groupes.flatMap((g) => g.items), [groupes]); const tous = useMemo(() => [...montrees, ...(horsModules || []), ...(cachees || [])], [montrees, horsModules, cachees]); // 0.200.0-alpha.1 : la recherche trouve aussi les opérations cachées
  const setChoix = (f) => setChoixS((c) => { const n = f(c); opsChoixEcrire(n); return n; });
  const fav = (t) => setChoix((c) => ({ ...c, favoris: c.favoris.includes(t) ? c.favoris.filter((x) => x !== t) : [...c.favoris, t] }));
  const choisir = (t) => { setChoix((c) => ({ ...c, recentes: [t, ...c.recentes.filter((x) => x !== t)].slice(0, OPS_RECENTES_MAX) })); onChoisir(t); };
  useEffect(() => { if (champ.current) { try { champ.current.focus({ preventScroll: true }); } catch (e) { champ.current.focus(); } } }, []);
  const favoris = uniq(choix.favoris.map(opFusionVers)).filter((t) => tous.includes(t)); const recentes = uniq(choix.recentes.map(opFusionVers)).filter((t) => tous.includes(t)); // 0.131.0-alpha.1 : un favori sur une opération fusionnée mène à l'opération gardée
  // 0.70.0-alpha.1 : filtre par couleur de vin (gardé sur cet appareil) — les opérations communes à tous les vins restent proposées
  const couleur = choix.couleur || ''; const comptes = useMemo(() => opsCouleursComptes(db, montrees), [db, montrees]);
  const phase = choix.phase || ''; const comptesP = useMemo(() => opsPhasesComptes(db, opsPourCouleur(db, montrees, couleur)), [db, montrees, couleur]); const phaseBout = useMemo(() => montrees.some((t) => opPhasesDe(db, t).includes('bout')), [db, montrees]); // 0.95.0-alpha.2
  const groupesC = couleur || phase ? groupes.map((g) => ({ ...g, items: g.items.filter((t) => opPourCouleur(db, t, couleur) && opPourPhase(db, t, phase)) })).filter((g) => g.items.length) : groupes;
  // 0.198.0-alpha.1 (audit E-M2) : noms avant l'aide, mots usuels, « SO2 » = « SO₂ » ; saisies des autres modules avec leur page
  const nq = opRechNorm(q); const trT = (x) => traduire(x);
  const trouvesR = useMemo(() => opsRechercher(db, q, tous, trT), [db, q, tous]); const trouves = trouvesR.map((x) => x.id);
  const ailleurs = useMemo(() => saisiesAilleurs(db, q, (m) => moduleActif(db, m) && niveauModule(db, uid, m) === 'ecriture', trT), [db, q, uid]);
  // le nom exact est dans un autre module (« tirage », « analyse ») : ces saisies d'abord, Entrée y mène
  const ailleursAvant = ailleurs.length > 0 && (!trouvesR.length || ailleurs[0].r < trouvesR[0].r);
  const allerA = (x) => setTab(x.module, x.sub || undefined);
  const blocAilleurs = <div className={trouves.length ? (ailleursAvant ? 'mb-3' : 'mt-3') : undefined} data-nouvelle-op-ailleurs={ailleurs.length}><div className="lbl">Se saisit dans un autre module</div>
          <div className="flex flex-wrap gap-2">{ailleurs.map((x) => <Btn key={x.id} onClick={() => allerA(x)} data-op-ailleurs={x.id}><span>{x.label}</span><span className="ml-2 font-normal text-ink2" aria-hidden="true">→</span><span className="ml-1 font-normal text-ink2">{moduleNom(x.module === 'pressoir' ? 'vendanges' : x.module)}</span>{x.page ? <><span className="mx-1 text-ink2" aria-hidden="true">›</span><span className="font-normal text-ink2">{x.page}</span></> : null}</Btn>)}</div></div>;
  const btn = (t, prefixe) => <OpChoixBtn key={`${prefixe || ''}${t}`} t={t} prefixe={prefixe} fav={choix.favoris.includes(t)} onChoisir={choisir} onFav={prefixe ? null : fav} disabled={figee} />;
  return (
    <div className="nouvelle-op card p-3" data-nouvelle-op-panneau="" role="region" aria-label="Choisir une opération" onKeyDown={(e) => { if (e.key === 'Escape' && !document.querySelector('.overlay')) { e.stopPropagation(); onFermer(); } }}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input ref={champ} className="inp min-w-0 flex-1" style={{ minWidth: 180 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une opération…" aria-label="Rechercher une opération" data-nouvelle-op-recherche=""
          onKeyDown={(e) => { if (e.key === 'Enter' && ailleursAvant) { e.preventDefault(); allerA(ailleurs[0]); } else if (e.key === 'Enter' && trouves.length && !figee) { e.preventDefault(); choisir(trouves[0]); } }} />
      </div>
      {/* 0.76.0-alpha.1 (audit d'ergonomie) : recherche d'abord ; la saisie en langage courant (IA) vient en second, plus discrète ; une seule
          fermeture (bouton « ▴ Masquer le choix » ou Échap) */}
      {onChoisirPreset ? <div className="nouvelle-op-ia mb-3"><div className="help mb-1">🤖 Ou décrivez l’opération en une phrase (préremplissage par l’assistant IA) :</div><IaSaisieChamp opIds={tous} disabled={figee} onOuvrir={(t, preset) => { setChoix((c) => ({ ...c, recentes: [t, ...c.recentes.filter((x) => x !== t)].slice(0, OPS_RECENTES_MAX) })); onChoisirPreset(t, preset); }} /></div> : null}
      {nq ? null : <div className="mb-3 flex flex-wrap gap-x-6 gap-y-2"><OpCouleursFiltre value={couleur} onChange={(c) => setChoix((x) => ({ ...x, couleur: c }))} comptes={comptes} /><OpPhasesFiltre value={phase} onChange={(c) => setChoix((x) => ({ ...x, phase: c }))} comptes={comptesP} bouteilles={phaseBout} /></div>}
      {nq ? (<>
        {ailleursAvant ? blocAilleurs : null}
        {trouves.length ? <div className="flex flex-wrap gap-2" data-nouvelle-op-trouves="">{trouves.map((t) => btn(t))}</div> : ailleurs.length ? null : <Empty>Aucune opération ne correspond à « {q.trim()} ».</Empty>}
        {!ailleursAvant && ailleurs.length ? blocAilleurs : null}
      </>) : (<>
        {favoris.length || recentes.length ? <div className="mb-3 grid gap-3 sm:grid-cols-2">
          {favoris.length ? <div data-ops-favoris=""><div className="lbl">★ Favoris</div><div className="flex flex-wrap gap-2">{favoris.map((t) => btn(t, '★'))}</div></div> : null}
          {recentes.length ? <div data-ops-recentes=""><div className="lbl">Dernières utilisées</div><div className="flex flex-wrap gap-2">{recentes.map((t) => btn(t, '↺'))}</div></div> : null}
        </div> : <p className="help mb-2">☆ à côté d’une opération : l’épingler en favori (sur cet appareil).</p>}
        <div className="ops-familles grid gap-3">
          {groupesC.map((g) => (<div key={g.title} className="card p-3" data-groupe={g.title}><div className="lbl">{g.title}</div>{g.title === OP_GROUPE_VENDANGE && moduleActif(db, 'pressoir') && moduleAutorise(db, uid, 'pressoir') ? <div className="mb-2 text-sm" data-vers-pressoir=""><span className="text-ink2">Pesées et pressurages : </span><button type="button" className="linkish" onClick={() => setTab('pressoir')}>onglet Pressoir</button></div>
            : g.title === OP_GROUPE_VENDANGE ? <div className="mb-2 text-sm" data-vers-pressoir=""><span className="text-ink2">{`Pesées de vendange : onglet Pressoir${moduleActif(db, 'pressoir') ? '' : ' (masqué)'}`}</span>{!moduleActif(db, 'pressoir') && moduleAutorise(db, uid, 'params') ? <> — <button type="button" className="linkish" onClick={() => setTab('params', 'structure', 'module:pressoir')}>l’afficher</button></> : null}</div> : null}<div className="flex flex-wrap gap-2">{g.items.map((t) => btn(t))}</div></div>))}
          {versBouteilles.length ? <div className="card p-3" data-groupe={OP_GROUPE_BOUTEILLES} data-vers-bouteilles=""><div className="lbl">{OP_GROUPE_BOUTEILLES}</div><div className="text-sm text-ink2">Saisis dans leur onglet, avec le suivi des flacons :</div><ul className="mt-1 space-y-0.5 text-sm">{versBouteilles.map(([m, l]) => <li key={m}>{l} : <button type="button" className="linkish" onClick={() => setTab(m)} data-vers-module={m}>{`onglet ${moduleNom(m)}`}</button></li>)}</ul></div> : null}
          {(horsModules || []).length ? <details className="card p-3" data-ops-hors-modules={horsModules.length}><summary className="lbl cursor-pointer">{`Opérations des modules masqués (${horsModules.length})`}</summary><div className="mt-2 flex flex-wrap gap-2">{horsModules.map((t) => btn(t))}</div></details> : null}
        </div>
      </>)}
    </div>
  );
}

// actions d'une ligne du journal : « Modifier » visible, le reste dans « ⋯ » ; pièces jointes, traçabilité aval et amont signalées quand elles existent
function OpActions({ r, onEdit, onDel }) {
  const { db, openDocs, openTrace, openFiche } = useApp(); const op = r.op;
  const titre = `${opNom(op)} du ${fmtDate(op.date)}`; const nDocs = docsOf(db, 'op', op.id).filter((d) => !d.archive).length;
  const fiche = op.type !== 'declassement' && !estRepliCuve(op); const liee = lieEst(op); const suppr = !r.locked && !liee && !r.horsSites; /* 0.201.0-alpha.1 : opération d'un site hors de ceux de la personne — consultée seulement */ // 0.102.0-alpha.1 : une opération liée se corrige et se supprime avec son opération d'origine
  return (
    <div className="op-acts flex flex-wrap items-center gap-1" data-op-actions={op.id}>
      {traceOpOk(op) ? <Btn size="sm" kind="ghost" onClick={() => openTrace({ k: 'export', opId: op.id })} title="Fichier de traçabilité pour le destinataire" aria-label="Fichier de traçabilité pour le destinataire" data-trace-export-btn={op.id}>📤{(op.traceExports || []).length ? ' ✓' : ''}</Btn> : null}
      {(op.amont || []).length ? <Btn size="sm" kind="ghost" onClick={() => openTrace({ k: 'amont', opId: op.id })} title="Traçabilité amont (fichier de l’expéditeur)" aria-label="Traçabilité amont" data-trace-amont-btn={op.id}>📥</Btn> : null}
      {nDocs ? <DocsButton cible={{ type: 'op', id: op.id }} kind="op" title={titre} /> : null}
      {r.locked ? <Chip title="Campagne figée">🔒 figée</Chip> : op.type !== 'declassement' || estRepli(op) ? (r.horsSites ? <Btn size="sm" disabled title={r.horsSites} data-op-hors-sites={op.id}>Modifier</Btn> : <Btn size="sm" onClick={onEdit}>{liee ? 'Voir' : 'Modifier'}</Btn>) : null}
      {!nDocs || fiche || suppr ? <MenuDeroulant label="⋯" title="Autres actions" menuLabel={`Actions — ${titre}`} aria-label={`Autres actions — ${titre}`} data-op-menu={op.id}>{(fermer) => (<>
        {!nDocs ? <MenuItem ic="📎" onClick={() => { fermer(); openDocs({ type: 'op', id: op.id }, 'op', titre); }} aria-label={`Documents — ${titre}`}>Joindre des documents</MenuItem> : null}
        {fiche ? <MenuItem ic="🖨" onClick={() => { fermer(); openFiche([{ kind: 'op', id: op.id }]); }} aria-label="Fiche d’enregistrement" title="Fiche d’enregistrement à imprimer">Fiche d’enregistrement</MenuItem> : null}
        <TitreMenuOp op={op} fermer={fermer} />
        <DistBonMenuItem op={op} fermer={fermer} />{/* 0.170.0-alpha.1 */}
        {suppr ? <MenuItem ic="🗑" tone="bad" onClick={() => { fermer(); onDel(); }} aria-label="Supprimer l’opération">Supprimer…</MenuItem> : null}
      </>)}</MenuDeroulant> : null}
    </div>
  );
}

// 0.76.0-alpha.1 (audit d'ergonomie) : demande « ＋ Opération » venue de l'en-tête ou de la barre basse (date de la demande ; l'onglet qui
// s'ouvre dans les 3 secondes ouvre le choix des opérations, un onglet déjà ouvert reçoit l'événement « oenotrack-nouvelle-op »)
const NOUVELLE_OP_DEMANDE = { le: 0 };
function TabOps() {
  const { db, R, camp, act, confirm, setTab, uid, secu } = useApp(); const sit = useSites(); // 0.201.0-alpha.1 : droits limités à un site
  // déclassements (0.27.0-alpha.2) : sous-onglet de « Opérations & Assemblages » (module activable, droits gardés)
  const voirDeclass = moduleActif(db, 'declass') && moduleAutorise(db, uid, 'declass'); const nDeclass = db.alertes.filter((a) => a.statut === 'attente').length;
  // 0.39.0-alpha.1 : catalogue des opérations (avant : Paramètres › Opérations), avec les droits des paramètres
  const voirCatalogue = !secu || niveauModule(db, uid, 'params') !== 'aucun';
  // 0.48.0-alpha.1 : le sous-onglet du journal s'appelle « Journal » (identifiant « journal » inchangé)
  const sousItems = [{ id: 'journal', label: 'Journal' }, { id: 'pieds', label: '🧫 Pieds de cuve' }, { id: 'liqueurs', label: 'Liqueurs de chaptalisation' }, ...(voirDeclass ? [{ id: 'declass', label: 'Déclassements', badge: nDeclass || null }] : []), ...(reservesPageVisible(db) ? [{ id: 'reserves', label: 'Réserves', badge: reservesBadge(db, R) }] : []) /* 0.176.0-alpha.1 */, ...(tfActif(db) ? [{ id: 'facon', label: 'Travail à façon 🧪', badge: tfBadge(db, R), badgeTitre: 'retours en retard', tone: 'bad' }] : []) /* 0.193.0-alpha.1 */, ...(voirCatalogue ? [{ id: 'catalogue', label: '⚙ Catalogue des opérations' }] : [])];
  // préparations, mixtions, remuage et dégorgement : saisis dans leur onglet (Tirages, Cave, Dégorgement) quand il est affiché
  const ailleurs = (x) => { const m = opModuleSaisie(db, x); return m !== 'ops' && moduleActif(db, m) && moduleAutorise(db, uid, m); };
  // 0.200.0-alpha.1 : opération d'un module désactivé (Tirages, Cave, Dégorgement…) — plus mêlée à la vinification : rangée à part au niveau
  // Complet, seulement trouvée par la recherche au niveau Essentiel (un module interdit par le profil : comme avant)
  const horsModule = (x) => { const m = opModuleSaisie(db, x); return m !== 'ops' && !moduleActif(db, m); };
  const [sousOnglet, setSousOnglet] = useSousOnglet(sousItems, 'journal');
  const [form, setForm] = useState(null); const Tj = useTableau('journal-ops', JOURNAL_COLS, { dates: true }); /* 0.143.0-alpha.1 : période, colonnes, tri et filtres du journal */ const [colonnesOuvert, setColonnesOuvert] = useState(false); const [typeF, setTypeF] = useState(''); const [oprF, setOprF] = useState(''); const [q, setQ] = useState(''); const [openW, setOpenW] = useState({});
  const [verifF, setVerifF] = useState(false); const [nMax, setNMax] = useState(JOURNAL_PAGE); const [choixOuvert, setChoixOuvert] = useState(() => Date.now() - NOUVELLE_OP_DEMANDE.le < 3000); const btnNouv = useRef(null);
  useEffect(() => { NOUVELLE_OP_DEMANDE.le = 0; const f = () => { NOUVELLE_OP_DEMANDE.le = 0; setChoixOuvert(true); setTimeout(() => { const p = document.querySelector('[data-nouvelle-op-panneau]'); if (p) { try { p.scrollIntoView({ block: 'start' }); } catch (e) { /* ignoré */ } const c = p.querySelector('[data-nouvelle-op-recherche]'); if (c) c.focus({ preventScroll: true }); } }, 60); }; window.addEventListener('oenotrack-nouvelle-op', f); if (choixOuvert) f(); return () => window.removeEventListener('oenotrack-nouvelle-op', f); }, []);
  const [vue, setVue] = useJournalVue(); const [ouverts, setOuverts] = useState({}); // 0.74.0-alpha.5 : saisies groupées regroupées
  useEffect(() => { setNMax(JOURNAL_PAGE); }, [JSON.stringify(Tj.P), typeF, oprF, q, verifF, vue, JSON.stringify(Tj.filtres), JSON.stringify(Tj.tri)]);
  const quiOK = (o) => !oprF || (oprF === '-' ? !operateursValides(db, o.operateurs).length : Array.isArray(o.operateurs) && o.operateurs.includes(oprF));
  const inCamp = (o) => o.date >= camp.debut && o.date <= camp.fin;
  const kOf = (o) => (o.sousType && opDef(db, o.sousType) ? o.sousType : o.type);
  // 0.38.0-alpha.3 : liste recalculée quand la base ou un filtre change (plus à chaque rendu : toasts, synchronisation, menus)
  const rows0 = useMemo(() => [...db.ops].filter((o) => tabDateDans(o.date, Tj.P) && quiOK(o) && sit.vu('op', o) && (!typeF || kOf(o) === typeF || (typeF.startsWith('g:') && (opDef(db, kOf(o)) || {}).groupe === typeF.slice(2))) && (!verifF || ((R.warn[o.id] || []).length && !o.verifie)))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.seq || 0) - (a.seq || 0)))
    .map((op) => ({ id: op.id, op, lots: opLots(op, R), conts: opConts(op, R).filter((c) => sit.vu('contenant', c)), text: opSummary(db, R, op), vol: opVolume(op), warns: R.warn[op.id] || [], locked: isLocked(db, op.date), horsSites: sit.limite ? sit.raison('op', op) : '' }))
    .filter((r) => !q || norm(`${opNom(r.op)} ${r.text} ${r.op.notes || ''} ${r.lots.map((l) => lotCode(db, R, l)).join(' ')} ${r.conts.map((c) => contName(db, c)).join(' ')} ${operateursNoms(db, r.op.operateurs, ' ')}`).includes(norm(q))), [db, R, Tj.P.du, Tj.P.au, oprF, typeF, q, verifF, sit]);
  const texteJ = (r, k) => journalTexte(db, R, r, k);
  const rows = useMemo(() => tabTraiter(rows0, { texte: texteJ, filtres: Tj.filtres, tri: Tj.tri, traduire: tabTraduire }), [rows0, JSON.stringify(Tj.filtres), JSON.stringify(Tj.tri)]);
  // 0.74.0-alpha.5 : une ligne par saisie groupée (à la place de sa première opération retenue), « n sur m » quand les filtres en écartent
  const comptes = useMemo(() => journalGroupesComptes(db.ops), [db]);
  const entrees = useMemo(() => (vue === 'groupe' ? journalRegrouper(rows, (r) => journalGid(r.op), comptes) : rows.map((r) => ({ kind: 'op', id: r.id, r }))), [rows, vue, comptes]);
  const vus = entrees.slice(0, nMax); const nGroupes = entrees.filter((e) => e.kind === 'groupe').length;
  const deplier = (gid) => setOuverts((o) => ({ ...o, [gid]: !o[gid] }));
  const groupesT = useMemo(() => opGroupes(db, (x) => (x.base !== 'apport' || x.id === VENTE_RAISINS) && !opViaPressoir(db, { type: x.id }) && !ailleurs(x)), [db, uid]);
  const { groupes, cachees, horsModules } = useMemo(() => { const c = []; const h = []; const essentiel = structureNiveau(db, uid) === 'essentiel';
    const G = groupesT.map((g) => ({ ...g, items: g.items.filter((id) => { if (horsModule(id)) { (essentiel ? c : h).push(id); return false; } if (!structureOpVisible(db, uid, id)) { c.push(id); return false; } return true; }) })).filter((g) => g.items.length); return { groupes: G, cachees: c, horsModules: h }; }, [groupesT, db, uid]);
  const oprs = operateursTries(db, true);
  const nCamp = db.ops.filter(inCamp).length; const nPlan = (db.previsions || []).filter((p) => p.statut === 'prevue').length; const toCheck = db.ops.filter((o) => inCamp(o) && (R.warn[o.id] || []).length && !o.verifie).length;
  const pending = db.alertes.filter((a) => a.statut === 'attente').length;
  // 0.53.0-alpha.1 : écoulage / pressurage des marcs avec leur recalage ; 0.58.0-alpha.2 : éléments rattachés aux lots listés et confirmés (44d)
  const del = (op) => opSupprimerDemander({ db, confirm, act }, op, { corps: `${opNom(op)} du ${fmtDate(op.date)} — ${opSummaryEcran(db, R, op)}. Les stocks seront recalculés.`, fn: (d, o) => (op.recalageId ? rougeOpSupprimer(d, op.id, o) : opDelete(d, op.id, o)), msg: 'Opération supprimée.' });
  const acts = (r) => <OpActions r={r} onEdit={() => setForm({ editId: r.op.id })} onDel={() => del(r.op)} />;
  if (sousOnglet === 'reserves') return <div><SubNav module="ops" value={sousOnglet} onChange={setSousOnglet} items={sousItems} /><ReservesVue /></div>; // 0.176.0-alpha.1
  if (sousOnglet === 'facon') return <div><SubNav module="ops" value={sousOnglet} onChange={setSousOnglet} items={sousItems} /><TravailFaconVue /></div>; // 0.193.0-alpha.1
  if (sousOnglet === 'liqueurs') return <div><SubNav module="ops" value={sousOnglet} onChange={setSousOnglet} items={sousItems} /><LiqueursChaptalVue /></div>; // 0.110.0-alpha.1
  if (sousOnglet === 'pieds') return <div><SubNav module="ops" value={sousOnglet} onChange={setSousOnglet} items={sousItems} /><PiedsCuveVue /></div>; // 0.69.0-alpha.1
  if (sousOnglet === 'declass') return <div><SubNav module="ops" value={sousOnglet} onChange={setSousOnglet} items={sousItems} /><TabDeclass /></div>;
  if (sousOnglet === 'catalogue') return <div data-ops-catalogue=""><SubNav module="ops" value={sousOnglet} onChange={setSousOnglet} items={sousItems} /><ParamsLecture /><OperationsView /></div>;
  const versBouteilles = [['tirage', 'Préparations et tirages (mixtions)'], ['cave', 'Remuage'], ['degorgement', 'Dégorgement']].filter(([m]) => moduleActif(db, m) && moduleAutorise(db, uid, m) && structureVisible(db, uid, `module:${m}`));
  const lotsOf = (r) => <div className="flex flex-wrap gap-x-2">{r.lots.map((id) => <LotLink key={id} id={id} />)}</div>;
  const contsOf = (r) => <div className="flex flex-wrap gap-x-2">{r.conts.map((id) => <ContLink key={id} id={id} />)}</div>;
  // 0.74.0-alpha.5 : ligne d'une opération (gid = groupe déplié : en retrait, sans pastille « groupe ») et ligne d'un groupe
  // 0.143.0-alpha.1 : cellules par colonne (colonnes affichées et ordre choisis par la personne)
  const visJ = Tj.C.visibles; const vj = (k) => visJ.includes(k); // 0.145.0-alpha.1 : colonnes masquées aussi dans les cartes du téléphone (l'opération reste le titre de la carte)
  const celluleOp = (r, gid, k) => (k === 'Date' ? <td key={k} className="num whitespace-nowrap">{fmtDate(r.op.date)}{opHeureTexte(r.op) ? <div className="text-xs text-ink2" data-op-heure="">{opHeureTexte(r.op)}</div> : null}</td>
    : k === 'Opération' ? <td key={k} className={gid ? 'journal-retrait' : undefined}><Chip tone={OP_TONE[r.op.type]}>{opNom(r.op)}</Chip>{(r.op.groupe && !gid) || r.op.schema || r.op.ia || r.op.lie || (r.op.depassement && r.op.depassement.motif) ? <div className="mt-1 flex flex-wrap gap-1">{gid ? null : <GroupeChip x={r.op} />}<LieeChip op={r.op} /><DepassementChip op={r.op} /><SchemaChip x={r.op} /><IaTrace ia={r.op.ia} /></div> : null}</td>
      : k === 'Lots' ? <td key={k}>{lotsOf(r)}</td> : k === 'Contenants' ? <td key={k}>{contsOf(r)}</td>
        : k === 'Détail' ? <td key={k} className="max-w-md"><OpResume db={db} R={R} op={r.op} />{r.op.notes && !r.op.repli ? <div className="text-xs text-ink2">{r.op.notes}</div> : null}</td>
          : k === 'Volume' ? <td key={k} className="r num whitespace-nowrap">{r.vol != null ? `${fmtL(r.vol)}` : ''}</td>
            : k === 'Opérateur(s)' ? <td key={k}><OperateursChips ids={r.op.operateurs} />{r.op.saisiPar ? <div className="mt-0.5 text-xs text-ink2" title={r.op.modifiePar ? `corrigée par ${utilisateurNom(db, r.op.modifiePar)}` : undefined}>saisie : {utilisateurNom(db, r.op.saisiPar)}{r.op.modifiePar ? ' · corrigée' : ''}</div> : null}</td>
              : <td key={k}><OpWarns r={r} open={!!openW[r.id]} setOpen={(v) => setOpenW((s2) => ({ ...s2, [r.id]: v }))} /></td>);
  const ligneOp = (r, gid) => (<tr key={r.id} className={gid ? 'journal-membre' : undefined} data-groupe-membre={gid || undefined}>{visJ.map((k) => celluleOp(r, gid, k))}<td className="op-acts-td">{acts(r)}</td></tr>);
  // 0.197.0-alpha.1 : ordre des colonnes choisi par la personne aussi dans les cartes du téléphone (sans choix : la carte d'origine)
  const carteOrdre = Tj.C.ordre.join('|') !== JOURNAL_COLS.join('|');
  const carteOrdonnee = (M) => <div className="mt-1.5 flex flex-wrap items-start gap-x-3 gap-y-1.5 text-sm" data-carte-ordre="">{visJ.filter((k) => M[k]).map((k) => <div key={k} className={cx('min-w-0', (k === 'Détail' || k === 'Contrôle') && 'w-full', k === 'Volume' && 'num')} data-carte-col={k}>{M[k]}</div>)}</div>;
  const carteOpMorceaux = (r) => ({ Date: <span className="num">{fmtDate(r.op.date)}{opHeureTexte(r.op) ? ` ${opHeureTexte(r.op)}` : ''}</span>, Volume: r.vol != null ? fmtL(r.vol) : null, Lots: r.lots && r.lots.length ? lotsOf(r) : null, Contenants: r.conts.length ? contsOf(r) : null,
    'Détail': <><OpResume db={db} R={R} op={r.op} />{r.op.notes && !r.op.repli ? <div className="text-xs text-ink2">{r.op.notes}</div> : null}</>,
    'Opérateur(s)': operateursValides(db, r.op.operateurs).length || r.op.saisiPar ? <><OperateursChips ids={r.op.operateurs} />{r.op.saisiPar ? <div className="text-xs text-ink2">saisie : {utilisateurNom(db, r.op.saisiPar)}</div> : null}</> : null,
    'Contrôle': <><TitreEcartChip op={r.op} />{r.warns.length ? <OpWarns r={r} open={!!openW[r.id]} setOpen={(v) => setOpenW((s) => ({ ...s, [r.id]: v }))} /> : null}</> });
  const carteOp = (r, gid) => (carteOrdre ? <div key={r.id} className={cx('card p-3', gid && 'journal-carte-membre')} data-groupe-membre={gid || undefined}><div className="flex flex-wrap items-center gap-2"><Chip tone={OP_TONE[r.op.type]}>{opNom(r.op)}</Chip>{gid ? null : <GroupeChip x={r.op} />}<LieeChip op={r.op} /><DepassementChip op={r.op} /><SchemaChip x={r.op} /><IaTrace ia={r.op.ia} /></div>{carteOrdonnee(carteOpMorceaux(r))}<div className="journal-carte-pied mt-2 flex justify-end">{acts(r)}</div></div>
    : <div key={r.id} className={cx('card p-3', gid && 'journal-carte-membre')} data-groupe-membre={gid || undefined}><div className="flex flex-wrap items-center gap-2"><Chip tone={OP_TONE[r.op.type]}>{opNom(r.op)}</Chip>{gid ? null : <GroupeChip x={r.op} />}<LieeChip op={r.op} /><DepassementChip op={r.op} /><SchemaChip x={r.op} /><IaTrace ia={r.op.ia} />{vj('Date') ? <span className="num text-sm" data-carte-col="Date">{fmtDate(r.op.date)}{opHeureTexte(r.op) ? ` ${opHeureTexte(r.op)}` : ''}</span> : null}{r.vol != null && vj('Volume') ? <span className="num ml-auto text-sm" data-carte-col="Volume">{fmtL(r.vol)}</span> : null}</div>
            {vj('Détail') ? <div className="mt-1 text-sm" data-carte-col="Détail"><OpResume db={db} R={R} op={r.op} />{r.op.notes && !r.op.repli ? <div className="text-xs text-ink2">{r.op.notes}</div> : null}</div> : null}{vj('Lots') || vj('Contenants') ? <div className="mt-1 flex flex-wrap gap-x-3 text-sm">{vj('Lots') ? <span data-carte-col="Lots">{lotsOf(r)}</span> : null}{vj('Contenants') ? <span data-carte-col="Contenants">{contsOf(r)}</span> : null}</div> : null}
            {r.op.saisiPar && vj('Opérateur(s)') ? <div className="mt-1 text-xs text-ink2">saisie : {utilisateurNom(db, r.op.saisiPar)}{r.op.modifiePar ? ` · corrigée par ${utilisateurNom(db, r.op.modifiePar)}` : ''}</div> : null}
            {vj('Contrôle') ? <TitreEcartChip op={r.op} /> : null}
            {r.warns.length && vj('Contrôle') ? <div className="mt-2" data-carte-col="Contrôle"><OpWarns r={r} open={!!openW[r.id]} setOpen={(v) => setOpenW((s) => ({ ...s, [r.id]: v }))} /></div> : null}
            <div className="journal-carte-pied mt-2 flex flex-wrap items-center gap-2">{vj('Opérateur(s)') && operateursValides(db, r.op.operateurs).length ? <OperateursChips ids={r.op.operateurs} /> : null}<div className="ml-auto">{acts(r)}</div></div></div>);
  const groupeInfos = (e) => { const t = journalGroupeTotaux(e.rows); const x0 = e.rows[0].op; const lib = groupeLibelle(db, x0) || opNom(x0); const date = t.dateMin === t.dateMax ? fmtDate(t.dateMin) : `${fmtDate(t.dateMin)} → ${fmtDate(t.dateMax)}`; return { t, x0, lib, date }; };
  const ligneGroupe = (e) => { const { t, x0, lib, date } = groupeInfos(e); const ouvert = !!ouverts[e.gid];
    const cel = (k) => (k === 'Date' ? <td key={k} className="num whitespace-nowrap">{date}</td>
      : k === 'Opération' ? <td key={k}><div className="flex flex-wrap items-center gap-1"><GroupeDeplier gid={e.gid} ouvert={ouvert} onToggle={() => deplier(e.gid)} libelle={lib} /><Chip tone={OP_TONE[x0.type]}>{lib}</Chip><GroupeChip x={x0} /></div><div className="mt-1 text-xs text-ink2" data-groupe-compte={e.gid}>{groupeCompteTexte(e)}</div></td>
        : k === 'Lots' ? <td key={k}><div className="flex flex-wrap gap-x-2">{t.lots.map((id) => <LotLink key={id} id={id} />)}</div></td> : k === 'Contenants' ? <td key={k}><div className="flex flex-wrap gap-x-2">{t.conts.map((id) => <ContLink key={id} id={id} />)}</div></td>
          : k === 'Détail' ? <td key={k} className="max-w-md" data-groupe-resume={e.gid}>{`${t.n} opération(s) · ${t.conts.length} contenant(s)`}</td> : k === 'Volume' ? <td key={k} className="r num whitespace-nowrap">{t.vol != null ? fmtL(t.vol) : ''}</td>
            : k === 'Opérateur(s)' ? <td key={k}><OperateursChips ids={t.operateurs} /></td> : <td key={k}>{t.nWarns ? <WarnChip n={t.nWarns} /> : <span className="text-xs text-ink2">—</span>}</td>);
    return (<tr key={e.id} className="journal-groupe" data-journal-groupe={e.gid}>{visJ.map(cel)}<td className="op-acts-td"><JournalGroupeActions gid={e.gid} libelle={lib} /></td></tr>); };
  const carteGroupe = (e) => { const { t, x0, lib, date } = groupeInfos(e); const ouvert = !!ouverts[e.gid];
    if (carteOrdre) return (<div key={e.id} className="card journal-groupe p-3" data-journal-groupe={e.gid}><div className="flex flex-wrap items-center gap-2"><GroupeDeplier gid={e.gid} ouvert={ouvert} onToggle={() => deplier(e.gid)} libelle={lib} /><Chip tone={OP_TONE[x0.type]}>{lib}</Chip><GroupeChip x={x0} /></div><div className="mt-1 text-sm" data-groupe-compte={e.gid}>{`${groupeCompteTexte(e)} · ${t.conts.length} contenant(s)`}</div>
      {carteOrdonnee({ Date: <span className="num">{date}</span>, Volume: t.vol != null ? fmtL(t.vol) : null, Lots: t.lots.length ? <div className="flex flex-wrap gap-x-2">{t.lots.map((id) => <LotLink key={id} id={id} />)}</div> : null, Contenants: t.conts.length ? <div className="flex flex-wrap gap-x-2">{t.conts.map((id) => <ContLink key={id} id={id} />)}</div> : null, 'Opérateur(s)': t.operateurs.length ? <OperateursChips ids={t.operateurs} /> : null, 'Contrôle': t.nWarns ? <WarnChip n={t.nWarns} /> : null })}
      <div className="journal-carte-pied mt-2 flex justify-end"><JournalGroupeActions gid={e.gid} libelle={lib} /></div></div>);
    return (<div key={e.id} className="card journal-groupe p-3" data-journal-groupe={e.gid}><div className="flex flex-wrap items-center gap-2"><GroupeDeplier gid={e.gid} ouvert={ouvert} onToggle={() => deplier(e.gid)} libelle={lib} /><Chip tone={OP_TONE[x0.type]}>{lib}</Chip><GroupeChip x={x0} />{vj('Date') ? <span className="num text-sm">{date}</span> : null}{t.vol != null && vj('Volume') ? <span className="num ml-auto text-sm">{fmtL(t.vol)}</span> : null}</div>
      <div className="mt-1 text-sm" data-groupe-compte={e.gid}>{`${groupeCompteTexte(e)} · ${t.conts.length} contenant(s)`}</div><div className="mt-1 flex flex-wrap gap-x-3 text-sm">{vj('Lots') ? <div className="flex flex-wrap gap-x-2">{t.lots.map((id) => <LotLink key={id} id={id} />)}</div> : null}{vj('Contenants') ? <div className="flex flex-wrap gap-x-2">{t.conts.map((id) => <ContLink key={id} id={id} />)}</div> : null}</div>
      {t.nWarns && vj('Contrôle') ? <div className="mt-2"><WarnChip n={t.nWarns} /></div> : null}<div className="journal-carte-pied mt-2 flex flex-wrap items-center gap-2">{t.operateurs.length && vj('Opérateur(s)') ? <OperateursChips ids={t.operateurs} /> : null}<div className="ml-auto"><JournalGroupeActions gid={e.gid} libelle={lib} /></div></div></div>); };
  const fermerChoix = () => { setChoixOuvert(false); if (btnNouv.current) btnNouv.current.focus(); };
  const ouvrirChoix = () => setChoixOuvert(true);
  const filtres = !!Tj.reglage.periode || typeF || oprF || q || verifF || tabFiltresActifs(Tj.filtres);
  const effacer = () => { setTypeF(''); setOprF(''); setQ(''); setVerifF(false); Tj.effacerFiltres(); };
  // 0.48.0-alpha.1 : états vides — base sans opération, campagne sans opération, filtre sans résultat
  const vide = !db.ops.length ? <Empty><div data-journal-vide="">Aucune opération enregistrée pour l’instant.</div><div className="mt-2 flex flex-wrap justify-center gap-2">{!camp.figee ? <Btn kind="primary" onClick={ouvrirChoix}>＋ Saisir une première opération</Btn> : null}{moduleActif(db, 'pressoir') && moduleAutorise(db, uid, 'pressoir') ? <Btn onClick={() => setTab('pressoir')}>Pesées et pressurages : onglet Pressoir</Btn> : null}</div></Empty>
    : !nCamp && !filtres ? <Empty><span>{`Aucune opération dans la campagne ${camp.nom}.`}</span> <button type="button" className="linkish" onClick={() => Tj.setPeriode({ mode: 'tout' })}>Voir toutes les campagnes</button></Empty>
      : <Empty><span>Aucune opération pour ces critères.</span>{typeF || oprF || q || verifF || tabFiltresActifs(Tj.filtres) ? <> <button type="button" className="linkish" onClick={effacer} data-effacer-filtre="">Effacer les filtres</button></> : null}</Empty>;
  return (
    <div>
      {sousItems.length > 1 ? <SubNav module="ops" value={sousOnglet} onChange={setSousOnglet} items={sousItems} /> : null}
      <TfRappelNotice onOuvrir={() => setSousOnglet('facon')} />{/* 0.193.0-alpha.1 */}
      <div className="mb-5 grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
        <Kpi label={`Opérations ${camp.nom}`} value={fmt(nCamp)} /><Kpi label="À vérifier" value={fmt(toCheck)} tone={toCheck ? 'warn' : undefined} sub="avertissements non bloquants" onClick={toCheck ? () => { Tj.setPeriode(null); setVerifF(true); } : undefined} va={toCheck ? 'Voir les opérations' : undefined} />
        <Kpi label="Volume en cuve" value={`${fmtL(R.totalVol)}`} />{voirDeclass ? <Kpi label="Déclassements à valider" value={fmt(pending)} tone={pending ? 'bad' : undefined} sub={pending ? 'voir « Déclassements »' : 'aucun'} onClick={() => setSousOnglet('declass')} va="Voir les déclassements" /> : <Kpi label="Déclassements à valider" value={fmt(pending)} tone={pending ? 'bad' : undefined} sub={moduleActif(db, 'declass') ? 'non accessible avec votre profil' : 'module Déclassements désactivé'} />}
      </div>
      <Sec title="Nouvelle opération" data-nouvelle-op-sec="" right={<>{camp.figee ? <Chip tone="bad">Campagne figée : saisie impossible</Chip> : null}{nPlan && moduleActif(db, 'previsions') ? <button type="button" className="linkish text-sm" onClick={() => setTab('previsions')}>{`📋 ${nPlan} à réaliser`}</button> : null}<Btn size="sm" kind="ghost" onClick={() => (voirCatalogue ? setSousOnglet('catalogue') : setTab('params', 'operations'))} title="Renommer, masquer, créer des opérations ; stade automatique et fiche associée">⚙ Personnaliser les opérations</Btn></>}>
        <div className="flex flex-wrap items-center gap-2">
          <button ref={btnNouv} type="button" className={cx('btn', !choixOuvert && 'btn-primary')} aria-expanded={choixOuvert} aria-controls="nouvelle-op-choix" onClick={() => (choixOuvert ? fermerChoix() : ouvrirChoix())} data-nouvelle-op="" data-vg="ops-nouvelle">{choixOuvert ? '▴ Masquer le choix' : '＋ Nouvelle opération'}</button>
          {!choixOuvert ? <span className="text-sm text-ink2">Recherche, favoris et dernières opérations utilisées.</span> : null}
        </div>
        {choixOuvert ? <div id="nouvelle-op-choix" className="mt-3"><NouvelleOpChoix groupes={groupes} cachees={cachees} horsModules={horsModules} versBouteilles={versBouteilles} figee={camp.figee} onChoisir={(t) => setForm({ type: t })} onChoisirPreset={(t, preset) => setForm({ type: t, preset })} onFermer={fermerChoix} /></div> : null}
        <Aide id="ops-nouvelle" className="mt-3" resume="« ✓ Valider » enregistre l’opération faite, « 📋 Planifier » la garde à réaliser.">
          <p className="text-sm">Dans chaque formulaire : « ✓ Valider » enregistre l’opération faite (stocks mis à jour) ou « 📋 Planifier (à réaliser) » la garde en attente, sans toucher aux stocks. Le journal ci-dessous garde toutes les opérations, tirage, cave et dégorgement compris. Astuce : « ⋯ », clic droit ou appui long sur un contenant du plan de cave pour lancer une opération directement dessus.</p>
        </Aide>
      </Sec>
      <Sec title="Journal des opérations" data-journal="" right={<>
        <RepliTel titre={`Filtres${(Tj.reglage.periode ? 1 : 0) + (typeF ? 1 : 0) + (oprF ? 1 : 0) ? ` (${(Tj.reglage.periode ? 1 : 0) + (typeF ? 1 : 0) + (oprF ? 1 : 0)})` : ''}`} data-journal-filtres="">
        <TabPeriodeChoix T={Tj} />
        <ListeSelect className="inp" style={{ width: 'auto', maxWidth: 260 }} value={typeF} onChange={(e) => setTypeF(e.target.value)} aria-label="Type d’opération">
          <option value="">Tous les types</option>
          {opGroupes(db, null, true).map((g) => <optgroup key={g.title} label={g.title}><option value={`g:${g.title}`}>Tout le groupe « {g.title} »</option>{g.items.map((k) => <option key={k} value={k}>{OP_LABELS[k] || k}</option>)}</optgroup>)}
        </ListeSelect>
        {oprs.length ? <ListeSelect className="inp" style={{ width: 'auto', maxWidth: 230 }} value={oprF} onChange={(e) => setOprF(e.target.value)} aria-label="Opérateur">
          <option value="">Tous les opérateurs</option>{oprs.map((o) => <option key={o.id} value={o.id}>{operateurPlein(o)}{o.actif === false ? ' (archivé)' : ''}</option>)}<option value="-">— Sans opérateur</option>
        </ListeSelect> : null}
        </RepliTel>
        <JournalVueBascule vue={vue} onChange={setVue} />
        {verifF ? <button type="button" className="chip chip-warn" onClick={() => setVerifF(false)} aria-label="Retirer le filtre « à vérifier »" data-filtre-verifier="">⚠ À vérifier ✕</button> : null}
        <TI value={q} onChange={setQ} placeholder="Rechercher…" title="Lot, cuve, produit, opérateur, notes…" style={{ width: 200, maxWidth: '100%' }} aria-label="Rechercher" /></>}>
        {!rows.length ? vide : (<>
          <TabBarre T={Tj} n={rows.length} total={rows0.length} onColonnes={() => setColonnesOuvert(true)} tel />
          <div className="hidden md:block"><div className="tblwrap" data-tab="journal-ops"><table className="tbl"><thead><tr>{visJ.map((k) => <TabTh key={k} T={Tj} cle={k} label={k} className={k === 'Volume' ? 'r' : undefined} valeurs={() => tabValeursDistinctes(rows0.map((r) => texteJ(r, k)))} onColonnes={() => setColonnesOuvert(true)} />)}<th aria-label="Actions" /></tr></thead>
            <tbody>{vus.flatMap((e) => (e.kind === 'groupe' ? [ligneGroupe(e), ...(ouverts[e.gid] ? e.rows.map((r) => ligneOp(r, e.gid)) : [])] : [ligneOp(e.r)]))}</tbody></table></div></div>
          <div className="space-y-2 md:hidden">{vus.flatMap((e) => (e.kind === 'groupe' ? [carteGroupe(e), ...(ouverts[e.gid] ? e.rows.map((r) => carteOp(r, e.gid)) : [])] : [carteOp(e.r)]))}</div>
          {entrees.length > vus.length ? <div className="mt-3 flex flex-wrap items-center justify-center gap-2 no-print" data-journal-plus=""><span className="text-sm text-ink2">{nGroupes ? `${fmt(vus.length)} lignes affichées sur ${fmt(entrees.length)}` : `${fmt(vus.length)} opérations affichées sur ${fmt(rows.length)}`}</span><Btn onClick={() => setNMax((n) => n + JOURNAL_PAGE)}>Afficher plus</Btn><Btn kind="ghost" onClick={() => setNMax(entrees.length)}>Tout afficher</Btn></div> : null}
        </>)}
      </Sec>
      {colonnesOuvert ? <TabColonnesSheet T={Tj} libelles={{}} actions={[]} onClose={() => setColonnesOuvert(false)} /> : null}
      {form ? <OpForm type={form.type} editId={form.editId} preset={form.preset} onClose={() => setForm(null)} /> : null}
    </div>
  );
}
TABS_REG.ops = TabOps;

/* ---------- alertes de déclassement : sous-onglet « Déclassements » d'Opérations & Assemblages (onglet dédié jusqu'à 0.27.0-alpha.1) ---------- */
function TabDeclass() {
  const { db, R, act, camp, defaultDate, showLot, moi } = useApp();
  const [dates, setDates] = useState({}); const [qui, setQui] = useState({});
  const quiOf = (a) => qui[a.id] || (moi ? [moi] : []);
  const pending = db.alertes.filter((a) => a.statut === 'attente'); const done = db.alertes.filter((a) => a.statut !== 'attente').sort((a, b) => ((a.decidedOn || '') < (b.decidedOn || '') ? 1 : -1));
  const dateOf = (a) => dates[a.id] || defaultDate;
  return (
    <div data-vg="declass">
      <Notice tone="info" title="Un déclassement n’est jamais appliqué sans votre validation">Quand un intrant non autorisé est ajouté à une cuve, ou qu’une préparation de rang inférieur y est incorporée, une alerte est créée ici. La revendication du lot ne change qu’au moment où vous la validez ; elle est alors tracée comme une opération « Déclassement validé ».</Notice>
      <Sec className="mt-5" title={`À valider (${pending.length})`}>
        {!pending.length ? <Empty>Aucune alerte en attente.</Empty> : <div className="space-y-3">{pending.map((a) => { const lot = R.lots[a.lotId] || {}; const op = db.ops.find((o) => o.id === a.opId);
          return (<div key={a.id} className="card p-4" style={{ borderLeft: '4px solid var(--bad)' }}>
            <div className="flex flex-wrap items-center gap-2"><b className="text-base">{a.motif}</b><Chip tone="bad">{a.kind === 'propagation' ? 'Propagation' : a.kind === 'prep' ? 'Préparation' : 'Intrant non autorisé'}</Chip></div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink2"><span>Lot <button type="button" className="linkish" onClick={() => showLot(a.lotId)}>{lot.code || '—'}</button></span>{a.contenantId ? <span>Cuve <ContLink id={a.contenantId} /></span> : null}{op ? <span>{opNom(op)} du {fmtDate(op.date)}</span> : null}</div>
            <div className="mt-3 flex flex-wrap items-center gap-2">Revendication actuelle <QChip id={a.from} /> <span aria-hidden="true">→</span> déclassement proposé <QChip id={a.to} /></div>
            {operateursTries(db, false).length ? <div className="mt-3"><OperateursPicker value={quiOf(a)} onChange={(v) => setQui((s) => ({ ...s, [a.id]: v }))} label="Décision prise par" allowAdd={false} /></div> : null}
            <div className="mt-3 flex flex-wrap items-end gap-2"><Field label="Date de la décision" className="w-44"><DI value={dateOf(a)} onChange={(v) => setDates((s) => ({ ...s, [a.id]: v }))} /></Field>
              <Btn kind="primary" onClick={() => act((d) => alertValidate(d, a.id, dateOf(a), quiOf(a)), `Lot ${lot.code} déclassé en ${qLabel(a.to)}.`)}>Valider le déclassement en {qLabel(a.to)}</Btn>
              <Btn onClick={() => act((d) => alertRefuse(d, a.id, quiOf(a)), 'Alerte refusée : la revendication est inchangée.')}>Refuser (garder {qLabel(a.from)})</Btn></div>
            <p className="help">Refuser conserve la revendication actuelle ; l’avertissement reste visible dans le journal de l’opération. {camp.figee ? ' La campagne active est figée : choisissez une date dans une campagne ouverte.' : ''}</p>
          </div>); })}</div>}
      </Sec>
      <Sec title="Historique des décisions"><Tbl rows={done} empty="Aucune décision enregistrée." cols={[
        { h: 'Décidée le', r: (a) => <span className="num">{fmtDate(a.decidedOn)}</span> }, { h: 'Lot', r: (a) => <LotLink id={a.lotId} /> }, { h: 'Motif', r: (a) => a.motif },
        { h: 'Revendication', r: (a) => <span className="flex items-center gap-1"><QChip id={a.from} />→<QChip id={a.to} /></span> },
        { h: 'Décision', r: (a) => (a.statut === 'valide' ? <Chip tone="bad">{a.dejaFait ? 'Validée (déjà déclassé)' : 'Déclassement appliqué'}</Chip> : <Chip>Refusée</Chip>) }, { h: 'Décidé par', r: (a) => <OperateursChips ids={a.decidePar} /> }]} /></Sec>
    </div>
  );
}
TABS_REG.declass = TabDeclass;
