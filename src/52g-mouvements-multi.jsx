/* ============ MOUVEMENTS MULTIPLES ET OPÉRATIONS LIÉES DANS LES FORMULAIRES (0.102.0-alpha.1 — lot 4 de l'audit des opérations) ============
   – MouvsAutres : « Autres mouvements » d'un transfert, d'un soutirage, d'un débourbage (mise en fût, ouillage, relogement) : une source
     vers plusieurs contenants, plusieurs contenants vers un seul, ou en série ; volumes proposés « remplir chaque contenant » ;
   – EnvoiChamps : destination facultative d'une filtration, d'une centrifugation ou d'un passage au froid ;
   – RepartitionEditor : autres cuves d'un assemblage (le reste demeure dans la cuve de destination) ;
   – LiesNotice, LieeNotice : ce que l'opération crée (lies récupérées, transferts liés), opération créée par une autre.
   Moteur : 16je-operations-liees.js. */

// choix de plusieurs contenants à la fois (douze fûts à remplir, dix fûts à vider)
function MouvContsSheet({ db, Rd, mode, exclus, ouillage, onOk, onClose }) {
  const [q, setQ] = useState(''); const [sel, setSel] = useState([]); const [vides, setVides] = useState(mode === 'vers' && !ouillage); // 0.198.0-alpha.1 (audit E-M8) : un fût à ouiller n'est jamais vide
  const ex = new Set(exclus || []);
  const lignes = useMemo(() => {
    if (mode === 'vers') return contenantsTries(db, db.contenants.filter((c) => c.statut !== 'archive' && !ex.has(c.id))).map((c) => { const v = remplirContenu(Rd, c.id); return { id: c.id, nom: c.nom, info: `${fmtL(v)} / ${fmtL(c.volMax)}`, vide: !(v > 0.5) }; });
    const ordre = contenantsTries(db, db.contenants).map((c) => c.id);
    return Object.values(Rd.portions).filter((p) => p.vol > 0.5 && !ex.has(p.id)).sort((a, b) => ordre.indexOf(a.contenantId) - ordre.indexOf(b.contenantId)).map((p) => ({ id: p.id, nom: contName(db, p.contenantId), info: `${(Rd.lots[p.lotId] || {}).code || ''} · ${fmtL(p.vol)}`, vide: false }));
  }, [db, Rd, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const t = norm(q).trim(); const vus = lignes.filter((l) => (!t || norm(`${l.nom} ${l.info}`).includes(t)) && (mode !== 'vers' || !vides || l.vide));
  const bascule = (id) => setSel((S) => (S.includes(id) ? S.filter((x) => x !== id) : [...S, id]));
  return (
    <Sheet title={mode === 'vers' ? 'Contenants de destination' : 'Contenants à vider'} sub={mode === 'vers' ? 'Un mouvement est ajouté pour chaque contenant coché, depuis la même source.' : 'Un mouvement est ajouté pour chaque contenant coché, vers la même destination.'} onClose={onClose}
      footer={<><Btn onClick={onClose}>Annuler</Btn><Btn kind="primary" disabled={!sel.length} onClick={() => { onOk(lignes.filter((l) => sel.includes(l.id)).map((l) => l.id)); onClose(); }} data-mouv-conts-ok="">{`＋ Ajouter (${sel.length})`}</Btn></>}>
      <div className="grid gap-2" data-mouv-conts={mode}>
        <div className="flex flex-wrap items-center gap-3"><input className="inp" style={{ maxWidth: 280 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un contenant…" aria-label="Rechercher un contenant" />
          {mode === 'vers' ? <Check checked={vides} onChange={setVides} label="Seulement les contenants vides" /> : null}
          <Btn size="sm" kind="ghost" onClick={() => setSel(uniq([...sel, ...vus.map((l) => l.id)]))} data-mouv-conts-tout="">Tout cocher</Btn></div>
        {vus.length ? <div className="grid gap-1" style={{ maxHeight: '50vh', overflowY: 'auto' }}>{vus.map((l) => (
          <label key={l.id} className="check-l flex items-center gap-2 rounded-md border border-line px-2 py-1 text-sm" data-mouv-cont={l.id}><input type="checkbox" className="h-4 w-4" style={{ accentColor: 'var(--accent)' }} checked={sel.includes(l.id)} onChange={() => bascule(l.id)} />
            <b translate="no">{l.nom}</b><span className="num text-ink2" translate="no">{l.info}</span></label>))}</div> : <p className="help">Aucun contenant ne correspond.</p>}
      </div>
    </Sheet>
  );
}

function MouvsAutres({ db, Rd, type, ouillage, f, setF, lignesB, sim, lecture, principalKo, RdDe, pieces, setPieces }) {
  const M = Array.isArray(f.mouvs) ? f.mouvs : []; const [choix, setChoix] = useState(null); const [msg, setMsg] = useState('');
  // 0.173.0-alpha.1 : date et heure propres à chaque mouvement ; volumes et cuves lus à la date de la ligne
  const TD = useLignesDatees(f, M); const RdM = (m) => (RdDe ? RdDe(ligneDate(f, m)) : Rd);
  const proposer = (x, cles) => { let y = x; (cles || []).forEach((cle) => { const i = (y.mouvs || []).findIndex((m) => m.cle === cle); if (i < 0 || hasNum(y.mouvs[i].volL)) return; const r = mouvVolPropose(db, RdM(y.mouvs[i]), y, i); if (r.volL) y = { ...y, mouvs: y.mouvs.map((m, k) => (k === i ? { ...m, volL: r.volL } : m)) }; }); return y; };
  // source déjà entièrement prise par le premier mouvement (volume proposé d'office) : ajouter une destination répartit de nouveau la source
  const repartir = (y, cles) => { const p = y.portionId ? Rd.portions[y.portionId] : null; if (!p || !(num(y.volL) >= p.vol - 0.5)) return y; if (!(y.mouvs || []).some((m) => cles.includes(m.cle) && m.lie === 'source' && m.destId && !hasNum(m.volL))) return y; if ((y.mouvs || []).some((m) => m.lie !== 'source')) return y; const g = mouvRemplirTout(db, Rd, y); return { ...y, volL: g.volL || y.volL, mouvs: g.mouvs }; };
  const maj = (cle, patch, prop) => setF((x) => { const y = { ...x, mouvs: (Array.isArray(x.mouvs) ? x.mouvs : []).map((m) => (m.cle === cle ? { ...m, ...patch } : m)) }; return prop ? repartir(proposer(y, [cle]), [cle]) : y; });
  const ajouter = (lie, patchs) => setF((x) => { const nv = (patchs && patchs.length ? patchs : [{}]).map((p) => mouvLigneVide(lie, p)); const y = { ...x, mouvs: [...(Array.isArray(x.mouvs) ? x.mouvs : []), ...nv].slice(0, MOUV_MAX) }; return repartir(proposer(y, nv.map((m) => m.cle)), nv.map((m) => m.cle)); });
  const retirer = (cle) => setF((x) => ({ ...x, mouvs: (x.mouvs || []).filter((m) => m.cle !== cle) }));
  const remplir = () => { const r = mouvRemplirTout(db, Rd, f); setF((x) => ({ ...x, volL: r.volL, mouvs: r.mouvs })); setMsg(r.n ? `${r.n} volume(s) proposé(s) : chaque contenant de destination est rempli tant que la source le permet.` : 'Aucun volume à proposer : choisissez d’abord les sources et les destinations.'); };
  const pertesCols = (Array.isArray(f.pertes) ? f.pertes : []).map((p, k) => ({ p, k })).filter((x) => x.p.typeId);
  const perteNom = (id) => ((db.lists.typesPerte || []).find((x) => x.id === id) || {}).label || 'Pertes';
  const L = mouvLignes(f); const nb = mouvRemplis(f).length;
  // ce qui reste dans chaque source après tous les mouvements de la saisie
  const restes = useMemo(() => { const m = {}; const der = {}; L.forEach((l) => { if (!l.portionId) return; m[l.portionId] = (m[l.portionId] || 0) + Math.max(0, num(l.volL)); const d = l.i < 0 ? f.date : ligneDate(f, M[l.i]); if (!der[l.portionId] || d > der[l.portionId]) der[l.portionId] = d; }); return Object.keys(m).map((pid) => { const p = (RdDe ? RdDe(der[pid]) : Rd).portions[pid]; return p ? { pid, nom: contName(db, p.contenantId), reste: p.vol - m[pid] } : null; }).filter(Boolean); }, [f, Rd, RdDe]); // eslint-disable-line react-hooks/exhaustive-deps
  const dejaDests = [f.destId, ...M.map((m) => mouvDest(f, m))].filter(Boolean); const dejaSrc = [f.portionId, ...M.map((m) => mouvSrc(f, m))].filter(Boolean);
  const totRepris = sum(L, (l) => Math.max(0, num(l.volL))); const totRecu = sum(L, (l) => Math.max(0, num(l.volL) - l.pertesL));
  return (
    <div className="grid gap-2" data-mouvs={nb} data-champ="mouvs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="lbl" style={{ margin: 0 }}>Autres mouvements{nb ? <span className="num"> ({nb})</span> : null}</span>
        {lecture ? null : <>
          <Btn size="sm" onClick={() => ajouter('source')} title="La même source vers un autre contenant (mise en fût, relogement, ouillage de plusieurs fûts)" data-mouv-ajouter="source">＋ Autre destination</Btn>
          <Btn size="sm" onClick={() => ajouter('dest')} title="Un autre contenant vidé vers la même destination (plusieurs fûts vers une cuve)" data-mouv-ajouter="dest">＋ Autre source</Btn>
          <Btn size="sm" kind="ghost" onClick={() => ajouter('')} title="Un autre mouvement, de sa propre source vers sa propre destination (soutirages en série)" data-mouv-ajouter="serie">＋ Autre mouvement</Btn>
          <Btn size="sm" kind="ghost" disabled={!f.portionId} onClick={() => setChoix('vers')} data-mouv-plusieurs="vers">＋ Plusieurs destinations…</Btn>
          <Btn size="sm" kind="ghost" disabled={!f.destId} onClick={() => setChoix('depuis')} data-mouv-plusieurs="depuis">＋ Plusieurs sources…</Btn></>}
      </div>
      {!M.length ? <p className="help" data-mouvs-aide="">Plusieurs mouvements en une saisie : une cuve vers plusieurs fûts, plusieurs fûts vers une cuve, ou des soutirages en série. Un mouvement est enregistré par ligne, tous ensemble.</p> : null}
      {M.length ? <DatesLignesChoix T={TD} f={f} setF={setF} lecture={lecture} premier="Heure du premier mouvement" onEffacer={() => setF((x) => ({ ...x, mouvs: (x.mouvs || []).map((m) => { const y = { ...m }; delete y.date; delete y.heure; return y; }) }))} /> : null}
      {M.length ? <div className="tblwrap tbl-cartes"><table className="tbl" data-mouvs-table="">
        <thead><tr><th>Source</th><th>Destination</th>{TD.actif ? <><th>Date</th><th>Heure</th></> : null}<th className="th-unite">Volume repris (hL)</th>{pertesCols.map((x) => <th key={`p${x.k}`} className="th-unite"><span translate="no">{perteNom(x.p.typeId)}</span> (hL)</th>)}<th className="r">Reçu</th><th /></tr></thead>
        <tbody>{M.map((m, i) => {
          const y = lignesB.find((z) => z.a.cle === m.cle) || null; const src = mouvSrc(f, m); const dst = mouvDest(f, m); const RL = RdM(m); const p = src ? RL.portions[src] : null;
          const pl = mouvPertes(f, m); const recu = Math.max(0, num(m.volL) - mouvPertesL(pl)); const rg = y ? lignesB.indexOf(y) + 1 : -1; const dep = sim && sim.ok && rg > 0 ? sim.parOp[rg] || [] : [];
          const titre = mouvTitre(db, RL, src, dst); const vide = !src && !dst && !hasNum(m.volL);
          return (<tr key={m.cle} data-mouv={i} data-champ={`mouvs.${i}`}>
            <td className="tc-titre" style={{ minWidth: 200 }}><span className="tc-l">Source</span>{m.lie === 'source'
              ? <span className="flex flex-wrap items-center gap-1 text-sm"><span translate={p ? 'no' : undefined}>{p ? `${contName(db, p.contenantId)} · ${(RL.lots[p.lotId] || {}).code || ''}` : 'même source'}</span>{lecture ? null : <Btn size="sm" kind="ghost" onClick={() => maj(m.cle, { lie: '', portionId: f.portionId || '' })} title="Choisir une autre source pour ce mouvement" aria-label={`Changer la source du mouvement ${i + 2}`}>✎</Btn>}</span>
              : <PortionSelect db={db} Rd={RL} value={m.portionId} onChange={(v) => { const q = RL.portions[v]; maj(m.cle, { portionId: v, ...(m.lie === 'dest' && q && !hasNum(m.volL) ? { volL: String(r2(q.vol)) } : {}) }, true); }} placeholder="Source (cuve · lot)…" />}</td>
            <td style={{ minWidth: 180 }}><span className="tc-l">Destination</span>{m.lie === 'dest'
              ? <span className="flex flex-wrap items-center gap-1 text-sm"><span translate={dst ? 'no' : undefined}>{dst ? contName(db, dst) : 'même destination'}</span>{lecture ? null : <Btn size="sm" kind="ghost" onClick={() => maj(m.cle, { lie: '', destId: f.destId || '' })} title="Choisir une autre destination pour ce mouvement" aria-label={`Changer la destination du mouvement ${i + 2}`}>✎</Btn>}</span>
              : <SI value={m.destId} onChange={(v) => maj(m.cle, { destId: v }, true)} placeholder="Destination…" options={contOptions(db, false, RL)} disabled={lecture} aria-label={`Destination du mouvement ${i + 2}`} />}</td>
            {TD.actif ? <DateLigneCellules f={f} x={m} onChange={(v) => maj(m.cle, v)} lecture={lecture} nom={titre} i={i} absent={!!src && !p} /> : null}
            <td style={{ minWidth: 130 }}><span className="tc-l">Volume repris (hL)</span><span className="flex items-center gap-1"><VI value={m.volL === undefined || m.volL === null ? '' : String(m.volL)} onChange={(v) => maj(m.cle, { volL: v })} disabled={lecture} aria-label={`Volume repris, mouvement ${i + 2}`} data-mouv-vol={i} />
              {lecture ? null : <Btn size="sm" kind="ghost" disabled={!src || !dst} onClick={() => { const r = mouvVolPropose(db, RL, { ...f, mouvs: M.map((z) => (z.cle === m.cle ? { ...z, volL: '' } : z)) }, i); if (r.volL) maj(m.cle, { volL: r.volL }); }} title="Remplir ce contenant (place libre), sans dépasser ce qui reste de la source" aria-label={`Remplir la destination du mouvement ${i + 2}`} data-mouv-plein={i}>⤒</Btn>}</span></td>
            {pertesCols.map((x) => <td key={`p${x.k}`} style={{ minWidth: 96 }}><span className="tc-l"><span translate="no">{perteNom(x.p.typeId)}</span> (hL)</span>{Array.isArray(m.pertesL) ? <span className="num text-sm">{fmtL(mouvPertesL(m.pertesL))}</span> : <VI value={(m.pertes || {})[x.k] === undefined ? '' : String(m.pertes[x.k])} onChange={(v) => maj(m.cle, { pertes: { ...(m.pertes || {}), [x.k]: v } })} disabled={lecture} aria-label={`${perteNom(x.p.typeId)}, mouvement ${i + 2}`} data-mouv-perte={`${i}:${x.k}`} />}</td>)}
            <td className="r num"><span className="tc-l">Reçu</span>{hasNum(m.volL) ? fmtL(recu) : '—'}</td>
            <td className="tc-actions"><span className="flex flex-wrap items-center gap-1">
              {dep.length ? <Chip tone="bad">dépassement</Chip> : null}
              {ouillage && ouillageLignePleine(db, RL, f, m) ? <span data-mouv-plein-deja={i}><Chip title="Écrivez un volume pour l’ouiller quand même.">déjà plein : laissé de côté</Chip></span> : null}
              {y && y.b.error && !vide && !principalKo ? <span data-mouv-erreur={i}><Chip tone="warn" title={y.b.error}>à compléter</Chip></span> : null}
              <OpLigneDocsBtn a={m} pieces={pieces} setPieces={setPieces} lecture={lecture} nom={titre} data={i} />{/* 0.196.0-alpha.1 */}
              {lecture ? null : <Btn size="sm" kind="ghost" onClick={() => retirer(m.cle)} aria-label={`Retirer le mouvement ${titre}`} title="Retirer ce mouvement de la saisie" data-mouv-retirer={i}>✕</Btn>}
            </span></td>
          </tr>); })}</tbody>
        <tfoot><tr><td colSpan={TD.actif ? 4 : 2} className="r"><b>Total de la saisie</b></td><td className="num" data-mouvs-total=""><b>{fmtL(totRepris)}</b></td>{pertesCols.map((x) => <td key={`p${x.k}`} />)}<td className="r num"><b>{fmtL(totRecu)}</b></td><td /></tr></tfoot>
      </table></div> : null}
      {M.length ? <div className="flex flex-wrap items-center gap-2">
        {lecture ? null : <Btn size="sm" onClick={remplir} title="Recalcule tous les volumes : chaque contenant de destination reçoit sa place libre, dans l’ordre des lignes, tant que la source le permet" data-mouv-remplir="">⤒ Remplir chaque contenant</Btn>}
        {restes.map((r) => <span key={r.pid} data-mouv-reste={r.pid}><Chip tone={r.reste < -0.5 ? 'bad' : ''}><span translate="no">{r.nom}</span>{' : '}{r.reste < -0.5 ? <span>{`manque ${fmtL(-r.reste)}`}</span> : <span>{`reste ${fmtL(Math.max(0, r.reste))}`}</span>}</Chip></span>)}
        {msg ? <span className="text-sm text-ink2" role="status" data-mouv-resultat="">{msg}</span> : null}
      </div> : null}
      {M.length ? <p className="help">Un mouvement est enregistré par ligne, dans l’ordre, avec les mêmes contrôles qu’une saisie mouvement par mouvement ; ils restent reliés (correction, annulation et fiche à imprimer en une fois). Les intrants saisis plus bas sont ajoutés dans chaque contenant de destination à la même dose.</p> : null}
      {choix ? <MouvContsSheet db={db} Rd={Rd} mode={choix} ouillage={ouillage} exclus={choix === 'vers' ? [...dejaDests, (Rd.portions[f.portionId] || {}).contenantId].filter(Boolean) : dejaSrc} onClose={() => setChoix(null)}
        onOk={(ids) => { if (choix === 'vers') ajouter('source', ids.map((cid) => ({ destId: cid }))); else ajouter('dest', ids.map((pid) => ({ portionId: pid, volL: Rd.portions[pid] ? String(r2(Rd.portions[pid].vol)) : '' }))); }} /> : null}
    </div>
  );
}

// filtration, centrifugation, froid : le vin traité part dans un autre contenant (facultatif)
function EnvoiChamps({ db, Rd, f, upd, lecture }) {
  const p = f.portionId ? Rd.portions[f.portionId] : null; const pertes = sum(Array.isArray(f.pertes) ? f.pertes : [], (x) => num(x.volL)); const reste = p ? Math.max(0, p.vol - pertes) : 0;
  const options = [{ value: '', label: 'Le vin reste dans son contenant' }, ...contOptions(db, false, Rd).filter((o) => !p || o.value !== p.contenantId)];
  return (
    <div className="grid gap-2" data-envoi={f.envoiDestId ? '1' : '0'}>
      <div className="grid2">
        <Field label="Contenant de destination (facultatif)" champ="envoi.destId" help={f.envoiDestId ? <NiveauAttendu contId={f.envoiDestId} volL={remplirContenu(Rd, f.envoiDestId) + (hasNum(f.envoiVolL) ? num(f.envoiVolL) : reste)} /> : 'Quand le vin traité part dans une autre cuve : un transfert est enregistré avec l’opération.'}>
          <SI plain value={f.envoiDestId || ''} onChange={(v) => upd({ envoiDestId: v, ...(v ? {} : { envoiVolL: '' }) })} options={options} disabled={lecture} aria-label="Contenant de destination" data-envoi-dest="" /></Field>
        {f.envoiDestId ? <Field label="Volume envoyé (hL)" champ="envoi.volL" help={p ? `Vide = tout le contenu (${fmtL(reste)} après les pertes).` : 'Vide = tout le contenu.'}><VI value={f.envoiVolL || ''} onChange={(v) => upd({ envoiVolL: v })} placeholder={p ? fmt(reste / 100, 2) : ''} disabled={lecture} aria-label="Volume envoyé (hL)" data-envoi-vol="" /></Field> : <span aria-hidden="true" />}
      </div>
    </div>
  );
}

// assemblage : autres cuves (le reste demeure dans la cuve de destination)
function RepartitionEditor({ db, Rd, f, upd, tot, lecture }) {
  const L = Array.isArray(f.repartition) ? f.repartition : []; const set = (i, patch) => upd({ repartition: L.map((x, k) => (k === i ? { ...x, ...patch } : x)) });
  const rep = sum(L, (x) => Math.max(0, num(x.volL))); const reste = tot - rep; const pris = [f.destId, ...L.map((x) => x.destId)].filter(Boolean);
  const plein = (i) => { const x = L[i]; if (!x || !x.destId) return; const autres = sum(L.filter((y, k) => k !== i), (y) => Math.max(0, num(y.volL))); const pl = remplirPlace(db, Rd, x.destId, 0); const dispo = Math.max(0, tot - autres); set(i, { volL: String(r2(pl.raison === 'ok' ? Math.min(pl.place, dispo) : dispo)) }); };
  return (
    <div className="grid gap-2" data-repartition={L.length} data-champ="repartition">
      {L.map((x, i) => (
        <div key={i} className="grid items-end gap-2" style={{ gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr) auto auto' }} data-repartition-ligne={i}>
          <Field label={`Autre cuve n° ${i + 1}`} champ={`repartition.${i}.destId`} help={x.destId && hasNum(x.volL) ? <NiveauAttendu contId={x.destId} volL={remplirContenu(Rd, x.destId) + num(x.volL)} /> : ''}><SI value={x.destId} onChange={(v) => set(i, { destId: v })} placeholder="Cuve…" options={contOptions(db).filter((o) => o.value === x.destId || !pris.includes(o.value))} disabled={lecture} aria-label={`Autre cuve n° ${i + 1}`} /></Field>
          <Field label="Volume (hL)" champ={`repartition.${i}.volL`}><VI value={x.volL || ''} onChange={(v) => set(i, { volL: v })} disabled={lecture} aria-label={`Volume de l’autre cuve n° ${i + 1}`} data-repartition-vol={i} /></Field>
          {lecture ? null : <Btn size="sm" disabled={!x.destId} onClick={() => plein(i)} title="Remplir cette cuve (place libre), sans dépasser le volume assemblé" aria-label={`Remplir l’autre cuve n° ${i + 1}`} data-repartition-plein={i}>⤒ Plein</Btn>}
          {lecture ? null : <Btn kind="danger" size="sm" aria-label={`Retirer l’autre cuve n° ${i + 1}`} onClick={() => upd({ repartition: L.filter((_, k) => k !== i) })} data-repartition-retirer={i}>✕</Btn>}
        </div>))}
      <div className="flex flex-wrap items-center gap-2">
        {lecture ? null : <Btn size="sm" onClick={() => upd({ repartition: [...L, { destId: '', volL: '' }] })} data-repartition-ajouter="">＋ Répartir dans une autre cuve</Btn>}
        {L.length ? <span data-repartition-reste=""><Chip tone={reste < -0.5 ? 'bad' : ''}>{f.destId ? <span translate="no">{contName(db, f.destId)}</span> : <span>Cuve de destination</span>}{' : '}{reste < -0.5 ? <span>{`manque ${fmtL(-reste)}`}</span> : <span>{`reste ${fmtL(Math.max(0, reste))}`}</span>}</Chip></span> : null}
      </div>
      {L.length ? <p className="help">Tout l’assemblage est d’abord enregistré dans la cuve de destination, puis un transfert par autre cuve : le lot est le même partout.</p> : null}
    </div>
  );
}

// aperçu : ce que l'opération crée avec elle (lies récupérées, transferts liés)
function LiesNotice({ pv, lies }) {
  const { db } = useApp(); const L = Array.isArray(lies) ? lies : (pv && pv.ok && pv.lies) || []; if (!L.length) return null; /* lies : opérations liées de toute la saisie (plusieurs mouvements, plusieurs contenants) */
  return <div data-lies-apercu={L.length}><Notice tone="info" title="Enregistré avec cette opération">{liesTextes(db, L).map((t, i) => <div key={i} data-lie-apercu={L[i].pour}>{t}</div>)}</Notice></div>;
}
// opération créée par une autre : elle se corrige et se supprime depuis son opération d'origine
function LieeNotice({ op, onClose }) {
  const { db, openOp } = useApp(); const o = lieOrigine(db, op); if (!o) return null;
  return (<div data-op-liee={o.id}><Notice tone="info" title="Opération créée par une autre">
    <span>{op.lie.pour === 'lies' ? `Lies récupérées par « ${opNom(o)} » du ${fmtDate(o.date)} : cette opération se corrige et se supprime avec elle.` : op.lie.pour === 'repartition' ? `Transfert de répartition créé par « ${opNom(o)} » du ${fmtDate(o.date)} : cette opération se corrige et se supprime avec elle.` : `Transfert créé par « ${opNom(o)} » du ${fmtDate(o.date)} : cette opération se corrige et se supprime avec elle.`}</span>{' '}
    <button type="button" className="linkish" onClick={() => { onClose(); openOp(o.type, null, o.id); }} data-op-liee-ouvrir="">Ouvrir l’opération d’origine</button>
  </Notice></div>);
}
// pastille « ↳ liée » (journal, fiches)
function LieeChip({ op }) {
  const { db } = useApp(); if (!lieEst(op)) return null; const t = lieTexte(db, op);
  return <span data-op-liee-chip=""><Chip tone="info" title={t ? `Créée par : ${t}` : 'Créée par une autre opération'}>↳ liée</Chip></span>;
}
