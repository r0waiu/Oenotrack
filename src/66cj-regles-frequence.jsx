/* ============ ATELIER DES RÈGLES DE FRÉQUENCE DE L'EXPLOITATION (0.78.0-alpha.1) ============
   Choix validés : atelier à éléments, comme la codification — déclencheurs (l'un ou l'autre : calendrier, activité de la cave, étapes de
   campagne, changements critiques, à la demande), conditions (toutes remplies), délais (retard, non-conformité) ; phrase en clair et aperçu
   des tâches d'aujourd'hui ; typologie déduite (la plus stricte) ; gérées dans Hygiène › Plan de nettoyage (« 🧩 Règles de fréquence ») et
   créées depuis le choix de la fréquence d'une ligne ; partagées (les lignes suivent la règle) ; une règle utilisée se désactive. Moteur :
   16ce-regles-frequence.js. */
const REGLE_FAMILLE_TON = { calendrier: 'info', activite: 'ok', campagne: 'warn', critique: 'bad', demande: undefined };
const reglesTog = (L, v) => (L.includes(v) ? L.filter((x) => x !== v) : [...L, v]);
function RegleTogs({ L, valeurs, onChange, label, champ }) {
  return <span className="flex flex-wrap gap-1.5" aria-label={label} data-champ={champ}>{L.map(([v, l]) => <button key={v} type="button" className={cx('opr-tog', valeurs.includes(v) && 'on')} aria-pressed={valeurs.includes(v)} onClick={() => onChange(reglesTog(valeurs, v))}>{l}</button>)}</span>;
}
const REGLE_MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
function RegleMd({ value, onChange, label, champ }) {
  const m = hygRegleMd(value) || '01-01'; const set = (mm, jj) => onChange(`${String(mm).padStart(2, '0')}-${String(jj).padStart(2, '0')}`);
  return <span className="inline-flex items-center gap-1" data-champ={champ}>
    <ListeSelect className="inp" style={{ width: 'auto' }} value={Number(m.slice(3))} onChange={(e) => set(m.slice(0, 2), e.target.value)} aria-label={`${label} (jour)`}>{Array.from({ length: 31 }, (_, k) => <option key={k} value={k + 1}>{k + 1}</option>)}</ListeSelect>
    <ListeSelect className="inp" style={{ width: 'auto' }} value={Number(m.slice(0, 2))} onChange={(e) => set(e.target.value, m.slice(3))} aria-label={`${label} (mois)`}>{REGLE_MOIS.map((x, k) => <option key={x} value={k + 1}>{x}</option>)}</ListeSelect></span>;
}
function RegleDeclParams({ d, i, set }) {
  const { db } = useApp(); const n = (k, w, lab) => <input className="inp num" style={{ width: w }} inputMode="numeric" value={d[k] ?? ''} onChange={(e) => set({ [k]: e.target.value })} aria-label={`${lab} ${i + 1}`} data-champ={`declencheurs.${i}.${k}`} />;
  const ops = Array.isArray(d.ops) ? d.ops : [];
  switch (d.type) {
    case 'intervalle': return <><span className="text-sm">tous les</span>{n('n', 70, 'Nombre')}<SI plain value={d.unite || 'jours'} onChange={(v) => set({ unite: v })} options={HYG_REGLE_UNITES.map(([v, l]) => ({ value: v, label: l }))} aria-label={`Unité ${i + 1}`} style={{ width: 'auto' }} /></>;
    case 'joursSemaine': return <RegleTogs L={HYG_FREQ_JOURS.map(([v, l]) => [v, l])} valeurs={d.jours || []} onChange={(v) => set({ jours: v })} label={`Jours de la semaine ${i + 1}`} champ={`declencheurs.${i}.jours`} />;
    case 'operations': return <><span className="text-sm">toutes les</span>{n('n', 60, 'Nombre d’opérations')}<span className="text-sm">opération(s) :</span>
      <span className="flex flex-wrap items-center gap-1.5" data-champ={`declencheurs.${i}.ops`}>{ops.map((id) => <Chip key={id} className="gap-1"><span>{lbl(db, 'operations', id) || id}</span><button type="button" className="opacity-70" onClick={() => set({ ops: ops.filter((x) => x !== id) })} aria-label={`Retirer l’opération ${lbl(db, 'operations', id) || id}`}>✕</button></Chip>)}
        <SI plain value="" placeholder="＋ Opération…" onChange={(v) => v && set({ ops: uniq([...ops, v]) })} options={((db.lists && db.lists.operations) || []).filter((o) => o && !o.interne && !o.masque && !ops.includes(o.id)).map((o) => ({ value: o.id, label: o.label }))} aria-label={`Ajouter une opération ${i + 1}`} style={{ width: 'auto', maxWidth: 240 }} /></span></>;
    case 'cols': return <><span className="text-sm">tous les</span>{n('cols', 96, 'Nombre de cols')}<span className="text-sm">cols</span><SI plain value={d.source || 'degorgement'} onChange={(v) => set({ source: v })} options={HYG_FREQ_COLS_SOURCES.map(([v, l]) => ({ value: v, label: l }))} aria-label={`Cols comptés ${i + 1}`} style={{ width: 'auto' }} /></>;
    case 'remplissage': return <><span className="text-sm">si le dernier passage a plus de</span>{n('heures', 60, 'Heures')}<span className="text-sm">h</span></>;
    case 'campagne': return <span data-champ={`declencheurs.${i}.etape`}><SI plain value={d.etape || ''} onChange={(v) => set({ etape: v })} options={[{ value: '', label: 'Choisir l’étape…' }, ...HYG_REGLE_ETAPES.map((x) => ({ value: x, label: hygFreqDef(x)[2] }))]} aria-label={`Étape de la campagne ${i + 1}`} style={{ width: 'auto' }} /></span>;
    case 'revendication': return <RevVersChoix vers={d.vers || []} onChange={(v) => set({ vers: v })} i={i} champ={`declencheurs.${i}.vers`} />;
    // 0.80.0-alpha.1 : nouvelles exigences
    case 'utilisation': return <><span className="text-sm">si le dernier passage a plus de</span>{n('heures', 60, 'Heures')}<span className="text-sm">h</span></>;
    case 'allergene': return <span className="flex flex-wrap items-center gap-1.5"><RegleTogs L={ALLERGENES.map((a) => [a[0], a[2]])} valeurs={d.allergenes || []} onChange={(v) => set({ allergenes: v })} label={`Allergènes ${i + 1}`} champ={`declencheurs.${i}.allergenes`} /><span className="help">{(d.allergenes || []).length ? '' : 'aucun coché = tous les allergènes'}</span></span>;
    case 'nemeJour': return <><span className="text-sm">le</span><SI plain value={String(d.rang || 1)} onChange={(v) => set({ rang: Number(v) })} options={HYG_NEME_RANGS.map(([v, l]) => ({ value: String(v), label: l }))} aria-label={`Rang dans le mois ${i + 1}`} style={{ width: 'auto' }} data-champ={`declencheurs.${i}.rang`} />
      <SI plain value={String(d.jour || 1)} onChange={(v) => set({ jour: Number(v) })} options={HYG_FREQ_JOURS.map(([v, l]) => ({ value: String(v), label: l }))} aria-label={`Jour de la semaine ${i + 1}`} style={{ width: 'auto' }} data-champ={`declencheurs.${i}.jour`} /><span className="text-sm">de chaque mois</span></>;
    case 'jourMois': return <><span className="text-sm">le</span>{n('jour', 60, 'Jour du mois')}<span className="text-sm">de chaque mois (mois plus court : son dernier jour)</span></>;
    default: return null;
  }
}
// arrivées qui comptent (vide = toute revendication supérieure) : chaîne de la liste rappelée
function RevVersChoix({ vers, onChange, i, champ }) {
  const S = hygRevSuperieures();
  return <span className="flex flex-wrap items-center gap-1.5" data-frequence-vers={i} data-champ={champ}>
    <span className="text-sm text-ink2">Liste : <span translate="no">{hygRevChaine()}</span>{S.length ? ' · arrivées qui comptent :' : ''}</span>
    {S.map((q) => <button key={q.id} type="button" className={cx('opr-tog', vers.includes(q.id) && 'on')} aria-pressed={vers.includes(q.id)} onClick={() => onChange(reglesTog(vers, q.id))} data-rev-vers={q.id}><span translate="no">{q.code}</span></button>)}
    {S.length ? <span className="help">{vers.length ? '' : 'aucune cochée = toute revendication supérieure'}</span> : null}</span>;
}
function RegleCondParams({ c, i, set }) {
  const { db } = useApp();
  switch (c.type) {
    case 'periode': return <><span className="text-sm">du</span><RegleMd value={c.du} onChange={(v) => set({ du: v })} label={`Début de la période ${i + 1}`} champ={`conditions.${i}.du`} /><span className="text-sm">au</span><RegleMd value={c.au} onChange={(v) => set({ au: v })} label={`Fin de la période ${i + 1}`} /></>;
    case 'revendication': return <RegleTogs L={hygRevListe().map((q) => [q.id, q.code])} valeurs={c.ids || []} onChange={(v) => set({ ids: v })} label={`Revendications ${i + 1}`} champ={`conditions.${i}.ids`} />;
    case 'couleur': return <RegleTogs L={OP_COULEURS} valeurs={c.couleurs || []} onChange={(v) => set({ couleurs: v })} label={`Couleurs ${i + 1}`} champ={`conditions.${i}.couleurs`} />;
    case 'activite': return <><RegleTogs L={HYG_ACTIVITES} valeurs={c.activites || []} onChange={(v) => set({ activites: v })} label={`Activités ${i + 1}`} champ={`conditions.${i}.activites`} /><span className="text-sm">et</span>
      <input className="inp num" style={{ width: 60 }} inputMode="numeric" value={c.jours ?? ''} onChange={(e) => set({ jours: e.target.value })} aria-label={`Jours après l’activité ${i + 1}`} data-champ={`conditions.${i}.jours`} /><span className="text-sm">jour(s) après</span></>; // 0.80.0-alpha.1
    case 'cible': return <span className="grid gap-1" data-champ={`conditions.${i}.formes`}>
      <RegleTogs L={((db.lists && db.lists.typesContenant) || []).map((t) => [t.id, t.label])} valeurs={c.formes || []} onChange={(v) => set({ formes: v })} label={`Types de contenants ${i + 1}`} />
      <RegleTogs L={locauxPourLigne(db, c.locaux).map((l) => [l.id, l.label])} valeurs={c.locaux || []} onChange={(v) => set({ locaux: v })} label={`Locaux ${i + 1}`} /></span>;
    default: return null;
  }
}
function RegleFrequenceForm({ id, onClose, onCree }) {
  const { db, act, uid } = useApp(); const r0 = id ? hygRegleDe(db, id) : null;
  const [f, set] = useDraft(() => (r0 ? { ...clone(r0), nonConforme: r0.nonConforme == null ? '' : r0.nonConforme } : { nom: '', declencheurs: [{ ...hygRegleDeclDef('intervalle')[3], type: 'intervalle' }], conditions: [], retard: 0, nonConforme: '', note: '' }));
  const D = f.declencheurs || []; const C = f.conditions || [];
  const majD = (i, p) => set('declencheurs', D.map((x, k) => (k === i ? { ...x, ...p } : x))); const majC = (i, p) => set('conditions', C.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const usage = id ? hygRegleUsage(db, id) : [];
  const [sim, setSim] = useState(false); // 0.79.0-alpha.1 : simulation de la règle en cours de saisie
  const phrase = hygReglePhrase(f, db); const typo = hygRegleTypo(f);
  // aperçu : tâches d'aujourd'hui des lignes qui utilisent la règle (règle en cours de saisie, base inchangée)
  const apercu = useMemo(() => { if (!id || !usage.length) return null; try { const d2 = { ...db, reglesFrequence: reglesFrequence(db).map((x) => (x.id === id ? { ...x, ...hygRegleNorm(f), id } : x)) }; return hygTaches(d2, todayISO(), hygEvenements(db)).filter((x) => x.regleId === id); } catch (e) { return null; } }, [db, id, usage.length, JSON.stringify(f)]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => { const r = act((d) => hygRegleSave(d, f, id, uid), id ? (usage.length ? `Règle modifiée : ${usage.length} ligne(s) du plan suivent.` : 'Règle modifiée.') : 'Règle de fréquence créée.'); if (r && r.ok) { if (onCree && !id) onCree(r.id); onClose(); } };
  return (
    <FormSheet wide title={id ? `Règle de fréquence — ${r0 ? r0.nom : ''}` : 'Nouvelle règle de fréquence'} sub="Assemblez déclencheurs, conditions et délais : la règle sert à toutes les lignes du plan qui la choisissent." onClose={onClose} onSave={save}>
      <div data-regle-form="">
        <Field label="Nom de la règle" champ="nom"><TI value={f.nom} onChange={(v) => set('nom', v)} placeholder="ex. Fûts après 3 soutirages (vendanges)" aria-label="Nom de la règle" maxLength={HYG_REGLE_NOM_MAX} data-regle-nom="" /></Field>
        <div className="my-2 flex flex-wrap items-center gap-2"><Chip tone={typo === 'critique' ? 'bad' : typo === 'conditionnelle' ? undefined : 'info'} data-regle-typo={typo}>{hygLib(HYG_FREQ_TYPOS, typo)}</Chip><span className="text-sm" data-regle-phrase="">{phrase}</span></div>
        <Group label="Déclencheurs (la tâche apparaît dès que l’un arrive)" champ="declencheurs">
          <div className="space-y-2">{D.map((d, i) => { const df = hygRegleDeclDef(d.type) || []; return (
            <div key={i} className={cx('regle-bloc rounded border border-line p-2', `regle-${df[1] || 'demande'}`)} data-regle-decl={i} data-regle-decl-type={d.type}>
              <div className="flex flex-wrap items-center gap-2" data-champ={`declencheurs.${i}.type`}>{i ? <span className="text-sm text-ink2">ou</span> : null}
                <ListeSelect className="inp" style={{ width: 'auto', maxWidth: '100%' }} value={d.type} onChange={(e) => set('declencheurs', D.map((x, k) => (k === i ? { type: e.target.value, ...(hygRegleDeclDef(e.target.value) || [])[3] } : x)))} aria-label={`Déclencheur ${i + 1}`} data-regle-decl-choix={i}>
                  {HYG_REGLE_FAMILLES.map(([fa, fl]) => <optgroup key={fa} label={LANGUE === 'fr' ? fl : traduire(fl)}>{HYG_REGLE_DECL.filter((x) => x[1] === fa).map((x) => <option key={x[0]} value={x[0]}>{x[2]}</option>)}</optgroup>)}</ListeSelect>
                <RegleDeclParams d={d} i={i} set={(p) => majD(i, p)} />
                <Btn size="sm" kind="danger" className="ml-auto" onClick={() => set('declencheurs', D.filter((_, k) => k !== i))} aria-label={`Retirer le déclencheur ${i + 1}`}>✕</Btn></div>
            </div>); })}</div>
          {D.length < HYG_REGLE_DECL_MAX ? <div className="mt-2" data-regle-palette-decl=""><MenuDeroulant label="＋ Ajouter un déclencheur" title="Choisir le déclencheur à ajouter" menuLabel="Déclencheurs" data-regle-ajouter-decl-ouvrir="">{(fermer) => <>{HYG_REGLE_FAMILLES.map(([fa, fl]) => <div key={fa} role="group" aria-label={fl}><div className="menu-groupe">{fl}</div>{HYG_REGLE_DECL.filter((x) => x[1] === fa).map((x) => <MenuItem key={x[0]} ic={HYG_TYPO_ICONES[(HYG_REGLE_FAMILLES.find((y) => y[0] === fa) || [])[2]] || '•'} onClick={() => { fermer(); set('declencheurs', [...D, { type: x[0], ...x[3] }]); }} data-regle-ajouter-decl={x[0]}>{x[2]}</MenuItem>)}</div>)}</>}</MenuDeroulant></div> : null}
        </Group>
        <Group label="Conditions (toutes remplies)" champ="conditions">
          {C.length ? <div className="space-y-2">{C.map((c, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 rounded border border-line p-2" data-regle-cond={i} data-regle-cond-type={c.type}>
              {i ? <span className="text-sm text-ink2">et</span> : null}<b className="text-sm">{(hygRegleCondDef(c.type) || [])[1]}</b><RegleCondParams c={c} i={i} set={(p) => majC(i, p)} />
              <Btn size="sm" kind="danger" className="ml-auto" onClick={() => set('conditions', C.filter((_, k) => k !== i))} aria-label={`Retirer la condition ${i + 1}`}>✕</Btn></div>))}</div> : <p className="help">Aucune condition : la règle vaut toute l’année, pour toutes les cibles de la ligne.</p>}
          {C.length < HYG_REGLE_COND_MAX ? <div className="mt-2" data-regle-palette-cond=""><MenuDeroulant label="＋ Ajouter une condition" title="Choisir la condition à ajouter" menuLabel="Conditions" data-regle-ajouter-cond-ouvrir="">{(fermer) => <>{HYG_REGLE_CONDS.map((x) => <MenuItem key={x[0]} ic="＋" onClick={() => { fermer(); set('conditions', [...C, { type: x[0], ...clone(x[2]) }]); }} data-regle-ajouter-cond={x[0]}>{x[1]}</MenuItem>)}</>}</MenuDeroulant></div> : null}
        </Group>
        {hygRegleAlerte(f) ? <Group label="Délais" help="Un changement critique (revendication, qualité) reste toujours non conforme.">
          <div className="flex flex-wrap items-center gap-2"><span className="text-sm">En retard après</span><input className="inp num" style={{ width: 64 }} inputMode="numeric" value={f.retard ?? 0} onChange={(e) => set('retard', e.target.value)} aria-label="Jours de tolérance avant le retard" data-champ="retard" data-regle-retard="" /><span className="text-sm">jour(s) après l’échéance</span>
            <Check checked={f.nonConforme !== '' && f.nonConforme != null} onChange={(v) => set('nonConforme', v ? Math.max(num(f.retard) || 0, 15) : '')} label="non conforme après" />
            {f.nonConforme !== '' && f.nonConforme != null ? <><input className="inp num" style={{ width: 64 }} inputMode="numeric" value={f.nonConforme} onChange={(e) => set('nonConforme', e.target.value)} aria-label="Jours avant la non-conformité" data-champ="nonConforme" data-regle-nc="" /><span className="text-sm">jour(s)</span></> : null}</div>
        </Group> : null}
        <Field label="Note (facultative)"><TA value={f.note || ''} onChange={(v) => set('note', v)} rows={2} aria-label="Note de la règle" /></Field>
        <div className="my-2"><Btn size="sm" onClick={() => setSim(true)} data-simuler="">🔮 Simuler</Btn><span className="help ml-2">{usage.length ? 'Sur la première ligne qui utilise la règle.' : 'Sur tous les contenants (règle pas encore utilisée).'}</span></div>
        {sim ? <SimulationSheet regle={{ ...f, id: id || 'sim-regle' }} ligne={usage[0] || null} onClose={() => setSim(false)} /> : null}
        {id ? <div data-regle-usage={usage.length}>{usage.length ? <Notice tone="info" title={`Utilisée par ${usage.length} ligne(s) du plan : leurs alertes suivront.`}><span translate="no">{usage.map((e) => e.libelle).join(', ')}</span></Notice> : <p className="help">Pas encore utilisée : choisissez-la dans la fréquence d’une ligne du plan.</p>}</div> : null}
        {apercu ? <div className="mt-2" data-regle-apercu={apercu.length}><div className="lbl">Aperçu : tâches d’aujourd’hui avec cette règle</div>{apercu.length ? <ul className="text-sm">{apercu.slice(0, 8).map((x) => <li key={x.cle}><Chip tone={x.etat === 'nonconforme' ? 'bad' : x.etat === 'retard' ? 'warn' : 'info'}>{x.etat === 'nonconforme' ? 'non conforme' : x.etat === 'retard' ? 'en retard' : 'à faire'}</Chip> {x.msg}</li>)}</ul> : <p className="help">Aucune tâche aujourd’hui.</p>}</div> : null}
      </div>
    </FormSheet>
  );
}
function ReglesFrequenceSheet({ onClose }) {
  const { db, act, confirm, uid } = useApp(); const [ed, setEd] = useState(null); const L = reglesFrequence(db);
  const del = async (r) => { if (await confirm({ title: `Supprimer la règle « ${r.nom} » ?`, body: 'Les lignes du plan ne l’utilisent pas.', ok: 'Supprimer', danger: true })) act((d) => hygRegleDelete(d, r.id), 'Règle supprimée.'); };
  return (
    <Sheet wide title="Règles de fréquence de l’exploitation" sub="Vos propres fréquences : déclencheurs, conditions et délais, à choisir dans la fréquence des lignes du plan." onClose={onClose} footer={<><Btn onClick={onClose}>Fermer</Btn><Btn kind="primary" onClick={() => setEd({})} data-regle-nouvelle="">＋ Nouvelle règle</Btn></>}>
      <div className="space-y-2" data-regles-frequence="">
        <Aide id="regles-frequence" resume="Une règle réunit un ou plusieurs déclencheurs, des conditions et des délais ; elle sert à toutes les lignes qui la choisissent.">
          <p>Exemples : « tous les 3 soutirages, de septembre à novembre, fûts seulement » ; « chaque mardi et vendredi pendant les vendanges » ; « changement de revendication vers BIO ». Modifier une règle change les alertes de toutes les lignes qui l’utilisent ; une règle utilisée ne se supprime pas, elle se désactive.</p>
        </Aide>
        {!L.length ? <Empty>Aucune règle : « ＋ Nouvelle règle » ou choisissez « ＋ Créer une règle… » dans la fréquence d’une ligne.</Empty> : L.map((r) => { const n = hygRegleUsage(db, r.id).length; const typo = hygRegleTypo(r); return (
          <div key={r.id} className={cx('card p-3', r.actif === false && 'estompe')} data-regle={r.id}>
            <div className="flex flex-wrap items-center gap-2"><b translate="no">{r.nom}</b><Chip tone={typo === 'critique' ? 'bad' : typo === 'conditionnelle' ? undefined : 'info'}>{hygLib(HYG_FREQ_TYPOS, typo)}</Chip>
              <Chip data-regle-lignes={n}>{n ? `${n} ligne(s)` : 'inutilisée'}</Chip>{r.actif === false ? <Chip data-regle-inactive="">désactivée</Chip> : null}<IaTrace ia={r.ia} />{r.aVerifier ? <Chip tone="warn" data-regle-a-verifier={r.id}>proposée par l’IA, à vérifier</Chip> : null}
              <span className="ml-auto flex flex-wrap gap-1">{r.aVerifier ? <Btn size="sm" onClick={() => act((d) => { const x = (d.reglesFrequence || []).find((y) => y.id === r.id); if (!x) return fail('Règle de fréquence introuvable.'); delete x.aVerifier; x.verifiePar = uid || ''; x.verifieLe = todayISO(); return okr(); }, 'Règle vérifiée.')} data-regle-verifiee={r.id}>✓ Vérifiée</Btn> : null}
                <Btn size="sm" onClick={() => setEd({ id: r.id })} data-regle-modifier={r.id}>Modifier</Btn>
                <Btn size="sm" onClick={() => act((d) => hygRegleActiver(d, r.id, r.actif === false), r.actif === false ? 'Règle réactivée.' : 'Règle désactivée : plus de tâches pour ses lignes.')} data-regle-activer={r.id}>{r.actif === false ? 'Réactiver' : 'Désactiver'}</Btn>
                {!n ? <Btn size="sm" kind="danger" onClick={() => del(r)} aria-label={`Supprimer ${r.nom}`} data-regle-supprimer={r.id}>✕</Btn> : null}</span></div>
            <div className="mt-1 text-sm" data-regle-phrase-liste={r.id}>{hygReglePhrase(r, db)}</div>
            {r.note ? <div className="mt-1 text-xs text-ink2" translate="no">{r.note}</div> : null}
          </div>); })}
      </div>
      {ed ? <RegleFrequenceForm id={ed.id} onClose={() => setEd(null)} /> : null}
    </Sheet>
  );
}
