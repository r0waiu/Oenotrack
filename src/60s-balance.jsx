/* ============ BALANCE RELIÉE (0.201.0-alpha.1) : liaison série, écran d'essai, poids en direct dans la pesée ============
   Moteur : 19d-balance.js (lecture des trames, stabilité, garde-fous, réglage). Ici : la liaison par le port série du navigateur
   (navigator.serial — câble série, adaptateur USB, Bluetooth série quand le navigateur le propose ; aucun profil propre à une marque),
   l'écran d'essai de Pressoir › ⚙ Réglages et le bandeau du formulaire de pesée (« ⤓ Prendre », jamais d'office).
   Rien ne sort de l'appareil ; le réglage reste sur l'appareil (BALANCE_CLE). Une erreur de lecture ne bloque jamais la pesée :
   le poids se saisit toujours à la main. Navigateur sans port série (Firefox, Safari, iPhone) : dit en clair. */
const balanceReglageLire = () => { try { return balanceReglageNorm(JSON.parse(window.localStorage.getItem(BALANCE_CLE) || '{}')); } catch (e) { return balanceReglageNorm(null); } };
const balanceReglageEcrire = (r) => { try { if (r) window.localStorage.setItem(BALANCE_CLE, JSON.stringify(r)); else window.localStorage.removeItem(BALANCE_CLE); window.dispatchEvent(new Event('oenotrack-balance')); return true; } catch (e) { return false; } };
const balanceSerie = () => { try { return typeof navigator !== 'undefined' && navigator.serial && typeof navigator.serial.getPorts === 'function' ? navigator.serial : null; } catch (e) { return null; } };
const balancePortInfo = (p) => { try { return (p && p.getInfo && p.getInfo()) || {}; } catch (e) { return {}; } };
const balancePoidsTxt = (p) => `${fmt(p, Number.isInteger(p) ? 0 : Math.abs(p * 10 - Math.round(p * 10)) < 1e-6 ? 1 : 2)} kg`;
const BALANCE_ERREURS_MAX = 5; const BALANCE_ECRAN_MS = 100;
// message d'une erreur du navigateur ; `ouverture` : le port n'a pas pu être ouvert
function balanceErreurTexte(e, ouverture) {
  const n = (e && e.name) || '';
  if (n === 'SecurityError' || n === 'NotAllowedError') return 'Le navigateur refuse l’accès au port série.';
  if (ouverture) return n === 'InvalidStateError' ? 'Le port est déjà ouvert dans cet onglet.' : 'Impossible d’ouvrir le port : il est peut-être pris par un autre logiciel ou un autre onglet, ou la balance est débranchée.';
  if (['FramingError', 'ParityError', 'BufferOverrunError', 'BreakError'].includes(n)) return 'Trame mal reçue : vérifiez la vitesse, les bits et la parité.';
  return 'La balance ne répond plus (câble débranché ?).';
}

/* ---------- liaison : port ouvert, lu jusqu'à la fermeture ; `sur({ phase, etat, erreur, msg })` à chaque changement ---------- */
function balanceOuvrir(port, reglage, sur) {
  const S = { fini: false, lecteur: null, minuterie: null, etat: balanceEtatNeuf(), erreurs: 0, dit: 0, attente: null };
  const dire = (x) => { if (S.fini) return; try { sur(x); } catch (e) { /* l'écran a disparu */ } };
  // une balance qui envoie en continu : l'écran est redessiné dix fois par seconde au plus (aucune ligne n'est perdue, l'état les garde toutes)
  const direEtat = () => { const t = Date.now(); const f = () => { S.attente = null; S.dit = Date.now(); dire({ phase: 'lecture', etat: S.etat, erreur: '' }); };
    if (t - S.dit >= BALANCE_ECRAN_MS) f(); else if (!S.attente) S.attente = setTimeout(f, BALANCE_ECRAN_MS - (t - S.dit)); };
  const octets = (balanceCommandeOctets(reglage.commande).octets || []);
  const demander = async () => {
    if (S.fini || !octets.length || !port.writable) return; let w = null;
    try { w = port.writable.getWriter(); await w.write(new Uint8Array(octets)); } catch (e) { /* la demande suivante réessaiera */ } finally { if (w) { try { w.releaseLock(); } catch (e) { /* déjà libéré */ } } }
  };
  const fin = (async () => {
    dire({ phase: 'ouverture' });
    try { await port.open(balanceSerieOptions(reglage)); } catch (e) { dire({ phase: 'erreur', msg: balanceErreurTexte(e, true) }); return; }
    let msg = '';
    if (!S.fini) {
      dire({ phase: 'lecture', etat: S.etat, erreur: '' });
      if (octets.length) { demander(); S.minuterie = setInterval(demander, reglage.demandeMs); }
      while (!S.fini && port.readable && S.erreurs < BALANCE_ERREURS_MAX) {
        let lecteur = null; let ferme = false;
        try { lecteur = port.readable.getReader(); } catch (e) { msg = balanceErreurTexte(e); break; }
        S.lecteur = lecteur;
        try {
          for (;;) { const r = await lecteur.read(); if (r.done) { ferme = true; break; }
            if (r.value && r.value.length) { S.etat = balanceRecevoir(S.etat, balanceTexte(r.value), Date.now(), reglage); direEtat(); } }
        } catch (e) { S.erreurs += 1; msg = balanceErreurTexte(e); clearTimeout(S.attente); S.attente = null; dire({ phase: 'lecture', etat: S.etat, erreur: msg }); }
        finally { try { lecteur.releaseLock(); } catch (e) { /* déjà libéré */ } S.lecteur = null; }
        if (ferme) break;
      }
    }
    clearInterval(S.minuterie); clearTimeout(S.attente);
    try { await port.close(); } catch (e) { /* déjà fermé ou débranché */ }
    dire({ phase: 'erreur', msg: msg || 'La liaison avec la balance est coupée.' });
  })();
  return { fermer: async () => { S.fini = true; clearInterval(S.minuterie); clearTimeout(S.attente); try { if (S.lecteur) await S.lecteur.cancel(); } catch (e) { /* lecture déjà finie */ } try { await fin; } catch (e) { /* rien à attendre */ } } };
}

/* ---------- une seule liaison pour tous les formulaires de pesée ouverts ; ouverte au premier, libérée au dernier ---------- */
const BALANCE_LIEN = { abonnes: new Set(), session: null, jeton: null, info: { phase: 'ferme' }, file: Promise.resolve() };
const balanceLienDire = (x) => { BALANCE_LIEN.info = x; [...BALANCE_LIEN.abonnes].forEach((f) => { f(x); }); };
const balanceLienFile = (fn) => { BALANCE_LIEN.file = BALANCE_LIEN.file.then(fn, fn).catch(() => {}); return BALANCE_LIEN.file; };
async function balanceLienArreter() { const s = BALANCE_LIEN.session; BALANCE_LIEN.session = null; BALANCE_LIEN.jeton = null; if (s) await s.fermer(); balanceLienDire({ phase: 'ferme' }); }
async function balanceLienDemarrer(portChoisi) {
  const serie = balanceSerie(); const r = balanceReglageLire(); if (BALANCE_LIEN.session) await balanceLienArreter();
  if (!BALANCE_LIEN.abonnes.size) return;
  if (!serie) { balanceLienDire({ phase: 'absent' }); return; }
  let port = portChoisi || null;
  if (!port) { try { const P = await serie.getPorts(); const i = balancePortTrouver(P.map(balancePortInfo), r.port); port = i >= 0 ? P[i] : null; } catch (e) { port = null; } }
  if (!port) { balanceLienDire({ phase: 'sans-port' }); return; }
  if (!BALANCE_LIEN.abonnes.size) return;
  const jeton = {}; BALANCE_LIEN.jeton = jeton; BALANCE_LIEN.info = { phase: 'ouverture', reglage: r };
  BALANCE_LIEN.session = balanceOuvrir(port, r, (x) => { if (BALANCE_LIEN.jeton === jeton) balanceLienDire({ ...BALANCE_LIEN.info, ...x, reglage: r }); });
}
// poids en direct : { veut (réglage actif), info (phase de la liaison), vue (ce qui s'affiche), reglage, reessayer(port) }
function useBalance(actif) {
  const [reglage, setReglage] = useState(balanceReglageLire); const [info, setInfo] = useState(BALANCE_LIEN.info); const [t, setT] = useState(() => Date.now());
  useEffect(() => { const maj = () => setReglage(balanceReglageLire()); window.addEventListener('oenotrack-balance', maj); return () => window.removeEventListener('oenotrack-balance', maj); }, []);
  const veut = !!actif && reglage.actif;
  useEffect(() => {
    if (!veut) return undefined; const f = (x) => setInfo(x); BALANCE_LIEN.abonnes.add(f); setInfo(BALANCE_LIEN.info);
    if (BALANCE_LIEN.abonnes.size === 1 || !BALANCE_LIEN.session) balanceLienFile(() => (BALANCE_LIEN.session ? null : balanceLienDemarrer()));
    const tic = setInterval(() => setT(Date.now()), 500); const serie = balanceSerie();
    const rebrancher = () => { if (['sans-port', 'erreur'].includes(BALANCE_LIEN.info.phase)) balanceLienFile(() => balanceLienDemarrer()); };
    if (serie && serie.addEventListener) serie.addEventListener('connect', rebrancher);
    return () => { BALANCE_LIEN.abonnes.delete(f); clearInterval(tic); if (serie && serie.removeEventListener) serie.removeEventListener('connect', rebrancher); if (!BALANCE_LIEN.abonnes.size) balanceLienFile(() => (BALANCE_LIEN.abonnes.size ? null : balanceLienArreter())); };
  }, [veut]);
  const vue = info.phase === 'lecture' && info.etat ? balanceVue(info.etat, Math.max(t, info.etat.t || 0), info.reglage || reglage) : { etat: 'attente', poids: null, stable: false };
  return { veut, info, vue, reglage, reessayer: (port) => balanceLienFile(() => balanceLienDemarrer(port)) };
}

/* ---------- formulaire de pesée : poids en direct, « ⤓ Prendre » (poids brut, puis tare) ---------- */
function BalanceBandeau({ f, setF }) {
  const { confirm, toast } = useApp(); const B = useBalance(true); const [choix, setChoix] = useState('');
  if (!B.veut) return null; const { info, vue } = B; const cible = balanceCible(f, choix); const lu = peseeLuNorm(f.lu);
  const choisirPort = async () => {
    const serie = balanceSerie(); if (!serie) return; let port = null;
    try { port = await serie.requestPort(); } catch (e) { return; }
    const i = balancePortInfo(port); const r = balanceReglageLire(); balanceReglageEcrire({ ...r, port: { cle: balancePortCle(i), nom: balancePortNom(i) } }); B.reessayer(port);
  };
  const prendre = async () => {
    const r = balancePrendre(vue, f, choix); if (!r.ok) { toast(r.msg, 'bad'); return; }
    if (r.confirmer.length && !(await confirm({ title: r.cible === 'tare' ? 'Prendre ce poids comme tare quand même ?' : 'Prendre ce poids comme poids brut quand même ?', ok: 'Prendre ce poids',
      body: <div data-balance-confirmer={r.confirmer.length}><p className="disp text-2xl num">{balancePoidsTxt(r.poids)}</p><ul className="mt-2 list-disc pl-5 text-sm">{r.confirmer.map((m) => <li key={m}>{m}</li>)}</ul></div> }))) return;
    setF((x) => ({ ...x, ...balancePrise(x, r.poids, r.cible) })); setChoix('');
  };
  const etat = info.phase === 'lecture' ? vue.etat : info.phase; const ton = etat === 'poids' ? (vue.stable ? 'ok' : 'warn') : ['erreur', 'muette', 'surcharge', 'sans-port', 'illisible'].includes(etat) ? 'warn' : undefined;
  return (
    <div className="card flex flex-wrap items-center gap-2 p-2 text-sm" data-balance-bandeau={etat} data-balance-poids={vue.poids === null || vue.poids === undefined ? '' : String(vue.poids)} data-balance-stable={etat === 'poids' ? (vue.stable ? 'oui' : 'non') : ''}>
      <span className="font-semibold">⚖ Balance :</span>
      {etat === 'poids' ? <><b className="disp num" style={{ fontSize: '1.6rem', lineHeight: 1.1 }} aria-live="off" data-balance-direct="">{balancePoidsTxt(vue.poids)}</b><Chip tone={ton}>{balanceVueTexte(vue)}</Chip>{vue.brutOuNet === 'net' ? <Chip>net</Chip> : vue.brutOuNet === 'brut' ? <Chip>brut</Chip> : null}</>
        : etat === 'absent' ? <span className="text-ink2">ce navigateur ne sait pas lire un port série ; saisissez le poids à la main.</span>
        : etat === 'sans-port' ? <><Chip tone="warn">balance non trouvée</Chip><span className="text-ink2">Branchez-la, ou choisissez de nouveau son port.</span><Btn size="sm" onClick={choisirPort} data-balance-port-rechoisir="">Choisir le port…</Btn></>
        : etat === 'erreur' ? <><Chip tone="warn">liaison coupée</Chip><span className="text-ink2">{info.msg || ''}</span><Btn size="sm" onClick={() => B.reessayer()} data-balance-reessayer="">Réessayer</Btn></>
        : etat === 'ouverture' || etat === 'ferme' ? <span className="text-ink2">ouverture du port…</span>
        : <Chip tone={ton}>{BALANCE_ETATS[etat] || ''}</Chip>}
      {info.phase === 'lecture' && info.erreur ? <span className="text-xs text-warn" data-balance-erreur-lecture="">{info.erreur}</span> : null}
      <span className="ml-auto flex flex-wrap items-center gap-1" data-balance-cible={cible}>
        <span className="text-xs text-ink2">vers</span>
        <Btn size="sm" kind={cible === 'brut' ? 'primary' : undefined} aria-pressed={cible === 'brut'} onClick={() => setChoix('brut')} data-balance-vers="brut">Poids brut</Btn>
        <Btn size="sm" kind={cible === 'tare' ? 'primary' : undefined} aria-pressed={cible === 'tare'} onClick={() => setChoix('tare')} data-balance-vers="tare">Tare</Btn>
        <Btn kind="primary" disabled={etat !== 'poids'} onClick={prendre} title="Reporte le poids affiché dans le champ choisi ; rien n’est reporté d’office" data-balance-prendre="">⤓ Prendre</Btn>
      </span>
      <span className="basis-full text-xs text-ink2">{lu.brut || lu.tare ? <Chip tone="ok" className="mr-2" data-pesee-lu-form={[lu.brut ? 'brut' : '', lu.tare ? 'tare' : ''].filter(Boolean).join(' ')}>{peseeLuTexte({ lu })}</Chip> : null}<span>{BALANCE_NON_ETALONNE}</span></span>
    </div>
  );
}
// registre des pesées : petite mention d'un poids repris de la balance
const PeseeLuMention = ({ p }) => (peseeLuTexte(p) ? <span className="block text-xs text-ink2" title={peseeLuTexte(p)} data-pesee-lu={Object.keys(peseeLuNorm(p.lu)).join(' ')}>⚖ lu sur la balance</span> : null);

/* ---------- Pressoir › ⚙ Réglages : « ⚖ Balance reliée » — port, format, écran d'essai ---------- */
const balanceVersForm = (r) => ({ ...r, vitesse: String(r.vitesse), bits: String(r.bits), arret: String(r.arret), debut: String(r.debut), longueur: String(r.longueur), coef: String(r.coef).replace('.', ','), arrondi: r.arrondi ? String(r.arrondi).replace('.', ',') : '', demandeS: String(r.demandeMs / 1000).replace('.', ','), muetS: String(r.muetMs / 1000).replace('.', ','), stableN: String(r.stableN), porteeMin: r.porteeMin ? String(r.porteeMin) : '', porteeMax: r.porteeMax ? String(r.porteeMax) : '' });
// formulaire → réglage contrôlé (secondes de l'écran → millisecondes du moteur)
const balanceDepuisForm = (avant, s) => balanceReglageSet(avant, { ...s, demandeMs: hasNum(s.demandeS) ? Math.round(num(s.demandeS) * 1000) : s.demandeS, muetMs: hasNum(s.muetS) ? Math.round(num(s.muetS) * 1000) : s.muetS, demandeS: undefined, muetS: undefined });
const BALANCE_CHAMPS_S = { demandeMs: 'demandeS', muetMs: 'muetS' };
function BalanceReglagesSec() {
  const { toast } = useApp(); const serie = balanceSerie(); const [enr, setEnr] = useState(balanceReglageLire); const [s, setS] = useState(() => balanceVersForm(balanceReglageLire()));
  const [err, setErr] = useState(null); const [essai, setEssai] = useState(null); const [t, setT] = useState(() => Date.now()); const [ligne, setLigne] = useState('');
  const port = useRef(null); const session = useRef(null); const vivant = useRef(true);
  const set = (k, v) => { setErr(null); setS((x) => ({ ...x, [k]: v })); };
  const arreter = async () => { const x = session.current; session.current = null; if (x) await x.fermer(); if (vivant.current) setEssai(null); };
  useEffect(() => { vivant.current = true; return () => { vivant.current = false; const x = session.current; session.current = null; if (x) x.fermer(); }; }, []);
  useEffect(() => { if (!essai) return undefined; const i = setInterval(() => setT(Date.now()), 500); return () => clearInterval(i); }, [!!essai]); // eslint-disable-line react-hooks/exhaustive-deps
  const controle = () => { const r = balanceDepuisForm(enr, s); if (!r.ok) { setErr({ champ: BALANCE_CHAMPS_S[r.champ] || r.champ, msg: r.msg }); return null; } setErr(null); return r.reglage; };
  const trouverPort = async () => { if (port.current) return port.current; if (!serie) return null; try { const P = await serie.getPorts(); const i = balancePortTrouver(P.map(balancePortInfo), s.port); return i >= 0 ? P[i] : null; } catch (e) { return null; } };
  const choisir = async () => {
    if (!serie) return; let p = null;
    try { p = await serie.requestPort(); } catch (e) { return; }
    await arreter(); port.current = p; const i = balancePortInfo(p); set('port', { cle: balancePortCle(i), nom: balancePortNom(i) });
  };
  const essayer = async () => {
    const r = controle(); if (!r) return; await arreter(); await balanceLienFile(balanceLienArreter);
    const p = await trouverPort(); if (!p) { setErr({ champ: 'port', msg: 'Choisissez d’abord le port de la balance.' }); return; }
    port.current = p; setEssai({ phase: 'ouverture', reglage: r });
    session.current = balanceOuvrir(p, r, (x) => { if (vivant.current) setEssai((a) => ({ ...(a || {}), ...x, reglage: r })); });
  };
  const enregistrer = () => {
    const r = controle(); if (!r) return; if (r.actif && !(r.port && r.port.cle)) { setErr({ champ: 'port', msg: 'Choisissez d’abord le port de la balance.' }); return; }
    const n = { ...r, le: new Date().toISOString() }; if (!balanceReglageEcrire(n)) { toast('Réglage non enregistré : le stockage de cet appareil est refusé.', 'bad'); return; }
    setEnr(n); setS(balanceVersForm(n)); toast('Réglage de la balance enregistré sur cet appareil.');
  };
  const oublier = async () => { await arreter(); const p = port.current; port.current = null; try { if (p && p.forget) await p.forget(); } catch (e) { /* accord gardé par le navigateur */ } balanceReglageEcrire(null); const n = balanceReglageLire(); setEnr(n); setS(balanceVersForm(n)); setErr(null); toast('Réglage de la balance oublié sur cet appareil.'); };
  const F = BALANCE_FORMATS.find((x) => x[0] === s.format) || BALANCE_FORMATS[0]; const rEssai = (essai && essai.reglage) || null;
  const vue = essai && essai.phase === 'lecture' && essai.etat ? balanceVue(essai.etat, Math.max(t, essai.etat.t || 0), rEssai) : null; const journal = essai && essai.etat ? essai.etat.journal.slice(-12).reverse() : [];
  const rLigne = useMemo(() => { const r = balanceDepuisForm(enr, s); return r.ok && ligne.trim() ? balanceLire(ligne, r.reglage) : null; }, [ligne, s]); // eslint-disable-line react-hooks/exhaustive-deps
  const opt = (L) => L.map((x) => ({ value: String(Array.isArray(x) ? x[0] : x), label: Array.isArray(x) ? x[1] : String(x) }));
  const E = (k) => (err && err.champ === k ? <span className="champ-erreur" role="alert" data-balance-erreur={k}>{err.msg}</span> : null);
  const stableTxt = (l) => (l.poids === null ? '—' : l.stable === true ? 'stable' : l.stable === false ? 'instable' : 'non dit par la trame');
  const change = canon(balanceVersForm(enr)) !== canon(s);
  return (
    <Sec title="⚖ Balance reliée" data-balance-reglages={enr.actif ? 'actif' : 'inactif'} right={enr.actif ? <Chip tone="ok">lecture activée sur cet appareil</Chip> : <Chip>non réglée sur cet appareil</Chip>}>
      <p className="text-sm">Le poids de la balance s’affiche en direct dans le formulaire de pesée ; « ⤓ Prendre » le reporte dans le poids brut, puis dans la tare. Rien n’est jamais reporté d’office, et la saisie à la main reste possible.</p>
      <p className="help mt-1"><span>{BALANCE_NON_ETALONNE}</span>{' '}<span>Réglage de cet appareil : rien n’est envoyé, rien n’est écrit dans la base, sauf la mention « poids lu sur la balance » de chaque pesée.</span></p>
      {!serie ? <div className="mt-2" data-balance-sans-serie=""><Notice tone="info">{BALANCE_SANS_SERIE}</Notice></div> : null}
      <div className="mt-3 flex flex-wrap items-center gap-2" data-champ="port" data-balance-port={(s.port && s.port.cle) || ''}>
        <span className="lbl">Port de la balance</span><b>{s.port && s.port.cle ? s.port.nom : '—'}</b>
        {serie ? <Btn onClick={choisir} data-balance-port-choisir="">Choisir le port…</Btn> : null}
        <span className="help">Câble série, adaptateur USB ou liaison Bluetooth série : le navigateur demande votre accord une fois, puis s’en souvient.</span>{E('port')}
      </div>
      <div className="mt-3 grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))' }}>
        <Field label="Vitesse (bauds)" champ="vitesse"><SI plain value={s.vitesse} onChange={(v) => set('vitesse', v)} options={opt(BALANCE_VITESSES)} aria-label="Vitesse" data-balance-vitesse="" />{E('vitesse')}</Field>
        <Field label="Bits de données" champ="bits"><SI plain value={s.bits} onChange={(v) => set('bits', v)} options={opt([7, 8])} aria-label="Bits de données" /></Field>
        <Field label="Parité" champ="parite"><SI plain value={s.parite} onChange={(v) => set('parite', v)} options={opt(BALANCE_PARITES)} aria-label="Parité" /></Field>
        <Field label="Bits d’arrêt" champ="arret"><SI plain value={s.arret} onChange={(v) => set('arret', v)} options={opt([1, 2])} aria-label="Bits d’arrêt" /></Field>
        <Field label="Fin de ligne" champ="fin"><SI plain value={s.fin} onChange={(v) => set('fin', v)} options={opt(BALANCE_FINS)} aria-label="Fin de ligne" data-balance-fin="" /></Field>
      </div>
      <div className="mt-3 grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))' }}>
        <Field label="Format de la trame" champ="format" help={F[2]}><SI plain value={s.format} onChange={(v) => set('format', v)} options={opt(BALANCE_FORMATS)} aria-label="Format de la trame" data-balance-format="" /></Field>
        {s.format === 'position' ? <><Field label="Premier caractère du nombre" champ="debut"><NI entier value={s.debut} onChange={(v) => set('debut', v)} aria-label="Premier caractère du nombre" data-balance-debut="" />{E('debut')}</Field>
          <Field label="Nombre de caractères" champ="longueur"><NI entier value={s.longueur} onChange={(v) => set('longueur', v)} aria-label="Nombre de caractères" data-balance-longueur="" />{E('longueur')}</Field></> : null}
        {s.format === 'expression' ? <Field label="Expression" champ="expression" help="ex. ([0-9.]+) kg"><TI value={s.expression} onChange={(v) => set('expression', v)} aria-label="Expression" spellCheck={false} translate="no" data-balance-expression="" />{E('expression')}</Field> : null}
      </div>
      <p className="help mt-1" data-balance-a-verifier="">{BALANCE_A_VERIFIER}</p>
      <details className="cf-replie mt-3" data-balance-avances="" open={!!(err && ['unite', 'coef', 'arrondi', 'commande', 'demandeS', 'muetS', 'stableN', 'porteeMin', 'porteeMax'].includes(err.champ)) || undefined}><summary>Unité, portée, stabilité, balance qui ne parle que sur demande</summary>
        <div className="mt-2 grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>
          <Field label="Unité, si la trame ne la dit pas" champ="unite"><SI plain value={s.unite} onChange={(v) => set('unite', v)} options={BALANCE_UNITES.map((u) => ({ value: u[0], label: u[0] }))} aria-label="Unité de la trame" /></Field>
          <Field label="Coefficient" champ="coef" help="1 = le poids tel que lu."><TI value={s.coef} onChange={(v) => set('coef', v)} inputMode="decimal" aria-label="Coefficient" />{E('coef')}</Field>
          <Field label="Arrondi (pas, en kg)" champ="arrondi" help="Vide : sans arrondi."><TI value={s.arrondi} onChange={(v) => set('arrondi', v)} inputMode="decimal" aria-label="Arrondi" />{E('arrondi')}</Field>
          <Field label="Portée : poids le plus petit (kg)" champ="porteeMin"><TI value={s.porteeMin} onChange={(v) => set('porteeMin', v)} inputMode="decimal" aria-label="Portée, poids le plus petit" />{E('porteeMin')}</Field>
          <Field label="Portée : poids le plus grand (kg)" champ="porteeMax" help="Hors de la portée, « Prendre » demande confirmation."><TI value={s.porteeMax} onChange={(v) => set('porteeMax', v)} inputMode="decimal" aria-label="Portée, poids le plus grand" data-balance-portee-max="" />{E('porteeMax')}</Field>
          <Field label="Stable après (lectures égales de suite)" champ="stableN" help="Quand la trame ne dit pas si le poids est stable."><TI value={s.stableN} onChange={(v) => set('stableN', v)} inputMode="numeric" aria-label="Lectures égales de suite" />{E('stableN')}</Field>
          <Field label="« Balance muette » après (secondes sans trame)" champ="muetS" help="0 : jamais (balance qui n’envoie qu’à l’appui d’une touche)."><TI value={s.muetS} onChange={(v) => set('muetS', v)} inputMode="decimal" aria-label="Délai sans trame" data-balance-muet="" />{E('muetS')}</Field>
          <Field label="Commande de demande du poids" champ="commande" help="Vide : la balance envoie seule. Sinon par exemple P<CR><LF> ou <ENQ>."><TI value={s.commande} onChange={(v) => set('commande', v)} aria-label="Commande de demande du poids" spellCheck={false} translate="no" data-balance-commande="" />{E('commande')}</Field>
          <Field label="Demande envoyée toutes les (secondes)" champ="demandeS"><TI value={s.demandeS} onChange={(v) => set('demandeS', v)} inputMode="decimal" aria-label="Intervalle des demandes" />{E('demandeS')}</Field>
        </div>
      </details>
      <div className="card mt-3 p-3" data-balance-essai={essai ? essai.phase : 'arret'} data-balance-essai-etat={vue ? vue.etat : ''} data-balance-essai-poids={vue && vue.poids !== null && vue.poids !== undefined ? String(vue.poids) : ''}>
        <div className="flex flex-wrap items-center gap-2"><b>Écran d’essai</b>
          {serie ? (essai ? <Btn onClick={arreter} data-balance-arreter="">⏹ Arrêter</Btn> : <Btn kind="primary" onClick={essayer} data-balance-essayer="">▶ Essayer</Btn>) : null}
          {essai && essai.phase === 'ouverture' ? <span className="text-ink2">ouverture du port…</span> : null}
          {essai && essai.phase === 'erreur' ? <span data-balance-essai-msg=""><Chip tone="warn">liaison coupée</Chip>{' '}<span>{essai.msg || ''}</span></span> : null}
          {vue ? (vue.etat === 'poids' ? <><span>Poids compris :</span><b className="disp num" style={{ fontSize: '1.6rem', lineHeight: 1.1 }}>{balancePoidsTxt(vue.poids)}</b><Chip tone={vue.stable ? 'ok' : 'warn'}>{balanceVueTexte(vue)}</Chip>{vue.brutOuNet ? <Chip>{vue.brutOuNet === 'net' ? 'net' : vue.brutOuNet === 'brut' ? 'brut' : 'tare'}</Chip> : null}</> : <Chip tone="warn">{BALANCE_ETATS[vue.etat] || ''}</Chip>) : null}
          {essai && essai.phase === 'lecture' && essai.erreur ? <span className="text-xs text-warn">{essai.erreur}</span> : null}
        </div>
        {vue && vue.ambigu ? <p className="help mt-1" data-balance-ambigu="">La ligne contient plusieurs nombres : choisissez le format « Nombre à une position fixe » ou « Nombre trouvé par une expression ».</p> : null}
        {essai && essai.phase === 'lecture' && vue && (vue.etat === 'attente' || vue.etat === 'muette') ? <p className="help mt-1">Rien ne s’affiche : essayez une autre vitesse, une autre fin de ligne, ou la commande de demande du poids si la balance ne parle que sur demande.</p> : null}
        {journal.length ? <div className="mt-2 overflow-x-auto"><table className="tbl" data-balance-lignes={essai.etat.lignes}><thead><tr><th>Heure</th><th>Ligne reçue</th><th>Hexadécimal</th><th>Poids compris</th><th>Stabilité</th></tr></thead>
          <tbody>{journal.map((j, i) => <tr key={`${j.t}-${i}`} data-balance-ligne=""><td className="num whitespace-nowrap">{new Date(j.t).toLocaleTimeString('fr-FR')}</td><td translate="no"><code>{balanceVisible(j.ligne)}</code></td><td translate="no" className="text-xs"><code>{balanceHex(j.ligne)}</code></td><td className="num whitespace-nowrap">{j.lecture.poids === null ? '—' : balancePoidsTxt(j.lecture.poids)}</td><td>{stableTxt(j.lecture)}</td></tr>)}</tbody></table></div>
          : essai ? null : <p className="help mt-1">« ▶ Essayer » ouvre le port avec les réglages ci-dessus, sans les enregistrer, et montre chaque ligne reçue : en texte, en hexadécimal, avec le poids compris.</p>}
        <div className="mt-3"><Field label="Ou essayez une ligne tapée ou recopiée de la notice de l’indicateur" help="Lue avec le format choisi, sans balance."><TI value={ligne} onChange={setLigne} placeholder="ex. ST,GS,+001234.5kg" aria-label="Ligne d’essai" spellCheck={false} translate="no" data-balance-ligne-essai="" /></Field>
          {rLigne ? <p className="mt-1 text-sm" data-balance-ligne-resultat={rLigne.poids === null ? '' : String(rLigne.poids)}><span>Poids compris :</span>{' '}<b className="num">{rLigne.poids === null ? '—' : balancePoidsTxt(rLigne.poids)}</b>{' · '}<span>{stableTxt(rLigne)}</span>{rLigne.ambigu ? <>{' · '}<span>plusieurs nombres dans la ligne</span></> : null}</p> : null}</div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <span data-balance-actif={s.actif ? 'oui' : 'non'}><Check checked={!!s.actif} onChange={(v) => set('actif', v)} label="Lire la balance dans le formulaire de pesée, sur cet appareil" /></span>
        <Btn kind="primary" onClick={enregistrer} disabled={!change} data-balance-enregistrer="">Enregistrer ce réglage</Btn>
        {enr.le || enr.actif || (enr.port && enr.port.cle) ? <Btn kind="ghost" onClick={oublier} data-balance-oublier="">Oublier ce réglage</Btn> : null}
      </div>
    </Sec>
  );
}
