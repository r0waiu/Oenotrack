/* ============ OPÉRATIONS & ASSEMBLAGES › TRAVAIL À FAÇON (0.193.0-alpha.1, document expérimental) ============
   Dossiers entre vous et un partenaire, dans les deux sens : envoi, retour, pertes, titres de mouvement, mouvements temporaires proposés
   pour la DRM, relevé imprimable. Produits et quantités seulement (ni tarif ni montant). Affiché si le document expérimental
   « Travail à façon » est activé. Moteur : 16yfc. */
function TfEtatChip({ e }) { const x = TF_ETATS[e.id] || TF_ETATS.attente; return <span data-tf-etat={e.id}><Chip tone={x[1]}><span>{x[0]}</span>{e.id === 'retard' ? <span translate="no">{` · ${e.jours} j`}</span> : null}</Chip></span>; }
const tfSensLabel = (id) => (TF_SENS.find((s) => s.id === id) || {}).label || '';
function TfPrestations({ d }) { return <span>{tfPrestationsLabels(d).map((l, i) => <Fragment key={l}>{i ? ', ' : ''}<span>{l}</span></Fragment>)}{d.prestationTexte ? <span translate="no">{` (${d.prestationTexte})`}</span> : null}</span>; }
const TfQte = ({ q }) => <span className="num" translate="no">{tfQteTexte(q) || '—'}</span>;

// rappel des retours en retard, en tête du journal des opérations
function TfRappelNotice({ onOuvrir }) {
  const { db, R } = useApp(); const L = useMemo(() => tfRappels(db, R).filter((x) => x.retard), [db, R]); if (!L.length) return null;
  return (<div className="mb-3" data-tf-rappel={L.length}><Notice tone="warn" title="Travail à façon : retours en retard"><span translate="no">{L.slice(0, 5).map((x) => `${x.d.numero} (${(tfPartenaire(db, x.d) || {}).nom || '?'}, ${fmtDate(x.d.retourPrevu)})`).join(' · ')}</span>{' '}<button type="button" className="linkish" onClick={onOuvrir} data-tf-rappel-ouvrir="">Voir les dossiers ›</button></Notice></div>);
}

function TravailFaconVue() {
  const { db, R } = useApp(); const lect = useLectureSeule('ops'); const [form, setForm] = useState(null); const [vu, setVu] = useState(''); const [rel, setRel] = useState(null); const [filtre, setFiltre] = useState('cours');
  const L = useMemo(() => tfReleve(db, R, {}), [db, R]); const cours = L.filter((x) => !x.d.solde); const retard = cours.filter((x) => x.etat.id === 'retard');
  const F = { cours, retard, prestataire: L.filter((x) => x.d.sens === 'prestataire'), client: L.filter((x) => x.d.sens === 'client'), tout: L }; const rows = [...(F[filtre] || L)].reverse().map((x) => ({ ...x, id: x.d.id }));
  return (<div className="space-y-5" data-travail-facon={L.length}>
    <DocExpBandeau id={TF_DOC} />
    <Sec title="Travail à façon" right={<span className="flex flex-wrap gap-2"><Btn disabled={!L.length} onClick={() => setRel({})} data-tf-releve-ouvrir="">🖨 Relevé</Btn>{lect ? null : <Btn kind="primary" onClick={() => setForm({})} data-tf-nouveau="">＋ Dossier</Btn>}</span>}>
      <Aide id="travail-facon" resume="Le vin part, il est travaillé, il revient : un dossier suit l’envoi et le retour.">Un dossier relie l’envoi, le retour, les pertes et les titres de mouvement, que vous fassiez travailler un prestataire ou que vous travailliez pour un client. Les opérations se saisissent comme d’habitude, puis se relient au dossier : un dossier ne modifie jamais une opération.</Aide>
      <p className="help mt-2" data-tf-avert="">{TF_AVERT}</p>
      {L.length ? <><div className="mt-3 mb-3 grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))' }}>
        <Kpi label="Dossiers en cours" value={fmt(cours.length)} /><Kpi label="Retours en retard" value={fmt(retard.length)} tone={retard.length ? 'bad' : undefined} onClick={retard.length ? () => setFiltre('retard') : undefined} va="Voir les retours en retard" />
        <Kpi label="Votre vin chez des prestataires" value={fmtL(sum(cours.filter((x) => x.d.sens === 'prestataire'), (x) => Math.max(0, x.bilan.envoye.volL - x.bilan.revenu.volL)))} /></div>
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Dossiers affichés">{[['cours', 'En cours'], ['retard', 'En retard'], ['prestataire', 'Chez un prestataire'], ['client', 'Pour un client'], ['tout', 'Tous']].map(([k, l]) => <Btn key={k} size="sm" kind={filtre === k ? 'primary' : undefined} aria-pressed={filtre === k} onClick={() => setFiltre(k)} data-tf-filtre={k}><span>{l}</span><span translate="no">{` (${F[k].length})`}</span></Btn>)}</div>
        {rows.length ? <Tbl id="travail-facon" rows={rows} onRow={(x) => setVu(x.id)} rowProps={(x) => ({ 'data-tf-ligne': x.id })} cols={[
          { h: 'Dossier', r: (x) => <b translate="no">{x.d.numero}</b> }, { h: 'Partenaire', r: (x) => <span><span translate="no">{(x.partenaire || {}).nom || '?'}</span><span className="block text-xs text-ink2">{tfSensLabel(x.d.sens)}</span></span> },
          { h: 'Prestations', r: (x) => <TfPrestations d={x.d} /> }, { h: 'Envoi le', r: (x) => <span className="num whitespace-nowrap">{fmtDate(x.d.date)}</span> }, { h: 'Envoyé', r: (x) => <TfQte q={x.bilan.envoye} /> },
          { h: 'Revenu', r: (x) => <TfQte q={x.bilan.revenu} /> }, { h: 'Retour prévu le', r: (x) => (x.d.retourPrevu ? <span className="num whitespace-nowrap">{fmtDate(x.d.retourPrevu)}</span> : '—') },
          { h: 'État', r: (x) => <span className="flex flex-wrap gap-1"><TfEtatChip e={x.etat} />{x.points.length && !x.d.solde ? <span data-tf-a-verifier={x.points.length}><Chip tone="warn"><span>à vérifier</span><span translate="no">{` : ${x.points.length}`}</span></Chip></span> : null}</span> }]} />
          : <p className="help" data-tf-aucun="">Aucun dossier pour ce choix.</p>}</>
        : <VideAction titre="Aucun dossier de travail à façon" texte="Ouvrez un dossier quand du vin part chez un prestataire ou arrive de chez un client." action={lect ? null : '＋ Dossier'} onAction={() => setForm({})} data="travail-facon" />}
    </Sec>
    {L.length ? <TfDrmSec lect={lect} /> : null}
    {form ? <TfForm id={form.id} onClose={(id) => { setForm(null); if (id) setVu(id); }} /> : null}
    {vu ? <TfSheet id={vu} onClose={() => setVu('')} onModifier={() => { const id = vu; setVu(''); setForm({ id }); }} onReleve={() => setRel({ id: vu })} /> : null}
    {rel ? <TfReleveSheet {...rel} onClose={() => setRel(null)} /> : null}
  </div>);
}

/* ---------- formulaire d'un dossier ---------- */
const tfS = (v) => (v === undefined || v === null || v === '' ? '' : String(v).replace('.', ','));
function TfForm({ id, onClose }) {
  const { db, R, uid } = useApp(); const act = useActFiche(); const d0 = id ? tfDe(db, id) : null;
  const vide = () => ({ lotId: '', designation: '', kg: '', volL: '', nb: '', attenduL: '', attenduNb: '' });
  const [f, setF] = useState(() => (d0 ? { ...d0, retourPrevu: d0.retourPrevu || '', pertesPct: tfS(d0.pertesPct), titreRecu: { numero: '', date: '', ...(d0.titreRecu || {}) }, mention: tfMention(d0), poste: d0.poste || '', lignes: d0.lignes.map((l) => ({ ...vide(), ...l, ...Object.fromEntries(['kg', 'volL', 'nb', 'attenduL', 'attenduNb'].map((k) => [k, tfS(l[k])])) })) }
    : { numero: '', sens: 'prestataire', partenaireId: '', prestations: [], prestationTexte: '', date: todayISO(), retourPrevu: '', lignes: [vide()], pertesA: 'prestataire', pertesPct: '', pertesTexte: '', titreRecu: { numero: '', date: '' }, mention: TF_MENTION, poste: '', notes: '' }));
  const set = (k, v) => setF((x) => ({ ...x, [k]: v })); const ligne = (i, p) => setF((x) => ({ ...x, lignes: x.lignes.map((l, j) => (j === i ? { ...l, ...p } : l)) }));
  const lots = useMemo(() => { const V = {}; Object.values(R.portions || {}).forEach((p) => { if (p.vol > 0.5) V[p.lotId] = (V[p.lotId] || 0) + p.vol; }); const pris = new Set((d0 ? d0.lignes : []).map((l) => l.lotId).filter(Boolean)); return (db.lots || []).filter((l) => l && (V[l.id] || pris.has(l.id) || (R.tir[l.id] && R.tir[l.id].nb > 0))).map((l) => ({ value: l.id, label: l.code, sub: V[l.id] ? fmtL(V[l.id]) : R.tir[l.id] ? `${fmt(R.tir[l.id].nb)} fl.` : '' })).sort((a, b) => frCompareNum(a.label, b.label)); }, [db, R]);
  const poste = (k) => { const x = tfReglage(db).postes[f.prestations[0]]; return k === '' ? `Selon la prestation (${((TF_POSTES.find((p) => p[0] === x) || [])[1]) || 'aucun'})` : (TF_POSTES.find((p) => p[0] === k) || [])[1]; };
  const enregistrer = () => { const r = act((d) => tfSave(d, f, id, uid), id ? 'Dossier modifié.' : 'Dossier ouvert.'); if (r && r.ok) onClose(r.id); };
  const client = f.sens === 'client';
  return (<Sheet wide title={d0 ? `Dossier ${d0.numero}` : 'Nouveau dossier de travail à façon'} sub="Produits, quantités, dates et titres : ni tarif, ni montant." onClose={() => onClose(id)} footer={<><Btn onClick={() => onClose(id)}>Annuler</Btn><Btn kind="primary" onClick={enregistrer} data-tf-ok="">✓ Valider</Btn></>}>
    <div className="space-y-4" data-tf-form="">
      <Group label="Qui travaille pour qui ?" champ="sens"><div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }} role="radiogroup" aria-label="Qui travaille pour qui ?">{TF_SENS.map((s) => <button key={s.id} type="button" role="radio" aria-checked={f.sens === s.id} className={cx('rounded-md border p-3 text-left', f.sens === s.id ? 'border-accent' : 'border-line')} onClick={() => set('sens', s.id)} data-tf-sens={s.id}><b className="block">{f.sens === s.id ? '✓ ' : ''}<span>{s.label}</span></b><span className="help">{s.aide}</span></button>)}</div></Group>
      <G><Field label={client ? 'Client' : 'Prestataire'} champ="partenaireId"><span data-tf-partenaire=""><ApporteurSelect value={f.partenaireId} onChange={(v) => set('partenaireId', v)} ariaLabel={client ? 'Client' : 'Prestataire'} /></span></Field>
        <Field label="N° du dossier" champ="numero" help="Vide : donné à la suite."><TI value={f.numero} onChange={(v) => set('numero', v)} placeholder={tfNumeroSuivant(db, f.date)} aria-label="N° du dossier" /></Field></G>
      <Group label="Prestations" champ="prestations"><div className="flex flex-wrap gap-2">{TF_PRESTATIONS.map((p) => { const on = f.prestations.includes(p.id); return <Btn key={p.id} size="sm" kind={on ? 'primary' : undefined} aria-pressed={on} onClick={() => set('prestations', on ? f.prestations.filter((x) => x !== p.id) : [...f.prestations, p.id])} data-tf-prestation={p.id}>{p.label}</Btn>; })}</div></Group>
      {f.prestations.includes('autre') ? <Field label="Préciser la prestation"><TI value={f.prestationTexte} onChange={(v) => set('prestationTexte', v)} aria-label="Préciser la prestation" /></Field> : null}
      <G><Field label="Date de l’envoi" champ="date"><DI value={f.date} onChange={(v) => set('date', v)} aria-label="Date de l’envoi" /></Field><Field label="Retour prévu le" champ="retourPrevu" help="Un rappel s’affiche si la date passe."><DI value={f.retourPrevu} onChange={(v) => set('retourPrevu', v)} aria-label="Retour prévu le" /></Field></G>
      <Group label="Produits envoyés" champ="lignes"><div className="space-y-3">{f.lignes.map((l, i) => (<div key={i} className="rounded-md border border-line p-3" data-tf-produit={i}>
        <div className="flex items-start gap-2"><div className="min-w-0 flex-1 space-y-2"><G><Field label="Lot" champ={`lignes.${i}.lotId`}><Combo value={l.lotId || ''} onChange={(v) => ligne(i, { lotId: v })} options={lots} placeholder="Lot (facultatif)" aria-label={`Lot ${i + 1}`} /></Field>
          <Field label="Produit" champ={`lignes.${i}.designation`}><TI value={l.designation} onChange={(v) => ligne(i, { designation: v })} placeholder="Description, sans lot" aria-label={`Produit ${i + 1}`} /></Field></G></div>
          {f.lignes.length > 1 ? <Btn size="sm" kind="ghost" onClick={() => set('lignes', f.lignes.filter((_, j) => j !== i))} aria-label={`Retirer le produit ${i + 1}`}>✕</Btn> : null}</div>
        <div className="mt-2 grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(120px,1fr))' }}>
          <Field label="Envoyé (hL)" champ={`lignes.${i}.volL`}><VI value={l.volL} onChange={(v) => ligne(i, { volL: v })} aria-label={`Volume envoyé ${i + 1}`} /></Field><Field label="Envoyé (flacons)" champ={`lignes.${i}.nb`}><NI entier value={l.nb} onChange={(v) => ligne(i, { nb: v })} aria-label={`Flacons envoyés ${i + 1}`} /></Field>
          <Field label="Envoyé (kg)" champ={`lignes.${i}.kg`}><NI value={l.kg} onChange={(v) => ligne(i, { kg: v })} aria-label={`Poids envoyé ${i + 1}`} /></Field>
          <Field label="Attendu (hL)" champ={`lignes.${i}.attenduL`}><VI value={l.attenduL} onChange={(v) => ligne(i, { attenduL: v })} aria-label={`Volume attendu ${i + 1}`} /></Field><Field label="Attendu (flacons)" champ={`lignes.${i}.attenduNb`}><NI entier value={l.attenduNb} onChange={(v) => ligne(i, { attenduNb: v })} aria-label={`Flacons attendus ${i + 1}`} /></Field></div>
      </div>))}<Btn size="sm" onClick={() => set('lignes', [...f.lignes, vide()])} data-tf-produit-ajouter="">＋ Produit</Btn></div></Group>
      <G><Field label="Pertes supportées par" champ="pertesA" help="La circulaire de la douane de 2018 les met à la charge du travailleur à façon : à vérifier avec votre contrat."><SI plain value={f.pertesA} onChange={(v) => set('pertesA', v)} options={TF_PERTES.map((p) => ({ value: p.id, label: p.label }))} aria-label="Pertes supportées par" /></Field>
        <Field label="Pertes admises (%)" champ="pertesPct" help="En volume, d’après votre accord."><NI value={f.pertesPct} onChange={(v) => set('pertesPct', v)} aria-label="Pertes admises (%)" /></Field></G>
      <G><Field label={client ? 'N° du titre reçu avec le vin' : 'N° du titre émis par le prestataire au retour'} champ="titreRecu.numero"><TI value={f.titreRecu.numero} onChange={(v) => set('titreRecu', { ...f.titreRecu, numero: v })} aria-label="N° du titre reçu" /></Field><Field label="Date de ce titre" champ="titreRecu.date"><DI value={f.titreRecu.date} onChange={(v) => set('titreRecu', { ...f.titreRecu, date: v })} aria-label="Date du titre reçu" /></Field></G>
      <details className="rounded-md border border-line p-3" data-tf-plus=""><summary>Mention du titre et poste de la DRM</summary><div className="mt-2"><G>
        <Field label="Mention portée sur le DAE" help={client ? 'La mention n’est décrite que pour l’envoi : au retour, à vérifier. Vide : aucune mention.' : 'Écrite dans les informations complémentaires du transport. Vide : aucune mention.'}><TI value={f.mention} onChange={(v) => set('mention', v)} aria-label="Mention portée sur le DAE" /></Field>
        <Field label="Poste de la DRM" champ="poste" help="À vérifier avec votre service des douanes."><SI plain value={f.poste} onChange={(v) => set('poste', v)} options={[{ value: '', label: poste('') }, ...TF_CLES.map((k) => ({ value: k, label: poste(k) })), { value: TF_AUCUN, label: 'Aucun (ne rien reclasser)' }]} aria-label="Poste de la DRM" /></Field></G></div></details>
      <Field label="Notes"><TA value={f.notes} onChange={(v) => set('notes', v)} aria-label="Notes" /></Field>
    </div>
  </Sheet>);
}

/* ---------- fiche d'un dossier ---------- */
function TfRefLigne({ r, leg, d, lect, onVoir }) {
  const { db, R } = useApp(); const act = useActFiche(); const q = r.src ? tfRefQuantite(db, R, r.kind, r.src) : null;
  return (<li className="flex flex-wrap items-center gap-2 border-b border-line py-2 text-sm" data-tf-ref={r.id}>
    {r.src ? <><span className="num">{fmtDate(r.src.date)}</span>{r.kind === 'hab' ? <Chip>Mise en carton</Chip> : <Chip tone={OP_TONE[r.src.type]}>{opNom(r.src)}</Chip>}<TfQte q={q} />{r.kind === 'hab' ? <span translate="no">{r.src.code || ''}</span> : <Btn size="sm" kind="ghost" onClick={() => onVoir(r.id)}>Voir</Btn>}</> : <Chip tone="bad">Saisie supprimée du journal</Chip>}
    {lect || d.solde ? null : <Btn size="sm" kind="ghost" className="ml-auto" onClick={() => act((x) => tfDelier(x, d.id, leg, r.kind, r.id), 'Saisie déliée : elle n’est pas modifiée.')} data-tf-delier={r.id}>Délier</Btn>}
  </li>);
}
function TfSheet({ id, onClose, onModifier, onReleve }) {
  const { db, R, uid, openTitre, setTab } = useApp(); const act = useActFiche(); const lect = useLectureSeule('ops'); const lectT = useLectureSeule('registres'); const suppr = useSupprimer(); const [op, setOp] = useState(null); const [ret, setRet] = useState(false); const [sol, setSol] = useState(false);
  const d = tfDe(db, id); const x = useMemo(() => (d ? { b: tfBilan(db, R, d), e: tfEtat(db, R, d), props: tfPropositions(db, d), titres: tfTitres(db, d), points: tfPoints(db, R, d), compte: tfCompte(db, d) } : null), [db, R, id]); if (!d) return null;
  const p = tfPartenaire(db, d) || {}; const { b } = x; const sortante = tfLegSortante(d); const titresOk = docExpActif(db, 'titresMouvement');
  const lot = (d.lignes.find((l) => l.lotId) || {}).lotId; const cuve = lot ? Object.values(R.portions).filter((y) => y.lotId === lot && y.vol > 0).sort((u, v) => v.vol - u.vol)[0] : null;
  const saisir = (leg) => { const j = tfJambe(d.sens, leg); if (j === 'sortie') { const v = leg === 'aller' ? b.prevu.volL : b.attendu.volL; const vol = cuve ? Math.min(v || cuve.vol, cuve.vol) : v; setOp({ type: leg === 'aller' ? 'envoi_prestation' : 'sortie', preset: { ...(leg === 'aller' && cuve ? { portionId: cuve.id, volL: vol > 0 ? tfS(tfR2(vol)) : '' } : {}), destinataire: p.nom || '', ref: d.numero } }); }
    else setOp({ type: 'entree_vin', preset: { origine: leg === 'retour' ? 'retour' : 'achat', apporteurId: d.partenaireId, ref: d.numero } }); };
  const leg1 = (leg) => { const L = tfRefs(db, d, leg); const P = x.props.filter((y) => y.leg === leg); const S = tfJambe(d.sens, leg) === 'sortie';
    return (<section className="card p-3" data-tf-leg={leg}><h3 className="font-semibold">{leg === 'aller' ? (S ? 'Envoi au prestataire' : 'Arrivée du vin du client') : S ? 'Retour chez le client' : 'Retour chez vous'}</h3>
      {L.length ? <ul>{L.map((r) => <TfRefLigne key={r.id} r={r} leg={leg} d={d} lect={lect} onVoir={(oid) => setOp({ editId: oid })} />)}</ul> : <p className="help">Aucune saisie reliée.</p>}
      {leg === 'retour' ? (d.retours || []).map((r) => <div key={r.id} className="flex flex-wrap items-center gap-2 border-b border-line py-2 text-sm" data-tf-retour={r.id}><span className="num">{fmtDate(r.date)}</span><Chip>Noté à la main</Chip><TfQte q={{ volL: num(r.volL), nb: num(r.nb), kg: 0 }} /><span translate="no">{r.notes || ''}</span>{lect || d.solde ? null : <Btn size="sm" kind="ghost" className="ml-auto" onClick={() => suppr('Retirer ce retour noté à la main ?', (y) => tfRetourRetirer(y, d.id, r.id), 'Retour retiré.', { ok: 'Retirer' })} aria-label="Retirer ce retour">✕</Btn>}</div>) : null}
      {P.length && !lect ? <div className="mt-2" data-tf-propositions={P.length}><span className="help">Saisies qui correspondent, à relier :</span><ul>{P.map((y) => <li key={y.id} className="flex flex-wrap items-center gap-2 py-1 text-sm"><span className="num">{fmtDate(y.date)}</span><span>{y.kind === 'hab' ? 'Mise en carton' : opNom(y.src)}</span><TfQte q={tfRefQuantite(db, R, y.kind, y.src)} /><Btn size="sm" className="ml-auto" onClick={() => act((z) => tfRelier(z, d.id, leg, y.kind, y.id), 'Saisie reliée au dossier.')} data-tf-relier={y.id}>Relier</Btn></li>)}</ul></div> : null}
      {lect || d.solde ? null : <div className="mt-2 flex flex-wrap gap-2"><Btn size="sm" onClick={() => saisir(leg)} data-tf-saisir={leg}>{S ? 'Saisir l’expédition…' : 'Saisir la réception…'}</Btn>{!S ? <Btn size="sm" kind="ghost" onClick={() => setOp({ type: 'entree_mout', preset: { apporteurId: d.partenaireId, ref: d.numero } })}>Réception de moûts…</Btn> : null}{leg === 'retour' ? <Btn size="sm" kind="ghost" onClick={() => setRet(true)} data-tf-retour-noter="">Noter un retour…</Btn> : null}</div>}
    </section>); };
  const preparer = () => { const r = act((y) => tfTitrePreparer(y, getR(y), d.id, {}, uid), 'Titre de mouvement préparé en brouillon.'); if (r && r.ok) openTitre({ id: r.id }); };
  return (<Sheet wide title={`Dossier ${d.numero}`} sub={`${p.nom || '?'} · ${fmtDate(d.date)}`} onClose={onClose} footer={<>
    {lect ? null : <span className="mr-auto flex flex-wrap gap-2">{d.solde ? <Btn onClick={() => act((y) => tfRouvrir(y, d.id), 'Dossier rouvert.')} data-tf-rouvrir="">Rouvrir</Btn> : <><Btn kind="ghost" onClick={() => suppr('Supprimer ce dossier de travail à façon ?', (y) => tfDelete(y, d.id), 'Dossier supprimé.', { corps: 'Les opérations et les titres de mouvement restent en place.', apres: onClose })} data-tf-supprimer="">Supprimer…</Btn><Btn onClick={onModifier} data-tf-modifier="">Modifier</Btn></>}</span>}
    <Btn onClick={onReleve} data-tf-imprimer="">🖨 Relevé</Btn>{lect || d.solde ? <Btn onClick={onClose}>Fermer</Btn> : <Btn kind="primary" onClick={() => setSol(true)} data-tf-solder="">Solder le dossier…</Btn>}</>}>
    <div className="space-y-4" data-tf-fiche={d.id}>
      <DocExpBandeau id={TF_DOC} />
      <div className="flex flex-wrap items-center gap-2"><TfEtatChip e={x.e} /><Chip>{tfSensLabel(d.sens)}</Chip><span className="text-sm"><TfPrestations d={d} /></span>{d.retourPrevu ? <span className="text-sm"><span>Retour prévu le</span> <span className="num">{fmtDate(d.retourPrevu)}</span></span> : null}</div>
      {x.points.length && !d.solde ? <div data-tf-points={x.points.length}><Notice tone="warn" title="À vérifier"><ul className="ml-4 list-disc">{x.points.map((y) => <li key={y.k} data-tf-point={y.k}>{y.msg}</li>)}</ul></Notice></div> : null}
      <Tbl id="tf-quantites" perso={false} rows={[{ id: 'env', l: 'Envoyé', q: b.envoye }, { id: 'att', l: b.attendu.deduit ? 'Attendu (déduit de l’envoi et des pertes admises)' : 'Attendu', q: { ...b.attendu, kg: 0 } }, { id: 'rev', l: 'Revenu', q: b.revenu }, { id: 'res', l: 'Reste à revenir', q: { ...b.reste, kg: 0 } }]} cols={[{ h: 'Quantités', r: (y) => y.l }, { h: 'Volume, flacons, poids', r: (y) => <span data-tf-qte={y.id}><TfQte q={y.q} /></span> }]} />
      {b.ecartL !== null ? <p className="text-sm" data-tf-ecart={b.ecartL}><span>Volume en moins entre l’envoi et le retour :</span> <b className="num">{fmtL(b.ecartL)}</b>{b.admisL !== null ? <span className="help"> <span>pertes admises :</span> <span className="num">{fmtL(b.admisL)}</span></span> : null}</p> : null}
      <p className="text-sm"><span>Pertes supportées par :</span> <b>{(TF_PERTES.find((y) => y.id === (d.pertesA || '')) || {}).label}</b></p>
      <div className="grid2">{leg1('aller')}{leg1('retour')}</div>
      <section className="card p-3" data-tf-titres={x.titres.length}><h3 className="font-semibold">Titres de mouvement</h3>
        <p className="help">{sortante === 'aller' ? 'Vous émettez le titre de l’envoi ; le prestataire émet celui du retour.' : 'Le client émet le titre de l’envoi ; vous émettez celui du retour.'}</p>
        {x.titres.map((t) => <div key={t.id} className="flex flex-wrap items-center gap-2 py-1 text-sm" data-tf-titre={t.id}><b translate="no">{t.numero}</b><Chip tone={t.statut === 'depose' ? 'ok' : 'warn'}>{t.statut === 'depose' ? 'déposé' : 'brouillon'}</Chip><Btn size="sm" kind="ghost" onClick={() => openTitre({ id: t.id })}>Ouvrir le titre</Btn></div>)}
        <p className="text-sm" data-tf-titre-recu=""><span>{sortante === 'aller' ? 'Titre du retour, émis par le prestataire :' : 'Titre reçu avec le vin du client :'}</span> {(d.titreRecu || {}).numero ? <b translate="no">{d.titreRecu.numero}{d.titreRecu.date ? ` · ${fmtDate(d.titreRecu.date)}` : ''}</b> : <span>non noté</span>}</p>
        {!titresOk ? <p className="help" data-tf-titres-inactifs="">Les titres de mouvement ne sont pas activés (Paramètres › Documents expérimentaux).</p> : lect || lectT || d.solde ? null : <Btn size="sm" onClick={preparer} data-tf-titre-preparer="">{sortante === 'aller' ? 'Préparer le titre de l’envoi…' : 'Préparer le titre du retour…'}</Btn>}
      </section>
      {x.compte && x.compte.k === 'ok' ? <p className="text-sm" data-tf-compte=""><span>Compte du client (toutes catégories) :</span> <b className="num">{fmtL(x.compte.soldeL)}</b> <button type="button" className="linkish" onClick={() => { onClose(); setTab('registres', 'comptes'); }}>Voir les comptes des partenaires ›</button></p> : null}
      {d.solde ? <p className="text-sm" data-tf-solde=""><span>Soldé le</span> <span className="num">{fmtDate(d.solde.date)}</span>{d.solde.motif ? <span translate="no">{` — ${d.solde.motif}`}</span> : null}</p> : null}
      {d.notes ? <p className="text-sm" translate="no">{d.notes}</p> : null}
    </div>
    {op ? <OpForm type={op.type} preset={op.preset} editId={op.editId} onClose={() => setOp(null)} /> : null}
    {ret ? <TfRetourForm id={d.id} onClose={() => setRet(false)} /> : null}
    {sol ? <TfSolderForm id={d.id} complet={b.complet} ecartL={b.ecartL} onClose={() => setSol(false)} /> : null}
  </Sheet>);
}
function TfRetourForm({ id, onClose }) {
  const { uid } = useApp(); const act = useActFiche(); const [f, setF] = useState({ date: todayISO(), volL: '', nb: '', notes: '' }); const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  return (<Sheet title="Noter un retour" sub="Pour un retour qui n’a pas de saisie dans le journal : le stock de la cave ne change pas." onClose={onClose} footer={<><Btn onClick={onClose}>Annuler</Btn><Btn kind="primary" onClick={() => { const r = act((d) => tfRetourAjouter(d, id, f, uid), 'Retour noté.'); if (r && r.ok) onClose(); }} data-tf-retour-ok="">✓ Valider</Btn></>}>
    <div className="space-y-3" data-tf-retour-form=""><Field label="Date du retour" champ="date"><DI value={f.date} onChange={(v) => set('date', v)} aria-label="Date du retour" /></Field>
      <G><Field label="Volume revenu (hL)" champ="volL"><VI value={f.volL} onChange={(v) => set('volL', v)} aria-label="Volume revenu (hL)" /></Field><Field label="Flacons revenus" champ="nb"><NI entier value={f.nb} onChange={(v) => set('nb', v)} aria-label="Flacons revenus" /></Field></G>
      <Field label="Notes"><TI value={f.notes} onChange={(v) => set('notes', v)} aria-label="Notes" /></Field></div></Sheet>);
}
function TfSolderForm({ id, complet, ecartL, onClose }) {
  const { uid } = useApp(); const act = useActFiche(); const [date, setDate] = useState(todayISO()); const [motif, setMotif] = useState('');
  return (<Sheet title="Solder le dossier" sub="Le dossier est figé ; il peut être rouvert." onClose={onClose} footer={<><Btn onClick={onClose}>Annuler</Btn><Btn kind="primary" onClick={() => { const r = act((d) => tfSolder(d, getR(d), id, { date, motif }, uid), 'Dossier soldé.'); if (r && r.ok) onClose(); }} data-tf-solder-ok="">✓ Valider</Btn></>}>
    <div className="space-y-3" data-tf-solder-form="">{complet ? null : <Notice tone="warn">Tout n’est pas revenu : indiquez pourquoi le dossier est soldé.</Notice>}{ecartL !== null ? <p className="text-sm"><span>Volume en moins entre l’envoi et le retour :</span> <b className="num">{fmtL(ecartL)}</b></p> : null}
      <p className="help">Aucune perte n’est enregistrée dans le journal : la rubrique où solder la différence dans la DRM est à demander à votre service des douanes.</p>
      <Field label="Soldé le" champ="date"><DI value={date} onChange={setDate} aria-label="Soldé le" /></Field><Field label={complet ? 'Remarque (facultatif)' : 'Motif'} champ="motif"><TI value={motif} onChange={setMotif} aria-label="Motif" /></Field></div></Sheet>);
}

/* ---------- mouvements temporaires proposés pour la DRM ---------- */
function TfDrmSec() {
  const { db, act, uid } = useApp(); const lectP = useLectureSeule('params'); const g = tfReglage(db); const L = useMemo(() => tfDrmLignes(db), [db]); const drm = docExpActif(db, 'drm'); const nom = (k) => (k === TF_AUCUN ? 'Aucun (ne rien reclasser)' : (TF_POSTES.find((p) => p[0] === k) || [])[1]);
  const regler = (x) => act((d) => tfReglageSet(d, x, uid), 'Réglage enregistré.');
  return (<Sec title="Mouvements temporaires de la DRM" data-tf-drm={L.length}>
    <Aide id="travail-facon-drm" resume="Envois et retours proposés pour les lignes « mouvements temporaires ».">La documentation du fichier de la DRM décrit ces lignes, en sortie comme en entrée, avec un retour obligatoire à la propriété. Activée, la reprise déplace le volume d’une opération reliée : il quitte les sorties définitives ou les autres entrées, et n’est jamais compté deux fois.</Aide>
    <p className="help mt-2">Classement à vérifier avec votre service des douanes avant tout dépôt.</p>
    {!drm ? <p className="help" data-tf-drm-inactive="">La DRM n’est pas activée (Paramètres › Documents expérimentaux) : les lignes ci-dessous servent à la remplir à la main.</p> : null}
    <div className="mt-2 space-y-2"><span data-tf-drm-actif={g.drm ? 'oui' : 'non'}><Check checked={g.drm} disabled={lectP} onChange={(v) => regler({ drm: v })} label="Reprendre ces lignes dans la DRM" /></span>
      <span className="block" data-tf-drm-client={g.client}><Check checked={g.client === 'temporaires'} disabled={lectP} onChange={(v) => regler({ client: v ? 'temporaires' : 'inchange' })} label="Aussi pour le vin de vos clients (aucun texte lu ne le précise)" /></span></div>
    <details className="mt-2" data-tf-drm-postes=""><summary>Poste de la DRM par prestation</summary><div className="mt-2 grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }}>{TF_PRESTATIONS.map((p) => <Field key={p.id} label={p.label}><SI plain disabled={lectP} value={g.postes[p.id]} onChange={(v) => regler({ postes: { [p.id]: v } })} options={[...TF_CLES, TF_AUCUN].map((k) => ({ value: k, label: nom(k) }))} aria-label={`Poste : ${p.label}`} /></Field>)}</div></details>
    {L.length ? <div className="mt-3"><Tbl id="travail-facon-drm" dates={(x) => x.date} periodeDefaut="tout" rows={L.map((x) => ({ ...x, id: `${x.kind}:${x.id}` }))} cols={[{ h: 'Date', r: (x) => <span className="num whitespace-nowrap">{fmtDate(x.date)}</span> }, { h: 'Dossier', r: (x) => <span translate="no">{x.numero}</span> }, { h: 'Sens', r: (x) => (x.sens === 'S' ? 'Sortie temporaire' : 'Retour, entrée') }, { h: 'Poste', r: (x) => nom(x.poste) }, { h: 'Quantité', r: (x) => <TfQte q={x} /> },
      { h: 'Dans la DRM', r: (x) => (x.compte ? <span data-tf-drm-ligne="oui"><Chip tone="ok">Reprise dans la DRM</Chip></span> : <span className="text-sm" data-tf-drm-ligne={x.raison}>{TF_RAISONS[x.raison]}</span>) }]} /></div> : <p className="help mt-3">Aucune saisie reliée à un dossier.</p>}
  </Sec>);
}

/* ---------- relevé imprimable, par dossier ou par partenaire ---------- */
function TfReleveSheet({ id, partenaireId, onClose }) {
  const { db, R, toast } = useApp(); const ref = useRef(null); const [pid, setPid] = useState(partenaireId || ''); const [du, setDu] = useState(''); const [au, setAu] = useState('');
  const rows = useMemo(() => tfReleve(db, R, id ? { id } : { partenaireId: pid, du, au }), [db, R, id, pid, du, au]); const P = uniq(tfDossiers(db).map((d) => d.partenaireId)).map((k) => db.apporteurs.find((a) => a.id === k)).filter(Boolean).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')); const p = P.find((a) => a.id === pid);
  const nom = `travail-a-facon${id && rows[0] ? `-${rows[0].d.numero}` : p ? `-${p.nom}` : ''}`; const out = useReportOutput(ref, docExpNomFichier(TF_DOC, nom), { orientation: 'portrait', numeros: true });
  return (<Sheet wide title={id && rows[0] ? `Relevé — ${rows[0].d.numero}` : 'Relevé du travail à façon'} onClose={onClose} footer={<><Btn onClick={() => drExporterExcel(tfFeuilles(db, R, id ? { id } : { partenaireId: pid, du, au }), nom, toast, TF_DOC)} data-tf-excel="">⬇ Exporter (Excel)</Btn><BoutonsSortie out={out} /><Btn onClick={onClose}>Fermer</Btn></>}>
    <div className="space-y-3" data-tf-releve={rows.length}>
      {id ? null : <div className="flex flex-wrap items-end gap-2"><Field label="Partenaire" className="w-56"><SI value={pid} onChange={setPid} options={[{ value: '', label: 'Tous les partenaires' }, ...P.map((a) => ({ value: a.id, label: a.nom }))]} aria-label="Partenaire du relevé" /></Field><Field label="Du"><DI value={du} onChange={setDu} aria-label="Début de la période" /></Field><Field label="Au"><DI value={au} onChange={setAu} aria-label="Fin de la période" /></Field></div>}
      <div className="overflow-x-auto"><div ref={ref} className="report" data-tf-rapport=""><DocExpFiligrane id={TF_DOC} />
        <ReportHead title={id && rows[0] ? `Travail à façon — dossier ${rows[0].d.numero}` : 'Relevé du travail à façon'} sub={p ? p.nom : du || au ? `${du ? fmtDate(du) : '…'} – ${au ? fmtDate(au) : '…'}` : undefined} />
        <p className="text-sm" data-tf-mention=""><b>{TF_AVERT}</b></p>
        {rows.length ? rows.map((x) => <TfRapportDossier key={x.d.id} x={x} />) : <p>Aucun dossier pour ce choix.</p>}
      </div></div>
    </div></Sheet>);
}
function TfRapportDossier({ x }) {
  const { db, R } = useApp(); const { d, bilan: b } = x; const legs = [['aller', 'À l’envoi'], ['retour', 'Au retour']]; const lg = (l) => { const lot = l.lotId ? (db.lots || []).find((y) => y.id === l.lotId) : null; return [lot && lot.code, l.designation].filter(Boolean).join(' — '); };
  const M = legs.flatMap(([leg, nom]) => [...tfRefs(db, d, leg).filter((r) => r.src).map((r) => ({ k: r.id, nom, date: r.src.date, quoi: r.kind === 'hab' ? 'Mise en carton' : opNom(r.src), q: tfRefQuantite(db, R, r.kind, r.src) })), ...(leg === 'retour' ? (d.retours || []).map((r) => ({ k: r.id, nom, date: r.date, quoi: 'Noté à la main', q: { volL: num(r.volL), nb: num(r.nb), kg: 0 } })) : [])]);
  return (<section className="rpt-section rpt-item" data-tf-rapport-dossier={d.id}><h3 className="font-semibold"><span translate="no">{d.numero} · {(x.partenaire || {}).nom || '?'}</span></h3>
    <p className="text-sm"><span>{tfSensLabel(d.sens)}</span>{' · '}<TfPrestations d={d} />{' · '}<span>{TF_ETATS[x.etat.id][0]}</span></p>
    <table className="rt-table"><thead><tr><th>Produit envoyé</th><th className="r">Envoyé</th><th className="r">Attendu</th></tr></thead><tbody>{d.lignes.map((l) => <tr key={l.id}><td translate="no">{lg(l)}</td><td className="r"><TfQte q={{ volL: num(l.volL), nb: num(l.nb), kg: num(l.kg) }} /></td><td className="r"><TfQte q={{ volL: num(l.attenduL), nb: num(l.attenduNb), kg: 0 }} /></td></tr>)}</tbody></table>
    {M.length ? <table className="rt-table mt-2"><thead><tr><th>Date</th><th>Mouvement</th><th>Opération</th><th className="r">Quantité</th></tr></thead><tbody>{M.map((m) => <tr key={m.k}><td className="num">{fmtDate(m.date)}</td><td>{m.nom}</td><td>{m.quoi}</td><td className="r"><TfQte q={m.q} /></td></tr>)}</tbody></table> : null}
    <table className="rt-table mt-2"><tbody>
      <tr><td>Envoi le</td><td className="num">{fmtDate(d.date)}</td></tr>{d.retourPrevu ? <tr><td>Retour prévu le</td><td className="num">{fmtDate(d.retourPrevu)}</td></tr> : null}
      <tr><td>Envoyé</td><td><TfQte q={b.envoye} /></td></tr><tr><td>Revenu</td><td><TfQte q={b.revenu} /></td></tr>{b.ecartL !== null ? <tr><td>Volume en moins</td><td className="num">{fmtL(b.ecartL)}</td></tr> : null}
      <tr><td>Pertes supportées par</td><td>{(TF_PERTES.find((y) => y.id === (d.pertesA || '')) || {}).label}</td></tr>
      <tr><td>Titres de mouvement</td><td translate="no">{[...x.titres.map((t) => `${t.numero}${t.reference ? ` (${t.reference})` : ''}`), (d.titreRecu || {}).numero].filter(Boolean).join(', ') || '—'}</td></tr>
      {d.solde ? <tr><td>Soldé le</td><td><span className="num">{fmtDate(d.solde.date)}</span>{d.solde.motif ? <span translate="no">{` — ${d.solde.motif}`}</span> : null}</td></tr> : null}{d.notes ? <tr><td>Notes</td><td translate="no">{d.notes}</td></tr> : null}
    </tbody></table></section>);
}
