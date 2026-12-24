/* ============ RÈGLES D'ÉCHÉANCES DE MAINTENANCE, DATE ESTIMÉE (0.182.0-alpha.1) ============
   Une règle nommée réunit les échéances du plan de maintenance (fréquence, avant vendanges, usage, compteur, moment, délais) pour plusieurs
   matériels : « Pompes : 500 h ou 1 an ». L'atelier est celui d'une ligne (MaintEcheancesEditeur) : aucun nouveau déclencheur.
   Données : db.reglesMaintenance = [{ id, nom, frequence { n, unite }, sansCalendrier?, avantVendanges, declencheurs?, delais?, note, par, le, maj }] ;
   planMaintenance[].regleId. Les échéances de la règle sont RECOPIÉES dans chaque ligne qui la suit : les calculs ne changent pas, et une
   version antérieure lit la ligne comme si elle avait été réglée à la main (elle garde regleId et la collection). */
const REGLES_MAINT_MAX = 60;
const reglesMaintenance = (db) => (Array.isArray(db && db.reglesMaintenance) ? db.reglesMaintenance : []).filter((r) => r && r.id && r.nom);
const regleMaintDe = (db, id) => reglesMaintenance(db).find((r) => r.id === id) || null;
const regleMaintLignes = (db, id) => planMaintenance(db).filter((e) => e && e.regleId === id);
// échéances d'une règle, telles qu'écrites dans une ligne
const regleMaintEcheances = (r) => ({ frequence: { ...(r.frequence || { n: 1, unite: 'an' }) }, sansCalendrier: !!r.sansCalendrier, avantVendanges: !!r.avantVendanges, declencheurs: clone(maintDecl(r)), delais: r.delais ? { ...r.delais } : null });
function regleMaintPoser(e, r) {
  const x = regleMaintEcheances(r); e.regleId = r.id; e.frequence = x.frequence; e.avantVendanges = x.avantVendanges; if (x.sansCalendrier) e.sansCalendrier = true; else delete e.sansCalendrier;
  if (x.declencheurs.length) e.declencheurs = x.declencheurs; else delete e.declencheurs; if (x.delais) e.delais = x.delais; else delete e.delais; delete e.modele; return e;
}
const regleMaintSig = (x) => JSON.stringify([num((x.frequence || {}).n), (x.frequence || {}).unite, !!x.sansCalendrier, !!x.avantVendanges, maintDecl(x), MAINT_DELAIS_BORNES.map(([k]) => (x.delais || {})[k] ?? null)]);
// ligne changée ailleurs que par sa règle (version antérieure) : signalée, ses propres échéances comptent
const regleMaintEcartee = (db, e) => { const r = e && e.regleId ? regleMaintDe(db, e.regleId) : null; return !!r && regleMaintSig(r) !== regleMaintSig(e); };
function regleMaintSave(db, s, id, uid, maintenant) {
  s = s || {}; const nom = String(s.nom || '').trim().slice(0, 80); if (!nom) return fail('Donnez un nom à la règle.', { champ: 'nom' });
  const r0 = id ? regleMaintDe(db, id) : null; if (id && !r0) return fail('Règle introuvable.');
  if (reglesMaintenance(db).some((r) => r.id !== id && norm(r.nom).trim() === norm(nom).trim())) return fail(`Une règle « ${nom} » existe déjà.`, { champ: 'nom' });
  if (!id && reglesMaintenance(db).length >= REGLES_MAINT_MAX) return fail(`Au plus ${REGLES_MAINT_MAX} règles.`);
  const n = Math.round(num(s.frequence && s.frequence.n)) || (s.sansCalendrier ? 1 : 0); if (!(n > 0)) return fail('Indiquez la fréquence (tous les combien).', { champ: 'frequence' });
  const DC = maintDeclNorm(s.declencheurs); if (DC.msg) return fail(DC.msg, { champ: DC.champ }); const DL = maintDelaisNorm(s.delais); if (DL.msg) return fail(DL.msg, { champ: DL.champ });
  if (s.sansCalendrier && !s.avantVendanges && !DC.L.length) return fail('Gardez la fréquence, ou ajoutez au moins une autre échéance.', { champ: 'declencheurs' });
  const le = maintenant || new Date().toISOString(); if (!Array.isArray(db.reglesMaintenance)) db.reglesMaintenance = [];
  let r = r0; if (!r) { r = { id: nid(db, 'rm'), par: uid || '', le }; db.reglesMaintenance.push(r); }
  Object.assign(r, { nom, frequence: { n, unite: MAINT_UNITES.some((u) => u[0] === (s.frequence || {}).unite) ? s.frequence.unite : 'an' }, avantVendanges: !!s.avantVendanges, note: String(s.note || '').trim().slice(0, 400), maj: le });
  if (s.sansCalendrier) r.sansCalendrier = true; else delete r.sansCalendrier; if (DC.L.length) r.declencheurs = DC.L; else delete r.declencheurs; if (DL.v) r.delais = DL.v; else delete r.delais;
  const L = regleMaintLignes(db, r.id); L.forEach((e) => regleMaintPoser(e, r)); return okr({ id: r.id, n: L.length });
}
// règle supprimée : les lignes gardent leurs échéances, réglées à la main ensuite
function regleMaintDelete(db, id) { const r = regleMaintDe(db, id); if (!r) return fail('Règle introuvable.'); const L = regleMaintLignes(db, id); L.forEach((e) => { delete e.regleId; }); db.reglesMaintenance = db.reglesMaintenance.filter((x) => x && x.id !== id); return okr({ n: L.length }); }
const regleMaintDepuis = (e) => ({ nom: '', note: '', ...regleMaintEcheances(e) });

/* ---------- date estimée d'une échéance d'usage ou de compteur ---------- */
const MAINT_ESTIME_JOURS = 365; const MAINT_ESTIME_MAX = 1095; // rythme de l'année écoulée ; au-delà de trois ans : pas de date
// p = état d'une échéance (maintDeclEtats) → { date, parJour } | null (seuil atteint, jamais servi, rythme inconnu)
function maintEcheanceEstimee(db, p, today) {
  const t = today || todayISO(); if (!p || !p.equipementId || !(p.seuil > 0) || p.fait >= p.seuil) return null; const debut = addDays(t, -MAINT_ESTIME_JOURS); let parJour = 0; let base = t;
  if (p.d.type === 'compteur') { const L = maintReleves(db, p.equipementId).filter((x) => x.date <= t); const b = L.find((x) => x.date >= debut); const d = L[L.length - 1]; if (!b || !d || b === d || daysBetween(b.date, d.date) < 7) return null; parJour = (d.cumul - b.cumul) / daysBetween(b.date, d.date); base = d.date; }
  else { const U = (maintUsages(db)[p.equipementId] || []).filter((x) => x.date <= t); const premiere = U.find((x) => num(x[p.d.mesure]) > 0); if (!premiere) return null; const de = premiere.date > debut ? premiere.date : debut; const j = Math.max(30, daysBetween(de, t)); parJour = maintUsageDepuis(maintUsages(db), p.equipementId, p.d.mesure, addDays(de, -1), t) / j; }
  if (!(parJour > 0)) return null; const j = Math.ceil((p.seuil - p.fait) / parJour); if (j > MAINT_ESTIME_MAX) return null; const date = addDays(base, j); return { date: date < t ? t : date, parJour };
}
