/* ============ ÉCHANTILLONS CODÉS : FICHE OUVERTE PAR LE SCANNER, RAPPROCHEMENT PAR LA DATE DANS LA REVUE (0.174.0-alpha.1) ============ */
// lignes de la revue d'un bulletin : échantillon trouvé par la date (rattaché, `echDate`), ou proposé (`echProposes`)
const echLigneDeja = (db, r) => bulletinDejaImporte(db, { numero: r.numero, lotId: r.lotId, prepId: r.prepId, ...(r.essai || {}), date: r.date, valeurs: Object.fromEntries(Object.keys(r.vals).filter((k) => hasNum(r.vals[k].v)).map((k) => [k, num(r.vals[k].v)])) });
function echLigneRattacher(db, r, id, parDate) {
  const e = echDe(db, id); if (!e) return r; const x = { ...r, ...echVersLigne(e), echCode: e.code, doute: '', echDate: !!parDate, avantEch: { date: r.date, lotId: r.lotId, contenantId: r.contenantId, prepId: r.prepId, essai: r.essai, doute: r.doute, on: r.on, deja: r.deja } };
  const deja = echLigneDeja(db, x); return { ...x, deja, on: !deja };
}
function echLignesDates(db, rows) {
  const M = echRapprocherDates(db, rows.map((r) => ({ ...r, date: r.dateLue })));
  return rows.map((r) => { const m = M[r.k]; if (!m) return r; return m.echantillonId ? echLigneRattacher(db, r, m.echantillonId, true) : { ...r, echProposes: m.proposes }; });
}
// rattaché d'après la date : dit, et détachable (la ligne retrouve sa cuve et sa date)
function EchParDate({ r, setRows }) {
  const detacher = () => setRows((L) => L.map((x) => (x.k === r.k ? { ...x, ...(x.avantEch || {}), avantEch: null, echantillonId: '', echCode: '', echDate: false, echProposes: [r.echantillonId] } : x)));
  return <span className="inline-flex flex-wrap items-center gap-1" data-bulletin-ech-date={r.echCode}><Chip tone="info" title="Le code n’est pas dans le bulletin : échantillon retrouvé par sa cuve et sa date de prélèvement">retrouvé par la date</Chip><Btn size="sm" kind="ghost" onClick={detacher} data-bulletin-ech-detacher={r.echCode}>Détacher</Btn></span>;
}
function EchPropositions({ r, rows, setRows }) {
  const { db, R } = useApp(); const L = (r.echProposes || []).map((id) => echDe(db, id)).filter((e) => e && !rows.some((x) => x.echantillonId === e.id)); if (!L.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm" data-bulletin-ech-proposes={L.length}><span className="text-ink2">Échantillon en attente prélevé à cette date :</span>
      {L.map((e) => <Btn key={e.id} size="sm" onClick={() => setRows((X) => X.map((x) => (x.k === r.k ? echLigneRattacher(db, x, e.id, true) : x)))} aria-label={`Rattacher à l’échantillon ${e.code}`} data-bulletin-ech-proposer={e.code}><span translate="no">{`${e.code} · ${echCibleTexte(db, R, e)} · ${fmtDate(e.date)}`}</span></Btn>)}</div>
  );
}

// fiche d'un échantillon : étiquette lue par le scanner, ou code touché dans la liste
function EchantillonFiche({ id, onClose }) {
  const { db, R, act, camp, uid, showCont } = useApp(); const lecture = useLectureSeule('analyses') || camp.figee; const [ed, setEd] = useState(false); const [etiq, setEtiq] = useState(false); const e = echDe(db, id);
  if (!e) return <Sheet title="Échantillon introuvable" onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}><Empty>Cet échantillon n’est plus dans la liste.</Empty></Sheet>;
  const st = echStatut(db, e); const s = echStatutDef(st); const A = echAnalyses(db, e.id).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const statut = (v, msg) => act((d) => echantillonsStatut(d, [id], v, uid), msg);
  const L = [['Prélevé le', <span className="num">{`${fmtDate(e.date)}${e.heure ? ` ${e.heure}` : ''}`}</span>], ['Cuve, lot ou préparation', <span translate="no">{echCibleTexte(db, R, e)}</span>], e.labo ? ['Laboratoire', <span translate="no">{e.labo}</span>] : null, e.demandes ? ['Analyses demandées', <span translate="no">{e.demandes}</span>] : null,
    e.numeroLabo ? ['N° de l’échantillon au laboratoire', <span translate="no">{e.numeroLabo}</span>] : null, e.envoyeLe ? ['Envoyé le', <span className="num">{fmtDate(e.envoyeLe)}</span>] : null, e.notes ? ['Notes', <span translate="no">{e.notes}</span>] : null].filter(Boolean);
  return (
    <Sheet title={`Échantillon ${e.code}`} sub="Fiche de l’échantillon" onClose={onClose} footer={<>
      <Btn onClick={() => setEtiq(true)} className="mr-auto">🏷 Étiquette QR</Btn>{e.contenantId && (db.contenants || []).some((c) => c.id === e.contenantId) ? <Btn onClick={() => { onClose(); showCont(e.contenantId); }} data-ech-fiche-cuve="">Ouvrir la cuve</Btn> : null}
      {!lecture && st !== 'recu' ? <Btn onClick={() => setEd(true)} data-ech-fiche-modifier="">Modifier</Btn> : null}
      {!lecture && st === 'preleve' ? <Btn kind="primary" onClick={() => statut('envoye', `Envoyés au laboratoire : 1.`)} data-ech-fiche-envoyer="">📤 Marquer envoyé</Btn> : <Btn onClick={onClose}>Fermer</Btn>}</>}>
      <div data-ech-fiche={e.code}>
        <div className="mb-3 flex flex-wrap items-center gap-2"><span data-ech-fiche-statut={st}><Chip tone={s[2] === 'neutre' ? undefined : s[2]}>{s[1]}</Chip></span></div>
        <dl className="space-y-1 text-sm">{L.map(([k, v]) => <div key={k} className="flex flex-wrap gap-x-2"><dt className="text-ink2">{k}</dt><dd className="min-w-0 font-medium">{v}</dd></div>)}</dl>
        <div className="mt-4"><div className="lbl mb-1">{`Résultats reçus (${A.length})`}</div>
          {A.length ? <ul className="space-y-1 text-sm" data-ech-fiche-resultats={A.length}>{A.map((a) => <li key={a.id}><span className="num">{fmtDate(a.date)}</span>{' · '}<span translate="no">{Object.keys(a.valeurs || {}).map((k) => valText(db, k, a.valeurs[k])).join(' · ')}</span></li>)}</ul>
            : <p className="text-sm text-ink2">Aucun résultat pour l’instant : importez le fichier du laboratoire dans Analyses.</p>}</div>
      </div>
      {ed ? <EchantillonForm id={id} onClose={() => setEd(false)} /> : null}
      {etiq ? <EchEtiquettesSheet ids={[id]} onClose={() => setEtiq(false)} /> : null}
    </Sheet>
  );
}
