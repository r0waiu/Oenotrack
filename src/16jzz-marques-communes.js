/* ============ MARQUES : FICHE COMMUNE AUX TROIS LISTES, FUSION DE DEUX FICHES (0.197.0-alpha.1) ============
   Restes de la 0.151 : une marque présente dans plusieurs listes (intrants, hygiène, maintenance) peut n'avoir qu'une fiche — ses documents,
   rangés dans une liste, valent aussi pour ses produits des autres listes ; deux fiches d'une même marque (deux orthographes) se réunissent.
   Les fournisseurs, eux, restent propres à chaque liste (décision de l'exploitation).
   Données : <liste des fournisseurs>[].commune (true : fiche de marque commune ; une seule des fiches de même nom suffit), .autresNoms (noms
   des fiches réunies : un ancien nom retrouvé — document, version antérieure — ramène à la fiche gardée). Une version antérieure garde ces
   champs : chez elle, un document ne vaut que pour sa liste. */
const FD_AUTRES_NOMS_MAX = 20;
const fdAutresNoms = (f) => (f && Array.isArray(f.autresNoms) ? f.autresNoms.filter((x) => typeof x === 'string' && x.trim()) : []);
const fdPorteNom = (f, c) => !!c && (fdCleNom(f.nom) === c || fdAutresNoms(f).some((n) => fdCleNom(n) === c));
// fiches de la même marque dans les trois listes : [{ domaine, fiche }]
function fdMarqueJumelles(db, f) {
  const c = f && f.marque ? fdCleNom(f.nom) : ''; if (!c) return [];
  return FD_DOMAINES_IDS.flatMap((d) => fdListeTous(db, d).filter((x) => x.marque && fdCleNom(x.nom) === c).map((fiche) => ({ domaine: d, fiche })));
}
const fdMarqueCommune = (db, f) => fdMarqueJumelles(db, f).some((x) => x.fiche.commune === true);
// identifiants des fiches dont les documents valent pour celle-ci (elle-même d'abord)
function fdFichesDocs(db, fid) {
  let f = null; for (const d of FD_DOMAINES_IDS) { f = fdFournisseurDe(db, d, fid); if (f) break; }
  if (!f || !f.marque || !fdMarqueCommune(db, f)) return [fid]; return [fid, ...fdMarqueJumelles(db, f).map((x) => x.fiche.id).filter((x) => x !== fid)];
}
// cochée : cette fiche devient commune ; décochée : la marque redevient propre à chaque liste
function fdMarqueCommuneSet(db, d, id, oui, uid, maintenant) {
  const f = fdFournisseurDe(db, d, id); if (!f) return fail('Fournisseur introuvable.'); if (!f.marque) return fail('Seule une marque peut être commune aux trois listes : les fournisseurs restent propres à chaque liste.');
  const le = maintenant || new Date().toISOString(); if (oui) { f.commune = true; f.maj = le; if (uid) f.majPar = uid; return okr({ n: fdMarqueJumelles(db, f).length }); }
  let n = 0; fdMarqueJumelles(db, f).forEach(({ fiche }) => { if (fiche.commune) { delete fiche.commune; fiche.maj = le; n += 1; } }); return okr({ n });
}
// ---------- fusion ----------
// fiches de marque de la même liste qu'on peut réunir à celle-ci (jamais une fiche où l'on achète)
const fdMarquesFusionnables = (db, d, id) => fdListeTous(db, d).filter((x) => x.id !== id && fdMarqueSeule(x) && !fdAchats(db, d, x.id)).sort((a, b) => frCompareNum(a.nom, b.nom));
function fdAchats(db, d, id) { return d === 'intrants' ? (db.produits || []).filter((p) => p && p.fournisseurId === id).length + (db.arrivages || []).filter((a) => a && a.fournisseurId === id).length : fdProduitsDu(db, d, id).length; }
/* fiche « autre » réunie à « garder » : ses produits, ses documents et ses revendeurs la rejoignent, son nom reste reconnu, sa fiche part.
   Rien n'est perdu : ce qui manquait sur la fiche gardée (contact, notes) est repris. */
function fdMarqueFusionner(db, d, garderId, autreId, uid, maintenant) {
  const g = fdFournisseurDe(db, d, garderId); const x = fdFournisseurDe(db, d, autreId); if (!g || !x) return fail('Fournisseur introuvable.', { champ: 'autre' }); if (g.id === x.id) return fail('Choisissez une autre fiche.', { champ: 'autre' });
  if (!g.marque) return fail('Seules deux fiches de marque se réunissent.', { champ: 'autre' });
  if (!fdMarqueSeule(x) || fdAchats(db, d, x.id)) return fail(`« ${x.nom} » est aussi un fournisseur où vous achetez : seules deux fiches de marque se réunissent.`, { champ: 'autre' });
  const le = maintenant || new Date().toISOString(); let produits = 0; let documents = 0; let revendeurs = 0; const c = fdCleNom(x.nom);
  (db[FD_PRODUITS_COLL[d]] || []).forEach((p) => { if (!p || !(p.fabricantId === x.id || (!p.fabricantId && fdCleNom(p.fabricant) === c))) return; p.fabricant = g.nom; p.fabricantId = g.id; produits += 1; });
  (db.fournisseursDocs || []).forEach((y) => { if (y && y.domaine === d && y.fournisseurId === x.id) { y.fournisseurId = g.id; y.maj = le; documents += 1; } });
  fdListeTous(db, d).forEach((r) => {
    if (!Array.isArray(r.marques) || !r.marques.length || r.id === x.id) return; const vise = (m, id) => { const b = fdMarqueFournisseur(db, d, m, r.id); return b && b.id === id; }; if (!r.marques.some((m) => vise(m, x.id))) return;
    const deja = r.id === g.id || r.marques.some((m) => vise(m, g.id)); let mis = deja; r.marques = r.marques.flatMap((m) => { if (!vise(m, x.id)) return [m]; if (mis) return []; mis = true; return [{ ...m, nom: g.nom, fournisseurId: g.id }]; }); r.maj = le; revendeurs += 1;
  });
  if (!String(g.contact || '').trim() && x.contact) g.contact = x.contact; if (x.notes) g.notes = [g.notes, x.notes].filter(Boolean).join('\n').slice(0, 2000); if (x.commune) g.commune = true;
  const vus = new Set([fdCleNom(g.nom)]); const N = [...fdAutresNoms(g), x.nom, ...fdAutresNoms(x)].filter((n) => { const k = fdCleNom(n); return k && !vus.has(k) && vus.add(k); }).slice(0, FD_AUTRES_NOMS_MAX); if (N.length) g.autresNoms = N;
  g.maj = le; if (uid) g.majPar = uid; const cle = fdListeCle(d); db[cle] = db[cle].filter((y) => !y || y.id !== x.id); return okr({ produits, documents, revendeurs });
}
