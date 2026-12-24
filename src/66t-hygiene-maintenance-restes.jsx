/* ============ PRODUITS, LIEUX ET MAINTENANCE : LES RESTES (0.182.0-alpha.1) — moteur : 16qg-hygiene-lieux-restes.js, 16qh-regles-maintenance.js ============ */
// vin versé dans une cuve nettoyée avec un produit non autorisé pour sa revendication : alerte simple, jamais un refus ; rien n'est noté
function HygCuveAlerte({ Rd, type, f }) {
  const { db } = useApp(); const cle = JSON.stringify([type, f.date, f.portionId, f.destId, f.contenantId, f.envoiDestId, f.qualifId, ['sources', 'charges', 'entrees', 'mouvs', 'autres', 'fractions', 'lots', 'repartition', 'pertes'].map((k) => f[k])]);
  const L = useMemo(() => hygCuveNettoyeeAlertes(db, Rd, type, f), [db, Rd, cle]); if (!L.length) return null;
  return (<div data-hyg-cuve-alerte={L.length}><Notice tone="warn" title="Cuve nettoyée avec un produit non autorisé pour ce vin">
    {L.map((a, i) => <div key={i} data-hyg-cuve-alerte-ligne={a.cid}><span>{hygCuveNettoyeeTexte(db, a)}</span>{a.repris ? <span className="text-xs">{` — nettoyée de nouveau le ${fmtDate(a.repris)}`}</span> : null}</div>)}
    <div className="help">Vérifiez avec votre organisme certificateur, ou choisissez une autre cuve. Enregistrement possible.</div></Notice></div>);
}
// certificat NSF d'un produit d'hygiène (formulaire), replié tant que rien n'est renseigné
function HygNsfChamps({ f, set }) {
  const C = nsfCodesLibres(f.nsfCodes || []); const [txt, setTxt] = useState(C.join(', ')); const ouvert = !!(C.length || f.nsfNumero || f.nsfLe);
  return (<details className="rounded-md border border-line p-3" open={ouvert} data-hyg-nsf-champs=""><summary className="cursor-pointer text-sm">Certificat NSF</summary>
    <div className="mt-2"><G n={3}><Field label="Catégorie NSF" champ="nsfCodes" help="Telle qu’écrite sur le certificat ; plusieurs : séparez-les par une virgule."><TI value={txt} onChange={(v) => { setTxt(v); set('nsfCodes', nsfCodesLibres(v)); }} placeholder="ex. A1, D2" aria-label="Catégorie NSF" /></Field>
      <Field label="N° d’enregistrement NSF" champ="nsfNumero"><TI value={f.nsfNumero || ''} onChange={(v) => set('nsfNumero', v)} placeholder="ex. 123456" aria-label="N° d’enregistrement NSF" /></Field><Field label="Date du certificat NSF" champ="nsfLe"><DI value={f.nsfLe || ''} onChange={(v) => set('nsfLe', v)} aria-label="Date du certificat NSF" /></Field></G></div></details>);
}

/* ---------- maintenance ---------- */
function MaintEstime({ p }) {
  const { db } = useApp(); const x = maintEcheanceEstimee(db, p); if (!x) return null;
  return <span className="text-ink2" title="D’après le rythme de l’année écoulée." data-maint-estime={x.date}>{`vers le ${fmtDate(x.date)}`}</span>;
}
// règle suivie par une ligne du plan : échéances reprises de la règle, ou propres à la ligne
function MaintRegleChoix({ f, setF }) {
  const { db } = useApp(); const L = reglesMaintenance(db); const [ed, setEd] = useState(null); const r = f.regleId ? regleMaintDe(db, f.regleId) : null;
  return (<Group label="Règle d’échéances" champ="regleId" help={L.length ? undefined : 'Facultatif : une règle nommée sert à plusieurs matériels ; la modifier met à jour toutes leurs lignes.'}><div className="space-y-2" data-maint-regle-choix={f.regleId || 'propre'}>
    <div className="flex flex-wrap items-center gap-2">{L.length ? <span style={{ flex: '1 1 220px', maxWidth: 360 }}><SI plain value={f.regleId || ''} onChange={(v) => setF((x) => ({ ...x, regleId: v }))} options={[{ value: '', label: 'Échéances propres à cette ligne' }, ...L.map((x) => ({ value: x.id, label: x.nom, donnee: true }))]} aria-label="Règle d’échéances" /></span> : null}
      {r ? <Btn size="sm" onClick={() => setEd({ id: r.id })} data-maint-regle-modifier="">✎ Modifier la règle</Btn> : <Btn size="sm" onClick={() => setEd({ preset: regleMaintDepuis(f) })} data-maint-regle-creer="">Enregistrer ces échéances comme règle…</Btn>}</div>
    {r ? <p className="text-sm" data-maint-regle-texte=""><MaintFreqs e={{ ...f, ...regleMaintEcheances(r) }} /></p> : null}
    {ed ? <RegleMaintForm id={ed.id} preset={ed.preset} equipementIds={f.equipementIds} onClose={(id) => { setEd(null); if (id) setF((x) => ({ ...x, regleId: id })); }} /> : null}</div></Group>);
}
function RegleMaintForm({ id, preset, equipementIds, onClose }) {
  const { db, act, uid } = useApp(); const r = id ? regleMaintDe(db, id) : null; const fq = (x) => ({ n: String((x || {}).n || 1), unite: (x || {}).unite || 'an' });
  const [f, set, setF] = useDraft(() => { const b = r ? { nom: r.nom, note: r.note || '', ...regleMaintEcheances(r) } : preset || regleMaintDepuis({}); return { ...b, frequence: fq(b.frequence), equipementIds: equipementIds || [] }; }); const n = r ? regleMaintLignes(db, r.id).length : 0;
  const save = () => { const x = act((d) => regleMaintSave(d, f, id, uid), n ? `Règle enregistrée : ${n} ligne(s) du plan mises à jour.` : 'Règle enregistrée.'); if (x && x.ok) onClose(x.id); };
  return (<FormSheet title={r ? `Règle — ${r.nom}` : 'Nouvelle règle d’échéances'} onClose={() => onClose()} onSave={save}><div className="space-y-4" data-maint-regle-form={id || 'nouvelle'}>
    <Field label="Nom de la règle" champ="nom"><TI value={f.nom} onChange={(v) => set('nom', v)} placeholder="ex. Pompes : 500 h ou 1 an" aria-label="Nom de la règle" /></Field>
    <MaintEcheancesEditeur f={f} setF={setF} /><Field label="Notes"><TA value={f.note} onChange={(v) => set('note', v)} rows={2} aria-label="Notes de la règle" /></Field>
    {n ? <Notice tone="info">{`Cette règle est suivie par ${n} ligne(s) du plan : elles changent avec elle.`}</Notice> : null}</div></FormSheet>);
}
function ReglesMaintenanceSheet({ onClose }) {
  const { db } = useApp(); const suppr = useSupprimer(); const [ed, setEd] = useState(null); const L = reglesMaintenance(db).slice().sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  return (<Sheet title="Règles d’échéances" sub="Une même règle pour plusieurs matériels ; la modifier met à jour toutes leurs lignes." onClose={onClose} footer={<><Btn onClick={onClose} className="mr-auto">Fermer</Btn><Btn kind="primary" onClick={() => setEd({})} data-maint-regle-nouvelle="">＋ Nouvelle règle</Btn></>}>
    <div data-maint-regles={L.length}>{L.length ? <ul className="divide-y divide-[var(--line)]">{L.map((r) => { const E = regleMaintLignes(db, r.id); return (<li key={r.id} className="flex flex-wrap items-start gap-2 py-2" data-maint-regle-ligne={r.id}>
      <div className="min-w-[200px] flex-1"><b translate="no">{r.nom}</b><div className="text-sm"><MaintFreqs e={r} /></div>{r.note ? <div className="text-xs text-ink2" translate="no">{r.note}</div> : null}<div className="text-xs text-ink2">{E.length ? <><span>{`${E.length} ligne(s) :`}</span> <span translate="no">{E.map((e) => e.libelle).join(', ')}</span></> : 'Aucune ligne ne la suit.'}</div></div>
      <LigneActions titre={r.nom} onModifier={() => setEd({ id: r.id })} onSupprimer={() => suppr(`Supprimer la règle « ${r.nom} » ?`, (d) => regleMaintDelete(d, r.id), 'Règle supprimée.', { corps: 'Les lignes du plan qui la suivent gardent leurs échéances.' })} /></li>); })}</ul> : <p className="help">Aucune règle : créez-en une ici, ou depuis une ligne du plan avec « Enregistrer ces échéances comme règle… ».</p>}</div>
    {ed ? <RegleMaintForm id={ed.id} onClose={() => setEd(null)} /> : null}</Sheet>);
}
