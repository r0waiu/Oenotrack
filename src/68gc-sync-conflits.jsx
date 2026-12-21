/* ============ JOURNAL DES CONFLITS DÉTAILLÉ (0.156.0-alpha.1) — moteur : 32e-sync-conflits-detail.js
   Chaque conflit : élément identifié (cuve, lot, volume, n° de bon), version gardée et autre version avec l'appareil et l'heure, différences
   champ par champ, lien pour ouvrir l'élément ; filtres par type, par date et texte ; actions sur une sélection. */
const CONFLITS_PAGE = 50;
function SyncConflitsJournal() {
  const { db, act, confirm, openOp, showLot, showCont, showFini, setTab } = useApp(); const conflits = (db.meta && db.meta.syncConflits) || [];
  const [type, setType] = useState(''); const [du, setDu] = useState(''); const [au, setAu] = useState(''); const [q, setQ] = useState('');
  const [choix, setChoix] = useState(() => new Set()); const [ouverts, setOuverts] = useState(() => new Set()); const [nb, setNb] = useState(CONFLITS_PAGE);
  const V = useMemo(() => syncConflitsFiltrer(conflits, { type, du, au, q }), [conflits, type, du, au, q]);
  const types = useMemo(() => syncConflitsTypes(conflits), [conflits]); const rep = useMemo(() => syncConflitsRepetes(conflits), [conflits]);
  if (!conflits.length) return null;
  const choisis = [...choix].filter((i) => i < conflits.length); const tousVus = V.length > 0 && V.every(({ i }) => choix.has(i));
  const basculer = (i) => setChoix((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  const toutChoisir = () => setChoix((s) => { const n = new Set(s); if (tousVus) V.forEach(({ i }) => n.delete(i)); else V.forEach(({ i }) => n.add(i)); return n; });
  const garder = () => { const r = act((d) => syncConflitsGarderLot(d, choisis), `${choisis.length} conflit(s) retiré(s) du journal.`); if (r && r.ok) setChoix(new Set()); };
  const reprendre = async () => {
    if (!(await confirm({ title: `Reprendre l’autre version pour ${choisis.length} conflit(s) ?`, body: 'La version écartée remplace la version actuelle de chaque élément choisi (une fois par élément). Les modifications faites depuis sur ces éléments seront remplacées.', ok: 'Reprendre l’autre version', danger: true }))) return;
    const r = act((d) => syncConflitsReprendreLot(d, choisis), 'Autre version reprise.'); if (r && r.ok) setChoix(new Set());
  };
  const ouvrir = (o) => { if (!o) return; if (o.kind === 'op') openOp(o.type, null, o.id); else if (o.kind === 'lot') showLot(o.id); else if (o.kind === 'cont') showCont(o.id); else if (o.kind === 'fini') showFini(o.id); else if (o.kind === 'module') setTab(o.tab, o.sub || undefined); };
  const detail = (i) => setOuverts((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  return (<div className="card p-4" data-sync-conflits={conflits.length}>
    <details className="sync-guide"><summary>Journal des conflits ({conflits.length})</summary>
      <p className="text-xs text-ink2 mt-1">Un conflit : le même élément modifié sur deux appareils avant qu’ils se synchronisent. La version la plus récente a été gardée ; l’autre est conservée ici pour la reprendre si besoin.</p>
      <div className="flex flex-wrap items-end gap-2 mt-2" data-conflits-filtres="">
        <Field label="Type"><ListeSelect className="inp" value={type} onChange={(e) => { setType(e.target.value); setNb(CONFLITS_PAGE); }} aria-label="Type d’élément" data-conflits-type=""><option value="">Tous ({conflits.length})</option>{types.map((x) => <option key={x.id} value={x.id}>{x.label} ({x.nb})</option>)}</ListeSelect></Field>
        <Field label="Du"><input type="date" className="inp" value={du} onChange={(e) => setDu(e.target.value)} aria-label="Conflits du" data-conflits-du="" /></Field>
        <Field label="Au"><input type="date" className="inp" value={au} onChange={(e) => setAu(e.target.value)} aria-label="Conflits au" data-conflits-au="" /></Field>
        <Field label="Rechercher"><TI value={q} onChange={setQ} placeholder="Nom, code, appareil…" aria-label="Rechercher un conflit" data-conflits-q="" /></Field>
      </div>
      <div className="flex flex-wrap items-center gap-2 mt-2" data-conflits-actions="">
        <span data-conflits-tout=""><Check checked={tousVus} onChange={toutChoisir} label={`Tout choisir (${V.length})`} /></span>
        {choisis.length ? <><Btn size="sm" onClick={garder} data-conflits-garder="">✓ Garder tel quel ({choisis.length})</Btn>
        <Btn size="sm" onClick={reprendre} data-conflits-reprendre="">Reprendre l’autre version ({choisis.length})</Btn></> : <span className="text-xs text-ink2">Cochez des conflits pour les traiter ensemble.</span>}
      </div>
      <ul className="sauv-list mt-2">{V.slice(0, nb).map(({ c, i }) => { const dt = syncConflitDetail(db, c); const vt = syncConflitVersionTexte(c); const n = rep[`${c.cle}|${c.id}`] || 1; const ouvert = ouverts.has(i);
        return (<li key={i} className="block" data-conflit={i} data-conflit-type={syncConflitType(c)}>
          <div className="flex flex-wrap items-start gap-2">
            <span data-conflit-choisir={i}><Check checked={choix.has(i)} onChange={() => basculer(i)} label="" aria-label={`Choisir le conflit ${dt.titre}`} /></span>
            <div className="min-w-0 flex-1">
              <div className="text-sm"><span className="text-xs text-ink2">{fmtQuand(c.date)}</span> · {dt.type} · <b translate="no">{dt.titre}</b>{n > 1 ? <Chip className="ml-1" data-conflit-repete={n}>{`${n} fois`}</Chip> : null}{!dt.present ? <Chip tone="warn" className="ml-1">retiré depuis</Chip> : null}</div>
              {dt.precisions.length ? <div className="text-xs text-ink2" data-conflit-precisions="">{dt.precisions.map((p, k) => <React.Fragment key={k}>{k ? ' · ' : ''}<span>{p}</span></React.Fragment>)}</div> : null}
              <div className="text-xs" data-conflit-version="">{c.nature === 'doublon' ? 'code en double : renommez l’un des deux' : c.nature === 'restauration' ? 'retiré ailleurs mais encore utilisé : remis dans la liste' : <><span>Gardée :</span> <span data-conflit-garde-par="">{vt.garde}</span>{vt.leGarde ? <> <span>{`(modifiée le ${vt.leGarde})`}</span></> : null}<span> · </span><span>Écartée :</span> <span data-conflit-autre-par="">{vt.autre}</span>{vt.leAutre ? <> <span>{`(modifiée le ${vt.leAutre})`}</span></> : null}</>}</div>
            </div>
            <span className="flex flex-wrap gap-1">
              {dt.differences.length ? <Btn size="sm" kind="ghost" aria-expanded={ouvert} onClick={() => detail(i)} data-conflit-voir={i}>{ouvert ? 'Masquer les différences' : `Voir les différences (${dt.differences.length})`}</Btn> : null}
              {dt.ouvrir && dt.present ? <Btn size="sm" onClick={() => ouvrir(dt.ouvrir)} data-conflit-ouvrir={i}>Ouvrir</Btn> : null}
              {c.autre != null ? <Btn size="sm" onClick={() => act((d) => syncConflitsReprendreLot(d, [i]), 'Autre version reprise.')} data-conflit-reprendre={i}>Reprendre l’autre version</Btn> : null}
              <Btn size="sm" kind="ghost" aria-label="Retirer du journal" onClick={() => act((d) => syncConflitsGarderLot(d, [i]))} data-conflit-retirer={i}>✕</Btn>
            </span>
          </div>
          {ouvert ? <table className="tbl mt-1 text-xs" data-conflit-detail={i}><thead><tr><th>Champ modifié</th><th>Version gardée</th><th>Version écartée</th></tr></thead>
            <tbody>{dt.differences.map((x) => <tr key={x.cle} data-conflit-champ={x.cle}><td>{x.libelle}</td><td translate="no" data-conflit-garde="">{x.garde}</td><td translate="no" data-conflit-autre="">{x.autre}</td></tr>)}</tbody></table> : null}
        </li>); })}</ul>
      {V.length > nb ? <Btn size="sm" onClick={() => setNb(nb + CONFLITS_PAGE)} data-conflits-plus="">{`Afficher plus (${V.length - nb})`}</Btn> : null}
      {!V.length ? <div className="text-sm text-ink2">Aucun conflit pour ces critères.</div> : null}
    </details>
  </div>);
}
