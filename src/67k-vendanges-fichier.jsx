/* Œnotrack 0.195.0-alpha.1 — fichier pour VENDANGES (dépôt « DTI+ », JSON) d'une déclaration de récolte ou de production : points à
   corriger, motif d'une modification après la date limite, fichier enregistré par l'utilisateur (jamais envoyé) ; lignes des produits
   associés (rebêches, râpé, complément de rendement) de la déclaration de récolte. Moteur : 16yk-vendanges-dti.js. */
function VdFichierBtn({ quoi, d, lect }) {
  const [ouvert, setOuvert] = useState(false);
  return (<><Btn onClick={() => setOuvert(true)} data-vd-ouvrir={quoi}>⬇ Fichier VENDANGES…</Btn>{ouvert ? <VdFichierSheet quoi={quoi} d={d} lect={lect} onClose={() => setOuvert(false)} /> : null}</>);
}
function VdPoints({ L, ton, titre }) {
  if (!L.length) return null;
  return (<Notice tone={ton} title={titre}><ul className="list-disc pl-5" data-vd-points={ton === 'bad' ? 'bloquants' : 'verifier'} data-vd-n={L.length}>{L.map((p, i) => <li key={i} data-vd-point={p.champ}>{p.sujet ? <><span translate="no">{p.sujet}</span>{' : '}</> : null}<span>{p.msg}</span></li>)}</ul></Notice>);
}
function VdFichierSheet({ quoi, d: d0, lect, onClose }) {
  const { db, R, act, uid, toast } = useApp(); const d = vdDecl(db, quoi, d0.id) || d0; const doc = quoi === VD_PRODUCTION ? 'declarationProduction' : 'declarationRecolte';
  const P = useMemo(() => vdPoints(db, R, quoi, d, new Date().toISOString()), [db, R, quoi, d]); const G = P.filter((p) => p.grave); const V = P.filter((p) => !p.grave);
  const exige = vdMotifExige(quoi, d, todayISO()); const m = d.motifModification || {}; const motif = (x) => act((y) => vdMotifSet(y, quoi, d.id, { code: m.code || '', libelle: m.libelle || '', ...x }, uid));
  const enregistrer = async () => {
    const r = vdFichier(db, R, quoi, d.id, new Date().toISOString()); if (!r.ok) { toast(r.msg, 'bad'); return; }
    const s = await saveFile(r.nom, r.texte, 'application/json'); if (s && s.ok) toast('Fichier enregistré : déposez-le vous-même dans VENDANGES.'); else if (s && !s.declined) toast(failMsg(s), 'bad');
  };
  return (<Sheet title="Fichier pour VENDANGES" sub={`${d.numero} · ${vdCampagne(d.campagne)}`} onClose={onClose} footer={<><Btn kind="primary" onClick={enregistrer} disabled={G.length > 0} data-vd-enregistrer="">⬇ Enregistrer le fichier (JSON)</Btn><Btn onClick={onClose}>Fermer</Btn></>}>
    <div className="space-y-3" data-vd-fichier={quoi}>
      <DocExpBandeau id={doc} />
      <p className="help">{VD_MENTION}</p>
      {exige ? <div data-vd-motif=""><G n={2}><Field label="Motif de la modification" champ="motifModif" help={`Demandé après la date limite (${fmtDate(vdLimite(quoi, d.campagne))}).`}><SI plain value={m.code || ''} onChange={(v) => motif({ code: v })} disabled={lect} options={[{ value: '', label: '—' }, ...DP_MOTIFS_MODIF.map((x) => ({ value: x.id, label: x.label }))]} aria-label="Motif de la modification" data-vd-motif-choix="" /></Field>
        {m.code === 'AU' ? <Field label="Précision" champ="motifLibelle"><DrTexte value={m.libelle || ''} onChange={(v) => motif({ libelle: v })} disabled={lect} aria-label="Précision du motif" /></Field> : null}</G></div> : null}
      <VdPoints L={G} ton="bad" titre="À corriger avant d’enregistrer le fichier" />
      <VdPoints L={V} ton="warn" titre="À vérifier" />
      {G.length ? null : <p className="text-sm" data-vd-pret="">Le fichier peut être enregistré. Relisez-le dans VENDANGES avant de le valider.</p>}
    </div>
  </Sheet>);
}

// déclaration de récolte : lignes des produits associés (volume et code), sous les lignes A à T
function drAssociesLignes({ cols, lect, set, vol }) {
  return drColonnesAssocies(cols).map((x) => <tr key={x[0]} data-dr-associe={x[1]}><th className="text-left align-top" style={{ whiteSpace: 'normal', minWidth: '9rem', maxWidth: '20rem' }}><span className="num">{x[0]}.</span> <span>{x[3]}</span> <span className="help">(produit associé, hL)</span></th>
    {cols.map((c) => { const on = (c.associes || []).includes(x[1]) || num((c.v || {})[x[1]]) > 0; return <td key={c.cle}>{on ? <div className="space-y-1">{vol(c, x[1])}
      {num(c.v[x[1]]) > 0 ? <div>{lect ? <span translate="no">{c[x[2]] || '—'}</span> : <DrTexte value={c[x[2]]} onChange={(v) => set(c.cle, x[2], v)} aria-label={`Code du produit associé (${x[0]}) — ${c.libelle}`} placeholder="Code produit" className="inp w-28" translate="no" data-dr-associe-code={`${c.cle}:${x[1]}`} />}
        {x[1] !== 'cdr' ? null : lect ? <span translate="no">{c.cdrMention ? ` · ${c.cdrMention}` : ''}</span> : <DrTexte value={c.cdrMention} onChange={(v) => set(c.cle, 'cdrMention', v)} aria-label={`Mention du complément de rendement — ${c.libelle}`} placeholder="Mention valorisante" className="inp w-28 mt-1" translate="no" />}</div> : null}</div> : '—'}</td>; })}</tr>);
}
