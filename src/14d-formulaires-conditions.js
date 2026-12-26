/* ============ CHAMPS CONDITIONNELS DES FORMULAIRES (0.116.0-alpha.1, audit des opérations OP53, lot 7) ============
   Demande de l'exploitation du 14/12/2026, choix validés : champs ajoutés et champs standard non indispensables ; conditions sur la valeur
   d'un autre champ, la couleur du vin, la phase du vin, la revendication ; « toutes » ou « au moins une », au choix ; un champ dont la
   condition n'est pas remplie est caché et jamais exigé, une valeur déjà saisie est gardée.
   Réglage : db.formulaires[].champs[<clé>].si et db.formulaires[].perso[].si = { mode: 'toutes' | 'une', conditions: [
     { type: 'champ', cle: <clé standard> | 'perso:<id>', test: FC_TESTS, valeur?, valeurs? },
     { type: 'couleur' | 'phase' | 'revendication', valeurs: [ids] } ] } — jamais sur un champ indispensable (ess) ni fixe.
   Une version antérieure garde le réglage (champ inconnu) et affiche le champ toujours. */
const FC_MAX = 6;
const FC_TYPES = [['champ', 'Valeur d’un autre champ'], ['couleur', 'Couleur du vin'], ['phase', 'Phase du vin'], ['revendication', 'Revendication']];
const FC_TYPES_PLUS = ['etape']; // 0.126.0-alpha.1 : types gardés par fcNorm mais proposés seulement là où ils ont un sens (fiches de dégustation)
const FC_TESTS = [['rempli', 'est rempli'], ['vide', 'est vide'], ['egal', 'est égal à'], ['different', 'est différent de'], ['parmi', 'est l’un de'],
  ['sup', 'est supérieur à'], ['inf', 'est inférieur à'], ['coche', 'est coché'], ['nonCoche', 'n’est pas coché']];
// tests permis selon la nature du champ visé
const FC_TESTS_NATURE = { nombre: ['rempli', 'vide', 'egal', 'different', 'sup', 'inf'], texte: ['rempli', 'vide', 'egal', 'different'], liste: ['rempli', 'vide', 'egal', 'different', 'parmi'],
  choix: ['rempli', 'vide', 'egal', 'different', 'parmi'], multi: ['rempli', 'vide', 'parmi'], case: ['coche', 'nonCoche'] };
const FC_DEF_CHOIX = ['qualif', 'cepage', 'fraction', 'couleur', 'methode', 'typesPerte', 'ltype', 'etat', 'balance', 'equip'];
// champs d'un formulaire qui peuvent servir de condition : { cle, label, nature, options?, def?, ligne? }
// 0.179.0-alpha.1 : o.ligne = aussi les champs de chaque moût d'une entrée (condition d'un champ propre au moût seulement)
const FC_LIGNE_NON = ['e.creux', 'e.apporteurs', 'e.analyses', 'd.hauteur'];
const fcEstLigne = (cfg, type, cle) => (String(cle).startsWith('perso:') ? !!(((cfg && cfg.perso) || []).find((p) => `perso:${p.id}` === cle) || {}).ligne : !!(champStd(type, cle) || {}).ligne);
// phrase « si … » d'un champ réglé (clé standard ou « perso:<id> ») pour les fiches imprimées ; '' = toujours affiché
function fcTexteDe(db, catId, type, cle) {
  const cfg = formulaireDe(db, catId); const si = String(cle).startsWith('perso:') ? (cfg.perso.find((p) => `perso:${p.id}` === cle) || {}).si : champCfg(cfg, cle).si;
  const st = String(cle).startsWith('perso:') ? null : champStd(type, cle); return si && !(st && (st.ess || st.fixe)) ? fcTexte(db, si, fcChampsCibles(cfg, type, { ligne: true })) : '';
}
function fcChampsCibles(cfg, type, o) {
  const L = []; const lg = !!(o && o.ligne);
  champsStd(type).forEach((s) => { if (s.bare || (s.ligne && (!lg || FC_LIGNE_NON.includes(s.k))) || s.k === 'date' || s.k === 'docs' || s.k === 'vin' || s.k === 'operateurs') return;
    const nat = s.def === 'nombre' ? 'nombre' : FC_DEF_CHOIX.includes(s.def) ? 'choix' : 'texte'; const c = champCfg(cfg, s.k); L.push({ cle: s.k, label: (c && c.libelle) || s.label, nature: nat, ...(nat === 'choix' ? { def: s.def } : {}), ...(s.ligne ? { ligne: true } : {}) }); });
  ((cfg && cfg.perso) || []).forEach((p) => { if (!p || !p.id || (p.ligne && !lg)) return;
    const nat = ['nombre', 'calcul', 'duree'].includes(p.type) ? 'nombre' : p.type === 'liste' ? 'liste' : p.type === 'multi' || p.type === 'equip' ? 'multi' : p.type === 'ouinon' ? 'case' : 'texte';
    L.push({ cle: `perso:${p.id}`, label: p.label, nature: nat, ...(p.type === 'equip' ? { def: 'equip' } : ['liste', 'multi'].includes(nat) ? { options: p.options || [] } : {}), ...(p.ligne ? { ligne: true } : {}) }); // équipement (0.172.0-alpha.1) : identifiants du parc
    });
  return L;
}
// réglage nettoyé (null = toujours affiché) ; les clés visées sont contrôlées à l'enregistrement (fcControle)
function fcNorm(si) {
  if (!si || typeof si !== 'object' || !Array.isArray(si.conditions)) return null;
  // 0.126.0-alpha.1 : type « etape » (étape de la dégustation, fiches de dégustation seulement : jamais proposé dans un formulaire d'opération)
  const tests = FC_TESTS.map((x) => x[0]); const ids = { couleur: OP_COULEURS_IDS, phase: OP_PHASES_IDS, etape: (typeof DG_ETAPES !== 'undefined' ? DG_ETAPES : []).map((e) => e.id) };
  const C = si.conditions.filter((c) => c && (FC_TYPES.some((t) => t[0] === c.type) || FC_TYPES_PLUS.includes(c.type))).slice(0, FC_MAX).map((c) => {
    if (c.type === 'champ') { if (!c.cle || !tests.includes(c.test)) return null; const o = { type: 'champ', cle: String(c.cle).slice(0, 60), test: c.test };
      if (['egal', 'different', 'sup', 'inf'].includes(c.test)) { const v = String(c.valeur == null ? '' : c.valeur).trim().slice(0, 120); if (!v) return null; o.valeur = v; }
      if (c.test === 'parmi') { const V = uniq((Array.isArray(c.valeurs) ? c.valeurs : []).map((x) => String(x || '').trim()).filter(Boolean)).slice(0, 30); if (!V.length) return null; o.valeurs = V; }
      return o; }
    const V = uniq((Array.isArray(c.valeurs) ? c.valeurs : []).map((x) => String(x || '')).filter((x) => x && (!ids[c.type] || ids[c.type].includes(x)))).slice(0, 30);
    return V.length ? { type: c.type, valeurs: V } : null;
  }).filter(Boolean);
  return C.length ? { mode: si.mode === 'une' ? 'une' : 'toutes', conditions: C } : null;
}
// contrôle des réglages d'un formulaire : champ visé connu (pas lui-même, pas un champ conditionné en boucle), test permis pour sa nature
function fcControle(type, champs, perso) {
  const cfg = { champs: champs || {}, perso: perso || [] }; const cibles = fcChampsCibles(cfg, type, { ligne: true }); const nom = (cle) => (cibles.find((x) => x.cle === cle) || {}).label || cle;
  const siDe = (cle) => (cle.startsWith('perso:') ? (cfg.perso.find((p) => `perso:${p.id}` === cle) || {}).si : (cfg.champs[cle] || {}).si);
  const toutes = [...Object.keys(cfg.champs).filter((k) => (cfg.champs[k] || {}).si), ...cfg.perso.filter((p) => p.si).map((p) => `perso:${p.id}`)];
  for (const cle of toutes) {
    const si = siDe(cle); const st = !cle.startsWith('perso:') && champStd(type, cle);
    if (st && (st.ess || st.fixe || st.garde)) return { msg: `« ${st.label} » est indispensable : il ne peut pas dépendre d’une condition.`, champ: `si:${cle}` };
    for (const c of si.conditions.filter((x) => x.type === 'champ')) {
      const t = cibles.find((x) => x.cle === c.cle); if (!t) return { msg: `Condition de « ${nom(cle)} » : le champ visé n’existe pas dans ce formulaire.`, champ: `si:${cle}` };
      if (c.cle === cle) return { msg: `Condition de « ${nom(cle)} » : un champ ne peut pas dépendre de lui-même.`, champ: `si:${cle}` };
      if (t.ligne && !fcEstLigne(cfg, type, cle)) return { msg: `Condition de « ${nom(cle)} » : « ${t.label} » est propre à chaque moût, il ne peut pas décider d’un champ de toute l’entrée.`, champ: `si:${cle}` }; // 0.179.0-alpha.1
      if (!(FC_TESTS_NATURE[t.nature] || []).includes(c.test)) return { msg: `Condition de « ${nom(cle)} » : ce test ne convient pas au champ « ${t.label} ».`, champ: `si:${cle}` };
    }
  }
  // boucles (A dépend de B, B de A…)
  const dep = (cle) => ((siDe(cle) || {}).conditions || []).filter((c) => c.type === 'champ').map((c) => c.cle);
  for (const cle of toutes) { const vus = new Set(); const pile = [...dep(cle)]; while (pile.length) { const x = pile.pop(); if (x === cle) return { msg: `Les conditions de « ${nom(cle)} » tournent en rond (un champ dépend, par un autre, de lui-même).`, champ: `si:${cle}` }; if (vus.has(x)) continue; vus.add(x); pile.push(...dep(x)); } }
  return null;
}
// contexte du vin de la saisie : couleurs, phases et revendications des lots visés (cuve choisie, sources, lot), sinon celles du formulaire
function fcContexte(db, R, f) {
  f = f || {}; const lots = uniq([...opLotsVises(R, f), f.sourceLotId].filter(Boolean)); const L = (id) => (R && R.lots && R.lots[id]) || ((db && db.lots) || []).find((x) => x && x.id === id) || null;
  const couleurs = uniq([...lots.map((id) => opCouleurLot(db, R, id)), f.couleur].filter((c) => OP_COULEURS_IDS.includes(c)));
  const phases = uniq(lots.map((id) => opPhaseLot(db, R, id)).filter(Boolean)); const qualifs = uniq([...lots.map((id) => (L(id) || {}).qualif), f.qualifId].filter(Boolean));
  if (f.source && typeof f.source === 'object' && ['fini', 'habillage'].includes(f.source.type)) return habillageContexte(db, f); // 0.179.0-alpha.1 : habillage, mise en carton
  // 0.179.0-alpha.1 : marc du carnet de pressoir (pesées chargées) : revendications des pesées, moût ; entrée de moûts : couleurs et revendications des moûts
  if (Array.isArray(f.charges) && f.frac) { f.charges.forEach((c) => { const a = c && c.apportId ? ((db && db.ops) || []).find((x) => x && x.id === c.apportId) : null; if (a && a.qualifId && !qualifs.includes(a.qualifId)) qualifs.push(a.qualifId); }); if (!phases.length) phases.push('mout'); }
  if (Array.isArray(f.entrees) && Array.isArray(f.entrees[0] && f.entrees[0].dests)) { f.entrees.forEach((e) => { if (e && OP_COULEURS_IDS.includes(e.couleur) && !couleurs.includes(e.couleur)) couleurs.push(e.couleur); if (e && e.qualifId && !qualifs.includes(e.qualifId)) qualifs.push(e.qualifId); }); if (!phases.length) phases.push('mout'); }
  if (f.kind === 'bouteilles' && Array.isArray(f.flacons) && !phases.length) phases.push('bout'); // 0.196.0-alpha.1 : réception de flacons (chaque lot du bon)
  return { couleurs, phases, qualifs };
}
const fcNombre = (v) => (hasNum(v) ? num(v) : null);
const fcEgal = (a, b) => (hasNum(a) && hasNum(b) ? Math.abs(num(a) - num(b)) < 1e-9 : norm(String(a == null ? '' : a)) === norm(String(b == null ? '' : b)));
// champ indispensable ou toujours affiché : une condition posée avant (0.203.0-alpha.1) ne le cache plus
const fcToujours = (type, cle) => { const st = champStd(type, cle); return !!st && (!!st.ess || !!st.fixe || !!st.garde); };
// état des conditions d'un formulaire rempli : actif(clé) = le champ s'affiche (et peut être exigé)
function fcEtat(cfg, type, f, ctx) {
  f = f || {}; const perso = (cfg && cfg.perso) || []; const memo = {}; const enCours = new Set(); let calc = null;
  const siDe = (cle) => (cle.startsWith('perso:') ? (perso.find((p) => `perso:${p.id}` === cle) || {}).si : fcToujours(type, cle) ? undefined : (((cfg && cfg.champs) || {})[cle] || {}).si);
  const brut = (cle) => {
    if (cle.startsWith('perso:')) { const id = cle.slice(6); const d = perso.find((p) => p.id === id); if (d && d.type === 'calcul') { calc = calc || champsNumeriques(perso, f.champs || {}, formuleVarsStd(type, f)); return calc[id]; } return (f.champs || {})[id]; }
    if (/^m\./.test(cle)) return (f.m || {})[cle.slice(2)];
    if (/^e\./.test(cle)) return f._ligne ? f._ligne[cle.slice(2)] : undefined; // 0.179.0-alpha.1 : champ du moût en cours (fcEtatLigne)
    return f[cle];
  };
  const valeur = (cle) => (actif(cle) ? brut(cle) : undefined); // un champ caché par sa propre condition compte comme vide
  const vrai = (c) => {
    if (c.type === 'couleur') return !!ctx && (ctx.couleurs || []).some((x) => c.valeurs.includes(x));
    if (c.type === 'phase') return !!ctx && (ctx.phases || []).some((x) => c.valeurs.includes(x));
    if (c.type === 'revendication') return !!ctx && (ctx.qualifs || []).some((x) => c.valeurs.includes(x));
    if (c.type === 'etape') return !!ctx && (ctx.etapes || []).some((x) => c.valeurs.includes(x)); // 0.126.0-alpha.1
    const v = valeur(c.cle); const L = Array.isArray(v) ? v : null; const plein = L ? L.length > 0 : v === true || (v != null && v !== false && String(v).trim() !== '');
    switch (c.test) {
      case 'rempli': return plein; case 'vide': return !plein; case 'coche': return v === true; case 'nonCoche': return v !== true;
      case 'egal': return plein && !L && fcEgal(v, c.valeur); case 'different': return !plein || !!L || !fcEgal(v, c.valeur);
      case 'parmi': return plein && (L ? L.some((x) => c.valeurs.some((y) => fcEgal(x, y))) : c.valeurs.some((y) => fcEgal(v, y)));
      case 'sup': return fcNombre(v) !== null && fcNombre(c.valeur) !== null && fcNombre(v) > fcNombre(c.valeur);
      case 'inf': return fcNombre(v) !== null && fcNombre(c.valeur) !== null && fcNombre(v) < fcNombre(c.valeur);
      default: return true;
    }
  };
  function actif(cle) {
    if (cle in memo) return memo[cle]; if (enCours.has(cle)) return true; const si = siDe(cle); if (!si || !(si.conditions || []).length) { memo[cle] = true; return true; }
    enCours.add(cle); const R = si.mode === 'une' ? si.conditions.some(vrai) : si.conditions.every(vrai); enCours.delete(cle); memo[cle] = R; return R;
  }
  return { actif, conditionne: (cle) => !!siDe(cle) };
}
// phrase d'une condition (éditeur, liste des champs) : « si Méthode est l’un de stabulation, électrodialyse et couleur Rouge »
function fcTexte(db, si, cibles) {
  if (!si || !(si.conditions || []).length) return '';
  const testL = (t) => (FC_TESTS.find((x) => x[0] === t) || [t, t])[1];
  const val = (cible, v) => (cible && cible.def ? fcValeurLabel(db, cible.def, v) : v);
  const P = si.conditions.map((c) => {
    if (c.type === 'couleur') return `couleur ${c.valeurs.map((x) => (OP_COULEURS.find((y) => y[0] === x) || [x, x])[1]).join(' ou ')}`;
    if (c.type === 'phase') return `phase ${c.valeurs.map((x) => (OP_PHASES.find((y) => y[0] === x) || [x, x])[1]).join(' ou ')}`;
    if (c.type === 'revendication') return `revendication ${c.valeurs.map((x) => qLabel(x)).join(' ou ')}`;
    const t = (cibles || []).find((x) => x.cle === c.cle); const lab = t ? t.label : c.cle;
    return `${lab} ${testL(c.test)}${c.valeur != null ? ` ${val(t, c.valeur)}` : ''}${c.valeurs ? ` ${c.valeurs.map((v) => val(t, v)).join(', ')}` : ''}`;
  });
  return `si ${P.join(si.mode === 'une' ? ' ou ' : ' et ')}`;
}
// libellé d'une valeur d'une liste de l'application (champ standard à choix)
function fcValeurLabel(db, def, v) {
  if (v == null || v === '') return ''; const L = (db && db.lists) || {};
  if (def === 'qualif') return qLabel(v); if (def === 'couleur') return (OP_COULEURS.find((y) => y[0] === v) || [v, v])[1];
  const liste = { cepage: L.cepages, fraction: L.fractions, methode: L.methodesFiltration, typesPerte: L.typesPerte, equip: L.equipements, balance: L.equipements }[def];
  if (liste) return ((liste || []).find((x) => x && x.id === v) || {}).label || v;
  if (def === 'ltype') return LOT_TYPES[v] || v; if (def === 'etat') return (ETATS_SANITAIRES.find((e) => e.id === v) || {}).label || v;
  return v;
}
// choix proposés pour une valeur d'un champ standard à choix (éditeur des conditions)
function fcValeursChoix(db, def) {
  const L = (db && db.lists) || {}; const m = (arr) => (arr || []).filter((x) => x && x.id && !x.masque).map((x) => [x.id, x.label]);
  switch (def) {
    case 'qualif': return QUALIFS.map((q) => [q.id, qLabel(q.id)]); case 'couleur': return OP_COULEURS.slice(); case 'cepage': return m(L.cepages); case 'fraction': return m(L.fractions);
    case 'methode': return m(L.methodesFiltration); case 'typesPerte': return m(L.typesPerte); case 'equip': case 'balance': return m(L.equipements);
    case 'ltype': return ['vin_clair', 'assemblage', 'vin_reserve'].map((k) => [k, LOT_TYPES[k]]); case 'etat': return ETATS_SANITAIRES.map((e) => [e.id, e.label]);
    default: return [];
  }
}
