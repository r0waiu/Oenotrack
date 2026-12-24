/* ============ LIES ET DISTILLERIE : LES RESTES (0.196.0-alpha.1) ============
   – recupChoix : choix demandés par la règle de codification « Lots de lies » ({ [table]: ligne }), gardés avec la perte récupérée
     (pertes[].recupChoix, marc.bourbesRecup.recupChoix, depot.recupChoix) ; sans choix complet : LIaa-nn comme avant ;
   – plusieurs envois directs sur un seul bon : même destinataire et même n° de document, à moins de 31 jours → une seule fiche ;
   – bon : dernières analyses de chaque lot, TAV repris de l'analyse quand il n'a pas été saisi ;
   – titre de mouvement préparé depuis le bon : MVV pour des lies et des bourbes (M007), DAE pour du vin (document expérimental).
   Rien d'autre n'est gardé dans la base : une version antérieure garde recupChoix et numérote LIaa-nn. */
function liesChoixNorm(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return null; const out = {};
  Object.keys(c).slice(0, 20).forEach((k) => { if (k && typeof c[k] === 'string' && c[k]) out[k] = c[k].slice(0, 80); }); return Object.keys(out).length ? out : null;
}
const liesChoixChamp = (x) => { const c = liesChoixNorm(x && x.recupChoix); return c ? { recupChoix: c } : {}; };
// ce que la règle « Lots de lies » demande pour un nouveau lot dans cette cuve → { tables, manques } ou null (règle absente, sans choix, ou cuve qui contient déjà des lies)
function liesChoixDemandes(db, R, date, cid, choix) {
  if (!cid || !codifActif(db, 'lies', date)) return null; const T = codifChoixTables(db, 'lies', date); if (!T.length) return null;
  if (Object.values((R && R.portions) || {}).some((p) => p && p.contenantId === cid && p.vol > LIE_TOLERANCE_L && lotEstLies(R.lots[p.lotId]))) return null;
  const c = choix || {}; return { tables: T, manques: T.filter((t) => !c[t.id]).map((t) => t.nom) };
}

/* ---------- un bon pour plusieurs opérations ---------- */
const DIST_BON_JOURS = 31;
// clé de document d'un envoi : destinataire et n° (sans n°, un envoi ne se réunit jamais)
const distDocCle = (dest, ref) => { const r = norm(ref || '').replace(/[^a-z0-9]/g, ''); const d = norm(dest || '').trim(); return r && d ? `${d}|${r}` : ''; };
const distDocCles = (o) => (distEstEnvoi(o) ? [distDocCle(o.destinataire, o.ref)] : liesEnvoisDirects(o).map((d) => distDocCle(d.envoiDist.destinataire, d.envoiDist.ref))).filter(Boolean);
// opérations du même bon que celles données (envois directs compris), dans l'ordre du journal
function distBonOps(db, ops) {
  if (!ops.length) return ops; const K = new Set(ops.flatMap(distDocCles)); if (!K.size) return ops; const d0 = ops[0].date; const ids = new Set(ops.map((o) => o.id));
  const plus = (db.ops || []).filter((o) => o && !ids.has(o.id) && (distEstEnvoi(o) || liesEnvoisDirects(o).length) && Math.abs(daysBetween(d0, o.date)) <= DIST_BON_JOURS && distDocCles(o).some((k) => K.has(k)));
  return plus.length ? [...ops, ...plus].sort(byDate) : ops;
}

/* ---------- analyses d'un lot envoyé ---------- */
// dernière valeur de chaque paramètre à la date de l'envoi, sinon la première analyse d'après (échantillon prélevé, résultats reçus ensuite) → [{ id, nom, unite, dec, valeur, date }]
function distAnalyses(db, lotId, date) {
  const A = (db.analyses || []).filter((a) => a && a.lotId === lotId && a.valeurs && a.date).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)); if (!A.length) return []; const V = {};
  A.forEach((a) => Object.keys(a.valeurs).forEach((k) => { if (!hasNum(a.valeurs[k])) return; if (a.date <= date || !V[k]) V[k] = { valeur: num(a.valeurs[k]), date: a.date }; }));
  return (db.analysesParams || []).filter((p) => p && V[p.id]).map((p) => ({ id: p.id, nom: p.nom, unite: p.unite || '', dec: hasNum(p.dec) ? num(p.dec) : 2, ...V[p.id] }));
}
const distTavAnalyse = (db, lotId, date) => { const x = distAnalyses(db, lotId, date).find((p) => p.id === 'tav'); return x ? x.valeur : null; };
// échantillon du lot encore en attente de résultats
const distEchAttente = (db, lotId) => (lotId ? echEnAttente(db).find((e) => e.lotId === lotId) || null : null);

/* ---------- titre de mouvement préparé depuis le bon ---------- */
// titre déjà relié à une opération du bon, ou null
const distBonTitre = (db, B) => { const ids = uniq((B ? B.lignes : []).map((x) => x.opId)); for (const id of ids) { const t = tmDeOp(db, id); if (t) return t; } return null; };
const distBonType = (B) => { const v = B.lignes.filter((x) => x.nature === 'Vin').length; return v === B.lignes.length ? 'dae' : v ? '' : 'mvv'; };
// brouillon de titre (jamais enregistré ici) → okr({ titre }) ou fail(msg, { titreId? })
function distBonTitrePreset(db, R, cle) {
  const B = distBon(db, R, cle); if (!B) return fail('Envoi introuvable.'); const deja = distBonTitre(db, B); if (deja) return fail(`Cet envoi a déjà son titre de mouvement (${deja.numero}).`, { titreId: deja.id });
  const type = distBonType(B); if (!type) return fail('Ce bon réunit du vin et des lies : préparez un DAE pour le vin et un MVV pour les lies depuis le journal.');
  const A = B.lignes.map((x) => { const a = tmArticleDepuisLot(db, R, type, x.lotId, { volL: x.volL, opId: x.opId, date: B.date, ...(type === 'mvv' ? { produit: 'M007' } : {}) }); return type === 'mvv' ? { ...a, designation: a.designation || x.nature, poidsNet: tmKg(x.volL) } : x.tav !== null ? { ...a, tav: x.tav } : a; });
  const k = norm(B.destinataire).trim(); const ap = k ? (db.apporteurs || []).find((a) => a && norm(a.nom || '').trim() === k) : null; const P = ap ? tmPartenaire(db, ap.id) : null; const S = tmReglage(db); const t = String(B.transporteur || '').trim();
  return okr({ titre: { type, action: 'creation', circulation: 'france', date: B.date, heure: TM_RE.heure.test(B.heure || '') ? B.heure : '', destinataire: P ? { partenaireId: P.partenaireId, ident: P.ident, tva: P.tva, nom: P.nom, rue: P.rue, numero: P.numero, cp: P.cp, ville: P.ville } : { nom: tmTxt(B.destinataire, 182) }, livraison: P && P.entrepot ? { ident: P.entrepot } : {}, expedition: {},
    facture: { numero: '', date: '' }, transport: { mode: '3', duree: 4, uniteDuree: 'H', organisateur: '1', transporteur: t ? { nom: t } : {}, unites: [{ code: '2', immat: '', scelle: '' }] }, destinationType: '1', garantie: S.garantie, articles: A, opIds: uniq(B.lignes.map((x) => x.opId)), notes: '' } });
}
