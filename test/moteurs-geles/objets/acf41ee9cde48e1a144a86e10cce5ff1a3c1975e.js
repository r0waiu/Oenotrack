/* ============ FOURNISSEURS : MARQUES REVENDUES, ARCHIVES, NOUVELLES VERSIONS PAR L'IA, TYPES SAISIS (0.150.0-alpha.1) ============
   Demandes de l'exploitation (19/12/2026, capture de la fiche d'un revendeur) : « les documents expirés doivent être archivés et de
   nouvelles versions peuvent être recherchées par IA ; les fournisseurs peuvent vendre différentes marques (CSGV est revendeur de
   produits Laffort), la recherche doit aussi intégrer les produits qu'ils revendent » ; puis « pour les types de documents, pouvoir en
   inscrire manuellement ». Choix validés : archives = documents remplacés, d'office ; IA = informations + lien de la source, le fichier
   se dépose ensuite ; marques = liste sur la fiche (proposée d'après le fabricant des produits) dont chaque marque peut être reliée à un
   fournisseur de la liste ; les marques servent à la recherche par l'IA, les documents de la marque valent pour ses produits achetés chez
   le revendeur, et la recherche de la liste trouve un revendeur par ses marques et ses produits.
   Données : fournisseur (des trois listes) .marques = [{ id, nom, fournisseurId? }] ; lists.fdTypes reçoit les types saisis. */
const FD_MARQUES_MAX = 40;
const FD_MARQUE_NOM_MAX = 80;
const FD_TYPE_NOM_MAX = 120;

// ---------- marques revendues ----------
const fdFournisseurDe = (db, d, id) => (d === 'intrants' ? (db.fournisseurs || []).find((x) => x && x.id === id) || null : fdFournisseur(db, d, id));
const fdListeTous = (db, d) => (d === 'intrants' ? (db.fournisseurs || []).filter((x) => x && x.id) : fdListe(db, d));
const fdMarques = (f) => (f && Array.isArray(f.marques) ? f.marques.filter((m) => m && m.nom) : []);
// fournisseur de la liste qui porte la marque : lien choisi, sinon même nom
function fdMarqueFournisseur(db, d, m, sauf) {
  if (!m) return null; const L = fdListeTous(db, d);
  const lie = m.fournisseurId ? L.find((x) => x.id === m.fournisseurId) : null; if (lie && lie.id !== sauf) return lie;
  const c = fdCleNom(m.nom); return c ? L.find((x) => x.id !== sauf && fdCleNom(x.nom) === c) || L.find((x) => x.id !== sauf && fdPorteNom(x, c)) || null : null; // 0.197.0-alpha.1 : ancien nom d'une fiche réunie
}
function fdMarquesNorm(db, d, fid, liste) {
  const L = Array.isArray(liste) ? liste : []; if (L.length > FD_MARQUES_MAX) return fail(`Au plus ${FD_MARQUES_MAX} marques par fournisseur.`, { champ: 'marques' });
  const f = fdFournisseurDe(db, d, fid); const out = []; const vus = new Set();
  for (let i = 0; i < L.length; i += 1) {
    const m = L[i] || {}; const nom = String(m.nom || '').trim().replace(/\s+/g, ' ');
    if (!nom) return fail('Nom de la marque requis.', { champ: `marques.${i}.nom` });
    if (nom.length > FD_MARQUE_NOM_MAX) return fail(`Nom de la marque trop long (${FD_MARQUE_NOM_MAX} caractères au plus).`, { champ: `marques.${i}.nom` });
    const c = fdCleNom(nom); if (vus.has(c)) return fail(`La marque « ${nom} » est déjà dans la liste.`, { champ: `marques.${i}.nom` }); vus.add(c);
    if (f && fdCleNom(f.nom) === c) return fail('Un fournisseur n’est pas sa propre marque revendue.', { champ: `marques.${i}.nom` });
    const lien = String(m.fournisseurId || ''); if (lien && (lien === fid || !fdListeTous(db, d).some((x) => x.id === lien))) return fail('Fournisseur de la marque introuvable.', { champ: `marques.${i}.fournisseurId` });
    out.push({ id: String(m.id || '') || `mq-${hash36(c)}`, nom, ...(lien ? { fournisseurId: lien } : {}) });
  }
  return okr({ marques: out });
}
function fdMarquesSet(db, d, fid, liste, uid, maintenant) {
  const f = fdFournisseurDe(db, d, fid); if (!f) return fail('Fournisseur introuvable.');
  const r = fdMarquesNorm(db, d, fid, liste); if (!r.ok) return r;
  const avant = new Set(fdMarques(f).map((m) => fdCleNom(m.nom)));
  if (r.marques.length) f.marques = r.marques; else delete f.marques;
  f.maj = maintenant || new Date().toISOString(); if (uid) f.majPar = uid;
  // 0.151.0-alpha.1 : une marque ajoutée sans fournisseur dans la liste reçoit d'office sa fiche commune
  let fiches = 0; r.marques.filter((m) => !avant.has(fdCleNom(m.nom)) && !fdMarqueFournisseur(db, d, m, fid)).forEach((m) => { if (fdMarqueFiche(db, d, fid, m.nom, uid, maintenant).cree) fiches += 1; });
  return okr({ n: r.marques.length, fiches });
}
// 0.151.0-alpha.1 : fiche commune d'une marque = enregistrement de la liste marqué `marque: true` (ses documents saisis une fois valent
// chez tous ses revendeurs) ; identifiant tiré du nom (le même sur tous les appareils) ; une marque déjà reliée garde son fournisseur
const fdMarqueIdDeNom = (d, nom) => `${d === 'intrants' ? 'fo' : FD_PREFIXES[d]}-${hash36(fdCleNom(nom))}`;
const fdMarqueSeule = (f) => !!(f && f.marque && !f.direct);
function fdMarqueFiche(db, d, fid, nom, uid, maintenant) {
  const f = fdFournisseurDe(db, d, fid); if (!f) return fail('Fournisseur introuvable.'); const m = fdMarques(f).find((x) => fdCleNom(x.nom) === fdCleNom(nom)); if (!m) return fail('Marque introuvable.');
  let b = fdMarqueFournisseur(db, d, m, fid); let cree = false;
  if (!b) {
    const def = fdDomaineDef(d); const cle = d === 'intrants' ? 'fournisseurs' : def && def[2]; if (!cle) return fail('Liste de fournisseurs inconnue.');
    if (!Array.isArray(db[cle])) db[cle] = []; const id = fdMarqueIdDeNom(d, m.nom);
    b = db[cle].find((x) => x && x.id === id) || null;
    if (!b) { b = { id, nom: m.nom.slice(0, FD_NOM_MAX), contact: '', marque: true, par: uid || '', le: maintenant || new Date().toISOString() }; db[cle].push(b); cree = true; }
  }
  if (m.fournisseurId !== b.id) { m.fournisseurId = b.id; f.maj = maintenant || new Date().toISOString(); }
  return okr({ id: b.id, cree });
}
// 0.153.0-alpha.1 : marques saisies avant la 0.151 (sans fiche) — à l'ouverture, chaque marque qui n'est reliée à aucune fiche (ni par
// son lien, ni par le nom d'un fournisseur de la liste) reçoit sa fiche commune et y est reliée. Sans date (même résultat sur tous les
// appareils : identifiant tiré du nom), idempotent, objets remplacés (la base reçue n'est pas modifiée).
function fdMarquesFichesAssurer(out) {
  FD_DOMAINES.forEach((def) => {
    const d = def[0]; const cle = d === 'intrants' ? 'fournisseurs' : def[2]; const L0 = out[cle];
    if (!Array.isArray(L0) || !L0.some((f) => f && Array.isArray(f.marques) && f.marques.length)) return;
    let L = L0; let ch = false;
    L0.forEach((f, i) => {
      if (!f || !Array.isArray(f.marques) || !f.marques.length) return;
      let M = null;
      f.marques.forEach((m, j) => {
        if (!m || typeof m !== 'object' || !String(m.nom || '').trim() || fdCleNom(m.nom) === fdCleNom(f.nom)) return;
        if (fdMarqueFournisseur({ ...out, [cle]: L }, d, m, f.id)) return;
        const id = fdMarqueIdDeNom(d, m.nom);
        if (!ch) { L = L0.slice(); ch = true; }
        if (!L.some((x) => x && x.id === id)) L.push({ id, nom: String(m.nom).trim().slice(0, FD_NOM_MAX), contact: '', marque: true });
        if (id === f.id) return;
        if (!M) M = f.marques.slice(); M[j] = { ...m, fournisseurId: id };
      });
      if (M) { if (!ch) { L = L0.slice(); ch = true; } const k = L.indexOf(f); L[k >= 0 ? k : i] = { ...f, marques: M }; }
    });
    if (ch) out[cle] = L;
  });
  return out;
}
const fdMarqueCreerFournisseur = (db, d, fid, nom, uid, maintenant) => fdMarqueFiche(db, d, fid, nom, uid, maintenant);
// une fiche de marque devient aussi un fournisseur (achat en direct) : proposée dans les listes de choix des produits et des arrivages
function fdMarqueDirect(db, d, id, direct, uid, maintenant) {
  const f = fdFournisseurDe(db, d, id); if (!f) return fail('Fournisseur introuvable.'); if (!f.marque) return fail('Ce fournisseur n’est pas une fiche de marque.');
  if (direct) f.direct = true; else delete f.direct; f.maj = maintenant || new Date().toISOString(); if (uid) f.majPar = uid; return okr();
}
// listes de choix des fournisseurs (produits, arrivages) : sans les fiches de marque seules, sauf la valeur actuelle
const fdChoixFournisseurs = (db, d, garder) => fdListeTous(db, d).filter((x) => !fdMarqueSeule(x) || x.id === garder);
// marques proposées : fabricants des produits achetés chez ce fournisseur, pas encore dans sa liste
function fdMarquesProposees(db, d, fid) {
  const f = fdFournisseurDe(db, d, fid); if (!f) return []; const deja = new Set([fdCleNom(f.nom), ...fdMarques(f).map((m) => fdCleNom(m.nom))]);
  const P = d === 'intrants' ? (db.produits || []).filter((p) => p && p.fournisseurId === fid) : fdProduitsDu(db, d, fid);
  const out = []; P.forEach((p) => { const n = String((p && p.fabricant) || '').trim(); const c = fdCleNom(n); if (c && !deja.has(c)) { deja.add(c); out.push(n); } });
  return out.sort((a, b) => a.localeCompare(b, 'fr'));
}
// revendeurs d'un fournisseur : ceux dont une marque le désigne
const fdRevendeurs = (db, d, fid) => fdListeTous(db, d).filter((r) => r.id !== fid && fdMarques(r).some((m) => { const b = fdMarqueFournisseur(db, d, m, r.id); return b && b.id === fid; }));
// marque d'un produit acheté chez un revendeur : fabricant du produit, sinon nom de la marque dans le nom du produit
function fdMarqueDuProduit(db, d, p, fid) {
  if (!p) return null; const r = fid ? fdFournisseurDe(db, d, fid) : (d === 'intrants' ? fdFournisseurDe(db, d, p.fournisseurId) : fdFournisseurDuProduit(db, d, p)); if (!r) return null;
  const fiche = typeof fdFabricantFiche === 'function' ? fdFabricantFiche(db, d, p) : null; // 0.154.0-alpha.1 : fabricant relié d'abord
  if (fiche) { const mf = fdMarques(r).find((x) => { const b = fdMarqueFournisseur(db, d, x, r.id); return b && b.id === fiche.id; }); if (mf) return { revendeur: r, marque: mf, fournisseur: fiche }; }
  const fab = fdCleNom(p.fabricant); const nom = ` ${fdCleNom(p.nom)} `;
  const m = fdMarques(r).find((x) => { const c = fdCleNom(x.nom); return c && (c === fab || nom.includes(` ${c} `)); }); if (!m) return null;
  return { revendeur: r, marque: m, fournisseur: fdMarqueFournisseur(db, d, m, r.id) };
}
// fournisseurs dont les documents valent pour un produit : son fournisseur (ou celui de l'arrivage), puis la marque qu'il revend
function fdSourcesProduit(db, d, p, fid) {
  const r = fid ? fdFournisseurDe(db, d, fid) : (d === 'intrants' ? fdFournisseurDe(db, d, p && p.fournisseurId) : fdFournisseurDuProduit(db, d, p)); if (!r) return [];
  const out = [{ fournisseur: r, marque: '' }]; const mq = fdMarqueDuProduit(db, d, p, r.id);
  if (mq && mq.fournisseur && mq.fournisseur.id !== r.id) out.push({ fournisseur: mq.fournisseur, marque: mq.marque.nom });
  // 0.154.0-alpha.1 : fiche du fabricant reliée, même si le revendeur ne la liste pas
  const fab = typeof fdFabricantFiche === 'function' ? fdFabricantFiche(db, d, p) : null;
  if (fab && !out.some((x) => x.fournisseur.id === fab.id)) out.push({ fournisseur: fab, marque: fab.nom });
  return out;
}
// recherche dans la liste : nom, contact, marques revendues, fournisseurs reliés, produits achetés chez lui
const fdCleRech = (s) => fdCleNom(String(s || '').replace(/œ/g, 'oe').replace(/Œ/g, 'OE').replace(/æ/g, 'ae').replace(/Æ/g, 'AE'));
function fdCherche(db, d, f, q) {
  const Q = fdCleRech(q); if (!Q) return true; const has = (s) => fdCleRech(s).includes(Q);
  if (has(f.nom) || has(f.contact)) return true;
  if (fdMarques(f).some((m) => has(m.nom) || (() => { const b = fdMarqueFournisseur(db, d, m, f.id); return b && has(b.nom); })())) return true;
  const P = d === 'intrants' ? (db.produits || []).filter((p) => p && p.fournisseurId === f.id) : fdProduitsDu(db, d, f.id);
  return P.some((p) => has(p.nom) || has(p.fabricant));
}

// ---------- archives : documents remplacés ----------
const fdArchive = (db, x) => !!x && fdRemplace(db, x);
function fdDocsFiche(db, d, fid) {
  const L = fdDocs(db, d, fid).slice().sort((a, b) => fdTypeNom(a.type).localeCompare(fdTypeNom(b.type), 'fr') || String(b.fin || '').localeCompare(String(a.fin || '')));
  return { actuels: L.filter((x) => !fdArchive(db, x)), archives: L.filter((x) => fdArchive(db, x)) };
}
// documents des marques revendues (encore en vigueur), montrés sur la fiche du revendeur
function fdDocsMarques(db, d, fid) {
  const f = fdFournisseurDe(db, d, fid); const out = [];
  fdMarques(f).forEach((m) => { const b = fdMarqueFournisseur(db, d, m, fid); if (b) fdDocs(db, d, b.id).filter((x) => !fdArchive(db, x)).forEach((x) => out.push({ x, marque: m.nom, fournisseur: b })); });
  return out;
}

// ---------- types de documents saisis ----------
function fdTypeDeTexte(t) {
  const s = String(t || '').trim(); if (!s) return ''; if (FD_TYPES.some((y) => y[0] === s)) return s;
  const c = fdCleNom(s); const x = FD_TYPES.find((y) => fdCleNom(y[1]) === c) || FD_TYPES_ORIGINE.find((y) => fdCleNom(y[1]) === c); return x ? x[0] : '';
}
// type choisi ou saisi : un libellé inconnu devient un type de l'exploitation (liste « Types de documents »)
function fdTypeAssurer(db, texte) {
  const t = String(texte || '').trim().replace(/\s+/g, ' '); if (!t) return fail('Choisissez ou saisissez le type de document.', { champ: 'type' });
  const id = fdTypeDeTexte(t); if (id) return okr({ id, cree: false });
  if (t.length > FD_TYPE_NOM_MAX) return fail(`Type de document trop long (${FD_TYPE_NOM_MAX} caractères au plus).`, { champ: 'type' });
  const r = hygListeAjouter(db, 'fdTypes', t); if (!r.ok) return fail(r.msg, { champ: 'type' }); return okr({ id: r.id, cree: true });
}

// ---------- nouvelles versions cherchées par l'IA (recherche sur Internet) ----------
// documents à renouveler du fournisseur (expirés ou bientôt, non remplacés) ; avec un document précis : lui seul
function fdARenouveler(db, d, fid, date, docId) {
  const t = date || todayISO(); return fdDocs(db, d, fid).filter((x) => (!docId || x.id === docId) && !fdRemplace(db, x) && (docId || ['expire', 'bientot'].includes(fdEtat(x, t))));
}
const IA_FD_VERSIONS_SCHEMA = { type: 'object', properties: {
  documents: { type: 'array', maxItems: 12, items: { type: 'object', properties: {
    ref: { type: 'string', maxLength: 10, nullable: true }, titulaire: { type: 'string', maxLength: 120 }, type: { type: 'string', maxLength: 40, nullable: true },
    organisme: { type: 'string', maxLength: 120, nullable: true }, numero: { type: 'string', maxLength: 120, nullable: true },
    debut: { type: 'string', maxLength: 20, nullable: true }, fin: { type: 'string', maxLength: 20, nullable: true },
    url: { type: 'string', maxLength: 600, nullable: true }, source: { type: 'string', maxLength: 200, nullable: true }, remarque: { type: 'string', maxLength: 300, nullable: true } }, required: ['titulaire'] } },
  remarques: { type: 'array', maxItems: 6, items: { type: 'string', maxLength: 300 } } }, required: ['documents'] };
function iaPromptFdVersions(db, d, fid, o) {
  o = o || {}; const f = fdFournisseurDe(db, d, fid); const t = o.date || todayISO(); const D = fdARenouveler(db, d, fid, t, o.docId);
  const M = fdMarques(f); const codes = {}; D.forEach((x, i) => { codes[`D${i + 1}`] = x.id; });
  const system = 'Tu cherches sur Internet, dans des sources officielles, la version en cours de documents de fournisseurs de produits œnologiques, d’hygiène ou de maintenance (certificats bio, ISO, attestations). Sources à privilégier : annuaire de l’Agence Bio, certificats bio de l’UE (TRACES), sites des organismes certificateurs (Ecocert, Bureau Veritas, Certipaq…), site du fournisseur ou du fabricant. Tu ne rapportes que ce que tu as lu sur une page consultée, avec son adresse exacte ; jamais un numéro ni une date devinés. Réponds en JSON.';
  const texte = [
    `Fournisseur : ${iaDonnee(f ? f.nom : '', 'note')}`,
    M.length ? `Marques qu'il revend (chercher aussi leurs certificats et leurs listes de produits agréés) : ${iaDonnee(M.map((m) => m.nom).join(' ; '), 'note')}` : 'Marques revendues : aucune indiquée.',
    ...(o.docId && D.length ? ['Cherche seulement la version en cours du document D1 (même titulaire, même type) : ne rapporte rien d’autre.'] : []), // 0.182.0-alpha.1
    D.length ? `Documents à renouveler (code, type, organisme, numéro, validité) :\n${D.map((x, i) => `D${i + 1} | ${fdTypeNom(x.type)} | ${x.organisme || '—'} | ${x.numero || '—'} | ${x.debut || '?'} → ${x.fin || '?'}`).join('\n')}` : 'Aucun document à renouveler : cherche les certificats en cours du fournisseur et de ses marques.',
    `Types connus (code = libellé) : ${FD_TYPES.filter((x) => !(x[2] && x[2].masque)).map((x) => `${x[0]} = ${x[1]}`).join(' ; ')}`,
    `Pour chaque document trouvé : ref = code D… du document qu'il remplace (sinon null) ; titulaire = nom du fournisseur ou de la marque ; type = code de la liste (sinon null) ; organisme ; numero ; debut et fin au format AAAA-MM-JJ ; url = adresse exacte de la page ou du PDF ; source = nom du site ; remarque courte. Aujourd'hui : ${t}.`,
  ].join('\n\n');
  return { system, texte, web: true, max: 3000, schema: IA_FD_VERSIONS_SCHEMA, nom: 'fournisseur_nouvelles_versions', codes };
}
function iaLireFdVersions(db, d, fid, v, codes) {
  const f = fdFournisseurDe(db, d, fid); const L = (v && Array.isArray(v.documents) ? v.documents : []); const out = []; const ecartes = [];
  L.forEach((g) => {
    if (!g || typeof g !== 'object') return; const ancien = g.ref && codes && codes[g.ref] ? fdDoc(db, codes[g.ref]) : null;
    const tit = fdCleNom(g.titulaire); let fo = f; let marque = '';
    if (f && tit && tit !== fdCleNom(f.nom)) { const m = fdMarques(f).find((x) => fdCleNom(x.nom) === tit || tit.includes(fdCleNom(x.nom))); if (m) { marque = m.nom; fo = fdMarqueFournisseur(db, d, m, fid); } }
    const type = g.type && FD_TYPES.some((x) => x[0] === g.type) ? g.type : ancien ? ancien.type : '';
    const date = (x) => { const r = typeof iadDate === 'function' ? iadDate(x) : null; const v = r && typeof r === 'object' ? r.iso : r || String(x || ''); return v && isoValide(v) ? v : ''; };
    const url = typeof lienNorm === 'function' ? lienNorm(g.url) : ''; const debut = date(g.debut); const fin = date(g.fin);
    if (!url && !g.numero && !fin) { ecartes.push(String(g.titulaire || '')); return; }
    const deja = fo ? fdDocs(db, d, fo.id).some((x) => (!type || x.type === type) && (g.numero ? fdCleNom(x.numero) === fdCleNom(g.numero) : true) && (fin ? x.fin === fin : false)) : false;
    out.push({ ancienId: ancien ? ancien.id : '', fournisseurId: fo ? fo.id : '', titulaire: String(g.titulaire || '').slice(0, 120), marque, type, organisme: String(g.organisme || '').slice(0, 120), numero: String(g.numero || '').slice(0, 120),
      debut, fin, url, source: String(g.source || '').slice(0, 200), remarque: String(g.remarque || '').slice(0, 300), deja, plusRecent: !!(ancien && fin && (!isoOK(ancien.fin) || fin > ancien.fin)) });
  });
  return { propositions: out, ecartes, remarques: (v && Array.isArray(v.remarques) ? v.remarques : []).map(String).slice(0, 6) };
}

// 0.182.0-alpha.1 : même marque (ou même fournisseur) dans une autre liste : ses documents en cours, seulement montrés — les listes restent séparées
function fdMemesFiches(db, d, fid) {
  const f = fdFournisseurDe(db, d, fid); const c = f && fdCleNom(f.nom); if (!c) return [];
  return FD_DOMAINES.filter((x) => x[0] !== d).map((x) => { const g = fdListeTous(db, x[0]).find((y) => fdCleNom(y.nom) === c); return g ? { domaine: x[0], label: x[1], fiche: g, docs: fdDocsFiche(db, x[0], g.id).actuels } : null; }).filter(Boolean);
}
// ---------- 0.154.0-alpha.1 : fabricant d'un produit relié à la fiche de sa marque ; marques rangées sous leur revendeur ----------
// produits de chaque liste ; le champ texte « fabricant » reste écrit (lu par les versions antérieures), `fabricantId` désigne la fiche
const FD_PRODUITS_COLL = { intrants: 'produits', hygiene: 'produitsHygiene', maintenance: 'produitsMaintenance' };
const fdListeCle = (d) => (d === 'intrants' ? 'fournisseurs' : (fdDomaineDef(d) || [])[2]);
// fiche du fabricant d'un produit : celle de son lien tant qu'elle porte encore le nom tapé, sinon celle du même nom (sans casse ni accents)
function fdFabricantFiche(db, d, p) {
  if (!p) return null; const nom = String(p.fabricant || '').trim(); if (!nom) return null; const c = fdCleNom(nom); if (!c) return null; const L = fdListeTous(db, d);
  const lie = p.fabricantId ? L.find((x) => x.id === p.fabricantId) : null; if (lie && fdPorteNom(lie, c)) return lie;
  return L.find((x) => fdCleNom(x.nom) === c) || L.find((x) => fdPorteNom(x, c)) || null;
}
// enregistrement d'un produit : fabricant relié à sa fiche (créée comme fiche de marque si aucune ne porte ce nom) ; la marque est ajoutée
// d'office aux marques revendues par le fournisseur du produit
function fdFabricantRelier(db, d, pid, uid, maintenant) {
  const cle = FD_PRODUITS_COLL[d]; const p = (db[cle] || []).find((x) => x && x.id === pid); if (!p) return null;
  const nom = String(p.fabricant || '').trim().replace(/\s+/g, ' ').slice(0, FD_NOM_MAX); if (!nom) { delete p.fabricantId; return null; }
  let f = fdFabricantFiche(db, d, p);
  if (!f) {
    const lc = fdListeCle(d); if (!lc) return null; if (!Array.isArray(db[lc])) db[lc] = [];
    const id = fdMarqueIdDeNom(d, nom); f = db[lc].find((x) => x && x.id === id) || null;
    if (!f) { f = { id, nom, contact: '', marque: true, par: uid || '', le: maintenant || new Date().toISOString() }; db[lc].push(f); }
  }
  p.fabricant = f.nom; p.fabricantId = f.id;
  const r = d === 'intrants' ? fdFournisseurDe(db, d, p.fournisseurId) : fdFournisseurDuProduit(db, d, p);
  if (r && r.id !== f.id && !fdMarques(r).some((m) => { const b = fdMarqueFournisseur(db, d, m, r.id); return b && b.id === f.id; })) {
    fdMarquesSet(db, d, r.id, [...fdMarques(r), { nom: f.nom, fournisseurId: f.id }], uid, maintenant); // refus (nom déjà pris par une autre marque) : liste inchangée
  }
  return f;
}
// ouverture d'une base : produits reliés à la fiche du même nom quand elle existe (aucune fiche créée) ; lien d'une fiche disparue ou
// renommée ailleurs retiré. Sans date, idempotent, objets remplacés.
function fdFabricantsAssurer(out) {
  Object.keys(FD_PRODUITS_COLL).forEach((d) => {
    const cle = FD_PRODUITS_COLL[d]; const P = out[cle]; if (!Array.isArray(P) || !P.some((p) => p && (String(p.fabricant || '').trim() || p.fabricantId))) return;
    let ch = false;
    const P2 = P.map((p) => {
      if (!p || typeof p !== 'object') return p;
      const f = fdFabricantFiche(out, d, p); const id = f ? f.id : '';
      if ((p.fabricantId || '') === id) return p;
      ch = true; const q = { ...p }; if (id) q.fabricantId = id; else delete q.fabricantId; return q;
    });
    if (ch) out[cle] = P2;
  });
  return out;
}
// fiche renommée : le fabricant des produits suit ; fiche retirée : lien retiré (le texte reste)
function fdFabricantRenommer(db, d, fid, nom) { (db[FD_PRODUITS_COLL[d]] || []).forEach((p) => { if (p && p.fabricantId === fid) p.fabricant = nom; }); }
function fdFabricantOublier(db, d, fid) { (db[FD_PRODUITS_COLL[d]] || []).forEach((p) => { if (p && p.fabricantId === fid) delete p.fabricantId; }); }
const fdProduitsDuFabricant = (db, d, fid) => (db[FD_PRODUITS_COLL[d]] || []).filter((p) => p && fdFabricantFiche(db, d, p) && fdFabricantFiche(db, d, p).id === fid);
// noms proposés pour le fabricant : fiches de marque et fournisseurs de la liste
const fdFabricantsOptions = (db, d) => fdListeTous(db, d).map((x) => ({ value: x.nom, label: x.nom, sub: x.marque ? 'marque' : 'fournisseur' })).sort((a, b) => String(a.value).localeCompare(String(b.value), 'fr'));
// liste des fournisseurs : les fiches de marque (non achetées en direct) ne sont pas des lignes ; elles sont rangées sous chaque revendeur
// (ligne d'identifiant « revendeur>marque ») ; une fiche de marque sans revendeur reste une ligne ; replies = revendeurs repliés
function fdListeArbre(db, d, { q, replies } = {}) {
  const L = fdListeTous(db, d).slice().sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr'));
  const sousRevendeur = new Set(); const enfants = {};
  L.forEach((r) => { if (fdMarqueSeule(r)) return; fdMarques(r).forEach((m) => { const b = fdMarqueFournisseur(db, d, m, r.id); if (!b || b.id === r.id) return; if (fdMarqueSeule(b)) sousRevendeur.add(b.id); (enfants[r.id] = enfants[r.id] || []).push({ ...b, id: `${r.id}>${b.id}`, fiche: b.id, revendeur: r.id, nomMarque: m.nom }); }); });
  const R = new Set(replies || []); const out = [];
  L.filter((x) => !(fdMarqueSeule(x) && sousRevendeur.has(x.id))).forEach((x) => {
    const E = (enfants[x.id] || []).sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr'));
    if (q && !fdCherche(db, d, x, q) && !E.some((e) => fdCherche(db, d, fdFournisseurDe(db, d, e.fiche), q))) return;
    out.push({ ...x, fiche: x.id, nbMarques: E.length });
    if (!R.has(x.id)) E.forEach((e) => out.push(e));
  });
  return out;
}

// ---------- 0.155.0-alpha.1 : produits d'une fiche (achetés chez elle ou de sa marque) ; fournisseur qui est aussi sa propre marque ----------
// produits d'une fiche : achetés chez elle (fournisseur) ou dont elle est la marque (fabricant relié, ou marque revendue par le fournisseur
// du produit et reconnue d'après le produit) ; chaque ligne dit chez qui le produit est acheté
function fdProduitsFiche(db, d, id) {
  const out = []; const f = fdFournisseurDe(db, d, id); const sienne = !!(f && f.marque); // fournisseur qui est aussi sa marque : ses produits sans autre fabricant sont de sa marque
  (db[FD_PRODUITS_COLL[d]] || []).forEach((p) => {
    if (!p || typeof p !== 'object') return;
    const r = d === 'intrants' ? fdFournisseurDe(db, d, p.fournisseurId) : fdFournisseurDuProduit(db, d, p);
    const chez = !!(r && r.id === id); const fab = fdFabricantFiche(db, d, p); let marque = !!(fab && fab.id === id);
    if (!marque && r && r.id !== id) { const mq = fdMarqueDuProduit(db, d, p, r.id); marque = !!(mq && mq.fournisseur && mq.fournisseur.id === id); }
    if (!marque && chez && sienne && !String(p.fabricant || '').trim()) marque = true; // fabricant tapé d'un autre nom (sans fiche) : pas sa marque
    if (!(chez || marque)) return;
    // 0.155.0-alpha.2 : marque (fabricant) de chaque produit — fiche reliée, sinon marque revendue reconnue, sinon nom tapé, sinon la fiche elle-même
    let fabNom = ''; let fabId = '';
    if (marque) { fabNom = f ? f.nom : ''; fabId = id; } else if (fab) { fabNom = fab.nom; fabId = fab.id; } else {
      const mq = r ? fdMarqueDuProduit(db, d, p, r.id) : null;
      if (mq && mq.fournisseur && mq.fournisseur.id !== r.id) { fabNom = mq.fournisseur.nom; fabId = mq.fournisseur.id; } else if (mq && mq.marque) fabNom = mq.marque.nom; else fabNom = String(p.fabricant || '').trim();
    }
    out.push({ id: p.id, nom: p.nom, revendeur: r ? r.id : '', revendeurNom: r ? r.nom : '', chez, marque, fabricantNom: fabNom, fabricantId: fabId });
  });
  return out.sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr'));
}
// un fournisseur est aussi sa propre marque (ses propres produits) : fiche de marque achetée en direct — proposée comme fabricant, rangée
// aussi sous ses revendeurs, ses documents valent pour ses produits achetés ailleurs ; décoché : fournisseur ordinaire (liens gardés)
function fdAussiMarque(db, d, id, oui, uid, maintenant) {
  const f = fdFournisseurDe(db, d, id); if (!f) return fail('Fournisseur introuvable.');
  if (!oui && fdMarqueSeule(f)) return fail('Cette fiche est une marque : cochez « Acheter aussi en direct chez cette marque » pour la proposer comme fournisseur.');
  if (oui) { f.marque = true; f.direct = true; } else { delete f.marque; delete f.direct; }
  f.maj = maintenant || new Date().toISOString(); if (uid) f.majPar = uid; return okr();
}

// ---------- 0.155.0-alpha.2 : fiche supprimée → retirée des marques revendues qui la désignent ----------
// sans cela, la reprise de l'ouverture (fdMarquesFichesAssurer) recréait la fiche d'une marque encore listée chez un revendeur
function fdMarqueRetirerPartout(db, d, id, maintenant) {
  const cle = fdListeCle(d); let n = 0;
  (db[cle] || []).forEach((r) => {
    if (!r || r.id === id || !Array.isArray(r.marques) || !r.marques.length) return;
    const M = r.marques.filter((m) => { const b = fdMarqueFournisseur(db, d, m, r.id); return !(b && b.id === id); });
    if (M.length !== r.marques.length) { r.marques = M; r.maj = maintenant || new Date().toISOString(); n += 1; }
  });
  return n;
}
// texte de la confirmation d'une suppression : la fiche est aussi retirée des marques de ses revendeurs
function fdSupprimerTexte(db, d, f) {
  const R = f ? fdRevendeurs(db, d, f.id) : []; const nom = f ? f.nom : '';
  return R.length ? `Supprimer « ${nom} » ? Elle sera aussi retirée des marques revendues par ${R.map((r) => r.nom).sort((a, b) => String(a).localeCompare(String(b), 'fr')).join(', ')}.` : `Supprimer « ${nom} » ?`;
}
