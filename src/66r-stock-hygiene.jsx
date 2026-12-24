/* ============ RÉCEPTIONS ET STOCK DES PRODUITS D'HYGIÈNE (0.172.0-alpha.1) — moteur : 16qe-stock-hygiene.js ============
   « ＋ Réception… » (une livraison : plusieurs produits, un bon), mouvement d'un produit (réception, sortie, inventaire), stock et lots sur la fiche
   du produit, lot choisi parmi les lots en stock dans le journal d'hygiène. Champ personnalisé « Équipement » (moteur : 16qd-equipements-usages.js). */
const hygEcrit = (db, uid) => peutModule(db, uid, 'hygiene', 'ecriture');
const hygStockU = (db, p, v) => `${fmt(v, 2)} ${hygLib(HYG_UNITES, p.unite)}`;
function HygStockChip({ p }) {
  const { db } = useApp(); if (!hygSuivi(p)) return <span className="text-ink2">—</span>; if (!hygMouvements(db, p.id).length) return <Chip>à renseigner</Chip>;
  const s = hygStock(db, p.id); return <span className="inline-flex flex-wrap items-center gap-1" data-hyg-stock={p.id}><span className={cx('num', (s < -0.0005 || hygStockBas(db, p)) && 'text-bad')} translate="no">{hygStockU(db, p, s)}</span>{s < -0.0005 ? <Chip tone="bad">inventaire à faire</Chip> : hygStockBas(db, p) ? <Chip tone="warn">stock bas</Chip> : null}</span>;
}
// réception d'une livraison : date, fournisseur, bon, une ligne par produit
function HygReceptionSheet({ produitId, onClose }) {
  const { db, act, uid, defaultDate } = useApp(); const vide = (pid) => ({ produitId: pid || '', qty: '', numLot: '', peremption: '' });
  const [f, setF] = useState({ date: defaultDate, fournisseur: ((produitId && hygDef(db, produitId)) || {}).fournisseur || '', bon: '', notes: '', lignes: [vide(produitId)] });
  const set = (k, v) => setF((x) => ({ ...x, [k]: v })); const setL = (i, p) => setF((x) => ({ ...x, lignes: x.lignes.map((l, k) => (k === i ? { ...l, ...p } : l)) }));
  const choisir = (i, pid) => { const p = hygDef(db, pid); setF((x) => ({ ...x, fournisseur: x.fournisseur || (p && p.fournisseur) || '', lignes: x.lignes.map((l, k) => (k === i ? { ...l, produitId: pid } : l)) })); };
  const [pieces, setPieces] = useState([]); const save = () => { const r = act((d) => { const r1 = hygReceptionSave(d, f, uid); if (r1.ok) docsJoindre(d, pieces, { type: 'receptionHygiene', id: r1.id }); return r1; }, 'Réception enregistrée.'); if (r && r.ok) onClose(); return r; };
  return (
    <FormSheet wide title="Réception de produits d’hygiène" sub="Une livraison : un bon, un ou plusieurs produits." onClose={onClose} onSave={save} extraFooter={<FicheBrouillonBtn coll="mouvementsHygiene" kind="mouvHyg" save={(d) => hygReceptionSave(d, f, uid)} partiel={{ ...f, ...(f.lignes[0] || {}), type: 'entree' }} />}>
      <div className="space-y-4" data-hyg-reception="">
        <G n={3}><Field label="Date de réception" champ="date"><DI value={f.date} onChange={(v) => set('date', v)} aria-label="Date de réception" /></Field>
          <Field label="Fournisseur"><ComboLibre value={f.fournisseur} onChange={(v) => set('fournisseur', v)} options={uniq([...fdChoixFournisseurs(db, 'hygiene').map((x) => x.nom), ...hygListe(db).map((x) => x.fournisseur)].filter(Boolean))} placeholder="Choisir ou saisir…" aria-label="Fournisseur de la livraison" /></Field>
          <Field label="N° de bon de livraison"><TI value={f.bon} onChange={(v) => set('bon', v)} maxLength={60} aria-label="N° de bon de livraison" /></Field></G>
        <div className="space-y-2">{f.lignes.map((l, i) => { const p = hygDef(db, l.produitId); return (
          <div key={i} className="rounded-md border border-line p-3" data-hyg-reception-ligne={i}>
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-[200px] flex-1" data-champ={`lignes.${i}.produitId`}><span className="lbl">Produit</span><SI value={l.produitId} onChange={(v) => choisir(i, v)} placeholder="Produit d’hygiène…" options={hygOptions(db, f.lignes.map((x) => x.produitId))} aria-label={`Produit reçu ${i + 1}`} /></div>
              <Field champ={`lignes.${i}.qty`} label={p ? `Quantité (${hygLib(HYG_UNITES, p.unite)})` : 'Quantité'}><NI style={{ width: 110 }} value={l.qty} unite={p && p.unite} onChange={(v) => setL(i, { qty: v })} aria-label={`Quantité reçue ${i + 1}`} /></Field>
              <Field label="Lot du fournisseur"><input className="inp" style={{ width: 150 }} value={l.numLot} maxLength={HYG_LOT_MAX} onChange={(e) => setL(i, { numLot: e.target.value })} placeholder="n° sur le bidon" aria-label={`Lot reçu ${i + 1}`} /></Field>
              <Field champ={`lignes.${i}.peremption`} label="À utiliser avant le"><DI value={l.peremption} onChange={(v) => setL(i, { peremption: v })} aria-label={`À utiliser avant le, ligne ${i + 1}`} /></Field>
              {f.lignes.length > 1 ? <Btn size="sm" kind="danger" onClick={() => setF((x) => ({ ...x, lignes: x.lignes.filter((_, k) => k !== i) }))} aria-label={`Retirer la ligne ${i + 1}`}>✕</Btn> : null}
            </div>
            {p && hygMouvements(db, p.id).length ? <p className="help mt-1"><span>En stock avant cette réception :</span> <span className="num" translate="no">{hygStockU(db, p, hygStock(db, p.id, f.date))}</span></p> : p && !hygSuivi(p) ? <p className="help mt-1">Le suivi du stock de ce produit commence avec cette réception.</p> : null}
          </div>); })}
          <Btn size="sm" onClick={() => setF((x) => ({ ...x, lignes: [...x.lignes, vide()] }))} data-hyg-reception-ajouter="">＋ Autre produit</Btn></div>
        <Field label="Notes"><TA value={f.notes} onChange={(v) => set('notes', v)} rows={2} aria-label="Notes de la réception" /></Field>
        <Group label="Bon de livraison"><DocsAttente items={pieces} onChange={setPieces} kind="receptionHygiene" /></Group>
        <p className="help">Un produit absent de la liste se crée d’abord avec « ＋ Nouveau produit ». Un même produit reçu en deux lots : deux lignes.</p>
      </div>
    </FormSheet>
  );
}
// un mouvement d'un produit : réception, sortie, inventaire ou écart
function HygMouvForm({ produitId, id, type, onClose }) {
  const { db, act, uid, defaultDate } = useApp(); const m = id ? hygMouvements(db).find((x) => x.id === id) : null; const p = hygDef(db, m ? m.produitId : produitId) || {}; const nb = (v) => (hasNum(v) ? String(v).replace('.', ',') : '');
  const [f, setF] = useState(() => (m ? { ...m, qty: nb(m.qty), compte: nb(m.compte), mode: hasNum(m.compte) ? 'compte' : 'ecart' } : { produitId: p.id, type: type || 'entree', date: defaultDate, qty: '', compte: '', mode: 'compte', motif: 'perte', numLot: '', peremption: '', fournisseur: p.fournisseur || '', bon: '', notes: '' }));
  const set = (k, v) => setF((x) => ({ ...x, [k]: v })); const st = hygStock(db, p.id, f.date, { mouvementId: id }); const u = hygLib(HYG_UNITES, p.unite); const regul = f.type === 'regul'; const compte = regul && f.mode === 'compte';
  const L = hygLotsSuivis(db, p.id).filter((x) => x.restant > 0.0005); const save = () => { const r = act((d) => hygMouvementSave(d, f, id, uid), id ? 'Mouvement modifié.' : compte ? 'Inventaire enregistré.' : 'Mouvement de stock enregistré.'); if (r && r.ok) onClose(); return r; };
  const motifs = REGUL_MOTIFS.filter(([k]) => k !== 'inventaire'); const ecart = compte && hasNum(f.compte) ? r3(num(f.compte) - st) : null;
  return (
    <FormSheet title={`${id ? 'Modifier le mouvement' : 'Mouvement de stock'} — ${p.nom || ''}`} onClose={onClose} onSave={save}>
      <div className="space-y-4" data-hyg-mouv-form={f.type}>
        <G><Field label="Mouvement" champ="type"><SI plain value={f.type} onChange={(v) => set('type', v)} options={HYG_MOUV_TYPES.map(([k, l]) => ({ value: k, label: l }))} aria-label="Type de mouvement" /></Field><Field label="Date" champ="date"><DI value={f.date} onChange={(v) => set('date', v)} aria-label="Date du mouvement" /></Field></G>
        {regul ? <div className="flex flex-wrap gap-3"><Check checked={compte} onChange={() => set('mode', 'compte')} label="Quantité comptée (inventaire physique)" /><Check checked={!compte} onChange={() => set('mode', 'ecart')} label="Écart constaté (+ entrée, − sortie)" /></div> : null}
        {compte ? <Field label={`Quantité comptée (${u})`} champ="compte"><NI value={f.compte} unite={u} onChange={(v) => set('compte', v)} aria-label="Quantité comptée" /></Field>
          : <G><Field label={`Quantité (${u})`} champ="qty"><NI value={f.qty} unite={u} onChange={(v) => set('qty', v)} aria-label="Quantité du mouvement" /></Field>
            <Field label="Lot du fournisseur"><ComboLibre value={f.numLot} onChange={(v) => set('numLot', v)} options={f.type === 'entree' ? [] : L.map((x) => ({ value: x.numLot, label: x.numLot, sub: hygStockU(db, p, x.restant) }))} placeholder="n° sur le bidon" aria-label="Lot du mouvement" /></Field></G>}
        {f.type === 'entree' ? <G n={3}><Field label="À utiliser avant le" champ="peremption"><DI value={f.peremption || ''} onChange={(v) => set('peremption', v)} aria-label="À utiliser avant le" /></Field><Field label="Fournisseur"><TI value={f.fournisseur || ''} onChange={(v) => set('fournisseur', v)} aria-label="Fournisseur du mouvement" /></Field><Field label="N° de bon de livraison"><TI value={f.bon || ''} onChange={(v) => set('bon', v)} aria-label="N° de bon du mouvement" /></Field></G> : null}
        {f.type !== 'entree' && !compte ? <Field label="Motif"><SI plain value={f.motif || 'autre'} onChange={(v) => set('motif', v)} options={motifs.map(([k, l]) => ({ value: k, label: l }))} aria-label="Motif du mouvement" /></Field> : null}
        <Field label="Notes" champ="notes"><TA value={f.notes || ''} onChange={(v) => set('notes', v)} rows={2} aria-label="Notes du mouvement" /></Field>
        <p className="text-sm" data-hyg-stock-apercu=""><span>Stock calculé au</span> <span className="num">{fmtDate(f.date)}</span> : <b className="num" translate="no">{hygStockU(db, p, st)}</b>{ecart != null ? <> · <span>écart</span> <b className={cx('num', ecart < 0 && 'text-bad')} translate="no">{ecart > 0 ? '+' : ''}{hygStockU(db, p, ecart)}</b></> : null}</p>
        {m && m.reception ? <DocsPanel cible={{ type: 'receptionHygiene', id: m.reception }} kind="receptionHygiene" locked={isLocked(db, m.date)} /> : null}
        {f.type === 'sortie' ? <p className="help">Une utilisation en nettoyage se note dans le journal d’hygiène (avec sa quantité) : elle est déduite du stock toute seule.</p> : null}
      </div>
      {m ? <EcrSuivi kind="mouvHyg" id={m.id} date={m.date} /> : null}{/* 0.199.0-alpha.1 : correction gardée, motif */}
    </FormSheet>
  );
}
// fiche d'un produit : stock, mouvements, lots reçus et utilisés
function HygStockBloc({ p }) {
  const { db, uid } = useApp(); const suppr = useSupprimer(); const [form, setForm] = useState(null); const [recu, setRecu] = useState(false); const [lot, setLot] = useState(null); const [tout, setTout] = useState(false);
  const ecr = hygEcrit(db, uid) && !p.archive; const F = hygStockFil(db, p.id); const suivi = F.debut; const H = F.lignes.slice().reverse(); const vus = tout ? H : H.slice(0, 12); const LT = hygLotsSuivis(db, p.id); const auj = todayISO();
  const nomM = (x) => (x.kind === 'usage' ? 'Utilisation' : hasNum(x.m.compte) ? 'Inventaire' : x.type === 'regul' ? 'Écart' : x.type === 'sortie' ? 'Sortie' : 'Réception');
  return (<>
    <Sec title="Stock" className="mt-4" right={ecr ? <><Btn size="sm" kind="primary" onClick={() => setRecu(true)} data-hyg-stock-reception="">＋ Réception…</Btn><Btn size="sm" onClick={() => setForm({ type: 'regul' })} data-hyg-stock-inventaire="">Inventaire…</Btn><Btn size="sm" onClick={() => setForm({ type: 'sortie' })} disabled={!suivi} data-hyg-stock-sortie="">Sortie…</Btn></> : null}>
      <div data-hyg-stock-bloc={p.id}>
        {!suivi ? <p className="text-sm text-ink2">Le stock n’est pas suivi : enregistrez une réception ou un inventaire pour commencer.</p> : <>
          <p className="mb-2 flex flex-wrap items-center gap-2 text-sm"><span>En stock :</span> <HygStockChip p={{ ...p, suiviStock: true }} />{hasNum(p.seuil) ? <span className="text-ink2"><span>stock minimal</span> <span translate="no">{hygStockU(db, p, p.seuil)}</span></span> : null}{hygSuivi(p) ? null : <Chip>alertes désactivées</Chip>}</p>
          {F.sansQuantite ? <div className="mb-2" data-hyg-stock-sans-quantite={F.sansQuantite}><Notice tone="info">{`${F.sansQuantite} utilisation(s) sans quantité au journal d’hygiène : non déduites. Un inventaire remet le stock à jour.`}</Notice></div> : null}
          {F.autreUnite ? <div className="mb-2"><Notice>{`${F.autreUnite} utilisation(s) notées dans une autre unité : non déduites.`}</Notice></div> : null}
          <Tbl perso={false} rows={vus.map((x, i) => ({ ...x, cle: `${x.kind}${x.id}${i}` }))} empty="Aucun mouvement." cols={[{ h: 'Date', r: (x) => <span className="num">{fmtDate(x.date)}</span> }, { h: 'Mouvement', r: (x) => <span data-hyg-fil={x.kind}>{nomM(x)}</span> },
            { h: 'Détail', r: (x) => <span className="text-xs">{x.numLot ? <><span>lot</span> <span translate="no">{x.numLot}</span></> : null}<span translate="no">{[x.kind === 'usage' ? hygCiblesTexte(db, x.h) : '', x.m && x.m.bon ? `n° ${x.m.bon}` : '', x.m && x.m.notes].filter(Boolean).map((y, i) => (i || x.numLot ? ` — ${y}` : y)).join('')}</span>{x.m && hygReceptionDocs(db, x.m.reception).length ? <span className="ml-1" title="Bon de livraison joint" data-hyg-bon-joint={x.m.reception}>📎</span> : null}</span> },
            { h: 'Quantité', cls: 'r', r: (x) => <span className={cx('num', x.qty < 0 && 'text-bad')} translate="no">{x.qty > 0 ? '+' : ''}{fmt(x.qty, 2)}</span> }, { h: 'Stock', cls: 'r', r: (x) => <b className="num" translate="no">{fmt(x.solde, 2)}</b> },
            { h: '', r: (x) => (x.kind !== 'mouv' ? null : !ecr || isLocked(db, x.date) ? <span className="flex gap-1"><FicheEntiteBtn kind="mouvHyg" ids={[x.id]} label="🖨" />{ecr ? <Chip>🔒 figée</Chip> : null}</span> : <LigneActions avant={<FicheEntiteBtn kind="mouvHyg" ids={x.m.reception ? hygReceptionLignes(db, x.m.reception).map((y) => y.id) : [x.id]} label="🖨" />} titre={`${nomM(x)} ${fmtDate(x.date)}`} onModifier={() => setForm({ id: x.id })} onSupprimer={() => suppr('Supprimer ce mouvement ?', (d) => hygMouvementDelete(d, x.id), 'Mouvement supprimé.', { apres: (r) => (r.docs || []).forEach((k) => docDel(k).catch(() => { /* déjà absent */ })) })} />) }]} />
          {H.length > vus.length ? <Btn size="sm" kind="ghost" className="mt-1" onClick={() => setTout(true)}>{`Tout afficher (${H.length})`}</Btn> : null}</>}
      </div>
    </Sec>
    {LT.length ? <Sec title={suivi ? `Lots du fournisseur (${LT.length})` : `Lots du fournisseur utilisés (${LT.length})`} className="mt-4"><ul className="divide-y divide-[var(--line)] text-sm">{LT.slice(0, 40).map((x) => <li key={x.numLot} className="py-1.5" data-hyg-lot-produit={x.numLot}>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1"><b translate="no">{x.numLot}</b>{x.peremption ? <span className={cx('text-xs', x.peremption < auj ? 'text-bad' : 'text-ink2')}>{`à utiliser avant le ${fmtDate(x.peremption)}`}</span> : null}
        {x.restant != null ? <span className="text-xs" data-hyg-lot-restant={x.numLot}><span>reste</span> <b className="num" translate="no">{hygStockU(db, p, x.restant)}</b></span> : null}
        <span className="ml-auto flex flex-wrap items-center gap-x-2 text-xs text-ink2">{x.recuLe ? <span>{`reçu le ${fmtDate(x.recuLe)}`}</span> : null}{x.n ? <span className="num">{x.premiere === x.derniere ? fmtDate(x.premiere) : `${fmtDate(x.premiere)} → ${fmtDate(x.derniere)}`}</span> : null}<span>{`${x.n} entrée(s)`}</span><Btn size="sm" kind="ghost" onClick={() => setLot(x.numLot)} data-hyg-lot-tracer={x.numLot}>🔎 Tracer</Btn></span></div>
      {x.cibles.length ? <div className="text-xs text-ink2" translate="no">{x.cibles.slice(0, 12).join(', ')}{x.cibles.length > 12 ? '…' : ''}</div> : null}</li>)}</ul>{F.lignes.some((x) => x.kind === 'mouv' && hasNum(x.m.compte)) ? <p className="help mt-1">Reste par lot : quantité reçue moins les utilisations et sorties notées. Un inventaire porte sur le total du produit, pas sur chaque lot.</p> : null}</Sec> : null}
    {recu ? <HygReceptionSheet produitId={p.id} onClose={() => setRecu(false)} /> : null}
    {form ? <HygMouvForm produitId={p.id} id={form.id} type={form.type} onClose={() => setForm(null)} /> : null}
    {lot ? <ProduitLotSheet domaine="hygiene" produitId={p.id} numLot={lot} onClose={() => setLot(null)} /> : null}
  </>);
}
// réglages du stock dans le formulaire du produit
function HygStockChamps({ f, set }) {
  return (<div data-hyg-stock-champs=""><h4 className="mt-2 font-semibold">Stock</h4><div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-2"><Check checked={!!f.suiviStock} onChange={(v) => set('suiviStock', v)} label="Suivre le stock (réceptions, utilisations du journal, inventaires)" />
    {f.suiviStock ? <label className="flex items-center gap-2 text-sm"><span>Stock minimal (alerte)</span><NI style={{ width: 90 }} value={f.seuil} onChange={(v) => set('seuil', v)} aria-label="Stock minimal" /><span>{hygLib(HYG_UNITES, f.unite)}</span></label> : null}</div></div>);
}
// produits à recommander, à compter ou périmés (tête de la liste des produits)
function HygStockATraiterListe({ onVoir }) {
  const { db } = useApp(); const L = hygStockATraiter(db); if (!L.length) return null;
  return (<div className="mb-3" data-hyg-stock-a-traiter={L.length}><Notice title={`Stock à traiter (${L.length})`}><ul className="mt-1 space-y-1">{L.map((x) => <li key={x.p.id} className="flex flex-wrap items-center gap-2"><button type="button" className="linkish" onClick={() => onVoir(x.p.id)}><b translate="no">{x.p.nom}</b></button>
    {x.negatif ? <span>stock calculé négatif : réception oubliée ou inventaire à faire</span> : x.bas ? <span><span>stock minimal atteint :</span> <span translate="no">{hygStockU(db, x.p, x.stock)}</span></span> : null}{x.perimes.map((l) => <span key={l.numLot}><span>lot</span> <span translate="no">{l.numLot}</span> <span>{`à utiliser avant le ${fmtDate(l.peremption)}`}</span></span>)}</li>)}</ul></Notice></div>);
}
// journal d'hygiène : lot du fournisseur, choisi parmi les lots en stock ou saisi librement ; stock restant sous le produit
function HygLotChamp({ l, i, p, onChange, date, sauf }) {
  const { db } = useApp(); const suivi = hygSuivi(p) && hygMouvements(db, p.id).length > 0; const L = suivi ? hygLotsSuivis(db, p.id).filter((x) => x.restant > 0.0005 || hygLotCle(x.numLot) === hygLotCle(l.numLot)) : [];
  const choisir = (v) => { const x = L.find((y) => y.numLot === v); onChange({ numLot: String(v || '').slice(0, HYG_LOT_MAX), ...(x && x.peremption ? { peremption: x.peremption } : {}) }); };
  return (<div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm" data-hyg-lot={i}>
    <span className="flex items-center gap-1"><span className="text-ink2">Lot du fournisseur</span>{L.length ? <span style={{ width: 200 }}><ComboLibre value={l.numLot || ''} onChange={choisir} options={L.map((x) => ({ value: x.numLot, label: x.numLot, sub: x.restant != null ? hygStockU(db, p, x.restant) : '' }))} placeholder="n° sur le bidon" aria-label={`Lot du fournisseur du produit ${i + 1}`} /></span>
      : <input className="inp" style={{ width: 150 }} value={l.numLot || ''} maxLength={HYG_LOT_MAX} onChange={(e) => onChange({ numLot: e.target.value })} placeholder="n° sur le bidon" aria-label={`Lot du fournisseur du produit ${i + 1}`} />}</span>
    <label className="flex items-center gap-1"><span className="text-ink2">À utiliser avant le</span><DI value={l.peremption || ''} onChange={(v) => onChange({ peremption: v })} aria-label={`Date de péremption du produit ${i + 1}`} /></label>
    {suivi ? <span className="text-xs text-ink2" data-hyg-ligne-stock={i}><span>en stock :</span> <span className="num" translate="no">{hygStockU(db, p, hygStock(db, p.id, date, { hygieneId: sauf }))}</span></span> : null}
  </div>);
}

/* ---------- champ personnalisé de type « Équipement » ---------- */
function CpEquipChoix({ d, value, onChange }) {
  const { db } = useApp(); const V = Array.isArray(value) ? value : []; const O = cpEquipProposes(db, d, V); const nom = (id) => { const e = O.find((x) => x.id === id); return e ? equipLibelle(e) : id; };
  if (!O.length) return <p className="help">Aucun matériel de ce type dans le parc : ajoutez-le dans Équipements › Parc.</p>;
  const bascule = (id) => onChange(V.includes(id) ? V.filter((x) => x !== id) : [...V, id].slice(0, CP_EQUIP_MAX));
  return (<div data-cp-equip={(d && d.id) || ''}>{O.length <= 14 ? <div className="flex flex-wrap gap-1.5" role="group" aria-label={(d && d.label) || 'Équipement'}>{O.map((e) => <button key={e.id} type="button" className={cx('opr-tog', V.includes(e.id) && 'on')} aria-pressed={V.includes(e.id)} onClick={() => bascule(e.id)} translate="no" data-cp-equip-id={e.id}>{equipLibelle(e)}</button>)}</div>
    : <><div className="mb-1 flex flex-wrap gap-1">{V.map((id) => <span key={id} className="chip"><span translate="no">{nom(id)}</span> <button type="button" className="linkish" onClick={() => bascule(id)} aria-label={`Retirer ${nom(id)}`}>✕</button></span>)}</div>
      <Combo value="" onChange={(v) => { if (v && !V.includes(v)) bascule(v); }} options={O.filter((e) => !V.includes(e.id)).map((e) => ({ value: e.id, label: equipLibelle(e) }))} placeholder="＋ Ajouter un matériel…" aria-label={(d && d.label) || 'Équipement'} /></>}</div>);
}
// réglage du champ : types de matériel proposés (aucun = tout le parc)
function CpEquipTypesChoix({ value, onChange }) {
  const V = cpEquipTypes({ equipTypes: value });
  return (<Group label="Matériel proposé" help="Aucun type choisi : tout le parc en service est proposé."><div className="flex flex-wrap gap-1.5" data-cp-equip-types={V.length}>{EQUIP_CATEGORIES.map(([k, l]) => <button key={k} type="button" className={cx('opr-tog', V.includes(k) && 'on')} aria-pressed={V.includes(k)} onClick={() => onChange(V.includes(k) ? V.filter((x) => x !== k) : [...V, k])} data-cp-equip-type={k}>{l}</button>)}</div></Group>);
}
