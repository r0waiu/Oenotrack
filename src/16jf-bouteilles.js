/* ============ BOUTEILLES SUIVIES PAR QUANTITÉ, EMPLACEMENTS DE CAVE, SORTIES SUR LATTES, REMISE EN CERCLE (0.103.0-alpha.1) ============
   Lot 6 de l'audit des opérations (constats OP13, OP34, OP41, OP45, OP46, OP47, OP50) — décisions de l'exploitation (12/12/2026) :
   emplacements en ARBORESCENCE (cave › galerie › travée › pile), dégorgement des bouteilles SUR POINTES SEULEMENT, vin remis en cercle
   = NOUVEAU LOT, déclaration préalable de remise en cercle = document EXPÉRIMENTAL, sans se limiter à la Champagne.

   Les bouteilles d'un lot de tirage sont suivies par « tas » : R.tir[lot].tas = [{ format, stade, place, nb }] (état rejoué, jamais gardé).
   - format : identifiant de TIRAGE_FORMATS ('' : lot repris en bouteilles, format inconnu) ; stade : stade des bouteilles (liste des stades) ;
     place : identifiant d'un emplacement ('' : sans emplacement).
   - une étape (remuage, mise sur pointes, poignettage, déplacement, contrôle…) porte sur un NOMBRE de bouteilles (op.nb ; absent = toutes),
     d'un format (op.format), d'un état (op.deStade) et d'un emplacement d'origine (op.dePlace), vers un emplacement (op.versPlace) :
     seules ces bouteilles changent de stade ; le stade du LOT est celui de ses bouteilles les moins avancées.
   - une version antérieure applique le stade au lot entier (comme avant) et garde les champs ; rien n'est stocké d'un état dérivé.

   Le moteur ne dépend d'aucune fonction de l'interface. */

/* ---------- tas de bouteilles ---------- */
const BT_SANS_PLACE = '-'; // valeur d'un champ d'opération : « sans emplacement » (absent = indifférent ou inchangé)
const btPlaceChamp = (v) => (v === undefined || v === null || v === '' ? undefined : v === BT_SANS_PLACE ? '' : String(v)); // champ → place d'un tas (undefined = indifférent)
const btTas = (t) => (t && Array.isArray(t.tas) ? t.tas.filter((c) => c && c.nb > 0) : []);
// rang d'un stade dans la liste des stades (les bouteilles les moins avancées ont le plus petit rang)
function btRangs(db) { const r = {}; stadeList(db).forEach((s, i) => { if (s && s.id) r[s.id] = i; }); return r; }
// r = rangement du tas (0.146.0-alpha.1 : { cond: '' | 'pupitre' | 'caisse', caisse, ref, par } — absent = sur lattes ou en tas)
function btTasAjouter(t, format, stade, place, nb, r) {
  if (!t || !(nb > 0)) return; t.tas = Array.isArray(t.tas) ? t.tas : []; const f = format || ''; const s = stade || ''; const p = place || '';
  const g = r && r.cond ? (r.cond === 'caisse' ? { cond: 'caisse', caisse: r.caisse || 'autre', ref: r.ref || '', par: num(r.par) || 1 } : { cond: r.cond }) : null; const gc = g ? g.cond : '';
  const memeRang = (x) => (x.cond || '') === gc && (gc !== 'caisse' || (x.caisse === g.caisse && x.ref === g.ref && x.par === g.par));
  const c = t.tas.find((x) => x.format === f && x.stade === s && x.place === p && memeRang(x)); if (c) c.nb += nb; else t.tas.push({ format: f, stade: s, place: p, nb, ...(g || {}) });
}
// filtre d'un tas : { format?, stades? [ids], sauf? (stade à éviter), place? ('' = sans emplacement ; undefined = indifférent) }
const btTasOk = (c, F) => (!F.format || c.format === F.format) && (!Array.isArray(F.stades) || F.stades.includes(c.stade)) && (F.sauf === undefined || c.stade !== F.sauf) && (F.place === undefined || c.place === F.place) && (F.cond === undefined || (c.cond || '') === F.cond) && (F.ref === undefined || (c.ref || '') === F.ref); // 0.146.0-alpha.1 : cond = rangement d'origine ; 0.148.0-alpha.1 : ref = référence de caisse d'origine
const btDispo = (t, F) => sum(btTas(t).filter((c) => btTasOk(c, F || {})), (c) => c.nb);
// prend n bouteilles : d'abord celles qui répondent au filtre, puis — rejeu tolérant, jamais à la saisie (strict) — en relâchant l'état,
// l'emplacement, puis le format ; sens 'avance' = les plus avancées d'abord (dégorgement), sinon les moins avancées d'abord
function btTasPrendre(t, n, F0, rangs, sens, strict) {
  const F = F0 || {}; const out = []; let reste = Math.max(0, Math.round(num(n) * 1000) / 1000); if (!t || !(reste > 0)) return out;
  const rg = (c) => (rangs && hasNum(rangs[c.stade]) ? rangs[c.stade] : -1);
  const tri = (a, b) => (sens === 'avance' ? rg(b) - rg(a) : rg(a) - rg(b)) || (a.place < b.place ? -1 : a.place > b.place ? 1 : 0) || (a.format < b.format ? -1 : a.format > b.format ? 1 : 0);
  const passes = [(c) => btTasOk(c, F), (c) => btTasOk(c, { format: F.format, place: F.place }), (c) => btTasOk(c, { format: F.format }), () => true];
  for (const ok of (strict ? passes.slice(0, 1) : passes)) {
    if (!(reste > 1e-9)) break;
    btTas(t).filter(ok).sort(tri).forEach((c) => { if (!(reste > 1e-9)) return; const k = Math.min(c.nb, reste); c.nb -= k; reste -= k; out.push({ format: c.format, stade: c.stade, place: c.place, nb: k, ...(c.cond ? { cond: c.cond, ...(c.cond === 'caisse' ? { caisse: c.caisse, ref: c.ref, par: c.par } : {}) } : {}) }); });
  }
  t.tas = (t.tas || []).filter((c) => c && c.nb > 1e-9);
  return out;
}
// stade du lot : celui de ses bouteilles les moins avancées ('' : plus de bouteille)
function btStadeLot(t, rangs) { const C = btTas(t); if (!C.length) return ''; const rg = (c) => (rangs && hasNum(rangs[c.stade]) ? rangs[c.stade] : -1); return C.slice().sort((a, b) => rg(a) - rg(b))[0].stade; }
// résumés pour l'affichage : par état, par emplacement, tas triés
function btParStade(db, t) { const m = {}; btTas(t).forEach((c) => { m[c.stade] = (m[c.stade] || 0) + c.nb; }); const R = btRangs(db); return Object.keys(m).map((k) => ({ stade: k, nb: m[k] })).sort((a, b) => (hasNum(R[a.stade]) ? R[a.stade] : -1) - (hasNum(R[b.stade]) ? R[b.stade] : -1)); }
function btParPlace(db, t) { const m = {}; btTas(t).forEach((c) => { m[c.place] = (m[c.place] || 0) + c.nb; }); return Object.keys(m).map((k) => ({ place: k, nb: m[k], chemin: k ? emplacementChemin(db, k) : '' })).sort((a, b) => frCompareNum(a.chemin, b.chemin)); }
function btTasTries(db, t) { const R = btRangs(db); return btTas(t).map((c) => ({ ...c, chemin: c.place ? emplacementChemin(db, c.place) : '' })).sort((a, b) => ((hasNum(R[a.stade]) ? R[a.stade] : -1) - (hasNum(R[b.stade]) ? R[b.stade] : -1)) || frCompareNum(a.chemin, b.chemin) || (a.format < b.format ? -1 : a.format > b.format ? 1 : 0)); }
const btFormatNom = (f) => (f ? ((tirageFormat(f) || {}).label || 'Autre format') : '');
const btPlaceNom = (db, p) => (p ? emplacementChemin(db, p) || 'Emplacement retiré' : 'Sans emplacement');
function btTasTexte(db, c) { return [`${fmt(c.nb)} ${stadeCourt(db, c.stade) || ''}`.trim(), btFormatNom(c.format), c.place ? btPlaceNom(db, c.place) : '', btTasRangTexte(db, c)].filter(Boolean).join(' · '); }

/* ---------- dégorgement : seulement des bouteilles sur pointes (choix de l'exploitation) ---------- */
// stade « sur pointes » : celui où mène le remuage du catalogue (réglable), sinon le stade d'origine
const btStadePointes = (db) => { const d = opDef(db, 'remuage'); const s = d && d.stadeAuto && d.stadeAuto.actif !== false ? d.stadeAuto.stade : ''; return s && stadeDef(db, s) ? s : stadeDef(db, 'sur_pointes') ? 'sur_pointes' : ''; };
// stades dégorgeables : « sur pointes » et les stades en bouteille rangés après lui dans la liste
function btStadesDegorgeables(db) { const p = btStadePointes(db); if (!p) return null; const L = stadeList(db); const i = L.findIndex((s) => s.id === p); const fin = stadeRole(db, 'degorgement'); return L.filter((s, k) => k >= i && s.phase === 'bout' && s.id !== fin).map((s) => s.id); }
// la règle ne vaut que si le remuage se saisit : opération « Remuage » proposée et module Cave affiché (sinon tout le stock est dégorgeable)
const btRegleDegorgement = (db) => { const d = opDef(db, 'remuage'); return !!d && !d.masque && moduleActif(db, 'cave') && !!btStadePointes(db); };
function btDegorgeables(db, t, F) { const S = btRegleDegorgement(db) ? btStadesDegorgeables(db) : null; return btDispo(t, { ...(F || {}), ...(S ? { stades: S } : {}) }); }

/* ---------- emplacements de cave : arborescence (cave › galerie › travée › pile) ---------- */
const EMPLACEMENT_GENRES = [{ id: 'cave', label: 'Cave' }, { id: 'galerie', label: 'Galerie' }, { id: 'travee', label: 'Travée' }, { id: 'pile', label: 'Pile ou tas sur lattes' },
  { id: 'caisse', label: 'Caisse-palette' }, { id: 'gyropalette', label: 'Gyropalette' }, { id: 'pupitre', label: 'Pupitre' }, { id: 'palette', label: 'Palette' }, { id: 'autre', label: 'Autre' }];
const EMPLACEMENT_NOM_MAX = 60; const EMPLACEMENT_NIVEAUX_MAX = 6; const EMPLACEMENTS_MAX = 3000; const EMPLACEMENT_SERIE_MAX = 200;
const emplacements = (db) => (Array.isArray(db && db.emplacements) ? db.emplacements.filter((e) => e && e.id) : []);
const emplacementDe = (db, id) => (id ? emplacements(db).find((e) => e.id === id) || null : null);
const emplacementGenreNom = (g) => (EMPLACEMENT_GENRES.find((x) => x.id === g) || {}).label || '';
// chemin d'un emplacement : « Cave 2 › Galerie nord › Travée 14 »
function emplacementLignee(db, id) { const out = []; let e = emplacementDe(db, id); for (let i = 0; i < 20 && e; i += 1) { out.unshift(e); e = e.parentId ? emplacementDe(db, e.parentId) : null; } return out; }
const emplacementChemin = (db, id, sep) => emplacementLignee(db, id).map((e) => e.nom).join(sep || ' › ');
const emplacementEnfants = (db, parentId, siteId) => emplacements(db).filter((e) => (e.parentId || '') === (parentId || '') && (parentId || !siteId || e.siteId === siteId)).sort((a, b) => frCompareNum(a.nom, b.nom));
function emplacementDescendants(db, id) { const out = []; const va = (p, n) => { if (n > 20) return; emplacementEnfants(db, p).forEach((e) => { out.push(e.id); va(e.id, n + 1); }); }; va(id, 0); return out; }
// liste à plat d'un site, dans l'ordre de l'arbre : [{ e, niveau, chemin }] (masqués écartés sauf « garder »)
function emplacementsArbre(db, siteId, garder) {
  const out = []; const va = (p, n) => { if (n >= 20) return; emplacementEnfants(db, p, siteId).forEach((e) => { if (e.masque && e.id !== garder && !emplacementDescendants(db, e.id).includes(garder)) return; out.push({ e, niveau: n, chemin: emplacementChemin(db, e.id) }); va(e.id, n + 1); }); };
  va('', 0); return out;
}
// tous les sites : options d'une liste de choix (nom du site devant quand il y en a plusieurs)
function emplacementsOptions(db, garder) {
  const S = (db.sites || []).filter((s) => s && s.id); const out = [];
  S.forEach((s) => emplacementsArbre(db, s.id, garder).forEach((x) => out.push({ value: x.e.id, label: `${S.length > 1 ? `${s.nom} — ` : ''}${x.chemin}${x.e.masque ? ' (masqué)' : ''}`, niveau: x.niveau })));
  return out;
}
// opérations qui citent un emplacement (il ne se supprime plus : on le masque)
function emplacementUsage(db, id) {
  let n = 0; (db.ops || []).forEach((o) => { if (!o) return; if (o.dePlace === id || o.versPlace === id || o.placeId === id || (Array.isArray(o.flacons) && o.flacons.some((x) => x && x.place === id))) n += 1; else if (o.remise && Array.isArray(o.remise.sources) && o.remise.sources.some((s) => s && s.dePlace === id)) n += 1; });
  (db.previsions || []).forEach((p) => { const f = p && p.f; if (f && (f.dePlace === id || f.versPlace === id || f.placeId === id)) n += 1; });
  return n + flaconsRangUsage(db, id);
}
function emplacementSave(db, s, id, uid) {
  const old = id ? emplacementDe(db, id) : null; if (id && !old) return fail('Emplacement introuvable.');
  const nom = String((s && s.nom) || '').trim().replace(/\s+/g, ' '); if (!nom) return fail('Indiquez le nom de l’emplacement.', { champ: 'nom' });
  if (nom.length > EMPLACEMENT_NOM_MAX) return fail(`Nom trop long (${EMPLACEMENT_NOM_MAX} caractères au plus).`, { champ: 'nom' });
  const parentId = s.parentId !== undefined ? String(s.parentId || '') : old ? old.parentId || '' : ''; const parent = parentId ? emplacementDe(db, parentId) : null;
  if (parentId && !parent) return fail('Emplacement parent introuvable.', { champ: 'parentId' });
  if (old && parentId && (parentId === old.id || emplacementDescendants(db, old.id).includes(parentId))) return fail('Un emplacement ne peut pas être rangé dans lui-même.', { champ: 'parentId' });
  const siteId = parent ? parent.siteId : String(s.siteId || (old && old.siteId) || ((db.sites || [])[0] || {}).id || '');
  if (!siteId || !(db.sites || []).some((x) => x && x.id === siteId)) return fail('Site introuvable.', { champ: 'siteId' });
  const sous = old ? 1 + Math.max(0, ...emplacementDescendants(db, old.id).map((d) => emplacementLignee(db, d).length - emplacementLignee(db, old.id).length)) : 1;
  if ((parent ? emplacementLignee(db, parent.id).length : 0) + sous > EMPLACEMENT_NIVEAUX_MAX) return fail(`Pas plus de ${EMPLACEMENT_NIVEAUX_MAX} niveaux d’emplacements.`, { champ: 'parentId' });
  if (emplacements(db).some((e) => e.id !== (old && old.id) && (e.parentId || '') === parentId && (parentId || e.siteId === siteId) && norm(e.nom) === norm(nom))) return fail(`« ${nom} » existe déjà à cet endroit.`, { champ: 'nom' });
  const genre = s.genre !== undefined ? String(s.genre || '') : old ? old.genre || '' : ''; if (genre && !EMPLACEMENT_GENRES.some((g) => g.id === genre) && !(old && old.genre === genre)) return fail('Type d’emplacement inconnu.', { champ: 'genre' });
  let capacite = old ? old.capacite : undefined;
  if (s.capacite !== undefined) { const v = String(s.capacite == null ? '' : s.capacite).trim(); if (v === '') capacite = undefined; else { const c = num(v); if (!hasNum(v) || c < 0 || Math.round(c) !== c || c > 9999999) return fail('Capacité invalide (nombre entier de flacons).', { champ: 'capacite' }); capacite = c; } }
  let capC = old ? old.capaciteCaisses : undefined; if (s.capaciteCaisses !== undefined) { const x = emplacementCaissesLire(s.capaciteCaisses); if (x.msg) return fail(x.msg, { champ: 'capaciteCaisses' }); capC = x.v; } // 0.175.0-alpha.1 : capacité en caisses
  if (!old && emplacements(db).length >= EMPLACEMENTS_MAX) return fail(`Pas plus de ${EMPLACEMENTS_MAX} emplacements.`);
  if (!Array.isArray(db.emplacements)) db.emplacements = [];
  const notes = s.notes !== undefined ? String(s.notes || '').slice(0, 300) : old ? old.notes || '' : '';
  const maintenant = new Date().toISOString();
  if (old) {
    const avSite = old.siteId; const deplace = (old.parentId || '') !== parentId || avSite !== siteId; const de = deplace ? emplacementChemin(db, old.id) : ''; Object.assign(old, { nom, parentId, siteId, genre, notes, maj: maintenant, majPar: uid || '' }); if (capC === undefined) delete old.capaciteCaisses; else old.capaciteCaisses = capC; if (deplace) emplacementTracer(db, old, de, s.date, uid); // 0.175.0-alpha.1 : trace d'un emplacement rangé ailleurs
    if (capacite === undefined) delete old.capacite; else old.capacite = capacite;
    if (s.masque !== undefined) { if (s.masque) old.masque = true; else delete old.masque; }
    if (avSite !== siteId) emplacementDescendants(db, old.id).forEach((d) => { const e = emplacementDe(db, d); if (e) e.siteId = siteId; });
    return okr({ id: old.id });
  }
  const e = { id: nid(db, 'emp'), nom, parentId, siteId, genre, ...(capacite !== undefined ? { capacite } : {}), ...(capC !== undefined ? { capaciteCaisses: capC } : {}), ...(notes ? { notes } : {}), par: uid || '', le: maintenant };
  db.emplacements.push(e); return okr({ id: e.id });
}
function emplacementDelete(db, id) {
  const e = emplacementDe(db, id); if (!e) return fail('Emplacement introuvable.');
  if (emplacementEnfants(db, id).length) return fail('Cet emplacement en contient d’autres : supprimez-les ou déplacez-les d’abord.');
  const n = emplacementUsage(db, id); if (n) return fail(`Cet emplacement est cité par ${n} opération(s) : masquez-le plutôt (il reste lisible dans l’historique).`);
  db.emplacements = db.emplacements.filter((x) => x && x.id !== id); return okr();
}
// noms en série : « Travée 01 » … « Travée 20 » (noms déjà pris sautés)
function emplacementsSerieNoms(db, s) {
  const pre = String((s && s.prefixe) || '').replace(/\s+/g, ' '); const de = Math.round(num(s.de)); const a = Math.round(num(s.a)); const ch = Math.max(0, Math.min(6, Math.round(num(s.chiffres))));
  if (!hasNum(s.de) || !hasNum(s.a) || de < 0 || a < de) return { msg: 'Numéros de la série invalides (du premier au dernier).', champ: 'de' };
  if (a - de + 1 > EMPLACEMENT_SERIE_MAX) return { msg: `Pas plus de ${EMPLACEMENT_SERIE_MAX} emplacements à la fois.`, champ: 'a' };
  const parentId = String(s.parentId || ''); const siteId = parentId ? (emplacementDe(db, parentId) || {}).siteId : s.siteId;
  const pris = new Set(emplacements(db).filter((e) => (e.parentId || '') === parentId && (parentId || e.siteId === siteId)).map((e) => norm(e.nom)));
  const noms = []; const sautes = []; for (let i = de; i <= a; i += 1) { const n = `${pre}${ch ? String(i).padStart(ch, '0') : i}`.trim(); if (!n) return { msg: 'Indiquez le début du nom.', champ: 'prefixe' }; if (pris.has(norm(n))) sautes.push(n); else { noms.push(n); pris.add(norm(n)); } }
  return { noms, sautes };
}
function emplacementsCreerSerie(db, s, uid) {
  const r = emplacementsSerieNoms(db, s); if (r.msg) return fail(r.msg, { champ: r.champ }); if (!r.noms.length) return fail('Tous ces emplacements existent déjà.', { champ: 'prefixe' });
  const ids = []; for (const nom of r.noms) { const x = emplacementSave(db, { nom, parentId: s.parentId || '', siteId: s.siteId, genre: s.genre || '', capacite: s.capacite, capaciteCaisses: s.capaciteCaisses }, null, uid); if (!x.ok) return x; ids.push(x.id); }
  return okr({ ids, n: ids.length, sautes: r.sautes });
}
// bouteilles par emplacement à la date de l'état rejoué : { [place | '']: { nb, tas [{ lotId, format, stade, nb }] } } ; total(place) = avec ses sous-emplacements
function emplacementsOccupation(db, R) {
  const m = {}; Object.values((R && R.tir) || {}).forEach((t) => btTas(t).forEach((c) => { const x = (m[c.place] = m[c.place] || { nb: 0, tas: [] }); x.nb += c.nb; x.tas.push({ lotId: t.lotId, format: c.format, stade: c.stade, nb: c.nb, ...(c.cond ? { cond: c.cond, ...(c.cond === 'caisse' ? { caisse: c.caisse, ref: c.ref, par: c.par } : {}) } : {}) }); }));
  // 0.181.0-alpha.1 : flacons dégorgés, mis, habillés ou en cartons rangés dans un emplacement
  flaconsRanges(db, R).forEach((c) => { const x = (m[c.place] = m[c.place] || { nb: 0, tas: [] }); x.nb += c.nb; x.tas.push(c); });
  const total = (id) => (m[id] ? m[id].nb : 0) + sum(emplacementDescendants(db, id), (d) => (m[d] ? m[d].nb : 0));
  return { par: m, total, sans: m[''] ? m[''].nb : 0 };
}
// capacité dépassée (jamais un refus) : [{ id, chemin, nb, capacite }]
function emplacementsTropPleins(db, R) { const o = emplacementsOccupation(db, R); return emplacements(db).filter((e) => hasNum(e.capacite) && e.capacite > 0 && o.total(e.id) > e.capacite).map((e) => ({ id: e.id, chemin: emplacementChemin(db, e.id), nb: o.total(e.id), capacite: e.capacite })); }

/* ---------- étapes sur des bouteilles : champs de la saisie, contrôle ---------- */
// champs « bouteilles » d'une étape, d'une sortie ou d'un dégorgement (normalisés ; rien = toutes les bouteilles, où qu'elles soient)
function btChampsSpec(f, avecVers) {
  const o = {}; if (hasNum(f.nb) && num(f.nb) > 0) o.nb = num(f.nb); if (f.format) o.format = String(f.format); if (f.deStade) o.deStade = String(f.deStade);
  if (f.dePlace) o.dePlace = String(f.dePlace); if (avecVers && f.versPlace) o.versPlace = String(f.versPlace);
  Object.assign(o, btDeRangChamp(f.deRangChoix)); // 0.148.0-alpha.1 : rangement d'origine choisi (pupitre, caisses, vrac)
  return o;
}
// filtre des tas d'après une opération
const btFiltreOp = (op, plus) => ({ ...(op.format ? { format: op.format } : {}), ...(op.deStade ? { stades: [op.deStade] } : {}), ...(btPlaceChamp(op.dePlace) !== undefined ? { place: btPlaceChamp(op.dePlace) } : {}), ...(op.deRang && BT_RANGEMENTS.some((x) => x.id === op.deRang) ? { cond: op.deRang === 'vrac' ? '' : op.deRang } : {}), ...(op.deRang === 'caisse' && op.deRef ? { ref: String(op.deRef) } : {}), ...(plus || {}) });
// contrôle d'une étape sur les bouteilles d'un lot à l'état R (juste avant l'opération) → { msg, champ } ou null
function btEtapeControle(db, R, spec) {
  const t = ((R && R.tir) || {})[spec.lotId]; if (!t || !(t.nb > 0)) return null;
  for (const k of ['dePlace', 'versPlace']) { const v = spec[k]; if (v && v !== BT_SANS_PLACE && !emplacementDe(db, v)) return { msg: 'Emplacement introuvable.', champ: k }; }
  if (spec.deStade && !stadeDef(db, spec.deStade)) return { msg: 'État des flacons inconnu.', champ: 'deStade' };
  if (hasNum(spec.nb)) { const n = num(spec.nb); if (!(n > 0) || Math.round(n) !== n) return { msg: 'Indiquez un nombre entier de flacons.', champ: 'nb' };
    const F = btFiltreOp(spec, spec.newStade && !spec.deStade ? { sauf: spec.newStade } : {}); const d = btDispo(t, F);
    if (btRangFormats(spec.rangement).length) { const rf = btRangFormatsControle(spec.rangement, (x) => btDispo(t, { ...F, format: x })); if (rf) return rf; } // 0.175.0-alpha.1 : caisses par format
    if (n > d + 1e-9) return { msg: d > 0 ? `Seulement ${fmt(d)} flacon(s) correspondent à ce choix à cette date (${fmt(t.nb)} en stock pour ce lot).` : spec.newStade && !spec.deStade && btDispo(t, btFiltreOp(spec)) > 0 ? `Ces flacons sont déjà au stade « ${stadeLabel(db, spec.newStade)} ».` : 'Aucun flacon ne correspond à ce choix à cette date.', champ: 'nb' }; }
  return null;
}
// lots proposés à une étape de cave, à une sortie ou à une remise en cercle : lots de tirage qui ont des bouteilles
const btLots = (R) => Object.values((R && R.tir) || {}).filter((t) => t && t.nb > 0);

/* ---------- plusieurs lots en une saisie (étapes de cave, sorties) ---------- */
const BT_MULTI_MAX = 100;
const btMultiPossible = (db, type) => type === 'etape' || type === 'casse';
const btMultiAction = (type, catId) => `bt:${catId || type}`;
const btLigneVide = () => ({ cle: `b${Math.random().toString(36).slice(2, 9)}`, lotId: '', nb: '', format: '', deStade: '', dePlace: '', versPlace: '' });
const btLotChamp = (type) => (type === 'casse' || type === 'degorgement' ? 'sourceLotId' : 'lotId'); // 0.148.0-alpha.1 : le dégorgement aussi (ses champs de flacons ne s'affichaient pas)
const btRemplies = (f) => (Array.isArray(f && f.btLots) ? f.btLots.filter((a) => a && a.lotId) : []);
// état du formulaire d'un autre lot : valeurs communes du premier, lot et bouteilles propres
function btLigneForm(type, f, a) { const g = { ...f }; delete g.btLots; g[btLotChamp(type)] = a.lotId; g.nb = a.nb; g.format = a.format || ''; g.deStade = a.deStade || ''; g.dePlace = a.dePlace || ''; if (type === 'etape') g.versPlace = a.versPlace !== undefined && a.versPlace !== '' ? a.versPlace : f.versPlace || ''; if (a.editId) g.codifAuto = null; return btLignePoser(type, g, f, a); } // 0.181.0-alpha.1 : date, heure, caisses et rangement d'origine propres
function btDepuisOp(o, f0) { return { ...(f0 ? btLignePropres(f0, { date: o.date, heure: o.heure, deRangChoix: btDeRangValeur(o), rangement: btRangementVersForm(o.rangement) }) : {}), cle: o.id, editId: o.id, lotId: o.lotId || o.sourceLotId || '', nb: hasNum(o.nb) ? String(o.nb) : '', format: o.format || '', deStade: o.deStade || '', dePlace: o.dePlace || '', versPlace: o.versPlace || '' }; }
function btDepuisForm(f, prevId, type, f0) { return { ...(f0 ? btLignePropres(f0, f) : {}), cle: prevId, prevId, lotId: f[btLotChamp(type)] || '', nb: f.nb || '', format: f.format || '', deStade: f.deStade || '', dePlace: f.dePlace || '', versPlace: f.versPlace || '' }; }
function btMultiControle(type, f) {
  const L = Array.isArray(f.btLots) ? f.btLots : []; if (L.length > BT_MULTI_MAX) return { msg: `Pas plus de ${BT_MULTI_MAX + 1} lots en une saisie.`, champ: 'btLots' };
  const vus = new Set([[f[btLotChamp(type)], f.format || '', f.deStade || '', f.dePlace || ''].join('|')]);
  for (let i = 0; i < L.length; i += 1) { const a = L[i]; if (!a || !a.lotId) continue; const k = [a.lotId, a.format || '', a.deStade || '', a.dePlace || ''].join('|'); if (vus.has(k)) return { msg: 'Ce lot figure déjà dans la saisie avec le même choix de flacons.', champ: `btLots.${i}` }; vus.add(k); }
  return null;
}

/* ---------- sorties de bouteilles sur lattes (opérations de comportement « casse ») ---------- */
const BT_SORTIES = [{ id: 'casse', label: 'Casse' }, { id: 'prelevement', label: 'Prélèvement (dégustation, laboratoire, œnothèque)' }, { id: 'vente', label: 'Vente ou cession sur lattes' }, { id: 'destruction', label: 'Destruction' },
  { id: 'ecart', label: 'Écartés au dégorgement' }, { id: 'inventaire', label: 'Manquant à l’inventaire' }]; // 0.104.0-alpha.1 : bouteilles écartées, écarts d'inventaire
// nature d'une sortie : celle de l'opération, sinon celle de son opération du catalogue, sinon la casse
const btSortieNature = (db, op) => { const n = (op && op.sortie && op.sortie.nature) || ((opDef(db, (op && op.sousType) || '') || {}).sortie) || 'casse'; return BT_SORTIES.some((x) => x.id === n) ? n : 'casse'; };
const btSortieNom = (n) => (BT_SORTIES.find((x) => x.id === n) || BT_SORTIES[0]).label;
function btSortieSpec(db, f, catId) {
  const nature = (opDef(db, catId || '') || {}).sortie || (f.sortie && f.sortie.nature) || ''; if (!nature || nature === 'casse') return null;
  const o = { nature }; const d = String((f.sortieDestinataireId) || '').trim(); if (d) o.destinataireId = d; const r = String(f.sortieRef || '').trim().slice(0, 80); if (r) o.ref = r;
  return o;
}

/* ---------- remise en cercle : bouteilles (sur lattes, sur pointes, dégorgées) remises en cuve ---------- */
/* Une remise en cercle est une réception de vin (type 'reprise', sousType 'remise_cercle') dans une cuve : toutes les versions voient le
   vin en cuve ; ici le rejeu retire aussi les bouteilles de leurs lots (op.remise.sources) et relie le nouveau lot à ses lots d'origine. */
const REMISE_SOUS_TYPE = 'remise_cercle';
const REMISE_SOURCES_MAX = 40;
const estRemise = (op) => !!op && op.type === 'reprise' && op.sousType === REMISE_SOUS_TYPE;
const remiseSources = (op) => (op && op.remise && Array.isArray(op.remise.sources) ? op.remise.sources.filter((s) => s && typeof s === 'object' && (s.lotId || s.finiId) && num(s.nb) > 0) : []);
// bouteilles dégorgées d'un lot fini déjà remises en cercle (sauf par l'opération corrigée)
const finiRemis = (db, finiId, sauf) => sum((db.ops || []).filter((o) => estRemise(o) && o.id !== sauf), (o) => sum(remiseSources(o).filter((s) => s.kind === 'fini' && s.finiId === finiId), (s) => num(s.nb)));
// bouteilles d'un lot fini encore disponibles pour une remise en cercle : ni habillées, ni déjà remises
const finiDispoRemise = (db, finiId, sauf) => { const f = (db.lotsFinis || []).find((x) => x && x.id === finiId); if (!f || f.mise) return 0; return habStock(db, { type: 'fini', id: finiId }, { sauf }); }; // 0.165.0-alpha.1 : stock physique (16jza)
const finiContenanceL = (f) => num(f && f.volBouteilleL) || num(((f && f.formats) || [])[0] && f.formats[0].L) || 0.75;
// lots proposés : lots de tirage qui ont des bouteilles, lots dégorgés qui ont des bouteilles non habillées
function remiseLotsProposes(db, R, sauf) {
  const out = []; btLots(R).forEach((t) => out.push({ kind: 'tirage', id: t.lotId, lotId: t.lotId, code: (R.lots[t.lotId] || {}).code || '', nb: t.nb }));
  (db.lotsFinis || []).forEach((f) => { if (!f || f.mise || (R.upTo && f.date > R.upTo)) return; const d = finiDispoRemise(db, f.id, sauf); if (d > 0) out.push({ kind: 'fini', id: f.id, finiId: f.id, lotId: f.sourceLotId, code: f.code || '', nb: d }); });
  return out.sort((a, b) => frCompareNum(a.code, b.code));
}
function remiseCodeDefaut(db, date, exclure) {
  const p = `RC${pad(yearOf(isoOK(date) ? date : todayISO()) % 100)}-`; let n = 0;
  (db.lots || []).forEach((l) => { if (!l || (exclure && l.id === exclure)) return; const m = String(l.code || '').match(new RegExp(`^${p}(\\d+)$`)); if (m) n = Math.max(n, +m[1]); });
  return `${p}${pad(n + 1)}`;
}
// contenance d'une source et volume de ses bouteilles (litres)
function remiseSourceL(db, R, s) {
  if (s.kind === 'fini') return finiContenanceL((db.lotsFinis || []).find((x) => x && x.id === s.finiId));
  const t = ((R && R.tir) || {})[s.lotId]; return tirFormatL(t, tirFormatDe(t, s.format), s.L, ((R && R.tirVol) || {})[s.lotId]);
}
// spécification d'une remise en cercle d'après le formulaire ; R = état juste avant l'opération → { spec } | { error, champ }
function remiseSpec(db, R, s, old) {
  if (!isoValide(s.date)) return { error: 'Date invalide.', champ: 'date' };
  const L = (Array.isArray(s.sources) ? s.sources : []).map((x, i) => ({ x, i })).filter(({ x }) => x && (x.lotId || x.finiId || num(x.nb) > 0));
  if (!L.length) return { error: 'Choisissez au moins un lot de flacons à remettre en cercle.', champ: 'sources' };
  if (L.length > REMISE_SOURCES_MAX) return { error: `Pas plus de ${REMISE_SOURCES_MAX} lignes.`, champ: 'sources' };
  const sources = []; const vus = new Set();
  for (const { x, i } of L) {
    const kind = x.kind === 'fini' ? 'fini' : 'tirage'; const n = num(x.nb);
    if (kind === 'fini' ? !x.finiId : !x.lotId) return { error: 'Choisissez le lot de flacons.', champ: `sources.${i}.lotId` };
    if (!(n > 0) || Math.round(n) !== n) return { error: 'Indiquez un nombre entier de flacons.', champ: `sources.${i}.nb` };
    if (kind === 'fini') {
      const f = (db.lotsFinis || []).find((y) => y && y.id === x.finiId); if (!f || f.mise) return { error: 'Lot dégorgé introuvable.', champ: `sources.${i}.lotId` };
      if (f.date > s.date) return { error: `Le lot ${f.code} a été dégorgé après cette date.`, champ: `sources.${i}.lotId` };
      const d = finiDispoRemise(db, f.id, old && old.id); if (n > d + 1e-9) return { error: `Seulement ${fmt(d)} flacon(s) dégorgé(s) non habillé(s) dans « ${f.code} ».`, champ: `sources.${i}.nb` };
      const k = `f|${f.id}`; if (vus.has(k)) return { error: 'Ce lot figure déjà dans la remise en cercle.', champ: `sources.${i}.lotId` }; vus.add(k);
      sources.push({ kind, finiId: f.id, lotId: f.sourceLotId || '', nb: n, L: finiContenanceL(f), ...(f.formats && f.formats[0] && f.formats[0].format ? { format: f.formats[0].format } : {}) });
    } else {
      const t = (R.tir || {})[x.lotId]; if (!t || !(t.nb > 0)) return { error: 'Ce lot n’a plus de flacons à cette date.', champ: `sources.${i}.lotId` };
      const F = tirRestants(t); const fm = x.format || (F.length === 1 ? F[0].format : ''); if (!fm && F.length > 1) return { error: 'Choisissez le format des flacons (le lot en a plusieurs).', champ: `sources.${i}.format` };
      for (const c of ['dePlace']) { const v = x[c]; if (v && v !== BT_SANS_PLACE && !emplacementDe(db, v)) return { error: 'Emplacement introuvable.', champ: `sources.${i}.${c}` }; }
      const rgO = btDeRangChamp(x.deRangChoix !== undefined ? x.deRangChoix : btDeRangValeur(x)); const filtre = btFiltreOp({ format: fm, deStade: x.deStade || '', dePlace: x.dePlace || '', ...rgO }); /* 0.181.0-alpha.1 : pris sur pupitre, dans des caisses ou en vrac */ const d = btDispo(t, filtre);
      if (n > d + 1e-9) return { error: `Seulement ${fmt(d)} flacon(s) correspondent à ce choix à cette date.`, champ: `sources.${i}.nb` };
      const k = `t|${x.lotId}|${fm}|${x.deStade || ''}|${x.dePlace || ''}|${btDeRangValeur(rgO)}`; if (vus.has(k)) return { error: 'Ce lot figure déjà dans la remise en cercle avec le même choix de flacons.', champ: `sources.${i}.lotId` }; vus.add(k);
      sources.push({ kind, lotId: x.lotId, nb: n, L: tirFormatL(t, fm, 0, (R.tirVol || {})[x.lotId]), ...(fm ? { format: fm } : {}), ...(x.deStade ? { deStade: x.deStade } : {}), ...(x.dePlace ? { dePlace: x.dePlace } : {}), ...rgO });
    }
  }
  const c = (db.contenants || []).find((y) => y && y.id === s.contenantId); if (!c) return { error: 'Choisissez la cuve qui reçoit le vin.', champ: 'contenantId' };
  const bouteillesL = sum(sources, (x) => x.nb * x.L); const vol = hasNum(s.volL) ? num(s.volL) : NaN;
  if (!(vol > 0)) return { error: 'Indiquez le volume de vin obtenu en cuve.', champ: 'volL' };
  if (vol > bouteillesL + VOL_TOLERANCE_L) return { error: `Le volume obtenu (${fmtL(vol)}) dépasse le contenu des flacons (${fmtL(bouteillesL)}).`, champ: 'volL' };
  const code = String(s.code || '').trim(); if (!code) return { error: 'Indiquez le n° du lot remis en cercle.', champ: 'code' };
  if (codePrisEtape(db, codifStadePourOp(db, 'reprise', { sousType: REMISE_SOUS_TYPE }), code, old ? [old.lotId] : [])) return { error: `Le code de lot « ${code} » existe déjà.`, champ: 'code' };
  if (s.stade && !stadeDef(db, s.stade)) return { error: 'Stade inconnu.', champ: 'stade' };
  const lots = sources.map((x) => R.lots[x.lotId] || lotById(db, x.lotId) || {}); const qs = lots.map((l) => l.qualif).filter(Boolean); const mil = uniq(lots.map((l) => String(l.millesime || '')).filter(Boolean));
  const spec = { type: 'reprise', sousType: REMISE_SOUS_TYPE, date: s.date, ...(s.heure ? { heure: s.heure } : {}), contenantId: c.id, volL: vol, origine: 'retour',
    lotSpec: { code, designation: String(s.designation || '').trim() || code, type: 'vin_clair', qualifId: qs.length ? minQualif(qs) : 'conv', millesime: mil.length === 1 ? mil[0] : '', ...(s.codif ? { codif: s.codif } : {}) },
    couleur: mixCouleur(db, lots.map((l) => l.couleur).filter(Boolean)) || couleurDefaut(db), stade: s.stade || stadeRole(db, 'clair') || 'vin_clair',
    remise: { sources, bouteillesL: Math.round(bouteillesL * 100) / 100, ...(s.declarationId ? { declarationId: String(s.declarationId) } : {}) },
    operateurs: Array.isArray(s.operateurs) ? s.operateurs.filter(Boolean) : [], notes: String(s.notes || '').trim() };
  if (s.reunion !== undefined) spec.reunion = s.reunion;
  return { spec, bouteillesL, perteL: Math.max(0, bouteillesL - vol) };
}
function remiseSave(db, s, editId, opts) {
  const old = editId ? (db.ops || []).find((o) => o && o.id === editId) : null; if (editId && !estRemise(old)) return fail('Remise en cercle introuvable.');
  const R0 = isoValide(s.date) ? replayAvant(db, { date: s.date, seq: opSeqPour(db, s, old) }, old ? [editId] : []) : replay(db);
  const x = remiseSpec(db, R0, s, old); if (x.error) return fail(x.error, { champ: x.champ });
  const r = opSave(db, x.spec, editId, opts); if (!r.ok) return r;
  if (x.spec.remise.declarationId) { const d = declRemiseDe(db, x.spec.remise.declarationId); if (d) d.opId = (r.op && r.op.id) || (old && old.id) || d.opId; }
  return r;
}
// état d'un formulaire d'après une remise enregistrée
function remiseVersForm(db, op) {
  const ls = op.lotSpec || {}; return { date: op.date, heure: op.heure || '', contenantId: op.contenantId || '', volL: hasNum(op.volL) ? String(op.volL).replace('.', ',') : '', code: ls.code || '', designation: ls.designation || '', stade: op.stade || '',
    sources: remiseSources(op).map((s) => ({ kind: s.kind === 'fini' ? 'fini' : 'tirage', lotId: s.kind === 'fini' ? '' : s.lotId, finiId: s.finiId || '', nb: String(s.nb), format: s.format || '', deStade: s.deStade || '', dePlace: s.dePlace || '', deRangChoix: btDeRangValeur(s) })),
    declarationId: (op.remise && op.remise.declarationId) || '', operateurs: op.operateurs || [], notes: op.notes || '' };
}
const remiseTexte = (db, op) => { const S = remiseSources(op); return `${fmt(sum(S, (s) => num(s.nb)))} flacon(s) remis en cercle → ${fmtL(op.volL)}`; };

/* ---------- déclaration préalable de remise en cercle ----------
   Relevé du 12/12/2026 dans les cahiers des charges homologués en vigueur (Bulletin officiel du ministère de l'Agriculture, mêmes textes que
   16of) : « Toute remise en cercle fait l'objet d'une déclaration préalable au minimum quarante-huit heures avant le début des opérations
   auprès de l'organisme de contrôle agréé. Cette déclaration préalable indique notamment la nature, le volume et, le cas échéant, le
   millésime des produits mis en œuvre. » — lu dans : Champagne (arrêté du 31/07/2025, ch. II, I, 5°), Crémant d'Alsace, Clairette de Die,
   Crémant de Die, Crémant de Limoux, Limoux (vins mousseux), Vouvray, Vin de Savoie (crémant) ; IGP Lorraine : auprès de l'organisme de
   défense et de gestion ET de l'organisme de contrôle ; Montlouis-sur-Loire : « dans des délais fixés dans le plan d'inspection » ;
   Saint-Péray : « selon les modalités définies dans le plan de contrôle », modèle de l'organisme de contrôle. Non trouvée dans les cahiers
   des Crémants de Bourgogne, de Loire, du Jura et de Bordeaux, de Saumur, Touraine, Gaillac, Bugey, Seyssel, Bourgogne mousseux ni des IGP
   à vins mousseux (lus le même jour) : rien n'y est exigé par le cahier — le plan de contrôle peut en disposer autrement (à vérifier).
   Champagne : formulaire de l'AIDAC « Déclaration préalable de remise en cercle » (lu le 12/12/2026) — à transmettre à l'AIDAC et à la
   recette locale des douanes (ou recette de domiciliation), une copie gardée par l'opérateur ; rubriques reprises ici une à une.
   delai : '48' (heures) | 'plan' (délais du plan de contrôle ou d'inspection) ; dest : 'oc' | 'odg+oc' ; v : version du texte lu. */
const REMISE_REGLES_RELEVE = '2026-12-12';
const REMISE_REGLES = {
  'champagne:champagne': { delai: '48', dest: 'oc', oc: 'AIDAC', douane: true, v: 'arrêté du 31 juillet 2025, chapitre II, I, 5°' },
  'alsace:cremant d\'alsace': { delai: '48', dest: 'oc', v: 'cahier des charges publié au BO Agri du 15 janvier 2026, chapitre II, I, 8' },
  'alsace:lorraine': { delai: '48', dest: 'odg+oc', v: 'arrêté du 11 décembre 2023' },
  'rhone:clairette de die': { delai: '48', dest: 'oc', v: 'arrêté du 9 décembre 2024' },
  'rhone:cremant de die': { delai: '48', dest: 'oc', v: 'arrêté du 9 décembre 2024' },
  'languedoc:cremant de limoux': { delai: '48', dest: 'oc', v: 'cahier des charges publié au BO Agri du 19 octobre 2017' },
  'languedoc:limoux': { delai: '48', dest: 'oc', v: 'décret n° 2011-1788 du 5 décembre 2011' },
  'loire:vouvray': { delai: '48', dest: 'oc', v: 'arrêté du 29 novembre 2023, chapitre II, I, 9' },
  'jura_savoie:vin de savoie / savoie': { delai: '48', dest: 'oc', v: 'arrêté du 14 juin 2023' },
  'loire:montlouis-sur-loire': { delai: 'plan', dest: 'oc', v: 'arrêté du 27 octobre 2026' },
  'rhone:saint-peray': { delai: 'plan', dest: 'oc', modele: true, v: 'cahier des charges publié au BO Agri du 7 août 2025' },
};
const REMISE_DELAI_H = 48;
// références du référentiel (cahier des charges) des appellations de lots : [{ refId, label }]
function remiseAppellations(db, R, lotIds) {
  const out = {}; uniq((lotIds || []).filter(Boolean)).forEach((id) => { let A = []; try { A = effAppellations(db, R, id) || []; } catch (e) { A = []; }
    A.forEach((a) => { let cdc = null; try { cdc = (typeof cdcDeListe === 'function' && cdcDeListe(db, a.appId)) || (typeof cdcDe === 'function' && cdcDe(a.appId)) || null; } catch (e) { cdc = null; }
      const k = (cdc && cdc.id) || a.appId; if (k && !out[k]) out[k] = { refId: (cdc && cdc.id) || '', label: a.label || (cdc && cdc.nom) || '' }; }); });
  return Object.values(out);
}
// règle applicable à des lots : la plus exigeante des appellations → { delaiH (48 | null), plan, dest, douane, oc, textes [{ label, v }], sans [labels sans règle], champagne }
function remiseRegle(db, R, lotIds) {
  const A = remiseAppellations(db, R, lotIds); const avec = A.filter((a) => REMISE_REGLES[a.refId]); const r = avec.map((a) => REMISE_REGLES[a.refId]);
  return { delaiH: r.some((x) => x.delai === '48') ? REMISE_DELAI_H : null, plan: r.some((x) => x.delai === 'plan'), odg: r.some((x) => x.dest === 'odg+oc'), exigee: r.length > 0,
    douane: r.some((x) => x.douane), oc: (r.find((x) => x.oc) || {}).oc || '', modele: r.some((x) => x.modele), champagne: avec.some((a) => a.refId === 'champagne:champagne'),
    textes: avec.map((a) => ({ label: a.label, v: REMISE_REGLES[a.refId].v })), sans: A.filter((a) => !REMISE_REGLES[a.refId]).map((a) => a.label), appellations: A.map((a) => a.label) };
}
// destinataires à écrire sur le document
function remiseDestinataires(regle) {
  const out = []; if (!regle || !regle.exigee) { out.push('à l’organisme de contrôle de l’appellation, selon son plan de contrôle'); return out; }
  out.push(regle.oc ? `à l’${regle.oc} (organisme de contrôle agréé), par courrier ou par courriel` : 'à l’organisme de contrôle agréé');
  if (regle.odg) out.push('à l’organisme de défense et de gestion'); if (regle.douane) out.push('à la recette locale des douanes ou à la recette de domiciliation');
  return out;
}
const declRemises = (db) => (Array.isArray(db && db.declarationsRemise) ? db.declarationsRemise.filter((d) => d && d.id) : []);
const declRemiseDe = (db, id) => declRemises(db).find((d) => d.id === id) || null;
const DECL_REMISE_STATUTS = [{ id: 'brouillon', label: 'Brouillon' }, { id: 'deposee', label: 'Déposée' }];
// déclarant : identité de la société et identifiants (mêmes données que la DRM et les déclarations de tirage)
function declRemiseDeclarant(db) {
  const e = db.entreprise || {}; const d = typeof drmReglage === 'function' ? drmReglage(db) : {}; const s = (db.settings && db.settings.declarationTirage) || {};
  return { nom: e.nom || '', adresse: e.adresse || '', telephone: e.telephone || e.tel || '', mobile: e.mobile || '', evv: d.cvi || '', accise: d.accise || '', civc: d.civc || s.codeRecoltant || '', signataire: s.signataire || '', faitA: s.faitA || '' };
}
// lignes proposées d'après des sources (une qualité par ligne) : nature (appellation), qualité, année de tirage, millésime, contenance, cols
function declRemiseLignes(db, R, sources) {
  return (sources || []).filter((s) => s && (s.lotId || s.finiId) && num(s.nb) > 0).map((s, i) => {
    const fini = s.kind === 'fini' ? (db.lotsFinis || []).find((x) => x && x.id === s.finiId) : null; const lotId = fini ? fini.sourceLotId : s.lotId; const lot = (R && R.lots && R.lots[lotId]) || lotById(db, lotId) || {};
    const A = remiseAppellations(db, R, [lotId]); const dt = typeof effDateTirage === 'function' ? effDateTirage(db, lotId) : '';
    const mill = typeof effMillesimeRevendique === 'function' ? effMillesimeRevendique(db, R, lotId) : false;
    const qualite = [fini ? fini.designation || fini.code : lot.designation && lot.designation !== lot.code ? lot.designation : '', couleurLabel(db, lot.couleur), lot.qualif && lot.qualif !== 'conv' ? qLabel(lot.qualif) : '', fini ? 'dégorgé' : s.deStade ? stadeCourt(db, s.deStade) : ''].filter(Boolean).join(' · ');
    return { id: `l${i + 1}`, kind: fini ? 'fini' : 'tirage', lotId: lotId || '', ...(fini ? { finiId: fini.id } : {}), code: fini ? fini.code : lot.code || '', nature: A.map((a) => a.label).join(' / '), qualite, anneeTirage: isoOK(dt) ? String(yearOf(dt)) : '', millesime: mill && lot.millesime && lot.millesime !== 'NV' ? String(lot.millesime) : '',
      volUnitaireL: remiseSourceL(db, R, s), cols: num(s.nb) };
  });
}
function declRemiseLignesNorm(L) {
  const out = []; for (const [i, x] of (Array.isArray(L) ? L : []).entries()) { if (!x || typeof x !== 'object') continue; const cols = num(x.cols); const vu = num(x.volUnitaireL);
    if (!String(x.nature || '').trim() && !String(x.qualite || '').trim() && !(cols > 0)) continue;
    if (!(cols > 0) || Math.round(cols) !== cols) return { msg: 'Indiquez un nombre entier de cols.', champ: `lignes.${i}.cols` };
    if (!(vu > 0) || vu > 30) return { msg: 'Volume unitaire des flacons invalide (en litres).', champ: `lignes.${i}.volUnitaireL` };
    const at = String(x.anneeTirage || '').trim(); if (at && !/^(19|20)\d\d$/.test(at)) return { msg: 'Année de tirage invalide.', champ: `lignes.${i}.anneeTirage` };
    out.push({ id: x.id || `l${out.length + 1}`, ...(x.kind ? { kind: x.kind } : {}), ...(x.lotId ? { lotId: x.lotId } : {}), ...(x.finiId ? { finiId: x.finiId } : {}), ...(x.code ? { code: String(x.code).slice(0, 60) } : {}),
      nature: String(x.nature || '').trim().slice(0, 120), qualite: String(x.qualite || '').trim().slice(0, 160), anneeTirage: at, millesime: String(x.millesime || '').trim().slice(0, 20), volUnitaireL: vu, cols }); }
  return { lignes: out };
}
const declRemiseBouteillesL = (d) => sum((d && d.lignes) || [], (x) => num(x.cols) * num(x.volUnitaireL));
function declRemiseSave(db, s, id, uid) {
  const old = id ? declRemiseDe(db, id) : null; if (id && !old) return fail('Déclaration introuvable.'); if (old && old.statut === 'deposee') return fail('Cette déclaration est déposée : rouvrez-la pour la modifier.');
  if (!isoValide(s.dateOperation)) return fail('Indiquez la date de l’opération.', { champ: 'dateOperation' });
  const n = declRemiseLignesNorm(s.lignes); if (n.msg) return fail(n.msg, { champ: n.champ }); if (!n.lignes.length) return fail('Ajoutez au moins une ligne (une qualité par ligne).', { champ: 'lignes' });
  const vp = hasNum(s.volPrevuHL) ? num(s.volPrevuHL) : NaN; if (!(vp > 0)) return fail('Indiquez le volume prévisionnel obtenu à la fin de l’opération.', { champ: 'volPrevuHL' });
  const btL = sum(n.lignes, (x) => x.cols * x.volUnitaireL); if (vp * 100 > btL + VOL_TOLERANCE_L) return fail(`Le volume prévisionnel (${fmt(vp, 2)} hL) dépasse le contenu des flacons (${fmt(btL / 100, 2)} hL).`, { champ: 'volPrevuHL' });
  if (!Array.isArray(db.declarationsRemise)) db.declarationsRemise = [];
  const maintenant = new Date().toISOString(); const t = (k, m) => String((s[k] !== undefined ? s[k] : old ? old[k] : '') || '').trim().slice(0, m);
  const champs = { date: isoValide(s.date) ? s.date : (old && old.date) || todayISO(), dateOperation: s.dateOperation, heureOperation: t('heureOperation', 5), lignes: n.lignes, volPrevuHL: vp, faitA: t('faitA', 80), signataire: t('signataire', 120), qualiteSignataire: t('qualiteSignataire', 80), notes: t('notes', 400),
    ...(s.declarant && typeof s.declarant === 'object' ? { declarant: Object.fromEntries(['nom', 'adresse', 'telephone', 'mobile', 'evv', 'accise', 'civc'].map((k) => [k, String(s.declarant[k] || '').trim().slice(0, 200)])) } : old && old.declarant ? { declarant: old.declarant } : {}) };
  if (old) { Object.assign(old, champs, { maj: maintenant, majPar: uid || '' }); if (s.opId !== undefined) old.opId = s.opId || ''; if (s.prevId !== undefined) old.prevId = s.prevId || ''; return okr({ id: old.id }); }
  const an = yearOf(champs.dateOperation); const no = declRemises(db).filter((d) => String(d.numero || '').startsWith(`RC-${an}-`)).reduce((m, d) => Math.max(m, +String(d.numero).split('-')[2] || 0), 0) + 1;
  const d = { id: nid(db, 'drc'), numero: `RC-${an}-${pad(no)}`, ...champs, statut: 'brouillon', ...(s.opId ? { opId: s.opId } : {}), ...(s.prevId ? { prevId: s.prevId } : {}), par: uid || '', le: maintenant };
  db.declarationsRemise.push(d); return okr({ id: d.id });
}
// délai avant l'opération, à un instant donné : { heures, tard (moins de 48 h), passee }
function declRemiseDelai(d, maintenant) {
  if (!d || !isoValide(d.dateOperation)) return null; const h = /^\d\d:\d\d$/.test(d.heureOperation || '') ? d.heureOperation : '08:00';
  const t0 = new Date(`${d.dateOperation}T${h}:00`).getTime(); const t1 = maintenant ? new Date(maintenant).getTime() : Date.now(); const heures = (t0 - t1) / 3600000;
  return { heures, tard: heures < REMISE_DELAI_H, passee: heures < 0 };
}
// dépôt : la déclaration est figée telle qu'envoyée (déclarant compris)
function declRemiseDeposer(db, id, s, uid) {
  const d = declRemiseDe(db, id); if (!d) return fail('Déclaration introuvable.'); if (d.statut === 'deposee') return fail('Déclaration déjà déposée.');
  const le = isoValide(s && s.deposeLe) ? s.deposeLe : todayISO(); if (le > todayISO()) return fail('La date du dépôt ne peut pas être dans le futur.', { champ: 'deposeLe' });
  const dec = d.declarant && d.declarant.nom ? d.declarant : declRemiseDeclarant(db); if (!String(dec.nom || '').trim()) return fail('Indiquez le nom ou la raison sociale du déclarant (Paramètres › Identité de la société).', { champ: 'declarant' });
  d.statut = 'deposee'; d.deposeLe = le; d.deposePar = uid || ''; d.reference = String((s && s.reference) || '').trim().slice(0, 80); d.instantane = { declarant: dec, lignes: clone(d.lignes), volPrevuHL: d.volPrevuHL, dateOperation: d.dateOperation, le: new Date().toISOString() };
  return okr();
}
function declRemiseRouvrir(db, id, motif, uid) {
  const d = declRemiseDe(db, id); if (!d) return fail('Déclaration introuvable.'); if (d.statut !== 'deposee') return fail('Cette déclaration n’est pas déposée.');
  const m = String(motif || '').trim(); if (!m) return fail('Indiquez le motif de la réouverture.', { champ: 'motif' });
  d.historique = [...(Array.isArray(d.historique) ? d.historique : []), { deposeLe: d.deposeLe, reference: d.reference || '', instantane: d.instantane || null, rouvertLe: new Date().toISOString(), motif: m.slice(0, 300), par: uid || '' }];
  d.statut = 'brouillon'; delete d.deposeLe; delete d.instantane; delete d.reference; return okr();
}
function declRemiseDelete(db, id) {
  const d = declRemiseDe(db, id); if (!d) return fail('Déclaration introuvable.'); if (d.statut === 'deposee' || (Array.isArray(d.historique) && d.historique.length)) return fail('Une déclaration déposée ne se supprime pas (elle peut être rouverte).');
  db.declarationsRemise = db.declarationsRemise.filter((x) => x && x.id !== id); return okr();
}
// remises en cercle réalisées sans déclaration déposée (rappel, jamais un refus)
const remisesSansDeclaration = (db) => (db.ops || []).filter((o) => estRemise(o) && !declRemises(db).some((d) => d.statut === 'deposee' && (d.opId === o.id || (o.remise && o.remise.declarationId === d.id))));
