/* ============ RÉCEPTION DE FLACONS, SORTIE D'UN LOT FINI (0.105.0-alpha.1) ============
   Formulaire de la réception de vin en flacons : une ligne = format + nombre + état (sur lattes, sur pointes, dégorgés, mis en flacons) ;
   formats selon l'état (tirage ou mise) ; dosage des dégorgés, DDM des vins mis. Sortie (casse, prélèvement, vente, destruction) d'un lot
   de flacons sur lattes OU d'un lot fini. Moteur : 16jh-reception-flacons.js. */

function FlaconsEditor({ db, f, upd, lecture, prefixe = '' }) { // prefixe : lignes d'un autre lot de la même réception (0.165.0-alpha.1)
  const L = Array.isArray(f.flacons) && f.flacons.length ? f.flacons : [{ format: 'bouteille', nb: '', etat: 'lattes' }];
  const set = (i, p) => upd({ flacons: L.map((x, k) => (k === i ? { ...x, ...p } : x)) });
  const etatChange = (i, e) => { const x = L[i]; const ok = receptionFormatsPour(db, e, '').some((y) => y.id === x.format); set(i, { etat: e, ...(ok ? {} : { format: 'bouteille' }) }); };
  const lignes = L.map((x) => ({ format: x.format, nb: num(x.nb), L: (tirageFormat(x.format) || {}).L || 0.75, etat: x.etat })).filter((x) => x.nb > 0);
  const e = receptionFiniEtat(lignes); const sl = receptionSurLattes(lignes);
  return (<div className="grid gap-3" data-flacons={L.length}>
    <Group label="Flacons reçus (une ligne par format et par état)" champ={`${prefixe}flacons`}>
      <div className="grid gap-2">
        {L.map((x, i) => <div key={i} className="flex flex-wrap items-end gap-2" data-flacon={i} data-champ={`${prefixe}flacons.${i}`}>
          <div data-champ={`${prefixe}flacons.${i}.etat`}><SI plain value={x.etat || 'lattes'} onChange={(v) => etatChange(i, v)} options={RECEPTION_ETATS.map((s) => ({ value: s.id, label: s.label }))} aria-label={`État ${i + 1}`} data-flacon-etat={i} disabled={lecture} /></div>
          <div data-champ={`${prefixe}flacons.${i}.format`}><SI plain value={x.format || 'bouteille'} onChange={(v) => set(i, { format: v })} options={receptionFormatsPour(db, x.etat || 'lattes', x.format).map((t) => ({ value: t.id, label: t.label, ...(t.perso ? { donnee: true } : {}) }))} aria-label={`Format ${i + 1}`} data-flacon-format={i} disabled={lecture} /></div>
          <div className="w-28" data-champ={`${prefixe}flacons.${i}.nb`}><NI entier value={x.nb} onChange={(v) => set(i, { nb: v })} placeholder="nombre" aria-label={`Nombre de flacons ${i + 1}`} data-flacon-nb={i} /></div>
          {L.length > 1 && !lecture ? <Btn size="sm" kind="ghost" onClick={() => upd({ flacons: L.filter((y, k) => k !== i) })} aria-label="Retirer la ligne" data-flacon-retirer={i}>✕</Btn> : null}
          {receptionEtatFini(x.etat) ? <FlaconLigneFini db={db} x={x} i={i} set={set} lecture={lecture} prefixe={prefixe} /> : <FlaconLigneRang db={db} f={f} x={x} i={i} set={set} lecture={lecture} prefixe={prefixe} />}
        </div>)}
        <div className="flex flex-wrap items-center gap-2">{lecture ? null : <Btn size="sm" onClick={() => upd({ flacons: [...L, { format: 'magnum', nb: '', etat: (L[L.length - 1] || {}).etat || 'lattes' }] })} data-flacon-ajouter="">＋ Ligne</Btn>}
          <span className="text-sm text-ink2" data-flacons-total="">{`${fmt(receptionNb(lignes))} flacons · ${fmtL(receptionVolL(lignes))}`}</span></div>
      </div>
    </Group>
    {e ? <div data-flacons-fini={e}><Notice tone="info">{e === 'mis' ? 'Les vins mis en flacons forment aussitôt un lot fini, comme une mise en flacons : habillage, mise en carton et DRM des flacons finis.' : 'Les flacons dégorgés forment aussitôt un lot fini, comme un dégorgement : habillage, mise en carton et DRM des flacons finis.'}{sl.length ? ' Les flacons sur lattes ou sur pointes restent dans le lot.' : ''}</Notice></div> : null}
    {e === 'degorges' ? <G><Field label="Dosage des flacons dégorgés (g/L, facultatif)" champ={`${prefixe}finiDosage`}><NI value={f.finiDosage || ''} onChange={(v) => upd({ finiDosage: v })} aria-label="Dosage des flacons dégorgés" data-flacons-dosage="" /></Field><div /></G> : null}
    {e === 'mis' ? <G><Field label="Date de durabilité minimale (DDM, facultatif)" champ={`${prefixe}finiDdm`}><DI value={f.finiDdm || ''} onChange={(v) => upd({ finiDdm: v })} /></Field><div /></G> : null}
  </div>);
}

// 0.196.0-alpha.1 : emplacement d'une ligne de flacons dégorgés ou mis
function FlaconLigneFini({ db, x, i, set, lecture, prefixe = '' }) {
  const [ouvert, setOuvert] = useState(!!x.placeFini); if (!x.placeFini && !emplacements(db).some((e) => !e.masque)) return null;
  if (!ouvert) return lecture ? null : <Btn size="sm" kind="ghost" onClick={() => setOuvert(true)} data-flacon-rang-ouvrir={i}>Emplacement…</Btn>;
  return (<div className="basis-full pl-3" style={{ borderLeft: '2px solid var(--line)' }} data-flacon-rang={i}><Field label="Emplacement de cette ligne" help="Facultatif : où ces flacons sont rangés à l’arrivée." champ={`${prefixe}flacons.${i}.placeFini`}><PlaceSelect value={x.placeFini || ''} onChange={(v) => set(i, { placeFini: v })} vide="Sans emplacement" disabled={lecture} placeholder="Emplacement…" aria-label={`Emplacement ${i + 1}`} data-flacon-place={i} /></Field></div>);
}

// 0.148.0-alpha.1 : emplacement et rangement d'une ligne sur lattes ou sur pointes (repliés tant qu'ils ne sont pas réglés)
function FlaconLigneRang({ db, f, x, i, set, lecture, prefixe = '' }) {
  const aPlaces = emplacements(db).some((e) => !e.masque); const r = x.rangement && x.rangement.mode ? x.rangement : null;
  const [ouvert, setOuvert] = useState(!!(x.place || r)); const resume = [x.place ? btPlaceNom(db, x.place === BT_SANS_PLACE ? '' : x.place) : '', r ? btRangementNom(r.mode) : ''].filter(Boolean).join(' · ');
  if (!ouvert) return lecture ? null : <Btn size="sm" kind="ghost" onClick={() => setOuvert(true)} data-flacon-rang-ouvrir={i}>{aPlaces ? 'Emplacement, rangement…' : 'Rangement…'}</Btn>;
  return (<div className="basis-full grid gap-2 pl-3" style={{ borderLeft: '2px solid var(--line)' }} data-flacon-rang={i}>
    {resume ? <span className="text-xs text-ink2" data-flacon-rang-resume={i}>{resume}</span> : null}
    {aPlaces ? <Field label="Emplacement de cette ligne" help="Laisser vide : l’emplacement de la réception." champ={`${prefixe}flacons.${i}.place`}><PlaceSelect value={x.place || ''} onChange={(v) => set(i, { place: v })} vide="Celui de la réception" sans disabled={lecture} aria-label={`Emplacement ${i + 1}`} data-flacon-place={i} /></Field> : null}
    <BtRangement db={db} f={{ rangement: x.rangement, date: f.date }} upd={(p) => { if (p.rangement !== undefined) set(i, { rangement: p.rangement }); }} format={x.format} tirage lecture={lecture} prefixe={`${prefixe}flacons.${i}.`} />
  </div>);
}

// source d'une sortie : lot de flacons sur lattes (comme avant), lot fini (dégorgé, mis) ou, depuis 0.165.0-alpha.1, lot habillé ou mise en carton
function SortieSourceChamps({ db, Rd, f, upd, sauf }) {
  const hab = f.sourceKind === 'hab'; const fini = f.sourceKind === 'fini'; const FP = fini ? finisSortieProposes(db, f.date, f.finiId, sauf) : []; const HP = hab ? habSortieProposes(db, f.date, f.habId, sauf) : []; const hx = hab ? habDe(db, f.habId) : null;
  const fi = fini ? finiDe(db, f.finiId) : hx ? habillageFini(db, hx) : null; const FF = ((fi && fi.formats) || []).filter((x) => x && x.format);
  const dispo = hx ? habDispo(db, { type: 'habillage', id: hx.id }, { date: f.date, sauf }) : fini && fi ? habDispo(db, { type: 'fini', id: fi.id }, { date: f.date, sauf }) : 0;
  return (<>
    <G><CF k="date" label="Date"><DI value={f.date} onChange={(v) => upd({ date: v })} /></CF>
      <Field label="Flacons concernés" champ="sourceKind"><SI plain value={hab ? 'hab' : fini ? 'fini' : 'lot'} onChange={(v) => upd({ sourceKind: v, sourceLotId: '', finiId: '', habId: '', format: '', deStade: '', dePlace: '' })} options={[{ value: 'lot', label: 'Sur lattes ou sur pointes (lot de tirage)' }, { value: 'fini', label: 'Dégorgés ou mis en flacons (lot fini)' }, { value: 'hab', label: 'Habillés ou en carton (lot habillé)' }]} aria-label="Flacons concernés" data-sortie-source="" /></Field></G>
    {hab ? <G><Field label="Lot habillé ou mise en carton" champ="habId"><SI value={f.habId || ''} onChange={(v) => upd({ habId: v, format: '' })} placeholder="Lot habillé…" options={blocOptions(db, HP.map((x) => ({ value: x.id, label: `${x.code} · ${fmt(x.nb)} flacons disponibles`, donnee: true })), (v) => { const h = (db.habillages || []).find((x) => x && x.id === v); const y = h && habillageFini(db, h); return y ? ['fini', y.id] : null; })} data-sortie-hab="" aria-label="Lot habillé ou mise en carton" /></Field>
      {FF.length > 1 ? <CF k="format" label="Format des flacons"><SI value={f.format || ''} onChange={(v) => upd({ format: v })} placeholder="Format…" options={FF.map((x) => ({ value: x.format, label: btFormatNom(x.format) }))} /></CF> : <div />}</G>
      : fini ? <G><CF k="finiId" label="Lot fini"><SI value={f.finiId || ''} onChange={(v) => upd({ finiId: v, format: '' })} placeholder="Lot fini…" options={blocOptions(db, FP.map((x) => ({ value: x.id, label: `${x.code} · ${fmt(x.nb)} flacons disponibles`, donnee: true })), 'fini')} data-sortie-fini="" /></CF>
      {FF.length > 1 ? <CF k="format" label="Format des flacons"><SI value={f.format || ''} onChange={(v) => upd({ format: v })} placeholder="Format…" options={FF.map((x) => ({ value: x.format, label: btFormatNom(x.format) }))} /></CF> : <div />}</G>
      : <CF k="sourceLotId" label="Lot de flacons sur lattes"><SI value={f.sourceLotId} onChange={(v) => upd({ sourceLotId: v, format: '', deStade: '', dePlace: '' })} placeholder="Lot de tirage…" options={blocOptions(db, Object.values(Rd.tir).filter((t) => t.nb > 0 || t.lotId === f.sourceLotId).map((t) => ({ value: t.lotId, label: `${lotCode(db, Rd, t.lotId)} · ${fmt(t.nb)} flacons sur lattes` })), 'lot')} /></CF>}
    {hx ? <p className="help" data-sortie-hab-dispo={dispo}>{`Disponibles à cette date : ${fmt(dispo)} flacons.`}</p> : null}
    {fini && fi ? <p className="help" data-sortie-fini-dispo={dispo}>{`Disponibles à cette date (non habillés) : ${fmt(dispo)} flacons.`}</p> : null}
  </>);
}
