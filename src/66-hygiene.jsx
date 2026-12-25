/* ============ ONGLET 6 : HYGIÈNE — journal des nettoyages, rinçages, désinfections · produits d'hygiène (0.18.0-alpha.1, 66b) ============
   0.74.0-alpha.1 : fiche d'enregistrement préremplie depuis le formulaire et le journal (une ou plusieurs entrées choisies).
   0.48.0-alpha.1 : cartes « dernière action » avec le nom entier (deux lignes, title) et le type dessous ; « 🖨 Imprimer / PDF » du journal. */
// dernière concentration employée pour un produit (journal), sinon le bas de sa plage d'emploi
function hygDerniereConc(db, pid, sauf) {
  const E = (db.hygiene || []).filter((x) => x.id !== sauf && Array.isArray(x.produits)).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  for (const x of E) { const l = x.produits.find((y) => y && y.produitId === pid && y.conc != null); if (l) return l.conc; }
  const p = hygDef(db, pid); return p && hasNum(p.concMin) ? p.concMin : '';
}
const hygTxtNb = (v) => (v == null || v === '' ? '' : String(v).replace('.', ','));
function HygieneForm({ id, preset, onClose }) {
  const { db, R, defaultDate, moi } = useApp(); const act = useActFiche(); /* 0.48.0-alpha.1 : erreur sous le champ */ const h = id ? db.hygiene.find((x) => x.id === id) : null; const p0 = preset || {};
  // opérateurs : choisis dans la liste de la société ; un ancien nom écrit à la main (versions précédentes) est conservé tant qu'on ne choisit personne
  const ancien = h && !(Array.isArray(h.operateurs) && h.operateurs.length) && h.operateur ? h.operateur : '';
  // produits (0.18.0-alpha.1) : une entrée d'une version antérieure garde son texte comme méthode
  const v19 = h && Array.isArray(h.produits); const modifie = h && hygTexteModifie(db, h);
  const aDesProduits = hygListe(db).some((x) => !x.archive);
  const [f, set, setF] = useDraft({ date: h ? h.date : defaultDate, cibleType: h ? h.cibleType : (p0.cibleType || 'contenant'), cibleId: h ? h.cibleId : (p0.cibleId || ''), actionId: h ? h.actionId : (db.lists.actionsHygiene[0] || {}).id,
    produits: v19 ? h.produits.map((l) => ({ ...l, conc: hygTxtNb(l.conc), quantite: hygTxtNb(l.quantite), ...(hasNum(l.solutionL) ? { solutionL: hygTxtNb(l.solutionL) } : {}) })) : (aDesProduits ? [{ produitId: '', conc: '', quantite: '' }] : []),
    methode: h ? (v19 && !(modifie && !h.produits.length) ? h.methode || '' : h.produit || '') : '', operateur: ancien, operateurs: h ? (h.operateurs || []) : (moi ? [moi] : []), notes: h ? h.notes : '',
    // plan d'hygiène (0.26.0-alpha.1) : ligne du plan suivie, contrôle après rinçage, changement de revendication
    planId: h ? h.planId || '' : p0.planId || '', controle: h && h.controle ? { resultat: '', valeur: '', ...h.controle } : p0.controle ? { resultat: '', valeur: '', ...p0.controle } : { type: '', resultat: '', valeur: '' },
    changementRevendication: h ? h.changementRevendication || null : p0.changementRevendication || null,
    // 0.69.0-alpha.1 : cibles et actions en plus de la première (une seule entrée pour plusieurs cuves, équipements ou locaux)
    cibles: h ? hygCiblesDe(h).slice(1) : (Array.isArray(p0.cibles) ? p0.cibles : []), actions: h ? hygActionsDe(h).slice(1) : (Array.isArray(p0.actions) ? p0.actions : []),
    ...(!h && p0.actionId ? { actionId: p0.actionId } : {}), ...(!h && Array.isArray(p0.produits) && p0.produits.length ? { produits: p0.produits } : {}) });
  const planL = planNettoyage(db).filter((e) => e && e.actif !== false && hygCibles(db, e.cible).some((c) => c.type === f.cibleType && c.id === f.cibleId));
  const planE = planNettoyage(db).find((e) => e.id === f.planId) || null; const ctlT = f.controle.type || (planE && planE.controle !== 'aucun' ? planE.controle : '');
  const setCtl = (patch) => setF((x) => ({ ...x, controle: { ...x.controle, type: x.controle.type || ctlT, ...patch } }));
  const choisirPlan = (pid) => { const e = planNettoyage(db).find((x) => x.id === pid); setF((x) => ({ ...x, planId: pid, ...(e && !id ? { actionId: e.actionId, controle: { type: e.controle && e.controle !== 'aucun' ? e.controle : '', resultat: '', valeur: '' } } : {}) })); };
  const [cree, setCree] = useState(false); const [voir, setVoir] = useState(null); const [ajoutCtl, setAjoutCtl] = useState(null);
  const ajouterCtl = () => { const r = act((d) => hygListeAjouter(d, 'hygControles', ajoutCtl.label, { attendu: ajoutCtl.attendu }), 'Moyen de contrôle ajouté à la liste.'); if (r && r.ok) { setAjoutCtl(null); setF((x) => ({ ...x, controle: { ...x.controle, type: r.id } })); } };
  const setL = (i, patch) => setF((x) => ({ ...x, produits: x.produits.map((l, k) => (k === i ? { ...l, ...patch } : l)) }));
  // 0.91.0-alpha.1 : le dernier lot saisi pour ce produit est proposé (bidon entamé), toujours modifiable
  const lotDe = (pid) => { const d = pid ? hygLotPropose(db, pid, id, f.date) : null; return d ? { numLot: d.numLot, peremption: d.peremption || '' } : { numLot: '', peremption: '' }; };
  const choisir = (i, pid) => setL(i, { produitId: pid, conc: pid ? hygTxtNb(hygDerniereConc(db, pid, id)) : '', concUnite: undefined, unite: undefined, ...lotDe(pid) });
  const ajouter = (pid) => setF((x) => { const L = x.produits.filter((l) => l.produitId || !pid); return { ...x, produits: [...L, { produitId: pid || '', conc: pid ? hygTxtNb(hygDerniereConc(db, pid, id)) : '', quantite: '', ...lotDe(pid) }] }; });
  const retirer = (i) => setF((x) => ({ ...x, produits: x.produits.filter((_, k) => k !== i) }));
  // 0.157.0-alpha.1 : vins à la date de l'entrée ; produits interdits pour les cibles choisies (en chai) rangés à part
  const Rd = useMemo(() => { try { return isoOK(f.date) ? getR(db, f.date) : R; } catch (e) { return R; } }, [db, R, f.date]);
  const ctrl = [...hygControles(db, Rd, f), ...hygStockAlertes(db, f, id)]; // 0.172.0-alpha.1 : stock et lot reçu (jamais un refus)
  const interdits = useMemo(() => hygProduitsInterditsIci(db, Rd, f), [db, Rd, f.cibleType, f.cibleId, f.cibles, f.planId]);
  const ailleurs = useMemo(() => hygProduitsAilleurs(db, f), [db, f.cibleType, f.cibleId, f.cibles, f.planId]); // 0.162.0-alpha.1 : produits prévus pour d'autres lieux, en fin de liste
  const prodOpts = (garder) => { const O = hygOptions(db, garder); const lib = (q) => (typeof qLabel === 'function' ? qLabel(q) : q); return [...O.filter((o) => !interdits[o.value] && !ailleurs[o.value]), ...O.filter((o) => !interdits[o.value] && ailleurs[o.value]).map((o) => ({ ...o, label: `${o.label} — prévu pour : ${hygLieuxTexte(ailleurs[o.value])}`, group: 'Prévus pour d’autres lieux' })), ...O.filter((o) => interdits[o.value]).map((o) => ({ ...o, label: `${o.label} — interdit ici (${interdits[o.value].map(lib).join(', ')})`, group: 'Interdits ici' }))]; };
  const toutesCibles = [...db.contenants.filter((c) => c.statut !== 'archive').map((c) => ({ value: `contenant:${c.id}`, label: c.nom })), ...equipementsProposes(db).map((e) => ({ value: `equipement:${e.id}`, label: `${e.label} (équipement)` })), ...locauxProposes(db).map((l) => ({ value: `local:${l.id}`, label: `${l.label} (local)` }))]; // 0.91.0-alpha.1 (audit M-M13) : ni matériel réformé, ni local masqué
  const prises = new Set([`${f.cibleType}:${f.cibleId}`, ...f.cibles.map((c) => `${c.type}:${c.id}`)]);
  const ajouterCible = (v) => { if (!v) return; const [t, ...r] = v.split(':'); const cid = r.join(':'); setF((x) => (x.cibleId ? { ...x, cibles: [...x.cibles, { type: t, id: cid }] } : { ...x, cibleType: t, cibleId: cid })); };
  const ajouterAction = (v) => { if (v && v !== f.actionId && !f.actions.includes(v)) set('actions', [...f.actions, v]); };
  const save = () => { const r = act((d) => hygieneSave(d, f, id), id ? 'Entrée modifiée.' : 'Entrée ajoutée au journal d’hygiène.'); if (r.ok) onClose(); };
  return (
    <FormSheet title={id ? 'Modifier l’entrée d’hygiène' : 'Nouvelle entrée d’hygiène'} onClose={onClose} onSave={save} extraFooter={<FicheBrouillonBtn coll="hygiene" kind="hygiene" save={(d) => hygieneSave(d, f, id)} editId={id} partiel={{ ...f }} />}>
      <G><Field label="Date" champ="date"><DI value={f.date} onChange={(v) => set('date', v)} /></Field><Field label="Action"><SI value={f.actionId} onChange={(v) => set('actionId', v)} options={opts(db, 'actionsHygiene')} /></Field></G>
      <G><Field label="Cible"><SI value={f.cibleType} onChange={(v) => setF((x) => ({ ...x, cibleType: v, cibleId: '', planId: '' }))} options={[{ value: 'contenant', label: 'Contenant (cuve, fût…)' }, { value: 'equipement', label: 'Équipement (pressoir, filtre…)' }, { value: 'local', label: 'Pièce ou élément à nettoyer (sol, caisses, tuyaux…)' }]} /></Field>
        <Field label={f.cibleType === 'contenant' ? 'Contenant' : f.cibleType === 'local' ? 'Pièce ou élément à nettoyer' : 'Équipement'} champ="cibleId"><SI value={f.cibleId} onChange={(v) => setF((x) => ({ ...x, cibleId: v, planId: x.planId && planNettoyage(db).some((e) => e.id === x.planId && hygCibles(db, e.cible).some((c) => c.type === x.cibleType && c.id === v)) ? x.planId : '' }))} placeholder="Choisir…" options={f.cibleType === 'contenant' ? contOptions(db, true) : f.cibleType === 'local' ? locauxProposes(db, f.cibleId).map((l) => ({ value: l.id, label: l.label })) : equipementsProposes(db, f.cibleId).map((e) => ({ value: e.id, label: equipLibelle(e) }))} /></Field></G>
      <Group label="Autres cibles de la même entrée" help="Plusieurs cuves, équipements ou locaux nettoyés ensemble : une seule entrée au journal, comptée pour chacun." champ="cibles">
        <div className="flex flex-wrap items-center gap-1.5" data-hyg-cibles="">
          {f.cibles.map((c, i) => <span key={`${c.type}:${c.id}`} className="chip" data-hyg-cible={`${c.type}:${c.id}`}><span translate="no">{hygCibleNom(db, c.type, c.id) || c.id}</span><button type="button" className="ml-1" onClick={() => set('cibles', f.cibles.filter((_, k) => k !== i))} aria-label={`Retirer ${hygCibleNom(db, c.type, c.id) || c.id}`}>✕</button></span>)}
          <SI plain value="" onChange={ajouterCible} placeholder="＋ Ajouter une cible…" options={toutesCibles.filter((o) => !prises.has(o.value))} aria-label="Ajouter une cible" style={{ width: 'auto', maxWidth: '100%' }} data-hyg-cible-ajouter="" />
        </div>
      </Group>
      <Group label="Actions enchaînées" help="Ex. soude, puis rinçage, puis désinfection : dans l’ordre, pour toutes les cibles de l’entrée." champ="actions">
        <div className="flex flex-wrap items-center gap-1.5" data-hyg-actions="">
          <Chip tone="info">{lbl(db, 'actionsHygiene', f.actionId)}</Chip>
          {f.actions.map((a, i) => <span key={a} className="chip chip-info" data-hyg-action={a}>→ {lbl(db, 'actionsHygiene', a)}<button type="button" className="ml-1" onClick={() => set('actions', f.actions.filter((_, k) => k !== i))} aria-label={`Retirer ${lbl(db, 'actionsHygiene', a)}`}>✕</button></span>)}
          <SI plain value="" onChange={ajouterAction} placeholder="＋ Action suivante…" options={opts(db, 'actionsHygiene').filter((o) => o.value !== f.actionId && !f.actions.includes(o.value))} aria-label="Ajouter une action" style={{ width: 'auto', maxWidth: '100%' }} data-hyg-action-ajouter="" />
        </div>
      </Group>
      {planL.length ? <Field label="Selon le plan de nettoyage" help={planE ? <>{planE.mode ? <span>{planE.mode}</span> : null}{planE.contact ? <span>{` Temps de contact : ${planE.contact}.`}</span> : null}{planE.attendu ? <span>{` Contrôle attendu : ${planE.attendu}.`}</span> : null}</> : 'Ligne du plan que cette entrée applique (consignes, contrôle attendu).'}><SI plain value={f.planId} onChange={choisirPlan} options={[{ value: '', label: '— aucune —' }, ...planL.map((e) => ({ value: e.id, label: `${e.libelle} — ${lbl(db, 'actionsHygiene', e.actionId)}` }))]} aria-label="Ligne du plan de nettoyage" data-hyg-plan="" /></Field> : null}
      {modifie ? <Notice tone="warn" title="Entrée modifiée avec une version antérieure d’Œnotrack">Texte enregistré : « {h.produit} ». Vérifiez les produits et la méthode ci-dessous avant d’enregistrer.</Notice> : null}
      <Group label="Produits utilisés" champ="produits">
        <div className="space-y-2" data-hyg-produits="">
          {f.produits.map((l, i) => { const p = hygDef(db, l.produitId); const e = p ? hygFdsEtat(db, p) : null; return (
            <div key={i} className="rounded-md border border-line p-2" data-hyg-ligne={i}>
              <div className="flex flex-wrap items-center gap-2">
                <div className="min-w-[200px] flex-1"><SI value={l.produitId} onChange={(v) => choisir(i, v)} placeholder="Produit d’hygiène…" options={prodOpts(f.produits.map((x) => x.produitId))} aria-label={`Produit ${i + 1}`} /></div>
                {p && (p.concUnite || '%') !== 'pur' ? <label className="flex items-center gap-1 text-sm"><NI style={{ width: 84 }} value={l.conc} unite={p.concUnite || '%'} onChange={(saisi) => setL(i, { conc: saisi, ...hygSolutionMaj(p, saisi, l.solutionL) })} placeholder={hygPlage(p) || 'conc.'} data-hyg-conc={i} aria-label={`Concentration du produit ${i + 1}`} />{p.concUnite || '%'}</label> : p ? <Chip>pur</Chip> : null}
                {p ? <label className="flex items-center gap-1 text-sm"><NI style={{ width: 84 }} value={l.quantite} unite={p.unite} onChange={(saisi) => setL(i, { quantite: saisi })} placeholder="quantité" aria-label={`Quantité du produit ${i + 1}`} />{hygLib(HYG_UNITES, p.unite)}</label> : null}
                <Btn size="sm" kind="danger" onClick={() => retirer(i)} aria-label={`Retirer le produit ${i + 1}`}>✕</Btn>
              </div>
              {p ? <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs"><HygSecurite p={p} size={22} />{p.rincage === 'oui' ? <Chip tone="info">rinçage obligatoire</Chip> : null}
                {hygPlage(p) || p.temperature || p.contact ? <span className="text-ink2">emploi : {[hygPlage(p), p.temperature, p.contact].filter(Boolean).join(' · ')}</span> : null}
                {e && e.k !== 'ok' ? <Chip tone={e.tone}>{e.label}</Chip> : null}<button type="button" className="linkish" onClick={() => setVoir(p.id)}>fiche du produit</button></div> : null}
              {p && hygQteSolution(p, 1, 1) !== null ? <label className="mt-1.5 flex flex-wrap items-center gap-1 text-sm"><span className="text-ink2">Volume de solution</span><NI style={{ width: 84 }} value={l.solutionL ?? ''} unite={'L'} onChange={(v) => setL(i, { solutionL: v, ...hygSolutionMaj(p, l.conc, v) })} aria-label={`Volume de solution du produit ${i + 1}`} /><span>L</span><span className="text-xs text-ink2">→ la quantité de produit est calculée d’après la concentration</span></label> : null}
              {p ? <HygLotChamp l={l} i={i} p={p} onChange={(x) => setL(i, x)} date={f.date} sauf={id} /> : null}
              {p && p.incompatibilites ? <div className="mt-1 text-xs text-bad">Ne jamais mélanger avec : {p.incompatibilites}</div> : null}
            </div>); })}
          <div className="flex flex-wrap items-center gap-2"><Btn size="sm" onClick={() => ajouter('')}>＋ Ajouter un produit</Btn><Btn size="sm" kind="ghost" onClick={() => setCree(true)}>＋ Nouveau produit d’hygiène…</Btn>
            {!aDesProduits ? <span className="help">Aucun produit enregistré : créez-le (avec sa FDS) ou décrivez simplement la méthode ci-dessous.</span> : null}</div>
        </div>
      </Group>
      {ctrl.map((c, i) => <Notice key={i} tone={c.tone}>{c.msg}</Notice>)}
      <Field label="Méthode / précisions" help="Eau chaude, vapeur, température, durée, rinçage…"><TI value={f.methode} onChange={(v) => set('methode', v)} placeholder="ex. eau chaude 60 °C, 20 min, puis rinçage" /></Field>
      <Group label="Contrôle après rinçage" help={ctlT ? hygControleAide(ctlT) : 'Vérification de l’efficacité du nettoyage et du rinçage (bonnes pratiques d’hygiène).'}>
        <div className="flex flex-wrap items-center gap-2" data-hyg-controle="">
          <SI plain value={ctlT} onChange={(v) => setF((x) => ({ ...x, controle: { ...x.controle, type: v } }))} options={[{ value: '', label: '— aucun —' }, ...hygOpts(HYG_CONTROLES.filter((c) => c[0] !== 'aucun'), ctlT)]} aria-label="Type de contrôle" style={{ width: 'auto' }} />
          <Btn size="sm" kind="ghost" onClick={() => setAjoutCtl(ajoutCtl ? null : { label: '', attendu: '' })} title="Ajouter un moyen de contrôle à la liste (Hygiène › ⚙ Réglages)" aria-label="Ajouter un moyen de contrôle" data-ajout-controle="">+</Btn>
          {ctlT ? <>{[['conforme', '✓ Conforme'], ['non_conforme', '✕ Non conforme']].map(([v, l]) => <button key={v} type="button" className={cx('opr-tog', f.controle.resultat === v && 'on')} aria-pressed={f.controle.resultat === v} onClick={() => setCtl({ resultat: f.controle.resultat === v ? '' : v })}>{l}</button>)}
            {ctlT !== 'visuel' ? <input className="inp num" style={{ width: 90 }} value={f.controle.valeur || ''} onChange={(e) => setCtl({ valeur: e.target.value })} placeholder={ctlT === 'ph' ? 'pH lu' : 'valeur lue'} aria-label="Valeur lue" /> : null}</> : null}
        </div>
        {ajoutCtl ? <div className="mt-2 flex flex-wrap items-center gap-2" data-ajout-controle-form=""><TI value={ajoutCtl.label} onChange={(v) => setAjoutCtl({ ...ajoutCtl, label: v })} placeholder="Moyen de contrôle (ex. conductimètre)" aria-label="Nouveau moyen de contrôle" autoFocus style={{ minWidth: 200, flex: 1 }} /><TI value={ajoutCtl.attendu} onChange={(v) => setAjoutCtl({ ...ajoutCtl, attendu: v })} placeholder="Résultat attendu" aria-label="Résultat attendu du contrôle" style={{ minWidth: 150, flex: 1 }} /><Btn size="sm" kind="primary" onClick={ajouterCtl}>Ajouter</Btn><Btn size="sm" onClick={() => setAjoutCtl(null)}>Annuler</Btn></div> : null}
        {ctlT && f.controle.resultat === 'non_conforme' ? <div className="mt-1 text-xs text-bad">Non conforme : rincez de nouveau jusqu’au résultat attendu, puis enregistrez une nouvelle entrée.</div> : null}
        {planE && ctlT && !f.controle.resultat && !String(f.controle.valeur || '').trim() ? <div className="mt-1 text-xs text-warn">Le plan prévoit ce contrôle : indiquez son résultat.</div> : null}
      </Group>
      <div className="flex flex-wrap items-center gap-2" data-hyg-revendication=""><Check checked={!!f.changementRevendication} onChange={(v) => set('changementRevendication', v ? (f.changementRevendication || { de: 'conv', vers: 'bio' }) : null)} label="Pour un changement de revendication" />
        {f.changementRevendication ? <><SI plain value={f.changementRevendication.de || ''} onChange={(v) => set('changementRevendication', { ...f.changementRevendication, de: v })} options={qualifOptions(db, f.changementRevendication.de)} aria-label="Revendication précédente" style={{ width: 'auto' }} /><span>→</span><SI plain value={f.changementRevendication.vers || ''} onChange={(v) => set('changementRevendication', { ...f.changementRevendication, vers: v })} options={qualifOptions(db, f.changementRevendication.vers)} aria-label="Revendication suivante" style={{ width: 'auto' }} /></> : null}</div>
      <div data-champ="operateurs"><OperateursPicker value={f.operateurs} onChange={(v) => set('operateurs', v)} label="Opérateur(s)" help={ancien ? `Saisi auparavant : « ${ancien} » (gardé tant que personne n’est choisi).` : (db.settings.operateurObligatoire ? 'Obligatoire (réglage de la société).' : '')} /></div>
      <Field label="Notes"><TA value={f.notes} onChange={(v) => set('notes', v)} /></Field>
      {cree ? <HygProduitForm onClose={() => setCree(false)} onSaved={(pid) => ajouter(pid)} /> : null}
      {voir ? <HygProduitSheet id={voir} onClose={() => setVoir(null)} /> : null}
      {h ? <EcrSuivi kind="hygiene" id={h.id} date={h.date} /> : null}{/* 0.199.0-alpha.1 : correction gardée, motif */}
    </FormSheet>
  );
}

// aide du contrôle après rinçage : consigne d'origine, sinon le résultat attendu de la liste (Hygiène › Listes)
// 0.182.0-alpha.1 : quantité de produit d'après la concentration et le volume de solution préparé (modifiable ensuite)
const hygSolutionMaj = (p, conc, volL) => { const q = hygQteSolution(p, conc, volL); return q === null ? {} : { quantite: hygTxtNb(q) }; };
function hygControleAide(id) {
  const att = HYG_CONTROLE_ATTENDU[id] || ''; const o = ((hygListeDef('hygControles') || { origine: [] }).origine.find((x) => x[0] === id) || [])[2] || {};
  if (id === 'ph' && att === (o.attendu || '')) return 'Papier pH sur l’eau de rinçage : pH 7 attendu (plus de produit alcalin ni acide).';
  if (id === 'peroxyde' && att === (o.attendu || '')) return 'Papier peroxyde : 0 attendu (plus de désinfectant oxydant).';
  if (id === 'visuel' && !att) return 'Propreté vérifiée à l’œil : aucun résidu, eau claire.';
  return att ? `Résultat attendu : ${att}.` : 'Indiquez le résultat du contrôle.';
}
// produits d'une entrée : pastilles (nom + concentration) et méthode ; une entrée d'une version antérieure : son texte
function HygProduitsCell({ h, onVoir }) {
  const { db } = useApp();
  if (!Array.isArray(h.produits) || !h.produits.length || hygTexteModifie(db, h)) return h.produit || '—';
  return (<span className="flex flex-wrap items-center gap-1">{h.produits.map((l, i) => { const p = hygDef(db, l.produitId); return <button key={i} type="button" className={cx('chip', p && p.mention === 'danger' && 'chip-warn')} onClick={(e) => { e.stopPropagation(); if (p) onVoir(p.id); }} title={p ? 'Fiche du produit' : 'Produit supprimé'}>{(p && p.nom) || l.nom || '?'}{hygConcTxt(l.conc, l.concUnite) ? ` ${hygConcTxt(l.conc, l.concUnite)}` : ''}</button>; })}{h.methode ? <span className="text-xs text-ink2">{h.methode}</span> : null}{hygLotsTexte(db, h) ? <span className="w-full text-xs text-ink2" data-hyg-lots={h.id}>{h.produits.filter((l) => l && l.numLot).map((l, i) => <span key={i} className="mr-2 inline-block"><span>lot</span> <span translate="no">{l.numLot}</span>{l.peremption ? <span>{` (à utiliser avant le ${fmtDate(l.peremption)})`}</span> : null}</span>)}</span> : null}</span>);
}

function HygJournal({ onAFaire }) {
  const { db, R, act, confirm, camp } = useApp(); const T = usePlanTaches(); const sit = useSites(); // 0.201.0-alpha.1 : droits limités à un site
  const nT = (k) => T.filter((x) => x.etat === k).length; const RANG_T = { nonconforme: 0, retard: 1, afaire: 2 }; const tCible = {};
  T.forEach((x) => { if (!x.cible) return; const k = `${x.cible.type}:${x.cible.id}`; if (!tCible[k] || RANG_T[x.etat] < RANG_T[tCible[k].etat]) tCible[k] = x; });
  const [form, setForm] = useState(null); const [cibleF, setCibleF] = useState(''); const [actF, setActF] = useState(''); const [prodF, setProdF] = useState(''); const [lieuF, setLieuF] = useState(''); const Tp = useTableau('hygiene-journal', [], { dates: true }); const vusRef = useRef(null); /* 0.143.0-alpha.1 : période commune (remplace « Campagne / Toutes ») */ const [voir, setVoir] = useState(null); const [sel, setSel] = useState([]); // 0.74.0-alpha.1 : entrées choisies pour une fiche d'enregistrement
  const targetName = (h) => hygCiblesTexte(db, h); const typeDe = (h) => { const T = uniq(hygCiblesDe(h).map((c) => c.type)); return T.length > 1 ? 'plusieurs' : T[0] === 'equipement' ? 'équipement' : T[0] === 'local' ? 'local' : 'contenant'; };
  const rows = db.hygiene.filter((h) => tabDateDans(h.date, Tp.P) && sit.vu('hygiene', h) && (!cibleF || hygVise(h, cibleF.split(':')[0], cibleF.split(':').slice(1).join(':'))) && (!actF || hygActionsDe(h).includes(actF)) && (!prodF || (Array.isArray(h.produits) && h.produits.some((l) => l && l.produitId === prodF))) && hygEntreeDansLieu(db, h, lieuF)).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const lastOf = (type, id) => db.hygiene.filter((h) => hygVise(h, type, id)).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const today = todayISO();
  const cards = [...db.contenants.filter((c) => c.statut !== 'archive' && sit.siteVu(c.siteId)).map((c) => ({ key: `contenant:${c.id}`, type: 'contenant', id: c.id, nom: c.nom, full: (R.contVol[c.id] || 0) > 0 })), ...db.lists.equipements.filter((e) => equipActif(e) && sit.vu('equipement', e)).map((e) => ({ key: `equipement:${e.id}`, type: 'equipement', id: e.id, nom: e.label, full: false }))]
    .concat(locauxProposes(db).map((l) => ({ key: `local:${l.id}`, type: 'local', id: l.id, nom: l.label, full: false })))
    .map((x) => ({ ...x, last: lastOf(x.type, x.id) }));
  // 0.76.0-alpha.1 (audit d'ergonomie, E06) : par défaut, seulement les cibles à traiter (tâche du plan en retard ou non conforme)
  const [toutes, setToutes] = useState(false); const cartesVues = toutes ? cards : cards.filter((x) => tCible[x.key] && (tCible[x.key].etat === 'nonconforme' || tCible[x.key].etat === 'retard'));
  const del = async (h) => { const ok = await confirm({ title: 'Supprimer cette entrée ?', body: `${hygActionsTexte(db, h)} — ${targetName(h)} du ${fmtDate(h.date)}.`, ok: 'Supprimer', danger: true }); if (ok) act((d) => hygieneDelete(d, h.id), 'Entrée supprimée.'); };
  // filtre du journal : tout ce qui a un historique reste cherchable ; matériel réformé ou masqué et local masqué sans entrée au journal : plus proposés
  const aEntree = (t, i) => db.hygiene.some((h) => hygVise(h, t, i));
  const tgtOptions = [...db.contenants.filter((c) => (c.statut !== 'archive' || aEntree('contenant', c.id)) && sit.siteVu(c.siteId)).map((c) => ({ value: `contenant:${c.id}`, label: c.nom })), ...db.lists.equipements.filter((e) => equipActif(e) || aEntree('equipement', e.id)).map((e) => ({ value: `equipement:${e.id}`, label: `${e.label} (équipement)` })), ...locauxDe(db).filter((l) => localActif(l) || aEntree('local', l.id)).map((l) => ({ value: `local:${l.id}`, label: `${l.label} (local)` }))];
  const prodOptions = hygListe(db).filter((p) => !p.archive || hygUsages(db, p.id).length).map((p) => ({ value: p.id, label: p.nom }));
  return (
    <div>
      {T.length ? <Notice tone={nT('nonconforme') ? 'bad' : nT('retard') ? 'warn' : 'info'} title="Plans de nettoyage et de maintenance : tâches en attente"><span className="inline-flex flex-wrap items-center gap-2" data-hyg-resume="">{nT('nonconforme') ? <Chip tone="bad"><b>{nT('nonconforme')}</b> non-conformité(s)</Chip> : null}{nT('retard') ? <Chip tone="warn"><b>{nT('retard')}</b> en retard</Chip> : null}{nT('afaire') ? <Chip tone="info"><b>{nT('afaire')}</b> à faire</Chip> : null}{onAFaire ? <button type="button" className="linkish" onClick={onAFaire}>Voir « À faire »</button> : null}</span></Notice> : null}
      <Sec title={toutes ? 'Dernière action par cuve, équipement, pièce et élément' : 'À traiter : cuves, équipements, pièces et éléments'} right={<><Btn kind="ghost" size="sm" onClick={() => setToutes(!toutes)} aria-pressed={toutes} data-hyg-tout-voir={toutes ? 'tout' : 'atraiter'}>{toutes ? 'Seulement ce qui est à traiter' : `Tout voir (${cards.length})`}</Btn><Btn kind="primary" disabled={camp.figee} onClick={() => setForm({})} data-vg="hygiene-nouvelle">＋ Nouvelle entrée</Btn></>}>
        {!toutes && !cartesVues.length ? <p className="text-sm text-ink2" data-hyg-rien="">Aucune cuve, aucun équipement ni local en retard ou non conforme. « Tout voir » montre la dernière action de chacun.</p> : null}
        <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(190px,1fr))' }} data-hyg-cartes={toutes ? 'tout' : 'atraiter'}>{cartesVues.map((x) => { const d = x.last ? daysBetween(x.last.date, today) : null;
          return (<button key={x.key} type="button" className="card hyg-carte p-2 text-left hover:border-ink2" data-hyg-carte={x.key} disabled={camp.figee} onClick={() => setForm({ preset: { cibleType: x.type, cibleId: x.id } })} title="Ajouter une entrée pour cette cible">
            <b className="hyg-nom" title={x.nom} translate="no">{x.nom}</b>{x.type === 'equipement' ? <div className="hyg-type"><Chip>équipement</Chip></div> : x.type === 'local' ? <div className="hyg-type"><Chip>local</Chip></div> : x.full ? <div className="hyg-type"><Chip tone="info">plein</Chip></div> : null}
            <div className="text-xs text-ink2">{x.last ? `${hygActionsTexte(db, x.last)} · ${fmtDate(x.last.date)}` : 'Aucune entrée'}</div>
            {x.last || tCible[x.key] ? <div className="mt-1 flex flex-wrap gap-1">{x.last ? <Chip tone={d > 180 ? 'warn' : ''}>il y a {d} j</Chip> : null}{tCible[x.key] ? <span data-carte-tache={tCible[x.key].etat}><Chip tone={(ETAT_TACHE[tCible[x.key].etat] || [])[0]} title={tCible[x.key].msg}>{(ETAT_TACHE[tCible[x.key].etat] || [])[1]} : {actionNom(db, tCible[x.key].actionId)}</Chip></span> : null}</div> : null}</button>); })}</div>
        <p className="help mt-2">Cliquez sur une cuve, un équipement ou un local pour ajouter une entrée. Les cuves actuellement pleines sont signalées, ainsi que les tâches du plan de nettoyage.</p>
      </Sec>
      <Sec title={`Journal d’hygiène (${rows.length})`} right={<><TabPeriodeChoix T={Tp} />
        <SI value={cibleF} onChange={setCibleF} placeholder="Toutes les cibles" style={{ width: 'auto' }} options={tgtOptions} aria-label="Cible" /><SI value={actF} onChange={setActF} placeholder="Toutes les actions" style={{ width: 'auto' }} options={opts(db, 'actionsHygiene')} aria-label="Action" />
        {prodOptions.length ? <SI value={prodF} onChange={setProdF} placeholder="Tous les produits" style={{ width: 'auto' }} options={prodOptions} aria-label="Produit d’hygiène" /> : null}
        <HygLieuFiltre value={lieuF} onChange={setLieuF} />
        {sel.length ? <span data-hyg-fiche-sel=""><FicheEntiteBtn kind="hygiene" ids={sel.filter((id) => rows.some((h) => h.id === id))} label={`🖨 Fiche de la sélection (${sel.filter((id) => rows.some((h) => h.id === id)).length})`} /></span> : null}
        <ImprimerListe nom="journal-hygiene" titre="Journal d’hygiène" sub={`${rows.length} entrée(s) · ${tabPeriodeTexte(Tp.P)}`} sections={() => [{ head: ['Date', 'Cible', 'Type', 'Action', 'Contrôle', 'Produits / méthode', 'Opérateur(s)'], rows: (vusRef.current || rows).map((h) => [fmtDate(h.date), targetName(h), typeDe(h), hygActionsTexte(db, h),
          [h.controle && h.controle.type ? `${hygLib(HYG_CONTROLES, h.controle.type)}${h.controle.valeur ? ` ${h.controle.valeur}` : ''} ${h.controle.resultat === 'non_conforme' ? '✕' : '✓'}` : '—', Array.isArray(h.revEcarts) && h.revEcarts.length ? `non conforme : ${h.revEcarts.map((e) => hygRevEcartTexte(db, e)).join(' ; ')}` : '', Array.isArray(h.lieuEcarts) && h.lieuEcarts.length ? `non conforme : ${h.lieuEcarts.map((e) => hygLieuEcartTexte(db, e)).join(' ; ')}` : ''].filter(Boolean).join(' · '),
          [Array.isArray(h.produits) && h.produits.length && !hygTexteModifie(db, h) ? h.produits.map((l) => { const p = hygDef(db, l.produitId); return `${(p && p.nom) || l.nom || '?'}${hygConcTxt(l.conc, l.concUnite) ? ` ${hygConcTxt(l.conc, l.concUnite)}` : ''}`; }).join(', ') : h.produit || '', h.methode || ''].filter(Boolean).join(' — ') || '—',
          Array.isArray(h.operateurs) && h.operateurs.length ? operateursNoms(db, h.operateurs) : h.operateur || '—']) }]} /></>}>
        <Tbl rows={rows} id="hygiene-journal" onListe={(L) => { vusRef.current = L; }} empty={db.hygiene.length ? 'Aucune entrée d’hygiène pour ces critères.' : <VideAction data="hygiene" titre="Aucune entrée d’hygiène" texte="Notez chaque nettoyage, rinçage ou désinfection d’une cuve, d’un équipement ou d’un local." action="＋ Nouvelle entrée" onAction={camp.figee ? null : () => setForm({})} />} cols={[
          { h: <span className="sr-only">Choisir</span>, r: (h) => <label className="case-touch"><input type="checkbox" checked={sel.includes(h.id)} onChange={(e) => setSel((x) => (e.target.checked ? [...x, h.id] : x.filter((y) => y !== h.id)))} aria-label={`Choisir l’entrée du ${fmtDate(h.date)} pour une fiche`} data-hyg-choisir={h.id} /></label> },
          { h: 'Date', r: (h) => <span className="num">{fmtDate(h.date)}</span> }, { h: 'Cible', r: (h) => <span><b>{targetName(h)}</b> <span className="text-xs text-ink2">{typeDe(h)}</span></span> },
          { h: 'Action', r: (h) => <span className="flex flex-wrap items-center gap-1"><Chip tone="info">{hygActionsTexte(db, h)}</Chip>{Array.isArray(h.revEcarts) && h.revEcarts.length ? <Chip tone="bad" title={h.revEcarts.map((e) => hygRevEcartTexte(db, e)).join(' ; ')} data-hyg-rev-nc={h.id}>non conforme : revendication</Chip> : null}{Array.isArray(h.lieuEcarts) && h.lieuEcarts.length ? <Chip tone="bad" title={h.lieuEcarts.map((e) => hygLieuEcartTexte(db, e)).join(' ; ')} data-hyg-lieu-nc={h.id}>non conforme : lieu d’emploi</Chip> : null}{h.controle && h.controle.type ? <Chip tone={h.controle.resultat === 'non_conforme' ? 'bad' : 'ok'} title="Contrôle après rinçage">{hygLib(HYG_CONTROLES, h.controle.type)}{h.controle.valeur ? ` ${h.controle.valeur}` : ''} {h.controle.resultat === 'non_conforme' ? '✕' : '✓'}</Chip> : null}{h.changementRevendication ? <Chip title="Changement de revendication">{[h.changementRevendication.de, h.changementRevendication.vers].filter(Boolean).map((q) => qDef(q).court || qLabel(q)).join(' → ')}</Chip> : null}</span> }, { h: 'Produits / méthode', r: (h) => <HygProduitsCell h={h} onVoir={setVoir} /> }, { h: 'Opérateur(s)', r: (h) => (Array.isArray(h.operateurs) && h.operateurs.length ? <OperateursChips ids={h.operateurs} /> : h.operateur || '—') }, { h: 'Notes', r: (h) => <span className="text-xs">{h.notes}</span> },
          { h: '', r: (h) => <div className="flex gap-1"><FicheEntiteBtn kind="hygiene" ids={[h.id]} label="🖨" />{isLocked(db, h.date) ? <Chip>🔒 figée</Chip> : <LigneActions titre={fmtDate(h.date)} onModifier={() => setForm({ id: h.id })} onSupprimer={() => del(h)} />}</div> }]} />
      </Sec>
      {form ? <HygieneForm id={form.id} preset={form.preset} onClose={() => setForm(null)} /> : null}
      {voir ? <HygProduitSheet id={voir} onClose={() => setVoir(null)} /> : null}
    </div>
  );
}

// 0.147.0-alpha.1 : fournisseurs des produits d'hygiène (liste à part de ceux des intrants) et leurs documents
function HygFournisseursView() {
  const { db, uid } = useApp(); const eq = maintDansEquipements(db, uid); // maintenance dans l'Hygiène : ses fournisseurs aussi
  return (<div><FournisseursDocsVue domaine="hygiene" />{eq ? null : <div className="mt-6"><FournisseursDocsVue domaine="maintenance" /></div>}</div>);
}
// maintenance dans l'onglet Équipements (0.28.0-alpha.1) quand il est actif et autorisé ; sinon dans l'Hygiène, comme avant
// 0.200.0-alpha.1 : … et affiché (type de structure, niveau)
const maintDansEquipements = (db, uid) => moduleActif(db, 'equipements') && moduleAutorise(db, uid, 'equipements') && structureVisible(db, uid, 'module:equipements');
function TabHygiene() {
  const { db, uid } = useApp(); const nMq = hygListe(db).filter((p) => !p.archive && hygFdsEtat(db, p).k === 'manquante').length; const T0 = usePlanTaches();
  const eq = maintDansEquipements(db, uid); const T = eq ? T0.filter((x) => x.origine !== 'maintenance') : T0; const fdA = useFdBadge('hygiene'); // 0.147.0-alpha.1
  const items = [{ id: 'journal', label: 'Journal d’hygiène' }, { id: 'afaire', label: 'À faire', badge: T.length || null, tone: T.some((x) => x.etat === 'nonconforme') ? 'bad' : 'warn', badgeTitre: `${T.length} tâche(s) à faire, en retard ou non conformes` }, { id: 'plan', label: 'Plan de nettoyage' }, ...(eq ? [] : [{ id: 'maintenance', label: 'Maintenance' }]), { id: 'produits', label: 'Produits d’hygiène', badge: nMq || null, badgeTitre: `${nMq} FDS manquante(s)` }, { id: 'fournisseurs', label: 'Fournisseurs', badge: fdA.length || null, tone: fdA.some((r) => r.etat === 'expire') ? 'bad' : 'warn', badgeTitre: `${fdA.length} document(s) de fournisseurs expiré(s) ou à renouveler` }, { id: 'listes', label: '⚙ Réglages' }];
  const [sub, setSub] = useSousOnglet(items, 'journal');
  const V = { produits: HygProduitsView, plan: PlanNettoyageView, maintenance: PlanMaintenanceView, fournisseurs: HygFournisseursView }[sub];
  return (<div data-col-figee=""><SubNav module="hygiene" value={sub} onChange={setSub} items={items} />{sub === 'afaire' ? <HygAFaire quoi={eq ? 'hygiene' : undefined} /> : sub === 'listes' ? <><HygLieuxReglages /><HygListesView groupes={eq ? ['hygiene'] : ['hygiene', 'maintenance']} /></> : V ? <V /> : <HygJournal onAFaire={() => setSub('afaire')} />}</div>);
}
TABS_REG.hygiene = TabHygiene;
