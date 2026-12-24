/* Œnotrack 0.134.0-alpha.1 (0.138.0-alpha.1 : case « Mettre au compte » des formulaires, transfert entre clients, part d'un lot attribuée,
   relevé en tableur, ventes de la DRM déduites) — comptes de propriété des partenaires : option (Paramètres › Partenaires), fiche du partenaire,
   Registres › « 🤝 Comptes des partenaires » (contrôle par catégorie, propositions, clients, mouvements), relevé imprimable,
   DRM vue par client. Moteur : 16yf-comptes-partenaires.js. */

// option de l'exploitation (Paramètres › Partenaires), droit d'écriture des paramètres
function PcReglageCard() {
  const { db, act, uid } = useApp(); const lect = useLectureSeule('params'); const on = pcActif(db);
  return (<div className="mb-3 rounded-md border border-line p-3" data-pc-reglage={on ? 'actif' : 'inactif'}>
    <Check checked={on} disabled={lect} onChange={(v) => act((d) => pcActiver(d, v, uid), v ? 'Comptes des partenaires activés : Registres › Comptes des partenaires.' : 'Comptes des partenaires désactivés.')} label={<span data-pc-actif="">Suivre les vins confiés par des partenaires (comptes de propriété)</span>} />
    <span className="help block">Travail à façon, stockage, échanges : un compte de volumes par client et par catégorie de vin, séparé des lots (le vin peut circuler librement d’une cuve à l’autre). Œnotrack vérifie que la cave contient de quoi couvrir les comptes et prépare un relevé par client. Document préparatoire : il ne remplace ni la comptabilité matières ni les registres tenus pour la douane.</span>
  </div>);
}

// champs de la fiche d'un partenaire (vins confiés)
function PcCompteChamps({ f, set }) {
  const c = f.compte || {}; const maj = (p) => set('compte', { ...c, ...p });
  return (<Group label="Vins confiés (comptes de propriété)" champ="compte">
    <div className="space-y-2" data-pc-compte-champs="">
      <Check checked={!!c.client} onChange={(v) => maj({ client: v })} label={<span data-pc-client="">Client : confie des vins (travail à façon, stockage)</span>} />
      {c.client ? <div className="grid2">
        <Field label="Relation"><SI plain value={c.relation || ''} onChange={(v) => maj({ relation: v })} options={[{ value: '', label: '—' }, ...PC_RELATIONS.map((x) => ({ value: x.id, label: x.label }))]} aria-label="Relation avec le client" data-pc-relation="" /></Field>
        <Field label="Pertes convenues (% par an)" champ="compte.taux" help="Taux appliqué au solde de son compte, au jour le jour : la perte due est proposée sur le relevé."><NI value={c.taux == null ? '' : String(c.taux).replace('.', ',')} onChange={(v) => maj({ taux: v })} aria-label="Pertes convenues en % par an" data-pc-taux="" /></Field>
        <Field label="Tirage à façon : statut du propriétaire" help="Repris par le formulaire de fin de tirage de l’AIDAC."><SI plain value={c.facon || ''} onChange={(v) => maj({ facon: v })} options={[{ value: '', label: '—' }, ...PC_FACONS().map((x) => ({ value: x.id, label: x.label }))]} aria-label="Statut du propriétaire des vins" data-pc-facon="" /></Field>
      </div> : null}
    </div>
  </Group>);
}
// soldes du compte d'un partenaire (fiche)
function PcCompteResume({ pid }) {
  const { db, setTab } = useApp(); const S = Object.values((pcComptes(db, { partenaireId: pid })[pid]) || {}).filter((s) => Math.abs(s.volL) > 0.005);
  if (!S.length) return null;
  return (<div className="rounded-md border border-line p-2 text-sm" data-pc-compte-resume={S.length}><div className="lbl">Compte du client</div>
    <ul className="space-y-0.5">{S.map((s) => <li key={s.cle} className="flex justify-between gap-2"><PcCat c={s.cat} /><b className="num">{fmtL(s.volL)}{s.nb ? ` · ${fmt(s.nb)} fl.` : ''}</b></li>)}</ul>
    <button type="button" className="linkish mt-1" onClick={() => setTab('registres', 'comptes')} data-pc-voir-compte="">Voir les comptes des partenaires ›</button></div>);
}

// catégorie affichée : nature et couleur sont des textes de l'interface (traduits), appellation, revendication et millésime des données
function PcCat({ c }) {
  const { db } = useApp(); const n = pcCatNorm(c); const ap = n.appellationId ? (db.lists.appellations || []).find((x) => x && x.id === n.appellationId) : null;
  const reste = [ap ? ap.label : n.appellationId ? `(${n.appellationId})` : '', n.qualif ? qLabel(n.qualif) : '', n.millesime].filter(Boolean).join(' · ');
  return <span data-pc-cat-texte=""><span>{pcNatureLabel(n.nature)}</span>{n.couleur ? <> · <span>{couleurLabel(db, n.couleur)}</span></> : null}{reste ? <> · <span translate="no">{reste}</span></> : null}</span>;
}

/* ---------- catégorie de vin : nature, couleur, appellation, revendication, millésime ---------- */
function PcCatChamps({ value, onChange, prefixe, titre }) {
  const { db, R } = useApp(); const c = pcCatNorm(value); const maj = (p) => onChange({ ...c, ...p });
  const lots = useMemo(() => Object.values(pcStockPhysique(db, R)).flatMap((s) => s.cibles.map((x) => ({ value: `${x.kind}:${x.id}`, label: x.code, sub: `${pcCatTexte(db, s.cat)} · ${fmtL(x.volL)}`, group: pcNatureLabel(s.cat.nature) }))), [db, R]);
  const depuis = (v) => { const [kind, id] = String(v || '').split(':'); const e = pcEtat(db, R, { kind, id }); if (e) onChange(e.cat); };
  const A = (db.lists.appellations || []).filter((a) => !a.masque || a.id === c.appellationId);
  return (<Group label={titre} champ={`${prefixe}.nature`}>
    <div className="space-y-2" data-pc-cat={prefixe}>
      <span className="block" data-pc-cat-lot={prefixe}><Combo value="" onChange={depuis} options={lots} placeholder="Reprendre la catégorie d’un lot…" aria-label={`Reprendre la catégorie d’un lot (${titre})`} /></span>
      <div className="grid2">
        <Field label="Nature"><SI plain value={c.nature} onChange={(v) => maj({ nature: v })} options={[{ value: '', label: '—' }, ...PC_NATURES.map((n) => ({ value: n.id, label: n.label }))]} aria-label={`Nature (${titre})`} data-pc-cat-nature={prefixe} /></Field>
        <Field label="Couleur"><SI plain value={c.couleur} onChange={(v) => maj({ couleur: v })} options={[{ value: '', label: '—' }, ...couleurList(db).filter((x) => PC_COULEURS.includes(x.id)).map((x) => ({ value: x.id, label: x.label }))]} aria-label={`Couleur (${titre})`} /></Field>
        <Field label="Appellation"><SI plain value={c.appellationId} onChange={(v) => maj({ appellationId: v })} options={[{ value: '', label: '—' }, ...A.map((a) => ({ value: a.id, label: a.label }))]} aria-label={`Appellation (${titre})`} /></Field>
        <Field label="Revendication"><SI plain value={c.qualif} onChange={(v) => maj({ qualif: v })} options={[{ value: '', label: '—' }, ...QUALIFS.map((q) => ({ value: q.id, label: q.code }))]} aria-label={`Revendication (${titre})`} /></Field>
        <Field label="Millésime"><TI value={c.millesime} onChange={(v) => maj({ millesime: v })} placeholder="2025, NV…" aria-label={`Millésime (${titre})`} /></Field>
      </div>
    </div>
  </Group>);
}

/* ---------- 0.138.0-alpha.1 : compte du client dans les formulaires (réception, moûts, expédition, flacons, mise en carton) ---------- */
function PcCompteCase({ type, f, upd, old, lecture }) {
  const { db } = useApp(); if (!pcOpProposable(db, type)) return null;
  const clients = pcClients(db);
  // 0.177.0-alpha.1 : saisie reliée après coup (elle ne porte pas de case) — ses mouvements suivent la correction
  const AC = old && !old.compte ? pcApresMouvs(db, type === 'carton' ? 'hab' : 'op', old.id) : [];
  if (AC.length) return <div className="rounded-md border border-line p-2 text-sm" data-pc-op-apres={AC.length}><span>Relié après coup au compte de</span> <b translate="no">{uniq(AC.map((m) => (pcPartenaire(db, m.partenaireId) || {}).nom)).join(', ')}</b> : <span>le mouvement suit la correction de cette saisie.</span></div>;
  if (type === 'sortie' || type === 'carton') {
    const v = (f.compte && f.compte.actif && f.compte.partenaireId) || '';
    return (<Field label="Rendu à un client (compte de propriété)" champ="compte" help={type === 'carton' ? 'Les flacons sortent du compte de ce client (« Restitué »).' : 'Le volume sort du compte de ce client (« Restitué »).'}>
      <span className="block" data-pc-op-client={type}><SI plain value={v} disabled={!!lecture} onChange={(x) => upd({ compte: x ? { actif: true, partenaireId: x } : old && old.compte ? { actif: false } : null })} options={[{ value: '', label: 'Aucun' }, ...clients.map((a) => ({ value: a.id, label: a.nom }))]} aria-label="Client à qui le vin est rendu" /></span>
    </Field>);
  }
  const ids = type === 'reprise' ? [f.apporteurId] : type === 'casse' ? [f.sortieDestinataireId] : [...moutOnglets(f).map((p) => p.apporteurId), ...(f.entrees || []).flatMap((e) => ((e && e.apporteurs) || []).map((a) => a && a.id))];
  const C = uniq(ids.filter(Boolean)).map((id) => pcPartenaire(db, id)).filter((p) => p && pcClient(p)); if (!C.length) return null;
  const coche = pcCaseCochee(f, old);
  return (<div className="rounded-md border border-line p-2" data-champ="compte" data-pc-op-compte={coche ? 'oui' : 'non'}>
    <Check checked={coche} disabled={!!lecture} onChange={(v) => upd({ compte: { actif: v } })} label={<span data-pc-op-compte-case=""><span>Mettre au compte de</span> <b translate="no">{C.map((p) => p.nom).join(', ')}</b></span>} />
    <span className="help block">{type === 'casse' ? 'Les flacons sortent du compte du client (« Restitué »).' : 'Le vin entre au compte du client (« Confié ») et le lot reçu lui est attribué. Le mouvement suit cette saisie : corrigé ou retiré avec elle.'}</span>
  </div>);
}

/* ---------- 0.138.0-alpha.1 : transfert d'un client à un autre ---------- */
function PcTransfertForm({ tid, preset, onClose }) {
  const { db, uid, defaultDate } = useApp(); const act = useActFiche(); const p = (tid && pcTransfertForm(db, tid)) || preset || {};
  const [f, set] = useDraft({ date: p.date || defaultDate, de: p.de || '', vers: p.vers || '', cat: pcCatNorm(p.cat), volL: p.volL != null ? String(p.volL) : '', nb: p.nb != null ? String(p.nb) : '', motif: p.motif || '', piece: p.piece || '', notes: p.notes || '' });
  const clients = pcClients(db); const solde = f.de && pcCatNorm(f.cat).nature ? pcSolde(db, f.de, pcCatCle(f.cat), f.date) : null;
  const save = () => { const r = act((d) => pcTransfertSave(d, f, tid || null, uid), tid ? 'Transfert modifié.' : 'Transfert enregistré.'); if (r && r.ok) onClose(); };
  return (<FormSheet title={tid ? 'Modifier un transfert' : 'Transfert d’un client à un autre'} sub="Le vin change de propriétaire sans bouger : il sort du compte du premier client et entre à celui du second." onClose={onClose} onSave={save} wide>
    <div data-pc-transfert-form="">
      <div className="grid2">
        <Field label="Date" champ="date"><DI value={f.date} onChange={(v) => set('date', v)} aria-label="Date du transfert" /></Field>
        <Field label="Client qui cède" champ="de"><SI plain value={f.de} onChange={(v) => set('de', v)} options={[{ value: '', label: '—' }, ...clients.map((a) => ({ value: a.id, label: a.nom }))]} aria-label="Client qui cède" data-pc-transfert-de="" /></Field>
        <Field label="Client qui reçoit" champ="vers"><SI plain value={f.vers} onChange={(v) => set('vers', v)} options={[{ value: '', label: '—' }, ...clients.map((a) => ({ value: a.id, label: a.nom }))]} aria-label="Client qui reçoit" data-pc-transfert-vers="" /></Field>
      </div>
      <PcCatChamps value={f.cat} onChange={(v) => set('cat', v)} prefixe="cat" titre="Catégorie de vin" />
      <div className="grid2">
        <Field label="Volume (L)" champ="volL" help={solde != null ? `Compte du client qui cède à cette date : ${fmtL(solde)}.` : ''}><NI value={f.volL} onChange={(v) => set('volL', v)} aria-label="Volume transféré en litres" data-pc-transfert-vol="" /></Field>
        {pcCatNorm(f.cat).nature === 'flacons' ? <Field label="Flacons (facultatif)" champ="nb"><NI entier value={f.nb} onChange={(v) => set('nb', v)} aria-label="Nombre de flacons transférés" /></Field> : null}
        <Field label="Motif (facultatif)" champ="motif"><TI value={f.motif} onChange={(v) => set('motif', v)} aria-label="Motif du transfert" /></Field>
        <Field label="Pièce (contrat, facture…)" champ="piece"><TI value={f.piece} onChange={(v) => set('piece', v)} aria-label="Pièce du transfert" /></Field>
      </div>
      <Field label="Notes"><TA value={f.notes} onChange={(v) => set('notes', v)} /></Field>
    </div>
  </FormSheet>);
}

// 0.138.0-alpha.1 : relevé d'un client en tableur
async function pcReleveExcel(db, R, pid, du, au, toast) {
  try { await loadXlsx(); } catch (e) { /* message ci-dessous */ }
  if (!window.XLSX) { toast('Export Excel indisponible (bibliothèque non chargée, hors ligne ?).', 'bad'); return; }
  const F = pcReleveFeuilles(db, R, pid, du, au); if (!F.length) return; const wb = window.XLSX.utils.book_new();
  F.forEach((x) => { const ws = window.XLSX.utils.aoa_to_sheet(x.lignes); const n = Math.max(1, ...x.lignes.map((l) => l.length)); ws['!cols'] = Array.from({ length: n }, (_, i) => ({ wch: clamp(Math.max(...x.lignes.slice(0, 80).map((l) => String(l[i] ?? '').length)) + 2, 8, 48) })); window.XLSX.utils.book_append_sheet(wb, ws, x.nom); });
  const buf = window.XLSX.write(wb, { bookType: 'xlsx', type: 'array' }); const nom = `${nomFichierPropre(`releve-compte-${(pcPartenaire(db, pid) || {}).nom || ''}-${au || todayISO()}`)}.xlsx`;
  const r = await saveFile(nom, buf, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); r.ok ? toast(`Export Excel : ${nom}`) : r.declined ? toast('Export annulé.') : toast(failMsg(r), 'bad');
}

/* ---------- mouvement d'un compte ---------- */
function PcMouvForm({ id, preset, onClose }) {
  const { db, uid, defaultDate } = useApp(); const act = useActFiche(); const m0 = id ? (db.comptesMouvements || []).find((x) => x.id === id) : null; const p = m0 || preset || {}; const protege = m0 ? pcMouvProtege(db, m0) : '';
  const [f, set] = useDraft({ date: p.date || defaultDate, partenaireId: p.partenaireId || '', type: p.type || 'confie', cat: pcCatNorm(p.cat), volL: p.volL != null ? String(p.volL) : '', nb: p.nb != null ? String(p.nb) : '', sens: p.sens || '', versCat: pcCatNorm(p.versCat), versVolL: p.versVolL != null ? String(p.versVolL) : '', versNb: p.versNb != null ? String(p.versNb) : '', motif: p.motif || '', piece: p.piece || '', notes: p.notes || '' });
  const deux = f.type === 'echange' || f.type === 'conversion';
  const save = () => { const r = act((d) => pcMouvSave(d, f, id || null, uid), id ? 'Mouvement modifié.' : 'Mouvement enregistré.'); if (r && r.ok) onClose(); };
  const clients = pcClients(db); const solde = f.partenaireId && pcCatNorm(f.cat).nature ? pcSolde(db, f.partenaireId, pcCatCle(f.cat), f.date) : null;
  return (<FormSheet title={id ? 'Modifier un mouvement' : 'Mouvement d’un compte de partenaire'} sub={PC_MENTION} onClose={onClose} onSave={save} readOnly={!!protege} wide>
    <div data-pc-mouv-form="">
      {protege ? <Notice tone="info"><span data-pc-mouv-protege="">{protege}</span></Notice> : null}
      <div className="grid2">
        <Field label="Date" champ="date"><DI value={f.date} onChange={(v) => set('date', v)} aria-label="Date du mouvement" /></Field>
        <Field label="Client" champ="partenaireId"><SI plain value={f.partenaireId} onChange={(v) => set('partenaireId', v)} options={[{ value: '', label: '—' }, ...clients.map((a) => ({ value: a.id, label: a.nom }))]} aria-label="Client" data-pc-mouv-client="" /></Field>
        <Field label="Mouvement" champ="type"><SI plain value={f.type} onChange={(v) => set('type', v)} options={PC_TYPES.map((t) => ({ value: t.id, label: t.label }))} aria-label="Type de mouvement" data-pc-mouv-type="" /></Field>
        {f.type === 'cession' ? <Field label="Sens" champ="sens"><SI plain value={f.sens} onChange={(v) => set('sens', v)} options={[{ value: '', label: '—' }, ...PC_SENS.map((x) => ({ value: x.id, label: x.label }))]} aria-label="Sens de la cession" /></Field> : null}
      </div>
      <PcCatChamps value={f.cat} onChange={(v) => set('cat', v)} prefixe="cat" titre={deux ? 'Catégorie cédée' : 'Catégorie de vin'} />
      <div className="grid2">
        <Field label={f.type === 'ajustement' ? 'Volume (L, négatif pour diminuer)' : 'Volume (L)'} champ="volL" help={solde != null ? `Solde du compte à cette date : ${fmtL(solde)}.` : ''}><NI value={f.volL} onChange={(v) => set('volL', v)} aria-label="Volume en litres" data-pc-mouv-vol="" /></Field>
        {pcCatNorm(f.cat).nature === 'flacons' ? <Field label="Flacons (facultatif)" champ="nb"><NI entier value={f.nb} onChange={(v) => set('nb', v)} aria-label="Nombre de flacons" /></Field> : null}
      </div>
      {deux ? <>
        <PcCatChamps value={f.versCat} onChange={(v) => set('versCat', v)} prefixe="versCat" titre="Catégorie reçue" />
        <div className="grid2"><Field label="Volume reçu (L)" champ="versVolL"><NI value={f.versVolL} onChange={(v) => set('versVolL', v)} aria-label="Volume reçu en litres" data-pc-mouv-vers-vol="" /></Field>
          {pcCatNorm(f.versCat).nature === 'flacons' ? <Field label="Flacons reçus (facultatif)" champ="versNb"><NI entier value={f.versNb} onChange={(v) => set('versNb', v)} aria-label="Flacons reçus" /></Field> : null}</div>
      </> : null}
      <div className="grid2">
        <Field label={f.type === 'ajustement' ? 'Motif' : 'Motif (facultatif)'} champ="motif"><TI value={f.motif} onChange={(v) => set('motif', v)} aria-label="Motif" data-pc-mouv-motif="" /></Field>
        <Field label="Pièce (DAE, bon, contrat…)" champ="piece"><TI value={f.piece} onChange={(v) => set('piece', v)} aria-label="Pièce" /></Field>
      </div>
      <Field label="Notes"><TA value={f.notes} onChange={(v) => set('notes', v)} /></Field>
    </div>
  </FormSheet>);
}

/* ---------- lots attribués à un client ---------- */
function PcAttributionsSheet({ pid, onClose }) {
  const { db, R, uid, defaultDate } = useApp(); const act = useActFiche(); const lect = useLectureSeule('registres'); const p = pcPartenaire(db, pid); const [cible, setCible] = useState(''); const [part, setPart] = useState(''); const suppr = useSupprimer();
  const A = pcAttributionsDe(db, pid);
  // 0.138.0-alpha.1 : un lot dont seule une part est attribuée reste proposé (pour une autre part)
  const options = useMemo(() => Object.values(pcStockPhysique(db, R)).flatMap((s) => s.cibles.filter((x) => { const L = pcAttributionsCible(db, x.kind, x.id); return !L.some((a) => !a.part) && !L.some((a) => a.partenaireId === pid); }).map((x) => ({ value: `${x.kind}:${x.id}`, label: x.code, sub: `${pcCatTexte(db, s.cat)} · ${fmtL(x.volL)}`, group: pcNatureLabel(s.cat.nature) }))), [db, R, pid]);
  const [k0, id0] = cible.split(':'); const fini = k0 === 'fini'; const e0 = cible ? pcEtat(db, R, { kind: k0, id: id0 }) : null; const pris = cible ? sum(pcAttributionsCible(db, k0, id0), (a) => pcPart(a)) : 0;
  const ajouter = () => { const r = act((d) => pcAttribuer(d, R, { partenaireId: pid, kind: k0, id: id0, date: defaultDate, ...(fini ? { nb: part } : { volL: part }) }, uid), 'Lot attribué.'); if (r && r.ok) { setCible(''); setPart(''); } };
  if (!p) return null;
  return (<Sheet title={`Lots attribués à ${p.nom}`} sub="Facultatif et modifiable : la propriété reste dans le compte, l’attribution aide à suivre le vin du client." onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}>
    <div className="space-y-3" data-pc-attributions={A.length}>
      {lect ? null : <div className="flex flex-wrap items-end gap-2" data-champ="cible"><span className="min-w-0 flex-1" data-pc-attribuer-lot=""><Combo value={cible} onChange={(v) => { setCible(v); setPart(''); }} options={options} placeholder="Choisir un lot ou un lot fini…" aria-label="Lot à attribuer" /></span>
        {cible ? <Field label={fini ? 'Flacons attribués' : 'Volume attribué (L)'} champ="part" help={e0 ? <>{pris > 0 ? <><span>{`Déjà attribué : ${fmt(Math.round(pris * 1000) / 10)} % du lot.`}</span> </> : null}<span>{`Vide : tout le lot (${fini ? `${fmt(e0.nb)} flacons` : fmtL(e0.volL)}).`}</span></> : ''}><span className="block" data-pc-attribuer-part="">{fini ? <TI value={part} onChange={setPart} inputMode="numeric" aria-label="Flacons attribués" /> : <NI value={part} onChange={setPart} aria-label="Volume attribué en litres" />}</span></Field> : null}
        <Btn kind="primary" disabled={!cible} onClick={ajouter} data-pc-attribuer="">＋ Attribuer</Btn></div>}
      {A.length ? <Tbl rows={A} cols={[
        { h: 'Lot', r: (a) => { const e = pcEtat(db, R, a.cible); return <b translate="no">{e ? e.code : '?'}</b>; } },
        { h: 'Catégorie', r: (a) => { const e = pcEtat(db, R, a.cible); return <PcCat c={e ? e.cat : pcCatDeCle(a.cle)} />; } },
        { h: 'Part', r: (a) => (a.part ? <span data-pc-attribution-part={a.id}>{`${fmt(Math.round(pcPart(a) * 1000) / 10)} % du lot`}</span> : <span>Tout le lot</span>) },
        { h: 'Volume', cls: 'r', r: (a) => { const e = pcAttribueEtat(a, pcEtat(db, R, a.cible)); return <span className="num">{e && (e.volL > 0.005 || e.nb) ? fmtL(e.volL) : <span className="text-ink2">vide</span>}</span>; } },
        { h: 'Depuis', r: (a) => <span>{fmtDate(a.depuis)}{a.lie ? <> · <Chip data-pc-attribution-lie={a.id}>par une saisie</Chip></> : null}</span> },
        { h: '', r: (a) => lect ? null : <Btn size="sm" kind="ghost" onClick={() => suppr('Retirer cette attribution ?', (d) => pcAttributionRetirer(d, a.id), 'Attribution retirée.', { corps: 'Le compte du client ne change pas.' })} data-pc-attribution-retirer={a.id}>Retirer</Btn> }]} /> : <Empty>Aucun lot attribué à ce client.</Empty>}
    </div>
  </Sheet>);
}

/* ---------- relevé d'un client ---------- */
function PcReleveRapport({ rel, refEl }) {
  const { db, R } = useApp(); const p = rel.partenaire;
  return (<div ref={refEl} className="report" data-pc-releve-rapport={p.id}>
    <ReportHead title={`Relevé du compte de ${p.nom}`} sub={`Du ${rel.du ? fmtDate(rel.du) : '—'} au ${fmtDate(rel.au)}`} />
    <PartenaireIdents p={p} />{/* 0.185.0-alpha.1 */}
    <p className="text-sm"><span>{rel.taux ? `Pertes convenues : ${fmt(rel.taux, 2)} % par an.` : 'Sans taux de pertes convenu.'}</span></p>
    <p className="text-sm" data-pc-mention=""><b>{PC_MENTION}</b></p>
    {rel.categories.length ? rel.categories.map((c) => (<section key={c.cle} className="rpt-section" data-pc-releve-cat={c.cle}>
      <h3 className="font-semibold"><PcCat c={c.cat} /></h3>
      <table className="rt-table"><thead><tr><th>Date</th><th>Mouvement</th><th>Pièce</th><th className="r">Volume</th><th className="r">Solde</th></tr></thead>
        <tbody><tr><td /><td>Solde d’ouverture</td><td /><td /><td className="r num">{fmtL(c.ouverture)}</td></tr>
          {(() => { let s = c.ouverture; return c.mouvements.map(({ m, volL, nb }) => { s += volL; return <tr key={m.id}><td>{fmtDate(m.date)}</td><td><span>{pcMouvTexte(db, m)}</span>{m.motif ? <span translate="no">{` — ${m.motif}`}</span> : null}</td><td translate="no">{m.piece || ''}</td><td className="r num" style={{ whiteSpace: 'nowrap' }}>{volL > 0 ? '+' : ''}{fmtL(volL)}{nb ? ` · ${fmt(nb)} fl.` : ''}</td><td className="r num" style={{ whiteSpace: 'nowrap' }}>{fmtL(s)}</td></tr>; }); })()}
          <tr><td /><td><b>Solde de clôture</b></td><td /><td /><td className="r num"><b>{fmtL(c.cloture)}</b>{c.nbCloture ? ` · ${fmt(c.nbCloture)} fl.` : ''}</td></tr></tbody></table>
      {c.perte.volL > 0 ? <p className="text-sm" data-pc-releve-perte={c.perte.volL}><span>{`Pertes convenues dues depuis le ${fmtDate(c.perte.depuis)} : ${fmtL(c.perte.volL)} (${fmt(c.perte.taux, 2)} % par an d’un solde moyen de ${fmtL(c.perte.moyenneL)} sur ${c.perte.jours} jours).`}</span></p> : null}
    </section>)) : <p>Aucun mouvement sur la période.</p>}
    {rel.attribues.length ? <section className="rpt-section"><h3 className="font-semibold">Lots attribués</h3><table className="rt-table"><thead><tr><th>Lot</th><th>Catégorie</th><th className="r">Volume</th></tr></thead><tbody>{rel.attribues.map(({ a, e }) => <tr key={a.id}><td translate="no">{e ? e.code : '?'}{a.part ? ` (${fmt(Math.round(pcPart(a) * 1000) / 10)} %)` : ''}</td><td>{e ? <PcCat c={e.cat} /> : null}</td><td className="r num">{e ? fmtL(e.volL) : ''}</td></tr>)}</tbody></table></section> : null}
    {rel.operations.length ? <section className="rpt-section" data-pc-releve-ops={rel.operations.length}><h3 className="font-semibold">Opérations sur les lots attribués</h3><table className="rt-table"><thead><tr><th>Date</th><th>Opération</th><th>Détail</th></tr></thead><tbody>{rel.operations.map((o) => <tr key={o.id}><td>{fmtDate(o.date)}</td><td>{opNom(o)}</td><td>{opSummary(db, R, o)}</td></tr>)}</tbody></table></section> : null}
    {rel.intrants.length ? <section className="rpt-section" data-pc-releve-intrants={rel.intrants.length}><h3 className="font-semibold">Intrants ajoutés</h3><table className="rt-table"><thead><tr><th>Date</th><th>Produit</th><th>Lot du fournisseur</th><th className="r">Quantité</th></tr></thead><tbody>{rel.intrants.map((x, i) => { const pr = prodOf(db, x.produitId) || {}; const ar = (db.arrivages || []).find((y) => y.id === x.arrivageId) || {}; return <tr key={i}><td>{fmtDate(x.date)}</td><td translate="no">{pr.nom || ''}</td><td translate="no">{ar.numLot || ''}</td><td className="r num">{fmt(x.qty, 2)} {pr.unite || ''}</td></tr>; })}</tbody></table></section> : null}
  </div>);
}
function PcReleveSheet({ pid, onClose }) {
  const { db, R, uid, toast } = useApp(); const act = useActFiche(); const lect = useLectureSeule('registres'); const ref = useRef(null);
  const [du, setDu] = useState(`${todayISO().slice(0, 4)}-01-01`); const [au, setAu] = useState(todayISO());
  const rel = useMemo(() => pcReleve(db, R, pid, du, au), [db, R, pid, du, au]);
  const out = useReportOutput(ref, `releve-compte-${rel ? rel.partenaire.nom : ''}`, { orientation: 'portrait', numeros: true });
  if (!rel) return null;
  const pertes = rel.categories.filter((c) => c.perte.volL >= 0.1);
  const constater = () => act((d) => pcPertesConstater(d, pid, au, uid), 'Pertes convenues enregistrées.');
  return (<Sheet wide title={`Relevé — ${rel.partenaire.nom}`} sub={PC_MENTION} onClose={onClose} footer={<><Btn onClick={() => pcReleveExcel(db, R, pid, du, au, toast)} data-pc-releve-excel="">⬇ Exporter (Excel)</Btn><BoutonsSortie out={out} /><Btn onClick={onClose}>Fermer</Btn></>}>
    <div className="space-y-3" data-pc-releve={pid}>
      <div className="flex flex-wrap items-end gap-2"><Field label="Du"><DI value={du} onChange={setDu} aria-label="Début de la période" /></Field><Field label="Au"><DI value={au} onChange={setAu} aria-label="Fin de la période" /></Field>
        {pertes.length && !lect ? <Btn onClick={constater} data-pc-pertes-constater="">{`Enregistrer les pertes convenues (${fmtL(sum(pertes, (c) => c.perte.volL))})`}</Btn> : null}</div>
      <div className="overflow-x-auto"><PcReleveRapport rel={rel} refEl={ref} /></div>
    </div>
  </Sheet>);
}

// proposition : textes de l'interface et données séparés (traduction)
function PcPropositionTexte({ p }) {
  return p.type === 'suivre'
    ? <span><span>{`Le vin du lot ${p.code} attribué à ${p.nom} est passé dans le lot ${p.vers.code} (même catégorie) : attribuer aussi ce lot ?`}</span></span>
    : <span><span>{`Le lot ${p.code} attribué à ${p.nom} a changé de catégorie :`}</span> <PcCat c={p.de.cat} /> → <PcCat c={p.vers.cat} />{p.vers.code && p.vers.code !== p.code ? <span>{` (lot ${p.vers.code})`}</span> : null}. <span>{`Reporter ${fmtL(p.volL)} de son compte en ${fmtL(p.versVolL)} ?`}</span></span>;
}

/* ---------- Registres › Comptes des partenaires ---------- */
function ComptesVue() {
  const { db, R, uid, defaultDate, setTab } = useApp(); const act = useActFiche(); const lect = useLectureSeule('registres'); const suppr = useSupprimer();
  const [form, setForm] = useState(null); const [attr, setAttr] = useState(null); const [rel, setRel] = useState(null); const [client, setClient] = useState(''); const [transf, setTransf] = useState(null);
  const ctl = useMemo(() => pcControle(db, R, defaultDate), [db, R, defaultDate]); const props = useMemo(() => pcPropositions(db, R), [db, R]);
  const clients = pcClients(db); const C = useMemo(() => pcComptes(db, { date: defaultDate }), [db, defaultDate]);
  const mouv = pcMouvements(db).filter((m) => !client || m.partenaireId === client).sort((a, b) => -pcMouvTri(a, b));
  return (<div className="space-y-4" data-comptes={clients.length}>
    <Notice tone="info"><span>{PC_MENTION}</span> <span>Le vin d’un client reste compté dans votre DRM : ces comptes en donnent la vue par client.</span></Notice>
    {ctl.ecarts.length ? <Notice tone="bad" title="La cave ne couvre pas les comptes des clients"><ul className="list-disc pl-5" data-pc-ecarts={ctl.ecarts.length}>{ctl.ecarts.map((l) => <li key={l.cle}><PcCat c={l.cat} /> : <span>{`${fmtL(l.comptesL)} dus aux clients, ${fmtL(l.stockL)} en cave (manque ${fmtL(l.ecartL)}).`}</span></li>)}</ul></Notice> : null}
    {props.length ? <Sec title={`À valider (${props.length})`} data-pc-propositions={props.length}>
      <ul className="space-y-2">{props.map((p) => <li key={p.cle} className="rounded-md border border-line p-2 text-sm" data-pc-proposition={p.type}>
        <PcPropositionTexte p={p} />
        {lect ? null : <span className="ml-2 inline-flex gap-1"><Btn size="sm" kind="primary" onClick={() => act((d) => pcPropositionValider(d, R, p.cle, '', uid), p.type === 'suivre' ? 'Lot attribué.' : 'Compte reporté dans la nouvelle catégorie.')} data-pc-proposition-valider={p.cle}>Valider</Btn><Btn size="sm" onClick={() => act((d) => pcPropositionIgnorer(d, R, p.cle), 'Proposition écartée.')} data-pc-proposition-ignorer={p.cle}>Ignorer</Btn></span>}
      </li>)}</ul></Sec> : null}
    <PcApresCoupSec />{/* 0.177.0-alpha.1 */}
    <Sec title={`Clients (${clients.length})`} right={lect ? null : <><Btn onClick={() => setTab('params', 'apporteurs')} data-pc-clients-params="">Fiches des partenaires ›</Btn>{clients.length > 1 ? <Btn onClick={() => setTransf({ preset: { date: defaultDate } })} data-pc-transfert-nouveau="">＋ Transfert entre clients</Btn> : null}<Btn kind="primary" onClick={() => setForm({ preset: { date: defaultDate } })} data-pc-mouv-nouveau="">＋ Mouvement</Btn></>}>
      {clients.length ? <div className="grid gap-3 md:grid-cols-2" data-pc-clients="">{clients.map((p) => { const S = Object.values(C[p.id] || {}).filter((s) => Math.abs(s.volL) > 0.005); const nA = pcAttributionsDe(db, p.id).length;
        return (<div key={p.id} className="card p-3" data-pc-client-carte={p.id}>
          <div className="flex flex-wrap items-center gap-2"><b className="mr-auto">{p.nom}</b>{pcTaux(db, p.id) ? <Chip>{`${fmt(pcTaux(db, p.id), 2)} % / an`}</Chip> : null}</div>
          {S.length ? <ul className="mt-1 text-sm">{S.map((s) => <li key={s.cle} className="flex justify-between gap-2" data-pc-solde={s.cle}><PcCat c={s.cat} /><b className="num">{fmtL(s.volL)}{s.nb ? ` · ${fmt(s.nb)} fl.` : ''}</b></li>)}</ul> : <div className="text-sm text-ink2">Compte vide.</div>}
          <div className="mt-2 flex flex-wrap gap-1">{lect ? null : <Btn size="sm" onClick={() => setForm({ preset: { date: defaultDate, partenaireId: p.id } })} data-pc-client-mouv={p.id}>＋ Mouvement</Btn>}
            <Btn size="sm" onClick={() => setAttr(p.id)} data-pc-client-lots={p.id}>{`Lots attribués (${nA})`}</Btn><Btn size="sm" onClick={() => setRel(p.id)} data-pc-client-releve={p.id}>🖨 Relevé</Btn></div>
        </div>); })}</div> : <Empty>Aucun client : cochez « Client : confie des vins » dans la fiche d’un partenaire (Paramètres › Partenaires).</Empty>}
    </Sec>
    {ctl.lignes.length ? <Sec title="Contrôle par catégorie" data-pc-controle={ctl.lignes.length}>
      <Tbl rows={ctl.lignes} cols={[{ h: 'Catégorie', r: (l) => <PcCat c={l.cat} /> }, { h: 'En cave', cls: 'r', r: (l) => <span className="num">{fmtL(l.stockL)}</span> }, { h: 'Comptes des clients', cls: 'r', r: (l) => <span className="num">{fmtL(l.comptesL)}</span> },
        { h: 'Votre part', cls: 'r', r: (l) => <span className="num">{fmtL(l.votreL)}</span> }, { h: 'Écart', cls: 'r', r: (l) => (l.ecartL ? <b className="num text-bad" data-pc-ecart={l.cle}>− {fmtL(l.ecartL)}</b> : <span className="text-ok">✓</span>) }]} />
      {Object.keys(ctl.vendus || {}).length ? <p className="help mt-1" data-pc-ventes-deduites={Object.keys(ctl.vendus).length}>{`Flacons vendus d’après la DRM, déduits du stock de la cave : ${fmt(sum(Object.values(ctl.vendus), (n) => n))} (lots finis d’aucun client d’abord, puis les plus anciens).`}</p> : null}
      {ctl.couverture.length ? <ul className="help mt-1" data-pc-couverture={ctl.couverture.length}>{ctl.couverture.map((x, i) => <li key={i}><span translate="no">{(pcPartenaire(db, x.partenaireId) || {}).nom}</span> · <PcCat c={x.cat} /> : <span>{`lots attribués : ${fmtL(x.attribuesL)} pour un compte de ${fmtL(x.compteL)}.`}</span></li>)}</ul> : null}
    </Sec> : null}
    <Sec title={`Mouvements (${mouv.length})`} right={<SI plain value={client} onChange={setClient} options={[{ value: '', label: 'Tous les clients' }, ...clients.map((a) => ({ value: a.id, label: a.nom }))]} aria-label="Filtrer par client" />}>
      <Tbl rows={mouv} empty="Aucun mouvement." onRow={lect ? undefined : (m) => (m.transfert ? setTransf({ tid: m.transfert.id }) : setForm({ id: m.id }))} cols={[{ h: 'Date', r: (m) => fmtDate(m.date) }, { h: 'Client', r: (m) => (pcPartenaire(db, m.partenaireId) || {}).nom || '?' }, { h: 'Mouvement', r: (m) => <span>{pcMouvTexte(db, m)}{m.lie ? <> <Chip data-pc-mouv-lie={m.id}>{m.lie.kind === 'hab' ? '↳ mise en carton' : '↳ opération'}</Chip></> : pcApresLien(m) ? <> <Chip data-pc-mouv-apres={m.id}>↳ relié après coup</Chip></> : null}</span> },
        { h: 'Catégorie', r: (m) => <span><PcCat c={m.cat} />{m.versCat ? <> → <PcCat c={m.versCat} /></> : null}</span> }, { h: 'Volume', cls: 'r', r: (m) => <span className="num">{fmtL(m.volL)}{m.versVolL ? ` → ${fmtL(m.versVolL)}` : ''}</span> },
        { h: '', r: (m) => (lect || m.lie ? null : m.transfert ? <LigneActions titre={pcMouvTexte(db, m)} onModifier={() => setTransf({ tid: m.transfert.id })} onSupprimer={() => suppr('Supprimer ce transfert ?', (d) => pcTransfertDelete(d, m.transfert.id), 'Transfert supprimé.', { corps: 'Les deux comptes reviennent à leur solde d’avant.' })} /> : <LigneActions titre={pcMouvTexte(db, m)} onModifier={() => setForm({ id: m.id })} onSupprimer={() => suppr('Supprimer ce mouvement ?', (d) => pcMouvDelete(d, m.id), 'Mouvement supprimé.')}>{pcApresLien(m) ? (fermer) => <MenuItem ic="↺" onClick={() => { fermer(); act((d) => pcApresDelier(d, m.id), 'Mouvement délié : le compte ne change pas.'); }} data-pc-apres-delier="">Délier de la saisie</MenuItem> : null}</LigneActions>) }]} />
    </Sec>
    {form ? <PcMouvForm id={form.id} preset={form.preset} onClose={() => setForm(null)} /> : null}
    {transf ? <PcTransfertForm tid={transf.tid} preset={transf.preset} onClose={() => setTransf(null)} /> : null}
    {attr ? <PcAttributionsSheet pid={attr} onClose={() => setAttr(null)} /> : null}
    {rel ? <PcReleveSheet pid={rel} onClose={() => setRel(null)} /> : null}
  </div>);
}

/* ---------- DRM : vue par client (vins confiés) ---------- */
function PcDrmVue({ d1, d2 }) {
  const { db } = useApp(); const V = useMemo(() => (pcActif(db) && d1 && d2 ? pcDrmVue(db, d1, d2) : []), [db, d1, d2]);
  if (!V.length) return null;
  return (<Sec title="Vue par client (vins confiés)" data-pc-drm={V.length}>
    <p className="help mb-2"><span>Le vin des clients est compté dans cette DRM avec le vôtre : voici la part de chacun.</span> <span>{PC_MENTION}</span></p>
    <Tbl rows={V.flatMap((x) => x.lignes.map((l) => ({ ...l, x })))} cols={[{ h: 'Client', r: (l) => l.x.partenaire.nom }, { h: 'Catégorie', r: (l) => <PcCat c={l.cat} /> },
      { h: 'Début', cls: 'r', r: (l) => <span className="num">{fmtL(l.ouverture)}</span> }, { h: 'Entrées', cls: 'r', r: (l) => <span className="num">{fmtL(l.entrees)}</span> }, { h: 'Sorties', cls: 'r', r: (l) => <span className="num">{fmtL(l.sorties)}</span> }, { h: 'Fin', cls: 'r', r: (l) => <span className="num">{fmtL(l.cloture)}</span> }]} />
  </Sec>);
}
