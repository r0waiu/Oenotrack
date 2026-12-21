/* ============ DÉGUSTATION — FICHES PERSONNALISABLES ET DEUX NIVEAUX (0.122.0-alpha.1) ============
   - choix du dégustateur : « Fiche simplifiée » (vignerons) ou « Fiche expert » (panel), retenu sur l'appareil (FT_NIVEAU_CLE) ;
   - saisie de tout critère d'une fiche : échelle à crans (couleurs choisies : nuancier), nombre, oui / non, choix dans une liste, texte ;
   - Dégustation › Réglages › « Fiches de dégustation » : fiches d'origine à copier, fiches de l'exploitation (créer, modifier, copier,
     supprimer, exporter, importer) ; éditeur en quatre onglets (contenu, notation, descripteurs, présentation) avec un aperçu des deux
     fiches. Moteur : 16zm-degustation-fiches.js. */
const ftNiveauMemoLire = () => { try { const o = JSON.parse(localStorage.getItem(FT_NIVEAU_CLE) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
const ftNiveauMemoEcrire = (cle, v) => { try { const o = ftNiveauMemoLire(); o[cle] = v; localStorage.setItem(FT_NIVEAU_CLE, JSON.stringify(o)); } catch (e) { /* stockage plein : choix pour cette page seulement */ } };
// choix de la fiche par le dégustateur
function FtNiveauChoix({ niveau, onChange, lect }) {
  return (<div className="ft-niveau no-print mb-3" role="radiogroup" aria-label="Fiche de dégustation" data-dg-niveau-fiche={niveau}>
    {FT_NIVEAUX.map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={niveau === v} disabled={lect} className={cx('ft-niveau-btn', niveau === v && 'on')} onClick={() => onChange(v)} data-dg-niveau-choix={v}>
      <b>{v === 'simple' ? `🍇 ${l}` : `🔬 ${l}`}</b><span className="text-xs text-ink2">{FT_NIVEAUX_AIDE[v]}</span></button>)}
  </div>);
}
// intensité de chaque arôme coché (fiche expert) : trois crans
function DgIntensites({ value, aromes, lect, onChange }) {
  const v = value || {};
  return (<div className="dg-intensites mt-2" data-dg-intensites={aromes.length}><span className="lbl">Intensité de chaque arôme</span>
    {aromes.map((k) => <div key={k} className="flex flex-wrap items-center gap-1.5 py-0.5" data-dg-intensite={k}><span className="text-sm" translate="no" style={{ minWidth: 120 }}>{k.split(':').slice(1).join(':')}</span>
      {[[1, 'Faible'], [2, 'Moyenne'], [3, 'Forte']].map(([n, l]) => <button key={n} type="button" className={cx('dg-cran', v[k] === n && 'on')} aria-pressed={v[k] === n} disabled={lect} onClick={() => { const o = { ...v }; if (o[k] === n) delete o[k]; else o[k] = n; onChange(o); }} data-dg-intensite-niveau={n}>{l}</button>)}</div>)}
  </div>);
}
// un critère de la fiche (hors arômes, altérations, note, commentaire et avis)
function DgCritereSaisie({ c, ech, f, set, lect }) {
  const v = f.valeurs[c.id]; const ch = (x) => { const n = { ...f.valeurs }; if (x == null || x === '' || (Array.isArray(x) && !x.length)) delete n[c.id]; else n[c.id] = x; set({ valeurs: n }); };
  const lab = `${c.label}${c.obligatoire ? ' *' : ''}`; const aide = c.aide ? <p className="help">{c.aide}</p> : null;
  if (c.niveaux) return <Group label={lab} champ={`valeurs.${c.id}`}><DgCritereEchelle c={c} ech={ech} f={f} set={set} lect={lect} />{aide}</Group>;
  if (c.type === 'texte') return <Field label={lab} champ={`valeurs.${c.id}`} help={c.aide || undefined}><TI value={v || ''} disabled={lect} onChange={ch} data-dg-texte={c.id} /></Field>;
  if (c.type === 'texteLong') return <Field label={lab} className="dg-large" champ={`valeurs.${c.id}`} help={c.aide || undefined}><TA rows={2} value={v || ''} disabled={lect} onChange={ch} data-dg-texte={c.id} /></Field>;
  if (c.type === 'nombre') return <Field label={`${lab}${c.unite ? ` (${c.unite})` : ''}`} champ={`valeurs.${c.id}`} help={c.aide || (c.min != null || c.max != null ? `Entre ${c.min == null ? '—' : fmt(c.min)} et ${c.max == null ? '—' : fmt(c.max)}.` : undefined)}><NI value={v == null ? '' : String(v)} disabled={lect} onChange={ch} aria-label={c.label} data-dg-nombre={c.id} style={{ maxWidth: 160 }} /></Field>;
  if (c.type === 'ouinon') return <Group label={lab} champ={`valeurs.${c.id}`}><div className="flex gap-1.5" role="radiogroup" aria-label={c.label} data-dg-ouinon={c.id}>{[[true, 'Oui'], [false, 'Non']].map(([x, l]) => <button key={l} type="button" role="radio" aria-checked={v === x} disabled={lect} className={cx('dg-cran', v === x && 'on')} onClick={() => ch(v === x ? null : x)} data-dg-ouinon-choix={x ? 'oui' : 'non'}>{l}</button>)}</div>{aide}</Group>;
  if (c.type === 'choix') { const sel = c.multiple ? (Array.isArray(v) ? v : []) : v; const on = (i) => (c.multiple ? sel.includes(i) : sel === i);
    const clic = (i) => (c.multiple ? ch(on(i) ? sel.filter((x) => x !== i) : [...sel, i].sort((a, b) => a - b)) : ch(on(i) ? null : i));
    return <Group label={lab} champ={`valeurs.${c.id}`}><div className="flex flex-wrap gap-1.5" role="group" aria-label={c.label} data-dg-choix={c.id}>{c.options.map((o, i) => <button key={i} type="button" aria-pressed={on(i)} disabled={lect} className={cx('opr-tog', on(i) && 'on')} onClick={() => clic(i)} data-dg-choix-option={i} translate="no">{o}</button>)}</div>{aide}</Group>; }
  return null;
}
/* ---------- Dégustation › Réglages › Fiches de dégustation ---------- */
const FT_ECH_ACTIONS = { ajout: ['ajoutée', 'ok'], remplacement: ['remplacée', 'warn'], identique: ['identique', undefined], refus: ['refusée', 'bad'] };
// 0.123.0-alpha.1 : fiche proposée pour chaque étape de dégustation (toujours modifiable à la création d'une séance)
function FtEtapesSec() {
  const { db, act } = useApp(); const lect = useLectureSeule('degustation'); const R = degFichesEtapes(db); const F = fichesDegustation(db);
  const regler = (et, v) => act((b) => degFichesEtapesSet(b, { [et]: v }), 'Fiche de l’étape enregistrée.');
  return (<div className="mt-4" data-ft-etapes={Object.keys(R).length}>
    <h4 className="lbl">Fiche proposée pour chaque étape</h4>
    <p className="help mb-2">À la création d’une séance, la fiche de son étape est proposée ; elle reste modifiable dans la séance.</p>
    <div className="ft-liste">{degEtapes(db).map((e) => { const dft = DG_FICHES[e.fiche] ? DG_FICHES[e.fiche].label : ''; return (<div key={e.id} className="ft-ligne" data-ft-etape={e.id}>
      <div><span aria-hidden="true">{`${e.icone} `}</span><b>{e.label}</b>{R[e.id] ? <span className="block text-xs text-ink2">réglée par l’exploitation</span> : null}</div>
      <ListeSelect className="inp" style={{ maxWidth: 280 }} value={R[e.id] || ''} disabled={lect} onChange={(x) => regler(e.id, x.target.value)} aria-label={`Fiche proposée : ${e.label}`} data-ft-etape-fiche={e.id}>
        <option value="">{`Fiche d’origine (${dft})`}</option>
        <optgroup label="Fiches d’origine">{Object.keys(DG_FICHES).filter((k) => k !== e.fiche).map((k) => <option key={k} value={k}>{DG_FICHES[k].label}</option>)}</optgroup>
        {F.length ? <optgroup label="Fiches de l’exploitation">{F.map((x) => <option key={x.id} value={x.id} translate="no">{x.nom}</option>)}</optgroup> : null}
      </ListeSelect></div>); })}</div>
  </div>);
}
function FichesDegustationSec() {
  const { db, uid, act, toast, confirm } = useApp(); const lectM = useLectureSeule('degustation'); const peut = !lectM && dgDroit(db, uid, 'animer'); const verifier = useGarde(); const ref = useRef(null);
  const [edit, setEdit] = useState(null); const [revue, setRevue] = useState(null); const F = fichesDegustation(db);
  const resume = (x) => { const r = ftResume(db, x); return `${r.simple} critère(s) en fiche simplifiée · ${r.expert} en fiche expert · ${r.bareme}`; };
  const suppr = async (x) => { const n = ftUsage(db, x.id); if (await confirm({ title: 'Supprimer cette fiche ?', body: n ? `« ${x.nom} » sert dans ${n} séance(s) : elles gardent leur copie de la fiche.` : `« ${x.nom} » n’a servi dans aucune séance.`, ok: 'Supprimer', danger: true })) act((b) => ftDelete(b, x.id), 'Fiche supprimée.'); };
  const exporter = async () => { const r = await saveFile(`fiches-degustation-${todayISO()}.json`, new Blob([JSON.stringify(ftExporter(db), null, 2)], { type: 'application/json' }), 'application/json'); if (r && r.ok) toast(`Fiches exportées : ${F.length}.`); };
  const onFile = async (e) => { const f0 = e.target.files && e.target.files[0]; e.target.value = ''; if (!f0) return; const [f] = await verifier([f0], 'codification'); if (!f) return;
    let t = ''; try { t = await lectureFichier(f); } catch (er) { toast('Ce fichier ne contient pas de fiches de dégustation d’Œnotrack.', 'bad'); return; }
    const r = ftLire(t); if (!r.ok) { toast(r.msg, 'bad'); return; } setRevue({ data: r.data, nom: f.name }); };
  return (<Sec title="Fiches de dégustation" className="mb-4" data-ft-fiches={F.length} right={<span className="flex flex-wrap gap-1.5">
    {peut ? <Btn kind="primary" onClick={() => setEdit({ nouvelle: ftVide() })} data-ft-nouvelle="">＋ Nouvelle fiche</Btn> : null}
    {F.length ? <Btn onClick={exporter} data-ft-exporter="">⬇ Exporter</Btn> : null}
    {peut ? <><Btn onClick={() => ref.current && ref.current.click()} data-ft-importer="">⬆ Importer…</Btn><input ref={ref} type="file" accept=".json,application/json" className="hidden" onChange={onFile} aria-label="Fichier des fiches de dégustation" data-ft-fichier="" /></> : null}</span>}>
    <Aide id="degustation-fiches" titre="Fiches personnalisées, deux niveaux">{'Une fiche réunit ses rubriques et ses critères : échelles avec vos propres niveaux et vos couleurs, nombres, oui / non, listes, textes ; sa notation ; ses descripteurs ; sa présentation imprimée. Chaque élément est marqué « simplifiée et expert » ou « expert seulement » : le dégustateur choisit sa fiche en l’ouvrant (simplifiée pour les vignerons, expert pour un panel), et les résultats se comparent.'}</Aide>
    <h4 className="lbl mt-2">Fiches d’origine</h4>
    <div className="ft-liste" data-ft-origines="">{Object.keys(DG_FICHES).map((k) => <div key={k} className="ft-ligne" data-ft-origine={k}><div><b>{DG_FICHES[k].label}</b><span className="block text-xs text-ink2">{resume(k)}</span></div>{peut ? <Btn size="sm" onClick={() => setEdit({ nouvelle: ftCopie(db, k) })} data-ft-copier-origine={k}>⧉ Copier pour personnaliser</Btn> : null}</div>)}</div>
    <h4 className="lbl mt-3">Fiches de l’exploitation</h4>
    {F.length ? <div className="ft-liste" data-ft-liste="">{F.map((x) => { const n = ftUsage(db, x.id); return (<div key={x.id} className="ft-ligne" data-ft-fiche={x.id}>
      <div><b translate="no">{x.nom}</b>{x.description ? <span className="block text-sm text-ink2" translate="no">{x.description}</span> : null}<span className="block text-xs text-ink2">{resume(x.id)}{n ? ` · ${n} séance(s)` : ''}</span></div>
      {peut ? <span className="flex flex-wrap gap-1.5"><Btn size="sm" onClick={() => setEdit({ id: x.id })} data-ft-modifier={x.id}>✎ Modifier</Btn><Btn size="sm" onClick={() => setEdit({ nouvelle: ftCopie(db, x.id) })} data-ft-copier={x.id}>⧉ Copier</Btn><Btn size="sm" kind="ghost" className="text-bad" onClick={() => suppr(x)} data-ft-supprimer={x.id}>Supprimer…</Btn></span> : null}
    </div>); })}</div> : <p className="text-sm text-ink2" data-ft-aucune="">Aucune fiche de l’exploitation : copiez une fiche d’origine, ou créez la vôtre.</p>}
    {!peut ? <p className="help mt-2">Les fiches se modifient avec le droit « Créer et animer une séance ».</p> : null}
    <FtEtapesSec />
    {edit ? <FicheTypeEditeur id={edit.id} init={edit.nouvelle} onClose={() => setEdit(null)} /> : null}
    {revue ? <FtImportSheet data={revue.data} nom={revue.nom} onClose={() => setRevue(null)} /> : null}
  </Sec>);
}
function FtImportSheet({ data, nom, onClose }) {
  const { db, uid, act, toast } = useApp(); const L = useMemo(() => ftAnalyser(db, data), [db, data]);
  const [coches, setCoches] = useState(() => new Set(L.filter((l) => l.coche).map((l) => l.cle))); const basc = (c) => setCoches((x) => { const y = new Set(x); if (y.has(c)) y.delete(c); else y.add(c); return y; });
  const n = L.filter((l) => coches.has(l.cle) && ['ajout', 'remplacement'].includes(l.action)).length;
  const importer = () => { const r = act((d) => ftImporter(d, data, [...coches], uid), null); if (r && r.ok) { toast(`Fiches importées : ${r.ajoutees} ajoutée(s), ${r.remplacees} remplacée(s).`); onClose(); } };
  return (<FormSheet title="Importer des fiches de dégustation" sub={`Fichier « ${nom} » : cochez les fiches à ajouter ou à remplacer. Rien n’est changé avant « Importer ».`} onClose={onClose} onSave={importer} saveLabel={`Importer (${n})`} disabled={!n}>
    <div data-ft-revue={L.length}>{L.length ? L.map((l) => { const [t, tone] = FT_ECH_ACTIONS[l.action] || [l.action]; const actif = ['ajout', 'remplacement'].includes(l.action);
      return (<div key={l.cle} className="flex flex-wrap items-center gap-2 py-1" data-ft-ligne={l.cle} data-ft-action={l.action}><Check checked={actif && coches.has(l.cle)} disabled={!actif} onChange={() => basc(l.cle)} label={<span translate="no">{l.nom}</span>} /><Chip tone={tone}>{t}</Chip>{l.motif ? <span className="text-sm text-ink2">{l.motif}</span> : null}</div>); }) : <p className="text-sm text-ink2">Aucune fiche dans ce fichier.</p>}</div>
  </FormSheet>);
}
/* ---------- éditeur d'une fiche type ---------- */
const FT_ONGLETS = [['contenu', '📋 Contenu'], ['notation', '★ Notation'], ['descripteurs', '🌿 Descripteurs'], ['presentation', '🖨 Présentation']];
const ftNiveauxDefaut = () => [{ label: 'Faible', couleur: '' }, { label: 'Moyen', couleur: '' }, { label: 'Fort', couleur: '' }];
function ftNouveauCritere(type, def) {
  const sp = FT_SPECIAUX.find((t) => t[0] === type); if (sp) return { id: type === 'commentaire' ? 'commentaire' : type, label: sp[1], type, expert: false, obligatoire: false, aide: '' };
  const m = degCritere(type); if (m) return { id: m.id, ref: m.id, label: m.label, type: ftTypeOrigine(m), expert: false, obligatoire: false, aide: '', ...(m.si ? { si: m.si } : {}), ...(m.plus ? { plus: true } : {}) };
  const ids = new Set(def.rubriques.flatMap((r) => r.criteres.map((c) => c.id))); let n = 1; while (ids.has(`c${n}`)) n += 1;
  const lab = (FT_TYPES.find((t) => t[0] === type) || [])[1] || 'Critère';
  return { id: `c${n}`, label: lab, type, expert: false, obligatoire: false, aide: '', ...(type === 'echelle' ? { niveaux: ftNiveauxDefaut() } : {}), ...(type === 'choix' ? { options: ['Choix 1', 'Choix 2'], multiple: false } : {}), ...(type === 'nombre' ? { unite: '', decimales: 1 } : {}) };
}
// 0.123.0-alpha.1 : état de l'éditeur sans la copie f.conditions (conditions portées par les critères seulement : une condition retirée ne revient pas)
function FicheTypeEditeur({ id, init, onClose }) {
  const { db, uid } = useApp(); const actF = useActFiche(); const f0 = id ? ftDe(db, id) : null;
  const [f, setF] = useState(() => { const x = JSON.parse(JSON.stringify(ftAvecConditions(f0 ? ftInstantane(f0) : init || ftVide()))); delete x.conditions; return x; }); const [onglet, setOnglet] = useState('contenu'); const [ouvert, setOuvert] = useState(''); const [apercu, setApercu] = useState('');
  const maj = (fn) => setF((x) => { const y = JSON.parse(JSON.stringify(x)); fn(y); return y; });
  const enregistrer = () => { const r = actF((b) => ftSave(b, f, id || null, uid), id ? 'Fiche modifiée.' : 'Fiche créée.'); if (r && r.ok) onClose(); };
  const bouge = (L, i, k) => { const j = i + k; if (j < 0 || j >= L.length) return; const t = L[i]; L[i] = L[j]; L[j] = t; };
  const presents = new Set(f.rubriques.flatMap((r) => r.criteres.map((c) => c.ref || c.id)));
  const origines = DG_RUBRIQUES.flatMap((r) => r.criteres).filter((c) => !c.ancien && !['aromes', 'defauts', 'note', 'commentaire', 'decision'].includes(c.id) && !presents.has(c.id));
  const ajouter = (i, v) => { if (!v) return; maj((y) => { y.rubriques[i].criteres.push(ftNouveauCritere(v, y)); }); };
  const contenu = (<div data-ft-contenu="">
    {f.rubriques.map((r, i) => (<div key={i} className="ft-rubrique" data-ft-rubrique={i}>
      <div className="flex flex-wrap items-center gap-1.5">
        <ListeSelect className="inp" style={{ width: 64 }} value={r.icone || '◉'} onChange={(e) => maj((y) => { y.rubriques[i].icone = e.target.value; })} aria-label={`Icône de la rubrique ${i + 1}`}>{FT_ICONES.map((x) => <option key={x} value={x}>{x}</option>)}</ListeSelect>
        <input className="inp" style={{ maxWidth: 260 }} value={r.label} onChange={(e) => maj((y) => { y.rubriques[i].label = e.target.value; })} aria-label={`Nom de la rubrique ${i + 1}`} data-champ={`rubriques.${i}.label`} data-ft-rubrique-nom={i} />
        <FtPastille expert={r.expert} onClick={() => maj((y) => { y.rubriques[i].expert = !y.rubriques[i].expert; })} data={{ 'data-ft-rubrique-niveau': i }} />
        <span className="ml-auto flex gap-1"><Btn size="sm" kind="ghost" onClick={() => maj((y) => bouge(y.rubriques, i, -1))} aria-label="Monter la rubrique" disabled={!i}>↑</Btn><Btn size="sm" kind="ghost" onClick={() => maj((y) => bouge(y.rubriques, i, 1))} aria-label="Descendre la rubrique" disabled={i === f.rubriques.length - 1}>↓</Btn><Btn size="sm" kind="ghost" className="text-bad" onClick={() => maj((y) => { y.rubriques.splice(i, 1); })} aria-label="Retirer la rubrique" data-ft-rubrique-retirer={i}>✕</Btn></span>
      </div>
      <input className="inp mt-1 text-sm" value={r.aide || ''} onChange={(e) => maj((y) => { y.rubriques[i].aide = e.target.value; })} placeholder="Aide affichée sous le titre (facultatif)" aria-label={`Aide de la rubrique ${i + 1}`} />
      <div className="mt-2">{r.criteres.map((c, j) => { const k = `${i}:${j}`; const tlab = ((FT_TYPES.find((t) => t[0] === c.type) || FT_SPECIAUX.find((t) => t[0] === c.type)) || [])[1] || c.type;
        return (<div key={k} className="ft-critere" data-ft-critere={k} data-ft-critere-type={c.type}>
          <div className="flex flex-wrap items-center gap-1.5">
            <input className="inp" style={{ maxWidth: 240 }} value={c.label} onChange={(e) => maj((y) => { y.rubriques[i].criteres[j].label = e.target.value; })} aria-label={`Nom du critère ${j + 1}`} data-champ={`rubriques.${i}.criteres.${j}.label`} data-ft-critere-nom={k} />
            <Chip>{tlab}</Chip>{c.ref ? <Chip tone="info">d’origine</Chip> : null}{ftCondNorm(c.cond) ? <Chip tone="accent" data-ft-conditionnel={k} title={ftCondTexte(f, c.cond)}>conditionnel</Chip> : null}
            <FtPastille expert={c.expert} onClick={() => maj((y) => { y.rubriques[i].criteres[j].expert = !y.rubriques[i].criteres[j].expert; })} data={{ 'data-ft-critere-niveau': k }} />
            <Check checked={!!c.obligatoire} onChange={(v) => maj((y) => { y.rubriques[i].criteres[j].obligatoire = v; })} label="Obligatoire" />
            <span className="ml-auto flex gap-1"><Btn size="sm" onClick={() => setOuvert(ouvert === k ? '' : k)} aria-expanded={ouvert === k} data-ft-critere-detail={k}>✎ Réglages</Btn><Btn size="sm" kind="ghost" onClick={() => maj((y) => bouge(y.rubriques[i].criteres, j, -1))} aria-label="Monter le critère" disabled={!j}>↑</Btn><Btn size="sm" kind="ghost" onClick={() => maj((y) => bouge(y.rubriques[i].criteres, j, 1))} aria-label="Descendre le critère" disabled={j === r.criteres.length - 1}>↓</Btn><Btn size="sm" kind="ghost" className="text-bad" onClick={() => maj((y) => { y.rubriques[i].criteres.splice(j, 1); })} aria-label="Retirer le critère" data-ft-critere-retirer={k}>✕</Btn></span>
          </div>
          {ouvert === k ? <FtCritereDetail c={c} def={f} chemin={`rubriques.${i}.criteres.${j}`} onChange={(fn) => maj((y) => fn(y.rubriques[i].criteres[j]))} /> : null}
        </div>); })}</div>
      <div className="mt-1 flex flex-wrap gap-1.5">
        <ListeSelect className="inp" style={{ maxWidth: 260 }} value="" onChange={(e) => ajouter(i, e.target.value)} aria-label={`Ajouter un critère à la rubrique ${i + 1}`} data-ft-ajouter={i}>
          <option value="">＋ Ajouter un critère…</option>
          <optgroup label="Vos critères">{FT_TYPES.map(([t, l]) => <option key={t} value={t}>{l}</option>)}</optgroup>
          <optgroup label="Éléments de la fiche">{FT_SPECIAUX.filter(([t]) => !presents.has(t === 'commentaire' ? 'commentaire' : t)).map(([t, l]) => <option key={t} value={t}>{l}</option>)}</optgroup>
          {origines.length ? <optgroup label="Critères d’origine">{origines.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</optgroup> : null}
        </ListeSelect></div>
    </div>))}
    <Btn onClick={() => maj((y) => { y.rubriques.push({ id: '', label: 'Nouvelle rubrique', icone: '◉', aide: '', expert: false, criteres: [] }); })} data-ft-rubrique-ajouter="">＋ Rubrique</Btn>
  </div>);
  const B = f.bareme || { total: 20, parties: [] };
  const notation = (<div data-ft-notation="">
    <Field label="Note maximale" champ="bareme.total"><NI value={String(B.total)} onChange={(v) => maj((y) => { y.bareme.total = v; })} aria-label="Note maximale" data-ft-total="" style={{ maxWidth: 140 }} /></Field>
    <Group label="Parties notées (fiche expert)" champ="bareme.parties">{(B.parties || []).map((p, i) => <div key={i} className="flex flex-wrap items-center gap-1.5 py-0.5" data-ft-partie={i}>
      <input className="inp" style={{ maxWidth: 220 }} value={p.label} onChange={(e) => maj((y) => { y.bareme.parties[i].label = e.target.value; })} aria-label={`Nom de la partie ${i + 1}`} data-champ={`bareme.parties.${i}.label`} />
      <NI value={String(p.max)} onChange={(v) => maj((y) => { y.bareme.parties[i].max = v; })} aria-label={`Note maximale de la partie ${i + 1}`} style={{ maxWidth: 100 }} data-champ={`bareme.parties.${i}.max`} />
      <Btn size="sm" kind="ghost" className="text-bad" onClick={() => maj((y) => { y.bareme.parties.splice(i, 1); })} aria-label="Retirer la partie">✕</Btn></div>)}
      <Btn size="sm" onClick={() => maj((y) => { y.bareme.parties = [...(y.bareme.parties || []), { id: '', label: 'Partie', max: 5 }]; })} data-ft-partie-ajouter="">＋ Partie</Btn></Group>
    <p className="help">{(B.parties || []).length ? `Fiche expert : une note par partie, additionnées (${fmt((B.parties || []).reduce((a, p) => a + num(p.max), 0))} / ${fmt(num(B.total))}). Fiche simplifiée : une note globale.` : 'Une note globale, dans les deux fiches.'}</p>
  </div>);
  const familles = (cle, avecCause) => { const L = f[cle]; const communs = cle === 'aromes' ? degAromes(db) : degDefauts(db);
    return (<Group label={cle === 'aromes' ? 'Arômes' : 'Altérations'} champ={cle}><div className="flex flex-wrap gap-1.5 mb-2" role="radiogroup" aria-label={cle === 'aromes' ? 'Arômes' : 'Altérations'}>
      <button type="button" role="radio" aria-checked={!Array.isArray(L)} className={cx('opr-tog', !Array.isArray(L) && 'on')} onClick={() => maj((y) => { y[cle] = null; })} data-ft-desc-communs={cle}>Listes communes (réglages)</button>
      <button type="button" role="radio" aria-checked={Array.isArray(L)} className={cx('opr-tog', Array.isArray(L) && 'on')} onClick={() => { if (!Array.isArray(L)) maj((y) => { y[cle] = communs.map((x) => ({ id: x.id, label: x.label, descripteurs: x.descripteurs, ...(avecCause ? { cause: x.cause } : {}) })); }); }} data-ft-desc-propres={cle}>Propres à cette fiche</button></div>
      {Array.isArray(L) ? <>{L.map((x, i) => <div key={i} className="ft-famille" data-ft-famille={`${cle}:${i}`}><div className="flex flex-wrap items-center gap-1.5">
        <input className="inp" style={{ maxWidth: 240 }} value={x.label} onChange={(e) => maj((y) => { y[cle][i].label = e.target.value; })} aria-label={`Famille ${i + 1}`} data-champ={`${cle}.${i}.label`} />
        <Check checked={!!x.masque} onChange={(v) => maj((y) => { y[cle][i].masque = v; })} label="Masquée" />
        <Btn size="sm" kind="ghost" className="text-bad" onClick={() => maj((y) => { y[cle].splice(i, 1); })} aria-label="Retirer la famille">✕</Btn></div>
        <TA rows={2} value={(x.descripteurs || []).join(', ')} onChange={(v) => maj((y) => { y[cle][i].descripteurs = v.split(/[,\n]/).map((t) => t.trim()).filter(Boolean); })} placeholder="Descripteurs, séparés par des virgules" aria-label={`Descripteurs de la famille ${i + 1}`} data-ft-descripteurs={`${cle}:${i}`} />
        {avecCause ? <input className="inp mt-1 text-sm" value={x.cause || ''} onChange={(e) => maj((y) => { y[cle][i].cause = e.target.value; })} placeholder="Cause à rechercher (aide)" aria-label={`Cause de la famille ${i + 1}`} /> : null}</div>)}
        <Btn size="sm" onClick={() => maj((y) => { y[cle].push({ id: '', label: 'Nouvelle famille', descripteurs: [], ...(avecCause ? { cause: '' } : {}) }); })} data-ft-famille-ajouter={cle}>＋ Famille</Btn></> : <p className="help">{`${communs.length} famille(s), réglées dans les réglages de la Dégustation.`}</p>}
    </Group>); };
  const descripteurs = (<div data-ft-descripteurs-onglet="">{familles('aromes', false)}<Check checked={!!f.intensiteDescripteurs} onChange={(v) => maj((y) => { y.intensiteDescripteurs = v; })} label="Fiche expert : intensité de chaque arôme coché (faible, moyenne, forte)" />{familles('defauts', true)}</div>);
  const pr = f.presentation || {};
  const presentation = (<div data-ft-presentation="" className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))' }}>
    <Field label="Titre de la fiche imprimée"><TI value={pr.titre || ''} onChange={(v) => maj((y) => { y.presentation.titre = v; })} placeholder={f.nom || 'Fiche de dégustation'} data-ft-titre="" /></Field>
    <Field label="Couleur de la fiche imprimée" champ="presentation.couleur"><span className="flex items-center gap-2"><input type="color" value={pr.couleur || '#8C6E2F'} onChange={(e) => maj((y) => { y.presentation.couleur = e.target.value; })} aria-label="Couleur de la fiche imprimée" data-ft-couleur="" />{pr.couleur ? <Btn size="sm" kind="ghost" onClick={() => maj((y) => { y.presentation.couleur = ''; })}>Couleur de la charte</Btn> : <span className="text-sm text-ink2">Couleur de la charte</span>}</span></Field>
    <Field label="En-tête (consignes, objectif)" className="dg-large"><TA rows={2} value={pr.entete || ''} onChange={(v) => maj((y) => { y.presentation.entete = v; })} data-ft-entete="" /></Field>
    <Field label="Pied de page" className="dg-large"><TA rows={2} value={pr.pied || ''} onChange={(v) => maj((y) => { y.presentation.pied = v; })} data-ft-pied="" /></Field>
  </div>);
  const r = (() => { try { return ftResume(db, f); } catch (e) { return null; } })();
  return (<Sheet wide title={id ? 'Modifier la fiche de dégustation' : 'Nouvelle fiche de dégustation'} sub={r ? `${r.simple} critère(s) en fiche simplifiée · ${r.expert} en fiche expert` : ''} onClose={onClose}
    footer={<><Btn onClick={onClose}>Annuler</Btn><Btn onClick={() => setApercu('simple')} data-ft-apercu-ouvrir="">👁 Aperçu</Btn><Btn kind="primary" onClick={enregistrer} data-ft-enregistrer="">{id ? '✓ Enregistrer' : '✓ Créer la fiche'}</Btn></>}>
    <div data-ft-editeur={id || 'nouvelle'}>
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }}>
        <Field label="Nom de la fiche" champ="nom"><TI value={f.nom} onChange={(v) => maj((y) => { y.nom = v; })} data-ft-nom="" /></Field>
        <Field label="Fiche proposée par défaut"><ListeSelect className="inp" value={f.niveauDefaut || 'simple'} onChange={(e) => maj((y) => { y.niveauDefaut = e.target.value; })} data-ft-niveau-defaut="">{FT_NIVEAUX.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</ListeSelect></Field>
        <Field label="Description" className="dg-large"><TI value={f.description || ''} onChange={(v) => maj((y) => { y.description = v; })} placeholder="Pour quoi, pour qui (facultatif)" data-ft-description="" /></Field>
      </div>
      <Check checked={!!f.effervescent} onChange={(v) => maj((y) => { y.effervescent = v; })} label="Vins effervescents : critères de la mousse toujours affichés" />
      <div className="mt-3 flex flex-wrap gap-1.5 no-print" role="tablist" aria-label="Parties de la fiche">{FT_ONGLETS.map(([v, l]) => <button key={v} type="button" role="tab" aria-selected={onglet === v} className={cx('subtab', onglet === v && 'on')} onClick={() => setOnglet(v)} data-ft-onglet={v}>{l}</button>)}</div>
      <div className="mt-3">{onglet === 'contenu' ? contenu : onglet === 'notation' ? notation : onglet === 'descripteurs' ? descripteurs : presentation}</div>
    </div>
    {apercu ? <FtApercuSheet def={f} niveau0={apercu} onClose={() => setApercu('')} /> : null}
  </Sheet>);
}
// niveau d'une rubrique ou d'un critère : « simplifiée et expert » ou « expert seulement »
function FtPastille({ expert, onClick, data }) { return <button type="button" className={cx('chip', expert ? 'chip-warn' : 'chip-ok')} onClick={onClick} aria-pressed={!!expert} {...data}>{expert ? '🔬 Expert seulement' : '🍇 Simplifiée et expert'}</button>; }
// réglages d'un critère (selon son type)
function FtCritereDetail({ c, def, chemin, onChange }) {
  const [fam, setFam] = useState('blanc'); const parFam = c.ref === 'teinte' || !!c.parFamille;
  const niv = parFam ? ((c.parFamille || {})[fam] || null) : c.niveaux || null; const base = ftNiveaux(c, fam) || [];
  const setNiv = (L) => onChange((x) => { if (parFam) { x.parFamille = { ...(x.parFamille || {}), [fam]: L }; } else x.niveaux = L; });
  const L = niv || base;
  return (<div className="ft-critere-detail" data-ft-critere-reglages={chemin}>
    <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }}>
      <Field label="Aide affichée sous le critère"><TI value={c.aide || ''} onChange={(v) => onChange((x) => { x.aide = v; })} data-ft-aide={chemin} /></Field>
      <Field label="Afficher"><ListeSelect className="inp" value={c.si || ''} onChange={(e) => onChange((x) => { if (e.target.value) x.si = e.target.value; else delete x.si; })}>{FT_SI.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</ListeSelect></Field>
    </div>
    {c.type === 'echelle' ? <Group label="Niveaux de l’échelle (du plus faible au plus fort)" champ={`${chemin}.${parFam ? `parFamille.${fam}` : 'niveaux'}`}>
      {parFam ? <div className="flex gap-1.5 mb-2" role="radiogroup" aria-label="Famille du vin">{DG_COULEURS.map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={fam === v} className={cx('opr-tog', fam === v && 'on')} onClick={() => setFam(v)} data-ft-famille-vin={v}>{l}</button>)}</div> : null}
      {L.map((n, k) => <div key={k} className="flex flex-wrap items-center gap-1.5 py-0.5" data-ft-niveau={k}>
        <input type="color" value={n.couleur || '#CCCCCC'} onChange={(e) => setNiv(L.map((y, q) => (q === k ? { ...y, couleur: e.target.value } : y)))} aria-label={`Couleur du niveau ${k + 1}`} data-ft-niveau-couleur={k} />
        <input className="inp" style={{ maxWidth: 220 }} value={n.label} onChange={(e) => setNiv(L.map((y, q) => (q === k ? { ...y, label: e.target.value } : y)))} aria-label={`Niveau ${k + 1}`} data-ft-niveau-nom={k} />
        {n.couleur ? <Btn size="sm" kind="ghost" onClick={() => setNiv(L.map((y, q) => (q === k ? { ...y, couleur: '' } : y)))}>Sans couleur</Btn> : null}
        <Btn size="sm" kind="ghost" className="text-bad" onClick={() => setNiv(L.filter((_, q) => q !== k))} aria-label="Retirer le niveau" disabled={L.length <= 2}>✕</Btn></div>)}
      <div className="flex flex-wrap gap-1.5 mt-1"><Btn size="sm" onClick={() => setNiv([...L, { label: `Niveau ${L.length + 1}`, couleur: '' }])} disabled={L.length >= FT_MAX.niveaux} data-ft-niveau-ajouter="">＋ Niveau</Btn>
        {!parFam ? <Check checked={!!c.couleurs} onChange={(v) => onChange((x) => { if (v) x.couleurs = true; else delete x.couleurs; })} label="Afficher les couleurs (nuancier)" /> : null}</div>
      {c.ref && !parFam ? <p className="help">Changer le nombre de niveaux d’un critère d’origine en fait un critère de l’exploitation (ses notes ne se comparent plus à celles de l’échelle d’origine).</p> : null}
    </Group> : null}
    {c.type === 'nombre' ? <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))' }}>
      <Field label="Minimum" champ={`${chemin}.min`}><NI value={c.min == null ? '' : String(c.min)} onChange={(v) => onChange((x) => { x.min = v; })} /></Field>
      <Field label="Maximum" champ={`${chemin}.max`}><NI value={c.max == null ? '' : String(c.max)} onChange={(v) => onChange((x) => { x.max = v; })} /></Field>
      <Field label="Unité"><TI value={c.unite || ''} onChange={(v) => onChange((x) => { x.unite = v; })} /></Field>
      <Field label="Décimales"><ListeSelect className="inp" value={c.decimales == null ? 1 : c.decimales} onChange={(e) => onChange((x) => { x.decimales = Number(e.target.value); })}>{[0, 1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}</ListeSelect></Field></div> : null}
    {def ? <div className="mt-2" data-champ={`${chemin}.cond`}><FcEditeur si={ftCondLire(c.cond) || null} onChange={(si) => onChange((x) => { if (si) x.cond = ftCondEcrire(si); else delete x.cond; })} cibles={ftCondCibles(def)} cleSoi={c.id} types={FT_COND_TYPES} libelles={{ champ: 'Valeur d’un autre critère', revendication: 'Revendication du vin' }} /></div> : null}
    {c.type === 'choix' ? <><Field label="Choix proposés (un par ligne)" champ={`${chemin}.options`}><TA rows={3} value={(c.options || []).join('\n')} onChange={(v) => onChange((x) => { x.options = v.split('\n'); })} data-ft-options={chemin} /></Field><Check checked={!!c.multiple} onChange={(v) => onChange((x) => { x.multiple = v; })} label="Plusieurs choix possibles" /></> : null}
  </div>);
}
// aperçu des deux fiches (rien n'est enregistré)
function FtApercuSheet({ def, niveau0, onClose }) {
  const { db } = useApp(); const [niveau, setNiveau] = useState(niveau0 || 'simple'); const [coul, setCoul] = useState('blanc'); const [f, setF] = useState(dgFicheVide);
  const set = (p) => setF((x) => ({ ...x, ...p })); const ech = { id: 'e1', libelle: 'Vin d’exemple', couleur: coul, effervescent: !!def.effervescent };
  let R0 = []; let B = { total: 20, parties: [] }; try { R0 = ftCriteres(db, def, ech, { niveau }); B = ftBareme(def); if (niveau === 'simple') B = { ...B, parties: [] }; } catch (e) { R0 = []; }
  return (<Sheet wide title={`Aperçu : ${def.nom || 'fiche de dégustation'}`} sub="Essayez la fiche : rien n’est enregistré." onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}>
    <div data-ft-apercu={niveau}>
      <FtNiveauChoix niveau={niveau} onChange={setNiveau} />
      <div className="flex gap-1.5 mb-2" role="radiogroup" aria-label="Couleur du vin d’exemple">{DG_COULEURS.map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={coul === v} className={cx('opr-tog', coul === v && 'on')} onClick={() => setCoul(v)}>{l}</button>)}</div>
      {R0.length ? R0.map((r) => (<section key={r.id} className="dg-rubrique" data-dg-rubrique={r.id}><h3 className="dg-rubrique-t"><span aria-hidden="true">{`${r.icone} `}</span>{r.label}</h3>{r.aide ? <p className="help mb-1">{r.aide}</p> : null}<div className="dg-criteres">
        {r.criteres.map((c) => (c.type === 'aromes' ? <Group key={c.id} label={c.label} className="dg-large"><DgDescripteurs nom="aromes" familles={ftAromes(db, def)} value={f.aromes} onChange={(v) => set({ aromes: v })} vide="Cochez les arômes perçus." exemple="Chercher" /></Group>
          : c.type === 'defauts' ? <Group key={c.id} label={c.label} className="dg-large"><DgDescripteurs nom="defauts" familles={ftDefauts(db, def)} value={f.defauts} onChange={(v) => set({ defauts: v })} vide="Aucune altération cochée." exemple="Chercher" /></Group>
            : c.type === 'note' ? <div key={c.id} className="dg-large"><DgNotes B={B} notes={f.notes} note={f.note} onNotes={(v) => set({ notes: v })} onNote={(v) => set({ note: v })} /></div>
              : c.ftType === 'commentaire' ? <Field key={c.id} label={c.label} className="dg-large"><TA rows={2} value={f.commentaire} onChange={(v) => set({ commentaire: v })} /></Field>
                : c.type === 'decision' ? <Group key={c.id} label={c.label} className="dg-large"><div className="flex flex-wrap gap-1.5">{DG_DECISIONS.map(([id, lb]) => <button key={id} type="button" className={cx('opr-tog', f.decision === id && 'on')} onClick={() => set({ decision: f.decision === id ? '' : id })}>{lb}</button>)}</div></Group>
                  : <DgCritereSaisie key={c.id} c={c} ech={ech} f={f} set={set} />))}</div></section>)) : <Empty>Cette fiche n’a encore aucun critère à ce niveau.</Empty>}
    </div>
  </Sheet>);
}
