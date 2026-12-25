/* ============ HYGIÈNE › À FAIRE, PLAN DE NETTOYAGE, MAINTENANCE (0.26.0-alpha.1) ============
   0.74.0-alpha.1 : « 🖨 Fiche à remplir » (intervention de maintenance), « 🖨 » sur chaque intervention.
   Moteur : 16c-plans-hygiene.js (plans, règles, tâches, contrôles à la saisie). */
const ETAT_TACHE = { nonconforme: ['bad', 'Non-conformité'], retard: ['warn', 'En retard'], afaire: ['info', 'À faire'] };
function usePlanTaches() { const { db, uid } = useApp(); return useMemo(() => tachesNonVues(db, planTachesMemo(db, todayISO())).filter((x) => siteElementVisible(db, uid, 'tache', x)) /* 0.201.0-alpha.1 : sans les sites masqués de la personne */, [db, uid]); /* 0.178.0-alpha.1 : sans les tâches marquées « vu » */ } // 0.58.0-alpha.2 : tâches partagées avec les badges des onglets

// tâches et alertes : nettoyages dus, non-conformités à justifier, maintenance
// quoi (0.28.0-alpha.1) : 'hygiene' (sans la maintenance, dans l'onglet Équipements), 'equipements' (maintenance et vérifications), sinon tout
function HygAFaire({ quoi }) {
  const { db, act, openHyg } = useApp(); const T0 = usePlanTaches(); const [filtre, setFiltre] = useState(''); const [acq, setAcq] = useState(null); const [mt, setMt] = useState(null); const [eq, setEq] = useState(null);
  const [sel, setSel] = useState([]); // 0.78.0-alpha.2 (audit F05, choix validé) : tâches échues choisies pour une clôture en lot
  // 0.178.0-alpha.1 (choix validé) : « Vu » et clôture pour toutes les tâches, celles « à faire » et les vérifications comprises, comme dans « Ma journée »
  const { uid, moi } = useApp(); const droit = useJourneeDroit(); const vu = useJourneeVu({ taches: true }); const [ecarts, setEcarts] = useState(false); const [lieu, setLieu] = useState('');
  const cloturable = (x) => droit(`t:${x.cle}`); const voyable = (x) => x.etat !== 'nonconforme' && cloturable(x);
  const T = useMemo(() => (quoi === 'equipements' ? [...T0.filter((x) => x.origine === 'maintenance'), ...tachesNonVues(db, equipAlertes(db, todayISO()))] : quoi === 'hygiene' ? T0.filter((x) => x.origine !== 'maintenance') : T0), [T0, db, quoi]);
  // 0.79.0-alpha.1 (audit F19) : tâches du plan de nettoyage regroupées par ligne du plan (« Voir la ligne ») ; ligne visée depuis le plan
  const { setTab } = useApp(); const [ligne, setLigne] = useState(() => { const v = HYG_NAV_DEMANDE.taches; HYG_NAV_DEMANDE.taches = ''; return v; });
  const lieuxT = useMemo(() => new Map(T.map((x) => [x.cle, tacheLieux(db, x)])), [T, db]); const lieuOpts = useMemo(() => journeeLieuxOptions(db, [...lieuxT.values()].flat()), [lieuxT, db]); const lieuOk = lieuOpts.some((o) => o.value === lieu) ? lieu : '';
  const L = T.filter((x) => (!lieuOk || (lieuxT.get(x.cle) || []).includes(lieuOk)) && (!filtre || x.origine === filtre || (filtre === 'nonconforme' && x.etat === 'nonconforme')) && (!ligne || x.entreeId === ligne));
  const voirLigne = (id) => { HYG_NAV_DEMANDE.ligne = id; setTab('hygiene', 'plan'); };
  const groupes = []; const parLigne = {}; L.forEach((x) => { if (x.origine !== 'nettoyage') { groupes.push({ x }); return; } if (!parLigne[x.entreeId]) { parLigne[x.entreeId] = { id: x.entreeId, T: [] }; groupes.push(parLigne[x.entreeId]); } parLigne[x.entreeId].T.push(x); });
  const eLigne = (id) => planNettoyage(db).find((e) => e.id === id);
  const carte = (x) => { const [tone, et] = ETAT_TACHE[x.etat] || ['', x.etat]; return (
          <div key={x.cle} className="card flex flex-wrap items-center gap-2 p-3" data-tache={x.cle} data-etat={x.etat}>
            {cloturable(x) ? <input type="checkbox" className="h-5 w-5" checked={sel.includes(x.cle)} onChange={() => setSel((S) => (S.includes(x.cle) ? S.filter((k) => k !== x.cle) : [...S, x.cle]))} aria-label={`Choisir : ${x.msg}`} data-tache-choisir={x.cle} /> : null}
            <Chip tone={tone}>{et}</Chip><Chip>{x.origine === 'verif' ? '📏 vérification' : x.origine === 'maintenance' ? '🔧 maintenance' : '🧽 hygiène'}</Chip>
            <span className="min-w-0 flex-1" style={{ flexBasis: 260 }}><span>{x.msg}</span>{x.report ? <span className="ml-2 text-xs text-ink2" data-tache-report={x.report.a}><span aria-hidden="true">🏖 </span>{hygReportTexte(x)}</span> : null}{x.echeance && x.etat !== 'nonconforme' ? <span className="ml-2 text-xs text-ink2">{`échéance ${fmtDate(x.echeance)}`}</span> : null}</span>
            <span className="flex flex-wrap gap-1">
              <Btn size="sm" kind={x.etat === 'nonconforme' ? '' : 'primary'} onClick={() => faire(x)}>{x.origine === 'verif' ? 'Mettre à jour la vérification' : x.origine === 'maintenance' ? maintTacheLibelle(x) : 'Enregistrer'}</Btn>
              {voyable(x) ? <BoutonVu cle={`t:${x.cle}`} onVu={vu} /> : null}
              {cloturable(x) ? <Btn size="sm" onClick={() => setAcq({ T: [x], msg: x.msg })} title="Indiquez la raison : la tâche ne sera plus signalée" data-tache-cloturer={x.cle}>Clôturer…</Btn> : null}
            </span>
          </div>); };
  const nEcarts = useMemo(() => journeeEcartsListe(db, todayISO()).length, [db]);
  const n = (k) => T.filter((x) => x.etat === k).length; const actif = planHygieneActif(db);
  const clos = (db.hygieneAcquits || []).filter((a) => a && (quoi !== 'equipements' || /^pm:/.test(String(a.id)))); // 0.160.0-alpha.1
  const faire = (x) => (x.origine === 'verif' ? setEq(x.equipementId) : x.origine === 'maintenance' ? setMt(maintTacheOuvrir(db, x)) : openHyg(hygPresetTache(db, x)));
  return (
    <div>
      {!actif ? <Notice tone="info" title="Plans d’hygiène en pause">{quoi === 'equipements' ? 'Aucune échéance de maintenance n’est calculée. Réactivez les plans dans Hygiène › Plan de nettoyage.' : 'Aucune tâche ni alerte n’est calculée. Réactivez-les dans l’onglet Plan de nettoyage.'}</Notice> : null}
      <Sec title={`À faire (${L.length})`} right={<SI plain value={filtre} onChange={setFiltre} options={quoi === 'equipements' ? [{ value: '', label: 'Tout' }, { value: 'maintenance', label: 'Maintenance' }, { value: 'verif', label: 'Vérifications périodiques' }] : [{ value: '', label: 'Tout' }, { value: 'nettoyage', label: 'Nettoyage et désinfection' }, ...(quoi === 'hygiene' ? [] : [{ value: 'maintenance', label: 'Maintenance' }]), { value: 'nonconforme', label: 'Non-conformités' }]} aria-label="Filtre des tâches" style={{ width: 'auto' }} />}>
        <div className="mb-3 flex flex-wrap gap-2 text-sm" data-hyg-compteurs="">{n('nonconforme') ? <Chip tone="bad"><b>{n('nonconforme')}</b> non-conformité(s)</Chip> : null}{n('retard') ? <Chip tone="warn"><b>{n('retard')}</b> en retard</Chip> : null}{n('afaire') ? <Chip tone="info"><b>{n('afaire')}</b> à faire</Chip> : null}{!T.length && actif ? <Chip tone="ok">Rien en attente</Chip> : null}<JourneeLieuFiltre options={lieuOpts} value={lieuOk} onChange={(v) => { setLieu(v); setSel([]); }} />{nEcarts ? <Btn size="sm" kind="ghost" className="ml-auto" onClick={() => setEcarts(true)} data-taches-ecarts-ouvrir="">{`Écartés et vus (${nEcarts})`}</Btn> : null}</div>
        {L.some(cloturable) ? <div className="mb-2 flex flex-wrap items-center gap-2" data-taches-lot="">
          <Btn size="sm" onClick={() => setSel(L.filter(cloturable).every((x) => sel.includes(x.cle)) ? [] : L.filter(cloturable).map((x) => x.cle))} data-taches-tout="">{L.filter(cloturable).every((x) => sel.includes(x.cle)) ? 'Tout désélectionner' : `Tout sélectionner (${L.filter(cloturable).length})`}</Btn>
          {sel.length ? <Btn size="sm" kind="primary" onClick={() => { const T1 = L.filter((x) => sel.includes(x.cle)); setAcq({ T: T1, msg: `${T1.length} tâche(s) choisie(s)` }); }} data-taches-cloturer-sel="">{`Clôturer la sélection (${sel.filter((k) => L.some((x) => x.cle === k)).length})…`}</Btn> : null}
          {L.some((x) => sel.includes(x.cle) && voyable(x)) ? <Btn size="sm" onClick={() => { const r = vu(L.filter((x) => sel.includes(x.cle)).map((x) => `t:${x.cle}`)); if (r && r.ok) setSel([]); }} data-taches-vu-sel="">{`👁 Vu (${L.filter((x) => sel.includes(x.cle) && voyable(x)).length})`}</Btn> : null}</div> : null}
        {ligne ? <div className="mb-2" data-afaire-filtre-ligne={ligne}><Chip tone="info" className="gap-1"><span>Ligne du plan : </span><span translate="no">{(eLigne(ligne) || {}).libelle || ligne}</span><button type="button" className="opacity-70" onClick={() => setLigne('')} aria-label="Voir toutes les tâches">✕</button></Chip></div> : null}
        {L.length ? <div className="space-y-2" data-hyg-taches="">{groupes.map((g) => { if (g.x) return carte(g.x); const e = eLigne(g.id); return (
          <div key={`g:${g.id}`} className="space-y-1.5" data-afaire-ligne={g.id}>
            <div className="flex flex-wrap items-center gap-2 pt-1">{e ? <b translate="no">{e.libelle}</b> : <b>{g.id === 'maintenance' ? 'Après une intervention de maintenance' : g.id}</b>}{e ? <Chip>{actionNom(db, e.actionId)}</Chip> : null}<span className="text-sm text-ink2">{`${g.T.length} tâche(s)`}</span>{e ? <Btn size="sm" kind="ghost" className="ml-auto" onClick={() => voirLigne(g.id)} data-afaire-voir-ligne={g.id}>Voir la ligne</Btn> : null}</div>
            {g.T.map(carte)}</div>); })}</div> : <p className="help">{actif ? 'Aucune tâche : le plan de nettoyage et le plan de maintenance sont à jour.' : ''}</p>}
        {quoi === 'equipements' ? <p className="help mt-2">Les tâches viennent du plan de maintenance (échéances, usage, pannes signalées, contrôles de remise en service, compteurs à relever) et des vérifications périodiques du matériel (bascules, balances, instruments, extincteurs…). Elles disparaissent dès que l’intervention ou la vérification est enregistrée.</p>
          : <p className="help mt-2"><span>{quoi === 'hygiene' ? 'Les tâches viennent du plan de nettoyage (après une vidange, avant un remplissage, au changement de revendication, chaque soir de vendange, avant et après les vendanges…) ; la maintenance est dans l’onglet Équipements. Elles disparaissent dès que l’entrée correspondante est au journal.' : 'Les tâches viennent du plan de nettoyage (après une vidange, avant un remplissage, au changement de revendication, chaque soir de vendange, avant et après les vendanges…) et du plan de maintenance. Elles disparaissent dès que l’entrée correspondante est au journal.'}</span> <span>{`Seuls les événements depuis la mise en place du plan (${fmtDate(planDepuis(db))}) sont contrôlés.`}</span> <span>Une tâche en retard ou non conforme reste jusque-là, ou jusqu’à sa clôture avec une raison (« Clôturer… »).</span></p>}
      </Sec>
      {clos.length ? <Sec title={`Tâches clôturées (${clos.length})`}>
        <Tbl rows={[...clos].reverse().slice(0, 50)} cols={[{ h: 'Date', r: (a) => <span className="num">{fmtDate(a.date)}</span> }, { h: 'Alerte', r: (a) => <span className="text-sm">{a.etat ? <Chip tone={(ETAT_TACHE[a.etat] || [])[0]} className="mr-1">{(ETAT_TACHE[a.etat] || [])[1] || a.etat}</Chip> : null}{a.msg || a.id}</span> }, { h: 'Raison', r: (a) => <span className="text-sm">{a.motif}</span> }]} />
      </Sec> : null}
      {acq ? <FormSheet title={acq.T.length > 1 ? `Clôturer ${acq.T.length} tâches` : 'Clôturer une tâche'} sub={acq.msg} onClose={() => setAcq(null)} onSave={() => { const r = act((d) => (acq.T.some((x) => x.origine === 'verif') ? journeeEcarter(d, acq.T.map((x) => `t:${x.cle}`), { motif: acq.motif, par: uid || moi || '', taches: true }) : hygAcquitterLot(d, acq.T.map((x) => ({ cle: x.cle, msg: x.msg, etat: x.etat })), { motif: acq.motif, date: todayISO(), par: uid || moi || '' })), acq.T.length > 1 ? `${acq.T.length} tâches clôturées.` : 'Tâche clôturée.'); if (r && r.ok) { setAcq(null); setSel([]); } }} saveLabel="Clôturer">
        <div data-tache-cloture="">
        <Field label="Raison (gardée dans l’historique)" champ="motif" help="ex. rinçage fait mais pas enregistré ; cuve neuve ; cuve remplie avant l’échéance ; nettoyage fait par le prestataire…"><TA value={acq.motif || ''} onChange={(v) => setAcq({ ...acq, motif: v })} rows={3} aria-label="Raison de la clôture" /></Field></div>
      </FormSheet> : null}
      {ecarts ? <JourneeEcartsSheet onClose={() => setEcarts(false)} /> : null}
      <MaintDialogue mt={mt} onClose={() => setMt(null)} />
      {eq ? <EquipForm id={eq} onClose={() => setEq(null)} /> : null}
    </div>
  );
}

/* ---------- plan de nettoyage et de désinfection ---------- */
// moments et produits d'une ligne du plan : chaque partie dans son élément (traduite seule ; noms de produits gardés)
const QuandPlan = ({ e }) => { const { db } = useApp(); const F = hygFrequences(e); return <>{F.map((f, i) => <span key={i}>{i ? ' ; ' : ''}<span>{hygFreqLibelle(f, db)}</span>{f.aVerifier ? <Chip tone="warn" className="ml-1" data-freq-a-verifier="">à vérifier</Chip> : null}</span>)}</>; }; // 0.77.0-alpha.1 : fréquences structurées
const ProduitsPlan = ({ e }) => { const { db } = useApp(); const t = hygLigneProduitsTexte(db, e); return t ? <span translate="no" data-plan-produits-texte="">{t}</span> : null; }; // 0.81.0-alpha.1 : produits au choix (« A ou B »), plages de concentration
// 0.140.0-alpha.1 : alertes d'une ligne activées ou désactivées depuis le plan (même donnée que « Trace attendue au journal »)
function PlanAlertesBouton({ e, lect, maint }) {
  const { act } = useApp(); const on = maint ? maintAlertesActives(e) : planAlertesActives(e); // 0.160.0-alpha.1 : aussi le plan de maintenance
  const titre = maint ? (on ? 'Alertes actives : tâches et rappels à chaque échéance. Cliquer pour les désactiver.' : 'Sans alerte : la ligne reste dans le plan, sans tâche ni rappel. Cliquer pour activer les alertes.') : on ? 'Alertes actives : tâches et rappels quand la trace manque au journal. Cliquer pour les désactiver.' : 'Sans alerte : la ligne reste un rappel de bonne pratique. Cliquer pour activer les alertes.';
  // 0.156.0-alpha.1 : vrai interrupteur (piste qui glisse, comme Paramètres › Modules) — avant : une pastille qui ne ressemblait pas à un réglage
  return (<button type="button" role="switch" aria-checked={on} disabled={lect} className={cx('plan-alerte-sw', on && 'on')} title={titre}
    onClick={lect ? undefined : () => act((d) => (maint ? maintAlertesSet : planAlertesSet)(d, [e.id], !on), on ? 'Alertes désactivées pour cette ligne.' : 'Alertes activées pour cette ligne.')}
    data-plan-alertes-ligne={e.id} data-plan-alertes-etat={on ? 'on' : 'off'}><span className={cx('mod-sw mini', on && 'on')} aria-hidden="true"><span className="mod-sw-k" /></span><span>{on ? 'Alertes activées' : 'Alertes désactivées'}</span></button>);
}
// … pour une section (zone) ou tout le plan
function PlanAlertesGroupe({ L, lect, quoi, cle, maint }) {
  const { act, confirm } = useApp(); const s = (maint ? maintAlertesEtat : planAlertesEtat)(L); const ids = L.map((e) => e.id);
  const regler = async (on) => {
    if (quoi === 'plan' && !on && !(await confirm({ title: 'Désactiver les alertes de tout le plan ?', body: 'Les lignes restent dans le plan et à l’impression, sans tâche ni rappel. Vous pourrez les réactiver ligne par ligne, par section ou toutes ensemble.', ok: 'Désactiver', danger: true }))) return;
    act((d) => (maint ? maintAlertesSet : planAlertesSet)(d, quoi === 'plan' ? null : ids, on), on ? 'Alertes activées.' : 'Alertes désactivées.');
  };
  return (<span className="inline-flex flex-wrap items-center gap-1 text-sm" data-plan-alertes-groupe={quoi === 'plan' ? 'plan' : cle} data-plan-alertes-n={`${s.actives}/${s.total}`}>
    <span className="text-ink2">{quoi === 'plan' ? `🔔 Alertes de tout le plan : ${s.actives} ligne(s) sur ${s.total}` : `🔔 ${s.actives} / ${s.total}`}</span>
    {lect ? null : <><Btn size="sm" disabled={s.actives === s.total} onClick={() => regler(true)} data-plan-alertes-action="on">Tout activer</Btn><Btn size="sm" disabled={!s.actives} onClick={() => regler(false)} data-plan-alertes-action="off">Tout désactiver</Btn></>}
  </span>);
}
function PlanNettoyageView() {
  const { db, act, confirm, uid } = useApp(); const [ed, setEd] = useState(null); const [imp, setImp] = useState(false); const actif = planHygieneActif(db); const P = planNettoyage(db);
  const [lieu, setLieu] = useState(''); // 0.162.0-alpha.1 : lignes d'un lieu (bureaux, cave…)
  const [propIa, setPropIa] = useState(false); // 0.49.0-alpha.1 (IA21)
  const [type, setType] = useState(false); const charger = () => setType(true); // 0.69.0-alpha.1 : « Charger un plan type » selon le Vignoble (16cc)
  const [regles, setRegles] = useState(false); // 0.78.0-alpha.1 : règles de fréquence de l'exploitation (66cj)
  const [ferm, setFerm] = useState(false); // 0.80.0-alpha.1 : périodes de fermeture (66cl)
  const del = async (e) => { if (await confirm({ title: `Retirer « ${e.libelle} » (${lbl(db, 'actionsHygiene', e.actionId)}) du plan ?`, body: 'Le journal d’hygiène ne change pas.', ok: 'Retirer', danger: true })) act((d) => planEntreeDelete(d, e.id), 'Ligne retirée du plan.'); };
  // 0.79.0-alpha.1 (audit F15, F19, F20, F22) : état et prochaine échéance de chaque ligne, lien vers ses tâches, calendrier,
  // explication repliable, actions secondaires dans « ⋯ » au téléphone ; ligne visée depuis « À faire » mise en évidence
  const { setTab } = useApp(); const tel = useTel(); const [cal, setCal] = useState(false); const ET = usePlanEtats(db); // 0.198.0-alpha.1 : prochaines échéances cherchées ensuite
  const [vise, setVise] = useState(() => { const v = HYG_NAV_DEMANDE.ligne; HYG_NAV_DEMANDE.ligne = ''; return v; });
  useEffect(() => { if (!vise) return undefined; const el = document.querySelector(`[data-plan-ligne="${vise}"]`); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' }); const k = setTimeout(() => setVise(''), 4000); return () => clearTimeout(k); }, [vise]);
  const voirTaches = (e) => { HYG_NAV_DEMANDE.taches = e.id; setTab('hygiene', 'afaire'); };
  const nR = reglesFrequence(db).length; const nF = hygFermetures(db).length; const lect = useLectureSeule('hygiene'); // 0.140.0-alpha.1 : interrupteurs des alertes
  return (
    <div>
      <Aide id="plan-nettoyage" resume="Pour chaque zone : ce qui se nettoie, quand, avec quoi, comment, le contrôle et qui l’enregistre ; Œnotrack en tire les tâches et les alertes.">
        <p>Plan de nettoyage et de désinfection (bonnes pratiques d’hygiène). Les tâches à faire et les alertes vont dans l’onglet À faire ; le rinçage est proposé dès qu’une cuve se vide. Les lignes « consigne » rappellent la bonne pratique sans alerte. Chaque ligne montre son état et sa prochaine échéance ; « 📅 Calendrier » montre les échéances à venir.</p>
      </Aide>
      <div className="my-3 flex flex-wrap items-center gap-2" data-plan-reglages="">
        <Check checked={actif} onChange={(v) => act((d) => planReglages(d, { actif: v }), v ? 'Plans d’hygiène actifs.' : 'Plans d’hygiène en pause.')} label="Plans actifs (tâches et alertes)" />
        {P.length ? <PlanAlertesGroupe L={P} lect={lect} quoi="plan" /> : null}
        <span className="inline-flex items-center gap-2 text-sm">mis en place le<DI value={planDepuis(db)} onChange={(v) => act((d) => planReglages(d, { depuis: v }))} aria-label="Date de mise en place du plan" /></span>
        {P.length ? <HygLieuFiltre value={lieu} onChange={setLieu} /> : null}
        {tel ? <span className="ml-auto flex flex-wrap gap-2"><Btn onClick={() => setCal(true)} data-plan-calendrier-ouvrir="">📅 Calendrier</Btn>
          <MenuDeroulant label="⋯" title="Autres actions" menuLabel="Plan de nettoyage" aria-label="Autres actions du plan" data-plan-plus="">{(fermer) => <>
            <MenuItem ic="🤖" onClick={() => { fermer(); setPropIa(true); }} data-plan-ia-ouvrir="">Proposer un plan</MenuItem>
            <MenuItem ic="🖨" onClick={() => { fermer(); setImp(true); }} data-plan-imprimer="">Imprimer le plan</MenuItem>
            <MenuItem ic="📋" onClick={() => { fermer(); charger(); }} data-plan-type-ouvrir="">Charger un plan type</MenuItem>
            <MenuItem ic="🧩" onClick={() => { fermer(); setRegles(true); }} data-regles-frequence-ouvrir="">{`Règles de fréquence${nR ? ` (${nR})` : ''}`}</MenuItem>
            <MenuItem ic="🏖" onClick={() => { fermer(); setFerm(true); }} data-plan-fermetures-ouvrir="">{`Fermetures${nF ? ` (${nF})` : ''}`}</MenuItem></>}</MenuDeroulant>
          <Btn kind="primary" onClick={() => setEd({})}>＋ Ajouter une ligne</Btn></span>
        : <span className="ml-auto flex flex-wrap gap-2"><PlanNettoyageIaBouton onOuvrir={() => setPropIa(true)} /><Btn onClick={() => setImp(true)} data-plan-imprimer="">🖨 Imprimer le plan</Btn><Btn onClick={() => setCal(true)} data-plan-calendrier-ouvrir="">📅 Calendrier</Btn><Btn onClick={charger} data-plan-type-ouvrir="">📋 Charger un plan type</Btn><Btn onClick={() => setRegles(true)} data-regles-frequence-ouvrir="" data-vg="regles-frequence">🧩 Règles de fréquence{nR ? ` (${nR})` : ''}</Btn><Btn onClick={() => setFerm(true)} data-plan-fermetures-ouvrir="">🏖 Fermetures{nF ? ` (${nF})` : ''}</Btn><Btn kind="primary" onClick={() => setEd({})}>＋ Ajouter une ligne</Btn></span>}
      </div>
      {HYG_ZONES.map(([z, zl]) => { const L = P.filter((e) => (e.zone || 'autre') === z && hygPlanDansLieu(db, e, lieu)); if (!L.length) return null; return (
        <Sec key={z} title={`${zl} (${L.length})`} data-plan-section={z} right={<PlanAlertesGroupe L={L} lect={lect} quoi="section" cle={z} />}>
          <div className="space-y-2">{L.map((e) => (
            <div key={e.id} className={cx('card p-3', e.actif === false && 'estompe', vise === e.id && 'plan-ligne-visee')} data-plan-ligne={e.id}>
              <div className="flex flex-wrap items-center gap-2"><b>{e.libelle}</b><Chip tone="info">{lbl(db, 'actionsHygiene', e.actionId)}</Chip><PlanAlertesBouton e={e} lect={lect} />{e.actif === false ? <Chip>désactivée</Chip> : null}{hygPlanRevAlertes(db, e).map((x) => <Chip key={x.produitId} tone="bad" data-plan-rev-alerte={x.produitId}>{hygPlanRevTexte(db, x)}</Chip>)}{hygPlanLieuAlertes(db, e).map((x) => <Chip key={`l${x.produitId}`} tone={x.chai ? 'bad' : 'warn'} data-plan-lieu-alerte={x.produitId}>{hygPlanLieuTexte(db, x)}</Chip>)}{hygLigneDangers(e).length ? <span className="flex flex-wrap gap-1" data-plan-dangers={e.id} title={hygLigneDangers(e).length > 1 ? 'Dangers maîtrisés' : 'Danger maîtrisé'}>{hygLigneDangers(e).map((x) => <Chip key={x} data-plan-danger={x}>{hygDangerCourt(x)}</Chip>)}</span> : null}<IaTrace ia={e.ia} />{e.aVerifier ? <Chip tone="warn" data-plan-a-verifier={e.id}>{e.planType && !e.ia ? 'à vérifier' /* 0.162.0-alpha.1 : ligne d'un plan type */ : 'proposé par l’IA, à vérifier'}</Chip> : null}
                <span className="ml-auto"><LigneActions titre={e.libelle} avant={e.aVerifier ? <Btn size="sm" onClick={() => act((d) => iaNettoyageVerifie(d, e.id, uid), 'Ligne du plan vérifiée.')} data-plan-verifiee={e.id}>✓ Vérifiée</Btn> : null} onModifier={() => setEd({ id: e.id })}>{(fermer) => <MenuItem ic="🗑" tone="bad" onClick={() => { fermer(); del(e); }} data-plan-ligne-retirer={e.id}>Retirer du plan…</MenuItem>}</LigneActions></span></div>
              <div className="mt-1 grid gap-x-4 gap-y-0.5 text-sm" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))' }}>
                <span><span className="text-ink2">Quand : </span><QuandPlan e={e} />{hygDelaisTexte(e.delais) ? <span className="text-ink2" data-plan-delais-texte="">{` · ${hygDelaisTexte(e.delais)}`}</span> : null}</span><span><span className="text-ink2">Cible : </span><span>{hygCibleTexte(db, e.cible)}</span></span>
                {hygLigneProduits(e).length ? <span><span className="text-ink2">Produits : </span><ProduitsPlan e={e} />{e.contact ? <span>{` · ${e.contact}`}</span> : null}</span> : null}
                {hygControlesTexte(e) ? <span data-plan-controles=""><span className="text-ink2">Contrôle : </span>{hygControlesTexte(e)}{e.attendu ? ` (${e.attendu})` : ''}</span> : null}
                {e.siteId ? <span data-plan-site=""><span className="text-ink2">Site : </span><span translate="no">{((db.sites || []).find((x) => x.id === e.siteId) || {}).nom || e.siteId}</span></span> : null}
                {e.responsable ? <span><span className="text-ink2">Responsable : </span>{e.responsable}</span> : null}{e.enregistrement ? <span><span className="text-ink2">Enregistrement : </span>{e.enregistrement}</span> : null}
              </div>
              <div className="mt-1.5"><PlanEtatLigne e={e} s={ET[e.id]} onTaches={() => voirTaches(e)} /></div>
              {hygLigneMode(e) ? <div className="mt-1 whitespace-pre-line text-xs text-ink2" translate="no" data-plan-mode="">{hygLigneMode(e)}</div> : null}
              {e.source ? <div className="mt-1 text-xs text-ink2" data-plan-source={e.id}>D’après : <span translate="no">{e.source}</span></div> : null}
            </div>))}</div>
        </Sec>); })}
      {P.length && !P.some((e) => hygPlanDansLieu(db, e, lieu)) ? <p className="help" data-plan-lieu-vide="">Aucune ligne du plan pour ce lieu : « Charger un plan type » propose des lignes pour les bureaux, les sanitaires, la cave et les abords.</p> : null}
      {!P.length ? <p className="help">Plan vide : « Charger un plan type » propose les lignes adaptées à vos types de vins, ou ajoutez vos lignes.</p> : null}
      {ed ? <PlanEntreeForm id={ed.id} onClose={() => setEd(null)} /> : null}
      {imp ? <PlanImpression onClose={() => setImp(false)} /> : null}
      {propIa ? <PlanNettoyageIa onClose={() => setPropIa(false)} /> : null}
      {type ? <PlanTypeSheet onClose={() => setType(false)} /> : null}
      {regles ? <ReglesFrequenceSheet onClose={() => setRegles(false)} /> : null}
      {ferm ? <FermeturesSheet onClose={() => setFerm(false)} /> : null}
      {cal ? <CalendrierSheet onClose={() => setCal(false)} /> : null}
    </div>
  );
}
/* 0.49.0-alpha.1 (IA21) → 0.67.0-alpha.1 : « 🤖 Proposer un plan » ouvre la fenêtre de 66g-plan-nettoyage-docs.jsx (documents joints, proposition
   générique ou d'après vos documents, revue). Toujours affiché : la fenêtre explique pourquoi un usage n'est pas possible. */
function PlanNettoyageIaBouton({ onOuvrir }) { return <Btn size="sm" onClick={onOuvrir} data-plan-ia-ouvrir="" data-vg="plan-nettoyage-ia">🤖 Proposer un plan</Btn>; }
// 0.79.0-alpha.1 (audit F09, F14) : délais propres de la ligne (fréquences prêtes ; une règle garde les siens), repliés
function PlanDelaisChamps({ D, onChange }) {
  const x = D || {}; const ouvert = x.retard != null && x.retard !== '' || x.nonConforme != null && x.nonConforme !== '';
  const set = (k, v) => { const o = { ...x, [k]: v }; if (o[k] === '' || o[k] == null) delete o[k]; onChange(Object.keys(o).length ? o : null); };
  return <details className="mt-2" open={ouvert} data-plan-delais="">
    <summary className="cursor-pointer text-sm">{ouvert ? `Délais : ${hygDelaisTexte(x) || '—'}` : 'Délais de retard et de non-conformité (réglages d’usine)'}</summary>
    <div className="mt-1.5 flex flex-wrap items-center gap-2"><span className="text-sm">En retard après</span><input className="inp num" style={{ width: 64 }} inputMode="numeric" value={x.retard ?? ''} onChange={(e) => set('retard', e.target.value)} placeholder="0" aria-label="Jours de tolérance avant le retard" data-champ="delais.retard" data-plan-delai-retard="" /><span className="text-sm">jour(s) après l’échéance ; non conforme après</span>
      <input className="inp num" style={{ width: 64 }} inputMode="numeric" value={x.nonConforme ?? ''} onChange={(e) => set('nonConforme', e.target.value)} placeholder="—" aria-label="Jours avant la non-conformité" data-champ="delais.nonConforme" data-plan-delai-nc="" /><span className="text-sm">jour(s) (vide : jamais)</span></div>
    <div className="help mt-1">S’appliquent aux fréquences prêtes de la ligne ; une règle de l’exploitation garde ses propres délais. Un changement critique reste toujours non conforme.</div>
  </details>;
}
// 0.81.0-alpha.1 (audit de l'IA, N11-N13) : un produit de la ligne — produit ou type, concentration (plage « à »), unité, produits au choix (« ou »)
function PlanProduitLigne({ p, i, zone, cible, onChange, onRetirer }) {
  const { db } = useApp(); const ch = p.choix || []; const LX = hygPlanLieux(db, { zone, cible }); const loin = (x) => !hygLieuConvient(x, LX); // 0.162.0-alpha.1 : prévus pour d'autres lieux, rangés après
  // 0.157.0-alpha.1 : ligne du chai — produits hors chai seulement ou non autorisés pour une revendication de l'exploitation rangés à la fin
  const enChai = hygChaiZones(db).includes(zone); const restr = (x) => (enChai ? hygRevRestrictions(db, x) : []); const lib = (q) => (typeof qLabel === 'function' ? qLabel(q) : q);
  const H0 = hygListe(db).filter((x) => !x.archive || x.id === p.produitId || (p.choix || []).includes(x.id)); const rg = (x) => (restr(x).length ? 2 : loin(x) ? 1 : 0); const H = [0, 1, 2].flatMap((k) => H0.filter((x) => rg(x) === k));
  const nomP = (x) => `${hygNomAffiche(x)}${restr(x).length ? ` — interdit en chai (${restr(x).map((r) => lib(r.q)).join(', ')})` : loin(x) ? ` — prévu pour : ${hygLieuxTexte(hygProduitLieux(x))}` : ''}`;
  return (<div className="flex flex-wrap items-center gap-2" data-plan-produit={i}>
    <SI plain value={p.produitId ? `p:${p.produitId}` : `t:${p.type || ''}`} onChange={(v) => onChange(v.startsWith('p:') ? { produitId: v.slice(2), type: undefined } : { type: v.slice(2), produitId: undefined, choix: [] })} options={[...hygOpts(HYG_TYPES, p.type).map((o) => ({ value: `t:${o.value}`, label: `Type : ${o.label}` })), ...H.map((x) => ({ value: `p:${x.id}`, label: nomP(x) }))]} aria-label={`Produit ${i + 1}`} style={{ width: 'auto', maxWidth: 320 }} />
    {ch.map((id) => <span key={id} className="flex items-center gap-1" data-plan-produit-choix={id}><span className="text-sm text-ink2">ou</span><Chip><span translate="no">{hygDef(db, id) ? hygNomAffiche(hygDef(db, id)) : hygNom(db, id)}</span> <button type="button" className="linkish" onClick={() => onChange({ choix: ch.filter((y) => y !== id) })} aria-label={`Retirer ${hygNom(db, id)} des produits au choix`}>✕</button></Chip></span>)}
    {p.produitId && ch.length < HYG_CHOIX_MAX ? <SI plain value="" onChange={(v) => { if (v) onChange({ choix: uniq([...ch, v]) }); }} options={[{ value: '', label: '＋ ou…' }, ...H.filter((x) => x.id !== p.produitId && !ch.includes(x.id)).map((x) => ({ value: x.id, label: nomP(x) }))]} aria-label={`Produit au choix ${i + 1}`} style={{ width: 'auto', maxWidth: 200 }} data-plan-produit-ou={i} /> : null}
    <NI style={{ width: 72 }} value={p.conc ?? ''} unite={p.concUnite || '%'} onChange={(saisi) => onChange({ conc: saisi })} placeholder="conc." aria-label={`Concentration ${i + 1}`} data-champ={`produits.${i}.conc`} />
    <span className="text-sm">à</span><NI style={{ width: 72 }} value={p.concMax ?? ''} unite={p.concUnite || '%'} onChange={(saisi) => onChange({ concMax: saisi })} placeholder="—" aria-label={`Concentration maximale ${i + 1}`} data-champ={`produits.${i}.concMax`} data-plan-produit-max={i} />
    <SI plain value={p.concUnite || '%'} onChange={(v) => onChange({ concUnite: v })} options={hygOpts(HYG_CONC, p.concUnite)} aria-label={`Unité de concentration ${i + 1}`} style={{ width: 'auto' }} />
    <Btn size="sm" kind="danger" onClick={onRetirer} aria-label={`Retirer le produit ${i + 1}`}>✕</Btn></div>);
}
// 0.81.0-alpha.1 (N11) : plusieurs contrôles (papier pH + peroxyde + APA…) ; « Aucun » seul
function PlanControlesChoix({ C, onChange }) {
  const tog = (v) => { if (v === 'aucun') { onChange(['aucun']); return; } const L = C.filter((x) => x !== 'aucun'); const n = L.includes(v) ? L.filter((x) => x !== v) : [...L, v]; onChange(n.length ? n : ['aucun']); };
  return (<span className="flex flex-wrap gap-1.5" aria-label="Contrôles après rinçage" data-plan-controles-choix="">{HYG_CONTROLES.filter((x) => !(x[2] && x[2].masque) || C.includes(x[0])).map(([value, label]) => ({ value, label })).map((o) => <button key={o.value} type="button" className={cx('opr-tog', C.includes(o.value) && 'on')} aria-pressed={C.includes(o.value)} onClick={() => tog(o.value)} data-plan-controle={o.value}>{o.label}</button>)}</span>);
}
// 0.83.0-alpha.1 : plusieurs dangers maîtrisés (au moins un : le dernier ne se retire pas)
function PlanDangersChoix({ D, onChange }) {
  const tog = (v) => { const n = D.includes(v) ? D.filter((x) => x !== v) : [...D, v]; if (n.length) onChange(n); };
  return (<span className="flex flex-wrap gap-1.5" role="group" aria-label="Dangers maîtrisés" data-plan-dangers-choix="">{hygOpts(HYG_DANGERS, null).concat(D.filter((x) => !hygOpts(HYG_DANGERS, null).some((o) => o.value === x)).map((x) => ({ value: x, label: hygLib(HYG_DANGERS, x) || x }))).map((o) => <button key={o.value} type="button" className={cx('opr-tog', D.includes(o.value) && 'on')} aria-pressed={D.includes(o.value)} onClick={() => tog(o.value)} title={o.label} data-plan-danger-choix={o.value}>{hygDangerCourt(o.value)}</button>)}</span>);
}
function PlanEntreeForm({ id, onClose }) {
  const { db, act } = useApp(); const e0 = id ? planNettoyage(db).find((x) => x.id === id) : null;
  const [f, set, setF] = useDraft(() => (e0 ? { ...clone(e0), frequences: hygFrequences(e0), encadres: planEncadresNorm(e0.encadres), produits: clone(hygLigneProduits(e0)), mode: hygLigneMode(e0), controles: hygLigneControles(e0), dangers: hygLigneDangers(e0).length ? hygLigneDangers(e0) : ['biologique'], siteId: e0.siteId || '' } /* 0.81.0-alpha.1 */ : { zone: 'cuverie', libelle: '', cible: { type: 'contenants', formes: [], ids: [], motCle: '' }, actionId: 'rincage', frequences: [{ type: 'apresTransfert', delai: 1 }], encadres: [], produits: [], mode: '', contact: '', controle: 'visuel', controles: ['visuel'], siteId: '', attendu: '', enregistrement: '', enregistrer: true, responsable: '', danger: 'biologique', dangers: ['biologique'], actif: true })); // 0.77.0-alpha.1 : fréquences structurées, encadrés
  const c = f.cible || { type: 'contenants' }; const setC = (patch) => set('cible', { ...c, ...patch });
  const setP = (i, patch) => set('produits', f.produits.map((p, k) => (k === i ? { ...p, ...patch } : p)));
  const tog = (L, v) => (L.includes(v) ? L.filter((x) => x !== v) : [...L, v]);
  const save = () => { const C = (f.controles || []).length ? f.controles : [f.controle || 'visuel']; const Dg = (f.dangers || []).length ? f.dangers : [f.danger || 'biologique']; const r = act((d) => planEntreeSave(d, { ...f, controles: C, controle: C[0], dangers: Dg, danger: Dg[0], delais: f.delais || null }, id), id ? 'Ligne du plan modifiée.' : 'Ligne ajoutée au plan de nettoyage.'); if (r && r.ok) onClose(); };
  const [sim, setSim] = useState(false); // 0.79.0-alpha.1 : simulation de la ligne en cours de saisie
  const choix = c.type === 'contenants' ? (db.contenants || []).filter((x) => x.statut !== 'archive').map((x) => [x.id, x.nom]) : c.type === 'equipements' ? equipementsProposes(db, c.ids).map((x) => [x.id, equipLibelle(x)]) : locauxPourLigne(db, c.ids).map((x) => [x.id, x.label]); // 0.91.0-alpha.1 (audit M-M13) : en service, plus ce qui est déjà coché
  return (
    <FormSheet wide title={id ? `Plan de nettoyage — ${e0 ? e0.libelle : ''}` : 'Nouvelle ligne du plan de nettoyage'} sub="Quoi, quand, avec quoi, comment, contrôle et responsable : la trace attendue au journal déclenche les tâches et les alertes." onClose={onClose} onSave={save}>
      <G n={3}><Field label="Zone"><SI plain value={f.zone} onChange={(v) => set('zone', v)} options={hygOpts(HYG_ZONES, f.zone)} aria-label="Zone" /></Field>
        <Field label="Équipement ou local nettoyé"><TI value={f.libelle} onChange={(v) => set('libelle', v)} placeholder="ex. Intérieur des cuves vides" aria-label="Équipement ou local nettoyé" /></Field>
        <Field label="Action"><SI plain value={f.actionId} onChange={(v) => set('actionId', v)} options={opts(db, 'actionsHygiene')} aria-label="Action du plan" /></Field></G>
      {(db.sites || []).filter((x) => x && !x.archive).length > 1 || f.siteId ? <Field label="Site" champ="siteId" help="Pour une exploitation sur plusieurs sites : le site imprimé en tête de la ligne."><SI plain value={f.siteId || ''} onChange={(v) => set('siteId', v)} options={[{ value: '', label: 'Tous les sites' }, ...(db.sites || []).filter((x) => x && (!x.archive || x.id === f.siteId)).map((x) => ({ value: x.id, label: x.nom || x.id }))]} aria-label="Site de la ligne" data-plan-site-choix="" /></Field> : null}
      <Group label="Cible (ce qui reçoit l’entrée au journal)">
        <div className="flex flex-wrap items-center gap-2"><SI plain value={c.type} onChange={(v) => set('cible', { type: v, formes: [], ids: [], motCle: '' })} options={[{ value: 'contenants', label: 'Contenants' }, { value: 'equipements', label: 'Équipements' }, { value: 'locaux', label: 'Pièces et éléments à nettoyer' }]} aria-label="Type de cible" style={{ width: 'auto' }} />
          {c.type === 'contenants' ? <span className="flex flex-wrap gap-1.5" aria-label="Types de contenants">{(db.lists.typesContenant || []).map((t) => <button key={t.id} type="button" className={cx('opr-tog', (c.formes || []).includes(t.id) && 'on')} aria-pressed={(c.formes || []).includes(t.id)} onClick={() => setC({ formes: tog(c.formes || [], t.id), ids: [] })}>{t.label}</button>)}</span> : null}
          {c.type === 'equipements' ? <input className="inp" style={{ width: 200 }} value={c.motCle || ''} onChange={(e) => setC({ motCle: e.target.value })} placeholder="mot du nom (ex. pressoir)" aria-label="Mot du nom des équipements" /> : null}</div>
        <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Cibles choisies">{choix.map(([v, l]) => <button key={v} type="button" className={cx('opr-tog', (c.ids || []).includes(v) && 'on')} aria-pressed={(c.ids || []).includes(v)} onClick={() => setC({ ids: tog(c.ids || [], v) })}>{l}</button>)}</div>
        <div className="help mt-1">Sans choix précis : {c.type === 'contenants' ? 'tous les contenants des types cochés (ou tous)' : c.type === 'equipements' ? 'les équipements dont le nom contient le mot indiqué' : 'toutes les pièces et tous les éléments'}. Retenu : {hygCibleTexte(db, c)}.</div>
      </Group>
      <Group label="Fréquence" champ="frequences" help="Choisissez dans les typologies (calendaires fixes, événementielles, de campagne, critiques : tâches et alertes ; conditionnelles : consignes) ou dans vos règles de l’exploitation.">
        <FrequencesEditeur F={f.frequences} onChange={(v) => set('frequences', v)} cibleType={c.type} enregistrer={f.enregistrer} delais={f.delais} />
        <Field label="Dernier passage connu (avant le journal)" champ="derniere" help="À la mise en place du plan : date du dernier nettoyage fait, pour que les échéances partent de là plutôt que de la mise en place." className="mt-2"><DI value={f.derniere || ''} onChange={(v) => set('derniere', v)} aria-label="Dernier passage connu" data-plan-derniere="" /></Field>
        <PlanDelaisChamps D={f.delais} onChange={(v) => set('delais', v)} />
        <div className="mt-2"><Btn size="sm" onClick={() => setSim(true)} data-simuler="">🔮 Simuler</Btn><span className="help ml-2">Échéances des 8 prochaines semaines et tâches qu’aurait demandées la campagne passée.</span></div>
      </Group>
      <Group label="Produits">
        <div className="space-y-2">{f.produits.map((p, i) => (<PlanProduitLigne key={i} p={p} i={i} zone={f.zone} cible={c} onChange={(patch) => setP(i, patch)} onRetirer={() => set('produits', f.produits.filter((_, k) => k !== i))} />))}
          <Btn size="sm" onClick={() => set('produits', [...f.produits, { type: 'alcalin', conc: '' }])}>＋ Ajouter un produit</Btn>
          <div className="help">Un type de produit : à l’enregistrement, Œnotrack propose vos produits d’hygiène de ce type. « ou » : autres produits possibles pour le même usage (au choix) ; « à » : plage de concentration.</div></div>
      </Group>
      <Field label="Mode opératoire" champ="mode" help="Recettes de dilution, étapes, consignes : jusqu’à 4 000 caractères."><TA value={f.mode} onChange={(v) => set('mode', v)} rows={4} maxLength={HYG_MODE_MAX} aria-label="Mode opératoire" /></Field>
      <Group label="Encadrés imprimés (consignes à mettre en avant)"><EncadresEditeur L={f.encadres} onChange={(v) => set('encadres', v)} /></Group>
      <G n={3}><Field label="Temps de contact"><TI value={f.contact} onChange={(v) => set('contact', v)} placeholder="ex. 15 à 20 min" /></Field>
        <Field label="Contrôles après rinçage" help="Un ou plusieurs ; le premier est proposé au journal."><PlanControlesChoix C={(f.controles || []).length ? f.controles : [f.controle || 'visuel']} onChange={(C) => setF((x) => ({ ...x, controles: C, controle: C[0], attendu: x.attendu && x.attendu !== (HYG_CONTROLE_ATTENDU[x.controle] || '') ? x.attendu : HYG_CONTROLE_ATTENDU[C[0]] || '' }))} /></Field>
        <Field label="Résultat attendu"><TI value={f.attendu} onChange={(v) => set('attendu', v)} placeholder="ex. pH 7" /></Field></G>
      <G><Field label="Eau (température)" help="Pour l’impression détaillée par étape."><TI value={f.temperature || ''} onChange={(v) => set('temperature', v)} placeholder="ex. eau chaude 50 °C" aria-label="Eau (température)" /></Field>
        <Field label="Protections (EPI)"><TI value={f.epi || ''} onChange={(v) => set('epi', v)} placeholder="ex. gants, lunettes" aria-label="Protections (EPI)" /></Field></G>
      <G><Field label="Responsable"><TI value={f.responsable} onChange={(v) => set('responsable', v)} placeholder="ex. Opérateur de cuverie" /></Field>
        <Field label="Enregistrement (fiche, cahier)"><TI value={f.enregistrement} onChange={(v) => set('enregistrement', v)} placeholder="ex. cahier « Nettoyages cuverie »" /></Field>
      </G>
      <Field label="Dangers maîtrisés" champ="dangers" help="Un ou plusieurs (biologique, chimique, physique, revendication…) ; liste réglable dans Hygiène › ⚙ Réglages."><PlanDangersChoix D={(f.dangers || []).length ? f.dangers : [f.danger || 'biologique']} onChange={(D) => setF((x) => ({ ...x, dangers: D, danger: D[0] }))} /></Field>
      <div className="flex flex-wrap gap-x-6 gap-y-2"><Check checked={f.enregistrer !== false} onChange={(v) => set('enregistrer', v)} label="Trace attendue au journal (tâches et alertes si elle manque)" /><Check checked={f.actif !== false} onChange={(v) => set('actif', v)} label="Ligne active" /></div>
    {sim ? <SimulationSheet ligne={{ ...f, id: id || 'sim-ligne' }} onClose={() => setSim(false)} /> : null}
    </FormSheet>
  );
}

/* ---------- plan de maintenance du matériel : 66cn-plan-maintenance.jsx (0.160.0-alpha.1) ; intervention ci-dessous ---------- */
function MaintInterventionForm({ id, preset, cloturer, onClose }) {
  const { db, act, defaultDate, moi, uid } = useApp(); const m0 = id ? (db.maintenance || []).find((x) => x.id === id) : null; const p0 = preset || {};
  // 0.160.0-alpha.1 : produits prévus sur la ligne du plan, avec leur dernier lot
  const produitsPrevus = (eid) => ((planMaintenance(db).find((x) => x.id === eid) || {}).produits || []).filter((p) => maintProdDef(db, p.produitId)).map((p) => { const x = maintDernierLot(db, p.produitId); return { produitId: p.produitId, qty: hasNum(p.qty) ? String(p.qty).replace('.', ',') : '', numLot: x ? x.numLot : '', peremption: x ? x.peremption || '' : '' }; });
  const [f, set, setF] = useDraft(() => (m0 ? { ...clone(m0), compteur: hasNum(m0.compteur) ? String(m0.compteur).replace('.', ',') : '', operateurs: m0.operateurs || [], produits: (m0.produits || []).filter(Boolean).map((l) => ({ ...l, qty: hasNum(l.qty) ? String(l.qty).replace('.', ',') : '' })), ...(cloturer ? { statut: 'faite', resultat: 'conforme', date: m0.date } : {}) } : { date: defaultDate, entreeId: p0.entreeId || '', equipementId: p0.equipementId || '', libelle: '', type: p0.type || 'preventive', statut: p0.statut || 'faite', probleme: '', interventions: '', intervenant: (planMaintenance(db).find((x) => x.id === p0.entreeId) || {}).intervenant || '', resultat: p0.statut === 'ouverte' ? 'hors_service' : 'conforme', notes: '', operateurs: moi ? [moi] : [], produits: produitsPrevus(p0.entreeId) }));
  const panne = f.type === 'curative' && f.statut === 'ouverte';
  // 0.91.0-alpha.1 : produits de maintenance utilisés (graisse, huile, joint…) — quel produit, quel lot, sur quel matériel
  // (les produits de maintenance et leur stock relèvent du module Équipements : sans droit d'écriture sur ce module, les lignes déjà saisies restent lisibles, sans ajout)
  const ecrEquip = niveauModule(db, uid, 'equipements') === 'ecriture'; const PM = ecrEquip ? produitsMaint(db) : []; const LP = Array.isArray(f.produits) ? f.produits : []; const setLP = (i, patch) => set('produits', LP.map((l, k) => (k === i ? { ...l, ...patch } : l)));
  // 0.159.0-alpha.1 : produits à ne pas employer sur ce matériel (non alimentaire, revendication d'un vin en cave) rangés à la fin, jamais retirés
  const interditsM = useMemo(() => maintProduitsInterditsIci(db, null, { entreeId: f.entreeId, equipementId: f.equipementId, date: f.date }), [db, f.entreeId, f.equipementId, f.date]);
  const ailleursM = useMemo(() => maintProduitsAilleurs(db, { entreeId: f.entreeId, equipementId: f.equipementId }), [db, f.entreeId, f.equipementId]); // 0.182.0-alpha.1 : lieux d'emploi
  const pmOptions = (cur) => { const O = PM.filter((p) => p.actif !== false || p.id === cur).filter((p) => p.id === cur || !LP.some((l) => l.produitId === p.id)); const ici = (p) => !!f.equipementId && (p.equipementIds || []).includes(f.equipementId); /* 0.163.0-alpha.1 : produits de ce matériel d'abord */ const P1 = O.filter((p) => !interditsM[p.id] && !ailleursM[p.id]); return [...P1.filter(ici), ...P1.filter((p) => !ici(p)), ...O.filter((p) => !interditsM[p.id] && ailleursM[p.id]), ...O.filter((p) => interditsM[p.id])].map((p) => ({ value: p.id, label: interditsM[p.id] ? `${p.nom} — interdit ici (${interditsM[p.id]})` : ailleursM[p.id] ? `${p.nom} — prévu pour ${hygLieuxTexte(ailleursM[p.id])}` : p.nom })); };
  const choisirPM = (i, v) => { const x = v ? maintDernierLot(db, v) : null; setLP(i, { produitId: v, ...(LP[i] && !LP[i].numLot && x ? { numLot: x.numLot, peremption: x.peremption || '' } : {}) }); }; // dernier lot reçu ou utilisé, proposé
  const alertesP = useMemo(() => maintInterventionAlertes(db, f), [db, f]);
  // 0.160.0-alpha.1 : contrôle de remise en service, nettoyage à faire ensuite, compteur
  const ligne = planMaintenance(db).find((x) => x.id === f.entreeId); const materiel = maintMaterielDe(db, f); const nouvelle = !m0 || !!cloturer; const proposee = nouvelle && !panne && maintRemiseProposee(db, f);
  const rem = panne ? null : f.remise !== undefined ? f.remise : proposee ? { statut: 'attendue', points: [], par: '', date: '', observations: '' } : null; const prevuPlan = maintNettoyagePrevu(db, f);
  const net = panne ? null : f.nettoyage !== undefined ? f.nettoyage : proposee && !prevuPlan ? { actionId: maintNettoyageAction(db) } : null; const eqSeul = f.equipementId ? materiel[0] : null; const cpt = equipCompteur(eqSeul); const dernierC = cpt ? maintReleves(db, eqSeul.id, id ? { source: 'intervention', id } : null).pop() : null;
  const choisirLigne = (v) => setF((x) => { const M = v ? maintMaterielDe(db, { entreeId: v }) : []; const e = planMaintenance(db).find((y) => y.id === v); return { ...x, entreeId: v, ...(!m0 && !x.equipementId && M.length === 1 ? { equipementId: M[0].id } : {}), ...(!m0 && e && x.type !== 'curative' ? { type: e.type } : {}), ...(!m0 && e && !x.intervenant ? { intervenant: e.intervenant || '' } : {}), ...(!m0 && !(x.produits || []).length ? { produits: produitsPrevus(v) } : {}) }; });
  const complet = () => { const { remise, nettoyage, compteur, compteurRaz, ...r } = f; return { ...r, ...(rem || f.remise !== undefined ? { remise: rem } : {}), ...(net || f.nettoyage !== undefined ? { nettoyage: net } : {}), ...(cpt || (m0 && hasNum(m0.compteur)) ? { compteur: f.equipementId ? compteur ?? '' : '', compteurRaz: !!compteurRaz } : {}) }; };
  const aEnvoyer = () => { const x = complet(); if (ecrEquip) return x; const { produits, ...reste } = x; return reste; }; // sans droit sur Équipements : les lignes de produits ne sont pas renvoyées (gardées telles quelles)
  const save = () => { const r = act((d) => maintInterventionSave(d, aEnvoyer(), id, uid), panne ? 'Panne signalée : elle reste dans l’onglet À faire jusqu’à sa réparation.' : id ? 'Intervention enregistrée.' : 'Intervention ajoutée.'); if (r && r.ok) onClose(); };
  return (
    <FormSheet title={panne ? 'Signaler une panne' : cloturer ? 'Clore la panne (réparation faite)' : id ? 'Modifier l’intervention' : 'Intervention de maintenance'} onClose={onClose} onSave={save} saveLabel={panne ? 'Signaler' : 'Enregistrer'} extraFooter={<FicheBrouillonBtn coll="maintenance" kind="maintenance" save={(d) => maintInterventionSave(d, aEnvoyer(), id, uid)} editId={id} partiel={{ ...f }} />}>
      <G n={3}><Field label="Date"><DI value={f.date} onChange={(v) => set('date', v)} /></Field>
        <Field label="Matériel (plan)"><SI plain value={f.entreeId} onChange={choisirLigne} options={[{ value: '', label: '— hors plan —' }, ...planMaintenance(db).map((e) => ({ value: e.id, label: e.libelle }))]} aria-label="Matériel du plan" /></Field>
        <Field label="Équipement" champ="equipementId"><SI plain value={f.equipementId} onChange={(v) => set('equipementId', v)} options={[{ value: '', label: '—' }, ...equipementsProposes(db, f.equipementId).map((x) => ({ value: x.id, label: equipLibelle(x) }))]} aria-label="Équipement" /></Field></G>
      {!f.entreeId && !f.equipementId ? <Field label="Matériel (texte)"><TI value={f.libelle} onChange={(v) => set('libelle', v)} placeholder="ex. Extracteur de CO₂" /></Field> : null}
      <G><Field label="Type"><SI plain value={f.type} onChange={(v) => set('type', v)} options={hygOpts(MAINT_TYPES, f.type)} aria-label="Type d’intervention" /></Field>
        {f.type === 'curative' ? <Field label="État"><SI plain value={f.statut} onChange={(v) => set('statut', v)} options={[{ value: 'ouverte', label: 'Panne en cours (à réparer)' }, { value: 'faite', label: 'Réparation faite' }]} aria-label="État de la panne" /></Field> : <div />}</G>
      {f.type === 'curative' ? <Field label="Panne, dysfonctionnement"><TA value={f.probleme} onChange={(v) => set('probleme', v)} rows={2} placeholder="ex. fuite au presse-étoupe" aria-label="Panne" /></Field> : null}
      {!panne ? <><Field label="Interventions réalisées"><TA value={f.interventions} onChange={(v) => set('interventions', v)} rows={2} /></Field>{ligne && ligne.interventions ? <p className="help" data-maint-prevu-texte=""><span>Prévu au plan : </span><span>{ligne.interventions}</span></p> : null}
        <G><Field label="Intervenant"><TI value={f.intervenant} onChange={(v) => set('intervenant', v)} /></Field><Field label="Résultat"><SI plain value={f.resultat} onChange={(v) => set('resultat', v)} options={hygOpts(MAINT_RESULTATS, f.resultat)} aria-label="Résultat" /></Field></G></> : null}
      {!panne && !ecrEquip && LP.length ? <Group label="Produits de maintenance utilisés"><ul className="text-sm" data-maint-produits-lecture="">{LP.map((l, i) => <li key={i}><span translate="no">{(maintProdDef(db, l.produitId) || {}).nom || l.nom || '?'}</span>{hasNum(l.qty) ? <span className="num" translate="no">{` — ${l.qty} ${l.unite || ''}`}</span> : null}{l.numLot ? <span>{' — '}<span>lot</span> <span translate="no">{l.numLot}</span></span> : null}</li>)}</ul></Group> : null}
      {!panne && ecrEquip && (PM.length || LP.length) ? <Group label="Produits de maintenance utilisés" champ="produits" help="Graisse, huile, joint… : le produit, sa quantité et son lot restent dans l’historique du matériel. Un produit au stock suivi est sorti du stock avec l’intervention.">
        <div className="space-y-2" data-maint-produits="">
          {LP.map((l, i) => { const p = maintProdDef(db, l.produitId); return (
            <div key={i} className="flex flex-wrap items-center gap-2" data-maint-produit={i} data-champ={`produits.${i}.qty`}>
              <div className="min-w-[200px] flex-1" data-champ={`produits.${i}.produitId`}><SI value={l.produitId} onChange={(v) => choisirPM(i, v)} placeholder="Produit de maintenance…" options={pmOptions(l.produitId)} aria-label={`Produit de maintenance ${i + 1}`} /></div>
              <label className="flex items-center gap-1 text-sm"><NI style={{ width: 84 }} value={l.qty} unite={(p && p.unite) || l.unite} onChange={(saisi) => setLP(i, { qty: saisi })} placeholder="quantité" aria-label={`Quantité du produit de maintenance ${i + 1}`} /><span translate="no">{(p && p.unite) || l.unite || ''}</span></label>
              <input className="inp" style={{ width: 150 }} value={l.numLot || ''} maxLength={60} onChange={(e) => setLP(i, { numLot: e.target.value })} placeholder="n° de lot" aria-label={`Lot du produit de maintenance ${i + 1}`} translate="no" />
              <label className="flex items-center gap-1 text-xs text-ink2" data-champ={`produits.${i}.peremption`}><span>à utiliser avant le</span><DI value={l.peremption || ''} onChange={(v) => setLP(i, { peremption: v })} style={{ width: 150 }} aria-label={`À utiliser avant le, produit de maintenance ${i + 1}`} /></label>
              {p && p.suiviStock ? <span className="text-xs text-ink2" data-maint-produit-stock={i}>{`en stock : ${fmt(maintStock(db, p.id) + (l.mouvementId && m0 && (m0.produits || []).some((x) => x && x.mouvementId === l.mouvementId) ? num(((m0.produits || []).find((x) => x && x.mouvementId === l.mouvementId) || {}).qty) : 0), 2)} ${p.unite || ''}`}</span> : null}
              {p ? <Chip tone={ON_VAL(p.contactAlimentaire) === 'oui' ? 'ok' : ON_VAL(p.contactAlimentaire) === 'non' ? 'warn' : ''}>{ON_VAL(p.contactAlimentaire) === 'oui' ? 'apte au contact alimentaire' : ON_VAL(p.contactAlimentaire) === 'non' ? 'non apte au contact alimentaire' : 'contact alimentaire : non renseigné'}</Chip> : null}
              <Btn size="sm" kind="danger" onClick={() => set('produits', LP.filter((_, k) => k !== i))} aria-label={`Retirer le produit de maintenance ${i + 1}`}>✕</Btn>
            </div>); })}
          {PM.some((p) => p.actif !== false && !LP.some((l) => l.produitId === p.id)) && LP.length < MAINT_PRODUITS_MAX ? <Btn size="sm" onClick={() => set('produits', [...LP, { produitId: '', qty: '', numLot: '' }])} data-maint-produit-ajouter="">＋ Ajouter un produit</Btn> : null}
        </div>
        {alertesP.length ? <div className="mt-2 space-y-1">{alertesP.map((c, i) => <Notice key={i} tone={c.tone}>{c.msg}</Notice>)}</div> : null}
      </Group> : null}
      {!panne && cpt ? <Group label={`Compteur du matériel (${cpt.unite})`} champ="compteur"><div className="flex flex-wrap items-center gap-3" data-maint-compteur=""><NI style={{ width: 130 }} value={f.compteur ?? ''} onChange={(v) => set('compteur', v)} aria-label="Compteur relevé" /><Check checked={!!f.compteurRaz} onChange={(v) => set('compteurRaz', v)} label="Compteur remis à zéro ou changé" />{dernierC ? <span className="text-xs text-ink2">{`dernier relevé : ${maintCptTxt(dernierC.valeur)} le ${fmtDate(dernierC.date)}`}</span> : null}</div></Group> : null}
      {!panne && materiel.length ? <Group label="Remise en service" help={proposee ? 'Matériel en contact avec le moût ou le vin : contrôle et nettoyage proposés d’office.' : undefined}><div className="space-y-2" data-maint-remise-bloc={rem ? rem.statut : 'non'}>
        <span data-maint-remise-coche=""><Check checked={!!rem} onChange={(v) => set('remise', v ? { statut: 'attendue', points: [], par: '', date: '', observations: '' } : null)} label="Contrôle de remise en service" /></span>
        {rem ? <div className="rounded-md border border-line p-3"><MaintRemiseChamps r={rem} onChange={(v) => set('remise', v)} moiNom={moi ? operateurNom(db, moi) : ''} date={f.date} /></div> : null}
        <div className="flex flex-wrap items-center gap-2" data-maint-nettoyage={net ? net.actionId : 'non'} data-champ="nettoyage"><Check checked={!!net} onChange={(v) => set('nettoyage', v ? { actionId: maintNettoyageAction(db) } : null)} label="Nettoyage à faire ensuite" />{net ? <span style={{ width: 200 }}><SI plain value={net.actionId} onChange={(v) => set('nettoyage', { actionId: v })} options={opts(db, 'actionsHygiene')} aria-label="Nettoyage à faire ensuite" /></span> : null}</div>
        {prevuPlan ? <p className="help">Votre plan de nettoyage demande déjà un nettoyage après une intervention sur ce matériel.</p> : net ? <p className="help">La tâche apparaît dans Hygiène › À faire jusqu’à l’entrée au journal.</p> : null}
      </div></Group> : null}
      <OperateursPicker value={f.operateurs} onChange={(v) => set('operateurs', v)} label={panne ? 'Signalée par' : 'Opérateur(s)'} />
      <Field label="Notes"><TA value={f.notes} onChange={(v) => set('notes', v)} rows={2} /></Field>
      {id ? <DocsPanel cible={{ type: 'maintenance', id }} kind="op" locked={isLocked(db, f.date)} /> : null}
      {m0 ? <EcrSuivi kind="maintenance" id={m0.id} date={m0.date} /> : null}{/* 0.199.0-alpha.1 : correction gardée, motif */}
    </FormSheet>
  );
}

/* ---------- impression des plans (classeur qualité) : tableau, logigramme vertical ou frise (0.31.0-alpha.1), au choix ---------- */
// moments du plan de nettoyage dans l'ordre de l'année de vinification (frise)
const moisCourt = (iso) => { try { return new Date(`${iso.slice(0, 7)}-15T12:00:00Z`).toLocaleDateString(LANGUE, { month: 'short', year: 'numeric', timeZone: 'UTC' }); } catch (e) { return iso.slice(0, 7); } };
function PlanImpression({ quoi, onClose }) {
  const { db, act, uid } = useApp(); const maint = quoi === 'maintenance';
  const th = { textAlign: 'left', fontSize: 11 }; const td = { fontSize: 11, verticalAlign: 'top' };
  const titre = maint ? 'Plan de maintenance du matériel' : 'Plan de nettoyage et de désinfection';
  const ctl = (e) => (e.controle && e.controle !== 'aucun' ? `${hygLib(HYG_CONTROLES, e.controle)}${e.attendu ? ` (${e.attendu})` : ''}` : '');
  const enr = (e) => (e.enregistrer === false ? '' : e.enregistrement || 'Journal d’hygiène');
  const [reglerCouleurs, setReglerCouleurs] = useState(false); const cc = maint ? planMaintCouleur(db) : planImpressionReglage(db).couleur; const cpL = (e) => (maint ? planMaintTeintes(db, e, cc) : cpPlanTeintes(db, hygLigneProduits(e), cc)); /* 0.168.0-alpha.1 : couleur des produits ; 0.202.0-alpha.1 : fond et bandeau, chacun selon son critère */ const M = planMaintenance(db).filter((e) => e.actif !== false); const N = planNettoyage(db).filter((e) => e.actif !== false);
  const parZone = (rendu) => HYG_ZONES.map(([z, zl]) => { const L = N.filter((e) => (e.zone || 'autre') === z); return L.length ? <div key={z} style={{ marginBottom: 12 }}><h3 style={{ fontSize: 14, margin: '10px 0 4px' }}>{zl}</h3>{rendu(L)}</div> : null; });
  const tableau = () => (maint ? <table><thead><tr>{['Matériel', 'Mise en service', 'Type', 'Fréquence', 'Interventions', 'Intervenant', 'Enregistrement', 'Dernière', 'Prochaine'].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
    <tbody>{M.map((e) => { const st = maintEtat(db, e); return <tr key={e.id}>{[e.libelle, e.annee || '—', hygLib(MAINT_TYPES, e.type), <MaintFreqs e={e} sep=", " />, <>{e.interventions}{(e.produits || []).length ? <><br /><span className="muted" translate="no">{e.produits.map((p) => (maintProdDef(db, p.produitId) || {}).nom || '?').join(', ')}</span></> : null}</>, e.intervenant, e.enregistrement || '—', st.derniere ? fmtDate(st.derniere) : '—', st.echeance ? fmtDate(st.echeance) : '—'].map((v, i) => <td key={i} style={{ ...td, ...cpStyle(cpL(e)) }}>{v}{i === 0 ? <CpBandeau C={cpL(e)} /> : null}</td>)}</tr>; })}</tbody></table>
    : parZone((L) => <table><thead><tr>{['Équipement ou local', 'Objectif', 'Fréquence', 'Produit(s)', 'Actions / consignes', 'Temps de contact', 'Contrôle', 'Enregistrement', 'Responsable'].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
      <tbody>{L.map((e) => <tr key={e.id}>{[e.libelle, lbl(db, 'actionsHygiene', e.actionId), <QuandPlan e={e} />, <ProduitsPlan e={e} />, e.mode, e.contact || '—', ctl(e) || '—', enr(e) || '—', e.responsable || '—'].map((v, i) => <td key={i} style={td}>{v}</td>)}</tr>)}</tbody></table>));
  const logigramme = () => (maint ? <Logigramme colonnes={M.map((e) => { const st = maintEtat(db, e); return { titre: e.libelle, boites: [
      { haut: 'Type et fréquence', titre: hygLib(MAINT_TYPES, e.type), style: cpStyle(cpL(e)), lignes: [cpL(e).bandeau.length ? <CpBandeau C={cpL(e)} /> : '', ...maintFrequencesTextes(db, e).map((x) => <span>{x}</span>)] },
      { haut: 'Interventions', lignes: [e.interventions || '—'] }, { haut: 'Intervenant', lignes: [e.intervenant || '—'] },
      { haut: 'Enregistrement', lignes: [e.enregistrement || (st.derniere || st.echeance ? '' : '—'), st.derniere ? <><span>dernière :</span> <span translate="no">{fmtDate(st.derniere)}</span></> : '', st.echeance ? <><span>prochaine :</span> <span translate="no">{fmtDate(st.echeance)}</span></> : ''] }] }; })} />
    : parZone((L) => <Logigramme colonnes={L.map((e) => ({ titre: e.libelle, boites: [
      { haut: 'Quand', lignes: [<QuandPlan e={e} />] }, { haut: 'Action', titre: lbl(db, 'actionsHygiene', e.actionId), style: cpStyle(cpL(e)), lignes: [<ProduitsPlan e={e} />, cpL(e).bandeau.length ? <CpBandeau C={cpL(e)} /> : '', e.contact ? <><span>temps de contact :</span> {e.contact}</> : ''] },
      ...(e.mode ? [{ haut: 'Consignes', lignes: [e.mode] }] : []), { haut: 'Contrôle', lignes: [ctl(e) || '—'] }, { haut: 'Enregistrement', lignes: [enr(e) || '—', e.responsable ? <><span>responsable :</span> {e.responsable}</> : ''] }] }))} />));
  const frise = () => {
    if (!maint) {
      const cols = hygFreqGroupes(db).map((g) => { const L = N.filter((e) => hygFrequences(e).some(g.test)); return { haut: g.cle === 'moment' ? 'Autres moments' : g.titre, sous: '', boites: L.map((e) => ({ titre: e.libelle, style: cpStyle(cpL(e)), lignes: [cpL(e).bandeau.length ? <CpBandeau C={cpL(e)} /> : '', lbl(db, 'actionsHygiene', e.actionId), hygFrequences(e).filter(g.test).map((f) => hygFreqLibelle(f, db)).filter((t) => t !== g.titre).join(' ; ')] })) }; }).filter((c) => c.boites.length); // 0.77.0-alpha.1 : une colonne par fréquence ; 0.78.0-alpha.1 : une par règle de l'exploitation
      return <Frise colonnes={cols} parLigne={6} />;
    }
    const auj = todayISO(); const mois = []; for (let k = 0; k < 12; k += 1) { const d = new Date(`${auj.slice(0, 7)}-15T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + k); mois.push(d.toISOString().slice(0, 7)); }
    const E = M.map((e) => ({ e, st: maintEtat(db, e) })); const bx = (x) => ({ titre: x.e.libelle, style: cpStyle(cpL(x.e)), lignes: [cpL(x.e).bandeau.length ? <CpBandeau C={cpL(x.e)} /> : '', hygLib(MAINT_TYPES, x.e.type), x.st.echeance ? <span translate="no">{fmtDate(x.st.echeance)}</span> : ''] });
    const retard = E.filter((x) => x.st.etat === 'retard' || (x.st.echeance && x.st.echeance < auj)); const sans = E.filter((x) => x.st.etat !== 'retard').filter((x) => !x.st.echeance || x.st.echeance.slice(0, 7) > mois[11]);
    const cols = [...(retard.length ? [{ haut: 'En retard', sous: '', boites: retard.map(bx) }] : []), ...mois.map((m) => ({ haut: <span translate="no">{moisCourt(m)}</span>, sous: '', boites: E.filter((x) => x.st.echeance && x.st.echeance >= auj && x.st.echeance.slice(0, 7) === m).map(bx) })),
      ...(sans.length ? [{ haut: 'Plus tard ou sans échéance', sous: '', boites: sans.map(bx) }] : [])];
    return <Frise colonnes={cols} parLigne={7} />;
  };
  if (!maint) return <PlanNettoyageImpression onClose={onClose} logigramme={logigramme} frise={frise} />;
  const peutCouleurs = impPeutEnregistrer(db, uid, 'maintenance');
  return (<>
    <ImpressionVisuelle cle={maint ? 'plan-maintenance' : 'plan-nettoyage'} paysage={maint ? ['tableau'] : undefined} plan={maint ? 'maintenance' : 'nettoyage'} formeDefaut="tableau" titre={titre} sous={`Mis en place le ${fmtDate(planDepuis(db))}`} nomFichier={maint ? 'plan-de-maintenance' : 'plan-de-nettoyage'} onClose={onClose} attrs={{ 'data-plan-impression': '' }} aide="À imprimer pour le classeur qualité"
      reglages={peutCouleurs || cc.param ? <div className="mb-3 flex flex-wrap items-center gap-2">{peutCouleurs ? <Btn size="sm" onClick={() => setReglerCouleurs(true)} data-pm-couleurs-ouvrir="">🎨 Couleurs…</Btn> : null}<span className="help" data-pm-couleurs={cc.param}><CpResume dom="maintenance" c={cc} params={planMaintCouleurParams()} /></span></div> : null}
      rendu={(forme) => <><CpLegende L={planMaintLegendes(db, M.map(cpL), cc)} c={cc} />{forme === 'logigramme' ? logigramme() : forme === 'frise' ? frise() : tableau()}</>}
      note={maint ? 'Préventive : planifiée pour éviter les pannes ; réglementaire : imposée par la réglementation (registre de sécurité) ; curative : en cas de panne.' : 'Porter les protections indiquées sur la FDS de chaque produit ; ne jamais mélanger de produits purs ; rincer systématiquement après le temps de contact.'} />
    {reglerCouleurs ? <Sheet title="Couleurs du plan de maintenance" sub="Communes à toute l’équipe" onClose={() => setReglerCouleurs(false)} footer={<Btn kind="primary" onClick={() => setReglerCouleurs(false)}>Fermer</Btn>}>
      <CpReglage dom="maintenance" params={planMaintCouleurParams()} c={cc} set={(v) => act((d) => planMaintCouleurSet(d, v, uid))} produits={planMaintProduits(db)} /></Sheet> : null}
  </>);
}

/* ---------- 0.69.0-alpha.1 : impression du plan de nettoyage selon le modèle réglable (16cb) ---------- */
const PLAN_IMP_FORMES_VIS = () => PLAN_IMP_FORMES.map(([id, label]) => ({ id, label }));
function PlanImpEntete({ m }) {
  const e = m.entete || {}; const champs = [['Code', e.code], ['Version', e.version], ['Date d’application', e.application ? fmtDate(e.application) : ''], ['Rédigé par', e.redacteur], ['Approuvé par', e.approbateur]].filter(([, v]) => v);
  if (!champs.length) return null;
  return <table className="planimp-entete" data-plan-imp-entete="" style={{ marginBottom: 10 }}><tbody><tr>{champs.map(([l, v]) => <td key={l} style={{ fontSize: 10 }}><span className="muted">{l}</span><br /><b translate="no">{v}</b></td>)}</tr></tbody></table>;
}
function PlanImpHistorique({ m }) {
  if (!(m.historique || []).length) return null;
  return <div style={{ marginTop: 12 }} data-plan-imp-historique=""><h3 style={{ fontSize: 12, margin: '8px 0 4px' }}>Historique des versions</h3><table><thead><tr>{['Version', 'Date', 'Objet de la modification'].map((h) => <th key={h} style={{ textAlign: 'left', fontSize: 10 }}>{h}</th>)}</tr></thead>
    <tbody>{m.historique.map((h, i) => <tr key={i}><td style={{ fontSize: 10 }} translate="no">{h.version}</td><td style={{ fontSize: 10 }}>{h.date ? fmtDate(h.date) : ''}</td><td style={{ fontSize: 10 }}>{h.objet}</td></tr>)}</tbody></table></div>;
}
/* ---------- fiches de nettoyage (PND, 0.77.0-alpha.1) : mise en forme des PND de l'exploitation, couleurs de la charte choisie ---------- */
const pndHex = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '')); const v = m ? parseInt(m[1], 16) : 0x8C6E2F; return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
const pndMele = (h, k) => { const [r, g, b] = pndHex(h); const f = (x) => Math.round(x * k + 255 * (1 - k)); return `rgb(${f(r)}, ${f(g)}, ${f(b)})`; };
function pndCouleurs(db) { const c = (charteDef(db.settings && db.settings.charte).apercu || {}).accent || '#8C6E2F'; return { '--pnd': c, '--pnd-doux': pndMele(c, 0.07), '--pnd-ligne': pndMele(c, 0.35) }; }
// texte d'une action : « • Action : texte » quand la fiche en a plusieurs ; lignes du texte gardées
// 0.184.0-alpha.1 : fréquences réunies par « ; » → chacune dans son propre texte (la suite entière n'était pas traduite)
const TexteJoint = ({ t }) => (<>{String(t || '').split(' ; ').map((x, i) => <React.Fragment key={i}>{i ? ' ; ' : ''}<span>{x}</span></React.Fragment>)}</>);
const PndLignes = ({ L, k, nommer, donnee }) => {
  const A = L.filter((a) => String(a[k] || '').trim()); if (!A.length) return <div className="pnd-vide">—</div>;
  return <>{A.map((a, i) => <div key={i} className="pnd-puce">{nommer ? <><b>{`• ${a.action}`}</b><span> : </span></> : null}{String(a[k]).split(/\n+/).map((t, j) => <span key={j} {...(donnee ? { translate: 'no' } : {})}>{j ? <br /> : null}{k === 'frequence' ? <TexteJoint t={t} /> : t}</span>)}</div>)}</>;
};
function PlanImpPnd({ db, lignes, m }) {
  const P = useMemo(() => planImpFiches(db, lignes, m), [db, lignes, m]);
  const c = m.couleur; const cpF = (f) => cpPlanTeintes(db, f.actions.flatMap((a) => a.refs), c); // 0.168.0-alpha.1
  if (!P.sections.length && !P.intro) return <p className="muted">Aucune ligne active dans le plan.</p>;
  return (
    <div className="pnd" style={pndCouleurs(db)} data-plan-imp-pnd="">
      {P.intro ? <section className="pnd-section" data-pnd-intro=""><div className="pnd-bandeau">{`1. ${P.intro.titre}`}</div>
        <table className="pnd-intro"><tbody>{P.intro.lignes.map((l, i) => <tr key={i}><th translate="no">{l.intitule}</th><td translate="no">{String(l.texte).split(/\n+/).map((t, j) => <span key={j}>{j ? <br /> : null}{t}</span>)}</td></tr>)}</tbody></table></section> : null}
      {P.sections.map((sct) => <section key={sct.cle} className="pnd-section" data-pnd-section={sct.cle}><div className="pnd-bandeau">{`${sct.numero}. `}<span {...((m.sections || {})[sct.cle] ? { translate: 'no' } : {})}>{sct.titre}</span></div>
        {sct.fiches.map((f) => { const plus = f.actions.length > 1; return (
          <table key={f.cle} className="pnd-fiche" data-pnd-fiche={f.cle}><tbody>
            <tr><td colSpan={2} className="pnd-fiche-t"><span className="pnd-fiche-nom" translate="no">{f.titre}</span>
              <span className="pnd-fiche-obj"><span>Objectif : </span><span>{f.objectifs.join(' / ') || '—'}</span>{f.responsables.length ? <><span> | Resp. : </span><span translate="no">{f.responsables.join(' / ')}</span></> : null}</span></td></tr>
            <tr><td className="pnd-cel" data-pnd-frequence=""><div className="pnd-lbl">Fréquence :</div><PndLignes L={f.actions} k="frequence" nommer={plus} /></td>
              <td className="pnd-cel pnd-prod" data-pnd-produits="" style={cpStyle(cpF(f))}><div className="pnd-lbl">Produit(s) & Concentration :</div><PndLignes L={f.actions} k="produits" nommer={plus} donnee /><CpBandeau C={cpF(f)} /></td></tr>
            {f.actions.some((a) => a.mode) || f.encadres.length ? <tr><td colSpan={2} className="pnd-cel" data-pnd-mode=""><div className="pnd-lbl">Mode opératoire & Consignes :</div>{f.actions.some((a) => a.mode) ? <PndLignes L={f.actions} k="mode" nommer={plus} donnee /> : null}
              {f.encadres.map((x, i) => <div key={i} className={cx('pnd-encadre', x.type === 'bio' ? 'pnd-encadre-bio' : 'pnd-encadre-alerte')} data-pnd-encadre={x.type}><b translate="no">{`${x.titre} : `}</b><span translate="no">{x.texte}</span></div>)}</td></tr> : null}
            <tr><td colSpan={2} className="pnd-pied" data-pnd-controle=""><b className="pnd-pied-l">Contrôle & Enregistrement : </b><span>{f.controles.join(' + ') || '—'}</span>{f.enregistrements.length ? <><span> | Enregistrement : </span><span>{f.enregistrements.join(', ')}</span></> : null}</td></tr>
          </tbody></table>); })}
      </section>)}
    </div>
  );
}
function PlanNettoyageImpression({ onClose, logigramme, frise }) {
  const { db } = useApp(); const m = planImpressionReglage(db); const [modele, setModele] = useState(false);
  const N = planNettoyage(db).filter((e) => e.actif !== false); const td = { fontSize: 10, verticalAlign: 'top' }; const th = { textAlign: 'left', fontSize: 10 };
  // 0.168.0-alpha.1 : couleur des produits d'une ligne — fond de la ligne, ou bandeau sous les produits (sous le nom si la colonne n'est pas imprimée)
  const c = m.couleur; const cpL = (e) => cpPlanTeintes(db, hygLigneProduits(e), c); const bande = (C, x) => <>{x || '—'}<CpBandeau C={C} /></>;
  const legende = cpLegendes(db, 'hygiene', N.map(cpL), c);
  const titreG = (g) => (g.titre ? <h3 style={{ fontSize: 13, margin: '10px 0 4px' }}>{g.titre}</h3> : null);
  const tableau = () => planImpGroupes(db, N, m.groupe).map((g) => <div key={g.cle} className="planimp-groupe" data-plan-imp-groupe={g.cle}>{titreG(g)}<table><thead><tr>{m.rubriques.map((r) => <th key={r} style={th}>{planImpRubriqueLabel(r)}</th>)}</tr></thead>
    <tbody>{g.lignes.map((e) => { const v = planImpLigne(db, e); const C = cpL(e); const k = m.rubriques.includes('produits') ? 'produits' : m.rubriques[0]; return <tr key={e.id}>{m.rubriques.map((r) => <td key={r} style={{ ...td, ...cpStyle(C) }}>{r === k ? bande(C, v[r]) : v[r] || '—'}</td>)}</tr>; })}</tbody></table></div>);
  const fiches = () => planImpGroupes(db, N, m.groupe).map((g) => <div key={g.cle} className="planimp-groupe" data-plan-imp-groupe={g.cle}>{titreG(g)}<div className="planimp-fiches">{g.lignes.map((e) => { const v = planImpLigne(db, e); const C = cpL(e); return (
    <div key={e.id} className="planimp-fiche" style={cpStyle(C)} data-plan-imp-fiche={e.id}><div className="planimp-fiche-t"><b>{v.libelle}</b>{v.action ? <span> — {v.action}</span> : null}</div><CpBandeau C={C} />
      {m.rubriques.filter((r) => r !== 'libelle' && r !== 'action' && v[r]).map((r) => <div key={r} className="planimp-fiche-l"><span className="muted">{planImpRubriqueLabel(r)} : </span>{v[r]}</div>)}</div>); })}</div></div>);
  const declencheurs = () => planImpDeclencheurs(db, N).map((g, i, G) => <div key={g.cle} className="planimp-groupe" data-plan-imp-declencheur={g.cle}>{!i || G[i - 1].typo !== g.typo ? <h2 style={{ fontSize: 15, marginTop: i ? 14 : 4 }} data-plan-imp-typo={g.typo}>{g.typoTitre}</h2> : null}<h3 style={{ fontSize: 13, margin: '10px 0 4px' }}>⏱ {g.titre}</h3><table><thead><tr>{['Équipement ou local', 'Objectif', 'Produit(s)', 'Temps de contact', 'Contrôle', 'Responsable'].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
    <tbody>{g.lignes.map((e) => { const v = planImpLigne(db, e); const C = cpL(e); return <tr key={e.id}>{[v.libelle, v.action, v.produits, v.contact, v.controle, v.responsable].map((x, i) => <td key={i} style={{ ...td, ...cpStyle(C) }}>{i === 2 ? bande(C, x) : x || '—'}</td>)}</tr>; })}</tbody></table></div>);
  const etapes = () => { const L = planImpEtapes(db, N); return <table data-plan-imp-etapes=""><thead><tr>{['Étape', 'Équipement ou local', 'Fréquence', 'Produit', 'Concentration', 'Eau (température)', 'Temps de contact', 'Contrôle', 'Responsable'].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
    <tbody>{L.map((x, i) => { const C = cpPlanTeintes(db, [x.ref], c); return <tr key={i}>{[x.etape, x.cible, x.frequence ? <TexteJoint t={x.frequence} /> : '', x.produit, x.concentration, x.temperature, x.contact, x.controle, x.responsable].map((v, j) => <td key={j} style={{ ...td, ...cpStyle(C) }}>{j === 3 ? bande(C, v) : v || '—'}</td>)}</tr>; })}</tbody></table>; };
  const rendu = (forme) => <><CpLegende L={legende} c={c} />{forme === 'pnd' ? <PlanImpPnd db={db} lignes={N} m={m} /> : forme === 'logigramme' ? logigramme() : forme === 'frise' ? frise() : forme === 'fiches' ? fiches() : forme === 'declencheurs' ? declencheurs() : forme === 'etapes' ? etapes() : tableau()}<PlanImpHistorique m={m} /></>;
  return (<>
    <ImpressionVisuelle cle="plan-nettoyage" plan="nettoyage" formes={PLAN_IMP_FORMES_VIS()} formeDefaut={m.forme} titre="Plan de nettoyage et de désinfection" sous={`Mis en place le ${fmtDate(planDepuis(db))}`} nomFichier="plan-de-nettoyage" onClose={onClose} attrs={{ 'data-plan-impression': '' }} aide="À imprimer pour le classeur qualité"
      sansLogo={!m.logo} paysage={['tableau', 'etapes', 'declencheurs', 'pnd']} entete={<PlanImpEntete m={m} />} rendu={rendu}
      reglages={<div className="mb-3 flex flex-wrap items-center gap-2"><Btn size="sm" onClick={() => setModele(true)} data-plan-imp-modele="">⚙ Modèle d’impression…</Btn><span className="help">{`${m.rubriques.length} rubrique(s) · ${hygLib(PLAN_IMP_GROUPES, m.groupe)}`}</span></div>}
      note="Porter les protections indiquées sur la FDS de chaque produit ; ne jamais mélanger de produits purs ; rincer systématiquement après le temps de contact." />
    {modele ? <PlanImpressionModeleSheet onClose={() => setModele(false)} /> : null}
  </>);
}

/* ---------- contrôles à la saisie d'une opération et suite proposée après l'enregistrement ---------- */
function HygControlesNotices({ spec, editId, pv }) {
  const { db, openHyg } = useApp(); const L = useMemo(() => { try { return hygControlesSaisie(db, spec, editId, null, pv && pv.ok && pv.R ? { R: pv.R, opId: pv.op.id } : null); } catch (e) { return []; } }, [db, spec, editId, pv]);
  if (!L.length) return null;
  return <div className="space-y-1" data-hyg-saisie="">{L.map((x, i) => <Notice key={i} tone={x.tone}><span>{x.msg} </span>{x.faire ? <button type="button" className="linkish" onClick={() => openHyg(hygPresetTache(db, x.faire))}>Enregistrer maintenant</button> : null}</Notice>)}</div>;
}
// après une opération : les nouvelles tâches d'hygiène qu'elle crée (cuve vide → rinçage…) sont proposées tout de suite
function SuiteHygiene() {
  const { db, openHyg } = useApp(); const T = usePlanTaches(); const prec = useRef(null); const [L, setL] = useState([]); const [vu, setVu] = useState({});
  useEffect(() => {
    const cles = new Set(T.map((x) => x.cle)); const p = prec.current; prec.current = { cles, ops: db.ops };
    if (!p || p.ops === db.ops) return; // premier calcul, ou rien de changé dans les opérations
    const nouv = T.filter((x) => !p.cles.has(x.cle) && x.origine === 'nettoyage' && x.etat !== 'nonconforme' && x.opId && !vu[x.cle]);
    if (nouv.length) setL((l) => [...l.filter((y) => !nouv.some((z) => z.cle === y.cle)), ...nouv].slice(-5));
  }, [T]);
  const reste = L.filter((x) => T.some((y) => y.cle === x.cle)); if (!reste.length) return null;
  const fermer = () => { setVu((v) => ({ ...v, ...Object.fromEntries(reste.map((x) => [x.cle, true])) })); setL([]); };
  return (
    <div className="suite-hygiene card p-3" role="status" data-suite-hygiene="">
      <div className="mb-1 flex items-center gap-2"><b>🧽 À faire ensuite</b><button type="button" className="linkish ml-auto" onClick={fermer}>Plus tard</button></div>
      {reste.map((x) => <div key={x.cle} className="flex flex-wrap items-center gap-2 text-sm"><span className="min-w-0 flex-1">{x.msg}</span><Btn size="sm" kind="primary" onClick={() => { openHyg(hygPresetTache(db, x)); setL((l) => l.filter((y) => y.cle !== x.cle)); }}>Enregistrer</Btn></div>)}
    </div>
  );
}
