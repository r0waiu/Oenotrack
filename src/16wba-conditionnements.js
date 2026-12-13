/* ============ CONDITIONNEMENTS DE LA MISE EN BOUTEILLE (0.104.0-alpha.1 — audit des opérations, lot 6, seconde partie) ============
   En plus des bouteilles : bag-in-box, fûts et kegs d'origine (TIRAGE_FORMATS, genre 'bib' | 'fut'), et conditionnements de l'exploitation.
   Dans la base : db.lists.conditionnements = [{ id, label, L, genre, masque? }] — un conditionnement de l'exploitation (id « cd… ») ou
   un conditionnement d'origine masqué ({ id: 'bib3', masque: true }). Une mise garde toujours la contenance avec le format
   (formats [{ format, nb, L }]) : une version antérieure rejoue les mêmes volumes et écrit « Autre format ».
   Le registre CONDITIONNEMENTS_PERSO (rempli par conditionnementsSync, appelé par syncConfig) permet à tirageFormat de les nommer. */
const CONDITIONNEMENT_GENRES = [{ id: 'bouteille', label: 'Bouteille' }, { id: 'bib', label: 'Bag-in-box' }, { id: 'fut', label: 'Fût ou keg' }, { id: 'autre', label: 'Autre conditionnement' }];
const CONDITIONNEMENTS_PERSO = []; // conditionnements de l'exploitation de la base en cours (registre, jamais gardé)
const CONDITIONNEMENT_NOM_MAX = 40; const CONDITIONNEMENTS_MAX = 60; const CONDITIONNEMENT_L_MAX = 1500;
const conditionnementGenreNom = (g) => (CONDITIONNEMENT_GENRES.find((x) => x.id === g) || CONDITIONNEMENT_GENRES[0]).label;
const conditionnementsListe = (db) => (Array.isArray(db && db.lists && db.lists.conditionnements) ? db.lists.conditionnements.filter((x) => x && x.id) : []);
// contenance en clair : centilitres sous le litre, litres au-dessus
const conditionnementContenance = (L) => (num(L) < 1 ? `${fmt(Math.round(num(L) * 1000) / 10)} cL` : `${fmt(num(L))} L`);
const conditionnementLabel = (nom, L) => (/\(\s*\d[^)]*\)\s*$/.test(String(nom || '')) ? String(nom).trim() : `${String(nom || '').trim()} (${conditionnementContenance(L)})`);
const conditionnementPerso = (x) => !!x && !TIRAGE_FORMATS.some((f) => f.id === x.id) && num(x.L) > 0 && !!String(x.label || '').trim();
function conditionnementsSync(db) {
  const L = conditionnementsListe(db).filter(conditionnementPerso).map((x) => ({ id: String(x.id), nom: String(x.label).trim(), label: conditionnementLabel(x.label, x.L), L: num(x.L), mise: true, genre: CONDITIONNEMENT_GENRES.some((g) => g.id === x.genre) ? x.genre : 'autre', perso: true, ...(x.masque ? { masque: true } : {}) }));
  CONDITIONNEMENTS_PERSO.splice(0, CONDITIONNEMENTS_PERSO.length, ...L);
}
// tous les formats d'une mise (bouteilles, conditionnements d'origine, conditionnements de l'exploitation) avec leur état : { id, label, L, genre, perso, masque, origine }
function conditionnements(db) {
  const E = conditionnementsListe(db); const off = new Set(E.filter((x) => x.masque).map((x) => x.id));
  const orig = TIRAGE_FORMATS.map((f) => ({ id: f.id, label: f.label, L: f.L, genre: f.genre || 'bouteille', origine: true, tirage: !f.mise, masque: off.has(f.id) }));
  const perso = E.filter(conditionnementPerso).map((x) => ({ id: String(x.id), nom: String(x.label).trim(), label: conditionnementLabel(x.label, x.L), L: num(x.L), genre: CONDITIONNEMENT_GENRES.some((g) => g.id === x.genre) ? x.genre : 'autre', perso: true, masque: !!x.masque }));
  return [...orig, ...perso];
}
// formats proposés à une mise : non masqués, plus celui déjà choisi
const conditionnementsOptions = (db, garder) => conditionnements(db).filter((c) => !c.masque || c.id === garder);
const conditionnementGenre = (id) => (tirageFormat(id) || {}).genre || 'bouteille';
// nombre d'opérations et de lots finis qui citent un conditionnement
function conditionnementUsage(db, id) {
  if (!id) return 0; const a = (F) => Array.isArray(F) && F.some((x) => x && x.format === id);
  return (db.ops || []).filter((o) => o && (a(o.formats) || (o.transvasage && a(o.transvasage.formats)) || o.format === id)).length + (db.lotsFinis || []).filter((f) => f && a(f.formats)).length;
}
function conditionnementSave(db, s, id, uid) {
  const E = conditionnementsListe(db); const old = id ? E.find((x) => x.id === id && conditionnementPerso(x)) : null; if (id && !old) return fail('Conditionnement introuvable.');
  const nom = String((s && s.label) || '').trim(); if (!nom) return fail('Indiquez le nom du conditionnement.', { champ: 'label' }); if (nom.length > CONDITIONNEMENT_NOM_MAX) return fail(`Nom trop long (${CONDITIONNEMENT_NOM_MAX} caractères au plus).`, { champ: 'label' });
  const L = num(s && s.L); if (!hasNum(s && s.L) || !(L > 0) || L > CONDITIONNEMENT_L_MAX) return fail('Indiquez la contenance en litres.', { champ: 'L' });
  const genre = (s && s.genre) || 'autre'; if (!CONDITIONNEMENT_GENRES.some((g) => g.id === genre)) return fail('Genre de conditionnement inconnu.', { champ: 'genre' });
  const lab = norm(conditionnementLabel(nom, L)); if (conditionnements(db).some((c) => c.id !== id && norm(c.label) === lab)) return fail('Ce conditionnement existe déjà.', { champ: 'label' });
  if (old && Math.abs(num(old.L) - L) > 1e-9 && conditionnementUsage(db, id) > 0) return fail('Ce conditionnement a déjà servi : sa contenance ne se change plus (créez-en un autre).', { champ: 'L' });
  if (!old && E.filter(conditionnementPerso).length >= CONDITIONNEMENTS_MAX) return fail(`Au plus ${CONDITIONNEMENTS_MAX} conditionnements.`);
  db.lists = db.lists || {}; if (!Array.isArray(db.lists.conditionnements)) db.lists.conditionnements = [];
  const maintenant = new Date().toISOString();
  if (old) Object.assign(old, { label: nom, L, genre, maj: maintenant, majPar: uid || '' }); else db.lists.conditionnements.push({ id: nid(db, 'cd'), label: nom, L, genre, par: uid || '', le: maintenant });
  conditionnementsSync(db); return okr({ id: old ? old.id : db.lists.conditionnements[db.lists.conditionnements.length - 1].id });
}
// masquer ou réafficher un conditionnement (d'origine ou de l'exploitation) : il n'est plus proposé, les mises saisies le gardent
function conditionnementMasquer(db, id, masque) {
  const c = conditionnements(db).find((x) => x.id === id); if (!c) return fail('Conditionnement introuvable.'); if (id === 'bouteille' && masque) return fail('La bouteille de 75 cL reste toujours proposée.');
  db.lists = db.lists || {}; if (!Array.isArray(db.lists.conditionnements)) db.lists.conditionnements = [];
  const e = db.lists.conditionnements.find((x) => x && x.id === id);
  if (c.perso) { if (masque) e.masque = true; else delete e.masque; }
  else if (masque) { if (e) e.masque = true; else db.lists.conditionnements.push({ id, masque: true }); } else db.lists.conditionnements = db.lists.conditionnements.filter((x) => !(x && x.id === id));
  conditionnementsSync(db); return okr();
}
function conditionnementDelete(db, id) {
  const E = conditionnementsListe(db); const x = E.find((y) => y.id === id && conditionnementPerso(y)); if (!x) return fail('Seul un conditionnement ajouté par l’exploitation se supprime.');
  const n = conditionnementUsage(db, id); if (n > 0) return fail(`Ce conditionnement est utilisé par ${n} saisie(s) : masquez-le au lieu de le supprimer.`);
  db.lists.conditionnements = db.lists.conditionnements.filter((y) => !(y && y.id === id)); conditionnementsSync(db); return okr();
}
// une mise ne compte-t-elle que des bouteilles ? (libellés « cols » ou « unités »)
const conditionnementsBouteillesSeules = (formats) => (formats || []).every((f) => !f || !f.format || conditionnementGenre(f.format) === 'bouteille');
