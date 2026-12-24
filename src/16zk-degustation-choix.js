/* ============ DÉGUSTATION : CHOIX D'ASSEMBLAGE, DÉCISION, TOURS, TRAVAIL PAR CUVE (0.120.0-alpha.1 — refonte, lot 2) ============
   Choix validés par l'exploitation (15/12/2026) : chacun « classe les essais et donne son avis » (classement du jury calculé) ; la personne
   qui a le droit « Décider d'un assemblage » retient un essai (motif, qui, quand) : l'essai retenu est marqué « décidé », les autres
   assemblages fictifs de la séance sont écartés, et ses mouvements peuvent être ajoutés à « À réaliser » (rien ne bouge en cave sans
   saisie) ; tours enchaînés (« Tour suivant » avec les essais gardés) ; travail par cuve (chaque cuve d'un lot dégustée à part, recette
   d'assemblage fictif par cuve, dégustations sur la fiche du contenant).
   Séance : d.choix = { rangs [{ id, degustateurId, ordre [échantillons, du préféré au moins aimé] }], decision? { echantillonId, motif, par,
   nom, le, fictifId?, ecartes [assemblages fictifs écartés par la décision], retenus? [{ echantillonId, motif, fictifId?, analyse? }] (plusieurs
   essais, dans l'ordre ; 0.180.0-alpha.1), sansCloture? { fiches, attendues } } } (séance de genre « fiche », au moins deux échantillons) ;
   d.tour = { n, de } (tour précédent), d.tourSuivantId. Assemblage fictif : f.decision = { degId, numero, echantillonId, motif, par, le },
   f.ecarteParDecision = id de la séance ; parts[].contenantId (recette par cuve). Une version antérieure garde ces champs (inconnus) et
   les ignore ; si elle réenregistre un assemblage fictif par cuve, elle le refuse quand le même lot y figure deux fois. */
const DG_MOTIF_MIN = 3;
const degChoixActif = (d) => !!(d && d.genre === 'fiche' && d.choix && typeof d.choix === 'object');
const degChoixRangs = (d) => ((degChoixActif(d) && Array.isArray(d.choix.rangs)) ? d.choix.rangs.filter((r) => r && Array.isArray(r.ordre)) : []);
const degDecision = (d) => (degChoixActif(d) && d.choix.decision && d.choix.decision.echantillonId ? d.choix.decision : null);
/* réglage du choix à l'enregistrement d'une séance (degSave) : { choix } | { garder } | { msg, champ } */
function degChoixConstruire(s, old, genre, ech, deg) {
  const demande = s.choix === undefined ? (old ? degChoixActif(old) : false) : !!s.choix;
  if (!demande) { if (old && degDecision(old)) return { msg: 'Une décision est prise sur cette séance : annulez-la d’abord.', champ: 'choix' }; return { choix: null }; }
  if (genre !== 'fiche') return { msg: 'Le choix d’assemblage se fait dans une séance de fiches de dégustation.', champ: 'choix' };
  if (ech.length < 2) return { msg: 'Un choix d’assemblage compare au moins deux essais.', champ: 'choix' };
  const ids = ech.map((e) => e.id); const dec = old ? degDecision(old) : null;
  if (dec && !degDecisionRetenus(old).every((x) => ids.includes(x.echantillonId))) return { msg: 'L’essai retenu ne peut pas être retiré : annulez d’abord la décision.', champ: 'echantillons' };
  const rangs = ((old && old.choix && old.choix.rangs) || []).filter((r) => r && deg.some((x) => x.id === r.degustateurId) && Array.isArray(r.ordre) && r.ordre.length === ids.length && r.ordre.every((x) => ids.includes(x)));
  return { choix: { ...((old && old.choix) || {}), rangs, ...(dec ? { decision: dec } : {}) } };
}
/* classement d'un dégustateur (tous les essais, une fois chacun) ; null = retiré */
function degChoixRang(db, degId, dgId, ordre) {
  const d = degDe(db, degId); if (!d || !degChoixActif(d)) return fail('Choix d’assemblage introuvable.'); if (d.statut === 'cloturee') return fail('Dégustation clôturée : rouvrez-la pour la modifier.'); if (isLocked(db, d.date)) return fail('Campagne figée à cette date.');
  if (!(d.degustateurs || []).some((x) => x.id === dgId)) return fail('Dégustateur introuvable.');
  const C = d.choix; C.rangs = (Array.isArray(C.rangs) ? C.rangs : []).filter((x) => x && x.degustateurId !== dgId);
  if (ordre) { const ids = (d.echantillons || []).map((e) => e.id); if (!Array.isArray(ordre) || ordre.length !== ids.length || new Set(ordre).size !== ids.length || !ordre.every((x) => ids.includes(x))) return fail('Classez chaque essai une fois.', { champ: 'ordre' }); C.rangs.push({ id: dgId, degustateurId: dgId, ordre: [...ordre], le: new Date().toISOString() }); }
  d.maj = new Date().toISOString(); return okr();
}
const degChoixRangDe = (d, dgId) => (degChoixRangs(d).find((r) => r.degustateurId === dgId) || null);
/* classement du jury : rang moyen (des classements), premières places, avis (à retenir, à revoir, à écarter), note moyenne ;
   ordre : rang moyen, puis avis « à retenir », puis note ; Friedman quand au moins deux dégustateurs ont classé */
function degChoixJury(db, d) {
  if (!d) return null; const E = d.echantillons || []; const ids = E.map((e) => e.id); const R = degChoixRangs(d).filter((r) => r.ordre.length === ids.length); const V = d.evaluations || [];
  const alpha = degReglage(db).alpha;
  const lignes = E.map((e) => { const rg = R.map((r) => r.ordre.indexOf(e.id) + 1).filter((x) => x > 0); const ev = V.filter((v) => v.echantillonId === e.id); const notes = ev.map((v) => v.note).filter((x) => Number.isFinite(x));
    const avis = { retenu: 0, a_revoir: 0, ecarte: 0 }; ev.forEach((v) => { if (avis[v.decision] !== undefined) avis[v.decision] += 1; });
    return { id: e.id, code: e.code, libelle: e.libelle, fictifId: e.fictifId || '', n: rg.length, rangMoyen: rg.length ? dgMoy(rg) : null, premiers: rg.filter((x) => x === 1).length, avis, nAvis: avis.retenu + avis.a_revoir + avis.ecarte, note: notes.length ? dgMoy(notes) : null, nNotes: notes.length }; });
  const cle = (x) => [x.rangMoyen == null ? 99 : x.rangMoyen, -(x.avis.retenu - x.avis.ecarte), x.note == null ? 99 : -x.note];
  const tri = [...lignes].sort((a, b) => { const A = cle(a); const B = cle(b); for (let i = 0; i < A.length; i += 1) if (Math.abs(A[i] - B[i]) > 1e-9) return A[i] - B[i]; return frCompareNum(a.libelle, b.libelle); });
  tri.forEach((x, i) => { x.rangJury = i + 1; });
  const lignesF = R.map((r) => ids.map((id) => r.ordre.indexOf(id) + 1));
  return { lignes: tri, nRangs: R.length, attendus: (d.degustateurs || []).length, friedman: lignesF.length >= 2 && ids.length >= 2 ? dgFriedman(lignesF, alpha) : null, alpha, tete: tri.length && (tri[0].n || tri[0].nAvis || tri[0].nNotes) ? tri[0].id : '' };
}
/* essais retenus par la décision, dans l'ordre (0.180.0-alpha.1 : plusieurs possibles ; le premier est aussi echantillonId, lu par les
   versions antérieures) → [{ echantillonId, motif, fictifId?, analyse? }] */
function degDecisionRetenus(d) {
  const c = degDecision(d); if (!c) return []; const L = Array.isArray(c.retenus) ? c.retenus.filter((x) => x && x.echantillonId) : [];
  return L.length && L[0].echantillonId === c.echantillonId ? L : [{ echantillonId: c.echantillonId, motif: c.motif || '', ...(c.fictifId ? { fictifId: c.fictifId } : {}), ...(c.analyse ? { analyse: c.analyse } : {}) }];
}
// fiches et classements arrivés après une décision prise sans clore la séance ; fiches encore attendues
function degDecisionDepuis(d) {
  const c = degDecision(d); if (!c) return { fiches: 0, classements: 0, attendues: 0 }; const apres = (L) => (Array.isArray(L) ? L : []).filter((x) => x && x.le && x.le > c.le).length;
  return { fiches: apres(d.evaluations), classements: apres(degChoixRangs(d)), attendues: Math.max(0, (d.echantillons || []).length * (d.degustateurs || []).length - (d.evaluations || []).length) };
}
/* décision : retenir un ou plusieurs essais (droit « Décider d'un assemblage », motif) ; les projets d'assemblage retenus sont marqués
   « décidé », les autres projets en cours de la séance sont écartés. Séance encore ouverte : seulement avec o.sansCloture (la personne a lu
   l'avertissement) ; le nombre de fiches reçues et attendues est gardé. echIds : un essai ou une liste ordonnée ; o.motifs = { essai: motif } */
function degDecider(db, degId, echIds, motif, uid, o) {
  const d = degDe(db, degId); const opt = o || {}; if (!d || !degChoixActif(d)) return fail('Choix d’assemblage introuvable.'); if (isLocked(db, d.date)) return fail('Campagne figée à cette date.');
  if (!dgDroit(db, uid, 'decider')) return fail('Votre profil ne permet pas de décider d’un assemblage.');
  const ouverte = d.statut !== 'cloturee'; if (ouverte && !opt.sansCloture) return fail('Clôturez d’abord la séance : le classement du jury est alors complet.');
  if (degDecision(d)) return fail('Une décision est déjà prise : annulez-la d’abord.');
  const ids = uniq((Array.isArray(echIds) ? echIds : [echIds]).filter(Boolean)); const E = ids.map((id) => (d.echantillons || []).find((x) => x.id === id)); if (!ids.length || E.some((e) => !e)) return fail('Choisissez l’essai retenu.', { champ: 'echantillonId' });
  const net = (x) => String(x || '').trim().slice(0, DG_MAX.texte); const m = net(motif); if (m.length < DG_MOTIF_MIN) return fail('Indiquez le motif de la décision.', { champ: 'motif' });
  const le = new Date().toISOString(); const F = []; const ecartes = [];
  for (const e of E) { const f = e.fictifId && typeof fictifDe === 'function' ? fictifDe(db, e.fictifId) : null; F.push(f);
    if (f && !fictifActif(f)) { const r = fictifStatut(db, f.id, 'actif'); if (!r.ok) return fail(`Projet d’assemblage « ${f.nom} » : ${r.msg}`, { champ: 'echantillonId' }); delete f.ecarteParDecision; } }
  // un projet repris par un essai retenu n'est jamais écarté : il en fait partie
  const garde = (id) => F.some((f) => f && (f.id === id || fictifContient(db, f.id, id)));
  (d.echantillons || []).forEach((x) => { if (ids.includes(x.id) || !x.fictifId || garde(x.fictifId)) return; const g = fictifDe(db, x.fictifId); if (!g || !fictifActif(g) || g.decision) return; g.statut = 'ecarte'; g.ecarteParDecision = d.id; g.maj = le; ecartes.push(g.id); });
  // 0.121.0-alpha.1 : analyses de l'essai rappelées et gardées avec la décision (mesuré ou non, paramètres en écart) — jamais un refus
  const R = getR(db); const retenus = E.map((e, i) => { const mi = net((opt.motifs || {})[e.id]) || m; let rap = null; try { rap = typeof degDecisionRappel === 'function' ? degDecisionRappel(db, R, d, e.id) : null; } catch (x) { rap = null; }
    return { echantillonId: e.id, motif: i ? mi : m, ...(F[i] ? { fictifId: F[i].id } : {}), ...(rap ? { analyse: { mesure: rap.cmp.mesure, alertes: rap.cmp.alertes.map((x) => x.id) } } : {}) }; });
  F.forEach((f, i) => { if (!f) return; f.decision = { degId: d.id, numero: d.numero || '', echantillonId: ids[i], motif: retenus[i].motif, par: uid || '', le, ...(ids.length > 1 ? { ordre: i + 1 } : {}) }; f.maj = le; });
  const attendues = (d.echantillons || []).length * (d.degustateurs || []).length;
  d.choix.decision = { ...retenus[0], par: uid || '', nom: uid ? utilisateurNom(db, uid) : '', le, ecartes, ...(retenus.length > 1 ? { retenus } : {}), ...(ouverte ? { sansCloture: { fiches: (d.evaluations || []).length, attendues } } : {}) };
  d.maj = le; const f0 = F[0]; return okr({ fictifId: f0 ? f0.id : '', fictifIds: F.filter(Boolean).map((f) => f.id), ecartes, planifiable: !!(f0 && num(f0.volL) > 0 && f0.destId) });
}
/* annuler une décision : l'essai retenu perd sa marque, les assemblages fictifs écartés par elle reviennent en cours (si leurs volumes
   sont encore disponibles ; sinon ils restent écartés et sont signalés) ; les opérations à réaliser déjà ajoutées restent */
function degDecisionAnnuler(db, degId, uid) {
  const d = degDe(db, degId); if (!d) return fail('Dégustation introuvable.'); const dec = degDecision(d); if (!dec) return fail('Aucune décision à annuler.');
  if (!dgDroit(db, uid, 'decider')) return fail('Votre profil ne permet pas de décider d’un assemblage.'); if (isLocked(db, d.date)) return fail('Campagne figée à cette date.');
  const nonRepris = []; const le = new Date().toISOString();
  fictifs(db).forEach((f) => { if (f.decision && f.decision.degId === d.id) { delete f.decision; f.maj = le; } }); // tous les essais retenus (0.180.0-alpha.1)
  (dec.ecartes || []).forEach((id) => { const g = fictifDe(db, id); if (!g || g.ecarteParDecision !== d.id) return; delete g.ecarteParDecision; if (g.statut !== 'ecarte') return; const r = fictifStatut(db, id, 'actif'); if (!r.ok) nonRepris.push(g.nom || g.numero); });
  delete d.choix.decision; d.maj = le; return okr({ nonRepris });
}
/* ---------- tours enchaînés ---------- */
const degTourN = (d) => ((d && d.tour && Number.isInteger(d.tour.n) && d.tour.n > 1) ? d.tour.n : 1);
const degTitreBase = (d) => String((d && d.titre) || '').replace(/\s+—\s+tour\s+\d+$/i, '').trim();
// essais proposés pour le tour suivant : la meilleure moitié du jury (au moins deux), sans ceux que la majorité écarte
function degTourProposes(db, d) {
  const J = degChoixJury(db, d); if (!J) return []; const L = J.lignes.filter((x) => !(x.nAvis && x.avis.ecarte * 2 > x.nAvis));
  const out = L.slice(0, Math.max(2, Math.ceil(J.lignes.length / 2))).map((x) => x.id); J.lignes.forEach((x) => { if (out.length < Math.min(2, J.lignes.length) && !out.includes(x.id)) out.push(x.id); }); return out;
}
function degTourSuivant(db, degId, echIds, uid, date) {
  const src = degDe(db, degId); if (!src) return fail('Dégustation introuvable.'); if (src.genre !== 'fiche') return fail('Le tour suivant se prépare depuis une séance de fiches de dégustation.');
  if (src.statut !== 'cloturee') return fail('Clôturez d’abord ce tour.'); if (src.tourSuivantId && degDe(db, src.tourSuivantId)) return fail('Le tour suivant existe déjà.');
  const ids = (Array.isArray(echIds) ? echIds : []).filter((x) => (src.echantillons || []).some((e) => e.id === x)); const min = degChoixActif(src) ? 2 : 1;
  if (ids.length < min) return fail(min === 2 ? 'Gardez au moins deux essais pour le tour suivant.' : 'Gardez au moins un échantillon pour le tour suivant.', { champ: 'echantillons' });
  const n = degTourN(src) + 1; const titre = `${degTitreBase(src) || degTitre(src)} — tour ${n}`.slice(0, 120);
  const ech = ids.map((id) => { const e = src.echantillons.find((x) => x.id === id); const c = { ...e }; delete c.id; delete c.code; return c; });
  const deg = (src.degustateurs || []).map((g) => { const r = degRoleDe(src, g.id); return { nom: g.nom, ...(g.operateurId ? { operateurId: g.operateurId } : {}), ...(r.uid ? { uid: r.uid } : {}), ...(r.invite ? { invite: true } : {}) }; });
  const anim = src.animateurId && (!securiteActive(db) || dgDroit(db, src.animateurId, 'animer')) ? src.animateurId : undefined;
  const r = degSave(db, { date: isoOK(date) ? date : todayISO(), etape: src.etape, titre, genre: 'fiche', aveugle: !!src.aveugle, fiche: src.ficheTypeId || src.fiche, ficheTypeId: src.ficheTypeId, ficheType: src.ficheType, niveauDefaut: src.niveauDefaut, bareme: src.bareme, /* 0.122.0-alpha.1 : même fiche type que le tour précédent */ choix: degChoixActif(src), questions: src.questions || null, echantillons: ech, degustateurs: deg, ...(anim !== undefined ? { animateurId: anim } : {}) }, null, uid);
  if (!r.ok) return r; const nv = degDe(db, r.id); nv.tour = { n, de: src.id }; src.tourSuivantId = nv.id; src.maj = new Date().toISOString();
  return okr({ id: nv.id, n });
}
// tours d'une même suite, du premier au dernier
function degTours(db, d) {
  if (!d) return []; let x = d; const vus = new Set([d.id]); while (x && x.tour && x.tour.de) { const p = degDe(db, x.tour.de); if (!p || vus.has(p.id)) break; vus.add(p.id); x = p; }
  const out = [x]; let y = x; while (y && y.tourSuivantId) { const s = degDe(db, y.tourSuivantId); if (!s || out.includes(s)) break; out.push(s); y = s; }
  return out.length > 1 ? out : [];
}
/* ---------- travail par cuve ---------- */
// toutes les cuves d'un lot comme échantillons (une cuve = un échantillon)
function degCuvesDuLot(db, R, lotId) {
  const lot = ((R && R.lots) || {})[lotId] || {};
  return Object.values((R && R.portions) || {}).filter((p) => p && p.lotId === lotId && p.vol > 0.5 && p.contenantId).sort((a, b) => frCompareNum(contName(db, a.contenantId), contName(db, b.contenantId)))
    .map((p) => ({ kind: 'portion', ref: p.id, portionId: p.id, lotId, contenantId: p.contenantId, libelle: `${contName(db, p.contenantId)} · ${lot.code || ''}`, detail: fmtL(p.vol), couleur: degCouleurLot(db, lot), effervescent: false }));
}
// dégustations d'un contenant (ses échantillons), les plus récentes d'abord : note moyenne, avis, rang du jury
function degDuContenant(db, contId) {
  const out = []; ((db && db.degustations) || []).forEach((d) => { if (!d) return; (d.echantillons || []).forEach((e) => { if (!e || e.contenantId !== contId) return; const V = (d.evaluations || []).filter((v) => v.echantillonId === e.id); const N = V.map((v) => v.note).filter((x) => Number.isFinite(x));
    const J = degChoixActif(d) ? degChoixJury(db, d) : null; const lj = J ? J.lignes.find((x) => x.id === e.id) : null; const ret = degDecisionRetenus(d);
    out.push({ d, e, n: V.length, note: N.length ? dgMoy(N) : null, avis: V.map((v) => v.decision).filter(Boolean), rangJury: lj && (lj.n || lj.nAvis) ? lj.rangJury : null, retenu: ret.some((x) => x.echantillonId === e.id) }); }); });
  return out.sort((a, b) => (a.d.date < b.d.date ? 1 : a.d.date > b.d.date ? -1 : 0));
}
