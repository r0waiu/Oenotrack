/* ============ DÉGUSTATION — séance, résultats, essais, classement, impression, onglet (0.97.0-alpha.1) ============
   DegSheet : une dégustation (grille échantillons × dégustateurs, essai comparatif ou classement), résultats recalculés (16zh degResultats),
   fiches papier à codes, clôture. TabDegustation : liste, calculateur d'essais, réglages (options désactivables). */
const DG_GENRE_COURT = { fiche: 'Fiche', essai: 'Essai comparatif', classement: 'Classement des vins' };
const dgP = (p) => (p == null ? '—' : p < 0.001 ? '< 0,001' : fmt(p, 3));
const dgNote = (x, B) => (x == null ? '—' : `${fmt(x, 1)} / ${B.total}`);
// verdict d'un test : pastille + phrase courte
// 0.98.0-alpha.1 : dose d'un essai de dosage — « 6 g/L · Brut », et la liqueur par bouteille quand son titre est connu
function DgDosage({ e }) { const i = degDosageInfo(e); if (!i) return null; return <span data-dg-dosage={i.gL}><span className="num">{`${fmt(i.gL, i.gL % 1 ? 1 : 0)} g/L`}</span>{i.mention ? <span>{` · ${i.mention}`}</span> : null}{i.mlBouteille != null ? <span>{` · ${fmt(i.mlBouteille, 1)} mL de liqueur par flacon`}</span> : null}{e.dosage.prepId ? <DgDoseLiqueur prepId={e.dosage.prepId} /> : null}</span>; }
function DgDoseLiqueur({ prepId }) { const { db } = useApp(); const o = degPrepOp(db, prepId); return o ? <><span>{' · liqueur '}</span><span translate="no">{o.code || ''}</span></> : null; } // 0.180.0-alpha.1
const DgVerdict = ({ ok, oui, non }) => <Chip tone={ok ? 'ok' : ''} data-dg-verdict={ok ? 'oui' : 'non'}>{ok ? oui : non}</Chip>;
/* ---------- profil comparé (radar) : au plus quatre échantillons, forme du repère + couleur, tableau des moyennes à côté ---------- */
const DG_SERIES = [['--dg-s1', 'rond', ''], ['--dg-s2', 'carre', '6 3'], ['--dg-s3', 'triangle', '2 3'], ['--dg-s4', 'losange', '8 3 2 3']];
function DgRepere({ forme, x, y, c }) {
  const p = { fill: `var(${c})`, stroke: 'var(--surface)', strokeWidth: 1.5 };
  if (forme === 'carre') return <rect x={x - 4} y={y - 4} width="8" height="8" {...p} />;
  if (forme === 'triangle') return <path d={`M${x} ${y - 5} L${x + 5} ${y + 4} L${x - 5} ${y + 4} Z`} {...p} />;
  if (forme === 'losange') return <path d={`M${x} ${y - 5.5} L${x + 5.5} ${y} L${x} ${y + 5.5} L${x - 5.5} ${y} Z`} {...p} />;
  return <circle cx={x} cy={y} r="4.5" {...p} />;
}
function DgRadar({ axes, series }) {
  // axes : [{ id, label, niveaux }] ; series : [{ nom, valeurs { id: moyenne (rang) } }]
  const n = axes.length; if (n < 3 || !series.length) return null; const R = 110; const cx0 = 190; const cy0 = 150;
  const pt = (i, t) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / n; return [cx0 + Math.cos(a) * R * t, cy0 + Math.sin(a) * R * t]; };
  const part = (ax, v) => (v == null ? null : Math.max(0, Math.min(1, v / (ax.niveaux.length - 1))));
  return (<figure className="dg-viz" data-dg-radar={series.length}>
    <svg viewBox="-50 0 480 300" role="img" aria-label="Profil comparé des échantillons : moyenne de chaque critère" className="dg-radar">{/* 0.126.0-alpha.1 : marges pour les noms des critères à gauche et à droite */}
      {[0.25, 0.5, 0.75, 1].map((t) => <polygon key={t} points={axes.map((_, i) => pt(i, t).join(',')).join(' ')} className="dg-grille" />)}
      {axes.map((ax, i) => { const [x, y] = pt(i, 1); const [lx, ly] = pt(i, 1.17); return <g key={ax.id}><line x1={cx0} y1={cy0} x2={x} y2={y} className="dg-grille" /><text x={lx} y={ly} textAnchor={Math.abs(lx - cx0) < 12 ? 'middle' : lx > cx0 ? 'start' : 'end'} dominantBaseline="middle" className="dg-axe">{ax.label}</text></g>; })}
      {series.map((s, k) => { const P = axes.map((ax, i) => { const t = part(ax, s.valeurs[ax.id]); return t == null ? null : pt(i, t); }); if (P.some((x) => !x)) return null; const [c, forme, tirets] = DG_SERIES[k];
        return <g key={k}><polygon points={P.map((x) => x.join(',')).join(' ')} fill="none" stroke={`var(${c})`} strokeWidth="2" strokeDasharray={tirets || undefined} strokeLinejoin="round" />
          {P.map((x, i) => <g key={i}><DgRepere forme={forme} x={x[0]} y={x[1]} c={c} /><circle cx={x[0]} cy={x[1]} r="11" fill="transparent"><title>{`${s.nom}${s.suffixe ? ` (${s.suffixe})` : ''} — ${axes[i].label} : ${axes[i].niveaux[Math.round(s.valeurs[axes[i].id])] || ''} (${fmt(s.valeurs[axes[i].id] + 1, 1)} sur ${axes[i].niveaux.length})`}</title></circle></g>)}</g>; })}
    </svg>
    <figcaption className="dg-legende">{series.map((s, k) => <span key={k} className="dg-legende-item"><svg width="18" height="14" viewBox="0 0 18 14" aria-hidden="true"><DgRepere forme={DG_SERIES[k][1]} x={9} y={7} c={DG_SERIES[k][0]} /></svg><span translate="no">{s.nom}</span>{s.suffixe ? <><span>{' — '}</span><span>{s.suffixe}</span></> : null}</span>)}</figcaption>
  </figure>);
}
/* ---------- résultats des fiches ---------- */
function DegResultats({ d, voir, expert = true }) {
  const { db } = useApp(); const res = useMemo(() => degResultats(db, d), [db, d]); const B = degBareme(d, db); const E = res.echantillons || []; const [sel, setSel] = useState(null);
  // 0.123.0-alpha.1 : radar par niveau (fiches simplifiées, expert, ou les deux superposées)
  const resS = useMemo(() => degResultats(db, d, { niveau: 'simple' }), [db, d]); const resX = useMemo(() => degResultats(db, d, { niveau: 'expert' }), [db, d]); const [niv, setNiv] = useState('tous');
  if (!res.nEvaluations) return <Empty>Aucune fiche saisie pour l’instant.</Empty>;
  const deuxNiv = !!(resS.nEvaluations && resX.nEvaluations); const nivR = deuxNiv ? niv : 'tous'; const maxSel = nivR === 'comparer' ? 2 : 4;
  const nom = (e) => degEchNom(d, e, voir); const choisis = (sel || E.filter((e) => e.criteres.length >= 3).map((e) => e.id)).slice(0, maxSel);
  const EP = nivR === 'simple' ? resS.echantillons || [] : nivR === 'expert' ? resX.echantillons || [] : E;
  const series = nivR === 'comparer' ? choisis.flatMap((id) => [[resS, 'fiches simplifiées'], [resX, 'fiches expert']].map(([rr, suffixe]) => { const e = (rr.echantillons || []).find((x) => x.id === id); return e && e.criteres.length ? { nom: nom(e), suffixe, crit: e.criteres, valeurs: Object.fromEntries(e.criteres.map((c) => [c.id, c.moyenne])) } : null; })).filter(Boolean)
    : EP.filter((e) => choisis.includes(e.id) && e.criteres.length).map((e) => ({ nom: nom(e), crit: e.criteres, valeurs: Object.fromEntries(e.criteres.map((c) => [c.id, c.moyenne])) }));
  const axesIds = series.length ? uniq(series.flatMap((s) => s.crit.map((c) => c.id))).filter((id) => series.every((s) => s.crit.some((c) => c.id === id))) : [];
  const axes = axesIds.map((id) => { const c = series[0].crit.find((x) => x.id === id); return { id, label: c.label, niveaux: c.niveaux }; }).slice(0, 12);
  const an = res.anova; const nomD = (id) => ((d.degustateurs || []).find((x) => x.id === id) || {}).nom || '';
  return (<div data-dg-resultats="">
    <TblCartes rows={E} data-dg-moyennes="" cols={[
      { h: 'Échantillon', r: (e) => <b translate="no">{nom(e)}</b> }, { h: 'Fiches', cls: 'r', r: (e) => <span className="num" title={e.niveaux ? `${e.niveaux.simple} simplifiée(s), ${e.niveaux.expert} expert` : undefined} data-dg-niveaux={e.niveaux ? `${e.niveaux.simple}:${e.niveaux.expert}` : ''}>{e.n}</span> },
      { h: `Note moyenne / ${B.total}`, cls: 'r', r: (e) => <b className="num" data-dg-moyenne={e.id}>{e.note == null ? '—' : fmt(e.note, 1)}</b> },
      ...(!expert ? [] : [{ h: 'Écart-type', cls: 'r', r: (e) => <span className="num">{e.ecartType == null ? '—' : fmt(e.ecartType, 2)}</span> }, { h: 'De … à …', cls: 'r', r: (e) => <span className="num">{e.min == null ? '—' : `${fmt(e.min, 1)} – ${fmt(e.max, 1)}`}</span> }]),
      ...B.parties.map(([k, lab, max]) => ({ h: `${lab} / ${max}`, cls: 'r', r: (e) => <span className="num">{e.parties[k] == null ? '—' : fmt(e.parties[k], 1)}</span> })),
      { h: 'Avis', r: (e) => <span className="flex flex-wrap gap-1">{DG_DECISIONS.filter((x) => e.decisions[x[0]]).map(([id, lab, tone]) => <Chip key={id} tone={tone}>{`${lab} × ${e.decisions[id]}`}</Chip>)}</span> }]} />
    <Sec title="Notes du jury" className="mt-4 mb-2"><DgDispersion E={E} B={B} nom={nom} nomD={nomD} /></Sec>
    {deuxNiv ? <div className="mt-4 flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Fiches du profil" data-dg-radar-niveau={nivR}>{DG_NIVEAUX_VUE.map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={nivR === v} className={cx('opr-tog', nivR === v && 'on')} onClick={() => { setNiv(v); if (v === 'comparer') setSel(choisis.slice(0, 2)); }} data-dg-radar-niveau-choix={v}>{l}</button>)}</div> : null}
    {axes.length >= 3 ? (<Sec title="Profil comparé" className="mt-4 mb-2">
      {E.length > 1 ? <div className="mb-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Échantillons du profil"><span className="text-sm text-ink2">{maxSel === 2 ? 'Au plus deux échantillons :' : 'Au plus quatre échantillons :'}</span>{E.map((e) => { const on = choisis.includes(e.id); return <button key={e.id} type="button" className={cx('opr-tog', on && 'on')} aria-pressed={on} disabled={!on && choisis.length >= maxSel} onClick={() => setSel(on ? choisis.filter((x) => x !== e.id) : [...choisis, e.id])} translate="no" data-dg-profil-ech={e.id}>{nom(e)}</button>; })}</div> : null}
      <div className="dg-profil"><DgRadar axes={axes} series={series} />
        <div className="tblwrap"><table className="tbl" data-dg-profil-table=""><thead><tr><th>Critère</th>{series.map((s, k) => <th key={k}><span translate="no">{s.nom}</span>{s.suffixe ? <><span>{' — '}</span><span>{s.suffixe}</span></> : null}</th>)}</tr></thead><tbody>{axes.map((ax) => <tr key={ax.id}><td>{ax.label}</td>{series.map((s, k) => <td key={k}>{ax.niveaux[Math.round(s.valeurs[ax.id])]} <span className="text-xs text-ink2 num">{`(${fmt(s.valeurs[ax.id] + 1, 1)} / ${ax.niveaux.length})`}</span></td>)}</tr>)}</tbody></table></div></div>
    </Sec>) : null}
    <DegQuestionsVue d={d} nom={nom} expert={expert} /><DegChoixStatsVue d={d} nom={nom} expert={expert} />{/* 0.180.0-alpha.1 */}
    {E.some((e) => (e.autres || []).length) ? (<Sec title="Autres critères" className="mt-4 mb-2"><div className="grid gap-2" data-dg-autres="">{E.filter((e) => (e.autres || []).length).map((e) => (<div key={e.id}><b translate="no">{nom(e)}</b><ul className="text-sm">{e.autres.map((a) => <li key={a.id} data-dg-autre={a.id}><span className="text-ink2" translate="no">{a.label}</span>{' : '}{a.type === 'nombre' ? <b className="num">{`${a.moyenne == null ? '—' : fmt(a.moyenne, 1)}${a.unite ? ` ${a.unite}` : ''}${expert && a.n > 1 ? ` (${fmt(a.min, 1)} – ${fmt(a.max, 1)})` : ''}`}</b> : a.type === 'ouinon' ? <b>{`oui × ${a.oui}, non × ${a.n - a.oui}`}</b> : a.type === 'choix' ? <span translate="no">{a.comptes.filter((x) => x.n).map((x) => `${x.option} × ${x.n}`).join(', ')}</span> : <span translate="no">{a.textes.join(' · ')}</span>}</li>)}</ul></div>))}</div></Sec>) : null}
    {E.some((e) => e.aromes.length || e.defauts.length) ? (<Sec title="Descripteurs cités" className="mt-4 mb-2"><DgCites E={E} nom={nom} /></Sec>) : null}
    {E.some((e) => e.commentaires.length) ? (<Sec title="Commentaires" className="mt-4 mb-2"><ul className="grid gap-1 text-sm">{E.flatMap((e) => e.commentaires.map((c, i) => <li key={`${e.id}${i}`}><b translate="no">{nom(e)}</b>{' — '}<span translate="no">{nomD(c.degustateurId)}</span>{' : '}<span translate="no">{c.texte}</span></li>))}</ul></Sec>) : null}
    {expert && an ? (<Sec title="Les échantillons sont-ils notés différemment ?" className="mt-4 mb-2"><div data-dg-anova="">
      <p className="text-sm"><DgVerdict ok={an.produit.significatif} oui="Différence significative entre les échantillons" non="Pas de différence significative entre les échantillons" /> <span className="num">{`analyse de variance : F = ${fmt(an.produit.F, 2)}, p = ${dgP(an.produit.p)} (risque ${fmt(an.alpha * 100, 1)} %, ${an.J} dégustateurs)`}</span></p>
      {an.produit.significatif ? <p className="help mt-1">{`Deux échantillons diffèrent quand leurs notes moyennes s’écartent d’au moins ${fmt(an.ppds, 2)} : `}<span translate="no">{an.paires.filter((p) => p.significatif).map((p) => `${nom(E[p.i])} ≠ ${nom(E[p.j])}`).join(' · ') || '—'}</span></p> : null}
      {an.degustateur.significatif ? <p className="help mt-1">{`Les dégustateurs n’ont pas le même niveau de notation (p = ${dgP(an.degustateur.p)}) : certains notent plus haut que d’autres.`}</p> : null}
      {res.friedman ? <p className="help mt-1 num">{`Test de Friedman sur les rangs : p = ${dgP(res.friedman.p)}.`}</p> : null}
    </div></Sec>) : expert && E.length >= 2 ? <p className="help mt-3">Pour comparer les échantillons (analyse de variance), il faut au moins deux dégustateurs ayant noté tous les échantillons.</p> : null}
    {expert && (res.criteres || []).some((c) => c.anova) ? (<Sec title="Critères qui distinguent les échantillons" className="mt-4 mb-2"><Tbl rows={res.criteres} cartes={false} cols={[{ h: 'Critère', r: (c) => c.label }, { h: 'F', cls: 'r', r: (c) => <span className="num">{fmt(c.anova.produit.F, 2)}</span> }, { h: 'p', cls: 'r', r: (c) => <span className="num">{dgP(c.anova.produit.p)}</span> }, { h: '', r: (c) => (c.anova.produit.significatif ? <Chip tone="ok">distingue</Chip> : <span className="text-ink2">—</span>) }]} /></Sec>) : null}
    {expert && (res.cata || []).length ? (<Sec title="Familles de descripteurs cochées (test Q de Cochran)" className="mt-4 mb-2"><Tbl rows={res.cata} cartes={false} cols={[{ h: 'Famille', r: (c) => <span>{c.type === 'defauts' ? '⚠ ' : ''}{c.label}</span> }, ...E.map((e, i) => ({ h: <span translate="no">{nom(e)}</span>, cls: 'r', r: (c) => <span className="num">{`${c.effectifs[i]} / ${c.J}`}</span> })), { h: 'p', cls: 'r', r: (c) => <span className="num">{dgP(c.p)}</span> }, { h: '', r: (c) => (c.significatif ? <Chip tone="ok">distingue</Chip> : <span className="text-ink2">—</span>) }]} /></Sec>) : null}
    {expert && (res.panel || []).length ? (<Sec title="Accord entre dégustateurs" className="mt-4 mb-2"><Tbl rows={res.panel} cartes={false} cols={[{ h: 'Dégustateur', r: (p) => <span translate="no">{nomD(p.degustateurId)}</span> }, { h: 'Accord avec le groupe', cls: 'r', r: (p) => <span className="num">{p.accord == null ? '—' : fmt(p.accord, 2)}</span> }, { h: 'Écart moyen de note', cls: 'r', r: (p) => <span className="num">{fmt(p.ecart, 2)}</span> }, { h: 'Étendue de ses notes', cls: 'r', r: (p) => <span className="num">{fmt(p.etendue, 1)}</span> }]} /><p className="help mt-1">Accord : corrélation entre les notes du dégustateur et la moyenne des autres (1 = même classement des échantillons, 0 = sans rapport, négatif = classement inverse).</p></Sec>) : null}
  </div>);
}
/* ---------- essai comparatif ---------- */
function DegEssai({ d, lect, voir }) {
  const { db, act } = useApp(); const actF = useActFiche(); const res = useMemo(() => degResultats(db, d), [db, d]); const X = d.essai; const r = res.essai || {}; const t = r.test;
  const A = d.echantillons.find((e) => e.id === X.a) || d.echantillons[0]; const Bq = d.echantillons.find((e) => e.id === X.b) || d.echantillons[1]; const rep = (g) => (X.reponses || []).find((x) => x.degustateurId === g.id);
  const noter = (g, v) => act((b) => degEssaiReponse(b, d.id, g.id, v), null, { systeme: false });
  const [tab, setTab] = useState(() => { const o = X.tableau || {}; return { aOui: o.aOui != null ? String(o.aOui) : '', aNon: o.aNon != null ? String(o.aNon) : '', nonAOui: o.nonAOui != null ? String(o.nonAOui) : '', nonANon: o.nonANon != null ? String(o.nonANon) : '' }; });
  const pct1 = (x) => `${fmt(x * 100, 0)} %`;
  return (<div data-dg-essai={X.type}>
    <p className="mb-2 text-sm"><b>{dgEssaiNom(X.type)}</b>{X.attribut ? <span>{` · ${X.attribut}`}</span> : null}{' · A = '}<b translate="no">{voir || !d.aveugle || d.statut === 'cloturee' ? A.libelle : `n° ${A.code}`}</b>{' · B = '}<b translate="no">{voir || !d.aveugle || d.statut === 'cloturee' ? Bq.libelle : `n° ${Bq.code}`}</b></p>
    {X.type === 'a_non_a' ? (<Sec title="Tableau des réponses" className="mb-3">
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }} data-dg-tableau="">
        {[['aOui', 'Verre A, réponse « A »'], ['aNon', 'Verre A, réponse « non A »'], ['nonAOui', 'Verre non A, réponse « A »'], ['nonANon', 'Verre non A, réponse « non A »']].map(([k, l]) => <Field key={k} label={l} champ={`tableau.${k}`}><input className="inp" inputMode="numeric" value={tab[k]} disabled={lect} onChange={(e) => setTab({ ...tab, [k]: e.target.value.replace(/[^\d]/g, '') })} aria-label={l} data-dg-tab={k} /></Field>)}
      </div>{lect ? null : <div className="mt-2"><Btn kind="primary" onClick={() => actF((b) => degEssaiTableau(b, d.id, tab), 'Réponses enregistrées.')} data-dg-tab-ok="">✓ Enregistrer les réponses</Btn></div>}
    </Sec>) : (<Sec title={`Réponses (${(X.reponses || []).length} sur ${d.degustateurs.length})`} className="mb-3">
      <div className="tblwrap"><table className="tbl" data-dg-reponses=""><thead><tr><th>Dégustateur</th>{X.plan ? <th>Verres servis, dans l’ordre</th> : null}<th>Réponse</th></tr></thead><tbody>{d.degustateurs.map((g, i) => { const p = (X.plan || [])[i]; const x = rep(g);
        return (<tr key={g.id} data-dg-reponse={g.id}><td translate="no">{g.nom}</td>
          {X.plan ? <td>{p ? <span className="flex flex-wrap items-center gap-1">{p.reference ? <Chip tone="info">{`référence ${p.reference}`}</Chip> : null}{p.verres.map((v, j) => <Chip key={j} title={voir || d.statut === 'cloturee' ? `produit ${v.produit}` : undefined}><span className="num" translate="no">{v.code}</span>{voir || d.statut === 'cloturee' ? <span className="text-ink2">{` ${v.produit}`}</span> : null}</Chip>)}</span> : '—'}</td> : null}
          <td><div className="flex flex-wrap gap-1.5" role="group" aria-label={`Réponse de ${g.nom}`}>{(X.type === 'preference' ? [['A', 'Préfère A', { choix: 'A' }], ['B', 'Préfère B', { choix: 'B' }], ['0', 'Sans préférence', { choix: '' }]] : [['1', '✓ Juste', { correct: true }], ['0', '✕ Faux', { correct: false }]]).map(([k, l, v]) => { const on = x && (X.type === 'preference' ? x.choix === v.choix : x.correct === v.correct); return <button key={k} type="button" className={cx('opr-tog', on && 'on')} aria-pressed={!!on} disabled={lect} onClick={() => noter(g, on ? null : v)} data-dg-rep={k}>{l}</button>; })}</div></td></tr>); })}</tbody></table></div>
      {X.plan && !voir && d.statut !== 'cloturee' ? <p className="help mt-1">Les produits de chaque verre restent masqués : « Voir les noms » les montre à l’organisateur.</p> : null}
    </Sec>)}
    <Sec title="Résultat" className="mb-2"><div data-dg-essai-resultat="">
      {!t ? <Empty>Le résultat s’affiche dès la première réponse.</Empty> : X.type === 'preference' ? (<div><p><DgVerdict ok={t.significatif} oui={`Préférence significative pour ${t.prefere}`} non="Pas de préférence significative" /></p><p className="mt-1 text-sm num">{`${t.nA} pour A · ${t.nB} pour B${r.sans ? ` · ${r.sans} sans préférence (non comptés)` : ''} · p = ${dgP(t.p)} (test bilatéral, risque ${fmt(t.alpha * 100, 1)} %)`}</p></div>)
        : X.type === 'a_non_a' ? (<div><p><DgVerdict ok={t.significatif} oui="Les dégustateurs distinguent A de non-A" non="A et non-A ne sont pas distingués" /></p><p className="mt-1 text-sm num">{`« A » répondu pour ${pct1(t.reponsesA.quandA)} des verres A et ${pct1(t.reponsesA.quandNonA)} des verres non A · p = ${dgP(t.p)} · d′ = ${t.dPrime == null || !Number.isFinite(t.dPrime) ? '—' : fmt(t.dPrime, 2)}`}</p></div>)
          : (<div><p><DgVerdict ok={t.significatif} oui="Différence perçue" non="Différence non démontrée" />{t.similitude ? <span className="ml-2"><DgVerdict ok={t.similitude.similaire} oui="Similitude démontrée" non="Similitude non démontrée" /></span> : null}</p>
            <div className="mt-2 grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
              <Kpi label="Bonnes réponses" value={`${t.bonnes} / ${t.n}`} sub={`il en faut ${t.seuil == null ? '—' : t.seuil} pour conclure`} tone={t.significatif ? 'ok' : undefined} />
              <Kpi label="Probabilité du hasard (p)" value={dgP(t.p)} sub={`risque accepté ${fmt(t.alpha * 100, 1)} %`} />
              <Kpi label="Dégustateurs qui perçoivent" value={pct1(Math.max(0, t.pd))} sub={t.ic ? `entre ${pct1(Math.max(0, t.ic.pd[0]))} et ${pct1(Math.max(0, t.ic.pd[1]))} (95 %)` : 'estimation'} />
              {t.dPrime != null ? <Kpi label="Écart sensoriel (d′)" value={fmt(t.dPrime, 2)} sub="0 : identiques · 1 : seuil · 2 et plus : net" /> : null}
            </div>
            {r.effectif && t.n < r.effectif.n ? <p className="help mt-2">{`Panel réduit : avec ${t.n} réponses, seule une forte différence peut être démontrée. ${r.effectif.n} dégustateurs permettraient de détecter une différence perçue par la moitié d’entre eux (puissance 80 %).`}</p> : null}
            {t.similitude && !t.similitude.similaire ? <p className="help mt-1">{`Similitude : au plus ${t.similitude.max == null ? '—' : t.similitude.max} bonnes réponses permettraient de conclure que moins de ${pct1(t.similitude.pd0)} des dégustateurs perçoivent la différence.`}</p> : null}
          </div>)}
    </div></Sec>
  </div>);
}
/* ---------- classement ---------- */
function DegClassement({ d, lect, voir }) {
  const { db, act } = useApp(); const erreur = useErreurFiche(); const res = useMemo(() => degResultats(db, d), [db, d]); const C = d.classement; const E = d.echantillons; const r = res.classement || {}; const F = r.friedman;
  const [qui, setQui] = useState(() => (d.degustateurs.find((g) => !(C.rangs || []).some((x) => x.degustateurId === g.id)) || d.degustateurs[0]).id); const cur = (C.rangs || []).find((x) => x.degustateurId === qui);
  const [ordre, setOrdre] = useState(() => (cur ? cur.ordre : E.map((e) => e.id))); useEffect(() => { setOrdre(cur ? cur.ordre : E.map((e) => e.id)); }, [qui, d]);
  const bouger = (i, s) => { const j = i + s; if (j < 0 || j >= ordre.length) return; const o = [...ordre]; [o[i], o[j]] = [o[j], o[i]]; setOrdre(o); };
  const nom = (id) => degEchNom(d, E.find((e) => e.id === id) || {}, voir);
  const enregistrer = () => { const x = act((b) => degClassementRang(b, d.id, qui, ordre), 'Classement enregistré.'); if (x && !x.ok) erreur(x.msg, x.champ); else { const nx = d.degustateurs.find((g) => g.id !== qui && !(C.rangs || []).some((y) => y.degustateurId === g.id)); if (nx) setQui(nx.id); } };
  return (<div data-dg-classement="">
    {C.critere ? <p className="mb-2 text-sm">{'Critère : '}<b>{C.critere}</b></p> : null}
    {lect ? null : (<Sec title={`Classements saisis (${(C.rangs || []).length} sur ${d.degustateurs.length})`} className="mb-3">
      <div className="flex flex-wrap items-end gap-3"><Field label="Dégustateur"><ListeSelect className="inp" value={qui} onChange={(e) => setQui(e.target.value)} aria-label="Dégustateur" data-dg-classeur="">{d.degustateurs.map((g) => <option key={g.id} value={g.id} translate="no">{`${(C.rangs || []).some((x) => x.degustateurId === g.id) ? '✓ ' : ''}${g.nom}`}</option>)}</ListeSelect></Field></div>
      <ol className="dg-ordre mt-2" data-dg-ordre="">{ordre.map((id, i) => <li key={id} data-dg-ordre-item={id}><span className="dg-rang num">{i + 1}</span><b translate="no">{nom(id)}</b><span className="ml-auto flex gap-1"><Btn size="sm" disabled={i === 0} onClick={() => bouger(i, -1)} aria-label={`Monter ${nom(id)}`} data-dg-monter={id}>↑</Btn><Btn size="sm" disabled={i === ordre.length - 1} onClick={() => bouger(i, 1)} aria-label={`Descendre ${nom(id)}`} data-dg-descendre={id}>↓</Btn></span></li>)}</ol>
      <div className="mt-2 flex flex-wrap gap-2"><Btn kind="primary" onClick={enregistrer} data-dg-classer="">✓ Enregistrer ce classement</Btn>{cur ? <Btn onClick={() => act((b) => degClassementRang(b, d.id, qui, null), 'Classement retiré.')}>Retirer</Btn> : null}</div>
    </Sec>)}
    <Sec title="Résultat" className="mb-2"><div data-dg-classement-resultat="">{!F ? <Empty>Le résultat s’affiche à partir de deux classements.</Empty> : (<>
      <p><DgVerdict ok={F.significatif} oui="Les échantillons sont classés différemment" non="Pas de différence significative de classement" /> <span className="text-sm num">{`test de Friedman : F = ${fmt(F.F, 2)}, p = ${dgP(F.p)} (${F.J} dégustateurs, risque ${fmt(F.alpha * 100, 1)} %)`}</span></p>
      <div className="mt-2"><Tbl cartes={false} rows={E.map((e, i) => ({ e, i })).sort((a, b) => F.sommes[a.i] - F.sommes[b.i])} cols={[{ h: 'Échantillon', r: (x) => <b translate="no">{nom(x.e.id)}</b> }, { h: 'Somme des rangs', cls: 'r', r: (x) => <span className="num" data-dg-somme={x.e.id}>{fmt(F.sommes[x.i], 1)}</span> }, { h: 'Rang moyen', cls: 'r', r: (x) => <span className="num">{fmt(F.moyennes[x.i], 2)}</span> }]} /></div>
      {F.significatif ? <p className="help mt-1">{`Deux échantillons diffèrent quand leurs sommes de rangs s’écartent d’au moins ${fmt(F.ppds, 1)} : `}<span translate="no">{F.paires.filter((p) => p.significatif).map((p) => `${nom(E[p.i].id)} ≠ ${nom(E[p.j].id)}`).join(' · ') || '—'}</span></p> : null}
      {r.page ? <p className="help mt-1 num">{`Ordre attendu (test de Page) : p = ${dgP(r.page.p)} — ${r.page.significatif ? 'l’ordre attendu est retrouvé' : 'l’ordre attendu n’est pas retrouvé'}.`}</p> : null}
    </>)}</div></Sec>
  </div>);
}
/* ---------- fiches papier (à codes) et résultats à imprimer ---------- */
function DegPapier({ d, quoi, onClose }) {
  const { db } = useApp(); const [niveau, setNiveau] = useState(() => ftNiveau(d.niveauDefaut)); const def = ftDef(db, d); const pres = def.presentation || {}; const ref = useRef(null); const out = useReportOutput(ref, `oenotrack-degustation-${d.numero}-${quoi}`, { orientation: 'portrait' }); const B = degBareme(d, db); const E = d.echantillons; const res = quoi === 'resultats' ? degResultats(db, d) : null; // 0.122.0-alpha.1 : fiche simplifiée ou expert, présentation de la fiche type
  const cndP = (c) => (c.cond ? <span className="text-xs" data-dg-papier-cond={c.id}>{' ('}<FcResume si={c.cond} cibles={ftCondCibles(ftDef(db, d))} />{')'}</span> : null); // 0.123.0-alpha.1 : critère conditionnel sur la fiche à remplir
  const nomE = (e) => (quoi === 'resultats' ? e.libelle : d.aveugle ? `n° ${e.code}` : e.libelle); const sousT = `${degEtape(d.etape).label} · ${fmtDate(d.date)} · ${d.numero}`;
  const cases = (L) => <span className="dg-cases">{L.map((n) => <span key={n}><span className="dg-case" />{n}</span>)}</span>;
  const feuille = (g, e) => { const Bn = niveau === 'simple' ? { ...B, parties: [] } : B; return (<div key={`${g.id}${e.id}`} className="rpt-item dg-papier" style={pres.couleur ? { '--ft-couleur': pres.couleur } : undefined} data-dg-papier-niveau={niveau}><ReportHead title={`${pres.titre || 'Fiche de dégustation'} — ${nomE(e)}`} sub={`${sousT} · ${(FT_NIVEAUX.find((x) => x[0] === niveau) || [])[1]}`} />
    {pres.entete ? <p className="dg-ligne dg-petit" translate="no">{pres.entete}</p> : null}
    <table><tbody><tr><th>Dégustateur</th><td translate="no">{g.nom}</td><th>Échantillon</th><td translate="no">{nomE(e)}</td></tr></tbody></table>
    {degCriteres(db, d, e, { niveau }).map((r) => (<div key={r.id}><h3 className="ft-papier-t">{r.label}</h3>{r.criteres.map((c) => (c.niveaux ? <p key={c.id} className="dg-ligne"><b>{c.label}</b>{cndP(c)}{cases(c.niveaux)}</p>
      : c.type === 'texte' ? <p key={c.id} className="dg-ligne"><b>{c.label}</b>{cndP(c)}<span className="dg-trait" /></p>
        : c.type === 'nombre' ? <p key={c.id} className="dg-ligne"><b>{c.label}</b>{cndP(c)}<span className="dg-notecase">{`…… ${c.unite || ''}`}</span></p>
          : c.type === 'ouinon' ? <p key={c.id} className="dg-ligne"><b>{c.label}</b>{cndP(c)}{cases(['Oui', 'Non'])}</p>
            : c.type === 'choix' ? <p key={c.id} className="dg-ligne"><b>{c.label}</b>{cases(c.options)}</p>
              : c.type === 'aromes' ? <div key={c.id}>{ftAromes(db, def).map((f) => <p key={f.id} className="dg-ligne dg-petit"><b>{f.label}</b>{cases(f.descripteurs)}</p>)}</div>
                : c.type === 'defauts' ? <div key={c.id}>{ftDefauts(db, def).map((f) => <p key={f.id} className="dg-ligne dg-petit"><b>{f.label}</b>{cases(f.descripteurs)}</p>)}</div>
                  : c.type === 'note' ? <p key={c.id} className="dg-ligne"><b>{`Note / ${Bn.total}`}</b>{Bn.parties.length ? Bn.parties.map(([k, lab, max]) => <span key={k} className="dg-notecase">{`${lab} …… / ${max}`}</span>) : null}<span className="dg-notecase"><b>{`Total …… / ${Bn.total}`}</b></span></p>
                    : c.type === 'texteLong' ? <div key={c.id}><p className="dg-ligne"><b>{c.label}</b></p><div className="dg-zone" /></div>
                      : c.type === 'decision' ? <p key={c.id} className="dg-ligne"><b>Avis</b>{cases(DG_DECISIONS.map((x) => x[1]))}</p> : null))}</div>))}
    <DegQuestionsPapier d={d} />
    {pres.pied ? <p className="dg-ligne dg-petit" translate="no">{pres.pied}</p> : null}
  </div>); };
  const feuilleEssai = (g, i) => { const X = d.essai; const p = (X.plan || [])[i]; return (<div key={g.id} className="rpt-item dg-papier"><ReportHead title={dgEssaiNom(X.type)} sub={sousT} />
    <table><tbody><tr><th>Dégustateur</th><td translate="no">{g.nom}</td><th>Caractère comparé</th><td>{X.attribut || '—'}</td></tr></tbody></table>
    <h3>Verres servis, de gauche à droite</h3><p className="dg-verres">{p ? <>{p.reference ? <span className="dg-verre">{`Référence ${p.reference === 'A' ? '(témoin)' : ''}`}</span> : null}{p.verres.map((v, j) => <span key={j} className="dg-verre num" translate="no">{v.code}</span>)}</> : E.map((e) => <span key={e.id} className="dg-verre num" translate="no">{e.code}</span>)}</p>
    <h3>Votre réponse</h3><p className="dg-ligne">{X.type === 'triangulaire' ? 'Deux verres sont identiques. Entourez le code du verre différent.' : X.type === 'duo_trio' ? 'Entourez le code du verre identique à la référence.' : X.type === 'tetrade' ? 'Formez deux groupes de deux verres identiques : notez les codes de chaque groupe.' : X.type === 'deux_sur_cinq' ? 'Deux verres sont d’un vin, trois de l’autre. Entourez les deux verres du même vin.' : X.type === 'preference' ? 'Entourez le code du verre que vous préférez.' : X.type === 'a_non_a' ? 'Pour chaque verre, indiquez s’il s’agit de A ou non.' : `Entourez le code du verre le plus marqué${X.attribut ? ` (${X.attribut})` : ''}.`}</p>
    <p className="dg-ligne dg-petit">Même en cas de doute, donnez une réponse.</p><div className="dg-zone" /></div>); };
  const feuilleClass = (g) => (<div key={g.id} className="rpt-item dg-papier"><ReportHead title="Classement des vins" sub={sousT} /><table><tbody><tr><th>Dégustateur</th><td translate="no">{g.nom}</td><th>Critère</th><td>{d.classement.critere || '—'}</td></tr></tbody></table>
    <h3>Classez les échantillons</h3><table><thead><tr><th>Rang</th><th>Code de l’échantillon</th><th>Remarques</th></tr></thead><tbody>{E.map((_, i) => <tr key={i}><td>{i + 1}</td><td /><td /></tr>)}</tbody></table><p className="dg-ligne dg-petit">{`Échantillons : ${E.map((e) => nomE(e)).join(' · ')}`}</p></div>);
  const resultats = () => (<div className="rpt-item"><ReportHead title={`Dégustation ${d.numero} — ${degTitre(d)}`} sub={sousT} />
    <table><tbody><tr><th>Étape</th><td>{degEtape(d.etape).label}</td><th>Genre</th><td>{d.genre === 'essai' ? dgEssaiNom(d.essai.type) : DG_GENRE_COURT[d.genre]}</td></tr><tr><th>Dégustateurs</th><td colSpan="3" translate="no">{d.degustateurs.map((g) => g.nom).join(', ')}</td></tr>{d.notes ? <tr><th>Conditions</th><td colSpan="3" translate="no">{d.notes}</td></tr> : null}</tbody></table>
    {d.genre === 'fiche' ? (<><h3>Notes</h3><RTable head={['Échantillon', 'Code', 'Fiches', `Note moyenne / ${B.total}`, 'Écart-type', ...B.parties.map(([, lab, max]) => `${lab} / ${max}`), 'Descripteurs cités', 'Avis']} rows={(res.echantillons || []).map((e) => [e.libelle, e.code, e.n, e.note == null ? '—' : fmt(e.note, 1), e.ecartType == null ? '—' : fmt(e.ecartType, 2), ...B.parties.map(([k]) => (e.parties[k] == null ? '—' : fmt(e.parties[k], 1))), [...e.aromes.slice(0, 8).map((a) => a.descripteur), ...e.defauts.map((a) => `altération : ${a.descripteur}`)].join(', '), DG_DECISIONS.filter((x) => e.decisions[x[0]]).map((x) => `${x[1]} × ${e.decisions[x[0]]}`).join(', ')])} />
      {res.anova ? <p>{`Analyse de variance : F = ${fmt(res.anova.produit.F, 2)}, p = ${dgP(res.anova.produit.p)} — ${res.anova.produit.significatif ? 'différence significative entre les échantillons' : 'pas de différence significative entre les échantillons'}.`}</p> : null}
      <DegPlusImpression d={d} />{/* 0.180.0-alpha.1 : questions, critères à choix, décision */}
      <DgGraphiquesImpression d={d} />{/* 0.126.0-alpha.1 : graphiques des résultats imprimés */}
      <h3>Commentaires</h3><RTable head={['Échantillon', 'Dégustateur', 'Note', 'Commentaire']} rows={(d.evaluations || []).map((v) => [(E.find((e) => e.id === v.echantillonId) || {}).libelle || '', (d.degustateurs.find((g) => g.id === v.degustateurId) || {}).nom || '', Number.isFinite(v.note) ? fmt(v.note, 1) : '—', v.commentaire || ''])} empty="Aucune fiche." /></>) : null}
    {d.genre === 'essai' ? (<><h3>Essai comparatif</h3><p>{`A : ${E[0] ? (E.find((e) => e.id === d.essai.a) || E[0]).libelle : ''} · B : ${(E.find((e) => e.id === d.essai.b) || E[1] || {}).libelle || ''}${d.essai.attribut ? ` · ${d.essai.attribut}` : ''}`}</p><p><b>{degEssaiPhrase(d, res) || 'Aucune réponse saisie.'}</b></p>
      {d.essai.plan ? <RTable head={['Dégustateur', 'Verres servis', 'Produits', 'Réponse']} rows={d.degustateurs.map((g, i) => { const p = d.essai.plan[i]; const x = (d.essai.reponses || []).find((y) => y.degustateurId === g.id); return [g.nom, p ? p.verres.map((v) => v.code).join(' · ') : '', p ? p.presentation : '', !x ? '—' : x.correct ? 'juste' : 'faux']; })} /> : null}</>) : null}
    {d.genre === 'classement' && res.classement && res.classement.friedman ? (<><h3>Classement des vins</h3><RTable head={['Échantillon', 'Code', 'Somme des rangs', 'Rang moyen']} rows={E.map((e, i) => [e.libelle, e.code, fmt(res.classement.friedman.sommes[i], 1), fmt(res.classement.friedman.moyennes[i], 2)])} /><p>{`Test de Friedman : F = ${fmt(res.classement.friedman.F, 2)}, p = ${dgP(res.classement.friedman.p)} — ${res.classement.friedman.significatif ? 'les échantillons sont classés différemment' : 'pas de différence significative de classement'}.`}</p></>) : null}
    {E.some((e) => e.fictif || e.dosage) ? <><h3>Recettes et doses des essais</h3><RTable head={['Échantillon', 'Code', 'Recette', 'Dosage']} rows={E.filter((e) => e.fictif || e.dosage).map((e) => [e.libelle, e.code, degFictifTexte(e) || e.composition || '', degDosageTexte(e)])} /></> : null}
    {d.conclusion ? <><h3>Conclusion</h3><p translate="no">{d.conclusion}</p></> : null}</div>);
  return (<Sheet wide title={quoi === 'resultats' ? 'Résultats à imprimer' : 'Fiches à remplir'} sub={quoi !== 'resultats' && d.aveugle ? `${d.numero} · A4 portrait · à l’aveugle : seuls les codes sont imprimés` : `${d.numero} · A4 portrait`} onClose={onClose} footer={<><Btn onClick={onClose}>Fermer</Btn><BoutonsSortie out={out} /></>}>
    {quoi !== 'resultats' && d.genre === 'fiche' ? <FtNiveauChoix niveau={niveau} onChange={setNiveau} /> : null}
    <div className="fiche-scroll"><div ref={ref} className="report" data-dg-impression={quoi}>{quoi === 'resultats' ? resultats() : d.genre === 'essai' ? d.degustateurs.map(feuilleEssai) : d.genre === 'classement' ? d.degustateurs.map(feuilleClass) : d.degustateurs.flatMap((g) => E.map((e) => feuille(g, e)))}</div></div>
  </Sheet>);
}
/* ---------- une dégustation ---------- */
function DegSheet({ id, onClose }) {
  const { db, act, confirm, showLot, showFini, moi, uid, secu } = useApp(); const actF = useActFiche(); const lectM = useLectureSeule('degustation'); const d = degDe(db, id); const mode = useDgMode();
  const [saisie, setSaisie] = useState(null); const [guidee, setGuidee] = useState(null); const [accueil, setAccueil] = useState(false); const [form, setForm] = useState(false); const [papier, setPapier] = useState(null); const [voir0, setVoir] = useState(false); const [concl, setConcl] = useState(null); const [tour, setTour] = useState(false); const [autre, setAutre] = useState(''); // 0.120.0-alpha.1 : tour suivant, autre tour ouvert
  if (!d) return <Sheet title="Dégustation introuvable" onClose={onClose}><Empty>Cette dégustation n’existe plus.</Empty></Sheet>;
  // 0.119.0-alpha.1 : rôle dans la séance — l'animateur voit et règle tout ; un dégustateur voit sa fiche, puis les résultats une fois la séance clôturée
  const acc = degAcces(db, d, uid); const anim = acc.animateur;
  const close = d.statut === 'cloturee'; const lect = (anim ? lectM : false) || close || isLocked(db, d.date); const voir = (anim && voir0) || !d.aveugle || close; const B = degBareme(d, db); const av = degAvancement(d); const res = acc.resultats ? degResultats(db, d) : null;
  const moiG = acc.degustateurId ? d.degustateurs.find((g) => g.id === acc.degustateurId) : (d.degustateurs.find((g) => g.operateurId && g.operateurId === moi) || (anim ? d.degustateurs[0] : null)); const moiD = moiG ? moiG.id : '';
  const ev = (e, g) => (d.evaluations || []).find((x) => x.echantillonId === e.id && x.degustateurId === g.id);
  const suppr = async () => { if (await confirm({ title: 'Supprimer cette dégustation ?', body: `${d.numero} — ${degTitre(d)} : ses fiches et ses réponses sont supprimées avec elle.`, ok: 'Supprimer', danger: true })) { const r = act((b) => degDelete(b, d.id), 'Dégustation supprimée.'); if (r && r.ok) onClose(); } };
  const prochain = () => degProchainPour(d, moiD) || d.echantillons[0];
  // 0.122.0-alpha.1 : fiche choisie par le dégustateur (son dernier choix sur l'appareil, sinon celle proposée par la séance) — simplifiée : pas à pas ; expert : la fiche entière
  const deguster = () => { const g = (d.degustateurs || []).find((x) => x.id === moiD); if (ftNiveauPropose(d, g, ftNiveauMemoLire(), mode.expert ? 'expert' : 'simple') === 'expert') setSaisie({ e: prochain().id, g: moiD }); else setGuidee(moiD); };
  const G = anim ? d.degustateurs : d.degustateurs.filter((g) => g.id === moiD);
  const animNom = d.animateurId ? utilisateurNom(db, d.animateurId) : '';
  return (<Sheet wide title={<span><span aria-hidden="true">{`${degEtape(d.etape).icone} `}</span><span translate={d.titre ? 'no' : undefined}>{degTitre(d)}</span></span>} sub={`${d.numero} · ${fmtDate(d.date)} · ${d.genre === 'essai' ? dgEssaiNom(d.essai.type) : d.genre === 'classement' ? 'Classement des vins' : DG_FICHES[d.fiche].label} · ${d.degustateurs.length} dégustateur(s)`} onClose={onClose}
    footer={<><Btn onClick={onClose}>Fermer</Btn>{!lect && d.genre === 'fiche' && moiD ? <Btn kind="primary" onClick={deguster} data-dg-saisir="">{anim ? '✎ Saisir une fiche' : '✎ Déguster'}</Btn> : null}</>}>
    <div data-dg-seance={d.id} data-dg-statut={d.statut} data-dg-role={anim ? 'animateur' : acc.degustateurId ? 'degustateur' : 'lecteur'}>
      <div className="mb-3 flex flex-wrap items-center gap-2 no-print">
        <Chip tone={close ? 'ok' : 'info'}>{close ? '✓ Clôturée' : 'En cours'}</Chip>{anim ? <Chip>{`${av.fait} / ${av.attendu} ${d.genre === 'fiche' ? 'fiche(s)' : d.genre === 'essai' ? 'réponse(s)' : 'classement(s)'}`}</Chip> : null}{d.aveugle ? <Chip tone="info">◐ à l’aveugle</Chip> : null}
        {secu && animNom ? <Chip data-dg-animateur-nom="">{'Animateur : '}<span translate="no">{animNom}</span></Chip> : null}
        {anim && d.aveugle && !close ? <Btn size="sm" kind="ghost" onClick={() => setVoir(!voir0)} aria-pressed={voir0} data-dg-voir="">{voir0 ? '🙈 Masquer les noms' : '👁 Voir les noms'}</Btn> : null}
        <DgModeBascule mode={mode} />
        <DegToursChips d={d} onOuvrir={setAutre} />{degChoixActif(d) ? <Chip tone="info" data-dg-choix-chip="">⛙ Choix d’assemblage</Chip> : null}
        {anim ? <span className="ml-auto flex flex-wrap gap-1.5">
          {close && !lectM && d.genre === 'fiche' && d.echantillons.length > 1 && !(d.tourSuivantId && degDe(db, d.tourSuivantId)) && dgDroit(db, uid, 'animer') ? <Btn size="sm" onClick={() => setTour(true)} data-dg-tour-suivant="">{`➜ Tour ${degTourN(d) + 1}…`}</Btn> : null}
          {!lect && d.genre === 'fiche' ? <Btn size="sm" onClick={() => setAccueil(true)} data-dg-accueil-ouvrir="">👥 Accueil des dégustateurs</Btn> : null}
          <Btn size="sm" onClick={() => setPapier('fiches')} data-dg-papier="">🖨 Fiches à remplir</Btn><Btn size="sm" onClick={() => setPapier('resultats')} data-dg-imprimer-resultats="">🖨 Résultats</Btn>
          {lectM ? null : close ? <Btn size="sm" onClick={() => act((b) => degRouvrir(b, d.id), 'Dégustation rouverte.')} data-dg-rouvrir="">Rouvrir</Btn> : <><Btn size="sm" onClick={() => setForm(true)} data-dg-modifier="">✎ Modifier</Btn><Btn size="sm" kind="ghost" className="text-bad" onClick={suppr} data-dg-supprimer="">Supprimer…</Btn></>}
        </span> : acc.resultats ? <span className="ml-auto"><Btn size="sm" onClick={() => setPapier('resultats')} data-dg-imprimer-resultats="">🖨 Résultats</Btn></span> : null}
      </div>
      {d.notes ? <p className="help mb-2" translate="no">{d.notes}</p> : null}
      {anim && secu && !close ? <DegInvites d={d} /> : null}
      {d.genre === 'fiche' ? (<>
        {G.length ? <Sec title={anim ? 'Échantillons et fiches' : 'Ma fiche'} className="mb-4"><div className="tblwrap"><table className="tbl dg-grille-t" data-dg-grille=""><thead><tr><th>Échantillon</th>{G.map((g) => <th key={g.id} className="r" translate="no">{g.nom}</th>)}{res ? <th className="r">Note moyenne</th> : null}</tr></thead>
          <tbody>{d.echantillons.map((e) => { const m = ((res || {}).echantillons || []).find((x) => x.id === e.id) || {}; return (<tr key={e.id} data-dg-ligne={e.id}>
            <td><b translate="no">{degEchNom(d, e, voir)}</b>{d.aveugle && voir ? <span className="ml-1 text-xs text-ink2 num">{`n° ${e.code}`}</span> : null}{voir && e.lotId ? <button type="button" className="linkish ml-2 text-xs" onClick={() => showLot(e.lotId)}>lot ↗</button> : voir && e.finiId ? <button type="button" className="linkish ml-2 text-xs" onClick={() => showFini(e.finiId)}>lot fini ↗</button> : null}
              {voir && (e.fictif || e.dosage) ? <span className="block text-xs text-ink2" data-dg-ech-detail={e.id}>{e.fictif ? <span translate="no">{degFictifTexte(e)}</span> : null}{e.fictif && e.dosage ? ' · ' : ''}{e.dosage ? <DgDosage e={e} /> : null}</span> : null}</td>
            {G.map((g) => { const v = ev(e, g); const dc = v ? dgDecision(v.decision) : null; return <td key={g.id} className="r"><button type="button" className={cx('dg-cellule', v && 'fait')} onClick={() => setSaisie({ e: e.id, g: g.id })} disabled={lect && !v} aria-label={`${g.nom}, ${degEchNom(d, e, voir)} : ${v ? 'fiche saisie' : 'fiche à saisir'}`} data-dg-cellule={`${e.id}:${g.id}`}>{v ? <><span className="num">{Number.isFinite(v.note) ? fmt(v.note, 1) : '✓'}</span>{dc ? <span className={cx('dg-pt', `dg-pt-${dc[2]}`)} title={dc[1]} /> : null}{(v.defauts || []).length ? <span title="Altération signalée"> ⚠</span> : null}</> : lect ? '—' : '＋'}</button></td>; })}
            {res ? <td className="r"><b className="num">{m.note == null ? '—' : fmt(m.note, 1)}</b></td> : null}</tr>); })}</tbody></table></div>
          <p className="help mt-1">{`Notation : ${B.label}. Touchez une case pour saisir ou relire la fiche d’un dégustateur.`}</p></Sec> : null}
        {degChoixActif(d) ? <DegChoixSec d={d} acc={acc} lect={lect} voir={voir} moiD={moiD} expert={mode.expert} /> : null}
        {res || anim ? <DegAnalysesSec d={d} voir={voir} expert={mode.expert} lect={lect || !anim} /> /* 0.121.0-alpha.1 : analyses des essais */ : null}
        {res ? <Sec title="Résultats" className="mb-4"><DegResultats d={d} voir={voir} expert={mode.expert} /></Sec> : <div className="mb-4" data-dg-resultats-fermes=""><Notice tone="info">{acc.degustateurId ? 'Les résultats s’ouvrent à la clôture de la séance.' : 'Votre profil ne donne pas accès aux résultats de cette séance.'}</Notice></div>}</>) : null}
      {d.genre === 'essai' ? (anim || acc.resultats ? <DegEssai d={d} lect={lect || !anim} voir={voir} /> : <Notice tone="info">L’animateur saisit les réponses de l’essai ; le résultat s’ouvre à la clôture.</Notice>) : null}
      {d.genre === 'classement' ? (anim || acc.resultats ? <DegClassement d={d} lect={lect || !anim} voir={voir} /> : <Notice tone="info">L’animateur saisit les classements ; le résultat s’ouvre à la clôture.</Notice>) : null}
      {anim || close ? <Sec title="Conclusion" className="mt-4 mb-2">{close ? <p className="text-sm" translate="no" data-dg-conclusion="">{d.conclusion || '—'}</p> : lectM ? <p className="text-sm text-ink2">Dégustation en cours.</p> : (<>
        <TA rows={2} value={concl == null ? d.conclusion || '' : concl} onChange={setConcl} placeholder="Décision prise, suite à donner (assemblage retenu, dosage choisi, lot à revoir…)" aria-label="Conclusion" data-dg-conclusion-saisie="" />
        <div className="mt-2 flex flex-wrap gap-2">{d.genre === 'essai' && degEssaiPhrase(d, res) ? <Btn size="sm" onClick={() => setConcl(degEssaiPhrase(d, res))} data-dg-proposer="">Reprendre le résultat</Btn> : null}<Btn kind="primary" onClick={() => actF((b) => degCloturer(b, d.id, concl == null ? d.conclusion || '' : concl, uid), 'Dégustation clôturée.')} data-dg-cloturer="">✓ Clôturer la dégustation</Btn></div>
        <p className="help mt-1">Clôturée, la dégustation ne se modifie plus (elle peut être rouverte), les noms des échantillons dégustés à l’aveugle sont révélés et les dégustateurs voient les résultats.</p></>)}</Sec> : null}
    </div>
    {saisie ? <DegFicheSaisie degId={d.id} ech0={saisie.e} dg0={saisie.g} voir={voir} seul={!anim} onClose={() => setSaisie(null)} /> : null}
    {guidee ? <DegGuideeSheet degId={d.id} dgId={guidee} voir={voir} onClose={() => setGuidee(null)} /> : null}
    {accueil ? <DegAccueil degId={d.id} onClose={() => setAccueil(false)} /> : null}
    {form ? <DegForm id={d.id} onClose={() => setForm(false)} /> : null}
    {papier ? <DegPapier d={d} quoi={papier} onClose={() => setPapier(null)} /> : null}
    {tour ? <DegTourSuivantSheet d={d} voir={voir} onClose={() => setTour(false)} onCree={(nid0) => { setTour(false); setAutre(nid0); }} /> : null}
    {autre ? <DegSheet id={autre} onClose={() => setAutre('')} /> : null}
  </Sheet>);
}
// ouverture depuis un lot, une cuve, le choix des opérations : création préremplie, puis la séance (ou la fiche si un seul vin et un seul dégustateur)
function DegOuvrir({ preset, onClose }) {
  const { db, R } = useApp(); const [etat, setEtat] = useState(() => (preset && preset.id ? { id: preset.id } : null)); const [rapide, setRapide] = useState(null); const fait = useRef(false); // dégustation créée : la suite (fiche ou séance) remplace le formulaire, la fenêtre reste ouverte
  const pr = useMemo(() => (preset && !preset.id ? { ...(degPresetLot(db, R, preset) || {}), ...(preset.etape ? { etape: preset.etape } : {}), ...(preset.genre ? { genre: preset.genre } : {}) } : null), []);
  if (rapide) { const d = degDe(db, rapide); return d ? <DegFicheSaisie degId={rapide} ech0={d.echantillons[0].id} dg0={d.degustateurs[0].id} voir onClose={() => { setRapide(null); setEtat({ id: rapide }); }} /> : null; }
  if (etat) return <DegSheet id={etat.id} onClose={onClose} />;
  return <DegForm preset={pr} onClose={() => { if (!fait.current) onClose(); }} onFait={(id, o) => { fait.current = true; if (o.genre === 'fiche' && o.unSeul) setRapide(id); else setEtat({ id }); }} />;
}
// fiche d'un lot : ses dégustations
function DegLotBloc({ lotId }) {
  const { db, openDeg, uid } = useApp(); const L = useMemo(() => degDuLot(db, lotId).filter((x) => degAcces(db, x.d, uid).resultats), [db, lotId, uid]); if (!moduleActif(db, 'degustation')) return null;
  return (<Sec title={`Dégustations (${L.length})`} className="mb-5" data-lot-degustations={L.length} right={dgDroit(db, uid, 'animer') ? <Btn size="sm" onClick={() => openDeg({ lotId })}>＋ Déguster</Btn> : null}>
    <FictifLotNotice lotId={lotId} />
    <DgCourbesLot lotId={lotId} L={L} />
    <Tbl rows={L.slice(0, 12)} empty="Aucune dégustation de ce lot." onRow={(x) => openDeg({ id: x.d.id })} cols={[{ h: 'Date', r: (x) => <span className="num">{fmtDate(x.d.date)}</span> }, { h: 'Étape', r: (x) => degEtape(x.d.etape).court }, { h: 'Note', cls: 'r', r: (x) => <b className="num">{x.note == null ? '—' : `${fmt(x.note, 1)} / ${degBareme(x.d, db).total}`}</b> },
      { h: 'Avis', r: (x) => { const dc = dgDecision(x.decision); return dc ? <Chip tone={dc[2]}>{dc[1]}</Chip> : '—'; } }, { h: 'Commentaire', r: (x) => <span translate="no">{x.commentaire || '—'}</span> }]} />
  </Sec>);
}
/* ---------- calculateur d'essais (sans séance) ---------- */
function DegCalculateur() {
  const { db } = useApp(); const g = degReglage(db); const [f, setF] = useState({ type: 'triangulaire', n: '', k: '', alpha: g.alpha, pd: '50', puissance: 0.8, sim: false, pdSim: '30' }); const set = (p) => setF((x) => ({ ...x, ...p }));
  const n = parseInt(f.n, 10); const k = parseInt(f.k, 10); const t = n > 0 && k >= 0 && k <= n ? dgEssai(f.type, n, k, { alpha: f.alpha, ...(f.sim ? { similitude: { pd: num(f.pdSim) / 100, beta: 0.05 } } : {}) }) : null; const eff = dgEffectif(f.type, num(f.pd) / 100, f.alpha, f.puissance);
  const entier = (v) => v.replace(/[^\d]/g, '');
  return (<div data-dg-calculateur="">
    <Aide id="degustation-calculateur" titre="Calculateur d’essais">Pour un essai fait hors d’Œnotrack : choisissez le type d’essai, le nombre de réponses et le nombre de bonnes réponses. Le calcul suit les lois binomiales des normes (triangulaire ISO 4120, duo-trio ISO 10399, par paires ISO 5495) ; d′ est l’écart sensoriel du modèle de Thurstone.</Aide>
    <Sec title="Un essai est-il concluant ?">
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>
        <Field label="Type d’essai"><ListeSelect className="inp" value={f.type} onChange={(e) => set({ type: e.target.value })} data-dg-calc-type="">{Object.keys(DG_ESSAIS).map((x) => <option key={x} value={x}>{DG_ESSAIS[x].nom}</option>)}</ListeSelect></Field>
        <Field label="Nombre de réponses"><input className="inp" inputMode="numeric" value={f.n} onChange={(e) => set({ n: entier(e.target.value) })} aria-label="Nombre de réponses" data-dg-calc-n="" /></Field>
        <Field label="Bonnes réponses"><input className="inp" inputMode="numeric" value={f.k} onChange={(e) => set({ k: entier(e.target.value) })} aria-label="Bonnes réponses" data-dg-calc-k="" /></Field>
        <Field label="Risque d’erreur accepté (α)"><ListeSelect className="inp" value={String(f.alpha)} onChange={(e) => set({ alpha: Number(e.target.value) })} aria-label="Risque d’erreur accepté">{DG_ALPHAS.map(([v, l]) => <option key={v} value={String(v)}>{l}</option>)}</ListeSelect></Field>
      </div>
      <div className="mt-2 flex flex-wrap items-end gap-3"><Check checked={f.sim} onChange={(v) => set({ sim: v })} label="Vérifier aussi la similitude" />{f.sim ? <Field label="Part de dégustateurs qui percevraient la différence, au plus (%)"><NI value={f.pdSim} onChange={(v) => set({ pdSim: v })} style={{ maxWidth: 120 }} /></Field> : null}</div>
      {t ? (<div className="mt-3" data-dg-calc-resultat=""><p><DgVerdict ok={t.significatif} oui="Différence perçue" non="Différence non démontrée" />{t.similitude ? <span className="ml-2"><DgVerdict ok={t.similitude.similaire} oui="Similitude démontrée" non="Similitude non démontrée" /></span> : null}</p>
        <div className="mt-2 grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}><Kpi label="Bonnes réponses" value={`${t.bonnes} / ${t.n}`} sub={`il en faut ${t.seuil == null ? '—' : t.seuil} pour conclure`} tone={t.significatif ? 'ok' : undefined} /><Kpi label="Probabilité du hasard (p)" value={dgP(t.p)} sub={`risque accepté ${fmt(t.alpha * 100, 1)} %`} /><Kpi label="Dégustateurs qui perçoivent" value={`${fmt(Math.max(0, t.pd) * 100, 0)} %`} sub="estimation" />{t.dPrime != null ? <Kpi label="Écart sensoriel (d′)" value={fmt(t.dPrime, 2)} sub="0 : identiques · 2 et plus : net" /> : null}</div></div>) : <p className="help mt-3">Saisissez le nombre de réponses et de bonnes réponses.</p>}
    </Sec>
    <Sec title="Combien de dégustateurs faut-il ?">
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }}>
        <Field label="Part de dégustateurs qui perçoivent la différence (%)"><NI value={f.pd} onChange={(v) => set({ pd: v })} aria-label="Part de dégustateurs qui perçoivent la différence" data-dg-calc-pd="" /></Field>
        <Field label="Puissance (chance de la démontrer)"><ListeSelect className="inp" value={String(f.puissance)} onChange={(e) => set({ puissance: Number(e.target.value) })} aria-label="Puissance">{[[0.7, '70 %'], [0.8, '80 %'], [0.9, '90 %'], [0.95, '95 %']].map(([v, l]) => <option key={v} value={String(v)}>{l}</option>)}</ListeSelect></Field>
      </div>
      <p className="mt-2" data-dg-calc-effectif={eff ? eff.n : ''}>{eff ? <><b className="disp text-2xl num">{eff.n}</b>{` dégustateurs (ou réponses), dont au moins ${eff.seuil} bonnes réponses pour conclure.`}</> : 'Aucun effectif raisonnable ne permet de le démontrer (plus de 2 000 réponses).'}</p>
    </Sec>
  </div>);
}
/* ---------- réglages : options désactivables ---------- */
function DegReglages() {
  const { db, act } = useApp(); const lect = useLectureSeule('degustation'); const g = degReglage(db); const regler = (p, msg) => act((b) => degReglageSet(b, p), msg || 'Réglage enregistré.');
  const basc = (cle, id) => regler({ [cle]: g[cle].includes(id) ? g[cle].filter((x) => x !== id) : [...g[cle], id] });
  const Liste = ({ titre, cle, items, data }) => (<Group label={titre} className="mb-3"><div className="flex flex-wrap gap-1.5" data-dg-reglage={data}>{items.map(([id, lab]) => { const on = !g[cle].includes(id); return <button key={id} type="button" className={cx('opr-tog', on && 'on')} aria-pressed={on} disabled={lect} onClick={() => basc(cle, id)} data-dg-option={id}>{lab}</button>; })}</div></Group>);
  return (<div data-dg-reglages="">
    <FichesDegustationSec />
    <Aide id="degustation-reglages" titre="Options de la dégustation">Tout ce qui est décoché disparaît des formulaires de dégustation ; rien n’est supprimé des dégustations déjà saisies. Ces réglages sont communs à tous les appareils.</Aide>
    <Sec title="Étapes où l’on déguste">{Liste({ titre: 'Étapes proposées', cle: 'etapesOff', data: 'etapes', items: DG_ETAPES.map((e) => [e.id, e.label]) })}</Sec>
    <Sec title="Critères de la fiche">{DG_RUBRIQUES.filter((r) => r.criteres.some((c) => c.echelle || c.echelleParCouleur || c.type === 'texte')).map((r) => <div key={r.id}>{Liste({ titre: r.label, cle: 'criteresOff', data: `criteres-${r.id}`, items: r.criteres.filter((c) => !c.ancien && (c.echelle || c.echelleParCouleur || c.type === 'texte')).map((c) => [c.id, c.label]) })}</div>)}
      {Liste({ titre: 'Autres rubriques', cle: 'criteresOff', data: 'criteres-autres', items: [['aromes', 'Arômes'], ['defauts', 'Altérations'], ['note', 'Note'], ['commentaire', 'Commentaires'], ['decision', 'Avis (à retenir, à revoir, à écarter)']] })}</Sec>
    <Sec title="Questions de la séance"><DgJarPlus lect={lect} /></Sec>{/* 0.196.0-alpha.1 */}
    <Sec title="Familles d’arômes et d’altérations">{Liste({ titre: 'Arômes', cle: 'famillesOff', data: 'familles', items: DG_AROMES.map((f) => [f[0], f[1]]) })}<DgAromesPlus lect={lect} />{Liste({ titre: 'Altérations', cle: 'defautsOff', data: 'defauts', items: DG_DEFAUTS.map((f) => [f[0], f[1]]) })}</Sec>
    <Sec title="Notation et essais">
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))' }}>
        <Field label="Notation des fiches complètes"><ListeSelect className="inp" value={g.bareme} disabled={lect} onChange={(e) => regler({ bareme: e.target.value })} data-dg-reglage-bareme="">{Object.keys(DG_BAREMES).map((k) => <option key={k} value={k}>{DG_BAREMES[k].label}</option>)}</ListeSelect></Field>
        <Field label="Risque d’erreur accepté dans les essais (α)"><ListeSelect className="inp" value={String(g.alpha)} disabled={lect} onChange={(e) => regler({ alpha: Number(e.target.value) })} data-dg-reglage-alpha="">{DG_ALPHAS.map(([v, l]) => <option key={v} value={String(v)}>{l}</option>)}</ListeSelect></Field>
      </div>
      <div className="mt-3"><Check checked={g.aveugle} disabled={lect} onChange={(v) => regler({ aveugle: v })} label="Proposer d’office la dégustation à l’aveugle" /></div>
    </Sec>
    <EssaiSeuilsCard />
  </div>);
}
/* ---------- onglet ---------- */
const DEG_PAGE = 40;
function TabDegustation() {
  const { db, R, camp, nav, setTab, uid } = useApp(); const lect = useLectureSeule('degustation') || !dgDroit(db, uid, 'animer'); const sub = ['seances', 'fictifs', 'calculateur', 'reglages'].includes(nav.sub) ? nav.sub : 'seances';
  const [form, setForm] = useState(null); const [voir, setVoir] = useState(null); const [etape, setEtape] = useState(''); const [q, setQ] = useState(''); const [nMax, setNMax] = useState(DEG_PAGE); const [rapide, setRapide] = useState(null);
  // 0.143.0-alpha.1 : toutes les séances visibles ; la période (campagne de l'en-tête par défaut) est celle du tableau
  const toutes = useMemo(() => degVisibles(db, uid).filter(Boolean).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (a.numero < b.numero ? 1 : -1))), [db, camp.id, uid]);
  const tous = useMemo(() => toutes.filter((d) => campOf(db, d.date) && campOf(db, d.date).id === camp.id), [toutes, camp.id]);
  const etapesVues = DG_ETAPES.filter((e) => toutes.some((d) => d.etape === e.id)); const k = norm(q); const nFictifs = fictifs(db).filter(fictifActif).length;
  const degusterFictifs = (ids) => { const E = ids.map((id) => fictifDe(db, id)).filter(Boolean).map((x) => { const e = fictifEchantillon(db, R, x); return { kind: e.kind, fictifId: e.fictifId, libelle: e.libelle, couleur: e.couleur, composition: e.composition }; }); setForm({ preset: { etape: 'assemblage', genre: 'fiche', echantillons: E } }); };
  const rows = toutes.filter((d) => (!etape || d.etape === etape) && (!k || norm(`${d.numero} ${degTitre(d)} ${d.echantillons.map((e) => e.libelle).join(' ')} ${d.degustateurs.map((g) => g.nom).join(' ')} ${d.conclusion || ''}`).includes(k)));
  const ouvertes = tous.filter((d) => d.statut !== 'cloturee').length; const fiches = tous.reduce((s, d) => s + (d.evaluations || []).length, 0); const essais = tous.filter((d) => d.genre !== 'fiche').length;
  const resume = (d) => { if (!degAcces(db, d, uid).resultats) return <span className="text-ink2">—</span>; const r = degResultats(db, d); if (d.genre === 'essai') { const t = r.essai && r.essai.test; return t ? <DgVerdict ok={t.significatif} oui={d.essai.type === 'preference' ? `Préférence pour ${t.prefere}` : 'Différence perçue'} non={d.essai.type === 'preference' ? 'Pas de préférence' : 'Différence non démontrée'} /> : '—'; }
    if (d.genre === 'classement') { const F = r.classement && r.classement.friedman; return F ? <DgVerdict ok={F.significatif} oui="Classés différemment" non="Pas de différence" /> : '—'; }
    const N = (r.echantillons || []).filter((e) => e.note != null); if (!N.length) return '—'; const B = degBareme(d, db); const m = N.reduce((s, e) => s + e.note, 0) / N.length; return <span className="num">{N.length === 1 ? dgNote(N[0].note, B) : `${fmt(Math.min(...N.map((e) => e.note)), 1)} à ${fmt(Math.max(...N.map((e) => e.note)), 1)} / ${B.total} (moy. ${fmt(m, 1)})`}</span>; };
  return (<div data-degustation={sub}>
    <SubNav module="degustation" value={sub} onChange={(v) => setTab('degustation', v)} items={[{ id: 'seances', label: 'Dégustations', badge: ouvertes || undefined, tone: 'info', badgeTitre: `${ouvertes} dégustation(s) en cours` }, { id: 'fictifs', label: 'Projets d’assemblage', badge: nFictifs || undefined, tone: 'info', badgeTitre: `${nFictifs} projet(s) d’assemblage en cours` }, { id: 'calculateur', label: 'Calculateur d’essais' }, { id: 'reglages', label: '⚙ Réglages' }]} />
    {sub === 'seances' ? (<>
      <div className="mb-4 grid gap-3 kpis" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))' }}>
        <Kpi label="Dégustations de la campagne" value={fmt(tous.length)} sub={`${fmt(essais)} essai(s) ou classement(s)`} /><Kpi label="En cours" value={fmt(ouvertes)} sub="à compléter ou à clôturer" tone={ouvertes ? 'warn' : undefined} /><Kpi label="Fiches saisies" value={fmt(fiches)} sub="échantillon × dégustateur" />
      </div>
      <Sec title={`Dégustations (${rows.length})`} right={<>
        <input className="inp" style={{ width: 'auto', maxWidth: 220 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher (lot, dégustateur…)" aria-label="Chercher une dégustation" data-dg-recherche="" />
        {lect || camp.figee ? null : <><Btn onClick={() => setForm({ preset: { genre: 'essai', etape: 'assemblage' } })} data-dg-nouvel-essai="">＋ Essai comparatif</Btn><Btn kind="primary" onClick={() => setForm({})} data-dg-nouvelle="">＋ Nouvelle dégustation</Btn></>}</>}>
        {etapesVues.length > 1 ? <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label="Étapes" data-dg-filtre="">{[{ id: '', court: 'Toutes' }, ...etapesVues].map((e) => <button key={e.id || 'toutes'} type="button" className={cx('opr-tog', etape === e.id && 'on')} aria-pressed={etape === e.id} onClick={() => setEtape(e.id)} data-dg-filtre-etape={e.id || 'toutes'}>{e.court}</button>)}</div> : null}
        <TblCartes rows={rows} id="degustations" dates={(d) => d.date} page={DEG_PAGE} onRow={(d) => setVoir(d.id)} data-dg-liste="" empty={toutes.length ? 'Aucune dégustation pour ces critères.' : <VideAction data="degustations" titre="Aucune dégustation enregistrée" texte="Moûts à la réception, vins clairs, essais d’assemblage ou de dosage, vins sur lattes, flacons finis, achats : notez chaque dégustation, seul ou à plusieurs, et comparez les vins par un essai." action={lect || camp.figee ? undefined : '＋ Nouvelle dégustation'} onAction={() => setForm({})} />} cols={[
          { h: 'Date', r: (d) => <span className="num">{fmtDate(d.date)}</span> }, { h: 'Dégustation', r: (d) => <span><b translate={d.titre ? 'no' : undefined}>{degTitre(d)}</b> <span className="text-xs text-ink2 num" translate="no">{d.numero}</span></span> },
          { h: 'Étape', r: (d) => <Chip>{degEtape(d.etape).court}</Chip> }, { h: 'Genre', r: (d) => (d.genre === 'essai' ? dgEssaiNom(d.essai.type) : DG_GENRE_COURT[d.genre]) },
          { h: 'Échantillons', r: (d) => <span translate="no">{d.echantillons.length > 3 ? `${d.echantillons.slice(0, 3).map((e) => e.libelle).join(' · ')} +${d.echantillons.length - 3}` : d.echantillons.map((e) => e.libelle).join(' · ')}</span> },
          { h: 'Dégustateurs', cls: 'r', r: (d) => <span className="num">{d.degustateurs.length}</span> }, { h: 'Résultat', r: resume },
          { h: 'Statut', r: (d) => { const a = degAvancement(d); return d.statut === 'cloturee' ? <Chip tone="ok">✓ clôturée</Chip> : <Chip tone="info">{`en cours · ${a.fait} / ${a.attendu}`}</Chip>; } },
          { h: '', r: (d) => <Btn size="sm" onClick={(e) => { e.stopPropagation(); setVoir(d.id); }} data-dg-ouvrir={d.id}>Ouvrir</Btn> }]} />
      </Sec></>) : sub === 'fictifs' ? <FictifsVue onDeguster={lect || camp.figee ? null : degusterFictifs} /> : sub === 'calculateur' ? <DegCalculateur /> : <DegReglages />}
    {form ? <DegForm preset={form.preset} onClose={() => setForm(null)} onFait={(id, o) => { if (o.genre === 'fiche' && o.unSeul) setRapide(id); else setVoir(id); }} /> : null}
    {rapide && degDe(db, rapide) ? <DegFicheSaisie degId={rapide} ech0={degDe(db, rapide).echantillons[0].id} dg0={degDe(db, rapide).degustateurs[0].id} voir onClose={() => { setVoir(rapide); setRapide(null); }} /> : null}
    {voir ? <DegSheet id={voir} onClose={() => setVoir(null)} /> : null}
  </div>);
}
TABS_REG.degustation = TabDegustation;
