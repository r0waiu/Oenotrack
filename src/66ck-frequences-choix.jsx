/* ============ PLAN DE NETTOYAGE : CHOIX DE LA FRÉQUENCE, SIMULATION, CALENDRIER, ÉTAT DES LIGNES (0.79.0-alpha.1) ============
   Audit des fréquences, lots 2 et 3 (choix validés : « fiche avec recherche », « garder les deux + délais partout », calendrier
   « au choix : frise, grille ou agenda », retenu sur l'appareil). Moteur : 16cf-echeances-hygiene.js.
   - FreqChoixSheet : recherche, onglets par typologie, un exemple par fréquence, fréquences adaptées à la cible d'abord, les autres
     « consigne pour cette cible » avec la raison, règles de l'exploitation dans leur onglet, « ＋ Créer une règle… » ;
   - SimulationSheet : échéances des 8 semaines à venir et tâches qu'aurait demandées la campagne passée (chaque tâche supposée faite) ;
   - CalendrierSheet : calendrier prévisionnel du plan (zone, action, période), imprimable ;
   - PlanEtatLigne : état et prochaine échéance d'une ligne du plan, lien vers ses tâches ; HYG_NAV_DEMANDE passe la ligne visée entre
     « À faire » et « Plan de nettoyage ». */
const HYG_NAV_DEMANDE = { taches: '', ligne: '' };
const HYG_TYPO_ICONES = { calendaire: '📅', evenementielle: '⚙', campagne: '🍇', conditionnelle: '📝', critique: '⚠', perso: '🧩' };
// puce d'une fréquence (audit F21) : icône en plus de la couleur
function FreqAlerteChip({ typo, consigne, title, ...p }) {
  if (consigne) return <Chip title={title || 'Consigne, sans alerte'} data-frequence-alerte="non" {...p}>📝 consigne</Chip>;
  if (typo === 'critique') return <Chip tone="bad" title={title || 'Changement critique : non conforme sans nettoyage entre les deux'} data-frequence-alerte="oui" {...p}>⚠ critique</Chip>;
  return <Chip tone="info" title={title || 'Tâche et alerte calculées par Œnotrack'} data-frequence-alerte="oui" {...p}>🔔 alerte</Chip>;
}

/* ---------- choix d'une fréquence ---------- */
function FreqChoixSheet({ valeur, cibleType, onChoisir, onClose }) {
  const { db } = useApp(); const [q, setQ] = useState(''); const [onglet, setOnglet] = useState('tout');
  const L = useMemo(() => hygFreqChoix(db, cibleType), [db, cibleType]);
  const tx = (x) => `${x.label} ${x.exemple} ${LANGUE === 'fr' ? '' : `${traduire(x.label)} ${traduire(x.exemple)}`}`;
  const V = hygFreqChoixFiltre(L, q, q ? 'tout' : onglet, tx);
  const nb = (o) => (o === 'tout' ? L.length : L.filter((x) => x.onglet === o).length);
  return (
    <Sheet wide title="Choisir la fréquence" sub={cibleType ? `Fréquences adaptées à la cible (${{ contenants: 'contenants', equipements: 'équipements', locaux: 'locaux et matériel' }[cibleType] || cibleType}) en tête.` : ''} onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}>
      <div data-freq-choix="">
        <input className="inp w-full" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher : vidange, vendredi, cols, BIO…" aria-label="Chercher une fréquence" data-freq-recherche="" autoFocus />
        {!q ? <div className="my-2 flex flex-wrap gap-1.5" role="tablist" aria-label="Typologies">{HYG_FREQ_ONGLETS.map(([o, l]) => nb(o) || o === 'perso' ? <button key={o} type="button" role="tab" aria-selected={onglet === o} className="subtab" onClick={() => setOnglet(o)} data-freq-onglet={o}>{HYG_TYPO_ICONES[o] ? `${HYG_TYPO_ICONES[o]} ` : ''}{l} <span className="text-xs text-ink2">{nb(o)}</span></button> : null)}</div> : <div className="help my-2">{`${V.length} fréquence(s) trouvée(s)`}</div>}
        <div className="space-y-1.5" data-freq-options="">
          {V.map((x) => (
            <button key={x.value} type="button" className={cx('freq-option w-full rounded border border-line p-2 text-left', x.value === valeur && 'on')} aria-pressed={x.value === valeur} onClick={() => onChoisir(x.value)} data-freq-option={x.value} data-freq-adaptee={x.adaptee ? 'oui' : 'non'}>
              <span className="flex flex-wrap items-center gap-2"><span aria-hidden="true">{HYG_TYPO_ICONES[x.typo] || '•'}</span><b translate={x.donnee ? 'no' : undefined}>{x.label}</b>
                {x.alerte && !x.raison ? <FreqAlerteChip typo={x.typo} /> : <Chip title={x.raison || 'Consigne, sans alerte'} data-freq-consigne="">{x.raison ? 'consigne pour cette cible' : '📝 consigne'}</Chip>}
                {x.value === valeur ? <Chip tone="ok">choisie</Chip> : null}</span>
              {x.exemple ? <span className="mt-0.5 block text-xs text-ink2" translate={x.donnee ? 'no' : undefined}>{x.exemple}</span> : null}
              {x.raison ? <span className="mt-0.5 block text-xs text-warn">{x.raison}</span> : null}
            </button>))}
          {!V.length ? <p className="help">Aucune fréquence : changez la recherche, ou créez une règle de l’exploitation.</p> : null}
          {(!q && (onglet === 'perso' || onglet === 'tout')) || (q && !V.length) ? <Btn onClick={() => onChoisir('+regle')} data-freq-option="+regle">＋ Créer une règle…</Btn> : null}
        </div>
      </div>
    </Sheet>
  );
}

/* ---------- simulation d'une ligne ---------- */
const HYG_ETAT_SIM = { prevu: ['', 'prévue'], afaire: ['info', 'à faire'], retard: ['warn', 'en retard'], nonconforme: ['bad', 'non conforme'] };
function SimulationListe({ L, max, cibles }) {
  const { db } = useApp(); const M = max || 40;
  return L.length ? <ul className="space-y-0.5 text-sm">{L.slice(0, M).map((x) => { const [tone, et] = HYG_ETAT_SIM[x.etat] || ['', x.etat]; return <li key={x.cle} data-simulation-tache={x.jour}><span className="num">{fmtDate(x.jour)}</span> {cibles && x.cible ? <span translate="no">{hygCibleNom(db, x.cible.type, x.cible.id)}</span> : null}{x.etat !== 'prevu' ? <Chip tone={tone} className="ml-1">{et}</Chip> : null}</li>; })}{L.length > M ? <li className="help">{`… et ${L.length - M} autre(s)`}</li> : null}</ul> : null;
}
function SimulationSheet({ ligne, regle, onClose }) {
  const { db } = useApp();
  const S = useMemo(() => { try { const d2 = regle ? { ...db, reglesFrequence: [...reglesFrequence(db).filter((x) => x.id !== regle.id), { ...hygRegleNorm(regle), id: regle.id || 'sim-regle', actif: true }] } : db; const e = regle && !ligne ? { id: 'sim-ligne', libelle: 'Simulation', actionId: 'rincage', cible: { type: 'contenants' }, frequences: [{ type: 'perso', regleId: regle.id || 'sim-regle' }] } : ligne; const L2 = regle && ligne ? { ...ligne, frequences: [{ type: 'perso', regleId: regle.id || 'sim-regle' }] } : e; return hygSimulerLigne(d2, L2); } catch (er) { return { futur: [], passe: [], periode: hygPeriodePassee(db), erreur: String(er && er.message || er) }; } }, [db, ligne, regle]);
  const M = hygSimParMois(S.passe);
  return (
    <Sheet wide title="Simuler la fréquence" sub="Chaque tâche est supposée faite le jour où elle tombe. Seules les opérations déjà saisies comptent : les tâches liées à une vidange, un remplissage ou un assemblage apparaissent quand l’opération est saisie." onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}>
      <div data-simulation="">
        {S.erreur ? <Notice tone="bad" title="Simulation impossible">{S.erreur}</Notice> : null}
        <Sec title={`8 prochaines semaines : ${S.futur.length} tâche(s)`}><div data-simulation-futur={S.futur.length}>{S.futur.length ? <SimulationListe L={S.futur} cibles /> : <p className="help">Aucune échéance calendaire dans les 8 prochaines semaines.</p>}</div></Sec>
        <Sec title={`Campagne passée${S.periode.nom ? ` (${S.periode.nom})` : ''} : ${S.passe.length} tâche(s)`}>
          <div data-simulation-passe={S.passe.length}>
            <p className="help">{`Du ${fmtDate(S.periode.debut)} au ${fmtDate(S.periode.fin)}, journal d’hygiène ignoré : ce que la fréquence aurait demandé sur ${S.nbCibles || 0} cible(s).`}</p>
            {M.length ? <div className="my-2 flex flex-wrap gap-1.5" data-simulation-mois="">{M.map((m) => <Chip key={m.mois}><span className="num">{`${m.mois.slice(5)}/${m.mois.slice(0, 4)}`}</span> : <b>{m.n}</b></Chip>)}</div> : <p className="help">Aucune tâche.</p>}
            {S.passe.length ? <details><summary className="cursor-pointer text-sm">Voir les dates</summary><SimulationListe L={S.passe} max={120} cibles /></details> : null}
          </div>
        </Sec>
      </div>
    </Sheet>
  );
}

/* ---------- état d'une ligne du plan (audit F15, F22) ---------- */
const HYG_ETAT_LIGNE = { nonconforme: ['bad', '⚠ non conforme'], retard: ['warn', '⏰ en retard'], afaire: ['info', '🔔 à faire'], ajour: ['ok', '✓ à jour'], consigne: ['', '📝 consigne'], pause: ['', 'plans en pause'], inactive: ['', 'désactivée'] };
// 0.198.0-alpha.1 (audit T-07) : l'état des lignes s'affiche aussitôt ; la prochaine échéance (simulation de 8 semaines, 1 à 2 s sur une base
// lourde) est cherchée ensuite par tranches de 25 ms au plus, dans les temps morts de la page
function usePlanEtats(db) {
  const jour = todayISO(); const base = useMemo(() => { const c = hygPlanEtatsCache(db, jour); return c.complet || (c.base = c.base || hygPlanEtatsBase(db, jour)); }, [db, jour]);
  const [suite, setSuite] = useState(null); // { base, ET } : résultat de cette base seulement
  useEffect(() => {
    const c = hygPlanEtatsCache(db, jour); if (c.complet) return undefined; let S = null; let h = null; let fini = false; let prete = false;
    const ric = typeof window !== 'undefined' && window.requestIdleCallback; const planifier = () => { h = ric ? ric(suivant, { timeout: 400 }) : setTimeout(suivant, 30); };
    function suivant(dl) {
      if (fini) return; const t0 = Date.now(); const libre = dl && typeof dl.timeRemaining === 'function' && !dl.didTimeout ? Math.min(25, dl.timeRemaining()) : 25;
      try {
        if (!prete) { S = hygPlanProchaines(db, jour, base); prete = true; if (!S) { c.complet = base; return; } } else do { S.pas(); } while (!S.fini && Date.now() - t0 < libre);
        if (!S.fini) { planifier(); return; }
        c.complet = hygPlanEtatsCompleter(base, S.out, true); setSuite({ base, ET: c.complet });
      } catch (e) { console.error(e); }
    }
    planifier(); return () => { fini = true; if (ric && window.cancelIdleCallback) window.cancelIdleCallback(h); else clearTimeout(h); };
  }, [db, jour, base]);
  return suite && suite.base === base ? suite.ET : base;
}
function PlanEtatLigne({ e, s, onTaches }) {
  if (!s || s.etat === 'inactive') return null; const [tone, lib] = HYG_ETAT_LIGNE[s.etat] || ['', s.etat];
  return <span className="flex flex-wrap items-center gap-1.5 text-sm" data-plan-etat={s.etat}>
    <Chip tone={tone}>{lib}</Chip>
    {s.n ? <Btn size="sm" onClick={onTaches} data-plan-voir-taches={e.id}>{`Voir les tâches (${s.n})`}</Btn> : null}
    {s.prochaine ? <span className="text-ink2" data-plan-prochaine={s.prochaine}>prochaine échéance <span className="num">{fmtDate(s.prochaine)}</span></span> : s.etat === 'ajour' && !s.aVenir ? <span className="text-ink2" data-plan-prochaine="">prochaine échéance selon les opérations</span> : null}
  </span>;
}

/* ---------- calendrier prévisionnel (audit, lot 3) ---------- */
function hygCalLire() { try { return hygCalReglageNorm(JSON.parse(window.localStorage.getItem(HYG_CAL_CLE) || 'null')); } catch (e) { return hygCalReglageNorm(null); } }
function hygCalGarder(v) { try { window.localStorage.setItem(HYG_CAL_CLE, JSON.stringify(hygCalReglageNorm(v))); } catch (e) { /* ignoré */ } }
const hygLundi0 = (d) => addDays(d, -((new Date(`${d}T12:00:00`).getDay() + 6) % 7));
const CalPoint = ({ x, n }) => <span className={cx('cal-pt', `cal-${x.typo || 'calendaire'}`, x.etat !== 'prevu' && `cal-etat-${x.etat}`)} title={x.msg}>{n > 1 ? n : ''}</span>;
function CalendrierVue({ C, forme }) {
  const { db } = useApp(); const parJour = {}; C.evts.forEach((x) => { (parJour[x.jour] = parJour[x.jour] || []).push(x); });
  if (!C.evts.length) return <p className="help" data-cal-vide="">Aucune échéance sur la période choisie.</p>;
  if (forme === 'agenda') return <div className="space-y-2" data-cal-agenda="">{Object.keys(parJour).sort().map((d) => <div key={d} data-cal-jour={d}><div className="lbl"><span className="num">{fmtDate(d)}</span></div>
    <ul className="text-sm">{parJour[d].map((x) => <li key={x.cle} className="flex flex-wrap items-center gap-1.5"><CalPoint x={x} /><span translate="no">{x.libelle}</span><span className="text-ink2">—</span><span translate="no">{x.cible ? hygCibleNom(db, x.cible.type, x.cible.id) : ''}</span><span className="text-ink2">{`(${actionNom(db, x.actionId)})`}</span>{x.etat !== 'prevu' ? <Chip tone={(HYG_ETAT_SIM[x.etat] || [])[0]}>{(HYG_ETAT_SIM[x.etat] || [])[1]}</Chip> : null}</li>)}</ul></div>)}</div>;
  if (forme === 'grille') {
    const mois = uniq(C.jours.map((d) => d.slice(0, 7)));
    return <div className="space-y-3" data-cal-grille="">{mois.map((m) => { const j0 = hygLundi0(`${m}-01`); const cases = []; for (let d = j0; d.slice(0, 7) <= m || cases.length % 7; d = addDays(d, 1)) { cases.push(d); if (cases.length > 42) break; }
      return <div key={m}><div className="lbl"><span className="num">{`${m.slice(5)}/${m.slice(0, 4)}`}</span></div>
        <div className="cal-grille">{['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'].map((j) => <div key={j} className="cal-grille-tete">{j}</div>)}
          {cases.map((d) => { const L = d.slice(0, 7) === m ? parJour[d] || [] : []; const hors = d.slice(0, 7) !== m || d < C.debut || d > C.fin; return <div key={d} className={cx('cal-case', hors && 'hors')} data-cal-jour={L.length ? d : undefined}>
            <span className="num cal-num">{Number(d.slice(8))}</span>{L.slice(0, 4).map((x) => <span key={x.cle} className="cal-ligne"><CalPoint x={x} /><span translate="no">{x.libelle}</span></span>)}{L.length > 4 ? <span className="text-xs text-ink2">{`+${L.length - 4}`}</span> : null}</div>; })}</div></div>; })}</div>;
  }
  const semaines = C.jours.length > 56; const cols = semaines ? uniq(C.jours.map(hygLundi0)) : C.jours; const colDe = (d) => (semaines ? hygLundi0(d) : d);
  return <div className="cal-frise-wrap" data-cal-frise=""><table className="cal-frise"><thead><tr><th className="cal-frise-nom">Ligne du plan</th>{cols.map((d) => <th key={d} className={cx('num', !semaines && new Date(`${d}T12:00:00`).getDay() === 1 && 'lundi')} title={fmtDate(d)}>{semaines ? fmtDate(d).slice(0, 5) : d.slice(8)}</th>)}</tr></thead>
    <tbody>{C.lignes.map(({ e, evts }) => <tr key={e.id} data-cal-ligne={e.id}><th className="cal-frise-nom" translate="no">{e.libelle}<span className="block text-xs text-ink2" translate="yes">{actionNom(db, e.actionId)}</span></th>
      {cols.map((d) => { const L = evts.filter((x) => colDe(x.jour) === d); return <td key={d} data-cal-jour={L.length ? d : undefined}>{L.length ? <CalPoint x={L.find((x) => x.etat !== 'prevu') || L[0]} n={L.length} /> : null}</td>; })}</tr>)}</tbody></table></div>;
}
const HYG_TYPO_COURT = [['calendaire', 'calendaire'], ['evenementielle', 'événementielle'], ['campagne', 'campagne'], ['critique', 'critique']];
function CalendrierLegende() { return <div className="flex flex-wrap items-center gap-2 text-xs" data-cal-legende="">{HYG_TYPO_COURT.map(([ty, tl]) => <span key={ty} className="inline-flex items-center gap-1"><span className={cx('cal-pt', `cal-${ty}`)} /><span>{tl}</span></span>)}<span className="inline-flex items-center gap-1"><span className="cal-pt cal-calendaire cal-etat-retard" /><span>déjà en retard</span></span></div>; }
function CalendrierSheet({ onClose }) {
  const { db } = useApp(); const [R, setR0] = useState(hygCalLire); const setR = (p) => setR0((x) => { const v = { ...x, ...p }; hygCalGarder(v); return v; });
  const C = useMemo(() => hygCalendrier(db, R), [db, R]); const ref = useRef(null); const out = useReportOutput(ref, `oenotrack-calendrier-nettoyage-${todayISO()}`, { orientation: 'paysage' });
  const zones = HYG_ZONES.filter(([z]) => planNettoyage(db).some((e) => (e.zone || 'autre') === z)); const P = HYG_CAL_PERIODES.find((x) => x[0] === R.periode);
  return (
    <Sheet wide title="Calendrier du plan de nettoyage" sub={`Du ${fmtDate(C.debut)} au ${fmtDate(C.fin)} · chaque tâche supposée faite à son échéance`} onClose={onClose} footer={<><Btn onClick={onClose}>Fermer</Btn><BoutonsSortie out={out} /></>}>
      <div data-calendrier="" data-cal-forme-active={R.forme}>
        <div className="mb-2 flex flex-wrap items-center gap-2 no-print">
          <span className="flex flex-wrap gap-1" role="group" aria-label="Forme du calendrier">{HYG_CAL_FORMES.map(([v, l]) => <Btn key={v} size="sm" kind={R.forme === v ? 'primary' : ''} aria-pressed={R.forme === v} onClick={() => setR({ forme: v })} data-cal-forme={v}>{l}</Btn>)}</span>
          <SI plain value={R.periode} onChange={(v) => setR({ periode: v })} options={HYG_CAL_PERIODES.map(([v, l]) => ({ value: v, label: l }))} aria-label="Période du calendrier" style={{ width: 'auto' }} data-cal-periode="" />
          <SI plain value={R.zone} onChange={(v) => setR({ zone: v })} options={[{ value: '', label: 'Toutes les zones' }, ...zones.map(([v, l]) => ({ value: v, label: l }))]} aria-label="Zone du calendrier" style={{ width: 'auto' }} data-cal-zone="" />
          <SI plain value={R.action} onChange={(v) => setR({ action: v })} options={[{ value: '', label: 'Toutes les actions' }, ...opts(db, 'actionsHygiene')]} aria-label="Action du calendrier" style={{ width: 'auto' }} data-cal-action="" />
        </div>
        <Aide id="calendrier-nettoyage" resume="Les échéances calendaires (jours, semaines, mois, rotation) et celles des opérations déjà saisies ; les tâches à venir liées à une vidange ou un remplissage apparaissent quand l’opération est saisie.">
          <p>Une pastille par tâche, colorée selon la typologie de la fréquence ; une pastille cerclée est déjà en retard ou non conforme aujourd’hui. La forme choisie, la période et les filtres sont retenus sur cet appareil.</p>
        </Aide>
        <div className="fiche-scroll"><div ref={ref} className="report cal-report"><ReportHead title="Calendrier du plan de nettoyage" sub={`${P ? P[1] : ''} · ${fmtDate(C.debut)} – ${fmtDate(C.fin)}`} />
          <CalendrierLegende /><div className="mt-2"><CalendrierVue C={C} forme={R.forme} /></div></div></div>
      </div>
    </Sheet>
  );
}
