/* ============ COMMUNES ET CÉPAGES DES APPELLATIONS RETENUES (0.57.0-alpha.1) ============
   Aire géographique d'une appellation (16oh-aires-donnees.js, relevée dans les cahiers des charges en vigueur ; une dénomination suit
   l'aire de son appellation quand elle n'a pas la sienne) → communes (crus / villages) proposées ; cépages du cahier des charges
   (16og : cdcCepagesManquants). Quand les appellations de l'exploitation changent (Vignoble, questionnaire) :
   - communes de leurs aires ajoutées à la liste des crus (crus[].insee, crus[].region, crus[].aire = true ; niveau le plus bas de
     l'échelle des crus, modifiable) ; un cru existant du même nom dans le même département reçoit seulement son code INSEE ;
   - crus qui n'appartiennent à aucune aire retenue et ne servent nulle part (opérations, parcelles) masqués des listes de saisie
     (crus[].masque + masqueAire : ils reviennent quand une appellation qui les couvre est ajoutée) — jamais supprimés ; un cru d'un
     vignoble dont aucune appellation retenue n'a d'aire relevée n'est pas touché ;
   - cépages du cahier des charges ajoutés à la liste des cépages (jamais retirés).
   Saisie d'une pesée : appellation de la pesée (pesee.appellationId) ; crus de son aire et cépages de son cahier proposés d'abord,
   alerte non bloquante si le cru ou le cépage n'y est pas. Les versions antérieures gardent les champs inconnus (insee, region, aire). */
let _aireIdx = null;
function aireIndex() {
  if (_aireIdx) return _aireIdx; const noms = {}; String(typeof AIRE_COMMUNES === 'string' ? AIRE_COMMUNES : '').split('|').forEach((x) => { const i = x.indexOf(':'); if (i > 0) noms[x.slice(0, i)] = x.slice(i + 1); });
  const parId = {}; (typeof AIRE_TXT !== 'undefined' ? AIRE_TXT : []).forEach(([id, L, D, s, version, cog]) => {
    parId[id] = { id, communes: String(L || '').split(',').filter(Boolean).map((x) => { const code = x.replace('*', ''); return { insee: code, nom: noms[code] || code, dep: cadDep(code), partie: x.endsWith('*') }; }), departements: String(D || '').split(',').filter(Boolean), source: s >= 0 ? AIRE_SOURCES[s] : '', version, cog };
  });
  _aireIdx = { noms, parId }; return _aireIdx;
}
// aire d'une appellation du référentiel (dénomination : celle de son appellation parente) ; null si non relevée
function aireDe(refId) {
  const I = aireIndex(); if (I.parId[refId]) return I.parId[refId];
  const a = typeof appRefDef === 'function' ? appRefDef(refId) : null; return a && a.parentId && I.parId[a.parentId] ? { ...I.parId[a.parentId], denomination: a.nom } : null;
}
const aireDeListe = (db, appId) => { const a = ((db && db.lists && db.lists.appellations) || []).find((x) => x && x.id === appId); return a && a.ref && a.ref.id ? aireDe(a.ref.id) : null; };
const aireNomDep = (code) => (CAD_DEPARTEMENTS.find((x) => x[0] === String(code).toUpperCase()) || [code, code])[1];
// cru de la liste correspondant à une commune (code INSEE, sinon même nom dans le même département)
function cruDeCommune(db, c) {
  const k = cadNomCle(c.nom); const dep = aireNomDep(c.dep);
  return (db.crus || []).find((x) => x && cadInseeValide(x.insee) && String(x.insee).toUpperCase() === c.insee) || (db.crus || []).find((x) => x && !x.insee && (cadNomCle(x.nom) === k || String(x.alias || '').split(/[|,;]/).some((a) => a.trim() && cadNomCle(a) === k)) && (!x.dep || cadNomCle(x.dep) === cadNomCle(dep))) || null;
}
// appellation contient-elle ce cru ? true | false | null (aire inconnue, ou département entier sans liste de communes)
function aireContientCru(db, appId, cruId) {
  const A = aireDeListe(db, appId); const c = (db.crus || []).find((x) => x && x.id === cruId); if (!A || !c) return null;
  if (A.communes.some((m) => cruDeCommune(db, m) === c)) return true;
  if (A.departements.length) { const d = c.insee ? cadDep(c.insee) : cadDepDeNom(c.dep); return d && A.departements.includes(d) ? true : null; }
  return false;
}
const cruRegionDe = (c) => (c && profilRegionDef(c.region) ? c.region : c && !c.custom ? 'champagne' : ''); // crus d'origine : villages champenois
// plan des crus pour les appellations retenues : { ajouter [{ nom, dep, insee, region }], relier [{ cruId, insee, region }], masquer [ids], demasquer [ids] }
function vignobleCrusPlan(db) {
  const A = ((db.lists && db.lists.appellations) || []).filter((a) => a && !a.masque && a.ref && a.ref.id);
  const vus = new Set(); const ajouter = []; const relier = []; const dedans = new Set(); const regionsAvecAire = new Set();
  A.forEach((a) => { const ai = aireDe(a.ref.id); if (!ai || !ai.communes.length) return; const r = appRefDef(a.ref.id); const g = (r && r.region) || a.ref.region || ''; if (g) regionsAvecAire.add(g);
    ai.communes.forEach((m) => { if (vus.has(m.insee)) return; vus.add(m.insee); const c = cruDeCommune(db, m);
      if (c) { dedans.add(c.id); if (!c.insee || (g && !c.region)) relier.push({ cruId: c.id, insee: m.insee, region: g }); } else ajouter.push({ nom: m.nom, dep: aireNomDep(m.dep), insee: m.insee, region: g }); }); });
  const RR = profilRegions(db); const masquer = []; const demasquer = [];
  if (vus.size) (db.crus || []).forEach((c) => { if (!c) return; const g = cruRegionDe(c);
    if (dedans.has(c.id)) { if (c.masque && c.masqueAire) demasquer.push(c.id); return; }
    const hors = g && (!RR.includes(g) || regionsAvecAire.has(g)); if (!hors || c.masque) return;
    if (cruUsage(db, c.id) || (db.parcelles || []).some((p) => p && p.cruId === c.id)) return; masquer.push(c.id); });
  return { ajouter, relier, masquer, demasquer };
}
// application (idempotente) : ajouts, codes INSEE, masquage / démasquage ; niveau des nouveaux crus : le plus bas de l'échelle
function vignobleCrusSynchroniser(db) {
  const P = vignobleCrusPlan(db); const E = (db.lists && db.lists.echelles && db.lists.echelles.length ? db.lists.echelles : ECHELLES).slice().sort((a, b) => (a.rang || 0) - (b.rang || 0)); const bas = (E[0] || {}).id || 'autre';
  P.relier.forEach((x) => { const c = db.crus.find((y) => y.id === x.cruId); if (!c) return; if (!c.insee) c.insee = x.insee; if (x.region && !c.region) c.region = x.region; });
  // 0.58.0-alpha.2 (audit A21) : identifiant tiré du code INSEE (même commune ajoutée sur deux appareils = même cru après synchronisation)
  P.ajouter.forEach((x) => { const idI = `cru-${x.insee}`; db.crus.push({ id: db.crus.some((y) => y && y.id === idI) ? nid(db, 'cru') : idI, nom: x.nom, echelle: bas, dep: x.dep, alias: '', custom: true, insee: x.insee, ...(x.region ? { region: x.region } : {}), aire: true }); });
  P.masquer.forEach((id) => { const c = db.crus.find((y) => y.id === id); if (c) { c.masque = true; c.masqueAire = true; } });
  P.demasquer.forEach((id) => { const c = db.crus.find((y) => y.id === id); if (c) { c.masque = false; delete c.masqueAire; } });
  if (P.ajouter.length) db.crus.sort((a, b) => String((a && a.nom) || '').localeCompare(String((b && b.nom) || ''), 'fr')); // 0.58.0-alpha.2 : cru sans nom
  return okr({ ajoutes: P.ajouter.length, relies: P.relier.length, masques: P.masquer.length, demasques: P.demasquer.length });
}
// cépages du cahier des charges de chaque appellation retenue ajoutés à la liste (jamais retirés)
function vignobleCepagesSynchroniser(db) {
  let n = 0; ((db.lists && db.lists.appellations) || []).filter((a) => a && !a.masque && a.ref && a.ref.id).forEach((a) => { if (typeof cdcCepagesManquants !== 'function' || !cdcCepagesManquants(db, a.id).length) return; const r = cdcCepagesAjouter(db, a.id); if (r.ok) n += r.n; });
  return okr({ n });
}
// pesée : crus de l'aire et cépages du cahier de l'appellation (proposés d'abord) ; alertes non bloquantes
function peseeAppellationPropositions(db, appId) {
  const A = aireDeListe(db, appId); const crus = A ? uniq(A.communes.map((m) => cruDeCommune(db, m)).filter(Boolean).map((c) => c.id)) : null;
  const cdc = typeof cdcDeListe === 'function' ? cdcDeListe(db, appId) : null; const cepages = cdc ? ((db.lists && db.lists.cepages) || []).filter((c) => cdcCepageAutorise(db, cdc, c.id, {}) === true).map((c) => c.id) : null;
  return { crus, cepages, aire: !!A, cdc: !!cdc };
}
function peseeAppellationAlertes(db, f) {
  const out = []; if (!f || !f.appellationId) return out; const a = (db.lists.appellations || []).find((x) => x && x.id === f.appellationId); if (!a) return out;
  if (f.cruId && aireContientCru(db, f.appellationId, f.cruId) === false) out.push(`${cruName(db, f.cruId)} n’est pas dans l’aire géographique de « ${a.label} » (cahier des charges) : vérifiez l’appellation ou le cru.`);
  const cdc = typeof cdcDeListe === 'function' ? cdcDeListe(db, f.appellationId) : null;
  if (cdc) (Array.isArray(f.complantation) && f.complantation.length >= 2 ? f.complantation : f.cepageId ? [f.cepageId] : []).forEach((c) => { if (cdcCepageAutorise(db, cdc, c, {}) === false) out.push(`${lbl(db, 'cepages', c)} ne figure pas parmi les cépages du cahier des charges de « ${a.label} ».`); }); // 0.71.0-alpha.1 : complantation
  return out;
}

/* ---------- 0.58.0-alpha.1 : pesée — crus et parcelles proposés selon l'appellation choisie (choix validé : filtre + « hors de l'aire ») ----------
   crus : communes de l'aire géographique (cahier des charges) ; appellation sans aire relevée (Champagne, Coteaux champenois…) : crus de
   son vignoble ou sans vignoble connu (les villages champenois d'origine restent proposés) ; appellation hors référentiel : pas de filtre.
   parcelles : portant cette appellation, ou sans appellation dont le cru est retenu ; une parcelle d'une autre appellation est écartée.
   → { crus: Set | null, parcelles: Set | null, aire: bool } ; null = rien à filtrer. La valeur déjà choisie reste toujours proposée. */
function peseeFiltreAppellation(db, appId) {
  if (!appId) return { crus: null, parcelles: null, aire: false };
  const a = ((db.lists && db.lists.appellations) || []).find((x) => x && x.id === appId); if (!a) return { crus: null, parcelles: null, aire: false };
  const prop = peseeAppellationPropositions(db, appId); let crus = null;
  if (prop.crus) crus = new Set(prop.crus);
  else if (a.ref && a.ref.region) { const rg = (typeof appRefDef === 'function' && (appRefDef(a.ref.id) || {}).region) || a.ref.region; crus = new Set((db.crus || []).filter((c) => c && (!c.region || c.region === rg)).map((c) => c.id)); }
  const parcelles = new Set((db.parcelles || []).filter((p) => p && (p.appellationId ? p.appellationId === appId : !crus || crus.has(p.cruId))).map((p) => p.id));
  return { crus, parcelles, aire: !!prop.crus };
}
