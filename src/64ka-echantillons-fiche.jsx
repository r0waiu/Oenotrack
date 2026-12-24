/* ============ ÉCHANTILLONS CODÉS : FICHE OUVERTE PAR LE SCANNER, RAPPROCHEMENT PAR LA DATE DANS LA REVUE (0.174.0-alpha.1) ============ */
// lignes de la revue d'un bulletin : échantillon trouvé par la date (rattaché, `echDate`), ou proposé (`echProposes`)
const echLigneDeja = (db, r) => bulletinDejaImporte(db, { numero: r.numero, lotId: r.lotId, prepId: r.prepId, ...(r.essai || {}), date: r.date, valeurs: Object.fromEntries(Object.keys(r.vals).filter((k) => hasNum(r.vals[k].v)).map((k) => [k, num(r.vals[k].v)])) });
function echLigneRattacher(db, r, id, parDate, parCommande) {
  const e = echDe(db, id); if (!e) return r; const x = { ...r, ...echVersLigne(e), echCode: e.code, doute: '', echDate: !!parDate, echCommande: parCommande ? e.commande || '' : '', avantEch: { date: r.date, lotId: r.lotId, contenantId: r.contenantId, prepId: r.prepId, essai: r.essai, doute: r.doute, on: r.on, deja: r.deja } };
  const deja = echLigneDeja(db, x); return { ...x, deja, on: !deja };
}
function echLignesDates(db, rows0) {
  // 0.178.0-alpha.1 : n° de commande du laboratoire cité dans le fichier (r.commandes) d'abord, puis la date
  const parFichier = new Map(); rows0.forEach((r) => { if ((r.commandes || []).length) { if (!parFichier.has(r.fi)) parFichier.set(r.fi, []); parFichier.get(r.fi).push(r); } });
  const K = {}; parFichier.forEach((L) => Object.assign(K, echRapprocherCommande(db, L, L[0].commandes)));
  const rows = rows0.map((r) => (K[r.k] && K[r.k].echantillonId ? echLigneRattacher(db, r, K[r.k].echantillonId, true, true) : r));
  const M = echRapprocherDates(db, rows.map((r) => ({ ...r, date: r.dateLue })));
  return rows.map((r) => { const m = M[r.k]; if (m && m.echantillonId) return echLigneRattacher(db, r, m.echantillonId, true); const P = uniq([...((K[r.k] || {}).proposes || []), ...((m || {}).proposes || [])]).slice(0, ECH_PROPOSES_MAX); return P.length && !r.echantillonId ? { ...r, echProposes: P } : r; });
}
// rattaché d'après la date : dit, et détachable (la ligne retrouve sa cuve et sa date)
function EchParDate({ r, setRows }) {
  const detacher = () => setRows((L) => L.map((x) => (x.k === r.k ? { ...x, ...(x.avantEch || {}), avantEch: null, echantillonId: '', echCode: '', echDate: false, echCommande: '', echProposes: [r.echantillonId] } : x)));
  return <span className="inline-flex flex-wrap items-center gap-1" data-bulletin-ech-date={r.echCode} data-bulletin-ech-commande={r.echCommande || undefined}>{r.echCommande ? <Chip tone="info" title="Le code n’est pas dans le bulletin : échantillon retrouvé par le n° de commande cité">retrouvé par le n° de commande</Chip> : <Chip tone="info" title="Le code n’est pas dans le bulletin : échantillon retrouvé par sa cuve et sa date de prélèvement">retrouvé par la date</Chip>}<Btn size="sm" kind="ghost" onClick={detacher} data-bulletin-ech-detacher={r.echCode}>Détacher</Btn></span>;
}
function EchPropositions({ r, rows, setRows }) {
  const { db, R } = useApp(); const L = (r.echProposes || []).map((id) => echDe(db, id)).filter((e) => e && !rows.some((x) => x.echantillonId === e.id)); if (!L.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm" data-bulletin-ech-proposes={L.length}><span className="text-ink2">Échantillon en attente de cette commande ou de cette date :</span>
      {L.map((e) => <Btn key={e.id} size="sm" onClick={() => setRows((X) => X.map((x) => (x.k === r.k ? echLigneRattacher(db, x, e.id, true) : x)))} aria-label={`Rattacher à l’échantillon ${e.code}`} data-bulletin-ech-proposer={e.code}><span translate="no">{`${e.code} · ${echCibleTexte(db, R, e)} · ${fmtDate(e.date)}`}</span></Btn>)}</div>
  );
}

// 0.178.0-alpha.1 : envoi au laboratoire — n° de commande et laboratoire, les mêmes pour tous les échantillons de l'envoi (facultatifs)
function EchEnvoiSheet({ ids, onClose }) {
  const { db, R, uid } = useApp(); const act = useActFiche(); const [f, setF] = useState(() => echEnvoiPropose(db, ids)); const E = ids.map((id) => echDe(db, id)).filter(Boolean); const nv = E.filter((e) => echStatut(db, e) === 'preleve').length;
  const enr = () => { const r = act((d) => echantillonsEnvoyer(d, ids, f, uid), nv ? `Envoyés au laboratoire : ${nv}.` : 'Envoi modifié.'); if (r && r.ok) onClose(true); };
  return (
    <FormSheet title={nv ? 'Envoyer au laboratoire' : 'Modifier l’envoi'} sub={`${E.length} échantillon(s)`} onClose={() => onClose(false)} onSave={enr} saveLabel={nv ? '📤 Marquer envoyés' : 'Enregistrer'}>
      <div data-ech-envoi={E.length}>
        <G><Field label="N° de commande du laboratoire (facultatif)" champ="commande" help="Donné par le laboratoire ou écrit sur son bon : imprimé sur la feuille d’envoi, cherché et reconnu dans le fichier des résultats."><TI value={f.commande} onChange={(v) => setF({ ...f, commande: v })} data-ech-envoi-commande="" /></Field>
          <Field label="Laboratoire (facultatif)" champ="labo"><TI value={f.labo} onChange={(v) => setF({ ...f, labo: v })} data-ech-envoi-labo="" /></Field></G>
        <ul className="mt-2 space-y-0.5 text-sm" translate="no">{E.slice(0, 30).map((e) => <li key={e.id}><b>{e.code}</b>{` · ${echCibleTexte(db, R, e)}`}</li>)}{E.length > 30 ? <li>…</li> : null}</ul>
      </div>
    </FormSheet>
  );
}

// fiche d'un échantillon : étiquette lue par le scanner, ou code touché dans la liste
function EchantillonFiche({ id, onClose }) {
  const { db, R, camp, showCont } = useApp(); const lecture = useLectureSeule('analyses') || camp.figee; const [ed, setEd] = useState(false); const [etiq, setEtiq] = useState(false); const [envoi, setEnvoi] = useState(false); const [saisie, setSaisie] = useState(false); const { openOp } = useApp(); const e = echDe(db, id); const mout = e ? echMoutDe(db, id) : null; // 0.196.0-alpha.1
  if (!e) return <Sheet title="Échantillon introuvable" onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}><Empty>Cet échantillon n’est plus dans la liste.</Empty></Sheet>;
  const st = echStatut(db, e); const s = echStatutDef(st); const A = echAnalyses(db, e.id).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const L = [['Prélevé le', <span className="num">{`${fmtDate(e.date)}${e.heure ? ` ${e.heure}` : ''}`}</span>], ['Cuve, lot ou préparation', <span translate="no">{echCibleTexte(db, R, e)}</span>], e.commande ? ['N° de commande', <span translate="no" data-ech-fiche-commande="">{e.commande}</span>] : null, e.labo ? ['Laboratoire', <span translate="no">{e.labo}</span>] : null, e.demandes ? ['Analyses demandées', <span translate="no">{e.demandes}</span>] : null,
    e.numeroLabo ? ['N° de l’échantillon au laboratoire', <span translate="no">{e.numeroLabo}</span>] : null, e.envoyeLe ? ['Envoyé le', <span className="num">{fmtDate(e.envoyeLe)}</span>] : null, e.notes ? ['Notes', <span translate="no">{e.notes}</span>] : null].filter(Boolean);
  return (
    <Sheet title={`Échantillon ${e.code}`} sub="Fiche de l’échantillon" onClose={onClose} footer={<>
      <Btn onClick={() => setEtiq(true)} className="mr-auto">🏷 Étiquette QR</Btn>{e.contenantId && (db.contenants || []).some((c) => c.id === e.contenantId) ? <Btn onClick={() => { onClose(); showCont(e.contenantId); }} data-ech-fiche-cuve="">Ouvrir la cuve</Btn> : null}
      {!lecture && st !== 'recu' ? <Btn onClick={() => setEd(true)} data-ech-fiche-modifier="">Modifier</Btn> : null}
      {!lecture && st === 'envoye' ? <Btn onClick={() => setEnvoi(true)} data-ech-fiche-envoi="">Modifier l’envoi</Btn> : null}
      {!lecture && st !== 'annule' ? <Btn kind={st === 'envoye' ? 'primary' : undefined} onClick={() => setSaisie(true)} data-ech-fiche-saisir="">＋ Saisir les résultats</Btn> : null}
      {!lecture && st === 'preleve' ? <Btn kind="primary" onClick={() => setEnvoi(true)} data-ech-fiche-envoyer="">📤 Marquer envoyé</Btn> : <Btn onClick={onClose}>Fermer</Btn>}</>}>
      <div data-ech-fiche={e.code}>
        <div className="mb-3 flex flex-wrap items-center gap-2"><span data-ech-fiche-statut={st}><Chip tone={s[2] === 'neutre' ? undefined : s[2]}>{s[1]}</Chip></span></div>
        <dl className="space-y-1 text-sm">{L.map(([k, v]) => <div key={k} className="flex flex-wrap gap-x-2"><dt className="text-ink2">{k}</dt><dd className="min-w-0 font-medium">{v}</dd></div>)}</dl>
        <div className="mt-4"><div className="lbl mb-1">{`Résultats reçus (${A.length})`}</div>
          {A.length ? <ul className="space-y-1 text-sm" data-ech-fiche-resultats={A.length}>{A.map((a) => <li key={a.id}><span className="num">{fmtDate(a.date)}</span>{' · '}<span translate="no">{Object.keys(a.valeurs || {}).map((k) => valText(db, k, a.valeurs[k])).join(' · ')}</span></li>)}</ul>
            : mout ? null : <p className="text-sm text-ink2">Aucun résultat pour l’instant : importez le fichier du laboratoire dans Analyses, ou saisissez-les.</p>}
          {mout ? <div className="mt-2 text-sm" data-ech-fiche-mout={mout.op.id}><span>{`Reportés dans l’entrée de moûts du ${fmtDate(mout.op.date)} (moût ${mout.i + 1})`}</span>{' : '}<span translate="no">{Object.keys(mout.op.entrees[mout.i].analyses || {}).map((k) => valText(db, k, mout.op.entrees[mout.i].analyses[k])).join(' · ')}</span> <button type="button" className="linkish" onClick={() => { onClose(); openOp('entree_mout', null, mout.op.id); }}>Voir l’entrée</button></div> : null}</div>
      </div>
      {saisie ? <AnalyseForm preset={{ echantillonId: id }} onClose={() => setSaisie(false)} /> : null}{/* 0.196.0-alpha.1 : la fiche reste ouverte dessous, avec les résultats */}
      {ed ? <EchantillonForm id={id} onClose={() => setEd(false)} /> : null}
      {envoi ? <EchEnvoiSheet ids={[id]} onClose={() => setEnvoi(false)} /> : null}
      {etiq ? <EchEtiquettesSheet ids={[id]} onClose={() => setEtiq(false)} /> : null}
    </Sheet>
  );
}
