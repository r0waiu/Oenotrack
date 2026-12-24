/* ============ ASSEMBLAGES FICTIFS (0.98.0-alpha.1) — essais d'assemblage composés de lots de la cave ============
   Demande de l'exploitation : « pour les essais d'assemblage, intégrer les dosages en différents lots de vin (fictifs) ». Un assemblage
   fictif est une recette : des lots de la cave et leur part, saisie en pourcentages ou en volumes d'éprouvette (mL). Rien ne bouge en cave.
   Choix validés : saisie « les deux » ; composition calculée, analyses estimées, volume et nombre de bouteilles réalisables ; les volumes
   d'un assemblage fictif qui a un volume visé sont RÉSERVÉS (un autre assemblage fictif ne peut pas les reprendre, sauf à modifier le
   premier) ; plan des mouvements calculé par script (transferts, citerne entre sites) dans un ordre qui respecte les revendications et
   les qualités ; essais de dosage : dose en g/L (16zh).
   - db.assemblagesFictifs = [{ id, numero (PA-AAAA-NNN ; AF- avant 0.121.0-alpha.2), nom, date, saisie: pct | ml, parts [{ id p1…, lotId, pct, ml? }], volL?,
     destId?, citerneL?, formatL, statut: actif | ecarte | realise, notes, par, le, maj }] ; jamais d'état dérivé gardé
   - 0.180.0-alpha.1 : recette avec des projets (f.recette), pertes prévues (f.pertes), variante du plan (f.planVariante) : 16zia
   - une version antérieure garde la collection (clé inconnue) et ne l'affiche pas */
const FICTIF_MAX = { parts: 12, nom: 80, notes: 600 };
const FICTIF_STATUTS = [['actif', 'En cours', 'info'], ['realise', 'Réalisé', 'ok'], ['ecarte', 'Écarté', 'neutral']];
const FICTIF_TOLERANCE_L = 0.5; // même tolérance que le contrôle des volumes (21-volumes)
const FICTIF_TOTAL_TOLERANCE = 0.05; // total des parts : 100 % à 0,05 près
const FICTIF_CITERNE_DEFAUT_L = 25000; // capacité supposée d'une citerne quand aucune n'est connue (à régler)
const FICTIF_FORMATS = [[0.375, 'Demi-bouteille (37,5 cL)'], [0.75, 'Bouteille (75 cL)'], [1.5, 'Magnum (1,5 L)']];
const fictifs = (db) => ((db && db.assemblagesFictifs) || []).filter((x) => x && typeof x === 'object');
const fictifDe = (db, id) => fictifs(db).find((x) => x.id === id) || null;
const fictifStatutDef = (s) => FICTIF_STATUTS.find((x) => x[0] === s) || FICTIF_STATUTS[0];
const fictifActif = (f) => !!f && f.statut !== 'ecarte' && f.statut !== 'realise';
// 0.121.0-alpha.2 : « projets d’assemblage » numérotés PA-AAAA-NNN ; la suite continue après les n° AF- de la même année (gardés tels quels)
const FICTIF_PREFIXE = 'PA';
const fictifNumero = (db, date) => { const an = String(date || todayISO()).slice(0, 4); const re = new RegExp(`^(?:AF|${FICTIF_PREFIXE})-${an}-(\\d+)$`); const n = Math.max(0, ...fictifs(db).map((x) => { const m = re.exec(String(x.numero || '')); return m ? Number(m[1]) : 0; })); return `${FICTIF_PREFIXE}-${an}-${String(n + 1).padStart(3, '0')}`; };
const fictifR4 = (x) => Math.round(num(x) * 10000) / 10000;
const fictifNb = (x) => { const v = Math.round(num(x) * 100) / 100; return fmt(v, Number.isInteger(v) ? 0 : Number.isInteger(Math.round(v * 100) / 10) ? 1 : 2); }; // nombre saisi : sans décimales inutiles

/* lots de la cave utilisables : vin en vrac, par lot (toutes ses cuves) → [{ lotId, code, stockL, qualif, couleur, stade, portions }] */
function fictifLots(db, R) {
  const M = {}; const C = {}; (db.contenants || []).forEach((c) => { if (c) C[c.id] = c; });
  Object.values((R && R.portions) || {}).forEach((p) => { if (!p || !(p.vol > FICTIF_TOLERANCE_L) || !p.contenantId) return; const lot = (R.lots || {})[p.lotId]; if (!lot) return; const c = C[p.contenantId] || {};
    const x = M[p.lotId] = M[p.lotId] || { lotId: p.lotId, code: lot.code || p.lotId, designation: lot.designation || '', stockL: 0, qualif: lot.qualif || 'conv', couleur: lot.couleur || '', stade: lot.stade || '', millesime: lot.millesime || '', portions: [] };
    x.stockL += p.vol; x.portions.push({ portionId: p.id, contenantId: p.contenantId, nom: c.nom || p.contenantId, siteId: c.siteId || '', vol: p.vol }); });
  return Object.values(M).map((x) => ({ ...x, stockL: r2(x.stockL), portions: x.portions.sort((a, b) => frCompareNum(a.nom, b.nom)) })).sort((a, b) => frCompareNum(a.code, b.code));
}
/* parts normalisées : en mL, le pourcentage est déduit des volumes d'éprouvette ; en %, le total doit faire 100 */
function fictifPartsNorm(parts, saisie) {
  const P0 = (Array.isArray(parts) ? parts : []).filter((p) => p && (p.lotId || hasNum(p.pct) || hasNum(p.ml)));
  if (!P0.length) return { msg: 'Ajoutez au moins deux lots au projet d’assemblage.', champ: 'parts' };
  if (P0.length < 2) return { msg: 'Un assemblage réunit au moins deux lots.', champ: 'parts' };
  if (P0.length > FICTIF_MAX.parts) return { msg: `Au plus ${FICTIF_MAX.parts} lots par projet d’assemblage.`, champ: 'parts' };
  const vus = new Set(); const ml = saisie === 'ml'; let tot = 0;
  // 0.120.0-alpha.1 : recette par cuve — un lot peut figurer une fois par cuve, jamais en entier et par cuve à la fois
  for (let i = 0; i < P0.length; i += 1) { const p = P0[i]; if (!p.lotId) return { msg: `Ligne ${i + 1} : choisissez le lot.`, champ: `parts.${i}.lotId` }; const cle = `${p.lotId}|${p.contenantId || ''}`;
    if (vus.has(cle) || vus.has(`${p.lotId}|`) || (!p.contenantId && [...vus].some((k) => k.startsWith(`${p.lotId}|`)))) return { msg: p.contenantId ? `Ligne ${i + 1} : ce lot figure déjà dans l’assemblage (en entier ou dans cette cuve).` : `Ligne ${i + 1} : ce lot figure déjà dans l’assemblage.`, champ: `parts.${i}.${p.contenantId ? 'contenantId' : 'lotId'}` }; vus.add(cle);
    const v = ml ? p.ml : p.pct; if (!hasNum(v) || !(num(v) > 0)) return { msg: ml ? `Ligne ${i + 1} : indiquez le volume d’éprouvette (mL).` : `Ligne ${i + 1} : indiquez la part (%).`, champ: `parts.${i}.${ml ? 'ml' : 'pct'}` }; tot += num(v); }
  if (!ml && Math.abs(tot - 100) > FICTIF_TOTAL_TOLERANCE) return { msg: `Le total des parts fait ${fictifNb(tot)} % : il doit faire 100 %.`, champ: 'parts' };
  const out = P0.map((p, i) => ({ id: /^p\d+$/.test(String(p.id || '')) ? p.id : `p${i + 1}`, lotId: p.lotId, ...(p.contenantId ? { contenantId: p.contenantId } : {}), pct: fictifR4(ml ? (num(p.ml) / tot) * 100 : (num(p.pct) / tot) * 100), ...(ml ? { ml: r2(num(p.ml)) } : {}) }));
  const ids = new Set(); out.forEach((p, i) => { if (ids.has(p.id)) p.id = `p${i + 1}x`; ids.add(p.id); });
  return { parts: out };
}
/* volumes réservés par les autres assemblages fictifs en cours qui ont un volume visé → { lotId: [{ id, nom, numero, volL }] } */
// 0.180.0-alpha.1 : un projet repris par un autre ne compte que ce que cet autre ne prend pas ; prend = ce que la saisie en cours prend de chaque projet
function fictifReserves(db, saufId, prend) {
  const M = {}; fictifs(db).forEach((f) => { if (f.id === saufId || !fictifActif(f) || !(num(f.volL) > 0)) return; const V = fictifResidu(db, f, saufId, prend); if (!(V > 0)) return; (f.parts || []).forEach((p) => { if (!p || !p.lotId) return; (M[p.lotId] = M[p.lotId] || []).push({ id: f.id, nom: f.nom || f.numero, numero: f.numero, ...(p.contenantId ? { contenantId: p.contenantId } : {}), volL: r2((num(p.pct) / 100) * V) }); }); });
  return M;
}
// 0.120.0-alpha.1 : contenantId = part prise dans une cuve du lot — disponible = le moins du lot entier et de cette cuve (réservations comprises)
function fictifDispo(db, R, lotId, saufId, lots, reserves, contenantId) {
  const L = (lots || fictifLots(db, R)).find((x) => x.lotId === lotId); const stock = L ? L.stockL : 0; const par = (reserves || fictifReserves(db, saufId))[lotId] || []; const reserve = r2(sum(par, (x) => x.volL));
  const lot = { stock, reserve, dispo: Math.max(0, r2(stock - reserve)), par }; if (!contenantId) return lot;
  const P = L ? L.portions.find((x) => x.contenantId === contenantId) : null; const vol = P ? r2(P.vol) : 0; const parC = par.filter((x) => x.contenantId === contenantId); const resC = r2(sum(parC, (x) => x.volL));
  return { stock: vol, reserve: resC, dispo: Math.max(0, Math.min(lot.dispo, r2(vol - resC))), par: parC.length ? parC : par, cuve: true };
}
const fictifCuveNom = (db, p) => (p && p.contenantId ? contName(db, p.contenantId) : '');
/* enregistrement : parts contrôlées ; avec un volume visé, chaque lot doit rester disponible (stock − réservé ailleurs) */
function fictifSave(db, s, id, uid) {
  const old = id ? fictifDe(db, id) : null; if (id && !old) return fail('Projet d’assemblage introuvable.');
  const nom = String(s.nom || '').trim().slice(0, FICTIF_MAX.nom); if (!nom) return fail('Donnez un nom au projet d’assemblage.', { champ: 'nom' });
  if (fictifs(db).some((x) => x.id !== id && norm(x.nom || '').trim() === norm(nom).trim() && fictifActif(x))) return fail(`Un projet d’assemblage en cours s’appelle déjà « ${nom} ».`, { champ: 'nom' });
  const date = isoOK(s.date) ? s.date : (old ? old.date : todayISO()); const saisie = s.saisie === 'ml' ? 'ml' : 'pct';
  const n = fictifRecetteNorm(db, s.parts, saisie, id || ''); if (n.msg) return fail(n.msg, { champ: n.champ }); // 0.180.0-alpha.1 : projets dépliés en lots, n.origine = ligne saisie de chaque lot
  const R = getR(db); const lots = fictifLots(db, R);
  for (let i = 0; i < n.parts.length; i += 1) { const q = n.parts[i]; const L = lots.find((x) => x.lotId === q.lotId); const avant = old && (old.parts || []).some((p) => p.lotId === q.lotId && (p.contenantId || '') === (q.contenantId || ''));
    const j = n.origine[i]; if (!L && !avant) return fail(`Ligne ${j + 1} : ce lot n’a plus de vin en cuve.`, { champ: `parts.${j}.lotId` });
    if (q.contenantId && !avant && !(L && L.portions.some((x) => x.contenantId === q.contenantId))) return fail(`Ligne ${j + 1} : ce lot n’est pas dans cette cuve.`, { champ: `parts.${j}.contenantId` }); }
  let volL = null; if (s.volL !== undefined && s.volL !== null && String(s.volL).trim() !== '') { if (!hasNum(s.volL) || !(num(s.volL) > 0)) return fail('Volume à assembler : nombre positif attendu.', { champ: 'volL' }); volL = r2(num(s.volL)); }
  const per = s.pertes === undefined ? { pertes: (old && old.pertes) || null } : fictifPertesNorm(s.pertes, volL || 0); if (per.msg) return fail(per.msg, { champ: per.champ }); // 0.180.0-alpha.1
  if (volL) { const res = fictifReserves(db, id || '', fictifPrend(n.recette, volL));
    for (let i = 0; i < n.parts.length; i += 1) { const p = n.parts[i]; const d = fictifDispo(db, R, p.lotId, id || '', lots, res, p.contenantId); const besoin = r2((p.pct / 100) * volL);
      if (besoin > d.dispo + FICTIF_TOLERANCE_L) { const lot = lots.find((x) => x.lotId === p.lotId) || {}; const qui = d.par.length ? ` (${fmtL(d.reserve)} réservés par ${d.par.map((x) => `« ${x.nom} »`).join(', ')})` : ''; const ou = p.contenantId ? ` (${fictifCuveNom(db, p)})` : '';
        return fail(`Lot ${lot.code || p.lotId}${ou} : ${fmtL(besoin)} demandés, ${fmtL(d.dispo)} disponibles${qui}.`, { champ: `parts.${n.origine[i]}.${saisie === 'ml' ? 'ml' : 'pct'}` }); } } }
  let destId = ''; if (s.destId) { if (!(db.contenants || []).some((c) => c && c.id === s.destId)) return fail('Cuve d’assemblage introuvable.', { champ: 'destId' }); destId = s.destId; }
  let citerneL = null; if (s.citerneL !== undefined && s.citerneL !== null && String(s.citerneL).trim() !== '') { if (!hasNum(s.citerneL) || !(num(s.citerneL) > 0)) return fail('Capacité de la citerne : nombre positif attendu.', { champ: 'citerneL' }); citerneL = r2(num(s.citerneL)); }
  const formatL = FICTIF_FORMATS.some((x) => x[0] === num(s.formatL)) ? num(s.formatL) : (old && old.formatL) || 0.75;
  const item = { nom, date, saisie, parts: n.parts, volL, destId, citerneL, formatL, notes: String(s.notes || '').trim().slice(0, FICTIF_MAX.notes), maj: new Date().toISOString() };
  if (!Array.isArray(db.assemblagesFictifs)) db.assemblagesFictifs = [];
  if (old) { Object.assign(old, item); ['volL', 'citerneL'].forEach((k) => { if (old[k] == null) delete old[k]; }); if (!old.destId) delete old.destId; fictifPoserRecette(old, n); if (per.pertes) old.pertes = per.pertes; else delete old.pertes; return okr({ id: old.id, fictif: old, parents: fictifSuivreParents(db, old.id) }); }
  const nv = { id: nid(db, 'af'), numero: fictifNumero(db, date), statut: 'actif', ...item, par: uid || '', le: new Date().toISOString() }; ['volL', 'citerneL'].forEach((k) => { if (nv[k] == null) delete nv[k]; }); if (!nv.destId) delete nv.destId; fictifPoserRecette(nv, n); if (per.pertes) nv.pertes = per.pertes;
  db.assemblagesFictifs.push(nv); return okr({ id: nv.id, fictif: nv });
}
/* statut : « écarté » et « réalisé » libèrent les volumes ; revenir « en cours » les réserve de nouveau (refusé s'ils ne sont plus disponibles) */
function fictifStatut(db, id, statut) {
  const f = fictifDe(db, id); if (!f) return fail('Projet d’assemblage introuvable.'); if (!FICTIF_STATUTS.some((x) => x[0] === statut)) return fail('Statut inconnu.');
  if (statut === 'actif' && !fictifActif(f)) { const r = fictifRecette(f); if (r && fictifRecetteAChange(db, f)) { f.parts = fictifDeplier(db, r).parts; f.recetteSig = fictifPartSig(f.parts); } } // 0.180.0-alpha.1 : recette des projets repris, à jour
  if (statut === 'actif' && !fictifActif(f) && num(f.volL) > 0) { const R = getR(db); const lots = fictifLots(db, R); const res = fictifReserves(db, id, fictifPrend(fictifRecette(f), num(f.volL)));
    for (const p of f.parts || []) { const d = fictifDispo(db, R, p.lotId, id, lots, res, p.contenantId); const besoin = r2((num(p.pct) / 100) * num(f.volL)); if (besoin > d.dispo + FICTIF_TOLERANCE_L) { const lot = lots.find((x) => x.lotId === p.lotId) || {}; return fail(`Lot ${lot.code || p.lotId} : ${fmtL(besoin)} demandés, ${fmtL(d.dispo)} disponibles.`); } } }
  f.statut = statut; f.maj = new Date().toISOString(); return okr();
}
function fictifDelete(db, id) { if (!fictifDe(db, id)) return fail('Projet d’assemblage introuvable.'); if ((db.analyses || []).some((a) => a && a.fictifId === id)) return fail('Cet essai a des analyses : écartez-le plutôt que de le supprimer.'); // 0.121.0-alpha.1
  const pa = fictifParents(db, id).filter(fictifActif); if (pa.length) return fail(`Ce projet entre dans la recette de « ${pa[0].nom} » : retirez-le de cette recette d’abord.`); // 0.180.0-alpha.1
  db.assemblagesFictifs = fictifs(db).filter((x) => x.id !== id); db.previsions = (db.previsions || []).filter((p) => !(p && p.fictif && p.fictif.id === id && p.statut === 'prevue')); return okr(); }
/* recette en clair : « 60 % LOT-A + 40 % LOT-B » */
function fictifTexte(db, R, f) { const r = fictifRecette(f); if (r) return fictifRecetteTexte(db, R, r); return ((f && f.parts) || []).map((p) => `${fmt(p.pct, Math.abs(p.pct - Math.round(p.pct)) < 0.05 ? 0 : 1)} % ${(((R || {}).lots || {})[p.lotId] || {}).code || p.lotId}${p.contenantId ? ` (${fictifCuveNom(db, p)})` : ''}`).join(' + '); }

/* échantillon de dégustation tiré d'un assemblage fictif (étape « Essais d'assemblage ») */
function fictifEchantillon(db, R, f) {
  let c = null; try { c = fictifCalcul(db, R, f); } catch (e) { c = null; } const cl = c ? norm(couleurLabel(db, c.couleur || '')) : ''; const t = fictifTexte(db, R, f);
  return { kind: 'fictif', ref: f.id, fictifId: f.id, libelle: `${f.nom} · ${f.numero}`, detail: t, composition: t.slice(0, 300), couleur: /rouge/.test(cl) ? 'rouge' : /ros/.test(cl) ? 'rose' : 'blanc', effervescent: false };
}
/* volume d'un lot réservé par les assemblages fictifs en cours → { volL, par [{ id, nom, numero, volL }] } (fiche du lot) */
function fictifReserveLot(db, lotId) { const par = fictifReserves(db, '')[lotId] || []; return { volL: r2(sum(par, (x) => x.volL)), par }; }
/* aperçu d'une saisie en cours (formulaire) : total, et calculs sur les lignes complètes ramenées à 100 % — rien n'est enregistré */
function fictifApercu(db, R, s, id) {
  const ml = s && s.saisie === 'ml'; const L = ((s && s.parts) || []).map((p) => (p && p.projetId ? { ...p, lotId: `p:${p.projetId}`, contenantId: '' } : p)).filter((p) => p && p.lotId && hasNum(ml ? p.ml : p.pct) && num(ml ? p.ml : p.pct) > 0); const total = r2(sum(L, (p) => num(ml ? p.ml : p.pct)));
  const vus = new Set(); const uniques = L.filter((p) => (vus.has(p.lotId) ? false : (vus.add(p.lotId), true)));
  const complet = uniques.length >= 2 && uniques.length === ((s && s.parts) || []).filter((p) => p && (p.lotId || p.projetId || hasNum(p.pct) || hasNum(p.ml))).length && (ml || Math.abs(total - 100) <= FICTIF_TOTAL_TOLERANCE);
  if (!uniques.length || !(total > 0)) return { ml, total, complet: false, calc: null };
  const tu = sum(uniques, (p) => num(ml ? p.ml : p.pct)); const parts = uniques.map((p, i) => ({ id: p.id || `p${i + 1}`, lotId: p.lotId, pct: fictifR4((num(ml ? p.ml : p.pct) / tu) * 100), ...(ml ? { ml: num(p.ml) } : {}) }));
  // 0.180.0-alpha.1 : projets dépliés en lots
  let plat = parts; let rec = null; if (parts.some((p) => String(p.lotId).startsWith('p:'))) { rec = parts.map((p) => (String(p.lotId).startsWith('p:') ? { id: p.id, projetId: p.lotId.slice(2), pct: p.pct } : p)); plat = fictifDeplier(db, rec).parts; }
  let calc = null; try { calc = fictifCalcul(db, R, { id: id || '', statut: 'actif', parts: plat, ...(rec ? { recette: rec, recetteSig: fictifPartSig(plat) } : {}), pertes: fictifPertesNorm(s.pertes, 0).pertes, volL: hasNum(s.volL) && num(s.volL) > 0 ? num(s.volL) : null, destId: s.destId || '', formatL: s.formatL }); } catch (e) { calc = null; }
  return { ml, total, complet, calc };
}

/* analyses estimées : moyenne pondérée par les parts des dernières valeurs de chaque lot (indicative ; couverture = part des lots analysés) */
function fictifAnalyses(db, parts) {
  const P = (db.analysesParams || []).filter((p) => p && p.id); const A = db.analyses || []; const der = {};
  (parts || []).forEach((p) => { const L = A.filter((a) => a && a.lotId === p.lotId).sort(byDate); const v = {}; for (let i = L.length - 1; i >= 0; i -= 1) Object.keys(L[i].valeurs || {}).forEach((k) => { if (v[k] === undefined && hasNum(L[i].valeurs[k])) v[k] = { v: num(L[i].valeurs[k]), date: L[i].date }; }); der[p.lotId] = v; });
  return P.map((prm) => { let s = 0; let w = 0; let date = ''; (parts || []).forEach((p) => { const x = (der[p.lotId] || {})[prm.id]; if (!x) return; s += x.v * num(p.pct); w += num(p.pct); if (!date || x.date < date) date = x.date; });
    return w > 0 ? { id: prm.id, nom: prm.nom || prm.id, unite: prm.unite || '', valeur: s / w, couverture: Math.min(100, r2(w)), depuis: date, decimales: Number.isInteger(prm.dec) ? prm.dec : Number.isInteger(prm.decimales) ? prm.decimales : 2 } /* 0.121.0-alpha.1 : décimales du paramètre (dec) */ : null; }).filter(Boolean);
}
/* tout ce qui se calcule d'un assemblage fictif (jamais gardé) */
function fictifCalcul(db, R, f) {
  const V = num(f && f.volL) > 0 ? num(f.volL) : 0; const lots = fictifLots(db, R); const rec = fictifRecette(f); const res = fictifReserves(db, (f && f.id) || '', rec ? fictifPrend(rec, V) : null); const resM = rec && V ? fictifReserves(db, (f && f.id) || '', fictifPrend(rec, 0)) : res; // 0.180.0-alpha.1 : volumes des projets repris (resM : tout ce qu’ils réservent est utilisable, pour le volume réalisable)
  const formatL = num(f && f.formatL) > 0 ? num(f.formatL) : 0.75;
  const parts = ((f && f.parts) || []).filter((p) => p && p.lotId).map((p) => { const L = lots.find((x) => x.lotId === p.lotId); const d = fictifDispo(db, R, p.lotId, (f && f.id) || '', lots, res, p.contenantId); const dm = resM === res ? d : fictifDispo(db, R, p.lotId, (f && f.id) || '', lots, resM, p.contenantId); const lot = ((R || {}).lots || {})[p.lotId] || {}; const besoin = V ? r2((num(p.pct) / 100) * V) : 0;
    return { ...p, code: lot.code || p.lotId, cuve: fictifCuveNom(db, p), designation: lot.designation || '', qualif: lot.qualif || 'conv', couleur: lot.couleur || '', millesime: lot.millesime || '', stock: d.stock, reserve: d.reserve, dispo: d.dispo, reservePar: d.par, besoin, manque: V ? Math.max(0, r2(besoin - d.dispo)) : 0, enCave: !!L && (!p.contenantId || L.portions.some((x) => x.contenantId === p.contenantId)), max: num(p.pct) > 0 ? dm.dispo / (num(p.pct) / 100) : 0 }; });
  const vivants = parts.filter((p) => (R.lots || {})[p.lotId]); let comp = null; try { comp = vivants.length ? mixComp(vivants.map((p) => ({ comp: composition(db, R, p.lotId), w: num(p.pct) }))) : null; } catch (e) { comp = null; }
  const lim = parts.length ? parts.reduce((m, p) => (p.max < m.max ? p : m), parts[0]) : null; const realisableL = lim ? Math.max(0, Math.floor(lim.max * 100) / 100) : 0;
  const base = V || realisableL; const pertesL = fictifPertesL(f, base); const obtenuL = r2(base - pertesL); /* 0.180.0-alpha.1 : pertes prévues, comprises dans le volume */ const mil = uniq(parts.map((p) => String(p.millesime || 'NV')));
  const dest = f && f.destId ? remplirPlace(db, R, f.destId, 0) : null;
  return { parts, comp, couleur: parts.length ? mixCouleur(db, parts.map((p) => p.couleur || '')) : '', qualif: parts.length ? minQualif(uniq(parts.map((p) => p.qualif).filter(Boolean))) : '', millesime: mil.length === 1 && /^\d{4}$/.test(mil[0]) ? mil[0] : '',
    analyses: fictifAnalyses(db, parts), realisableL, limitant: lim ? lim.lotId : '', formatL, bouteillesMax: Math.floor((realisableL - fictifPertesL(f, realisableL)) / formatL + 1e-9), volL: V, bouteilles: Math.floor(obtenuL / formatL + 1e-9), pertesL, obtenuL, reserveL: fictifActif(f) ? V : 0,
    dest: dest ? { ...dest, manque: V ? Math.max(0, r2(V - dest.place)) : 0 } : null };
}

/* ---------- plan des mouvements (script, sans IA) ----------
   Ordre : la revendication la plus exigeante d'abord (Demeter → BIO → … → Conventionnel, selon la liste des revendications), puis la
   meilleure fraction (cuvée avant taille), puis du plus clair au plus coloré : le matériel de transfert ne passe jamais d'un vin à un vin
   « supérieur » sans nettoyage. Quand l'ordre ne peut pas l'éviter (citerne qui repart), une étape de nettoyage est ajoutée. */
const FICTIF_COUL_RANG = { blanc: 3, rose: 2, rouge: 1 };
function fictifRang(db, R, lotId) { const lot = ((R || {}).lots || {})[lotId] || {}; let q = { frac: 0 }; try { q = hygQualiteLots(db, R, [lotId]); } catch (e) { q = { frac: 0 }; } const c = norm(couleurLabel(db, lot.couleur || '')); return { rev: rang(lot.qualif || 'conv') || 0, frac: q.frac || 0, coul: FICTIF_COUL_RANG[/rouge/.test(c) ? 'rouge' : /ros/.test(c) ? 'rose' : 'blanc'] }; }
const fictifRangCmp = (a, b) => (b.rev - a.rev) || (b.frac - a.frac) || (b.coul - a.coul); // tri : le plus exigeant d'abord
const fictifRangSup = (ap, av) => !!av && (ap.rev > av.rev || (ap.rev === av.rev && (ap.frac > av.frac || (ap.frac === av.frac && ap.coul > av.coul)))); // passage vers « supérieur » → nettoyage
const fictifRangMin = (L) => L.reduce((m, x) => ({ rev: Math.min(m.rev, x.rev), frac: Math.min(m.frac, x.frac), coul: Math.min(m.coul, x.coul) }), { rev: 99, frac: 99, coul: 99 });
function fictifNettoyageMotif(ap, av) { return ap.rev > av.rev ? 'changement de revendication' : ap.frac > av.frac ? 'changement de qualité (fraction)' : 'changement de couleur'; }
// capacité de la citerne : celle indiquée, sinon la plus grande citerne VIDE de la cave (elle sert alors de contenant de transport), sinon une valeur supposée
function fictifCiterneCapacite(db, f, R) {
  const C = (db.contenants || []).filter((c) => c && c.statut !== 'archive' && formeOf(db, c) === 'citerne' && remplirCapacite(db, c) > 0 && !(R && remplirContenu(R, c.id) > FICTIF_TOLERANCE_L)).sort((a, b) => remplirCapacite(db, b) - remplirCapacite(db, a));
  if (f && num(f.citerneL) > 0) { const c = C.find((x) => remplirCapacite(db, x) >= num(f.citerneL) - 0.005); return { capL: num(f.citerneL), supposee: false, id: c ? c.id : '', nom: c ? c.nom : '' }; }
  return C.length ? { capL: remplirCapacite(db, C[0]), supposee: false, id: C[0].id, nom: C[0].nom } : { capL: FICTIF_CITERNE_DEFAUT_L, supposee: true, id: '' };
}
// 0.180.0-alpha.1 : o.prel = tirages d’une variante déjà contrôlée (fictifVarianteControle), dans l’ordre proposé ; le script garde les voyages et les nettoyages
function fictifPlan(db, R, f, o) {
  if (!f) return fail('Projet d’assemblage introuvable.'); const V = num(f.volL); if (!(V > 0)) return fail('Indiquez le volume à assembler.', { champ: 'volL' });
  const dest = (db.contenants || []).find((c) => c && c.id === f.destId); if (!dest) return fail('Choisissez la cuve d’assemblage.', { champ: 'destId' });
  const lots = fictifLots(db, R); const siteD = dest.siteId || ''; const alertes = []; const cit = fictifCiterneCapacite(db, f, R); const citNom = cit.nom || 'Citerne';
  // prélèvements : les cuves du site d'assemblage d'abord, puis les plus petites (elles se vident)
  const prel = []; const impose = o && Array.isArray(o.prel) ? o.prel : null;
  (f.parts || []).forEach((p) => { const L = lots.find((x) => x.lotId === p.lotId); let reste = r2((num(p.pct) / 100) * V); const rg = fictifRang(db, R, p.lotId); const lot = (R.lots || {})[p.lotId] || {};
    const P = L ? [...L.portions].filter((x) => x.contenantId !== dest.id && (!p.contenantId || x.contenantId === p.contenantId)).sort((a, b) => ((a.siteId === siteD ? 0 : 1) - (b.siteId === siteD ? 0 : 1)) || (a.vol - b.vol)) : [];
    const sur = L && (!p.contenantId || p.contenantId === dest.id) ? L.portions.find((x) => x.contenantId === dest.id) : null; if (sur) { const pris = Math.min(sur.vol, reste); reste = r2(reste - pris); if (pris > 0) alertes.push(`Lot ${lot.code || p.lotId} : ${fmtL(pris)} sont déjà dans la cuve d’assemblage.`); }
    if (impose) return; P.forEach((x) => { if (reste <= FICTIF_TOLERANCE_L / 10) return; const pris = r2(Math.min(x.vol, reste)); if (!(pris > 0)) return; reste = r2(reste - pris); prel.push({ lotId: p.lotId, code: lot.code || p.lotId, qualif: lot.qualif || 'conv', rang: rg, portionId: x.portionId, contenantId: x.contenantId, nom: x.nom, siteId: x.siteId, volL: pris, vide: pris >= x.vol - 0.005 }); });
    if (reste > FICTIF_TOLERANCE_L) alertes.push(`Lot ${lot.code || p.lotId} : il manque ${fmtL(reste)} en cave.`); });
  if (impose) prel.push(...impose);
  // unités de mouvement : transfert direct (même site) ou voyage de citerne (autre site, rempli dans l'ordre jusqu'à sa capacité)
  const unites = prel.filter((x) => x.siteId === siteD).map((x) => ({ type: 'direct', rang: x.rang, x, o: prel.indexOf(x) }));
  uniq(prel.filter((x) => x.siteId !== siteD).map((x) => x.siteId)).forEach((sid) => { const Lx = prel.filter((x) => x.siteId === sid); if (!impose) Lx.sort((a, b) => fictifRangCmp(a.rang, b.rang) || frCompareNum(a.nom, b.nom)); let v = null;
    Lx.forEach((x) => { let reste = x.volL; while (reste > 0.005) { if (!v || v.volL >= cit.capL - 0.005) { v = { type: 'voyage', siteId: sid, charges: [], volL: 0, o: prel.indexOf(x) }; unites.push(v); } const pris = r2(Math.min(reste, cit.capL - v.volL)); v.charges.push({ ...x, volL: pris, vide: x.vide && pris >= reste - 0.005 }); v.volL = r2(v.volL + pris); reste = r2(reste - pris); } }); });
  unites.forEach((u) => { if (u.type === 'voyage') u.rang = u.charges.map((c) => c.rang).sort(fictifRangCmp)[0]; });
  if (impose) unites.sort((a, b) => a.o - b.o); else unites.sort((a, b) => fictifRangCmp(a.rang, b.rang) || ((a.type === 'direct' ? 0 : 1) - (b.type === 'direct' ? 0 : 1)));
  // étapes, avec l'état du matériel (pompe et tuyaux de chaque site, citerne)
  const etat = {}; const etapes = []; let nv = 0; const push = (e) => { etapes.push({ n: etapes.length + 1, ...e }); };
  const passe = (materiel, libelle, rg) => { const av = etat[materiel]; if (fictifRangSup(rg, av)) push({ type: 'nettoyage', materiel: libelle, motif: fictifNettoyageMotif(rg, av) }); etat[materiel] = rg; };
  unites.forEach((u) => {
    if (u.type === 'direct') { passe(`pompe:${siteD}`, `Pompe et tuyaux — ${siteName(db, siteD)}`, u.x.rang); push({ type: 'transfert', de: u.x.nom, deId: u.x.contenantId, vers: dest.nom, versId: dest.id, siteId: siteD, lotId: u.x.lotId, code: u.x.code, qualif: u.x.qualif, portionId: u.x.portionId, volL: u.x.volL, vide: u.x.vide }); return; }
    nv += 1; u.charges.forEach((c) => { passe(`pompe:${u.siteId}`, `Pompe et tuyaux — ${siteName(db, u.siteId)}`, c.rang); passe('citerne', 'Citerne', c.rang);
      push({ type: 'chargement', voyage: nv, de: c.nom, deId: c.contenantId, vers: citNom, versId: cit.id || '', siteId: u.siteId, lotId: c.lotId, code: c.code, qualif: c.qualif, portionId: c.portionId, volL: c.volL, vide: c.vide }); });
    push({ type: 'trajet', voyage: nv, de: siteName(db, u.siteId), vers: siteName(db, siteD), volL: u.volL });
    const mn = fictifRangMin(u.charges.map((c) => c.rang)); passe(`pompe:${siteD}`, `Pompe et tuyaux — ${siteName(db, siteD)}`, mn); etat.citerne = mn;
    push({ type: 'dechargement', voyage: nv, de: citNom, deId: cit.id || '', vers: dest.nom, versId: dest.id, siteId: siteD, lots: uniq(u.charges.map((c) => c.code)), qualif: minQualif(uniq(u.charges.map((c) => c.qualif))), volL: u.volL }); });
  const qualif = (f.parts || []).length ? minQualif(uniq((f.parts || []).map((p) => ((R.lots || {})[p.lotId] || {}).qualif || 'conv'))) : 'conv';
  push({ type: 'assemblage', vers: dest.nom, versId: dest.id, siteId: siteD, volL: V, qualif, lots: uniq(prel.map((x) => x.code)) });
  const place = remplirPlace(db, R, dest.id, 0); if (place.cap > 0 && V > place.place + FICTIF_TOLERANCE_L) alertes.push(`${dest.nom} : ${fmtL(place.place)} de place libre pour ${fmtL(V)} à assembler.`);
  if (nv && cit.supposee) alertes.push(`Capacité de la citerne supposée (${fmtL(cit.capL)}) : indiquez-la pour un plan exact.`);
  const revs = uniq((f.parts || []).map((p) => ((R.lots || {})[p.lotId] || {}).qualif || 'conv')); if (revs.length > 1) alertes.push(`Revendications différentes : l’assemblage sera ${qLabel(qualif)} (la moins exigeante).`);
  return okr({ etapes, alertes, voyages: nv, citerne: cit, qualif, dest: { id: dest.id, nom: dest.nom, siteId: siteD }, mouvements: etapes.filter((e) => ['transfert', 'chargement', 'dechargement'].includes(e.type)).length });
}
const FICTIF_ETAPE_LIBELLES = { transfert: 'Transfert', chargement: 'Chargement de la citerne', trajet: 'Trajet de la citerne', dechargement: 'Déchargement de la citerne', nettoyage: 'Nettoyage du matériel', assemblage: 'Assemblage' };
/* plan → opérations à réaliser (transferts, sans date, dans l'ordre) ; les étapes déjà planifiées et non réalisées sont remplacées */
function fictifPlanifier(db, id, date) {
  const f = fictifDe(db, id); if (!f) return fail('Projet d’assemblage introuvable.'); const R = getR(db); const r = fictifPlanSuivi(db, R, f).plan; if (!r.ok) return r; // 0.180.0-alpha.1 : variante retenue si elle convient encore
  const d = isoOK(date) ? date : todayISO(); db.previsions = (db.previsions || []).filter((p) => !(p && p.fictif && p.fictif.id === id && p.statut === 'prevue'));
  const ids = []; let avant = ''; let k = 0; const mv = r.etapes.filter((e) => ['transfert', 'chargement', 'dechargement'].includes(e.type)).length;
  for (const e of r.etapes) {
    if (e.type === 'nettoyage') { avant = `Nettoyage du matériel avant (${e.motif}). `; continue; } if (e.type === 'trajet' || e.type === 'assemblage') continue;
    const quoi = e.type === 'dechargement' ? (e.lots || []).join(' + ') : e.code; k += 1;
    const s = previsionSave(db, { type: 'transfert', date: d, f: { date: d, portionId: e.type === 'dechargement' ? '' : e.portionId, volL: String(r2(e.volL)), destId: e.versId || '' }, resume: `${avant}${FICTIF_ETAPE_LIBELLES[e.type]} : ${quoi}, ${fmtL(e.volL)} — ${e.de} → ${e.vers} (projet d’assemblage « ${f.nom} »)`.slice(0, 600) }, null);
    if (!s.ok) return s; const p = db.previsions.find((x) => x.id === s.id); p.sansDate = true; p.ordre = k; p.fictif = { id, n: e.n, total: mv }; ids.push(s.id); avant = ''; }
  return okr({ ids, n: ids.length, alertes: r.alertes });
}
const fictifPrevisions = (db, id) => (db.previsions || []).filter((p) => p && p.fictif && p.fictif.id === id);
