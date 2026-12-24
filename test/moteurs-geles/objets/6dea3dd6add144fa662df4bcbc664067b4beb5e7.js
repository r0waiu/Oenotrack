/* ============ CAISSES ET PUPITRES EN CAVE (0.146.0-alpha.1) ============
   Demande de l'exploitation (18/12/2026) : mise sur pupitre, mise en caisse (caisse de remuage, caisse fil, caisse bois) avec un nombre
   de caisses × un nombre de flacons par caisse, aussi au tirage et après le remuage ; suivi désactivable des références de caisses, de
   leur stock et de leur inventaire ; pupitres. Choix validés : caisses × flacons = flacons concernés (dernière caisse incomplète permise),
   pupitres = emplacements de cave (type « Pupitre », capacité = places), stock = caisses possédées − caisses occupées (calculées d'après
   les flacons en cave), réglages dans Cave › Caisses & pupitres, opération « Mise en gyropalette ».

   Rangement d'un tas de flacons (état rejoué, jamais gardé) : champs du tas { cond: '' | 'pupitre' | 'caisse', caisse (type), ref, par }.
   Rangement demandé par une opération (étape de cave, tirage) : op.rangement = { mode: 'vrac' | 'pupitre' | 'caisse', type?, refId?,
   nbCaisses?, par?, derniere? } ; absent = inchangé. Une version antérieure ignore le rangement (gardé par le marqueur « av »).
   Données : settings.caisses = { actif, par, le } ; db.caissesRefs (références) ; db.caissesMouvements (entrées, sorties, inventaires).

   Le moteur ne dépend d'aucune fonction de l'interface. */

const BT_RANGEMENTS = [{ id: 'vrac', label: 'Sur lattes ou en tas' }, { id: 'pupitre', label: 'Sur pupitre' }, { id: 'caisse', label: 'En caisses' }];
const CAISSE_TYPES = [{ id: 'remuage', label: 'Caisse de remuage' }, { id: 'fil', label: 'Caisse fil' }, { id: 'bois', label: 'Caisse bois' }, { id: 'autre', label: 'Autre caisse' }];
const CAISSE_MATIERES = [{ id: 'metal', label: 'Métal (fil)' }, { id: 'bois', label: 'Bois' }, { id: 'plastique', label: 'Plastique' }, { id: 'autre', label: 'Autre' }];
const CAISSE_PAR_MAX = 5000; const CAISSES_NB_MAX = 100000; const CAISSE_REFS_MAX = 200; const CAISSE_NOM_MAX = 60; const CAISSE_MOUVS_MAX = 20000;
const caisseTypeNom = (t) => (CAISSE_TYPES.find((x) => x.id === t) || {}).label || 'Caisse';
const btRangementNom = (m) => (BT_RANGEMENTS.find((x) => x.id === m) || {}).label || '';
const caisseEntier = (v) => { if (!hasNum(v)) return null; const n = num(v); return Math.round(n) === n ? n : NaN; };

/* ---------- réglage et références ---------- */
const caissesActif = (db) => !!(db && db.settings && db.settings.caisses && db.settings.caisses.actif);
function caissesActiver(db, actif, uid, maintenant) { db.settings = db.settings || {}; db.settings.caisses = { ...(db.settings.caisses || {}), actif: !!actif, par: uid || '', le: maintenant || new Date().toISOString() }; return okr({ actif: !!actif }); }
const caisseRefs = (db) => (Array.isArray(db && db.caissesRefs) ? db.caissesRefs.filter((r) => r && r.id) : []);
const caisseRefDe = (db, id) => (id ? caisseRefs(db).find((r) => r.id === id) || null : null);
const caisseRefsOptions = (db, garder) => caisseRefs(db).filter((r) => !r.masque || r.id === garder).sort((a, b) => frCompareNum(a.nom, b.nom));
const caisseMouvs = (db) => (Array.isArray(db && db.caissesMouvements) ? db.caissesMouvements.filter((m) => m && m.id) : []);
// contenances d'une référence : { format: flacons par caisse } (formats de tirage seulement)
function caisseContenancesNorm(c) {
  const out = {}; if (!c || typeof c !== 'object') return { contenances: out };
  for (const k of Object.keys(c)) { if (c[k] === '' || c[k] === null || c[k] === undefined) continue; if (!tirageFormat(k)) return { msg: 'Format inconnu.', champ: `contenances.${k}` };
    const n = caisseEntier(c[k]); if (!(n >= 1 && n <= CAISSE_PAR_MAX)) return { msg: `Indiquez un nombre entier de flacons par caisse (1 à ${fmt(CAISSE_PAR_MAX)}).`, champ: `contenances.${k}` }; out[k] = n; }
  return { contenances: out };
}
const caisseContenance = (db, refId, format) => { const r = caisseRefDe(db, refId); return r && r.contenances && hasNum(r.contenances[format]) ? num(r.contenances[format]) : null; };
function caisseRefSave(db, s, id, uid, maintenant) {
  const nom = String((s && s.nom) || '').trim(); if (!nom) return fail('Indiquez le nom de la référence.', { champ: 'nom' }); if (nom.length > CAISSE_NOM_MAX) return fail(`Nom trop long (${CAISSE_NOM_MAX} caractères au plus).`, { champ: 'nom' });
  if (caisseRefs(db).some((r) => r.id !== id && String(r.nom || '').trim().toLowerCase() === nom.toLowerCase())) return fail('Une référence porte déjà ce nom.', { champ: 'nom' });
  if (!CAISSE_TYPES.some((x) => x.id === s.type)) return fail('Choisissez le type de caisse.', { champ: 'type' });
  if (s.matiere && !CAISSE_MATIERES.some((x) => x.id === s.matiere)) return fail('Matière inconnue.', { champ: 'matiere' });
  const c = caisseContenancesNorm(s.contenances); if (c.msg) return fail(c.msg, { champ: c.champ });
  db.caissesRefs = Array.isArray(db.caissesRefs) ? db.caissesRefs : []; const le = maintenant || new Date().toISOString();
  const av = id ? db.caissesRefs.find((r) => r && r.id === id) : null; if (id && !av) return fail('Référence introuvable.');
  if (!av && caisseRefs(db).length >= CAISSE_REFS_MAX) return fail(`Au plus ${CAISSE_REFS_MAX} références de caisses.`);
  const r = { ...(av || {}), id: av ? av.id : nid(db, 'cai'), nom, type: s.type, matiere: s.matiere || '', contenances: c.contenances, notes: String(s.notes || '').trim().slice(0, 400), ...(av ? { maj: le } : { par: uid || '', le }) };
  if (av) db.caissesRefs = db.caissesRefs.map((x) => (x && x.id === av.id ? r : x)); else db.caissesRefs.push(r);
  return okr({ id: r.id });
}
function caisseRefUsage(db, id) {
  const ops = (db.ops || []).filter((o) => o && ((o.rangement && o.rangement.refId === id) || o.deRef === id || (Array.isArray(o.flacons) && o.flacons.some((x) => x && x.rangement && x.rangement.refId === id)) || (o.inventaire && o.inventaire.rang && o.inventaire.rang.ref === id) || (o.remise && remiseSources(o).some((x) => x.deRef === id)))).length; const mouvements = caisseMouvs(db).filter((m) => m.refId === id).length; // 0.148.0-alpha.1 : rangement d'origine, lignes de réception, inventaire
  return { ops, mouvements, total: ops + mouvements };
}
function caisseRefMasquer(db, id, masque) { const r = caisseRefDe(db, id); if (!r) return fail('Référence introuvable.'); db.caissesRefs = db.caissesRefs.map((x) => (x && x.id === id ? { ...x, masque: !!masque } : x)); return okr({ masque: !!masque }); }
function caisseRefDelete(db, id) {
  if (!caisseRefDe(db, id)) return fail('Référence introuvable.'); const u = caisseRefUsage(db, id);
  if (u.total) return fail(`Cette référence est utilisée (${fmt(u.ops)} opération(s), ${fmt(u.mouvements)} mouvement(s) de stock) : masquez-la.`);
  db.caissesRefs = db.caissesRefs.filter((x) => !x || x.id !== id); return okr({});
}

/* ---------- rangement d'une opération ---------- */
// normalise op.rangement → { rangement: null | {…} } | { msg, champ } ; format = format des flacons quand il est connu (contenance de la référence)
function btRangementNorm(db, r, o) {
  const O = o || {}; if (!r || typeof r !== 'object' || !r.mode) return { rangement: null };
  if (!BT_RANGEMENTS.some((x) => x.id === r.mode)) return { msg: 'Rangement inconnu.', champ: 'rangement' };
  if (r.mode !== 'caisse') return { rangement: { mode: r.mode } };
  let type = r.type || ''; const refId = r.refId || '';
  if (refId) { const ref = caisseRefDe(db, refId); if (!ref) return { msg: 'Référence de caisse introuvable.', champ: 'rangement.refId' }; type = ref.type; }
  if (!CAISSE_TYPES.some((x) => x.id === type)) return { msg: 'Choisissez le type de caisse.', champ: 'rangement.type' };
  // 0.175.0-alpha.1 : flacons de plusieurs formats — caisses et contenance format par format (O.format connu : un seul format, comme avant)
  if (Array.isArray(r.formats) && !O.format) { const F = btRangFormatsNorm(db, r.formats, refId); if (F.msg) return F; if (F.formats.length) return { rangement: { mode: 'caisse', type, ...(refId ? { refId } : {}), nbCaisses: sum(F.formats, (x) => x.nbCaisses), par: Math.max(...F.formats.map((x) => x.par)), formats: F.formats } }; }
  const n = caisseEntier(r.nbCaisses); if (!(n >= 1 && n <= CAISSES_NB_MAX)) return { msg: 'Indiquez le nombre de caisses (nombre entier).', champ: 'rangement.nbCaisses' };
  let par = caisseEntier(r.par); if ((par === null || par === undefined) && refId && O.format) par = caisseContenance(db, refId, O.format);
  if (!(par >= 1 && par <= CAISSE_PAR_MAX)) return { msg: 'Indiquez le nombre de flacons par caisse (nombre entier).', champ: 'rangement.par' };
  const d0 = caisseEntier(r.derniere); const der = d0 === null || d0 === undefined ? par : d0;
  if (!(der >= 1 && der <= par)) return { msg: `La dernière caisse contient de 1 à ${fmt(par)} flacons.`, champ: 'rangement.derniere' };
  return { rangement: { mode: 'caisse', type, ...(refId ? { refId } : {}), nbCaisses: n, par, ...(der !== par ? { derniere: der } : {}) } };
}
// flacons rangés par les caisses d'une opération : (caisses − 1) × flacons par caisse + flacons de la dernière
const btRangementFlacons = (r) => (btRangFormats(r).length ? sum(btRangFormats(r), btCaissesFlacons) : r && r.mode === 'caisse' && r.nbCaisses > 0 && r.par > 0 ? (r.nbCaisses - 1) * r.par + (r.derniere || r.par) : null);
const btRangementDe = (op) => (op && op.rangement && typeof op.rangement === 'object' && BT_RANGEMENTS.some((x) => x.id === op.rangement.mode) ? op.rangement : null);
// rangement porté par les tas : null = inchangé ; {} = sur lattes ou en tas
function btRangTas(r) {
  if (!r) return null; if (r.mode === 'vrac') return {}; if (r.mode === 'pupitre') return { cond: 'pupitre' };
  if (r.mode === 'caisse') return { cond: 'caisse', caisse: r.type || 'autre', ref: r.refId || '', par: num(r.par) || 1, ...(btRangFormats(r).length ? { parF: Object.fromEntries(btRangFormats(r).map((x) => [x.format, num(x.par)])) } : {}) };
  return null;
}
const btRangCle = (c) => `${(c && c.cond) || ''}|${(c && c.caisse) || ''}|${(c && c.ref) || ''}|${(c && c.cond === 'caisse' && num(c.par)) || 0}`;
const btTasCaisses = (c) => (c && c.cond === 'caisse' && num(c.par) > 0 ? Math.ceil(c.nb / num(c.par) - 1e-9) : 0);
// texte d'un rangement d'opération : « 12 caisses de remuage × 500 flacons (dernière : 320) »
function btRangementTexte(db, r) {
  if (!r) return ''; if (r.mode !== 'caisse') return btRangementNom(r.mode);
  const ref = r.refId ? caisseRefDe(db, r.refId) : null; const nom = ref ? ref.nom : caisseTypeNom(r.type);
  if (btRangFormats(r).length) return `${fmt(r.nbCaisses)} × ${nom} · ${btRangFormats(r).map((x) => `${btFormatNom(x.format)} ${fmt(x.nbCaisses)} × ${fmt(x.par)}${x.derniere ? ` (dernière : ${fmt(x.derniere)})` : ''}`).join(', ')} = ${fmt(btRangementFlacons(r))} flacons`;
  return `${fmt(r.nbCaisses)} × ${nom} · ${fmt(r.par)} flacons par caisse${r.derniere ? ` (dernière : ${fmt(r.derniere)})` : ''} = ${fmt(btRangementFlacons(r))} flacons`;
}
// texte du rangement d'un tas : '' (sur lattes), « sur pupitre », « 12 caisses de remuage »
function btTasRangTexte(db, c) {
  if (!c || !c.cond) return ''; if (c.cond === 'pupitre') return 'sur pupitre';
  const ref = c.ref ? caisseRefDe(db, c.ref) : null; return `${fmt(btTasCaisses(c))} × ${ref ? ref.nom : caisseTypeNom(c.caisse)}`;
}
// flacons d'un lot par rangement : [{ cle, cond, caisse, ref, par, nb, caisses }]
function btParRangement(db, t) {
  const m = {}; btTas(t).forEach((c) => { const k = btRangCle(c); const x = (m[k] = m[k] || { cle: k, cond: c.cond || '', caisse: c.caisse || '', ref: c.ref || '', par: num(c.par) || 0, nb: 0, caisses: 0 }); x.nb += c.nb; x.caisses += btTasCaisses(c); });
  return Object.values(m).sort((a, b) => (a.cond < b.cond ? -1 : a.cond > b.cond ? 1 : 0) || frCompareNum(a.caisse + a.ref, b.caisse + b.ref));
}
// contrôle du rangement d'une étape ou d'un tirage : nombre de flacons concernés → { msg, champ } | null
function btRangementControle(db, r, nbConcernes, catId, formats) {
  const def = catId ? opDef(db, catId) || {} : {}; const id = def.id || catId || '';
  if (id === 'mise_caisse' && !(r && r.mode === 'caisse')) return { msg: 'Indiquez les caisses : type, nombre de caisses et flacons par caisse.', champ: 'rangement' };
  if (id === 'mise_pupitre' && !(r && r.mode === 'pupitre')) return { msg: 'Une mise sur pupitre range les flacons sur pupitre.', champ: 'rangement' };
  if (btRangFormats(r).length && Array.isArray(formats)) return btRangFormatsControle(r, (x) => sum(formats.filter((y) => y && y.format === x), (y) => num(y.nb)), true); // 0.175.0-alpha.1 : tirage — un format sans caisses reste sur lattes
  if (r && r.mode === 'caisse' && hasNum(nbConcernes) && num(nbConcernes) > 0) { const f = btRangementFlacons(r); if (f !== num(nbConcernes)) return { msg: `Les caisses contiennent ${fmt(f)} flacons pour ${fmt(nbConcernes)} flacons concernés.`, champ: btRangFormats(r).length ? 'rangement.formats' : 'rangement.nbCaisses' }; }
  return null;
}

/* ---------- stock des caisses : possédées − occupées ---------- */
const CAISSE_MOUV_TYPES = [{ id: 'entree', label: 'Entrée (achat, retour)' }, { id: 'sortie', label: 'Sortie (casse, vente, prêt)' }, { id: 'inventaire', label: 'Inventaire' }];
const caisseMouvEffet = (m) => (m.type === 'entree' ? num(m.qty) : m.type === 'sortie' ? -num(m.qty) : m.type === 'inventaire' ? num(m.ecart) : 0);
function caissesPossedees(db, refId, date, sauf) { return sum(caisseMouvs(db).filter((m) => m.refId === refId && m.id !== sauf && (!date || m.date <= date)), caisseMouvEffet); }
// caisses occupées d'après les flacons rangés en caisses (état rejoué R) : { refs { refId: n }, types { type: n }, total }
function caissesOccupees(db, R) {
  const refs = {}; const types = {}; let total = 0;
  Object.values((R && R.tir) || {}).forEach((t) => btTas(t).forEach((c) => { const n = btTasCaisses(c); if (!n) return; total += n; types[c.caisse || 'autre'] = (types[c.caisse || 'autre'] || 0) + n; if (c.ref) refs[c.ref] = (refs[c.ref] || 0) + n; }));
  return { refs, types, total };
}
// état du stock : [{ ref, possedees, occupees, libres }] à la date de l'état rejoué
function caissesEtat(db, R, date) {
  const O = caissesOccupees(db, R);
  return caisseRefsOptions(db).map((ref) => { const possedees = caissesPossedees(db, ref.id, date); const occupees = O.refs[ref.id] || 0; return { ref, possedees, occupees, libres: possedees - occupees }; });
}
const caissesManque = (db, R, date) => caissesEtat(db, R, date).filter((x) => x.libres < 0);
function caisseMouvSave(db, R, s, id, uid, maintenant) {
  const ref = caisseRefDe(db, s && s.refId); if (!ref) return fail('Choisissez la référence de caisse.', { champ: 'refId' });
  if (!isoValide(s.date)) return fail('Indiquez la date.', { champ: 'date' });
  if (!CAISSE_MOUV_TYPES.some((x) => x.id === s.type)) return fail('Choisissez le type de mouvement.', { champ: 'type' });
  const le = maintenant || new Date().toISOString(); const occ = (caissesOccupees(db, R).refs[ref.id]) || 0; const poss = caissesPossedees(db, ref.id, s.date, id);
  let m;
  if (s.type === 'inventaire') { const c = caisseEntier(s.compte); if (c === null || !(c >= 0 && c <= CAISSES_NB_MAX)) return fail('Indiquez le nombre de caisses vides comptées.', { champ: 'compte' }); m = { compte: c, occupees: occ, ecart: c + occ - poss }; }
  else { const q = caisseEntier(s.qty); if (!(q >= 1 && q <= CAISSES_NB_MAX)) return fail('Indiquez un nombre entier de caisses.', { champ: 'qty' });
    if (s.type === 'sortie' && q > poss - occ) return fail(poss - occ > 0 ? `Seulement ${fmt(poss - occ)} caisse(s) vide(s) à cette date.` : 'Aucune caisse vide à cette date.', { champ: 'qty' }); m = { qty: q }; }
  db.caissesMouvements = Array.isArray(db.caissesMouvements) ? db.caissesMouvements : []; const av = id ? db.caissesMouvements.find((x) => x && x.id === id) : null;
  if (id && !av) return fail('Mouvement introuvable.'); if (!av && caisseMouvs(db).length >= CAISSE_MOUVS_MAX) return fail(`Au plus ${fmt(CAISSE_MOUVS_MAX)} mouvements de caisses.`);
  const x = { ...(av ? { id: av.id, par: av.par, le: av.le, maj: le } : { id: nid(db, 'cmv'), par: uid || '', le }), refId: ref.id, date: s.date, type: s.type, ...m, motif: String(s.motif || '').trim().slice(0, 200) };
  if (av) db.caissesMouvements = db.caissesMouvements.map((y) => (y && y.id === av.id ? x : y)); else db.caissesMouvements.push(x);
  return okr({ id: x.id, ecart: x.ecart });
}
function caisseMouvDelete(db, id) { if (!caisseMouvs(db).some((m) => m.id === id)) return fail('Mouvement introuvable.'); db.caissesMouvements = db.caissesMouvements.filter((m) => !m || m.id !== id); return okr({}); }
// inventaire de toutes les références : comptes = { refId: caisses vides comptées } ; seuls les écarts sont enregistrés
function caissesInventaire(db, R, s, uid, maintenant) {
  if (!isoValide(s && s.date)) return fail('Indiquez la date.', { champ: 'date' }); const C = s.comptes || {}; let n = 0;
  for (const ref of caisseRefsOptions(db)) { const v = C[ref.id]; if (v === '' || v === undefined || v === null) continue; const c = caisseEntier(v); if (c === null || !(c >= 0 && c <= CAISSES_NB_MAX)) return fail('Indiquez un nombre entier de caisses.', { champ: `comptes.${ref.id}` });
    const occ = caissesOccupees(db, R).refs[ref.id] || 0; const ec = c + occ - caissesPossedees(db, ref.id, s.date); if (ec === 0) continue;
    const r = caisseMouvSave(db, R, { refId: ref.id, date: s.date, type: 'inventaire', compte: c, motif: s.motif || 'Inventaire des caisses' }, '', uid, maintenant); if (!r.ok) return r; n += 1; }
  return okr({ n });
}

/* ---------- pupitres et gyropalettes : emplacements de cave ---------- */
const PUPITRE_GENRES = ['pupitre', 'gyropalette'];
// [{ e, genre, places (capacité), occupes, libres, chemin }] ; flacons « sur pupitre » rangés sans emplacement : sansPlace
function pupitresEtat(db, R) {
  const O = emplacementsOccupation(db, R);
  const L = emplacements(db).filter((e) => PUPITRE_GENRES.includes(e.genre) && !e.masque).map((e) => { const occ = O.total(e.id); const places = hasNum(e.capacite) && e.capacite > 0 ? num(e.capacite) : null; return { e, genre: e.genre, chemin: emplacementChemin(db, e.id), places, occupes: occ, libres: places === null ? null : places - occ }; }).sort((a, b) => frCompareNum(a.chemin, b.chemin));
  let sansPlace = 0; Object.values((R && R.tir) || {}).forEach((t) => btTas(t).forEach((c) => { if (c.cond === 'pupitre' && !c.place) sansPlace += c.nb; }));
  return { pupitres: L, sansPlace };
}
// flacons en cave par rangement (tous les lots) : { vrac, pupitre, caisses { type: { nb, caisses } } }
function caveRangements(db, R) {
  const out = { vrac: 0, pupitre: 0, caisses: {} };
  Object.values((R && R.tir) || {}).forEach((t) => btTas(t).forEach((c) => { if (c.cond === 'pupitre') out.pupitre += c.nb; else if (c.cond === 'caisse') { const k = c.caisse || 'autre'; const x = (out.caisses[k] = out.caisses[k] || { nb: 0, caisses: 0 }); x.nb += c.nb; x.caisses += btTasCaisses(c); } else out.vrac += c.nb; }));
  return out;
}
// rangement d'une opération → état du formulaire (textes) ; absent = « Inchangé »
const btRangementVersForm = (r) => (r && r.mode ? { mode: r.mode, type: r.type || '', refId: r.refId || '', nbCaisses: hasNum(r.nbCaisses) ? String(r.nbCaisses) : '', par: hasNum(r.par) ? String(r.par) : '', derniere: hasNum(r.derniere) ? String(r.derniere) : '', ...(btRangFormats(r).length ? { nbCaisses: '', par: '', derniere: '', formats: btRangFormats(r).map((x) => ({ format: x.format, nbCaisses: String(x.nbCaisses), par: String(x.par), derniere: hasNum(x.derniere) ? String(x.derniere) : '' })) } : {}) } : { mode: '' });
