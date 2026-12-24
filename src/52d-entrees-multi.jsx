/* ============ ENTRÉE DE VIN ET REPRISE DE STOCK DANS PLUSIEURS CONTENANTS (0.73.0-alpha.1) ============
   0.74.0-alpha.1 : RepriseRattacheNotice — n° de lot déjà enregistré par une entrée de vin : le vin rejoint ce lot (repriseLotRattachable).
   Moteur : 31c-entrees-multi.js. Lignes de contenants supplémentaires (`f.autres = [{ contenantId, volL, code }]`) sous le premier
   contenant du formulaire, case « Un lot par contenant » (`f.lotParContenant`, décochée = un seul lot réparti). Seulement à la saisie
   d'une nouvelle opération ; une opération déjà enregistrée d'un lot réparti se corrige contenant par contenant.
   0.75.0-alpha.1 : « ⤒ Plein » à côté du volume de chaque contenant (16jc-remplir-cuves, 52e-remplir). */
// 0.198.0-alpha.1 (audit E-m7) : aucun contenant enregistré — la liste des cuves est vide, le contenant se crée sans quitter la réception
function ContCreerLien({ onCree }) {
  const { db } = useApp(); const lect = useLectureSeule('cuverie'); const [ouvert, setOuvert] = useState(false);
  if (!ouvert && (lect || (db.contenants || []).some((c) => c.statut !== 'archive'))) return null;
  return (<div className="mt-1 text-sm" data-cont-creer=""><span>Aucun contenant enregistré.</span>{' '}<button type="button" className="linkish" onClick={() => setOuvert(true)} data-cont-creer-btn="">＋ Créer un contenant</button>
    {ouvert ? <ContForm onClose={() => setOuvert(false)} onCree={onCree} /> : null}</div>);
}
function RepriseAutres({ db, Rd, f, setF }) {
  const L = Array.isArray(f.autres) ? f.autres : [];
  const setL = (fn) => setF((x) => ({ ...x, autres: fn(Array.isArray(x.autres) ? x.autres : []) }));
  const code0 = String(f.code || '').trim();
  const ajouter = () => setL((a) => [...a, { contenantId: '', volL: '', code: f.lotParContenant && code0 ? repriseCodeSerie(code0, a.length + 2) : '' }]);
  const parCont = (v) => setF((x) => ({ ...x, lotParContenant: v, autres: (x.autres || []).map((a, i) => ({ ...a, code: v && !String(a.code || '').trim() && String(x.code || '').trim() ? repriseCodeSerie(String(x.code).trim(), i + 2) : a.code })) }));
  const [datesOuv, setDatesOuv] = useState(false); const dates = datesOuv || L.some((a) => a.date); // 0.181.0-alpha.1 : date propre à un contenant
  const total = num(f.volL) + sum(L, (a) => num(a.volL));
  return (
    <div className="space-y-2" data-reprise-autres="">
      {L.length ? <>
        <div className="hidden grid-cols-[1fr_8rem_auto_auto] gap-2 text-xs text-ink2 sm:grid" aria-hidden="true"><span>Autre contenant</span><span>Volume (hL)</span><span /><span /></div>
        {L.map((a, i) => (
          <div key={i} className="grid items-end gap-2 sm:grid-cols-[1fr_8rem_auto_auto]" data-reprise-autre={i}>
            <div data-champ={`autres.${i}.contenantId`}><SI value={a.contenantId} onChange={(v) => setL((x) => x.map((y, j) => (j === i ? { ...y, contenantId: v } : y)))} placeholder="Contenant…" options={contOptions(db)} aria-label={`Contenant n° ${i + 2}`} /></div>
            <div data-champ={`autres.${i}.volL`}><VI value={a.volL} onChange={(v) => setL((x) => x.map((y, j) => (j === i ? { ...y, volL: v } : y)))} aria-label={`Volume du contenant n° ${i + 2} (hL)`} /></div>
            {Rd ? <RemplirPlein db={db} Rd={Rd} lignes={repriseRemplirLignes(f)} i={i + 1} onRemplir={(v) => setL((x) => x.map((y, j) => (j === i ? { ...y, volL: v } : y)))} /> : <span />}
            <Btn size="sm" kind="ghost" onClick={() => setL((x) => x.filter((_, j) => j !== i))} aria-label={`Retirer le contenant n° ${i + 2}`}>✕</Btn>
            {dates ? <div className="sm:col-span-4" data-champ={`autres.${i}.date`}><Field label={`Date du contenant n° ${i + 2}`}><DI value={a.date || f.date} onChange={(v) => setL((x) => x.map((y, j) => (j === i ? { ...y, date: v && v !== f.date ? v : '' } : y)))} aria-label={`Date du contenant n° ${i + 2}`} data-reprise-autre-date={i} /></Field></div> : null}
            {f.lotParContenant ? <div className="sm:col-span-4" data-champ={`autres.${i}.code`}><Field label={`Code du lot du contenant n° ${i + 2}`}><TI value={a.code || ''} onChange={(v) => setL((x) => x.map((y, j) => (j === i ? { ...y, code: v } : y)))} aria-label={`Code du lot du contenant n° ${i + 2}`} data-reprise-autre-code={i} /></Field></div> : null}
          </div>
        ))}
      </> : null}
      <div className="flex flex-wrap items-center gap-3">
        <Btn size="sm" onClick={ajouter} data-reprise-autre-ajouter="">＋ Autre contenant</Btn>
        {L.length ? <span className="text-sm text-ink2"><span className="num">{L.length + 1}</span> <span>contenants</span> · <span className="num">{fmtL(total)}</span></span> : null}
        {L.length ? <Btn size="sm" kind="ghost" onClick={() => { if (dates) setL((a) => a.map((y) => ({ ...y, date: '' }))); setDatesOuv(!dates); }} data-reprise-dates={dates ? 'oui' : 'non'}>{dates ? 'Même date pour tous' : 'Une date par contenant'}</Btn> : null}
      </div>
      {L.length ? <div><span data-reprise-par-contenant=""><Check checked={!!f.lotParContenant} onChange={parCont} label="Un lot par contenant (codes en série)" /></span>
        <span className="help block">{f.lotParContenant ? 'Chaque contenant reçoit son propre lot, aux mêmes caractéristiques ; le code proposé suit celui du premier, modifiable.' : 'Un seul lot, réparti dans ces contenants : même code, mêmes caractéristiques, un volume par contenant.'}</span></div> : null}
    </div>
  );
}
// rappel dans une opération déjà enregistrée d'un lot réparti
function RepriseRepartieNotice({ db, old }) {
  if (!old || old.type !== 'reprise') return null; const S = repriseSoeurs(db, old); if (!S.length) return null;
  return <Notice tone="info" title="Lot réparti dans plusieurs contenants"><div data-reprise-repartie="">Les caractéristiques du lot corrigées ici s’appliquent à tous ses contenants ; le contenant et le volume ne concernent que celui-ci.</div><div><span>Autres contenants du lot :</span> <span translate="no">{S.map((o) => contName(db, o.contenantId)).join(', ')}</span></div></Notice>;
}
// 0.74.0-alpha.1 : code d'un lot existant (entrée de vin / reprise) saisi → le vin rejoindra ce lot, divisé en une cuve de plus
function RepriseRattacheNotice({ db, f, old }) {
  const x = useMemo(() => (!old && f.kind === 'vin' && String(f.code || '').trim() ? repriseLotRattachable(db, f.code, f.date, codifStadePourOp(db, 'reprise', f)) : null), [db, f.code, f.date, f.kind, f.sousType, old]);
  if (!x) return null;
  return <Notice tone="info" title="Lot déjà enregistré : le vin rejoindra ce lot"><div data-reprise-rattache={x.lot.id}><span>Ce code est celui du lot</span> <b translate="no">{repriseRattachTexte(db, x)}</b>. <span>Un même lot peut être divisé en plusieurs cuves : ce contenant s’ajoute à ce lot, dont les caractéristiques (partenaire, revendication, cépages, crus, millésime, désignation) sont reprises.</span></div></Notice>;
}
