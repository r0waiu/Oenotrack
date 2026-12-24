/* Œnotrack 0.177.0-alpha.1 — Registres › Comptes des partenaires : saisies d'avant à relier à un compte (moteur : 16yfb-comptes-apres-coup.js). */

// encadré de la page : nombre de saisies qui concernent un client sans mouvement relié
function PcApresCoupSec() {
  const { db, act } = useApp(); const lect = useLectureSeule('registres'); const [ouvert, setOuvert] = useState(false);
  const n = useMemo(() => pcApresNombre(db), [db]); const ecartes = pcApresEcartesNb(db);
  const autres = useMemo(() => (lect ? 0 : pcApresSaisies(db, { tous: true }).filter((x) => !x.partenaireId).length), [db, lect]); // 0.185.0-alpha.1
  if (lect || (!n && !ecartes && !autres)) return null;
  if (!n && !ecartes) return (<div className="mt-3 text-sm" data-pc-apres-autres={autres}><button type="button" className="linkish" onClick={() => setOuvert(true)}>{`Expéditions sans client connu (${autres}) : en relier une à un compte…`}</button>{ouvert ? <PcApresCoupSheet tous0 onClose={() => setOuvert(false)} /> : null}</div>);
  return (<Sec title={`Saisies non reliées à un compte (${n})`} data-pc-apres={n} right={<>{ecartes ? <Btn onClick={() => act((d) => pcApresRemettre(d), 'Saisies écartées proposées de nouveau.')} data-pc-apres-remettre={ecartes}>{`Proposer de nouveau les saisies écartées (${ecartes})`}</Btn> : null}{n ? <Btn kind="primary" onClick={() => setOuvert(true)} data-pc-apres-ouvrir="">Relier des saisies…</Btn> : null}</>}>
    <p className="help">Réceptions, entrées de moûts, expéditions, flacons ou mises en carton d’un client enregistrés sans mettre à jour son compte. Rien n’est relié sans votre accord, et l’opération elle-même n’est pas modifiée.</p>
    {ouvert ? <PcApresCoupSheet onClose={() => setOuvert(false)} /> : null}
  </Sec>);
}

function PcApresCoupSheet({ onClose, tous0 }) {
  const { db, uid, confirm } = useApp(); const act = useActFiche(); const [client, setClient] = useState(''); const [ch, setCh] = useState({}); const [co, setCo] = useState({}); const [attribuer, setAttribuer] = useState(true);
  const [tous, setTous] = useState(!!tous0); const [ci, setCi] = useState({}); // 0.185.0-alpha.1 : client choisi à la main
  const P = useMemo(() => pcApresPropositions(db, { ...(client ? { partenaireId: client } : {}), tous, clients: ci }), [db, client, tous, ci]); const L = P.lignes; const autres = useMemo(() => pcApresSaisies(db, { tous: true }).filter((x) => !x.partenaireId).length, [db]); const tousClients = pcClients(db);
  const choix = (l) => (ch[l.cle] !== undefined ? ch[l.cle] : l.choix); const coche = (l) => !!l.partenaireId && (co[l.cle] !== undefined ? co[l.cle] : l.coche);
  const sel = L.filter(coche); const relies = sel.filter((l) => choix(l) !== 'creer').length;
  const clients = pcClients(db).filter((a) => a.id === client || pcApresSaisies(db).some((x) => x.partenaireId === a.id));
  const relier = () => { const r = act((d) => pcApresRelier(d, sel.map((l) => ({ cle: l.cle, choix: choix(l), ...(l.choisir ? { client: l.partenaireId } : {}) })), { uid, attribuer }), 'Saisies reliées aux comptes.'); if (r && r.ok && sel.length === L.length && !P.reste && !client) onClose(); };
  const ecarter = async () => { const ok = await confirm({ title: `Ne plus proposer ${sel.length} saisie(s) ?`, body: 'Les comptes et les opérations ne changent pas. Vous pourrez les proposer de nouveau.', ok: 'Ne plus proposer' }); if (ok) act((d) => pcApresEcarter(d, sel.map((l) => l.cle)), 'Saisies écartées.'); };
  const M = (id) => (db.comptesMouvements || []).find((m) => m && m.id === id) || {};
  return (<Sheet wide title="Relier des saisies aux comptes des partenaires" sub={PC_MENTION} onClose={onClose} footer={<><Btn onClick={onClose}>Fermer</Btn><Btn onClick={ecarter} disabled={!sel.length} data-pc-apres-ecarter="">{`Ne plus proposer (${sel.length})`}</Btn><Btn kind="primary" onClick={relier} disabled={!sel.length} data-pc-apres-relier="">{`✓ Relier (${sel.length})`}</Btn></>}>
    <div className="space-y-3" data-pc-apres-fiche={L.length} data-champ="apres">
      <Notice tone="info"><span>Un mouvement déjà saisi à la main est relié tel quel : il n’est ni modifié ni compté deux fois. Les lignes décochées sont à vérifier.</span></Notice>
      <div className="flex flex-wrap items-end gap-3">
        {clients.length > 1 ? <Field label="Client"><SI plain value={client} onChange={setClient} options={[{ value: '', label: 'Tous les clients' }, ...clients.map((a) => ({ value: a.id, label: a.nom }))]} aria-label="Client des saisies" /></Field> : null}
        <span data-pc-apres-tout=""><Check checked={L.length > 0 && sel.length === L.filter((l) => l.partenaireId).length && sel.length > 0} onChange={(v) => setCo(Object.fromEntries(L.map((l) => [l.cle, v])))} label="Tout cocher" /></span>
        <span data-pc-apres-attribuer=""><Check checked={attribuer} onChange={setAttribuer} label="Attribuer aussi au client les lots reçus encore en cave" /></span>
        {autres || tous ? <span data-pc-apres-tous={autres}><Check checked={tous} onChange={setTous} label={`Voir aussi les expéditions dont le destinataire n’est pas un client connu (${autres})`} /></span> : null}
      </div>
      <p className="text-sm" data-pc-apres-bilan=""><span>{`${sel.length - relies} mouvement(s) à créer`}</span> · <span>{`${relies} mouvement(s) déjà saisi(s) à relier`}</span>{P.reste ? <> · <span>{`${P.reste} autre(s) saisie(s) après celles-ci`}</span></> : null}</p>
      <ul className="space-y-2">{L.map((l) => { const o = choix(l); const opts = [{ value: 'creer', label: 'Créer le mouvement' }, ...l.semblables.map((s) => { const m = M(s.id); return { value: s.id, label: `Relier au mouvement du ${fmtDate(m.date)} (${fmtL(m.volL)})` }; })];
        return (<li key={l.cle} className="rounded-md border border-line p-2 text-sm" data-champ={`apres.${l.cle}`} data-pc-apres-ligne={l.cle} data-pc-apres-coche={coche(l) ? 'oui' : 'non'} data-pc-apres-choix={o === 'creer' ? 'creer' : 'relier'}>
          <div className="flex flex-wrap items-start gap-2"><Check checked={coche(l)} disabled={!l.partenaireId} onChange={(v) => setCo({ ...co, [l.cle]: v })} label={<b><span>{l.nom}</span> {l.code ? <span translate="no">{l.code} </span> : null}<span>{fmtDate(l.date)}</span></b>} />{l.choisir ? <span className="ml-auto flex flex-wrap items-center gap-2" data-pc-apres-client={l.cle}>{l.destinataire ? <span className="text-ink2" translate="no">{l.destinataire}</span> : null}<SI plain value={l.partenaireId} onChange={(v) => { setCi({ ...ci, [l.cle]: v }); const x = { ...co }; delete x[l.cle]; setCo(x); const y = { ...ch }; delete y[l.cle]; setCh(y); }} options={[...(l.partenaireId ? [] : [{ value: '', label: 'Choisir le client…' }]), ...tousClients.map((a) => ({ value: a.id, label: a.nom, donnee: true }))]} aria-label={`Client de la saisie du ${fmtDate(l.date)}`} style={{ width: 'auto' }} /></span> : <span className="ml-auto" translate="no">{(pcPartenaire(db, l.partenaireId) || {}).nom}</span>}</div>
          <ul className="mt-1">{l.mouvs.map((m, i) => <li key={i} className="flex flex-wrap justify-between gap-2"><span><span>{pcTypeDef(m.type).court}</span> · <PcCat c={m.cat} /></span><b className="num">{fmtL(m.volL)}{m.nb ? ` · ${fmt(m.nb)} fl.` : ''}</b></li>)}</ul>
          {opts.length > 1 ? <div className="mt-1" data-pc-apres-option={l.cle}><SI plain value={o} onChange={(v) => { setCh({ ...ch, [l.cle]: v }); setCo({ ...co, [l.cle]: true }); }} options={opts} aria-label={`Que faire de la saisie du ${fmtDate(l.date)}`} /></div> : null}
          {o === 'creer' && l.raisons.length ? <ul className="mt-1 text-warn" data-pc-apres-raisons={l.raisons.join(' ')}>{l.raisons.map((r) => <li key={r}>⚠ <span>{PC_APRES_RAISONS[r]}</span></li>)}</ul> : null}
        </li>); })}</ul>
      {L.length ? null : <Empty>Aucune saisie à relier.</Empty>}
    </div>
  </Sheet>);
}
