/* ============ DOCUMENTS ET CERTIFICATIONS DES FOURNISSEURS (0.147.0-alpha.1) ============
   Demande de l'exploitation (18/12/2026) : relier aux fournisseurs de produits œnologiques, d'hygiène et de maintenance leurs certificats
   et attestations (sécurité des aliments, certification bio). Choix validés : documents sur la fiche du fournisseur, montrés aussi sur les
   produits couverts ; dates de validité, « bientôt » 30 jours avant, liste à traiter, pastille seulement (rien dans « Ma journée ») ;
   alerte non bloquante à la saisie d'un intrant dans un lot bio quand le certificat bio du fournisseur est expiré ou absent ; fiche de
   synthèse imprimable ; fournisseurs de l'hygiène et de la maintenance en **deux listes** à part de ceux des intrants ; un document couvre
   tous les produits du fournisseur ou seulement certains ; types relevés + types de l'exploitation ; dépôt groupé de PDF lus (script,
   IA facultative).
   Données :
   - db.fournisseursHygiene, db.fournisseursMaintenance = [{ id (fh-… / fm-…), nom, contact, notes, par, le, maj }] ; un fournisseur
     tapé sur un produit (champ texte `fournisseur`, lu par les versions antérieures) est repris dans la liste par `fdListesAssurer`
     (normalizeDb : identifiant tiré du nom, le même sur tous les appareils) et relié au produit (`fournisseurId`) ;
   - db.fournisseursDocs = [{ id, domaine (intrants | hygiene | maintenance), fournisseurId, type, organisme, numero, debut, fin,
     portee: tous | produits, produitIds, notes, ia?, par, le, maj }] ; le fichier est un document joint (db.docs, cible
     { type: 'fournisseurDoc', id }) ;
   - db.lists.fdTypes : types de documents de l'exploitation (liste personnalisable, 16h).
   Rien n'est jamais bloqué : un document expiré ou absent est signalé. */

const FD_DOMAINES = [
  ['intrants', 'Fournisseurs d’intrants', 'fournisseurs', 'produits', 'intrants'],
  ['hygiene', 'Fournisseurs des produits d’hygiène', 'fournisseursHygiene', 'produitsHygiene', 'hygiene'],
  ['maintenance', 'Fournisseurs des produits de maintenance', 'fournisseursMaintenance', 'produitsMaintenance', 'equipements'],
];
const FD_DOMAINES_IDS = FD_DOMAINES.map((x) => x[0]);
// 0.199.0-alpha.1 : 'partenaires' (16jwb) suit les mêmes documents, sans être une liste de fournisseurs de produits
const fdDomaineDef = (d) => FD_DOMAINES.find((x) => x[0] === d) || (d === 'partenaires' ? FD_PARTENAIRES : null);
const fdModule = (d) => (fdDomaineDef(d) || [])[4] || 'intrants';
const FD_PREFIXES = { hygiene: 'fh', maintenance: 'fm' };
const FD_BIENTOT_JOURS = 30;
const FD_NOM_MAX = 120;
const FD_TXT_MAX = 600;
const FD_DOCS_MAX = 5000;
const FD_FOURN_MAX = 2000;
// types relevés (documents de l'exploitation) : [id, libellé, { famille, bio?, mots }]
const FD_FAMILLES = [['bio', 'Certification bio'], ['qualite', 'Système qualité et sécurité des aliments'], ['attestation', 'Attestations'], ['contact', 'Contact alimentaire et nettoyage'], ['autre', 'Autres']];
const FD_TYPES_ORIGINE = [
  ['bio_ue', 'Certificat bio (UE 2018/848)', { famille: 'bio', certificat: true, mots: ['2018/848', 'agriculture biologique', 'organic production', 'certificat bio', 'traces', 'fr-bio'] }],
  ['bio_nop', 'Certificat bio NOP (États-Unis)', { famille: 'bio', certificat: true, mots: ['nop', 'national organic program', 'usda'] }],
  ['bio_prive', 'Label bio privé (Bioland, Demeter…)', { famille: 'bio', certificat: true, mots: ['bioland', 'demeter', 'naturland', 'bio suisse', 'biodyvin'] }],
  ['liste_bio', 'Liste des intrants utilisables en bio', { famille: 'bio', mots: ['utilisables en agriculture biologique', 'intrants utilisables', 'liste des intrants', 'input list', 'utilisable en bio', 'conforme a la reglementation bio'] }],
  ['iso22000', 'ISO 22000 / FSSC 22000', { famille: 'qualite', mots: ['iso 22000', 'fssc 22000', 'fssc'] }],
  ['iso9001', 'ISO 9001', { famille: 'qualite', mots: ['iso 9001'] }],
  ['iso14001', 'ISO 14001', { famille: 'qualite', mots: ['iso 14001'] }],
  ['alimentarite', 'Attestation d’alimentarité', { famille: 'contact', mots: ['alimentarite', 'aptitude au contact alimentaire', 'food grade'] }],
  ['contact', 'Déclaration de conformité au contact alimentaire (1935/2004, 10/2011)', { famille: 'contact', mots: ['1935/2004', '10/2011', 'declaration de conformite', 'declaration of compliance', 'contact avec les denrees'] }],
  ['nettoyage_alim', 'Produit de nettoyage apte au contact alimentaire (arrêté du 8/9/1999)', { famille: 'contact', mots: ['8 septembre 1999', '08/09/1999', 'nettoyage des materiaux', 'produits de nettoyage'] }],
  ['biocide', 'Biocide (règlement 528/2012)', { famille: 'contact', mots: ['528/2012', 'biocide', 'biocid'] }],
  ['nsf', 'Enregistrement NSF (H1, H2, S2…)', { famille: 'contact', mots: ['nsf', 'h1 registered', 'registration h1'] }],
  ['ogm', 'Attestation non-OGM', { famille: 'attestation', mots: ['ogm', 'gmo', 'genetiquement modifie', 'genetically modified'] }],
  ['ionisation', 'Attestation de non-ionisation', { famille: 'attestation', mots: ['ionis', 'irradi'] }],
  ['nano', 'Attestation nanomatériaux', { famille: 'attestation', mots: ['nanomateria', 'nanoparticul', 'nano-'] }],
  ['authenticite', 'Attestation d’authenticité', { famille: 'attestation', mots: ['authenticite', 'authenticity'] }],
  ['contaminations', 'Attestation contaminations croisées', { famille: 'attestation', mots: ['contamination croisee', 'contaminations croisees', 'cross contamination', 'cross-contamination'] }],
  ['reach', 'Attestation REACH', { famille: 'attestation', mots: ['reach', '1907/2006'] }],
  ['allergenes', 'Déclaration allergènes', { famille: 'attestation', mots: ['allergene', 'allergen'] }],
  ['autre', 'Autre document', { famille: 'autre', mots: [] }],
];
// liste personnalisable (paires [id, libellé, { masque }]) : éléments d'origine + types de l'exploitation (16h, recalculée par syncConfig)
const FD_TYPES = FD_TYPES_ORIGINE.map((x) => [x[0], x[1]]);
if (typeof hygListeDeclarer === 'function') hygListeDeclarer({ key: 'fdTypes', titre: 'Types de documents des fournisseurs', aide: 'Certificats et attestations rangés sur la fiche des fournisseurs (intrants, hygiène, maintenance).', groupe: 'fournisseurs', L: FD_TYPES });
const fdTypeDef = (t) => (FD_TYPES_ORIGINE.find((x) => x[0] === t) || [t, '', { famille: 'autre', mots: [] }])[2];
const fdTypeNom = (t) => { const x = FD_TYPES.find((y) => y[0] === t) || FD_TYPES_ORIGINE.find((y) => y[0] === t); return x ? x[1] : (t ? String(t) : 'Autre document'); };
const fdTypeFamille = (t) => fdTypeDef(t).famille || 'autre';
const fdTypeCertificatBio = (t) => !!fdTypeDef(t).certificat;
function fdTypesOptions(garder) { return FD_TYPES.filter((x) => !(x[2] && x[2].masque) || x[0] === garder).map(([v, l]) => ({ value: v, label: l })); }
const fdUsageType = (db, id) => (db.fournisseursDocs || []).filter((x) => x && x.type === id).length;

// ---------- listes de fournisseurs ----------
const fdCleNom = (s) => (typeof plier === 'function' ? plier(String(s || '')) : String(s || '').toLowerCase()).replace(/[^a-z0-9]+/g, ' ').trim();
function fdListe(db, d) { const def = fdDomaineDef(d); return def && Array.isArray(db[def[2]]) ? db[def[2]].filter((x) => x && x.id) : []; }
const fdFournisseur = (db, d, id) => fdListe(db, d).find((x) => x.id === id) || null;
function fdProduits(db, d) { const def = fdDomaineDef(d); return def && Array.isArray(db[def[3]]) ? db[def[3]].filter((x) => x && x.id) : []; }
// fournisseur d'un produit : identifiant (intrants) ; hygiène et maintenance : identifiant s'il porte encore le nom tapé, sinon le nom
function fdFournisseurDuProduit(db, d, p) {
  if (!p) return null;
  if (d === 'intrants') return p.fournisseurId ? fdFournisseur(db, d, p.fournisseurId) : null;
  const L = fdListe(db, d); const nom = fdCleNom(p.fournisseur);
  const parId = p.fournisseurId ? L.find((x) => x.id === p.fournisseurId) : null;
  if (parId && (!nom || fdCleNom(parId.nom) === nom)) return parId;
  return nom ? L.find((x) => fdCleNom(x.nom) === nom) || null : null;
}
const fdProduitsDu = (db, d, fid) => fdProduits(db, d).filter((p) => { const f = fdFournisseurDuProduit(db, d, p); return f && f.id === fid; });
const fdIdDeNom = (d, nom) => `${FD_PREFIXES[d]}-${hash36(fdCleNom(nom))}`;
// reprise des fournisseurs tapés sur les produits (hygiène, maintenance) : liste créée et produits reliés — sans date, même résultat
// sur tous les appareils (identifiant tiré du nom) ; idempotent ; objets remplacés (la base reçue n'est pas modifiée)
function fdListesAssurer(out) {
  ['hygiene', 'maintenance'].forEach((d) => {
    const def = fdDomaineDef(d); const P = out[def[3]]; if (!Array.isArray(P) || !P.some((p) => p && String(p.fournisseur || '').trim())) return;
    let L = Array.isArray(out[def[2]]) ? out[def[2]].slice() : []; let chL = false; let chP = false;
    const P2 = P.map((p) => {
      if (!p || typeof p !== 'object') return p; const nom = String(p.fournisseur || '').trim().slice(0, FD_NOM_MAX);
      if (!nom) { if (p.fournisseurId) { chP = true; const q = { ...p }; delete q.fournisseurId; return q; } return p; }
      const cle = fdCleNom(nom); if (!cle) return p;
      const parId = p.fournisseurId ? L.find((x) => x && x.id === p.fournisseurId) : null;
      if (parId && fdCleNom(parId.nom) === cle) return p;
      let f = L.find((x) => x && fdCleNom(x.nom) === cle);
      if (!f) { f = { id: fdIdDeNom(d, nom), nom }; if (!L.some((x) => x && x.id === f.id)) { L.push(f); chL = true; } else f = L.find((x) => x && x.id === f.id); }
      if (p.fournisseurId === f.id) return p; chP = true; return { ...p, fournisseurId: f.id };
    });
    if (chL) out[def[2]] = L; if (chP) out[def[3]] = P2;
  });
  return out;
}
function fdFournisseurSave(db, d, s, id, uid, maintenant) {
  const def = fdDomaineDef(d); if (!def || d === 'intrants') return fail('Liste de fournisseurs inconnue.');
  const nom = String((s && s.nom) || '').trim().replace(/\s+/g, ' ').slice(0, FD_NOM_MAX); if (!nom) return fail('Nom du fournisseur requis.', { champ: 'nom' });
  if (!Array.isArray(db[def[2]])) db[def[2]] = []; const L = db[def[2]];
  if (L.some((x) => x && x.id !== id && fdCleNom(x.nom) === fdCleNom(nom))) return fail(`Le fournisseur « ${nom} » existe déjà.`, { champ: 'nom' });
  const le = maintenant || new Date().toISOString(); const champs = { nom, contact: String((s && s.contact) || '').trim().slice(0, FD_TXT_MAX), notes: String((s && s.notes) || '').trim().slice(0, 2000) };
  if (id) {
    const x = L.find((y) => y && y.id === id); if (!x) return fail('Fournisseur introuvable.');
    const ancien = x.nom; Object.assign(x, champs, { maj: le, ...(uid ? { majPar: uid } : {}) });
    // produits reliés : le nom tapé suit (versions antérieures)
    if (typeof fdFabricantRenommer === 'function') fdFabricantRenommer(db, d, id, nom); // 0.154.0-alpha.1
    if (fdCleNom(ancien) !== fdCleNom(nom)) (db[def[3]] || []).forEach((p) => { if (p && (p.fournisseurId === id || fdCleNom(p.fournisseur) === fdCleNom(ancien))) { p.fournisseur = nom; p.fournisseurId = id; } });
    return okr({ id });
  }
  if (L.length >= FD_FOURN_MAX) return fail(`Au plus ${FD_FOURN_MAX} fournisseurs.`);
  let nid2 = fdIdDeNom(d, nom); if (L.some((x) => x && x.id === nid2)) nid2 = nid(db, FD_PREFIXES[d]);
  L.push({ id: nid2, ...champs, par: uid || '', le }); return okr({ id: nid2 });
}
function fdFournisseurDelete(db, d, id) {
  const def = fdDomaineDef(d); if (!def || d === 'intrants') return fail('Liste de fournisseurs inconnue.');
  const f = fdFournisseur(db, d, id); if (!f) return fail('Fournisseur introuvable.');
  const n = fdProduitsDu(db, d, id).length; if (n) return fail(`Fournisseur cité par ${n} produit(s) : changez d’abord leur fournisseur.`);
  if ((db.fournisseursDocs || []).some((x) => x && x.domaine === d && x.fournisseurId === id)) return fail('Des documents sont rangés sur ce fournisseur : retirez-les d’abord.');
  if (typeof fdFabricantOublier === 'function') fdFabricantOublier(db, d, id); // 0.154.0-alpha.1
  if (typeof fdMarqueRetirerPartout === 'function') fdMarqueRetirerPartout(db, d, id); // 0.155.0-alpha.2 : retirée des marques revendues
  db[def[2]] = db[def[2]].filter((x) => !x || x.id !== id); return okr();
}
// produit d'hygiène ou de maintenance enregistré : nom tapé → fournisseur de la liste (créé au besoin)
function fdProduitRelier(db, d, pid) {
  const def = fdDomaineDef(d); if (!def || d === 'intrants') return; const p = (db[def[3]] || []).find((x) => x && x.id === pid); if (!p) return;
  const nom = String(p.fournisseur || '').trim(); if (!nom) { delete p.fournisseurId; return; }
  let f = fdListe(db, d).find((x) => fdCleNom(x.nom) === fdCleNom(nom));
  if (!f) { // créé comme à l'ouverture d'une base : identifiant tiré du nom, sans date (le même sur tous les appareils)
    if (!Array.isArray(db[def[2]])) db[def[2]] = []; const id = fdIdDeNom(d, nom); f = fdFournisseur(db, d, id) || { id, nom: nom.slice(0, FD_NOM_MAX) }; if (!fdFournisseur(db, d, id)) db[def[2]].push(f);
  }
  if (f) p.fournisseurId = f.id;
}

// ---------- documents ----------
const FD_ETATS = [['valide', 'en cours de validité', 'ok'], ['bientot', 'expire bientôt', 'warn'], ['expire', 'expiré', 'bad'], ['avenir', 'pas encore valable', 'info'], ['sansDate', 'sans date de fin', '']];
const fdEtatNom = (e) => (FD_ETATS.find((x) => x[0] === e) || [e, e])[1];
const fdEtatTon = (e) => (FD_ETATS.find((x) => x[0] === e) || [e, '', ''])[2];
function fdEtat(x, date) {
  const t = date || todayISO(); if (!x) return 'sansDate';
  if (isoOK(x.debut) && x.debut > t) return 'avenir';
  if (!isoOK(x.fin)) return 'sansDate';
  if (x.fin < t) return 'expire';
  return daysBetween(t, x.fin) <= FD_BIENTOT_JOURS ? 'bientot' : 'valide';
}
const fdValideLe = (x, date) => !!x && (!isoOK(x.debut) || x.debut <= date) && (!isoOK(x.fin) || x.fin >= date);
// 0.197.0-alpha.1 : marque commune aux trois listes — ses documents, rangés dans une autre liste, valent ici aussi (16jzz)
function fdDocs(db, d, fid) { const L = db.fournisseursDocs || []; if (!fid) return L.filter((x) => x && (!d || x.domaine === d)); const F = fdFichesDocs(db, fid); return F.length < 2 ? L.filter((x) => x && (!d || x.domaine === d) && x.fournisseurId === fid) : L.filter((x) => x && F.includes(x.fournisseurId)); }
const fdDoc = (db, id) => (db.fournisseursDocs || []).find((x) => x && x.id === id) || null;
const fdCouvre = (x, pid) => !!x && (x.portee !== 'produits' || (Array.isArray(x.produitIds) && x.produitIds.includes(pid)));
const fdFichiers = (db, id) => (db.docs || []).filter((y) => y && y.cible && y.cible.type === 'fournisseurDoc' && y.cible.id === id);
// un document est remplacé quand un document plus récent du même fournisseur et du même type le prolonge
function fdRemplace(db, x) {
  return fdDocs(db, x.domaine, x.fournisseurId).some((y) => y.id !== x.id && y.type === x.type && (y.portee !== 'produits' || x.portee === 'produits')
    && ((isoOK(y.fin) && isoOK(x.fin) && y.fin > x.fin) || (!isoOK(y.fin) && isoOK(y.debut) && isoOK(x.debut) && y.debut > x.debut)));
}
function fdDocControle(db, s) {
  const d = s.domaine; if (!fdDomaineDef(d)) return fail('Liste de fournisseurs inconnue.', { champ: 'domaine' });
  if (!fdFournisseur(db, d, s.fournisseurId)) return fail(d === 'partenaires' ? 'Choisissez le partenaire.' : 'Choisissez le fournisseur.', { champ: 'fournisseurId' });
  if (!s.type || !FD_TYPES.some((x) => x[0] === s.type)) return fail('Choisissez le type de document.', { champ: 'type' });
  for (const k of ['debut', 'fin']) if (s[k] && !isoValide(s[k])) return fail('Date invalide.', { champ: k });
  if (isoOK(s.debut) && isoOK(s.fin) && s.fin < s.debut) return fail('La fin de validité est avant le début.', { champ: 'fin' });
  if (s.portee === 'produits') {
    const ids = uniq((Array.isArray(s.produitIds) ? s.produitIds : []).filter((x) => typeof x === 'string' && x));
    if (!ids.length) return fail('Choisissez au moins un produit couvert (ou « tous ses produits »).', { champ: 'produitIds' });
    const P = new Set(fdProduits(db, d).map((p) => p.id)); if (ids.some((x) => !P.has(x))) return fail('Produit couvert introuvable.', { champ: 'produitIds' });
  }
  return okr();
}
function fdDocSave(db, s, id, uid, maintenant) {
  s = s || {};
  // 0.150.0-alpha.1 : type saisi (libellé) → type de la liste, créé au besoin
  if (!s.type && s.typeTexte != null && typeof fdTypeAssurer === 'function') { const ty = fdTypeAssurer(db, s.typeTexte); if (!ty.ok) return ty; s = { ...s, type: ty.id }; }
  const c = fdDocControle(db, s); if (!c.ok) return c;
  if (!Array.isArray(db.fournisseursDocs)) db.fournisseursDocs = [];
  const t = (v, n = FD_TXT_MAX) => String(v == null ? '' : v).trim().slice(0, n);
  const champs = { domaine: s.domaine, fournisseurId: s.fournisseurId, type: s.type, organisme: t(s.organisme, 120), numero: t(s.numero, 120), debut: isoOK(s.debut) ? s.debut : '', fin: isoOK(s.fin) ? s.fin : '',
    portee: s.portee === 'produits' ? 'produits' : 'tous', produitIds: s.portee === 'produits' ? uniq(s.produitIds.filter(Boolean)) : [], notes: t(s.notes, 2000) };
  const ia = typeof iaTraceNorm === 'function' ? iaTraceNorm(s.ia) : null; const le = maintenant || new Date().toISOString();
  if (id) { const x = fdDoc(db, id); if (!x) return fail('Document introuvable.'); Object.assign(x, champs, { maj: le, ...(uid ? { majPar: uid } : {}) }); if (ia) x.ia = ia; return okr({ id }); }
  if (db.fournisseursDocs.length >= FD_DOCS_MAX) return fail(`Au plus ${FD_DOCS_MAX} documents de fournisseurs.`);
  const x = { id: nid(db, 'fd'), ...champs, ...(ia ? { ia } : {}), par: uid || '', le }; db.fournisseursDocs.push(x); return okr({ id: x.id });
}
function fdDocDelete(db, id) {
  if (!fdDoc(db, id)) return fail('Document introuvable.');
  db.fournisseursDocs = db.fournisseursDocs.filter((x) => !x || x.id !== id);
  db.docs = (db.docs || []).filter((y) => !(y && y.cible && y.cible.type === 'fournisseurDoc' && y.cible.id === id)); return okr();
}
// documents à traiter : expirés ou qui expirent bientôt, sans document plus récent qui les remplace
function fdATraiter(db, d, date) {
  const t = date || todayISO();
  return fdDocs(db, d).map((x) => ({ x, etat: fdEtat(x, t) })).filter((r) => (r.etat === 'expire' || r.etat === 'bientot') && fdFournisseur(db, r.x.domaine, r.x.fournisseurId) && !fdRemplace(db, r.x))
    .sort((a, b) => String(a.x.fin).localeCompare(String(b.x.fin)));
}
const fdBadge = (db, d, date) => fdATraiter(db, d, date).length;
// documents d'un produit (fiche du produit) : ceux de son fournisseur qui le couvrent
function fdDocsProduit(db, d, pid, date) {
  const p = fdProduits(db, d).find((x) => x.id === pid); const t = date || todayISO();
  // 0.150.0-alpha.1 : documents de son fournisseur, puis ceux de la marque qu'il revend
  const S = typeof fdSourcesProduit === 'function' ? fdSourcesProduit(db, d, p) : (fdFournisseurDuProduit(db, d, p) ? [{ fournisseur: fdFournisseurDuProduit(db, d, p), marque: '' }] : []);
  return S.flatMap((s) => fdDocs(db, d, s.fournisseur.id).filter((x) => fdCouvre(x, pid)).map((x) => ({ x, etat: fdEtat(x, t), remplace: fdRemplace(db, x), ...(s.marque ? { marque: s.marque } : {}) })));
}
// état résumé d'un fournisseur (liste) : le plus grave de ses documents en vigueur
function fdResume(db, d, fid, date) {
  const t = date || todayISO(); const L = fdDocs(db, d, fid).filter((x) => !fdRemplace(db, x)).map((x) => fdEtat(x, t));
  const pire = ['expire', 'bientot', 'avenir', 'valide', 'sansDate'].find((e) => L.includes(e)) || '';
  return { n: L.length, etat: pire, expire: L.filter((e) => e === 'expire').length, bientot: L.filter((e) => e === 'bientot').length };
}

// ---------- certificat bio du fournisseur (alerte à la saisie) ----------
// produit (intrants) → { ok, fournisseur, doc, msg } ; null quand le produit n'a pas de fournisseur connu
function fdBioEtat(db, pid, date, fournisseurId) {
  const p = (db.produits || []).find((x) => x && x.id === pid); if (!p) return null;
  const f = fdFournisseur(db, 'intrants', fournisseurId || p.fournisseurId); if (!f) return null;
  // 0.150.0-alpha.1 : le certificat de la marque revendue vaut pour ses produits achetés chez le revendeur
  const S = typeof fdSourcesProduit === 'function' ? fdSourcesProduit(db, 'intrants', p, f.id) : [{ fournisseur: f, marque: '' }];
  const t = date || todayISO(); const B = S.flatMap((s) => fdDocs(db, 'intrants', s.fournisseur.id).filter((x) => fdTypeCertificatBio(x.type) && fdCouvre(x, pid)));
  const bon = B.find((x) => fdValideLe(x, t)); if (bon) return { ok: true, fournisseur: f, doc: bon, ...(bon.fournisseurId !== f.id ? { marque: (S.find((s) => s.fournisseur.id === bon.fournisseurId) || {}).marque || '' } : {}) };
  const ancien = B.filter((x) => isoOK(x.fin) && x.fin < t).sort((a, b) => b.fin.localeCompare(a.fin))[0];
  return { ok: false, fournisseur: f, doc: ancien || null, msg: ancien ? `Certificat bio de « ${f.nom} » expiré le ${fmtDate(ancien.fin)} : demandez le certificat en cours au fournisseur.` : `Aucun certificat bio en cours de validité pour « ${f.nom} » : rangez-le sur la fiche du fournisseur.` };
}
// lignes d'intrants d'une saisie sur des lots bio → alertes (jamais un refus)
function fdAlertesBio(db, lotIds, lignes, date) {
  const L = typeof qualifList === 'function' ? qualifList(db) : []; const lots = (lotIds || []).map((id) => (db.lots || []).find((l) => l && l.id === id)).filter(Boolean);
  const bio = lots.filter((l) => { const q = L.find((x) => x && x.id === l.qualif); return q && qualifEstBio(q); }); if (!bio.length) return [];
  const out = []; const vus = new Set();
  (lignes || []).forEach((g) => {
    if (!g || !g.produitId) return; const a = g.arrivageId ? (db.arrivages || []).find((x) => x && x.id === g.arrivageId) : null;
    const cle = `${g.produitId}|${(a && a.fournisseurId) || ''}`; if (vus.has(cle)) return; vus.add(cle);
    const e = fdBioEtat(db, g.produitId, date, a && a.fournisseurId); if (e && !e.ok) out.push({ produitId: g.produitId, fournisseurId: e.fournisseur.id, msg: e.msg, lots: bio.map((l) => l.code) });
  });
  return out;
}

// ---------- fiche de synthèse : fournisseurs × documents ----------
function fdSynthese(db, d, date) {
  const t = date || todayISO(); const D = fdDocs(db, d).filter((x) => !fdRemplace(db, x));
  const types = FD_TYPES.map((x) => x[0]).filter((ty) => D.some((x) => x.type === ty));
  const lignes = fdListe(db, d).slice().sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr')).map((f) => {
    const cases = {}; types.forEach((ty) => { const L = D.filter((x) => x.fournisseurId === f.id && x.type === ty); if (!L.length) return; const x = L.slice().sort((a, b) => String(b.fin || '9999').localeCompare(String(a.fin || '9999')))[0]; cases[ty] = { etat: fdEtat(x, t), fin: x.fin, numero: x.numero, organisme: x.organisme, n: L.length, partiel: L.every((y) => y.portee === 'produits') }; });
    return { f, produits: d === 'intrants' ? (db.produits || []).filter((p) => p && p.fournisseurId === f.id).length : fdProduitsDu(db, d, f.id).length, cases };
  });
  // 0.199.0-alpha.1 : partenaires — seulement ceux qui ont un document ou qui ont livré sous une revendication bio
  const L = d === 'partenaires' ? new Set(vendeurBioReceptions(db).map((x) => x.pid).filter((x) => !drEstPropre(db, x))) : null;
  return { date: t, types, lignes: L ? lignes.filter((x) => Object.keys(x.cases).length || L.has(x.f.id)) : lignes };
}

// ---------- lecture d'un document (script) ----------
const FD_ORGANISMES = ['Ecocert', 'Bureau Veritas', 'Certipaq', 'Qualisud', 'Certisud', 'Agrocert', 'Control Union', 'Abcert', 'Kiwa', 'BCS Öko-Garantie', 'Lacon', 'Ceres', 'SGS', 'Intertek', 'TÜV', 'DNV', 'AFNOR', 'LRQA', 'NSF', 'Bioland', 'Demeter', 'Naturland', 'Bio Suisse', 'CCPB', 'ICEA', 'Valoritalia', 'Bioagricert', 'CAAE', 'Quality Partner', 'Certisys', 'Biotek', 'Ocacert'];
const FD_DATE_RE = '(\\d{4}-\\d{1,2}-\\d{1,2}|\\d{1,2}\\s*[/.-]\\s*\\d{1,2}\\s*[/.-]\\s*\\d{2,4}|\\d{1,2}(?:er)?\\s+[a-zéû]+\\s+\\d{4}|[a-z]+\\s+\\d{1,2},?\\s+\\d{4})';
function fdLireDates(f, anglais) {
  const lire = (s) => fdsDate(s, { anglais }) || '';
  let m = new RegExp(`(?:valable|valid(?:ite)?|validity|periode de validite)[^\\n]{0,60}?(?:du|from)\\s+${FD_DATE_RE}\\s+(?:au|to|until|jusqu'au)\\s+${FD_DATE_RE}`).exec(f);
  if (m) return { debut: lire(m[1]), fin: lire(m[2]) };
  const fin = new RegExp(`(?:valable jusqu'au|valide jusqu'au|jusqu'au|date d'expiration|date de fin de validite|fin de validite|expire le|expiry date|date of expiry|expiration date|valid until|valid till|valid to)\\s*:?\\s*${FD_DATE_RE}`).exec(f);
  const deb = new RegExp(`(?:date de debut de validite|debut de validite|valable a partir du|valid from|date of issue|date d'emission|delivre le|date de delivrance|issued on|issue date|etabli le)\\s*:?\\s*${FD_DATE_RE}`).exec(f);
  return { debut: deb ? lire(deb[1]) : '', fin: fin ? lire(fin[1]) : '' };
}
function fdLireNumero(texte, f) {
  const bio = /\b([A-Z]{2}-BIO-\d{2,3}(?:\.\d{3}-\d{7}\.\d{4}\.\d{3})?)\b/.exec(texte); if (bio) return bio[1];
  const m = /(?:certificat|certificate|attestation|enregistrement|registration)\s*(?:n[°o]|no\.?|number|num[eé]ro)\s*:?\s*([A-Za-z0-9][A-Za-z0-9./-]{3,40})/i.exec(texte);
  if (m && /\d/.test(m[1])) return m[1].replace(/[.,;]$/, '');
  const k = /\bn[°o]\s+(?:de\s+l['’]|du\s+|de\s+)?(?:attestation|certificat|enregistrement|declaration|déclaration)\s*:?\s*([A-Za-z0-9][A-Za-z0-9./-]{3,40})/i.exec(texte); if (k && /\d/.test(k[1])) return k[1].replace(/[.,;]$/, '');
  const n = /\b(?:n[°o]|no\.)\s*:?\s*([A-Z0-9][A-Z0-9./-]{4,40})/.exec(texte); return n && /\d/.test(n[1]) ? n[1].replace(/[.,;]$/, '') : '';
}
// texte d'un document → { type, organisme, numero, debut, fin, fournisseurId, trouves } (rien n'est enregistré)
function fdLire(db, d, texte, o) {
  o = o || {}; const brut = String(texte || ''); const f = fdCleNom(brut); const fic = fdCleNom(o.fichier || '');
  const anglais = typeof fdsEstAnglais === 'function' ? fdsEstAnglais(plier(brut).split('\n')) : false;
  let type = ''; let meilleur = 0;
  FD_TYPES_ORIGINE.forEach(([id, , def]) => { const n = (def.mots || []).reduce((a, mot) => a + (f.includes(fdCleNom(mot)) || fic.includes(fdCleNom(mot)) ? 1 : 0), 0); if (n > meilleur) { meilleur = n; type = id; } });
  if (/\b[A-Z]{2}-BIO-\d{2}/.test(brut) && !['bio_nop', 'bio_prive', 'liste_bio'].includes(type)) type = 'bio_ue';
  const org = FD_ORGANISMES.find((x) => new RegExp(`(^|\\s)${fdCleNom(x)}(\\s|$)`).test(f)) || '';
  const dates = fdLireDates(plier(brut), anglais);
  const L = fdListe(db, d).map((x) => ({ x, c: fdCleNom(x.nom) })).filter((y) => y.c.length >= 3).sort((a, b) => b.c.length - a.c.length);
  const four = L.find((y) => new RegExp(`(^|\\s)${y.c}(\\s|$)`).test(f) || new RegExp(`(^|\\s)${y.c}(\\s|$)`).test(fic));
  const r = { type: type || '', organisme: org, numero: fdLireNumero(brut, f), debut: dates.debut, fin: dates.fin, fournisseurId: four ? four.x.id : '' };
  r.trouves = ['type', 'organisme', 'numero', 'debut', 'fin', 'fournisseurId'].filter((k) => r[k]);
  return r;
}

// ---------- lecture par l'IA (facultative, niveau 1 : le document seul et les noms des fournisseurs) ----------
const IA_FD_SCHEMA = { type: 'object', properties: {
  fournisseur: { type: 'string', nullable: true, maxLength: 160 }, type: { type: 'string', nullable: true, maxLength: 40 }, organisme: { type: 'string', nullable: true, maxLength: 120 },
  numero: { type: 'string', nullable: true, maxLength: 120 }, debut: { type: 'string', nullable: true, maxLength: 40 }, fin: { type: 'string', nullable: true, maxLength: 40 },
  produits: { type: 'array', nullable: true, maxItems: 60, items: { type: 'string', maxLength: 160 } } } };
function iaPromptDocFournisseur(db, d, { texte, fichier, images }) {
  const four = fdListe(db, d).map((x) => x.nom).slice(0, 200);
  const types = FD_TYPES_ORIGINE.map(([id, l]) => `${id} = ${l}`).join('\n');
  const system = 'Tu lis un certificat ou une attestation d’un fournisseur de produits œnologiques, d’hygiène ou de maintenance. Réponds en JSON : fournisseur (nom de la société certifiée ou qui atteste, choisi dans la liste si possible), type (code de la liste des types), organisme (organisme certificateur), numero (n° du certificat), debut et fin (dates de validité, jour/mois/année), produits (noms des produits cités quand le document ne couvre que certains produits, sinon null). Une valeur absente du document vaut null : n’invente rien.';
  const txt = [`Types :\n${types}`, `Fournisseurs connus :\n${four.join('\n') || '—'}`, typeof iaDonnee === 'function' ? iaDonnee(String(texte || '').slice(0, 20000), 'document', fichier || 'document') : String(texte || '')].join('\n\n');
  return { system, texte: txt, schema: IA_FD_SCHEMA, nom: 'document_fournisseur', max: 2000, images: images || [] };
}
function iaLireDocFournisseur(db, d, v) {
  v = v || {}; const out = { trouves: [] }; const dt = (s) => { if (!s) return ''; const r = typeof iadDate === 'function' ? iadDate(s) : null; return (r && (typeof r === 'string' ? r : r.iso)) || fdsDate(s) || ''; };
  if (v.type && FD_TYPES.some((x) => x[0] === v.type)) out.type = v.type;
  if (v.organisme) out.organisme = String(v.organisme).slice(0, 120); if (v.numero) out.numero = String(v.numero).slice(0, 120);
  out.debut = dt(v.debut); out.fin = dt(v.fin);
  if (v.fournisseur) { const c = fdCleNom(v.fournisseur); const f = fdListe(db, d).find((x) => fdCleNom(x.nom) === c) || fdListe(db, d).find((x) => c.includes(fdCleNom(x.nom)) && fdCleNom(x.nom).length >= 3); if (f) out.fournisseurId = f.id; else out.fournisseurNom = String(v.fournisseur).slice(0, FD_NOM_MAX); }
  if (Array.isArray(v.produits) && v.produits.length) { const P = fdProduits(db, d); const ids = v.produits.map((n) => P.find((p) => fdCleNom(p.nom) === fdCleNom(n))).filter(Boolean).map((p) => p.id); if (ids.length) { out.portee = 'produits'; out.produitIds = uniq(ids); } }
  out.trouves = ['type', 'organisme', 'numero', 'debut', 'fin', 'fournisseurId'].filter((k) => out[k]); return out;
}
// lecture du script complétée par celle de l'IA (un champ vide du script est pris de l'IA ; le reste d'après le script)
function fdReunirLectures(s, ia) {
  const r = { ...(s || {}) }; if (!ia) return r;
  ['type', 'organisme', 'numero', 'debut', 'fin', 'fournisseurId', 'fournisseurNom'].forEach((k) => { if (!r[k] && ia[k]) r[k] = ia[k]; });
  if (ia.portee && !r.portee) { r.portee = ia.portee; r.produitIds = ia.produitIds; }
  r.trouves = ['type', 'organisme', 'numero', 'debut', 'fin', 'fournisseurId'].filter((k) => r[k]); return r;
}
