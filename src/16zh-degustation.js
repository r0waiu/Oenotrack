/* ============ DÉGUSTATION : SÉANCES, FICHES, ESSAIS ET RÉSULTATS (0.97.0-alpha.1 — module Dégustation) ============
   db.degustations = [{
     id, numero (DG-AAAA-NNN), date, heure, etape (DG_ETAPES), titre, genre: 'fiche' | 'essai' | 'classement',
     aveugle, fiche (DG_FICHES), bareme (DG_BAREMES),
     echantillons [{ id, code (aveugle, trois chiffres), libelle, kind: portion | lot | tirage | fini | externe | essai, lotId?, portionId?, contenantId?, finiId?,
                     couleur (blanc | rose | rouge), effervescent, composition (texte d'un essai), notes }],
     degustateurs [{ id, operateurId?, nom }],
     evaluations [{ id, echantillonId, degustateurId, valeurs { critère: rang dans son échelle | texte }, aromes ['famille:descripteur'], defauts ['famille:descripteur'],
                    notes { oeil, nez, bouche, harmonie }, note, commentaire, decision, le }],
     essai { type (DG_ESSAIS | a_non_a | preference), a, b (échantillons), attribut, alpha, similitude { pd, beta }?, plan [dgPlan], reponses [{ degustateurId, correct | choix }] ,
             tableau { aOui, aNon, nonAOui, nonANon }? },
     classement { critere, ordreAttendu [échantillons]?, rangs [{ degustateurId, ordre [échantillons, du premier au dernier] }] },
     conclusion, statut: 'ouverte' | 'cloturee', clotureLe, par, le, maj }]
   settings.degustation = { etapesOff, criteresOff, famillesOff, defautsOff, aromesPlus { famille: [descripteurs] }, bareme, alpha, aveugle, par, le }
   Tout est facultatif dans une fiche : une note rapide tient en une note et un commentaire. Les résultats (moyennes, tests) sont recalculés à
   l'affichage, jamais gardés. Droits : module « degustation » (profil d'avant : droits des Analyses). Une version antérieure garde la collection. */
const DG_FAMILLES = ['blanc', 'rose', 'rouge'];
const DG_GENRES = [['fiche', 'Fiche de dégustation'], ['essai', 'Essai comparatif (différence, préférence)'], ['classement', 'Classement des vins']];
const DG_ESSAIS_PLUS = { a_non_a: { nom: 'Essai A – non A', norme: 'ISO 8588' }, preference: { nom: 'Préférence par paires', norme: 'ISO 5495' } };
const dgEssaiNom = (t) => (DG_ESSAIS[t] ? DG_ESSAIS[t].nom : DG_ESSAIS_PLUS[t] ? DG_ESSAIS_PLUS[t].nom : t);
const DG_ESSAI_TYPES = () => [...Object.keys(DG_ESSAIS), ...Object.keys(DG_ESSAIS_PLUS)];
const DG_MAX = { echantillons: 40, degustateurs: 60, texte: 2000, libelle: 120 };
/* ---------- réglages (options désactivables) ---------- */
const DG_REGLAGE_DEFAUT = { etapesOff: [], criteresOff: [], famillesOff: [], defautsOff: [], aromesPlus: {}, bareme: 'sur20', alpha: 0.05, aveugle: false };
function degReglage(db) {
  const s = ((db && db.settings) || {}).degustation || {}; const L = (x) => (Array.isArray(x) ? x.filter((y) => typeof y === 'string') : []);
  const plus = {}; if (s.aromesPlus && typeof s.aromesPlus === 'object') Object.keys(s.aromesPlus).forEach((k) => { if (DG_AROMES.some((f) => f[0] === k) && Array.isArray(s.aromesPlus[k])) plus[k] = uniq(s.aromesPlus[k].map((x) => String(x || '').trim().slice(0, 40)).filter(Boolean)).slice(0, 30); });
  return { ...s, etapesOff: L(s.etapesOff), criteresOff: L(s.criteresOff), famillesOff: L(s.famillesOff), defautsOff: L(s.defautsOff), aromesPlus: plus, bareme: DG_BAREMES[s.bareme] ? s.bareme : 'sur20', alpha: [0.1, 0.05, 0.01, 0.001].includes(s.alpha) ? s.alpha : 0.05, aveugle: !!s.aveugle };
}
function degReglageSet(db, patch, uid) {
  const p = patch || {}; const cur = degReglage(db); const ids = (L, connus) => uniq((Array.isArray(L) ? L : []).filter((x) => connus.includes(x)));
  const tousCrit = DG_RUBRIQUES.flatMap((r) => r.criteres.map((c) => c.id));
  if (p.bareme !== undefined && !DG_BAREMES[p.bareme]) return fail('Barème de notation inconnu.', { champ: 'bareme' });
  if (p.alpha !== undefined && ![0.1, 0.05, 0.01, 0.001].includes(p.alpha)) return fail('Risque d’erreur inconnu.', { champ: 'alpha' });
  const n = { ...cur, ...(p.etapesOff !== undefined ? { etapesOff: ids(p.etapesOff, DG_ETAPES.map((e) => e.id)) } : {}), ...(p.criteresOff !== undefined ? { criteresOff: ids(p.criteresOff, tousCrit) } : {}),
    ...(p.famillesOff !== undefined ? { famillesOff: ids(p.famillesOff, DG_AROMES.map((f) => f[0])) } : {}), ...(p.defautsOff !== undefined ? { defautsOff: ids(p.defautsOff, DG_DEFAUTS.map((f) => f[0])) } : {}),
    ...(p.bareme !== undefined ? { bareme: p.bareme } : {}), ...(p.alpha !== undefined ? { alpha: p.alpha } : {}), ...(p.aveugle !== undefined ? { aveugle: !!p.aveugle } : {}), par: uid || '', le: new Date().toISOString() };
  if (p.aromesPlus !== undefined) { db.settings.degustation = { ...n, aromesPlus: p.aromesPlus }; n.aromesPlus = degReglage(db).aromesPlus; }
  if (n.etapesOff.length >= DG_ETAPES.length) return fail('Gardez au moins une étape de dégustation.', { champ: 'etapesOff' });
  db.settings.degustation = n; return okr();
}
const degEtapes = (db) => { const off = degReglage(db).etapesOff; return DG_ETAPES.filter((e) => !off.includes(e.id)); };
const degEtape = (id) => DG_ETAPES.find((e) => e.id === id) || DG_ETAPES[DG_ETAPES.length - 1];
// familles d'arômes actives, avec les descripteurs ajoutés par l'exploitation ; altérations actives
const degAromes = (db) => { const g = degReglage(db); return DG_AROMES.filter((f) => !g.famillesOff.includes(f[0])).map(([id, label, L]) => ({ id, label, descripteurs: uniq([...L, ...(g.aromesPlus[id] || [])]) })); };
const degDefauts = (db) => { const g = degReglage(db); return DG_DEFAUTS.filter((f) => !g.defautsOff.includes(f[0])).map(([id, label, L, cause]) => ({ id, label, descripteurs: L, cause })); };
// critères d'une fiche pour un échantillon : rubriques → critères affichés (modèle de fiche, couleur, effervescent, options désactivées)
// 0.120.0-alpha.1 : opts.anciens = garder aussi les critères d'avant (« couleur » : fiches déjà saisies, résultats) ; « teinte » suit le réglage de « couleur »
function degCriteres(db, fiche, ech, opts) {
  // 0.122.0-alpha.1 : fiches types de l'exploitation et niveau (opts.niveau : simple | expert) — fiche = identifiant, séance ou définition
  return ftCriteres(db, fiche, ech, opts);
}
const degCritere = (id) => { for (const r of DG_RUBRIQUES) { const c = r.criteres.find((x) => x.id === id); if (c) return c; } return id === 'sucreMout' ? { id, label: 'Sucre', echelle: 'sucre_mout' } : id === 'aciditeMout' ? { id, label: 'Acidité', echelle: 'acidite_mout' } : null; };
// 0.122.0-alpha.1 : barème de la fiche type de la séance (sa copie), sinon celui de la séance
const degBareme = (d, db) => (d && d.ficheType && d.ficheType.bareme ? ftBareme(d.ficheType) : DG_BAREMES[(d && d.bareme) || ''] || DG_BAREMES[degReglage(db).bareme]);
/* ---------- échantillons proposés par étape ---------- */
// couleur de fiche (blanc, rosé, rouge) d'un lot d'après sa couleur
const degCouleurLot = (db, lot) => { const c = norm(couleurLabel(db, (lot && lot.couleur) || '')); return /rouge/.test(c) ? 'rouge' : /ros/.test(c) ? 'rose' : 'blanc'; };
function degEchantillonsProposes(db, R, etape) {
  const E = degEtape(etape); const out = []; const lotDe = (id) => (R.lots || {})[id] || (db.lots || []).find((l) => l.id === id) || {};
  const eff = (lotId) => { try { return lotTypeVin(db, R, lotId) === 'effervescent'; } catch (e) { return false; } };
  if (E.objets.some((o) => ['portion', 'lot', 'mout'].includes(o))) Object.values(R.portions || {}).filter((p) => p.vol > 0.5).forEach((p) => { const lot = lotDe(p.lotId); const ph = stadePhase(db, lot.stade);
    if (etape === 'mout' && ph !== 'mout') return; if (etape === 'fermentation' && ph !== 'ferm') return; if (['vin_clair', 'elevage'].includes(etape) && ph !== 'vin') return;
    out.push({ kind: 'portion', ref: p.id, portionId: p.id, lotId: p.lotId, contenantId: p.contenantId, libelle: `${contName(db, p.contenantId)} · ${lot.code || ''}`, detail: `${stadeLabel(db, lot.stade)} · ${fmtL(p.vol)}`, couleur: degCouleurLot(db, lot), effervescent: false }); });
  if (E.objets.includes('tirage')) Object.keys(R.tir || {}).filter((k) => (R.tir[k].nb || 0) > 0).forEach((k) => { const lot = lotDe(k); out.push({ kind: 'tirage', ref: k, lotId: k, libelle: `${lot.code || k} · sur lattes`, detail: `${fmt(R.tir[k].nb)} flacons`, couleur: degCouleurLot(db, lot), effervescent: true }); });
  if (E.objets.includes('fini')) (db.lotsFinis || []).filter((f) => f && !f.archive).slice(-60).reverse().forEach((f) => { out.push({ kind: 'fini', ref: f.id, finiId: f.id, lotId: f.lotId || '', libelle: `${f.code || f.id}${f.designation ? ` · ${f.designation}` : ''}`, detail: f.mise ? 'mise en flacons' : 'lot dégorgé', couleur: degCouleurLot(db, lotDe(f.lotId)), effervescent: !f.mise || eff(f.lotId) }); });
  // 0.98.0-alpha.1 : essais d'assemblage — les assemblages fictifs en cours ; essais de dosage — les lots sur lattes (vin de base de l'essai)
  if (etape === 'assemblage' && typeof fictifs === 'function') fictifs(db).filter(fictifActif).forEach((f) => { out.push(fictifEchantillon(db, R, f)); });
  if (etape === 'dosage') Object.keys(R.tir || {}).filter((k) => (R.tir[k].nb || 0) > 0).forEach((k) => { const lot = lotDe(k); out.push({ kind: 'essai', ref: `dos:${k}`, lotId: k, libelle: `${lot.code || k} · essai de dosage`, detail: `${fmt(R.tir[k].nb)} flacons sur lattes`, couleur: degCouleurLot(db, lot), effervescent: true, dosage: { gL: '' } }); });
  return out.sort((a, b) => frCompareNum(a.libelle, b.libelle));
}
/* ---------- essais de dosage (0.98.0-alpha.1) : dose en g/L, titre de la liqueur facultatif ---------- */
const DG_DOSAGE_MAX_GL = 150;
function degDosageNorm(x) {
  if (!x || typeof x !== 'object' || x.gL === undefined || x.gL === null || String(x.gL).trim() === '') return null;
  if (!hasNum(x.gL) || num(x.gL) < 0 || num(x.gL) > DG_DOSAGE_MAX_GL) return { msg: `dose entre 0 et ${DG_DOSAGE_MAX_GL} g/L.` };
  const t = x.titre !== undefined && x.titre !== null && String(x.titre).trim() !== '' ? num(x.titre) : null; if (t != null && (!hasNum(x.titre) || t < 100 || t > 900)) return { msg: 'titre de la liqueur entre 100 et 900 g/L.' };
  return { gL: Math.round(num(x.gL) * 10) / 10, ...(t != null ? { titre: Math.round(t) } : {}), ...(typeof x.prepId === 'string' && x.prepId ? { prepId: x.prepId } : {}) }; // 0.180.0-alpha.1 : liqueur d'expédition de l'essai
}
// dose d'un échantillon → { gL, mention (brut nature, extra-brut, brut…), mlBouteille (liqueur par bouteille de 75 cL, si son titre est connu) }
function degDosageInfo(e) {
  const d = e && e.dosage; if (!d || !hasNum(d.gL)) return null; const m = typeof effDosageMention === 'function' ? effDosageMention(d.gL) : null;
  return { gL: num(d.gL), mention: m ? (m.label || m.nom || (Array.isArray(m) ? m[1] : '')) : '', mlBouteille: num(d.titre) > 0 ? Math.round((num(d.gL) * 750 / num(d.titre)) * 10) / 10 : null, titre: d.titre || null };
}
const degDosageTexte = (e) => { const i = degDosageInfo(e); return i ? `${fmt(i.gL, i.gL % 1 ? 1 : 0)} g/L${i.mention ? ` · ${i.mention}` : ''}` : ''; };
/* assemblage fictif d'un échantillon : recette figée à l'enregistrement (lots, codes, parts) */
function degFictifInstantane(db, e) {
  if (!e) return null; const id = e.fictifId || (e.fictif && e.fictif.id); if (!id) return null;
  // recette déjà figée (dégustation corrigée) : gardée telle quelle, même si l'essai a changé ou n'existe plus
  if (e.fictif && Array.isArray(e.fictif.parts) && e.fictif.parts.some((p) => p && p.lotId)) return { id, numero: e.fictif.numero || '', nom: e.fictif.nom || '', parts: e.fictif.parts.filter((p) => p && p.lotId).map((p) => ({ lotId: p.lotId, code: p.code || '', ...(p.contenantId ? { contenantId: p.contenantId, cuve: p.cuve || '' } : {}), pct: num(p.pct) })) };
  const f = typeof fictifDe === 'function' ? fictifDe(db, id) : null; if (!f) return null;
  let R = null; try { R = getR(db); } catch (x) { R = null; }
  return { id, numero: f.numero || '', nom: f.nom || '', parts: (f.parts || []).map((p) => ({ lotId: p.lotId, code: (((R || {}).lots || {})[p.lotId] || {}).code || '', ...(p.contenantId ? { contenantId: p.contenantId, cuve: contName(db, p.contenantId) } : {}), pct: num(p.pct) })) };
}
const degFictifTexte = (e) => (e && e.fictif && Array.isArray(e.fictif.parts) ? e.fictif.parts.map((p) => `${fmt(p.pct, Math.abs(p.pct - Math.round(p.pct)) < 0.05 ? 0 : 1)} % ${p.code || p.lotId}${p.cuve ? ` (${p.cuve})` : ''}`).join(' + ') : '');
// dégustations où figure un assemblage fictif, avec sa note moyenne et ses avis
function fictifDegustations(db, id) {
  const out = []; ((db && db.degustations) || []).forEach((d) => { if (!d) return; (d.echantillons || []).forEach((e) => { if (!e || e.fictifId !== id) return; const V = (d.evaluations || []).filter((v) => v.echantillonId === e.id); const N = V.map((v) => v.note).filter((x) => hasNum(x)).map(num);
    out.push({ d, e, n: V.length, note: N.length ? dgMoy(N) : null, decisions: V.map((v) => v.decision).filter(Boolean) }); }); });
  return out.sort((a, b) => (a.d.date < b.d.date ? 1 : -1));
}
/* à l'ouverture d'une base : un échantillon qui a perdu sa recette ou sa dose (dégustation corrigée par une version antérieure) les retrouve
   depuis d.recettes ; objets remplacés, jamais modifiés sur place ; sans effet quand rien ne manque */
function degRecettesRestaurer(db) {
  if (!db || !Array.isArray(db.degustations)) return;
  db.degustations = db.degustations.map((d) => { if (!d || !d.recettes || typeof d.recettes !== 'object' || !Array.isArray(d.echantillons)) return d; let change = false;
    const RC = d.recettesCuves && typeof d.recettesCuves === 'object' ? d.recettesCuves : {}; const LQ = d.liqueurs && typeof d.liqueurs === 'object' ? d.liqueurs : {}; // 0.180.0-alpha.1
    const E = d.echantillons.map((e) => { const r = e && d.recettes[e.id]; if (!r || typeof r !== 'object') return e; const plus = {}; if (r.fictif && !e.fictif) { plus.fictif = r.fictif; plus.fictifId = r.fictif.id; plus.kind = 'fictif'; } if (r.dosage && !e.dosage) plus.dosage = r.dosage;
      // 0.120.0-alpha.1 : cuves des parts perdues par une version antérieure
      const f = plus.fictif || e.fictif; const c = RC[e.id]; if (f && Array.isArray(f.parts) && Array.isArray(c) && !f.parts.some((p) => p && p.contenantId) && c.some((x) => x && x.contenantId)) plus.fictif = { ...f, parts: f.parts.map((p, i) => (c[i] && c[i].lotId === p.lotId && c[i].contenantId ? { ...p, contenantId: c[i].contenantId, cuve: c[i].cuve || '' } : p)) };
      const dz = plus.dosage || e.dosage; if (dz && !dz.prepId && LQ[e.id]) plus.dosage = { ...dz, prepId: LQ[e.id] };
      if (!Object.keys(plus).length) return e; change = true; return { ...e, ...plus }; });
    return change ? { ...d, echantillons: E } : d; });
}
/* ---------- enregistrement d'une dégustation ---------- */
const degNumero = (db, date) => { const an = String(date || todayISO()).slice(0, 4); const re = new RegExp(`^DG-${an}-(\\d+)$`); const n = Math.max(0, ...(db.degustations || []).map((d) => { const m = re.exec(d.numero || ''); return m ? parseInt(m[1], 10) : 0; })); return `DG-${an}-${String(n + 1).padStart(3, '0')}`; };
const degDe = (db, id) => ((db && db.degustations) || []).find((d) => d && d.id === id) || null;
const degIdSuivant = (L, p) => { let n = 1; const ids = new Set((L || []).map((x) => x && x.id)); while (ids.has(`${p}${n}`)) n += 1; return `${p}${n}`; };
function degSave(db, s, id, uid) {
  const old = id ? degDe(db, id) : null; if (id && !old) return fail('Dégustation introuvable.'); if (old && old.statut === 'cloturee') return fail('Dégustation clôturée : rouvrez-la pour la modifier.');
  if (!isoOK(s.date)) return fail('Date invalide.', { champ: 'date' }); if (isLocked(db, s.date)) return fail('Campagne figée à cette date.', { champ: 'date' });
  const etape = DG_ETAPES.some((e) => e.id === s.etape) ? s.etape : (old ? old.etape : ''); if (!etape) return fail('Choisissez l’étape de la dégustation.', { champ: 'etape' });
  const genre = DG_GENRES.some((g) => g[0] === s.genre) ? s.genre : (old ? old.genre : 'fiche');
  // échantillons
  const E0 = Array.isArray(s.echantillons) ? s.echantillons : []; if (!E0.length) return fail('Ajoutez au moins un échantillon.', { champ: 'echantillons' }); if (E0.length > DG_MAX.echantillons) return fail(`Au plus ${DG_MAX.echantillons} échantillons par dégustation.`, { champ: 'echantillons' });
  const ech = []; const codes = new Set(); const rnd = dgAlea(`${s.date}|${s.titre || ''}|${E0.length}|${(db.degustations || []).length}`);
  for (let i = 0; i < E0.length; i += 1) {
    const e = E0[i] || {}; const libelle = String(e.libelle || '').trim().slice(0, DG_MAX.libelle); if (!libelle) return fail(`Échantillon ${i + 1} : indiquez ce qui est dégusté.`, { champ: `echantillons.${i}.libelle` });
    const eid = /^e\d+$/.test(String(e.id || '')) && !ech.some((x) => x.id === e.id) ? e.id : degIdSuivant([...ech, ...E0.filter((x) => x && /^e\d+$/.test(String(x.id || ''))), ...((old && old.echantillons) || [])], 'e'); // 0.120.0-alpha.1 : jamais l'identifiant d'un échantillon retiré (ses fiches et la décision le suivraient)
    let code = String(e.code || '').trim().slice(0, 12); if (code && codes.has(code)) return fail(`Échantillon ${i + 1} : le code « ${code} » est déjà pris.`, { champ: `echantillons.${i}.code` }); if (!code) code = dgCodes(1, rnd, [...codes])[0]; codes.add(code);
    const dos = degDosageNorm(e.dosage); if (dos && dos.msg) return fail(`Échantillon ${i + 1} : ${dos.msg}`, { champ: `echantillons.${i}.dosage` });
    if (dos && dos.prepId) { const o = degPrepOp(db, dos.prepId); if (!o || o.ptype !== 'liqueur_exp') { if (!(old && (old.echantillons || []).some((x) => x.dosage && x.dosage.prepId === dos.prepId))) return fail(`Échantillon ${i + 1} : liqueur d’expédition introuvable.`, { champ: `echantillons.${i}.dosage` }); } else if (dos.titre == null) { const t = degLiqueurTitre(db, dos.prepId); if (t >= 100 && t <= 900) dos.titre = Math.round(t); } }
    const fic = degFictifInstantane(db, e); // 0.98.0-alpha.1 : assemblage fictif — sa recette est gardée telle qu'elle était à la dégustation
    ech.push({ id: eid, code, libelle, kind: ['portion', 'lot', 'tirage', 'fini', 'externe', 'essai', 'fictif'].includes(e.kind) ? e.kind : 'externe', ...(fic ? { fictifId: fic.id, fictif: fic } : {}), ...(dos ? { dosage: dos } : {}), ...(e.lotId ? { lotId: e.lotId } : {}), ...(e.portionId ? { portionId: e.portionId } : {}), ...(e.contenantId ? { contenantId: e.contenantId } : {}), ...(e.finiId ? { finiId: e.finiId } : {}),
      couleur: ['blanc', 'rose', 'rouge'].includes(e.couleur) ? e.couleur : 'blanc', ...(e.effervescent ? { effervescent: true } : {}), ...(String(e.composition || '').trim() ? { composition: String(e.composition).trim().slice(0, 300) } : {}), ...(String(e.notes || '').trim() ? { notes: String(e.notes).trim().slice(0, 300) } : {}) });
  }
  // dégustateurs
  const D0 = Array.isArray(s.degustateurs) ? s.degustateurs : []; if (!D0.length) return fail('Indiquez qui déguste.', { champ: 'degustateurs' }); if (D0.length > DG_MAX.degustateurs) return fail(`Au plus ${DG_MAX.degustateurs} dégustateurs.`, { champ: 'degustateurs' });
  const deg = []; const noms = new Set();
  for (let i = 0; i < D0.length; i += 1) {
    const x = D0[i] || {}; const op = x.operateurId ? operateurDe(db, x.operateurId) : null; const nom = String((op ? operateurPlein(op) : x.nom || (x.uid ? utilisateurNom(db, x.uid) : '')) || '').trim().slice(0, 80); if (!nom) return fail(`Dégustateur ${i + 1} : indiquez son nom.`, { champ: `degustateurs.${i}.nom` });
    if (noms.has(norm(nom))) return fail(`« ${nom} » figure deux fois parmi les dégustateurs.`, { champ: `degustateurs.${i}.nom` }); noms.add(norm(nom));
    const did = /^d\d+$/.test(String(x.id || '')) && !deg.some((y) => y.id === x.id) ? x.id : degIdSuivant([...deg, ...D0.filter((y) => y && /^d\d+$/.test(String(y.id || ''))), ...((old && old.degustateurs) || [])], 'd');
    deg.push({ id: did, ...(op ? { operateurId: op.id } : {}), nom });
  }
  // 0.119.0-alpha.1 : animateur et rôles des dégustateurs (comptes liés, invités et leurs codes de séance), gardés au niveau de la séance
  const ro = degRolesConstruire(db, old, D0, deg); if (ro.msg) return fail(ro.msg, { champ: ro.champ });
  const an = degAnimateurChoisi(db, s, old, uid); if (an.msg) return fail(an.msg, { champ: an.champ });
  const ch = degChoixConstruire(s, old, DG_GENRES.some((g) => g[0] === s.genre) ? s.genre : (old ? old.genre : 'fiche'), ech, deg); if (ch.msg) return fail(ch.msg, { champ: ch.champ }); // 0.120.0-alpha.1 : choix d'assemblage
  /* 0.122.0-alpha.1 : fiche type de l'exploitation (s.fiche = son identifiant, ou s.ficheTypeId) — copie gardée dans la séance, rafraîchie
     tant qu'aucune fiche n'est saisie ; d.fiche reste une fiche d'origine (sa base) pour les versions antérieures */
  const ftId = ftEstType(s.fiche) ? s.fiche : ftEstType(s.ficheTypeId) ? s.ficheTypeId : ''; const ftT = ftId ? ftDe(db, ftId) : null;
  const garde0 = old && old.ficheTypeId === ftId && old.ficheType ? old.ficheType : s.ficheType && Array.isArray(s.ficheType.rubriques) && s.ficheTypeId === ftId ? s.ficheType : null; // copie d'une séance (tour suivant) ou de la séance modifiée
  if (ftId && !ftT && !garde0) return fail('Fiche de dégustation introuvable.', { champ: 'fiche' });
  const ftCopie0 = ftId ? (garde0 && (!ftT || (old && (old.evaluations || []).length) || (!old && s.ficheType)) ? JSON.parse(JSON.stringify(garde0)) : ftInstantane(ftT)) : null;
  const fiche = ftCopie0 ? (DG_FICHES[ftCopie0.base] ? ftCopie0.base : 'complete') : DG_FICHES[s.fiche] ? s.fiche : (old && DG_FICHES[old.fiche] && !old.ficheTypeId ? old.fiche : degEtape(etape).fiche); const bareme = ftCopie0 ? ftBaremeProche(ftCopie0) : DG_BAREMES[s.bareme] ? s.bareme : (old && DG_BAREMES[old.bareme] ? old.bareme : (DG_FICHES[fiche].bareme === 'sur20' ? degReglage(db).bareme : DG_FICHES[fiche].bareme));
  // 0.98.0-alpha.1 : recettes et doses gardées aussi au niveau de la dégustation — une version antérieure qui la corrige réécrit ses échantillons sans ces champs, mais garde les champs inconnus de la dégustation (degRecettesRestaurer les remet à l'ouverture)
  const recettes = {}; ech.forEach((e) => { if (e.fictif || e.dosage) recettes[e.id] = { ...(e.fictif ? { fictif: e.fictif } : {}), ...(e.dosage ? { dosage: e.dosage } : {}) }; });
  const item = { date: s.date, heure: /^\d\d:\d\d$/.test(String(s.heure || '')) ? s.heure : '', etape, titre: String(s.titre || '').trim().slice(0, 120), genre, aveugle: !!s.aveugle, fiche, bareme, echantillons: ech, degustateurs: deg, notes: String(s.notes || '').trim().slice(0, DG_MAX.texte), maj: new Date().toISOString() };
  // essai et classement : cadre contrôlé ici, réponses saisies ensuite
  if (genre === 'essai') { const r = degEssaiCadre(db, s.essai || (old && old.essai) || {}, ech, deg, old && old.essai); if (!r.ok) return r; item.essai = r.essai; }
  if (genre === 'classement') { const c = s.classement || (old && old.classement) || {}; if (ech.length < 3) return fail('Un classement compare au moins trois échantillons.', { champ: 'echantillons' });
    const att0 = Array.isArray(c.ordreAttendu) ? c.ordreAttendu.filter((x) => ech.some((e) => e.id === x)) : []; const doses = ech.map((e) => (e.dosage ? e.dosage.gL : null)); const att = att0.length === ech.length ? att0 : (doses.every((x) => x != null) && new Set(doses).size === ech.length ? [...ech].sort((x, y) => x.dosage.gL - y.dosage.gL).map((e) => e.id) : []); item.classement = { critere: String(c.critere || '').trim().slice(0, 120), ...(att.length === ech.length ? { ordreAttendu: att } : {}), rangs: ((old && old.classement && old.classement.rangs) || []).filter((r) => deg.some((x) => x.id === r.degustateurId) && r.ordre.every((x) => ech.some((e) => e.id === x)) && r.ordre.length === ech.length) }; } // 0.98 : essais de dosage — ordre attendu = doses croissantes
  if (Object.keys(recettes).length) item.recettes = recettes; else if (old) delete old.recettes;
  if (ftCopie0) { item.ficheTypeId = ftId; item.ficheType = ftCopie0; } else if (old) { delete old.ficheTypeId; delete old.ficheType; }
  if (s.niveauDefaut === 'simple' || s.niveauDefaut === 'expert') item.niveauDefaut = s.niveauDefaut; else if (old) delete old.niveauDefaut;
  // 0.120.0-alpha.1 : cuves des parts d'une recette — une version antérieure réécrit la recette sans elles ; gardées à part, remises à l'ouverture
  const rc = {}; ech.forEach((e) => { if (e.fictif && (e.fictif.parts || []).some((p) => p.contenantId)) rc[e.id] = e.fictif.parts.map((p) => ({ lotId: p.lotId, ...(p.contenantId ? { contenantId: p.contenantId, cuve: p.cuve || '' } : {}) })); });
  if (Object.keys(rc).length) item.recettesCuves = rc; else if (old) delete old.recettesCuves;
  // 0.180.0-alpha.1 : liqueurs des essais de dosage (même raison), questions de la séance (appréciation, « juste comme il faut »)
  const lq = {}; ech.forEach((e) => { if (e.dosage && e.dosage.prepId) lq[e.id] = e.dosage.prepId; }); if (Object.keys(lq).length) item.liqueurs = lq; else if (old) delete old.liqueurs;
  const qg = genre === 'fiche' ? degQuestionsGarder(s.questions !== undefined ? s.questions : old && degQuestions({ ...old, genre })) : { questions: null, jarPlus: null }; const qs = qg.questions; if (qs) item.questions = qs; else if (old) delete old.questions; if (qg.jarPlus) item.jarPlus = qg.jarPlus; else if (old) delete old.jarPlus; // 0.196.0-alpha.1 : caractères de l'exploitation à part
  if (Object.keys(ro.roles).length) item.roles = ro.roles; else if (old) delete old.roles;
  if (an.animateurId) item.animateurId = an.animateurId; else if (old) delete old.animateurId;
  if (ch.choix) item.choix = ch.choix; else if (old) delete old.choix;
  if (!Array.isArray(db.degustations)) db.degustations = [];
  if (old) { // les évaluations des échantillons et dégustateurs gardés restent
    const ev = (old.evaluations || []).filter((v) => ech.some((e) => e.id === v.echantillonId) && deg.some((x) => x.id === v.degustateurId)); Object.assign(old, item, { evaluations: ev }); if (genre !== 'essai') delete old.essai; if (genre !== 'classement') delete old.classement; return okr({ id: old.id, deg: old }); }
  const nv = { id: nid(db, 'dg'), numero: degNumero(db, s.date), statut: 'ouverte', evaluations: [], ...item, par: uid || '', le: new Date().toISOString() }; db.degustations.push(nv); return okr({ id: nv.id, deg: nv });
}
// cadre d'un essai : type, produits comparés, risque, plan de présentation (gardé tant que le type et le nombre de dégustateurs ne changent pas)
function degEssaiCadre(db, e, ech, deg, avant) {
  const type = DG_ESSAI_TYPES().includes(e.type) ? e.type : ''; if (!type) return fail('Choisissez le type d’essai.', { champ: 'essai.type' });
  if (ech.length !== 2) return fail('Un essai compare deux échantillons (A et B).', { champ: 'echantillons' });
  const a = ech.some((x) => x.id === e.a) ? e.a : ech[0].id; const b = ech.find((x) => x.id !== a).id; const alpha = [0.1, 0.05, 0.01, 0.001].includes(e.alpha) ? e.alpha : degReglage(db).alpha;
  let sim = null; if (e.similitude && DG_ESSAIS[type]) { const pd = num(e.similitude.pd); const beta = num(e.similitude.beta); if (!(pd > 0 && pd < 1)) return fail('Similitude : la proportion de dégustateurs qui perçoivent la différence est entre 1 et 99 %.', { champ: 'essai.similitude.pd' }); sim = { pd, beta: [0.2, 0.1, 0.05, 0.01].includes(beta) ? beta : 0.05 }; }
  const memePlan = avant && avant.type === type && Array.isArray(avant.plan) && avant.plan.length === deg.length;
  const plan = DG_PRESENTATIONS[type] ? (memePlan ? avant.plan : dgPlan(type, deg.length, `${ech.map((x) => x.code).join('|')}|${deg.length}`)) : null;
  const reponses = ((avant && avant.type === type && avant.reponses) || []).filter((r) => deg.some((x) => x.id === r.degustateurId));
  const tab = type === 'a_non_a' && avant && avant.tableau ? avant.tableau : null;
  return okr({ essai: { type, a, b, attribut: String(e.attribut || '').trim().slice(0, 120), alpha, ...(sim ? { similitude: sim } : {}), ...(plan ? { plan } : {}), reponses, ...(tab ? { tableau: tab } : {}) } });
}
/* ---------- fiche d'un dégustateur sur un échantillon ---------- */
function degEvalSave(db, degId, e, uid) {
  const d = degDe(db, degId); if (!d) return fail('Dégustation introuvable.'); if (d.statut === 'cloturee') return fail('Dégustation clôturée : rouvrez-la pour la modifier.'); if (isLocked(db, d.date)) return fail('Campagne figée à cette date.');
  const ech = (d.echantillons || []).find((x) => x.id === e.echantillonId); if (!ech) return fail('Échantillon introuvable.', { champ: 'echantillonId' }); const dg = (d.degustateurs || []).find((x) => x.id === e.degustateurId); if (!dg) return fail('Dégustateur introuvable.', { champ: 'degustateurId' });
  // 0.120.0-alpha.1 : famille de couleur choisie dans la fiche (blanc, rosé, rouge) quand elle diffère de celle de l'échantillon ; critères d'avant gardés (fiche déjà saisie)
  const famille = DG_FAMILLES.includes(e.famille) && e.famille !== (ech.couleur || 'blanc') ? e.famille : '';
  /* 0.122.0-alpha.1 : niveau choisi par le dégustateur (simplifiée | expert ; absent = expert, comme avant) ; toutes les valeurs de la fiche sont gardées
     (un passage à la fiche simplifiée ne perd rien), les critères obligatoires sont exigés pour le niveau choisi ; critères de l'exploitation dans « valeursPlus » */
  const niveau = e.niveau === 'simple' ? 'simple' : 'expert'; const def = ftDef(db, d); const echF = famille ? { ...ech, couleur: famille } : ech;
  const C = degCriteres(db, d, echF, { anciens: true, tous: true }).flatMap((r) => r.criteres); const vus = new Set(degCriteres(db, d, echF, { anciens: true, niveau }).flatMap((r) => r.criteres).map((c) => c.id));
  const valeurs = {}; const valeursPlus = {}; const V0 = e.valeurs || {}; const P0 = e.valeursPlus || {};
  // 0.126.0-alpha.1 : contexte de l'échantillon (revendication, étape, phase) pour les conditions des critères
  const etat = ftCondEtat(C, { valeurs: V0, valeursPlus: P0, note: e.note, decision: e.decision, commentaire: e.commentaire }, echF.couleur, degEchContexte(db, d, ech)); const exige = (c) => c.obligatoire && vus.has(c.id) && etat.actif(c.id); // 0.123.0-alpha.1 : un critère caché par sa condition n'est jamais exigé
  const vide = (x) => x == null || x === '' || (Array.isArray(x) && !x.length);
  for (const c of C) { if (['aromes', 'defauts', 'note', 'decision'].includes(c.type) || c.ftType === 'commentaire') continue;
    const v = V0[c.id] !== undefined ? V0[c.id] : P0[c.id]; const T = c.cle === 'valeursPlus' ? valeursPlus : valeurs;
    if (vide(v)) { if (exige(c)) return fail(`« ${c.label} » : à renseigner.`, { champ: `valeurs.${c.id}` }); continue; }
    if (c.niveaux) { const k = Number(v); if (!Number.isInteger(k) || k < 0 || k >= c.niveaux.length) return fail(`« ${c.label} » : choisissez dans l’échelle.`, { champ: `valeurs.${c.id}` }); T[c.id] = k; }
    else if (c.type === 'texte') T[c.id] = String(v).trim().slice(0, 300);
    else if (c.type === 'texteLong') T[c.id] = String(v).trim().slice(0, DG_MAX.texte);
    else if (c.type === 'nombre') { if (!hasNum(v)) return fail(`« ${c.label} » : nombre attendu.`, { champ: `valeurs.${c.id}` }); const n = num(v);
      if ((c.min != null && n < c.min) || (c.max != null && n > c.max)) return fail(`« ${c.label} » : entre ${c.min == null ? '—' : fmt(c.min)} et ${c.max == null ? '—' : `${fmt(c.max)}${c.unite ? ` ${c.unite}` : ''}`}.`, { champ: `valeurs.${c.id}` }); T[c.id] = n; }
    else if (c.type === 'ouinon') T[c.id] = v === true || v === 'oui' || v === 1;
    else if (c.type === 'choix') { const L = (Array.isArray(v) ? v : [v]).map(Number); if (!L.every((k) => Number.isInteger(k) && k >= 0 && k < c.options.length) || (!c.multiple && L.length > 1)) return fail(`« ${c.label} » : choisissez dans la liste.`, { champ: `valeurs.${c.id}` }); T[c.id] = c.multiple ? uniq(L).sort((a, b) => a - b) : L[0]; } }
  const fam = ftAromes(db, def); const aromes = uniq((Array.isArray(e.aromes) ? e.aromes : []).map(String).filter((x) => { const [f, ...r] = x.split(':'); return fam.some((y) => y.id === f) && r.join(':').trim(); })).slice(0, 60);
  const dfs = ftDefauts(db, def); const defauts = uniq((Array.isArray(e.defauts) ? e.defauts : []).map(String).filter((x) => { const [f, ...r] = x.split(':'); return dfs.some((y) => y.id === f) && r.join(':').trim(); })).slice(0, 40);
  const ai = {}; if (def.intensiteDescripteurs) Object.entries(e.aromesIntensite || {}).forEach(([k, n]) => { if (aromes.includes(k) && [1, 2, 3].includes(Number(n))) ai[k] = Number(n); });
  const B = degBareme(d, db); const notes = {}; let total = null;
  if (B.parties.length && niveau === 'expert') { let s = 0; let n = 0; for (const [k, lab, max] of B.parties) { const v = (e.notes || {})[k]; if (v == null || v === '') continue; if (!hasNum(v)) return fail(`« ${lab} » : nombre attendu.`, { champ: `notes.${k}` }); if (num(v) < 0 || num(v) > max) return fail(`« ${lab} » : entre 0 et ${max}.`, { champ: `notes.${k}` }); notes[k] = num(v); s += num(v); n += 1; } if (n === B.parties.length) total = r2(s); }
  if (total == null) { const v = e.note; if (v != null && v !== '') { if (!hasNum(v)) return fail('Note : nombre attendu.', { champ: 'note' }); if (num(v) < 0 || num(v) > B.total) return fail(`Note : entre 0 et ${B.total}.`, { champ: 'note' }); total = num(v); } }
  const decision = DG_DECISIONS.some((x) => x[0] === e.decision) ? e.decision : ''; const commentaire = String(e.commentaire || '').trim().slice(0, DG_MAX.texte);
  const ob = (t) => C.find((c) => (c.type === t || c.ftType === t) && exige(c));
  if (ob('note') && total == null) return fail('Note : à renseigner.', { champ: 'note' }); if (ob('decision') && !decision) return fail('Avis : à renseigner.', { champ: 'decision' });
  if (ob('commentaire') && !commentaire) return fail('Commentaires : à renseigner.', { champ: 'commentaire' }); if (ob('aromes') && !aromes.length) return fail('Arômes perçus : cochez au moins un arôme.', { champ: 'aromes' });
  const rq = degQuestionsReponses(d, e); if (rq.msg) return fail(rq.msg, { champ: rq.champ }); // 0.180.0-alpha.1 : appréciation, « juste comme il faut »
  if (!Object.keys(rq).length && !Object.keys(valeurs).length && !Object.keys(valeursPlus).length && !aromes.length && !defauts.length && total == null && !Object.keys(notes).length && !commentaire && !decision) return fail('Fiche vide : notez au moins un critère, une note ou un commentaire.', { champ: 'note' });
  if (!Array.isArray(d.evaluations)) d.evaluations = []; const cur = d.evaluations.find((x) => x.echantillonId === ech.id && x.degustateurId === dg.id);
  const item = { echantillonId: ech.id, degustateurId: dg.id, valeurs, aromes, defauts, notes, ...(total != null ? { note: total } : {}), ...(famille ? { famille } : {}), ...(e.niveau ? { niveau } : {}), ...(Object.keys(valeursPlus).length ? { valeursPlus } : {}), ...(Object.keys(ai).length ? { aromesIntensite: ai } : {}), ...rq, commentaire, decision, le: new Date().toISOString(), par: uid || '' };
  if (cur) { Object.keys(cur).forEach((k) => { if (!['id'].includes(k) && !(k in item) && ['note', 'famille', 'niveau', 'valeursPlus', 'aromesIntensite', 'preference', 'jar', 'jarPlus'].includes(k)) delete cur[k]; }); Object.assign(cur, item); } else d.evaluations.push({ id: `v${ech.id}${dg.id}`, ...item });
  d.maj = new Date().toISOString(); return okr({ id: cur ? cur.id : `v${ech.id}${dg.id}` });
}
function degEvalDelete(db, degId, echId, dgId) { const d = degDe(db, degId); if (!d) return fail('Dégustation introuvable.'); if (d.statut === 'cloturee') return fail('Dégustation clôturée : rouvrez-la pour la modifier.'); d.evaluations = (d.evaluations || []).filter((x) => !(x.echantillonId === echId && x.degustateurId === dgId)); d.maj = new Date().toISOString(); return okr(); }
/* ---------- réponses d'un essai, d'un classement ---------- */
// réponse d'un dégustateur : { correct: true | false } (triangulaire, duo-trio, 2-AFC, 3-AFC, tétrade, 2 sur 5) ou { choix: 'A' | 'B' | '' } (préférence ; '' = sans préférence)
function degEssaiReponse(db, degId, dgId, r) {
  const d = degDe(db, degId); if (!d || !d.essai) return fail('Essai introuvable.'); if (d.statut === 'cloturee') return fail('Dégustation clôturée : rouvrez-la pour la modifier.'); if (!(d.degustateurs || []).some((x) => x.id === dgId)) return fail('Dégustateur introuvable.');
  const E = d.essai; E.reponses = (E.reponses || []).filter((x) => x.degustateurId !== dgId);
  if (r) { if (E.type === 'preference') { if (!['A', 'B', ''].includes(r.choix)) return fail('Préférence : A, B ou sans préférence.'); E.reponses.push({ id: dgId, degustateurId: dgId, choix: r.choix }); } else if (E.type === 'a_non_a') return fail('Essai A – non A : saisissez le tableau des réponses.'); else { if (typeof r.correct !== 'boolean') return fail('Indiquez si la réponse est juste.'); E.reponses.push({ id: dgId, degustateurId: dgId, correct: r.correct }); } }
  d.maj = new Date().toISOString(); return okr();
}
function degEssaiTableau(db, degId, t) {
  const d = degDe(db, degId); if (!d || !d.essai || d.essai.type !== 'a_non_a') return fail('Essai A – non A introuvable.'); if (d.statut === 'cloturee') return fail('Dégustation clôturée : rouvrez-la pour la modifier.');
  const k = ['aOui', 'aNon', 'nonAOui', 'nonANon']; const o = {}; for (const x of k) { const v = (t || {})[x]; if (!hasNum(v) || !Number.isInteger(num(v)) || num(v) < 0 || num(v) > 10000) return fail('Tableau des réponses : nombres entiers attendus.', { champ: `tableau.${x}` }); o[x] = num(v); }
  if (!(o.aOui + o.aNon) || !(o.nonAOui + o.nonANon)) return fail('Tableau des réponses : au moins une présentation de A et une de non-A.', { champ: 'tableau.aOui' }); d.essai.tableau = o; d.maj = new Date().toISOString(); return okr();
}
function degClassementRang(db, degId, dgId, ordre) {
  const d = degDe(db, degId); if (!d || !d.classement) return fail('Classement introuvable.'); if (d.statut === 'cloturee') return fail('Dégustation clôturée : rouvrez-la pour la modifier.'); if (!(d.degustateurs || []).some((x) => x.id === dgId)) return fail('Dégustateur introuvable.');
  const C = d.classement; C.rangs = (C.rangs || []).filter((x) => x.degustateurId !== dgId);
  if (ordre) { const ids = (d.echantillons || []).map((e) => e.id); if (!Array.isArray(ordre) || ordre.length !== ids.length || new Set(ordre).size !== ids.length || !ordre.every((x) => ids.includes(x))) return fail('Classez chaque échantillon une fois.', { champ: 'ordre' }); C.rangs.push({ id: dgId, degustateurId: dgId, ordre: [...ordre] }); }
  d.maj = new Date().toISOString(); return okr();
}
function degCloturer(db, id, conclusion, uid) { const d = degDe(db, id); if (!d) return fail('Dégustation introuvable.'); d.conclusion = String(conclusion == null ? d.conclusion || '' : conclusion).trim().slice(0, DG_MAX.texte); d.statut = 'cloturee'; d.clotureLe = new Date().toISOString(); d.cloturePar = uid || ''; d.maj = d.clotureLe; return okr(); }
function degRouvrir(db, id) { const d = degDe(db, id); if (!d) return fail('Dégustation introuvable.'); if (isLocked(db, d.date)) return fail('Campagne figée à cette date.'); d.statut = 'ouverte'; delete d.clotureLe; delete d.cloturePar; d.maj = new Date().toISOString(); return okr(); }
function degDelete(db, id) { const d = degDe(db, id); if (!d) return fail('Dégustation introuvable.'); if (isLocked(db, d.date)) return fail('Campagne figée à cette date.'); db.degustations = db.degustations.filter((x) => x.id !== id); return okr(); }
/* ---------- résultats (recalculés, jamais gardés) ---------- */
const dgMoy = (A) => (A.length ? A.reduce((a, b) => a + b, 0) / A.length : null);
const dgEct = (A) => { if (A.length < 2) return null; const m = dgMoy(A); return Math.sqrt(A.reduce((s, x) => s + (x - m) * (x - m), 0) / (A.length - 1)); };
// matrice dégustateurs × échantillons d'une valeur (seuls les dégustateurs qui ont noté tous les échantillons comptent : plan complet)
function degMatrice(d, lire) { const E = d.echantillons || []; const L = []; const qui = []; (d.degustateurs || []).forEach((g) => { const ligne = E.map((e) => { const v = (d.evaluations || []).find((x) => x.echantillonId === e.id && x.degustateurId === g.id); const y = v ? lire(v) : null; return Number.isFinite(y) ? y : null; }); if (ligne.every((x) => x != null)) { L.push(ligne); qui.push(g.id); } }); return { lignes: L, degustateurs: qui }; }
function degResultats(db, d, opts) {
  if (!d) return null;
  // 0.123.0-alpha.1 : résultats des seules fiches simplifiées ou expert (radar par niveau)
  const nivF = opts && (opts.niveau === 'simple' || opts.niveau === 'expert') ? opts.niveau : ''; if (nivF) return degResultats(db, { ...d, evaluations: (d.evaluations || []).filter((v) => (v.niveau === 'simple' ? 'simple' : 'expert') === nivF) }); const g = degReglage(db); const E = d.echantillons || []; const V = d.evaluations || []; const alpha = (d.essai && d.essai.alpha) || g.alpha; const B = degBareme(d, db);
  const out = { genre: d.genre, alpha, nDegustateurs: (d.degustateurs || []).length, nEvaluations: V.length, attendues: E.length * (d.degustateurs || []).length };
  if (d.genre === 'essai' && d.essai) { const X = d.essai; const R = X.reponses || [];
    if (X.type === 'preference') { const nA = R.filter((r) => r.choix === 'A').length; const nB = R.filter((r) => r.choix === 'B').length; out.essai = { type: X.type, n: R.length, sans: R.filter((r) => r.choix === '').length, test: dgPreference(nA, nB, alpha) }; }
    else if (X.type === 'a_non_a') { const t = X.tableau; out.essai = { type: X.type, n: t ? t.aOui + t.aNon + t.nonAOui + t.nonANon : 0, test: t ? dgANonA(t.aOui, t.aNon, t.nonAOui, t.nonANon, alpha) : null }; }
    else { const n = R.length; const k = R.filter((r) => r.correct).length; out.essai = { type: X.type, n, bonnes: k, test: n ? dgEssai(X.type, n, k, { alpha, ...(X.similitude ? { similitude: X.similitude } : {}) }) : null, effectif: dgEffectif(X.type, 0.5, alpha, 0.8) }; }
    return out; }
  if (d.genre === 'classement' && d.classement) { const C = d.classement; const ids = E.map((e) => e.id); const lignes = (C.rangs || []).map((r) => ids.map((id) => r.ordre.indexOf(id) + 1));
    out.classement = { n: lignes.length, friedman: lignes.length >= 2 ? dgFriedman(lignes, alpha) : null, page: lignes.length >= 2 && C.ordreAttendu ? dgPage(lignes, C.ordreAttendu.map((id) => ids.indexOf(id)), alpha) : null }; return out; }
  // fiches : par échantillon
  const def = ftDef(db, d); const fam = ftAromes(db, def); const dfs = ftDefauts(db, def); // 0.122.0-alpha.1 : fiche type de la séance (critères, descripteurs)
  out.echantillons = E.map((e) => { const ev = V.filter((v) => v.echantillonId === e.id); const notes = ev.map((v) => v.note).filter((x) => Number.isFinite(x)); const Ctous = degCriteres(db, d, e, { anciens: true }).flatMap((r) => r.criteres); const C = Ctous.filter((c) => c.niveaux);
    const memeFamille = (v) => !v.famille || v.famille === (e.couleur || 'blanc'); // 0.120.0-alpha.1 : une couleur notée dans une autre famille n'entre pas dans la moyenne de l'échantillon
    const crit = C.map((c) => { const vals = ev.filter((v) => !['teinte', 'couleur'].includes(c.id) || memeFamille(v)).map((v) => dgValeur(v, c)).filter((x) => Number.isInteger(x)); const m = dgMoy(vals); const cnt = c.niveaux.map((_, i) => vals.filter((x) => x === i).length); const mode = cnt.indexOf(Math.max(...cnt)); return { id: c.id, label: c.label, niveaux: c.niveaux, n: vals.length, moyenne: m, mode: vals.length ? mode : null, repartition: cnt }; }).filter((c) => c.n);
    const freq = (liste, cle) => { const m = new Map(); ev.forEach((v) => (v[cle] || []).forEach((x) => m.set(x, (m.get(x) || 0) + 1))); return [...m.entries()].map(([k, n]) => { const [f, ...r] = k.split(':'); return { cle: k, famille: f, familleLabel: (liste.find((y) => y.id === f) || {}).label || f, descripteur: r.join(':'), n, part: ev.length ? n / ev.length : 0 }; }).sort((a, b) => b.n - a.n || frCompareNum(a.descripteur, b.descripteur)); };
    const parties = {}; B.parties.forEach(([k]) => { const A = ev.map((v) => (v.notes || {})[k]).filter((x) => Number.isFinite(x)); if (A.length) parties[k] = dgMoy(A); });
    const dec = {}; ev.forEach((v) => { if (v.decision) dec[v.decision] = (dec[v.decision] || 0) + 1; });
    // 0.122.0-alpha.1 : critères de l'exploitation sans échelle (nombre, oui / non, choix, texte) et niveau des fiches
    const autres = Ctous.filter((c) => ['nombre', 'ouinon', 'choix', 'texte', 'texteLong'].includes(c.type) && c.ftType !== 'commentaire').map((c) => { const vals = ev.map((v) => dgValeur(v, c)).filter((x) => x != null && x !== '');
      if (c.type === 'nombre') { const A = vals.filter((x) => Number.isFinite(x)); return { id: c.id, label: c.label, type: c.type, unite: c.unite, n: A.length, moyenne: dgMoy(A), min: A.length ? Math.min(...A) : null, max: A.length ? Math.max(...A) : null }; }
      if (c.type === 'ouinon') return { id: c.id, label: c.label, type: c.type, n: vals.length, oui: vals.filter((x) => x === true).length };
      if (c.type === 'choix') return { id: c.id, label: c.label, type: c.type, n: vals.length, comptes: c.options.map((o, i) => ({ option: o, n: vals.filter((x) => (Array.isArray(x) ? x.includes(i) : x === i)).length })) };
      return { id: c.id, label: c.label, type: c.type, n: vals.length, textes: vals.map(String) }; }).filter((x) => x.n);
    const niveaux = { simple: ev.filter((v) => v.niveau === 'simple').length, expert: ev.filter((v) => v.niveau !== 'simple').length };
    return { id: e.id, code: e.code, libelle: e.libelle, n: ev.length, note: dgMoy(notes), ecartType: dgEct(notes), min: notes.length ? Math.min(...notes) : null, max: notes.length ? Math.max(...notes) : null, parties, criteres: crit, autres, niveaux, aromes: freq(fam, 'aromes'), defauts: freq(dfs, 'defauts'), decisions: dec, commentaires: ev.filter((v) => v.commentaire).map((v) => ({ degustateurId: v.degustateurId, texte: v.commentaire })),
      notesDetail: ev.filter((v) => Number.isFinite(v.note)).map((v) => ({ degustateurId: v.degustateurId, note: v.note, niveau: v.niveau === 'simple' ? 'simple' : 'expert' })) }; }); // 0.123.0-alpha.1 : note de chaque dégustateur (dispersion du jury)
  // comparaison des échantillons (au moins deux échantillons et deux dégustateurs au plan complet)
  if (E.length >= 2) {
    const M = degMatrice(d, (v) => v.note); if (M.lignes.length >= 2) { out.anova = dgAnova(M.lignes, alpha); out.friedman = dgFriedman(M.lignes.map((l) => l.map((x) => -x)), alpha); if (M.lignes.length >= 3 && E.length >= 3) out.panel = dgPanel(M.lignes).map((p, i) => ({ ...p, degustateurId: M.degustateurs[i] })); }
    const CR = degCriteres(db, d, E[0], { anciens: true }).flatMap((r) => r.criteres).filter((c) => c.niveaux || c.type === 'nombre'); const ids = uniq(CR.map((c) => c.id));
    out.criteres = ids.map((id) => { const c = CR.find((x) => x.id === id); const m = degMatrice(d, (v) => dgValeur(v, c)); return m.lignes.length >= 2 ? { id, label: c.label, n: m.lignes.length, anova: dgAnova(m.lignes, alpha) } : null; }).filter(Boolean);
    // descripteurs cochés : Q de Cochran par famille d'arômes (cochée ou non par chaque dégustateur pour chaque échantillon)
    const complets = (d.degustateurs || []).filter((x) => E.every((e) => V.some((v) => v.echantillonId === e.id && v.degustateurId === x.id)));
    if (complets.length >= 2) out.cata = [...fam.map((f) => ({ ...f, cle: 'aromes' })), ...dfs.map((f) => ({ ...f, cle: 'defauts' }))].map((f) => { const T = complets.map((x) => E.map((e) => { const v = V.find((y) => y.echantillonId === e.id && y.degustateurId === x.id); return (v[f.cle] || []).some((k) => k.startsWith(`${f.id}:`)) ? 1 : 0; })); const q = dgCochran(T, alpha); return q && q.effectifs.some(Boolean) ? { id: f.id, label: f.label, type: f.cle, ...q } : null; }).filter(Boolean);
  }
  return out;
}
// phrase de conclusion proposée d'un essai (en clair, jamais enregistrée seule)
function degEssaiPhrase(d, res) {
  const X = d && d.essai; const r = res && res.essai; if (!X || !r || !r.test) return ''; const t = r.test; const pct = (x) => `${fmt(x * 100, 1)} %`;
  if (X.type === 'preference') return t.significatif ? `Préférence significative pour ${t.prefere} (${t.nA} contre ${t.nB}, p = ${fmt(t.p, 3)}).` : `Pas de préférence significative (${t.nA} pour A, ${t.nB} pour B, p = ${fmt(t.p, 3)}).`;
  if (X.type === 'a_non_a') return t.significatif ? `Les dégustateurs distinguent A de non-A (p = ${fmt(t.p, 3)}).` : `Les dégustateurs ne distinguent pas A de non-A (p = ${fmt(t.p, 3)}).`;
  const base = t.significatif ? `Différence perçue : ${t.bonnes} bonnes réponses sur ${t.n} (il en fallait ${t.seuil}), p = ${fmt(t.p, 3)}.` : `Différence non démontrée : ${t.bonnes} bonnes réponses sur ${t.n} (il en fallait ${t.seuil == null ? '—' : t.seuil}), p = ${fmt(t.p, 3)}.`;
  const sim = t.similitude ? (t.similitude.similaire ? ` Similitude démontrée : moins de ${pct(t.similitude.pd0)} des dégustateurs perçoivent la différence.` : ` Similitude non démontrée (au plus ${t.similitude.max == null ? '—' : t.similitude.max} bonnes réponses pour la conclure).`) : '';
  return base + sim;
}
/* ---------- liens avec les lots, résumés, compteurs ---------- */
const degTitre = (d) => (d ? d.titre || `${degEtape(d.etape).label}${(d.echantillons || []).length === 1 ? ` — ${d.echantillons[0].libelle}` : ''}` : '');
// dégustations d'un lot (ses échantillons), les plus récentes d'abord, avec la note moyenne du lot
function degDuLot(db, lotId) {
  return ((db && db.degustations) || []).filter((d) => d && (d.echantillons || []).some((e) => e.lotId === lotId)).map((d) => { const ids = d.echantillons.filter((e) => e.lotId === lotId).map((e) => e.id); const notes = (d.evaluations || []).filter((v) => ids.includes(v.echantillonId) && Number.isFinite(v.note)).map((v) => v.note);
    const dern = (d.evaluations || []).filter((v) => ids.includes(v.echantillonId)); return { d, note: dgMoy(notes), n: dern.length, decision: (dern.find((v) => v.decision) || {}).decision || '', commentaire: (dern.find((v) => v.commentaire) || {}).commentaire || '' }; }).sort((a, b) => (a.d.date < b.d.date ? 1 : a.d.date > b.d.date ? -1 : 0));
}
const degOuvertes = (db) => ((db && db.degustations) || []).filter((d) => d && d.statut !== 'cloturee');
// avancement d'une séance : { fait, attendu } selon son genre
function degAvancement(d) { const nd = (d.degustateurs || []).length; if (d.genre === 'essai' && d.essai) return d.essai.type === 'a_non_a' ? { fait: d.essai.tableau ? 1 : 0, attendu: 1 } : { fait: (d.essai.reponses || []).length, attendu: nd }; if (d.genre === 'classement' && d.classement) return { fait: (d.classement.rangs || []).length, attendu: nd }; return { fait: (d.evaluations || []).length, attendu: nd * (d.echantillons || []).length }; }
// échantillon vu par un dégustateur : en aveugle et séance ouverte, seulement son code
const degEchNom = (d, e, voir) => (d && d.aveugle && d.statut !== 'cloturee' && !voir ? `n° ${e.code}` : e.libelle);
// dégustation ouverte depuis un lot, une cuve ou un lot fini : étape devinée d'après le stade, échantillon prérempli
function degPresetLot(db, R, o) {
  const x = o || {}; const lotDe = (id) => (R.lots || {})[id] || {};
  if (x.finiId) { const f = (db.lotsFinis || []).find((y) => y && y.id === x.finiId); if (!f) return null; return { etape: 'fini', echantillons: [{ kind: 'fini', finiId: f.id, lotId: f.lotId || '', libelle: `${f.code || f.id}${f.designation ? ` · ${f.designation}` : ''}`, couleur: degCouleurLot(db, lotDe(f.lotId || f.sourceLotId)), effervescent: !f.mise }] }; }
  const lot = lotDe(x.lotId); if (!lot.id && !x.lotId) return null;
  if (!x.portionId && (R.tir || {})[x.lotId] && (R.tir[x.lotId].nb || 0) > 0) return { etape: 'lattes', echantillons: [{ kind: 'tirage', lotId: x.lotId, libelle: `${lot.code || x.lotId} · sur lattes`, couleur: degCouleurLot(db, lot), effervescent: true }] };
  const ps = Object.values(R.portions || {}).filter((p) => p.lotId === x.lotId && p.vol > 0.5 && (!x.portionId || p.id === x.portionId) && (!x.contenantId || p.contenantId === x.contenantId));
  const ph = stadePhase(db, lot.stade); const etape = ph === 'mout' ? 'mout' : ph === 'ferm' ? 'fermentation' : 'vin_clair';
  const ech = ps.length ? ps.slice(0, DG_MAX.echantillons).map((p) => ({ kind: 'portion', portionId: p.id, lotId: p.lotId, contenantId: p.contenantId, libelle: `${contName(db, p.contenantId)} · ${lot.code || ''}`, couleur: degCouleurLot(db, lot) })) : [{ kind: 'lot', lotId: x.lotId, libelle: lot.code || x.lotId, couleur: degCouleurLot(db, lot) }];
  return { etape, echantillons: ech };
}
// registre des dégustations : une ligne par fiche (échantillon × dégustateur), ou par essai et par classement
function degRegistre(db, ok) {
  const out = []; ((db && db.degustations) || []).filter((d) => d && (!ok || ok(d.date))).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).forEach((d) => {
    const E = degEtape(d.etape).label; const nomD = (id) => ((d.degustateurs || []).find((x) => x.id === id) || {}).nom || '';
    if (d.genre === 'essai' && d.essai) { const r = degResultats(db, d); out.push([d.date, d.numero, E, degTitre(d), dgEssaiNom(d.essai.type), (d.echantillons || []).map((e) => e.libelle).join(' / '), '', '', '', degEssaiPhrase(d, r) || '', d.conclusion || '']); return; }
    if (d.genre === 'classement' && d.classement) { const r = degResultats(db, d).classement; out.push([d.date, d.numero, E, degTitre(d), 'Classement des vins', (d.echantillons || []).map((e) => e.libelle).join(' / '), '', '', '', r && r.friedman ? `Friedman p = ${fmt(r.friedman.p, 3)}` : '', d.conclusion || '']); return; }
    (d.evaluations || []).forEach((v) => { const e = (d.echantillons || []).find((x) => x.id === v.echantillonId) || {}; out.push([d.date, d.numero, E, degTitre(d), 'Fiche', e.libelle || '', nomD(v.degustateurId), Number.isFinite(v.note) ? v.note : '', (DG_DECISIONS.find((x) => x[0] === v.decision) || [])[1] || '', [...(v.aromes || []), ...(v.defauts || []).map((x) => `altération ${x}`)].map((x) => x.split(':').slice(1).join(':') || x).join(', '), v.commentaire || '']); });
  });
  return out;
}
const DEG_REGISTRE_ENTETES = ['Date', 'N°', 'Étape', 'Dégustation', 'Genre', 'Échantillon', 'Dégustateur', 'Note', 'Avis', 'Descripteurs et résultat', 'Commentaire'];
