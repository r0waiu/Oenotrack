/* ============ OPÉRATIONS : lecture (lots, contenants, résumé) ============ */
// 0.129.0-alpha.1 : opConts et opLots sont dans le moteur (25-trace.js) — le rapport de traçabilité s'en sert hors de l'interface
// dose de chaque produit (0.29.0-alpha.1) : celle calculée au rejeu (R.apps), dans l'unité du produit (g/hL, mL/hL, kg/hL, L/hL)
const APPS_PAR_OP = new WeakMap();
const appsDeOp = (R, opId) => { const A = (R && R.apps) || []; let m = APPS_PAR_OP.get(A); if (!m) { m = new Map(); A.forEach((x) => { const L = m.get(x.opId); if (L) L.push(x); else m.set(x.opId, [x]); }); APPS_PAR_OP.set(A, m); } return m.get(opId) || []; };
/* ---------- résumé affiché dans la langue de l'interface (0.179.0-alpha.1) ----------
   Le résumé d'une opération mêle des mots fixes, des valeurs des listes d'origine et des données de l'exploitation (cuves, lots, crus,
   notes…). À l'écran (OpResume, opSummaryEcran), mots fixes et valeurs d'origine sont traduits, les données gardées telles quelles ;
   opSummary (registres, rapports, exports, résumé gardé d'une opération à réaliser) reste en français, inchangé. */
let OP_RESUME_LG = ''; // langue du résumé en cours ('' = français)
// 0.199.0-alpha.1 (audit n° 2, I-14) : formes trop courtes pour la table commune (« de {a} » traduirait n'importe quelle phrase) : ici seulement
const OP_RESUME_FORMES = {
  'lot {a}': { en: 'lot {a}' }, '{a} j': { en: '{a} d', es: '{a} d', it: '{a} g', de: '{a} T.', pt: '{a} d' },
  'de {a}': { en: 'from {a}', es: 'de {a}', it: 'da {a}', de: 'von {a}', pt: 'de {a}' }, 'vers {a}': { en: 'to {a}', es: 'a {a}', it: 'verso {a}', de: 'nach {a}', pt: 'para {a}' },
  '{a} en {b}': { en: '{a} in {b}', es: '{a} en {b}', it: '{a} in {b}', de: '{a} in {b}', pt: '{a} em {b}' },
  'bourbes {a} {b}': { en: 'must lees {a} {b}', es: 'fangos {a} {b}', it: 'fecce di mosto {a} {b}', de: 'Trub {a} {b}', pt: 'borras de mosto {a} {b}' },
  'dépôt {a} {b}': { en: 'deposit {a} {b}', es: 'depósito {a} {b}', it: 'deposito {a} {b}', de: 'Bodensatz {a} {b}', pt: 'depósito {a} {b}' },
  '{a} flacons manquants à l’inventaire': { en: '{a} bottles missing at stock-taking', es: '{a} botellas faltantes en el inventario', it: '{a} bottiglie mancanti all’inventario', de: '{a} Flaschen fehlen bei der Inventur', pt: '{a} garrafas em falta no inventário' } };
const rT = (m, v) => codifT0(OP_RESUME_LG ? (OP_RESUME_FORMES[m] || {})[OP_RESUME_LG] || traduire(m, OP_RESUME_LG) : m, v);
const rX = (t) => (OP_RESUME_LG && t ? traduireAffiche(t, OP_RESUME_LG) : t);
const rN = (t) => (OP_RESUME_LG && t ? tradNombres(String(t), OP_RESUME_LG) : t);
const rF = (...a) => rN(fmt(...a)); const rL = (v) => rN(fmtL(v));
// valeur d'une liste : traduite seulement si c'est celle d'origine d'Œnotrack (même identifiant, même libellé)
let OP_LISTES_ORIGINE = null; const opListesOrigine = () => OP_LISTES_ORIGINE || (OP_LISTES_ORIGINE = DEFAULT_LISTS());
const rO = (db, cle, id, label) => { const l = label !== undefined ? label : lbl(db, cle, id); if (!OP_RESUME_LG || !l) return l; const d = (opListesOrigine()[cle] || []).find((x) => x && x.id === id); return d && (d.label === l || d.court === l) ? traduire(l, OP_RESUME_LG) : l; };
const rS = (db, id, court) => rO(db, 'stades', id, court ? stadeCourt(db, id) : stadeLabel(db, id));
const rCo = (db, id) => rO(db, 'couleursVin', id, couleurLabel(db, id));
const rQ = (id) => { const l = qLabel(id); if (!OP_RESUME_LG) return l; const d = (opListesOrigine().qualifs || []).find((x) => x && x.id === id); return d && d.label === l ? traduire(l, OP_RESUME_LG) : l; };
let OP_MOTIFS_ORIGINE = null;
const rM = (db, op) => { const m = op.motif; if (!OP_RESUME_LG || !m) return m; OP_MOTIFS_ORIGINE = OP_MOTIFS_ORIGINE || new Set(DEFAULT_OPERATIONS().map((d) => d.motif).filter(Boolean)); return OP_MOTIFS_ORIGINE.has(m) ? traduire(m, OP_RESUME_LG) : m; };
// champs du formulaire : champs d'origine (libellé, valeurs proposées) traduits, champs ajoutés par l'exploitation gardés tels quels
let OP_CHAMPS_ORIGINE = null;
function rC(op, texteFr) {
  if (!OP_RESUME_LG || !texteFr) return texteFr;
  if (!OP_CHAMPS_ORIGINE) { OP_CHAMPS_ORIGINE = new Map(); Object.keys(FORMULAIRES_ORIGINE).forEach((k) => ((formulaireOrigine(k) || {}).perso || []).forEach((p) => { const x = OP_CHAMPS_ORIGINE.get(p.id) || { labels: new Set(), options: new Set() }; x.labels.add(p.label); (p.options || []).forEach((o) => x.options.add(o)); OP_CHAMPS_ORIGINE.set(p.id, x); })); }
  return (Array.isArray(op.champs) ? op.champs : []).filter((c) => c && c.journal !== false).map((c) => {
    const o = OP_CHAMPS_ORIGINE.get(c.id); const v0 = champValeurTexte(c); if (!v0) return ''; const v = c.type === 'ouinon' ? rX(v0) : [].concat(c.valeur).every((x) => o && o.options.has(x)) ? [].concat(c.valeur).map((x) => traduire(x, OP_RESUME_LG)).join(', ') : typeof c.valeur === 'number' ? rN(v0) : v0;
    const lab = o && o.labels.has(c.label) ? traduire(c.label, OP_RESUME_LG) : c.label; return `${lab}: ${v}`;
  }).filter(Boolean).join(' · ');
}
function opSummaryEcran(db, R, op, lg) { const l = lg || LANGUE; if (l === 'fr') return opSummary(db, R, op); const av = OP_RESUME_LG; OP_RESUME_LG = l; try { return opSummary(db, R, op); } finally { OP_RESUME_LG = av; } }
// résumé d'une opération à réaliser dans la langue de l'interface (0.196.0-alpha.1) : gardé en français dans la base, il est refait d'après le
// formulaire prévu ; formulaire incomplet (ou « après « X » du … ») : le texte gardé, traduit comme les autres textes de la page
function PrevResume({ p, vide = '—' }) {
  const { db } = useApp(); const lg = useLangue();
  const t = useMemo(() => { if (lg === 'fr' || !p || !p.resume || (p.f || {}).planifieDe) return '';
    try { const Rd = getR(db, isoOK(p.date) ? p.date : undefined); const b = buildSpec(p.type, clone(p.f || {}), db, Rd, null); return b && b.spec ? opSummaryEcran(db, Rd, b.spec, lg) : ''; } catch (e) { return ''; } }, [db, p, lg]);
  return t ? <span translate="no" data-prev-resume={lg}>{t}</span> : <span data-prev-resume="">{(p && p.resume) || vide}</span>;
}
function OpResume({ db, R, op }) { const lg = useLangue(); return <span translate="no" data-op-resume={lg}>{opSummaryEcran(db, R, op, lg)}</span>; }
const rPl = (db, p) => { const n = btPlaceNom(db, p); return p && emplacementChemin(db, p) ? n : rX(n); }; // 0.199.0-alpha.1 : un nom d'emplacement n'est jamais traduit
const lignesText = (db, lignes, R, opId) => (lignes || []).map((l) => { const p = prodOf(db, l.produitId); const a = arrOf(db, l.arrivageId); const ap = R && opId ? appsDeOp(R, opId).find((x) => x.produitId === l.produitId && (x.arrivageId || '') === (l.arrivageId || '')) : null; const dz = ap && ap.dose != null ? rN(doseTexte(ap.dose, p.unite)) : '';
  return `${p.nom || '?'} ${rF(l.qty, 2)} ${p.unite || ''}${dz ? ` (${dz})` : ''}${a.numLot ? ` (${rT('lot {a}', { a: a.numLot })})` : ''}`; }).join(' · ');
const pertesText = (db, pertes) => (pertes || []).map((p) => `${rO(db, 'typesPerte', p.typeId)} ${rL(p.volL)}${p.envoiDist ? ` ${rX(depotTexte(db, p))}` : ''}`).join(' · '); // 0.170.0-alpha.1 : envoi direct dit
// résumé + stade / couleur portés par l'opération
function opSummary(db, R, op) {
  const c = rC(op, champsTexte(op, true)); const t = opSummary1(db, R, op); const j = rX(jaugesTexte(db, op)); const tm = rX(tmOpTexte(db, op)); const cm = rN(entreesChampsTexte(op, true)); return [t, c, cm, j, tm].filter(Boolean).join(' · '); // 0.133.0-alpha.1 : titre de mouvement relié // + champs personnalisés (0.16.0-alpha.1), mesures de jaugeage (0.17.0-alpha.1)
}
function opSummary1(db, R, op) {
  const t = opSummary0(db, R, op); if (op.type === 'etape' || (!op.stade && !op.couleur)) return t;
  const v = [op.stade ? rT('stade : {a}', { a: rS(db, op.stade, true) }) : '', op.couleur && VIN_CREE.includes(op.type) && op.type !== 'entree_mout' ? rCo(db, op.couleur).toLowerCase() : ''].filter(Boolean).join(', ');
  return v ? `${t} · ${VIN_CREE.includes(op.type) ? v : `→ ${v}`}` : t;
}
function opSummary0(db, R, op) {
  const cn = (id) => contName(db, id); const pc = (pid) => (R.pinfo[pid] ? cn(R.pinfo[pid].contenantId) : '—');
  const L = lignesText(db, op.lignes, R, op.id); const parts = [];
  switch (op.type) {
    case 'apport': if (estVenteRaisins(op)) return [`${rF(venteRaisinsKg(op))} kg ${rX(apportCepageTexte(db, op))}`, op.parcelleId ? rT('parcelle {a}', { a: parcelleName(db, op.parcelleId) }) : op.cruId ? cruName(db, op.cruId) : '', rT('vendus à {a}', { a: venteAcheteurNom(db, op) || '?' }), op.ref ? rT('bon {a}', { a: op.ref }) : ''].filter(Boolean).join(' · '); /* 0.200.0-alpha.1 */ return [op.pesee && op.pesee.num ? rT('Pesée n° {a}', { a: op.pesee.num }) : '', `${rF(op.kg)} kg ${rX(apportCepageTexte(db, op))}`, op.parcelleId ? rT('parcelle {a}', { a: parcelleName(db, op.parcelleId) }) : '', op.cruId ? cruName(db, op.cruId) : rT('cru non renseigné'), op.apporteurId ? apporteurName(db, op.apporteurId) : '', rQ(op.qualifId), op.ref ? rT('bon {a}', { a: op.ref }) : '', op.pesee && hasNum(op.pesee.tap) ? rT('TAP {a} % vol.', { a: rF(op.pesee.tap, 1) }) : '', op.pesee && hasNum(op.pesee.pourritureAcide) ? rT('pourriture acide {a} %', { a: rF(op.pesee.pourritureAcide, 1) }) : ''].filter(Boolean).join(' · ');
    case 'entree_mout': return [(op.entrees || []).length > 1 ? rT('{a} de moûts ({b} moûts)', { a: rL(sum(op.entrees, (e) => e.volL)), b: op.entrees.length }) : rT('{a} de moûts ({b} moût)', { a: rL(sum(op.entrees, (e) => e.volL)), b: (op.entrees || []).length }), (op.entrees || []).map((e) => `${e.compartiment ? e.compartiment + ' ' : ''}${rO(db, 'cepages', e.cepageId)} ${rO(db, 'fractions', e.fractionId, fracLabel(db, e.fractionId)).toLowerCase()}${e.cruId ? ' ' + cruName(db, e.cruId) : ''}${e.millesime && e.millesime !== op.millesime ? ' ' + e.millesime : ''} ${qDef(e.qualifId).court}`).join(' / '), (op.partenaires || []).length > 1 ? moutPartenaires(op).map((p) => `${p.apporteurId ? apporteurName(db, p.apporteurId) : '—'}${p.ref ? ` (${p.ref})` : ''}`).join(' + ') : op.apporteurId ? apporteurName(db, op.apporteurId) : '', op.immat ? rT('citerne {a}', { a: op.immat }) : '', `→ ${(op.lots || []).map((l) => `${cn(l.contenantId)} (${l.code})`).join(', ')}`].filter(Boolean).join(' · ');
    case 'pressurage': return [op.marc && op.marc.num ? op.marc.enCours ? rT('Marc n° {a} (en cours)', { a: op.marc.num }) : rT('Marc n° {a}', { a: op.marc.num }) : '', `${rF(sum(op.charges, (c) => c.kg))} kg → ${rL(sum(op.fractions, (f) => f.volL))}`, (op.fractions || []).filter((f) => f.volL > 0).map((f) => `${rO(db, 'fractions', f.fractionId, fracLabel(db, f.fractionId))} ${rL(f.volL)} → ${cn(f.contenantId)}`).join(', '), marcBourbesVers(db, op) ? rT('bourbes {a} {b}', { a: rL(op.marc.bourbesL), b: rX(marcBourbesVers(db, op)) }) : ''].filter(Boolean).join(' · ');
    case 'debourbage': case 'soutirage': case 'transfert': parts.push(`${rL(op.volL)} : ${pc(op.portionId)} → ${cn(op.destId)}`); if ((op.pertes || []).length) parts.push(rT('pertes : {a}', { a: pertesText(db, distPertes(op)) })); if (L) parts.push(L); return parts.join(' · ');
    case 'intrant': return [pc(op.portionId), rM(db, op), L, (op.prepUses || []).map((u) => `${prepOf(R, u.prepId).code || '?'} ${rL(u.volL)}`).join(', '), op.enrichissement && hasNum(op.enrichissement.tap) && hasNum(op.enrichissement.tav) ? rT('TAP {a} → {b} % vol', { a: rF(op.enrichissement.tap, 1), b: rF(op.enrichissement.tav, 1) }) : ''].filter(Boolean).join(' · ');
    case 'froid': return [pc(op.portionId), op.tempC != null ? `${rF(op.tempC, 1)} °C` : '', op.jours ? rT('{a} j', { a: rF(op.jours) }) : '', L].filter(Boolean).join(' · ');
    case 'filtration': return [pc(op.portionId), rO(db, 'methodesFiltration', op.methodeId), L, (op.pertes || []).length ? rT('pertes : {a}', { a: pertesText(db, distPertes(op)) }) : ''].filter(Boolean).join(' · ');
    case 'suivi': if (estReserveOp(op)) return [pc(op.portionId), rX(reserveResume(db, op))].join(' · '); /* 0.176.0-alpha.1 */ return [pc(op.portionId), rM(db, op), op.densite != null && op.densite !== '' ? rT('densité {a}', { a: rF(op.densite, 3) }) : '', op.tempC != null && op.tempC !== '' ? `${rF(op.tempC, 1)} °C` : '', L].filter(Boolean).join(' · ');
    case 'sortie': return [rT('{a} sortis de {b}', { a: rL(op.volL), b: pc(op.portionId) }), rM(db, op), op.destinataire ? `→ ${op.destinataire}` : '', op.ref ? `doc. ${op.ref}` : ''].filter(Boolean).join(' · ');
    case 'jaugeage': return `${pc(op.portionId)} · ${rT('mesuré {a} ({b})', { a: rL(op.volMesure), b: rO(db, 'typesPerte', op.typeId) })}`;
    case 'assemblage': if (estRepliCuve(op)) return rX(repliResume(db, op)); /* 0.176.0-alpha.1 */ return [rT('{a} cuve(s) → {b}', { a: (op.sources || []).length, b: cn(op.destId) }), `${rL(sum(op.sources, (s) => s.volL))}`, (op.pertes || []).length ? rT('pertes : {a}', { a: pertesText(db, distPertes(op)) }) : '', L].filter(Boolean).join(' · ');
    case 'etape': { const be = (R.btEtapes || {})[op.id]; const nbB = hasNum(op.nb) ? num(op.nb) : be ? be.nb : 0; // 0.103.0-alpha.1 : étape sur des bouteilles (nombre, emplacements)
      if (be || hasNum(op.nb) || op.versPlace) return [(R.lots[op.lotId] || {}).code || '', nbB ? rT('{a} flacons', { a: rF(nbB) }) : '', op.format ? rX((tirageFormat(op.format) || {}).label || '') : '', op.newStade ? `→ ${rS(db, op.newStade)}` : '', op.dePlace ? rT('de {a}', { a: rPl(db, btPlaceChamp(op.dePlace)) }) : '', op.versPlace ? rT('vers {a}', { a: rPl(db, btPlaceChamp(op.versPlace)) }) : ''].filter(Boolean).join(' · ');
      return [`${(R.lots[op.lotId] || {}).code || ''} →`, op.newStade ? rS(db, op.newStade) : '', op.couleur ? rT('couleur : {a}', { a: rCo(db, op.couleur).toLowerCase() }) : '', op.newType ? rT('nature : {a}', { a: LOT_TYPES[op.newType] ? rX(LOT_TYPES[op.newType]) : op.newType }) : ''].filter(Boolean).join(' '); }
    case 'declassement': if (estRepli(op)) return rX(repliResume(db, op)); /* 0.176.0-alpha.1 */ return `→ ${rQ(op.qualifId)}${op.notes ? ` · ${op.notes}` : ''}`;
    case 'preparation': return [`${rX(PREP_TYPES[op.ptype])} ${op.code}`, `${rL(op.volL)}`, rQ(op.qualifId), L].filter(Boolean).join(' · ');
    case 'tirage': return [rT('{a} flacons', { a: rF(op.nbBouteilles) }), tirageSucreMixtion(db, op) != null ? rT('{a} g/L de sucre', { a: rF(tirageSucreMixtion(db, op), 1) }) : '', (op.prepUses || []).map((u) => prepOf(R, u.prepId).code).filter(Boolean).join(', '), tirageParPrestataire(op) ? rT(TIRAGE_PRESTA_PHRASE, { a: tiragePrestaNom(db, op) }) : '' /* 0.200.0-alpha.1 */, L].filter(Boolean).join(' · ');
    case 'casse': if (btInventaireAjout(op)) return [rT('{a} flacons en plus à l’inventaire', { a: rF(btInventaireAjout(op)) }), op.habId ? (habDe(db, op.habId) || {}).code || '' : '', op.inventaire.place ? rPl(db, op.inventaire.place) : '', op.format ? rX((tirageFormat(op.format) || {}).label || '') : '', L].filter(Boolean).join(' · '); /* 0.104.0-alpha.1 : excédent d'inventaire */
      return [rT(({ prelevement: '{a} flacons prélevés', vente: '{a} flacons vendus ou cédés', destruction: '{a} flacons détruits', inventaire: '{a} flacons manquants à l’inventaire' })[btSortieNature(db, op)] || '{a} flacons cassés', { a: rF(op.nb) }), op.habId ? (habDe(db, op.habId) || {}).code || '' : '' /* 0.165.0-alpha.1 : lot habillé ou carton */, op.sortie && op.sortie.destinataireId ? `→ ${((db.apporteurs || []).find((a) => a.id === op.sortie.destinataireId) || {}).nom || ''}` : '', op.sortie && op.sortie.ref ? `doc. ${op.sortie.ref}` : '', op.dePlace ? rPl(db, btPlaceChamp(op.dePlace)) : '', op.format ? rX((tirageFormat(op.format) || {}).label || '') : '', op.motif || '', L].filter(Boolean).join(' · '); // 0.88.0-alpha.1
    case 'degorgement': return [rT('{a} flacons', { a: rF(op.nb) }), btEcartTotal(op) ? rT('{a} écarté(s)', { a: rF(btEcartTotal(op)) }) : '', estTransvasage(op) ? `→ ${rX(transvasageFlaconsTexte(transvasageFormats(op)))}` : '' /* 0.104.0-alpha.1 */, op.format && op.format !== 'bouteille' ? rX((tirageFormat(op.format) || {}).label || '') : '', op.dePlace ? rPl(db, btPlaceChamp(op.dePlace)) : '', op.lotFiniSpec ? rT('→ lot fini {a}', { a: op.lotFiniSpec.code }) : !op.lotFiniId && op.versFiniId ? rT('→ ajoutés au lot fini {a}', { a: (finiDe(db, op.versFiniId) || op.versFiniSpec || {}).code || '' }) : '', (op.prepUses || []).map((u) => prepOf(R, u.prepId).code).filter(Boolean).join(', '), L, marcBourbesVers(db, op) ? rT('dépôt {a} {b}', { a: rL(op.depot.volL), b: rX(marcBourbesVers(db, op)) }) : ''].filter(Boolean).join(' · ');
    case 'reprise': if (estRemise(op)) return rT('{a} en {b}', { a: rX(remiseTexte(db, op)), b: cn(op.contenantId) }); /* 0.103.0-alpha.1 */ if (op.lie && op.lie.pour === 'lies') return rT('{a} en {b}', { a: rL(op.volL), b: cn(op.contenantId) }); /* 0.102.0-alpha.1 : lies récupérées */ return [num(op.nbBouteilles) > 0 ? rT('{a} flacons sur lattes', { a: rF(op.nbBouteilles) }) : rT('{a} en {b}', { a: rL(op.volL), b: cn(op.contenantId) }), rX(receptionOrigineTexte(op))].filter(Boolean).join(' · '); // 0.95.0-alpha.2 : origine
    default: return '';
  }
}
function opVolume(op) {
  switch (op.type) {
    case 'debourbage': case 'soutirage': case 'transfert': case 'sortie': return num(op.volL);
    case 'pressurage': return sum(op.fractions, (f) => f.volL);
    case 'assemblage': return sum(op.sources, (s) => s.volL);
    case 'jaugeage': return num(op.volMesure);
    case 'preparation': return num(op.volL);
    case 'reprise': return num(op.volL);
    case 'entree_mout': return sum(op.entrees, (e) => e.volL);
    default: return null;
  }
}
