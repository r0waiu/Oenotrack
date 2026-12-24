/* ============ ENREGISTREUR DE STABILITÉ — interface (0.84.0-alpha.1) ============
   Moteur : 16ze-stabilite.js. useStabilite (App) : relevé toutes les 30 s sur cet appareil (mémoire, écran, synchronisation), erreurs non
   rattrapées, fin normale de la page ; au démarrage, une session non fermée normalement = fermeture inattendue → StabiliteBandeau sous
   l'en-tête (« Voir le relevé », « Ne plus afficher ») ; Paramètres › Affichage & application : StabiliteCard (arrêter, relevé de la
   session, fermetures inattendues, effacer). Rien ne quitte l'appareil sans geste (copier, enregistrer). */
function stabMemoire() {
  try { const m = window.performance && window.performance.memory; if (!m || !m.usedJSHeapSize) return {}; return { heap: m.usedJSHeapSize / 1e6, tot: m.totalJSHeapSize / 1e6, lim: m.jsHeapSizeLimit / 1e6 }; } catch (e) { return {}; }
}
function stabBaseKo() { try { const t = typeof coffreLire === 'function' ? coffreLire(STORAGE_KEY) : window.localStorage.getItem(STORAGE_KEY); return t ? t.length / 1024 : null; } catch (e) { return null; } }
function useStabilite({ db, nav, cloud }) {
  const ref = useRef({}); ref.current = { db, nav, cloud };
  const [incidents, setIncidents] = useState(() => []);
  useEffect(() => {
    if (!stabActif()) return undefined;
    const d0 = stabDemarrer(stabLire(), { version: APP_VERSION, ua: (navigator && navigator.userAgent) || '' }); stabEcrire(d0.o);
    setIncidents(stabIncidentsNonVus(d0.o));
    const releve = () => {
      if (!stabActif()) return;
      const { db: D, nav: N, cloud: C } = ref.current;
      let n = null; try { n = document.getElementsByTagName('*').length; } catch (e) { /* ignoré */ }
      const r = { t: new Date().toISOString(), ...stabMemoire(), noeuds: n, onglet: (N && N.tab) || '', sous: (N && N.sub) || '', synchro: C && C.lie ? (C.etat && C.etat.suspendu ? 'pause' : C.statut || 'ok') : '',
        synchros: STAB_SYNCHRO.n, syncMs: STAB_SYNCHRO.derniereMs, syncEnCours: STAB_SYNCHRO.enCours > 0, visible: document.visibilityState !== 'hidden', ops: ((D && D.ops) || []).length, docs: ((D && D.docs) || []).length, baseKo: stabBaseKo() };
      stabEcrire(stabReleve(stabLire(), r));
    };
    const err = (e) => { try { const m = e && (e.message || (e.error && e.error.message)); stabEcrire(stabErreur(stabLire(), `${m || 'erreur'}${e && e.filename ? ` (${String(e.filename).split('/').pop()}:${e.lineno || ''})` : ''}`)); } catch (x) { /* ignoré */ } };
    const rej = (e) => { try { const r = e && e.reason; stabEcrire(stabErreur(stabLire(), `Promesse rejetée : ${(r && (r.message || r.msg)) || String(r || '')}`)); } catch (x) { /* ignoré */ } };
    const fin = () => { releve(); stabEcrire(stabFin(stabLire())); };
    const retour = (e) => { if (e && e.persisted) stabEcrire(stabReprendre(stabLire())); };
    const vis = () => releve(); // 0.168.0-alpha.2 : relevé en partant (application cachée) et en revenant (de nouveau visible)
    const iv = setInterval(releve, (window.__oenotrackTests && window.__stabiliteMs) || STAB_INTERVALLE_MS); releve();
    window.addEventListener('error', err); window.addEventListener('unhandledrejection', rej); window.addEventListener('pagehide', fin); window.addEventListener('pageshow', retour); document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(iv); window.removeEventListener('error', err); window.removeEventListener('unhandledrejection', rej); window.removeEventListener('pagehide', fin); window.removeEventListener('pageshow', retour); document.removeEventListener('visibilitychange', vis); };
  }, []);
  const vus = () => { stabEcrire(stabIncidentsVus(stabLire())); setIncidents([]); };
  return { incidents, vus };
}
// résumé de la mémoire en clair
function StabTendanceTexte({ releves }) {
  const T = stabTendance(releves); if (!T) return <span className="help">Aucun relevé de mémoire (navigateur sans mesure de la mémoire, ou session trop courte).</span>;
  return (<span className={cx('text-sm', (T.hausse || T.proche) && 'text-bad')} data-stab-tendance={T.hausse || T.proche ? 'hausse' : 'stable'}>
    <span>{`Mémoire : ${fmt(T.debut)} → ${fmt(T.fin)} Mo, au plus ${fmt(T.max)} Mo, en ${T.duree} min.`}</span>{' '}{T.lim ? <><span>{`Limite du navigateur : ${fmt(T.lim)} Mo.`}</span>{' '}</> : null}
    {T.proche ? <span>Mémoire proche de la limite du navigateur : c’est la cause probable de la fermeture.</span> : T.hausse ? <span>La mémoire augmente sans redescendre.</span> : <span>Mémoire stable.</span>}
  </span>);
}
function StabiliteReleveSheet({ titre, session, releves, erreurs, onClose }) {
  const { toast } = useApp(); const texte = useMemo(() => stabRapportTexte(session, releves, erreurs), [session, releves, erreurs]);
  const copier = async () => { try { await navigator.clipboard.writeText(texte); toast('Relevé copié : collez-le dans votre message.'); } catch (e) { toast('Copie impossible : sélectionnez le texte puis copiez-le.', 'bad'); } };
  const enregistrer = () => saveFile(`oenotrack-stabilite-${todayISO()}.txt`, new Blob([texte], { type: 'text/plain' }), 'text/plain');
  return (
    <Sheet wide title={titre} sub="Mémoire, écran ouvert et synchronisation, notés toutes les 30 secondes sur cet appareil. Aucune donnée de l’exploitation." onClose={onClose}
      footer={<><Btn onClick={enregistrer} data-stab-enregistrer="">⬇ Enregistrer (texte)</Btn><Btn kind="primary" onClick={copier} data-stab-copier="">⧉ Copier le relevé</Btn></>}>
      <div className="space-y-3" data-stab-releve="">
        <StabTendanceTexte releves={releves} />
        <p className="help">{`${(releves || []).length} relevé(s), ${(erreurs || []).length} erreur(s).`}</p>
        <textarea className="inp num" readOnly rows={14} value={texte} translate="no" aria-label="Relevé de stabilité" style={{ width: '100%', fontSize: 12, whiteSpace: 'pre' }} data-stab-texte="" />
      </div>
    </Sheet>
  );
}
// bandeau au démarrage après une fermeture inattendue
function StabiliteBandeau({ incidents, onVus }) {
  const [voir, setVoir] = useState(null); if (!incidents || !incidents.length) return null;
  const x = incidents[incidents.length - 1]; const der = (x.releves || [])[x.releves.length - 1];
  return (<div className="wrap pb-3 no-print" data-stab-bandeau="">
    <Notice tone="warn" title="Œnotrack s’est fermé de façon inattendue">
      <span className="block">{`Dernier relevé le ${stabJour((der && der.t) || x.session.debut)}.`} <span>Le relevé de cette session est gardé sur cet appareil : transmettez-le pour trouver la cause.</span></span>
      <span className="mt-1 block"><StabTendanceTexte releves={x.releves} /></span>
      <span className="mt-2 flex flex-wrap gap-2"><Btn kind="primary" size="sm" onClick={() => setVoir(x)} data-stab-voir="">Voir le relevé</Btn><Btn size="sm" onClick={onVus} data-stab-vu="">Ne plus afficher</Btn></span>
    </Notice>
    {voir ? <StabiliteReleveSheet titre="Relevé de la session fermée de façon inattendue" session={voir.session} releves={voir.releves} erreurs={voir.erreurs} onClose={() => setVoir(null)} /> : null}
  </div>);
}
// Paramètres › Affichage & application
function StabiliteCard() {
  const { confirm } = useApp(); const [actif, setActif] = useState(stabActif); const [o, setO] = useState(stabLire); const [voir, setVoir] = useState(null);
  useEffect(() => { const t = setInterval(() => setO(stabLire()), 15000); return () => clearInterval(t); }, []);
  const changer = (on) => { stabActifSet(on); setActif(on); };
  const effacer = async () => { if (await confirm({ title: 'Effacer les relevés de stabilité ?', body: 'Relevés de cette session et fermetures inattendues gardées sur cet appareil.', ok: 'Effacer', danger: true })) { const n = stabEffacer(stabLire()); stabEcrire(n); setO(n); } };
  return (
    <div className="card space-y-3 p-4" data-stab-card="">
      <div className="flex flex-wrap gap-2">{[[true, 'Activé'], [false, 'Arrêté']].map(([k, l]) => <Btn key={l} kind={actif === k ? 'primary' : undefined} aria-pressed={actif === k} onClick={() => changer(k)} data-stab-actif={k ? 'oui' : 'non'}>{l}</Btn>)}</div>
      <p className="help"><span>Réglage de cet appareil. Toutes les 30 secondes, Œnotrack note la mémoire utilisée, l’écran ouvert et l’état de la synchronisation. Après une fermeture inattendue, le relevé est montré au redémarrage ; quitter l’application ou la balayer n’en est pas une. Jamais de données de l’exploitation ; rien ne quitte l’appareil sans votre geste.</span>{actif ? null : <> <span>Arrêté : relance de l’application nécessaire pour reprendre.</span></>}</p>
      {o.session ? <div className="text-sm"><span>{`Session ouverte le ${stabJour(o.session.debut)} · ${o.releves.length} relevé(s).`}</span> <StabTendanceTexte releves={o.releves} /></div> : null}
      <div className="flex flex-wrap gap-2">
        <Btn size="sm" disabled={!o.releves.length} onClick={() => setVoir({ titre: 'Relevé de la session en cours', session: o.session, releves: o.releves, erreurs: o.erreurs })} data-stab-session="">Voir le relevé de cette session</Btn>
        {o.incidents.map((x, i) => <Btn key={i} size="sm" onClick={() => setVoir({ titre: x.arret ? 'Relevé de la session arrêtée par le téléphone' : 'Relevé de la session fermée de façon inattendue', ...x })} data-stab-incident={i} data-stab-arret={x.arret || undefined}>{x.arret ? `Arrêt par le téléphone du ${stabJour(x.session.debut)}` : `⚠ Fermeture inattendue du ${stabJour(x.session.debut)}`}</Btn>)}
        <Btn size="sm" kind="ghost" onClick={effacer} data-stab-effacer="">Effacer les relevés</Btn>
      </div>
      {voir ? <StabiliteReleveSheet titre={voir.titre} session={voir.session} releves={voir.releves} erreurs={voir.erreurs} onClose={() => setVoir(null)} /> : null}
    </div>
  );
}
