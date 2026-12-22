/* ============ PARAMÈTRES › LIEUX › PLANS (0.162.0-alpha.1) : plan du bâtiment importé, lieux dessinés dessus — moteur : 16cq-plans-lieux.js ============
   Fond facultatif (photo, scan ou page d'un PDF, gardé en image dans les documents), rectangles à déplacer, redimensionner, colorer ; un même lieu
   peut être dessiné plusieurs fois (bureaux séparés). Pièces proposées par l'IA à cocher. Indépendant du plan de cuverie. */
const PLAN_IMAGE_COTE = 2400;
// fichier choisi → image JPEG du fond (page voulue d'un PDF) : { file, ratio }
async function planLieuxFond(f, page) {
  let c = null; if (estPdf(f)) await pdfAvecDocument(f, async (doc) => { c = (await renduPage(await doc.getPage(Math.min(doc.numPages, Math.max(1, page || 1))), 150)).canvas; }); else c = await imageCanvas(f);
  const k = Math.min(1, PLAN_IMAGE_COTE / Math.max(c.width, c.height)); if (k < 1) { const n = document.createElement('canvas'); n.width = Math.round(c.width * k); n.height = Math.round(c.height * k); const x = n.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, n.width, n.height); x.drawImage(c, 0, 0, n.width, n.height); c = n; }
  const b = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85)); if (!b) throw new Error('image illisible');
  return { file: new File([b], `${gardeNomPropre(f.name).replace(/\.[a-z0-9]+$/i, '')}.jpg`, { type: 'image/jpeg' }), ratio: c.width / c.height };
}
function PlanLieuxForm({ plan, siteId, onClose }) {
  const { db, uid, toast } = useApp(); const act = useActFiche(); const S = (db.sites || []).filter((s) => s && s.id);
  const [f, setF] = useState({ nom: plan ? plan.nom : '', siteId: plan ? plan.siteId : siteId || (S[0] || {}).id, page: '1' }); const [fic, setFic] = useState(null); const [busy, setBusy] = useState(false); const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const choisir = async (L) => { const x = L[0]; if (!x) return; let n = 1; try { if (estPdf(x)) await pdfAvecDocument(x, async (doc) => { n = doc.numPages; }); } catch (e) { toast('Ce PDF n’a pas pu être ouvert.', 'bad'); return; } setFic({ f: x, n }); set('page', '1'); if (!f.nom.trim()) set('nom', x.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 60)); };
  const save = async () => {
    if (busy) return; const pre = planLieuxSave(JSON.parse(JSON.stringify({ sites: db.sites, plansLieux: db.plansLieux || [], meta: db.meta })), { nom: f.nom, siteId: f.siteId }, plan ? plan.id : null, uid); if (!pre.ok) { ficheErreur(pre); return; }
    let fond = null; let docId = ''; const ancien = plan && plan.docId;
    if (fic) { setBusy(true); try { fond = await planLieuxFond(fic.f, num(f.page)); docId = newDocId(); await docPut(docId, fond.file); } catch (e) { setBusy(false); toast(fond ? await docErreurTexte(e, fic.f.name) : 'Ce plan n’a pas pu être lu.', 'bad'); return; } setBusy(false); }
    const r = act((d) => { const x = planLieuxSave(d, { nom: f.nom, siteId: f.siteId, ...(docId ? { docId, ratio: fond.ratio } : {}) }, plan ? plan.id : null, uid); if (!x.ok || !docId) return x;
      if (ancien) d.docs = (d.docs || []).filter((y) => !y || y.id !== ancien); const y = docMetaAdd(d, { id: docId, nom: fond.file.name, mime: 'image/jpeg', taille: fond.file.size, cat: 'plan', cible: { type: 'planLieux', id: x.id }, garde: gardeResume(GARDE_VERDICTS.get(fic.f)) }); return y.ok ? x : y; }, plan ? 'Plan enregistré.' : 'Plan ajouté.');
    if (r && r.ok) { if (docId && ancien) docDel(ancien).catch(() => { /* déjà absent */ }); onClose(r.id); } else if (docId) docDel(docId).catch(() => { /* déjà absent */ });
  };
  return (<FormSheet title={plan ? 'Modifier le plan' : 'Nouveau plan'} sub="Un plan par niveau, par bâtiment, ou comme vous préférez." onClose={() => onClose(null)} onSave={save} disabled={busy}><div className="space-y-3" data-plan-lieux-form="">
    <Field label="Nom du plan" champ="nom"><TI value={f.nom} onChange={(v) => set('nom', v)} placeholder="Rez-de-chaussée, Cave, Bâtiment B…" aria-label="Nom du plan" /></Field>
    {!plan && S.length > 1 ? <Field label="Site" champ="siteId"><ListeSelect className="inp" value={f.siteId} onChange={(e) => set('siteId', e.target.value)} aria-label="Site du plan">{S.map((s) => <option key={s.id} value={s.id}>{s.nom}</option>)}</ListeSelect></Field> : null}
    <Group label="Plan du bâtiment (facultatif)" help={plan && plan.docId ? 'Un nouveau fichier remplace le fond ; les lieux dessinés gardent leur place.' : 'Photo, scan ou PDF : il sert de fond. Sans fichier, vous dessinez sur un plan vierge.'}>
      <ZoneDepot onFiles={choisir} multiple={false} garde="ia" accept="image/*,.pdf,application/pdf" inputLabel="Fichier du plan" label={fic ? 'Choisir un autre fichier' : 'Importer un plan'} busy={busy} />
      {fic ? <p className="mt-2 text-sm" data-plan-lieux-fichier=""><span translate="no">{fic.f.name}</span></p> : null}
      {fic && fic.n > 1 ? <Field label={`Page du PDF (1 à ${fic.n})`}><input className="inp" style={{ width: 90 }} inputMode="numeric" value={f.page} onChange={(e) => set('page', e.target.value)} aria-label="Page du PDF" /></Field> : null}</Group>
  </div></FormSheet>);
}
// lieu d'un dessin : un lieu existant (zone de nettoyage, local, zone de cave, emplacement) ou un nouveau local
function PlanFormeForm({ plan, forme, rect, onClose }) {
  const { db, uid } = useApp(); const act = useActFiche(); const D = lieuxDessinables(db, plan.siteId); const [f, setF] = useState({ cle: (forme && forme.cle) || '', nom: '', zone: '', couleur: (forme && forme.couleur) || '' }); const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const nv = f.cle === '_nouveau'; const O = [{ value: '_nouveau', label: '＋ Nouveau lieu…' }, ...D.map((x) => ({ value: x.cle, label: `${x.nom} — ${traduire(PLAN_LIEUX_TYPES[x.type])}` }))]; const Z = hygListeItems(db, 'hygZones').filter((z) => !z.masque && z.id !== 'autre');
  const save = () => { const r = act((d) => { let cle = f.cle; if (nv) { const l = lieuLocalSave(d, { label: f.nom, zone: f.zone, siteId: plan.siteId }); if (!l.ok) return l; cle = `local:${l.id}`; } return planFormeSave(d, plan.id, { ...(forme ? { id: forme.id } : rect), cle, couleur: f.couleur }, uid); }, forme ? 'Dessin modifié.' : 'Lieu dessiné sur le plan.'); if (r && r.ok) onClose(r.id); return r; };
  return (<FormSheet title={forme ? 'Lieu dessiné' : 'Quel lieu est-ce ?'} sub="Un même lieu peut être dessiné plusieurs fois : des bureaux séparés restent le même lieu." onClose={() => onClose(null)} onSave={save}><div className="space-y-3" data-plan-forme-form="">
    <Field label="Lieu" champ="cle"><span data-plan-forme-lieu=""><SI value={f.cle} onChange={(v) => set('cle', v)} options={O} placeholder="Choisir un lieu…" aria-label="Lieu dessiné" /></span></Field>
    {nv ? <><Field label="Nom du lieu" champ="label"><TI value={f.nom} onChange={(v) => set('nom', v)} placeholder="Bureaux, Vestiaires…" aria-label="Nom du lieu" /></Field>
      <Field label="Zone de nettoyage" champ="zone"><ListeSelect className="inp" value={f.zone} onChange={(e) => set('zone', e.target.value)} aria-label="Zone de nettoyage du lieu"><option value="">Non précisée</option>{Z.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}</ListeSelect></Field></> : null}
    <Group label="Couleur" help="Sans choix, toutes les parties d’une même zone de nettoyage ont la même couleur."><div className="flex flex-wrap items-center gap-2"><Btn size="sm" kind={f.couleur ? undefined : 'primary'} aria-pressed={!f.couleur} onClick={() => set('couleur', '')}>Selon la zone</Btn>{PLAN_LIEUX_COULEURS.map((c) => <button key={c} type="button" aria-label={`Couleur ${c}`} aria-pressed={f.couleur === c} onClick={() => set('couleur', c)} className="h-8 w-8 rounded-md" style={{ background: c, outline: f.couleur === c ? '3px solid var(--ink)' : '1px solid var(--line)', outlineOffset: 1 }} />)}</div></Group>
  </div></FormSheet>);
}
// image du fond (copie de l'appareil, sinon relue dans le dossier relié)
function usePlanImage(docId) {
  const [x, setX] = useState({ url: '', err: '' });
  useEffect(() => { let u = ''; let fini = false; setX({ url: '', err: '' }); if (!docId) return undefined;
    docGet(docId).then((b) => { if (fini) return; if (!b) { setX({ url: '', err: 'Le fond du plan n’est pas sur cet appareil : il arrivera avec la synchronisation.' }); return; } u = URL.createObjectURL(b); setX({ url: u, err: '' }); }, (e) => { if (!fini) setX({ url: '', err: (e && e.enLigne && e.message) || 'Le fond du plan n’a pas pu être lu.' }); });
    return () => { fini = true; if (u) URL.revokeObjectURL(u); }; }, [docId]);
  return x;
}
function PlanLieuxEditeur({ plan, lect }) {
  const { db, act, uid, toast } = useApp(); const suppr = useSupprimer(); const ia = useIaUsage(); const img = usePlanImage(plan.docId); const ref = useRef(null); const geste = useRef(null);
  const [mode, setMode] = useState(false); const [sel, setSel] = useState(''); const [vif, setVif] = useState(null); const [form, setForm] = useState(null); const [prop, setProp] = useState(null); const [busy, setBusy] = useState(false); const [q, setQ] = useState('');
  const F = (plan.formes || []).filter(Boolean); const cour = F.find((x) => x.id === sel) || null; const D = lieuxDessinables(db, plan.siteId);
  const pos = (e) => { const b = ref.current.getBoundingClientRect(); return { x: Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)), y: Math.min(1, Math.max(0, (e.clientY - b.top) / b.height)) }; };
  const debut = (e, f, quoi) => { if (lect || (e.button != null && e.button > 0)) return; if (f) { e.stopPropagation(); setSel(f.id); if (quoi === 'bouge' && e.pointerType === 'touch' && sel !== f.id) return; } else { if (!mode) { setSel(''); return; } e.preventDefault(); } const p = pos(e); geste.current = { quoi: f ? quoi : 'dessine', f, p, r: null }; try { ref.current.setPointerCapture(e.pointerId); } catch (err) { /* ignoré */ } };
  const bouge = (e) => { const g = geste.current; if (!g) return; const p = pos(e); const dx = p.x - g.p.x; const dy = p.y - g.p.y; if (!g.r && Math.abs(dx) + Math.abs(dy) < 0.004) return;
    g.r = g.quoi === 'dessine' ? { x: Math.min(p.x, g.p.x), y: Math.min(p.y, g.p.y), w: Math.abs(dx), h: Math.abs(dy) } : g.quoi === 'taille' ? planCadre({ x: g.f.x, y: g.f.y, w: Math.min(1 - g.f.x, g.f.w + dx), h: Math.min(1 - g.f.y, g.f.h + dy) }) : planCadre({ ...g.f, x: g.f.x + dx, y: g.f.y + dy }); setVif({ id: g.f ? g.f.id : '_nouveau', ...g.r }); };
  const fin = () => { const g = geste.current; geste.current = null; setVif(null); if (!g || !g.r) return;
    if (g.quoi === 'dessine') { if (g.r.w >= PLAN_FORME_MIN && g.r.h >= PLAN_FORME_MIN) { setMode(false); setForm({ rect: planCadre(g.r) }); } return; } act((d) => planFormeSave(d, plan.id, { id: g.f.id, ...g.r }, uid)); };
  const retirer = (f) => suppr('Retirer ce dessin du plan ?', (d) => planFormeDelete(d, plan.id, f.id, uid), 'Dessin retiré du plan.', { corps: 'Le lieu reste dans vos lieux : seul son dessin est retiré.', ok: 'Retirer', apres: () => setSel('') });
  const clavier = (e, f) => { const K = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (lect) return; if (e.key === 'Delete') { e.preventDefault(); retirer(f); return; } if (!K) return; e.preventDefault(); const p = 0.01; act((d) => planFormeSave(d, plan.id, e.shiftKey ? { id: f.id, w: f.w + K[0] * p, h: f.h + K[1] * p } : { id: f.id, x: f.x + K[0] * p, y: f.y + K[1] * p }, uid)); };
  const placer = (cle, d0) => { const r = act((d) => planFormeSave(d, plan.id, { cle, ...(d0 || { x: 0.4, y: 0.42, w: 0.2, h: 0.16 }) }, uid), 'Lieu placé sur le plan : déplacez-le à la souris ou au doigt.'); if (r && r.ok) setSel(r.id); };
  const proposer = async () => { if (busy || !plan.docId) return; setBusy(true); try { let b = null; try { b = await docGet(plan.docId); } catch (e) { b = null; } if (!b) { toast('Le fond du plan n’est pas sur cet appareil.', 'bad'); return; }
    const images = await iaImagesDepuisFichiers([new File([b], 'plan.jpg', { type: 'image/jpeg' })], { cote: 2000 }); const r = await ia.demander('planLieux', { ...iaPlanLieuxPrompt(db), images }); if (!r) return; const x = iaPlanLieuxLire(db, plan.siteId, r.valeur); if (!x.pieces.length) { toast('L’IA n’a reconnu aucune pièce sur ce plan : dessinez-les à la main.', 'warn'); return; } setProp({ ...x, pieces: x.pieces.map((p) => ({ ...p, on: true })) }); } finally { setBusy(false); } };
  const majP = (i, o) => setProp((x) => ({ ...x, pieces: x.pieces.map((p) => (p.i === i ? { ...p, ...o } : p)) })); const okP = prop ? prop.pieces.filter((p) => p.on) : [];
  const appliquer = () => { const r = act((d) => planLieuxAppliquer(d, plan.id, okP, uid), 'Pièces ajoutées au plan.'); if (r && r.ok) setProp(null); };
  const rect = (r) => ({ left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` });
  const L = D.filter((x) => !q || norm(x.nom).includes(norm(q))); const Z = hygListeItems(db, 'hygZones').filter((z) => !z.masque && z.id !== 'autre');
  return (<div data-plan-lieux={plan.id} data-plan-formes={F.length}>
    {lect ? null : <div className="mb-2 flex flex-wrap items-center gap-2"><Btn kind={mode ? 'primary' : undefined} aria-pressed={mode} onClick={() => { setMode(!mode); setSel(''); }} data-plan-dessiner="">✏ Dessiner un lieu</Btn>
      {plan.docId ? <IaBouton usage="planLieux" size="" explique busy={busy} onClick={proposer}>Proposer les pièces du plan</IaBouton> : null}
      <span className="help">{mode ? 'Tracez un rectangle sur le plan.' : 'Glissez un lieu pour le déplacer, son coin pour l’agrandir ; au clavier : flèches, Maj + flèches.'}</span></div>}
    {img.err ? <div className="mb-2"><Notice tone="warn" title="Fond du plan absent">{img.err}</Notice></div> : null}
    <div className="lg:flex lg:items-start lg:gap-4"><div className="min-w-0 flex-1">
      <div ref={ref} className="plan-lieux" data-plan-lieux-fond={img.url ? 'image' : 'vierge'} data-mode={mode ? 'dessin' : 'choix'} style={{ aspectRatio: String(plan.ratio || PLAN_RATIO_DEFAUT), touchAction: mode || sel ? 'none' : 'pan-y' }} onPointerDown={(e) => debut(e)} onPointerMove={bouge} onPointerUp={fin} onPointerCancel={() => { geste.current = null; setVif(null); }}>
        {img.url ? <img src={img.url} alt={`Plan « ${plan.nom} »`} draggable={false} /> : null}
        {F.map((f) => { const l = lieuDeCle(db, f.cle); const r = vif && vif.id === f.id ? vif : f; return (<div key={f.id} role="button" tabIndex={0} className={cx('plan-forme', sel === f.id && 'on', !l && 'perdu')} style={{ ...rect(r), '--c': planFormeCouleur(db, f) }} aria-pressed={sel === f.id} aria-label={l ? l.nom : 'Lieu supprimé'} data-plan-forme={f.id} data-plan-forme-cle={f.cle} onPointerDown={(e) => (mode ? null : debut(e, f, 'bouge'))} onFocus={() => setSel(f.id)} onDoubleClick={() => { if (!lect) setForm({ forme: f }); }} onKeyDown={(e) => clavier(e, f)}>
          <span className="plan-forme-nom">{l ? <span translate="no">{l.nom}</span> : 'Lieu supprimé'}</span>{sel === f.id && !lect ? <span className="plan-forme-coin" onPointerDown={(e) => debut(e, f, 'taille')} data-plan-forme-coin="" /> : null}</div>); })}
        {prop ? okP.map((p) => <div key={`p${p.i}`} className="plan-forme propose" style={rect(p)} data-plan-propose={p.i}><span className="plan-forme-nom" translate="no">{p.nom}</span></div>) : null}
        {vif && vif.id === '_nouveau' ? <div className="plan-forme propose" style={rect(vif)} /> : null}
        {!F.length && !img.url && !prop ? <div className="plan-lieux-vide">Plan vierge : dessinez vos lieux ou importez un plan.</div> : null}
      </div>
      {cour ? (() => { const l = lieuDeCle(db, cour.cle); const n = F.filter((x) => x.cle === cour.cle).length; return (<div className="mt-2 flex flex-wrap items-center gap-2 text-sm" data-plan-selection={cour.id}><b>{l ? <span translate="no">{l.nom}</span> : 'Lieu supprimé'}</b>{l ? <span className="text-ink2">{PLAN_LIEUX_TYPES[l.type]}</span> : null}{l && l.zone && l.type !== 'nett' ? <Chip>{hygLieuNom(l.zone)}</Chip> : null}{n > 1 ? <Chip tone="info">{`${n} parties`}</Chip> : null}
        {lect ? null : <><Btn size="sm" onClick={() => setForm({ forme: cour })}>Modifier</Btn>{l ? <Btn size="sm" onClick={() => placer(cour.cle, { w: cour.w, h: cour.h, x: cour.x + 0.04, y: cour.y + 0.05 })} title="Une autre partie du même lieu, ailleurs sur le plan" data-plan-partie="">＋ Autre partie</Btn> : null}<Btn size="sm" kind="ghost" onClick={() => retirer(cour)} data-plan-retirer="">Retirer du plan</Btn></>}</div>); })() : null}
    </div>
    <div className="mt-3 lg:mt-0 lg:w-80 lg:shrink-0">{prop ? <div className="card p-3" data-plan-pieces={prop.pieces.length}><h4 className="font-semibold">Pièces proposées par l’IA</h4><p className="help mb-2">Vérifiez les noms et les zones ; les places sont approximatives et se corrigent ensuite à la souris.</p>
        <ul className="space-y-2" style={{ maxHeight: 420, overflow: 'auto' }}>{prop.pieces.map((p) => <li key={p.i} className="rounded-md border border-line p-2" data-plan-piece={p.i}><div className="flex items-center gap-2"><Check checked={p.on} onChange={(v) => majP(p.i, { on: v })} label="" aria-label={`Garder ${p.nom}`} /><TI value={p.nom} onChange={(v) => majP(p.i, { nom: v, cle: '' })} aria-label={`Nom de la pièce ${p.i + 1}`} /></div>
          {p.cle ? <span className="text-xs text-ink2">déjà dans vos lieux</span> : <ListeSelect className="inp mt-1" value={p.zone} onChange={(e) => majP(p.i, { zone: e.target.value })} aria-label={`Zone de la pièce ${p.i + 1}`}><option value="">Zone non précisée</option>{Z.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}</ListeSelect>}</li>)}</ul>
        {prop.remarques.length ? <p className="help mt-2" translate="no">{prop.remarques.join(' ')}</p> : null}
        <div className="mt-3 flex flex-wrap gap-2"><Btn kind="primary" disabled={!okP.length} onClick={appliquer} data-plan-pieces-ajouter="">{`Ajouter (${okP.length})`}</Btn><Btn onClick={() => setProp(null)}>Annuler</Btn></div></div>
      : <div className="card p-3" data-plan-lieux-liste={D.length}><div className="mb-1 flex items-center justify-between gap-2"><h4 className="font-semibold">Vos lieux</h4><span className="text-xs text-ink2">{`${D.filter((x) => F.some((f) => f.cle === x.cle)).length} sur ce plan`}</span></div><p className="help mb-2">Un lieu existe sans être dessiné : le plan est facultatif.</p>
        {D.length > 12 ? <input className="inp mb-2" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un lieu…" aria-label="Rechercher un lieu" /> : null}
        <ul className="space-y-1" style={{ maxHeight: 420, overflow: 'auto' }}>{L.map((x) => { const n = F.filter((f) => f.cle === x.cle); return (<li key={x.cle} className="flex items-center gap-2 text-sm" data-plan-lieu={x.cle} data-plan-lieu-n={n.length}><span className="swatch" style={{ background: planFormeCouleur(db, n[0] || { cle: x.cle }) }} aria-hidden="true" />
          <span className="min-w-0 flex-1">{n.length ? <button type="button" className="linkish text-left" onClick={() => setSel(n[0].id)}><span translate="no">{x.nom}</span></button> : <span translate="no">{x.nom}</span>}<span className="block text-xs text-ink2">{PLAN_LIEUX_TYPES[x.type]}</span></span>{n.length > 1 ? <Chip>{`${n.length} parties`}</Chip> : null}{lect ? null : <Btn size="sm" onClick={() => placer(x.cle)} aria-label={`Placer ${x.nom} sur le plan`} title="Placer sur le plan" data-plan-placer="">＋</Btn>}</li>); })}</ul></div>}</div></div>
    {form ? <PlanFormeForm plan={plan} {...form} onClose={(id) => { setForm(null); if (id) setSel(id); }} /> : null}
  </div>);
}
function PlansLieuxVue() {
  const { db, uid } = useApp(); const suppr = useSupprimer(); const lect = !['params', 'cuverie', 'hygiene'].some((m) => peutModule(db, uid, m, 'ecriture')); const P = plansLieux(db); const [id, setId] = useState((P[0] || {}).id || ''); const [form, setForm] = useState(null);
  const p = P.find((x) => x.id === id) || P[0] || null; const multi = (db.sites || []).length > 1;
  return (<div data-plans-lieux={P.length}>
    <Aide id="plans-lieux" resume="Importez le plan de vos bâtiments et dessinez-y vos lieux">Autant de plans que voulu par site : un par niveau, par bâtiment… Une photo, un scan ou un PDF sert de fond. Le même lieu peut être dessiné à plusieurs endroits, et un lieu peut exister sans être dessiné. Ces plans n’ont aucun effet sur le plan de cuverie, qui garde la place des cuves et des fûts.</Aide>
    {P.length ? <><div className="my-3 flex flex-wrap items-center gap-2">{P.map((x) => <button key={x.id} type="button" className={cx('opr-tog', p.id === x.id && 'on')} aria-pressed={p.id === x.id} onClick={() => setId(x.id)} data-plan-choix={x.id}><span translate="no">{multi ? `${lieuxSiteNom(db, x.siteId)} · ${x.nom}` : x.nom}</span></button>)}{lect ? null : <Btn onClick={() => setForm({})} data-plan-nouveau="">＋ Plan</Btn>}
      {lect ? null : <span className="ml-auto"><LigneActions titre={p.nom} onModifier={() => setForm({ plan: p })} onSupprimer={() => suppr(`Supprimer le plan « ${p.nom} » ?`, (d) => planLieuxDelete(d, p.id), 'Plan supprimé.', { corps: 'Vos lieux restent : seuls le plan et ses dessins sont supprimés.', apres: (r) => (r.docs || []).forEach((k) => docDel(k).catch(() => { /* déjà absent */ })) })} /></span>}</div>
      <PlanLieuxEditeur key={p.id} plan={p} lect={lect} /></>
      : <VideAction data="plans-lieux" titre="Aucun plan" texte="Importez une photo, un scan ou un PDF du plan de votre bâtiment, ou partez d’un plan vierge, puis dessinez-y vos lieux." action="＋ Plan" onAction={lect ? null : () => setForm({})} />}
    {form ? <PlanLieuxForm plan={form.plan} siteId={p ? p.siteId : ''} onClose={(k) => { setForm(null); if (k) setId(k); }} /> : null}
  </div>);
}
