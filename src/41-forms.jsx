/* ============ FORMULAIRES : éditeurs partagés (portions, intrants, pertes, préparations) ============ */

// Base de rejeu « avant l'opération éditée » à une date donnée
function useRd(db, date, editingId) {
  // 0.99.0-alpha.1 : plusieurs opérations exclues (correction d'une saisie sur plusieurs contenants)
  const cle = Array.isArray(editingId) ? editingId.join('|') : editingId || '';
  return useMemo(() => {
    const ids = enrIdsLies(db, cle ? cle.split('|') : []);
    const base = ids.length ? { ...db, ops: db.ops.filter((o) => !ids.includes(o.id)) } : db;
    return getR(base, isoOK(date) ? date : undefined);
  }, [db, date, cle]);
}
function portionOptions(db, Rd, filter) {
  const B = blocagesActifs(db).length ? (l) => (blocageDe(db, 'lot', l) ? { sub: BLOC_OPTION } : {}) : () => ({}); // 0.199.0-alpha.1 : lot bloqué dit dans la liste, jamais retiré
  // 0.201.0-alpha.1 : droits limités à un site — cuves des autres sites retirées (« masqué ») ou marquées « hors de vos sites »
  return sitesFiltrerOptions(db, Object.values(Rd.portions).filter((p) => !filter || filter(p)).sort((a, b) => contName(db, a.contenantId).localeCompare(contName(db, b.contenantId), 'fr', { numeric: true }))
    .map((p) => { const l = Rd.lots[p.lotId] || {}; return { value: p.id, ...B(p.lotId), label: `${contName(db, p.contenantId)} · ${l.code || '?'}${codeEtapeCote(db, l.id) ? ` (${codeEtapeCote(db, l.id)})` : ''} · ${stadeCourt(db, l.stade)}${l.couleur && l.couleur !== couleurDefaut(db) ? ` ${couleurLabel(db, l.couleur).toLowerCase()}` : ''} · ${fmtL(p.vol)} · ${qDef(l.qualif).court}` }; }), (o) => (Rd.portions[o.value] || {}).contenantId);
}
// 0.144.0-alpha.1 : un contenant à compartiments est remplacé par ses compartiments, à sa place (« Belon 3 › 1 »)
// 0.198.0-alpha.1 (audit E-C1) : Rd (état rejoué à la date de la saisie) → la liste dit ce que chaque cuve contient déjà
const contOptions = (db, withArchived, Rd) => sitesFiltrerOptions(db, contOptionsTous(db, withArchived, Rd)); // 0.201.0-alpha.1 : selon les sites de la personne
const contOptionsTous = (db, withArchived, Rd) => compOrdonner(db, contenantsTries(db, db.contenants.filter((c) => withArchived || c.statut !== 'archive'))).map((c) => ({ value: c.id, label: `${c.compDe ? compLibelle(db, c) : c.nom} (${fmtL(c.volMax)})${c.statut === 'archive' ? ' – archivé' : ''}${Rd && !contEstCadre(db, c) ? ` · ${contContenuTexte(db, Rd, c.id)}` : ''}` }));

function PortionSelect({ db, Rd, value, onChange, filter, placeholder = 'Choisir la cuve (lot · volume)…' }) {
  const o = portionOptions(db, Rd, filter);
  return <SI value={value} onChange={onChange} options={o} placeholder={placeholder} />;
}

/* ---------- lignes d'intrants (fournisseur, produit + lot fournisseur + quantité) ---------- */
// 0.30.0-alpha.1 : le fournisseur (ou « En stock ») se choisit à chaque ligne, puis ses produits (y compris ceux de ses catalogues) ;
// un produit sans lot fournisseur se reçoit depuis la ligne (« ＋ Réception… »)
function LignesEditor({ db, Rd, lignes, onChange, qualif, vol, cats, hideDose, catId, addLabel = '＋ Ajouter un intrant' }) {
  const [recep, setRecep] = useState(null);
  // 0.199.0-alpha.1 (audit E-m2) : une nouvelle ligne propose d'abord les produits en stock ; sans rien en stock, tous les produits
  const foNeuf = () => (db.arrivages.some((a) => { const p = prodOf(db, a.produitId); return p.nom && p.actif !== false && (!cats || cats.includes(p.categorie)) && arrivalRest(Rd, a) > 1e-6; }) ? FO_STOCK : FO_TOUS);
  // une quantité saisie par sa dose suit le volume traité (E-m1)
  const volD = !hideDose && num(vol) > 0 ? num(vol) : 0; const volAv = useRef(volD);
  useEffect(() => { if (volAv.current === volD) return; volAv.current = volD; if (!volD || !lignes.some((l) => hasNum(l._dose))) return; onChange(lignes.map((l) => (hasNum(l._dose) ? { ...l, qty: doseVersQte(l._dose, prodOf(db, l.produitId).unite, volD) || l.qty } : l))); }, [volD]); // eslint-disable-line react-hooks/exhaustive-deps
  const arrivals = (pid) => db.arrivages.filter((a) => a.produitId === pid).map((a) => ({ a, rest: arrivalRest(Rd, a) })).sort((x, y) => (x.a.dluo || '9999') < (y.a.dluo || '9999') ? -1 : 1);
  const upd = (i, patch) => onChange(lignes.map((l, k) => (k === i ? { ...l, ...patch } : l)));
  const setProd = (i, pid, fo) => { const first = arrivals(pid).find((x) => x.rest > 0) || arrivals(pid)[0]; upd(i, { produitId: pid, arrivageId: first ? first.a.id : '', _fo: fo, _dose: undefined }); };
  return (
    <div className="space-y-2">
      {lignes.map((l, i) => {
        const pr = prodOf(db, l.produitId); const arrs = l.produitId ? arrivals(l.produitId) : [];
        const dose = !hideDose && l.produitId && vol ? doseHL(l.qty, pr.unite, vol) : null;
        const rule = qualif && pr.categorie && pr.categorie !== 'sec' ? regleEffective(db, pr, qualif) : null; const fo = foDeLigne(db, l);
        const unauth = !!(qualif && pr.categorie && pr.categorie !== 'sec' && !(rule && rule.autorise));
        const over = !!(rule && rule.autorise && rule.doseMax != null && rule.doseMax !== '' && dose != null && dose > num(rule.doseMax));
        const sel = arrs.find((x) => x.a.id === l.arrivageId);
        const ds = sel ? dluoState(sel.a.dluo, (Rd && Rd.upTo) || undefined) : null; // 0.88.0-alpha.1 (audit) : DDM jugée à la date de l’opération (état rejoué à cette date), plus à aujourd’hui
        return (
          <div key={i} className="rounded-md border border-line p-2">
            <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))' }} data-ligne-intrant={i}>
              <Group label="Produit"><ProduitFournisseurChoix fo={fo} value={l.produitId} cats={cats} Rd={Rd} catId={catId} onChange={(v) => setProd(i, v, fo)} /></Group>
              <Group label="Proposer les produits de"><FournisseurChoix value={fo} onChange={(v) => upd(i, { _fo: v, produitId: v === fo ? l.produitId : '', arrivageId: v === fo ? l.arrivageId : '' })} /></Group>
              <Group label="Lot fournisseur (arrivage)"><div className="flex gap-2"><SI value={l.arrivageId} onChange={(v) => upd(i, { arrivageId: v })} placeholder={l.produitId ? (arrs.length ? 'Lot fournisseur…' : 'Aucun arrivage') : '—'} aria-label={`Lot fournisseur, intrant ${i + 1}`} options={blocOptions(db, arrs.map((x) => ({ value: x.a.id, label: `${x.a.numLot} · reste ${fmt(x.rest, 2)} ${pr.unite}${x.a.dluo ? ' · DDM ' + fmtDate(x.a.dluo) : ''}` })), 'arrivage')} />
                {l.produitId && !arrs.some((x) => x.rest > 1e-6) ? <Btn size="sm" onClick={() => setRecep({ i, produitId: l.produitId })} title="Enregistrer la réception d’un lot fournisseur de ce produit">＋ Réception…</Btn> : null}</div></Group>
              <Group label={`Quantité${pr.unite ? ` (${pr.unite})` : ''}`}><div className="flex gap-2"><NI value={l.qty} unite={pr.unite} onChange={(v) => upd(i, { qty: v, _dose: undefined })} placeholder="0" aria-label={`Quantité, intrant ${i + 1}`} /><Btn kind="danger" size="sm" aria-label="Retirer la ligne" onClick={() => onChange(lignes.filter((_, k) => k !== i))}>✕</Btn></div></Group>
              {volD && l.produitId && doseUnit(pr.unite) ? <Group label={`ou dose (${doseUnit(pr.unite)})`}><NI value={hasNum(l._dose) ? l._dose : dose != null && num(l.qty) > 0 ? String(Math.round(dose * 100) / 100).replace('.', ',') : ''} onChange={(v) => upd(i, { _dose: v, qty: hasNum(v) ? doseVersQte(v, pr.unite, volD) : '' })} aria-label={`Dose, intrant ${i + 1}`} data-ligne-dose={i} /></Group> : null}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
              {dose != null && num(l.qty) > 0 ? <Chip tone={over ? 'bad' : ''}>{fmt(dose, 1)} {doseUnit(pr.unite)}{rule && rule.autorise && rule.doseMax != null && rule.doseMax !== '' ? ` / max ${fmt(rule.doseMax, 1)}` : ''}</Chip> : null}
              {unauth ? <Chip tone="bad">Non autorisé en {qLabel(qualif)} → alerte de déclassement</Chip> : null}
              {ds && ds.k !== 'ok' && ds.k !== 'none' ? <Chip className={ds.cls}>{ds.label}</Chip> : null}
              {sel && num(l.qty) > sel.rest + 1e-6 ? <Chip tone="warn">Dépasse le restant du lot</Chip> : null}
            </div>
          </div>
        );
      })}
      <Btn size="sm" onClick={() => onChange([...lignes, { produitId: '', arrivageId: '', qty: '', _fo: foNeuf() }])}>{addLabel}</Btn>
      {recep ? <ArrivageForm produitId0={recep.produitId} onClose={() => setRecep(null)} onSaved={(aid) => upd(recep.i, { arrivageId: aid })} /> : null}
    </div>
  );
}
const cleanLignes = (l) => (l || []).filter((x) => x.produitId && num(x.qty) > 0).map((x) => ({ produitId: x.produitId, arrivageId: x.arrivageId || '', qty: num(x.qty) }));

/* ---------- pertes typées (bourbes, lies, …) ---------- */
// en-têtes de colonnes d'une liste de lignes (0.48.0-alpha.1) : affichés une fois au-dessus des lignes ; chaque champ garde son aria-label
const LignesTete = ({ cols, gabarit }) => <div className="lignes-tete grid gap-2" style={{ gridTemplateColumns: gabarit }} aria-hidden="true" data-lignes-tete="">{cols.map((c, i) => <span key={i} className="lbl">{c}</span>)}</div>;
// 0.102.0-alpha.1 (audit des opérations, lot 4) : recup = { Rd, aussi: [contenants toujours proposés] } → chaque perte peut être récupérée
// dans un contenant (cuve à lies : vide, ou qui contient déjà des lies) au lieu de quitter la cave
function pertesRecupOptions(db, recup, cur) {
  const Rd = recup && recup.Rd; const aussi = new Set(((recup && recup.aussi) || []).filter(Boolean)); const sauf = new Set(((recup && recup.sauf) || []).filter(Boolean));
  const ok = (cid) => { if (cid === cur || aussi.has(cid)) return true; if (sauf.has(cid)) return false; const P = Object.values((Rd && Rd.portions) || {}).filter((p) => p.contenantId === cid && p.vol > 0.5); return !P.length || P.every((p) => lotEstLies(Rd.lots[p.lotId])); };
  return [{ value: '', label: 'Perte : quitte la cave' }, ...contOptions(db).filter((o) => ok(o.value)).map((o) => ({ value: o.value, label: `Récupérer dans ${o.label}` }))];
}
function PertesEditor({ db, pertes, onChange, defaultType, recup }) {
  const upd = (i, patch) => onChange(pertes.map((p, k) => (k === i ? { ...p, ...patch } : p)));
  return (
    <div className="space-y-2">
      {pertes.length ? <LignesTete cols={['Type de perte', 'Volume (hL)', '']} gabarit="minmax(0,1fr) minmax(0,1fr) auto" /> : null}
      {pertes.map((p, i) => (
        <div key={i} className="grid items-end gap-2" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr) auto' }}>
          <div className="min-w-0"><SI value={p.typeId} onChange={(v) => upd(i, { typeId: v })} options={opts(db, 'typesPerte')} aria-label={`Type de perte ${i + 1}`} /></div>
          <div className="min-w-0"><VI value={p.volL} onChange={(v) => upd(i, { volL: v })} placeholder="0" aria-label={`Volume (hL), perte ${i + 1}`} /></div>
          <Btn kind="danger" size="sm" aria-label="Retirer la perte" onClick={() => onChange(pertes.filter((_, k) => k !== i))}>✕</Btn>
          {recup ? <div className="min-w-0" style={{ gridColumn: '1 / -1' }}><DepotDevenir db={db} value={p} onChange={(v) => { const q = { ...p }; delete q.recupId; delete q.recupChoix; delete q.envoiDist; onChange(pertes.map((x, k) => (k === i ? { ...q, ...v } : x))); }} champ={`pertes.${i}`} recup={recup} label={`Devenir de la perte ${i + 1}`} n={i + 1} data-perte-recup={i} /></div> : null}{/* 0.170.0-alpha.1 : cuve à lies ou envoi direct en distillerie */}
        </div>
      ))}
      <Btn size="sm" onClick={() => onChange([...pertes, { typeId: defaultType || (db.lists.typesPerte[0] || {}).id, volL: '' }])}>＋ Ajouter une perte</Btn>
    </div>
  );
}
const cleanPertes = (p) => (p || []).filter((x) => num(x.volL) > 0).map((x) => ({ typeId: x.typeId, volL: num(x.volL), ...(x.recupId ? { recupId: x.recupId, ...liesChoixChamp(x) } : x.envoiDist ? { envoiDist: x.envoiDist } : {}) })); // 0.170.0-alpha.1 : envoi direct ; 0.102.0-alpha.1 : lies récupérées dans un contenant

/* ---------- préparations consommées (liqueur, levain, pied de cuve…) ---------- */
function PrepUsesEditor({ db, Rd, uses, onChange, types }) {
  const preps = Object.values(Rd.preps).filter((p) => (!types || types.includes(p.ptype)));
  const upd = (i, patch) => onChange(uses.map((u, k) => (k === i ? { ...u, ...patch } : u)));
  return (
    <div className="space-y-2">
      {uses.length ? <LignesTete cols={['Préparation', 'Volume (hL)', '']} gabarit="minmax(0,2fr) minmax(0,1fr) auto" /> : null}
      {uses.map((u, i) => (
        <div key={i} className="grid items-end gap-2" style={{ gridTemplateColumns: 'minmax(0,2fr) minmax(0,1fr) auto' }}>
          <div className="min-w-0"><SI value={u.prepId} onChange={(v) => upd(i, { prepId: v })} placeholder="Préparation…" options={blocOptions(db, preps.map((p) => ({ value: p.id, label: `${p.code} · ${PREP_TYPES[p.ptype]} · ${qDef(p.qualif).court}${p.titreGL ? ` · ${fmt(p.titreGL, 0)} g/L` : ''} · reste ${fmtL(p.remaining)}${p.contenantId && (db.contenants || []).find((c) => c.id === p.contenantId) ? ` · ${(db.contenants || []).find((c) => c.id === p.contenantId).nom}` : ''}` })), 'prep')} aria-label={`Préparation ${i + 1}`} /></div>
          <div className="min-w-0"><VI value={u.volL} onChange={(v) => upd(i, { volL: v })} placeholder="0" aria-label={`Volume (hL), préparation ${i + 1}`} /></div>
          <Btn kind="danger" size="sm" aria-label={`Retirer la préparation ${i + 1}`} onClick={() => onChange(uses.filter((_, k) => k !== i))}>✕</Btn>
        </div>
      ))}
      <Btn size="sm" onClick={() => onChange([...uses, { prepId: '', volL: '' }])}>＋ Ajouter une préparation</Btn>
      {!preps.length ? <div className="help">Aucune préparation disponible à cette date : créez-en dans l’onglet Tirage & Dégorgement.</div> : null}
    </div>
  );
}
const cleanPrepUses = (u) => (u || []).filter((x) => x.prepId && num(x.volL) > 0).map((x) => ({ prepId: x.prepId, volL: num(x.volL) }));

/* ---------- aperçu des avertissements / alertes avant enregistrement ---------- */
function PreviewBox({ pv, reunion }) {
  if (!pv) return null; // 0.198.0-alpha.1 (audit E-C1) : reunion = des vins sont réunis dans une cuve (ou resteront ensemble)
  if (!pv.ok) return <Notice tone="bad" title="Enregistrement impossible">{pv.msg}</Notice>;
  if (!pv.warnings.length && !pv.alerts.length && reunion) return <div data-apercu-reunion=""><Notice tone="warn">La cuve de destination contient déjà un vin : vérifiez l’encadré « Lot obtenu en destination » avant de valider.</Notice></div>;
  if (!pv.warnings.length && !pv.alerts.length) return <Notice tone="ok">Aucun avertissement : l’opération est cohérente avec les stocks et les règles.</Notice>;
  return (
    <div className="space-y-2">
      {pv.alerts.length ? <Notice tone="bad" title="Alerte de déclassement à valider (jamais appliquée automatiquement)"><ul className="list-disc pl-5">{pv.alerts.map((a) => <li key={a.id}>{a.motif} : {qLabel(a.from)} → {qLabel(a.to)}</li>)}</ul><div className="mt-1 text-xs">Vous la validerez dans Opérations & Assemblages › Déclassements.</div></Notice> : null}
      {pv.warnings.length ? <Notice title="Avertissements non bloquants (l’opération sera marquée « à vérifier »)"><ul className="list-disc pl-5">{pv.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul></Notice> : null}
    </div>
  );
}

/* ---------- petit formulaire en feuille : enveloppe commune ---------- */
// Une fiche ouverte depuis un formulaire (nouveau cru, nouvel apporteur, nouvel opérateur…) est rendue hors du formulaire
// parent (portail) : sinon les formulaires seraient imbriqués et « Entrée » rechargerait la page au lieu d'enregistrer.
const FormDepth = createContext(0);
function FormSheet({ avis, title, sub, onClose, onSave, saveLabel = 'Enregistrer', saveTitle, children, wide, extraFooter, secondary, disabled, readOnly }) {
  const depth = useContext(FormDepth);
  // 0.48.0-alpha.1 : un enregistrement refusé (fail(msg, { champ }) renvoyé par onSave) s'affiche dans la fiche, sous le champ
  const enregistrer = (...a) => { const r = onSave(...a); if (r && typeof r === 'object' && r.ok === false) ficheErreur(r); return r; };
  const sheet = ( // readOnly : consultation (droits insuffisants) — pas d'enregistrement
    <Sheet title={title} sub={sub} onClose={onClose} wide={wide} avis={readOnly ? null : avis} footer={readOnly ? <>{extraFooter}<Btn kind="primary" onClick={onClose}>Fermer</Btn></> : <>{extraFooter}<Btn onClick={onClose}>Annuler</Btn>{secondary}<Btn kind="primary" onClick={() => enregistrer()} disabled={disabled} title={saveTitle}>{saveLabel}</Btn></>}>
      <form onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); if (!readOnly) enregistrer(); }} className="space-y-4">{children}<button type="submit" hidden /></form>
    </Sheet>
  );
  return <FormDepth.Provider value={depth + 1}>{depth && typeof ReactDOM !== 'undefined' && ReactDOM.createPortal ? ReactDOM.createPortal(sheet, document.body) : sheet}</FormDepth.Provider>;
}
