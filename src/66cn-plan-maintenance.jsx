/* ============ PLAN DE MAINTENANCE AU NIVEAU DU PLAN DE NETTOYAGE (0.160.0-alpha.1)
   Moteur : 16qb-plan-maintenance-plus.js. Plan par type avec interrupteurs d'alertes, échéances multiples, délais et produits prévus ;
   calendrier de l'année ; compteur du matériel ; contrôle de remise en service ; matériel non libéré signalé à la saisie. */
const MAINT_ETAT = { retard: ['bad', 'en retard'], bientot: ['warn', 'à prévoir'], ok: ['ok', 'à jour'], inconnue: ['', 'aucune intervention enregistrée'] };
// fréquences d'une ligne : chaque phrase dans son élément (traduite seule)
const MaintFreqs = ({ e, sep }) => { const { db } = useApp(); const L = maintFrequencesTextes(db, e); return <span data-maint-freqs="">{L.length ? L.map((x, i) => <span key={i}>{i ? (sep || ' · ') : ''}<span>{x}</span></span>) : '—'}</span>; };
// avancement des échéances d'usage et de compteur (« Pompe — 820 / 1 000 h »)
function MaintProgres({ s, equipId, nom = true }) {
  const { db } = useApp(); const L = (s.decl || []).filter((p) => p.equipementId && (!equipId || p.equipementId === equipId)); if (!L.length) return null;
  return <span className="mt-1 block space-y-0.5" data-maint-progres={L.length}>{L.map((p, i) => <span key={i} className="flex flex-wrap items-center gap-1.5 text-xs">
    <span className="maint-jauge" aria-hidden="true"><span className={cx('maint-jauge-k', p.etat)} style={{ width: `${Math.min(100, Math.round(p.pct * 100))}%` }} /></span>
    {nom && !equipId ? <span translate="no">{lbl(db, 'equipements', p.equipementId)}</span> : null}<span className="num" data-maint-progres-val={`${p.d.type === 'compteur' ? 'compteur' : p.d.mesure}`}>{maintProgresTexte(db, p)}</span>{p.d.mesure === 'utilisations' ? <span>utilisations</span> : null}<MaintEstime p={p} /></span>)}</span>;
}
// ce qui est dû pour un matériel, en une phrase
function MaintDu({ p, equipId, k }) {
  const { db } = useApp(); const { e, s } = p; if (s.calendrier === k && s.echeance) return <span>{k === 'retard' ? `🔧 ${e.libelle} : échue le ${fmtDate(s.echeance)}` : `🔧 ${e.libelle} : avant le ${fmtDate(s.echeance)}`}</span>;
  const d = (s.decl || []).filter((x) => x.etat === k && (!x.equipementId || x.equipementId === equipId)).sort((a, b) => (b.pct || 0) - (a.pct || 0))[0]; if (!d) return <span>{`🔧 ${e.libelle}`}</span>;
  return <><span>{`🔧 ${e.libelle}`}</span><span> : </span>{d.d.type === 'moment' ? <span>{maintDeclTexte(d.d)}</span> : <span className="num">{maintProgresTexte(db, d)}</span>}</>;
}

/* ---------- actions d'une tâche de maintenance (À faire, Ma journée) ---------- */
const maintTacheLibelle = (x) => (x.remiseId ? 'Contrôler la remise en service' : x.compteurId ? 'Relever le compteur' : x.interventionId ? 'Clore la panne' : 'Enregistrer l’intervention');
const maintTacheOuvrir = (db, x) => (x.remiseId ? { remise: x.remiseId } : x.compteurId ? { compteur: x.compteurId } : x.interventionId ? { id: x.interventionId, cloturer: true } : { preset: maintPresetTache(db, x) });
function MaintDialogue({ mt, onClose }) {
  if (!mt) return null; if (mt.remise) return <MaintRemiseSheet id={mt.remise} onClose={onClose} />; if (mt.compteur) return <CompteurReleveForm equipementId={mt.compteur} id={mt.releve} onClose={onClose} />;
  return <MaintInterventionForm id={mt.id} cloturer={mt.cloturer} preset={mt.preset} onClose={onClose} />;
}

/* ---------- plan ---------- */
function PlanMaintenanceView() {
  const { db, act, confirm, setTab, uid } = useApp(); const [ed, setEd] = useState(null); const [mt, setMt] = useState(null); const [imp, setImp] = useState(false); const [cal, setCal] = useState(false); const [ia, setIa] = useState(false); const [rg, setRg] = useState(false); const t = todayISO();
  const P = planMaintenance(db); const J = [...(db.maintenance || [])].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)); const eqMod = maintDansEquipements(db, uid);
  const lect = niveauModule(db, uid, 'equipements') !== 'ecriture' && niveauModule(db, uid, 'hygiene') !== 'ecriture';
  const ET = useMemo(() => { const o = {}; P.forEach((e) => { o[e.id] = maintEtat(db, e, t); }); return o; }, [db, t]);
  const charger = async () => { if (await confirm({ title: 'Rétablir le plan de maintenance d’origine ?', body: 'Le plan reprend le modèle Œnotrack ; vos lignes ajoutées ou modifiées sont remplacées. Les interventions enregistrées ne changent pas.', ok: 'Rétablir' })) act((d) => planModeleCharger(d, 'maintenance', true), 'Plan de maintenance d’origine rétabli.'); };
  const del = async (e) => { if (await confirm({ title: `Retirer « ${e.libelle} » du plan ?`, ok: 'Retirer', danger: true })) act((d) => maintEntreeDelete(d, e.id), 'Ligne retirée du plan.'); };
  const nomI = (m) => { const e = P.find((x) => x.id === m.entreeId); return m.equipementId ? lbl(db, 'equipements', m.equipementId) : (e && e.libelle) || m.libelle || '—'; };
  const delI = async (m) => { if (!(await confirm({ title: 'Supprimer cette intervention ?', body: `${nomI(m)} — ${fmtDate(m.date)}.`, ok: 'Supprimer', danger: true }))) return; const r = act((d) => maintInterventionDelete(d, m.id), 'Intervention supprimée.'); if (r && r.ok) (r.docs || []).forEach((id) => { docDel(id).catch(() => { /* déjà absent */ }); }); };
  const T = useMemo(() => planTachesMemo(db, t).filter((x) => x.origine === 'maintenance'), [db, t]);
  const nomEq = (e) => maintEquipements(db, e).map((x) => equipLibelle((db.lists.equipements || []).find((y) => y.id === x.id) || { label: x.nom })).join(', ');
  const types = uniq([...MAINT_TYPES.map((x) => x[0]), ...P.map((e) => e.type)]);
  const cols = [
    { h: 'Matériel', r: (e) => <span className={cx(e.actif === false && 'estompe')} data-maint-ligne={e.id}><b>{e.libelle}</b>{nomEq(e) ? <span className="block text-xs text-ink2">{nomEq(e)}</span> : null}{e.actif === false ? <Chip>désactivée</Chip> : null}{e.aVerifier ? <span className="mt-1 flex flex-wrap items-center gap-1"><Chip tone="warn" data-maint-ligne-a-verifier={e.id}>à vérifier</Chip>{lect ? null : <Btn size="sm" onClick={() => act((d) => iaMdVerifie(d, 'ligne', e.id, uid), 'Ligne du plan vérifiée.')} data-maint-ligne-verifiee={e.id}>✓ Vérifiée</Btn>}</span> : null}{e.source ? <span className="block text-xs text-ink2"><span>D’après : </span><span translate="no">{e.source}</span></span> : null}</span> },
    { h: 'Échéances', r: (e) => <span className="text-sm"><MaintFreqs e={e} />{e.regleId && regleMaintDe(db, e.regleId) ? <span className="block text-xs text-ink2" data-maint-regle={e.regleId}><span>Règle : </span><span translate="no">{regleMaintDe(db, e.regleId).nom}</span>{regleMaintEcartee(db, e) ? <Chip tone="warn" className="ml-1" title="Échéances changées sur cette ligne : enregistrez-la de nouveau pour reprendre celles de la règle.">échéances différentes</Chip> : null}</span> : null}<MaintProgres s={ET[e.id] || {}} /></span> },
    { h: 'Interventions', r: (e) => <span className="text-xs">{e.interventions}{(e.produits || []).length ? <span className="block text-ink2" data-maint-prevus=""><span>Produits prévus : </span><span translate="no">{e.produits.map((p) => (maintProdDef(db, p.produitId) || {}).nom || '?').join(', ')}</span></span> : null}{e.intervenant ? <span className="block text-ink2">{e.intervenant}</span> : null}</span> },
    { h: 'Dernière / prochaine', r: (e) => { const s = ET[e.id] || {}; const [tone, l] = MAINT_ETAT[s.etat] || ['', '']; if (maintLigneHorsService(db, e)) return <span className="text-sm" data-maint-etat="hors-service">{s.derniere ? fmtDate(s.derniere) : '—'} <Chip>matériel réformé : plus d’échéance</Chip></span>; const n = T.filter((x) => x.entreeId === e.id).length;
      return <span className="text-sm" data-maint-etat={s.etat}>{s.derniere ? fmtDate(s.derniere) : '—'}{s.echeance ? ` → ${fmtDate(s.echeance)}` : ''} <Chip tone={tone}>{l}</Chip>{n ? <Btn size="sm" className="ml-1" onClick={() => setTab(eqMod ? 'equipements' : 'hygiene', 'afaire')} data-maint-voir-taches={e.id}>{`Voir les tâches (${n})`}</Btn> : null}</span>; } },
    { h: 'Alertes', r: (e) => <PlanAlertesBouton e={e} lect={lect} maint /> },
    { h: '', r: (e) => <span className="flex flex-wrap gap-1"><Btn size="sm" onClick={() => setMt({ preset: maintPresetTache(db, { entreeId: e.id }) })}>Intervention</Btn><Btn size="sm" onClick={() => setEd({ id: e.id })}>Modifier</Btn><Btn size="sm" kind="danger" onClick={() => del(e)} aria-label={`Retirer ${e.libelle}`}>✕</Btn></span> }];
  return (
    <div data-plan-maintenance="">
      <Aide id="plan-maintenance" resume="Pour chaque matériel : ce qui est à faire, quand et par qui ; Œnotrack en tire les tâches, les rappels et le calendrier de l’année.">
        <p>Préventive (planifiée pour éviter les pannes), réglementaire (imposée par la loi : vérifications, registre de sécurité) et curative (en cas de panne). Une ligne peut avoir plusieurs échéances (tous les ans, 1 000 h au compteur, 50 000 kg pressés, après les vendanges…) : la première atteinte compte, et une intervention les remet toutes à zéro.</p>
      </Aide>
      <div className="my-3 flex flex-wrap items-center gap-2"><Btn kind="primary" onClick={() => setMt({ preset: { type: 'curative', statut: 'ouverte' } })} data-signaler-panne="">⚠ Signaler une panne</Btn><Btn onClick={() => setMt({ preset: { type: 'preventive' } })}>＋ Enregistrer une intervention</Btn>
        {P.length ? <PlanAlertesGroupe L={P} lect={lect} quoi="plan" maint /> : null}
        <span className="ml-auto flex flex-wrap gap-2">{lect ? null : <Btn onClick={() => setIa(true)} data-maint-ia-ouvrir="">🤖 Importer ou proposer un plan</Btn>}<Btn onClick={() => setCal(true)} data-maint-calendrier-ouvrir="">📅 Calendrier</Btn><Btn onClick={() => setImp(true)} data-plan-maint-imprimer="">🖨 Imprimer le plan</Btn>{lect ? null : <Btn onClick={() => setRg(true)} data-maint-regles-ouvrir="">{`🧩 Règles (${reglesMaintenance(db).length})`}</Btn>}<Btn onClick={charger}>Rétablir l’origine</Btn><Btn onClick={() => setEd({})}>＋ Ajouter du matériel</Btn></span></div>
      {!P.length ? <p className="help">Plan vide : « Rétablir l’origine » charge le modèle Œnotrack.</p> : null}
      {types.map((ty) => { const L = P.filter((e) => e.type === ty); if (!L.length) return null; return (
        <Sec key={ty} title={`${hygLib(MAINT_TYPES, ty)} (${L.length})`} data-maint-section={ty} right={<PlanAlertesGroupe L={L} lect={lect} quoi="section" cle={ty} maint />}><Tbl id="plan-maintenance" rows={L} cols={cols} /></Sec>); })}
      <Sec title={`Interventions (${J.length})`}>
        <Tbl rows={J} empty="Aucune intervention enregistrée." cols={[
          { h: 'Date', r: (m) => <span className="num">{fmtDate(m.date)}</span> }, { h: 'Matériel', r: (m) => <b>{nomI(m)}</b> },
          { h: 'Type', r: (m) => <span className="flex flex-wrap gap-1"><Chip tone={m.type === 'curative' ? 'warn' : ''}>{hygLib(MAINT_TYPES, m.type)}</Chip>{m.statut === 'ouverte' ? <Chip tone="bad">panne en cours</Chip> : null}</span> },
          { h: 'Détail', r: (m) => <span className="text-xs">{[m.probleme, m.interventions].filter(Boolean).join(' — ')}{m.intervenant ? <span className="block text-ink2">{m.intervenant}</span> : null}</span> },
          { h: 'Résultat', r: (m) => <span className="flex flex-wrap gap-1"><Chip tone={m.resultat === 'hors_service' ? 'bad' : m.resultat === 'a_suivre' ? 'warn' : 'ok'}>{hygLib(MAINT_RESULTATS, m.resultat)}</Chip><MaintRemiseChip m={m} onOuvrir={lect ? null : () => setMt({ remise: m.id })} />{(m.ecarts || []).length ? <Chip tone="bad" title={m.ecarts.map((x) => maintEcartTexte(db, x)).join(' ; ')} data-maint-ecart={m.id}>non conforme</Chip> : null}</span> },
          { h: '', r: (m) => (isLocked(db, m.date) ? <span className="flex gap-1"><FicheEntiteBtn kind="maintenance" ids={[m.id]} label="🖨" /><Chip>🔒 figée</Chip></span> : <span className="flex gap-1"><FicheEntiteBtn kind="maintenance" ids={[m.id]} label="🖨" /><Btn size="sm" onClick={() => setMt({ id: m.id, cloturer: m.statut === 'ouverte' })}>{m.statut === 'ouverte' ? 'Clore' : 'Modifier'}</Btn><Btn size="sm" kind="danger" onClick={() => delI(m)} aria-label="Supprimer l’intervention">✕</Btn></span>) }]} />
      </Sec>
      {ed ? <MaintEntreeForm id={ed.id} onClose={() => setEd(null)} /> : null}
      <MaintDialogue mt={mt} onClose={() => setMt(null)} />
      {imp ? <PlanImpression quoi="maintenance" onClose={() => setImp(false)} /> : null}
      {cal ? <MaintCalendrierSheet onClose={() => setCal(false)} /> : null}{ia ? <MaintPlanIa onClose={() => setIa(false)} /> : null}{rg ? <ReglesMaintenanceSheet onClose={() => setRg(false)} /> : null}
    </div>
  );
}

/* ---------- ligne du plan ---------- */
const MAINT_DECL_CHOIX = () => [...MAINT_MESURES.map(([v, l]) => ({ value: `usage:${v}`, label: l })), { value: 'compteur', label: 'Compteur relevé' }, ...MAINT_MOMENTS.map(([v, l]) => ({ value: `moment:${v}`, label: l }))];
const maintDeclCle = (d) => (d.type === 'usage' ? `usage:${d.mesure}` : d.type === 'moment' ? `moment:${d.moment}` : d.type);
const maintDeclDeCle = (k, seuil) => { const [a, b] = String(k).split(':'); return a === 'usage' ? { type: 'usage', mesure: b, seuil: seuil || '' } : a === 'moment' ? { type: 'moment', moment: b } : { type: 'compteur', seuil: seuil || '' }; };
function MaintEcheancesEditeur({ f, setF }) {
  const { db } = useApp(); const D = f.declencheurs || []; const setD = (L) => setF((x) => ({ ...x, declencheurs: L })); const M = maintEquipements(db, f).map((c) => (db.lists.equipements || []).find((x) => x.id === c.id)).filter(Boolean);
  const unite = (d) => (d.type === 'compteur' ? maintCompteurUnite(db, f) : d.type === 'usage' ? (d.mesure === 'utilisations' ? 'utilisations' : (MAINT_MESURES.find((m) => m[0] === d.mesure) || ['', '', ''])[2]) : '');
  const libres = MAINT_DECL_CHOIX().filter((o) => !D.some((d) => maintDeclCle(d) === o.value)); const usage = D.some((d) => d.type === 'usage' || d.type === 'compteur'); const cpt = D.some((d) => d.type === 'compteur');
  const setDl = (k, v) => setF((x) => { const o = { ...(x.delais || {}), [k]: v }; if (v === '') delete o[k]; return { ...x, delais: Object.keys(o).length ? o : null }; }); const dl = f.delais || {};
  return (
    <Group label="Échéances" champ="declencheurs" help="La première échéance atteinte compte ; une intervention les remet toutes à zéro.">
      <div className="space-y-2" data-maint-echeances={D.length}>
        <div className="flex flex-wrap items-center gap-2" data-champ="frequence"><Check checked={!f.sansCalendrier} onChange={(v) => setF((x) => ({ ...x, sansCalendrier: !v }))} label="Tous les" />
          <input className="inp num" style={{ width: 70 }} inputMode="numeric" value={f.frequence.n} disabled={!!f.sansCalendrier} onChange={(e) => setF((x) => ({ ...x, frequence: { ...x.frequence, n: e.target.value } }))} aria-label="Fréquence" /><span style={{ width: 130 }}><SI plain value={f.frequence.unite} disabled={!!f.sansCalendrier} onChange={(v) => setF((x) => ({ ...x, frequence: { ...x.frequence, unite: v } }))} options={MAINT_UNITES.map(([v, l]) => ({ value: v, label: l }))} aria-label="Unité de la fréquence" /></span></div>
        <Check checked={!!f.avantVendanges} onChange={(v) => setF((x) => ({ ...x, avantVendanges: v }))} label="À vérifier avant les vendanges" />
        {D.map((d, i) => <div key={i} className="flex flex-wrap items-center gap-2" data-maint-echeance={i} data-champ={`declencheurs.${i}`}>
          <span style={{ flex: '1 1 210px', maxWidth: 300 }} data-champ={`declencheurs.${i}.mesure`}><SI plain value={maintDeclCle(d)} onChange={(v) => setD(D.map((x, k) => (k === i ? maintDeclDeCle(v, x.seuil) : x)))} options={MAINT_DECL_CHOIX().filter((o) => o.value === maintDeclCle(d) || libres.some((y) => y.value === o.value))} aria-label={`Échéance ${i + 1}`} /></span>
          {d.type !== 'moment' ? <label className="flex items-center gap-1 text-sm" data-champ={`declencheurs.${i}.seuil`}><span>tous les</span><NI style={{ width: 110 }} value={d.seuil === '' || d.seuil == null ? '' : String(d.seuil).replace('.', ',')} onChange={(v) => setD(D.map((x, k) => (k === i ? { ...x, seuil: v } : x)))} aria-label={`Seuil de l’échéance ${i + 1}`} /><span>{unite(d)}</span></label> : null}
          <Btn size="sm" kind="danger" onClick={() => setD(D.filter((_, k) => k !== i))} aria-label={`Retirer l’échéance ${i + 1}`}>✕</Btn></div>)}
        {D.length < MAINT_DECL_MAX && libres.length ? <div><Btn size="sm" onClick={() => setD([...D, maintDeclDeCle(libres[0].value)])} data-maint-echeance-ajouter="">＋ Ajouter une échéance</Btn></div> : null}
        {usage && !M.length ? <Notice tone="warn">Choisissez l’équipement concerné : l’usage et le compteur sont suivis matériel par matériel.</Notice> : null}
        {cpt && M.length && !M.some(equipCompteur) ? <Notice tone="warn">Aucun de ces matériels n’a de compteur : ajoutez-le sur leur fiche (Équipements › Parc › « Modifier la fiche »).</Notice> : null}
        {D.some((d) => d.type === 'usage') ? <p className="help">L’usage est calculé d’après les opérations où ce matériel est coché dans « Équipements utilisés » (ou choisi comme pressoir).</p> : null}
        <details data-maint-delais="" open={Object.keys(dl).length > 0}><summary className="cursor-pointer text-sm">Délais de rappel, de retard et de non-conformité</summary>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm"><span>À prévoir</span><input className="inp num" style={{ width: 64 }} inputMode="numeric" value={dl.avant ?? ''} onChange={(e) => setDl('avant', e.target.value)} placeholder={String(MAINT_AVANT_JOURS)} aria-label="Jours de rappel avant l’échéance" data-champ="delais.avant" /><span>jour(s) avant ; en retard après</span><input className="inp num" style={{ width: 64 }} inputMode="numeric" value={dl.retard ?? ''} onChange={(e) => setDl('retard', e.target.value)} placeholder="0" aria-label="Jours de tolérance avant le retard" data-champ="delais.retard" /><span>jour(s) après l’échéance ; non conforme après</span><input className="inp num" style={{ width: 64 }} inputMode="numeric" value={dl.nonConforme ?? ''} onChange={(e) => setDl('nonConforme', e.target.value)} placeholder="—" aria-label="Jours avant la non-conformité" data-champ="delais.nonConforme" /><span>jour(s) (vide : jamais)</span></div></details>
      </div>
    </Group>
  );
}
function MaintEntreeForm({ id, onClose }) {
  const { db, act, uid } = useApp(); const e0 = id ? planMaintenance(db).find((x) => x.id === id) : null;
  const [f, set, setF] = useDraft(() => (e0 ? { ...clone(e0), frequence: { n: String((e0.frequence || {}).n || 1), unite: (e0.frequence || {}).unite || 'an' }, regleId: e0.regleId && regleMaintDe(db, e0.regleId) ? e0.regleId : '', declencheurs: maintDecl(clone(e0)), sansCalendrier: !!e0.sansCalendrier, delais: e0.delais || null, alertes: e0.alertes !== false, produits: (e0.produits || []).map((p) => ({ produitId: p.produitId, qty: hasNum(p.qty) ? String(p.qty).replace('.', ',') : '' })) }
    : { libelle: '', equipementIds: [], motCle: '', annee: '', type: 'preventive', frequence: { n: '1', unite: 'an' }, avantVendanges: false, interventions: '', enregistrement: '', intervenant: 'Interne', derniere: '', actif: true, regleId: '', declencheurs: [], sansCalendrier: false, delais: null, alertes: true, produits: [] }));
  const PM = produitsMaint(db); const LP = f.produits || []; const setLP = (i, p) => set('produits', LP.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const interdits = useMemo(() => { const o = {}; maintEquipements(db, f).forEach((c) => Object.assign(o, maintProduitsInterditsIci(db, null, { equipementId: c.id, date: todayISO() }))); return o; }, [db, f.equipementIds, f.motCle]);
  const save = () => { const r = act((d) => maintEntreeSave(d, f, id), id ? 'Matériel modifié.' : 'Matériel ajouté au plan de maintenance.'); if (r && r.ok) onClose(); };
  return (
    <FormSheet title={id ? `Maintenance — ${e0 ? e0.libelle : ''}` : 'Nouveau matériel suivi'} onClose={onClose} onSave={save}>
      <G><Field label="Matériel"><TI value={f.libelle} onChange={(v) => set('libelle', v)} placeholder="ex. Pompes à vin" aria-label="Matériel" /></Field><Field label="Type"><SI plain value={f.type} onChange={(v) => set('type', v)} options={hygOpts(MAINT_TYPES.filter((x) => x[0] !== 'curative'), f.type)} aria-label="Type de maintenance" /></Field></G>
      <Group label={maintDansEquipements(db, uid) ? 'Équipements concernés (parc de l’onglet Équipements)' : 'Équipements concernés (liste Paramètres › Revendications, stades & listes)'}><div className="flex flex-wrap gap-1.5">{equipementsProposes(db, f.equipementIds).map((x) => <button key={x.id} type="button" className={cx('opr-tog', (f.equipementIds || []).includes(x.id) && 'on')} aria-pressed={(f.equipementIds || []).includes(x.id)} onClick={() => set('equipementIds', (f.equipementIds || []).includes(x.id) ? f.equipementIds.filter((y) => y !== x.id) : [...(f.equipementIds || []), x.id])}>{equipLibelle(x)}</button>)}</div></Group>
      <MaintRegleChoix f={f} setF={setF} />
      {f.regleId ? null : <MaintEcheancesEditeur f={f} setF={setF} />}
      <G><Field label="Dernière intervention connue" help="Avant Œnotrack : sert de départ aux échéances."><DI value={f.derniere} onChange={(v) => set('derniere', v)} /></Field><Field label="Année de mise en service"><TI value={f.annee} onChange={(v) => set('annee', v)} placeholder="ex. 2017" /></Field></G>
      <Field label="Interventions"><TA value={f.interventions} onChange={(v) => set('interventions', v)} rows={2} /></Field>
      {PM.length || LP.length ? <Group label="Produits de maintenance prévus" champ="produits" help="Proposés d’office dans l’intervention (graisse, huile, joint…).">
        <div className="space-y-2" data-maint-prevus-form="">{LP.map((l, i) => { const p = maintProdDef(db, l.produitId); return <div key={i} className="flex flex-wrap items-center gap-2" data-champ={`produits.${i}.qty`}>
          <div className="min-w-[200px] flex-1" data-champ={`produits.${i}.produitId`}><SI value={l.produitId} onChange={(v) => setLP(i, { produitId: v })} placeholder="Produit de maintenance…" options={PM.filter((x) => (x.actif !== false || x.id === l.produitId) && (x.id === l.produitId || !LP.some((y) => y.produitId === x.id))).map((x) => ({ value: x.id, label: interdits[x.id] ? `${x.nom} — interdit ici (${interdits[x.id]})` : x.nom }))} aria-label={`Produit prévu ${i + 1}`} /></div>
          <label className="flex items-center gap-1 text-sm"><NI style={{ width: 84 }} value={l.qty} unite={p && p.unite} onChange={(v) => setLP(i, { qty: v })} placeholder="quantité" aria-label={`Quantité prévue ${i + 1}`} /><span translate="no">{(p && p.unite) || ''}</span></label>
          <Btn size="sm" kind="danger" onClick={() => set('produits', LP.filter((_, k) => k !== i))} aria-label={`Retirer le produit prévu ${i + 1}`}>✕</Btn>
          {interdits[l.produitId] ? <Chip tone="bad" data-maint-prevu-interdit={i}>{`interdit ici : ${interdits[l.produitId]}`}</Chip> : null}</div>; })}
          {LP.length < MAINT_PRODUITS_MAX && PM.some((x) => x.actif !== false && !LP.some((y) => y.produitId === x.id)) ? <Btn size="sm" onClick={() => set('produits', [...LP, { produitId: '', qty: '' }])} data-maint-prevu-ajouter="">＋ Ajouter un produit</Btn> : null}</div>
      </Group> : null}
      <G><Field label="Intervenant"><TI value={f.intervenant} onChange={(v) => set('intervenant', v)} placeholder="Interne, constructeur, prestataire…" /></Field><Field label="Enregistrement"><TI value={f.enregistrement} onChange={(v) => set('enregistrement', v)} placeholder="ex. fiche « Maintenance interne », rapport d’intervention" /></Field></G>
      <div className="flex flex-wrap gap-x-6 gap-y-2"><Check checked={f.alertes !== false} onChange={(v) => set('alertes', v)} label="Tâches et rappels (alertes)" /><Check checked={f.actif !== false} onChange={(v) => set('actif', v)} label="Suivi actif" /></div>
    </FormSheet>
  );
}

/* ---------- contrôle de remise en service ---------- */
function MaintRemiseChip({ m, onOuvrir }) {
  if (!maintRemiseActive(m)) return null; const at = maintRemiseAttendue(m);
  if (at && onOuvrir) return <Btn size="sm" onClick={onOuvrir} data-maint-remise-ouvrir={m.id}>⚠ contrôle à faire</Btn>;
  return <Chip tone={at ? 'warn' : 'ok'} title={at ? '' : `${m.remise.par} — ${fmtDate(m.remise.date)}`} data-maint-remise-etat={at ? 'attendue' : 'faite'}>{at ? 'contrôle à faire' : 'remis en service'}</Chip>;
}
function MaintRemiseChamps({ r, onChange, moiNom, date }) {
  const { db } = useApp(); const P = maintRemisePoints(db, { remise: r }); const set = (p) => onChange({ ...r, ...p });
  const poser = (x, v) => set({ points: P.map((y) => ({ id: y.id, label: y.label, v: y.id === x.id ? (x.v === v ? '' : v) : y.v })) });
  const faite = r.statut === 'faite';
  return (<div className="space-y-2" data-maint-remise-champs={r.statut}>
    <div className="space-y-1" data-champ="remise.points">{P.map((x) => <div key={x.id} className="flex flex-wrap items-center gap-2" data-maint-remise-point={x.id}><span className="min-w-[180px] flex-1 text-sm">{x.label}</span><span className="flex gap-1" role="group" aria-label={x.label}>{MAINT_REMISE_VALEURS.map(([v, l]) => <button key={v} type="button" className={cx('opr-tog', x.v === v && 'on')} aria-pressed={x.v === v} onClick={() => poser(x, v)} data-maint-remise-val={v}>{l}</button>)}</span></div>)}</div>
    <span data-maint-remise-faite=""><Check checked={faite} onChange={(v) => set(v ? { statut: 'faite', par: r.par || moiNom || '', date: r.date || date || todayISO() } : { statut: 'attendue' })} label="Matériel remis en service (contrôle terminé)" /></span>
    {faite ? <G><Field label="Remis en service par" champ="remise.par"><TI value={r.par || ''} onChange={(v) => set({ par: v })} aria-label="Remis en service par" /></Field><Field label="Le" champ="remise.date"><DI value={r.date || ''} onChange={(v) => set({ date: v })} /></Field></G> : <p className="help">Tant que le contrôle n’est pas terminé, le matériel est signalé « contrôle à faire » dans les opérations ; il reste utilisable.</p>}
    <Field label="Observations"><TI value={r.observations || ''} onChange={(v) => set({ observations: v })} aria-label="Observations du contrôle" /></Field>
  </div>);
}
function MaintRemiseSheet({ id, onClose }) {
  const { db, act, moi } = useApp(); const m = (db.maintenance || []).find((x) => x.id === id); const [r, setR] = useState(() => ({ statut: 'faite', points: [], par: moi ? operateurNom(db, moi) : '', date: todayISO(), observations: '', ...(m && m.remise ? { ...clone(m.remise), statut: 'faite', par: m.remise.par || (moi ? operateurNom(db, moi) : ''), date: m.remise.date || todayISO() } : {}) }));
  if (!m) return null; const nom = m.equipementId ? lbl(db, 'equipements', m.equipementId) : (planMaintenance(db).find((x) => x.id === m.entreeId) || {}).libelle || m.libelle || '';
  const save = () => { const x = act((d) => maintRemiseSave(d, id, r), r.statut === 'faite' ? 'Matériel remis en service.' : 'Contrôle enregistré : il reste à terminer.'); if (x && x.ok) onClose(); };
  return <FormSheet title="Contrôle de remise en service" sub={`${nom} — intervention du ${fmtDate(m.date)}`} onClose={onClose} onSave={save}><div data-maint-remise={id}><MaintRemiseChamps r={r} onChange={setR} moiNom={moi ? operateurNom(db, moi) : ''} /></div></FormSheet>;
}

/* ---------- compteur ---------- */
function CompteurReleveForm({ equipementId, id, onClose }) {
  const { db, act, uid } = useApp(); const e = (db.lists.equipements || []).find((x) => x.id === equipementId); const c = equipCompteur(e); const x0 = id ? compteursReleves(db).find((x) => x.id === id) : null;
  const [f, set] = useDraft(() => (x0 ? { equipementId, date: x0.date, valeur: String(x0.valeur).replace('.', ','), raz: !!x0.raz, notes: x0.notes || '' } : { equipementId, date: todayISO(), valeur: '', raz: false, notes: '' })); if (!e) return null;
  const L = maintReleves(db, equipementId, id ? { source: 'releve', id } : null); const d = L[L.length - 1];
  const save = () => { const r = act((b) => compteurReleveSave(b, f, id, uid), 'Compteur relevé.'); if (r && r.ok) onClose(); };
  return (<FormSheet title={`Compteur — ${e.label}`} sub={d ? `Dernier relevé : ${maintCptTxt(d.valeur)} ${c ? c.unite : ''} le ${fmtDate(d.date)}` : 'Aucun relevé'} onClose={onClose} onSave={save}><div data-compteur-form={equipementId}>
    <G><Field label="Date"><DI value={f.date} onChange={(v) => set('date', v)} /></Field><Field label={c ? `Compteur (${c.unite})` : 'Compteur'} champ="valeur"><NI value={f.valeur} onChange={(v) => set('valeur', v)} aria-label="Valeur du compteur" /></Field></G>
    <div className="mt-2"><Check checked={!!f.raz} onChange={(v) => set('raz', v)} label="Compteur remis à zéro ou changé" /></div>
    <Field label="Notes" className="mt-2"><TI value={f.notes} onChange={(v) => set('notes', v)} /></Field></div></FormSheet>);
}
// fiche d'un matériel : compteur, relevés, usage de l'année
function EquipUsageBloc({ e, onReleve }) {
  const { db, act, confirm } = useApp(); const t = todayISO(); const c = equipCompteur(e); const L = maintReleves(db, e.id); const d = L[L.length - 1]; const U = useMemo(() => maintUsages(db), [db]); const an = addDays(t, -365);
  const u = (k) => maintUsageDepuis(U, e.id, k, an, t); const n = u('utilisations'); if (!c && !L.length && !n) return null;
  const suppr = async (x) => { if (await confirm({ title: 'Supprimer ce relevé ?', body: `${maintCptTxt(x.valeur)} — ${fmtDate(x.date)}`, ok: 'Supprimer', danger: true })) act((b) => compteurReleveDelete(b, x.id), 'Relevé supprimé.'); };
  return (<Sec title="Usage et compteur" className="no-print mt-5" data-equip-usage={e.id} right={c && onReleve ? <Btn size="sm" kind="primary" onClick={() => onReleve(null)} data-compteur-relever="">＋ Relever le compteur</Btn> : null}>
    {n ? <p className="mb-2 flex flex-wrap gap-x-4 text-sm" data-equip-usage-an={n}><span className="text-ink2">Douze derniers mois :</span><span>{`${fmt(n)} utilisation(s)`}</span>{u('kg') ? <span className="num">{`${fmt(u('kg'))} kg`}</span> : null}{u('volume') ? <span className="num">{`${fmt(u('volume'), 0)} hL`}</span> : null}{u('flacons') ? <span>{`${fmt(u('flacons'))} flacons`}</span> : null}</p> : null}
    {c || L.length ? <Tbl rows={[...L].reverse().slice(0, 30)} empty="Aucun relevé : « ＋ Relever le compteur »." cols={[{ h: 'Date', r: (x) => <span className="num">{fmtDate(x.date)}</span> }, { h: 'Compteur', r: (x) => <span className="num">{`${maintCptTxt(x.valeur)} ${c ? c.unite : ''}`}{x.raz ? <Chip className="ml-1">remis à zéro</Chip> : null}</span> }, { h: 'Origine', r: (x) => (x.source === 'intervention' ? 'intervention' : 'relevé') }, { h: 'Notes', r: (x) => <span translate="no">{x.notes}</span> },
      { h: '', r: (x) => (x.source === 'releve' && onReleve ? <LigneActions titre={`Relevé du ${fmtDate(x.date)}`} onModifier={() => onReleve(x.id)} onSupprimer={() => suppr(x)} /> : null) }]} /> : null}
  </Sec>);
}

/* ---------- matériel non libéré : fin de liste et alerte (jamais un refus) ---------- */
function EquipNonLibereNotice({ ids, date }) {
  const { db } = useApp(); const A = equipNonLibereAlertes(db, ids, date); if (!A.length) return null;
  return <div className="mt-2 space-y-1" data-equip-non-libere={A.length}>{A.map((x) => <Notice key={x.id} tone="warn">{x.msg}</Notice>)}</div>;
}
const equipOptionsLibres = (db, O, date) => { const L = O.map((o) => { const x = o.value ? equipNonLibere(db, o.value, date) : null; return x ? { ...o, label: `${o.label} — ${x.texte}`, nl: true } : o; }); return [...L.filter((o) => !o.nl), ...L.filter((o) => o.nl)]; };

/* ---------- calendrier de l'année ---------- */
function MaintCalendrierSheet({ onClose }) {
  const { db } = useApp(); const [forme, setForme] = useState('frise'); const [type, setType] = useState(''); const C = useMemo(() => maintCalendrier(db, { type }), [db, type]);
  const ref = useRef(null); const out = useReportOutput(ref, `oenotrack-calendrier-maintenance-${todayISO()}`, { orientation: 'paysage' }); const lib = (l) => (l.type === 'verif' ? 'Vérification périodique' : hygLib(MAINT_TYPES, l.type));
  return (
    <Sheet wide title="Calendrier de la maintenance" sub="Douze mois à venir · chaque intervention supposée faite à son échéance" onClose={onClose} footer={<><Btn onClick={onClose}>Fermer</Btn><BoutonsSortie out={out} /></>}>
      <div data-maint-calendrier={forme}>
        <div className="mb-2 flex flex-wrap items-center gap-2 no-print"><span className="flex flex-wrap gap-1" role="group" aria-label="Forme du calendrier">{MAINT_CAL_FORMES.map(([v, l]) => <Btn key={v} size="sm" kind={forme === v ? 'primary' : ''} aria-pressed={forme === v} onClick={() => setForme(v)} data-maint-cal-forme={v}>{l}</Btn>)}</span>
          <SI plain value={type} onChange={setType} options={[{ value: '', label: 'Tous les types' }, ...hygOpts(MAINT_TYPES.filter((x) => x[0] !== 'curative'), type)]} aria-label="Type du calendrier" style={{ width: 'auto' }} /></div>
        <div className="fiche-scroll"><div ref={ref} className="report cal-report"><ReportHead title="Calendrier de la maintenance" sub={`${moisCourt(`${C.mois[0]}-01`)} – ${moisCourt(`${C.mois[11]}-01`)}`} />
          {!C.lignes.length ? <p className="help" data-cal-vide="">Aucune échéance datée sur l’année.</p> : forme === 'frise' ? <div className="cal-frise-wrap"><table className="cal-frise maint-cal"><thead><tr><th className="cal-frise-nom">Matériel suivi</th>{C.mois.map((m) => <th key={m} className="num" translate="no">{moisCourt(`${m}-01`)}</th>)}</tr></thead>
            <tbody>{C.lignes.map((l) => <tr key={l.id} data-maint-cal-ligne={l.id}><th className="cal-frise-nom"><span translate="no">{l.libelle}</span><span className="block text-xs text-ink2">{lib(l)}</span></th>{C.mois.map((m) => { const E = l.evts.filter((x) => x.mois === m); return <td key={m} data-maint-cal-mois={E.length ? m : undefined}>{E.length ? <span className={cx('maint-cal-pt', E.some((x) => x.etat === 'retard') && 'retard')} title={E.map((x) => maintCalQuoi(x.quoi)).join(', ')}>{sum(E, (x) => x.n) > 1 ? sum(E, (x) => x.n) : '●'}</span> : null}</td>; })}</tr>)}</tbody></table></div>
          : <div className="space-y-2">{C.mois.map((m) => { const L = C.lignes.flatMap((l) => l.evts.filter((x) => x.mois === m).map((x) => ({ l, x }))).sort((a, b) => (a.x.date < b.x.date ? -1 : 1)); return L.length ? <div key={m}><div className="lbl" translate="no">{moisCourt(`${m}-01`)}</div><ul className="text-sm">{L.map(({ l, x }, i) => <li key={i} className="flex flex-wrap items-center gap-1.5"><span className="num">{fmtDate(x.date)}</span><b translate="no">{l.libelle}</b><span className="text-ink2">{maintCalQuoi(x.quoi)}</span>{x.n > 1 ? <span className="num">{`× ${x.n}`}</span> : null}{x.etat === 'retard' ? <Chip tone="bad">en retard</Chip> : null}</li>)}</ul></div> : null; })}</div>}
          {C.sans.length ? <p className="mt-2 text-xs text-ink2" data-maint-cal-sans={C.sans.length}><span>Sans date prévisible (aucune intervention connue, usage ou compteur) : </span><span translate="no">{C.sans.map((l) => l.libelle).join(', ')}</span></p> : null}
        </div></div>
      </div>
    </Sheet>
  );
}
