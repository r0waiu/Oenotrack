/* ============ FIN DE CHAÎNE DES FLACONS (0.165.0-alpha.1) ============
   Expédier des cartons gardés en stock (une ou plusieurs mises en carton, expédition partielle), expéditions d'un carton, sortie d'un lot
   habillé, lot fini d'arrivée d'un transvasage, réception de flacons de plusieurs lots. Moteur : 16jza-flacons-habilles.js. */

// ids = mises en carton choisies ; expId = expédition corrigée (une seule mise en carton)
function HabExpedierSheet({ ids, expId, onClose }) {
  const { db, defaultDate, uid } = useApp(); const act = useActFiche(); const H = ids.map((id) => habDe(db, id)).filter(Boolean); const seul = H.length === 1 ? H[0] : null;
  const old = seul && expId ? habExpeditions(seul).find((e) => e.id === expId) || null : null;
  const [f, setF] = useState(() => (old ? { date: old.date, destinataire: old.destinataire || '', ref: old.ref || '', nb: String(old.nb), compte: old.compte || null } : { date: H.reduce((m, h) => (h.date > m ? h.date : m), defaultDate || ''), destinataire: '', ref: '', nb: '', compte: null })); const upd = (p) => setF((x) => ({ ...x, ...p }));
  const L = H.map((h) => ({ h, nb: habDispo(db, { type: 'habillage', id: h.id }, { date: f.date, sansExp: old && old.id }) })); const total = sum(L, (x) => x.nb);
  const nbS = seul && hasNum(f.nb) ? num(f.nb) : total; const c = seul ? habCartons(seul, nbS) : null;
  const noms = useMemo(() => uniq(habillages(db).flatMap((h) => habExpeditions(h).map((e) => e.destinataire)).filter((x) => x && !x.includes(' ; '))).sort(frCompareNum), [db]);
  const valider = () => { const r = act((d) => habExpedier(d, ids, f, { par: uid, expId, maintenant: new Date().toISOString() }), old ? 'Expédition modifiée.' : 'Expédition enregistrée : les flacons sont sortis du stock.'); if (r && r.ok) onClose(); };
  return (<FormSheet title={old ? 'Modifier l’expédition' : 'Expédier'} sub={seul ? 'Cartons gardés en stock envoyés à un destinataire.' : `${H.length} mises en carton envoyées ensemble au même destinataire.`} onClose={onClose} onSave={valider} saveLabel={old ? 'Enregistrer' : '✓ Expédier'}>
    <div className="grid gap-3" data-hab-expedier={H.length}>
      {old ? <EcrSuivi kind="exp" id={old.id} date={old.date} /> : null}{/* 0.191.0-alpha.1 */}
      <div className="grid gap-1" data-champ="cartons">{L.map((x) => <div key={x.h.id} className="flex flex-wrap items-center gap-2 text-sm" data-hab-expedier-ligne={x.h.id}><b translate="no">{x.h.code}</b>{x.h.designation ? <span className="text-ink2" translate="no">{x.h.designation}</span> : null}<HabQuantite h={x.h} nb={x.nb} /></div>)}</div>
      <G><Field label="Date de l’expédition" champ="date"><DI value={f.date} onChange={(v) => upd({ date: v })} aria-label="Date de l’expédition" /></Field>
        {seul ? <Field label="Flacons expédiés" champ="nb" help={c ? `Soit ${fmt(c.cartons)} carton(s)${c.unites ? ` et ${fmt(c.unites)} flacon(s)` : ''}. Laissez vide pour tout expédier.` : 'Laissez vide pour tout expédier.'}><NI entier value={f.nb} onChange={(v) => upd({ nb: v })} placeholder={fmt(total)} aria-label="Flacons expédiés" data-hab-expedier-nb="" /></Field> : <div />}</G>
      <G><Field label="Destinataire" champ="destinataire"><ComboLibre value={f.destinataire} onChange={(v) => upd({ destinataire: v })} options={noms} aria-label="Destinataire" /></Field>
        <Field label="Référence (commande, DAE…)" champ="ref"><TI value={f.ref} onChange={(v) => upd({ ref: v })} aria-label="Référence de l’expédition" /></Field></G>
      <PcCompteCase type="carton" f={f} upd={upd} old={old} />{/* 0.181.0-alpha.1 : expédition rendue à un client */}
    </div>
  </FormSheet>);
}
// « 100 cartons · 600 flacons », « 12 cartons et 3 flacons »
function HabQuantite({ h, nb }) {
  const c = habCartons(h, nb); return <span className="num text-sm" data-hab-quantite={nb}>{c ? <><span>{`${fmt(c.cartons)} carton(s)`}</span>{c.unites ? <span>{` + ${fmt(c.unites)} flacon(s)`}</span> : null} <span className="text-ink2">{`= ${fmt(nb)}`}</span></> : `${fmt(nb)} flacon(s)`}</span>;
}
// état du stock d'un lot habillé ou d'une mise en carton (colonne de la liste)
function HabStockCellule({ h }) {
  const { db } = useApp(); const n = habStock(db, { type: 'habillage', id: h.id }); const E = habExpeditions(h);
  if (h.type !== 'carton') return n > 0 ? <span className="text-sm" data-hab-stock={n}><HabQuantite h={h} nb={n} /></span> : <span className="text-ink2" data-hab-stock="0">—</span>;
  return <span className="grid gap-0.5" data-hab-stock={n}>{n > 0 ? <Chip tone="info"><HabQuantite h={h} nb={n} /></Chip> : null}{E.length ? <span className="text-xs text-ink2" data-hab-expedie={sum(E, (e) => num(e.nb))}>{E.length === 1 ? `expédié le ${fmtDate(E[0].date)}` : `${E.length} expéditions`}</span> : null}{!n && !E.length ? <span className="text-ink2">—</span> : null}</span>;
}
// expéditions d'une mise en carton (dans son formulaire)
function HabExpeditionsListe({ id, lecture }) {
  const { db, act, confirm } = useApp(); const h = habDe(db, id); const [ouv, setOuv] = useState(null); if (!h || h.type !== 'carton') return null;
  const E = habExpeditions(h).filter((e) => !e.auto); if (!E.length) return null;
  const retirer = async (e) => { if (await confirm({ title: 'Annuler cette expédition ?', body: 'Les flacons reviennent en stock dans la mise en carton.', ok: 'Annuler l’expédition', danger: true })) act((d) => habExpeditionRetirer(d, id, e.id), 'Expédition annulée : les flacons sont de nouveau en stock.'); };
  return (<Group label="Expéditions"><div className="grid gap-1" data-hab-expeditions={E.length}>{E.map((e) => <div key={e.id} className="flex flex-wrap items-center gap-2 text-sm" data-hab-expedition={e.id}><span className="num">{fmtDate(e.date)}</span><HabQuantite h={h} nb={num(e.nb)} /><b translate="no">{e.destinataire}</b>{e.ref ? <span className="text-ink2" translate="no">{e.ref}</span> : null}
    {lecture ? null : <><Btn size="sm" onClick={() => setOuv(e.id)}>Modifier</Btn><Btn size="sm" kind="ghost" onClick={() => retirer(e)}>Annuler l’expédition</Btn></>}</div>)}</div>
    {ouv ? <HabExpedierSheet ids={[id]} expId={ouv} onClose={() => setOuv(null)} /> : null}</Group>);
}
// flacons comptés deux fois dans des saisies d'avant (habillés et mis en carton depuis le même lot fini)
function HabIncoherencesNotice() {
  const { db } = useApp(); const L = useMemo(() => habIncoherences(db), [db]); if (!L.length) return null;
  return <div className="mb-3" data-hab-incoherences={L.length}><Notice tone="warn" title="Flacons comptés deux fois"><div>Plus de flacons ont été habillés, mis en carton ou sortis que ces lots n’en ont. Souvent, la mise en carton a été prise sur le lot fini au lieu du lot habillé : corrigez sa source.</div><div className="mt-1 flex flex-wrap gap-1">{L.map((x) => <Chip key={`${x.type}${x.id}`}><span translate="no">{x.code}</span>{` · ${fmt(x.nb)} de trop`}</Chip>)}</div></Notice></div>;
}

// lot fini qui reçoit les flacons remplis d'un transvasage : un nouveau lot, ou un lot fini du même lot de tirage et du même dosage
function TransvasageArrivee({ db, f, upd, old, lecture }) {
  const L = transvasageFinisProposes(db, { sourceLotId: f.sourceLotId, date: f.date, dosageGL: f.dosageGL, sauf: old && old.id }); const cur = f.versFiniId ? finiDe(db, f.versFiniId) : null;
  if (!L.length && !cur) return null; const O = cur && !L.some((x) => x.id === cur.id) ? [{ id: cur.id, code: cur.code || '', dosageGL: cur.dosageGL, nb: cur.nb }, ...L] : L;
  return (<Field label="Lot fini qui reçoit les flacons" champ="versFiniId" help={cur ? 'Les flacons remplis s’ajoutent à ce lot : même n°, même dosage.' : 'Un nouveau lot fini, ou un lot déjà enregistré issu du même lot de tirage et au même dosage.'}>
    <SI plain value={f.versFiniId || ''} onChange={(v) => { const x = v ? finiDe(db, v) : null; upd({ versFiniId: v, ...(x ? { dosageGL: hasNum(x.dosageGL) ? String(x.dosageGL).replace('.', ',') : '' } : {}) }); }} disabled={lecture} aria-label="Lot fini qui reçoit les flacons" data-transvasage-arrivee=""
      options={[{ value: '', label: 'Nouveau lot fini' }, ...O.map((x) => ({ value: x.id, label: `${x.code}${hasNum(x.dosageGL) ? ` · ${fmt(x.dosageGL, 1)} g/L` : ''} · ${fmt(x.nb)} flacons`, donnee: true }))]} /></Field>);
}

// réception de flacons : autres lots du même bon (n°, vin et flacons propres ; date, partenaire et origine communs)
function ReceptionLotsPlus({ db, Rd, f, setF, lignesB, onDetail, lecture, cfg }) {
  // 0.196.0-alpha.1 : champs ajoutés du formulaire remplis pour chaque lot, leurs conditions évaluées sur le vin de ce lot
  const champsDe = (x) => { if (!cfg || !(cfg.perso || []).length) return null; const g = receptionLotForm(f, x); const etat = fcEtat(cfg, 'reprise', g, fcContexte(db, Rd, g)); return cfg.perso.some((p) => etat.actif(`perso:${p.id}`)) ? { g, cfgv: { cfg, type: 'reprise', tout: false, etat } } : null; };
  const L = Array.isArray(f.lotsPlus) ? f.lotsPlus : []; const setL = (fn) => setF((x) => ({ ...x, lotsPlus: fn(Array.isArray(x.lotsPlus) ? x.lotsPlus : []) }));
  const updG = (cle, patch) => setL((M) => M.map((x) => (x.cle === cle ? { ...x, g: { ...x.g, ...patch } } : x)));
  return (<div className="grid gap-3" data-reception-lots={L.length} data-champ="lotsPlus">
    {L.map((x, i) => { const b = (lignesB[i] || {}).b || {}; const g = x.g; const cep = Object.keys(g.cepages || {}).filter((k) => num(g.cepages[k]) > 0).map((k) => ((db.lists.cepages || []).find((c) => c.id === k) || {}).label || '');
      return (<div key={x.cle} className="grid gap-3 rounded-md border border-line p-3" data-reception-lot={i} data-champ={`lotsPlus.${i}`}>
        <div className="flex flex-wrap items-center gap-2"><b><span>Lot</span> <span className="num">{i + 2}</span></b>{b.error ? <span title={b.error}><Chip tone="warn">à compléter</Chip></span> : <Chip tone="ok">complet</Chip>}<span className="flex-1" />{lecture ? null : <Btn size="sm" kind="ghost" onClick={() => setL((M) => M.filter((y) => y.cle !== x.cle))} aria-label={`Retirer le lot ${i + 2}`} data-reception-lot-retirer={i}>✕</Btn>}</div>
        <G><Field label="Code du lot" champ={`lotsPlus.${i}.code`}><TI value={g.code || ''} onChange={(v) => updG(x.cle, { code: v })} aria-label={`Code du lot ${i + 2}`} data-reception-lot-code={i} /></Field>
          <Field label="Désignation"><TI value={g.designation || ''} onChange={(v) => updG(x.cle, { designation: v })} aria-label={`Désignation du lot ${i + 2}`} /></Field></G>
        <CodifCode db={db} Rd={Rd} type="reprise" f={receptionLotForm(f, x)} upd={(p) => updG(x.cle, p)} old={null} />
        <FlaconsEditor db={db} f={g} upd={(p) => updG(x.cle, p)} lecture={lecture} prefixe={`lotsPlus.${i}.`} />
        {(() => { const c = champsDe(x); return c ? <FormCfgCtx.Provider value={c.cfgv}><div role="group" aria-label={`Champs ajoutés du lot ${i + 2}`} data-reception-lot-champs={i}><ChampsPerso defs={cfg.perso} tous={cfg.perso} f={c.g} upd={(p) => updG(x.cle, p)} type="reprise" /></div></FormCfgCtx.Provider> : null; })()}
        <div className="flex flex-wrap items-center gap-2 text-sm" data-reception-lot-vin={i}><span className="text-ink2">Vin :</span><QChip id={g.qualifId || 'conv'} /><span translate="no">{[millesimeAffiche(millesimeSaisi(g.millesime) || 'NV'), cep.join(', ')].filter(Boolean).join(' · ')}</span>
          {lecture ? null : <Btn size="sm" onClick={() => onDetail(x.cle)} data-reception-lot-detail={i}>✎ Vin de ce lot…</Btn>}</div>
        {b.error ? <div className="help">{b.error}</div> : null}
      </div>); })}
    {lecture ? null : <div><Btn size="sm" onClick={() => setL((M) => (M.length + 1 >= RECEPTION_LOTS_MAX ? M : [...M, receptionLotNouveau(f)]))} data-reception-lot-ajouter="">＋ Autre lot</Btn>
      {L.length ? null : <span className="help ml-2">Plusieurs vins sur le même bon : date, partenaire et origine sont communs, chaque lot a son n°, son vin et ses flacons.</span>}</div>}
  </div>);
}
