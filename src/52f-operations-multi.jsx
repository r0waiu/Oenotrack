/* ============ « AUTRES CONTENANTS » DU FORMULAIRE D'UNE OPÉRATION (0.99.0-alpha.1 — lot 3 de l'audit des opérations) ============
   Section du formulaire unique (ajout d'intrants, relevé, froid, filtration, jaugeage, sortie) : la même opération dans d'autres
   contenants. Une ligne par contenant : quantités d'intrants (même dose ou même quantité, au choix par produit), valeurs relevées
   (densité, température, volume jaugé ou sorti, pertes, nombres du formulaire), « ✎ Détail » pour changer n'importe quel champ de ce
   contenant (valeurs propres), ajout rapide « Tous les contenants de ce lot ». Moteur : 16jd-operations-multi.js. */

// champs personnalisés chiffrés montrés en colonnes (ni repliés, ni calculés)
const opMultiPersoCols = (perso) => (perso || []).filter((p) => p && p.type === 'nombre' && !p.replie);
// colonnes de valeurs par contenant selon le comportement : [clé de l'état, libellé, sorte (n = nombre, v = volume en hL), repère]
function opMultiColonnes(type, f) {
  if (type === 'suivi') return [['densite', 'Densité', 'n', '1,012'], ['tempC', 'Température (°C)', 'n', '18']];
  if (type === 'froid') return [['tempC', 'Température (°C)', 'n', hasNum(f.tempC) ? String(f.tempC).replace('.', ',') : '']];
  if (type === 'jaugeage') return [['volMesure', 'Volume mesuré (hL)', 'v', '']];
  if (type === 'sortie') return [['volL', 'Volume sorti (hL)', 'v', hasNum(f.volL) ? fmt(num(f.volL) / 100, 2) : '']];
  return [];
}

// cellule d'un champ que la condition n'affiche pas pour ce contenant (0.179.0-alpha.1)
function CelluleSansObjet({ titre, rep, donnee }) {
  return <td className="text-ink2"><span className="tc-l" translate={donnee ? 'no' : undefined}>{titre}</span><span title="Champ non demandé pour ce contenant (condition non remplie)" data-op-autre-sans-objet={rep}>—</span></td>;
}

function OpAutres({ db, Rd, type, f, setF, lignesB, sim, perso, onDetail, lecture, titre, principalKo, RdDe }) {
  const L = Array.isArray(f.multi) ? f.multi : [];
  const setL = (fn) => setF((x) => ({ ...x, multi: fn(Array.isArray(x.multi) ? x.multi : []) }));
  const updA = (cle, patch) => setL((M) => M.map((a) => (a.cle === cle ? { ...a, ...patch } : a)));
  const setOv = (a, k, v) => { const ov = { ...(a.ov || {}) }; if (v === '' || v === undefined) delete ov[k]; else ov[k] = v; updA(a.cle, { ov }); };
  const setOvMesure = (a, k, v) => updA(a.cle, { ov: { ...(a.ov || {}), [k]: v } });
  const setDates = (a, patch) => { const ov = { ...(a.ov || {}) }; ['date', 'heure'].forEach((k) => { if (patch[k] === undefined) return; if (patch[k]) ov[k] = patch[k]; else delete ov[k]; }); updA(a.cle, { ov }); };
  const setChamp = (a, id, v) => { const ch = { ...((a.ov || {}).champs || {}) }; if (v === '' || v === undefined) delete ch[id]; else ch[id] = v; const ov = { ...(a.ov || {}) }; if (Object.keys(ch).length) ov.champs = ch; else delete ov.champs; updA(a.cle, { ov }); };
  const prises = [f.portionId, ...L.map((a) => a.portionId)].filter(Boolean);
  const memeLot = useMemo(() => opMultiMemeLot(db, Rd, f.portionId, prises), [db, Rd, f.portionId, prises.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
  const produits = (Array.isArray(f.lignes) ? f.lignes : []).map((l, k) => ({ l, k, cle: opMultiCleLigne(f.lignes, k), pr: l.produitId ? prodOf(db, l.produitId) : null })).filter((x) => x.pr);
  const pertesCols = (Array.isArray(f.pertes) ? f.pertes : []).map((p, k) => ({ p, k })).filter((x) => x.p.typeId);
  const mesures = OPS_MULTI_MESURES[type] || [];
  // 0.179.0-alpha.1 : champ conditionnel — condition évaluée pour chaque contenant ; colonne montrée dès qu'un des autres contenants l'affiche
  const montre = (y, k) => !y || !y.etat || y.etat.actif(k); const colVue = (k) => !lignesB.length || lignesB.some((y) => montre(y, k));
  const cols = opMultiColonnes(type, f).filter((c) => colVue(c[0])); const nums = opMultiPersoCols(perso).filter((p) => colVue(`perso:${p.id}`));
  // 0.173.0-alpha.1 : date et heure propres à chaque contenant (colonnes à la demande) ; état de la cuve à la date de la ligne
  const TD = useLignesDatees(f, L, multiDates); const RdL = (a) => (RdDe ? RdDe(ligneDate(f, multiDates(a))) : Rd);
  const colonnesCles = [...cols.map((c) => c[0]), ...nums.map((p) => `champs.${p.id}`), ...(TD.actif ? ['date', 'heure'] : [])];
  const v0 = opMultiVol(Rd, f.portionId);
  const ajouter = (ids) => setL((M) => [...M, ...(ids && ids.length ? ids.map((id) => opMultiLigneVide(id)) : [opMultiLigneVide('')])].slice(0, OPS_MULTI_MAX));
  const perteNom = (id) => ((db.lists.typesPerte || []).find((x) => x.id === id) || {}).label || 'Pertes';
  const totaux = produits.map((x) => ({ x, q: num(x.l.qty) + sum(lignesB, (y) => num(((y.g.lignes || [])[x.k] || {}).qty)) }));
  const nb = L.filter((a) => a.portionId).length;
  return (
    <div className="grid gap-2" data-op-autres={nb} data-champ="multi">
      <div className="flex flex-wrap items-center gap-2">
        <span className="lbl" style={{ margin: 0 }}>Autres contenants{nb ? <span className="num"> ({nb})</span> : null}</span>
        {lecture ? null : <Btn size="sm" onClick={() => ajouter(null)} data-op-autre-ajouter="">＋ Autre contenant</Btn>}
        {!lecture && memeLot.length ? <Btn size="sm" onClick={() => ajouter(memeLot)} data-op-autres-lot={memeLot.length} title="Ajoute une ligne pour chaque autre contenant qui contient ce lot">{`＋ Tous les contenants de ce lot (${memeLot.length})`}</Btn> : null}
      </div>
      {!L.length ? <p className="help" data-op-autres-aide="">La même opération dans d’autres contenants : une opération est enregistrée par contenant, toutes ensemble. Chaque contenant reprend les valeurs ci-dessus ; ses quantités et ses relevés se règlent ligne par ligne.</p> : null}
      {L.length && produits.length ? <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm" data-op-autres-repart="">
        <span className="text-ink2">Quantité de chaque contenant :</span>
        {produits.map((x) => (<label key={x.cle} className="flex items-center gap-1"><b translate="no">{x.pr.nom}</b>
          <ListeSelect className="inp" style={{ width: 'auto', minHeight: 32, padding: '2px 6px' }} value={opMultiRepart(f, x.cle)} disabled={lecture} aria-label={`Répartition de ${x.pr.nom}`} data-op-repart={x.cle}
            onChange={(e) => setF((y) => ({ ...y, repart: { ...(y.repart || {}), [x.cle]: e.target.value } }))}>
            <option value="dose">même dose</option><option value="qte">même quantité</option></ListeSelect></label>))}
      </div> : null}
      {L.length ? <DatesLignesChoix T={TD} f={f} setF={setF} lecture={lecture} premier="Heure du premier contenant" onEffacer={() => setL((M) => M.map((a) => { const ov = { ...(a.ov || {}) }; delete ov.date; delete ov.heure; return { ...a, ov }; }))} /> : null}
      {L.length ? <div className="tblwrap tbl-cartes"><table className="tbl" data-op-autres-table="">
        <thead><tr><th>Contenant · lot</th>{TD.actif ? <><th>Date</th><th>Heure</th></> : null}<th className="r">Volume</th>
          {produits.map((x) => <th key={x.cle} className="r th-unite"><span translate="no">{x.pr.nom}</span>{x.pr.unite ? <span translate="no"> ({x.pr.unite})</span> : null}</th>)}
          {cols.map((c) => <th key={c[0]}>{c[1]}</th>)}
          {pertesCols.map((x) => <th key={`p${x.k}`}><span translate="no">{perteNom(x.p.typeId)}</span> (hL)</th>)}
          {nums.map((p) => <th key={p.id} className="th-unite"><span translate="no">{p.label}</span>{p.unite ? <span translate="no"> ({p.unite})</span> : null}</th>)}
          <th /></tr></thead>
        <tbody>{L.map((a, i) => {
          const y = lignesB.find((z) => z.a.cle === a.cle) || null; const g = y ? y.g : null; const RL = RdL(a); const p = a.portionId ? RL.portions[a.portionId] : null; const lot = p ? RL.lots[p.lotId] || {} : {};
          const nom = p ? contName(db, p.contenantId) : `ligne ${i + 1}`; const propres = opMultiPropres(type, a, colonnesCles);
          const rg = y ? lignesB.indexOf(y) + 1 : -1; const dep = sim && sim.ok && rg > 0 ? sim.parOp[rg] || [] : [];
          const lignesPropres = !!(a.ov && a.ov.lignes);
          return (<tr key={a.cle} data-op-autre={i} data-champ={`multi.${i}`}>
            <td className="tc-titre" style={{ minWidth: 220 }}><PortionSelect db={db} Rd={RL} value={a.portionId} onChange={(v) => updA(a.cle, { portionId: v })} filter={(q) => q.id === a.portionId || !prises.includes(q.id)} placeholder="Contenant · lot…" /></td>
            {TD.actif ? <DateLigneCellules f={f} x={multiDates(a)} onChange={(v) => setDates(a, v)} lecture={lecture} nom={nom} i={i} absent={!!a.portionId && !p} /> : null}
            <td className="r num"><span className="tc-l">Volume</span>{p ? fmtL(p.vol) : '—'}</td>
            {produits.map((x) => { const q = g && !lignesPropres ? ((g.lignes || [])[x.k] || {}).qty : ''; const de = p && hasNum(q) ? doseHL(num(q), x.pr.unite, p.vol) : null; const rule = x.pr.categorie !== 'sec' ? ruleFor(db, x.pr.id, lot.qualif) : null;
              const nonAut = !!(p && x.pr.categorie && x.pr.categorie !== 'sec' && !(rule && rule.autorise)); const trop = !!(rule && rule.autorise && rule.doseMax != null && rule.doseMax !== '' && de != null && de > num(rule.doseMax) + 1e-9);
              return (<td key={x.cle} className="r" style={{ minWidth: 104 }}><span className="tc-l" translate="no">{x.pr.nom}{x.pr.unite ? ` (${x.pr.unite})` : ''}</span>{lignesPropres ? <span className="text-xs text-ink2">propre à ce contenant</span> : <>
                <NI value={q === undefined || q === null ? '' : String(q)} onChange={(v) => updA(a.cle, { qtes: { ...(a.qtes || {}), [x.cle]: v } })} disabled={lecture || !p} aria-label={`Quantité de ${x.pr.nom} — ${nom}`} data-op-autre-qte={`${i}:${x.k}`} />
                {de != null ? <div className="text-xs" data-op-autre-dose={`${i}:${x.k}`}><Chip tone={trop ? 'bad' : ''}>{doseTexte(de, x.pr.unite)}</Chip></div> : null}{nonAut ? <div className="text-xs"><Chip tone="bad">non autorisé en {qLabel(lot.qualif)}</Chip></div> : null}</>}</td>); })}
            {cols.map((c) => { const mesure = mesures.includes(c[0]); const val = (a.ov || {})[c[0]]; const Ch = c[2] === 'v' ? VI : NI;
              if (!montre(y, c[0])) return <CelluleSansObjet key={c[0]} titre={c[1]} rep={`${i}:${c[0]}`} />;
              return <td key={c[0]} style={{ minWidth: 96 }}><span className="tc-l">{c[1]}</span><Ch value={val === undefined || val === null ? '' : String(val)} onChange={(v) => (mesure ? setOvMesure(a, c[0], v) : setOv(a, c[0], v))} placeholder={c[3]} disabled={lecture || !p} aria-label={c[0] === 'densite' ? `Densité relevée — ${nom}` : c[0] === 'tempC' ? `Température relevée — ${nom}` : c[0] === 'volMesure' ? `Volume mesuré — ${nom}` : `Volume sorti — ${nom}`} data-op-autre-val={`${i}:${c[0]}`} />
                {c[0] === 'volMesure' && p && hasNum(val) ? <div className="text-xs text-ink2 num" data-op-autre-ecart={i}>{`écart ${fmtL(num(val) - p.vol)}`}</div> : null}</td>; })}
            {pertesCols.map((x) => <td key={`p${x.k}`} style={{ minWidth: 96 }}><span className="tc-l"><span translate="no">{perteNom(x.p.typeId)}</span> (hL)</span>{a.ov && a.ov.pertes ? <span className="text-xs text-ink2">propre à ce contenant</span> : <VI value={(a.pertes || {})[x.k] === undefined ? '' : String(a.pertes[x.k])} onChange={(v) => updA(a.cle, { pertes: { ...(a.pertes || {}), [x.k]: v } })} disabled={lecture || !p} aria-label={`${perteNom(x.p.typeId)} — ${nom}`} data-op-autre-perte={`${i}:${x.k}`} />}</td>)}
            {nums.map((pc) => { const commun = (f.champs || {})[pc.id]; const val = ((a.ov || {}).champs || {})[pc.id];
              if (!montre(y, `perso:${pc.id}`)) return <CelluleSansObjet key={pc.id} titre={`${pc.label}${pc.unite ? ` (${pc.unite})` : ''}`} rep={`${i}:${pc.id}`} donnee />;
              return <td key={pc.id} style={{ minWidth: 96 }}><span className="tc-l" translate="no">{pc.label}{pc.unite ? ` (${pc.unite})` : ''}</span><NI value={val === undefined || val === null ? '' : String(val)} onChange={(v) => setChamp(a, pc.id, v)} placeholder={hasNum(commun) ? String(commun).replace('.', ',') : ''} disabled={lecture || !p} aria-label={`${pc.label} — ${nom}`} data-op-autre-champ={`${i}:${pc.id}`} /></td>; })}
            <td className="tc-actions"><span className="flex flex-wrap items-center gap-1">
              {propres.length ? <span data-op-autre-propres={propres.length}><Chip tone="info" title="Valeurs qui ne suivent plus le premier contenant">{`${propres.length} valeur(s) propre(s)`}</Chip></span> : null}
              {dep.length ? <Chip tone="bad">dépassement</Chip> : null}
              {y && y.b.error && p && !principalKo ? <span data-op-autre-erreur={i}><Chip tone="warn" title={y.b.error}>à compléter</Chip></span> : null}
              {lecture ? null : <>
                <Btn size="sm" disabled={!p} onClick={() => onDetail(a)} title="Changer n’importe quel champ pour ce contenant seulement" aria-label={`Détail — ${nom}`} data-op-autre-detail={i}>✎ Détail</Btn>
                {propres.length ? <Btn size="sm" kind="ghost" onClick={() => updA(a.cle, opMultiReprendre(type, a, colonnesCles))} title="Reprendre les valeurs du premier contenant" aria-label={`Reprendre les valeurs communes — ${nom}`} data-op-autre-reprendre={i}>↺</Btn> : null}
                <Btn size="sm" kind="ghost" onClick={() => setL((M) => M.filter((z) => z.cle !== a.cle))} aria-label={`Retirer ${nom}`} title="Retirer ce contenant de la saisie" data-op-autre-retirer={i}>✕</Btn></>}
            </span></td>
          </tr>); })}</tbody>
        {totaux.length ? <tfoot><tr><td colSpan={TD.actif ? 4 : 2} className="r"><b>Total</b></td>{totaux.map((t) => <td key={t.x.cle} className="r num" data-op-autres-total={t.x.cle}><b>{fmt(t.q, t.x.pr.unite === 'kg' || t.x.pr.unite === 'L' ? 3 : 1)} <span translate="no">{t.x.pr.unite}</span></b></td>)}<td colSpan={cols.length + pertesCols.length + nums.length + 1} /></tr></tfoot> : null}
      </table></div> : null}
      {L.length && v0 <= 0 && produits.length ? <p className="help">Choisissez d’abord le premier contenant et sa quantité : les quantités des autres en sont déduites.</p> : null}
      {L.length ? <p className="help">Une opération est enregistrée par contenant, avec les mêmes contrôles qu’une saisie contenant par contenant ; elles restent reliées (correction, annulation et fiche à imprimer en une fois). Les documents sont joints à l’opération du premier contenant.</p> : null}
    </div>
  );
}
