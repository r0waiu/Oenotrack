/* ============ REGISTRES À PRÉSENTER — ÉCRANS (0.189.0-alpha.1) ============
   Comptes par produit et par site avec leur solde (`RegistreCompte`), ouverture d'une ligne (l'opération, ses documents, ce qui manque et
   où le saisir : `RegLigneSheet`), bandeau « expérimental », comparaison avec le bilan matière et la DRM, champs facultatifs des
   opérations (`RegExChampsOp`). Moteur : 25f-registres-exiges.js. Rien n'est écrit dans la base par ces écrans. */


// ouvre une ligne d'un registre : rang → fiche ; null quand le registre n'a aucun lien
const RegLigneCtx = createContext(null);
function useRegLigne(reg) { const ouvrir = useContext(RegLigneCtx); return ouvrir && reg && Array.isArray(reg.liens) && reg.liens.some(Boolean) ? (i) => { if (reg.liens[i] || ((reg.manques || [])[i] || []).length) ouvrir({ lien: reg.liens[i], manques: (reg.manques || [])[i] || [] }); } : null; }

function RegLigneSheet({ lien, manques, onClose }) {
  const { db, R, openOp, openSheet, setTab, openTitre, camp } = useApp(); const [sous, setSous] = useState(null); const l = lien || {};
  const op = l.kind === 'op' ? (db.ops || []).find((o) => o && o.id === l.id) : null; const hab = l.kind === 'hab' ? habDe(db, l.id) : null; const arr = l.kind === 'arrivage' ? (db.arrivages || []).find((a) => a && a.id === l.id) : null;
  const titre = op ? tmDeOp(db, op.id) : hab ? tmDeHab(db, hab.id) : null; const ch = op && op.chantierId ? (estMise(op) ? chantierMise(db, op.chantierId) : chantierTirage(db, op.chantierId)) : null; const four = arr ? arr.fournisseurId : ch ? ch.prestataireId : '';
  // une mise en flacons s'ouvre dans son propre formulaire (63h), pas dans celui d'un tirage
  const ouvrirOp = () => { if (estMise(op)) { setSous('mise'); return; } onClose(); openOp(op.type, null, op.id); };
  const OU = { op: op ? ['Ouvrir l’opération', ouvrirOp] : null, hab: hab ? ['Ouvrir la mise en carton', () => setSous('hab')] : null, arrivage: arr ? ['Ouvrir l’arrivage', () => setSous('arrivage')] : null, fournisseur: four ? ['Ouvrir la fiche du fournisseur', () => setSous('fournisseur')] : null, conditionneur: four ? ['Ouvrir la fiche du fournisseur', () => setSous('fournisseur')] : null,
    analyses: ['Aller aux analyses', () => { onClose(); setTab('analyses'); }], vignoble: ['Aller aux parcelles du Vignoble', () => { onClose(); setTab('params', 'profil', 'parcelles'); }] };
  const G = {}; (manques || []).forEach((m) => { const k = regExManqueOu(m, lien); (G[k] = G[k] || []).push(m); }); const lots = op ? opLots(op, R) : [];
  const cible = op ? { type: 'op', id: op.id } : arr ? { type: 'arrivage', id: arr.id } : null;
  return (<><Sheet title={op ? regOpNom(op) : hab ? 'Expédition de flacons' : arr ? 'Arrivage' : 'Ligne du registre'} sub={op ? `${fmtDate(op.date)}${opHeureTexte(op) ? ` à ${opHeureTexte(op)}` : ''}` : hab ? fmtDate(hab.date) : arr ? fmtDate(arr.date) : ''} onClose={onClose} footer={<><Btn onClick={onClose}>Fermer</Btn>{op ? <Btn kind="primary" onClick={ouvrirOp} data-reg-ouvrir-op="">Ouvrir l’opération</Btn> : hab ? <Btn kind="primary" onClick={() => setSous('hab')} data-reg-ouvrir-hab="">Ouvrir la mise en carton</Btn> : arr ? <Btn kind="primary" onClick={() => setSous('arrivage')} data-reg-ouvrir-arrivage="">Ouvrir l’arrivage</Btn> : null}</>}>
    <div className="space-y-4" data-reg-ligne={l.kind || ''}>
      {Object.keys(G).length ? <div data-reg-a-completer={(manques || []).length}><Notice tone="warn" title="À compléter">{Object.keys(G).map((k) => <div key={k} className="mt-1 flex flex-wrap items-center gap-2"><span className="flex flex-wrap gap-1">{G[k].map((m) => <Chip key={m} tone="warn">{m}</Chip>)}</span>{OU[k] && !(k === 'op' && op) ? <Btn size="sm" onClick={OU[k][1]} data-reg-completer={k}>{OU[k][0]}</Btn> : null}</div>)}</Notice></div> : null}
      {op ? <div className="text-sm"><p translate="no">{opSummaryEcran(db, R, op)}</p>{op.notes ? <p className="mt-1 text-ink2" translate="no">{op.notes}</p> : null}<div className="mt-2 flex flex-wrap gap-2">{typeof EcrChip === 'function' ? <EcrChip kind="op" id={op.id} /> : null}{lots.map((id) => <Btn key={id} size="sm" onClick={() => { onClose(); openSheet({ k: 'lot', id }); }}><span>Lot</span> <span translate="no">{lotCode(db, R, id)}</span></Btn>)}</div></div> : null}
      {hab ? <dl className="kv text-sm"><dt>Code</dt><dd translate="no">{hab.code}</dd><dt>Flacons</dt><dd className="num">{fmt(hab.nb)}</dd>{habExpeditions(hab).map((e) => <Fragment key={e.id}><dt>{fmtDate(e.date)}</dt><dd translate="no">{[`${fmt(e.nb)} flacon(s)`, e.destinataire, e.ref].filter(Boolean).join(' · ')}</dd></Fragment>)}</dl> : null}
      {arr ? <dl className="kv text-sm"><dt>Produit</dt><dd translate="no">{prodOf(db, arr.produitId).nom}</dd><dt>N° de lot fournisseur</dt><dd translate="no">{arr.numLot}</dd><dt>Fournisseur</dt><dd translate="no">{((db.fournisseurs || []).find((f) => f.id === arr.fournisseurId) || {}).nom || '—'}</dd><dt>N° du bon de livraison</dt><dd translate="no">{arrivageBon(arr) || '—'}</dd></dl> : null}
      {titre ? <div><Btn size="sm" onClick={() => { onClose(); openTitre({ id: titre.id }); }} data-reg-titre={titre.id}><span>Titre de mouvement</span> <span translate="no">{titre.numero}</span></Btn></div> : null}
      {cible ? <Group label="Documents"><DocsPanel cible={cible} kind={cible.type} locked={isLocked(db, (op || arr).date) || camp.figee} /></Group> : null}
    </div>
  </Sheet>
  {sous === 'mise' && op ? <MiseForm id={op.id} onClose={() => setSous(null)} /> : null}{sous === 'arrivage' && arr ? <ArrivageForm id={arr.id} onClose={() => setSous(null)} /> : null}{sous === 'fournisseur' && four ? <FournisseurForm id={four} onClose={() => setSous(null)} /> : null}{sous === 'hab' && hab ? <HabillageForm type={hab.type} editId={hab.id} onClose={() => setSous(null)} /> : null}</>);
}

// lignes incomplètes d'un registre, réunies par ce qui manque ; un clic montre la première
function RegACompleter({ reg, ouvrir }) {
  const M = regExManques(reg); const [voir, setVoir] = useState(''); if (!M.length) return null; const L = voir ? (reg.manques || []).map((x, i) => (x.includes(voir) ? i : -1)).filter((i) => i >= 0) : [];
  return (<div className="mb-3" data-reg-manques={reg.aCompleter}><Notice tone="info" title={`${fmt(reg.aCompleter)} ligne(s) à compléter`}><div className="flex flex-wrap gap-2">{M.map((m) => <button key={m.manque} type="button" className={cx('btn btn-sm', voir === m.manque && 'btn-primary')} aria-pressed={voir === m.manque} onClick={() => setVoir(voir === m.manque ? '' : m.manque)} data-reg-manque={m.manque}><span>{m.manque}</span> <span className="num">{fmt(m.n)}</span></button>)}</div>
    {L.length ? <ul className="mt-2 space-y-1 text-sm">{L.slice(0, 12).map((i) => <li key={i}><button type="button" className="btn btn-sm" onClick={() => ouvrir({ lien: reg.liens[i], manques: reg.manques[i] })} data-reg-manque-ligne={i}><span translate="no">{reg.rows[i].filter((v) => v !== '' && typeof v !== 'number').slice(0, 4).map((v) => regCellule(v, '')).join(' · ')}</span></button></li>)}{L.length > 12 ? <li className="text-ink2">{`et ${fmt(L.length - 12)} autre(s)`}</li> : null}</ul> : null}</Notice></div>);
}

// comparaison des comptes avec le bilan matière et la DRM
function RegCoherence({ asOf }) {
  const { db: dbT, R: RT } = useApp(); const c = useMemo(() => { const s = situation(dbT, RT, asOf || todayISO()); return regExCoherence(s.db, s.R, asOf || ''); }, [dbT, RT, asOf]);
  const mois = c.moisDrm ? `${c.moisDrm.slice(5)}/${c.moisDrm.slice(0, 4)}` : '';
  if (!c.ecarts.length) return <div className="mb-3" data-reg-coherence="ok"><p className="help">✓ <span>{`Comptes égaux au bilan matière au ${fmtDate(c.date)}.`}</span>{mois && c.totalDrm !== null ? <> <span>{`Stock égal à celui de la DRM de ${mois}, expéditions en cartons et sorties saisies dans la DRM mises à part.`}</span></> : null}</p></div>;
  return (<div className="mb-3" data-reg-coherence="ecart"><Notice tone="warn" title="Comptes à vérifier"><ul className="list-disc pl-5">
    {c.ecarts.includes('bilan') ? <li>{`Vin en cuve : ${fmtL(c.vracComptes)} dans les comptes, ${fmtL(c.vracBilan)} dans le bilan matière.`}</li> : null}
    {c.ecarts.includes('lattes') ? <li>{`Flacons sur lattes : ${fmt(c.lattesComptes)} dans les comptes, ${fmt(c.lattesBilan)} dans le bilan matière.`}</li> : null}
    {c.ecarts.includes('drm') ? <li>{`Tous les stocks : ${fmtL(c.totalComptes)} dans les comptes, ${fmtL(c.totalDrm)} dans la DRM de ${mois}.`}</li> : null}</ul></Notice></div>);
}

/* ---------- comptes avec leur solde ---------- */
const rxQte = (v, unite) => (v === null || v === undefined || v === '' ? '' : unite === 'L' ? fmtL(v) : `${fmt(v, Number.isInteger(v) ? 0 : 2)} ${unite}`);
function RegistreCompte({ reg, periode }) {
  const { db } = useApp(); const ouvrir = useContext(RegLigneCtx) || (() => {}); const det = !!reg.detentions; const K = det ? reg.detentions : reg.comptes || [];
  const sites = uniq(K.map((c) => (det ? '' : c.siteId)).filter(Boolean)); const natures = det ? [] : RX_NATURES.filter((n) => K.some((c) => c.compte.nature === n.id)); const [site, setSite] = useState(''); const [nature, setNature] = useState('');
  const V = K.filter((c) => det || ((!site || c.siteId === site) && (!nature || c.compte.nature === nature))); const P = periode || {};
  if (!K.length) return <Empty>Aucune ligne pour cette période.</Empty>;
  return (<div data-registre-compte={reg.id}>
    {det ? null : <div className="mb-3 flex flex-wrap items-end gap-3">{sites.length > 1 ? <Field label="Site" className="min-w-44"><span data-compte-site=""><SI value={site} onChange={setSite} options={[{ value: '', label: 'Tous les sites' }, ...sites.map((s) => ({ value: s, label: rxSiteNom(db, s), donnee: true }))]} aria-label="Site" /></span></Field> : null}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Nature du produit">{[{ id: '', label: 'Tout' }, ...natures].map((n) => <button key={n.id} type="button" className={cx('btn btn-sm', nature === n.id && 'btn-primary')} aria-pressed={nature === n.id} onClick={() => setNature(n.id)} data-compte-nature={n.id || 'tout'}>{n.label}</button>)}</div></div>}
    <div className="space-y-3">{V.map((c) => (det ? <RegDetention key={c.produit.id} c={c} ouvrir={ouvrir} P={P} /> : <RegCompteCarte key={c.cle} c={c} ouvrir={ouvrir} P={P} />))}</div>
  </div>);
}
function RegCompteTete({ titre, sous, ouv, clo, n, manques, plus }) {
  return (<summary className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 p-3"><span className="min-w-0 flex-1 basis-56"><b translate="no">{titre}</b>{sous ? <span className="block text-sm text-ink2" translate="no">{sous}</span> : null}</span>
    <span className="text-sm"><span className="text-ink2">Ouverture</span> <span className="num">{ouv}</span></span><span className="text-sm"><span className="text-ink2">Clôture</span> <b className="num" data-compte-cloture="">{clo}</b></span>{plus || null}<Chip>{`${fmt(n)} ligne(s)`}</Chip>{manques ? <Chip tone="warn">{`${fmt(manques)} à compléter`}</Chip> : null}</summary>);
}
const RegCompteNom = ({ db, c }) => { const p = c.compte; const app = rxAppNom(db, p.app); return <><span translate="yes">{rxNature(p.nature)}</span>{p.couleur ? <> · <span translate="yes">{couleurLabel(db, p.couleur)}</span></> : null} · {app && p.app !== RX_SANS_IG ? app : <span translate="yes">{app || 'appellation à compléter'}</span>}</>; };
function RegCompteCarte({ c, ouvrir, P }) {
  const { db } = useApp(); const [ouvert, setOuvert] = useState(false); const q = (v) => <span className="whitespace-nowrap">{rxQte(v, c.unite)}</span>; const fl = c.flacons;
  const cols = [{ h: 'Date', r: (l) => <span className="reg-d">{fmtDate(l.date)}</span> }, { h: 'N°', r: (l) => (l.n ? <span className="num">{l.n}</span> : '') }, { h: 'Nature', r: (l) => <><span>{l.nature}</span>{l.detail ? <span className="block text-xs text-ink2">{l.detail}</span> : null}</> }, { h: 'Lot', r: (l) => <><b translate="no">{l.lot}</b>{l.designation ? <span className="block text-xs text-ink2" translate="no">{l.designation}</span> : null}</> },
    { h: 'Entrée', cls: 'r', r: (l) => (l.vol > 0 ? <span className="num">{q(l.vol)}{fl && l.nb ? <span className="block text-xs text-ink2">{`${fmt(l.nb)} fl.`}</span> : null}</span> : '') }, { h: 'Sortie', cls: 'r', r: (l) => (l.vol < 0 ? <span className="num">{q(-l.vol)}{fl && l.nb ? <span className="block text-xs text-ink2">{`${fmt(-l.nb)} fl.`}</span> : null}</span> : '') }, { h: 'Solde', cls: 'r', r: (l) => <b className="num">{q(l.solde)}{fl ? <span className="block text-xs text-ink2">{`${fmt(l.soldeNb)} fl.`}</span> : null}</b> },
    { h: 'Provenance ou destinataire, document', r: (l) => <><span translate="no">{[l.tiers, l.doc].filter(Boolean).join(' · ')}</span>{l.manques.length ? <span className="mt-1 flex flex-wrap gap-1">{l.manques.map((m) => <Chip key={m} tone="warn">{m}</Chip>)}</span> : null}</> }, { h: 'Cuve', r: (l) => <span translate="no">{l.cuve}</span> }].filter((x) => x.h !== 'N°' || c.lignes.some((l) => l.n)).filter((x) => x.h !== 'Cuve' || c.lignes.some((l) => l.cuve));
  const rows = c.lignes.map((l, i) => ({ ...l, id: `l${i}` })); const nb = (o) => (fl ? <span className="text-ink2">{` · ${fmt(Math.round(o.nb))} fl.`}</span> : null);
  return (<details className="card" open={ouvert} onToggle={(e) => setOuvert(e.currentTarget.open)} data-compte={c.compte.cle} data-compte-site-id={c.siteId}><RegCompteTete titre={<RegCompteNom db={db} c={c} />} sous={c.site || <span translate="yes">{c.compte.nature === 'raisin' ? 'Tous les sites' : 'Site non précisé'}</span>} ouv={<>{q(c.ouv.vol)}{nb(c.ouv)}</>} clo={<>{q(c.clo.vol)}{nb(c.clo)}</>} n={c.lignes.length} manques={c.manques + (c.sansApp ? 1 : 0) + (c.oublies || []).length} />
    {ouvert ? <div className="p-3 pt-0">{(c.oublies || []).length ? <div className="mb-2" data-compte-oublies={c.oublies.length}><Notice tone="warn" title="Raisins reçus et jamais pressés"><span>Ils restent dans ce stock : enregistrez le marc, corrigez la pesée ou notez son refus.</span><ul className="mt-1 space-y-1">{c.oublies.map((x) => <li key={x.op.id}><button type="button" className="linkish text-left" onClick={() => ouvrir({ lien: { kind: 'op', id: x.op.id }, manques: ['raisins jamais pressés'] })}><span className="num">{`${fmtDate(x.op.date)} · ${fmt(x.reste)} kg`}</span></button></li>)}</ul></Notice></div> : null}{c.sansApp ? <div className="mb-2"><Notice tone="info"><span>L’appellation de ces lots n’est pas connue : elle vient des parcelles ou des crus de la vendange.</span></Notice></div> : null}
      <p className="mb-2 text-sm text-ink2"><span>{P.du ? `Stock d’ouverture au ${fmtDate(P.du)} :` : 'Stock d’ouverture :'}</span> <b className="num">{q(c.ouv.vol)}</b> · <span>Entrées</span> <span className="num">{q(c.entree)}</span> · <span>Sorties</span> <span className="num">{q(c.sortie)}</span> · <span>Stock de clôture</span> <b className="num">{q(c.clo.vol)}</b></p>
      {rows.length ? <Tbl perso={false} rows={rows} cols={cols} page={50} onRow={(l) => ouvrir({ lien: l.lien, manques: l.manques })} /> : <Empty>Aucun mouvement pendant cette période.</Empty>}</div> : null}</details>);
}
function RegDetention({ c, ouvrir }) {
  const [ouvert, setOuvert] = useState(false); const q = (v) => <span className="whitespace-nowrap">{rxQte(v, c.unite)}</span>; const rows = c.lignes.map((l, i) => ({ ...l, id: `l${i}` })); const cl = (RX_DETENTION.find((y) => y[0] === c.classe) || [])[1];
  const cols = [{ h: 'Date', r: (l) => <span className="reg-d">{fmtDate(l.m.date)}</span> }, { h: 'Nature ou usage', r: (l) => l.usage }, { h: 'Entrée', cls: 'r', r: (l) => (l.entree === null ? '' : <span className="num">{q(l.entree)}</span>) }, { h: 'Sortie', cls: 'r', r: (l) => (l.sortie === null ? '' : <span className="num">{q(l.sortie)}</span>) }, { h: 'Solde', cls: 'r', r: (l) => <b className="num">{q(l.solde)}</b> }, { h: 'N° de lot', r: (l) => <span translate="no">{l.m.numLot}</span> },
    { h: 'Fournisseur ou destinataire, document', r: (l) => <><span translate="no">{[l.tiers, l.adresse, l.doc].filter(Boolean).join(' · ')}</span>{l.manques.length ? <span className="mt-1 flex flex-wrap gap-1">{l.manques.map((m) => <Chip key={m} tone="warn">{m}</Chip>)}</span> : null}</> }];
  return (<details className="card" open={ouvert} onToggle={(e) => setOuvert(e.currentTarget.open)} data-detention={c.produit.id}><RegCompteTete titre={c.produit.nom} sous={cl} ouv={q(c.ouv)} clo={q(c.clo)} n={c.lignes.length} manques={c.lignes.filter((l) => l.manques.length).length} />{ouvert ? <div className="p-3 pt-0"><Tbl perso={false} rows={rows} cols={cols} page={50} onRow={(l) => ouvrir({ lien: l.lien, manques: l.manques })} /></div> : null}</details>);
}

// un registre à l'écran : bandeau, comparaison, lignes à compléter, puis les comptes ou le tableau (enfant) ; un clic ouvre une ligne
function RegistreExigeVue({ reg, periode, asOf, children }) {
  const [ligne, setLigne] = useState(null);
  return (<RegLigneCtx.Provider value={setLigne}><div data-registre-exige={reg.id}>
    {reg.aide ? <p className="help mb-3">{reg.aide}</p> : null}
    {reg.comptes ? <RegCoherence asOf={asOf} /> : null}
    <RegACompleter reg={reg} ouvrir={setLigne} />
    {reg.vue === 'RegistreCompte' ? <RegistreCompte reg={reg} periode={periode} /> : children}
    {ligne ? <RegLigneSheet {...ligne} onClose={() => setLigne(null)} /> : null}
  </div></RegLigneCtx.Provider>);
}

/* ---------- champs facultatifs d'une opération ---------- */
function RegExChampsOp({ type, sousType, f, upd }) {
  if (type === 'intrant' && (/^(enrichissement|acidification|desacidification)$/.test(sousType || '') || (f.enrichissement && typeof f.enrichissement === 'object'))) return <Field label="Référence de la déclaration (facultatif)" champ="refDeclaration" help="Reprise dans les registres d’enrichissement et d’acidité."><TI value={f.refDeclaration || ''} onChange={(v) => upd({ refDeclaration: v })} maxLength={RX_REF_MAX} aria-label="Référence de la déclaration" /></Field>;
  if (type === 'tirage') return <Field label="Échantillon conservé (facultatif)" champ="echantillonConserve" help="Repris dans le registre du conditionnement."><TI value={f.echantillonConserve || ''} onChange={(v) => upd({ echantillonConserve: v })} maxLength={RX_TEXTE_MAX} placeholder="ex. 2 flacons, cave K" aria-label="Échantillon conservé" /></Field>;
  return null;
}
