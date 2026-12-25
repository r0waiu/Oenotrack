/* ============ FDS EN VIGUEUR À UNE DATE (0.197.0-alpha.1) ============
   Une FDS remplacée reste archivée avec sa date d'archivage : on peut donc dire quelle version la cave avait en main un jour donné, et la
   montrer dans un audit. Pour chaque produit : la version JOINTE ce jour-là (déposée avant, pas encore archivée) ; à défaut, la version la
   plus récente dont la révision est antérieure, marquée « jointe après ». Rien n'est écrit dans la base. Interface : 65j. */
const FDS_DATE_LISTES = [['produit', 'Intrants', 'intrants'], ['produitHygiene', 'Produits d’hygiène', 'hygiene'], ['produitMaintenance', 'Produits de maintenance', 'equipements']];
const FDS_DATE_ETATS = { jointe: 'jointe à cette date', apres: 'jointe après cette date', aucune: 'aucune FDS à cette date' };
const fdsDocsTous = (db, type, id) => [...ficheDocs(db, type, id, 'fds'), ...ficheDocs(db, type, id, 'fds', true)];
const fdsDocCle = (d) => `${isoOK(d.revision) ? d.revision : ''}|${isoOK(d.date) ? d.date : ''}|${d.id}`;
function fdsVersionLe(db, cible, date) {
  const D = fdsDocsTous(db, cible.type, cible.id); const der = (L) => L.slice().sort((a, b) => fdsDocCle(b).localeCompare(fdsDocCle(a)))[0];
  const jointes = D.filter((d) => isoOK(d.date) && d.date <= date && (!isoOK(d.archive) || d.archive > date)); if (jointes.length) return { doc: der(jointes), etat: 'jointe' };
  const avant = D.filter((d) => isoOK(d.revision) && d.revision <= date); return avant.length ? { doc: der(avant), etat: 'apres' } : { doc: null, etat: 'aucune' };
}
// tableau à une date : [{ type, id, nom, fournisseur, doc, etat, actuelle (toujours la version en vigueur aujourd'hui) }] ; o = { types, inactifs }
function fdsTableauLe(db, date, o) {
  o = o || {}; const T = FDS_DATE_LISTES.filter((x) => !o.types || o.types.includes(x[0]));
  return T.flatMap(([type]) => (type === 'produitHygiene' ? hygListe(db).filter((p) => p && (o.inactifs || !p.archive)) : type === 'produitMaintenance' ? produitsMaint(db).filter((p) => p && (o.inactifs || p.actif !== false)) : (db.produits || []).filter((p) => p && (o.inactifs || p.actif !== false)))
    .filter((p) => prodFdsRequise(p) || fdsDocsTous(db, type, p.id).length).map((p) => { const v = fdsVersionLe(db, { type, id: p.id }, date); return { cle: `${type}:${p.id}`, type, id: p.id, nom: p.nom || '', fournisseur: ficheFournisseur(db, { type, id: p.id }, p) || '', doc: v.doc, etat: v.etat, actuelle: !!v.doc && !v.doc.archive }; })
    .sort((a, b) => frCompareBase(a.nom, b.nom)));
}
const FDS_DATE_ENTETES = ['Liste', 'Produit', 'Fournisseur', 'Révision de la FDS', 'Version', 'Jointe le', 'Remplacée le', 'État'];
const fdsTableauLignes = (L) => (L || []).map((x) => [(FDS_DATE_LISTES.find((y) => y[0] === x.type) || [])[1] || '', x.nom, x.fournisseur, x.doc && isoOK(x.doc.revision) ? fmtDate(x.doc.revision) : '', (x.doc && x.doc.version) || '', x.doc && isoOK(x.doc.date) ? fmtDate(x.doc.date) : '', x.doc && isoOK(x.doc.archive) ? fmtDate(x.doc.archive) : '', FDS_DATE_ETATS[x.etat]]);
// FDS archivée qui a servi pendant une période (audit) : jointe avant sa fin, archivée après son début
const fdsDansPeriode = (d, du, au) => !!d && d.cat === 'fds' && isoOK(d.archive) && isoOK(du) && d.archive >= du && (!isoOK(au) || !isoOK(d.date) || d.date <= au) && d.archive > (d.date || '');
