/* ============ ENTRÉE DE VIN ET REPRISE DE STOCK DANS PLUSIEURS CONTENANTS (0.73.0-alpha.1) ============
   0.74.0-alpha.1 : rattachement à un lot déjà enregistré (repriseLotRattachable, repriseRattacherSpec : lot créé par une entrée de vin en contenant, jamais avec la règle « aucune unicité »).
   Choix validés par l'exploitation : plusieurs contenants dans une entrée de vin ou une reprise de stock (vin en contenant), mêmes
   caractéristiques (partenaire, revendication, cépages, crus, millésime…), un volume par contenant ; case « Un lot par contenant »
   décochée par défaut (= un seul lot réparti dans les contenants) ; proposées aussi depuis la sélection multiple du plan, avec les
   autres opérations qui s'y prêtent.
   Enregistrement : une opération « reprise » par contenant, réunies en saisie groupée (`op.groupe = { id, action, rang, nb }`).
   - un seul lot : la première opération crée le lot ; les suivantes portent le même `lotId` et `lotPartage` = identifiant de la
     première (elles ne créent pas le lot : opCreates, syncEntities). Le rejeu est celui d'une reprise ordinaire (une portion du lot
     par contenant) : une version antérieure rejoue les mêmes volumes ;
   - un lot par contenant : des reprises ordinaires, codes en série (code saisi + « -2 », « -3 »… proposés, modifiables).
   Une version antérieure qui corrige une opération peut perdre `lotPartage` ou supprimer la première : `repriseLotsReparer` (dans
   normalizeDb) redésigne la première du lot et recrée le lot à partir des caractéristiques gardées dans chaque opération. */
const REPRISE_MULTI_MAX = 50;
const repriseEstPartage = (op) => !!(op && op.type === 'reprise' && op.lotPartage);
// opérations « reprise » qui versent le même lot (lot réparti), dans l'ordre de saisie
function repriseLotOps(db, lotId) { return lotId ? (db.ops || []).filter((o) => o && o.type === 'reprise' && o.lotId === lotId && num(o.volL) > 0 && o.contenantId).sort(byDate) : []; }
function repriseSoeurs(db, op) { return op && op.type === 'reprise' ? repriseLotOps(db, op.lotId).filter((o) => o !== op && o.id !== op.id) : []; }
// code proposé pour le n-ième contenant d'une série (n ≥ 2) : « VR26-01 » → « VR26-01-2 »
const repriseCodeSerie = (code, n) => `${String(code || '').trim()}-${n}`;

// 0.74.0-alpha.1 (demande de l'exploitation, choix validé « rattacher au lot existant ») : un même lot peut être divisé en plusieurs
// cuves ; le code d'un lot d'entrée de vin / reprise déjà enregistré, saisi dans une nouvelle entrée de vin ou reprise (vin en
// contenant), y rattache le vin : même lot (lot réparti, `lotPartage` = opération qui a créé le lot), caractéristiques reprises
// de ce lot. Seulement un lot créé par une entrée de vin / reprise en contenant (un lot d'assemblage, de moût… n'est jamais repris) ;
// jamais avec la règle de codification « aucune unicité » (codes qui reviennent : lots distincts, comme avant).
function repriseLotRattachable(db, code, date, stade) {
  const c = norm(code || '').trim(); if (!c) return null;
  if (typeof codifUnicite === 'function' && codifUnicite(db, stade || 'vin', isoOK(date) ? date : todayISO()) === 'aucune') return null;
  const ops = db.ops || [];
  const C = (db.lots || []).filter((l) => l && norm(l.code || '').trim() === c)
    .map((lot) => ({ lot, tete: ops.find((o) => o && o.id === lot.opId && o.type === 'reprise' && !o.lotPartage && o.contenantId && num(o.volL) > 0 && !(num(o.nbBouteilles) > 0)) }))
    .filter((x) => x.tete);
  if (!C.length) return null;
  return C.sort((a, b) => byDate(b.tete, a.tete))[0];
}
// spécification d'une entrée rattachée : lot, opération de tête, caractéristiques du lot (partenaire, couleur, stade compris)
function repriseRattacherSpec(db, spec, x) {
  if (!x || !x.lot || !x.tete) return spec; const t = x.tete;
  const s = { ...spec, lotId: x.lot.id, lotPartage: t.id, lotSpec: clone(t.lotSpec || {}) }; delete s.portionId;
  if (t.apporteurId) s.apporteurId = t.apporteurId; else delete s.apporteurId;
  if (t.couleur) s.couleur = t.couleur; else delete s.couleur;
  if (t.stade) s.stade = t.stade; else delete s.stade;
  return s;
}
// texte de l'avis du formulaire : lot repris et ses contenants
function repriseRattachTexte(db, x) {
  if (!x) return ''; const L = repriseLotOps(db, x.lot.id).map((o) => contName(db, o.contenantId)).filter(Boolean);
  return `${x.lot.code}${x.lot.designation && x.lot.designation !== x.lot.code ? ` — ${x.lot.designation}` : ''}${L.length ? ` (${L.join(', ')})` : ''}`;
}

// contrôle des contenants supplémentaires ; spec = spécification de la première opération (buildSpec)
function repriseMultiControle(db, spec, autres, parContenant, opts) {
  const o = opts || {}; const L = Array.isArray(autres) ? autres : [];
  if (!spec || spec.type !== 'reprise') return fail('Seule une entrée de vin ou une reprise de stock se répartit dans plusieurs contenants.');
  if (num(spec.nbBouteilles) > 0 || !spec.contenantId) return fail('Plusieurs contenants : seulement pour du vin en contenant.', { champ: 'contenantId' });
  if (L.length + 1 > REPRISE_MULTI_MAX) return fail(`Au plus ${REPRISE_MULTI_MAX} contenants par saisie.`, { champ: 'autres' });
  const vus = new Set([spec.contenantId]); const codes = new Set([String((spec.lotSpec || {}).code || '').trim().toLowerCase()]);
  for (let i = 0; i < L.length; i += 1) {
    const a = L[i] || {}; const ch = `autres.${i}`;
    if (!a.contenantId) return fail(`Contenant n° ${i + 2} : choisissez le contenant.`, { champ: `${ch}.contenantId` });
    if (!(db.contenants || []).some((c) => c && c.id === a.contenantId)) return fail(`Contenant n° ${i + 2} : contenant introuvable.`, { champ: `${ch}.contenantId` });
    if (vus.has(a.contenantId)) return fail(`Contenant n° ${i + 2} : ce contenant est déjà dans la saisie.`, { champ: `${ch}.contenantId` }); vus.add(a.contenantId);
    if (!(num(a.volL) > 0)) return fail(`Contenant n° ${i + 2} : indiquez le volume (hL).`, { champ: `${ch}.volL` });
    if (a.date && !isoValide(a.date)) return fail(`Contenant n° ${i + 2} : choisissez une date.`, { champ: `${ch}.date` }); // 0.181.0-alpha.1 : date propre
    if (a.date && !parContenant && a.date < spec.date) return fail(`Contenant n° ${i + 2} : la date ne peut pas précéder celle du premier contenant du lot.`, { champ: `${ch}.date` });
    if (parContenant) {
      const code = String(a.code || '').trim(); if (!code) return fail(`Contenant n° ${i + 2} : le code du lot est obligatoire.`, { champ: `${ch}.code` });
      if (codes.has(code.toLowerCase())) return fail(`Contenant n° ${i + 2} : le code « ${code} » est déjà dans la saisie.`, { champ: `${ch}.code` }); codes.add(code.toLowerCase());
      const stade = typeof codifStadePourOp === 'function' ? codifStadePourOp(db, 'reprise', { sousType: spec.sousType }) : 'reprise';
      if (!o.sansUnicite && codifUnicite(db, stade, spec.date) === 'refus' && !repriseLotRattachable(db, code, spec.date, stade) && codePrisEtape(db, stade, code)) return fail(`Contenant n° ${i + 2} : le code de lot « ${code} » existe déjà.`, { champ: `${ch}.code` });
    }
  }
  return okr();
}
// enregistre la première opération puis une par contenant supplémentaire ; tout ou rien côté interface (act sur une copie)
function repriseMultiSave(db, spec, autres, parContenant, opts) {
  const c = repriseMultiControle(db, spec, autres, parContenant); if (!c.ok) return c;
  const gid = groupeNouvelId(db); const action = spec.sousType === 'entree_vin' ? 'entree_vin' : 'reprise'; const nb = autres.length + 1;
  const stadeR = typeof codifStadePourOp === 'function' ? codifStadePourOp(db, 'reprise', { sousType: spec.sousType }) : 'vin';
  // 0.74.0-alpha.1 : premier contenant dont le n° de lot est déjà enregistré par une entrée de vin → rejoint ce lot (le formulaire le fait déjà)
  const x1 = !spec.lotPartage && !spec.lotId && !(num(spec.nbBouteilles) > 0) ? repriseLotRattachable(db, (spec.lotSpec || {}).code, spec.date, stadeR) : null;
  const r1 = opSave(db, { ...(x1 ? repriseRattacherSpec(db, spec, x1) : spec), groupe: { action, id: gid, rang: 1, nb } }, null, opts); if (!r1.ok) return r1;
  const ids = [r1.op.id]; const sp0 = r1.op.lotSpec || {};
  for (let i = 0; i < autres.length; i += 1) {
    const a = autres[i]; const s = { ...spec, ...(a.date && a.date !== spec.date ? { date: a.date, heure: '' } : {}), contenantId: a.contenantId, volL: num(a.volL), groupe: { action, id: gid, rang: i + 2, nb } }; delete s.portionId; delete s.lotId;
    let s2 = s;
    if (parContenant) { const code = String(a.code).trim(); const ls = { ...sp0, code, designation: sp0.designation && sp0.designation !== sp0.code ? sp0.designation : code }; delete ls.codif; s.lotSpec = ls;
      const x = repriseLotRattachable(db, code, s.date, stadeR); if (x) s2 = repriseRattacherSpec(db, s, x); } // 0.74.0-alpha.1
    else { s.lotSpec = { ...sp0 }; s.lotId = r1.op.lotId; s.lotPartage = r1.op.lotPartage || r1.op.id; } // 0.74.0-alpha.1 : première rattachée à un lot existant → même tête
    const r = opSave(db, s2, null, opts); if (!r.ok) return fail(`Contenant n° ${i + 2} : ${r.msg}`, { champ: `autres.${i}.contenantId` }); ids.push(r.op.id);
  }
  return okr({ ids, gid, op: r1.op, n: nb });
}
// suppression de la première opération d'un lot réparti : la suivante devient la première (le lot reste, avec ses autres contenants)
function repriseAvantSupprimer(db, op) {
  if (!op || op.type !== 'reprise' || op.lotPartage) return [];
  const S = repriseSoeurs(db, op); if (!S.length) return [];
  const nv = S[0]; delete nv.lotPartage; S.slice(1).forEach((o) => { o.lotPartage = nv.id; });
  const lo = (db.lots || []).find((l) => l && l.id === op.lotId); if (lo) lo.opId = nv.id;
  op.lotPartage = nv.id; // l'opération supprimée ne crée plus le lot (opCreates)
  return S.map((o) => o.id);
}
// réparation à l'ouverture (corrections ou suppressions faites par une version antérieure) : une seule « première » par lot réparti,
// lot recréé s'il manque ; rien n'est supprimé
function repriseLotsReparer(db) {
  const G = {}; (db.ops || []).forEach((o) => { if (o && o.type === 'reprise' && o.lotId && o.contenantId && num(o.volL) > 0) (G[o.lotId] = G[o.lotId] || []).push(o); });
  let n = 0;
  Object.keys(G).forEach((lotId) => {
    const L = G[lotId]; if (L.length < 2 && !L[0].lotPartage) return; // deux reprises du même lot = lot réparti (identifiants uniques)
    const ids = new Set(L.map((o) => o.id)); const lo = (db.lots || []).find((l) => l && l.id === lotId);
    const tri = L.slice().sort(byDate); let tete = (lo && L.find((o) => o.id === lo.opId)) || L.find((o) => !o.lotPartage || !ids.has(o.lotPartage)) || tri[0];
    if (tete.lotPartage && ids.has(tete.lotPartage)) tete = L.find((o) => o.id === tete.lotPartage) || tete;
    if (tete.lotPartage) { delete tete.lotPartage; n += 1; }
    L.forEach((o) => { if (o !== tete && o.lotPartage !== tete.id) { o.lotPartage = tete.id; n += 1; } });
    if (!lo) { try { syncEntities(db, tete); n += 1; } catch (e) { /* lot recréé à la prochaine correction */ } } else if (lo.opId !== tete.id) { lo.opId = tete.id; n += 1; }
  });
  return n;
}

/* ---------- saisie groupée : autres opérations du catalogue (sélection multiple du plan) ----------
   GROUPE_ACTIONS (sulfitage, levurage, collage, autre intrant, relevé, stade) + toute opération du catalogue à base « intrant » ou
   « suivi » (bâtonnage, ouillage, remontage, pigeage…) : action `op:<id du catalogue>`. Une version antérieure retrouve l'action par
   le type de l'opération (intrant ou relevé). */
// opérations à formulaire propre (calcul, jaugeage lié, relevés de pression) : jamais en saisie groupée
const GROUPE_EXCLUS = ['enrichissement', 'mutage', 'prise_mousse_cuve', 'suivi_cuve_close', 'arret_cuve_close', 'blocage_reserve', 'deblocage_reserve', 'report_reserve' /* 0.176.0-alpha.1 */];
function groupeActionDef(db, id) {
  if (GROUPE_ACTIONS[id]) return GROUPE_ACTIONS[id];
  const m = /^op:(.+)$/.exec(String(id || '')); if (!m || GROUPE_EXCLUS.includes(m[1])) return null;
  const c = (typeof opDef === 'function' ? opDef(db, m[1]) : null); if (!c) return null;
  const base = c.base || c.id;
  if (base === 'intrant') return { type: 'intrant', sousType: c.id === 'intrant' ? '' : c.id, label: c.label, intrant: true };
  // l'opération (bâtonnage, remontage…) est l'événement : densité et température facultatives
  if (base === 'suivi') return { type: 'suivi', sousType: c.id === 'suivi' ? '' : c.id, label: c.label, releve: true, mesureFacultative: c.id !== 'suivi' };
  return null;
}
// opérations du catalogue proposées en saisie groupée en plus des actions de base (non internes, non masquées)
function groupeAutresOps(db) {
  const deja = new Set(Object.values(GROUPE_ACTIONS).map((a) => a.sousType || a.type));
  return (typeof opList === 'function' ? opList(db) : []).filter((c) => c && !c.interne && !c.masque && !deja.has(c.id) && groupeActionDef(db, `op:${c.id}`)).map((c) => ({ id: `op:${c.id}`, label: c.label, icone: c.icone || '', couleurs: c.couleurs }));
}
