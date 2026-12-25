/* ============ IMPORT EN NOMBRE : INTERFACE (0.200.0-alpha.1) ============
   « 📥 Importer un tableur… » (Paramètres › Partenaires, Vignoble › Parcelles, Cuverie) : fichier ou cellules collées → feuille, titres et
   colonnes → revue à cocher → enregistrement (point de restauration écrit avant). Le fichier est lu sur l'appareil, jamais gardé ni envoyé.
   Moteur : 16jyb-import-nombre.js. */
const IMP_TEXTES = {
  partenaires: { titre: 'Importer des partenaires', sub: 'Adhérents, vendeurs et clients repris d’un tableur : une ligne par partenaire.', droit: 'params', motif: 'Avant l’import de partenaires' },
  parcelles: { titre: 'Importer des parcelles', sub: 'Parcelles reprises d’un tableur : une ligne par parcelle. Importez d’abord les partenaires : chaque parcelle est reliée à son exploitant par son n° ou son nom.', droit: 'params', motif: 'Avant l’import de parcelles' },
  contenants: { titre: 'Importer des contenants', sub: 'Cuves, fûts et foudres repris d’un tableur : une ligne par contenant.', droit: 'cuverie', motif: 'Avant l’import de contenants' },
};
const IMP_ETATS = { nouvelle: ['Nouvelle', 'ok'], complete: ['À compléter', 'info'], identique: ['Déjà à jour', undefined], refusee: ['Refusée', 'bad'] };
const IMP_FILTRES = [['toutes', 'Toutes'], ['nouvelle', 'Nouvelles'], ['complete', 'À compléter'], ['identique', 'Déjà à jour'], ['refusee', 'Refusées'], ['alerte', 'À vérifier']];
const IMP_GENRES = { cru: ['Commune (cru)', 'Ne pas reprendre ces lignes'], cepage: ['Cépage', 'Laisser vide'], appellation: ['Appellation', 'Laisser vide'], partenaire: ['Exploitant', 'Laisser vide'], site: ['Site', 'Garder le site proposé'], zone: ['Zone', 'Laisser vide'], type: ['Type', 'Garder la valeur proposée'], matiere: ['Matière', 'Garder la valeur proposée'] };
const IMP_K_TRADUITS = new Set(['roles', 'faireValoir', 'statutPro']); // valeurs d'interface ; les autres sont des données
const IMP_PAGE = 50;
const impLettre = (i) => { let s = ''; let n = i + 1; while (n > 0) { s = String.fromCharCode(65 + ((n - 1) % 26)) + s; n = Math.floor((n - 1) / 26); } return s; };
function ImportNombreBtn({ sorte, kind, size, onOuvrir }) {
  const lect = useLectureSeule(IMP_TEXTES[sorte].droit); const [ouvert, setOuvert] = useState(false); if (lect) return null;
  return (<><Btn kind={kind} size={size} onClick={() => (onOuvrir ? onOuvrir() : setOuvert(true))} title="Reprendre vos fiches depuis un tableur, avec une revue avant d’enregistrer" data-imp-ouvrir={sorte}>📥 Importer un tableur…</Btn>{ouvert ? <ImportNombreSheet sorte={sorte} onClose={() => setOuvert(false)} /> : null}</>);
}
function ImportNombreSheet({ sorte, onClose }) {
  const { db, act, toast, confirm, uid } = useApp(); const verifier = useGarde(); const T = IMP_TEXTES[sorte]; const lectP = useLectureSeule('params');
  const [etape, setEtape] = useState('fichier'); const [src, setSrc] = useState(null); const [corr, setCorr] = useState(null); const [colle, setColle] = useState(''); const [busy, setBusy] = useState(''); const [fini, setFini] = useState(null); const ref = useRef(null);
  const [filtre, setFiltre] = useState('toutes'); const [q, setQ] = useState(''); const [max, setMax] = useState(IMP_PAGE); const [coches, setCoches] = useState({}); const [maxI, setMaxI] = useState(12);
  const F = src ? src.feuilles[src.i] : null; const lignes = F ? F.lignes : [];
  const poser = (s, i) => { setSrc({ ...s, i }); setCorr(impDepart(db, sorte, s.feuilles[i].lignes)); setCoches({}); setMax(IMP_PAGE); setFiltre('toutes'); setQ(''); };
  const recevoir = (nom, feuilles) => { const L = feuilles.filter((f) => f.lignes.some((l) => l.some(Boolean))); if (!L.length) { toast('Aucune ligne remplie dans ce fichier.', 'bad'); return; }
    const n = L.map((f) => Object.keys(impColonnes(f.lignes[impEntete(f.lignes, sorte)] || [], sorte)).length); poser({ nom, feuilles: L }, n.indexOf(Math.max(...n))); setEtape('colonnes'); };
  const lire = async (e) => { const f0 = e.target.files && e.target.files[0]; e.target.value = ''; if (!f0) return; const [f] = await verifier([f0], 'importNombre'); if (!f) return; setBusy('Lecture du fichier…');
    try { if (/\.(csv|tsv|txt)$/i.test(f.name || '') || /^text\//.test(f.type || '')) recevoir(f.name, [{ nom: f.name, ...impCsv(await lectureFichier(f)) }]);
      else { const wb = await xlsxClasseur(await f.arrayBuffer(), 'array'); recevoir(f.name, gardeSurveiller(() => (wb.SheetNames || []).slice(0, 20).map((nom) => ({ nom, ...impFeuille(wb.Sheets[nom]) })))); }
    } catch (er) { toast('Ce fichier ne se lit pas comme un tableur : enregistrez-le en .xlsx ou en .csv, ou copiez les cellules.', 'bad'); } finally { setBusy(''); } };
  const modele = async () => { try { const X = await loadXlsx(); const m = impModele(sorte, db); const ws = X.utils.aoa_to_sheet([m.titres, m.exemple]); ws['!cols'] = m.titres.map((t, i) => ({ wch: Math.max(12, t.length + 2, String(m.exemple[i]).length + 2) })); const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Fiches');
    const nom = `modele-${sorte}.xlsx`; const r = await saveFile(nom, new Blob([X.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); if (r && r.ok) toast(`Modèle enregistré : ${nom}.`); } catch (er) { toast('Le modèle n’a pas pu être préparé.', 'bad'); } };
  const maj = (x) => setCorr((c) => ({ ...c, ...x })); const colonne = (id, v) => setCorr((c) => { const cols = { ...c.cols, [id]: Number(v) }; const u = (id === 'surface' || id === 'capacite') ? impUniteColonne(sorte, lignes, { entete: c.entete, cols }) : null; return { ...c, cols, ...(u ? { unites: { [u.quoi]: u.unite }, uniteSure: u.sure } : {}) }; });
  const A = useMemo(() => (etape === 'revue' && F && corr ? impAnalyser(db, sorte, lignes, corr) : null), [etape, db, corr, F]);
  const B = useMemo(() => (A ? impBilan(A, coches) : null), [A, coches]);
  const vues = useMemo(() => { if (!A) return []; const k = impCle(q); return A.lignes.filter((l) => (filtre === 'toutes' || (filtre === 'alerte' ? l.alertes.length > 0 : l.etat === filtre)) && (!k || impCle(`${l.nom} ${l.exNom || ''} ${l.sous || ''}`).includes(k))); }, [A, filtre, q]);
  const nAlertes = A ? A.lignes.filter((l) => l.alertes.length).length : 0; const nRempl = useMemo(() => vues.reduce((n, l) => n + (l.etat === 'complete' ? l.champs.filter((x) => x.type === 'change').length : 0), 0), [vues]);
  const cocher = useCallback((i, x) => setCoches((c) => ({ ...c, [i]: { ...(c[i] || {}), ...x(c[i] || {}) } })), []);
  const tout = (on, avecRempl) => setCoches((c) => { const n = { ...c }; vues.forEach((l) => { if (!impActive(l)) return; const v = { ...(n[l.i] || {}), on }; if (on && avecRempl) v.k = Object.fromEntries(l.champs.map((x) => [x.k, true])); n[l.i] = v; }); return n; });
  const choisir = (L, v) => setCorr((c) => ({ ...c, choix: { ...c.choix, ...Object.fromEntries(L.map((x) => [x.cle, v])) } }));
  const optionsDe = (x) => { const L = { cru: () => db.crus.map((c) => [c.id, c.nom]), cepage: () => db.lists.cepages.map((c) => [c.id, c.label]), appellation: () => (db.lists.appellations || []).map((c) => [c.id, c.label]), partenaire: () => db.apporteurs.map((c) => [c.id, c.nom]), site: () => db.sites.map((c) => [c.id, c.nom]), zone: () => ((db.sites.find((s) => s.id === x.portee) || {}).zones || []).map((c) => [c.id, c.label]), type: () => db.lists.typesContenant.map((c) => [c.id, c.label]), matiere: () => db.lists.matieres.map((c) => [c.id, c.label]) }[x.genre]();
    return [{ value: 'vide', label: IMP_GENRES[x.genre][1] }, ...(peutCreer(x) ? [{ value: 'creer', label: 'Créer' }] : []), ...L.map(([id, l]) => ({ value: `id:${id}`, label: l, donnee: true }))]; };
  const peutCreer = (x) => !lectP || x.genre === 'site' || x.genre === 'zone';
  const enregistrer = async () => { if (!B || !B.total || busy) return; setBusy(B.total > 800 ? 'Enregistrement… Un grand nombre de fiches peut demander une minute.' : 'Enregistrement…');
    try { const ok = await pointRetourEcrire(db, T.motif); if (!ok && !(await confirm({ title: 'Enregistrer sans point de restauration ?', body: 'Le point de restauration n’a pas pu être écrit sur cet appareil : l’import ne pourra pas être annulé d’un geste.', ok: 'Enregistrer quand même', danger: true }))) return;
      await new Promise((r) => { setTimeout(r, 40); }); const r = act((d) => impEnregistrer(d, sorte, lignes, corr, coches, uid)); if (r && r.ok) { setFini({ ...r, point: ok, assoc: sorte === 'partenaires' && corr.cols.associeNum >= 0 && !caCoopActif(db) }); setEtape('fini'); toast(`Import enregistré : ${r.nouvelles} fiche(s) créée(s), ${r.completees} complétée(s).`); }
    } finally { setBusy(''); } };
  const pret = corr && (corr.cols.nom >= 0 || (sorte === 'parcelles' && (corr.cols.lieuDit >= 0 || corr.cols.cadastre >= 0)) || (sorte === 'contenants' && corr.cols.numero >= 0));
  const occupe = busy ? <span className="inline-flex items-center gap-2 text-sm text-ink2" role="status"><Sablier /> {busy}</span> : null;
  const pied = etape === 'fichier' ? <>{occupe}<Btn onClick={onClose}>Annuler</Btn></>
    : etape === 'colonnes' ? <><Btn onClick={() => setEtape('fichier')} data-imp-retour="">← Autre fichier</Btn><Btn kind="primary" disabled={!pret} onClick={() => setEtape('revue')} data-imp-revue-ouvrir="">Voir la revue →</Btn></>
      : etape === 'revue' ? <>{occupe}<Btn disabled={!!busy} onClick={() => setEtape('colonnes')} data-imp-retour="">← Colonnes</Btn><Btn kind="primary" disabled={!B.total || !!busy} onClick={enregistrer} data-imp-enregistrer={B.total}>{`Enregistrer (${B.total})`}</Btn></>
        : <><Btn onClick={() => { setSrc(null); setCorr(null); setColle(''); setFini(null); setEtape('fichier'); }} data-imp-encore="">Importer un autre fichier</Btn><Btn kind="primary" onClick={onClose}>Fermer</Btn></>;
  const contenu = (<Sheet wide title={T.titre} sub={T.sub} onClose={onClose} footer={pied}>
    <div className="space-y-4" data-imp={sorte} data-imp-etape={etape}>
      {etape === 'fichier' ? <>
        <div className="flex flex-wrap items-center gap-2"><Btn kind="primary" disabled={!!busy} onClick={() => ref.current && ref.current.click()} data-imp-choisir="">📥 Choisir un tableur…</Btn><input ref={ref} type="file" accept=".xlsx,.xls,.ods,.csv,.tsv,.txt" className="hidden" onChange={lire} aria-label="Tableur à importer" data-imp-fichier="" /><Btn onClick={modele} data-imp-modele="">⬇ Modèle de tableur</Btn></div>
        <p className="text-sm text-ink2">Excel, LibreOffice ou CSV, 2 000 lignes au plus. Vos titres de colonnes sont reconnus ; vous les corrigez ensuite. Le fichier reste sur cet appareil : rien n’est envoyé, rien n’est enregistré avant la revue.</p>
        <Field label="Ou collez ici les cellules copiées (titres compris)"><TA value={colle} onChange={setColle} rows={5} aria-label="Cellules copiées du tableur" data-imp-colle="" /></Field>
        <Btn disabled={!colle.trim()} onClick={() => recevoir('', [{ nom: '', ...impCsv(colle) }])} data-imp-coller="">Lire les cellules collées</Btn>
      </> : null}
      {etape === 'colonnes' && corr ? <ImportColonnes sorte={sorte} src={src} corr={corr} lignes={lignes} poser={poser} maj={maj} colonne={colonne} pret={pret} /> : null}
      {etape === 'revue' && A ? <>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm" data-imp-bilan={`${B.nouvelles}/${B.completees}/${B.remplacees}`}><span>{`À créer : ${B.nouvelles}`}</span><span>{`À compléter : ${B.completees}`}</span><span>{`Valeurs remplacées : ${B.remplacees}`}</span></div>
        {A.trop || F.tronque ? <Notice>Seules les 2 000 premières lignes sont reprises : importez la suite dans un second fichier.</Notice> : null}
        {A.sansAdhesion ? <div className="rounded-md bg-warnSoft p-3" data-imp-adhesion={A.sansAdhesion}><Field label="Date d’adhésion des associés quand elle manque" help="Obligatoire dans le fichier des associés ; sans elle, le n° d’associé n’est pas repris."><DI value={corr.defauts.adhesion} onChange={(v) => maj({ defauts: { ...corr.defauts, adhesion: v } })} aria-label="Date d’adhésion par défaut" /></Field></div> : null}
        {A.inconnus.length ? <section className="card p-3" data-imp-inconnus={A.inconnus.length}>
          <div className="mb-2 flex flex-wrap items-center gap-2"><h3 className="mr-auto font-semibold">{`Absents de vos listes (${A.inconnus.length})`}</h3>{A.inconnus.some((x) => peutCreer(x) && x.choix !== 'creer' && !x.choix.startsWith('id:')) ? <Btn size="sm" onClick={() => maj({ choix: impToutCreer(db, sorte, lignes, corr, peutCreer) })} data-imp-creer-tout="">Tout créer</Btn> : null}{A.inconnus.some((x) => x.choix) ? <Btn size="sm" kind="ghost" onClick={() => choisir(A.inconnus, '')}>Ne rien créer</Btn> : null}</div>
          <p className="help mb-2">Rien n’est créé sans votre choix : créez l’élément, laissez vide, ou prenez à la place un élément de vos listes (faute de frappe).</p>
          <div className="grid gap-2">{A.inconnus.slice(0, maxI).map((x) => <div key={x.cle} className="flex flex-wrap items-center gap-2" data-imp-inconnu={x.cle}><Chip>{IMP_GENRES[x.genre][0]}</Chip><b translate="no">{x.texte}</b><span className="text-xs text-ink2">{x.n > 1 ? `${x.n} lignes` : `ligne ${x.lignes[0]}`}</span><span style={{ marginLeft: 'auto', minWidth: 220, flex: '0 1 320px' }}><SI value={x.choix || 'vide'} onChange={(v) => choisir([x], v || 'vide')} options={optionsDe(x)} aria-label={`Choix pour ${x.texte}`} /></span></div>)}</div>
          {A.inconnus.length > maxI ? <Btn size="sm" className="mt-2" onClick={() => setMaxI((n) => n + 50)} data-imp-inconnus-plus="">Afficher plus</Btn> : null}
        </section> : null}
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Lignes affichées">{IMP_FILTRES.map(([id, l]) => { const n = id === 'toutes' ? A.lignes.length : id === 'alerte' ? nAlertes : A.comptes[id]; return n || id === 'toutes' ? <button key={id} type="button" className={cx('btn btn-sm', filtre === id && 'btn-primary')} aria-pressed={filtre === id} onClick={() => { setFiltre(id); setMax(IMP_PAGE); }} data-imp-filtre={id}>{l}<span className="ml-1 font-normal">{`(${n})`}</span></button> : null; })}</div>
        <div className="flex flex-wrap items-center gap-2"><div style={{ flex: '1 1 180px' }}><TI value={q} onChange={(v) => { setQ(v); setMax(IMP_PAGE); }} placeholder="Rechercher une ligne…" aria-label="Rechercher une ligne" /></div><Btn size="sm" onClick={() => tout(true)} data-imp-tout="">Tout cocher</Btn><Btn size="sm" onClick={() => tout(false)} data-imp-aucun="">Tout décocher</Btn>{nRempl ? <Btn size="sm" onClick={() => tout(true, true)} title="Les valeurs du tableur remplacent celles des fiches, pour les lignes affichées par ce filtre" data-imp-remplacer={nRempl}>{`Cocher aussi les remplacements (${nRempl})`}</Btn> : null}</div>
        <div data-imp-lignes={vues.length}>{vues.slice(0, max).map((l) => <ImportLigne key={l.i} l={l} c={coches[l.i]} sorte={sorte} cocher={cocher} />)}{vues.length ? null : <Empty>Aucune ligne pour ce choix.</Empty>}</div>
        {vues.length > max ? <Btn onClick={() => setMax((n) => n + 200)} data-imp-plus="">{`Afficher plus (${vues.length - max})`}</Btn> : null}
      </> : null}
      {etape === 'fini' && fini ? <div className="space-y-3" data-imp-fini="">
        <Notice tone="ok" title="Import enregistré"><ul className="list-disc pl-5"><li>{`Fiches créées : ${fini.nouvelles}`}</li><li>{`Fiches complétées : ${fini.completees}`}</li>{fini.remplacees ? <li>{`Valeurs remplacées : ${fini.remplacees}`}</li> : null}{Object.entries(fini.crees).map(([g, n]) => <li key={g}><span>{IMP_GENRES[g][0]}</span><span>{` : +${n}`}</span></li>)}</ul></Notice>
        {fini.point ? <p className="text-sm">Un point de restauration a été écrit juste avant : pour tout annuler, Paramètres › Sécurité des importations › Points de restauration.</p> : null}
        {fini.assoc ? <p className="text-sm">Pour voir le fichier des associés et les relevés d’apports, activez l’option coopérative dans Paramètres › Partenaires.</p> : null}
        <p className="text-sm text-ink2">Vous pouvez importer le même fichier de nouveau après l’avoir complété : les fiches déjà à jour sont reconnues, aucune n’est créée en double.</p>
      </div> : null}
    </div>
  </Sheet>);
  return typeof ReactDOM !== 'undefined' && ReactDOM.createPortal ? ReactDOM.createPortal(contenu, document.body) : contenu;
}
/* ---------- feuille, ligne des titres, colonnes, unités, valeurs d'origine ---------- */
function ImportColonnes({ sorte, src, corr, lignes, poser, maj, colonne, pret }) {
  const { db } = useApp(); const tit = lignes[corr.entete] || []; const D = useMemo(() => impDonnees(lignes, corr.entete), [lignes, corr.entete]); const ex = (i) => (D.find((d) => d.v[i]) || { v: [] }).v[i] || '';
  const opt = [{ value: '-1', label: 'Non reprise' }, ...tit.map((t, i) => ({ value: String(i), label: `${impLettre(i)} · ${t || '…'}`, sub: ex(i).slice(0, 40), donnee: true })).filter((o, i) => tit[i] || ex(i))]; const C = corr.cols; const pris = new Set(Object.values(C)); const libres = tit.map((t, i) => ({ t, i })).filter((x) => x.t && !pris.has(x.i));
  const unites = C.surface >= 0 ? { k: 'surface', l: 'Unité des surfaces', o: [['ha', 'Hectares (ha)'], ['a', 'Ares (a)'], ['m2', 'Mètres carrés (m²)']] } : C.capacite >= 0 ? { k: 'capacite', l: 'Unité des capacités', o: [['hL', 'Hectolitres (hL)'], ['L', 'Litres (L)']] } : null; const def = (k, v) => maj({ defauts: { ...corr.defauts, [k]: v } }); const Dz = corr.defauts; const pasDe = (k) => !(C[k] >= 0);
  return (<>
    <G>{src.feuilles.length > 1 ? <Field label="Feuille"><SI plain value={String(src.i)} onChange={(v) => poser(src, Number(v))} options={src.feuilles.map((f, i) => ({ value: String(i), label: f.nom, donnee: true }))} aria-label="Feuille du tableur" /></Field> : null}
      <Field label="Ligne des titres"><SI plain value={String(corr.entete)} onChange={(v) => maj(impDepartGarder(corr, impDepart(db, sorte, lignes, Number(v))))} options={lignes.slice(0, 15).map((l, i) => ({ value: String(i), label: `${i + 1} · ${l.filter(Boolean).slice(0, 5).join(' | ') || '…'}`, donnee: true }))} aria-label="Ligne des titres" /></Field></G>
    <p className="text-sm text-ink2" data-imp-n={D.length}>{`Lignes remplies sous les titres : ${D.length}`}</p>
    <Group label="Colonnes reprises" help="Vérifiez la valeur d’exemple montrée avec chaque colonne ; une même colonne peut servir deux fois."><div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(230px,1fr))' }}>
      {IMP_CHAMPS[sorte].map((c) => <div key={c.id} data-imp-col={c.id} data-imp-col-lue={C[c.id] >= 0 ? C[c.id] : ''}><Field label={c.label}><SI plain value={C[c.id] >= 0 ? String(C[c.id]) : '-1'} onChange={(v) => colonne(c.id, v)} options={opt} aria-label={`Colonne : ${c.label}`} /></Field></div>)}
    </div></Group>
    {libres.length ? <p className="text-sm text-ink2" data-imp-libres={libres.length}><span>Colonnes non reprises :</span> <span translate="no">{libres.map((x) => x.t).join(', ')}</span></p> : null}
    {pret ? null : <Notice>Indiquez au moins la colonne du nom.</Notice>}
    <G>{unites ? <Field label={unites.l} help={corr.uniteSure ? 'Lue dans le tableur. Une unité écrite dans une cellule l’emporte.' : 'Proposée d’après les valeurs : à vérifier.'}><SI plain value={corr.unites[unites.k]} onChange={(v) => maj({ unites: { [unites.k]: v }, uniteSure: true })} options={unites.o.map(([value, label]) => ({ value, label }))} aria-label={unites.l} data-imp-unite={corr.unites[unites.k]} /></Field> : null}
      {sorte === 'partenaires' && pasDe('roles') ? <Field label="Rôle des nouveaux partenaires"><SI plain value={Dz.roles} onChange={(v) => def('roles', v)} options={[{ value: 'apporteur', label: 'Apporteur (raisins, moûts)' }, { value: 'vendeur', label: 'Vendeur de vins' }, { value: 'deux', label: 'Apporteur et vendeur de vins' }, { value: 'client', label: 'Client (vins confiés)' }]} aria-label="Rôle des nouveaux partenaires" /></Field> : null}
      {sorte === 'parcelles' && pasDe('commune') ? <Field label="Commune de toutes les parcelles"><CruSelect value={Dz.cruId} onChange={(v) => def('cruId', v)} allowAdd={false} /></Field> : null}
      {sorte === 'contenants' ? <>{[['siteId', 'site', 'Site quand il manque', db.sites.map((s) => ({ value: s.id, label: s.nom, donnee: true }))], ['type', 'type', 'Type quand il manque', opts(db, 'typesContenant')], ['matiere', 'matiere', 'Matière quand elle manque', opts(db, 'matieres')]].map(([k, c, l, o]) => (k === 'siteId' && o.length < 2 ? null : <Field key={k} label={l}><SI plain value={Dz[k]} onChange={(v) => def(k, v)} options={o} aria-label={l} /></Field>))}</> : null}</G>
  </>);
}
const impDepartGarder = (c, n) => ({ ...n, defauts: c.defauts, choix: c.choix });
/* ---------- une ligne de la revue ---------- */
const ImportLigne = React.memo(({ l, c, sorte, cocher }) => {
  const [t, tone] = IMP_ETATS[l.etat]; const actif = impActive(l); const S = impChampsChoisis(l, { [l.i]: c }); const on = S.length > 0; const lab = (k) => (k === 'contact' ? 'Contact' : ((x) => (x ? x.court || x.label : k))(impChampDef(sorte, k)));
  const val = (k, v) => (IMP_K_TRADUITS.has(k) ? <span>{String(v).split(', ').map((x, i) => <span key={x}>{i ? <span>, </span> : null}<span>{x}</span></span>)}</span> : <span translate="no" style={{ whiteSpace: 'pre-wrap' }}>{v}</span>);
  const bascule = (v) => cocher(l.i, (x) => (v && l.etat === 'complete' && !impChampsChoisis(l, { [l.i]: { ...x, on: true } }).length ? { on: true, k: Object.fromEntries(l.champs.map((y) => [y.k, true])) } : { on: v }));
  return (<div className="border-t border-line py-2" data-imp-ligne={l.n} data-imp-etat={l.etat} data-imp-cochee={on ? 'oui' : 'non'}>
    <div className="flex flex-wrap items-center gap-2">{actif ? <Check checked={on} onChange={bascule} aria-label={`Reprendre la ligne ${l.n}`} /> : <span style={{ width: 16 }} />}<span className="num text-xs text-ink2">{l.n}</span><b translate="no">{l.nom || '—'}</b><Chip tone={tone}>{t}</Chip>{l.exNom && impCle(l.exNom) !== impCle(l.nom) ? <span className="text-sm text-ink2"><span>Fiche :</span> <span translate="no">{l.exNom}</span></span> : null}{l.raison ? <span className="text-sm text-bad">{l.raison}</span> : null}</div>
    {l.etat === 'nouvelle' ? <div className="ml-6 text-sm text-ink2">{l.champs.filter((x) => x.k !== 'nom').map((x, i) => <span key={x.k} data-imp-champ={x.k}>{i ? ' · ' : ''}<span>{lab(x.k)}</span> : {val(x.k, x.apres)}</span>)}</div> : null}
    {l.etat === 'complete' ? <div className="ml-6 grid gap-1 text-sm">{l.champs.map((x) => <div key={x.k} className="flex flex-wrap items-center gap-2" data-imp-champ={x.k} data-imp-champ-type={x.type}><Check checked={S.includes(x)} onChange={(v) => cocher(l.i, (y) => ({ on: undefined, k: { ...(y.on === false ? Object.fromEntries(l.champs.map((z) => [z.k, false])) : y.k || {}), [x.k]: v } }))} label={lab(x.k)} />{x.avant ? <><span className="text-ink2" translate={IMP_K_TRADUITS.has(x.k) ? undefined : 'no'}>{x.avant}</span><span aria-hidden="true">→</span></> : null}<b>{val(x.k, x.apres)}</b>{x.type === 'change' ? <Chip tone="warn">remplace</Chip> : null}</div>)}</div> : null}
    {l.infos.map((a) => <div key={a} className="ml-6 text-sm text-ink2">{a}</div>)}
    {l.alertes.length ? <ul className="ml-6 text-sm text-warn">{l.alertes.map((a) => <li key={a}>⚠ <span>{a}</span></li>)}</ul> : null}
  </div>);
});
