/* Œnotrack 0.185.0-alpha.1 — contrats d'achat, suite : livraison rattachée à la main, prix par cru et par cépage, montant attendu, export en
   tableur, réserve de propriété dans le relevé du vendeur (moteur : 16ygc-contrats-restes.js, 16ygb-reserve-propriete.js). */
const caRecepNom = (r) => (r.kind === 'pesee' ? `Pesée n° ${r.num || '?'}` : r.kind === 'mout' ? 'Entrée de moûts' : 'Réception de vin');
const caRecepQte = (r) => (r.kind === 'pesee' ? `${fmt(r.kg, 0)} kg` : fmtL(r.volL));
const caRecepVin = (db, r) => [r.cepageIds.map((x) => lbl(db, 'cepages', x)).join(', '), r.cruIds.map((x) => cruName(db, x)).join(', ')].filter(Boolean).join(' · ');

// choix du contrat d'une livraison
function CaRattacherSheet({ cle, onClose }) {
  const { db, uid } = useApp(); const act = useActFiche(); const r = useMemo(() => caLivraisonDe(db, cle), [db, cle]); const m = useMemo(() => caRattachesIndex(db)[cle] || null, [db, cle]);
  const [v, setV] = useState(m ? (m.aucun ? CA_AUCUN : m.contratId) : ''); if (!r) return null;
  const L = caRattachables(db, r); const c = v && v !== CA_AUCUN ? L.find((x) => x.id === v) : null; const ec = c && caCorrespond(c, r) == null ? caHorsEcarts(db, [c], r) : [];
  const save = () => { const x = act((d) => caRattacher(d, cle, v, uid), v ? 'Livraison rattachée.' : 'Rattachement calculé rétabli.'); if (x && x.ok) onClose(); };
  return (<FormSheet title="Contrat de cette livraison" sub="Votre choix passe avant le rattachement calculé. La livraison elle-même n’est pas modifiée." onClose={onClose} onSave={save}>
    <div className="space-y-3" data-ca-rattacher={cle}>
      <p className="text-sm"><b translate="no">{apporteurName(db, r.partenaireId)}</b> · <span>{caRecepNom(r)}</span> · <span className="num">{fmtDate(r.date)}</span> · <span className="num">{caRecepQte(r)}</span> · <span translate="no">{caRecepVin(db, r)}</span></p>
      <Field label="Contrat" champ="contratId"><SI plain value={v} onChange={setV} options={[{ value: '', label: 'Calculé d’après les critères des contrats' }, ...L.map((x) => ({ value: x.id, label: `${x.numero} · ${caObjetTexte(db, x)}`, donnee: true })), { value: CA_AUCUN, label: 'Aucun contrat (achat à part)' }]} aria-label="Contrat de la livraison" data-ca-rattacher-choix="" /></Field>
      {ec.length ? <div data-ca-rattacher-ecarts=""><Notice tone="info"><span>Hors des critères de ce contrat :</span> <CaHorsMotif r={{ ecarts: ec }} /></Notice></div> : null}
    </div>
  </FormSheet>);
}
// livraisons laissées à dessein hors de tout contrat
function CaLaissesSec({ L, lect, onChanger }) {
  const { db } = useApp(); if (!L.length) return null;
  return (<details className="mt-2" data-ca-laisses={L.length}><summary className="cursor-pointer text-sm">{`Livraisons laissées hors contrat à votre demande (${L.length})`}</summary>
    <Tbl perso={false} rows={L.map((r) => ({ ...r, id: caLivraisonCle(r) }))} cols={[{ h: 'Date', r: (r) => fmtDate(r.date) }, { h: 'Vendeur', r: (r) => <span translate="no">{apporteurName(db, r.partenaireId)}</span> }, { h: 'Quantité', cls: 'r', r: (r) => <span className="num">{caRecepQte(r)}</span> },
      { h: '', r: (r) => (lect ? null : <Btn size="sm" onClick={() => onChanger(caLivraisonCle(r))}>Rattacher…</Btn>) }]} /></details>);
}

// prix par cru et par cépage (formulaire du contrat)
function CaPrixLignesChamps({ f, set }) {
  const { db } = useApp(); const L = f.prixLignes || []; const maj = (i, p) => set('prixLignes', L.map((x, j) => (j === i ? { ...x, ...p } : x))); const u = (f.prix || {}).unite;
  return (<div className="mt-2 space-y-2" data-ca-prix-lignes={L.length} data-champ="prixLignes">
    <div className="lbl">Prix par cru et par cépage (facultatif)</div>
    {L.map((x, i) => <div key={x.cle || i} className="grid gap-2 rounded-md border border-line p-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }} data-ca-prix-ligne={i}>
      <Field label="Cru" champ={`prixLignes.${i}.cruId`}><CruSelect value={x.cruId} onChange={(v) => maj(i, { cruId: v })} allowAdd={false} placeholder="Tous les crus" /></Field>
      <Field label="Cépage"><SI plain value={x.cepageId} onChange={(v) => maj(i, { cepageId: v })} options={[{ value: '', label: 'Tous les cépages' }, ...(db.lists.cepages || []).filter((c) => !c.masque || c.id === x.cepageId).map((c) => ({ value: c.id, label: c.label, donnee: true }))]} aria-label={`Cépage du prix ${i + 1}`} data-ca-prix-ligne-cepage={i} /></Field>
      <Field label={u ? `Prix (€ par ${u})` : 'Prix (€)'} champ={`prixLignes.${i}.valeur`}><NI value={x.valeur} onChange={(v) => maj(i, { valeur: v })} aria-label={`Prix de la ligne ${i + 1}`} data-ca-prix-ligne-valeur={i} /></Field>
      <div className="self-end"><Btn size="sm" kind="ghost" onClick={() => set('prixLignes', L.filter((_, j) => j !== i))} aria-label={`Retirer le prix ${i + 1}`} data-ca-prix-ligne-retirer={i}>✕</Btn></div>
    </div>)}
    <Btn size="sm" onClick={() => set('prixLignes', [...L, { cle: `n${Date.now()}${L.length}`, cruId: '', cepageId: '', valeur: '' }])} data-ca-prix-ligne-ajouter="">＋ Prix d’un cru ou d’un cépage</Btn>
    <span className="help block">Le prix le plus précis s’applique : cru et cépage, puis cru, puis cépage, puis le prix ci-dessus.</span>
  </div>);
}
const caPrixLignesForm = (c) => (c && Array.isArray(c.prixLignes) ? c.prixLignes : []).map((x) => ({ ...x, cle: x.id, valeur: x.valeur == null ? '' : String(x.valeur).replace('.', ',') }));

// montant attendu d'une campagne, prix par prix (fiche d'un contrat)
function CaMontantBloc({ l }) {
  const { db } = useApp(); const d = useMemo(() => caMontantDetail(l.contrat, l), [l]); if (!d || (!d.groupes.length && !d.sansPrix.length)) return null;
  return (<div data-ca-montant={d.montant == null ? '' : d.montant}><div className="lbl">Montant attendu</div>
    <ul className="text-sm">{d.groupes.map((g, i) => <li key={i} className="flex flex-wrap justify-between gap-2" data-ca-montant-ligne={g.regle}><span><span>{CA_PRIX_REGLES[g.regle]}</span> · <span className="num">{`${caQteTexte(g.qte, d.unite)} × ${fmt(g.prix, 2)} €`}</span></span><span className="num">{`${fmt(g.montant, 2)} €`}</span></li>)}
      {d.montant != null ? <li className="flex justify-between gap-2 border-t border-line"><b>Total</b><b className="num">{`${fmt(d.montant, 2)} €`}</b></li> : null}</ul>
    {d.sansPrix.length ? <div data-ca-sans-prix={d.sansPrix.length}><Notice tone="warn"><span>{`${d.sansPrix.length} livraison(s) sans prix : le montant ne peut pas être calculé.`}</span> <span translate="no">{uniq(d.sansPrix.map((r) => caRecepVin(db, r))).join(' ; ')}</span></Notice></div> : null}
  </div>);
}

/* ---------- export en tableur ---------- */
async function caExportExcel(db, annee, o, toast) {
  try { await loadXlsx(); } catch (e) { /* message ci-dessous */ }
  if (!window.XLSX) { toast('Export Excel indisponible (bibliothèque non chargée, hors ligne ?).', 'bad'); return false; }
  const wb = window.XLSX.utils.book_new();
  caExportFeuilles(db, annee, o).forEach((x) => { const ws = window.XLSX.utils.aoa_to_sheet(x.lignes); const n = Math.max(1, ...x.lignes.map((l) => l.length)); ws['!cols'] = Array.from({ length: n }, (_, i) => ({ wch: clamp(Math.max(...x.lignes.slice(0, 80).map((l) => (l.length > 2 ? String(l[i] ?? '').length : 0))) + 2, 10, 40) })); window.XLSX.utils.book_append_sheet(wb, ws, x.nom); });
  const buf = window.XLSX.write(wb, { bookType: 'xlsx', type: 'array' }); const nom = `contrats-achat-${annee}-preparatoire.xlsx`;
  const r = await saveFile(nom, buf, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); if (r.ok) toast(`Export Excel : ${nom}`); else if (r.declined) toast('Export annulé.'); else toast(failMsg(r), 'bad'); return !!r.ok;
}
function CaExportSheet({ annee, onClose }) {
  const { db, toast } = useApp(); const [prix, setPrix] = useState(true); const F = useMemo(() => caExportFeuilles(db, annee, { prix }), [db, annee, prix]); const vend = uniq(caRattachement(db, annee).contrats.map((c) => c.partenaireId)).map((id) => (db.apporteurs || []).find((a) => a && a.id === id)).filter((a) => a && !a.siret);
  const exporter = async () => { if (await caExportExcel(db, annee, { prix }, toast)) onClose(); };
  return (<Sheet title={`Exporter les contrats — vendanges ${annee}`} onClose={onClose} footer={<><Btn onClick={onClose}>Fermer</Btn><Btn kind="primary" onClick={exporter} data-ca-export-ok="">⬇ Exporter (Excel)</Btn></>}>
    <div className="space-y-3" data-ca-export={F.length}>
      <Notice tone="info">{CA_EXPORT_MENTION}</Notice>
      {financesAffichees() ? <span data-ca-export-prix=""><Check checked={prix} onChange={setPrix} label="Avec les prix, les échéances et les montants" /></span> : null}
      <ul className="text-sm">{F.map((x) => <li key={x.nom}><span>{x.nom}</span></li>)}</ul>
      {vend.length ? <p className="help" data-ca-export-siret={vend.length}><span>{`${vend.length} vendeur(s) sans SIRET : complétez leur fiche (Paramètres › Partenaires).`}</span></p> : null}
    </div>
  </Sheet>);
}

// relevé d'apports : ce qui reste sous réserve de propriété chez l'acheteur
function CaReleveReserve({ pid, annee }) {
  const { db, R } = useApp(); const L = useMemo(() => rpDuVendeur(db, R, pid, annee), [db, R, pid, annee]); if (!L.length) return null;
  // 0.194.0-alpha.1 : prix et paiements masqués
  if (!financesAffichees()) return (<div data-ca-releve-reserve={L.length}><h2>Réserve de propriété</h2>
    <RTable head={['Contrat', 'Livré', 'Réserve de propriété', 'Encore en cave']} rows={L.map((x) => [x.contrat.numero, rpRecu(x), rpEtatTexte(x), x.active ? fmtL(x.enCaveL) : '—'])} />
    <p className="muted">{rpMention()}</p></div>);
  return (<div data-ca-releve-reserve={L.length}><h2>Réserve de propriété</h2>
    <RTable head={['Contrat', 'Livré', 'Paiement', 'Encore en cave', 'Part non payée']} rows={L.map((x) => [x.contrat.numero, rpRecu(x), x.active ? (x.paye.sans ? 'Aucun paiement noté' : `Payé à ${rpPct(x.paye.part)}`) : x.paye.le ? `Réserve levée le ${fmtDate(x.paye.le)}` : 'Réserve levée', x.active ? fmtL(x.enCaveL) : '—', x.active ? fmtL(x.duL) : '—'])} />
    <p className="muted">{rpMention()}</p></div>);
}
