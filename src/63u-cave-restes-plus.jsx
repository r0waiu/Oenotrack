/* ============ RESTES DE LA CAVE ET DE LA CUVERIE (0.181.0-alpha.1) ============
   Flacons dégorgés, habillés ou en cartons rangés dans un emplacement, cartons entamés réunis, étiquettes QR des emplacements.
   Moteur : 16jzp-cave-restes-plus.js. */

// répartition des flacons d'un lot fini, d'un lot habillé ou d'une mise en carton, à une date
function FlaconsRangSheet({ s, onClose }) {
  const { db, uid, defaultDate, confirm } = useApp(); const act = useActFiche(); const x = flaconsRangNoeud(db, s) || {}; const auj = defaultDate && defaultDate >= (x.date || '') ? defaultDate : x.date || defaultDate;
  const e0 = flaconsRangEtat(db, s, auj, { complet: true }); const [f, setF] = useState({ date: auj, lignes: e0.lignes.length ? e0.lignes.map((l) => ({ place: l.place, nb: String(l.nb) })) : [{ place: '', nb: e0.stock ? String(e0.stock) : '' }] });
  const e = flaconsRangEtat(db, s, f.date, { complet: true }); const set = (i, p) => setF((y) => ({ ...y, lignes: y.lignes.map((l, k) => (k === i ? { ...l, ...p } : l)) })); const range = sum(f.lignes, (l) => (l.place ? num(l.nb) : 0)); const H = flaconsRangListe(x).slice().reverse(); const carton = s.type === 'habillage' && x.type === 'carton';
  const save = () => { const r = act((d) => flaconsRangSave(d, s, f, uid), 'Emplacements enregistrés.'); if (r && r.ok) onClose(); return r; };
  const retirer = async (p) => { if (await confirm({ title: 'Retirer ce rangement ?', body: 'Les flacons restent en stock : seul leur emplacement à cette date est oublié.', ok: 'Retirer', danger: true })) act((d) => flaconsRangRetirer(d, s, p.id), 'Rangement retiré.'); };
  return (<FormSheet title={carton ? 'Ranger les cartons' : 'Ranger les flacons'} sub={<span translate="no">{[x.code, x.designation].filter(Boolean).join(' · ')}</span>} onClose={onClose} onSave={save}>
    <div className="grid gap-3" data-flacons-rang={s.id}>
      <Field label="Date" champ="date"><DI value={f.date} onChange={(v) => setF((y) => ({ ...y, date: v }))} aria-label="Date du rangement" /></Field>
      <p className="text-sm" data-flacons-rang-stock={e.stock}><span>En stock à cette date :</span> {carton ? <HabQuantite h={x} nb={e.stock} /> : <b className="num">{fmt(e.stock)}</b>}</p>
      <div className="grid gap-2" data-champ="lignes">{f.lignes.map((l, i) => (<div key={i} className="flex flex-wrap items-end gap-2" data-flacons-rang-ligne={i}>
        <Field label="Emplacement" champ={`lignes.${i}.place`} className="min-w-0 flex-1"><PlaceSelect value={l.place} onChange={(v) => set(i, { place: v })} vide="Choisir…" placeholder="Emplacement…" aria-label={`Emplacement, ligne ${i + 1}`} /></Field>
        <Field label="Flacons" champ={`lignes.${i}.nb`} className="w-28"><NI value={l.nb} onChange={(v) => set(i, { nb: v })} aria-label={`Flacons, ligne ${i + 1}`} data-flacons-rang-nb={i} /></Field>
        {f.lignes.length > 1 ? <Btn size="sm" kind="ghost" onClick={() => setF((y) => ({ ...y, lignes: y.lignes.filter((z, k) => k !== i) }))} aria-label={`Retirer la ligne ${i + 1}`}>✕</Btn> : null}</div>))}</div>
      <div className="flex flex-wrap items-center gap-2"><Btn size="sm" onClick={() => setF((y) => ({ ...y, lignes: [...y.lignes, { place: '', nb: e.stock > range ? String(e.stock - range) : '' }] }))} data-flacons-rang-ajouter="">＋ Emplacement</Btn><span className="text-sm text-ink2" data-flacons-rang-sans="">{`Sans emplacement : ${fmt(Math.max(0, e.stock - range))}`}</span></div>
      {H.length ? <details className="text-sm" data-flacons-rang-historique={H.length}><summary className="linkish">{`Rangements enregistrés (${H.length})`}</summary><ul className="mt-1 space-y-1">{H.map((p) => <li key={p.id} className="flex flex-wrap items-center gap-2"><span className="num">{fmtDate(p.date)}</span><span translate="no">{p.lignes.map((l) => `${emplacementChemin(db, l.place)} (${fmt(l.nb)})`).join(', ') || '—'}</span><Btn size="sm" kind="ghost" onClick={() => retirer(p)} aria-label={`Retirer le rangement du ${fmtDate(p.date)}`}>✕</Btn></li>)}</ul></details> : null}
    </div>
  </FormSheet>);
}
// où sont ces flacons (fiche du lot fini, liste des habillages) ; compact = une cellule
function FlaconsRangTexte({ s, compact }) {
  const { db } = useApp(); const lc = useLectureSeule('cave'); const ld = useLectureSeule('degorgement'); const lect = lc && ld; const [ouv, setOuv] = useState(false); const e = useMemo(() => flaconsRangEtat(db, s, '', { complet: true }), [db, s.type, s.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!emplacements(db).some((x) => !x.masque) || (!e.stock && !e.trop)) return null;
  return (<div className={compact ? 'text-xs' : 'mb-5 flex flex-wrap items-center gap-2 text-sm'} data-flacons-ou={s.id} data-flacons-ou-n={e.lignes.length}>
    {e.lignes.map((l) => <Chip key={l.place}><span>📍 </span><span translate="no">{emplacementChemin(db, l.place)}</span>{' · '}<span className="num">{fmt(l.nb)}</span></Chip>)}
    {!e.lignes.length && !compact ? <span className="text-ink2">Emplacement non indiqué.</span> : null}{e.trop ? <Chip tone="warn">rangement à revoir</Chip> : null}
    {lect ? null : <Btn size="sm" kind={compact ? 'ghost' : undefined} onClick={() => setOuv(true)} data-flacons-ranger={s.id}>{e.lignes.length ? 'Ranger ailleurs…' : 'Ranger…'}</Btn>}
    {ouv ? <FlaconsRangSheet s={s} onClose={() => setOuv(false)} /> : null}</div>);
}

/* ---------- cartons entamés ---------- */
function HabReconstituerForm({ groupe, onClose }) {
  const { db, uid, defaultDate } = useApp(); const act = useActFiche(); const L = groupe.lignes; const tard = L.reduce((m, l) => (l.h.date > m ? l.h.date : m), ''); const [f, setF] = useState(() => { const v = L[0].h.id; let reste = groupe.par - L[0].unites; return { date: defaultDate > tard ? defaultDate : tard, versId: v, nb: Object.fromEntries(L.slice(1).map((l) => { const n = Math.min(reste, l.unites); reste -= n; return [l.h.id, n ? String(n) : '']; })) }; });
  const A = L.filter((l) => l.h.id !== f.versId); const total = (L.find((l) => l.h.id === f.versId) || { unites: 0 }).unites + sum(A, (l) => num(f.nb[l.h.id]));
  const save = () => { const r = act((d) => habReconstituer(d, { date: f.date, versId: f.versId, lignes: A.map((l) => ({ id: l.h.id, nb: f.nb[l.h.id] })) }, uid), 'Cartons complétés.'); if (r && r.ok) onClose(); return r; };
  return (<FormSheet title="Compléter des cartons entamés" sub="Des flacons à l’unité du même lot réunis dans une seule mise en carton : le stock total ne change pas." onClose={onClose} onSave={save} saveLabel="✓ Compléter"><div className="grid gap-3" data-hab-reconstituer={L.length}>
    <G><Field label="Date" champ="date"><DI value={f.date} onChange={(v) => setF({ ...f, date: v })} aria-label="Date" /></Field><Field label="Cartons complétés" champ="versId"><SI plain value={f.versId} onChange={(v) => setF({ ...f, versId: v })} options={L.map((l) => ({ value: l.h.id, label: `${l.h.code} · ${fmt(l.unites)}`, donnee: true }))} aria-label="Mise en carton complétée" /></Field></G>
    <div className="grid gap-2" data-champ="lignes">{A.map((l, i) => <Field key={l.h.id} champ={`lignes.${i}.nb`} label={<><span>Flacons pris dans</span> <span translate="no">{l.h.code}</span> <span className="num">{`(${fmt(l.unites)})`}</span></>}><NI value={f.nb[l.h.id] || ''} onChange={(v) => setF({ ...f, nb: { ...f.nb, [l.h.id]: v } })} aria-label={`Flacons pris dans ${l.h.code}`} data-hab-reconstituer-nb={i} /></Field>)}</div>
    <p className="text-sm" data-hab-reconstituer-total={total}>{`${fmt(total)} flacons à l’unité pour des cartons de ${fmt(groupe.par)}.`}</p></div></FormSheet>);
}
function HabEntamesNotice({ ids, lecture }) {
  const { db } = useApp(); const [ouv, setOuv] = useState(null); const G0 = useMemo(() => habEntames(db, ''), [db]); const L = G0.filter((g) => g.lignes.some((l) => ids.includes(l.h.id))); if (!L.length || lecture) return null;
  return (<div className="mb-3" data-hab-entames={L.length}><Notice tone="info" title="Cartons entamés du même lot"><div className="grid gap-1">{L.map((g) => <div key={g.cle} className="flex flex-wrap items-center gap-2"><span translate="no">{g.lignes.map((l) => `${l.h.code} (${fmt(l.unites)})`).join(' + ')}</span><Btn size="sm" onClick={() => setOuv(g)} data-hab-entame={g.cle}>Compléter…</Btn></div>)}</div></Notice>{ouv ? <HabReconstituerForm groupe={ouv} onClose={() => setOuv(null)} /> : null}</div>);
}
// flacons reçus d'autres cartons (formulaire de la mise en carton)
function HabRecusListe({ id, lecture }) {
  const { db, act, confirm } = useApp(); const h = habDe(db, id); const L = habRecus(h); if (!L.length) return null;
  const retirer = async (r) => { if (await confirm({ title: 'Retirer cette reconstitution ?', body: 'Les flacons reviennent dans leur mise en carton d’origine.', ok: 'Retirer', danger: true })) act((d) => habReconstitutionRetirer(d, id, r.id), 'Reconstitution retirée.'); };
  return <Group label="Flacons venus d’autres cartons"><div className="grid gap-1" data-hab-recus={L.length}>{L.map((r) => <div key={r.id} className="flex flex-wrap items-center gap-2 text-sm"><span className="num">{fmtDate(r.date)}</span><b className="num">{fmt(r.nb)}</b><span translate="no">{(habDe(db, r.de) || {}).code || '—'}</span>{lecture ? null : <Btn size="sm" kind="ghost" onClick={() => retirer(r)}>Retirer</Btn>}</div>)}</div></Group>;
}

/* ---------- étiquettes QR des emplacements ---------- */
function EmplacementsEtiquettesSheet({ ids, onClose }) {
  const { db } = useApp(); const L = emplacementsArbre(db).map((x) => x.e).filter((e) => ids.includes(e.id)); const ref = useRef(null); const q = qrReglages(db); const lien = q.mode === 'lien' && qrBaseValide(q.base || qrBaseDefaut());
  const out = useReportOutput(ref, `etiquettes-emplacements-${todayISO()}`, { format: 'etiq-a4', units: (root) => Array.from(root.querySelectorAll('.etq-page')).map((el) => ({ el, orientation: 'portrait', fit: 'page', format: 'A4', marge: 0, svgScale: 4 })) }); const pages = []; for (let i = 0; i < L.length; i += 24) pages.push(L.slice(i, i + 24));
  return (<Sheet wide title="Étiquettes QR des emplacements" sub={`${L.length} emplacement(s) · planche A4 de 24 étiquettes 70 × 37 mm`} onClose={onClose} footer={<BoutonsSortie out={out} html={false} />}>
    <p className="help no-print mb-3">{lien ? 'L’appareil photo du téléphone ouvre la fiche de l’emplacement dans Œnotrack en ligne ; le QR code ne contient aucune donnée de la cave.' : 'Ces étiquettes se lisent avec le scanner d’Œnotrack (Cave › Emplacements › 📷 Scanner).'}</p>
    <div className="etq-scroll"><div ref={ref} className="report etiquettes" data-format="a4" data-emp-etiquettes={L.length}>{pages.map((pg, i) => <div key={i} className="etq-page etq-page-a4">{pg.map((e) => { const P = emplacementLignee(db, e.id).slice(0, -1).map((y) => y.nom).join(' › '); return (
      <div key={e.id} className="etq etq-a4" data-emp-etiquette={e.id}><QrImage texte={qrTexteEmplacement(db, e.id, qrBaseDefaut())} titre={`QR ${e.nom}`} className="etq-qr" /><div className="etq-txt"><div className="etq-nom" translate="no">{e.nom}</div>{P ? <div className="etq-sub" translate="no">{P}</div> : null}<div className="etq-sub">{emplacementGenreNom(e.genre)}</div></div></div>); })}</div>)}</div></div>
    <QrAdresse className="mt-3" />
  </Sheet>);
}

/* ---------- contenant masqué du plan sur cet appareil ---------- */
function ContPlanIci({ id }) {
  const { toast } = useApp(); const [ici, basculer] = usePlanMasquesIci(); const m = ici.has(id);
  return <Btn size="sm" kind="ghost" className="no-print" onClick={() => { basculer([id], !m); toast(m ? 'Contenant remis sur le plan de cet appareil.' : 'Contenant masqué du plan sur cet appareil seulement.'); }} data-cont-plan-ici={m ? 'masque' : 'affiche'}>{m ? '👁 Remettre sur cet appareil' : '🙈 Masquer sur cet appareil'}</Btn>;
}
function MenuPlanIci({ id, onFait }) {
  const { toast } = useApp(); const [ici, basculer] = usePlanMasquesIci(); const m = ici.has(id);
  return <MenuItem ic={m ? '👁' : '🙈'} onClick={() => { onFait(); basculer([id], !m); toast(m ? 'Contenant remis sur le plan de cet appareil.' : 'Contenant masqué du plan sur cet appareil seulement.'); }} data-menu-plan-ici={m ? 'remettre' : 'masquer'}>{m ? 'Remettre sur cet appareil' : 'Masquer sur cet appareil'}</MenuItem>;
}
