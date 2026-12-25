/* ============ LIES ET BOURBES : RÉCUPÉRATION, FILTRATION, DISTILLERIE (0.170.0-alpha.1) ============
   Choix validés de l'exploitation : « Cuve à lies ou envoi direct » (carnet de pressoir et dégorgement compris), « Filtration des bourbes »,
   « Vider la cuve à lies en un geste », « Plusieurs cuves en un envoi ».
   1. DEVENIR D'UN DÉPÔT — chaque perte d'un mouvement, d'une filtration ou d'un assemblage, les bourbes d'un marc (op.marc.bourbesL) et le
      dépôt d'un dégorgement (op.depot.volL) ont trois devenirs : une perte (comme avant) ; une cuve à lies (recupId : opération liée de
      16je, un lot de lies par cuve) ; un envoi direct en distillerie (envoiDist), sans passer par une cuve.
      - pertes[i].envoiDist = { destinataire, ref?, document?, tav? } ; copie de secours op.envoisDist = [{ i, typeId, volL, … }] : une
        version antérieure qui corrige l'opération réécrit ses pertes sans envoiDist, la copie le rend ici ;
      - op.marc.bourbesRecup = { recupId } ou { envoiDist } (volume = marc.bourbesL) ;
      - op.depot = { volL, recupId } ou { volL, envoiDist }.
      Rejeu : un envoi direct est un flux « sortie » marqué envoi (jamais aussi une perte). Les fractions d'un marc sont des moûts débourbés :
      ses bourbes gardées ou envoyées entrent en plus (flux « entree » marqué bourbes) puis sortent du lot ; le dépôt d'un dégorgement était
      dans les flacons : flux « ajout » marqué depot, puis sortie. Sans devenir choisi, rien ne change.
   2. FILTRATION DES BOURBES — opération du catalogue filtration_bourbes (comportement « assemblage ») : le jus clair d'une ou plusieurs
      cuves à lies devient un lot versé dans une cuve de moût (réunion au versement de 0.70), le reste devient lies ou perte. Composition :
      celle des lots dont venaient les lies à cette date (R.liesJus) ; lignée : lot de lies → jus → lot de cuve.
   3. ENVOI EN DISTILLERIE — une opération « distillerie » (sortie de cave) par cuve, réunies par op.groupe (multi:distillerie), et un bon
      imprimable avec le détail par lot. Rien d'autre n'est gardé : le bon est relu dans les opérations. */

const DIST_CAT = 'distillerie';
const FILTR_BOURBES = 'filtration_bourbes';
const DIST_NOM_MAX = 100;
const DIST_REF_MAX = 60;
const DIST_DOCUMENTS = ['MVV', 'DAE', 'DSA', 'Document simplifié (droits acquittés)', 'Sans document'];
const DIST_NATURES = ['Vin', 'Lies', 'Bourbes'];
const DIST_DRM_OBS = 'Lies ou bourbes envoyées directement en distillerie (classement à vérifier)';

/* ---------- devenir d'un dépôt ---------- */
function distEnvoiNorm(e) {
  if (!e || typeof e !== 'object') return null;
  const t = (x, n) => String(x === undefined || x === null ? '' : x).trim().slice(0, n); const out = { destinataire: t(e.destinataire, DIST_NOM_MAX) };
  if (t(e.ref, DIST_REF_MAX)) out.ref = t(e.ref, DIST_REF_MAX); if (DIST_DOCUMENTS.includes(e.document)) out.document = e.document;
  if (hasNum(e.tav)) out.tav = num(e.tav); else if (t(e.tav, 20)) out.tavBrut = t(e.tav, 20);
  return out;
}
// pertes d'une opération, envoi direct relu dans la copie de secours quand une version antérieure les a réécrites
function distPertes(op) {
  const B = Array.isArray(op && op.envoisDist) ? op.envoisDist : [];
  return (Array.isArray(op && op.pertes) ? op.pertes : []).map((x, i) => {
    if (!x || typeof x !== 'object' || x.recupId || x.envoiDist) return x;
    const b = B.find((y) => y && num(y.i) === i && y.typeId === x.typeId && Math.abs(num(y.volL) - num(x.volL)) < 0.01); return b ? { ...x, envoiDist: distEnvoiNorm(b) } : x;
  });
}
const distEnvoiPerte = (op, i) => { const x = distPertes(op)[i]; return x && !x.recupId && x.envoiDist && num(x.volL) > 0 ? x.envoiDist : null; };
// dépôts d'une opération : [{ i, champ, typeId, volL, recupId, envoiDist, hors }] (hors : volume qui n'était compté dans aucun lot de la cave)
function liesDepots(op) {
  if (!op || lieEst(op) || op.cuveAuto) return [];
  if (op.type === 'pressurage') { const m = op.marc || {}; const r = m.bourbesRecup; if (!r || typeof r !== 'object' || op.sousType === 'encuvage' || !(num(m.bourbesL) > 0)) return []; return [{ i: 0, champ: 'bourbes', typeId: 'bourbes', volL: r2(num(m.bourbesL)), recupId: r.recupId ? String(r.recupId) : '', ...liesChoixChamp(r), envoiDist: r.recupId ? null : r.envoiDist || null, hors: true }]; }
  if (op.type === 'degorgement') { const r = op.depot; if (!r || typeof r !== 'object' || !(num(r.volL) > 0)) return []; return [{ i: 0, champ: 'depot', typeId: 'lies', volL: r2(num(r.volL)), recupId: r.recupId ? String(r.recupId) : '', ...liesChoixChamp(r), envoiDist: r.recupId ? null : r.envoiDist || null, hors: true }]; }
  if (!LIE_LIES_TYPES.includes(op.type)) return [];
  return distPertes(op).map((x, i) => (x && typeof x === 'object' && num(x.volL) > 0 ? { i, champ: `pertes.${i}`, typeId: x.typeId || '', volL: r2(num(x.volL)), recupId: x.recupId ? String(x.recupId) : '', ...liesChoixChamp(x), envoiDist: x.recupId ? null : x.envoiDist || null } : null)).filter(Boolean);
}
const liesEnvoisDirects = (op) => liesDepots(op).filter((d) => d.envoiDist);
const depotNorm = (r) => { if (!r || typeof r !== 'object') return null; if (r.recupId) return { recupId: String(r.recupId), ...liesChoixChamp(r) }; const e = distEnvoiNorm(r.envoiDist); return e ? { envoiDist: e } : null; };
// normalisation à l'enregistrement (opSave) : un seul devenir par dépôt, copie de secours, dépôt sans devenir retiré
function distSpecNorm(op) {
  if (!op) return;
  if (LIE_LIES_TYPES.includes(op.type) && Array.isArray(op.pertes)) {
    op.pertes = op.pertes.map((x) => { if (!x || typeof x !== 'object' || x.envoiDist === undefined) return x; const y = { ...x }; const e = x.recupId ? null : distEnvoiNorm(x.envoiDist); if (e) y.envoiDist = e; else delete y.envoiDist; return y; });
    const B = op.pertes.map((x, i) => (x && x.envoiDist ? { i, typeId: x.typeId || '', volL: num(x.volL), ...x.envoiDist } : null)).filter(Boolean); if (B.length) op.envoisDist = B; else delete op.envoisDist;
  }
  if (op.type === 'pressurage' && op.marc && op.marc.bourbesRecup !== undefined) { const r = num(op.marc.bourbesL) > 0 ? depotNorm(op.marc.bourbesRecup) : null; op.marc = { ...op.marc }; if (r) op.marc.bourbesRecup = r; else delete op.marc.bourbesRecup; }
  if (op.type === 'degorgement' && op.depot !== undefined) { const r = depotNorm(op.depot); if (r && num(op.depot.volL) > 0) op.depot = { volL: r2(num(op.depot.volL)), ...r }; else delete op.depot; }
}
// contrôles d'un dépôt → { msg, champ } ou null
function distControle(db, op) {
  if (op && op.type === 'degorgement' && op.depot && depotNorm(op.depot) && !(num(op.depot.volL) > 0)) return { msg: 'Indiquez le volume du dépôt récupéré (hL).', champ: 'depot.volL' };
  if (op && op.type === 'pressurage' && op.marc && depotNorm(op.marc.bourbesRecup)) {
    if (!(num(op.marc.bourbesL) > 0)) return { msg: 'Indiquez le volume des bourbes (hL).', champ: 'bourbes.volL' };
    if (!liesDeFractions(db, op, 1).length) return { msg: 'Indiquez d’abord les volumes des moûts : les bourbes gardent leur origine.', champ: 'bourbes.recupId' };
  }
  for (const d of liesDepots(op)) {
    const e = d.envoiDist; if (!e) continue;
    if (!String(e.destinataire || '').trim()) return { msg: 'Indiquez la distillerie destinataire.', champ: `${d.champ}.envoiDist.destinataire` };
    if (e.tavBrut || (hasNum(e.tav) && (num(e.tav) < 0 || num(e.tav) > 100))) return { msg: 'TAV : entre 0 et 100 % vol.', champ: `${d.champ}.envoiDist.tav` };
  }
  return null;
}
// lots d'un marc dont viennent ses bourbes : cuvée et tailles au prorata des volumes (rebêches seulement s'il n'y a qu'elles)
function liesDeFractions(db, op, vol) {
  const F = (Array.isArray(op.fractions) ? op.fractions : []).filter((f) => f && num(f.volL) > 0); const N = F.filter((f) => fracRole(db, f.fractionId) !== 'rebeche'); const L = N.length ? N : F; const t = sum(L, (f) => num(f.volL));
  return t > 0 ? L.map((f) => ({ lotId: f.lotId || '', volL: r2((vol * num(f.volL)) / t) })) : [];
}
// volume des flacons ouverts par un dégorgement (dégorgés et écartés) : le dépôt ne peut pas le dépasser
function depotControle(R, op) {
  if (!op || op.type !== 'degorgement' || !op.depot || !(num(op.depot.volL) > 0)) return null;
  const t = (R.tir || {})[op.sourceLotId]; const fm = tirFormatDe(t, op.format); const L = tirFormatL(t, fm, op.volBouteilleL, (R.tirVol || {})[op.sourceLotId]) || 0.75; const max = (num(op.nb) + btEcartTotal(op)) * L;
  return num(op.depot.volL) > max + 0.5 ? { msg: `Le dépôt récupéré (${fmtL(op.depot.volL)}) dépasse le contenu des flacons ouverts (${fmtL(max)}).`, champ: 'depot.volL' } : null;
}
// texte du devenir (journal, carnet de pressoir) ; cuve : nom du contenant, une donnée
function depotTexte(db, d) { return d.recupId ? `récupérés dans ${lieContNom(db, d.recupId)}` : d.envoiDist ? `envoyés en distillerie${d.envoiDist.destinataire ? ` (${d.envoiDist.destinataire})` : ''}${d.envoiDist.ref ? `, doc. ${d.envoiDist.ref}` : ''}` : ''; }
// marc dont les bourbes ont déjà un devenir, quand la cuve choisie contient une de ses fractions → op ou null
function bourbesDejaRecup(db, R, portionId) {
  const p = ((R || {}).portions || {})[portionId]; if (!p) return null; const A = new Set([p.lotId, ...((R.lots[p.lotId] || {}).parentIds || [])]);
  return (db.ops || []).find((o) => o && o.type === 'pressurage' && liesDepots(o).length && (o.fractions || []).some((f) => f && A.has(f.lotId))) || null;
}
const marcBourbesVers = (db, op) => { const d = liesDepots(op)[0]; return d ? depotTexte(db, d) : ''; };

/* ---------- destinataires ---------- */
// envois déjà enregistrés, du plus récent au plus ancien : [{ date, seq, destinataire, ref, document, transporteur, tav }]
function distDerniers(db) {
  const v = (o, id) => { const c = (Array.isArray(o.champs) ? o.champs : []).find((x) => x && x.id === id); return c ? c.valeur : ''; }; const L = [];
  (db.ops || []).forEach((o) => { if (!o) return;
    if (o.type === 'sortie' && o.sousType === DIST_CAT && String(o.destinataire || '').trim()) L.push({ date: o.date, seq: num(o.seq), destinataire: String(o.destinataire).trim(), ref: o.ref || '', document: v(o, 'odocument') || '', transporteur: v(o, 'otransporteur') || '', tav: v(o, 'otav') });
    else liesEnvoisDirects(o).forEach((d) => { if (d.envoiDist.destinataire) L.push({ date: o.date, seq: num(o.seq), destinataire: d.envoiDist.destinataire, ref: d.envoiDist.ref || '', document: d.envoiDist.document || '', transporteur: '', tav: d.envoiDist.tav }); }); });
  return L.sort((a, b) => (a.date === b.date ? b.seq - a.seq : a.date < b.date ? 1 : -1));
}
const distDernier = (db) => distDerniers(db)[0] || null;
// liste proposée : destinataires déjà utilisés (le dernier d'abord), puis les partenaires
function distDestinataires(db) {
  const vus = new Set(); const out = []; const add = (nom, sub) => { const k = norm(nom).trim(); if (!k || vus.has(k)) return; vus.add(k); out.push({ value: nom, label: nom, ...(sub ? { sub } : {}) }); };
  distDerniers(db).forEach((x) => add(x.destinataire)); (db.apporteurs || []).filter((a) => a && a.nom && !a.masque).map((a) => String(a.nom).trim()).sort(frCompareBase).forEach((n) => add(n)); return out;
}
const distEnvoiVide = (db) => { const d = distDernier(db); return { destinataire: d ? d.destinataire : '', ref: '', document: 'MVV', tav: '' }; };

/* ---------- cuves à lies ---------- */
// cuves qui contiennent un lot de lies : [{ contenantId, nom, portionId, lotId, code, volL, nature, origines }]
function liesCuves(db, R) {
  return Object.values((R && R.portions) || {}).filter((p) => p && p.vol > LIE_TOLERANCE_L && lotEstLies(R.lots[p.lotId])).map((p) => ({ contenantId: p.contenantId, nom: lieContNom(db, p.contenantId), portionId: p.id, lotId: p.lotId, code: (R.lots[p.lotId] || {}).code || '', volL: p.vol, nature: liesNature(db, p.lotId), origines: liesOrigines(db, R, p.lotId) })).sort((a, b) => frCompareNum(a.nom, b.nom));
}
const liesCuveDe = (db, R, cid) => liesCuves(db, R).find((x) => x.contenantId === cid) || null;
// nature du produit : « Bourbes » quand elles font plus de la moitié du volume récupéré, sinon « Lies »
function liesNature(db, lotId) {
  let b = 0; let t = 0; (db.ops || []).forEach((o) => { if (o && o.type === 'reprise' && o.lotId === lotId && lieEst(o) && o.lie.pour === 'lies') { t += num(o.volL); if (o.lie.typeId === 'bourbes') b += num(o.volL); } }); return t > 0 && b > t / 2 ? 'Bourbes' : 'Lies';
}
// lots dont viennent les lies d'un lot, volumes additionnés : [{ lotId, code, qualif, volL }]
function liesOrigines(db, R, lotId) {
  const m = {}; (((R || {}).liesApports || {})[lotId] || []).forEach((x) => { if (x && x.lotId && x.lotId !== lotId) m[x.lotId] = (m[x.lotId] || 0) + num(x.volL); });
  return Object.keys(m).map((id) => ({ lotId: id, code: ((R.lots[id] || (db.lots || []).find((l) => l && l.id === id)) || {}).code || '', qualif: (R.lots[id] || {}).qualif || '', volL: r2(m[id]) })).sort((a, b) => b.volL - a.volL);
}
// TAV proposé : dernière analyse du lot de lies, sinon celui du dernier envoi du même lot
function distTav(db, lotId, date) {
  const A = (db.analyses || []).filter((a) => a && a.lotId === lotId && (!date || !a.date || a.date <= date) && a.valeurs && hasNum(a.valeurs.tav)).sort((a, b) => (a.date < b.date ? 1 : -1)); return A.length ? num(A[0].valeurs.tav) : null;
}

/* ---------- envoi d'une ou de plusieurs cuves ---------- */
const DIST_MAX = 100;
// état du formulaire : tout le volume de chaque cuve à lies, dernier destinataire et transporteur, document MVV
function distEnvoiForm(db, R, contIds, date) {
  const C = liesCuves(db, R); const S = Array.isArray(contIds) ? C.filter((x) => contIds.includes(x.contenantId)) : C; const d = distDernier(db);
  return { date: date || todayISO(), destinataire: d ? d.destinataire : '', ref: '', document: 'MVV', transporteur: d ? d.transporteur || '' : '', notes: '', lignes: S.map((x) => { const t = distTav(db, x.lotId, date); return { contenantId: x.contenantId, volL: String(r2(x.volL)), tav: t === null ? '' : String(t).replace('.', ','), nature: x.nature }; }) };
}
// opérations d'un envoi → okr({ specs }) ou fail(msg, { champ: 'date' | 'destinataire' | 'lignes' | 'lignes.<i>.volL|tav|contenantId' })
function distEnvoiSpecs(db, s) {
  if (!s || !isoOK(s.date)) return fail('Date invalide.', { champ: 'date' });
  const dest = String(s.destinataire || '').trim().slice(0, DIST_NOM_MAX); if (!dest) return fail('Indiquez la distillerie destinataire.', { champ: 'destinataire' });
  const L = (Array.isArray(s.lignes) ? s.lignes : []).filter((x) => x && x.contenantId); if (!L.length) return fail('Choisissez au moins une cuve à lies.', { champ: 'lignes' });
  if (L.length > DIST_MAX) return fail(`Au plus ${DIST_MAX} cuves par envoi.`, { champ: 'lignes' });
  const R = getR(db, s.date); const defs = formulaireDe(db, DIST_CAT).perso; const specs = []; const vus = new Set();
  for (let i = 0; i < L.length; i += 1) {
    const x = L[i]; const nom = lieContNom(db, x.contenantId); const c = liesCuveDe(db, R, x.contenantId);
    if (vus.has(x.contenantId)) return fail(`${nom} figure deux fois dans l’envoi.`, { champ: `lignes.${i}.contenantId`, ligne: i }); vus.add(x.contenantId);
    if (!c) return fail(`${nom} ne contient pas de lies à cette date.`, { champ: `lignes.${i}.contenantId`, ligne: i });
    if (!(num(x.volL) > 0)) return fail(`${nom} : indiquez le volume envoyé (hL).`, { champ: `lignes.${i}.volL`, ligne: i });
    if (num(x.volL) > c.volL + VOL_TOLERANCE_L) return fail(`${nom} : volume supérieur au contenu de la cuve à cette date (${fmtL(c.volL)}).`, { champ: `lignes.${i}.volL`, ligne: i });
    if (String(x.tav === undefined || x.tav === null ? '' : x.tav).trim() && (!hasNum(x.tav) || num(x.tav) < 0 || num(x.tav) > 100)) return fail('TAV : entre 0 et 100 % vol.', { champ: `lignes.${i}.tav`, ligne: i });
    const v = r2(Math.min(num(x.volL), c.volL)); const fv = { odestination: 'Distillerie', onature: DIST_NATURES.includes(x.nature) ? x.nature : c.nature, otav: hasNum(x.tav) ? x.tav : '', odocument: DIST_DOCUMENTS.includes(s.document) ? s.document : '', otransporteur: String(s.transporteur || '').trim() };
    const champs = champsValeurs(defs, fv, formuleVarsStd('sortie', { volL: v }));
    specs.push({ titre: nom, spec: { type: 'sortie', sousType: DIST_CAT, date: s.date, portionId: c.portionId, volL: v, motif: 'Prestations viniques', destinataire: dest, ref: String(s.ref || '').trim().slice(0, DIST_REF_MAX), notes: String(s.notes || '').trim(), ...(Array.isArray(s.operateurs) && s.operateurs.length ? { operateurs: s.operateurs } : {}), ...(champs.length ? { champs } : {}) } });
  }
  return okr({ specs });
}
// enregistrement, tout ou rien (à appeler sur une copie : act) → okr({ ids, gid | '' })
function distEnvoyer(db, s, opts) {
  const r = distEnvoiSpecs(db, s); if (!r.ok) return r;
  if (r.specs.length === 1) { const x = opSave(db, r.specs[0].spec, null, opts); return x.ok ? okr({ ids: [x.op.id], gid: '' }) : fail(x.msg, { champ: x.champ === 'volL' ? 'lignes.0.volL' : x.champ || '' }); }
  const gid = nid(db, 'grp'); const x = opsGroupeEnregistrer(db, gid, r.specs.map((y) => ({ ...y, spec: { ...y.spec, groupe: { action: opMultiAction(db, 'sortie', DIST_CAT) } } })), [], opts);
  return x.ok ? okr({ ids: x.ids, gid }) : fail(x.msg, { champ: x.ligne !== undefined ? `lignes.${x.ligne}.volL` : '', ligne: x.ligne });
}

/* ---------- bon d'envoi ---------- */
const distEstEnvoi = (o) => !!o && o.type === 'sortie' && (o.sousType === DIST_CAT || o.sousType === 'vinaigrerie');
// clé du bon d'une opération : son groupe, sinon elle-même
const distBonCle = (o) => (o && o.groupe && o.groupe.id && distEstEnvoi(o) ? `g:${o.groupe.id}` : `o:${(o || {}).id}`);
/* données du bon : { cle, date, heure, destinataire, ref, document, transporteur, operateurs, notes, direct, lignes [{ opId, lot, cuve, nature, volL, tav, apHL, qualif, origines [{ code, volL }], cepages, crus }], totalL, apTotalHL } */
function distBon(db, R, cle) {
  const m = /^([go]):(.+)$/.exec(String(cle || '')); if (!m) return null;
  const ops0 = m[1] === 'g' ? (db.ops || []).filter((o) => o && o.groupe && o.groupe.id === m[2] && distEstEnvoi(o)).sort(byDate) : (db.ops || []).filter((o) => o && o.id === m[2]); if (!ops0.length) return null;
  const ops = distBonOps(db, ops0); const K = new Set(ops0.flatMap(distDocCles)); /* 0.196.0-alpha.1 : envois directs du même document */
  const v = (o, id) => { const c = (Array.isArray(o.champs) ? o.champs : []).find((x) => x && x.id === id); return c && c.valeur !== undefined ? c.valeur : ''; }; const o0 = ops[0]; const lignes = []; let direct = false; let tete = null;
  const parts = (lotId) => { let c = null; try { c = composition(db, R, lotId); } catch (e) { c = null; } const t = (x, nom) => Object.keys(x || {}).filter((k) => k && k !== '?' && x[k] > 0.0005).sort((a, b) => x[b] - x[a]).map((k) => `${nom(k)} ${fmt(x[k] * 100, 0)} %`).join(', '); return c ? { cepages: t(c.cepages, (k) => lbl(db, 'cepages', k)), crus: t(c.crus, (k) => cruName(db, k)) } : { cepages: '', crus: '' }; };
  const ajoute = (o, lotId, cuve, nature, volL, tav0, propre) => { const l = R.lots[lotId] || {}; const O = lotEstLies(l) ? liesOrigines(db, R, lotId) : []; const an = propre ? distAnalyses(db, lotId, o.date) : []; const ta = !hasNum(tav0) && propre ? distTavAnalyse(db, lotId, o.date) : null; const tav = ta !== null ? ta : tav0; lignes.push({ opId: o.id, lotId, lot: l.code || '', cuve, nature, volL, tav: hasNum(tav) ? num(tav) : null, ...(ta !== null ? { tavAnalyse: true } : {}), analyses: an, apHL: hasNum(tav) ? Math.round(volL * num(tav)) / 10000 : null, qualif: l.qualif || '', origines: O.map((x) => ({ code: x.code, volL: x.volL, qualif: x.qualif })), ...parts(lotId) }); };
  ops.forEach((o) => {
    if (distEstEnvoi(o)) { const p = (R.pinfo || {})[o.portionId] || {}; ajoute(o, p.lotId, p.contenantId ? lieContNom(db, p.contenantId) : '', v(o, 'onature') || (lotEstLies(R.lots[p.lotId]) ? liesNature(db, p.lotId) : 'Vin'), num(o.volL), v(o, 'otav'), true); tete = tete || { destinataire: o.destinataire || '', ref: o.ref || '', document: v(o, 'odocument') || '', transporteur: v(o, 'otransporteur') || '' }; return; }
    direct = true; liesEnvoisDirects(o).filter((d) => ops0.includes(o) || K.has(distDocCle(d.envoiDist.destinataire, d.envoiDist.ref))).forEach((d) => { tete = tete || { destinataire: d.envoiDist.destinataire || '', ref: d.envoiDist.ref || '', document: d.envoiDist.document || '', transporteur: '' }; liesSourcesDepot(db, R, o, d.volL).forEach((s) => ajoute(o, s.lotId, '', d.typeId === 'bourbes' ? 'Bourbes' : 'Lies', s.volL, d.envoiDist.tav)); });
  });
  if (!lignes.length || !tete) return null;
  return { cle, date: o0.date, heure: o0.heure || '', operateurs: operateursNoms(db, o0.operateurs) || '', notes: o0.notes || '', direct, origine: direct ? uniq(ops.filter((o) => !distEstEnvoi(o)).map((o) => `${opNom(o)}${o.marc && o.marc.num ? ` n° ${o.marc.num}` : ''}`)).join(', ') : '', ...tete, marcs: marcsDuDocument(db, tete.destinataire, tete.ref) /* 0.199.0-alpha.1 */, lignes, totalL: r2(sum(lignes, (x) => x.volL)), apTotalHL: lignes.some((x) => x.apHL !== null) ? Math.round(sum(lignes, (x) => num(x.apHL)) * 10000) / 10000 : null };
}
// lots et volumes d'un dépôt envoyé directement
function liesSourcesDepot(db, R, op, vol) {
  if (op.type === 'pressurage') return liesDeFractions(db, op, vol); if (op.type === 'degorgement') return op.sourceLotId ? [{ lotId: op.sourceLotId, volL: r2(vol) }] : [];
  return liesSourcesDe(R, op, vol);
}
// tous les envois directs : [{ op, d, lots [{ lotId, volL }] }] (registre des sorties, rapport de traçabilité)
const distDirects = (db, R, ok) => (db.ops || []).filter((o) => o && (!ok || ok(o))).flatMap((o) => liesEnvoisDirects(o).map((d) => ({ op: o, d, lots: liesSourcesDepot(db, R, o, d.volL) })));
// bons de la cave, du plus récent au plus ancien : [{ cle, date, destinataire, ref, totalL, n, direct }]
function distBons(db, R) {
  const vus = new Set(); const out = [];
  (db.ops || []).filter((o) => o && (distEstEnvoi(o) || liesEnvoisDirects(o).length)).sort(byDate).reverse().forEach((o) => { const k = distBonCle(o); if (vus.has(k) || vus.has(o.id)) return; vus.add(k); const b = distBon(db, R, k); if (b) b.lignes.forEach((x) => vus.add(x.opId)); if (b) out.push({ cle: k, date: b.date, destinataire: b.destinataire, ref: b.ref, totalL: b.totalL, n: b.lignes.length, direct: b.direct }); });
  return out;
}

/* ---------- filtration des bourbes ---------- */
const estFiltrBourbes = (op) => !!op && op.type === 'assemblage' && op.sousType === FILTR_BOURBES;
// saisie : les sources sont des cuves à lies → { msg, champ } ou null (R : état juste avant l'opération)
function filtrBourbesControle(R, op) {
  if (!estFiltrBourbes(op)) return null; const S = (Array.isArray(op.sources) ? op.sources : []);
  for (let i = 0; i < S.length; i += 1) { const p = S[i] && volPortion(R, S[i].portionId); if (p && !lotEstLies(R.lots[p.lotId])) return { msg: 'La filtration des bourbes part d’une cuve à lies : choisissez un lot de lies ou de bourbes.', champ: `sources.${i}.portionId` }; if (p && p.contenantId === op.destId) return { msg: 'Le jus clair rejoint une autre cuve que la cuve à lies.', champ: 'destId' }; }
  const tot = sum(S, (x) => num(x && x.volL)); const pe = sum(Array.isArray(op.pertes) ? op.pertes : [], (x) => num(x && x.volL)); if (tot > 0 && !(tot - pe > 0)) return { msg: 'Aucun jus clair obtenu : le dépôt et les pertes représentent tout le volume filtré.', champ: 'pertes' };
  return null;
}
const filtrBourbesPreset = (db, R, contIds) => { const C = liesCuves(db, R).filter((x) => !contIds || contIds.includes(x.contenantId)); return { sources: (C.length ? C : [{}]).map((x) => ({ portionId: x.portionId || '', volL: x.volL ? String(r2(x.volL)) : '' })) }; };
