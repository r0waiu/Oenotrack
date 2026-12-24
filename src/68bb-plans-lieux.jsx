/* ============ PARAMÈTRES › LIEUX › PLANS (0.162.0-alpha.1) : plan du bâtiment importé, lieux dessinés dessus — moteur : 16cq-plans-lieux.js ============
   Fond facultatif (photo, scan ou page d'un PDF, gardé en image dans les documents), rectangles à déplacer, redimensionner, colorer ; un même lieu
   peut être dessiné plusieurs fois (bureaux séparés). Pièces proposées par l'IA à cocher. Indépendant du plan de cuverie. */
const PLAN_IMAGE_COTE = 2400;
// 0.164.0-alpha.1 : que faire de l'image importée (choix validé « les deux au choix »)
const PLAN_TRAITEMENTS = [['ia', 'Le redessiner avec l’IA', 'Murs, portes et pièces deviennent un tracé que vous modifiez. Rien n’est enregistré sans votre accord ; l’image reste en fond.'], ['net', 'Nettoyer l’image', 'Fond blanc, ombres effacées, plan redressé. Tout se fait sur cet appareil, sans IA.'], ['tel', 'La garder telle quelle', 'L’image sert de fond, comme elle est.']];
// fichier et traitement d'un plan : commun aux bâtiments et à la cuverie ; onFic({ f, page, trait } | null)
function PlanImport({ usage, fic, onFic, busy, help }) {
  const { toast } = useApp(); const ia = useIaUsage(); const refus = ia.refus(usage); const [x, setX] = useState({ n: 1, page: '1', trait: refus ? 'net' : 'ia' }); const maj = (o) => { const y = { ...x, ...o }; setX(y); if (o.f || fic) onFic({ f: o.f || fic.f, page: num(y.page), trait: y.trait }); };
  const choisir = async (L) => { const f = L[0]; if (!f) return; let n = 1; try { if (estPdf(f)) await pdfAvecDocument(f, async (doc) => { n = doc.numPages; }); } catch (e) { toast('Ce PDF n’a pas pu être ouvert.', 'bad'); return; } maj({ f, n, page: '1' }); };
  return (<div className="space-y-3"><Group label="Image du plan" help={help}><ZoneDepot onFiles={choisir} multiple={false} garde="ia" accept="image/*,.pdf,application/pdf" inputLabel="Fichier du plan" label={fic ? 'Choisir un autre fichier' : 'Importer un plan'} busy={busy} />
    {fic ? <p className="mt-2 text-sm" data-plan-lieux-fichier=""><span translate="no">{fic.f.name}</span></p> : null}{fic && x.n > 1 ? <Field label={`Page du PDF (1 à ${x.n})`}><input className="inp" style={{ width: 90 }} inputMode="numeric" value={x.page} onChange={(e) => maj({ page: e.target.value })} aria-label="Page du PDF" /></Field> : null}</Group>
    {fic ? <Group label="Que faire de cette image ?"><div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Traitement de l’image" data-plan-traitement={x.trait}>{PLAN_TRAITEMENTS.map(([k, l, a]) => { const non = k === 'ia' && refus; return <button key={k} type="button" role="radio" aria-checked={x.trait === k} disabled={!!non} className={cx('lieu-carte', x.trait === k && 'on')} onClick={() => maj({ trait: k })} data-plan-traitement-choix={k}><b>{l}</b><span className="block text-xs text-ink2">{non ? <span>{non}</span> : a}</span></button>; })}</div></Group> : null}</div>);
}
// images enregistrées sur l'appareil : { docId, docNetId?, ratio, fichiers: [{ id, nom, taille }] }
async function planImporter(fic) {
  const o = await planFichierCanvas(fic.f, fic.page); const base = `${gardeNomPropre(fic.f.name).replace(/\.[a-z0-9]+$/i, '')}`; const F = [];
  const poser = async (c, nom) => { const b = await planCanvasBlob(c); const id = newDocId(); await docPut(id, new File([b], nom, { type: 'image/jpeg' })); F.push({ id, nom, taille: b.size }); return id; };
  const docId = await poser(o.canvas, `${base}.jpg`); const docNetId = fic.trait === 'tel' ? '' : await poser(planImageNette(o.canvas).canvas, `${base} (nettoyé).jpg`); return { docId, docNetId, ratio: o.ratio, fichiers: F };
}
function planDocsAjouter(d, type, id, im, garde) { for (const f of im.fichiers) { const y = docMetaAdd(d, { id: f.id, nom: f.nom, mime: 'image/jpeg', taille: f.taille, cat: 'plan', cible: { type, id }, ...(garde ? { garde } : {}) }); if (!y.ok) return y; } return okr(); }
function PlanLieuxForm({ plan, siteId, onClose }) {
  const { db, uid, toast } = useApp(); const act = useActFiche(); const S = (db.sites || []).filter((s) => s && s.id);
  const [f, setF] = useState({ nom: plan ? plan.nom : '', siteId: plan ? plan.siteId : siteId || (S[0] || {}).id }); const [fic, setFic] = useState(null); const [busy, setBusy] = useState(false); const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const choisi = (x) => { setFic(x); if (x && !f.nom.trim()) set('nom', x.f.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 60)); };
  const save = async () => {
    if (busy) return; const pre = planLieuxSave(JSON.parse(JSON.stringify({ sites: db.sites, plansLieux: db.plansLieux || [], meta: db.meta })), { nom: f.nom, siteId: f.siteId }, plan ? plan.id : null, uid); if (!pre.ok) { ficheErreur(pre); return; }
    let im = null; const anciens = plan ? [plan.docId, plan.docNetId].filter(Boolean) : []; if (fic) { setBusy(true); try { im = await planImporter(fic); } catch (e) { setBusy(false); toast(e && e.message !== 'image illisible' && e.name ? await docErreurTexte(e, fic.f.name) : 'Ce plan n’a pas pu être lu.', 'bad'); return; } setBusy(false); }
    const r = act((d) => { const x = planLieuxSave(d, { nom: f.nom, siteId: f.siteId, ...(im ? { docId: im.docId, docNetId: im.docNetId, ratio: im.ratio } : {}) }, plan ? plan.id : null, uid); if (!x.ok || !im) return x;
      if (anciens.length) d.docs = (d.docs || []).filter((y) => !y || !anciens.includes(y.id)); const y = planDocsAjouter(d, 'planLieux', x.id, im, gardeResume(GARDE_VERDICTS.get(fic.f))); return y.ok ? x : y; }, plan ? 'Plan enregistré.' : 'Plan ajouté.');
    const effacer = (L) => L.forEach((k) => docDel(k).catch(() => { /* déjà absent */ })); if (r && r.ok) { if (im) effacer(anciens); onClose(r.id, !!(im && fic.trait === 'ia')); } else if (im) effacer(im.fichiers.map((x) => x.id));
  };
  return (<FormSheet title={plan ? 'Modifier le plan' : 'Nouveau plan'} sub="Un plan par niveau, par bâtiment, ou comme vous préférez." onClose={() => onClose(null)} onSave={save} disabled={busy}><div className="space-y-3" data-plan-lieux-form="">
    <Field label="Nom du plan" champ="nom"><TI value={f.nom} onChange={(v) => set('nom', v)} placeholder="Rez-de-chaussée, Cave, Bâtiment B…" aria-label="Nom du plan" /></Field>
    {!plan && S.length > 1 ? <Field label="Site" champ="siteId"><ListeSelect className="inp" value={f.siteId} onChange={(e) => set('siteId', e.target.value)} aria-label="Site du plan">{S.map((s) => <option key={s.id} value={s.id}>{s.nom}</option>)}</ListeSelect></Field> : null}
    <PlanImport usage="planLieux" fic={fic} onFic={choisi} busy={busy} help={plan && plan.docId ? 'Un nouveau fichier remplace le fond ; ce qui est dessiné garde sa place.' : 'Photo, scan ou PDF (facultatif). Sans fichier, vous dessinez sur un plan vierge.'} />
  </div></FormSheet>);
}
// dessin d'un lieu (existant ou nouveau, avec son type de zone) ou d'un élément à nettoyer (repère ou contour) — 0.166.0-alpha.1 : deux couches (16cu)
function PlanFormeForm({ plan, forme, element, rect, enregistrer, onClose }) {
  const { db, uid } = useApp(); const act = useActFiche(); const D = element ? planElementsChoix(db, plan.siteId) : planLieuxChoix(db, plan.siteId, { tous: !!forme && !!planEmpId(forme) }); const cle0 = (forme && forme.cle) || (D.length ? '' : '_nouveau');
  const [f, setF] = useState({ cle: cle0, nom: '', zone: cle0 && cle0 !== '_nouveau' && !element ? planLieuTypeRegle(db, cle0) : '', mode: planElementMode(forme || rect), couleur: (forme && forme.couleur) || '' }); const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const nv = f.cle === '_nouveau'; const ecr = planPeutRelier(db, uid); const O = [...(ecr ? [{ value: '_nouveau', label: element ? '＋ Nouvel élément…' : '＋ Nouveau lieu…' }] : []), ...D.map((x) => ({ value: x.cle, label: element ? x.nom : `${x.nom} — ${traduire(planLieuTypeNom(db, x))}` }))]; const Z = hygListeItems(db, 'hygZones').filter((z) => (!z.masque || z.id === f.zone) && z.id !== 'autre');
  const choisir = (v) => setF((x) => ({ ...x, cle: v, zone: v && v !== '_nouveau' && !element ? planLieuTypeRegle(db, v) : '' })); const def = !element && f.cle && !nv ? (String(f.cle).startsWith('local:') ? (f.zone ? '' : (lieuDeCle(db, f.cle) || {}).zone) : hygPlaceLieu(db, f.cle)) : '';
  const save = () => { const r = (enregistrer || act)((d) => { let cle = f.cle;
    if (nv) { const l = elemSave(d, { label: f.nom, genre: element ? 'element' : 'piece', lieux: [`site:${plan.siteId}`], ...(f.zone ? { zones: [f.zone] } : {}) }); if (!l.ok) return l; cle = `local:${l.id}`; } else if (!element && cle && f.zone !== planLieuTypeRegle(d, cle)) { const t = planLieuTypeSet(d, cle, f.zone, uid); if (!t.ok) return t; }
    return planFormeSave(d, plan.id, { ...(forme ? { id: forme.id } : rect), cle, couleur: f.couleur, ...(element ? { mode: f.mode } : {}) }, uid); }, forme ? 'Dessin modifié.' : element ? 'Élément posé sur le plan.' : 'Lieu dessiné sur le plan.'); if (r && r.ok) onClose(r.id); return r; };
  return (<FormSheet title={element ? (forme ? 'Élément sur le plan' : 'Quel élément est-ce ?') : forme ? 'Lieu dessiné' : 'Quel lieu est-ce ?'} sub={element ? 'Un élément à nettoyer se pose dans un lieu, au-dessus de lui. Le même élément peut être posé à plusieurs endroits.' : 'Un même lieu peut être dessiné plusieurs fois : des bureaux séparés restent le même lieu.'} onClose={() => onClose(null)} onSave={save}><div className="space-y-3" data-plan-forme-form={element ? 'element' : 'lieu'}>
    <Field label={element ? 'Élément à nettoyer' : 'Lieu'} champ="cle"><span data-plan-forme-lieu=""><SI value={f.cle} onChange={choisir} options={O} placeholder={element ? 'Choisir un élément…' : 'Choisir un lieu…'} aria-label={element ? 'Élément dessiné' : 'Lieu dessiné'} /></span></Field>
    {nv ? <Field label={element ? 'Nom de l’élément' : 'Nom du lieu'} champ="label"><TI value={f.nom} onChange={(v) => set('nom', v)} placeholder={element ? 'Laveuse de caisses, Trémie…' : 'Bureaux, Vestiaires…'} aria-label={element ? 'Nom de l’élément' : 'Nom du lieu'} /></Field> : null}
    {!element && f.cle ? <Field label="Type de zone" champ="zone" help="Vos zones de nettoyage : le type range le lieu dans le plan de nettoyage et lui donne sa couleur."><ListeSelect className="inp" value={f.zone} disabled={!ecr} onChange={(e) => set('zone', e.target.value)} aria-label="Type de zone du lieu"><option value="">{def ? `Par défaut : ${hygLieuNom(def)}` : 'Non précisé'}</option>{Z.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}</ListeSelect></Field> : null}
    {element ? <Group label="Sur le plan" help="Le repère renvoie à la légende ; le contour montre la place réelle."><div className="flex flex-wrap gap-1.5">{Object.entries(PLAN_ELEMENT_MODES).map(([k, l]) => <LieuTog key={k} on={f.mode === k} onClick={() => set('mode', k)} data-plan-forme-mode={k}>{l}</LieuTog>)}</div></Group> : null}
    <Group label="Couleur" help={element ? undefined : 'Sans choix, tous les lieux d’un même type de zone ont la même couleur.'}><div className="flex flex-wrap items-center gap-2"><Btn size="sm" kind={f.couleur ? undefined : 'primary'} aria-pressed={!f.couleur} onClick={() => set('couleur', '')}>{element ? 'Automatique' : 'Selon le type de zone'}</Btn>{PLAN_LIEUX_COULEURS.map((c) => <button key={c} type="button" aria-label={`Couleur ${c}`} aria-pressed={f.couleur === c} onClick={() => set('couleur', c)} className="h-8 w-8 rounded-md" style={{ background: c, outline: f.couleur === c ? '3px solid var(--ink)' : '1px solid var(--line)', outlineOffset: 1 }} />)}</div></Group>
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
function PlansLieuxVue({ plan0 }) { // plan0 (0.175.0-alpha.1) : plan ouvert depuis la Cave
  const { db, uid } = useApp(); const suppr = useSupprimer(); const lect = !['params', 'cuverie', 'hygiene'].some((m) => peutModule(db, uid, m, 'ecriture')); const P = plansLieux(db); const [id, setId] = useState((P.find((x) => x.id === plan0) || P[0] || {}).id || ''); const [form, setForm] = useState(null); const [ia, setIa] = useState('');
  const p = P.find((x) => x.id === id) || P[0] || null; const multi = (db.sites || []).length > 1;
  return (<div data-plans-lieux={P.length}>
    <Aide id="plans-lieux" resume="Importez le plan de vos bâtiments et dessinez-y vos lieux">Autant de plans que voulu par site : un par niveau, par bâtiment… Une photo, un scan ou un PDF sert de fond : l’image peut être nettoyée, ou redessinée par l’IA en un tracé que vous modifiez (murs, portes, fenêtres, textes, échelle). Les lieux sont colorés selon leur type de zone ; les éléments à nettoyer se posent par-dessus, en repère numéroté ou en contour. Le même lieu peut être dessiné à plusieurs endroits, et un lieu peut exister sans être dessiné. Ces plans n’ont aucun effet sur le plan de cuverie, qui garde la place des cuves et des fûts.</Aide>
    {P.length ? <><div className="my-3 flex flex-wrap items-center gap-2">{P.map((x) => <button key={x.id} type="button" className={cx('opr-tog', p.id === x.id && 'on')} aria-pressed={p.id === x.id} onClick={() => setId(x.id)} data-plan-choix={x.id}><span translate="no">{multi ? `${lieuxSiteNom(db, x.siteId)} · ${x.nom}` : x.nom}</span></button>)}{lect ? null : <Btn onClick={() => setForm({})} data-plan-nouveau="">＋ Plan</Btn>}
      {lect ? null : <span className="ml-auto"><LigneActions titre={p.nom} onModifier={() => setForm({ plan: p })} onSupprimer={() => suppr(`Supprimer le plan « ${p.nom} » ?`, (d) => planLieuxDelete(d, p.id), 'Plan supprimé.', { corps: 'Vos lieux restent : seuls le plan et ses dessins sont supprimés.', apres: (r) => (r.docs || []).forEach((k) => docDel(k).catch(() => { /* déjà absent */ })) })} /></span>}</div>
      <PlanDessinEditeur key={p.id} plan={p} lect={lect} lancerIa={ia === p.id} onIaLancee={() => setIa('')} /></>
      : <VideAction data="plans-lieux" titre="Aucun plan" texte="Importez une photo, un scan ou un PDF du plan de votre bâtiment : il est nettoyé, ou redessiné par l’IA. Ou partez d’un plan vierge avec les outils de dessin." action="＋ Plan" onAction={lect ? null : () => setForm({})} />}
    {form ? <PlanLieuxForm plan={form.plan} siteId={p ? p.siteId : ''} onClose={(k, lancer) => { setForm(null); if (k) { setId(k); if (lancer) setIa(k); } }} /> : null}
  </div>);
}
