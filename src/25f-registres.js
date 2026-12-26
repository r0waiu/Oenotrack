/* ============ REGISTRES JUSTES ET IMPRIMABLES (0.187.0-alpha.1) ============
   Lot 1 de l'audit de la traçabilité et des registres (docs/audit-tracabilite/RAPPORT.md) : les flacons finis et leurs expéditions entrent
   dans « Entrées et sorties » et « Sorties de cave », avec leur destinataire et leur document ; un registre s'imprime avec sa page de garde,
   ses totaux et ses mentions. Rien dans la base : tout se calcule d'après les opérations et l'état rejoué.

     regMouvements(db, R, ok) → lignes d'« Entrées et sorties » : { date, seq, nature, detail, lot, volL, kg, nb, flL, stock (REG_STOCKS),
       tiers, doc, cuve, site } ;
       volL = vin en cuve seulement (sa somme = stock de clôture − stock d'ouverture) ; nb et flL (litres) = flacons, signés ;
       stock « lattes » ou « finis » : la somme de nb par stock = la variation de ce stock ;
     regSorties(db, R, ok) → lignes de « Sorties de cave » : vin en vrac, envois en distillerie, flacons expédiés ou sortis ;
     regDocument(db, { op | hab, exp, ref, nature }) → nature et n° du document ; regTotaux(id, titres, lignes) ; regMentions(db, o).
   Une expédition de cartons est comptée une seule fois, à sa date : ni l'habillage ni la mise en carton ne sortent rien par eux-mêmes. */
const REG_STOCKS = { lattes: 'Flacons sur lattes', finis: 'Flacons finis' };
// ce que sont ces registres, dit à l'écran et sur chaque impression (choix de l'exploitation : « outil de préparation, dit clairement »)
const REG_MENTION = 'Œnotrack prépare vos registres : il ne remplace pas une comptabilité matières informatisée déclarée à la douane.';
// registres qui servent à la douane : expérimentaux tant que l'approbation n'est pas dans le code (16yb, « registresDouaniers »)
const REG_EXP_ID = 'registresDouaniers';
const REG_DOUANIERS = ['entrees_sorties', 'sorties', 'apports', 'enrichissement', 'transvasements', 'mises', 'stocks', 'bilan', 'bilan_liqueurs', 'reserve_champagne',
  // 0.189.0-alpha.1 : registres à présenter
  'comptes_produits', 'manipulations', 'acidite', 'detention', 'cuvees_mousseux', 'conditionnement', 'coupages', 'sous_produits', 'travail_facon', 'vci' /* 0.204.0-alpha.1 */];
const REG_MENTION_EXP = 'Document expérimental : à vérifier avant tout usage officiel.';
const regExperimental = (id) => REG_DOUANIERS.includes(String(id || '').replace(/-.*$/, '')) && docExpEstExperimental(REG_EXP_ID);
const regNomFichier = (id, nom) => (regExperimental(id) ? docExpNomFichier(REG_EXP_ID, nom) : nom);
const regLot = (db, R, id) => ((R && R.lots && R.lots[id]) || lotById(db, id) || {}).code || '';
const regPrep = (R, id) => ((R && R.preps && R.preps[id]) || {}).code || '';
const regPartenaire = (db, id) => (id ? (((db.apporteurs || []).find((a) => a && a.id === id)) || {}).nom || '' : '');
const regFlux = { entree: 'Entrée de moût / vin', ajout: 'Ajout de préparation', perte: 'Perte', prelevement: 'Prélèvement pour préparation', jaugeage: 'Écart de jaugeage', tirage: 'Vin mis en flacons (tirage)', sortie: 'Sortie de cave' };
const regFluxNature = (f) => (f.ajoutDe === 'enrichissement' ? ENR_MOTIF : f.recup ? 'Lies et bourbes récupérées (sorties du lot)' : f.lies ? 'Lies et bourbes récupérées (cuve à lies)' : f.kind === 'entree' && f.remise ? 'Remise en cercle (vin remis en cuve)' : f.bourbes ? 'Bourbes d’un marc (gardées ou envoyées)' : f.depot ? 'Dépôt de dégorgement récupéré' : f.envoi ? 'Envoi direct en distillerie' : f.kind === 'tirage' && f.mise ? 'Vin mis en flacons (mise)' : regFlux[f.kind] || f.kind);
// nom d'une opération dans un registre : « Reprise de stock (externes) » (nom d'origine d'avant 0.95) dit en clair
function regOpNom(o) {
  const n = opNom(o); if (o && o.type === 'casse' && o.finiId && /sur lattes/.test(n)) return 'Casse de flacons';
  if (!o || o.type !== 'reprise' || o.sousType || !/externes/.test(n)) return n;
  const x = receptionOrigineDe(o); return x === 'depart' ? 'Stock de départ' : x === 'retour' ? 'Retour d’un stockage extérieur' : x === 'achat' ? 'Réception de vin' : 'Entrée de stock';
}
const REG_CIBLES = { contenant: 'Contenant', equipement: 'Équipement', local: 'Local ou zone' };
const regCibleType = (t) => REG_CIBLES[t] || t || '';

/* ---------- cuve et site d'un mouvement ---------- */
const regSiteDe = (db, contId) => { const c = (db.contenants || []).find((x) => x && x.id === contId); return c && c.siteId ? siteName(db, c.siteId) : ''; };
const regSiteUnique = (db) => ((db.sites || []).length === 1 ? db.sites[0].nom : '');
// contenants d'une opération qui touchent un lot : celui d'où il part (sens < 0) ou celui où il arrive
function regContenants(op, R, lotId, entree) {
  if (!op) return []; const ids = new Set(); const P = (pid) => { const p = pid && R.pinfo && R.pinfo[pid]; if (p && p.contenantId && (!lotId || p.lotId === lotId)) ids.add(p.contenantId); };
  if (entree) {
    (op.fractions || []).forEach((f) => { if (f && f.lotId === lotId && f.contenantId && num(f.volL) > 0) ids.add(f.contenantId); });
    (op.lots || []).forEach((l) => { if (l && l.lotId === lotId && l.contenantId) ids.add(l.contenantId); });
    if (!ids.size && (op.type === 'reprise' || op.type === 'entree_mout') && op.contenantId) ids.add(op.contenantId);
  }
  if (!ids.size) { P(op.portionId); P(op.sourcePortionId); (op.sources || []).forEach((s) => s && P(s.portionId)); }
  if (!ids.size && op.lotId === lotId) { if (op.contenantId) ids.add(op.contenantId); else if (op.destId) ids.add(op.destId); }
  return [...ids];
}
const regConts = (db, ids) => ({ cuve: ids.map((c) => contName(db, c)).join(' + '), site: uniq(ids.map((c) => regSiteDe(db, c)).filter(Boolean)).join(' + ') || regSiteUnique(db) });
const regPlace = (db, id) => { const e = id && (db.emplacements || []).find((x) => x && x.id === id); return e ? { cuve: '', site: (e.siteId && siteName(db, e.siteId)) || regSiteUnique(db) } : { cuve: '', site: regSiteUnique(db) }; };

/* ---------- document d'un mouvement : nature et n° ---------- */
const REG_DOC_RE = /^\s*(DAES?|DSA|DAA|MVV|BL|CMR|bon|facture)\b/i;
const regDocRef = (ref, nature) => { const r = String(ref || '').trim(); const n = String(nature || '').trim(); if (!r) return n && !/^sans document$/i.test(n) ? n : n ? 'Sans document' : ''; if (REG_DOC_RE.test(r)) return r; return n && !/^sans document$/i.test(n) ? `${n} ${r}` : `Référence ${r}`; };
function regTitre(t) { if (!t) return ''; const ty = (tmType(tmTypeDe(t)) || {}).label || String(t.type || '').toUpperCase(); return t.statut === 'depose' && t.reference ? `${ty} ${t.reference} (${t.numero})` : `${ty} ${t.numero} (brouillon)`; }
const regChampDoc = (op) => { const c = (Array.isArray(op && op.champs) ? op.champs : []).find((x) => x && x.id === 'odocument'); return c ? champValeurTexte(c) : ''; };
// 0.204.0-alpha.1 (audit L5-23) : n° de titre saisi à la main différent de celui du titre déposé → { saisi, titre } ; seul celui du titre s'imprime
const REG_TITRE_RE = /^\s*(DAES?|DSA|DAA|MVV)\b/i;
const regTitreDe = (db, x) => (x.op ? tmDeOp(db, x.op.id) : x.hab && (!x.exp || habExpeditions(x.hab).length < 2) ? tmDeHab(db, x.hab.id) : null);
function regDocumentEcart(db, x) {
  const t = regTitreDe(db, x); const ref = String(x.ref || '').trim(); if (!t || t.statut !== 'depose' || !t.reference || !ref) return null; const r = regDocRef(ref, x.nature || (x.op ? regChampDoc(x.op) : ''));
  return REG_TITRE_RE.test(r) && ![t.numero, t.reference].filter(Boolean).some((n) => ref.includes(n)) ? { saisi: r, titre: regTitre(t), reference: t.reference } : null;
}
// x : { op, hab, exp (expédition), ref, nature } ; le titre de mouvement relié d'abord, puis la référence saisie
function regDocument(db, x) {
  const t = regTitreDe(db, x); const tt = regTitre(t); if (tt && regDocumentEcart(db, x)) return tt;
  const r = regDocRef(x.ref, x.nature || (x.op ? regChampDoc(x.op) : '')); const dit = t && (!String(x.ref || '').trim() || [t.numero, t.reference].filter(Boolean).some((n) => String(x.ref).includes(n)));
  return tt ? [tt, dit ? '' : r].filter(Boolean).join(' · ') : r;
}
const regRef = (op) => String((op && op.ref) || (op && op.sortie && op.sortie.ref) || '').trim() || moutRefs(op || {}).join(' / ');

/* ---------- flacons : mouvements des deux stocks (sur lattes, finis) ---------- */
// flacons d'un dégorgement : { nb, volL (vidés), nbF, volF (obtenus) }
function regDegorgement(db, o) {
  if (estTransvasage(o) && transvasageNbApres(o) > 0) return { nb: num(o.nb), volL: num((o.transvasage || {}).volAvantL), nbF: transvasageNbApres(o), volF: transvasageVolApres(o) };
  const f = finiDe(db, opFiniId(o)); const p = f && finiPropre(db, f); const L = (p && p.formats[0] && num(p.formats[0].L)) || num(o.volBouteilleL) || 0.75; const v = num(o.nb) * L; return { nb: num(o.nb), volL: v, nbF: num(o.nb), volF: v };
}
const regTiersOp = (db, o) => String(o.destinataire || '').trim() || regPartenaire(db, o.sortie && o.sortie.destinataireId) || regPartenaire(db, o.compte && o.compte.partenaireId);
// expéditions de toutes les mises en carton : une ligne par expédition, à sa date
function regExpeditions(db, ok) {
  return (db.habillages || []).filter((h) => h && h.type === 'carton').flatMap((h) => { const f = habillageFini(db, h); const L = finiContenance(f);
    return habExpeditions(h).map((e) => ({ e, h, f, date: e.date || h.date || '', nb: Math.round(num(e.nb)), L })); }).filter((x) => x.nb > 0 && ok(x.date))
    .map((x) => ({ ...x, tiers: String(x.e.destinataire || '').trim() || regPartenaire(db, x.h.compte && x.h.compte.partenaireId), doc: regDocument(db, { hab: x.h, exp: x.e, ref: x.e.ref }) }));
}
const regNatureFlacons = (f) => ({ inventaire_plus: 'Flacons ajoutés à l’inventaire', inventaire: 'Flacons manquants à l’inventaire', ecart: 'Flacons écartés au dégorgement', prelevement: 'Flacons prélevés', vente: 'Flacons vendus ou cédés', destruction: 'Flacons détruits' }[f.nature] || 'Flacons cassés');

function regMouvements(db, R, ok) {
  const out = []; const P = {}; (db.ops || []).forEach((o) => { if (o) P[o.id] = o; }); const lc = (id) => (id ? regLot(db, R, id) : '');
  const add = (date, seq, x) => out.push({ date, seq, nature: '', detail: '', lot: '', volL: null, kg: null, nb: null, flL: null, stock: '', tiers: '', doc: '', cuve: '', site: '', opId: '', lotId: '', finiId: '', habId: '', ...x });
  // 0.189.0-alpha.1 : opId, lotId, finiId, habId = ce qui a produit la ligne (ouvrir l’opération, comptes par produit)
  Object.values(R.raisins || {}).forEach((r) => { if (!ok(r.date)) return; const o = P[r.id] || {};
    add(r.date, num(o.seq), { nature: 'Pesée de vendange', detail: [apportCepageTexte(db, r), qLabel(r.qualifId), r.cruId ? cruName(db, r.cruId) : '', o.pesee && o.pesee.num ? `pesée n° ${regNum(o)}` : '', peseeRefusee(o) ? 'refusée' : ''].filter(Boolean).join(' · '), kg: num(r.kg), tiers: regPartenaire(db, r.apporteurId), doc: regDocRef(o.ref, o.ref ? 'Bon' : ''), site: regSiteUnique(db), opId: r.id }); });
  // vin en cuve et flacons sortis, ajoutés ou vidés : mouvements de l'état rejoué
  (R.flows || []).forEach((f) => { if (!ok(f.date)) return; const o = P[f.opId] || {}; const flacons = f.kind === 'casse' || f.kind === 'remise';
    if (flacons) { const h = o.habId ? habDe(db, o.habId) : null; const fini = f.finiId ? finiDe(db, f.finiId) : null; const nb = Math.round(num(f.nb)) * (f.L > 0 ? 1 : -1); if (!nb) return;
      add(f.date, num(o.seq), { nature: f.kind === 'remise' ? 'Remise en cercle (flacons vidés)' : regNatureFlacons(f), detail: [h ? h.code : fini ? fini.code : '', f.motif || ''].filter(Boolean).join(' · '), lot: lc(f.lotId), nb, flL: f.L, stock: f.finiId ? 'finis' : 'lattes', tiers: f.kind === 'casse' && f.L < 0 && f.nature !== 'ecart' ? regTiersOp(db, o) : '', doc: f.kind === 'casse' && f.nature !== 'ecart' ? regDocument(db, { op: o, ref: regRef(o) }) : '', ...regPlace(db, f.finiId ? '' : o.dePlace), opId: f.opId, lotId: f.lotId || '', finiId: f.finiId || '' }); return; }
    const entree = f.kind === 'entree'; const cs = regConts(db, regContenants(o, R, f.lotId, entree));
    const envoi = f.envoi ? liesEnvoisDirects(o)[0] : null;
    const tiers = envoi ? String(envoi.envoiDist.destinataire || '').trim() : f.kind === 'sortie' ? regTiersOp(db, o) : entree && f.mout ? uniq(moutPartenaires(o).map((p) => regPartenaire(db, p.apporteurId)).filter(Boolean)).join(' + ') || regPartenaire(db, o.apporteurId) : entree && f.reprise && !f.lies && !f.remise ? regPartenaire(db, o.apporteurId) : '';
    const doc = envoi ? regDocRef(envoi.envoiDist.ref, envoi.envoiDist.document) : f.kind === 'sortie' || (entree && (f.mout || (f.reprise && !f.lies && !f.remise))) ? regDocument(db, { op: o, ref: regRef(o) }) : '';
    add(f.date, num(o.seq), { nature: regFluxNature(f), detail: f.typeId ? lbl(db, 'typesPerte', f.typeId) : f.prepId ? regPrep(R, f.prepId) : f.kind === 'sortie' ? [regOpNom(o), f.motif || ''].filter(Boolean).join(' · ') : '', lot: lc(f.lotId), volL: f.L, tiers, doc, ...cs, opId: f.opId, lotId: f.lotId || '' }); });
  // flacons produits, reçus et dégorgés
  (db.ops || []).forEach((o) => { if (!o || !ok(o.date)) return; const seq = num(o.seq) + 1e-6;
    if (o.type === 'tirage' && num(o.nbBouteilles) > 0) { const mise = estMise(o); const src = uniq((o.sources || []).map((s) => (s && ((R.pinfo || {})[s.portionId] || {}).contenantId) || (s && s.contenantId)).filter(Boolean));
      add(o.date, seq, { nature: mise ? 'Flacons obtenus (mise)' : 'Flacons obtenus (tirage)', ...(tirageParPrestataire(o) ? { detail: tiragePrestaTexte(db, o), tiers: tiragePrestaNom(db, o) } : {}) /* 0.200.0-alpha.1 */, lot: lc(o.lotId), nb: num(o.nbBouteilles), flL: tirageVolFormats(tirageFormatsDe(o)), stock: mise ? 'finis' : 'lattes', ...regConts(db, src), opId: o.id, lotId: o.lotId || '', finiId: mise ? opFiniId(o) || '' : '' }); }
    if (o.type === 'degorgement') { const d = regDegorgement(db, o); const code = (finiDe(db, opFiniId(o)) || o.lotFiniSpec || {}).code || ''; const t = estTransvasage(o);
      if (d.nb > 0) add(o.date, seq, { nature: 'Dégorgement (flacons pris sur lattes)', detail: [code, t ? 'transvasage' : ''].filter(Boolean).join(' · '), lot: lc(o.sourceLotId), nb: -d.nb, flL: -d.volL, stock: 'lattes', ...regPlace(db, o.dePlace), opId: o.id, lotId: o.sourceLotId || '' });
      if (d.nbF > 0) add(o.date, seq + 1e-6, { nature: 'Dégorgement (flacons obtenus)', detail: [code, t ? 'transvasage' : ''].filter(Boolean).join(' · '), lot: lc(o.sourceLotId), nb: d.nbF, flL: d.volF, stock: 'finis', site: regPlace(db, o.dePlace).site, opId: o.id, lotId: o.sourceLotId || '', finiId: opFiniId(o) || '' }); }
    if (o.type === 'reprise' && !estRemise(o)) { const L = receptionFlacons(o); const x = { lot: lc(o.lotId), tiers: regPartenaire(db, o.apporteurId), doc: regDocument(db, { op: o, ref: regRef(o) }), ...regPlace(db, o.placeId) };
      [['lattes', receptionSurLattes(L)], ['finis', receptionFinis(L)]].forEach(([stock, S]) => { const nb = receptionNb(S); if (nb > 0) add(o.date, seq, { nature: 'Flacons reçus', detail: [regOpNom(o), S.every((y) => y.format) ? receptionTexte(S) : ''].filter(Boolean).join(' · '), nb, flL: receptionVolL(S) || nb * DRM_BOUTEILLE_L, stock, ...x, opId: o.id, lotId: o.lotId || '', finiId: stock === 'finis' ? opFiniId(o) || '' : '' }); }); } });
  // flacons expédiés en cartons
  regExpeditions(db, ok).forEach((x) => add(x.date, 1e12, { nature: 'Expédition de flacons', detail: [x.h.code, (x.f || {}).code, x.e.nbCartons ? `${fmt(x.e.nbCartons)} carton(s)` : ''].filter(Boolean).join(' · '), lot: x.f ? lc(x.f.sourceLotId) : '', nb: -x.nb, flL: -x.nb * x.L, stock: 'finis', tiers: x.tiers, doc: x.doc, ...regPlace(db, ''), habId: x.h.id, lotId: (x.f || {}).sourceLotId || '', finiId: (x.f || {}).id || '' }));
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.seq - b.seq));
}
// somme des flacons d'un stock (contrôle : égale à sa variation)
const regVariation = (M, stock) => sum(M.filter((x) => x.stock === stock), (x) => x.nb);

/* ---------- sorties de cave ---------- */
// lot fait (surtout) de rebêches : un sous-produit, jamais du « vin en vrac » (0.204.0-alpha.1, audit L5-10)
const regEstRebeche = (db, R, lotId) => { if (!lotId) return false; const f = drmFractionLot(db, R, lotId); return !!f && fracRole(db, f) === 'rebeche'; };
// lignes { date, seq, op, nature, qui, lot, designation, cuve, site, volL, nb, flL, motif, tiers, ref, doc, notes }
function regSorties(db, R, ok) {
  const out = []; const qui = (o) => operateursNoms(db, o.operateurs); const fluxDe = new Map(); (R.flows || []).forEach((f) => { if (f.kind === 'casse' && f.L < 0) fluxDe.set(f.opId, [...(fluxDe.get(f.opId) || []), f]); }); const lot = (id) => (R.lots || {})[id] || lotById(db, id) || {};
  const ajout = (o, x) => out.push({ id: `op:${o.id}:${out.length}`, type: o.type, sousType: o.sousType || '', lotId: '', finiId: '', date: o.date, seq: num(o.seq), op: regOpNom(o), nature: 'Vin en vrac', qui: qui(o), lot: '', designation: '', cuve: '', site: '', volL: null, nb: null, flL: null, motif: '', tiers: '', ref: '', doc: '', notes: o.notes || '', ...x });
  (db.ops || []).forEach((o) => { if (!o || !ok(o.date)) return;
    if (o.type === 'sortie') { const pi = (R.pinfo || {})[o.portionId] || {}; const l = lot(pi.lotId); ajout(o, { lotId: pi.lotId || '', nature: lotEstLies(l) ? 'Lies, bourbes et dépôts' : regEstRebeche(db, R, pi.lotId) ? 'Rebêches' : 'Vin en vrac', lot: l.code || '', designation: l.designation || '', ...regConts(db, pi.contenantId ? [pi.contenantId] : []), volL: num(o.volL), motif: o.motif || '', tiers: regTiersOp(db, o), ref: (regDocumentEcart(db, { op: o, ref: regRef(o) }) || {}).reference || o.ref || '', doc: regDocument(db, { op: o, ref: regRef(o) }) }); }
    if (o.type === 'casse') { const h = o.habId ? habDe(db, o.habId) : null; const f = o.finiId ? finiDe(db, o.finiId) : null; const l = lot(o.finiId ? (f || {}).sourceLotId : o.sourceLotId); const fl = (fluxDe.get(o.id) || [])[0]; if (!fl || !(num(fl.nb) > 0)) return;
      ajout(o, { lotId: (o.finiId ? (f || {}).sourceLotId : o.sourceLotId) || '', finiId: o.finiId || '', sortie: fl.nature || 'casse', nature: o.finiId ? (h ? (h.type === 'carton' ? 'Flacons en cartons' : 'Flacons habillés') : 'Flacons finis') : 'Flacons sur lattes', lot: l.code || '', designation: [h ? h.code : f ? f.code : '', (h || f || l).designation || ''].filter(Boolean).join(' · '), ...regPlace(db, o.finiId ? '' : o.dePlace), nb: num(fl.nb), flL: -fl.L, motif: [btSortieNom(fl.nature && fl.nature !== 'inventaire_plus' ? fl.nature : 'casse'), o.motif || ''].filter(Boolean).join(' : '), tiers: regTiersOp(db, o), ref: regRef(o), doc: regDocument(db, { op: o, ref: regRef(o) }) }); }
    if (o.type === 'degorgement') { const fl = (fluxDe.get(o.id) || []).find((x) => x.nature === 'ecart'); if (fl) { const l = lot(o.sourceLotId); ajout(o, { lotId: o.sourceLotId || '', sortie: 'ecart', nature: 'Flacons sur lattes', lot: l.code || '', designation: l.designation || '', ...regPlace(db, o.dePlace), nb: num(fl.nb), flL: -fl.L, motif: btSortieNom('ecart') }); } } });
  distDirects(db, R, (o) => ok(o.date)).forEach((x) => x.lots.forEach((s) => { const l = lot(s.lotId); const e = x.d.envoiDist || {}; ajout(x.op, { lotId: s.lotId, sortie: 'envoi', nature: 'Lies, bourbes et dépôts', lot: l.code || '', designation: l.designation || '', ...regConts(db, regContenants(x.op, R, s.lotId, false)), volL: num(s.volL), motif: 'Prestations viniques (envoi direct)', tiers: e.destinataire || '', ref: e.ref || '', doc: regDocRef(e.ref, e.document) }); }));
  regExpeditions(db, ok).forEach((x) => out.push({ id: `exp:${x.h.id}:${x.e.id}`, type: 'expedition', lotId: (x.f || {}).sourceLotId || '', finiId: (x.f || {}).id || '', date: x.date, seq: 1e12, op: 'Expédition de flacons', nature: 'Flacons en cartons', qui: qui(x.h), lot: x.f ? regLot(db, R, x.f.sourceLotId) : '', designation: [x.h.code, x.h.designation || (x.f || {}).designation || ''].filter(Boolean).join(' · '), ...regPlace(db, ''), volL: null, nb: x.nb, flL: x.nb * x.L, motif: x.e.nbCartons ? `${fmt(x.e.nbCartons)} carton(s)` : '', tiers: x.tiers, ref: x.e.ref || '', doc: x.doc, notes: x.h.notes || '' }));
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.seq - b.seq));
}

/* ---------- rappel d'un lot d'intrant : destinataires livrés ---------- */
// T : résultat de traceIntrant ; sorties de vin et de flacons des lots concernés depuis le premier ajout (pertes, casse et écarts d'inventaire exclus)
function regLivraisons(db, R, T) {
  const lots = {}; ((T && T.lots) || []).forEach((r) => { lots[r.lotId] = r.direct ? (r.apps || []).map((a) => a.date).sort()[0] || '' : ''; }); const finis = new Set(((T && T.finis) || []).map((f) => f.fini.id)); const debut = ((T && T.apps) || []).map((a) => a.date).filter(Boolean).sort()[0] || '';
  const livre = (x) => (x.type === 'casse' || x.type === 'degorgement' ? x.sortie === 'vente' || (x.sortie === 'prelevement' && !!x.tiers) : x.type !== 'sortie' || !(/^(perte|destruction)$/.test(x.sousType) || /perte|destruction|casse/.test(norm(x.motif || ''))));
  return regSorties(db, R, (d) => !debut || d >= debut).filter((x) => livre(x) && (x.finiId ? finis.has(x.finiId) : Object.prototype.hasOwnProperty.call(lots, x.lotId) && (!lots[x.lotId] || x.date >= lots[x.lotId])));
}
const regLivQte = (x) => (x.nb != null ? `${fmt(x.nb)} flacon(s)` : fmtL(x.volL));
const LIV_ENTETES = ['Date', 'Lot livré', 'Désignation', 'Destinataire', 'Document', 'Volume (hL)', 'Flacons'];

/* ---------- totaux et mentions d'un registre imprimé ou exporté ---------- */
// registres dont les volumes ne s'additionnent pas (même vin cité plusieurs fois, postes d'un bilan)
const REG_SANS_TOTAL = ['operations', 'intrants', 'enrichissement', 'stades', 'suivis', 'bilan', 'bilan_liqueurs', 'operateurs', 'stocks', 'comptes_produits', 'manipulations', 'detention', 'cuvees_mousseux', 'coupages', 'acidite'];
const REG_TOTAL_RE = /\((?:hL|L|kg)\)$|^Flacons$|^Cartons$/;
// 0.204.0-alpha.1 (audit L5-15) : volumes additionnés au dixième de litre (hL à trois décimales), jamais au litre ligne par ligne
const REG_HL3 = ['entrees_sorties', 'comptes_produits', 'sorties', 'sous_produits'];
const regHL = (id, litres) => (REG_HL3.includes(id) ? r3(num(litres) / 100) : r2(num(litres) / 100));
// pesée refusée ou annulée au registre des pesées : écrite, jamais comptée (audit L5-14)
const REG_PESEE_NON_COMPTEE_RE = /(^|· )(refusée|annulée)\b/;
const regTotalisable = (id, titre) => !REG_SANS_TOTAL.includes(id) && REG_TOTAL_RE.test(String(titre || ''));
// → [{ label, cells }] : une cellule par colonne ('' sans total) ; entrées, sorties et solde pour « Entrées et sorties » ; [] sans colonne à additionner
function regTotaux(id, titres, lignes) {
  const T = titres || []; const L0 = lignes || []; const iSt = id === 'pesees' ? T.indexOf('Statut') : -1; const exclue = (r) => iSt >= 0 && REG_PESEE_NON_COMPTEE_RE.test(String(r[iSt] || '')); const L = iSt >= 0 ? L0.filter((r) => !exclue(r)) : L0; const cols = T.map((h) => regTotalisable(id, h)); if (!cols.some(Boolean) || !L0.length) return [];
  const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0); const somme = (f, X) => T.map((h, j) => (cols[j] ? (REG_HL3.includes(id) ? r3 : r2)(sum(X || L, (r) => { const v = n(r[j]); return f && !f(v) ? 0 : v; })) : ''));
  if (id === 'entrees_sorties') return [{ label: 'Total des entrées', cells: somme((v) => v > 0) }, { label: 'Total des sorties', cells: somme((v) => v < 0) }, { label: 'Solde', cells: somme() }];
  if (L.length < L0.length) return [{ label: 'Total', cells: somme() }, { label: 'Refusées ou annulées', cells: somme(null, L0.filter(exclue)) }];
  return [{ label: 'Total', cells: somme() }];
}
const REG_ANNEE_RE = /ann[ée]e|mill[ée]sime/i;
// valeur d'une cellule telle qu'elle se lit et s'imprime (dates françaises, virgule décimale) ; les fichiers exportés gardent la valeur neutre
function regCellule(v, titre) {
  if (v == null || v === '') return ''; if (typeof v === 'number') return REG_ANNEE_RE.test(String(titre || '')) ? String(v) : fmt(v, Number.isInteger(v) ? 0 : /\(hL\)$/.test(String(titre || '')) && Math.abs(v * 100 - Math.round(v * 100)) > 1e-6 ? 3 : 2);
  const s = String(v); if (isoOK(s) && s.length === 10) return fmtDate(s); return s.replace(/(^|\s)(\d{4}-\d{2}-\d{2})(?=$|[\s,;.)])/g, (m, a, d) => (isoOK(d) ? `${a}${fmtDate(d)}` : m));
}
const REG_DATE_FR_RE = /^\d{2}\/\d{2}\/\d{4}$/;
const REG_CODE_RE = /^(?=.*\d)[A-Za-z0-9][A-Za-z0-9./-]{1,15}$/; // code de lot, campagne, n° de bon : jamais coupé en deux
// colonnes sans aucune valeur : non imprimées, et dites sous le tableau
// une colonne « Campagne » au même contenu sur toutes les lignes n'est pas répétée : campagne = cette valeur
function regColonnesUtiles(titres, lignes) { const ix = []; const vides = []; let campagne = ''; (titres || []).forEach((h, j) => { if (h === 'Campagne' && (lignes || []).length > 1 && lignes[0][j] && lignes.every((r) => r[j] === lignes[0][j])) { campagne = lignes[0][j]; return; } if (!(lignes || []).length || lignes.some((r) => r[j] !== '' && r[j] != null)) ix.push(j); else vides.push(h); }); return { ix, vides, campagne }; }
const regPeriodeTexte = (P) => { const x = P || {}; if (x.mode === 'tout' || (!x.du && !x.au)) return 'toutes les campagnes'; return `du ${x.du ? fmtDate(x.du) : '…'} au ${x.au ? fmtDate(x.au) : '…'}`; };
// mentions d'un registre : [[intitulé, valeur]] ; o : { titre, P, asOf (situation passée), aujourdhui, filtre }
function regMentions(db, o) {
  const e = db.entreprise || {}; const x = o || {}; const id = entrepriseIdentTexte(db); const L = [['Société', e.nom || '—']];
  if (String(e.adresse || '').trim()) L.push(['Adresse', String(e.adresse).replace(/\s*\n\s*/g, ', ').trim()]); if (id) L.push(['Identifiants', id]);
  L.push(['Registre', x.titre || '']); if (x.P) L.push(['Période', `${x.P.nom ? `campagne ${x.P.nom}, ` : ''}${regPeriodeTexte(x.P)}`]); if (x.asOf) L.push(['Situation au', fmtDate(x.asOf)]);
  L.push(['Site(s)', (db.sites || []).map((s) => s.nom).join(', ') || '—'], ['Édité le', fmtDate(x.aujourdhui || todayISO())]); return L;
}

/* ---------- n° de contrat d'achat de chaque livraison (0.204.0-alpha.1, audit L5-35) ---------- */
// { `${opération}|${ligne du moût ou ''}`: « n° interprofessionnel (n° du contrat) » } ; rien sans contrat
function regContrats(db, ok) {
  const out = {}; if (!caContrats(db).length) return out; const A = uniq((db.ops || []).filter((o) => o && ['apport', 'entree_mout', 'reprise'].includes(o.type) && isoOK(o.date) && (!ok || ok(o.date))).map((o) => caCampagneDe(o.date)));
  A.forEach((a) => { const T = caRattachement(db, a); T.contrats.forEach((c) => { const t = c.numeroInterpro ? `${c.numeroInterpro} (${c.numero})` : `${c.numero} (sans n° interprofessionnel)`; (T.par[c.id] || []).forEach((r) => { const k = `${r.opId}|${r.ligne === undefined ? '' : r.ligne}`; if (!(out[k] || '').includes(t)) out[k] = [out[k], t].filter(Boolean).join(' ; '); }); }); }); return out;
}

/* ---------- bilan matière d’une campagne (déplacé de 67-registres.jsx) ---------- */
function bilanOf(db, c) {
  const R0 = getR(db, addDays(c.debut, -1)); const R1 = getR(db, c.fin); // 0.58.0-alpha.2 : états rejoués gardés (l’interface ne modifie jamais une base en place)
  const fl = R1.flows.filter((f) => f.date >= c.debut && f.date <= c.fin); const by = (k, p) => sum(fl.filter((f) => f.kind === k && (!p || p(f))), (f) => f.L);
  const pertes = {}; fl.filter((f) => f.kind === 'perte' && !f.recup).forEach((f) => { pertes[f.typeId] = (pertes[f.typeId] || 0) + f.L; });
  const B = { c, ouv: R0.totalVol, entPress: by('entree', (f) => !f.reprise), entRep: by('entree', (f) => f.reprise && !f.lies) /* 0.102.0-alpha.1 : lies récupérées dans une cuve à lies = ni perte ni entrée pour la cave */, ajout: by('ajout', (f) => !f.depot), depot: by('ajout', (f) => f.depot) /* 0.170.0-alpha.1 : dépôts de dégorgement récupérés */, pertes, jaug: by('jaugeage', (f) => f.ajoutDe !== 'enrichissement'), enrich: by('jaugeage', (f) => f.ajoutDe === 'enrichissement') /* 0.204.0-alpha.1 */, prel: by('prelevement'), tir: by('tirage'), sortie: by('sortie'), clo: R1.totalVol };
  B.calc = B.ouv + B.entPress + B.entRep + B.ajout + B.depot + sum(Object.values(pertes)) + B.jaug + B.enrich + B.prel + B.tir + B.sortie; B.ecart = B.clo - B.calc;
  const inC = (o) => o.date >= c.debut && o.date <= c.fin; const ops = (t) => db.ops.filter((o) => o.type === t && inC(o));
  const rais = Object.values(R1.raisins).filter((r) => inC(r)); B.kgByCep = {}; rais.forEach((r) => { const rp = apportRepartition(r, r.kg); Object.keys(rp).forEach((c) => { B.kgByCep[c] = (B.kgByCep[c] || 0) + rp[c]; }); }); // 0.71.0-alpha.1 : complantation à parts égales
  B.kgRecus = sum(rais, (r) => r.kg); B.kgPresses = sum(ops('pressurage').flatMap((o) => o.charges), (x) => x.kg); B.lMout = sum(ops('pressurage').flatMap((o) => o.fractions), (x) => x.volL);
  B.bout = { ouv: sum(Object.values(R0.tir), (t) => t.nb), reprises: sum(ops('reprise'), (o) => o.nbBouteilles), tirees: sum(ops('tirage').filter((o) => !estMise(o)), (o) => o.nbBouteilles), degorgees: sum(ops('degorgement'), (o) => o.nb), fin: sum(Object.values(R1.tir), (t) => t.nb) };
  // 0.104.0-alpha.1 : les autres sorties (casse, bouteilles écartées, prélèvements, ventes sur lattes, remises en cercle, manquants) et les excédents d'inventaire comptent dans le bilan
  // 0.187.0-alpha.1 : flacons finis (sorties, écarts d'inventaire) et mises en flacons hors du stock sur lattes
  B.bout.autres = sum(fl.filter((f) => (f.kind === 'casse' && f.L < 0 && !f.fini) || (f.kind === 'remise' && !f.finiId)), (f) => num(f.nb)); B.bout.excedents = sum(fl.filter((f) => f.kind === 'casse' && f.L > 0 && !f.fini), (f) => num(f.nb));
  B.bout.calc = B.bout.ouv + B.bout.reprises + B.bout.tirees - B.bout.degorgees - B.bout.autres + B.bout.excedents; return B;
}
function bilanRows(db, B) {
  const rows = [['Stock d’ouverture', B.ouv, 'open'], ['Entrées de moût (pressurages)', B.entPress, 'plus'], ['Reprises de stock (vin)', B.entRep, 'plus'], ['Préparations ajoutées (levain, liqueur…)', B.ajout, 'plus']];
  if (B.enrich) rows.push([ENR_MOTIF, B.enrich, 'plus']);
  if (B.depot) rows.push(['Dépôts de dégorgement récupérés', B.depot, 'plus']);
  Object.keys(B.pertes).forEach((k) => rows.push([`Perte — ${lbl(db, 'typesPerte', k)}`, B.pertes[k], 'minus']));
  rows.push(['Écarts de jaugeage', B.jaug, B.jaug < 0 ? 'minus' : 'plus'], ['Vin prélevé pour préparations', B.prel, 'minus'], ['Sorties de cave (ventes en vrac, distillerie…)', B.sortie || 0, 'minus'], ['Vin mis en flacons (tirages)', B.tir, 'minus'], ['Stock de clôture calculé', B.calc, 'total'], ['Stock de clôture en cuverie', B.clo, 'total'], ['Écart de contrôle', B.ecart, 'check']);
  return rows.map(([label, v, kind]) => ({ label, v: r2(v), kind }));
}
