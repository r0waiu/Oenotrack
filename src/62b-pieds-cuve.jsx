/* ============ PIEDS DE CUVE (0.69.0-alpha.1) — Vinification › Opérations & Assemblages › « 🧫 Pieds de cuve » ============
   Levures (FA) et bactéries lactiques (FML) : création (préparation avec son protocole), étapes du protocole (réhydratation, acclimatation
   à l'alcool, 1re et 2e multiplication : opérations « alimentation »), ensemencement de la cuve (ajout d'intrants qui incorpore le pied). */
function PiedsCuveVue() {
  const { db, R, camp } = useApp(); const lect = useLectureSeule('ops'); const [org, setOrg] = useState(''); const [form, setForm] = useState(null); const [voir, setVoir] = useState(null);
  const L = useMemo(() => piedsCuve(db, R, org), [db, R, org]);
  const nouveau = (o) => setForm({ type: 'preparation', preset: { ptype: PIED_ORGANISMES[o].ptype, pied: { protocole: piedProtocolesDe(o).find((x) => x.id.endsWith('_pied')).id } } });
  return (<div data-pieds-cuve="">
    <Aide id="pieds-cuve" titre="Pieds de cuve">Préparez ici les levures de la fermentation alcoolique et les bactéries de la fermentation malolactique : choisissez le protocole, notez chaque étape (réhydratation, acclimatation à l’alcool, 1re et 2e multiplication), puis ensemencez la cuve par un ajout d’intrants qui incorpore le pied. Les protocoles proposés sont des trames usuelles, à vérifier avec la fiche technique du fournisseur.</Aide>
    <Sec title="Pieds de cuve" right={lect || camp.figee ? null : <span className="flex flex-wrap gap-2"><Btn kind="primary" onClick={() => nouveau('fa')} data-pied-nouveau="fa">＋ Pied de cuve levurien (FA)</Btn><Btn onClick={() => nouveau('fml')} data-pied-nouveau="fml">＋ Pied de cuve malolactique (FML)</Btn></span>}>
      <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label="Organismes">{[['', 'Tous'], ['fa', 'Levures (FA)'], ['fml', 'Bactéries (FML)']].map(([v, l]) => <button key={v} type="button" className={cx('opr-tog', org === v && 'on')} aria-pressed={org === v} onClick={() => setOrg(v)} data-pied-filtre={v || 'tous'}>{l}</button>)}</div>
      <TblCartes rows={L} empty="Aucun pied de cuve." onRow={(p) => setVoir(p.id)} cols={[
        { h: 'Pied de cuve', r: (p) => <span><b translate="no">{p.code}</b> <span className="text-xs text-ink2">{PIED_ORGANISMES[p.organisme].court}</span></span> },
        { h: 'Protocole', r: (p) => (p.av.protocole ? p.av.protocole.label : '—') },
        { h: 'Étapes', r: (p) => <span className="flex flex-wrap items-center gap-1" data-pied-etapes={p.id}>{p.av.etapes.map((e) => <Chip key={e.id} tone={e.op ? 'ok' : ''} title={e.op ? fmtDate(e.op.date) : 'à faire'}>{e.op ? '✓ ' : ''}{e.label}</Chip>)}</span> },
        { h: 'Statut', r: (p) => <span data-pied-statut={p.av.statut}><Chip tone={PIED_STATUTS[p.av.statut][0]}>{PIED_STATUTS[p.av.statut][1]}</Chip></span> },
        { h: 'Préparé le', r: (p) => <span className="num">{fmtDate(p.date)}</span> }, { h: 'Disponible', cls: 'r', r: (p) => <b className="num">{litres(p.remaining)}</b> },
        { h: '', r: (p) => <Btn size="sm" onClick={(e) => { e.stopPropagation(); setVoir(p.id); }}>Ouvrir</Btn> }]} />
    </Sec>
    {form ? <OpForm type={form.type} editId={form.editId} preset={form.preset} onClose={() => setForm(null)} /> : null}
    {voir ? <PiedSheet prepId={voir} onClose={() => setVoir(null)} /> : null}
  </div>);
}
function PiedSheet({ prepId, onClose }) {
  const { db, R, act, confirm } = useApp(); const lect = useLectureSeule('ops'); const [form, setForm] = useState(null); const [opF, setOpF] = useState(null);
  const p = R.preps[prepId]; if (!p) return <Sheet title="Pied de cuve introuvable" onClose={onClose}><Empty>Ce pied de cuve n’existe plus.</Empty></Sheet>;
  const av = piedAvancement(db, R, prepId); const org = PIED_ORGANISMES[piedOrganismeDe(p.ptype)]; const suivi = levainSuivi(db, prepId); const op0 = piedOp(db, prepId);
  const suppr = async (o) => { if (await confirm({ title: 'Supprimer cette étape ?', body: `Étape « ${piedEtapeLabel(o.etape)} » du ${fmtDate(o.date)}.`, ok: 'Supprimer', danger: true })) act((d) => opDelete(d, o.id), 'Étape supprimée.'); };
  return (<Sheet wide title={<span><span aria-hidden="true">{`${org.icone} `}</span><span>Pied de cuve</span> <span translate="no">{p.code}</span></span>} sub={`${org.label} · ${qLabel(p.qualif)} · préparé le ${fmtDate(p.date)} · disponible ${litres(p.remaining)}`} onClose={onClose}>
    <div data-pied={prepId}>
      <Sec title={av.protocole ? av.protocole.label : 'Protocole'}>
        {av.protocole ? <p className="help mb-2">{av.protocole.aide} <span className="text-warn">(à vérifier)</span></p> : null}
        <ol className="grid gap-2" data-pied-protocole-etapes="">{av.etapes.map((e, i) => <li key={e.id} className="flex flex-wrap items-center gap-2" data-pied-etape-ligne={e.id}>
          <Chip tone={e.op ? 'ok' : av.prochaine && av.prochaine.id === e.id ? 'warn' : ''}>{i + 1}. {e.label}</Chip>
          {e.op ? <span className="text-sm">{`fait le ${fmtDate(e.op.date)}`}{e.op.heure ? <span>{` à ${e.op.heure}`}</span> : null}</span> : lect ? <span className="text-sm text-ink2">à faire</span> : <Btn size="sm" kind={av.prochaine && av.prochaine.id === e.id ? 'primary' : undefined} onClick={() => setForm({ preset: { etape: e.id } })} data-pied-saisir={e.id}>Saisir l’étape</Btn>}
        </li>)}
          <li className="flex flex-wrap items-center gap-2" data-pied-etape-ligne="ensemencement"><Chip tone={av.ensemencements.length ? 'ok' : ''}>{av.etapes.length + 1}. Ensemencement de la cuve</Chip>
            {av.ensemencements.length ? <span className="flex flex-wrap gap-x-2 text-sm">{av.ensemencements.map((u, i) => <span key={i}>{`${fmtDate(u.date)} · ${litres(u.volL)} · `}<LotLink id={u.lotId} /></span>)}</span> : null}
            {lect || p.remaining <= 0.05 ? null : <Btn size="sm" kind={!av.prochaine ? 'primary' : undefined} onClick={() => setOpF({ type: 'intrant', preset: { prepUses: [{ prepId, volL: String(r2(p.remaining)) }], motif: org.id === 'fa' ? 'Ensemencement en levures' : 'Ensemencement en bactéries lactiques' } })} data-pied-ensemencer="">Ensemencer une cuve…</Btn>}</li>
        </ol>
      </Sec>
      <Sec title="Journal du pied de cuve" right={lect ? null : <Btn size="sm" onClick={() => setForm({ preset: { etape: 'alimentation' } })}>＋ Relevé ou alimentation</Btn>}>
        <Tbl rows={suivi} empty="Aucune étape saisie." cols={[{ h: 'Date', r: (o) => <span className="num">{fmtDate(o.date)}{o.heure ? ` ${o.heure}` : ''}</span> }, { h: 'Étape', r: (o) => piedEtapeLabel(o.etape) },
          { h: 'Relevés', r: (o) => { const m = o.mesures || {}; return [hasNum(m.tempReleve) ? `${fmt(m.tempReleve, 1)} °C` : '', hasNum(m.densite) ? `densité ${fmt(m.densite, 3)}` : '', hasNum(m.populationMml) ? `${fmt(m.populationMml)} M/mL` : '', hasNum(m.viabilitePct) ? `viabilité ${fmt(m.viabilitePct)} %` : ''].filter(Boolean).join(' · ') || '—'; } },
          { h: '', r: (o) => (lect || isLocked(db, o.date) ? null : <div className="flex gap-1"><Btn size="sm" onClick={() => setForm({ editId: o.id })}>Modifier</Btn><Btn size="sm" kind="danger" onClick={() => suppr(o)}>Supprimer</Btn></div>) }]} />
      </Sec>
      {op0 && !lect ? <div className="mt-2"><Btn size="sm" onClick={() => setOpF({ editId: op0.id })}>✎ Modifier la préparation</Btn></div> : null}
    </div>
    {form ? <AlimentationForm prepId={prepId} editId={form.editId || null} preset={form.preset} onClose={() => setForm(null)} /> : null}
    {opF ? <OpForm type={opF.type} editId={opF.editId} preset={opF.preset} onClose={() => setOpF(null)} /> : null}
  </Sheet>);
}
