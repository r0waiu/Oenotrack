/* ============ DOCUMENTS DU MATÉRIEL (0.72.0-alpha.1) : équipements et contenants ============
   Fiche technique, certificat d'alimentarité, notice, certificat de conformité, rapport de contrôle… joints à un équipement ou à un
   contenant (cuve, fût, foudre…), rangés par catégorie, ouverts (visionneuse), téléchargés et reclassés depuis la fiche.
   Les fichiers restent dans ce navigateur (IndexedDB, chiffrés par le coffre) ; leurs fiches (db.docs) suivent la synchronisation. */
function DocsMateriel({ cible, kind, locked, titre }) {
  const { db, act } = useApp(); const { add, download, remove } = useDocActions();
  const cats = DOC_CATS[kind] || MATERIEL_DOC_CATS; const [cat, setCat] = useState(cats[0][0]); const [view, setView] = useState(null); const [busy, setBusy] = useState(false);
  const docs = docsOf(db, cible.type, cible.id); const groupes = docsParCategorie(docs, cats); const n = groupes.reduce((a, g) => a + g.docs.length, 0);
  const deposer = async (fs) => { if (!fs.length) return; setBusy(true); await add(fs, cible, cat); setBusy(false); };
  const dep = useDepot(deposer, { disabled: locked || busy });
  const catOpts = (cur) => [...cats.map(([v, l]) => ({ value: v, label: l })), ...(cats.some((c) => c[0] === cur) ? [] : [{ value: cur, label: docCatLabel(kind, cur) }])];
  return (
    <div className="space-y-2" {...dep.props} data-docs-materiel={cible.type}>
      {!n ? <div className="text-sm text-ink2" data-docs-materiel-vide="">{titre ? <span>{`Aucun document joint à « ${titre} ».`}</span> : 'Aucun document joint.'}</div> : null}
      {groupes.map((g) => (
        <div key={g.cat} data-docs-cat={g.cat}>
          <div className="lbl mb-1">{`${docCatLabel(kind, g.cat)} (${g.docs.length})`}</div>
          <ul className="divide-y divide-[var(--line)] rounded-md border border-line">{g.docs.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm" data-doc-materiel={d.id}>
              <span aria-hidden="true">{docIcon(d.mime)}</span>
              <button type="button" className="linkish min-w-0 truncate" style={{ maxWidth: '100%' }} onClick={() => setView(d)} title="Ouvrir" translate="no" data-doc-ouvrir={d.id}>{d.nom}</button>
              <GardeChip d={d} /><span className="text-xs text-ink2">{fmtSize(d.taille)} · {fmtDate(d.date)}</span>
              <span className="ml-auto flex flex-wrap items-center gap-1">
                {!locked ? <div style={{ minWidth: 180 }}><SI plain value={d.cat || 'autre'} onChange={(v) => act((x) => docCategorieSet(x, d.id, v), 'Document classé.')} options={catOpts(d.cat || 'autre')} aria-label={`Catégorie de ${d.nom}`} data-doc-classer={d.id} /></div> : null}
                <Btn size="sm" onClick={() => setView(d)} aria-label={`Ouvrir ${d.nom}`}>👁</Btn>
                <Btn size="sm" onClick={() => download(d)} aria-label={`Télécharger ${d.nom}`} data-doc-telecharger={d.id}>⬇</Btn>
                {!locked ? <Btn size="sm" kind="danger" onClick={() => remove(d)} aria-label={`Retirer ${d.nom}`}>✕</Btn> : null}
              </span>
            </li>))}</ul>
        </div>))}
      {!locked ? <div className="flex flex-wrap items-center gap-2">
        <div style={{ minWidth: 240 }}><SI plain value={cat} onChange={setCat} options={cats.map(([v, l]) => ({ value: v, label: l }))} aria-label="Type de document" data-docs-materiel-cat="" /></div>
        <ZoneDepot onFiles={deposer} depot={dep} busy={busy} kind="primary" accept={DOC_ACCEPT} label="Joindre des fichiers" inputLabel="Documents à joindre" />
        <span className="help w-full">PDF, photos, scans… conservés dans ce navigateur et classés par catégorie (sauvegarde complète : Paramètres › 💾 Sauvegarde &amp; Drive).</span>
      </div> : null}
      {view ? <DocViewer doc={view} onClose={() => setView(null)} /> : null}
    </div>
  );
}
