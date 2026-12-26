/* ============ ÉQUIPEMENTS › MAINTENANCE › PRODUITS DE MAINTENANCE (0.36.0-alpha.1) ============
   0.74.0-alpha.1 : « 🖨 Fiche à remplir » (mouvement de stock), « 🖨 » sur chaque mouvement.
   Catalogue (graisses et huiles alimentaires, lubrifiants, joints, produits d'entretien du matériel…), suivi du stock activable par
   produit (entrées, sorties, régularisations), FT / FDS / attestations jointes (dépôt lu comme pour les intrants), fiche récapitulative.
   0.159.0-alpha.1 : au niveau des produits d'hygiène (FT et FDS lues, nature, classe alimentaire, revendications, sécurité, fiche de
   consultation, lots du fournisseur, fiches de sécurité à afficher). Moteur : 16q-produits-maintenance.js, 16qa-produits-maintenance-plus.js. */
function MaintenanceOnglet() {
  const { db } = useApp(); const nN = useMemo(() => nsfATraiter(db).length, [db]); // 0.163.0-alpha.1 : certificats NSF à traiter
  const [vue, setVue0] = useState(() => { try { return window.localStorage.getItem('oenotrack-maint-vue') || 'plan'; } catch (e) { return 'plan'; } });
  const setVue = (v) => { setVue0(v); try { window.localStorage.setItem('oenotrack-maint-vue', v); } catch (e) { /* ignoré */ } };
  const b = (v, t) => <button type="button" className={cx('btn btn-sm', vue === v && 'btn-primary')} aria-pressed={vue === v} onClick={() => setVue(v)} data-maint-vue={v}>{t}</button>;
  return <div><div className="mb-3 flex flex-wrap gap-1" role="group" aria-label="Maintenance">{b('plan', 'Plan & interventions')}{b('produits', <><span>Produits et consommables</span>{nN ? <span className="chip chip-warn ml-1" title={`${nN} certificat(s) NSF manquant(s) ou à vérifier`} data-nsf-badge={nN}>{nN}</span> : null}</>)}</div>{vue === 'produits' ? <MaintProduitsView /> : <PlanMaintenanceView />}</div>;
}
const MP_VIDE = () => ({ nom: '', nature: '', fournisseur: '', fabricant: '', reference: '', usage: '', contactAlimentaire: '', caveVinif: '', composition: '', stockage: '', unite: 'u', suiviStock: false, seuil: '', champs: [], fdsNonRequise: false, actif: true, notes: '',
  classeAlim: '', classeRef: '', lieux: [], revendications: [], horsChai: [], forme: '', couleur: '', conditionnement: '', temperature: '', modeEmploi: '', mention: '', pictos: [], phrasesH: '', epi: [], epiConditions: '', incompatibilites: '', secours: '', urgence: '', fdsDate: '', fdsVersion: '', ftDate: '', lien: '', famille: '', nsfNumero: '', nsfCodes: [], nsfLe: '', equipementIds: [] }); // 0.159.0-alpha.1
// 0.159.0-alpha.1 : même formulaire que les produits d'hygiène (FT et FDS lues, sécurité, revendications), avec la classe alimentaire et le stock
function MaintProduitForm({ id, depart, preset, onClose, onSaved }) {
  const { db, act, toast } = useApp(); const p = id ? maintProdDef(db, id) : null; const [depot, setDepot] = useState(null);
  const [f, set, setF] = useDraft(() => { const b = { ...MP_VIDE(), ...(preset || {}), ...(p ? { ...clone(p), nsfNumero: nsfNumero(p), nsfCodes: nsfCodes(p) } : {}), seuil: p && hasNum(p.seuil) ? String(p.seuil).replace('.', ',') : '', champs: p && Array.isArray(p.champs) ? clone(p.champs) : [], classeAlim: p ? maintClasse(p) : '' }; return depart && depart.lu ? fdsAppliquer(b, depart.lu.res) : b; });
  useSuiviFiche(p, setF, FP_SUIVI_CLES.produitMaintenance);
  const L = useLectureProduit({ p, f, setF, depart, type: 'produitMaintenance', domaine: 'maintenance' }); const { pieces, setPieces, piecesRef, engage } = L;
  const save = () => {
    const r = act((d) => { const r1 = maintProduitSave(d, f, id); if (r1.ok && !id) docsJoindre(d, piecesRef.current, { type: 'produitMaintenance', id: r1.id }); return r1; });
    if (r && r.ok) { engage.current = true; toast(id ? 'Produit de maintenance modifié.' : 'Produit de maintenance ajouté au catalogue.'); onClose(); if (onSaved) onSaved(r.id); }
  };
  const ch = (i, k, v) => set('champs', f.champs.map((c, j) => (j === i ? { ...c, [k]: v } : c)));
  // la classe alimentaire donne l'aptitude au contact ; une aptitude choisie à la main qui la contredit retire la classe
  const choisirClasse = (v) => setF((x) => ({ ...x, classeAlim: v, ...(maintClasseContact(v) ? { contactAlimentaire: maintClasseContact(v) } : {}) }));
  const choisirContact = (v) => setF((x) => ({ ...x, contactAlimentaire: v, ...(maintClasseContact(x.classeAlim) && maintClasseContact(x.classeAlim) !== ON_VAL(v) ? { classeAlim: '' } : {}) }));
  const fds = p ? maintFdsEtat(db, p) : null; const nat = maintNatureDevine(`${f.nom} ${f.usage}`); const fam = maintFamille(f); const estNsf = !!NSF_CLASSE_CODE[f.classeAlim] || nsfCodesNorm(f.nsfCodes || []).length > 0 || !!String(f.nsfNumero || '').trim();
  return (
    <FormSheet wide title={fam === 'consommable' ? (id ? 'Modifier le consommable' : 'Nouveau consommable de production') : id ? 'Modifier le produit de maintenance' : 'Nouveau produit de maintenance'} sub={fam === 'consommable' ? 'Colle, encre, solvant d’encre, ruban, film… : contact alimentaire, certificat NSF, sécurité (FDS), stock, matériel.' : 'Graisse, huile, joint, dégrippant… : contact alimentaire, sécurité (FDS), stock, documents.'} onClose={onClose} onSave={save}>
      <LectureProduitZone L={L} p={p} f={f} maint />
      <MaintFamilleChoix value={fam} onChange={(v) => setF((x) => ({ ...x, famille: v, ...(x.nature && x.nature !== 'autre' && maintNatureConso(x.nature) !== (v === 'consommable') && PMAINT_NATURES_ORIGINE.includes(x.nature) ? { nature: '' } : {}) }))} />
      <h4 className="mt-1 font-semibold">Identification</h4>
      <G><Field label="Nom"><TI value={f.nom} onChange={(v) => set('nom', v)} autoFocus={!depart} placeholder="ex. Graisse alimentaire" aria-label="Nom du produit de maintenance" /></Field>
        <Field label="Nature" help={!f.nature && nat ? <button type="button" className="linkish text-xs" onClick={() => setF((x) => ({ ...x, nature: nat, famille: '' }))} data-maint-nature-proposee={nat}>{`Proposée : ${hygLib(PMAINT_NATURES, nat)}`}</button> : ''}><SI plain value={f.nature} onChange={(v) => set('nature', v)} options={[{ value: '', label: '—' }, ...hygOpts(maintNaturesPour(fam, f.nature), f.nature)]} aria-label="Nature du produit de maintenance" /></Field></G>
      <G n={3}><FdFabricantChamp domaine="maintenance" label="Fabricant / marque" value={f.fabricant} onChange={(v) => set('fabricant', v)} /><Field label="Fournisseur" help="Repris dans la liste des fournisseurs de maintenance."><ComboLibre value={f.fournisseur} onChange={(v) => set('fournisseur', v)} aria-label="Fournisseur du produit de maintenance" options={uniq([...fdChoixFournisseurs(db, 'maintenance').map((x) => x.nom), ...produitsMaint(db).map((x) => x.fournisseur)].filter(Boolean))} placeholder="Choisir ou saisir…" /></Field><Field label="Référence"><TI value={f.reference} onChange={(v) => set('reference', v)} /></Field></G>
      <Field label="Page du produit (site du fournisseur)" help={f.lien && !lienNorm(f.lien) ? '⚠ Adresse non reconnue : elle ne sera pas enregistrée.' : 'Sert à chercher en ligne les dernières FT et FDS.'}><TI value={f.lien || ''} onChange={(v) => set('lien', v)} placeholder="https://…" aria-label="Page du produit" /></Field>
      <G n={3}><Field label="Forme"><SI plain value={f.forme} onChange={(v) => set('forme', v)} options={[{ value: '', label: '—' }, ...hygOpts(HYG_FORMES, f.forme)]} aria-label="Forme" /></Field><Field label="Couleur du produit"><TI value={f.couleur} onChange={(v) => set('couleur', v)} /></Field><CpChampProduit f={f} set={set} /><Field label="Conditionnement"><TI value={f.conditionnement} onChange={(v) => set('conditionnement', v)} placeholder="ex. cartouche de 400 g" /></Field></G>
      <Field label="Composition"><TA value={f.composition} onChange={(v) => set('composition', v)} rows={2} aria-label="Composition" /></Field>
      <h4 className="mt-2 font-semibold">Emploi</h4>
      <G><Field label="Usage" help="ex. graissage des pompes et du pressoir, joints de portes de cuves, entretien des tireuses…"><TI value={f.usage} onChange={(v) => set('usage', v)} aria-label="Usage" /></Field><Field label="Température d’emploi"><TI value={f.temperature} onChange={(v) => set('temperature', v)} placeholder="ex. −20 à 120 °C" /></Field></G>
      <Field label="Mode d’emploi"><TA value={f.modeEmploi} onChange={(v) => set('modeEmploi', v)} rows={2} placeholder="Préparation, application, excédent à essuyer…" /></Field>
      <HygLieuxChoix f={f} devines={L.lu && L.lu.res.lieux} onChange={(L2) => set('lieux', L2)} />
      <Group label="Matériel qui l’emploie" help="Étiqueteuse, marqueuse, encartonneuse, pompe… : le produit est rappelé sur la fiche du matériel et proposé en premier dans ses interventions."><MaintMaterielChoix value={f.equipementIds} onChange={(v) => set('equipementIds', v)} /></Group>
      <h4 className="mt-2 font-semibold">Contact alimentaire et revendications</h4>
      <G><Field label="Classe alimentaire" help="D’après la fiche technique ou l’attestation du fournisseur ; elle donne l’aptitude au contact alimentaire."><SI plain value={f.classeAlim} onChange={choisirClasse} options={[{ value: '', label: 'Non renseignée' }, ...PMAINT_CLASSES.map(([v, l]) => ({ value: v, label: l }))]} aria-label="Classe alimentaire" /></Field>{estNsf ? <span /> : <Field label="N° de certificat ou d’enregistrement"><TI value={f.classeRef} onChange={(v) => set('classeRef', v)} aria-label="N° de certificat ou d’enregistrement" /></Field>}</G>
      <NsfChamps f={f} setF={setF} />
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <Group label="Apte au contact alimentaire"><OuiNon value={f.contactAlimentaire} vide onChange={choisirContact} label="Apte au contact alimentaire" /></Group>
        <Group label="Utilisation en cave de vinification"><OuiNon value={f.caveVinif} vide onChange={(v) => set('caveVinif', v)} label="Utilisation en cave de vinification" /></Group>
      </div>
      {f.caveVinif === 'oui' && ON_VAL(f.contactAlimentaire) === 'non' ? <Notice tone="warn">Produit utilisé en cave non apte au contact alimentaire : à éviter sur les surfaces en contact avec le vin.</Notice> : null}
      <HygRevChoix f={f} setF={setF} maint />
      <div className="rounded-md border border-line px-3 py-2" data-suivi-stock="">
        <Check checked={f.suiviStock} onChange={(v) => set('suiviStock', v)} label="Suivre le stock de ce produit (entrées, sorties, régularisations)" />
        {f.suiviStock ? <G><Field label="Unité de stock"><SI value={f.unite} onChange={(v) => set('unite', v)} options={PMAINT_UNITES.map((u) => ({ value: u, label: u === 'u' ? 'u (pièces)' : u }))} aria-label="Unité de stock" /></Field><Field label="Stock minimal (alerte)"><NI value={f.seuil} onChange={(v) => set('seuil', v)} aria-label="Stock minimal" /></Field></G> : null}
        {p && !f.suiviStock && mouvementsMaint(db, p.id).length ? <p className="help">Suivi désactivé : les mouvements déjà enregistrés sont gardés et reviennent si vous le réactivez.</p> : null}
      </div>
      <h4 className="mt-2 font-semibold">Sécurité (fiche de données de sécurité)</h4>
      <ProduitSecuriteChamps f={f} set={set} maint />
      <G><Field label="Date de la fiche technique"><DI value={f.ftDate || ''} onChange={(v) => set('ftDate', v)} data-maint-ft-date="" /></Field><div className="pt-5"><Check checked={f.actif} onChange={(v) => set('actif', v)} label="Produit actif" /></div></G>
      <Group label="Champs personnalisés"><div className="space-y-1" data-champs-perso="">{f.champs.map((c, i) => <div key={i} className="flex flex-wrap gap-1"><input className="inp" style={{ maxWidth: 200 }} value={c.label} onChange={(e) => ch(i, 'label', e.target.value)} placeholder="Nom du champ" aria-label={`Nom du champ ${i + 1}`} /><input className="inp min-w-0 flex-1" value={c.valeur} onChange={(e) => ch(i, 'valeur', e.target.value)} placeholder="Valeur" aria-label={`Valeur du champ ${i + 1}`} /><Btn size="sm" kind="danger" onClick={() => set('champs', f.champs.filter((_, j) => j !== i))} aria-label={`Retirer le champ ${i + 1}`}>✕</Btn></div>)}
        <Btn size="sm" onClick={() => set('champs', [...f.champs, { label: '', valeur: '' }])}>＋ Champ</Btn></div></Group>
      <Field label="Notes"><TA value={f.notes} onChange={(v) => set('notes', v)} rows={2} /></Field>
      <Group label={`Fiches techniques, FDS et attestations${fds ? ` — ${fds.label}` : ''}`}>{p ? <DocsPanel cible={{ type: 'produitMaintenance', id: p.id }} kind="produitMaintenance" deposer={setDepot} aide="Chaque fichier déposé est lu (type, date de révision, contact alimentaire) ; une version plus récente remplace la précédente, qui reste dans les versions archivées." /> : <DocsAttente items={pieces} onChange={setPieces} kind="produitMaintenance" />}</Group>
      {depot && p ? <FichesDepot fichiers={depot} cible={{ type: 'produitMaintenance', id: p.id }} onClose={() => setDepot(null)} /> : null}
    </FormSheet>
  );
}
function MaintMouvForm({ produitId, id, onClose }) {
  const { db, act, uid, defaultDate } = useApp(); const m = id ? mouvementsMaint(db).find((x) => x.id === id) : null; const p = maintProdDef(db, m ? m.produitId : produitId) || {};
  const [f, set, setF] = useDraft({ produitId: p.id, type: m ? m.type : 'entree', date: m ? m.date : defaultDate, qty: m ? String(m.qty).replace('.', ',') : '', mode: m && m.compte != null ? 'compte' : 'ecart', compte: m && m.compte != null ? String(m.compte).replace('.', ',') : '', motif: m ? m.motif || 'inventaire' : 'inventaire', numLot: m ? m.numLot || '' : '', peremption: m ? m.peremption || '' : '', notes: m ? m.notes || '' : '' });
  const st = maintStock(db, p.id, f.date) - (m && m.date <= f.date ? maintMouvSigne(m) : 0);
  const save = () => { const r = act((d) => maintMouvementSave(d, f, id, uid), id ? 'Mouvement modifié.' : 'Mouvement de stock enregistré.'); if (r && r.ok) onClose(); };
  return (
    <FormSheet title={`${id ? 'Modifier le mouvement' : 'Mouvement de stock'} — ${p.nom || ''}`} onClose={onClose} onSave={save} extraFooter={<FicheBrouillonBtn coll="mouvementsMaintenance" kind="mouvMaint" save={(d) => maintMouvementSave(d, f, id, uid)} editId={id} partiel={{ ...f }} />}>
      <G><Field label="Mouvement"><SI value={f.type} onChange={(v) => setF((x) => ({ ...x, type: v }))} options={PMAINT_MOUV_TYPES.map(([k, l]) => ({ value: k, label: l }))} aria-label="Type de mouvement" /></Field><Field label="Date"><DI value={f.date} onChange={(v) => set('date', v)} aria-label="Date du mouvement" /></Field></G>
      {f.type === 'regul' ? <><Field label="Motif"><SI value={f.motif} onChange={(v) => setF((x) => ({ ...x, motif: v, mode: v === 'inventaire' ? 'compte' : 'ecart' }))} options={REGUL_MOTIFS.map(([k, l]) => ({ value: k, label: l }))} aria-label="Motif de la régularisation" /></Field>
        <div className="flex flex-wrap gap-3"><Check checked={f.mode === 'compte'} onChange={() => set('mode', 'compte')} label="Quantité comptée (inventaire physique)" /><Check checked={f.mode === 'ecart'} onChange={() => set('mode', 'ecart')} label="Écart constaté (+ entrée, − sortie)" /></div></> : null}
      {f.type === 'regul' && f.mode === 'compte' ? <Field label={`Quantité comptée (${p.unite || 'u'})`}><NI value={f.compte} unite={p.unite} onChange={(v) => set('compte', v)} aria-label="Quantité comptée" /></Field>
        : <G><Field label={`Quantité (${p.unite || 'u'})`}><NI value={f.qty} unite={p.unite} onChange={(v) => set('qty', v)} aria-label="Quantité du mouvement" /></Field>{f.type === 'entree' ? <Field label="N° de lot"><TI value={f.numLot} onChange={(v) => set('numLot', v)} /></Field> : <span />}</G>}
      {f.type === 'entree' ? <Field label="À utiliser avant le" champ="peremption"><DI value={f.peremption} onChange={(v) => set('peremption', v)} aria-label="À utiliser avant le" /></Field> : null}
      <Field label="Notes"><TA value={f.notes} onChange={(v) => set('notes', v)} rows={2} aria-label="Notes du mouvement" /></Field>
      <p className="text-sm" data-maint-stock-apercu=""><span>Stock calculé au</span> <span className="num">{fmtDate(f.date)}</span> : <b className="num" translate="no">{fmt(st, 2)} {p.unite || 'u'}</b></p>
    </FormSheet>
  );
}
// aptitude au contact alimentaire et classe, en une pastille
function MaintClasseChip({ p }) {
  const c = maintClasse(p); const v = ON_VAL(p.contactAlimentaire); if (!c && !v) return <span className="text-ink2">—</span>;
  return <span className="inline-flex flex-wrap gap-1" data-maint-classe={c || v}><Chip tone={v === 'oui' ? 'ok' : v === 'non' ? 'bad' : ''} title={c ? hygLib(PMAINT_CLASSES, c) : undefined}>{v === 'oui' ? 'Oui' : 'Non'}</Chip>{c && c !== 'direct' && c !== 'aucune' ? <Chip>{maintClasseCourt(c)}</Chip> : null}</span>;
}
// 0.159.0-alpha.1 : fiche de consultation (sécurité, emploi, stock, lots du fournisseur, interventions, documents)
function MaintProduitFiche({ id, onClose, onModifier, onMouv }) {
  const { db, act, confirm } = useApp(); const p = maintProdDef(db, id); const [imp, setImp] = useState(false); const [depot, setDepot] = useState(null); const [lotT, setLotT] = useState(''); const VL = useVeilleListe('produitMaintenance'); const { uid } = useApp(); if (!p) return null;
  const H = maintMouvHistorique(db, p.id).reverse(); const U = maintProduitUsages(db, p.id); const LT = maintLotsDuProduit(db, p.id); const fds = maintFdsEtat(db, p); const auj = todayISO();
  const del = async (m) => { if (await confirm({ title: 'Supprimer ce mouvement ?', body: `${hygLib(PMAINT_MOUV_TYPES, m.type)} — ${fmtDate(m.date)}.`, ok: 'Supprimer', danger: true })) act((d) => maintMouvementDelete(d, m.id), 'Mouvement supprimé.'); };
  const L = (lab, v) => (v ? <><dt>{lab}</dt><dd className="whitespace-pre-line">{v}</dd></> : null);
  return (
    <Sheet wide title={p.nom} sub={[p.nature ? hygLib(PMAINT_NATURES, p.nature) : '', p.fabricant, p.reference].filter(Boolean).join(' · ')} onClose={onClose} footer={<><Btn onClick={onClose} className="mr-auto">Fermer</Btn><Btn onClick={() => setImp(true)}>🖨 Fiche de sécurité</Btn>{p.suiviStock ? <Btn onClick={() => onMouv({ produitId: p.id })}>＋ Mouvement</Btn> : null}<Btn kind="primary" onClick={onModifier}>Modifier la fiche</Btn></>}>
      <div className="mb-4 flex flex-wrap items-center gap-2" data-maint-fiche={p.id}>{p.actif === false ? <Chip>inactif</Chip> : null}<IaTrace ia={p.ia} /><ClMarque type="produitMaintenance" p={p} module="equipements" />{p.aVerifier ? <><Chip tone="warn" data-maint-a-verifier={p.id}>proposé par l’IA, à vérifier</Chip><Btn size="sm" onClick={() => act((d) => iaMdVerifie(d, 'produit', p.id, uid), 'Produit de maintenance vérifié.')} data-maint-produit-verifie={p.id}>✓ Vérifié</Btn></> : null}<Chip tone={fds.tone}>{fds.label}</Chip>{prodFdsRequise(p) ? VL.chip(p) : null}{ON_VAL(p.contactAlimentaire) === 'oui' ? <Chip tone="ok">apte au contact alimentaire</Chip> : ON_VAL(p.contactAlimentaire) === 'non' ? <Chip tone="bad">non apte au contact alimentaire</Chip> : <Chip>contact alimentaire : non renseigné</Chip>}{maintClasse(p) ? <Chip>{hygLib(PMAINT_CLASSES, maintClasse(p))}</Chip> : null}<NsfChip p={p} />{maintFamille(p) === 'consommable' ? <Chip tone="info">consommable de production</Chip> : null}<HygLieuxPastilles p={p} /><HygRevPastilles p={p} />{(p.revendications || []).map((q) => <QChip key={q} id={q} />)}</div>
      <NsfFicheBloc p={p} onModifier={onModifier} />
      <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,320px),1fr))' }}>
        <ProduitSecuriteCarte p={p} />
        <div className="card p-4"><h3 className="mb-2 font-semibold">Emploi</h3>
          <dl className="kv">{L('Usage', p.usage)}{L('Température d’emploi', p.temperature)}{L('Mode d’emploi', p.modeEmploi)}{L('Utilisation en cave de vinification', ON_VAL(p.caveVinif) ? onLib(p.caveVinif) : '')}{L('Matériel qui l’emploie', (p.equipementIds || []).map((x) => lbl(db, 'equipements', x)).filter(Boolean).join(', '))}{L('N° de certificat ou d’enregistrement', nsfAnnonce(p) ? '' : p.classeRef)}{L('Composition', p.composition)}{L('Forme', p.forme ? hygLib(HYG_FORMES, p.forme) : '')}{L('Couleur du produit', p.couleur)}{L('Conditionnement', p.conditionnement)}{L('Fournisseur', p.fournisseur)}{L('FDS', [isoOK(p.fdsDate) ? `révisée le ${fmtDate(p.fdsDate)}` : '', p.fdsVersion ? `version ${p.fdsVersion}` : ''].filter(Boolean).join(', '))}{L('Date de la fiche technique', isoOK(p.ftDate) ? fmtDate(p.ftDate) : '')}{(p.champs || []).map((c, i) => <React.Fragment key={i}><dt translate="no">{c.label}</dt><dd translate="no">{c.valeur}</dd></React.Fragment>)}{L('Page du produit', lienNorm(p.lien) ? <LienProduit url={p.lien} court /> : '')}{L('Notes', p.notes)}</dl><FdDocsProduitBloc domaine="maintenance" produitId={p.id} /></div>
      </div>
      <Sec title="Stock" className="mt-4">
        <p className="mb-2 text-sm">{p.suiviStock ? <><span>Stock actuel :</span> <b className="num" translate="no">{fmt(maintStock(db, p.id), 2)} {p.unite || 'u'}</b>{maintStockBas(db, p) ? <Chip tone="warn" className="ml-1">stock bas</Chip> : null}</> : <span>Suivi du stock désactivé pour ce produit.</span>}</p>
        {H.length || p.suiviStock ? <Tbl rows={H} empty="Aucun mouvement." cols={[{ h: 'Date', r: (m) => <span className="num">{fmtDate(m.date)}</span> }, { h: 'Mouvement', r: (m) => <span>{m.conso ? <span data-maint-conso={m.conso.id}>{m.notes}</span> : m.type === 'regul' ? `Régularisation : ${regulMotifLib(m.motif)}` : hygLib(PMAINT_MOUV_TYPES, m.type)}</span> },
          { h: 'Détail', r: (m) => <span className="text-xs" translate="no">{[m.numLot ? `lot ${m.numLot}` : '', m.compte != null ? `compté : ${fmt(m.compte, 2)}` : '', m.conso ? '' : m.notes].filter(Boolean).join(' — ')}</span> },
          { h: 'Quantité', cls: 'r', r: (m) => <span className={cx('num', m.signe < 0 && 'text-bad')}>{m.signe > 0 ? '+' : ''}{fmt(m.signe, 2)}</span> }, { h: 'Solde', cls: 'r', r: (m) => <b className="num">{fmt(m.solde, 2)}</b> },
          { h: '', r: (m) => (m.conso ? <Chip title="Décompté d’après la saisie : elle se corrige dans le tirage, la mise ou l’habillage.">flacons</Chip> : isLocked(db, m.date) ? <span className="flex gap-1"><FicheEntiteBtn kind="mouvMaint" ids={[m.id]} label="🖨" /><Chip>🔒 figée</Chip></span> : <span className="flex gap-1"><FicheEntiteBtn kind="mouvMaint" ids={[m.id]} label="🖨" />{maintMouvIntervention(db, m) ? <Chip title="Sortie de stock d’une intervention de maintenance : elle se corrige dans l’intervention." data-maint-mouv-intervention={m.id}>intervention</Chip> : <><Btn size="sm" onClick={() => onMouv({ id: m.id })}>Modifier</Btn><Btn size="sm" kind="danger" onClick={() => del(m)} aria-label="Supprimer le mouvement">✕</Btn></>}</span>) }]} /> : null}
      </Sec>
      {LT.length ? <Sec title={`Lots du fournisseur (${LT.length})`} className="mt-4"><ul className="divide-y divide-[var(--line)] text-sm" data-maint-lots-produit={LT.length}>{LT.slice(0, 30).map((x) => <li key={x.numLot} className="py-1.5" data-maint-lot-produit={x.numLot}>
        <div className="flex flex-wrap items-baseline gap-x-2"><b translate="no">{x.numLot}</b>{x.peremption ? <span className={cx('text-xs', x.peremption < auj ? 'text-bad' : 'text-ink2')}>{`à utiliser avant le ${fmtDate(x.peremption)}`}</span> : null}<span className="ml-auto flex flex-wrap gap-x-2 text-xs text-ink2">{x.recuLe ? <span>{`reçu le ${fmtDate(x.recuLe)}`}</span> : null}<span>{`${x.n} intervention(s)`}</span><Btn size="sm" kind="ghost" onClick={() => setLotT(x.numLot)} data-maint-lot-tracer={x.numLot}>🔎 Tracer</Btn></span></div>
        {x.materiels.length ? <div className="text-xs text-ink2" translate="no">{x.materiels.slice(0, 12).join(', ')}{x.materiels.length > 12 ? '…' : ''}</div> : null}</li>)}</ul></Sec> : null}
      {U.length ? <div className="mt-4" data-maint-produit-usages=""><div className="lbl mb-1">{`Utilisé dans ${U.length} intervention(s) de maintenance`}</div>
        <Tbl rows={U.slice(0, 60)} cols={[{ h: 'Date', r: (x) => <span className="num">{fmtDate(x.m.date)}</span> }, { h: 'Matériel', r: (x) => <b translate="no">{x.materiel || '—'}</b> }, { h: 'Intervention', r: (x) => <span className="text-xs">{hygLib(MAINT_TYPES, x.m.type)}</span> },
          { h: 'Quantité', cls: 'r', r: (x) => <span className="num" translate="no">{hasNum(x.l.qty) ? `${fmt(x.l.qty, 2)} ${x.l.unite || p.unite || ''}` : '—'}</span> }, { h: 'Lot', r: (x) => <span translate="no">{x.l.numLot || '—'}</span> }]} /></div> : null}
      <ConsoDuProduit id={p.id} />
      <Sec title="Documents" className="mt-4"><DocsPanel cible={{ type: 'produitMaintenance', id: p.id }} kind="produitMaintenance" deposer={setDepot} aide="Chaque fichier déposé est lu (type, date de révision, contact alimentaire) ; une version plus récente remplace la précédente, qui reste dans les versions archivées." /></Sec>
      {depot ? <FichesDepot fichiers={depot} cible={{ type: 'produitMaintenance', id: p.id }} onClose={() => setDepot(null)} /> : null}
      {lotT ? <ProduitLotSheet domaine="maintenance" produitId={p.id} numLot={lotT} onClose={() => setLotT('')} /> : null}
      {imp ? <HygFichesImpression ids={[p.id]} onClose={() => setImp(false)} maint /> : null}{VL.fenetre}
    </Sheet>
  );
}
function MaintProduitsView() {
  const { db, act, confirm, toast } = useApp(); const [ed, setEd] = useState(null); const [mv, setMv] = useState(null); const [fi, setFi] = useState(null); const [q, setQ] = useState(''); const [inactifs, setInactifs] = useState(false);
  const [nature, setNature] = useState(''); const [fam, setFam] = useState(''); const [nsfF, setNsfF] = useState(false); const [synth, setSynth] = useState(false); const NT = useMemo(() => nsfATraiter(db), [db]); // 0.163.0-alpha.1
  const [imp, setImp] = useState(null); const [busy, setBusy] = useState(''); const VL = useVeilleListe('produitMaintenance'); const [liste, setListe] = useState(false); const [lots, setLots] = useState(null); const refLots = useRef(null);
  const tous = produitsMaint(db); const actifs = tous.filter((p) => p.actif !== false); const etats = actifs.map((p) => maintFdsEtat(db, p).k);
  const P = tous.filter((p) => (inactifs || p.actif !== false) && (!nature || p.nature === nature) && (!fam || maintFamille(p) === fam) && (!nsfF || NT.some((x) => x.p.id === p.id)) && (!q || norm(`${p.nom} ${p.fournisseur} ${p.fabricant} ${p.reference} ${p.usage}`).includes(norm(q)))).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const EC = useCpEcran('maintenance', P); // 0.182.0-alpha.1 : couleurs à l'écran
  const nBas = tous.filter((p) => maintStockBas(db, p)).length; const nMq = etats.filter((k) => k === 'manquante').length; const nAnc = etats.filter((k) => k === 'ancienne').length; const nNon = actifs.filter((p) => ON_VAL(p.contactAlimentaire) === 'non').length; const nInc = actifs.filter((p) => !ON_VAL(p.contactAlimentaire)).length;
  const del = async (p) => { if (!(await confirm({ title: `Supprimer « ${p.nom} » ?`, body: 'Cette suppression est définitive (documents compris).', ok: 'Supprimer', danger: true }))) return; const r = act((d) => maintProduitDelete(d, p.id), 'Produit de maintenance supprimé.'); if (r && r.ok) (r.docs || []).forEach((k) => docDel(k).catch(() => { /* déjà absent */ })); };
  const on = (v) => (ON_VAL(v) ? <Chip tone={ON_VAL(v) === 'oui' ? 'ok' : 'bad'}>{onLib(v)}</Chip> : <span className="text-ink2">—</span>);
  const garder = useGarde(); // 0.161.0-alpha.1 : dépôt groupé (chaque document rattaché à son produit, ou produit créé)
  // FT et FDS déposées sur la liste : fiche pré-remplie, ou produit du même nom ouvert
  const deposer = async (fs) => {
    const L = Array.from(fs || []).slice(0, 6); if (!L.length) return; setBusy('Lecture des documents…');
    try {
      const lus = []; for (const file of L) lus.push(await lireFds(file, { onEtape: setBusy, domaine: 'maintenance' }));
      const r0 = hygReunir(db, lus, 'produitMaintenance'); const ex = r0.nom && tous.find((p) => norm(p.nom).trim() === norm(r0.nom).trim());
      if (ex) { toast(`« ${ex.nom} » existe déjà : ouvrez sa fiche puis « Relire la FT ou la FDS ».`); setFi(ex.id); } else {
        const docs = []; for (const d of lus) { const r = await fdsCompleterIa(d, { onEtape: setBusy, domaine: 'maintenance' }); if (r.iaErr) toast(`Assistant IA : ${r.iaErr}`, 'bad'); docs.push(r); }
        const res = hygReunir(db, docs, 'produitMaintenance'); const pieces = []; for (const d of docs) pieces.push(await pieceEnAttente(d.file, produitDocCat('produitMaintenance', d.genre)));
        setEd({ depart: { lu: { res, docs, fichier: docs.map((d) => d.fichier).join(' + '), ocr: docs.some((d) => d.ocr), ...lectureIaDe(docs) }, pieces } });
      }
    } catch (e) { toast(e && e.doc ? e.message : `Lecture impossible : ${e.message || e}`, 'bad'); }
    setBusy('');
  };
  const stock = (p) => { const n = maintProduitUsages(db, p.id).length; const ouvrir = (e) => { e.stopPropagation(); setFi(p.id); }; return p.suiviStock ? <button type="button" className="linkish num whitespace-nowrap" onClick={ouvrir} data-maint-stock={p.id}>{fmt(maintStock(db, p.id), 2)} {p.unite || 'u'}{maintStockBas(db, p) ? ' ⚠' : ''}</button> : n ? <button type="button" className="linkish text-xs whitespace-nowrap" onClick={ouvrir} data-maint-usages={p.id}>{`non suivi · ${n} utilisation(s)`}</button> : <span className="text-xs text-ink2">non suivi</span>; };
  return (
    <div data-produits-maintenance="">
      <Notice tone="info" title="Produits de maintenance et consommables">Graisses, huiles, joints, produits d’entretien du matériel ; colles, encres, rubans et films de production : fournisseur, usage, contact alimentaire, certificat NSF, FT et FDS. Le suivi du stock s’active produit par produit.</Notice>
      <div className="my-3 grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }} data-maint-kpis="">
        <Kpi label="Produits et consommables" value={fmt(actifs.length)} sub={tous.length > actifs.length ? `+ ${tous.length - actifs.length} inactif(s)` : 'en service'} />
        <Kpi label="FDS manquantes" value={fmt(nMq)} tone={nMq ? 'bad' : 'ok'} sub={nAnc ? `+ ${nAnc} à actualiser` : 'à demander au fournisseur'} />
        <Kpi label="Non aptes au contact alimentaire" value={fmt(nNon)} tone={nNon ? 'warn' : undefined} sub={nInc ? `${nInc} non renseigné(s)` : 'jamais sur une partie en contact avec le vin'} />
        <Kpi label="Certificats NSF à traiter" value={fmt(NT.length)} tone={NT.some((x) => x.e.tone === 'bad') ? 'bad' : NT.length ? 'warn' : 'ok'} sub={nsfF ? 'liste filtrée' : 'manquants ou à vérifier'} onClick={NT.length || nsfF ? () => setNsfF(!nsfF) : undefined} />
        <Kpi label="Stocks bas" value={fmt(nBas)} tone={nBas ? 'warn' : undefined} sub="stock minimal atteint" />
        <Kpi label="Nouvelles versions en ligne" value={fmt(VL.nouvelles)} tone={VL.nouvelles ? 'warn' : undefined} sub={VL.pret ? `veille avec ${VL.service}` : 'assistant IA à configurer'} />
      </div>
      <div className="mb-3"><ZoneDepot onFiles={deposer} busy={!!busy} multiple accept={FDS_ACCEPT} icon="📄" label="Créer un produit à partir de sa FT et de sa FDS" sub={busy || 'PDF, scan ou photo, un ou plusieurs documents du même produit : la fiche est pré-remplie, à vérifier'} inputLabel="Fiche technique et fiche de données de sécurité" /><LectureIaChoix lien /></div>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm"><span className="text-ink2">Plusieurs produits à la fois :</span><Btn size="sm" onClick={() => setListe(true)} data-maint-liste-ouvrir="">🤖 Importer une liste…</Btn><Btn size="sm" onClick={() => refLots.current && refLots.current.click()} data-maint-lots-ouvrir="">📚 Déposer les FT et FDS de plusieurs produits…</Btn>
        <input ref={refLots} type="file" multiple accept={FICHES_ACCEPT} hidden aria-label="Fiches techniques et FDS de plusieurs produits de maintenance" data-maint-lots-fichiers="" onChange={async (ev) => { const fs = [...(ev.target.files || [])]; ev.target.value = ''; if (!fs.length) return; const ok = await garder(fs.slice(0, 300), 'fiche'); if (ok.length) setLots(ok); }} /></div>
      <div className="mb-3 flex flex-wrap items-center gap-3"><MaintFamilleChoix tous value={fam} onChange={(v) => { setFam(v); setNature(''); }} compte={(v) => tous.filter((p) => (inactifs || p.actif !== false) && (!v || maintFamille(p) === v)).length} />{nsfF ? <span data-nsf-filtre=""><Btn size="sm" onClick={() => setNsfF(false)}>{`Certificats NSF à traiter (${NT.length}) ✕`}</Btn></span> : null}</div>
      <div className="mb-3 flex flex-wrap items-center gap-2"><TI value={q} onChange={setQ} placeholder="Rechercher un produit, un usage…" style={{ width: 240 }} aria-label="Rechercher un produit de maintenance" />
        <SI value={nature} onChange={setNature} placeholder="Toutes natures" className="combo-filtre" options={hygOpts(fam ? maintNaturesPour(fam, nature) : PMAINT_NATURES, nature)} aria-label="Nature" /><Check checked={inactifs} onChange={setInactifs} label="Inclure les inactifs" />{EC.choix}
        <span className="ml-auto flex flex-wrap gap-2"><FdsDateBtn types={FDS_DATE_TYPES.produitMaintenance} />{VL.bouton(P)}<Btn disabled={!P.length} onClick={() => setImp(P.map((p) => p.id))} data-maint-fiches-securite="">🖨 Fiches de sécurité</Btn><Btn onClick={() => setSynth(true)} data-nsf-synthese-ouvrir="">🖨 Certificats NSF</Btn><ListeProduitsBtn dom="maintenance" disabled={!tous.length} filtres={{ nature, famille: fam }} /><Btn onClick={() => setEd({ preset: { famille: 'consommable' } })} data-maint-conso-nouveau="">＋ Nouveau consommable</Btn><Btn kind="primary" onClick={() => setEd({})} data-maint-produit-nouveau="">＋ Nouveau produit</Btn></span></div>
      {VL.progres}{EC.legende}
      <Tbl rows={P} onRow={(p) => setFi(p.id)} empty={tous.length ? 'Aucun produit ne correspond.' : 'Aucun produit de maintenance : « + Nouveau produit » pour commencer le catalogue.'} cols={[
        { h: 'Produit', r: (p) => <span className={cx(p.actif === false && 'estompe')}>{EC.pastille(p)}<b translate="no">{p.nom}</b>{p.actif === false ? <Chip className="ml-1">inactif</Chip> : null}{p.aVerifier ? <Chip tone="warn" className="ml-1">à vérifier</Chip> : null}<HygRevPastilles p={p} className="ml-1" />{p.nature ? <span className="block text-xs text-ink2">{hygLib(PMAINT_NATURES, p.nature)}</span> : null}{p.reference ? <span className="block text-xs text-ink2" translate="no">{p.reference}</span> : null}</span> },
        { h: 'Fournisseur', r: (p) => <span translate="no">{p.fournisseur || '—'}</span> }, { h: 'Usage', r: (p) => <span className="text-xs" translate="no">{p.usage || '—'}</span> },
        { h: 'Contact alimentaire', r: (p) => <span className="inline-flex flex-wrap items-center gap-1"><MaintClasseChip p={p} /><NsfChip p={p} court /></span> }, { h: 'Cave de vinification', r: (p) => on(p.caveVinif) },
        { h: 'Dangers et protections', r: (p) => <HygSecurite p={p} size={24} /> },
        { h: 'FDS', r: (p) => { const e = maintFdsEtat(db, p); return <Chip tone={e.tone}>{e.label}</Chip>; } }, { h: 'En ligne', r: VL.chip },
        { h: 'Stock', cls: 'r', r: stock },
        { h: 'Docs', r: (p) => <DocsButton cible={{ type: 'produitMaintenance', id: p.id }} kind="produitMaintenance" title={p.nom} /> },
        { h: '', r: (p) => <span className="flex items-center gap-1 md:flex-nowrap flex-wrap">{p.suiviStock ? <Btn size="sm" onClick={(e) => { e.stopPropagation(); setMv({ produitId: p.id }); }} data-maint-mouv={p.id}>± Stock</Btn> : null}<LigneActions titre={p.nom} onModifier={() => setEd({ id: p.id })} onSupprimer={() => del(p)} /></span> }]} />
      {lots ? <FichesDepot fichiers={lots} domaine="maintenance" onClose={() => setLots(null)} /> : null}{liste ? <MaintProduitsImport onClose={() => setListe(false)} /> : null}{VL.fenetre}
      {fi ? <MaintProduitFiche id={fi} onClose={() => setFi(null)} onModifier={() => setEd({ id: fi })} onMouv={(o) => setMv(o)} /> : null}
      {ed ? <MaintProduitForm id={ed.id} depart={ed.depart} preset={ed.preset} onClose={() => setEd(null)} onSaved={(nv) => { if (ed.depart && nv) setFi(nv); }} /> : null}
      {mv ? <MaintMouvForm produitId={mv.produitId} id={mv.id} onClose={() => setMv(null)} /> : null}
      {synth ? <NsfSyntheseSheet onClose={() => setSynth(false)} /> : null}
      {imp ? <HygFichesImpression ids={imp} onClose={() => setImp(null)} maint /> : null}
    </div>
  );
}
