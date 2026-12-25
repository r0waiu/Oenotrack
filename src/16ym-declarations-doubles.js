/* ============ DEUX DÉCLARATIONS DE LA MÊME ANNÉE (0.199.0-alpha.1) ============
   Deux appareils hors ligne peuvent préparer chacun la déclaration de la même année (récolte, production, inventaire annuel, stock au
   31 juillet, clôture). Les deux sont montrées, avec leur appareil et leur date ; on garde l'une, l'autre est rangée : jamais effacée, elle
   se consulte et se reprend. Données : <déclaration>.appareil (nom de l'appareil qui l'a préparée) ; .rangeLe, .rangePar, .rangePour (id
   de la déclaration gardée). Une version antérieure garde ces champs et montre la première des deux. */
const DD_COLL = {
  declarationsRecolte: { cle: (d) => `r:${num(d.campagne)}`, nom: 'Déclaration de récolte' }, declarationsProduction: { cle: (d) => `p:${num(d.campagne)}`, nom: 'Déclaration de production' },
  declarationsAnnuelles: { cle: (d) => `a:${d.quoi}|${d.fin}`, nom: 'Déclaration annuelle' },
};
const ddListe = (db, coll) => (Array.isArray(db && db[coll]) ? db[coll] : []).filter((x) => x && x.id);
const ddDeposee = (d) => d.statut === 'deposee' || !!(Array.isArray(d.historique) && d.historique.length);
const ddRang = (a, b) => (ddDeposee(b) - ddDeposee(a)) || String(a.le || '').localeCompare(String(b.le || '')) || String(a.id).localeCompare(String(b.id));
// celles qui restent en concurrence : ni rangées, ni (deux choix contraires faits sur deux appareils) toutes rangées — le dernier choix vaut
function ddActives(L) {
  const A = L.filter((d) => !d.rangeLe); if (A.length || !L.length) return A.slice().sort(ddRang);
  const r = L.slice().sort((a, b) => String(b.rangeLe).localeCompare(String(a.rangeLe)))[0]; return [L.find((d) => d.id === r.rangePour) || r];
}
const ddRetenue = (L) => ddActives(L)[0] || null;
// déclarations de la même année que celle-ci → { actives, rangees }
function ddGroupe(db, coll, d) { const def = DD_COLL[coll]; if (!def || !d) return { actives: [], rangees: [] }; const k = def.cle(d); const L = ddListe(db, coll).filter((x) => def.cle(x) === k); const actives = ddActives(L); return { actives, rangees: L.filter((x) => !actives.includes(x)) }; }
function ddGarder(db, coll, id, uid, maintenant) {
  const d = ddListe(db, coll).find((x) => x.id === id); if (!d) return fail('Déclaration introuvable.'); const le = maintenant || new Date().toISOString(); const G = ddGroupe(db, coll, d); let n = 0;
  [...G.actives, ...G.rangees].forEach((x) => { if (x.id === id) { delete x.rangeLe; delete x.rangePar; delete x.rangePour; } else { if (!x.rangeLe) n += 1; x.rangeLe = le; x.rangePar = uid || ''; x.rangePour = id; } });
  return okr({ id, n });
}
// appareil noté à la création (r = résultat de la création)
function ddAppareil(db, coll, r, nom) { if (r && r.ok && nom) { const d = ddListe(db, coll).find((x) => x.id === r.id); if (d) d.appareil = String(nom).slice(0, 80); } return r; }
