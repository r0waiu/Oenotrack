/* ============ FORMULAIRE D'OPÉRATION (tous types) ============ */
const OP_HELP = {
  apport: 'Raisin réceptionné au pressoir : cépage, poids, apporteur, cru (village) et revendication.',
  entree_mout: 'Livraison de moûts (citerne) : pour chaque compartiment, cépage, fraction, cru, revendication et volume, répartis sur une ou plusieurs cuves — un lot de moût par cuve.',
  pressurage: '1 lot parent par pressée + des lots fractions (cuvée, tailles, rebêche).',
  debourbage: 'Moût clarifié transféré vers une cuve ; les bourbes sont enregistrées comme perte.',
  soutirage: 'Transfert hors des lies ; les lies sont enregistrées comme perte.',
  transfert: 'Transfert simple entre contenants, avec pertes éventuelles.',
  intrant: 'Ajout d’intrants sur une cuve précise (levures, SO₂, pied de cuve…).',
  froid: 'Traitement par le froid ou la chaleur : cuve, température, durée et intrants éventuels.',
  filtration: 'Méthode libre ; auxiliaires avec numéro de lot fournisseur.',
  jaugeage: 'Corrige le volume réel d’une cuve (écart tracé).',
  assemblage: 'Plusieurs cuves → un nouveau lot ; revendication et classement = rang le plus bas ; couleur : blanc + rouge = rosé d’assemblage (cuvée destinée aux vins mousseux ; avertissement pour un vin tranquille).',
  etape: 'Fait évoluer le stade du vin (fin de FA, FML terminée, vin clarifié…), et si besoin sa couleur ou sa nature (vin de réserve).',
  reprise: 'Vin en contenant ou en flacons (sur lattes, sur pointes, dégorgés, mis en flacons ; tout format) : achat, retour d’un stockage extérieur ou stock de départ.',
  preparation: 'Levain, pied de cuve, liqueur de tirage ou d’expédition (par revendication).',
  tirage: 'Mise en flacons pour la prise de mousse : vin de base, liqueur, levain, adjuvants et matières sèches (depuis une cuve de mixtion ou par pompe doseuse).',
  degorgement: 'Sort les flacons du stock et crée un lot fini tracé.',
  casse: 'Flacons cassés sur lattes : ils sortent du stock et de la DRM (autres sorties).',
};
const G = ({ children, n = 2 }) => <div className={`grid${n}`}>{children}</div>;
// Stade et couleur du vin : lots créés par l'opération, ou stade du lot traité après l'opération
function VinFields({ type, f, upd, Rd }) {
  const { db } = useApp(); const v = vinChoix(type, f, db, Rd); const p = v.p;
  if (VIN_CREE.includes(type)) return (
    <Group label={type === 'entree_mout' ? 'Stade des moûts à la réception' : type === 'pressurage' ? 'Stade et couleur des moûts' : 'Stade et couleur du lot créé'}>
      <G>
        {type === 'reprise' && f.kind === 'bouteilles' ? <div className="help self-end" data-flacons-stade="">Le stade suit l’état des flacons de chaque ligne (sur lattes, sur pointes, dégorgés, mis en flacons).</div> : /* 0.105.0-alpha.1 */ null}
        {type === 'reprise' && f.kind === 'bouteilles' ? null :         <Field label="Stade" help={!f.stadeManuel && type === 'assemblage' && p.stade ? `Proposé : ${p.whyStade || 'd’après les lots assemblés'} (règles modifiables dans Paramètres › Revendications, stades & listes).` : undefined}><SI plain value={v.stade} onChange={(x) => upd({ stade: x, stadeManuel: true })} options={stadeOptions(db, v.stade)} aria-label="Stade du vin" /></Field>}
        {type === 'entree_mout' ? <div className="help self-end">La couleur se choisit pour chaque moût reçu (ci-dessus).</div>
          : <Field label="Couleur du vin" help={p.why ? `Proposée : ${p.why}.` : type === 'pressurage' ? 'Blanc, y compris pour les raisins noirs pressés directement (blanc de noirs) ; rosé pour une saignée ou une macération.' : undefined}><SI plain value={v.couleur} onChange={(x) => upd({ couleur: x, couleurManuel: true })} options={couleurOptions(db, v.couleur)} aria-label="Couleur du vin" /></Field>}
      </G>
    </Group>);
  const lot = v.lot; if (!lot) return null;
  return (
    <Field label="Stade du lot après l’opération" help={!f.stadeManuel && p.stade ? `Proposé : ${stadeLabel(db, p.stade)} (${p.why}). Choisissez « Inchangé » si ce n’est pas le cas.` : `Actuellement : ${stadeLabel(db, lot.stade)} · ${couleurLabel(db, lot.couleur)}.`}>
      <SI plain value={v.stade || ''} onChange={(x) => upd({ stade: x, stadeManuel: true })} aria-label="Stade du lot après l’opération"
        options={[{ value: '', label: `Inchangé (${stadeLabel(db, lot.stade)})` }, ...stadeOptions(db, v.stade).filter((o) => o.value !== lot.stade)]} />
    </Field>);
}
// 0.114.0-alpha.1 : seuls les équipements associés à l'opération (types et équipements choisis dans le catalogue) ; les autres repliés
function Eq({ db, value, onChange, catId, date }) {
  const V = value || []; const P = opEquipementsProposes(db, catId, V); const nAutresCoches = P.autres.filter((e) => V.includes(e.id)).length;
  // 0.160.0-alpha.1 : matériel non libéré (panne, contrôle de remise en service à faire) en fin de liste, avec une alerte s'il est choisi
  const NL = {}; [...P.associes, ...P.autres].forEach((e) => { const x = equipNonLibere(db, e.id, date); if (x) NL[e.id] = x; }); const rangs = (L) => [...L.filter((e) => !NL[e.id]), ...L.filter((e) => NL[e.id])];
  const box = (e) => <Check key={e.id} checked={V.includes(e.id)} label={NL[e.id] ? `${equipLibelle(e)} — ${NL[e.id].texte}` : equipLibelle(e)} onChange={(c) => onChange(c ? [...V, e.id] : V.filter((x) => x !== e.id))} />;
  return (<Group label="Équipements utilisés"><div data-eq-associes={P.associes.length} data-eq-filtre={P.filtre ? (P.tous ? 'aucun-associe' : 'oui') : 'non'}>
    <div className="flex flex-wrap gap-x-4 gap-y-1">{rangs(P.associes).map(box)}</div>
    {P.tous ? <p className="help mt-1" data-eq-aucun-associe="">Aucun équipement en service n’est associé à cette opération : tous sont proposés (Opérations & Assemblages › ⚙ Catalogue des opérations).</p> : null}
    {P.autres.length ? <details className="mt-2" data-eq-autres={P.autres.length} open={nAutresCoches > 0}><summary className="cursor-pointer text-sm text-ink2">{`Autres équipements (${P.autres.length})`}</summary><div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">{rangs(P.autres).map(box)}</div></details> : null}
    <EquipNonLibereNotice ids={V} date={date} />
  </div></Group>);
}
const LABELS_PREP = { levain: 'LEV', pied_fa: 'PDL', pied_mlf: 'PDC', liqueur_tirage: 'LT', liqueur_exp: 'LE', liqueur_chaptal: 'LCH' };
// 0.110.0-alpha.1 : la liqueur d'expédition (Dégorgement) et la liqueur de chaptalisation (Vinification) ont leur propre formulaire :
// jamais proposées dans les préparations des Tirages, et une préparation de ces types ne change pas de type
const PREP_TYPES_PROPRES = ['liqueur_exp', 'liqueur_chaptal'];
const prepTypesProposes = (ptype) => (PREP_TYPES_PROPRES.includes(ptype) ? [ptype] : Object.keys(PREP_TYPES).filter((k) => !PREP_TYPES_PROPRES.includes(k)));
const nextPrepCode = (db, ptype, date) => { const n = db.ops.filter((o) => o.type === 'preparation' && o.ptype === ptype).length + 1; return `${LABELS_PREP[ptype]}-${pad(yearOf(date) % 100)}-${pad(n)}`; };
const nextFini = (db, date) => `LF-${pad(yearOf(date) % 100)}-${pad((db.lotsFinis || []).length + 1, 3)}`;

function SourcesEditor({ db, Rd, sources, onChange, label = 'Cuves sources', filter }) {
  const upd = (i, patch) => onChange(sources.map((s, k) => (k === i ? { ...s, ...patch } : s)));
  const chosen = sources.map((s) => s.portionId);
  return (
    <div className="space-y-2" data-champ="sources">
      {/* 0.48.0-alpha.1 : en-têtes de colonnes au-dessus des lignes ; chaque champ a son libellé (lecteurs d'écran) */}
      {sources.length ? <LignesTete cols={[label, 'Volume (hL)', '']} gabarit="minmax(0,2fr) minmax(0,1fr) auto" /> : <span className="lbl">{label}</span>}
      {sources.map((s, i) => (
        <div key={i} className="grid items-end gap-2" style={{ gridTemplateColumns: 'minmax(0,2fr) minmax(0,1fr) auto' }} data-source={i + 1}>
          <div className="min-w-0"><SI value={s.portionId} onChange={(v) => upd(i, { portionId: v, volL: s.volL || (Rd.portions[v] ? String(r2(Rd.portions[v].vol)) : '') })} placeholder="Cuve · lot · volume…" options={portionOptions(db, Rd, (p) => p.id === s.portionId || (!chosen.includes(p.id) && (!filter || filter(p))))} aria-label={`Cuve source ${i + 1}`} /></div>
          <div className="min-w-0"><div className="flex gap-1"><VI value={s.volL} onChange={(v) => upd(i, { volL: v })} placeholder="0" aria-label={`Volume (hL), cuve ${i + 1}`} /><Btn size="sm" title="Prendre toute la cuve" onClick={() => Rd.portions[s.portionId] && upd(i, { volL: String(r2(Rd.portions[s.portionId].vol)) })}>Tout</Btn></div></div>
          <Btn kind="danger" size="sm" aria-label={`Retirer la cuve ${i + 1}`} onClick={() => onChange(sources.filter((_, k) => k !== i))}>✕</Btn>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-3"><Btn size="sm" onClick={() => onChange([...sources, { portionId: '', volL: '' }])}>＋ Ajouter une cuve</Btn><span className="text-sm text-ink2">Total repris : <b className="num">{fmtL(sum(sources, (s) => s.volL))}</b></span></div>
    </div>
  );
}

/* Toute opération peut être soit validée (réalisée : stocks mis à jour), soit planifiée « à réaliser » (aucun effet sur les stocks),
   puis validée plus tard avec les valeurs réelles. prevId = opération à réaliser ouverte depuis la liste (fromPrev : ancien nom). */
// onglet Pressoir actif (0.25.0-alpha.2) : la pesée de vendange et le pressurage s'ouvrent dans ses formulaires (voir opViaPressoir)
// 0.58.0-alpha.2 : échelle des crus d'un ensemble de raisins ou de sources, déclarée au niveau global (jamais dans le rendu d'un autre composant)
const OpEchNote = ({ info, what }) => (info ? <div className="flex flex-wrap items-center gap-2 text-sm"><span className="text-ink2">{ECH.nom} {what} :</span><EChip info={info} />{info.partiel ? <span className="text-xs text-ink2">(* part d’origine non renseignée : {pct(info.inconnu)})</span> : null}</div> : null);
// 0.88.0-alpha.1 (audit M-M5, M-M8) : format des bouteilles dégorgées ou cassées — proposé quand le lot sur lattes en a plusieurs
function DegFormatChamp({ Rd, f, upd }) {
  const F = degFormatsOptions(Rd, f.sourceLotId); if (F.length < 2) return null;
  return <CF k="format" label="Format des flacons" help="Le lot a été tiré en plusieurs formats : chaque format se dégorge (ou se déclare cassé) à part."><SI value={f.format || ''} onChange={(v) => upd({ format: v })} placeholder="Format…" data-deg-format="" options={F.map((x) => ({ value: x.format, label: `${x.label} · ${fmt(x.nb)} sur lattes` }))} /></CF>;
}
function OpForm(props) {
  const { db, R, niveau, secu, uid } = useApp(); const via = opViaPressoir(db, props);
  { const v0 = props.editId ? db.ops.find((o) => o.id === props.editId) : null; if (v0 ? estVenteRaisins(v0) : props.type === VENTE_RAISINS) return <VenteRaisinsForm editId={v0 ? v0.id : null} preset={props.preset} onClose={props.onClose} />; } // 0.200.0-alpha.1
  if (via === 'pesee') return <PeseeOpForm id={props.editId || null} onClose={props.onClose} />;
  if (via === 'marc') return <MarcForm id={props.editId || null} preset={props.preset} onClose={props.onClose} />;
  { const pv = props.prevId ? (db.previsions || []).find((x) => x.id === props.prevId) : null; if (pv && pv.statut === 'prevue' && ensuiteCiblePlus((pv.f || {}).planifiePour) && ensuiteCibleActive(db, ensuiteCiblePlus(pv.f.planifiePour))) return <EnsuitePrevue prevId={pv.id} onClose={props.onClose} />; } // 0.179.0-alpha.1
  const o0 = props.editId ? db.ops.find((o) => o.id === props.editId) : null; // suivi d'un levain (0.42.0-alpha.1) : formulaire propre
  if ((o0 && o0.type === 'alimentation') || props.type === 'alimentation') return <AlimentationForm prepId={(o0 && o0.prepId) || (props.preset || {}).prepId} editId={props.editId || null} preset={props.preset} onClose={props.onClose} />;
  // 0.53.0-alpha.1 : encuvage, écoulage et pressurage des marcs (rouges) : formulaires propres
  if (o0 && estEncuvage(o0)) return <EncuvageForm editId={o0.id} onClose={props.onClose} />;
  if (o0 && (estEcoulage(o0) || estPresseMarcs(o0))) return <RougeSortieForm sousType={o0.sousType} editId={o0.id} onClose={props.onClose} />;
  // 0.95.0-alpha.2 (audit OP21) : « Écoulage » et « Pressurage des marcs » choisis dans le catalogue → formulaire propre quand une vendange est encuvée
  { const rs = !o0 && !props.prevId && !props.fromPrev ? rougeSortieCatalogue(db, R, props.type, props.preset) : null; if (rs) return <RougeSortieForm sousType={rs.sousType} portionId={rs.portionId} onClose={props.onClose} />; }
  // 0.97.0-alpha.1 : « Dégustation » du catalogue → fiche du module Dégustation quand il est affiché et ouvert en saisie (sinon, et pour une
  // dégustation planifiée ou déjà enregistrée comme opération : relevé simple, comme avant)
  if (!o0 && !props.prevId && !props.fromPrev && !props.gid && !props.prevGid && !props.ligne && !((props.preset || {}).multi || []).length && props.type === 'degustation' && moduleActif(db, 'degustation') && structureVisible(db, uid, 'module:degustation') /* 0.200.0-alpha.1 */ && dgDroit(db, uid, 'animer')) { const pi = R.pinfo[(props.preset || {}).portionId] || null; return <DegOuvrir preset={pi ? { lotId: pi.lotId, portionId: (props.preset || {}).portionId, contenantId: pi.contenantId } : {}} onClose={props.onClose} />; }
  if ((o0 && estCuveClose(o0)) || (!o0 && Object.values(CUVE_CLOSE_OPS).includes(props.type))) return <CuveCloseForm etape={o0 ? cuveCloseEtape(o0) : Object.keys(CUVE_CLOSE_OPS).find((k) => CUVE_CLOSE_OPS[k] === props.type)} editId={o0 ? o0.id : null} preset={props.preset} onClose={props.onClose} />; // 0.54.0-alpha.2
  if ((o0 && estMutage(o0)) || (!o0 && (props.type === 'mutage' || (props.preset || {}).sousType === 'mutage'))) return <MutageForm editId={o0 ? o0.id : null} preset={props.preset} onClose={props.onClose} />; // 0.54.0-alpha.1
  if ((o0 && estRemise(o0)) || (!o0 && (props.type === 'remise_cercle' || (props.preset || {}).sousType === 'remise_cercle'))) return <RemiseCercleForm editId={o0 ? o0.id : null} preset={props.preset} onClose={props.onClose} />; // 0.103.0-alpha.1
  // 0.176.0-alpha.1 (lot T8) : repli d'un lot, réserve bloquée en Champagne — formulaires propres (52m)
  if ((o0 && (estRepli(o0) || estRepliCuve(o0))) || (!o0 && (props.type === REPLI_SOUS_TYPE || (props.preset || {}).sousType === REPLI_SOUS_TYPE))) return <RepliForm editId={o0 ? (lieOrigine(db, o0) || o0).id : null} preset={props.preset} prevId={o0 ? null : props.prevId} onClose={props.onClose} />;
  if ((o0 && estReserveOp(o0)) || (!o0 && (RESERVE_ACTIONS[props.type] || RESERVE_ACTIONS[(props.preset || {}).sousType]))) return <ReserveForm action={o0 ? o0.reserve.action : RESERVE_ACTIONS[props.type] || RESERVE_ACTIONS[(props.preset || {}).sousType]} editId={o0 ? o0.id : null} preset={props.preset} prevId={o0 ? null : props.prevId} onClose={props.onClose} />;
  return <OpFormSaisie {...props} />;
}
function OpFormSaisie({ type: t0, editId: editId0, preset: preset0, onClose, prevId: prevId0, fromPrev, gid, prevGid, ligne, onFait, reprise }) {
  const tel = useTel(); const { db, R, toast, confirm, defaultDate, openFiche, moi, uid, secu, openSchema, openGroupe, openOp, openEnsuite } = useApp();
  const act = useActFiche(); const erreur = useErreurFiche(); // 0.48.0-alpha.1 : erreurs affichées sous le champ de la fiche
  // 0.99.0-alpha.1 (lot 3 de l'audit des opérations) : la même opération dans plusieurs contenants. gid = correction d'une saisie groupée,
  // prevGid = validation d'un groupe planifié (la première opération tient le formulaire, les autres sont les « autres contenants ») ;
  // ligne = { g, titre, onValide, old, exclus } : détail d'un autre contenant (valeurs propres), rien n'est enregistré ici
  const gOps = useMemo(() => (gid && !ligne ? opsDuGroupe(db, gid) : []), [db, gid]); // eslint-disable-line react-hooks/exhaustive-deps
  const gPrevs = useMemo(() => (prevGid && !ligne ? prevsDuGroupe(db, prevGid).filter((p) => p.statut === 'prevue') : []), [db, prevGid]); // eslint-disable-line react-hooks/exhaustive-deps
  const editId = ligne ? null : gOps.length ? gOps[0].id : editId0; const preset = gPrevs.length ? gPrevs[0].f : preset0;
  const prevId = ligne ? null : gPrevs.length ? gPrevs[0].id : prevId0 || fromPrev || null; const plan0 = prevId ? (db.previsions || []).find((p) => p.id === prevId) : null;
  const old = ligne ? ligne.old || null : editId ? db.ops.find((o) => o.id === editId) : null;
  const exclus = useMemo(() => (ligne ? ligne.exclus || [] : gOps.map((o) => o.id)), [gOps, ligne]);
  // t0 peut être une variante du catalogue (collage, levurage…) : le formulaire et le moteur suivent son comportement (base)
  const t1 = old ? old.type : t0; const cat = opDef(db, old ? (old.sousType || old.type) : ((preset && preset.sousType) || t0)) || opDef(db, t1) || { id: t1, base: t1, label: OP_LABELS[t1] };
  const type = old ? old.type : cat.base; const sousType = old ? (old.sousType || '') : (cat.id !== cat.base ? cat.id : '');
  // formulaire personnalisé (Paramètres › Opérations › Formulaire) : champs réglés et champs personnalisés
  // 0.201.0-alpha.1 : au niveau « Essentiel », les champs peu utilisés d'un formulaire d'origine sont rangés dans « Plus de champs » (14e) ;
  // jamais dans le détail d'un autre contenant (ligne) ; cuve de mixtion : ses adjuvants restent à leur place
  const niveauF = ligne ? '' : structureNiveau(db, uid); const mixtionF = !!((preset && preset.mixtion) || (old && old.mixtion));
  const fcfg = formulaireDe(db, cat.id, { niveau: niveauF, type, sauf: mixtionF ? ['lignes'] : [] }); const plusF = useChampsPlus(); const persoOp = persoDOperation(fcfg.perso); const persoD = persoOp.filter((p) => p.position === 'debut'); const persoF = persoOp.filter((p) => p.position !== 'debut'); const persoL = type === 'entree_mout' ? persoDeLigne(fcfg.perso) : []; // 0.179.0-alpha.1 : champs de chaque moût à part
  const multiOK = !ligne && opMultiPossible(db, type, cat.id) && (!old || gOps.length > 0); // « ＋ Autre contenant » : nouvelle opération, opération à réaliser, saisie groupée corrigée
  const mouvOK = !ligne && mouvPossible(db, type) && (!old || gOps.length > 0) && !lieEst(old); // 0.102.0-alpha.1 : « Autres mouvements » d'un transfert, d'un soutirage, d'un débourbage
  const suivantOK = !ligne && !old && !prevId && type === 'degorgement'; // 0.104.0-alpha.1 : « Valider et lot suivant »
  const btOK = !ligne && btMultiPossible(db, type) && (type === 'casse' || cat.groupe === OP_GROUPE_BOUTEILLES) && (!old || (gOps.length > 0 && /^bt:/.test((old.groupe || {}).action || ''))); // 0.103.0-alpha.1 : « ＋ Autre lot » des étapes de cave et des sorties de bouteilles
  const [f, set, setF] = useDraft(() => {
    if (ligne) return { ...ligne.g }; if (reprise) return reprise.f; // 0.198.0-alpha.1 (audit E-M4) : saisie fermée puis reprise, telle quelle
    const s = opInit(type, old, db, defaultDate); s.sousType = sousType;
    if ((CUVE_AUTO_TYPES.includes(type) || LIE_ENVOI_TYPES.includes(type)) && s.reunion === undefined) s.reunion = old ? (old.reunion || null) : { defaut: 'reunir' }; // 0.70.0-alpha.1 : réunion au versement (choix de départ)
    if (!old && cat.motif && ['intrant', 'suivi', 'sortie'].includes(type)) s.motif = cat.motif;
    if (!old && type === 'filtration' && !(s.pertes || []).length && typeof opPerteDefaut === 'function') { const tp = opPerteDefaut(db, cat.id); if (tp) s.pertes = [{ typeId: tp, volL: '' }]; } // 0.113.0-alpha.1 : eau ou alcool retirés proposés d'office
    if (!old && type === 'etape' && cat.stadeAuto && cat.stadeAuto.actif && stadeDef(db, cat.stadeAuto.stade)) s.newStade = cat.stadeAuto.stade;
    if (!old && type === 'etape' && cat.nature) s.newType = cat.nature;
    if (type === 'degorgement' && sousType === TRANSVASAGE_SOUS_TYPE && !s.transvasage) s.transvasage = TRANSVASAGE_FORM_VIDE(); // 0.104.0-alpha.1
    if (!old && type === 'assemblage' && sousType === FILTR_BOURBES) { const C = liesCuves(db, getR(db, s.date)); Object.assign(s, filtrBourbesPreset(db, getR(db, s.date), C.length === 1 ? null : [])); s.pertes = [{ typeId: pickPerte(db, 'bourbes'), volL: '' }]; s.designation = 'Jus de bourbes filtrées'; } // 0.170.0-alpha.1
    if (!old && preset) Object.assign(s, preset);
    if (!old && type === 'reprise' && !receptionOrigineNorm(s.origine)) s.origine = (s.sousType || sousType) === 'entree_vin' ? 'achat' : 'depart'; // 0.95.0-alpha.2 : origine proposée
    // étape d'un schéma (0.31.0-alpha.1) : la portion prévue a pu changer depuis (débourbage, soutirage) → portion actuelle du lot
    if (!old && plan0 && plan0.schema && s.portionId !== undefined) { const Rp = getR(db, s.date || defaultDate); if (!Rp.portions[s.portionId]) { const pp = Object.values(Rp.portions).filter((x) => x.lotId === plan0.schema.lotId && x.vol > 0.5).sort((a, b) => b.vol - a.vol)[0]; if (pp) s.portionId = pp.id; } }
    if (!old && !prevId) Object.assign(s, choixUnique(db, getR(db, isoOK(s.date) ? s.date : undefined), type, cat.id, s)); // 0.200.0-alpha.1 : un seul lot, une seule cuve → déjà choisis
    if (!old && !prevId) formulaireDefauts(db, cat.id, type, s, preset || {}); // valeurs par défaut réglées pour ce formulaire
    // 0.51.0-alpha.1 : intrants et quantités préremplis d'après le plan de vinification du lot (colonne, ligne de l'opération), modifiables
    if (!old && !prevId && s.portionId && Array.isArray(s.lignes) && !s.lignes.some((x) => x && x.produitId) && !(preset && preset.lignes)) { const pre = planVinifPrefill(db, cat.id, s.portionId, s.date || defaultDate); if (pre && pre.lignes.length) s.lignes = pre.lignes; }
    if (!old && !(Array.isArray(s.operateurs) && s.operateurs.length) && moi) s.operateurs = [moi]; // opérateur de cet appareil, sauf opérateurs déjà prévus
    if (!old && preset && preset.code) s.codifAuto = null; // code imposé : la règle de codification ne le remplace pas (0.41.0-alpha.1)
    if (!old && !(preset && preset.code)) {
      if (type === 'entree_mout') s.code = nextCode(db, 'M', s.date); if (type === 'pressurage') s.code = nextCode(db, 'P', s.date); if (type === 'assemblage') s.code = nextCode(db, s.sousType === 'lot_cuve' ? 'LC' : s.sousType === FILTR_BOURBES ? 'JB' : 'AS', s.date); if (type === 'tirage') s.code = nextCode(db, 'T', s.date);
      if (type === 'degorgement') s.code = nextFini(db, s.date); if (type === 'preparation') s.code = nextPrepCode(db, s.ptype, s.date);
    }
    // 0.99.0-alpha.1 : autres contenants — ceux de la saisie groupée corrigée ou du groupe planifié (quantités et valeurs gardées telles quelles), sinon ceux du préréglage
    if (multiOK) {
      const R0 = gOps.length > 1 || gPrevs.length > 1 ? getR(gOps.length ? { ...db, ops: db.ops.filter((o) => !gOps.some((x) => x.id === o.id)) } : db, isoOK(s.date) ? s.date : undefined) : null;
      if (gOps.length > 1) s.multi = gOps.slice(1).map((o) => { const g2 = opInit(type, o, db, defaultDate); g2.sousType = o.sousType || ''; return opMultiSansCaches(db, type, formulaireDe(db, cat.id), opMultiDepuisForm(db, type, s, { cle: o.id, editId: o.id }, g2, R0, true), g2, R0); }); // 0.173.0-alpha.1 : date et heure différentes gardées comme valeurs propres
      else if (gPrevs.length > 1) s.multi = gPrevs.slice(1).map((p) => { const g2 = { ...opInit(type, null, db, s.date), ...(p.f || {}) }; return opMultiSansCaches(db, type, formulaireDe(db, cat.id), opMultiDepuisForm(db, type, s, { cle: p.id, prevId: p.id }, g2, R0, true), g2, R0); });
      else s.multi = (Array.isArray(s.multi) ? s.multi : []).filter((a) => a && typeof a === 'object').map((a) => ({ ...opMultiLigneVide(a.portionId), ...a, cle: a.cle || opMultiCle(), ov: a.ov || {}, qtes: a.qtes || {}, pertes: a.pertes || {} }));
    } else if (s.multi !== undefined && type !== 'reprise') delete s.multi;
    // 0.102.0-alpha.1 : autres mouvements — ceux de la saisie groupée corrigée ou du groupe planifié (rien n'est recalculé), sinon ceux du préréglage
    if (btOK) { if (gOps.length > 1) s.btLots = gOps.slice(1).map((o) => btDepuisOp(o, s)); else if (gPrevs.length > 1) s.btLots = gPrevs.slice(1).map((p) => btDepuisForm({ ...opInit(type, null, db, s.date), ...(p.f || {}) }, p.id, type, s)); }
    if (mouvOK) {
      if (gOps.length > 1) s.mouvs = gOps.slice(1).map((o) => mouvDepuisOp(o, s));
      else if (gPrevs.length > 1) s.mouvs = gPrevs.slice(1).map((p) => mouvDepuisForm({ ...opInit(type, null, db, s.date), ...(p.f || {}) }, p.id, s));
      else s.mouvs = (Array.isArray(s.mouvs) ? s.mouvs : []).filter((m) => m && typeof m === 'object').map((m) => ({ ...mouvLigneVide(m.lie), ...m, cle: m.cle || mouvCle(), pertes: m.pertes || {} }));
    } else if (s.mouvs !== undefined) delete s.mouvs;
    return s;
  });
  const Rd = useRd(db, f.date, exclus.length ? exclus : editId);
  const RdDe = useRdDates(db, f.date, Rd, exclus.length ? exclus : editId); // 0.173.0-alpha.1 : état à la date propre d'une ligne
  // 0.69.0-alpha.1 (audit des doses du plan) : avant, les doses du plan n'étaient reprises qu'à l'ouverture, quand la cuve était déjà
  // choisie ; une opération ouverte depuis le journal (cuve choisie ensuite) n'avait qu'un rappel. Désormais, quand la cuve, la date ou le
  // volume changent et que les intrants n'ont pas été touchés (vides, ou encore ceux proposés par le plan), les doses du plan les remplacent.
  const planAuto = useRef(null); const reprisLe = useRef(!!reprise);
  useEffect(() => {
    if (reprisLe.current) { reprisLe.current = false; planAuto.current = ''; return; } // saisie reprise : intrants gardés tels quels
    if (ligne || old || prevId || (preset && preset.lignes) || !Array.isArray(f.lignes) || !f.portionId) return;
    const vides = !f.lignes.some((x) => x && x.produitId); const intacts = planAuto.current !== null && canon(f.lignes) === planAuto.current;
    if (!vides && !intacts) { if (planAuto.current === null) planAuto.current = canon(f.lignes); return; } // saisie de l'utilisateur ou préremplissage de l'ouverture : gardés
    const pre = planVinifPrefill(db, cat.id, f.portionId, f.date || defaultDate); if (!pre || !pre.lignes.length) return;
    if (canon(pre.lignes) === canon(f.lignes)) { planAuto.current = canon(f.lignes); return; }
    planAuto.current = canon(pre.lignes); setF((x) => ({ ...x, lignes: pre.lignes }));
  }, [f.portionId, f.date, f.lignes, cat.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // 0.58.0-alpha.1 : n° de chaque moût reçu proposé par la règle « Lots de moûts reçus » (codification à deux niveaux) ; un n° retouché
  // reste celui de ce moût seulement (surcharge ponctuelle, trace « manuel »)
  const moutCle = type === 'entree_mout' ? JSON.stringify([f.date, f.apporteurId, (f.entrees || []).map((e) => [e.numLot, e.codifAuto, e.cepageId, e.fractionId, e.cruId, e.qualifId, e.couleur, e.millesime, e.apporteurId, (e.apporteurs || []).map((a) => a && a.id).join(), ((e.dests || [])[0] || {}).contenantId])]) : '';
  useEffect(() => {
    if (type !== 'entree_mout' || !codifActif(db, 'mout_recu', f.date)) return; const L = codifMoutsNumeroter(db, f, old);
    if (!L.some((x) => (f.entrees[x.i] || {}).numLot !== x.code)) return;
    setF((y) => ({ ...y, entrees: y.entrees.map((e, i) => { const x = L.find((z) => z.i === i); return x ? { ...e, numLot: x.code, codifAuto: x.code, codifG: x.g } : e; }) }));
  }, [moutCle]); // eslint-disable-line react-hooks/exhaustive-deps
  const [fracEd, setFracEd] = useState(false);
  const [ongletMout, setOngletMout] = useState(''); const [bulBusy, setBulBusy] = useState(''); const [bulGuides, setBulGuides] = useState([]); // entrée de moûts : onglet partenaire affiché, lecture d'un bulletin (0.34.0-alpha.1)
  const [tout, setTout] = useState(false); const [cfgEd, setCfgEd] = useState(false); // afficher les champs masqués ; éditeur du formulaire
  useMontreMasques(fcfg, type, setTout);
  const fcEt = useMemo(() => fcEtat(fcfg, type, f, fcContexte(db, Rd, f)), [fcfg, type, f, Rd, db]); // 0.116.0-alpha.1 : champs conditionnels
  const cfgv = { cfg: fcfg, type, tout, etat: fcEt, plus: plusF, rempli: (k) => formulaireChampRempli(db, type, k, f) };
  const nMasques = champsStd(type).filter((c) => champEffectif(fcfg, type, c.k).vis === 'masque').length;
  const planifOK = !old && moduleActif(db, 'previsions'); // 0.96.0-alpha.1 : case « Planifier … à cette date » d'un champ de date
  const nvLigne = () => ligneDefauts(db, cat.id, moutLine(db, ''));
  // documents joints dès la saisie (nouvelle opération) : rattachés à l'enregistrement validé ou planifié, effacés si le formulaire est abandonné
  const [pieces, setPieces] = useState((reprise && reprise.pieces) || []); const piecesRef = useRef(pieces); piecesRef.current = pieces; const engage = useRef(false);
  useEffect(() => () => { if (!engage.current) piecesRef.current.forEach((x) => { docDel(x.id).catch(() => { /* déjà absent */ }); }); }, []);
  const nDocs = () => (piecesRef.current.length ? ` ${piecesRef.current.length > 1 ? `${piecesRef.current.length} documents joints` : '1 document joint'}.` : '');
  const built = useMemo(() => buildSpec(type, f, db, Rd, old), [f, db, Rd]);
  // aperçu (copie de la base + rejeu complet) : 0.38.0-alpha.3, recalculé 250 ms après la dernière frappe, plus à chaque caractère ;
  // à la validation, il est recalculé tout de suite s'il est en retard (un dépassement de plafond n'est jamais manqué)
  const [builtPv, setBuiltPv] = useState(built);
  useEffect(() => { if (builtPv === built) return undefined; const t = setTimeout(() => setBuiltPv(built), 250); return () => clearTimeout(t); }, [built]);
  const pv = useMemo(() => (builtPv.spec && !ligne ? previewOp(db, builtPv.spec, editId) : null), [builtPv, db, editId]);
  const pvAJour = () => (ligne ? null : builtPv === built ? pv : built.spec ? previewOp(db, built.spec, editId) : null);
  // 0.99.0-alpha.1 : autres contenants — une spécification par contenant (mêmes règles que le premier), dépassements simulés sur toute la saisie
  // 0.102.0-alpha.1 : autres mouvements (transfert, soutirage, débourbage) — même chemin : une spécification par mouvement
  const mouvsM = mouvOK ? mouvRemplis(f).filter((m) => !(cat.id === 'ouillage' && ouillageLignePleine(db, RdDe(ligneDate(f, m)), f, m))) : []; const estMouv = mouvsM.length > 0; const btsM = btOK ? btRemplies(f) : []; const estBt = btsM.length > 0; const cleL = estMouv ? 'mouvs' : estBt ? 'btLots' : 'multi';
  const lignesM = multiOK ? opMultiLignes(f) : []; const estMulti = lignesM.length > 0 || estMouv || estBt;
  const builtM = useMemo(() => (estBt ? btsM.map((a) => { const RL = RdDe(ligneDate(f, a)); const g = opMultiConditions(db, type, fcfg, btLigneForm(type, f, a), null, RL).g; const oldA = a.editId ? db.ops.find((o) => o.id === a.editId) || null : null; return { a, g, old: oldA, b: buildSpec(type, g, db, RL, oldA) }; }) : estMouv ? mouvsM.map((a) => { const RL = RdDe(ligneDate(f, a)); const g = opMultiConditions(db, type, fcfg, mouvLigneForm(db, f, a, RL), null, RL).g; const oldA = a.editId ? db.ops.find((o) => o.id === a.editId) || null : null; return { a, g, old: oldA, b: buildSpec(type, g, db, RL, oldA) }; }) : lignesM.length ? lignesM.map((a) => { const RL = RdDe(ligneDate(f, multiDates(a))); const { g, etat } = opMultiConditions(db, type, fcfg, opMultiLigneForm(db, type, f, a, Rd, false, RL), a, RL); const oldA = a.editId ? db.ops.find((o) => o.id === a.editId) || null : null; return { a, g, etat, old: oldA, b: buildSpec(type, g, db, RL, oldA) }; }) : []), [f, db, Rd, RdDe]); // eslint-disable-line react-hooks/exhaustive-deps
  const actionM = (old && old.groupe && old.groupe.action) || (plan0 && plan0.groupe && plan0.groupe.action) || (btOK ? btMultiAction(type, cat.id) : mouvOK ? mouvAction(type, cat.id) : opMultiAction(db, type, cat.id));
  const titreM = (pid, RL) => { const p = (RL || Rd).portions[pid]; return p ? `${contName(db, p.contenantId)} · ${((RL || Rd).lots[p.lotId] || {}).code || ''}` : ''; };
  const titreBt = (id) => (Rd.lots[id] || {}).code || '';
  const titre0 = () => (estBt ? titreBt(f[btLotChamp(type)]) : estMouv ? mouvTitre(db, Rd, f.portionId, f.destId) : titreM(f.portionId)); const titreX = (x) => (estBt ? titreBt(x.a.lotId) : estMouv ? mouvTitre(db, RdDe(x.g.date), x.g.portionId, x.g.destId) : titreM(x.a.portionId, RdDe(x.g.date)));
  const groupeLignes = () => { const S = [{ spec: built.spec, editId: editId || null, prevId: prevId || null, titre: titre0(), champs: f.champs },
    ...builtM.map((x) => ({ spec: x.b.spec, editId: x.a.editId || null, prevId: x.a.prevId || null, titre: titreX(x), champs: x.g.champs }))];
    const specs = estMouv ? mouvReunionSpecs(S.map((x) => x.spec)) : envoiReunionSpecs(S.map((x) => x.spec)); // une seule réunion par cuve de destination
    return S.map((x, i) => ({ ...x, spec: { ...specs[i], groupe: { action: actionM } } })); };
  const controleL = () => (estBt ? btMultiControle(type, f) : estMouv ? mouvControle(db, Rd, f, RdDe) : opMultiControle(f));
  const cleSim = estMulti && !built.error && builtM.every((x) => !x.b.error) ? JSON.stringify([built.spec, builtM.map((x) => [x.b.spec, x.a.editId || ''])]) : '';
  const [cleSimD, setCleSimD] = useState('');
  useEffect(() => { if (cleSim === cleSimD) return undefined; const t = setTimeout(() => setCleSimD(cleSim), 300); return () => clearTimeout(t); }, [cleSim]); // eslint-disable-line react-hooks/exhaustive-deps
  const sim = useMemo(() => (cleSimD && cleSimD === cleSim ? opsGroupeSimuler(db, gid || prevGid || '', groupeLignes(), exclus) : null), [cleSimD, db]); // eslint-disable-line react-hooks/exhaustive-deps
  const actDep = useActDependants(); const [detail, setDetail] = useState(null);
  // 0.165.0-alpha.1 : autres lots de flacons du même bon — une réception par lot, réunies en une saisie
  const lotsPlusOK = !ligne && !old && type === 'reprise' && f.kind === 'bouteilles'; const lotsP = lotsPlusOK ? receptionLots(f) : []; const [detailLot, setDetailLot] = useState(null);
  const builtP = useMemo(() => lotsP.map((x) => { const g = receptionLotForm(f, x); return { x, g, b: buildSpec(type, g, db, Rd, null) }; }), [f, db, Rd]); // eslint-disable-line react-hooks/exhaustive-deps
  const fSeul = () => { const x = { ...f }; delete x.multi; delete x.repart; delete x.mouvs; delete x.btLots; return x; };
  const reunionM = useMemo(() => (estMouv && sim && sim.ok && sim.db ? mouvReunionCandidats(sim.db, sim.ids) : []), [sim]); // eslint-disable-line react-hooks/exhaustive-deps
  const liesM = useMemo(() => (sim && sim.ok && sim.db ? liesApercuGroupe(sim.db, sim.ids) : []), [sim]); // opérations liées de toute la saisie (aperçu)
  // dépassement d'un plafond (dose, dose cumulée, SO₂ total estimé) : avertir et exiger le motif, tracé avec l'opération (0.30.0-alpha.1)
  const [motifDep, setMotifDep] = useState(() => (reprise ? reprise.motifDep : old && old.depassement && old.depassement.motif) || ''); const deps = (pv && pv.ok && pv.depassements) || [];
  const fermer = useSaisieReprise(OpForm, { type: t0, preset: preset0, editId: editId0, prevId: prevId0, fromPrev, gid, prevGid, onFait }, { f, pieces, motifDep }, onClose, { reprise, actif: !ligne, garder: () => { engage.current = true; }, abandon: (e) => e.pieces.forEach((x) => { docDel(x.id).catch(() => { /* déjà absent */ }); }) }); // 0.198.0-alpha.1 (audit E-M4)
  const upd = (patch) => setF((x) => ({ ...x, ...patch }));
  // mesures de jaugeage (📏) gardées avec l'opération, une par champ de volume (0.17.0-alpha.1)
  const jauger = (champ) => (r) => setF((x) => ({ ...x, jauges: [...(x.jauges || []).filter((j) => j.champ !== champ), { champ, contenantId: r.contenantId, baremeId: r.baremeId, mesure: r.mesure, avant: r.avant, apres: r.apres, volL: Math.round(r.volL) }] }));
  const volDans = (cid) => sum(Object.values(Rd.portions).filter((x) => x.contenantId === cid), (x) => x.vol);
  const pOf = (id) => Rd.portions[id];
  const lotQ = (id) => { const p = pOf(id); return p ? (Rd.lots[p.lotId] || {}).qualif : null; };
  const isTransfer = ['debourbage', 'soutirage', 'transfert'].includes(type);
  // 0.102.0-alpha.1 : source choisie alors que d'autres destinations attendent leur volume (sélection de contenants à remplir) → chaque contenant est rempli dans l'ordre
  // 0.198.0-alpha.1 (audit E-C2) : le volume proposé d'office suit la source et la destination (jamais plus que la place libre ; ouillage : jamais tout le stock) ;
  // un volume tapé à la main n'est plus touché
  const estOuillage = cat.id === 'ouillage' || sousType === 'ouillage'; const volAuto = useRef(null);
  const volProposer = (y, x) => { if (!isTransfer) return y; const tape = hasNum(x.volL) && x.volL !== volAuto.current && !(volAuto.current === null && !old && x.portionId && Rd.portions[x.portionId] && num(x.volL) === r2(Rd.portions[x.portionId].vol)); if (tape) return y;
    const g = mouvementPropose(db, Rd, { portionId: y.portionId, destId: y.destId, pertesL: sum(y.pertes, (q) => q.volL), ouillage: estOuillage }); if (g.volL === '' && !y.portionId) return y; volAuto.current = g.volL; return { ...y, volL: g.volL }; };
  const destPick = (v) => setF((x) => volProposer({ ...x, destId: v }, x));
  const volAide = (() => { if (!isTransfer || !f.portionId || hasNum(f.volL)) return null; const g = mouvementPropose(db, Rd, { portionId: f.portionId, destId: f.destId, ouillage: estOuillage }); const nom = contName(db, f.destId);
    return g.raison === 'pleine' ? { raison: 'pleine', texte: `${nom} est plein d’après les volumes enregistrés : indiquez le volume réellement versé.` } : g.raison === 'sans_capacite' ? { raison: 'sans_capacite', texte: `${nom} n’a pas de capacité connue : indiquez le volume versé.` } : g.raison === 'attente' ? { raison: 'attente', texte: 'Choisissez le contenant à ouiller : le volume proposé sera sa place libre.' } : null; })();
  const portionPick = (pid) => { const p = pOf(pid); setF((x) => { const y = volProposer({ ...x, portionId: pid }, x);
    if (!mouvOK || !p || !(y.mouvs || []).some((m) => m.lie === 'source' && !hasNum(m.volL))) return y;
    if (!x.volL && y.destId) { const g = mouvRemplirTout(db, Rd, y); return { ...y, volL: g.volL || y.volL, mouvs: g.mouvs }; }
    let z = y; (y.mouvs || []).forEach((m, i) => { if (m.lie !== 'source' || hasNum(m.volL)) return; const r = mouvVolPropose(db, Rd, z, i); if (r.volL) z = { ...z, mouvs: z.mouvs.map((q, k) => (k === i ? { ...q, volL: r.volL } : q)) }; }); return z; }); };
  // « Planifier » : enregistrée même incomplète, sans effet sur les stocks, dans la liste « À réaliser »
  const planifier = () => {
    if (!isoOK(f.date)) { erreur('Choisissez la date prévue.', 'date'); return; }
    let resume = ''; try { resume = built.spec ? opSummary(db, Rd, built.spec) : ''; } catch (e) { resume = ''; }
    // 0.99.0-alpha.1 : plusieurs contenants → une opération à réaliser par contenant, réunies en un groupe planifié
    if (estMulti) {
      const c = controleL(); if (c) { erreur(c.msg, c.champ); return; }
      const res = (b) => { try { return b.spec ? opSummary(db, Rd, b.spec) : ''; } catch (e) { return ''; } };
      const items = [{ type, date: f.date, f: fSeul(), resume: resume || `${cat.label || OP_LABELS[type]} · ${titre0()}`, notes: f.notes || '', editId: prevId || null, groupe: { action: actionM } },
        ...builtM.map((x) => ({ type, date: isoOK(x.g.date) ? x.g.date : f.date, f: x.g, resume: res(x.b) || `${cat.label || OP_LABELS[type]} · ${titreX(x)}`, notes: x.g.notes || '', editId: x.a.prevId || null, groupe: { action: actionM } }))];
      let gidFait = null;
      const rg = act((d) => { const g1 = prevGid || groupeNouvelId(d); gidFait = g1; const r1 = previsionsGroupeEnregistrer(d, g1, items, gPrevs.length ? gPrevs.map((p) => p.id) : prevId ? [prevId] : []); if (r1 && r1.ok && !prevId) docsJoindreLignes(d, piecesRef.current, 'prev', r1.ids, builtM.map((x) => x.a.cle)); return r1; },
        `${items.length} opération(s) à réaliser planifiée(s) pour le ${fmtDate(f.date)} : imprimez la fiche du groupe pour l’équipe.`);
      if (rg && rg.ok) { engage.current = true; onClose(); if (onFait) onFait(); if (gidFait && openGroupe && !prevGid) openGroupe({ gid: gidFait, prev: true }); }
      return;
    }
    const r = act((d) => { const r1 = previsionSave(d, { type, date: f.date, f, resume: resume || `${cat.label || OP_LABELS[type]} (à compléter : ${built.error || ''})` }, prevId); if (r1 && r1.ok && !prevId) docsJoindre(d, piecesRef.current, { type: 'prev', id: r1.id }); return r1; },
      prevId ? 'Opération à réaliser mise à jour.' : `Opération planifiée pour le ${fmtDate(f.date)} : elle attend dans « À réaliser ».${nDocs()}`);
    if (r && r.ok) { engage.current = true; onClose(); }
  };
  // « Valider » : l'opération est réalisée, les stocks sont mis à jour
  const valider = async (suite) => { // suite === true : « Valider et lot suivant » (0.104.0-alpha.1) — le même formulaire se rouvre avec les réglages gardés
    if (built.error) { erreur(built.error, built.champ); return; }
    if (ligne) { ligne.onValide(f); onClose(); return; } // détail d'un autre contenant : valeurs rendues au formulaire, rien n'est enregistré
    // 0.99.0-alpha.1 : la même opération dans plusieurs contenants — une opération par contenant, tout ou rien, réunies en saisie groupée
    if (estMulti || gOps.length > 1) {
      const c = controleL(); if (c) { erreur(c.msg, c.champ); return; }
      const rangDe = (a) => (Array.isArray(f[cleL]) ? f[cleL].indexOf(a) : -1);
      const ko = builtM.find((x) => x.b.error); if (ko) { erreur(`${titreX(ko)} : ${ko.b.error}`, `${cleL}.${rangDe(ko.a)}`); return; }
      if (!old && champEffectif(fcfg, type, 'docs').obligatoire && !piecesRef.current.length && !(prevId && docsOf(db, 'prev', prevId).length)) { erreur(`Joignez au moins un document : « ${champEffectif(fcfg, type, 'docs').libelle || 'Documents joints'} » est obligatoire pour cette opération.`, 'docs'); return; }
      const champDe = (r) => (r.ligne > 0 ? `${cleL}.${rangDe((builtM[r.ligne - 1] || {}).a)}` : r.champLigne || r.champ || '');
      const simV = sim && cleSimD === cleSim ? sim : opsGroupeSimuler(db, gid || prevGid || '', groupeLignes(), exclus);
      if (!simV.ok && !simV.confirmer) { erreur(simV.msg, champDe(simV)); return; }
      if (simV.deps.length && !String(motifDep || '').trim()) { erreur('Dépassement d’un plafond : indiquez le motif (il est tracé avec les opérations concernées).', 'depassement'); return; }
      const out = groupeLignes().map((x, i) => { const dp = simV.parOp[i]; const o = x.editId ? db.ops.find((y) => y.id === x.editId) : null; return dp && dp.length ? { ...x, spec: { ...x.spec, depassement: depassementSpec(dp, motifDep, uid) } } : o && o.depassement ? { ...x, spec: { ...x.spec, depassement: null } } : x; });
      const planifsM = !old && planifOK ? out.map((x) => planifsDuFormulaire(db, fcfg.perso, x.champs).filter((y) => y.coche)) : [];
      const rm = await actDep((d, o2) => {
        const g1 = gid || prevGid || groupeNouvelId(d);
        const r1 = opsGroupeEnregistrer(d, g1, out, exclus, { par: uid, maintenant: new Date().toISOString(), ...(o2 && o2.forcer ? { forcer: true } : {}) }); if (!r1.ok) return { ...r1, champ: champDe(r1) };
        out.forEach((x, i) => { if (x.prevId) previsionStatut(d, x.prevId, 'realisee', r1.ids[i]); });
        docsJoindreLignes(d, piecesRef.current, 'op', r1.ids, builtM.map((x) => x.a.cle), !!old); // 0.181.0-alpha.1 : documents propres à un contenant
        for (let i = 0; i < out.length; i += 1) { if (!(planifsM[i] || []).length) continue; const rp = planifsEnregistrer(d, fcfg.perso, out[i].champs, d.ops.find((y) => y.id === r1.ids[i])); if (!rp.ok) return rp; }
        return r1;
      }, `${out.length} opération(s) enregistrée(s) en une saisie groupée.`, !!old);
      if (rm && rm.ok) { engage.current = true; onClose(); if (onFait) onFait();
        // 0.179.0-alpha.1 : « Ensuite ? » pour toutes les cuves de la saisie
        if (!old && !gid && openEnsuite && Array.isArray(rm.ids)) { const E = [f, ...builtM.map((x) => x.g)].map((g, i) => ({ opId: rm.ids[i], f: g, ctx: fcContexte(db, RdDe(g.date), g) })); const P = ensuitePropositionsDe(db, cat.id, E); if (P.length) openEnsuite({ opId: rm.ids[0], props: P, n: out.length }); } }
      return;
    }
    // revendication du levain ou de la liqueur plus basse que celle du vin tiré : accepté (alerte de déclassement), après confirmation (0.42.0-alpha.1)
    if (!old && (type === 'tirage' || (type === 'preparation' && f.ptype === 'levain') || (type === 'assemblage' && f.mixtion && (f.prepUses || []).length) /* 0.109.0-alpha.1 : mixtion */)) { const qs = uniq((f.sources || []).map((s) => lotQ(s.portionId)).filter(Boolean)); const q = type === 'tirage' || type === 'assemblage' ? (qs.length ? minQualif(qs) : 'conv') : (f.qualifId || 'conv');
      const al = tirageRevendicationAlertes(db, Rd, q, (f.prepUses || []).map((u) => u.prepId)); if (al.length && !(await confirm({ title: 'Revendication incompatible', body: al.join(' '), ok: 'Valider quand même', danger: true }))) return; }
    if (!old && champEffectif(fcfg, type, 'docs').obligatoire && !piecesRef.current.length && !(prevId && docsOf(db, 'prev', prevId).length)) { erreur(`Joignez au moins un document : « ${champEffectif(fcfg, type, 'docs').libelle || 'Documents joints'} » est obligatoire pour cette opération.`, 'docs'); return; }
    const pvV = pvAJour(); const depsV = (pvV && pvV.ok && pvV.depassements) || []; if (pvV !== pv) setBuiltPv(built);
    if (depsV.length && !String(motifDep || '').trim()) { erreur('Dépassement d’un plafond : indiquez le motif (il est tracé avec l’opération).', 'depassement'); return; }
    const spec00 = plan0 && plan0.groupe && !old ? { ...built.spec, groupe: plan0.groupe } : built.spec; // validée seule, une opération d'un groupe planifié y reste (0.29.0-alpha.1)
    const spec0 = plan0 && plan0.schema && !old ? { ...spec00, schema: plan0.schema } : spec00; // étape d'un schéma de vinification (0.31.0-alpha.1)
    const spec = depsV.length ? { ...spec0, depassement: depassementSpec(depsV, motifDep, uid) } : old && old.depassement ? { ...spec0, depassement: null } : spec0;
    // 0.58.0-alpha.2 (choix validé « dépendances = confirmation ») : modification qui casse des opérations enregistrées ensuite → confirmation qui les liste
    const depV = (old && pvV && pvV.ok && pvV.dependants) || []; if (depV.length && !(await depConfirmerModif(confirm, depV))) return;
    // 0.73.0-alpha.1 : entrée de vin / reprise de stock dans plusieurs contenants (une opération par contenant, en saisie groupée)
    const autresR = !old && type === 'reprise' && f.kind === 'vin' && Array.isArray(f.autres) && f.autres.length ? f.autres : null;
    if (autresR) {
      const rm = act((d) => { const r1 = repriseMultiSave(d, spec, autresR, !!f.lotParContenant, { motif: f.motifRegistre, par: uid, maintenant: new Date().toISOString() }); if (r1 && r1.ok && prevId) previsionStatut(d, prevId, 'realisee', r1.op.id); if (r1 && r1.ok) docsJoindre(d, piecesRef.current, { type: 'op', id: r1.op.id }); return r1; },
        f.lotParContenant ? `${autresR.length + 1} contenants remplis, un lot par contenant.` : `${autresR.length + 1} contenants remplis avec le même lot.`);
      if (rm && rm.ok) { engage.current = true; onClose();
        if (openEnsuite && Array.isArray(rm.ids)) { const ctx = fcContexte(db, Rd, f); const P = ensuitePropositionsDe(db, cat.id, rm.ids.map((id) => ({ opId: id, f, ctx }))); if (P.length) openEnsuite({ opId: rm.ids[0], props: P }); } } // 0.196.0-alpha.1
      return;
    }
    // 0.165.0-alpha.1 : flacons de plusieurs lots sur le même bon (une réception par lot, tout ou rien)
    if (lotsP.length) {
      const cl = receptionLotsControle(db, f); if (cl) { erreur(cl.msg, cl.champ); return; }
      const ko = builtP.findIndex((x) => x.b.error); if (ko >= 0) { erreur(`Lot ${ko + 2} : ${builtP[ko].b.error}`, `lotsPlus.${ko}.${builtP[ko].b.champ || 'code'}`); return; }
      const rl = act((d) => { const r1 = receptionLotsSave(d, [spec, ...builtP.map((x) => x.b.spec)], { motif: f.motifRegistre, par: uid, maintenant: new Date().toISOString() }); if (r1 && r1.ok && prevId) previsionStatut(d, prevId, 'realisee', r1.op.id); if (r1 && r1.ok) docsJoindre(d, piecesRef.current, { type: 'op', id: r1.op.id }); return r1; }, `${lotsP.length + 1} lots de flacons reçus en une saisie.`);
      if (rl && rl.ok) { engage.current = true; onClose();
        // 0.196.0-alpha.1 : « Ensuite ? » après une réception de plusieurs lots de flacons
        if (openEnsuite && Array.isArray(rl.ids)) { const E = [f, ...builtP.map((x) => x.g)].map((g, i) => ({ opId: rl.ids[i], f: g, ctx: fcContexte(db, Rd, g) })); const P = ensuitePropositionsDe(db, cat.id, E); if (P.length) openEnsuite({ opId: rl.ids[0], props: P }); } }
      return;
    }
    // 0.96.0-alpha.1 : date du formulaire qui propose une opération à réaliser (collage : soutirage prévu) — créée avec l'opération, si la case est cochée
    const planifs = !old && planifOK ? planifsDuFormulaire(db, fcfg.perso, f.champs).filter((x) => x.coche) : [];
    const r = act((d) => { const r1 = opSave(d, spec, editId, { motif: f.motifRegistre, par: uid, maintenant: new Date().toISOString(), ...(depV.length ? { forcer: true } : {}) }); if (r1 && r1.ok && prevId) previsionStatut(d, prevId, 'realisee', r1.op.id); if (r1 && r1.ok && !old) docsJoindre(d, piecesRef.current, { type: 'op', id: r1.op.id });
      if (r1 && r1.ok && planifs.length) { const rp = planifsEnregistrer(d, fcfg.perso, f.champs, r1.op); if (!rp.ok) return rp; }
      return r1; });
    if (r && r.ok) { engage.current = true; toast(`${pvV && (pvV.warnings.length || pvV.alerts.length) ? 'Opération validée — des avertissements sont à vérifier dans le journal.' : prevId ? 'Opération validée : retirée de la liste « À réaliser ».' : old ? 'Opération modifiée.' : 'Opération validée.'}${old ? '' : nDocs()}${planifs.length ? ` ${planifs.map((x) => `« ${opDef(db, x.catId).label} » planifié le ${fmtDate(x.date)}.`).join(' ')}` : ''}`); onClose();
      if (suite === true && suivantOK && openOp) openOp(cat.id, degSuivantPreset(f), null, { cle: Date.now() }); // 0.104.0-alpha.1 : lot suivant, mêmes réglages
      else if (!old && r.op && openEnsuite) { const P = ensuitePropositions(db, cat.id, f, fcContexte(db, Rd, f)); if (P.length) openEnsuite({ opId: r.op.id, props: P }); } // 0.117.0-alpha.1 : « Ensuite ? »
      if (!old && ['pressurage', 'entree_mout'].includes(type) && r.op && schemasReglage(db).proposer && lotsCreesPar(r.op).length && openSchema) openSchema({ opId: r.op.id, auto: true }); } // schéma de vinification proposé (0.31.0-alpha.1)
  };
  const sourcesQ = (srcs, preps) => { const qs = [...srcs.map((s) => lotQ(s.portionId)), ...(preps || []).map((u) => (Rd.preps[u.prepId] || {}).qualif)].filter(Boolean); return qs.length ? minQualif(qs) : 'conv'; };
  const mixed = (srcs, preps) => { const qs = uniq([...srcs.map((s) => lotQ(s.portionId)), ...(preps || []).map((u) => (Rd.preps[u.prepId] || {}).qualif)].filter(Boolean)); return qs.length > 1 ? qs : null; };

  /* ----- pressurage : apports pressés ----- */
  const peseeNo = (id) => { const a = db.ops.find((o) => o.id === id); return a && a.pesee && a.pesee.num ? `Pesée n° ${regNum(a)}${a.pesee.heure ? ` (${a.pesee.heure})` : ''} · ` : ''; }; // registre des pesées (onglet Pressoir)
  const apOpts = (cur) => Object.values(Rd.raisins).filter((r) => r.kg - r.used > 0.5 || r.id === cur).map((r) => ({ value: r.id, label: `${peseeNo(r.id)}${fmtDate(r.date)} · ${apportCepageTexte(db, r)} · ${r.cruId ? cruName(db, r.cruId) : 'cru ?'}${r.apporteurId ? ` · ${apporteurName(db, r.apporteurId)}` : ''} · ${qDef(r.qualifId).court} · reste ${fmt(r.kg - r.used)} kg` }));
  const setCharges = (charges) => { const qs = charges.map((c) => (Rd.raisins[c.apportId] || {}).qualifId).filter(Boolean); const first = Rd.raisins[(charges[0] || {}).apportId]; setF((x) => ({ ...x, charges, qualifId: qs.length ? minQualif(qs) : x.qualifId, designation: x.designation || (first ? `${apportCepageTexte(db, first)} ${yearOf(x.date)} – pressée` : '') })); };
  const totKg = sum(f.charges || [], (c) => c.kg); const totVol = type === 'pressurage' ? sum(Object.values(f.frac || {}), (x) => x.volL) : 0;

  const echOf = (items) => { const e = {}; items.forEach((x) => { const k = cruEchelle(db, x.cruId) || 'inconnu'; e[k] = (e[k] || 0) + num(x.w); }); const t = sum(Object.values(e)); if (t > 0) Object.keys(e).forEach((k) => { e[k] /= t; }); return t > 0 ? echelleInfo({ echelles: e }) : null; };
  const srcEch = (srcs) => { const parts = srcs.filter((s) => s.portionId && num(s.volL) > 0 && pOf(s.portionId)).map((s) => ({ comp: composition(db, Rd, pOf(s.portionId).lotId), w: num(s.volL) })); return parts.length ? echelleInfo(mixComp(parts)) : null; };
  const lignesProps = { db, Rd, catId: cat.id, onChange: (l) => upd({ lignes: l }), lignes: f.lignes };
  const body = () => {
    switch (type) {
      case 'apport': return (<>
        {old && old.pesee && old.pesee.num ? <Notice tone="info" title={`Registre des pesées : pesée n° ${regNum(old)}${old.pesee.valide ? ', validée' : ''}`}>Brut, tare, caisses, état sanitaire et ticket de pesée : onglet Pressoir › Pesées.</Notice> : null}
        <G><CF k="date" label="Date"><DI value={f.date} onChange={(v) => upd({ date: v })} /></CF><CF k="cepageId" label="Cépage"><CepagePeseeSelect f={f} upd={upd} options={opts(db, 'cepages')} parcelle={(db.parcelles || []).find((x) => x && x.id === f.parcelleId)} aria-label="Cépage" /></CF></G>
        {pressoirParams(db).registre || (old && old.pesee) ? <div style={{ maxWidth: 220 }}><Field label="Heure de la pesée (registre)"><input className="inp num" type="time" value={f.heurePesee || ''} onChange={(e) => upd({ heurePesee: e.target.value })} aria-label="Heure de la pesée" /></Field></div> : null}
        <G><CF k="kg" label="Poids reçu (kg)"><NI value={f.kg} unite={'kg'} onChange={(v) => upd({ kg: v })} placeholder="ex. 4000" /></CF><CF k="qualifId" label="Revendication du raisin"><SI value={f.qualifId} onChange={(v) => upd({ qualifId: v })} options={qualifOptions(db, f.qualifId)} /></CF></G>
        <CF k="parcelleId" label="Parcelle (facultatif)" help="Choisir la parcelle renseigne le cru, et le cépage et l’apporteur s’ils sont connus. Liste : Paramètres › Vignoble › Parcelles."><ParcelleSelect value={f.parcelleId} apporteurId={f.apporteurId} preset={{ cruId: f.cruId, cepageId: f.cepageId, apporteurId: f.apporteurId }} onChange={(v) => { const pc = (db.parcelles || []).find((x) => x.id === v); upd({ parcelleId: v, ...(pc ? { cruId: pc.cruId, ...peseeParcellePatch(pc), ...(pc.apporteurId ? { apporteurId: pc.apporteurId } : {}) } : {}) }); }} /></CF>
        <G><CF k="apporteurId" label="Apporteur" help="Viticulteur, coopérative ou négoce qui livre ; ses crus par défaut sont proposés. « + » pour en créer un."><ApporteurSelect value={f.apporteurId} role="apporteur" onChange={(v) => upd({ apporteurId: v, ...(v && !f.cruId && apporteurCruAuto(db, v) ? { cruId: apporteurCruAuto(db, v) } : {}) })} /></CF><CF k="cruId" label="Cru (village) de la parcelle" help="Liste modifiable (Paramètres › Vignoble). « + » pour ajouter un cru personnalisé."><CruSelect value={f.cruId} onChange={(v) => upd({ cruId: v, ...(f.parcelleId && ((db.parcelles || []).find((x) => x.id === f.parcelleId) || {}).cruId !== v ? { parcelleId: '' } : {}) })} /><CrusProposes ids={[f.apporteurId]} cruId={f.cruId} onPick={(c) => upd({ cruId: c })} /></CF></G>
        <G><CF k="ref" label="N° de ticket de pesée / DAE (facultatif)"><TI value={f.ref} onChange={(v) => upd({ ref: v })} /></CF><Group label={`${ECH.nom} déduite du cru`}><div className="pt-1.5">{f.cruId ? <EChip id={cruEchelle(db, f.cruId)} /> : <span className="text-sm text-ink2">Choisissez un cru pour déterminer l’échelle.</span>}</div></Group></G>
        {!f.apporteurId || !f.cruId ? <Notice tone="info">Renseignez l’apporteur et le cru : ils alimentent la composition par cru des lots et les recherches de traçabilité.</Notice> : null}
      </>);
      case 'entree_mout': {
        const plan = moutPlan(db, f); const totV = sum(f.entrees, (e) => sum(e.dests, (d) => d.volL));
        const setE = (i, patch) => upd({ entrees: f.entrees.map((e, k) => (k === i ? { ...e, ...patch } : e)) });
        const setD = (i, j, patch) => setE(i, { dests: f.entrees[i].dests.map((d, k) => (k === j ? { ...d, ...patch } : d)) });
        // 0.75.0-alpha.1 : remplir les cuves — destinations de tous les moûts à plat, dans l'ordre (index → [i, j])
        const remplirIdx = []; f.entrees.forEach((e, i) => (e.dests || []).forEach((d, j) => remplirIdx.push([i, j])));
        const remplirL = remplirIdx.map(([i, j]) => ({ cid: f.entrees[i].dests[j].contenantId, volL: f.entrees[i].dests[j].volL }));
        const remplirPose = (vols) => upd({ entrees: f.entrees.map((e, i) => ({ ...e, dests: (e.dests || []).map((d, j) => { const k = remplirIdx.findIndex(([a, b]) => a === i && b === j); return k >= 0 && vols[k] !== d.volL ? { ...d, volL: vols[k], hauteur: '' } : d; }) })) });
        const setCode = (cid, patch) => upd({ lotCodes: { ...(f.lotCodes || {}), [cid]: { ...((f.lotCodes || {})[cid] || {}), ...patch } } });
        const inTank = (cid) => sum(Object.values(Rd.portions).filter((p) => p.contenantId === cid), (p) => p.vol);
        const fracOpts = fracList(db).map((x) => ({ value: x.id, label: x.label })).concat([...new Set(f.entrees.map((e) => e.fractionId))].filter((x) => x && !fracDef(db, x)).map((x) => ({ value: x, label: `(${x})` })));
        const mod = moutModeleImpose(db); // analyses imposées : « Moût · Débourbage » (0.34.0-alpha.1)
        // onglets partenaires (0.34.0-alpha.1) : le premier garde ses valeurs dans f.apporteurId / f.ref (lus par l'import de traçabilité et les versions antérieures)
        const P = moutOnglets(f); const actif = P.some((p) => p.id === ongletMout) ? ongletMout : P[0].id; const kA = P.findIndex((p) => p.id === actif); const tabA = { ...P[kA], ...(kA === 0 ? { apporteurId: f.apporteurId || '', ref: f.ref || '' } : {}) };
        const ongletVal = (p, k) => (k === 0 ? { ...p, apporteurId: f.apporteurId || '', ref: f.ref || '' } : p);
        const lignesDe = (pid) => f.entrees.map((e, i) => ({ e, i })).filter((x) => moutOngletDe(P, x.e) === pid);
        const setTab = (pid, patch) => setF((x) => { const L = moutOnglets(x); const k = L.findIndex((p) => p.id === pid); const nv = L.map((p, j) => (j === k ? { ...p, ...patch } : p));
          return { ...x, partenaires: nv.map((p) => ({ id: p.id, apporteurId: p.apporteurId || '', ref: p.ref || '' })), ...(k === 0 ? { ...('apporteurId' in patch ? { apporteurId: patch.apporteurId } : {}), ...('ref' in patch ? { ref: patch.ref } : {}) } : {}) }; });
        // partenaire d'un onglet : donné aux moûts de l'onglet qui n'en ont pas (ou qui avaient l'ancien), avec son cru par défaut si la case est vide
        const setPartenaire = (pid, v) => { const avant = (ongletVal(P.find((p) => p.id === pid) || {}, P.findIndex((p) => p.id === pid)) || {}).apporteurId;
          setTab(pid, { apporteurId: v }); setF((x) => ({ ...x, entrees: x.entrees.map((e) => { if (moutOngletDe(moutOnglets(x), e) !== pid || !v) return e; const L = e.apporteurs || []; if (L.length && !(L.length === 1 && L[0].id === avant)) return e; return { ...e, apporteurs: [{ id: v, pct: '' }], ...(!e.cruId && apporteurCruAuto(db, v) ? { cruId: apporteurCruAuto(db, v) } : {}) }; }) })); };
        const ajouterOnglet = () => { const id = `pa${Date.now().toString(36)}${P.length + 1}`; setF((x) => ({ ...x, partenaires: [...moutOnglets(x).map((p) => ({ id: p.id, apporteurId: p.apporteurId || '', ref: p.ref || '' })), { id, apporteurId: '', ref: '' }], entrees: [...x.entrees.map((e) => (e.partId ? e : { ...e, partId: moutOnglets(x)[0].id })), { ...nvLigne(), partId: id }] })); setOngletMout(id); };
        const retirerOnglet = async (pid) => {
          const L = lignesDe(pid); const plein = L.some((x) => sum(x.e.dests, (d) => d.volL) > 0);
          if (plein && !(await confirm({ title: 'Retirer cet apporteur ?', body: `Ses ${L.length} moût(s) seront retirés de cette entrée.`, ok: 'Retirer', danger: true }))) return;
          const reste = P.filter((p) => p.id !== pid); const prem = ongletVal(reste[0], P.indexOf(reste[0]));
          setF((x) => { const ent = x.entrees.filter((e) => moutOngletDe(moutOnglets(x), e) !== pid); return { ...x, partenaires: reste.map((p, k) => (k === 0 ? { id: p.id, apporteurId: prem.apporteurId || '', ref: prem.ref || '' } : { id: p.id, apporteurId: p.apporteurId || '', ref: p.ref || '' })), apporteurId: prem.apporteurId || '', ref: prem.ref || '', entrees: ent.length ? ent : [{ ...nvLigne(), partId: reste[0].id }] }; });
          setPieces((L0) => L0.map((d) => (d.partId === pid ? { ...d, partId: '' } : d))); setOngletMout(reste[0].id);
        };
        const prefixeLot = (ref) => (String(ref || '').trim() ? String(ref).trim().toUpperCase().replace(/\s+/g, '') : `EM${String(f.date || todayISO()).slice(2).replace(/-/g, '')}`);
        const numeroter = () => { const cpt = {}; upd({ entrees: f.entrees.map((e) => { const pid = moutOngletDe(P, e); cpt[pid] = (cpt[pid] || 0) + 1; if (String(e.numLot || '').trim()) return e; const t = ongletVal(P.find((p) => p.id === pid), P.findIndex((p) => p.id === pid)); return { ...e, numLot: `${prefixeLot(t.ref || (P.length > 1 ? '' : f.ref))}${P.length > 1 && !String(t.ref || '').trim() ? `-P${P.findIndex((p) => p.id === pid) + 1}` : ''}-${cpt[pid]}` }; }) }); };
        // bulletin d'analyses (0.37.0-alpha.1) : déposé dans l'onglet d'un partenaire (ses moûts) ou pour toute l'entrée (tous les moûts) ;
        // chaque échantillon est rapproché d'un moût (n° de lot, compartiment, mêmes nombres) ; s'il reste un doute, affectation guidée
        const moutsPour = (pid) => (pid ? lignesDe(pid) : f.entrees.map((e, i) => ({ e, i }))).map((x) => { const t = moutOngletDe(P, x.e); const k = P.findIndex((p) => p.id === t); const ap = ongletVal(P[k], k).apporteurId;
          return { i: x.i, numLot: x.e.numLot, compartiment: x.e.compartiment, contIds: (x.e.dests || []).map((d) => d && d.contenantId).filter(Boolean) /* 0.178.0-alpha.1 */, partId: t, onglet: k + 1, partenaire: ap ? apporteurName(db, ap) : '', n: lignesDe(t).findIndex((y) => y.i === x.i) + 1 }; });
        const reporter = (aff) => setF((x) => ({ ...x, entrees: x.entrees.map((e, k) => { const L = (aff || []).filter((y) => y.i === k); if (!L.length) return e; const an = { ...(e.analyses || {}) }; L.forEach((a) => Object.keys(a.valeurs).forEach((pp) => { an[pp] = String(a.valeurs[pp]).replace('.', ','); })); const ec = L.map((a) => bulletinEchCite(db, a, (e.dests || []).map((d) => d && d.contenantId).filter(Boolean))).find(Boolean); return { ...e, analyses: an, ...(ec ? { echantillonId: ec.id } : {}) }; }) })); // 0.196.0-alpha.1 : échantillon codé retrouvé, gardé avec le moût
        const lireBulletin = async (files, pid) => {
          const M = moutsPour(pid); const plusieurs = !pid && P.length > 1;
          for (const file of files) {
            setBulBusy(`« ${file.name} » : lecture…`);
            try {
              const lu = await bulletinLireAnalyser(db, R, file, { candidats: [], onEtape: (t) => setBulBusy(`« ${file.name} » : ${t}`) }); const res = lu.res; const aff = bulletinPourMouts(res, M, { db, date: f.date, dateBulletin: res.date });
              const nE = bulletinEchantillonsValeurs(res).length; const parts = uniq(aff.map((a) => (M.find((m) => m.i === a.i) || {}).partId));
              const id = newDocId(); await docPut(id, file); const meta = { id, nom: gardeNomPropre(file.name), mime: file.type, taille: file.size, cat: 'analyse', date: todayISO(), garde: gardeResume(GARDE_VERDICTS.get(file)), partId: pid || (P.length === 1 || parts.length === 1 ? parts[0] || P[0].id : '') };
              if (old) act((d) => docMetaAdd(d, { ...meta, cible: { type: 'op', id: old.id } })); else setPieces((X) => [...X, meta]);
              if (nE && bulletinAffectationDouteuse(res, aff, plusieurs)) { setBulGuides((G) => [...G, { cle: id, nom: file.name, res, aff, mouts: M, ia: lu.ia }]); continue; }
              if (aff.length) reporter(aff);
              toast(aff.length ? `Bulletin « ${file.name} » : analyses reportées sur ${aff.length} moût(s).` : `Bulletin « ${file.name} » joint : aucune valeur reconnue, saisissez les analyses.`, aff.length ? 'ok' : 'warn');
            } catch (er) { toast(lectureEchec(file, er), 'bad'); }
          }
          setBulBusy('');
        };
        const nTab = (pid) => lignesDe(pid).length; const LA = lignesDe(actif);
        return (<>
          <TraceImport type="entree_mout" f={f} setF={setF} />
          {old ? null : <MoutIaLecture f={f} setF={setF} nvLigne={nvLigne} actif={actif} />}
          <G n={3}><CF k="date" label="Date de réception"><DI value={f.date} onChange={(v) => upd({ date: v })} /></CF><CF k="immat" label="Immatriculation de la citerne (facultatif)" help={(() => { const L = f.immat ? baremesCiterne(db, f.immat) : []; if (!L.length) return immatNorm(f.immat).length >= 6 ? <span data-citerne-inconnue="">📏 Importez son certificat de jaugeage (Cuverie & Lots › Barèmes de jaugeage) pour saisir le creux de chaque compartiment.</span> : ''; const val = L.map((b) => (b.meta || {}).validite).filter(Boolean).sort()[0]; return <span data-citerne-connue="">📏 Certificat de jaugeage : {L.length} compartiment{L.length > 1 ? 's' : ''}{val ? (val < todayISO() ? <b className="text-bad"> · expiré le {fmtDate(val)}</b> : ` · valable jusqu’au ${fmtDate(val)}`) : ''}</span>; })()}><TI value={f.immat} onChange={(v) => upd({ immat: v.toUpperCase() })} placeholder="ex. AB-123-CD" /></CF><CF k="millesime" label="Millésime (par défaut)" help="Modifiable pour chaque moût."><TI value={f.millesime} onChange={(v) => upd({ millesime: v })} placeholder={String(yearOf(f.date))} /></CF></G>
          <div className="flex flex-wrap items-end gap-3"><div className="help" data-analyse-imposee="">🔬 Analyses des lots reçus : <b>{mod.nom}{mod.etape ? ` · ${mod.etape}` : ''}</b> ({mod.paramIds.map((x) => paramDe(db, x).nom).join(', ')})</div>
            {cfVisible(cfgv, 'e.numLot') ? <Btn size="sm" onClick={numeroter} title="Donne un n° de lot à chaque compartiment qui n’en a pas (n° de bon ou date)">№ Numéroter les lots</Btn> : null}</div>
          <div data-bulletin-entree=""><ZoneDepot onFiles={(fs) => lireBulletin(fs, '')} accept={BULLETIN_ACCEPT} garde="bulletin" icon="🧪" busy={!!bulBusy} label="Glisser ici le bulletin d’analyses des moûts" sub={bulBusy || `PDF, scan, tableur ou CSV du laboratoire, même avec plusieurs échantillons : chaque échantillon est reporté sur son moût${P.length > 1 ? ' (tous les apporteurs)' : ''}`} inputLabel="Bulletin d’analyses de l’entrée de moûts" /><LectureIaChoix usage="bulletins" /></div>
          {bulGuides.length ? <BulletinMoutsGuide g={bulGuides[0]} reste={bulGuides.length - 1} onAnnuler={() => setBulGuides((G) => G.slice(1))} onValider={(aff) => { reporter(aff); toast(`Bulletin « ${bulGuides[0].nom} » : analyses reportées sur ${uniq(aff.map((a) => a.i)).length} moût(s).`); setBulGuides((G) => G.slice(1)); }} /> : null}
          <VendeurBioNotice L={f.entrees.flatMap((e) => { const A = (e.apporteurs || []).filter((x) => x && x.id); const k = P.findIndex((p) => p.id === moutOngletDe(P, e)); return (A.length ? A.map((x) => x.id) : [ongletVal(P[k] || P[0], Math.max(0, k)).apporteurId]).map((pid) => ({ pid, qualifId: e.qualifId })); })} date={f.date} />
          <Group label={`Apporteurs de la citerne (${P.length})`} help={<span>Un onglet par apporteur, avec son n° de bon / DAE, ses moûts et ses documents. Total reçu : <b className="num">{fmtL(totV)}</b>. <button type="button" className="linkish" onClick={() => setFracEd(true)}>Personnaliser les fractions</button></span>}>
            <div className="mb-2 flex flex-wrap items-center gap-1" role="tablist" aria-label="Apporteurs de la citerne" data-onglets-partenaires="">
              {P.map((p0, k) => { const p = ongletVal(p0, k); return <button key={p.id} type="button" role="tab" aria-selected={p.id === actif} className={cx('opr-tog', p.id === actif && 'on')} data-onglet-partenaire={k + 1} onClick={() => setOngletMout(p.id)}>
                <span translate={p.apporteurId ? 'no' : undefined}>{p.apporteurId ? apporteurName(db, p.apporteurId) : `Apporteur n° ${k + 1}`}</span>{p.ref ? <span className="text-ink2" translate="no"> · {p.ref}</span> : null} <span className="chip">{nTab(p.id)}</span></button>; })}
              <Btn size="sm" onClick={ajouterOnglet} data-ajouter-partenaire="">＋ Apporteur</Btn>
            </div>
            <div role="tabpanel" className="space-y-3 rounded-md border border-line p-3" data-onglet-actif={kA + 1}>
              <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,240px),1fr))' }}>
                <CF k="apporteurId" label="Apporteur" help="Viticulteur, coopérative ou négoce ; donné à chaque moût de l’onglet qui n’en a pas."><ApporteurSelect value={tabA.apporteurId} role="apporteur" onChange={(v) => setPartenaire(actif, v)} ariaLabel={`Apporteur ${kA + 1}`} /></CF>
                <CF k="ref" label="N° de bon / DAE (facultatif)"><TI value={tabA.ref} onChange={(v) => setTab(actif, { ref: v })} aria-label={`N° de bon / DAE de l’apporteur ${kA + 1}`} /></CF>
              </div>
              <details className="rounded-md border border-line px-2 py-1.5" open={(old ? docsOf(db, 'op', old.id) : pieces).some((d) => d.partId === actif) || undefined} data-docs-partenaire={kA + 1}>
                <summary className="cursor-pointer text-sm"><b>📎 Documents et bulletins d’analyses de cet apporteur</b> <span className="text-ink2">({(old ? docsOf(db, 'op', old.id) : pieces).filter((d) => d.partId === actif).length})</span></summary>
                <div className="mt-2 space-y-2">
                  <ZoneDepot onFiles={(fs) => lireBulletin(fs, actif)} accept={BULLETIN_ACCEPT} garde="bulletin" icon="🧪" busy={!!bulBusy} label="Importer un bulletin d’analyses" sub={bulBusy || 'Lu et reporté sur les moûts de cet apporteur (n° de lot, compartiment), puis joint à l’onglet'} inputLabel={`Bulletin d’analyses de l’apporteur ${kA + 1}`} />
                  {old ? <DocsPanel cible={{ type: 'op', id: old.id }} kind="op" locked={isLocked(db, old.date)} filtre={(d) => d.partId === actif} extra={{ partId: actif }} inputLabel={`Documents de l’apporteur ${kA + 1}`} catDefaut="bon" key={actif} /> : <DocsAttente items={pieces} onChange={setPieces} filtre={(d) => d.partId === actif} extra={{ partId: actif }} inputLabel={`Documents de l’apporteur ${kA + 1}`} catDefaut="bon" key={actif} />}
                </div>
              </details>
              <div className="space-y-3">{LA.map(({ e, i }, k) => (<FormCfgCtx.Provider key={i} value={{ ...cfgv, etat: fcEtatLigne(fcfg, f, e) }}>{/* 0.179.0-alpha.1 : conditions évaluées pour chaque moût */}
              <div className="rounded-md border border-line p-3" style={{ background: 'var(--surface2)' }} data-mout={i + 1}>
                <div className="mb-2 flex flex-wrap items-center gap-2"><span className="chip chip-info">Moût {k + 1}{e.numLot ? ` · lot ${e.numLot}` : ''}{e.compartiment ? ` · ${e.compartiment}` : ''}</span><span className="num text-sm">{fmtL(sum(e.dests, (d) => d.volL))}</span>
                  <span className="ml-auto flex gap-1"><Btn size="sm" onClick={() => upd({ entrees: [...f.entrees.slice(0, i + 1), { ...e, compartiment: '', numLot: '', champsAv: undefined, dests: e.dests.map((d) => ({ ...d, volL: '', hauteur: '' })) }, ...f.entrees.slice(i + 1)] })} title="Copier cépage, fraction, cru, revendication et cuves">Dupliquer</Btn><Btn size="sm" kind="danger" aria-label={`Retirer le moût ${i + 1}`} onClick={() => upd({ entrees: f.entrees.length > 1 && LA.length > 1 ? f.entrees.filter((_, x) => x !== i) : f.entrees.map((y, x) => (x === i ? { ...nvLigne(), partId: actif } : y)) })}>✕</Btn></span></div>
                <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
                  <CF k="e.numLot" label={codifActif(db, 'mout_recu', f.date) ? 'N° de lot du moût (règle)' : 'N° de lot'} help={e.codifAuto && String(e.numLot || '').trim() && e.numLot !== e.codifAuto ? `✎ modifié à la main pour ce moût (proposé : ${e.codifAuto})` : undefined}><TI value={e.numLot || ''} onChange={(v) => setE(i, { numLot: v })} placeholder="ex. EM-261005-1" aria-label={`N° de lot du moût ${i + 1}`} data-mout-numlot={i} /></CF>
                  <CF k="e.compartiment" label="Compartiment"><TI value={e.compartiment} onChange={(v) => setE(i, { compartiment: v })} placeholder="ex. C1 (facultatif)" aria-label={`Compartiment du moût ${i + 1}`} /></CF>
                  <CF k="e.cepageId" label="Cépage"><SI value={e.cepageId} onChange={(v) => setE(i, { cepageId: v })} options={opts(db, 'cepages')} aria-label={`Cépage du moût ${i + 1}`} /></CF>
                  <CF k="e.fractionId" label="Fraction"><SI value={e.fractionId} onChange={(v) => setE(i, { fractionId: v })} placeholder="Fraction…" options={fracOpts} aria-label={`Fraction du moût ${i + 1}`} /></CF>
                  <CF k="e.qualifId" label="Revendication"><SI value={e.qualifId} onChange={(v) => setE(i, { qualifId: v })} options={qualifOptions(db, e.qualifId)} aria-label={`Revendication du moût ${i + 1}`} /></CF>
                  <CF k="e.millesime" label="Millésime"><TI value={e.millesime} onChange={(v) => setE(i, { millesime: v })} placeholder={f.millesime || String(yearOf(f.date))} inputMode="numeric" aria-label={`Millésime du moût ${i + 1}`} /></CF>
                  <CF k="e.couleur" label="Couleur"><SI plain value={e.couleur || moutLigneCouleur(db, e)} onChange={(v) => setE(i, { couleur: v })} options={couleurOptions(db, e.couleur)} aria-label={`Couleur du moût ${i + 1}`} /></CF>
                  {(db.parcelles || []).length ? <CF k="e.parcelleId" label="Parcelle (facultatif)"><ParcelleSelect allowAdd={false} value={e.parcelleId} onChange={(v) => { const pc = (db.parcelles || []).find((x) => x.id === v); setE(i, { parcelleId: v, ...(pc ? { cruId: pc.cruId, ...(pc.cepageId ? { cepageId: pc.cepageId } : {}) } : {}) }); }} /></CF> : null}
                </div>
                {f.immat && baremesCiterne(db, f.immat).length ? <CF k="e.creux" label="Creux mesuré" bare><CreuxCiterne n={i + 1} immat={f.immat} compartiment={e.compartiment} creux={e.creux} onChange={(x) => setE(i, x)}
                  onVolume={(v, b) => { const autres = sum(e.dests.slice(1), (d) => num(d.volL)); const dests = e.dests.map((d, k) => (k === 0 ? { ...d, volL: String(Math.round(Math.max(0, v - autres))) } : d)); setE(i, { dests, baremeId: b.id, ...(String(e.compartiment || '').trim() ? {} : { compartiment: String(b.compartiment) }) }); }} /></CF> : null}
                <div className="mt-2 grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,260px),1fr))' }}>
                  <CF k="e.apporteurs" group label={(e.apporteurs || []).length > 1 ? 'Apporteurs (parts en %)' : 'Apporteur'}><PartenairesLigne n={i + 1} value={e.apporteurs} onChange={(v) => setE(i, { apporteurs: v })} onAjout={(id) => { if (!e.cruId && apporteurCruAuto(db, id)) setE(i, { apporteurs: [...(e.apporteurs || []), { id, pct: '' }], cruId: apporteurCruAuto(db, id) }); }} /></CF>
                  <CF k="e.cruId" group label="Cru (village)"><CruSelect value={e.cruId} onChange={(v) => setE(i, { cruId: v })} /><CrusProposes ids={(e.apporteurs || []).map((a) => a.id)} cruId={e.cruId} onPick={(c) => setE(i, { cruId: c })} /></CF>
                </div>
                <CF k="e.analyses" label="Analyses du lot" bare><div className="mt-2 rounded-md border border-line px-2 py-1.5" data-analyses-mout={i + 1}>
                  <div className="text-sm"><b>🔬 Analyses du lot{e.numLot ? ` ${e.numLot}` : ''}</b> <span className="text-ink2">{mod.nom}{mod.etape ? ` · ${mod.etape}` : ''}</span></div>
                  <div className="mt-2"><AnalysesLigne n={i + 1} paramIds={mod.paramIds} value={e.analyses} onChange={(v) => setE(i, { analyses: v })} /></div>
                </div></CF>
                {persoL.length ? <div className="mt-2" role="group" aria-label={`Champs ajoutés du moût ${i + 1}`} data-mout-champs={i + 1}><ChampsPerso defs={persoL} tous={persoL} f={{ champs: e.champs || {}, volL: formuleVarsLigne(e).litres }} upd={(x) => setE(i, { champs: x.champs })} type="" /></div> : null}{/* 0.179.0-alpha.1 */}
                <div className="mt-2"><span className="lbl">{e.dests.length > 1 ? 'Répartition sur plusieurs cuves' : 'Cuve de destination et volume'}</span>
                  <div className="space-y-2">{e.dests.map((d, j) => (
                    <div key={j} className="space-y-1">
                      <div className="grid items-center gap-2" style={{ gridTemplateColumns: remplirL.length > 1 ? 'minmax(0,1.6fr) minmax(90px,.8fr) auto auto' : 'minmax(0,1.6fr) minmax(90px,.8fr) auto' }}>
                        <SI value={d.contenantId} onChange={(v) => setD(i, j, { contenantId: v, hauteur: '' })} placeholder="Cuve…" options={contOptions(db, false, Rd)} aria-label={`Cuve de destination ${j + 1} du moût ${i + 1}`} />
                        <VI value={d.volL} onChange={(v) => setD(i, j, { volL: v })} placeholder="hL" aria-label={`Volume vers la cuve ${j + 1} du moût ${i + 1}`} />
                        {remplirL.length > 1 ? (() => { const k = remplirIdx.findIndex(([a, b]) => a === i && b === j); return <RemplirPlein db={db} Rd={Rd} lignes={remplirL} i={k} onRemplir={(v) => setD(i, j, { volL: v, hauteur: '' })} />; })() : null}
                        <Btn size="sm" kind="danger" disabled={e.dests.length < 2} aria-label="Retirer cette cuve" onClick={() => setE(i, { dests: e.dests.filter((_, x) => x !== j) })}>✕</Btn>
                      </div>
                      {cfVisible({ ...cfgv, etat: fcEtatLigne(fcfg, f, e) }, 'd.hauteur') ? <HauteurCuve contId={d.contenantId} hauteur={d.hauteur} volL={d.volL} volAvant={moutVolAvant(Rd, f, i, j)} n={i + 1} j={j + 1} onChange={(h, v) => setD(i, j, { hauteur: h, ...(v != null ? { volL: String(Math.round(v)) } : {}) })} /> : null}
                    </div>))}
                    <ContCreerLien onCree={(cid) => setD(i, 0, { contenantId: cid, hauteur: '' })} />{/* 0.198.0-alpha.1 (audit E-m7) */}
                    <Btn size="sm" onClick={() => setE(i, { dests: [...e.dests, { contenantId: '', volL: '' }] })}>＋ Répartir sur une autre cuve</Btn>
                  </div></div>
              </div></FormCfgCtx.Provider>))}
              <div className="flex flex-wrap items-center gap-3"><Btn onClick={() => upd({ entrees: [...f.entrees, { ...nvLigne(), partId: actif }] })}>＋ Ajouter un moût (compartiment)</Btn>
                <RemplirTout db={db} Rd={Rd} lignes={remplirL} onRemplir={remplirPose} /></div>
              {P.length > 1 ? <div><Btn size="sm" kind="danger" onClick={() => retirerOnglet(actif)} data-retirer-partenaire="">Retirer cet apporteur</Btn></div> : null}
              </div>
            </div>
          </Group>
          {fracEd ? <FractionsDialog onClose={() => setFracEd(false)} /> : null}
          <Group label={`Lots créés : un lot de moût par cuve (${plan.length})`} help="Le code est proposé à partir du préfixe et de la fraction ; vous pouvez le modifier, ainsi que la désignation.">
            {plan.length ? <div className="space-y-2">{plan.map((t) => { const ct = db.contenants.find((c) => c.id === t.contenantId) || {}; const here = inTank(t.contenantId); const ov = (f.lotCodes || {})[t.contenantId] || {}; return (
              <div key={t.contenantId} className="rounded-md border border-line p-2">
                <div className="flex flex-wrap items-center gap-2 text-sm"><b>{ct.nom || '?'}</b><span className="num">{fmtL(t.vol)}</span>
                  {here > 0.5 ? <Chip tone="warn">contient déjà {fmtL(here)}</Chip> : null}<NiveauAttendu contId={t.contenantId} volL={here + t.vol} />{ct.volMax && here + t.vol > ct.volMax + 0.5 ? <Chip tone="bad">capacité dépassée ({fmtL(ct.volMax)})</Chip> : null}
                  <QChip id={t.qualif} />{t.qualifs.length > 1 ? <Chip tone="warn">revendications mélangées → {qLabel(t.qualif)}</Chip> : null}<EChip info={echOf(t.parts.map((p) => ({ cruId: p.e.cruId, w: p.vol })))} /></div>
                <div className="mt-1 text-xs text-ink2">{t.parts.map((p) => `${p.e.numLot ? `${p.e.numLot} · ` : ''}${p.e.compartiment || `Moût ${p.i + 1}`} : ${lbl(db, 'cepages', p.e.cepageId)} ${fracLabel(db, p.e.fractionId).toLowerCase()}${p.e.cruId ? ` ${cruName(db, p.e.cruId)}` : ''} ${p.e.millesime || f.millesime || yearOf(f.date)} (${fmtL(p.vol)})`).join(' + ')}</div>
                <div className="mt-1"><MoyennesEnrichissement compact parts={t.parts.map((p) => ({ vol: p.vol, analyses: p.e.analyses }))} volL={t.vol} /></div>
                <div className="mt-2 grid gap-2" style={{ gridTemplateColumns: 'minmax(110px,1fr) minmax(0,2fr)' }}>
                  <TI value={ov.code || ''} onChange={(v) => setCode(t.contenantId, { code: v })} placeholder={t.auto || 'Code du lot'} aria-label={`Code du lot en ${ct.nom}`} />
                  <TI value={ov.designation || ''} onChange={(v) => setCode(t.contenantId, { designation: v })} placeholder={t.designationAuto} aria-label={`Désignation du lot en ${ct.nom}`} />
                  <CodeAutreEtapeCourt db={db} etape="mout" code={ov.code || t.auto} exclure={codeLotsDeOp(db, old)} />
                </div>
              </div>); })}</div> : <div className="help">Choisissez au moins une cuve de destination.</div>}
            {codifActif(db, 'mout', f.date) ? <div className="mt-2"><CodifCode db={db} Rd={Rd} type={type} f={f} upd={upd} old={old} sansCode /></div> : <div className="mt-2" style={{ maxWidth: 260 }}><CF k="code" label="Préfixe des codes de lots"><TI value={f.code} onChange={(v) => upd({ code: v })} placeholder="ex. M26-02" /></CF></div>}
          </Group>
        </>);
      }
      case 'pressurage': return (<>
        {old && old.marc && old.marc.num ? <Notice tone="info" title={`Carnet de pressoir : marc n° ${regNum(old)}${old.marc.valide ? ', validé' : old.marc.enCours ? ', en cours' : ''}`}>TAV en puissance, bourbes, contrôles et validation : onglet Pressoir › Pressurages.</Notice> : pressoirParams(db).registre ? <Notice tone="info">Ce pressurage entre au carnet de pressoir : complétez-le et validez-le dans l’onglet Pressoir (TAV en puissance, bourbes, contrôles).</Notice> : null}
        <G n={3}><CF k="date" label="Date"><DI value={f.date} onChange={(v) => upd({ date: v })} /></CF><Field label="Heure du début (carnet)"><input className="inp num" type="time" value={f.heureDebut || ''} onChange={(e) => upd({ heureDebut: e.target.value })} aria-label="Heure du début du pressurage" /></Field><CF k="equipementId" label="Pressoir"><SI value={f.equipementId} onChange={(v) => upd({ equipementId: v })} options={equipOptionsLibres(db, opts(db, 'equipements'), f.date)} /><EquipNonLibereNotice ids={[f.equipementId]} date={f.date} /></CF></G>
        <CF k="charges" group label="Pesées pressées">
          <div className="space-y-2">{f.charges.map((c, i) => (
            <div key={i} className="grid items-end gap-2" style={{ gridTemplateColumns: 'minmax(0,2fr) minmax(0,1fr) auto' }}>
              <SI value={c.apportId} onChange={(v) => { const r = Rd.raisins[v]; setCharges(f.charges.map((x, k) => (k === i ? { apportId: v, kg: r ? String(r2(r.kg - r.used)) : '' } : x))); }} placeholder="Choisir une pesée…" options={apOpts(c.apportId)} />
              <NI value={c.kg} unite={'kg'} onChange={(v) => setCharges(f.charges.map((x, k) => (k === i ? { ...x, kg: v } : x)))} placeholder="kg pressés" />
              <Btn kind="danger" size="sm" aria-label="Retirer" onClick={() => setCharges(f.charges.filter((_, k) => k !== i))}>✕</Btn>
            </div>))}
            <Btn size="sm" onClick={() => setCharges([...f.charges, { apportId: '', kg: '' }])}>＋ Ajouter une pesée</Btn>{!Object.keys(Rd.raisins).length ? <div className="help">Aucune pesée à cette date : enregistrez d’abord une « Pesée de vendange ».</div> : null}
          </div>
        </CF>
        <G n={3}><CF k="code" label="Code du lot parent"><TI value={f.code} onChange={(v) => upd({ code: v })} /></CF><CF k="designation" label="Désignation" className="sm:col-span-1"><TI value={f.designation} onChange={(v) => upd({ designation: v })} /></CF><CF k="millesime" label="Millésime"><TI value={f.millesime} onChange={(v) => upd({ millesime: v })} placeholder={String(yearOf(f.date))} /></CF></G>
        <CodifCode db={db} Rd={Rd} type={type} f={f} upd={upd} old={old} />
        <CF k="qualifId" label="Revendication du lot" help="Proposée d’après le rang le plus bas des apports pressés."><SI value={f.qualifId} onChange={(v) => upd({ qualifId: v })} options={qualifOptions(db, f.qualifId)} /></CF>
        <OpEchNote info={echOf(f.charges.filter((c) => c.apportId && num(c.kg) > 0).map((c) => ({ cruId: (Rd.raisins[c.apportId] || {}).cruId, w: c.kg })))} what="des raisins pressés" />
        <CF k="frac" group label="Fractions obtenues (lots enfants)" help={totKg > 0 && totVol > 0 ? `Total ${fmtL(totVol)} pour ${fmt(totKg)} kg → ${fmtL((totVol / totKg) * 100)} / 100 kg` : 'Renseignez le volume de chaque fraction produite ; les autres restent vides.'}>
          <div className="space-y-2">{Object.keys(f.frac).map((fid) => fracDef(db, fid) || { id: fid, label: `(${fid})`, suffix: fid }).map((fr) => (
            <div key={fr.id} className="grid items-end gap-2" style={{ gridTemplateColumns: 'minmax(70px,.8fr) minmax(0,1fr) minmax(0,1.6fr) minmax(0,1fr)' }}>
              <div className="pb-2 text-sm font-semibold">{fr.label}</div>
              <VI value={f.frac[fr.id].volL} onChange={(v) => setF((x) => ({ ...x, frac: { ...x.frac, [fr.id]: { ...x.frac[fr.id], volL: v } } }))} placeholder="L" aria-label={`Volume ${fr.label}`} />
              <SI value={f.frac[fr.id].contenantId} onChange={(v) => setF((x) => ({ ...x, frac: { ...x.frac, [fr.id]: { ...x.frac[fr.id], contenantId: v } } }))} placeholder="Contenant…" options={contOptions(db, false, Rd)} aria-label={`Contenant ${fr.label}`} />
              <TI value={f.frac[fr.id].code} onChange={(v) => setF((x) => ({ ...x, frac: { ...x.frac, [fr.id]: { ...x.frac[fr.id], code: v } } }))} placeholder={pressFractionAuto(db, f, fr, f.code || 'code', Rd, old)} aria-label={`Code ${fr.label}`} />
              {num(f.frac[fr.id].volL) > 0 ? <CodeAutreEtapeCourt db={db} etape="fraction" code={f.frac[fr.id].code || pressFractionAuto(db, f, fr, f.code || 'code', Rd, old)} exclure={codeLotsDeOp(db, old)} /> : null}
            </div>))}
          </div>
          <div className="help mt-1">Les fractions proposées ici se règlent dans Paramètres › Revendications, stades & listes › Fractions de moût. <button type="button" className="linkish" onClick={() => setFracEd(true)}>Personnaliser</button></div>
          {fracEd ? <FractionsDialog onClose={() => setFracEd(false)} /> : null}
        </CF>
      </>);
      case 'debourbage': case 'soutirage': case 'transfert': { const p = pOf(f.portionId); const loss = sum(f.pertes, (x) => x.volL); return (<>
        <G><CF k="date" label="Date"><DI value={f.date} onChange={(v) => upd({ date: v })} /></CF><span aria-hidden="true" /></G>
        {/* 0.76.0-alpha.1 (audit d’ergonomie, E16) : d’où → vers où → combien (le bouton « Remplir la destination » suit le volume) */}
        <G><CF k="portionId" label="Cuve source"><PortionSelect db={db} Rd={Rd} value={f.portionId} onChange={portionPick} /></CF><CF k="destId" label="Contenant de destination" help={f.destId && hasNum(f.volL) ? <NiveauAttendu contId={f.destId} volL={volDans(f.destId) + Math.max(0, num(f.volL) - loss)} /> : ''}><SI value={f.destId} onChange={destPick} placeholder="Destination…" options={contOptions(db, false, Rd)} /></CF></G>
        <G><CF k="volL" label="Volume repris (hL)" help={p ? <>Stock de la cuve : {fmtL(p.vol)}{hasNum(f.volL) ? <> <NiveauAttendu contId={p.contenantId} volL={volDans(p.contenantId) - num(f.volL)} label={`Niveau attendu ensuite en ${(db.contenants.find((c) => c.id === p.contenantId) || {}).nom}`} /></> : null}</> : ''}><VolJauge value={f.volL} onChange={(v) => upd({ volL: v })} contIds={[p && p.contenantId, f.destId]} sortieDe={p && p.contenantId} onJauge={jauger('volL')} /></CF></G>
        {volAide && !lecture ? <div className="help" role="status" data-volume-propose={volAide.raison}>{volAide.texte}</div> : null}
        <RemplirTransfertBtn db={db} Rd={Rd} f={f} upd={upd} />
        {!built.error && !estMouv && pv && pv.ok && (pv.reunion || []).length ? <ReunionCuveBox cands={pv.reunion} choix={f.reunionCuves} onChange={(v) => upd({ reunionCuves: v })} lecture={lecture} /> : null}{/* 0.198.0-alpha.1 (audit E-C1) : lot obtenu montré sous la destination */}
        <BourbesDejaNotice Rd={Rd} f={f} />{/* 0.170.0-alpha.1 */}
        <CF k="pertes" group label={type === 'debourbage' ? 'Pertes (bourbes)' : type === 'soutirage' ? 'Pertes (lies)' : 'Pertes éventuelles'} help={`Volume reçu en destination : ${fmtL(Math.max(0, num(f.volL) - loss))}`}><PertesEditor db={db} pertes={f.pertes} onChange={(v) => upd({ pertes: v })} defaultType={type === 'debourbage' ? 'bourbes' : type === 'soutirage' ? 'lies' : undefined} recup={{ Rd, aussi: [p && p.contenantId], sauf: [f.destId, ...(Array.isArray(f.mouvs) ? f.mouvs.map((m) => mouvDest(f, m)) : [])] }} /></CF>
        {mouvOK ? <MouvsAutres db={db} Rd={Rd} type={type} ouillage={estOuillage} f={f} setF={setF} lignesB={builtM} sim={sim} lecture={lecture} principalKo={!!built.error} RdDe={RdDe} pieces={pieces} setPieces={setPieces} /> : null}{/* 0.102.0-alpha.1 : plusieurs mouvements en une saisie */}
        <CF k="lignes" group label="Intrants ajoutés (facultatif)" replieTel={(f.lignes || []).filter((l) => l.produitId).length}><LignesEditor {...lignesProps} qualif={lotQ(f.portionId)} vol={Math.max(0, num(f.volL) - loss)} cats={['oeno', 'aux']} /></CF>
        <CF k="equipementIds" label="Équipements utilisés" bare replieTel={(f.equipementIds || []).length}><Eq db={db} catId={cat.id} date={f.date} value={f.equipementIds} onChange={(v) => upd({ equipementIds: v })} /></CF>
      </>); }
      case 'intrant': { const p = pOf(f.portionId); const enrichOp = sousType === 'enrichissement' || !!(f.enrichissement && typeof f.enrichissement === 'object'); return (<>
        <G><CF k="date" label="Date"><DI value={f.date} onChange={(v) => upd({ date: v })} /></CF><CF k="portionId" label="Cuve concernée"><PortionSelect db={db} Rd={Rd} value={f.portionId} onChange={(v) => upd({ portionId: v })} /></CF></G>
        <CF k="motif" label="Objet de l’ajout"><TI value={f.motif} onChange={(v) => upd({ motif: v })} placeholder="Levurage, sulfitage, collage…" /></CF>
        <CF k="lignes" group label="Intrants"><LignesEditor {...lignesProps} qualif={lotQ(f.portionId)} vol={p ? p.vol : 0} cats={['oeno', 'aux']} /></CF>
        <OpPerimeesNotice op={old} /><EnrVolumeNotice db={db} Rd={Rd} f={f} old={old} type="intrant" upd={upd} lecture={lecture} />{/* 0.204.0-alpha.1 (audit L4-01, L4-04, L5-09) */}
        {enrichOp ? <EnrichissementChamps db={db} Rd={Rd} f={f} upd={upd} lecture={lecture} /> : null}{/* 0.110.0-alpha.1 : enrichissement relié aux liqueurs de chaptalisation */}
        <CF k="prepUses" group label={enrichOp ? 'Liqueur de chaptalisation versée' : 'Préparations ajoutées (pied de cuve, levain…)'}><PrepUsesEditor db={db} Rd={Rd} uses={f.prepUses} onChange={(v) => upd({ prepUses: v })} {...(enrichOp ? { types: ['liqueur_chaptal'] } : {})} /></CF>
        <CF k="equipementIds" label="Équipements utilisés" bare compte={(f.equipementIds || []).length}><Eq db={db} catId={cat.id} date={f.date} value={f.equipementIds} onChange={(v) => upd({ equipementIds: v })} /></CF>{/* 0.172.0-alpha.1 : replié par défaut */}
      </>); }
      case 'suivi': { const p = pOf(f.portionId); return (<>
        <G><CF k="date" label="Date"><DI value={f.date} onChange={(v) => upd({ date: v })} /></CF><CF k="portionId" label="Cuve"><PortionSelect db={db} Rd={Rd} value={f.portionId} onChange={(v) => upd({ portionId: v })} /></CF></G>
        <G n={3}><CF k="motif" label="Objet"><TI value={f.motif} onChange={(v) => upd({ motif: v })} placeholder="Remontage, bâtonnage, contrôle…" /></CF><CF k="densite" label="Densité (facultatif)"><NI value={f.densite} onChange={(v) => upd({ densite: v })} placeholder="ex. 1,012" />{densiteLire(f.densite).converti ? <div className="help" role="status" data-densite-lue="">{`Compris : ${fmt(densiteLire(f.densite).valeur, 3)}`}</div> : null}</CF><CF k="tempC" label="Température (°C, facultatif)"><NI value={f.tempC} onChange={(v) => upd({ tempC: v })} placeholder="ex. 18" /></CF></G>
        <CF k="lignes" group label="Intrants (facultatif : activateur, nutriments…)" replieTel={(f.lignes || []).filter((l) => l.produitId).length}><LignesEditor {...lignesProps} qualif={lotQ(f.portionId)} vol={p ? p.vol : 0} cats={['oeno', 'aux']} /></CF>
        <EnrVolumeNotice db={db} Rd={Rd} f={f} old={old} type="suivi" upd={upd} lecture={lecture} />
        <CF k="equipementIds" label="Équipements utilisés" bare compte={(f.equipementIds || []).length}><Eq db={db} catId={cat.id} date={f.date} value={f.equipementIds} onChange={(v) => upd({ equipementIds: v })} /></CF>{/* 0.172.0-alpha.1 : replié par défaut */}
      </>); }
      case 'sortie': { const p = pOf(f.portionId); return (<>
        <G><CF k="date" label="Date"><DI value={f.date} onChange={(v) => upd({ date: v })} /></CF><CF k="portionId" label="Cuve (lot)"><PortionSelect db={db} Rd={Rd} value={f.portionId} onChange={(v) => upd({ portionId: v, volL: f.volL || (pOf(v) ? String(r2(pOf(v).vol)) : '') })} /></CF></G>
        <G n={3}><CF k="volL" label="Volume sorti (hL)" help={p ? `Stock de la cuve : ${fmtL(p.vol)}` : ''}><VolJauge value={f.volL} onChange={(v) => upd({ volL: v })} contIds={[p && p.contenantId]} sortieDe={p && p.contenantId} onJauge={jauger('volL')} /></CF><CF k="motif" label="Motif"><TI value={f.motif} onChange={(v) => upd({ motif: v })} placeholder="Vente en vrac, prestations viniques, destruction…" /></CF><CF k="ref" label="N° de DAE / DSA (facultatif)"><TI value={f.ref} onChange={(v) => upd({ ref: v })} /></CF></G>
        <CF k="destinataire" label="Destinataire (acheteur, distillerie…)"><ComboLibre value={f.destinataire || ''} onChange={(v) => upd({ destinataire: v })} options={distDestinataires(db)} placeholder="ex. Distillerie de la Marne" aria-label="Destinataire (acheteur, distillerie…)" /></CF>
        <Notice tone="info">Le volume sort définitivement du stock de la cave (bilan matière : « sorties de cave »).</Notice>
        <CF k="equipementIds" label="Équipements utilisés" bare compte={(f.equipementIds || []).length}><Eq db={db} catId={cat.id} date={f.date} value={f.equipementIds} onChange={(v) => upd({ equipementIds: v })} /></CF>{/* 0.196.0-alpha.1 : replié par défaut */}
      </>); }
      case 'froid': { const p = pOf(f.portionId); return (<>
        <G><CF k="date" label="Date"><DI value={f.date} onChange={(v) => upd({ date: v })} /></CF><CF k="portionId" label="Cuve"><PortionSelect db={db} Rd={Rd} value={f.portionId} onChange={(v) => upd({ portionId: v })} /></CF></G>
        <G><CF k="tempC" label="Température (°C)"><NI value={f.tempC} onChange={(v) => upd({ tempC: v })} placeholder={/chauff/i.test(cat.label || '') ? 'ex. 20' : 'ex. -2'} /></CF><CF k="jours" label="Durée (jours)"><NI value={f.jours} onChange={(v) => upd({ jours: v })} placeholder="facultatif" /></CF></G>
        <CF k="lignes" group label={cat.id === 'froid' ? 'Intrants (collage, tartre…)' : 'Intrants (facultatif)'} replieTel={(f.lignes || []).filter((l) => l.produitId).length}><LignesEditor {...lignesProps} qualif={lotQ(f.portionId)} vol={p ? p.vol : 0} cats={['oeno', 'aux']} /></CF>
        {ligne && !f.envoiDestId ? null : <CF k="envoiDestId" label="Contenant de destination (facultatif)" bare><EnvoiChamps db={db} Rd={Rd} f={f} upd={upd} lecture={lecture} /></CF>}{/* 0.102.0-alpha.1 : destination facultative */}
        <CF k="equipementIds" label="Équipements utilisés" bare compte={(f.equipementIds || []).length}><Eq db={db} catId={cat.id} date={f.date} value={f.equipementIds} onChange={(v) => upd({ equipementIds: v })} /></CF>{/* 0.115.0-alpha.1 : replié par défaut */}
      </>); }
      case 'filtration': { const p = pOf(f.portionId); return (<>
        <G><CF k="date" label="Date"><DI value={f.date} onChange={(v) => upd({ date: v })} /></CF><CF k="portionId" label="Cuve filtrée"><PortionSelect db={db} Rd={Rd} value={f.portionId} onChange={(v) => upd({ portionId: v })} /></CF></G>
        <CF k="methodeId" label="Méthode de filtration" help="Liste modifiable dans Paramètres › Revendications, stades & listes."><SI value={f.methodeId} onChange={(v) => upd({ methodeId: v })} options={opts(db, 'methodesFiltration')} /></CF>
        <CF k="lignes" group label="Auxiliaires et intrants (avec n° de lot fournisseur)" replieTel={(f.lignes || []).filter((l) => l.produitId).length}><LignesEditor {...lignesProps} qualif={lotQ(f.portionId)} vol={p ? p.vol : 0} cats={['aux', 'oeno']} /></CF>
        <CF k="pertes" group label="Pertes (facultatif)" replieTel={(f.pertes || []).filter((x) => num(x.volL) > 0).length}><PertesEditor db={db} pertes={f.pertes} onChange={(v) => upd({ pertes: v })} recup={{ Rd, aussi: [p && p.contenantId], sauf: [f.envoiDestId] }} /></CF>
        <CF k="envoiDestId" label="Contenant de destination (facultatif)" bare><EnvoiChamps db={db} Rd={Rd} f={f} upd={upd} lecture={lecture} /></CF>{/* 0.102.0-alpha.1 : destination facultative */}
        <CF k="equipementIds" label="Équipements utilisés" bare replieTel={(f.equipementIds || []).length}><Eq db={db} catId={cat.id} date={f.date} value={f.equipementIds} onChange={(v) => upd({ equipementIds: v })} /></CF>
      </>); }
      case 'jaugeage': { const p = pOf(f.portionId); const bj = p ? baremeDe(db, p.contenantId) : null; const autres = p ? volDans(p.contenantId) - p.vol : 0; return (<>
        <G><CF k="date" label="Date"><DI value={f.date} onChange={(v) => upd({ date: v })} /></CF><CF k="portionId" label="Cuve jaugée"><PortionSelect db={db} Rd={Rd} value={f.portionId} onChange={(v) => upd({ portionId: v })} /></CF></G>
        {bj ? <CF k="hauteurMesure" label={`${bj.mesure === 'creux' ? 'Creux' : 'Hauteur'} mesuré${bj.mesure === 'creux' ? '' : 'e'} (cm)`} help={<>Barème de {(db.contenants.find((c) => c.id === p.contenantId) || {}).nom} : {baremePlage(bj)}{autres > 0.5 ? ` · le contenant contient aussi ${fmtL(autres)} d’autres lots, déduits du volume mesuré` : ''}{f.portionId && p ? <> · <NiveauAttendu contId={p.contenantId} volL={volDans(p.contenantId)} label="niveau attendu d’après le stock" /></> : null}</>}>
          <NI value={f.hauteurMesure ?? ''} onChange={(v) => { const r = hasNum(v) ? baremeVolume(bj, v) : null; upd({ hauteurMesure: v, baremeId: bj.id, mesureJauge: bj.mesure, ...(r ? { volMesure: String(Math.round(Math.max(0, r.v - autres))) } : {}) }); }} placeholder="ex. 152,5" aria-label="Hauteur mesurée (cm)" /></CF> : null}
        <G><CF k="volMesure" label="Volume mesuré (hL)" help={p ? `Volume en stock : ${fmtL(p.vol)} → écart ${fmtL(num(f.volMesure) - p.vol)}` : ''}><VI value={f.volMesure} onChange={(v) => upd({ volMesure: v })} /></CF><CF k="typeId" label="Nature de l’écart"><SI value={f.typeId} onChange={(v) => upd({ typeId: v })} options={opts(db, 'typesPerte')} /></CF></G>
        <CF k="equipementIds" label="Équipements utilisés" bare compte={(f.equipementIds || []).length}><Eq db={db} catId={cat.id} date={f.date} value={f.equipementIds} onChange={(v) => upd({ equipementIds: v })} /></CF>{/* 0.196.0-alpha.1 : replié par défaut */}
      </>); }
      case 'assemblage': if ((f.sousType || sousType) === FILTR_BOURBES) return <FiltrBourbesCorps db={db} Rd={Rd} f={f} upd={upd} old={old} type={type} lignesProps={lignesProps} lecture={lecture} volDans={volDans} />; /* 0.170.0-alpha.1 */ { const q = sourcesQ(f.sources), mx = mixed(f.sources); const tot = sum(f.sources, (s) => s.volL) - sum(f.pertes, (x) => x.volL); return (<>
        <CF k="date" label="Date"><DI value={f.date} onChange={(v) => upd({ date: v })} /></CF>
        {f.mixtion ? <Notice tone="info" title="Cuve de mixtion">Vin de base, liqueur de tirage, levain et adjuvants de remuage assemblés en cuve : les lots de tirage par mixtion seront pris dans cette cuve.</Notice> : null}
        <SourcesEditor db={db} Rd={Rd} sources={f.sources} onChange={(v) => upd({ sources: v })} label={f.mixtion ? 'Vin de base (cuves)' : undefined} />
        {f.mixtion ? <MixtionBox db={db} Rd={Rd} f={f} upd={upd} /> : null}
        {mx ? <Notice title="Déclassement automatique à l’assemblage">Revendications mélangées ({mx.map(qLabel).join(' + ')}) : le lot résultant sera <b>{qLabel(q)}</b> (rang le plus bas).</Notice> : f.sources.some((s) => s.portionId) ? <Notice tone="info">Revendication du lot résultant : <b>{qLabel(q)}</b>.</Notice> : null}
        <OpEchNote info={srcEch(f.sources)} what="du lot résultant (rang le plus bas des sources)" />
        {(() => { const cp = assemblageCoupage(db, Rd, f.sources, { mixtion: f.mixtion, cuveeId: f.cuveeId }); return <>{cp.rose ? <div data-rose-coupage=""><Notice tone="warn" title="Rosé par coupage">{cp.rose}</Notice></div> : null}{cp.coupage ? <p className="help" data-coupage="">Sources de millésimes, de cépages ou de couleurs différents : coupage au sens du règlement délégué (UE) 2019/934, art. 7 (« assemblage » reste l’usage champenois).</p> : null}</>; })()}
        <G><CF k="destId" label="Contenant de destination" help={f.destId && tot > 0 ? <NiveauAttendu contId={f.destId} volL={volDans(f.destId) + Math.max(0, tot - sum(Array.isArray(f.repartition) ? f.repartition : [], (x) => Math.max(0, num(x.volL))))} /> : ''}><SI value={f.destId} onChange={(v) => upd({ destId: v })} placeholder="Destination…" options={contOptions(db, false, Rd)} /></CF><CF k="ltype" label="Nature du lot résultant" help="« Vin de réserve » pour un vin conservé pour les assemblages futurs."><SI plain value={f.ltype} onChange={(v) => upd({ ltype: v })} options={['assemblage', 'vin_reserve', 'vin_clair'].map((k) => ({ value: k, label: LOT_TYPES[k] }))} /></CF></G>
        {f.mixtion || (f.sousType && ['lot_cuve', 'ecoulage', 'pressurage_marcs'].includes(f.sousType)) ? null : <RepartitionEditor db={db} Rd={Rd} f={f} upd={upd} tot={Math.max(0, tot)} lecture={lecture} />}{/* 0.102.0-alpha.1 : assemblage réparti dans plusieurs cuves */}
        <G n={3}><CF k="code" label="Code du nouveau lot"><TI value={f.code} onChange={(v) => upd({ code: v })} /></CF><CF k="designation" label="Désignation"><TI value={f.designation} onChange={(v) => upd({ designation: v })} /></CF><CF k="millesime" label="Millésime"><TI value={f.millesime} onChange={(v) => upd({ millesime: v })} placeholder="2026 ou non millésimé" /></CF></G>
        <CodifCode db={db} Rd={Rd} type={type} f={f} upd={upd} old={old} />
        <CF k="pertes" group label="Pertes à l’assemblage (facultatif)" replieTel={(f.pertes || []).filter((x) => num(x.volL) > 0).length} help={`Volume obtenu : ${fmtL(Math.max(0, tot))}`}><PertesEditor db={db} pertes={f.pertes} onChange={(v) => upd({ pertes: v })} recup={f.mixtion ? null : { Rd, aussi: [], sauf: [f.destId, ...(Array.isArray(f.repartition) ? f.repartition.map((x) => x.destId) : [])] }} /></CF>
        <CF k="lignes" group label="Intrants ajoutés (facultatif)" replieTel={(f.lignes || []).filter((l) => l.produitId).length}><LignesEditor {...lignesProps} qualif={q} vol={Math.max(0, tot)} cats={['oeno', 'aux']} /></CF>
        <CF k="equipementIds" label="Équipements utilisés" bare compte={(f.equipementIds || []).length}><Eq db={db} catId={cat.id} date={f.date} value={f.equipementIds} onChange={(v) => upd({ equipementIds: v })} /></CF>{/* 0.196.0-alpha.1 : replié par défaut */}
      </>); }
      case 'etape': { const lot = Rd.lots[f.lotId]; const nx = lot ? stadeNext(db, lot.stade) : null; const caveOp = cat.groupe === OP_GROUPE_BOUTEILLES; const enBt = !!(f.lotId && Rd.tir[f.lotId] && Rd.tir[f.lotId].nb > 0); /* 0.103.0-alpha.1 : étape sur un nombre de bouteilles */ return (<>
        <G><CF k="date" label="Date"><DI value={f.date} onChange={(v) => upd({ date: v })} /></CF><CF k="lotId" label="Lot"><SI value={f.lotId} onChange={(v) => { const l = Rd.lots[v]; const auto = cat.stadeAuto && cat.stadeAuto.actif && stadeDef(db, cat.stadeAuto.stade) ? cat.stadeAuto.stade : ''; upd({ lotId: v, format: '', deStade: '', dePlace: '', newStade: caveOp ? auto : l ? (auto || (stadeNext(db, l.stade) || {}).id || l.stade) : auto }); }} placeholder="Lot…" options={blocOptions(db, Object.values(Rd.lots).filter((l) => (caveOp ? Rd.tir[l.id] && (Rd.tir[l.id].nb > 0 || l.id === f.lotId) : (Rd.lotVol[l.id] || 0) > 0 || l.id === f.lotId)).sort((a, b) => frCompareNum(a.code, b.code)).map((l) => ({ value: l.id, label: `${l.code} · ${stadeCourt(db, l.stade)} · ${couleurLabel(db, l.couleur)}${(Rd.lotVol[l.id] || 0) > 0 ? ` · ${fmtL(Rd.lotVol[l.id])}` : ''}` })), 'lot')} /></CF></G>
        {lot && !enBt ? <div className="flex flex-wrap items-center gap-2 text-sm"><span className="text-ink2">Aujourd’hui :</span><StadeChip id={lot.stade} /><CouleurChip id={lot.couleur} /><Chip>{LOT_TYPES[lot.type]}</Chip>{nx ? <span className="text-ink2">· stade suivant habituel : <b>{nx.label}</b></span> : null}</div> : null}
        {enBt ? <BtChamps db={db} Rd={Rd} type={type} f={f} upd={upd} avec={{ nb: !(f.rangement && f.rangement.mode === 'caisse'), format: true, deStade: true, dePlace: true, deRang: (opDef(db, f.sousType || '') || {}).id !== 'mise_gyropalette', versPlace: true }} lecture={lecture} /> : null}
        {enBt && caveOp ? <BtRangement db={db} Rd={Rd} f={f} upd={upd} catId={f.sousType || type} format={f.format || (tirRestants(Rd.tir[f.lotId]).length === 1 ? tirRestants(Rd.tir[f.lotId])[0].format : '')} multi={btFormatsConcernes(Rd.tir[f.lotId], f)} lecture={lecture} /> : null}{/* 0.146.0-alpha.1 : sur pupitre, en caisses */}
        <G n={3}><CF k="newStade" label={enBt ? 'Stade des flacons concernés' : 'Nouveau stade'}><SI plain value={f.newStade} onChange={(v) => upd({ newStade: v })} options={enBt ? [{ value: '', label: 'Inchangé' }, ...stadeOptions(db, f.newStade).filter((o) => stadePhase(db, o.value) === 'bout' || o.value === f.newStade)] : stadeOptions(db, f.newStade)} aria-label="Nouveau stade" /></CF>
          <CF k="couleur" label="Couleur du vin"><SI plain value={f.couleur} onChange={(v) => upd({ couleur: v })} options={[{ value: '', label: 'Inchangée' }, ...couleurOptions(db, f.couleur)]} aria-label="Nouvelle couleur" /></CF>
          <CF k="newType" label="Nature du lot"><SI plain value={f.newType} onChange={(v) => upd({ newType: v })} options={[{ value: '', label: 'Inchangée' }, ...['vin_clair', 'assemblage', 'vin_reserve'].map((k) => ({ value: k, label: LOT_TYPES[k] }))]} aria-label="Nouvelle nature" /></CF></G>
        <CodifEtape db={db} Rd={Rd} f={f} upd={upd} old={old} />
        {btOK ? <BtAutres db={db} Rd={Rd} type={type} f={f} setF={setF} lignesB={builtM} sim={sim} lecture={lecture} principalKo={!!built.error} RdDe={RdDe} versPlace pieces={pieces} setPieces={setPieces} /> : null}
        {caveOp ? null : <p className="help">Repères : fin de FA quand la densité est stable et les sucres sous 2 g/L ; FML terminée quand l’acide malique est quasi nul ; vin clarifié après soutirage et clarification. Pensez à joindre l’analyse qui le justifie (📎 dans le journal).</p>}
      </>); }
      case 'reprise': { const rst = receptionSousType(f.origine, f.sousType); /* 0.95.0-alpha.2 : l'origine décide du sous-type enregistré */ return (<>
        {rst === 'entree_vin' || (f.amont || []).length ? <TraceImport type="reprise" f={f} setF={setF} /> : null}
        <CF k="origine" label="Origine du vin" help="Achat ou vin d’un partenaire : le partenaire est obligatoire. Retour d’un stockage extérieur ou stock de départ : il est facultatif."><SI plain value={f.origine || ''} onChange={(v) => upd({ origine: v })} data-reception-origine="" aria-label="Origine du vin" options={[...(f.origine ? [] : [{ value: '', label: 'Reprise de stock (origine non précisée)' }]), ...RECEPTION_ORIGINES.map(([value, label]) => ({ value, label }))]} /></CF>
        <G><CF k="date" label="Date"><DI value={f.date} onChange={(v) => upd({ date: v })} /></CF><CF k="kind" label={rst === 'entree_vin' ? 'Nature du vin reçu' : 'Nature du stock repris'}><SI value={f.kind} onChange={(v) => upd({ kind: v, ltype: v === 'bouteilles' ? 'cuvee_tirage' : 'vin_reserve' })} options={[{ value: 'vin', label: 'Vin en contenant' }, { value: 'bouteilles', label: 'Flacons (sur lattes, sur pointes, dégorgés ou mis en flacons)' }]} data-reception-nature="" /></CF></G>
        <CF k="apporteurId" label={rst === 'entree_vin' ? 'Partenaire (vendeur de vins)' : f.origine === 'retour' ? 'Partenaire (dépositaire), facultatif' : 'Partenaire (vendeur), facultatif'} help="Le vin est rattaché à ce partenaire dans la composition et la traçabilité."><ApporteurSelect value={f.apporteurId || ''} role="vendeur" onChange={(v) => upd({ apporteurId: v })} /></CF>
        <RepriseRepartieNotice db={db} old={old} />
        {['retour', 'depart'].includes(f.origine) ? null : <VendeurBioNotice L={[{ pid: f.apporteurId, qualifId: f.qualifId }]} date={f.date} />}
        {f.kind === 'vin' ? <><G><Field label="Contenant"><SI value={f.contenantId} onChange={(v) => upd({ contenantId: v })} placeholder="Contenant…" options={contOptions(db, false, Rd)} /><ContCreerLien onCree={(cid) => upd({ contenantId: cid })} /></Field><Field label="Volume (hL)">{(() => { const L = repriseRemplirLignes(f); return L.length > 1 ? <div className="flex items-center gap-2"><div className="min-w-0 flex-1"><VI value={f.volL} onChange={(v) => upd({ volL: v })} /></div><RemplirPlein db={db} Rd={Rd} lignes={L} i={0} onRemplir={(v) => upd({ volL: v })} /></div> : <VI value={f.volL} onChange={(v) => upd({ volL: v })} />; })()}</Field></G>{!old ? <RepriseAutres db={db} Rd={Rd} f={f} setF={setF} /> : null}
          <RemplirTout db={db} Rd={Rd} lignes={repriseRemplirLignes(f)} onRemplir={(vols) => setF((x) => ({ ...x, volL: vols[0], autres: (Array.isArray(x.autres) ? x.autres : []).map((a, k) => ({ ...a, volL: vols[k + 1] })) }))} /></> : <><FlaconsEditor db={db} f={f} upd={upd} lecture={lecture} />{emplacements(db).some((e) => !e.masque) && (f.flacons || []).some((x) => x && !receptionEtatFini(x.etat)) ? <Field label="Emplacement des flacons sur lattes ou sur pointes" help="Facultatif : où ils sont rangés en cave." champ="placeId"><PlaceSelect value={f.placeId || ''} onChange={(v) => upd({ placeId: v })} vide="Sans emplacement" placeholder="Emplacement…" /></Field> : null}</>}
        <G n={3}><CF k="code" label="Code du lot"><TI value={f.code} onChange={(v) => upd({ code: v })} /></CF><CF k="designation" label="Désignation"><TI value={f.designation} onChange={(v) => upd({ designation: v })} /></CF><CF k="millesime" label="Millésime"><TI value={f.millesime} onChange={(v) => upd({ millesime: v })} placeholder="2024 ou non millésimé" /></CF></G>
        <RepriseRattacheNotice db={db} f={f} old={old} />
        <CodifCode db={db} Rd={Rd} type={type} f={f} upd={upd} old={old} />
        <Field label="Code du lot chez le fournisseur (facultatif)" help="Gardé à part, avec le code interne : cherchable en traçabilité."><TI value={f.codeFournisseur || ''} onChange={(v) => upd({ codeFournisseur: v })} aria-label="Code du lot chez le fournisseur" /></Field>
        <Field label="Catégorie du vin (facultatif)" help="À préciser pour un vin muté, un pétillant, un mousseux de cuve close, un vin gazéifié ou désalcoolisé : plafond de SO₂, titre de mouvement et DRM en dépendent." champ="categorie"><SI plain value={f.categorie || ''} onChange={(v) => upd({ categorie: v })} options={[{ value: '', label: 'Vin ou mousseux ordinaire' }, ...catReceptionOptions()]} aria-label="Catégorie du vin" data-reception-categorie="" /></Field>{/* 0.204.0-alpha.1 (audit L4-05) */}
        <G>{f.kind === 'vin' ? <CF k="ltype" label="Nature du lot"><SI plain value={f.ltype} onChange={(v) => upd({ ltype: v })} options={['vin_clair', 'vin_reserve', 'assemblage'].map((k) => ({ value: k, label: LOT_TYPES[k] }))} /></CF> : <div />}<CF k="qualifId" label="Revendication"><SI value={f.qualifId} onChange={(v) => upd({ qualifId: v })} options={qualifOptions(db, f.qualifId)} /></CF></G>
        <CF k="crus" group label="Origine par crus (villages) — facultatif" help="Parts relatives (%) ; à défaut, parts égales. Sert à la composition par cru, au classement (échelle) et à la traçabilité."><CrusEditor crus={f.crus} onChange={(v) => upd({ crus: v })} echelle={f.echelle} onEchelle={(v) => upd({ echelle: v })} /></CF>
        <CF k="cepages" group label="Composition connue (% par cépage, facultatif)" help="Sert au calcul de composition du lot et de ses descendants."><div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))' }}>{db.lists.cepages.map((c) => <Field key={c.id} label={c.label}><NI value={f.cepages[c.id] || ''} onChange={(v) => setF((x) => ({ ...x, cepages: { ...x.cepages, [c.id]: v } }))} placeholder="%" /></Field>)}</div></CF>
        {lotsPlusOK ? <ReceptionLotsPlus db={db} Rd={Rd} f={f} setF={setF} lignesB={builtP} onDetail={setDetailLot} lecture={lecture} cfg={fcfg} /> : null}{/* 0.165.0-alpha.1 : autres lots du même bon */}
      </>); }
      case 'preparation': return (<>
        <G><CF k="date" label="Date"><DI value={f.date} onChange={(v) => upd({ date: v })} /></CF><CF k="ptype" label="Type de préparation"><SI value={f.ptype} onChange={(v) => upd({ ptype: v, code: !f.code || /^(LEV|PDL|PDC|LT|LE|LCH)-/.test(f.code) || (f.codifAuto && f.code === f.codifAuto) ? nextPrepCode(db, v, f.date) : f.code, ...(f.codifAuto && f.code === f.codifAuto ? { codifAuto: undefined } : {}) })} options={prepTypesProposes(f.ptype).map((k) => ({ value: k, label: PREP_TYPES[k] }))} /></CF></G>
        <G n={3}><CF k="code" label="Code"><TI value={f.code} onChange={(v) => upd({ code: v })} /></CF><CF k="volL" label="Volume préparé (hL)"><VI value={f.volL} onChange={(v) => upd({ volL: v, ...(liqEstType(f.ptype) && f.fonte && f.fonte.depuisSucre ? { fonte: { ...f.fonte, depuisSucre: false } } : {}) })} /></CF><CF k="qualifId" label="Revendication" help="Selon la revendication du vin à tirer."><SI value={f.qualifId} onChange={(v) => upd({ qualifId: v })} options={qualifOptions(db, f.qualifId)} /></CF></G>
        <CodifCode db={db} Rd={Rd} type={type} f={f} upd={upd} old={old} />
        {liqEstType(f.ptype) ? <LiqueurFonteChamps db={db} Rd={Rd} f={f} upd={upd} old={old} /> /* 0.109.0-alpha.1 : fonte de liqueur (étude des liqueurs) */ : <CF k="source" group label="Vin prélevé pour la préparation (facultatif)"><div className="grid2"><PortionSelect db={db} Rd={Rd} value={f.sourcePortionId} onChange={(v) => upd({ sourcePortionId: v })} placeholder="Aucun (pas de prélèvement)" /><VI value={f.sourceVolL} onChange={(v) => upd({ sourceVolL: v })} placeholder="Volume prélevé (hL)" /></div></CF>}
        {piedEstType(f.ptype) ? <CF k="protocole" label="Protocole" help={(piedProtocoleDef((f.pied || {}).protocole) || piedProtocolesDe(piedOrganismeDe(f.ptype)).find((x) => x.id.endsWith('_pied')) || {}).aide || ''}><SI value={(f.pied || {}).protocole || piedProtocolesDe(piedOrganismeDe(f.ptype)).find((x) => x.id.endsWith('_pied')).id} onChange={(v) => upd({ pied: { ...(f.pied || {}), protocole: v } })} options={piedProtocolesDe(piedOrganismeDe(f.ptype)).map((x) => ({ value: x.id, label: x.label }))} aria-label="Protocole du pied de cuve" data-pied-protocole="" /></CF> : null}
        {f.ptype === 'levain' || piedEstType(f.ptype) ? <G><CF k="eauL" label="Eau déchlorée (hL)" help={f.ptype === 'levain' ? 'Comptée à part : elle entre dans le VRTP du tirage.' : 'Eau de réhydratation, comptée à part dans la composition.'}><VI value={f.eauL} onChange={(v) => upd({ eauL: v })} /></CF><div /></G> : null}
        {f.ptype === 'levain' ? <CF k="prepUses" group label="Liqueur de tirage utilisée"><PrepUsesEditor db={db} Rd={Rd} uses={f.prepUses || []} onChange={(v) => upd({ prepUses: v })} types={['liqueur_tirage']} /></CF> : null}
        <CF k="lignes" group label={liqEstType(f.ptype) ? 'Autres ingrédients (acide citrique, MCR, SO₂…)' : 'Ingrédients (sucre, MCR, levures, SO₂…)'}><LignesEditor {...lignesProps} qualif={f.qualifId} vol={num(f.volL)} cats={['oeno', 'aux']} hideDose /></CF>
      </>);
      case 'tirage': { const q = sourcesQ(f.sources, f.prepUses), mx = mixed(f.sources, f.prepUses); const sucre = mixtionDensites(db, f.densBase, f.densMix).sucreGL;
        const presta = f.mode === TIRAGE_MODE_PRESTA; /* 0.200.0-alpha.1 */ const pompe = f.mode === 'pompe'; const F0 = (f.formats || []).filter((x) => num(x.nb) > 0).map((x) => ({ ...x, L: (tirageFormat(x.format) || {}).L || 0.75 }));
        const srcs = (f.sources || []).filter((s) => s.portionId && num(s.volL) > 0).map((s) => ({ ...s, lotId: (Rd.portions[s.portionId] || {}).lotId, volL: num(s.volL) })); const bil = F0.length ? tirageBilan(db, Rd, { sources: srcs, prepUses: cleanPrepUses(f.prepUses), formats: F0, ...(presta ? { prestation: { nom: '?', liqueurL: num(f.prestaLiqueurL) } } : {}) }) : null;
        const mixDispo = Object.values(Rd.portions).filter((p) => p.vol > 0.5 && lotEstMixtion(db, Rd, p.lotId)); return (<>
        <G n={3}><CF k="date" label="Date du tirage"><DI value={f.date} onChange={(v) => upd({ date: v })} /></CF>
          <Field label="Chantier de tirage"><SI plain value={f.chantierId || ''} onChange={(v) => upd({ chantierId: v })} options={[{ value: '', label: 'Aucun' }, ...chantiersTirage(db).map((c) => ({ value: c.id, label: `${c.numero}${c.nom ? ` · ${c.nom}` : ''}`, donnee: true }))]} aria-label="Chantier de tirage" /></Field>
          <Field label="Mode de tirage" help="Pour un même lot : mixtion en cuve, pompe doseuse, méthode ancestrale ou prestataire, jamais deux à la fois."><SI plain value={f.mode || ''} onChange={(v) => upd({ mode: v, ...(v === 'mixtion' || v === TIRAGE_MODE_PRESTA ? { prepUses: [] } : {}), ...(v === TIRAGE_MODE_PRESTA && !f.prestataireId ? { prestataireId: tiragePrestaDefaut(db, f.chantierId) } : {}) })} options={[...(old && !old.mode ? [{ value: '', label: 'Non précisé (tirage d’avant)' }] : []), ...TIRAGE_MODES.map((m) => ({ value: m.id, label: m.label }))]} aria-label="Mode de tirage" /></Field></G>
        {f.mode === 'mixtion' && !mixDispo.length ? <Notice tone="warn">Aucune cuve de mixtion disponible à cette date : préparez-la d’abord (Tirer › chantier › « ＋ Cuve de mixtion »).</Notice> : null}
        {!profilChampagneSeul(profilRegions(db)) || f.categorie ? <Field label="Vin obtenu" help="Le pétillant a son plafond de SO₂ et sa fiscalité de vin tranquille ; il peut être vendu sans dégorgement." champ="categorie"><SI plain value={f.categorie || ''} onChange={(v) => upd({ categorie: v })} options={[{ value: '', label: 'Vin mousseux (3 bar et plus)' }, { value: 'petillant', label: 'Vin pétillant (1 à 2,5 bar)' }]} aria-label="Vin obtenu" data-tirage-categorie="" /></Field> : null}{/* 0.204.0-alpha.1 (audit L6c-20) */}
        <SourcesEditor db={db} Rd={Rd} sources={f.sources} onChange={(v) => upd({ sources: v })} label={f.mode === 'mixtion' ? 'Cuve de mixtion' : 'Vin de base (cuves)'} />
        <OpEchNote info={srcEch(f.sources)} what="de la cuvée de tirage" />
        {presta ? <TiragePrestaChamps db={db} f={f} upd={upd} lecture={lecture} /> : null}
        {f.mode !== 'mixtion' && !presta ? <CF k="prepUses" group label={pompe ? 'Liqueur de tirage et levain dosés en ligne' : 'Liqueur de tirage et levain consommés'}><PrepUsesEditor db={db} Rd={Rd} uses={f.prepUses} onChange={(v) => upd({ prepUses: v })} types={['liqueur_tirage', 'levain']} /></CF> : null}
        {mx ? <Notice title="Déclassement automatique">Revendications mélangées ({mx.map(qLabel).join(' + ')}) : la cuvée de tirage sera <b>{qLabel(q)}</b>.</Notice> : null}
        {pompe ? <TiragePompeBox db={db} Rd={Rd} f={f} upd={upd} /> : null}
        <div data-champ="formats"><FormatsEditor formats={f.formats} onChange={(v) => upd({ formats: v })} /></div>
        <BtRangement db={db} Rd={Rd} f={f} upd={upd} catId="tirage" tirage multi={btFormatsTires(f)} format={(f.formats || []).filter((x) => num(x.nb) > 0).length === 1 ? (f.formats.find((x) => num(x.nb) > 0).format || 'bouteille') : ''} />{/* 0.146.0-alpha.1 : flacons tirés mis en caisses */}
        {emplacements(db).some((e) => !e.masque) ? <Field label="Emplacement des flacons tirés" help="Facultatif : où le lot est mis sur lattes (cave, galerie, travée, pile)." champ="placeId"><PlaceSelect value={f.placeId || ''} onChange={(v) => upd({ placeId: v })} vide="Sans emplacement" placeholder="Emplacement…" data-tirage-place="" /></Field> : null}{/* 0.103.0-alpha.1 */}
        <G n={3}><Field label="Casse (cols)"><NI entier value={f.casse} onChange={(v) => upd({ casse: v })} aria-label="Casse" /></Field><Field label="Point de tirage de la cuvée (g/L)"><NI value={f.pointGL} onChange={(v) => upd({ pointGL: v })} placeholder="ex. 24" aria-label="Point de tirage du lot" /></Field>
          {bil && bil.vrtpInconnu ? <Group label="Volume tiré, VRTP"><div className="num pt-2" data-tirage-vrtp="inconnu">{fmtL(bil.tireL)} · <span>{TIRAGE_VRTP_NON_CALCULE}</span></div></Group> : bil ? <Group label="Volume tiré, VRTP"><div className={cx('num pt-2', (bil.depasse || bil.negatif) && 'text-bad')} data-tirage-vrtp="">{`${fmtL(bil.tireL)} · VRTP ${fmt(bil.vrtpL, 1)} L (${fmt(bil.vrtpPct, 2)} %)`}</div><div className="help">{`Volume tiré − liqueur − vin (levain + mixtion) ; au plus ${TIRAGE_VRTP_MAX_PCT} % des volumes mis en œuvre (vins et liqueurs).`}</div>{bil.negatif ? <span className="block text-xs text-bad" data-vrtp-negatif="">VRTP négatif : plus de vin et de liqueur saisis que de volume tiré — à vérifier.</span> : null}{(() => { const al = tirageVraisemblance(bil); return al ? <span className="block text-sm text-bad" data-tirage-vraisemblance="">{al.msg}</span> : null; })()}</Group> : <div />}</G>
        <TiragePlus replie={presta} compte={(f.fournitures || []).filter((x) => x && x.produitId).length + (f.lignes || []).filter((l) => l.produitId).length}>
        <FournituresTirageBox db={db} Rd={Rd} f={f} upd={upd} F0={F0} />
        <ConsoChamps f={f} upd={upd} genre="tirage" sauf={old && old.id} />
        <CF k="lignes" group label="Autres intrants (adjuvants, matières sèches non suivies comme fournitures) avec n° de lot" replieTel={(f.lignes || []).filter((l) => l.produitId).length}><LignesEditor {...lignesProps} qualif={q} vol={tirageVolFormats(F0)} /></CF></TiragePlus>
        {presta ? null : <CF k="densites" label="Densités et sucre de la mixtion" bare><G n={3}><MixtionDensites f={f} upd={upd} /><Group label="Sucre de la mixtion"><div className="num pt-2 text-lg font-semibold">{sucre != null ? `${fmt(sucre, 1)} g/L` : '—'}</div><div className="help"><span>{`(mixtion − base) × 1000 × ${fmt(coefSucre(db), 2)} g/L par point de densité.`}</span>{hasNum(f.pointGL) && sucre != null ? <span>{` Point de tirage ${fmt(num(f.pointGL), 1)} g/L (écart ${fmt(sucre - num(f.pointGL), 1)}).`}</span> : null}</div></Group></G></CF>}
        <G n={3}><CF k="code" label="Code du lot de tirage"><TI value={f.code} onChange={(v) => upd({ code: v })} /></CF><CF k="designation" label="Désignation"><TI value={f.designation} onChange={(v) => upd({ designation: v })} /></CF><CF k="millesime" label="Millésime"><TI value={f.millesime} onChange={(v) => upd({ millesime: v })} placeholder={String(yearOf(f.date))} /></CF></G>
        <MillesimeRevendiqueCase value={typeof f.millesimeRevendique === 'boolean' ? f.millesimeRevendique : !!(old && effMillesimeRevendique(db, Rd, old.lotId))} onChange={(v) => upd({ millesimeRevendique: v })} />{/* 0.58.0-alpha.2 */}
        <EffTirageNotice lotIds={srcs.map((x) => x.lotId)} date={f.date} mode={f.mode} />
        <CodifCode db={db} Rd={Rd} type={type} f={f} upd={upd} old={old} />
        <CF k="equipementIds" label="Équipements utilisés" bare compte={(f.equipementIds || []).length}><Eq db={db} catId={cat.id} date={f.date} value={f.equipementIds} onChange={(v) => upd({ equipementIds: v })} /></CF>{/* 0.115.0-alpha.1 : replié par défaut */}
      </>); }
      case 'degorgement': { const sansD = sousType === SANS_DEGORGEMENT; /* 0.204.0-alpha.1 (audit L6c-20) : flacons finis sans dégorgement — ni liqueur, ni flacons écartés, ni dépôt, ni dosage */ return (<>
        {sansD ? <p className="help" data-sans-degorgement="">Vin vendu sur ses lies : les flacons ne sont pas ouverts, ils deviennent un lot fini à habiller.</p> : null}
        <G><CF k="date" label={sansD ? 'Date' : 'Date du dégorgement'}><DI value={f.date} onChange={(v) => upd({ date: v })} /></CF><CF k="sourceLotId" label="Lot de tirage (flacons en stock)"><SI value={f.sourceLotId} onChange={(v) => upd({ sourceLotId: v, dePlace: '' })} placeholder="Lot de tirage…" options={blocOptions(db, Object.values(Rd.tir).filter((t) => t.nb > 0).map((t) => ({ value: t.lotId, label: `${lotCode(db, Rd, t.lotId)} · ${fmt(t.nb)} flacons en stock` })), 'lot')} /></CF></G>
        {f.sourceLotId ? <MillesimeRevendiqueCase value={typeof f.millesimeRevendique === 'boolean' ? f.millesimeRevendique : effMillesimeRevendique(db, Rd, f.sourceLotId)} onChange={(v) => upd({ millesimeRevendique: v })} /> : null}{/* 0.58.0-alpha.2 */}
        {sansD ? null : <EffDegorgementNotice lotId={f.sourceLotId} date={f.date} dosageGL={f.dosageGL} millesimeRevendique={typeof f.millesimeRevendique === 'boolean' ? f.millesimeRevendique : undefined} />}{/* 0.54.0-alpha.2 : durées des cahiers des charges, mention de dosage */}
        <DegFormatChamp Rd={Rd} f={f} upd={upd} />{/* 0.88.0-alpha.1 (audit M-M5) : format dégorgé quand le lot en a plusieurs */}
        <BtChamps db={db} Rd={Rd} type={type} f={f} upd={upd} avec={{ dePlace: true, deRang: true }} lecture={lecture} />{/* 0.103.0-alpha.1 : état et emplacement des bouteilles ; seules les bouteilles sur pointes se dégorgent */}
        {sansD ? null : <BtDegorgeNotice db={db} Rd={Rd} f={f} />}
        <BtCaissesLibereesNotice db={db} Rd={Rd} f={f} lotId={f.sourceLotId} n={num(f.nb) + btEcartTotal({ ecartees: btEcartsNorm(f.ecartees || []).ecartees || [] })} sens="avance" />
        <CF k="nb" label={sousType === TRANSVASAGE_SOUS_TYPE ? 'Flacons vidés (dégorgés)' : sansD ? 'Flacons finis' : 'Flacons dégorgés'} help={Rd.tir[f.sourceLotId] ? `Stock : ${fmt(Rd.tir[f.sourceLotId].nb)} flacons — ils sortent du stock mais restent tracés.` : ''}><NI entier value={f.nb} onChange={(v) => upd({ nb: v })} />{lecture || sansD ? null : <BtDegorgeTout db={db} Rd={Rd} f={f} upd={upd} />}</CF>
        {sansD ? null : <DegEcartees f={f} upd={upd} lecture={lecture} />}{/* 0.104.0-alpha.1 : bouteilles écartées par motif */}
        {sousType === TRANSVASAGE_SOUS_TYPE ? <TransvasageChamps db={db} Rd={Rd} f={f} upd={upd} lecture={lecture} /> : null}{/* 0.104.0-alpha.1 : flacons remplis d'un transvasage */}
        {sansD ? null : <><CF k="prepUses" group label="Liqueur d’expédition utilisée"><PrepUsesEditor db={db} Rd={Rd} uses={f.prepUses} onChange={(v) => upd({ prepUses: v })} types={['liqueur_exp']} /></CF>
        <DegDepot db={db} Rd={Rd} f={f} upd={upd} lecture={lecture} />{/* 0.170.0-alpha.1 : dépôt gardé dans une cuve à lies ou envoyé en distillerie */}
        <DegDoseRetenue db={db} Rd={Rd} f={f} upd={upd} lecture={lecture || !!old} />{/* 0.180.0-alpha.1 : dose retenue à la dégustation du lot */}
        <DegLiqueur db={db} Rd={Rd} f={f} upd={upd} lecture={lecture} /></>}{/* 0.104.0-alpha.1 : liqueur par bouteille (dose ⇄ mL) */}
        <CF k="lignes" group label="Bouchon, muselet… (avec n° de lot fournisseur)" replieTel={(f.lignes || []).filter((l) => l.produitId).length}><LignesEditor {...lignesProps} qualif={null} vol={0} hideDose cats={['sec', 'oeno', 'aux']} /></CF>
        {sousType === TRANSVASAGE_SOUS_TYPE ? <TransvasageArrivee db={db} f={f} upd={upd} old={old} lecture={lecture} /> : null}{/* 0.165.0-alpha.1 : nouveau lot fini, ou lot fini existant du même lot de tirage */}
        {emplacements(db).some((e) => !e.masque) && !(sousType === TRANSVASAGE_SOUS_TYPE && f.versFiniId) ? <Field label="Emplacement des flacons finis" help="Facultatif : où ils sont rangés après l’opération." champ="finiPlaceId"><PlaceSelect value={f.finiPlaceId || ''} onChange={(v) => upd({ finiPlaceId: v })} vide="Sans emplacement" disabled={lecture} placeholder="Emplacement…" data-deg-place="" /></Field> : null}{/* 0.181.0-alpha.1 */}
        {sousType === TRANSVASAGE_SOUS_TYPE && f.versFiniId ? <G><CF k="dosageGL" label="Dosage (g/L)"><NI value={f.dosageGL} onChange={(v) => upd({ dosageGL: v })} placeholder="facultatif" /></CF><div /></G> : <><G n={3}><CF k="code" label="Code du lot fini"><TI value={f.code} onChange={(v) => upd({ code: v })} /></CF><CF k="designation" label="Désignation"><TI value={f.designation} onChange={(v) => upd({ designation: v })} placeholder={sansD ? 'Pétillant naturel…' : 'Brut – dégorgé…'} /></CF>{sansD ? <div /> : <CF k="dosageGL" label="Dosage (g/L)"><NI value={f.dosageGL} onChange={(v) => upd({ dosageGL: v })} placeholder="facultatif" /></CF>}</G>
        <CodifCode db={db} Rd={Rd} type={type} f={f} upd={upd} old={old} /></>}
        <CF k="equipementIds" label="Équipements utilisés" bare compte={(f.equipementIds || []).length}><Eq db={db} catId={cat.id} date={f.date} value={f.equipementIds} onChange={(v) => upd({ equipementIds: v })} /></CF>{/* 0.115.0-alpha.1 : replié par défaut */}
      </>); }
      case 'casse': { const natS = (cat && cat.sortie) || (old && old.sortie && old.sortie.nature) || 'casse'; /* 0.103.0-alpha.1 : casse, prélèvement, vente ou cession sur lattes */ return (<>
        <SortieSourceChamps db={db} Rd={Rd} f={f} upd={upd} sauf={old && old.id} />{/* 0.105.0-alpha.1 : lot sur lattes ou lot fini */}
        {f.sourceKind === 'fini' || f.sourceKind === 'hab' ? null : <><DegFormatChamp Rd={Rd} f={f} upd={upd} />
        <BtChamps db={db} Rd={Rd} type={type} f={f} upd={upd} avec={{ deStade: true, dePlace: true, deRang: true }} lecture={lecture} /></>}
        <G><CF k="nb" label={natS === 'prelevement' ? 'Flacons prélevés' : natS === 'vente' ? 'Flacons vendus ou cédés' : 'Flacons cassés'} help={f.sourceKind !== 'fini' && f.sourceKind !== 'hab' && Rd.tir[f.sourceLotId] ? `Sur lattes à cette date : ${fmt(Rd.tir[f.sourceLotId].nb)} flacons.` : ''}><NI entier value={f.nb} onChange={(v) => upd({ nb: v })} /></CF><CF k="motif" label={natS === 'casse' ? 'Motif' : 'Précisions'} help={natS === 'prelevement' ? 'Facultatif : dégustation du comité, analyse au laboratoire, œnothèque…' : natS === 'vente' ? 'Facultatif : conditions de la vente ou de la cession.' : 'Facultatif : casse au remuage, flacon défectueux, chute d’une palette…'}><TI value={f.motif} onChange={(v) => upd({ motif: v })} /></CF></G>
        {natS === 'vente' ? <G><Field label="Destinataire (partenaire)" champ="sortieDestinataireId"><ApporteurSelect value={f.sortieDestinataireId || ''} onChange={(v) => upd({ sortieDestinataireId: v })} /></Field><Field label="Document d’accompagnement (n°)" help="DAE, DSA ou bon de livraison." champ="sortieRef"><TI value={f.sortieRef || ''} onChange={(v) => upd({ sortieRef: v })} /></Field></G> : null}
        {btOK && f.sourceKind !== 'fini' && f.sourceKind !== 'hab' ? <BtAutres db={db} Rd={Rd} type={type} f={f} setF={setF} lignesB={builtM} sim={sim} lecture={lecture} principalKo={!!built.error} RdDe={RdDe} pieces={pieces} setPieces={setPieces} /> : null}
      </>); }
      default: return null;
    }
  };
  // droits (identifiants activés) : saisie dans le module de l'opération (ou Opérations), correction d'une opération validée
  const ecrit = !secu || niveauModule(db, uid, moduleDeType(type, f)) === 'ecriture' || niveauModule(db, uid, 'ops') === 'ecriture';
  const regEnCours = !!(old && ((old.type === 'apport' && old.pesee && !old.pesee.valide) || (old.type === 'pressurage' && old.marc && !old.marc.valide))); // registre du pressoir : pas encore validé
  const regValide = !!(old && ((old.type === 'apport' && old.pesee && old.pesee.valide) || (old.type === 'pressurage' && old.marc && old.marc.valide)));
  const liee = !!(old && lieEst(old) && lieOrigine(db, old)); // 0.102.0-alpha.1 : opération créée par une autre (transfert lié, lies récupérées) → consultation seule
  const lecture = (secu && (old ? !(ecrit && (peut(db, uid, 'modifier') || regEnCours)) : !ecrit)) || liee;
  if (lecture && !old && !prevId) return <Sheet title={`${cat.label || OP_LABELS[type]}`} onClose={onClose} footer={<Btn kind="primary" onClick={onClose}>Fermer</Btn>}><Notice tone="bad" title="Droits insuffisants">Votre profil « {profilNom(db, uid)} » ne permet pas de saisir cette opération ({moduleNom(moduleDeType(type, f))} en consultation). Demandez à un administrateur.</Notice></Sheet>;
  const tracePar = old && (old.saisiPar || old.modifiePar) ? <div className="text-xs text-ink2" data-saisi-par="">{old.saisiPar ? `Saisie par ${utilisateurNom(db, old.saisiPar)}${old.saisiLe ? ` le ${fmtDateHeure(old.saisiLe)}` : ''}` : ''}{old.modifiePar ? `${old.saisiPar ? ' · ' : ''}corrigée par ${utilisateurNom(db, old.modifiePar)}${old.modifieLe ? ` le ${fmtDateHeure(old.modifieLe)}` : ''}` : ''}</div> : null;
  return (
    <FormSheet avis={!built.error && !ligne && pv && pv.ok ? [...(pv.alerts || []).map((a) => a.motif), ...(pv.warnings || [])] : null} readOnly={lecture} title={ligne ? `Valeurs propres — ${ligne.titre || cat.label || OP_LABELS[type]}` : prevId ? `À réaliser — ${cat.label || OP_LABELS[type]}` : tel && !lecture && !old && gOps.length <= 1 ? cat.label || OP_LABELS[type] : `${lecture ? 'Opération' : gOps.length > 1 ? 'Corriger la saisie groupée' : old ? 'Modifier l’opération' : 'Nouvelle opération'} — ${cat.label || OP_LABELS[type]}`} sub={ligne ? 'Ce que vous changez ici ne vaut que pour ce contenant ; le reste continue de suivre le premier contenant.' : prevId ? `Planifiée pour le ${fmtDate(plan0 ? plan0.date : f.date)} · sans effet sur les stocks tant qu’elle n’est pas validée.` : (cat.aide || OP_HELP[type])} onClose={fermer} onSave={valider} wide
      saveLabel={ligne ? '✓ Appliquer à ce contenant' : estMulti ? `${old ? 'Enregistrer' : '✓ Valider'} (${builtM.length + 1})` : lotsP.length ? `✓ Valider (${lotsP.length + 1})` : old ? 'Enregistrer' : '✓ Valider'} saveTitle={old || ligne ? undefined : 'L’opération est faite : les stocks et la traçabilité sont mis à jour.'}
      secondary={<>{ligne || old || (!prevId && !moduleActif(db, 'previsions')) ? null : <Btn onClick={planifier} title="Garder l’opération dans la liste « À réaliser » : aucun effet sur les stocks, fiche imprimable pour les opérateurs, validation plus tard avec les valeurs réelles.">{prevId ? 'Enregistrer (à réaliser)' : '📋 Planifier (à réaliser)'}</Btn>}
        {suivantOK ? <Btn onClick={() => valider(true)} title="Enregistre ce lot puis rouvre le formulaire pour le lot suivant : date, opérateurs, liqueur, dosage et matières sèches sont gardés." data-lot-suivant="">✓ Valider et lot suivant</Btn> : null}</>}
      extraFooter={ligne ? null : <Btn kind="ghost" className="mr-auto" onClick={() => openFiche(estMulti ? [{ kind: 'draft', type, f: fSeul(), editId }, ...builtM.map((x) => ({ kind: 'draft', type, f: x.g, editId: x.a.editId || null }))] : [prevId && plan0 ? { kind: 'prev', id: prevId } : { kind: 'draft', type, f, editId }])} title="Fiche d’enregistrement pré-remplie à imprimer pour les opérateurs">🖨 Fiche à remplir</Btn>}>
      {liee ? <LieeNotice op={old} onClose={onClose} /> : null}{/* 0.102.0-alpha.1 */}
      {old && !ligne ? <TitreOpNotice op={old} onClose={onClose} /> : null}{/* 0.186.0-alpha.1 : titre de mouvement relié */}
      {lecture && !liee ? <Notice tone="info" title="Consultation">Votre profil « {profilNom(db, uid)} » ne permet pas de {old ? 'corriger une opération validée' : 'valider cette opération'} : les valeurs sont affichées sans pouvoir être enregistrées.</Notice> : null}
      {tracePar}
      {!old && !ligne && Array.isArray(f.lignes) && f.portionId ? <PlanPrefillNotice catId={cat.id} f={f} onApply={(l) => upd({ lignes: l })} /> : null}
      {!old && f.ia ? <IaPrerempliNotice ia={f.ia} /> : old && old.ia ? <div className="mb-2"><IaTrace ia={old.ia} /></div> : null /* 0.49.0-alpha.1 : formulaire prérempli par l'IA, opération proposée par l'IA (S4) */}
      {prevId ? <Notice tone="info" title="Opération à réaliser">Après l’opération, corrigez avec les valeurs réelles relevées (sur la fiche remplie, par exemple) puis « ✓ Valider ». « Enregistrer (à réaliser) » la garde en attente.</Notice> : null}
      <FormCfgCtx.Provider value={cfgv}>
      {nMasques || !lecture ? <div className="cf-barre">
        {nMasques ? <button type="button" className="linkish" onClick={() => setTout(!tout)} aria-pressed={tout}>{tout ? 'Cacher les champs masqués' : `Afficher tous les champs (${nMasques} masqué${nMasques > 1 ? 's' : ''})`}</button> : null}
        {!lecture && (!secu || niveauModule(db, uid, 'params') === 'ecriture') ? <button type="button" className="linkish" onClick={() => setCfgEd(true)} title="Choisir les champs affichés, obligatoires, leurs valeurs par défaut, et ajouter vos propres champs">⚙ Personnaliser ce formulaire</button> : null}
      </div> : null}
      <ChampsPerso defs={persoD} tous={persoOp} f={f} upd={upd} type={type} planifier={planifOK} />
      {OPS_AVEC_HEURE.includes(type) && !estMulti ? <CFLibre k="heure" rempli={!!f.heure}><OpHeureChamp f={f} upd={upd} lecture={lecture} /></CFLibre> : null}{/* 0.196.0-alpha.1 : heure d'une opération saisie seule */}
      {body()}
      <PcCompteCase type={type} f={f} upd={upd} old={old} lecture={lecture} />{/* 0.138.0-alpha.1 : compte du client */}
      {ligne ? null : <RpSaisieNotice type={type} f={f} Rd={Rd} />}{/* 0.177.0-alpha.1 : réserve de propriété */}
      {multiOK ? <OpAutres db={db} Rd={Rd} type={type} f={f} setF={setF} lignesB={builtM} sim={sim} perso={fcfg.allege ? formulaireAllegeRetirer(fcfg).perso : fcfg.perso /* 0.201.0-alpha.1 : le tableau des autres contenants ne suit pas le rangement du niveau */} lecture={lecture} titre={titreM(f.portionId)} principalKo={!!built.error} RdDe={RdDe} pieces={pieces} setPieces={setPieces} onDetail={(a) => setDetail(a.cle)} /> : null}{/* 0.99.0-alpha.1 : la même opération dans d'autres contenants */}
      {regValide && !lecture ? <Field champ="motif" label={`Motif de la correction (${old.type === 'apport' ? 'registre des pesées' : 'carnet de pressoir'})`} help="Obligatoire si vous changez ce qui est inscrit au registre ; gardé au journal du pressoir."><TI value={f.motifRegistre || ''} onChange={(v) => upd({ motifRegistre: v })} placeholder="ex. erreur de saisie du poids" data-motif-registre="" /></Field> : null}
      <ChampsPerso defs={persoF} tous={persoOp} f={f} upd={upd} type={type} planifier={planifOK} />
      {VIN_CREE.includes(type) || VIN_APRES.includes(type) ? <CF k="vin" label="Stade et couleur du vin" bare><VinFields type={type} f={f} upd={upd} Rd={Rd} /></CF> : null}
      <ChampsPlusBloc />{/* 0.201.0-alpha.1 : champs repliés et champs ajoutés repliés réunis */}
      {old && !ligne && !lecture && !regValide ? <EcrSuivi kind="op" id={old.id} date={old.date} /> : old && !ligne ? <EcrChip kind="op" id={old.id} /> : null}{/* 0.191.0-alpha.1 : corrections gardées, motif */}
      <CF k="operateurs" label="Opérateur(s)" bare><OperateursPicker value={f.operateurs} onChange={(v) => upd({ operateurs: v })} label={<>{champEffectif(fcfg, type, 'operateurs').libelle || 'Opérateur(s)'}{champEffectif(fcfg, type, 'operateurs').obligatoire ? <CfReq /> : null}</>}
        help={champEffectif(fcfg, type, 'operateurs').aide || `${prevId ? 'Qui réalise l’opération' : 'Qui a fait l’opération (ou, si vous la planifiez, qui doit la faire)'} : une ou plusieurs personnes${(db.settings.operateurObligatoire || champEffectif(fcfg, type, 'operateurs').obligatoire) && !old ? ' — obligatoire pour valider' : ''}. Liste : Paramètres › Société & opérateurs.`} /></CF>
      <RegExChampsOp type={type} sousType={sousType} f={f} upd={upd} />{/* 0.189.0-alpha.1 */}
      <CF k="notes" label="Notes"><TA value={f.notes} onChange={(v) => upd({ notes: v })} placeholder="Observations (facultatif)" /></CF>
      {ligne ? null : <CF k="docs" group label="Documents joints (fiche remplie, bon, bulletin d’analyse, photo…)" replieTel={old ? docsOf(db, 'op', old.id).length : prevId && plan0 ? docsOf(db, 'prev', prevId).length : pieces.length}
        help={old ? null : prevId && plan0 ? 'Joints à l’opération à réaliser : ils passent sur l’opération dès sa validation.' : `Rattachés à l’opération dès « ✓ Valider »${moduleActif(db, 'previsions') ? ' (ou à l’opération à réaliser avec « 📋 Planifier »)' : ''} ; formulaire fermé sans enregistrer : ils sont retirés.`}>
        {(() => { const ids = type === 'entree_mout' ? moutOnglets(f).map((p) => p.id) : []; const gen = ids.length ? (d) => !d.partId || !ids.includes(d.partId) : undefined; // entrée de moûts : documents des partenaires dans leur onglet (0.34.0-alpha.1)
          return old ? <DocsPanel cible={{ type: 'op', id: old.id }} kind="op" locked={isLocked(db, old.date)} filtre={gen} /> : prevId && plan0 ? <DocsPanel cible={{ type: 'prev', id: prevId }} kind="op" filtre={gen} /> : <DocsAttente items={pieces} onChange={setPieces} filtre={(d) => !d.ligneCle && (!gen || gen(d))} />; })()}
      </CF>}
      </FormCfgCtx.Provider>
      {cfgEd ? <FormulaireEditor catId={cat.id} type={type} onClose={() => setCfgEd(false)} /> : null}
      {(() => { const y = detail ? builtM.find((x) => x.a.cle === detail) : null; if (!y) return null; // 0.99.0-alpha.1 : détail d'un autre contenant (fiche empilée)
        return <OpFormSaisie key={detail} type={cat.id} ligne={{ g: y.g, titre: titreM(y.a.portionId, RdDe(y.g.date)), old: y.old, exclus, onValide: (g2) => setF((x) => ({ ...x, multi: (x.multi || []).map((a) => (a.cle === detail ? { ...opMultiSansCaches(db, type, fcfg, opMultiDepuisForm(db, type, x, a, g2, Rd, false, RdDe(g2.date)), g2, RdDe(g2.date)), cle: a.cle } : a)) })) }} onClose={() => setDetail(null)} />; })()}
      {lotsPlusOK && detailLot ? (() => { const y = builtP.find((q) => q.x.cle === detailLot); if (!y) return null; return <OpFormSaisie key={detailLot} type={cat.id} ligne={{ g: y.g, titre: `Lot ${builtP.indexOf(y) + 2}${y.g.code ? ` · ${y.g.code}` : ''}`, old: null, exclus: [], onValide: (g2) => setF((x) => ({ ...x, lotsPlus: (x.lotsPlus || []).map((a) => (a.cle === detailLot ? { ...a, g: g2 } : a)) })) }} onClose={() => setDetailLot(null)} />; })() : null}
      {old || ligne ? null : <div className="help">« ✓ Valider » enregistre l’opération réalisée (stocks mis à jour){moduleActif(db, 'previsions') ? ' ; « 📋 Planifier » la met dans la liste « À réaliser » sans toucher aux stocks' : ''}.</div>}
      {built.error ? <div className="text-sm text-ink2">{old ? 'Pour enregistrer : ' : ligne ? 'Pour appliquer : ' : 'Pour valider : '}{built.error}{old || ligne || !moduleActif(db, 'previsions') ? '' : ' — vous pouvez déjà la planifier.'}</div> : ligne ? null : <PreviewBox pv={pv} reunion={[...((pv && pv.ok && pv.reunion) || []), ...reunionM].some((c) => c.mode !== 'sous_lot')} />}
      {estMulti && !built.error ? <div data-op-multi-resume={builtM.length + 1}><Notice tone="info">{estBt ? <><span>{`${builtM.length + 1} opérations seront enregistrées, une par lot.`}</span> <span>L’aperçu ci-dessus est celui du premier lot.</span></> : estMouv ? <><span>{`${builtM.length + 1} mouvements seront enregistrés, un par ligne.`}</span> <span>L’aperçu ci-dessus est celui du premier mouvement.</span></> : <><span>{`${lignesM.length + 1} opérations seront enregistrées, une par contenant.`}</span> <span>L’aperçu ci-dessus est celui du premier contenant.</span></>}{(() => { const D = lignesDates([f, ...builtM.map((x) => x.g)]); return D.n > 1 ? <span data-op-multi-dates={D.n}>{` Dates : du ${fmtDate(D.du)} au ${fmtDate(D.au)}.`}</span> : null; })()}{builtM.some((x) => x.b.error) ? <span> Des lignes restent à compléter.</span> : null}</Notice></div> : null}
      {(() => { const al = opCouleurAlerte(db, Rd, cat.id, f); return al ? <div data-op-couleur-alerte={al.lots.join(' ')}><Notice tone="warn">{al.msg}</Notice></div> : null; })()}
      {(() => { const al = opPhaseAlerte(db, Rd, cat.id, f); return al ? <div data-op-phase-alerte={al.lots.join(' ')}><Notice tone="warn">{al.msg}</Notice></div> : null; })()}{/* 0.95.0-alpha.2 : opération d'une autre phase que le stade du lot (non bloquant) */}
      <OrdreSaisieNotice Rd={Rd} type={type} catId={cat.id} f={f} />{/* 0.204.0-alpha.1 (audit L4-18, L6c-22) : ordre des opérations, vin d’un client mélangé (jamais un refus) */}
      <BioAlerteSaisie Rd={Rd} f={f} autres={estMulti ? builtM.map((x) => { const RL = RdDe(x.g.date); return { f: x.g, Rd: RL, titre: titreM(x.g.portionId, RL) || x.g.code || '' }; }) : null} titre={estMulti ? titreM(f.portionId, Rd) || f.code || '' : ''} />{/* 0.147.0-alpha.1 : certificat bio du fournisseur ; 0.174.0-alpha.1 : liqueurs et levains compris */}
      <FictifOpAlerte Rd={Rd} type={type} f={f} prevId={prevId} />{/* 0.180.0-alpha.1 : volume d’un projet d’assemblage ou d’une opération à réaliser entamé (jamais un refus) */}
      <HygCuveAlerte Rd={Rd} type={type} f={f} />{/* 0.182.0-alpha.1 : cuve nettoyée avec un produit non autorisé pour ce vin (jamais un refus) */}
      <ReserveAlerteOp Rd={Rd} type={type} f={f} />{/* 0.176.0-alpha.1 : vin bloqué en réserve entamé (jamais un refus) */}
      {(() => { const al = catAlertes(db, Rd, type, { ...f, sousType }); return al.length ? <div data-cat-alertes={al.map((x) => x.type).join(' ')}><Notice tone="warn" title="Catégorie du vin">{al.map((x) => <div key={x.type + x.msg}>{x.msg}</div>)}</Notice></div> : null; })()}{/* 0.204.0-alpha.1 : catégorie, TAV et étiquetage (jamais un refus) */}
      {(() => { const al = aciditeAlerte(db, Rd, cat.id, f, old ? old.id : ''); return al ? <div data-acidite-alerte={al.pratique}><Notice tone="warn" title="Pratiques qui s’excluent">{al.msg}</Notice></div> : null; })()}{/* 0.95.0-alpha.2 (audit OP08) */}
      {!old && !prevId && ROUGE_SORTIES_CATALOGUE.includes(cat.id) ? <div data-rouge-transfert=""><Notice tone="info">{cat.id === 'ecoulage' ? 'Aucune vendange encuvée sur cette cuve : l’écoulage est saisi comme un transfert (le vin garde son lot). Pour créer le lot de goutte et recaler le volume estimé, encuvez la vendange dans Pressoir › Encuvage & écoulage.' : 'Aucune vendange encuvée sur cette cuve : le pressurage des marcs est saisi comme un transfert (le vin garde son lot). Pour créer le lot de presse et recaler le volume estimé, encuvez la vendange dans Pressoir › Encuvage & écoulage.'}</Notice></div> : null}{/* 0.70.0-alpha.1 : opération d'une autre couleur de vin (non bloquant) */}
      {!isTransfer && !built.error && !estMouv && pv && pv.ok && (pv.reunion || []).length ? <ReunionCuveBox cands={pv.reunion} choix={f.reunionCuves} onChange={(v) => upd({ reunionCuves: v })} lecture={lecture} /> : null}{/* 0.70.0-alpha.1 : réunion au versement */}
      {!built.error && estMouv && reunionM.length ? <ReunionCuveBox cands={reunionM} choix={f.reunionCuves} onChange={(v) => upd({ reunionCuves: v })} lecture={lecture} /> : null}{/* 0.102.0-alpha.1 : une réunion par cuve de destination */}
      {!built.error && !ligne ? <LiesNotice pv={pv} lies={estMulti ? liesM : null} /> : null}
      {!built.error && pv && !pv.ok && pv.msg && !estMulti && !ligne ? <div data-apercu-refus=""><Notice tone="warn">{pv.msg}</Notice></div> : null}
      {!built.error && pv && pv.ok && pv.cuveAuto ? <CuveAutoNotice ca={(pv.reunion || []).length ? { plans: [], ignores: pv.cuveAuto.ignores || [] } : pv.cuveAuto} /> : null}{/* 0.64.0-alpha.1 */}
      {!built.error && !lecture && !ligne ? <div data-champ="depassement"><DepassementBox deps={estMulti && sim && sim.ok ? sim.deps : deps} R={estMulti && sim && sim.ok ? sim.R : pv && pv.R} motif={motifDep} setMotif={setMotifDep} /></div> : null}
      {!built.error && built.spec && !lecture && !ligne && moduleActif(db, 'hygiene') ? <HygControlesNotices spec={built.spec} editId={editId} pv={pv} /> : null}
    </FormSheet>
  );
}
