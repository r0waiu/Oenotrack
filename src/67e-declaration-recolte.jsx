/* Œnotrack 0.136.0-alpha.1 — Registres › « 🍇 Récolte » (document expérimental) : déclaration de récolte de vos parcelles
   (lignes A à T de VENDANGES, valeurs calculées puis corrigeables, destinations, sites, dépôt figé, impression, tableur) et
   relevés pour vos vendeurs (impression, tableur, aussi depuis la fiche du partenaire). Moteur : 16yh-declaration-recolte.js. */

const drHLTxt = (l) => String(drHL(l)).replace('.', ',');
const drMotifLabel = (id) => (DR_MOTIFS.find((x) => x.id === id) || {}).label || '';

// champ de texte enregistré après une pause ou en quittant le champ
function DrTexte({ value, onChange, ...p }) { const [v, changer, envoyer] = useDiffere(value, onChange); return <input className="inp" value={v} onChange={(e) => changer(e.target.value)} onBlur={envoyer} {...p} />; }

// export d'un ensemble de feuilles en tableur
async function drExporterExcel(feuilles, nom, toast, docId = 'declarationRecolte') {
  try { await loadXlsx(); } catch (e) { /* message ci-dessous */ }
  if (!window.XLSX) { toast('Export Excel indisponible (bibliothèque non chargée, hors ligne ?).', 'bad'); return; }
  const wb = window.XLSX.utils.book_new();
  feuilles.forEach((f) => { const ws = window.XLSX.utils.aoa_to_sheet(f.lignes); const n = Math.max(1, ...f.lignes.map((l) => l.length));
    ws['!cols'] = Array.from({ length: n }, (_, i) => ({ wch: clamp(Math.max(...f.lignes.slice(3, 80).map((l) => String(l[i] ?? '').length)) + 2, 8, 40) })); window.XLSX.utils.book_append_sheet(wb, ws, f.nom); });
  const buf = window.XLSX.write(wb, { bookType: 'xlsx', type: 'array' }); const fichier = `${nomFichierPropre(docExpNomFichier(docId, `${nom}-${todayISO()}`))}.xlsx`;
  const r = await saveFile(fichier, buf, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); r.ok ? toast(`Export Excel : ${fichier}`) : r.declined ? toast('Export annulé.') : toast(failMsg(r), 'bad');
}

// réglage : partenaires qui sont l'exploitation elle-même
function DrPropresCard() {
  const { db, act, uid } = useApp(); const lect = useLectureSeule('params'); const reg = drReglage(db);
  const P = (db.apporteurs || []).filter((a) => a && a.apporteur !== false);
  const basculer = (id, on) => act((d) => drReglageSet(d, { propres: on ? [...reg.propres, id] : reg.propres.filter((x) => x !== id) }, uid), 'Réglage enregistré.');
  return (<details className="rounded-md border border-line p-3" data-dr-propres={reg.propres.length}>
    <summary className="cursor-pointer font-semibold">{`Votre récolte : pesées sans partenaire${reg.propres.length ? ` et ${reg.propres.length} partenaire(s)` : ''}`}</summary>
    <p className="help mt-1">Une pesée sans partenaire est votre récolte. Cochez aussi les partenaires qui sont l’exploitation elle-même (vos domaines, vos sociétés) : leurs pesées comptent dans votre déclaration, pas dans les relevés des vendeurs.</p>
    {P.length ? <div className="mt-2 grid gap-1 sm:grid-cols-2">{P.map((a) => <Check key={a.id} checked={reg.propres.includes(a.id)} disabled={lect} onChange={(v) => basculer(a.id, v)} label={<span translate="no" data-dr-propre={a.id}>{a.nom}</span>} />)}</div> : <p className="help">Aucun partenaire.</p>}
  </details>);
}

/* ---------- Registres › Récolte ---------- */
function RecolteVue() {
  const { db, R, act, uid, toast } = useApp(); const lect = useLectureSeule('registres'); const supprimer = useSupprimer();
  const annees = useMemo(() => uniq([...drCampagnes(db), caCampagneDe(todayISO())]).sort((x, y) => y - x), [db]);
  const [a, setA] = useState(annees[0]); const d = drDeclCampagne(db, a);
  const cols = useMemo(() => (d ? drColonnes(db, R, d) : drCalcul(db, R, a)), [db, R, d, a]);
  const rel = useMemo(() => drReleveVendeurs(db, R, a), [db, R, a]);
  const [imp, setImp] = useState(false); const [releve, setReleve] = useState(null); const [dep, setDep] = useState(null); const [motif, setMotif] = useState(null); const [ajout, setAjout] = useState(null); const [dest, setDest] = useState(null);
  const champagne = drChampagne(db, cols); const depose = d && d.statut === 'deposee';
  const edrOn = useMemo(() => (d ? !!edrDeclaration(db, R, d) : !edrCalcul(db, R, a, { propre: true }, null).vide), [db, R, d, a]); const colsAT = edrOn ? cols.filter((c) => !edrAppChampagne(db, c.appellationId)) : cols; // 0.136.0-alpha.1 : l'AOC Champagne se déclare dans l'eDR
  return (<div className="space-y-4" data-recolte={a}>
    <DocExpBandeau id="declarationRecolte" />
    <div className="flex flex-wrap items-end gap-3">
      <Field label="Vendanges"><SI plain value={String(a)} onChange={(v) => setA(num(v))} options={annees.map((x) => ({ value: String(x), label: String(x) }))} aria-label="Année des vendanges" data-dr-campagne="" /></Field>
      <p className="help max-w-2xl">{DR_MENTION}</p>
    </div>
    {champagne ? <Notice tone="info" title="Champagne"><span data-dr-champagne="">{DR_MENTION_CHAMPAGNE}</span></Notice> : null}
    <DeclDoublesBloc coll="declarationsRecolte" d={d} lect={lect} />
    <DrPropresCard />
    <EdrSection d={d} a={a} lect={lect} />
    <Sec title={`Déclaration de récolte ${a}`} data-dr-declaration={d ? d.statut : 'aucune'}
      right={d ? <>
        <Chip tone={depose ? 'ok' : 'info'} data-dr-statut={d.statut}>{depose ? `Déposée le ${fmtDate(d.deposeLe)}${d.reference ? ` · ${d.reference}` : ''}` : 'Brouillon'}</Chip>
        <Btn onClick={() => setImp(true)} data-dr-imprimer="">🖨 Imprimer</Btn>
        <Btn onClick={() => drExporterExcel(drFeuilles(db, R, d), `declaration-recolte-${a}`, toast)} data-dr-tableur="">⬇ Exporter (Excel)</Btn>
        <VdFichierBtn quoi="recolte" d={d} lect={lect} />
        {lect ? null : depose ? <Btn onClick={() => setMotif('')} data-dr-rouvrir="">Rouvrir…</Btn> : <>
          <Btn onClick={() => setAjout({ appellationId: '', couleur: 'blanc' })} data-dr-ajouter-produit="">＋ Produit</Btn>
          <Btn kind="primary" onClick={() => setDep({ deposeLe: todayISO(), reference: '' })} data-dr-deposer="">Marquer déposée…</Btn>
          <LigneActions titre={d.numero} onSupprimer={() => supprimer('Supprimer ce brouillon de déclaration ?', (x) => drDeclDelete(x, d.id), 'Brouillon supprimé.')} /></>}
      </> : null}>
      {d ? <>
        {colsAT.length ? <DrTableau d={d} cols={colsAT} lect={lect || depose} onDest={(cle, x) => setDest({ cle, x: x || { ligne: 'G', partenaireId: '', nom: '', ident: '', kg: '', moutL: '', volL: '' } })} /> : edrOn ? <p className="help" data-dr-edr-seul="">Toute votre récolte est en AOC Champagne : elle se déclare dans l’eDR ci-dessus.</p> : <Empty>Aucune pesée de votre récolte pour ces vendanges.</Empty>}
        <DrAchatsSec d={d} lect={lect || depose} />
        {(d.historique || []).length ? <p className="help" data-dr-historique="">{`Déjà déposée ${d.historique.length} fois, puis rouverte : ${d.historique.map((h) => `${h.reference || '—'} (${fmtDate(h.deposeLe)}) — ${h.motif}`).join(' ; ')}`}</p> : null}
      </> : <div className="space-y-2" data-dr-apercu={cols.length}>
        {cols.length ? <p className="help">{`${cols.length} produit(s) d’après vos pesées : ${cols.map((c) => `${c.libelle} (${drHLTexte(c.volL)} hL)`).join(', ')}.`}</p> : <p className="help">Aucune pesée de votre récolte pour ces vendanges. Une déclaration reste possible (produit sans récolte, motif d’absence).</p>}
        {lect ? null : <Btn kind="primary" onClick={() => act((x) => ddAppareil(x, 'declarationsRecolte', drDeclCreer(x, a, uid), appareilInfo().nom), 'Brouillon de déclaration préparé.')} data-dr-creer="">{`Préparer la déclaration de récolte ${a}`}</Btn>}
      </div>}
    </Sec>
    <Sec title={`Relevés pour vos vendeurs (${a})`} data-dr-releves={rel.length}
      right={rel.length ? <><Btn onClick={() => setReleve('tous')} data-dr-releves-imprimer="">🖨 Tous les relevés</Btn><Btn onClick={() => drExporterExcel(drReleveFeuilles(db, R, a), `releves-vendeurs-${a}`, toast)} data-dr-releves-tableur="">⬇ Exporter (Excel)</Btn></> : null}>
      <p className="help mb-2">{DR_MENTION_RELEVE}</p>
      {rel.length ? <Tbl cols={[{ h: 'Vendeur', r: (v) => <span translate="no">{v.nom}</span> }, { h: 'Identifiant (CVI)', r: (v) => <span translate="no">{v.ident || '—'}</span> },
        { h: 'Raisins (kg)', r: (v) => (v.kg ? fmt(v.kg) : '—'), cls: 'r' }, { h: 'Vin obtenu (hL)', r: (v) => drHLTexte(v.volL + v.moutL), cls: 'r' },
        { h: 'Ligne', r: (v) => (v.coop ? 'I' : [v.kg > 0 ? 'G' : '', v.moutL > 0 ? 'H' : ''].filter(Boolean).join(', ')) },
        { h: '', r: (v) => <Btn size="sm" onClick={() => setReleve(v.partenaireId)} data-dr-releve-ouvrir={v.partenaireId}>🖨 Relevé</Btn> }]} rows={rel.map((v) => ({ ...v, id: v.partenaireId }))} /> : <Empty>Aucune pesée ni entrée de moûts d’un vendeur pour ces vendanges.</Empty>}
    </Sec>
    {imp && d ? <DrDeclSheet d={d} onClose={() => setImp(false)} /> : null}
    {releve ? <DrReleveSheet a={a} pids={releve === 'tous' ? null : [releve]} onClose={() => setReleve(null)} /> : null}
    {dest ? <DrDestForm d={d} cle={dest.cle} x={dest.x} onClose={() => setDest(null)} /> : null}
    {ajout ? <FormSheet title="Ajouter un produit" sub="Produit sans récolte de vos pesées (motif d’absence, récolte d’un autre lieu)." onClose={() => setAjout(null)} onSave={() => { const r = act((x) => drDeclAjouterProduit(x, d.id, ajout, uid), 'Produit ajouté.'); if (r && r.ok) setAjout(null); }}>
      <G><Field label="Appellation" champ="appellationId"><SI plain value={ajout.appellationId} onChange={(v) => setAjout({ ...ajout, appellationId: v })} options={[{ value: '', label: 'Sans appellation' }, ...(db.lists.appellations || []).filter((x) => x && !x.masque).map((x) => ({ value: x.id, label: x.label }))]} aria-label="Appellation du produit" data-dr-ajout-appellation="" /></Field>
        <Field label="Couleur" champ="couleur"><SI plain value={ajout.couleur} onChange={(v) => setAjout({ ...ajout, couleur: v })} options={['blanc', 'rose', 'rouge'].map((x) => ({ value: x, label: couleurLabel(db, x) }))} aria-label="Couleur du produit" /></Field></G>
    </FormSheet> : null}
    {dep ? <FormSheet title="Déclaration déposée" sub="La déclaration est figée telle qu’elle a été déposée ; une rectification passe par une réouverture motivée." onClose={() => setDep(null)} onSave={() => { const r = act((x) => drDeclDeposer(x, R, d.id, dep, uid), 'Déclaration marquée déposée.'); if (r && r.ok) setDep(null); }}>
      <G><Field label="Déposée le" champ="deposeLe"><DI value={dep.deposeLe} onChange={(v) => setDep({ ...dep, deposeLe: v })} aria-label="Déposée le" /></Field>
        <Field label="Référence du dépôt" champ="reference" help="Numéro ou date affichés par VENDANGES (ou par l’interprofession)."><TI value={dep.reference} onChange={(v) => setDep({ ...dep, reference: v })} aria-label="Référence du dépôt" translate="no" data-dr-reference="" /></Field></G>
    </FormSheet> : null}
    {motif !== null ? <FormSheet title="Rouvrir la déclaration" onClose={() => setMotif(null)} onSave={() => { const r = act((x) => drDeclRouvrir(x, d.id, motif, uid), 'Déclaration rouverte.'); if (r && r.ok) setMotif(null); }}>
      <Field label="Motif de la réouverture" champ="motif"><TA value={motif} onChange={setMotif} rows={2} aria-label="Motif de la réouverture" data-dr-motif-reouverture="" /></Field>
    </FormSheet> : null}
  </div>);
}

// tableau des lignes A à T : une colonne par produit ; valeurs calculées, corrigées (↺ pour revenir au calcul)
function DrTableau({ d, cols, lect, onDest }) {
  const { db, act, uid } = useApp(); const supprimer = useSupprimer();
  const set = (cle, champ, v) => act((x) => drDeclValeur(x, d.id, cle, champ, v, uid));
  const retour = (c, k) => (c.corrige[k] && !lect ? <button type="button" className="linkish ml-1" title="Revenir à la valeur calculée" aria-label="Revenir à la valeur calculée" onClick={() => set(c.cle, k, '')} data-dr-recalculer={`${c.cle}:${k}`}>↺</button> : null);
  const vol = (c, k) => (lect ? <span className="num">{drHLTexte(num(c.v[k]))}</span>
    : <span className="inline-flex items-center"><NIB valeur={drHLTxt(c.v[k])} onValide={(v) => set(c.cle, k, hasNum(v) ? Math.round(num(v) * 100) : '')} aria-label={`${k} — ${c.libelle} (hL)`} className={cx('inp num w-24', c.corrige[k] && 'dr-corrige')} data-dr-cellule={`${c.cle}:${k}`} data-dr-corrige={c.corrige[k] ? 'oui' : 'non'} />{retour(c, k)}</span>);
  const ligne = (k) => (DR_LIGNES.find((x) => x[0] === k) || [])[1];
  const tr = (k, unite, cells) => <tr key={k} data-dr-ligne={k}><th className="text-left align-top" style={{ whiteSpace: 'normal', minWidth: '9rem', maxWidth: '20rem' }}><span className="num">{k}.</span> <span>{ligne(k)}</span>{unite ? <span className="help">{` (${unite})`}</span> : null}</th>{cells}</tr>;
  const alertes = cols.flatMap((c) => c.alertes.map((x) => ({ ...x, c })));
  return (<div className="space-y-3">
    <div className="overflow-x-auto"><table className="tbl dr-tbl" data-dr-tableau={cols.length}>
      <thead><tr><th>Ligne</th>{cols.map((c) => <th key={c.cle} data-dr-colonne={c.cle}><span translate="no">{c.libelle}</span>{c.ajout && !lect ? <button type="button" className="linkish ml-1" aria-label="Retirer ce produit" onClick={() => supprimer('Retirer ce produit de la déclaration ?', (x) => drDeclRetirerProduit(x, d.id, c.cle, uid), 'Produit retiré.')} data-dr-retirer-produit={c.cle}>✕</button> : null}</th>)}</tr></thead>
      <tbody>
        {tr('A', '', cols.map((c) => <td key={c.cle}>{lect ? <span translate="no">{c.code || '—'}</span> : <span className="inline-flex items-center"><DrTexte value={c.code} onChange={(v) => set(c.cle, 'code', v)} aria-label={`Code produit — ${c.libelle}`} className="inp w-28" translate="no" data-dr-code={c.cle} />{retour(c, 'code')}</span>}</td>))}
        {tr('B', '', cols.map((c) => <td key={c.cle}>{lect ? <span translate="no">{c.mention || '—'}</span> : <DrTexte value={c.mention} onChange={(v) => set(c.cle, 'mention', v)} aria-label={`Mention valorisante — ${c.libelle}`} className="inp w-28" translate="no" />}</td>))}
        {tr('C', '', cols.map((c) => <td key={c.cle}>{lect ? c.zone || '—' : <SI plain value={c.zone} onChange={(v) => set(c.cle, 'zone', v)} options={[{ value: '', label: '—' }, ...DR_ZONES.map((z) => ({ value: z, label: z }))]} aria-label={`Zone viticole — ${c.libelle}`} data-dr-zone={c.cle} />}</td>))}
        {tr('D', 'ha', cols.map((c) => <td key={c.cle}>{lect ? <span className="num">{fmt(c.ares / 100, 4)}</span> : <span className="inline-flex items-center"><NIB valeur={String(Math.round(c.ares * 100) / 10000).replace('.', ',')} onValide={(v) => set(c.cle, 'ares', hasNum(v) ? num(v) * 100 : '')} aria-label={`Superficie — ${c.libelle} (ha)`} className="inp num w-24" data-dr-cellule={`${c.cle}:D`} />{retour(c, 'D')}</span>}</td>))}
        {tr('E', 'hL', cols.map((c) => <td key={c.cle}>{vol(c, 'E')}</td>))}
        {tr('F', '', cols.map((c) => <td key={c.cle}>{lect ? (c.motif ? `${drMotifLabel(c.motif)}${c.motifTexte ? ` : ${c.motifTexte}` : ''}` : '—') : <div className="space-y-1"><SI plain value={c.motif} onChange={(v) => set(c.cle, 'motif', v)} options={[{ value: '', label: '—' }, ...DR_MOTIFS.map((m) => ({ value: m.id, label: m.label }))]} aria-label={`Motif d’absence — ${c.libelle}`} data-dr-motif={c.cle} />
          {c.motif === 'autre' ? <DrTexte value={c.motifTexte} onChange={(v) => set(c.cle, 'motifTexte', v)} aria-label={`Précision du motif — ${c.libelle}`} className="inp w-36" /> : null}</div>}</td>))}
        {DR_DESTINATIONS.map((g) => tr(g, 'hL', cols.map((c) => { const L = c.destinations.filter((x) => x.ligne === g); return <td key={c.cle}><span className="num">{L.length ? drHLTexte(sum(L, (x) => num(x.volL))) : '—'}</span>
          {lect ? null : <button type="button" className="linkish ml-1" aria-label={`Ajouter une destination ${g} — ${c.libelle}`} onClick={() => onDest(c.cle, { ligne: g, partenaireId: '', nom: '', ident: '', kg: '', moutL: '', volL: '' })} data-dr-dest-ajouter={`${c.cle}:${g}`}>＋</button>}</td>; })))}
        {drLignesVol(db, cols).map((k) => tr(k, 'hL', cols.map((c) => <td key={c.cle}>{vol(c, k)}</td>)))}
        {drAssociesLignes({ cols, lect, set, vol })}
      </tbody></table></div>
    <DrVinifAide db={db} cols={cols} />
    <p className="help">Volumes bruts, lies et bourbes comprises, avant enrichissement (sauf la ligne P, enrichissement compris). Une valeur corrigée reste telle quelle (↺ : revenir au calcul) ; les autres suivent vos opérations jusqu’au dépôt.</p>
    {alertes.length ? <Notice tone="warn" title="Points à vérifier"><ul className="list-disc pl-5" data-dr-alertes={alertes.length}>{alertes.map((x, i) => <li key={i} data-dr-alerte={`${x.c.cle}:${x.k}`}><span translate="no">{x.c.libelle}</span>{' : '}<span>{x.msg}</span></li>)}</ul></Notice> : null}
    <DrDestinations d={d} cols={cols} lect={lect} onDest={onDest} />
    <DrSites d={d} cols={cols} lect={lect} />
  </div>);
}
// 0.186.0-alpha.1 : ce que vos opérations proposent pour les lignes Q, P, P1 et P2
function DrVinifAide({ db, cols }) {
  const L = cols.map((c) => { const v = c.vinif || {}; const m = drMutage(db, c); return { c, lies: num(v.liesL), enr: num(v.enrichL), alcool: m.alcoolL, mout: m.moutApteL }; }).filter((x) => x.lies > 0 || x.enr > 0 || x.alcool > 0); if (!L.length) return null;
  return (<div data-dr-vinif={L.length}><div className="lbl mb-1">Relevé dans vos opérations (hL)</div>
    <Tbl perso={false} cols={[{ h: 'Produit', r: (x) => <span translate="no">{x.c.libelle}</span> }, { h: 'Lies et bourbes soutirées (ligne Q)', cls: 'r', r: (x) => (x.lies ? drHLTexte(x.lies) : '—') }, { h: 'Hausse de volume des enrichissements (ligne P)', cls: 'r', r: (x) => (x.enr ? drHLTexte(x.enr) : '—') },
      ...(L.some((x) => x.alcool > 0) ? [{ h: 'Moût muté (ligne P1)', cls: 'r', r: (x) => (x.mout ? drHLTexte(x.mout) : '—') }, { h: 'Alcool ajouté (ligne P2)', cls: 'r', r: (x) => (x.alcool ? drHLTexte(x.alcool) : '—') }] : [])]} rows={L.map((x) => ({ ...x, id: x.c.cle }))} rowProps={(x) => ({ 'data-dr-vinif-ligne': x.c.cle })} />
    <p className="help mt-1">Opérations du 1er août au 31 décembre. Ligne Q proposée : le plus grand du dépassement et des lies ; ligne P : L − Q, enrichissement et alcool ajouté compris. À vérifier.</p></div>);
}
function DrDestinations({ d, cols, lect, onDest }) {
  const { uid } = useApp(); const supprimer = useSupprimer(); const L = cols.flatMap((c) => c.destinations.map((x) => ({ ...x, c })));
  if (!L.length) return null;
  return (<div data-dr-destinations={L.length}><div className="lbl mb-1">Destinations de la récolte (G à J)</div>
    <Tbl cols={[{ h: 'Produit', r: (x) => <span translate="no">{x.c.libelle}</span> }, { h: 'Ligne', r: (x) => x.ligne }, { h: 'Destinataire', r: (x) => <><span translate="no">{`${x.nom}${x.ident ? ` · ${x.ident}` : ''}`}</span>{x.auto ? <span className="block text-xs text-ink2" data-dr-dest-vente="">d’après vos ventes de raisins</span> : null}</> },
      { h: 'Raisins (kg)', r: (x) => (x.kg ? fmt(x.kg) : '—'), cls: 'r' }, { h: 'Moûts (hL)', r: (x) => (x.moutL ? drHLTexte(x.moutL) : '—'), cls: 'r' }, { h: 'Vin obtenu (hL)', r: (x) => (x.auto ? <span className="text-warn">à compléter</span> : drHLTexte(x.volL)), cls: 'r' },
      ...(lect ? [] : [{ h: '', r: (x) => <LigneActions titre={x.nom} onModifier={() => onDest(x.c.cle, x)} onSupprimer={x.auto ? null : () => supprimer('Retirer cette destination ?', (y) => drDeclDestinationRetirer(y, d.id, x.c.cle, x.id, uid), 'Destination retirée.')} /> }])]} rows={L} />
  </div>);
}
function DrSites({ d, cols, lect }) {
  const { db, act, uid } = useApp(); const S = (db.sites || []).filter((s) => s && cols.some((c) => c.sites[s.id] > 0)); const C = cols.filter((c) => c.v.P > 0);
  if (!S.length || !C.length) return null;
  return (<div data-dr-sites={S.length}><div className="lbl mb-1">Répartition des volumes dans les sites (hL)</div>
    <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>Produit</th><th className="num">Volume total</th>{S.map((s) => <th key={s.id}><span translate="no">{s.nom}</span>{s.codeDouane ? <div className="text-xs font-normal normal-case text-ink2" translate="no">{s.codeDouane}</div> : null}</th>)}</tr></thead>
      <tbody>{C.map((c) => <tr key={c.cle}><td><span translate="no">{c.libelle}</span></td><td className="num">{drHLTexte(c.v.P)}</td>{S.map((s) => <td key={s.id}>{lect ? <span className="num">{drHLTexte(c.sites[s.id] || 0)}</span>
        : <NIB valeur={drHLTxt(c.sites[s.id] || 0)} onValide={(v) => act((x) => drDeclSite(x, d.id, c.cle, s.id, hasNum(v) ? Math.round(num(v) * 100) : '', uid))} aria-label={`${s.nom} — ${c.libelle} (hL)`} className="inp num w-24" data-dr-site={`${c.cle}:${s.id}`} />}</td>)}</tr>)}</tbody></table></div>
  </div>);
}
function DrDestForm({ d, cle, x, onClose }) {
  const { db, uid } = useApp(); const act = useActFiche(); const [f, setF] = useState({ ...x, kg: x.kg ? String(x.kg) : '', moutL: x.moutL ? drHLTxt(x.moutL) : '', volL: x.volL ? drHLTxt(x.volL) : '' });
  const s = (k, v) => setF({ ...f, [k]: v }); const P = (db.apporteurs || []).filter(Boolean);
  const choisir = (pid) => { const p = P.find((y) => y.id === pid); setF({ ...f, partenaireId: pid, nom: p ? p.nom : f.nom, ident: p && p.ident ? p.ident : f.ident }); };
  const enreg = () => { const r = act((y) => drDeclDestination(y, d.id, cle, { ...f, moutL: hasNum(f.moutL) ? num(f.moutL) * 100 : '', volL: hasNum(f.volL) ? num(f.volL) * 100 : '' }, (!x.auto && x.id) || null, uid), 'Destination enregistrée.'); if (r && r.ok) onClose(); };
  return (<FormSheet title={x.id ? 'Modifier la destination' : 'Ajouter une destination'} sub="Volumes bruts, lies et bourbes comprises." onClose={onClose} onSave={enreg}>
    <div data-dr-dest-form="">
      <G><Field label="Destination" champ="ligne"><SI plain value={f.ligne} onChange={(v) => s('ligne', v)} options={DR_DESTINATIONS.map((g) => ({ value: g, label: `${g}. ${(DR_LIGNES.find((y) => y[0] === g) || [])[1]}` }))} aria-label="Destination de la récolte" data-dr-dest-ligne="" /></Field>
        <Field label="Partenaire" champ="partenaireId"><SI plain value={f.partenaireId} onChange={choisir} options={[{ value: '', label: '—' }, ...P.map((p) => ({ value: p.id, label: p.nom }))]} aria-label="Partenaire destinataire" /></Field></G>
      <G><Field label="Destinataire" champ="nom"><TI value={f.nom} onChange={(v) => s('nom', v)} aria-label="Nom du destinataire" translate="no" data-dr-dest-nom="" /></Field>
        <Field label="N° EVV ou TVA" champ="ident"><TI value={f.ident} onChange={(v) => s('ident', v)} aria-label="N° EVV ou TVA du destinataire" translate="no" /></Field></G>
      <G><Field label="Raisins (kg)" champ="kg"><NI value={f.kg} onChange={(v) => s('kg', v)} aria-label="Quantité de raisins (kg)" /></Field>
        <Field label="Moûts (hL)" champ="moutL"><NI value={f.moutL} onChange={(v) => s('moutL', v)} aria-label="Quantité de moûts (hL)" /></Field>
        <Field label="Volume de vin obtenu (hL)" champ="volL"><NI value={f.volL} onChange={(v) => s('volL', v)} aria-label="Volume de vin obtenu (hL)" data-dr-dest-vol="" /></Field></G>
    </div>
  </FormSheet>);
}

// impression de la déclaration
function DrDeclRapport({ d, cols, edr, refEl }) {
  const { db, R } = useApp(); const achats = drAchats(db, R, d).filter((x) => x.inclus); const dec = (d.instantane && d.instantane.declarant) || d.declarant || drDeclarant(db); const S = (db.sites || []).filter((s) => s && cols.some((c) => c.sites[s.id] > 0));
  const ligne = (k) => (DR_LIGNES.find((x) => x[0] === k) || [])[1];
  const L = (k, f) => <tr key={k}><td><b>{k}.</b> <span>{ligne(k)}</span></td>{cols.map((c) => <td key={c.cle} className="num">{f(c)}</td>)}</tr>;
  return (<div ref={refEl} className="report" data-dr-rapport={d.id}><DocExpFiligrane id="declarationRecolte" />
    <ReportHead title={`Déclaration de récolte ${d.campagne}`} sub={d.statut === 'deposee' ? `Déposée le ${fmtDate(d.deposeLe)}${d.reference ? ` · ${d.reference}` : ''}` : 'Brouillon'} />
    <p className="text-sm"><span translate="no">{dec.nom}</span>{dec.adresse ? <span translate="no">{` · ${dec.adresse}`}</span> : null}{dec.evv ? <span>{` · EVV `}<span translate="no">{dec.evv}</span></span> : null}</p>
    <p className="help">{DR_MENTION}</p>
    {edr ? <div className="rpt-item"><EdrRapport e={edr} titre={`Déclaration de récolte Champagne — vendange ${d.campagne}`} /></div> : null}
    {cols.length ? <table className="tbl mt-2"><thead><tr><th>Ligne</th>{cols.map((c) => <th key={c.cle}><span translate="no">{c.libelle}</span></th>)}</tr></thead><tbody>
      {L('A', (c) => <span translate="no">{c.code}</span>)}{L('B', (c) => <span translate="no">{c.mention}</span>)}{L('C', (c) => c.zone)}{L("D", (c) => (c.ares ? `${fmt(c.ares / 100, 4)} ha` : "—"))}{L('E', (c) => drHLTexte(c.v.E))}
      {L('F', (c) => (c.motif ? `${drMotifLabel(c.motif)}${c.motifTexte ? ` : ${c.motifTexte}` : ''}` : ''))}
      {DR_DESTINATIONS.map((g) => L(g, (c) => { const x = c.destinations.filter((y) => y.ligne === g); return x.length ? drHLTexte(sum(x, (y) => num(y.volL))) : ''; }))}
      {drLignesVol(db, cols).map((k) => L(k, (c) => drHLTexte(num(c.v[k]))))}
      {drColonnesAssocies(cols).map((x) => <tr key={x[0]} data-dr-rapport-associe={x[1]}><td><b>{x[0]}.</b> <span>{x[3]}</span> <span>(produit associé, hL)</span></td>{cols.map((c) => <td key={c.cle} className="num">{num(c.v[x[1]]) > 0 ? <span>{drHLTexte(c.v[x[1]])}<span translate="no">{` · ${c[x[2]] || '—'}${x[1] === 'cdr' && c.cdrMention ? ` · ${c.cdrMention}` : ''}`}</span></span> : ''}</td>)}</tr>)}
    </tbody></table> : null}
    <p className="help">Volumes en hL, bruts (lies et bourbes comprises), avant enrichissement, sauf la ligne P.</p>
    {cols.some((c) => c.destinations.length) ? <><h4 className="mt-3 font-semibold">Destinations de la récolte</h4><table className="tbl"><thead><tr><th>Code produit</th><th>Produit</th><th>Ligne</th><th>Destinataire</th><th>Raisins (kg)</th><th>Moûts (hL)</th><th>Vin obtenu (hL)</th></tr></thead>
      <tbody>{cols.flatMap((c) => c.destinations.map((x) => <tr key={x.id}><td translate="no">{c.code}</td><td translate="no">{c.libelle}</td><td>{x.ligne}</td><td translate="no">{`${x.nom}${x.ident ? ` · ${x.ident}` : ''}`}</td><td className="num">{x.kg ? fmt(x.kg) : ''}</td><td className="num">{x.moutL ? drHLTexte(x.moutL) : ''}</td><td className="num">{drHLTexte(x.volL)}</td></tr>))}</tbody></table></> : null}
    {S.length ? <><h4 className="mt-3 font-semibold">Répartition des volumes dans les sites (hL)</h4><table className="tbl"><thead><tr><th>Code produit</th><th>Produit</th><th>Volume total</th>{S.map((s) => <th key={s.id} translate="no">{dpSiteNom(s)}</th>)}</tr></thead>
      <tbody>{cols.filter((c) => c.v.P > 0).map((c) => <tr key={c.cle}><td translate="no">{c.code}</td><td translate="no">{c.libelle}</td><td className="num">{drHLTexte(c.v.P)}</td>{S.map((s) => <td key={s.id} className="num">{drHLTexte(c.sites[s.id] || 0)}</td>)}</tr>)}</tbody></table></> : null}
    {achats.length ? <><h4 className="mt-3 font-semibold">Achats de vendanges</h4><table className="tbl" data-dr-rapport-achats={achats.length}><thead><tr><th>Code produit</th><th>Produit</th><th>Vendeur</th><th>Motif d’achat</th><th>Raisins (kg)</th><th>Moûts (hL)</th></tr></thead>
      <tbody>{achats.map((x) => <tr key={x.k}><td translate="no">{x.code}</td><td translate="no">{x.libelle}</td><td translate="no">{`${x.nom}${x.ident ? ` · ${x.ident}` : ''}`}</td><td>{(DR_ACHAT_MOTIFS.find((m) => m.id === x.motif) || {}).label || ''}</td><td className="num">{x.kg ? fmt(x.kg) : ''}</td><td className="num">{x.moutL ? drHLTexte(x.moutL) : ''}</td></tr>)}</tbody></table></> : null}
    <div className="mt-6 grid grid-cols-2 gap-6 text-sm"><div><span>Fait à</span> <span translate="no">{d.faitA || '…………………'}</span>, <span>le</span> …………………</div><div>Signature</div></div>
  </div>);
}
function DrDeclSheet({ d, onClose }) {
  const { db, R } = useApp(); const ref = useRef(null); const e = useMemo(() => edrDeclaration(db, R, d), [db, R, d]); const cols = useMemo(() => drColonnes(db, R, d).filter((c) => !e || !edrAppChampagne(db, c.appellationId)), [db, R, d, e]);
  const out = useReportOutput(ref, docExpNomFichier('declarationRecolte', `declaration-recolte-${d.campagne}`), { orientation: 'paysage', numeros: true });
  return (<Sheet wide title={`Déclaration de récolte ${d.campagne}`} onClose={onClose} footer={<><BoutonsSortie out={out} /><Btn onClick={onClose}>Fermer</Btn></>}>
    <DocExpBandeau id="declarationRecolte" /><div className="overflow-x-auto"><DrDeclRapport d={d} cols={cols} edr={e} refEl={ref} /></div>
  </Sheet>);
}

// relevé pour un ou plusieurs vendeurs (une page par vendeur)
function DrReleveRapport({ a, V, refEl }) {
  const { db, R } = useApp(); const dec = drDeclarant(db); const dd = drDeclCampagne(db, a);
  const edrDe = (v) => (v.produits.some((p) => edrAppChampagne(db, p.appellationId) && p.kg > 0) ? edrCalcul(db, R, a, { pid: v.partenaireId }, dd) : null);
  return (<div ref={refEl} className="report" data-dr-releve-rapport={V.length}><DocExpFiligrane id="declarationRecolte" />
    {V.map((v) => { const e = edrDe(v); const P = e ? v.produits.filter((p) => !(edrAppChampagne(db, p.appellationId) && p.kg > 0)) : v.produits; return <div key={v.partenaireId} className="rpt-item" data-dr-releve={v.partenaireId}>
      <ReportHead title={`Relevé pour la déclaration de récolte — vendanges ${a}`} sub={v.nom} />
      <p className="text-sm"><span>Vendeur :</span> <span translate="no">{`${v.nom}${v.ident ? ` · CVI ${v.ident}` : ''}${v.adresse ? ` · ${v.adresse}` : ''}`}</span></p>
      <p className="text-sm"><span>Destinataire :</span> <span translate="no">{`${dec.nom}${dec.evv ? ` · EVV ${dec.evv}` : ''}`}</span>{v.coop ? <span>{' · cave coopérative (ligne I)'}</span> : null}</p>
      {e ? <EdrRapport e={e} titre={`eDR Champagne du livreur — vendange ${a}`} /> : null}
      {P.length ? <table className="tbl mt-2"><thead><tr><th>Code produit</th><th>Produit</th><th>Superficie (ha)</th><th>Ligne</th><th>Raisins (kg)</th><th>Vin obtenu issu des raisins (hL)</th><th>Moûts (hL)</th><th>Vin obtenu issu des moûts (hL)</th><th>Dépassement proposé, ligne Q (hL)</th></tr></thead>
        <tbody>{P.map((p) => <tr key={p.cle} data-dr-releve-produit={p.cle}><td translate="no">{p.code}</td><td translate="no">{p.libelle}</td><td className="num">{p.ares ? fmt(p.ares / 100, 4) : "—"}</td><td>{[p.kg > 0 ? v.ligneRaisins : '', p.moutL > 0 ? v.ligneMouts : ''].filter(Boolean).filter((x, i, t) => t.indexOf(x) === i).join(', ')}</td>
          <td className="num">{p.kg ? fmt(p.kg) : ''}</td><td className="num">{p.kg ? drHLTexte(p.volL) : ''}</td><td className="num">{p.moutL ? drHLTexte(p.moutL) : ''}</td><td className="num">{p.moutL ? drHLTexte(p.moutVolL) : ''}</td><td className="num">{p.qL ? drHLTexte(p.qL) : ''}</td></tr>)}</tbody></table> : null}
      {v.produits.some((p) => p.estime || p.kgNonPresse > 0.5) ? <ul className="help list-disc pl-5">{v.produits.filter((p) => p.estime).map((p) => <li key={`e${p.cle}`}><span translate="no">{p.libelle}</span>{' : '}<span>volume estimé (vendange encore en cuve).</span></li>)}
        {v.produits.filter((p) => p.kgNonPresse > 0.5).map((p) => <li key={`n${p.cle}`}><span translate="no">{p.libelle}</span>{' : '}<span>{`${fmt(p.kgNonPresse)} kg pas encore pressés.`}</span></li>)}</ul> : null}
      <p className="help">{DR_MENTION_RELEVE}</p>
    </div>; })}
  </div>);
}
function DrReleveSheet({ a, pids, onClose }) {
  const { db, R, toast } = useApp(); const ref = useRef(null); const V = useMemo(() => drReleveVendeurs(db, R, a).filter((v) => !pids || pids.includes(v.partenaireId)), [db, R, a, pids]);
  const out = useReportOutput(ref, docExpNomFichier('declarationRecolte', `releve-recolte-${a}${V.length === 1 ? `-${V[0].nom}` : ''}`), { orientation: 'paysage', numeros: true });
  return (<Sheet wide title={V.length === 1 ? `Relevé de récolte ${a} — ${V[0].nom}` : `Relevés de récolte ${a}`} onClose={onClose}
    footer={<><Btn onClick={() => drExporterExcel(drReleveFeuilles(db, R, a, pids), `releve-recolte-${a}`, toast)} data-dr-releve-tableur="">⬇ Exporter (Excel)</Btn><BoutonsSortie out={out} /><Btn onClick={onClose}>Fermer</Btn></>}>
    <DocExpBandeau id="declarationRecolte" />{V.length ? <div className="overflow-x-auto"><DrReleveRapport a={a} V={V} refEl={ref} /></div> : <Empty>Aucune réception de ce vendeur pour ces vendanges.</Empty>}
  </Sheet>);
}
// fiche du partenaire : relevé de la dernière campagne où il a livré
function DrReleveLien({ pid }) {
  const { db, R } = useApp(); const [ouvert, setOuvert] = useState(false);
  const a = useMemo(() => { if (!docExpActif(db, 'declarationRecolte') || drEstPropre(db, pid)) return null; return drCampagnes(db).find((x) => drReleveDe(db, R, x, pid)) || null; }, [db, R, pid]);
  if (!a) return null;
  return (<div className="text-sm" data-dr-releve-lien={pid}><Btn size="sm" onClick={() => setOuvert(true)}>{`🖨 Relevé de récolte ${a}`}</Btn>{ouvert ? <DrReleveSheet a={a} pids={[pid]} onClose={() => setOuvert(false)} /> : null}</div>);
}

/* ---------- 0.136.0-alpha.1 : déclaration de récolte Champagne (eDR du Comité Champagne) ---------- */
const edrHL = (l) => drHLTexte(l);
// présentation de l'eDR (impression, relevé d'un livreur, aperçu)
function EdrRapport({ e, titre }) {
  const C = (c) => (EDR_CADRES.find((x) => x[0] === c) || [])[1] || c; const dec = e.declarant;
  return (<div className="edr" data-edr={e.vendeur ? 'livreur' : 'recolte'}>
    <h4 className="font-semibold">{titre}</h4>
    <p className="text-sm"><span translate="no">{dec.nom}</span>{dec.adresse ? <span translate="no">{` · ${dec.adresse}`}</span> : null}{dec.recoltant ? <span>{' · N° de récoltant '}<span translate="no">{dec.recoltant}</span></span> : null}{dec.evv ? <span>{' · EVV '}<span translate="no">{dec.evv}</span></span> : null}</p>
    <p className="text-sm"><span>En production :</span> <span className="num">{edrHaTexte(e.surfaces.production)}</span>{' · '}<span>1re feuille :</span> <span className="num">{edrHaTexte(e.surfaces.f1)}</span>{' · '}<span>2e feuille :</span> <span className="num">{edrHaTexte(e.surfaces.f2)}</span></p>
    <table className="tbl mt-1" data-edr-cadres={e.lignes.length}><thead><tr><th>Cadre</th><th>Bailleur</th><th>Partage</th><th>Surface</th><th>Kg vendus</th><th>Kg conservés</th><th>Kg en réserve</th><th>Total (kg)</th><th>Dépassement (kg)</th><th>Rebêches (hL)</th></tr></thead>
      <tbody>{e.lignes.map((l) => <tr key={l.cle} data-edr-ligne={l.cle}><td>{C(l.cadre)}</td><td translate="no">{l.bailleur}</td><td className="num">{l.partage == null ? '' : fmt(l.partage, 2)}</td><td className="num">{edrHaTexte(l.ares)}</td><td className="num">{fmt(l.vendus)}</td><td className="num">{fmt(l.conserves)}</td><td className="num">{fmt(l.reserve)}</td><td className="num">{fmt(l.total)}</td><td className="num">{fmt(l.depassement)}</td><td className="num">{edrHL(l.rebecheL)}</td></tr>)}
        <tr><td><b>Total</b></td><td /><td /><td className="num">{edrHaTexte(e.totaux.ares)}</td><td className="num">{fmt(e.totaux.vendus)}</td><td className="num">{fmt(e.totaux.conserves)}</td><td className="num">{fmt(e.totaux.reserve)}</td><td className="num">{fmt(e.totaux.total)}</td><td className="num">{fmt(e.totaux.depassement)}</td><td className="num">{edrHL(e.totaux.rebecheL)}</td></tr></tbody></table>
    <div className="lbl mt-2">Récapitulatif de la récolte</div>
    {/* 0.198.0-alpha.1 (audit I-01) : kilos puis volumes, deux tableaux lisibles sur une feuille au lieu de quatorze colonnes */}
    <table className="tbl" data-edr-recap={e.recap.length}><thead><tr><th>Pressoir</th><th>Lieu de stockage</th><th>Dénomination particulière</th><th>Kg vendus</th><th>Kg conservés</th><th>CAF individuelle</th><th>CAF collective</th><th>Réserve (kg)</th><th>Kg de raisin</th></tr></thead>
      <tbody>{e.recap.map((r) => <tr key={r.cle}><td translate="no">{r.pressoir}</td><td translate="no">{r.lieu}</td><td translate="no">{r.denomination}</td><td className="num">{fmt(r.vendus)}</td><td className="num">{fmt(r.conserves)}</td><td className="num">{fmt(r.cafI)}</td><td className="num">{fmt(r.cafC)}</td><td className="num">{fmt(r.reserve)}</td><td className="num">{fmt(r.kg)}</td></tr>)}</tbody></table>
    <table className="tbl mt-1" data-edr-recap-volumes={e.recap.length}><thead><tr><th>Pressoir</th><th>Lieu de stockage</th><th>Dénomination particulière</th><th>Moûts blancs (hL)</th><th>Moûts rouges (hL)</th><th>Dépassement (kg)</th><th>Dépassement (hL)</th><th>Rebêches (hL)</th></tr></thead>
      <tbody>{e.recap.map((r) => <tr key={r.cle}><td translate="no">{r.pressoir}</td><td translate="no">{r.lieu}</td><td translate="no">{r.denomination}</td><td className="num">{edrHL(r.blancL)}</td><td className="num">{edrHL(r.rougeL)}</td><td className="num">{fmt(r.depKg)}</td><td className="num">{edrHL(r.depL)}</td><td className="num">{edrHL(r.rebecheL)}</td></tr>)}</tbody></table>
    {e.totaux.depassement > 0 ? <p className="text-sm mt-1" data-edr-engagement=""><span>{`Récolte en dépassement du rendement autorisé : ${fmt(e.totaux.depassement)} kg, soit ${edrHL(e.totaux.depL)} hL à livrer à la transformation en alcool avant le ${fmtDate(e.engagement)}.`}</span></p> : null}
    {e.kgNonPresses > 0 ? <p className="help">{`${fmt(e.kgNonPresses)} kg pas encore pressés : leur volume n’est pas compté.`}</p> : null}
    <p className="help">{EDR_MENTION}</p>
  </div>);
}
// section de la déclaration : réglages, corrections par cadre, CAF, aperçu
function EdrSection({ d, a, lect }) {
  const { db, R, act, uid } = useApp(); const e = useMemo(() => (d ? edrDeclaration(db, R, d) : (() => { const x = edrCalcul(db, R, a, { propre: true }, null); return x.vide ? null : x; })()), [db, R, d, a]);
  if (!e) return null; const ed = d && !lect && d.statut !== 'deposee'; const setR = (k, v) => act((x) => edrDeclReglage(x, d.id, k, v, uid)); const C = (c) => (EDR_CADRES.find((x) => x[0] === c) || [])[1] || c;
  const nb = (v) => (hasNum(v) ? Math.round(num(v)) : '');
  return (<Sec title={`Déclaration de récolte Champagne ${a} (eDR)`} data-edr-section={e.lignes.length}>
    {ed ? <div className="grid gap-2 sm:grid-cols-4 mb-2" data-edr-reglages="">
      <Field label="Rendement disponible (kg/ha)" champ="edr:rendementKg"><NIB valeur={String(e.reglage.rendementKg)} onValide={(v) => setR('rendementKg', nb(v))} aria-label="Rendement disponible (kg/ha)" data-edr-rendement="" /></Field>
      <Field label="Réserve au plus (kg/ha)" champ="edr:reserveMaxKg"><NIB valeur={String(e.reglage.reserveMaxKg)} onValide={(v) => setR('reserveMaxKg', nb(v))} aria-label="Réserve au plus (kg/ha)" data-edr-reserve-max="" /></Field>
      <Field label="Réserve restant à constituer (kg/ha)" champ="edr:reserveRestanteKg" help="Plafond de votre réserve individuelle, s’il limite la réserve."><NIB valeur={e.reglage.reserveRestanteKg == null ? '' : String(e.reglage.reserveRestanteKg)} onValide={(v) => setR('reserveRestanteKg', nb(v))} aria-label="Réserve restant à constituer (kg/ha)" data-edr-reserve-restante="" /></Field>
      <Field label="Nom du pressoir"><DrTexte value={(d.champagne || {}).pressoir || ''} onChange={(v) => setR('pressoir', v)} aria-label="Nom du pressoir" className="inp" translate="no" placeholder={((db.entreprise || {}).nom) || ''} data-edr-pressoir="" /></Field>
    </div> : null}
    {ed ? <div className="overflow-x-auto mb-2"><table className="tbl" data-edr-corrections=""><thead><tr><th>Cadre</th><th>Kg récoltés</th><th>Kg vendus</th><th>Kg en réserve</th><th>Dépassement (kg)</th></tr></thead><tbody>
      {e.lignes.map((l) => <tr key={l.cle}><td>{C(l.cadre)}{l.bailleur ? <span translate="no">{` · ${l.bailleur}`}</span> : null}</td><td className="num">{fmt(l.kg)}</td>
        <td><NIB valeur={String(l.vendus)} onValide={(v) => act((x) => edrDeclLigne(x, d.id, l.cle, 'vendus', nb(v), uid))} aria-label={`Kg vendus — ${C(l.cadre)}`} className="inp num w-24" data-edr-vendus={l.cle} />{l.corrige.vendus ? <button type="button" className="linkish ml-1" aria-label="Revenir à la valeur calculée" onClick={() => act((x) => edrDeclLigne(x, d.id, l.cle, 'vendus', '', uid))}>↺</button> : null}</td>
        <td><NIB valeur={String(l.reserve)} onValide={(v) => act((x) => edrDeclLigne(x, d.id, l.cle, 'reserve', nb(v), uid))} aria-label={`Kg en réserve — ${C(l.cadre)}`} className="inp num w-24" data-edr-reserve={l.cle} />{l.corrige.reserve ? <button type="button" className="linkish ml-1" aria-label="Revenir à la valeur calculée" onClick={() => act((x) => edrDeclLigne(x, d.id, l.cle, 'reserve', '', uid))} data-edr-reserve-recalculer={l.cle}>↺</button> : null}</td>
        <td className="num">{fmt(l.depassement)}</td></tr>)}
      {e.recap.map((r) => <tr key={r.cle}><td colSpan={2}><span>CAF</span>{' — '}<span translate="no">{[r.lieu, r.denomination].filter(Boolean).join(' · ') || r.pressoir}</span></td>
        <td><NIB valeur={String(r.cafI)} onValide={(v) => act((x) => edrDeclCaf(x, d.id, r.cle, 'i', nb(v), uid))} aria-label={`CAF individuelle — ${r.lieu}`} className="inp num w-24" data-edr-caf-i={r.cle} /></td>
        <td><NIB valeur={String(r.cafC)} onValide={(v) => act((x) => edrDeclCaf(x, d.id, r.cle, 'c', nb(v), uid))} aria-label={`CAF collective — ${r.lieu}`} className="inp num w-24" data-edr-caf-c={r.cle} /></td><td /></tr>)}
    </tbody></table></div> : null}
    {e.alertes.length || e.lignes.some((l) => l.alertes.length) ? <Notice tone="warn" title="Points à vérifier"><ul className="list-disc pl-5" data-edr-alertes="">{e.alertes.map((x, i) => <li key={`g${i}`} data-edr-alerte={x.k}>{x.msg}</li>)}{e.lignes.flatMap((l) => l.alertes.map((x, i) => <li key={`${l.cle}${i}`} data-edr-alerte={x.k}><span>{C(l.cadre)}</span>{' : '}<span>{x.msg}</span></li>))}</ul></Notice> : null}
    <div className="overflow-x-auto"><EdrRapport e={e} titre={`Déclaration de récolte Champagne — vendange ${a}`} /></div>
  </Sec>);
}
// fiche de la parcelle : mode de faire-valoir, bailleur, partage, âge de la vigne
function EdrParcelleChamps({ f, set }) {
  const fv = f.faireValoir || 'propriete'; const autre = !['propriete', 'fermage'].includes(fv);
  return (<div className="grid2" data-edr-parcelle="">
    <Field label="Mode de faire-valoir" champ="faireValoir"><SI plain value={fv} onChange={(v) => set('faireValoir', v)} options={EDR_FV.map((x) => ({ value: x.id, label: x.label }))} aria-label="Mode de faire-valoir" data-edr-fv="" /></Field>
    <Field label="Âge de la vigne" champ="feuille"><SI plain value={f.feuille || ''} onChange={(v) => set('feuille', v)} options={EDR_FEUILLES.map((x) => ({ value: x.id, label: x.label }))} aria-label="Âge de la vigne" data-edr-feuille="" /></Field>
    {autre ? <Field label={fv === 'bailleur' ? 'Métayer' : 'Bailleur'} champ="bailleur"><TI value={f.bailleur || ''} onChange={(v) => set('bailleur', v)} aria-label={fv === 'bailleur' ? 'Nom du métayer' : 'Nom du bailleur'} translate="no" data-edr-bailleur="" /></Field> : null}
    {autre ? <Field label="Partage" champ="partage" help="Part revenant au métayer (ex. 0,75)."><NI value={f.partage == null ? '' : String(f.partage).replace('.', ',')} onChange={(v) => set('partage', v)} aria-label="Partage" data-edr-partage="" /></Field> : null}
  </div>);
}
