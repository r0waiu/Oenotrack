/* Œnotrack 0.139.0-alpha.1 — Registres › « 🏭 Production » (document expérimental) : déclaration de production d'un négociant
   vinificateur ou d'une cave coopérative (une ligne par produit et par fournisseur ou apporteur, valeurs calculées puis corrigeables,
   rebêches en produit associé, lies, sites, dépôt figé, impression, tableur) ; achats de vendanges d'un récoltant dans sa déclaration
   de récolte (DrAchatsSec). Moteur : 16yj-declaration-production.js. */

const dpTypeLabel = (t) => (DP_TYPES.find((x) => x.id === t) || DP_TYPES[0]).label;
const dpUnite = (c) => (c[2] === 'kg' ? 'kg' : 'hL');
const dpValTexte = (c, v) => (c[2] === 'kg' ? fmt(v) : drHLTexte(v));

/* ---------- Registres › Production ---------- */
function ProductionVue() {
  const { db, R, act, uid, toast } = useApp(); const lect = useLectureSeule('registres'); const supprimer = useSupprimer();
  const annees = useMemo(() => uniq([...drCampagnes(db), caCampagneDe(todayISO())]).sort((x, y) => y - x), [db]);
  const [a, setA] = useState(annees[0]); const d = dpDeclCampagne(db, a);
  const [typeN, setTypeN] = useState(dpTypePropose(db)); const type = d ? d.type : typeN;
  const calc = useMemo(() => dpCalcul(db, R, a, type, dpExclus(db, R, a)), [db, R, a, type]);
  const L = useMemo(() => (d ? dpLignes(db, R, d) : calc.lignes.map((c) => dpLigne(db, c, { type }))), [db, R, d, calc, type]);
  const [imp, setImp] = useState(false); const [dep, setDep] = useState(null); const [motif, setMotif] = useState(null); const [ajout, setAjout] = useState(null);
  const depose = d && d.statut === 'deposee'; const champagne = dpChampagne(db, L);
  return (<div className="space-y-4" data-production={a}>
    <DocExpBandeau id="declarationProduction" />
    <div className="flex flex-wrap items-end gap-3">
      <Field label="Vendanges"><SI plain value={String(a)} onChange={(v) => setA(num(v))} options={annees.map((x) => ({ value: String(x), label: String(x) }))} aria-label="Année des vendanges" data-dp-campagne="" /></Field>
      <Field label="Qui déclare"><SI plain value={type} onChange={(v) => (d ? act((x) => dpDeclType(x, d.id, v, uid), 'Déclarant changé.') : setTypeN(v))} options={DP_TYPES.map((t) => ({ value: t.id, label: t.label }))} disabled={lect || depose} aria-label="Qui déclare" data-dp-type={type} /></Field>
      <p className="help max-w-2xl">{DP_MENTION}</p>
    </div>
    {champagne ? <Notice tone="info" title="Champagne"><span data-dp-champagne="">{DP_MENTION_CHAMPAGNE}</span></Notice> : null}
    {calc.exclus ? <p className="help" data-dp-exclus={calc.exclus}>{`${calc.exclus} achat(s) gardé(s) dans votre déclaration de récolte (achats de vendanges d’un récoltant) : ils ne figurent pas ici.`}</p> : null}
    <DeclDoublesBloc coll="declarationsProduction" d={d} lect={lect} />
    <Sec title={`Déclaration de production ${a}`} data-dp-declaration={d ? d.statut : 'aucune'}
      right={d ? <>
        <Chip tone={depose ? 'ok' : 'info'} data-dp-statut={d.statut}>{depose ? `Déposée le ${fmtDate(d.deposeLe)}${d.reference ? ` · ${d.reference}` : ''}` : 'Brouillon'}</Chip>
        <Btn onClick={() => setImp(true)} data-dp-imprimer="">🖨 Imprimer</Btn>
        <Btn onClick={() => drExporterExcel(dpFeuilles(db, R, d), `declaration-production-${a}`, toast, 'declarationProduction')} data-dp-tableur="">⬇ Exporter (Excel)</Btn>
        <VdFichierBtn quoi="production" d={d} lect={lect} />
        {lect ? null : depose ? <Btn onClick={() => setMotif('')} data-dp-rouvrir="">Rouvrir…</Btn> : <>
          <Btn onClick={() => setAjout({ appellationId: '', couleur: 'blanc', partenaireId: '' })} data-dp-ajouter="">＋ Ligne</Btn>
          <Btn kind="primary" onClick={() => setDep({ deposeLe: todayISO(), reference: '', motifModif: (d.motifModification || {}).code || '', motifLibelle: (d.motifModification || {}).libelle || '' })} data-dp-deposer="">Marquer déposée…</Btn>
          <LigneActions titre={d.numero} onSupprimer={() => supprimer('Supprimer ce brouillon de déclaration ?', (x) => dpDeclDelete(x, d.id), 'Brouillon supprimé.')} /></>}
      </> : null}>
      {d ? <>
        {L.length ? <DpTableau d={d} L={L} lect={lect || depose} /> : <Empty>{type === 'cooperative' ? 'Aucun apport pour ces vendanges.' : 'Aucun achat de raisins ni de moûts pour ces vendanges.'}</Empty>}
        {d.type === 'negociant' ? <DpLies d={d} lect={lect || depose} /> : null}
        <DpSitesSec d={d} L={L} lect={lect || depose} />
        {(d.historique || []).length ? <p className="help" data-dp-historique="">{`Déjà déposée ${d.historique.length} fois, puis rouverte : ${d.historique.map((h) => `${h.reference || '—'} (${fmtDate(h.deposeLe)}) — ${h.motif}`).join(' ; ')}`}</p> : null}
      </> : <div className="space-y-2" data-dp-apercu={L.length}>
        {L.length ? <p className="help">{`${L.length} ligne(s) d’après vos pesées et vos entrées de moûts : ${dpRecapProduits(L).map((p) => `${p.libelle} (${drHLTexte(p.volRaisins + p.volMouts)} hL)`).join(', ')}.`}</p> : <p className="help">{type === 'cooperative' ? 'Aucun apport pour ces vendanges.' : 'Aucun achat de raisins ni de moûts pour ces vendanges.'}</p>}
        {lect ? null : <Btn kind="primary" onClick={() => act((x) => ddAppareil(x, 'declarationsProduction', dpDeclCreer(x, a, type, uid), appareilInfo().nom), 'Brouillon de déclaration préparé.')} data-dp-creer="">{`Préparer la déclaration de production ${a}`}</Btn>}
      </div>}
    </Sec>
    {imp && d ? <DpDeclSheet d={d} onClose={() => setImp(false)} /> : null}
    {ajout ? <FormSheet title="Ajouter une ligne" sub="Achat ou apport absent de vos pesées et de vos entrées de moûts." onClose={() => setAjout(null)} onSave={() => { const r = act((x) => dpDeclAjouter(x, d.id, ajout, uid), 'Ligne ajoutée.'); if (r && r.ok) setAjout(null); }}>
      <G><Field label="Appellation" champ="appellationId"><SI plain value={ajout.appellationId} onChange={(v) => setAjout({ ...ajout, appellationId: v })} options={[{ value: '', label: 'Sans appellation' }, ...(db.lists.appellations || []).filter((x) => x && !x.masque).map((x) => ({ value: x.id, label: x.label }))]} aria-label="Appellation du produit" /></Field>
        <Field label="Couleur" champ="couleur"><SI plain value={ajout.couleur} onChange={(v) => setAjout({ ...ajout, couleur: v })} options={['blanc', 'rose', 'rouge'].map((x) => ({ value: x, label: couleurLabel(db, x) }))} aria-label="Couleur du produit" /></Field></G>
      <Field label={d && d.type === 'cooperative' ? 'Apporteur' : 'Fournisseur'} champ="partenaireId"><SI plain value={ajout.partenaireId} onChange={(v) => setAjout({ ...ajout, partenaireId: v })} options={[{ value: '', label: '—' }, ...(db.apporteurs || []).filter(Boolean).map((p) => ({ value: p.id, label: p.nom }))]} aria-label="Partenaire de la ligne" data-dp-ajout-partenaire="" /></Field>
    </FormSheet> : null}
    {dep ? <FormSheet title="Déclaration déposée" sub="La déclaration est figée telle qu’elle a été déposée ; une rectification passe par une réouverture motivée." onClose={() => setDep(null)} onSave={() => { const r = act((x) => dpDeclDeposer(x, R, d.id, dep, uid), 'Déclaration marquée déposée.'); if (r && r.ok) setDep(null); }}>
      <G><Field label="Déposée le" champ="deposeLe"><DI value={dep.deposeLe} onChange={(v) => setDep({ ...dep, deposeLe: v })} aria-label="Déposée le" /></Field>
        <Field label="Référence du dépôt" champ="reference" help="Numéro attribué par VENDANGES (ou par l’interprofession)."><TI value={dep.reference} onChange={(v) => setDep({ ...dep, reference: v })} aria-label="Référence du dépôt" translate="no" data-dp-reference="" /></Field></G>
      {(d.historique || []).length ? <G><Field label="Motif de la modification" champ="motifModif" help={`Demandé après la date limite (${fmtDate(dpDateLimite(a))}).`}><SI plain value={dep.motifModif} onChange={(v) => setDep({ ...dep, motifModif: v })} options={[{ value: '', label: '—' }, ...DP_MOTIFS_MODIF.map((m) => ({ value: m.id, label: m.label }))]} aria-label="Motif de la modification" data-dp-motif-modif="" /></Field>
        {dep.motifModif === 'AU' ? <Field label="Précision" champ="motifLibelle"><TI value={dep.motifLibelle} onChange={(v) => setDep({ ...dep, motifLibelle: v })} aria-label="Précision du motif" /></Field> : null}</G> : null}
    </FormSheet> : null}
    {motif !== null ? <FormSheet title="Rouvrir la déclaration" onClose={() => setMotif(null)} onSave={() => { const r = act((x) => dpDeclRouvrir(x, d.id, motif, uid), 'Déclaration rouverte.'); if (r && r.ok) setMotif(null); }}>
      <Field label="Motif de la réouverture" champ="motif"><TA value={motif} onChange={setMotif} rows={2} aria-label="Motif de la réouverture" data-dp-motif-reouverture="" /></Field>
    </FormSheet> : null}
  </div>);
}

// tableau : une ligne par produit et par fournisseur ou apporteur ; valeurs calculées, corrigées (↺ pour revenir au calcul)
function DpTableau({ d, L, lect }) {
  const { db, act, uid } = useApp(); const supprimer = useSupprimer(); const ch = dpColonnes(d.type, L); const etr = d.type === 'negociant' && L.some((l) => l.etranger); const ass = DP_ASSOCIES.filter((x) => ch.some((c) => c[0] === x[1]));
  const set = (k, champ, v) => act((x) => dpDeclValeur(x, d.id, k, champ, v, uid));
  const retour = (l, c) => (l.corrige[c] && !lect ? <button type="button" className="linkish ml-1" title="Revenir à la valeur calculée" aria-label="Revenir à la valeur calculée" onClick={() => set(l.k, c, '')} data-dp-recalculer={`${l.k}:${c}`}>↺</button> : null);
  const nombre = (l, c) => (lect ? <span className="num">{dpValTexte(c, l.v[c[0]])}</span>
    : <span className="inline-flex items-center"><NIB valeur={c[2] === 'kg' ? String(l.v[c[0]]) : drHLTxt(l.v[c[0]])} onValide={(v) => set(l.k, c[0], hasNum(v) ? (c[2] === 'kg' ? Math.round(num(v)) : Math.round(num(v) * 100)) : '')} aria-label={`${c[1]} — ${l.nom} (${dpUnite(c)})`} className={cx('inp num w-24', l.corrige[c[0]] && 'dr-corrige')} data-dp-cellule={`${l.k}:${c[0]}`} data-dp-corrige={l.corrige[c[0]] ? 'oui' : 'non'} />{retour(l, c[0])}</span>);
  const texte = (l, c, w, label) => (lect ? <span translate="no">{l[c] || '—'}</span> : <span className="inline-flex items-center"><DrTexte value={l[c]} onChange={(v) => set(l.k, c, v)} aria-label={`${label} — ${l.nom}`} className={`inp ${w}`} translate="no" data-dp-texte={`${l.k}:${c}`} />{retour(l, c)}</span>);
  const alertes = L.flatMap((l) => l.alertes.map((x) => ({ ...x, l })));
  return (<div className="space-y-3">
    <div className="overflow-x-auto"><table className="tbl" data-dp-tableau={L.length}>
      <thead><tr><th>{d.type === 'cooperative' ? 'Apporteur' : 'Fournisseur'}</th><th>N° EVV (CVI) ou TVA</th><th>Produit</th><th>Code produit</th><th>Mention valorisante</th><th>Zone</th><th className="num">Superficie (ha)</th>
        {ch.map((c) => <th key={c[0]} className="num">{`${c[1]} (${dpUnite(c)})`}</th>)}<th>Code du produit associé</th>{etr ? <><th style={{ minWidth: 200 }}>Adresse (fournisseur hors de France)</th><th style={{ minWidth: 140 }}>Pays</th></> : null}<th /></tr></thead>
      <tbody>{L.map((l) => <tr key={l.k} data-dp-ligne={l.k}>
        <td><span translate="no">{l.nom}</span>{d.type === 'cooperative' && l.associe ? <Chip tone="ok">associé</Chip> : null}</td>
        <td>{texte(l, 'ident', 'w-32', 'N° EVV (CVI) ou TVA')}</td>
        <td><span translate="no">{l.libelle}</span></td>
        <td>{texte(l, 'code', 'w-24', 'Code produit')}</td>
        <td>{texte(l, 'mention', 'w-28', 'Mention valorisante')}</td>
        <td>{lect ? l.zone || '—' : <SI plain value={l.zone} onChange={(v) => set(l.k, 'zone', v)} options={[{ value: '', label: '—' }, ...DR_ZONES.map((z) => ({ value: z, label: z }))]} aria-label={`Zone de récolte — ${l.nom}`} data-dp-zone={l.k} />}</td>
        <td>{lect ? <span className="num">{fmt(l.ares / 100, 4)}</span> : <span className="inline-flex items-center"><NIB valeur={String(Math.round(l.ares * 100) / 10000).replace('.', ',')} onValide={(v) => set(l.k, 'ares', hasNum(v) ? num(v) * 100 : '')} aria-label={`Superficie — ${l.nom} (ha)`} className="inp num w-24" data-dp-cellule={`${l.k}:ares`} />{retour(l, 'ares')}</span>}</td>
        {ch.map((c) => <td key={c[0]}>{nombre(l, c)}</td>)}
        <td>{ass.some((x) => num(l.v[x[1]]) > 0) ? <div className="space-y-1">{ass.filter((x) => num(l.v[x[1]]) > 0).map((x) => <div key={x[0]} className="flex items-center gap-1"><span className="help" title={x[3]}>{x[0]}</span>{texte(l, x[2], 'w-24', `Code du produit associé (${x[0]})`)}{x[1] === 'cdr' ? texte(l, 'cdrMention', 'w-28', 'Mention du complément de rendement') : null}</div>)}</div> : '—'}</td>
        {etr ? <><td>{l.etranger ? texte(l, 'adresse', 'w-44', 'Adresse du fournisseur') : '—'}</td><td>{l.etranger ? texte(l, 'pays', 'w-28', 'Pays du fournisseur') : '—'}</td></> : null}
        <td>{l.ajout && !lect ? <button type="button" className="linkish" aria-label="Retirer cette ligne" onClick={() => supprimer('Retirer cette ligne de la déclaration ?', (x) => dpDeclRetirer(x, d.id, l.k, uid), 'Ligne retirée.')} data-dp-retirer={l.k}>✕</button> : null}</td>
      </tr>)}</tbody></table></div>
    <p className="help">Volumes en hL, raisins en kg. Une valeur corrigée reste telle quelle (↺ : revenir au calcul) ; les autres suivent vos opérations jusqu’au dépôt. Les rebêches (REB), le râpé (RAP) et le complément de rendement (CDR) se déclarent en produits associés du produit principal ; les codes proposés sont à vérifier.</p>
    {alertes.length ? <Notice tone="warn" title="Points à vérifier"><ul className="list-disc pl-5" data-dp-alertes={alertes.length}>{alertes.map((x, i) => <li key={i} data-dp-alerte={`${x.l.k}:${x.k}`}><span translate="no">{`${x.l.nom} · ${x.l.libelle}`}</span>{' : '}<span>{x.msg}</span></li>)}</ul></Notice> : null}
  </div>);
}
function DpLies({ d, lect }) {
  const { db, R, act, uid } = useApp(); const li = dpLies(db, R, d);
  return (<div className="flex flex-wrap items-end gap-2" data-dp-lies={li.volL}>
    <Field label="Lies (hL)" help="Proposées d’après les fractions « lies » et « bourbes » des pressurages de vos achats, à vérifier.">{lect ? <span className="num">{drHLTexte(li.volL)}</span>
      : <span className="inline-flex items-center"><NIB valeur={drHLTxt(li.volL)} onValide={(v) => act((x) => dpDeclLies(x, d.id, hasNum(v) ? Math.round(num(v) * 100) : '', uid))} aria-label="Lies (hL)" className="inp num w-24" data-dp-lies-champ="" />
        {li.corrige ? <button type="button" className="linkish ml-1" aria-label="Revenir à la valeur calculée" onClick={() => act((x) => dpDeclLies(x, d.id, '', uid))} data-dp-lies-recalculer="">↺</button> : null}</span>}</Field>
  </div>);
}
function DpSitesSec({ d, L, lect }) {
  const { db, act, uid } = useApp(); const S = useMemo(() => dpSites(db, L, d), [db, L, d]); const sites = (db.sites || []).filter((s) => s && (S.some((x) => x.sites[s.id] > 0) || (db.sites || []).filter(Boolean).length > 1));
  if (!S.length || !sites.length) return null;
  return (<div data-dp-sites={S.length}><div className="lbl mb-1">Volumes obtenus par site (hL)</div>
    <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>Produit</th><th className="num">Volume total</th>{sites.map((s) => <th key={s.id}><span translate="no">{s.nom}</span>{s.codeDouane ? <div className="text-xs font-normal normal-case text-ink2" translate="no">{s.codeDouane}</div> : null}</th>)}</tr></thead>
      <tbody>{S.map((x) => <tr key={x.cle} data-dp-site-produit={x.cle} data-dp-site-ecart={x.ecart ? 'oui' : 'non'}><td><span translate="no">{x.libelle}</span></td><td className="num">{drHLTexte(x.total)}</td>{sites.map((s) => <td key={s.id}>{lect ? <span className="num">{drHLTexte(x.sites[s.id] || 0)}</span>
        : <NIB valeur={drHLTxt(x.sites[s.id] || 0)} onValide={(v) => act((y) => dpDeclSite(y, d.id, x.cle, s.id, hasNum(v) ? Math.round(num(v) * 100) : '', uid))} aria-label={`${s.nom} — ${x.libelle} (hL)`} className="inp num w-24" data-dp-site={`${x.cle}:${s.id}`} />}</td>)}</tr>)}</tbody></table></div>
    {sites.some((s) => !s.codeDouane) ? <p className="help" data-dp-sites-numero="">N° de site de la douane (13 caractères) : à indiquer dans la fiche du site (Paramètres › Lieux).</p> : null}
    {S.some((x) => x.ecart) ? <p className="help" data-dp-sites-ecart="">La somme des sites doit égaler le volume total de chaque produit : VENDANGES refuse le dépôt sinon.</p> : null}
  </div>);
}

// impression : déclaration, récapitulatif par produit et par fournisseur ou apporteur, sites
function DpDeclRapport({ d, L, refEl }) {
  const { db, R } = useApp(); const dec = (d.instantane && d.instantane.declarant) || d.declarant || drDeclarant(db); const ch = dpColonnes(d.type, L); const S = dpSites(db, L, d);
  const sites = (db.sites || []).filter((s) => s && S.some((x) => x.sites[s.id] > 0)); const qui = d.type === 'cooperative' ? 'Apporteur' : 'Fournisseur'; const chU = ch.filter((c) => L.some((l) => l.v[c[0]])); const paquets = []; for (let i = 0; i < chU.length; i += 7) paquets.push(chU.slice(i, i + 7));
  return (<div ref={refEl} className="report" data-dp-rapport={d.id}><DocExpFiligrane id="declarationProduction" />
    <ReportHead title={`Déclaration de production ${d.campagne} — ${dpTypeLabel(d.type)}`} sub={d.statut === 'deposee' ? `Déposée le ${fmtDate(d.deposeLe)}${d.reference ? ` · ${d.reference}` : ''}` : 'Brouillon'} />
    <p className="text-sm"><span translate="no">{dec.nom}</span>{dec.adresse ? <span translate="no">{` · ${dec.adresse}`}</span> : null}{dec.evv ? <span>{' · EVV '}<span translate="no">{dec.evv}</span></span> : null}</p>
    <p className="help">{DP_MENTION}</p>
    {/* 0.198.0-alpha.1 (audit I-01) : un tableau lisible sur une feuille — identité de chaque ligne, puis ses quantités par groupes de colonnes, sans les colonnes vides */}
    <table className="tbl mt-2" data-dp-rapport-lignes={L.length}><thead><tr><th>N°</th><th>{qui}</th><th>N° EVV / TVA</th><th>Code produit</th><th>Produit</th><th>Mention</th><th>Zone</th><th>Superficie (ha)</th><th>Produit associé</th></tr></thead>
      <tbody>{L.map((l, i) => <tr key={l.k}><td className="num">{i + 1}</td><td translate="no">{l.nom}{l.etranger && (l.adresse || l.pays) ? <div className="text-xs">{[l.adresse, l.pays].filter(Boolean).join(', ')}</div> : null}</td><td translate="no">{l.ident}</td><td translate="no">{l.code}</td><td translate="no">{l.libelle}</td><td translate="no">{l.mention}</td><td>{l.zone}</td><td className="num">{fmt(l.ares / 100, 4)}</td><td translate="no">{dpAssociesTexte(l)}</td></tr>)}</tbody></table>
    {paquets.map((g, n) => <table key={n} className="tbl mt-2" data-dp-rapport-quantites={g.length}><thead><tr><th>N°</th><th>{qui}</th><th>Code produit</th>{g.map((c) => <th key={c[0]}>{`${c[1]} (${dpUnite(c)})`}</th>)}</tr></thead>
      <tbody>{L.map((l, i) => <tr key={l.k}><td className="num">{i + 1}</td><td translate="no">{l.nom}</td><td translate="no">{l.code}</td>{g.map((c) => <td key={c[0]} className="num">{l.v[c[0]] ? dpValTexte(c, l.v[c[0]]) : ''}</td>)}</tr>)}</tbody></table>)}
    {d.type === 'negociant' ? <p className="text-sm mt-1"><span>Lies :</span> <span className="num">{`${drHLTexte(dpLies(db, R, d).volL)} hL`}</span></p> : null}
    <h4 className="mt-3 font-semibold">Récapitulatif par produit</h4>
    <table className="tbl"><thead><tr><th>Code produit</th><th>Produit</th><th>Lignes</th><th>Raisins (kg)</th><th>Moûts (hL)</th><th>Volume issu des raisins (hL)</th><th>Volume issu des moûts (hL)</th><th>Rebêches (hL)</th>{ch.some((c) => c[0] === 'rape') ? <th>Râpé (hL)</th> : null}{ch.some((c) => c[0] === 'cdr') ? <th>Complément de rendement (hL)</th> : null}</tr></thead>
      <tbody>{dpRecapProduits(L).map((x) => <tr key={x.cle}><td translate="no">{x.code}</td><td translate="no">{x.libelle}</td><td className="num">{x.n}</td><td className="num">{fmt(x.kg)}</td><td className="num">{drHLTexte(x.moutL)}</td><td className="num">{drHLTexte(x.volRaisins)}</td><td className="num">{drHLTexte(x.volMouts)}</td><td className="num">{drHLTexte(x.rebeche)}</td>{ch.some((c) => c[0] === 'rape') ? <td className="num">{drHLTexte(x.rape)}</td> : null}{ch.some((c) => c[0] === 'cdr') ? <td className="num">{drHLTexte(x.cdr)}</td> : null}</tr>)}</tbody></table>
    <h4 className="mt-3 font-semibold">{d.type === 'cooperative' ? 'Récapitulatif par apporteur' : 'Récapitulatif par fournisseur'}</h4>
    <table className="tbl"><thead><tr><th>{qui}</th><th>N° EVV / TVA</th><th>Lignes</th><th>Raisins (kg)</th><th>Moûts (hL)</th><th>Volume issu des raisins (hL)</th><th>Volume issu des moûts (hL)</th></tr></thead>
      <tbody>{dpRecapPartenaires(L).map((x) => <tr key={x.partenaireId}><td translate="no">{x.nom}</td><td translate="no">{x.ident}</td><td className="num">{x.n}</td><td className="num">{fmt(x.kg)}</td><td className="num">{drHLTexte(x.moutL)}</td><td className="num">{drHLTexte(x.volRaisins)}</td><td className="num">{drHLTexte(x.volMouts)}</td></tr>)}</tbody></table>
    {sites.length ? <><h4 className="mt-3 font-semibold">Volumes obtenus par site (hL)</h4><table className="tbl"><thead><tr><th>Produit</th><th>Volume total</th>{sites.map((s) => <th key={s.id} translate="no">{dpSiteNom(s)}</th>)}</tr></thead>
      <tbody>{S.map((x) => <tr key={x.cle}><td translate="no">{x.libelle}</td><td className="num">{drHLTexte(x.total)}</td>{sites.map((s) => <td key={s.id} className="num">{drHLTexte(x.sites[s.id] || 0)}</td>)}</tr>)}</tbody></table></> : null}
    <div className="mt-6 grid grid-cols-2 gap-6 text-sm"><div><span>Fait à</span> <span translate="no">{d.faitA || '…………………'}</span>, <span>le</span> …………………</div><div>Signature</div></div>
  </div>);
}
function DpDeclSheet({ d, onClose }) {
  const { db, R } = useApp(); const ref = useRef(null); const L = useMemo(() => dpLignes(db, R, d), [db, R, d]);
  const out = useReportOutput(ref, docExpNomFichier('declarationProduction', `declaration-production-${d.campagne}`), { orientation: 'paysage', numeros: true });
  return (<Sheet wide title={`Déclaration de production ${d.campagne}`} onClose={onClose} footer={<><BoutonsSortie out={out} /><Btn onClick={onClose}>Fermer</Btn></>}>
    <DocExpBandeau id="declarationProduction" /><div className="overflow-x-auto"><DpDeclRapport d={d} L={L} refEl={ref} /></div>
  </Sheet>);
}

/* ---------- déclaration de récolte : achats de vendanges d'un récoltant ---------- */
function DrAchatsSec({ d, lect }) {
  const { db, R, act, uid } = useApp(); const A = useMemo(() => drAchats(db, R, d), [db, R, d]);
  if (!A.length) return null; const set = (k, champ, v) => act((x) => drDeclAchat(x, d.id, k, champ, v, uid)); const n = A.filter((x) => x.inclus).length;
  const alertes = A.flatMap((x) => x.alertes.map((y) => ({ ...y, x })));
  return (<div data-dr-achats={n}><div className="lbl mb-1">{`Achats de vendanges (${n} déclaré(s) sur ${A.length})`}</div>
    <p className="help mb-1">{DP_MENTION_ACHATS}</p>
    <Tbl cols={[{ h: 'Vendeur', r: (x) => <span translate="no">{`${x.nom}${x.ident ? ` · ${x.ident}` : ''}`}</span> }, { h: 'Produit', r: (x) => <span translate="no">{x.libelle}</span> },
      { h: 'Motif d’achat', r: (x) => (lect ? ((DR_ACHAT_MOTIFS.find((m) => m.id === x.motif) || {}).label || 'Non déclaré ici') : <SI plain value={x.motif} onChange={(v) => set(x.k, 'motif', v)} options={[{ value: '', label: 'Non déclaré ici' }, ...DR_ACHAT_MOTIFS.map((m) => ({ value: m.id, label: m.label }))]} aria-label={`Motif d’achat — ${x.nom}`} data-dr-achat-motif={x.k} />) },
      { h: 'Raisins (kg)', cls: 'r', r: (x) => (lect || !x.inclus ? (x.kg ? fmt(x.kg) : '—') : <NIB valeur={String(x.kg)} onValide={(v) => set(x.k, 'kg', hasNum(v) ? Math.round(num(v)) : '')} aria-label={`Raisins achetés — ${x.nom} (kg)`} className="inp num w-24" data-dr-achat-kg={x.k} />) },
      { h: 'Moûts (hL)', cls: 'r', r: (x) => (lect || !x.inclus ? (x.moutL ? drHLTexte(x.moutL) : '—') : <NIB valeur={drHLTxt(x.moutL)} onValide={(v) => set(x.k, 'moutL', hasNum(v) ? Math.round(num(v) * 100) : '')} aria-label={`Moûts achetés — ${x.nom} (hL)`} className="inp num w-24" />) },
      { h: 'Code produit', r: (x) => <span translate="no">{x.code || '—'}</span> }]} rows={A.map((x) => ({ ...x, id: x.k }))} />
    {alertes.length ? <Notice tone="warn" title="Points à vérifier"><ul className="list-disc pl-5">{alertes.map((y, i) => <li key={i} data-dr-achat-alerte={`${y.x.k}:${y.k}`}><span translate="no">{y.x.nom}</span>{' : '}<span>{y.msg}</span></li>)}</ul></Notice> : null}
  </div>);
}
