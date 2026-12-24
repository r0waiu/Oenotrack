/* ============ QUAI DE PESÉE (0.200.0-alpha.1) : pesées à la suite, tickets en lot, fiche d'un partenaire trouvé par son n° ============
   Moteur : 19b-quai-pesee.js. Le formulaire lui-même est PeseeForm (60b-pressoir). */
const QUAI_PREFS_CLE = 'oenotrack-quai';
const quaiPrefsLire = () => { try { return quaiPrefsNorm(JSON.parse(window.localStorage.getItem(QUAI_PREFS_CLE) || '{}')); } catch (e) { return quaiPrefsNorm(null); } };
function useQuaiPrefs() {
  const [p, setP] = useState(quaiPrefsLire);
  const poser = (x) => setP((a) => { const n = quaiPrefsNorm({ ...a, ...x }); try { window.localStorage.setItem(QUAI_PREFS_CLE, JSON.stringify(n)); } catch (e) { /* choix gardé pour la séance */ } return n; });
  return [p, poser];
}

/* ---------- clavier : Entrée = champ suivant, Ctrl + Entrée = peser et suivante ---------- */
const QUAI_CHAMPS = 'input:not([type="hidden"]):not([type="file"]):not([type="checkbox"]):not([type="radio"]),select,textarea';
const quaiChampVisible = (x) => visibleEl(x) && !x.disabled && !x.readOnly && !x.closest('details:not([open])');
function quaiChampSuivant(depuis) {
  const form = depuis && depuis.closest('.sheet'); if (!form) return;
  const L = [...form.querySelectorAll(`.sheet-b :is(${QUAI_CHAMPS})`)].filter(quaiChampVisible); const n = L[L.indexOf(depuis) + 1] || form.querySelector('[data-peser-suivante]');
  if (n) { focusDoux(n); if (n.select && n.tagName === 'INPUT') { try { n.select(); } catch (e) { /* heure, date */ } } }
}
function quaiClavier(e, finir) {
  if (e.key !== 'Enter' || (e.nativeEvent && e.nativeEvent.isComposing)) return; const t = e.target;
  if (e.ctrlKey || e.metaKey) { e.preventDefault(); e.stopPropagation(); if (t.blur) t.blur(); setTimeout(finir, 0); return; }
  if (e.shiftKey || e.altKey || !t.matches || !t.matches('input,select')) return;
  // liste ouverte : Entrée prend le choix en évidence, puis passe au champ suivant
  if (t.getAttribute('aria-expanded') === 'true') { setTimeout(() => { if (t.isConnected && t.getAttribute('aria-expanded') !== 'true') quaiChampSuivant(t); }, 0); return; }
  e.preventDefault(); e.stopPropagation(); quaiChampSuivant(t);
}

/* ---------- pesée qui vient d'être enregistrée : dite en tête du formulaire resté ouvert ---------- */
function QuaiDerniere({ der, n, onTicket, onModifier }) {
  const { db } = useApp(); const o = db.ops.find((x) => x.id === der); if (!o) return null; const p = o.pesee || {};
  return (
    <div className="card flex flex-wrap items-center gap-2 p-2 text-sm" style={{ borderColor: "var(--ok)" }} role="status" data-quai-derniere={p.num || ''}>
      <Chip tone="ok">✓ enregistrée</Chip><b>{`Pesée n° ${p.num || '—'}`}</b><span className="num">{kgTxt(o.kg)}</span><span className="text-ink2" translate="no">{o.apporteurId ? apporteurName(db, o.apporteurId) : ''}</span>
      {n > 1 ? <span className="text-ink2">{`${n} pesées à la suite`}</span> : null}
      <span className="ml-auto flex gap-1"><Btn size="sm" onClick={() => onTicket(o.id)} data-quai-ticket="">🖨 Ticket</Btn><Btn size="sm" onClick={() => onModifier(o.id)} data-quai-modifier="">Modifier</Btn></span>
    </div>
  );
}
// choix de cet appareil : ce qui est gardé pour la pesée suivante, ticket ouvert après chaque pesée
function QuaiOptions({ prefs, poser }) {
  return (
    <details className="cf-replie" data-quai-options={prefs.garder}><summary>Pesées à la suite</summary>
      <div className="mt-2 space-y-2">
        <Field label="Garder pour la pesée suivante" help="Choix de cet appareil."><SI value={prefs.garder} onChange={(v) => poser({ garder: v })} options={QUAI_GARDER.map(([value, label]) => ({ value, label }))} aria-label="Garder pour la pesée suivante" data-quai-garder="" /></Field>
        <span data-quai-ouvrir-ticket={prefs.ticket ? 'oui' : 'non'}><Check checked={prefs.ticket} onChange={(v) => poser({ ticket: v })} label="Ouvrir le ticket après « Peser et valider »" /></span>
        <p className="help">Entrée passe au champ suivant ; Ctrl + Entrée enregistre et passe à la pesée suivante.</p>
      </div>
    </details>
  );
}

/* ---------- impression : la date des tickets imprimés est notée ---------- */
function useTicketsSortie(out, ids) {
  const { act, uid } = useApp(); const droits = usePressoirDroits();
  const noter = () => { if (droits.ecrit && ids.length) act((d) => ticketsImprimesNoter(d, ids, { par: uid, maintenant: pMaintenant() }), null); };
  const avec = (fn) => async () => { await fn(); noter(); };
  return { ...out, print: avec(out.print), pdf: avec(out.pdf), download: avec(out.download) };
}
// plusieurs tickets : un seul aperçu, un ticket par page
function TicketsSheet({ ids, onClose }) {
  const { db } = useApp(); const ref = useRef(null);
  const L = useMemo(() => { const m = new Map(db.ops.map((o) => [o.id, o])); return uniq(ids).map((id) => m.get(id)).filter(estPesee).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : num(a.pesee.num) - num(b.pesee.num))).slice(0, TICKETS_LOT_MAX); }, [ids]); // eslint-disable-line react-hooks/exhaustive-deps
  const annees = useMemo(() => { const m = {}; L.forEach((o) => { const a = yearOf(o.date); if (!m[a]) m[a] = peseesDe(db, a); }); return m; }, [L]); // eslint-disable-line react-hooks/exhaustive-deps
  const out = useTicketsSortie(useReportOutput(ref, `tickets-pesee-${todayISO()}`, { units: (r) => [...r.querySelectorAll('.rpt-item')].map((el) => ({ el, orientation: 'portrait', fit: 'width' })) }), L.map((o) => o.id));
  const corps = useMemo(() => L.map((o) => <div key={o.id} className="rpt-item" data-ticket-lot={o.pesee.num || ''}><TicketCorps o={o} pesees={annees[yearOf(o.date)]} /></div>), [L]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet wide title={`Tickets de pesée (${L.length})`} sub="Un ticket par page, à remettre aux apporteurs" onClose={onClose} footer={<><Btn onClick={onClose} className="mr-auto">Fermer</Btn><BoutonsSortie out={out} /></>}>
      {uniq(ids).length > L.length ? <Notice tone="warn">{`${TICKETS_LOT_MAX} tickets au plus en une fois : les suivants restent à imprimer.`}</Notice> : null}
      <div ref={ref} className="report bon" data-tickets-lot={L.length}>{corps}</div>
    </Sheet>
  );
}

/* ---------- barre de choix des tickets au-dessus du registre des pesées ---------- */
function TicketsBarre({ choix, setChoix, vues, toutes, imprimes, apporteurId, onVoir, onClose }) {
  const { db } = useApp(); const auj = todayISO(); const ids = (L) => L.map((o) => o.id);
  const jour = toutes.filter((o) => o.date === auj); const non = toutes.filter((o) => !imprimes.has(o.id));
  const bouton = (cle, texte, L) => <Btn size="sm" disabled={!L.length} onClick={() => setChoix(new Set(ids(L)))} data-tickets-prendre={cle}>{`${texte} (${L.length})`}</Btn>;
  return (
    <div className="card mb-3 flex flex-wrap items-center gap-2 p-2" data-tickets-barre={choix.size}>
      <span className="text-sm">Choisir :</span>{bouton('jour', 'celles du jour', jour)}{bouton('non', 'pas encore imprimées', non)}
      {apporteurId && apporteurId !== '_expl' ? <Btn size="sm" onClick={() => setChoix(new Set(ids(toutes.filter((o) => o.apporteurId === apporteurId))))} data-tickets-prendre="apporteur"><span>celles de</span>{' '}<span translate="no">{apporteurName(db, apporteurId)}</span></Btn> : null}
      {bouton('liste', 'toutes celles de la liste', vues)}{choix.size ? <Btn size="sm" kind="ghost" onClick={() => setChoix(new Set())} data-tickets-prendre="aucune">aucune</Btn> : null}
      <span className="ml-auto flex gap-1"><Btn onClick={onClose} data-tickets-fermer="">Terminer</Btn><Btn kind="primary" disabled={!choix.size} onClick={onVoir} data-tickets-voir="">{`🖨 Tickets (${choix.size})`}</Btn></span>
    </div>
  );
}

/* ---------- partenaire trouvé par la recherche de l'en-tête (nom, n° interne, n° d'associé) ---------- */
function PartenaireFiche({ id, onClose }) {
  const { db, camp, uid, niveau } = useApp(); const droits = usePressoirDroits(); const a = (db.apporteurs || []).find((x) => x.id === id); const [vue, setVue] = useState(null);
  const an = yearOf(camp.debut); const L = useMemo(() => peseesDe(db, an).filter((o) => o.apporteurId === id && o.pesee), [db, an, id]); const idsL = useMemo(() => L.map((o) => o.id), [L]);
  if (!a) return null; const P = (db.parcelles || []).filter((p) => p && p.apporteurId === id && !p.masque); const recu = L.filter((o) => !peseeRefusee(o));
  const peser = droits.ecrit && moduleActif(db, 'pressoir') && !camp.figee && moduleAutorise(db, uid, 'pressoir');
  const lignes = [['N°', partenaireNumsTexte(a)], ['Identifiant officiel', a.ident], ['Commune', a.commune], ['Contact', a.contact], ['Rôles', apporteurRoles(a).join(' · ')], ['Parcelles', P.map((p) => p.nom).join(', ')]].filter((x) => x[1]);
  return (<>
    <Sheet title={a.nom} sub={`Vendanges ${an}`} onClose={onClose} footer={<><Btn onClick={onClose} className="mr-auto">Fermer</Btn>
      {niveau('params') === 'ecriture' ? <Btn onClick={() => setVue('modifier')} data-partenaire-modifier="">Modifier</Btn> : null}
      {L.length ? <Btn onClick={() => setVue('tickets')} data-partenaire-tickets="">{`🖨 Tickets (${L.length})`}</Btn> : null}
      {peser ? <Btn kind="primary" onClick={() => setVue('peser')} data-partenaire-peser="">＋ Nouvelle pesée</Btn> : null}</>}>
      <div data-partenaire-fiche={id}>
        <table className="tbl"><tbody>{lignes.map(([k, v]) => <tr key={k}><th style={{ width: '35%' }}>{k}</th><td translate={k === 'Rôles' ? undefined : 'no'}>{v}</td></tr>)}</tbody></table>
        <p className="mt-3 text-sm">{`${recu.length} pesée(s) · ${fmt(sum(recu, (o) => o.kg))} kg`}</p>
      </div>
    </Sheet>
    {vue === 'modifier' ? <ApporteurForm id={id} onClose={() => setVue(null)} /> : null}
    {vue === 'tickets' ? <TicketsSheet ids={idsL} onClose={() => setVue(null)} /> : null}
    {vue === 'peser' ? <PeseeForm preset={{ apporteurId: id }} onClose={() => setVue(null)} /> : null}
  </>);
}
