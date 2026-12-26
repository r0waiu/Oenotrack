/* ============ LISTES À IMPRIMER OU À TÉLÉCHARGER DES PRODUITS D'HYGIÈNE ET DE MAINTENANCE (0.167.0-alpha.1) ============
   Moteur : 16cv-listes-produits.js ; mise en page (papier, feuilles, affiche, couleurs) : 61da-mise-en-page.jsx, réglage tenu par la liste.
   Une seule fenêtre pour les deux catalogues : modèle, forme, données, produits, titre et pied, mise en page, aperçu ;
   sorties : imprimer, PDF, Excel, CSV, page web. Le dernier modèle choisi est retenu sur l'appareil. */
const LP_PREF_CLE = 'oenotrack-liste-produits';
const lpPrefLire = (dom) => { try { const x = JSON.parse(localStorage.getItem(LP_PREF_CLE) || '{}') || {}; return typeof x[dom] === 'string' ? x[dom] : ''; } catch (e) { return ''; } };
const lpPrefEcrire = (dom, id) => { try { const x = JSON.parse(localStorage.getItem(LP_PREF_CLE) || '{}') || {}; localStorage.setItem(LP_PREF_CLE, JSON.stringify({ ...x, [dom]: id })); } catch (e) { /* choix non gardé */ } };

/* ---------- rendu de la liste (tout texte est écrit dans la page : le PDF ne lit pas les contenus ajoutés par le CSS) ---------- */
const lpVal = (c, v) => { const t = v[c.id]; return t == null || t === '' ? '' : t; };
const LpTexte = ({ c, v }) => <span translate={c.nature === 'd' ? 'no' : undefined} style={{ whiteSpace: 'pre-line' }}>{lpVal(c, v)}</span>;
const LpPictos = ({ p, size }) => <span className="lp-pictos">{(p.pictos || []).map((k) => <PictoSGH key={k} code={k} size={size} />)}</span>;
const LpEpi = ({ p, size }) => <span className="lp-pictos">{(p.epi || []).map((k) => <EpiIcone key={k} id={k} size={size} />)}</span>;
const LpMention = ({ p }) => (p.mention ? <b className={cx('lp-mention', p.mention === 'danger' && 'danger')}>{hygLib(HYG_MENTIONS, p.mention)}</b> : null);
function LpQr({ dom, p }) { const { db } = useApp(); return <QrImage texte={lpQrTexte(db, dom, p.id, qrBaseDefaut())} titre={`QR ${p.nom}`} className="lp-qr" />; }
// une donnée dans une case : pictogrammes, protections, mention, QR, sinon texte
function LpDonnee({ c, l, dom, taille = 22 }) {
  if (c.nature === 'pictos') return (l.p.pictos || []).length ? <LpPictos p={l.p} size={taille} /> : null;
  if (c.nature === 'epi') return (l.p.epi || []).length || l.p.epiConditions ? <><LpEpi p={l.p} size={taille} />{l.p.epiConditions ? <span className="lp-petit" translate="no" style={{ whiteSpace: 'pre-line' }}>{l.p.epiConditions}</span> : null}</> : null;
  if (c.nature === 'mention') return <LpMention p={l.p} />;
  if (c.nature === 'qr') return <LpQr dom={dom} p={l.p} />;
  return <LpTexte c={c} v={l.v} />;
}
const lpNom = (p) => hygNomAffiche(p);
const LpTitreGroupe = ({ g }) => (g.titre ? <div className="lp-groupe" data-lp-groupe={g.cle} translate={g.donnee ? 'no' : undefined}>{g.titre}</div> : null);
// lignes « libellé : valeur » d'une vignette, d'une affiche ou d'une rubrique (données renseignées seulement)
function LpDetails({ T, l }) {
  const C = T.champs.filter((c) => c.id !== 'nom' && !['pictos', 'epi', 'mention', 'qr'].includes(c.nature) && lpVal(c, l.v) !== '');
  return C.length ? <div className="lp-kv">{C.map((c) => <div key={c.id} data-lp-donnee={c.id}><span className="lp-k"><span>{c.label}</span><span translate="no">{LANGUE === 'fr' ? ' : ' : ': '}</span></span><LpTexte c={c} v={l.v} /></div>)}</div> : null;
}
const lpA = (T, nature) => T.champs.some((c) => c.nature === nature);
// affiche murale ou vignette : le nom en grand, puis dangers et protections, puis les données choisies
function LpCarte({ T, l, affiche }) {
  const C = l.teintes; // 0.202.0-alpha.1 : fond et bandeau, chacun selon son critère
  const s = affiche ? 54 : 34; const e = affiche ? 46 : 30; const p = l.p; const danger = lpA(T, 'pictos') || lpA(T, 'mention');
  return (
    <div className={cx('pdf-blk', affiche ? 'lp-affiche' : 'lp-vignette', p.mention === 'danger' && danger && 'danger')} style={cpStyle(C)} data-lp-produit={l.id}>
      <div className="lp-tete"><div className="lp-nom" translate="no">{lpNom(p)}</div>{lpA(T, 'mention') ? <LpMention p={p} /> : null}</div>
      <CpBandeau C={C} haut={affiche ? 14 : 9} />
      <div className="lp-corps"><div className="lp-gauche">
        {(lpA(T, 'pictos') && (p.pictos || []).length) || (lpA(T, 'epi') && (p.epi || []).length) ? <div className="lp-signaux">{lpA(T, 'pictos') ? <LpPictos p={p} size={s} /> : null}{lpA(T, 'epi') ? <LpEpi p={p} size={e} /> : null}</div> : null}
        {lpA(T, 'epi') && p.epiConditions ? <div className="lp-petit" translate="no" style={{ whiteSpace: 'pre-line' }}>{p.epiConditions}</div> : null}
        <LpDetails T={T} l={l} /></div>
        {lpA(T, 'qr') ? <LpQr dom={T.domaine} p={p} /> : null}</div>
    </div>
  );
}
// un seul tableau : colonnes alignées, titres de rubrique sur toute la largeur (jamais seuls en bas d'une feuille : pdf-lie)
function LpTableau({ T }) {
  return (<table className="lp-table"><thead><tr className="pdf-lie">{T.champs.map((c) => <th key={c.id} data-lp-col={c.id}>{c.label}</th>)}</tr></thead>
    <tbody>{T.groupes.map((g) => <React.Fragment key={g.cle}>{g.titre ? <tr className="lp-section pdf-lie" data-lp-groupe={g.cle}><td colSpan={T.champs.length} translate={g.donnee ? 'no' : undefined}>{g.titre}</td></tr> : null}
      {g.lignes.map((l) => <tr key={l.id} data-lp-produit={l.id}>{T.champs.map((x) => <td key={x.id} style={cpStyle(l.teintes)}>{x.id === 'nom' ? <><b translate="no">{lpNom(l.p)}</b><CpBandeau C={l.teintes} /></> : <LpDonnee c={x} l={l} dom={T.domaine} />}</td>)}</tr>)}</React.Fragment>)}</tbody></table>);
}
function LpRubriques({ T }) {
  return T.groupes.map((g) => (<div key={g.cle}><LpTitreGroupe g={g} />
    {g.lignes.map((l) => (<div key={l.id} className={cx('lp-ligne pdf-blk', cpStyle(l.teintes) && 'fond')} style={cpStyle(l.teintes)} data-lp-produit={l.id}>
      <div className="lp-ligne-h"><b translate="no">{lpNom(l.p)}</b>{lpA(T, 'mention') ? <LpMention p={l.p} /> : null}{lpA(T, 'pictos') ? <LpPictos p={l.p} size={22} /> : null}{lpA(T, 'epi') ? <LpEpi p={l.p} size={20} /> : null}</div>
      <CpBandeau C={l.teintes} />
      <LpDetails T={T} l={l} />{lpA(T, 'epi') && l.p.epiConditions ? <div className="lp-petit" translate="no">{l.p.epiConditions}</div> : null}{lpA(T, 'qr') ? <LpQr dom={T.domaine} p={l.p} /> : null}</div>))}</div>));
}
function LpRapport({ T, noir }) {
  const r = T.reglage; const pied = [r.reference.trim(), r.version.trim() ? `Version ${r.version.trim()}` : ''].filter(Boolean);
  return (<div data-lp-liste={r.forme} data-lp-n={T.n}>
    <ReportHead title={<span translate={r.titre.trim() ? 'no' : undefined}>{lpTitre(T.domaine, r)}</span>} sub={`${T.n} produit(s)`} aucunLogo={!r.logo} noir={noir} />
    {r.consignes.trim() ? <div className="lp-consignes pdf-blk" translate="no" data-lp-consignes="">{r.consignes.trim()}</div> : null}
    <CpLegende L={T.legendes} c={r.couleur} />
    {!T.n ? <p className="muted">Aucun produit retenu : changez les filtres ou cochez des produits.</p>
      : r.forme === 'tableau' ? <LpTableau T={T} /> : r.forme === 'rubriques' ? <LpRubriques T={T} />
        : T.groupes.map((g) => (<div key={g.cle}><LpTitreGroupe g={g} /><div className={r.forme === 'affiche' ? 'lp-affiches' : 'lp-vignettes'} style={r.forme === 'vignettes' ? { gridTemplateColumns: `repeat(${r.colonnes}, minmax(0, 1fr))` } : undefined}>{g.lignes.map((l) => <LpCarte key={l.id} T={T} l={l} affiche={r.forme === 'affiche'} />)}</div></div>))}
    {r.urgence.trim() ? <div className="lp-urgence pdf-blk" data-lp-urgence="" translate={r.urgence.trim() === LP_URGENCE_DEFAUT ? undefined : 'no'}>{r.urgence.trim()}</div> : null}
    <div className="lp-pied pdf-blk" data-lp-pied="">{pied.map((x, i) => <span key={i} translate={i === 0 && r.reference.trim() ? 'no' : undefined}>{x}</span>)}<span>En cas de doute, la fiche de données de sécurité du fournisseur fait foi.</span></div>
  </div>);
}

/* ---------- réglages ---------- */
// rubrique repliable avec son résumé
const LpSec = ({ id, titre, resume, children }) => (<details className="imp-panneau no-print" data-lp-sec={id}><summary><span>{titre}</span><span className="imp-resume">{resume}</span></summary><div className="lp-sec-c">{children}</div></details>);
function LpDonnees({ dom, r, set }) {
  const D = LP_CHAMPS[dom]; const choisis = r.champs.map((id) => lpChampDef(dom, id)); const reste = D.filter((c) => !r.champs.includes(c[0]));
  const bouger = (i, k) => { const L = r.champs.slice(); const j = i + k; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; set({ champs: L }); };
  return (<div className="grid gap-4 md:grid-cols-2">
    <div><div className="lbl mb-1">Imprimées, dans cet ordre</div><ul className="lp-ordre" data-lp-champs={r.champs.join(',')}>{choisis.map((c, i) => (<li key={c.id} data-lp-champ={c.id}>
      <span className="min-w-0 flex-1"><Check checked onChange={() => set({ champs: r.champs.filter((x) => x !== c.id) })} disabled={c.id === 'nom'} label={c.label} /></span>
      <Btn size="sm" disabled={i === 0} onClick={() => bouger(i, -1)} aria-label={`Monter : ${c.label}`} data-lp-monter={c.id}>↑</Btn><Btn size="sm" disabled={i === choisis.length - 1} onClick={() => bouger(i, 1)} aria-label={`Descendre : ${c.label}`} data-lp-descendre={c.id}>↓</Btn></li>))}</ul></div>
    <div><div className="lbl mb-1">À ajouter</div>{reste.length ? <div className="flex flex-wrap gap-1.5">{reste.map((c) => <Btn key={c[0]} size="sm" onClick={() => set({ champs: [...r.champs, c[0]] })} data-lp-ajouter={c[0]}><span>＋</span> <span>{c[1]}</span></Btn>)}</div> : <p className="help">Toutes les données sont imprimées.</p>}</div>
  </div>);
}
function LpProduitsChoix({ dom, r, set }) {
  const { db } = useApp(); const maint = dom === 'maintenance'; const intr = dom === 'intrants'; const f = r.filtres; const setF = (k, v) => set({ filtres: { ...f, [k]: v } }); const P = lpFiltres(db, dom, r); const n = P.filter((p) => lpCoche(r, p.id)).length;
  const F = lpFournisseurs(db, dom).map((x) => ({ value: x, label: x })); const Q = hygQualifsExploitation(db).map((q) => ({ value: q, label: qLabel(q) }));
  return (<div>
    <div className="mb-3 flex flex-wrap items-center gap-2" data-lp-filtres="">
      {intr ? <SI value={f.famille} onChange={(v) => setF('famille', v)} placeholder="Toutes catégories" className="combo-filtre" options={Object.keys(CATEGORIES).map((k) => ({ value: k, label: CATEGORIES[k] }))} aria-label="Catégorie" /> : maint ? <SI value={f.famille} onChange={(v) => setF('famille', v)} placeholder="Toutes familles" search className="combo-filtre" options={[{ value: 'maintenance', label: 'Produit de maintenance' }, { value: 'consommable', label: 'Consommable de production' }]} aria-label="Famille" /> : <HygLieuFiltre value={f.lieu} onChange={(v) => setF('lieu', v)} />}
      <SI value={f.nature} onChange={(v) => setF('nature', v)} placeholder={intr ? 'Toutes familles' : 'Toutes natures'} search className="combo-filtre" options={intr ? lpFamillesIntrants().map(([value, label]) => ({ value, label })) : hygOpts(maint ? PMAINT_NATURES : HYG_TYPES, f.nature)} aria-label={intr ? 'Famille' : 'Nature'} />
      {F.length ? <SI value={f.fournisseur} onChange={(v) => setF('fournisseur', v)} placeholder="Tous fournisseurs" search className="combo-filtre" options={F} aria-label="Fournisseur" /> : null}
      {Q.length ? <SI value={f.rev} onChange={(v) => setF('rev', v)} placeholder="Toutes revendications" search className="combo-filtre" options={Q} aria-label="Autorisés pour la revendication" /> : null}
      {maint || intr ? <Check checked={f.stock} onChange={(v) => setF('stock', v)} label="En stock seulement" /> : null}
      <Check checked={f.inactifs} onChange={(v) => setF('inactifs', v)} label={maint || intr ? 'Inclure les inactifs' : 'Inclure les archivés'} />
    </div>
    <div className="mb-2 flex flex-wrap items-center gap-2 text-sm"><b data-lp-compte={n}>{`${n} produit(s) sur ${P.length}`}</b>
      <Btn size="sm" onClick={() => set({ ids: null, exclus: [] })} disabled={!Array.isArray(r.ids) && !r.exclus.length} data-lp-tout="">Tout cocher</Btn><Btn size="sm" onClick={() => set({ ids: [], exclus: [] })} disabled={!n} data-lp-aucun="">Tout décocher</Btn>
      <span className="help">{Array.isArray(r.ids) ? 'Seulement les produits cochés.' : 'Un nouveau produit qui passe les filtres s’ajoute d’office.'}</span></div>
    <div className="lp-choix">{P.map((p) => <span key={p.id} data-lp-choix={p.id}><Check checked={lpCoche(r, p.id)} onChange={(v) => set(lpCocher(r, p.id, v))} label={<span translate="no">{lpNom(p)}</span>} /></span>)}{!P.length ? <p className="help">Aucun produit ne correspond.</p> : null}</div>
  </div>);
}
function LpModeleSheet({ dom, courant, reglage, onClose, onFait }) {
  const { db, uid } = useApp(); const act = useActFiche(); const [nom, setNom] = useState(courant && !courant.pret ? courant.nom : ''); const cle = (t) => norm(String(t || '')).trim();
  const meme = nom.trim() ? lpModelesExpl(db, dom).find((m) => cle(m.nom) === cle(nom)) || null : null;
  const ok = () => { const r = act((d) => lpModeleSave(d, dom, { nom, reglage }, meme ? meme.id : null, uid), meme ? 'Modèle mis à jour.' : 'Modèle enregistré.'); if (r && r.ok) { onFait(r.id); onClose(); } };
  return (<Sheet title="Enregistrer comme modèle" sub="Pour toute l’équipe" onClose={onClose} footer={<><Btn onClick={onClose}>Annuler</Btn><Btn kind="primary" onClick={ok} data-lp-modele-ok="">{meme ? 'Mettre à jour le modèle' : 'Enregistrer le modèle'}</Btn></>}>
    <Field label="Nom du modèle" champ="nom" help="Forme, données, produits, couleurs, titre et mise en page sont gardés. Un modèle qui porte déjà ce nom est mis à jour."><input className="inp" value={nom} maxLength={LP_NOM_MAX} onChange={(e) => setNom(e.target.value)} aria-label="Nom du modèle" data-lp-modele-nom="" /></Field>
  </Sheet>);
}

/* ---------- fenêtre ---------- */
function ListeProduitsSheet({ dom, filtres, onClose }) {
  const { db, act, confirm, toast, uid } = useApp(); const peut = lpPeutEnregistrer(db, uid, dom); const M = lpModeles(db, dom);
  const [mid, setMid] = useState(() => { const k = lpPrefLire(dom); return M.some((m) => m.id === k) ? k : M[0].id; }); const cour = M.find((m) => m.id === mid) || M[0];
  const [r, setR0] = useState(() => { const x = cour.reglage; const f = Object.fromEntries(Object.entries(filtres || {}).filter(([, v]) => v)); return Object.keys(f).length ? lpReglageNorm(dom, { ...x, filtres: { ...x.filtres, ...f } }) : x; });
  const set = (patch) => setR0((x) => lpReglageNorm(dom, { ...x, ...patch })); const modifie = !lpEgal(dom, r, cour.reglage); const [nomme, setNomme] = useState(false);
  const [vue, setVue] = useState(r); useEffect(() => { const t = setTimeout(() => setVue(r), 150); return () => clearTimeout(t); }, [r]); // aperçu suivi après une pause : la mesure de la page est lourde
  const choisir = (m) => { setMid(m.id); lpPrefEcrire(dom, m.id); setR0(m.reglage); setVue(m.reglage); };
  const T = useMemo(() => lpListe(db, dom, vue), [db, dom, vue]); const ref = useRef(null); const boite = useRef(null); const titre = lpTitre(dom, vue);
  const { miseEnPage, ...contenu } = vue; const large = vue.forme === 'tableau' && vue.champs.length > 6;
  const mp = useMiseEnPage('liste', ref, boite, vue.forme, large ? 'paysage' : 'portrait', titre, { reg: r.miseEnPage, set: (fn) => setR0((x) => lpReglageNorm(dom, { ...x, miseEnPage: fn(x.miseEnPage) })), contenu: JSON.stringify(contenu) });
  const fichier = `${nomFichierPropre(titre).toLowerCase().replace(/\s+/g, '-')}-${todayISO()}`; const out = useReportOutput(ref, fichier, { orientation: large ? 'paysage' : 'portrait', ...mp.sortie });
  // textes de l'application traduits dans le fichier, données laissées telles quelles
  const table = () => { const X = lpTable(db, dom, r); return { ...X, headers: X.headers.map((h) => traduire(h)), rows: X.rows.map((l) => l.map((c, i) => (X.natures[i] === 'd' ? c : traduireAffiche(String(c), LANGUE)))) }; };
  const csv = async () => { const X = table(); const x = await saveFile(`${fichier}.csv`, toCSV([X.headers, ...X.rows]), 'text/csv'); if (x.ok) toast('Fichier CSV enregistré.'); else if (!x.declined) toast(failMsg(x), 'bad'); };
  const [planche, setPlanche] = useState(false);
  const excel = async () => { const X = table();
    // 0.182.0-alpha.1 : couleurs de la liste gardées dans le fichier (fond de la ligne, ou de la seule colonne du nom)
    if (r.couleur.param && (X.fonds.some(Boolean) || (X.bandes || []).some(Boolean))) { const F = [{ nom: traduire('Liste'), titres: X.headers, lignes: X.rows, fonds: X.fonds, ...(X.bandeau ? { colonne: X.colNom } : {}), ...(X.bandes ? { bandes: X.bandes, colonneBande: X.colNom } : {}) }, ...X.legendes.map((g) => ({ nom: traduire(X.legendes.length > 1 ? (g.role === 'bandeau' ? 'Couleurs du bandeau' : 'Couleurs du fond') : 'Couleurs'), titres: [traduire(g.titre)], lignes: g.valeurs.map((v) => [traduire(v.label)]), fonds: g.valeurs.map((v) => (g.role === 'bandeau' ? v.couleur : cpFond(v.couleur))) })), { nom: traduire('Informations'), titres: [traduire('Information'), traduire('Valeur')], lignes: lpInfos(dom, r, X.n).map(([a, b]) => [traduire(a), b]) }]; const x = await saveFile(`${fichier}.xlsx`, xlsxCouleurs(F), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); if (x.ok) toast('Fichier Excel enregistré, avec ses couleurs.'); else if (!x.declined) toast(failMsg(x), 'bad'); return undefined; }
    return exportWorkbook([{ id: 'liste', title: traduire('Liste'), headers: X.headers, rows: X.rows }, { id: 'infos', title: traduire('Informations'), headers: [traduire('Information'), traduire('Valeur')], rows: lpInfos(dom, r, X.n).map(([a, b]) => [traduire(a), b]) }], `${fichier}.xlsx`, toast); };
  const maj = () => act((d) => lpModeleSave(d, dom, { nom: cour.nom, reglage: r }, cour.id, uid), 'Modèle mis à jour.');
  const suppr = async () => { if (!(await confirm({ title: `Supprimer le modèle « ${cour.nom} » ?`, body: 'Il est retiré pour toute l’équipe. Vos produits ne changent pas.', ok: 'Supprimer', danger: true }))) return; const x = act((d) => lpModeleDelete(d, cour.id), 'Modèle supprimé.'); if (x && x.ok) choisir(M[0]); };
  const nCh = r.champs.length; const G = LP_GROUPES[dom]; const nP = lpFiltres(db, dom, r).filter((p) => lpCoche(r, p.id)).length;
  return (
    <Sheet wide title={dom === 'intrants' ? 'Liste des intrants' : dom === 'maintenance' ? 'Liste des produits de maintenance' : 'Liste des produits d’hygiène'} sub="Choisissez un modèle, adaptez-le, puis imprimez ou téléchargez la liste." onClose={onClose}
      footer={<><Btn onClick={onClose} className="mr-auto">Fermer</Btn><Btn onClick={excel} disabled={!nP} data-lp-excel="">⬇ Exporter (Excel)</Btn><Btn onClick={csv} disabled={!nP} data-lp-csv="">⬇ Exporter (CSV)</Btn><BoutonsSortie out={out} /></>}>
      <div className="mb-3" data-lp={dom}><div className="lbl mb-1">Modèle de liste</div>
        <div className="imp-choix" role="radiogroup" aria-label="Modèle de liste">{M.map((m) => <Btn key={m.id} size="sm" kind={m.id === cour.id ? 'primary' : undefined} role="radio" aria-checked={m.id === cour.id} onClick={() => choisir(m)} data-lp-modele={m.id} translate={m.pret ? undefined : 'no'}>{m.nom}</Btn>)}</div>
        <div className="mt-2 flex flex-wrap items-center gap-2">{modifie ? <span data-lp-modifie=""><Chip tone="warn">modèle adapté pour cette liste</Chip></span> : null}
          {modifie ? <Btn size="sm" onClick={() => choisir(cour)} data-lp-reprendre="">↺ Reprendre le modèle</Btn> : null}
          {peut && modifie && !cour.pret ? <Btn size="sm" kind="primary" onClick={maj} data-lp-modele-maj="">💾 Mettre à jour ce modèle</Btn> : null}
          {peut ? <Btn size="sm" onClick={() => setNomme(true)} data-lp-modele-enregistrer="">💾 Enregistrer comme modèle…</Btn> : null}
          {peut && !cour.pret ? <Btn size="sm" onClick={suppr} data-lp-modele-supprimer="">Supprimer ce modèle…</Btn> : null}</div></div>
      <div className="mb-3"><div className="lbl mb-1">Forme</div><FormeChoix value={r.forme} onChange={(v) => set({ forme: v })} formes={LP_FORMES} />
        {r.forme === 'vignettes' ? <div className="mt-2"><ImpChoix label="Vignettes par ligne" nom="colonnes" value={r.colonnes} options={LP_COLONNES.map((k) => ({ id: k, label: String(k) }))} onChange={(v) => set({ colonnes: v })} /><div className="mt-2 flex flex-wrap items-center gap-2"><Btn size="sm" onClick={() => { if (!r.planche) set({ planche: { ...ETIQ_PERSO_DEFAUT } }); setPlanche(true); }} disabled={!nP} data-lp-planche-ouvrir="">🏷 Planche d’étiquettes autocollantes…</Btn><span className="help">Dimensions exactes de vos planches, plusieurs étiquettes par produit.</span></div></div> : null}</div>
      <LpSec id="donnees" titre="🗂 Données à imprimer" resume={`${nCh} donnée(s)`}><LpDonnees dom={dom} r={r} set={set} /></LpSec>
      <LpSec id="produits" titre="🧪 Produits" resume={`${nP} produit(s)`}><LpProduitsChoix dom={dom} r={r} set={set} />
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-3"><ImpChoix label="Regrouper" nom="groupe" value={r.groupe} options={G.map(([id, label]) => ({ id, label }))} onChange={(v) => set({ groupe: v })} /><ImpChoix label="Trier" nom="tri" value={r.tri} options={LP_TRIS.map(([id, label]) => ({ id, label }))} onChange={(v) => set({ tri: v })} /></div></LpSec>
      <CpSec dom={dom} c={r.couleur} set={(v) => set({ couleur: v })} produits={T.groupes.flatMap((g) => g.lignes.map((l) => l.p)).filter((p, i, L) => L.indexOf(p) === i)} />
      <LpSec id="textes" titre="✍ Titre, consignes et pied" resume={r.titre.trim() || r.consignes.trim() || r.reference.trim() ? 'personnalisés' : 'par défaut'}>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Titre"><TI value={r.titre} onChange={(v) => set({ titre: v })} maxLength={LP_TITRE_MAX} placeholder={LP_TITRES[dom]} data-lp-titre="" /></Field>
          <Field label="Urgences (en gros, en bas de la liste)"><TI value={r.urgence} onChange={(v) => set({ urgence: v })} maxLength={LP_URGENCE_MAX} placeholder={LP_URGENCE_DEFAUT} data-lp-urgence-champ="" /></Field>
          <Field label="Consignes (en tête de la liste)" className="md:col-span-2"><TA value={r.consignes} onChange={(v) => set({ consignes: v })} rows={3} maxLength={LP_CONSIGNES_MAX} data-lp-consignes-champ="" /></Field>
          <Field label="Référence du document"><TI value={r.reference} onChange={(v) => set({ reference: v })} maxLength={LP_PIED_MAX} data-lp-reference="" /></Field>
          <Field label="Version"><TI value={r.version} onChange={(v) => set({ version: v })} maxLength={LP_PIED_MAX} data-lp-version="" /></Field>
          <Check checked={r.logo} onChange={(v) => set({ logo: v })} label="Logo en tête de la liste" /></div></LpSec>
      <MiseEnPagePanneau mp={mp} />
      <div className="fiche-scroll" ref={boite}><div className="imp-apercu" data-imp-apercu=""><div ref={ref} className={cx('report', 'lp', ...mp.classes)} style={mp.style} data-lp-rapport={vue.forme}><LpRapport T={T} noir={mp.noir} /></div><MiseEnPageReperes calc={mp.calc} /></div></div>
      {lpA(T, 'qr') ? <QrAdresse className="mt-3" /> : null}
      {planche ? <LpPlancheSheet T={T} r={r} set={set} fichier={fichier} onClose={() => setPlanche(false)} /> : null}
      {nomme ? <LpModeleSheet dom={dom} courant={cour} reglage={r} onClose={() => setNomme(false)} onFait={(id) => { setMid(id); lpPrefEcrire(dom, id); }} /> : null}
    </Sheet>
  );
}
// bouton des deux catalogues
function ListeProduitsBtn({ dom, filtres, disabled }) {
  const [ouvert, setOuvert] = useState(false);
  return <><Btn disabled={disabled} onClick={() => setOuvert(true)} data-liste-produits={dom}>🖨 Imprimer ou télécharger la liste</Btn>{ouvert ? <ListeProduitsSheet dom={dom} filtres={filtres} onClose={() => setOuvert(false)} /> : null}</>;
}
// fiche d'un produit de maintenance ouverte seule (par son QR code) : modifier et mouvement de stock à portée
function MaintProduitFicheSeule({ id, onClose }) {
  const [ed, setEd] = useState(false); const [mv, setMv] = useState(null);
  return <><MaintProduitFiche id={id} onClose={onClose} onModifier={() => setEd(true)} onMouv={(o) => setMv(o)} />{ed ? <MaintProduitForm id={id} onClose={() => setEd(false)} /> : null}{mv ? <MaintMouvForm produitId={mv.produitId} id={mv.id} onClose={() => setMv(null)} /> : null}</>;
}
