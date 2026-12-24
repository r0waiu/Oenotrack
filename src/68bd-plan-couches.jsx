/* ============ PLANS DES BÂTIMENTS : LIEUX ET ÉLÉMENTS SÉPARÉS (0.166.0-alpha.1) — moteur : 16cu-plan-couches.js ============
   Lieux colorés selon leur type de zone ; éléments à nettoyer par-dessus, repère numéroté ou contour en tirets ; deux listes, légende, lien
   proposé entre un élément et le lieu où il est posé, zones de nettoyage déjà dessinées transformées en lieux après relecture. */
const planPeutRelier = (db, uid) => peutModule(db, uid, 'hygiene', 'ecriture') || peutModule(db, uid, 'params', 'ecriture');
// un élément : n = numéro, G = contour en points, on = choisi ; attr = attributs du dessin (choix, clavier, déplacement)
// 0.197.0-alpha.1 : icône d'un élément dessinée dans son rond, son numéro à côté
function PlanIconeSvg({ cp, x, y, t }) { const D = ICONES_CHEMINS[cp]; if (!D) return null; return <g transform={`translate(${x - t / 2},${y - t / 2}) scale(${t / 24})`} className="plan-icone" pointerEvents="none">{D[2] ? <path d={D[2]} className="d" /> : null}{D[0] ? <path d={D[0]} className="t" /> : null}{D[1] ? <path d={D[1]} className="a" /> : null}</g>; }
const PlanIconeLigne = ({ cp }) => (cp ? <svg width="18" height="18" viewBox="0 0 18 18" className="shrink-0" aria-hidden="true"><PlanIconeSvg cp={cp} x={9} y={9} t={17} /></svg> : null);
function PlanElementDessin({ n, G, repere, on, c, tel, attr, icone }) {
  const r = tel ? 11 : 13; const [x, y] = repere ? c : [G[0][0], G[0][1]]; const P = G.map((q) => `${q[0]},${q[1]}`).join(' ');
  return (<g {...attr} className={cx('plan-element', repere ? 'repere' : 'contour', on && 'on')}>
    {repere ? null : <><polygon points={P} className="prise" style={{ pointerEvents: on ? 'all' : 'stroke' }} /><polygon points={P} className="trait" pointerEvents="none" /></>}
    <circle cx={x} cy={y} r={r + 5} className="prise" style={{ pointerEvents: 'all' }} /><circle cx={x} cy={y} r={icone ? r + 2 : r} className="rond" pointerEvents="none" />{icone ? <><PlanIconeSvg cp={icone} x={x} y={y} t={(r + 2) * 1.35} /><circle cx={x + r * 0.95} cy={y + r * 0.95} r={r * 0.62} className="rond" pointerEvents="none" /><text x={x + r * 0.95} y={y + r * 0.95} fontSize={n > 99 ? 6 : n > 9 ? 8 : 9} pointerEvents="none" translate="no">{n}</text></>
      : <text x={x} y={y} fontSize={n > 99 ? 9 : tel ? 11 : 13} pointerEvents="none" translate="no">{n}</text>}</g>);
}
function PlanLegendeVue({ plan, sansTypes }) {
  const { db } = useApp(); const L0 = planLegende(db, plan); const L = sansTypes ? { ...L0, types: [] } : L0; if (!L.types.length && !L.elements.length) return null;
  return (<div className="mt-3 space-y-2 text-sm" data-plan-legende="">
    {L.types.length ? <div className="flex flex-wrap items-center gap-x-4 gap-y-1" data-plan-legende-types={L.types.length}><span className="lbl">Types de zone</span>{L.types.map((t) => <span key={t.zone} className="inline-flex items-center gap-1.5" data-plan-legende-type={t.zone}><span className="swatch" style={{ background: t.couleur }} aria-hidden="true" /><span>{t.nom}</span></span>)}</div> : null}
    {L.elements.length ? <div className="flex flex-wrap items-center gap-x-4 gap-y-1" data-plan-legende-elements={L.elements.length}><span className="lbl">{L.elements.some((e) => e.type) ? 'Éléments, matériel et contenants' : 'Éléments à nettoyer'}</span>{L.elements.map((e) => <span key={e.cle} className="inline-flex items-center gap-1.5"><span className="plan-num" translate="no">{e.n}</span><PlanIconeLigne cp={e.icone} /><span translate="no">{e.nom}</span></span>)}</div> : null}</div>);
}
// élément choisi, posé dans un lieu : relié ou lien proposé (choix validé « proposer le lien »)
function PlanLienBarre({ plan, f }) {
  const { db, uid, act } = useApp(); const [non, setNon] = useState([]); const k = planElementLien(db, plan, f); if (!k) return null; const nom = (lieuDeCle(db, f.cle) || {}).nom || ''; const cle = `${f.cle}|${k.lieu.cle}`;
  if (k.relie) return <p className="mt-2 text-sm text-ink2" data-plan-lien="relie">{`Relié à « ${k.lieu.nom} ».`}</p>; if (!planPeutRelier(db, uid)) return null;
  const relier = (remplacer) => act((d) => planElementLier(d, plan.id, f.id, { remplacer }), 'Élément relié : il suit ce lieu et son type de zone.');
  if (non.includes(cle)) return <p className="mt-2" data-plan-lien="refuse"><Btn size="sm" onClick={() => relier(false)} data-plan-lier="">{`Relier à « ${k.lieu.nom} »`}</Btn></p>;
  return (<div className="mt-2 flex flex-wrap items-center gap-2 rounded-md border border-line bg-accentSoft p-2 text-sm" role="status" data-plan-lien="propose"><span>{`« ${nom} » est posé dans « ${k.lieu.nom} ». Relier l’élément à ce lieu ?`}</span>
    <Btn size="sm" kind="primary" onClick={() => relier(false)} data-plan-lier="">Relier</Btn>{k.ancien ? <Btn size="sm" onClick={() => relier(true)} data-plan-lier-remplacer="">{`Relier à la place de « ${k.ancien.nom} »`}</Btn> : null}<Btn size="sm" kind="ghost" onClick={() => setNon((x) => [...x, cle])} data-plan-lier-non="">Pas maintenant</Btn></div>);
}
// panneau : lieux rangés par type de zone, éléments à nettoyer avec leur numéro
function PlanListePanneau({ plan, onglet, setOnglet, lect, choisir, placer, poser }) {
  const { db } = useApp(); const aP = lect || !poser ? [] : planElementsAPoser(db, plan); const [q, setQ] = useState(''); const c = planCouches(db, plan); const el = onglet === 'elements'; const X = planLieuxChoix(db, plan.siteId); const E = planElementsChoix(db, plan.siteId); const N = planNumeros(db, plan); const D = el ? E : X;
  const F = el ? c.elements : c.lieux; const L = D.filter((x) => !q || norm(x.nom).includes(norm(q))); const sur = (K) => new Set(K.map((f) => f.cle)).size;
  const I = el ? planIcones(db, plan) : {}; const parNum = (K) => [...K].sort((a, b) => (N[a.cle] || 1e6) - (N[b.cle] || 1e6));
  const Z = hygListeItems(db, 'hygZones'); const G = el ? [['', 'Éléments à nettoyer'], ['equip', 'Matériel'], ['cont', 'Contenants']].map(([id, nom]) => ({ id: id || 'nettoyer', nom, L: parNum(L.filter((x) => planPoseType(x.cle) === id)) })).filter((g) => g.L.length) : [...Z.map((z) => ({ id: z.id, nom: z.label, L: L.filter((x) => x.zone === z.id) })), { id: '', nom: 'Type de zone non précisé', L: L.filter((x) => !x.zone || !Z.some((z) => z.id === x.zone)) }].filter((g) => g.L.length);
  const ligne = (x) => { const n = F.filter((f) => f.cle === x.cle); const l = el ? locauxDe(db).find((y) => y && `local:${y.id}` === x.cle) : null; const ou = l ? elemEndroits(db, l).map((y) => elemLieuNom(db, y)).join(', ') : '';
    return (<li key={x.cle} className="flex items-center gap-2 text-sm" data-plan-lieu={x.cle} data-plan-lieu-n={n.length}>{el ? <span className={cx('plan-num', !N[x.cle] && 'vide')} translate="no" data-plan-lieu-num={N[x.cle] || ''}>{N[x.cle] || '·'}</span> : null}{el ? <PlanIconeLigne cp={I[x.cle]} /> : null}
      <span className="min-w-0 flex-1">{n.length ? <button type="button" className="linkish text-left" onClick={() => choisir(n[0].id)}><span translate="no">{x.nom}</span></button> : <span translate="no">{x.nom}</span>}<span className="block text-xs text-ink2">{planPoseCle(x.cle) ? null : el ? (ou ? <span translate="no">{ou}</span> : 'Relié à aucun endroit') : planLieuTypeNom(db, x)}</span></span>
      {n.length > 1 ? <Chip>{el ? `${n.length} endroits` : `${n.length} parties`}</Chip> : null}{lect ? null : <Btn size="sm" onClick={() => placer(x.cle)} aria-label={`Placer ${x.nom} sur le plan`} title="Placer sur le plan" data-plan-placer="">＋</Btn>}</li>); };
  return (<div className="card p-3" data-plan-lieux-liste={D.length} data-plan-onglet={onglet}><SubNav value={onglet} onChange={(v) => { setOnglet(v); setQ(''); }} items={[{ id: 'lieux', label: `Lieux (${sur(c.lieux)})` }, { id: 'elements', label: `Éléments (${sur(c.elements)})` }]} />
    <p className="help my-2">{el ? 'Ce qui se nettoie dans vos lieux, votre matériel et vos contenants. « ＋ » pose un repère numéroté.' : 'Chaque lieu a un type de zone, qui donne sa couleur. Un lieu peut aussi exister sans être dessiné.'}</p>
    {el && aP.length ? <div className="mb-2"><Btn size="sm" onClick={poser} data-plan-elements-poser={aP.length}>{`Poser d’un coup les ${aP.length} éléments dont le lieu est dessiné`}</Btn></div> : null}
    {D.length > 12 ? <input className="inp mb-2" value={q} onChange={(e) => setQ(e.target.value)} placeholder={el ? 'Rechercher un élément…' : 'Rechercher un lieu…'} data-plan-chercher="" aria-label={el ? 'Rechercher un élément' : 'Rechercher un lieu'} /> : null}
    {!L.length ? <p className="help">{D.length ? 'Aucun résultat.' : el ? 'Aucun élément à nettoyer sur ce site : l’outil « Élément » en crée un.' : 'Aucun lieu sur ce site : l’outil « Lieu » en crée un.'}</p> : null}
    <div style={{ maxHeight: 460, overflow: 'auto' }}>{G.map((g) => <div key={g.id || '_'} className="mb-2" {...(el ? { 'data-plan-elements-groupe': g.id } : { 'data-plan-type': g.id || 'sans' })}>{el && G.length < 2 ? null : <h5 className="mb-1 flex items-center gap-2 text-xs font-semibold text-ink2">{el ? null : <span className="swatch" style={{ background: planFormeCouleur(db, { cle: `nett:${g.id}` }) }} aria-hidden="true" />}<span>{g.nom}</span></h5>}<ul className="space-y-1">{g.L.map(ligne)}</ul></div>)}</div></div>);
}
// petit plan où un seul dessin ressort
function PlanVignette({ plan, f }) {
  const W = 120; const H = W / planRatio(plan); const P = (q) => `${q[0] * W},${q[1] * H}`;
  return (<svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="shrink-0 rounded border border-line" aria-hidden="true">{planListe(plan, 'murs').map((m) => <line key={m.id} x1={m.x1 * W} y1={m.y1 * H} x2={m.x2 * W} y2={m.y2 * H} stroke="var(--ink2)" strokeWidth="1.5" />)}{planListe(plan, 'formes').filter((x) => x.id !== f.id).map((x) => <polygon key={x.id} points={planFormePts(x).map(P).join(' ')} fill="none" stroke="var(--line)" />)}<polygon points={planFormePts(f).map(P).join(' ')} fill="var(--accent)" fillOpacity="0.45" stroke="var(--accent)" strokeWidth="2" /></svg>);
}
// zones de nettoyage dessinées avant 0.166 : un lieu proposé pour chaque dessin, à relire
function PlanZonesSheet({ plan, enregistrer, onClose }) {
  const { db, uid } = useApp(); const [L, setL] = useState(() => planZonesProposer(db, plan).map((x) => ({ ...x, on: true }))); const maj = (i, o) => setL((x) => x.map((y, j) => (j === i ? { ...y, ...o } : y))); const n = L.filter((x) => x.on).length;
  const O = planLieuxChoix(db, plan.siteId).map((x) => ({ value: x.nom, label: x.nom, sub: traduire(planLieuTypeNom(db, x)) }));
  const save = () => { const R = L.map((x, i) => ({ ...x, i })).filter((x) => x.on); const r = enregistrer((d) => { const y = planZonesConvertir(d, plan.id, R, uid); if (!y.ok && /^zones\.\d+$/.test(y.champ || '')) return fail(y.msg, { champ: `zones.${R[Number(y.champ.slice(6))].i}` }); return y; }, 'Zones transformées en lieux.'); if (r && r.ok) onClose(); return r; };
  return (<FormSheet title="Transformer les zones dessinées en lieux" sub="Chaque dessin devient un lieu du même type de zone. Gardez le nom proposé, changez-le, ou choisissez un lieu existant." onClose={onClose} onSave={save} disabled={!n} saveLabel={`Transformer (${n})`}><div className="space-y-3" data-plan-zones={L.length}>
    <p className="help">Deux dessins au même nom restent deux parties d’un même lieu. Rien ne change dans vos zones de nettoyage ni dans le plan de nettoyage.</p>
    {L.map((x, i) => { const f = planListe(plan, 'formes').find((y) => y.id === x.formeId); if (!f) return null; const l = planLieuDuNom(db, plan.siteId, x.nom); return (<div key={x.formeId} className="flex flex-wrap items-center gap-3 rounded-md border border-line p-2" data-plan-zone={i}><span data-plan-zone-coche=""><Check checked={x.on} onChange={(v) => maj(i, { on: v })} label="" aria-label={`Transformer le dessin ${i + 1}`} /></span><PlanVignette plan={plan} f={f} />
      <div className="min-w-0 flex-1" style={{ minWidth: 200 }}><Field label="Nom du lieu" champ={`zones.${i}`}><ComboLibre value={x.nom} onChange={(v) => maj(i, { nom: v })} options={O} aria-label={`Nom du lieu ${i + 1}`} /></Field><div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink2">{x.zoneNom ? <Chip>{x.zoneNom}</Chip> : null}<span data-plan-zone-etat={l ? 'existant' : 'nouveau'}>{l ? 'Lieu existant' : 'Nouveau lieu'}</span></div></div></div>); })}</div></FormSheet>);
}
