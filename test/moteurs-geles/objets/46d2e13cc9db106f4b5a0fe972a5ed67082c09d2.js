/* ============ PRODUITS D'HYGIÈNE (0.18.0-alpha.1) : répertoire des produits de nettoyage et de désinfection ============
   db.produitsHygiene [{ id, nom, type, fabricant, fournisseur, reference, composition, forme, unite,
     concMin, concMax, concUnite, temperature, contact, rincage ('oui' | 'non' | ''), contactAlimentaire, modeEmploi,
     revendications [ids] (vide = non renseigné), mention ('danger' | 'attention' | ''), pictos ['SGH05'…], phrasesH, epi ['gants'…],
     incompatibilites, stockage, secours, urgence, fdsDate, fdsVersion, notes, archive, creeLe, modifLe }]
   Documents : db.docs, cible { type: 'produitHygiene', id } (FDS, fiche technique, attestations…).
   Entrée du journal d'hygiène : produits [{ produitId, nom, conc, concUnite, quantite, unite }] et methode (texte) ; le texte
   « produit » reste le résumé lisible (« Soude 2 % + Peracide 0,2 % · eau chaude 60 °C ») que les versions antérieures affichent.
   Lecture d'une FDS (fdsAnalyser) : nom, fabricant, date de révision, mentions de danger, pictogrammes, EPI… proposés à vérifier. */
const HYG_TYPES = [
  ['eau', 'Eau (rinçage, nettoyage mécanique)'], // 0.83.0-alpha.1 : nature de base (16ch)
  ['alcalin', 'Détergent alcalin (soude, potasse…)'], ['alcalin_chlore', 'Détergent alcalin chloré'], ['acide', 'Détergent ou détartrant acide'],
  ['desinfectant', 'Désinfectant (peracétique, peroxyde…)'], ['neutre', 'Détergent neutre'], ['soufre', 'Soufre, SO₂ (mèches, solution)'],
  // 0.162.0-alpha.1 : bureaux, sanitaires, cave et autres locaux (16co)
  ['sols', 'Nettoyant pour sols'], ['vitres', 'Nettoyant pour vitres'], ['sanitaires', 'Produit pour sanitaires (nettoyant, détartrant)'], ['degraissant', 'Dégraissant (cuisine, ateliers)'],
  ['depoussierant', 'Dépoussiérant'], ['mains', 'Savon et désinfectant pour les mains'], ['consommables', 'Consommables (papier, sacs, essuie-mains)'], ['autre', 'Autre'],
];
const HYG_FORMES = [['liquide', 'Liquide'], ['poudre', 'Poudre, granulés'], ['gel', 'Gel, mousse'], ['pastille', 'Pastilles'], ['meche', 'Mèches, disques'], ['gaz', 'Gaz'], ['autre', 'Autre']];
const HYG_UNITES = [['L', 'L'], ['kg', 'kg'], ['u', 'unité(s)']];
const HYG_CONC = [['%', '%'], ['g/L', 'g/L'], ['mL/L', 'mL/L'], ['g/hL', 'g/hL'], ['mL/hL', 'mL/hL'], ['pur', 'pur']]; // 0.81.0-alpha.1 : g/hL, mL/hL (méchage des fûts)
// pictogrammes de danger (règlement CLP / SGH) et équipements de protection individuelle
const HYG_PICTOS = [['SGH01', 'Explosif'], ['SGH02', 'Inflammable'], ['SGH03', 'Comburant'], ['SGH04', 'Gaz sous pression'], ['SGH05', 'Corrosif'], ['SGH06', 'Toxique'], ['SGH07', 'Nocif, irritant'], ['SGH08', 'Danger pour la santé'], ['SGH09', 'Dangereux pour l’environnement']];
const HYG_EPI = [['gants', 'Gants'], ['lunettes', 'Lunettes'], ['visiere', 'Écran facial'], ['masque', 'Protection respiratoire'], ['tablier', 'Tablier, combinaison'], ['bottes', 'Bottes']];
// 0.84.0-alpha.1 (demande de l'exploitation) : signal d'obligation ISO 7010 de chaque protection (dessins : 16ci-pictos-officiels-donnees.js) ;
// une protection ajoutée à la liste reçoit le signal d'obligation générale M001
const HYG_EPI_ISO7010 = { gants: 'M009', lunettes: 'M004', visiere: 'M013', masque: 'M017', tablier: 'M026', bottes: 'M008' };
const hygEpiIso = (id) => HYG_EPI_ISO7010[id] || 'M001';
const HYG_MENTIONS = [['danger', 'Danger'], ['attention', 'Attention']];
const HYG_FDS_ANS = 3; // FDS révisée il y a plus de 3 ans : à vérifier auprès du fournisseur (pas d'obligation de délai, une bonne pratique)
const hygLib = (L, id) => (L.find((x) => x[0] === id) || [id, id || ''])[1];
const hygListe = (db) => (db && Array.isArray(db.produitsHygiene) ? db.produitsHygiene : []);
const hygDef = (db, id) => hygListe(db).find((p) => p.id === id) || null;
const hygNom = (db, id) => (hygDef(db, id) || {}).nom || (id ? `(${id})` : '');
const hygNb = (v) => num(v).toLocaleString('fr-FR', { maximumFractionDigits: 3 });
const hygConcTxt = (v, u) => (u === 'pur' ? 'pur' : hasNum(v) ? `${hygNb(v)} ${u || '%'}` : '');
// concentration d'emploi : « 1 à 2 % », « 2 % », « jusqu'à 2 % », « pur »
function hygPlage(p) {
  if (!p) return ''; const u = p.concUnite || '%'; if (u === 'pur') return 'pur';
  const a = hasNum(p.concMin) ? num(p.concMin) : null; const b = hasNum(p.concMax) ? num(p.concMax) : null;
  if (a == null && b == null) return '';
  if (a != null && b != null) return a === b ? `${hygNb(a)} ${u}` : `${hygNb(a)} à ${hygNb(b)} ${u}`;
  return a != null ? `${hygNb(a)} ${u}` : `jusqu’à ${hygNb(b)} ${u}`;
}
// documents en vigueur (tous : y compris les versions archivées par une plus récente, 0.20.0-alpha.1)
const hygDocs = (db, id, cat, tous) => (db.docs || []).filter((x) => x && x.cible && x.cible.type === 'produitHygiene' && x.cible.id === id && (!cat || x.cat === cat) && (tous || !x.archive));
// état de la fiche de données de sécurité : manquante, ancienne (plus de 3 ans), à jour
function hygFdsEtat(db, p, today) {
  if (p && p.fdsNonRequise) return { k: 'sansobjet', tone: '', label: 'FDS non requise', n: hygDocs(db, p.id, 'fds').length, age: null }; // 0.83.0-alpha.1 : eau
  const n = p ? hygDocs(db, p.id, 'fds').length : 0; const t = today || todayISO();
  const age = p && isoOK(p.fdsDate) ? daysBetween(p.fdsDate, t) / 365.25 : null;
  if (!n) return { k: 'manquante', tone: 'bad', label: 'FDS manquante', n, age };
  if (age != null && age > HYG_FDS_ANS) return { k: 'ancienne', tone: 'warn', label: `FDS du ${fmtDate(p.fdsDate)} (plus de ${HYG_FDS_ANS} ans)`, n, age };
  return { k: 'ok', tone: 'ok', label: isoOK(p.fdsDate) ? `FDS du ${fmtDate(p.fdsDate)}` : 'FDS jointe', n, age };
}
// produits proposés dans une entrée : actifs, triés par nom (+ ceux déjà choisis)
const hygOptions = (db, garder) => hygListe(db).filter((p) => !p.archive || (garder || []).includes(p.id)).slice().sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr'))
  .map((p) => ({ value: p.id, label: `${typeof hygNomAffiche === 'function' ? hygNomAffiche(p) : p.nom}${hygPlage(p) ? ` (${hygPlage(p)})` : ''}${p.archive ? ' — archivé' : ''}` }));

function hygNettoyer(s) {
  const t = (v, n = 200) => String(v == null ? '' : v).trim().slice(0, n);
  const nb = (v) => (hasNum(v) ? Math.round(num(v) * 1000) / 1000 : null);
  const parmi = (v, L, d) => (L.some((x) => x[0] === v) ? v : d);
  const liste = (v, L) => uniq((Array.isArray(v) ? v : []).filter((x) => L.some((y) => y[0] === x)));
  return {
    nom: t(s.nom, 120), type: parmi(s.type, HYG_TYPES, 'autre'), fabricant: t(s.fabricant, 120), fournisseur: t(s.fournisseur, 120), reference: t(s.reference, 60),
    composition: t(s.composition, 600), forme: parmi(s.forme, HYG_FORMES, 'liquide'), unite: parmi(s.unite, HYG_UNITES, 'L'),
    concMin: nb(s.concMin), concMax: nb(s.concMax), concUnite: parmi(s.concUnite, HYG_CONC, '%'), temperature: t(s.temperature, 60), contact: t(s.contact, 60),
    rincage: ['oui', 'non'].includes(s.rincage) ? s.rincage : '', contactAlimentaire: !!s.contactAlimentaire, modeEmploi: t(s.modeEmploi, 2000),
    revendications: uniq((Array.isArray(s.revendications) ? s.revendications : []).filter((x) => typeof x === 'string' && x)),
    // 0.157.0-alpha.1 : revendications où le produit n'est autorisé qu'hors chai (absent = gardé ; jamais aussi dans « partout »)
    ...(Array.isArray(s.horsChai) ? { horsChai: uniq(s.horsChai.filter((x) => typeof x === 'string' && x && !(Array.isArray(s.revendications) ? s.revendications : []).includes(x))) } : {}),
    mention: ['danger', 'attention'].includes(s.mention) ? s.mention : '', pictos: liste(s.pictos, HYG_PICTOS), phrasesH: t(s.phrasesH, 4000), epi: liste(s.epi, HYG_EPI),
    incompatibilites: t(s.incompatibilites, 1000), stockage: t(s.stockage, 1000), secours: t(s.secours, 2000), urgence: t(s.urgence, 200), epiConditions: t(s.epiConditions, 600), // 0.84.0-alpha.1 : protections selon les cas
    fdsDate: isoOK(s.fdsDate) ? s.fdsDate : '', fdsVersion: t(s.fdsVersion, 30), notes: t(s.notes, 2000),
    couleur: t(s.couleur, 40), ftDate: isoOK(s.ftDate) ? s.ftDate : '', // 0.81.0-alpha.1 : couleur du produit (repère au chai), date de la fiche technique
    // 0.168.0-alpha.1 : couleur du produit sur les impressions (absent = gardé)
    ...(s.couleurFond !== undefined ? { couleurFond: impHex(s.couleurFond) } : {}),
    // 0.162.0-alpha.1 : lieux d'emploi ([] = partout ; absent = gardé)
    ...(Array.isArray(s.lieux) ? { lieux: uniq(s.lieux.filter((x) => typeof x === 'string' && x)) } : {}),
    ...(s.suiviStock !== undefined ? { suiviStock: !!s.suiviStock } : {}), ...(s.seuil !== undefined ? { seuil: hasNum(s.seuil) && num(s.seuil) >= 0 ? r3(s.seuil) : null } : {}), // 0.172.0-alpha.1 : stock (16qe ; absent = gardé)
    ...(clMarqueNorm(s.iaAVerifier) ? { iaAVerifier: clMarqueNorm(s.iaAVerifier) } : {}), // 0.203.0-alpha.1 : lu par l'IA, à vérifier (absent = gardé)
    ...(s.lien !== undefined ? { lien: lienNorm(s.lien) } : {}), // 0.161.0-alpha.1 : page du produit chez son fournisseur (absent = gardé)
    ...(s.fdsNonRequise !== undefined ? { fdsNonRequise: !!s.fdsNonRequise } : {}), // 0.83.0-alpha.1 : eau… (absent = gardé)
  };
}
function hygProduitSave(db, s, id) {
  if (!Array.isArray(db.produitsHygiene)) db.produitsHygiene = [];
  const it = hygNettoyer(s || {});
  if (!it.nom) return fail('Nom du produit requis.');
  if (!id) it.nom = nomCasse(it.nom); // 0.76.0-alpha.1
  { const N = hygNsfSpec(s, id ? hygDef(db, id) : null); if (N.msg) return fail(N.msg, { champ: N.champ }); Object.assign(it, N.o); } // 0.182.0-alpha.1 : certificat NSF
  if (nameTaken(db.produitsHygiene, it.nom, id)) return fail(`Le produit d’hygiène « ${it.nom} » existe déjà.`);
  if ([it.concMin, it.concMax].some((v) => v != null && v < 0)) return fail('Concentration d’emploi : valeur positive attendue.');
  if (it.concMin != null && it.concMax != null && it.concMin > it.concMax) return fail('Concentration d’emploi : le minimum dépasse le maximum.');
  const now = todayISO();
  if (id) { const p = db.produitsHygiene.find((x) => x.id === id); if (!p) return fail('Produit introuvable.'); Object.assign(p, it, { modifLe: now }); if (typeof hygListesAssurer === 'function') hygListesAssurer(db, { hygTypes: [it.type] }); if (typeof fdProduitRelier === 'function') fdProduitRelier(db, 'hygiene', id); if (typeof fdFabricantRelier === 'function') fdFabricantRelier(db, 'hygiene', id); return okr({ id }); } // champs inconnus (version plus récente) gardés
  if (typeof hygListesAssurer === 'function') hygListesAssurer(db, { hygTypes: [it.type] }); // 0.83.0-alpha.1 : nature connue des versions antérieures
  const pid = nid(db, 'ph'); db.produitsHygiene.push({ id: pid, ...it, creeLe: now, modifLe: now }); if (typeof fdProduitRelier === 'function') fdProduitRelier(db, 'hygiene', pid); if (typeof fdFabricantRelier === 'function') fdFabricantRelier(db, 'hygiene', pid); return okr({ id: pid }); // 0.147.0-alpha.1 : fournisseur relié à sa liste
}
function hygProduitArchiver(db, id, archive) {
  const p = hygListe(db).find((x) => x.id === id); if (!p) return fail('Produit introuvable.');
  if (archive) p.archive = true; else delete p.archive; p.modifLe = todayISO(); return okr();
}
// 0.69.0-alpha.1 : une entrée du journal peut viser plusieurs cibles (h.cibles = [{ type, id }], cuves, équipements, locaux) et
// enchaîner plusieurs actions (h.actions = [ids] : soude, rinçage, désinfection…) ; cibleType / cibleId / actionId gardent la première
// (lue par les versions antérieures). Lecture commune : hygCiblesDe, hygActionsDe, hygVise, hygAPlat (une entrée par cible × action).
function hygCiblesDe(h) {
  if (!h) return []; const out = []; const ajout = (t, id) => { if (t && id && !out.some((c) => c.type === t && c.id === id)) out.push({ type: t, id }); };
  ajout(h.cibleType, h.cibleId); (Array.isArray(h.cibles) ? h.cibles : []).forEach((c) => c && ajout(c.type, c.id)); return out;
}
function hygActionsDe(h) { if (!h) return []; return uniq([h.actionId, ...(Array.isArray(h.actions) ? h.actions : [])].filter(Boolean)); }
const hygVise = (h, type, id) => hygCiblesDe(h).some((c) => c.type === type && (Array.isArray(id) ? id.includes(c.id) : c.id === id));
function hygAPlat(liste) {
  const out = []; (liste || []).forEach((h) => { if (!h) return; const C = hygCiblesDe(h); const A = hygActionsDe(h);
    if (C.length <= 1 && A.length <= 1) { out.push(h); return; }
    (C.length ? C : [{ type: h.cibleType, id: h.cibleId }]).forEach((c) => (A.length ? A : [h.actionId]).forEach((a) => out.push({ ...h, cibleType: c.type, cibleId: c.id, actionId: a, _de: h.id }))); });
  return out;
}
const hygCiblesTexte = (db, h) => hygCiblesDe(h).map((c) => hygCibleNom(db, c.type, c.id) || c.id).join(', ');
const hygActionsTexte = (db, h) => hygActionsDe(h).map((a) => lbl(db, 'actionsHygiene', a) || a).join(' → ');
// normalisation des cibles et actions saisies → { cibles, actions } (sans doublon, au moins une de chaque)
function hygCiblesNorm(db, s) {
  const C = []; const ajout = (t, id) => { if (['contenant', 'equipement', 'local'].includes(t) && id && !C.some((c) => c.type === t && c.id === id)) C.push({ type: t, id: String(id) }); };
  ajout(s.cibleType, s.cibleId); (Array.isArray(s.cibles) ? s.cibles : []).forEach((c) => c && ajout(c.type, c.id));
  const A = uniq([s.actionId, ...(Array.isArray(s.actions) ? s.actions : [])].filter((x) => x && typeof x === 'string'));
  return { cibles: C, actions: A };
}
// 0.91.0-alpha.1 : lot du fournisseur d'un produit d'hygiène — dernier lot saisi pour ce produit (proposé à la saisie suivante),
// entrées du journal qui ont utilisé un lot (rappel d'un lot par le fournisseur)
const HYG_LOT_MAX = 40;
function hygDernierLot(db, pid, sauf) {
  const E = (db.hygiene || []).filter((x) => x && x.id !== sauf && Array.isArray(x.produits)).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  for (const x of E) { const l = x.produits.find((y) => y && y.produitId === pid && y.numLot); if (l) return { numLot: l.numLot, peremption: l.peremption || '', date: x.date }; }
  return null;
}
const hygLotCle = (t) => norm(String(t || '')).replace(/[^a-z0-9]/g, ''); // sans casse, espaces ni ponctuation (« hy 144 a » = « HY-144-A »)
function hygEntreesDuLot(db, numLot, pid) {
  const k = hygLotCle(numLot); if (!k) return [];
  return (db.hygiene || []).filter((h) => h && Array.isArray(h.produits) && h.produits.some((l) => l && l.numLot && (!pid || l.produitId === pid) && hygLotCle(l.numLot) === k)).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}
// lots d'un produit, du plus récent au plus ancien : { numLot, peremption, premiere, derniere, n, cibles [noms] } — rappel d'un lot par le fournisseur
function hygLotsDuProduit(db, pid) {
  const M = new Map();
  (db.hygiene || []).filter((h) => h && Array.isArray(h.produits) && isoOK(h.date)).forEach((h) => h.produits.filter((l) => l && l.produitId === pid && l.numLot).forEach((l) => {
    const k = hygLotCle(l.numLot); let x = M.get(k); if (!x) { x = { numLot: l.numLot, peremption: '', premiere: h.date, derniere: h.date, n: 0, cibles: [] }; M.set(k, x); }
    x.n += 1; if (h.date < x.premiere) x.premiere = h.date; if (h.date > x.derniere) x.derniere = h.date; if (l.peremption && (!x.peremption || h.date >= x.derniere)) x.peremption = l.peremption;
    (typeof hygCiblesDe === 'function' ? hygCiblesDe(h) : [{ type: h.cibleType, id: h.cibleId }]).forEach((c) => { const nom = typeof hygCibleNom === 'function' ? hygCibleNom(db, c.type, c.id) : c.id; if (nom && !x.cibles.includes(nom)) x.cibles.push(nom); });
  }));
  return [...M.values()].sort((a, b) => (a.derniere < b.derniere ? 1 : a.derniere > b.derniere ? -1 : 0));
}
// lots d'une entrée, en clair : « Nom : lot 24-118 (à utiliser avant le 30/06/2027) »
function hygLotsTexte(db, h) {
  return (Array.isArray(h && h.produits) ? h.produits : []).filter((l) => l && l.numLot).map((l) => `${(hygDef(db, l.produitId) || {}).nom || l.nom || '?'} : lot ${l.numLot}${l.peremption ? ` (à utiliser avant le ${fmtDate(l.peremption)})` : ''}`).join(' ; ');
}
const hygUsages = (db, id) => (db.hygiene || []).filter((h) => h && Array.isArray(h.produits) && h.produits.some((l) => l && l.produitId === id));
// supprimé seulement s'il n'a jamais servi ; ses documents partent avec lui (renvoyés pour effacer les fichiers)
function hygProduitDelete(db, id) {
  const p = hygDef(db, id); if (!p) return fail('Produit introuvable.');
  const n = hygUsages(db, id).length; if (n) return fail(`« ${p.nom} » figure dans ${n} entrée${n > 1 ? 's' : ''} du journal d’hygiène : archivez-le plutôt (il ne sera plus proposé).`);
  // 0.91.0-alpha.1 (audit M-M14) : produit cité par le plan de nettoyage (même comme produit au choix) → jamais supprimé (il disparaissait du plan imprimé)
  const nPlan = typeof hygProduitLignesPlan === 'function' ? hygProduitLignesPlan(db, id).length : 0; if (nPlan) return fail(`« ${p.nom} » figure dans ${nPlan} ligne(s) du plan de nettoyage : archivez-le plutôt (il ne sera plus proposé), ou retirez-le d’abord de ces lignes.`);
  if (hygMouvements(db, id).length) return fail(`« ${p.nom} » a des réceptions ou des inventaires enregistrés : archivez-le plutôt (il ne sera plus proposé).`); // 0.172.0-alpha.1
  const docs = hygDocs(db, id, null, true).map((x) => x.id);
  db.produitsHygiene = db.produitsHygiene.filter((x) => x.id !== id); db.docs = (db.docs || []).filter((x) => !docs.includes(x.id));
  return okr({ docs });
}
// utilisations et quantité employée sur une période
function hygConso(db, id, debut, fin) {
  const E = hygUsages(db, id).filter((h) => (!debut || h.date >= debut) && (!fin || h.date <= fin)); let q = 0; let nq = 0;
  E.forEach((h) => h.produits.forEach((l) => { if (l && l.produitId === id && hasNum(l.quantite)) { q += num(l.quantite); nq += 1; } }));
  return { n: E.length, quantite: Math.round(q * 1000) / 1000, nQuantite: nq, derniere: E.map((h) => h.date).sort().pop() || null };
}

/* ---------- entrées du journal : lignes de produits, résumé lisible, contrôles ---------- */
function hygLignes(db, L) {
  return (Array.isArray(L) ? L : []).filter((l) => l && l.produitId).map((l) => {
    const p = hygDef(db, l.produitId) || {}; const o = { ...l, produitId: l.produitId, nom: p.nom || l.nom || '' }; // champs inconnus (version plus récente) gardés
    ['conc', 'concUnite', 'quantite', 'unite'].forEach((k) => { delete o[k]; });
    const u = l.concUnite || p.concUnite || '%';
    if (u === 'pur') o.concUnite = 'pur'; else if (hasNum(l.conc)) { o.conc = Math.round(num(l.conc) * 1000) / 1000; o.concUnite = u; }
    if (hasNum(l.solutionL) && num(l.solutionL) > 0) o.solutionL = r3(l.solutionL); else delete o.solutionL; // 0.182.0-alpha.1 : volume de solution préparé
    if (hasNum(l.quantite)) { o.quantite = Math.round(num(l.quantite) * 1000) / 1000; o.unite = l.unite || p.unite || 'L'; }
    // 0.91.0-alpha.1 : n° de lot du fournisseur et date de péremption du bidon utilisé (facultatifs)
    const nl = String(l.numLot == null ? '' : l.numLot).trim().slice(0, HYG_LOT_MAX); if (nl) o.numLot = nl; else delete o.numLot;
    if (isoOK(l.peremption) && isoValide(l.peremption)) o.peremption = l.peremption; else delete o.peremption;
    return o;
  });
}
// résumé : « Soude caustique 2 % + Peracide 0,2 % · eau chaude 60 °C » ; fige = noms enregistrés avec l'entrée (sinon noms actuels)
function hygResume(db, h, fige) {
  const L = (Array.isArray(h && h.produits) ? h.produits : []).filter((l) => l && l.produitId)
    .map((l) => [fige ? l.nom || hygNom(db, l.produitId) : (hygDef(db, l.produitId) || {}).nom || l.nom || hygNom(db, l.produitId), hygConcTxt(l.conc, l.concUnite)].filter(Boolean).join(' '));
  return [L.join(' + '), String((h && h.methode) || '').trim()].filter(Boolean).join(' · ');
}
// entrée réécrite par une version antérieure (texte « Produit / méthode » modifié à la main) : ce texte fait foi
const hygTexteModifie = (db, h) => !!(h && Array.isArray(h.produits) && (h.produits.length || h.methode != null) && String(h.produit || '') !== hygResume(db, h, true));
// avertissements d'une entrée : chloré + acide, concentration hors plage, produit archivé, revendications du vin présent
function hygControles(db, R, s) {
  const out = []; const L = hygLignes(db, s && s.produits).map((l) => ({ l, p: hygDef(db, l.produitId) })).filter((x) => x.p);
  const types = L.map((x) => x.p.type);
  if (types.includes('alcalin_chlore') && types.includes('acide')) out.push({ tone: 'bad', msg: 'Produit chloré et produit acide dans la même entrée : ne les mélangez jamais (dégagement de chlore) ; rincez abondamment entre les deux.' });
  L.forEach(({ l, p }) => {
    if (hasNum(l.conc) && l.concUnite === (p.concUnite || '%')) {
      const c = num(l.conc);
      if (hasNum(p.concMax) && c > num(p.concMax) + 1e-9) out.push({ tone: 'warn', msg: `${p.nom} : ${hygConcTxt(c, l.concUnite)}, au-dessus de la concentration d’emploi (${hygPlage(p)}).` });
      else if (hasNum(p.concMin) && c < num(p.concMin) - 1e-9) out.push({ tone: 'warn', msg: `${p.nom} : ${hygConcTxt(c, l.concUnite)}, en dessous de la concentration d’emploi (${hygPlage(p)}).` });
    }
    if (p.archive) out.push({ tone: 'warn', msg: `${p.nom} est archivé (plus proposé).` });
    // 0.91.0-alpha.1 : bidon périmé à la date de l'entrée (jamais un refus)
    if (l.peremption && s && isoOK(s.date) && l.peremption < s.date) out.push({ tone: 'warn', msg: `${p.nom} : date de péremption dépassée (${fmtDate(l.peremption)})${l.numLot ? `, lot ${l.numLot}` : ''}.` });
  });
  // 0.157.0-alpha.1 : produit hors chai seulement ou non autorisé pour la revendication des vins, sur toute cible du chai (non-conformité notée)
  if (typeof hygRevEcarts === 'function' && R) hygRevEcarts(db, R, s).forEach((e) => out.push({ tone: 'bad', msg: `Non conforme : ${hygRevEcartTexte(db, e)}.`, revendication: true }));
  // 0.162.0-alpha.1 : produit prévu pour d'autres lieux (non-conformité notée seulement en chai)
  if (typeof hygLieuEcarts === 'function') hygLieuEcarts(db, s).forEach((e) => out.push(e.chai ? { tone: 'bad', msg: `Non conforme : ${hygLieuEcartTexte(db, e)}.`, lieu: true } : { tone: 'warn', msg: `${hygLieuEcartTexte(db, e)}.`, lieu: true }));
  return out;
}

/* ---------- lecture d'une fiche de données de sécurité (texte extrait du PDF) ---------- */
// pictogramme qui accompagne chaque mention de danger (règlement CLP) : sert quand la FDS ne nomme pas ses pictogrammes (images seules)
function fdsPictosDeH(codes) {
  const src = {}; const add = (k, c) => { (src[k] = src[k] || []).push(c); };
  codes.forEach((c) => {
    const m = /^H(\d{3})/.exec(c); if (!m) return; const n = +m[1];
    if ([200, 201, 202, 203, 204, 205, 240, 241].includes(n)) add('SGH01', n);
    if ((n >= 220 && n <= 228) || [241, 242, 250, 251, 252, 260, 261].includes(n)) add('SGH02', n);
    if (n >= 270 && n <= 272) add('SGH03', n);
    if (n === 280 || n === 281) add('SGH04', n);
    if ([290, 314, 318].includes(n)) add('SGH05', n);
    if ([300, 301, 310, 311, 330, 331].includes(n)) add('SGH06', n);
    if ([302, 312, 315, 317, 319, 332, 335, 336].includes(n)) add('SGH07', n);
    if ([304, 334, 340, 341, 350, 351, 360, 361, 370, 371, 372, 373].includes(n)) add('SGH08', n);
    if ([400, 410, 411].includes(n)) add('SGH09', n);
  });
  // règles de priorité : pas de point d'exclamation avec la tête de mort ; ni pour l'irritation avec la corrosion ou la sensibilisation respiratoire
  if (src.SGH07) {
    let reste = src.SGH07;
    if (src.SGH06) reste = [];
    if (src.SGH05) reste = reste.filter((n) => ![315, 319].includes(n));
    if (src.SGH08 && src.SGH08.includes(334)) reste = reste.filter((n) => ![315, 317, 319].includes(n));
    if (!reste.length) delete src.SGH07;
  }
  return HYG_PICTOS.map((x) => x[0]).filter((k) => src[k]);
}
const FDS_MOIS = { janvier: 1, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, aout: 8, septembre: 9, octobre: 10, novembre: 11, decembre: 12,
  janv: 1, fevr: 2, fev: 2, avr: 4, juil: 7, sept: 9, oct: 10, nov: 11, dec: 12, // 0.84.0-alpha.1 : abréviations (« 20-mars-2025 », « 17-juin-2024 ») et anglais
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12, jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9 };
const FDS_MOIS_RE = `(${Object.keys(FDS_MOIS).sort((a, b) => b.length - a.length).join('|')})\\.?`;
// 0.90.0-alpha.1 (audit, lot 5) : jamais une date impossible (« 31/02/2026 ») ; « 03/20/2025 » (mois d'abord, sans ambiguïté) lue le 20 mars ;
// dans un document en anglais (o.anglais), « 03/04/25 » peut être le 3 avril ou le 4 mars : aucune date n'est retenue (à saisir)
const fdsDateReelle = (a, mo, j) => { const d = new Date(Date.UTC(a, mo - 1, j)); return d.getUTCFullYear() === a && d.getUTCMonth() === mo - 1 && d.getUTCDate() === j; };
const fdsEstAnglais = (F) => { const t = (F || []).slice(0, 400).join('\n'); return (t.match(/safety data sheet|revision date|date of issue|hazard statements?|first[- ]aid measures|precautionary statements?/g) || []).length >= 2 && !/fiche de donnees de securite|premiers secours|date de revision|mentions de danger/.test(t); };
function fdsDate(s, o) {
  const f = plier(s); let m = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(f); let j; let mo; let a;
  if (m) { a = +m[1]; mo = +m[2]; j = +m[3]; } else if ((m = /(\d{1,2})\s*([/.-])\s*(\d{1,2})\s*[/.-]\s*(\d{4}|\d{2})(?!\d)/.exec(f))) {
    j = +m[1]; mo = +m[3]; a = +m[4]; if (a < 100) a += 2000;
    if (mo > 12 && j <= 12) { const x = j; j = mo; mo = x; } // « 03/20/2025 » : le mois d'abord
    else if (o && o.anglais && m[2] === '/' && j <= 12 && mo <= 12 && j !== mo) return null;
  }
  else if ((m = new RegExp(`(\\d{1,2})(?:er|st|nd|rd|th)?[\\s-]+${FDS_MOIS_RE}[\\s-]+(\\d{4})`).exec(f))) { j = +m[1]; mo = FDS_MOIS[m[2]]; a = +m[3]; }
  else if ((m = new RegExp(`\\b${FDS_MOIS_RE}\\s+(\\d{1,2}),?\\s+(\\d{4})`).exec(f))) { mo = FDS_MOIS[m[1]]; j = +m[2]; a = +m[3]; } // « March 20, 2025 »
  else return null;
  return j >= 1 && j <= 31 && mo >= 1 && mo <= 12 && a >= 1980 && a <= 2100 && fdsDateReelle(a, mo, j) ? `${a}-${String(mo).padStart(2, '0')}-${String(j).padStart(2, '0')}` : null;
}
// pages de texte positionné (pdf.js, reconnaissance de caractères) → texte ligne par ligne
// 0.84.0-alpha.1 : texte « faux gras » (même mot écrit deux fois au même endroit : « PRO PRO FOOD FOOD ») lu une seule fois
function fdsSansDoublons(p) { const it = (p && p.items) || []; const vus = []; return { ...p, items: it.filter((x) => { const s = String(x.s || ''); const d = vus.find((y) => y.s === s && Math.abs(y.x - x.x) < 2 && Math.abs(y.y - x.y) < 2); if (d) return false; vus.push({ s, x: +x.x || 0, y: +x.y || 0 }); if (vus.length > 400) vus.shift(); return true; }) }; }
const fdsTexteDePages = (pages) => (pages || []).map((p) => jaugeLignes(jaugeMots(fdsSansDoublons(p)), { colle: true }).map((l) => l.texte).join('\n')).join('\n'); // 0.99.0-alpha.2 : morceaux d'un même mot recollés
// 0.84.0-alpha.1 : lecture d'une FDS revue (audit des fiches FT / FDS) — puces « · • » ignorées, en-têtes et pieds de page répétés écartés,
// date de révision et version dans toutes les mises en page relevées, fabricant (sans prendre une étiquette pour la valeur), composition
// par substance (n° CAS, nom avant / après / sur la même ligne, concentration), premiers secours, protections systématiques et conditionnelles
const FDS_SOC_LIB = /(?:^|[\s/('’])(?:fournisseur|fabricant|producteur|societe|raison sociale|distributeur|entreprise|supplier|manufacturer|company|undertaking|importateur|responsable de la mise sur le marche|metteur sur le marche)\b/;
const FDS_SOC_FORME = /\b(?:sas|sasu|sa|sarl|eurl|sca|snc|gmbh|ag|kg|ltd|limited|llc|inc|srl|spa|s\.p\.a|bv|nv|sl|slu|oy|ab|as|aps|plc|industrie|industries|laboratoires?|groupe|group)\b/;
function fdsSocieteOk(x) {
  const s = String(x || '').replace(/^[\s·•▪●◦*–-]+/, '').trim(); const f = plier(s);
  if (s.length < 2 || s.length > 90 || !/[a-z]{2}/.test(f) || /:\s*$/.test(s)) return false;
  if (FDS_SOC_LIB.test(f) && !FDS_SOC_FORME.test(f)) return false; // une étiquette (« Fabricant/Distributeur ») n'est pas une société
  if (/@|www\.|https?:|\btel\b|\bt[eé]l[eé]phone|\bfax\b|\+\s?\d|\d{2}[ .]\d{2}[ .]\d{2}[ .]\d{2}/.test(f)) return false;
  if (/^\d|\b(?:rue|avenue|av\.|bd|boulevard|chemin|route|allee|place|zone|z\.?i\.?|zac|zae|parc|bp|cs|cedex|impasse|quai|piazzale|via|strasse|str\.|street|road|lieu-dit|pays|country|adresse|address)\b/.test(f)) return false;
  if (/fiche de donnees|renseignements|identification|numero|n°|code|urgence|emergency|details of|e-mail|courriel|^france$|^germany$|^italy$|^allemagne$|^italie$|^espagne$|^belgique$/.test(f)) return false;
  return true;
}
// en-têtes et pieds de page : lignes répétées au moins trois fois (titre, n° de page, date d'impression…)
// (texte identique, ou au n° près pour une ligne de page, de date ou de version : « Page 2 / 13 », « imprimée le : 10.12.2024 »)
const fdsCleRepet = (l) => { const f = plier(l).trim(); return /page|version|revision|imprime|date|fiche de donnees|safety data|quick-fds|\d+\s*\/\s*\d+/.test(f) ? f.replace(/\d+/g, '#') : f; };
function fdsLignesRepetees(lignes) { const n = {}; lignes.forEach((l) => { const k = fdsCleRepet(l); if (k.length >= 6) n[k] = (n[k] || 0) + 1; }); return new Set(Object.keys(n).filter((k) => n[k] >= 3)); }
const FDS_RIEN = /^(?:aucune? (?:donnee|information|indication|matiere|incompatibilite)s?[^.]{0,60}(?:disponibles?|connues?|particulieres?)?|pas d.(?:autres? )?informations?[^.]{0,60}disponibles?|non (?:disponible|applicable|connu|pertinent)|sans objet|n\.?\s?d\.?|not (?:available|applicable|known)|no (?:data|information) available|none known)\.?$/;
const FDS_COND = /\ben cas d[e']|\bsi\b|\blorsqu|\blors d[e']|\ben presence|\bselon\b|\ble cas echeant|\bau besoin|\bsi necessaire|\bif\b|\bwhen\b|\bin case\b|\bpendant\b|\bdurant\b|\bfor (?:prolonged|long)|\brecommande(?:e)?s?\b|\brisque de (?:projection|contact|eclabouss)|ventilation (?:insuffisante|inadequate)|depasse|exceed|\bou\b.*\bnecessaire/;
const FDS_EPI_MOTS = [['gants', /\bgants?\b|\bgloves?\b/], ['lunettes', /\blunettes\b|protection (?:des yeux|oculaire)|protection des yeux|equipement de protection des yeux|\bgoggles\b|safety glasses|eye protection/],
  ['visiere', /ecran facial|visiere|protection du visage|\/\s?du visage|protection faciale|face (?:shield|protection)/], ['masque', /protection (?:respiratoire|des voies respiratoires)|appareil respiratoire|\bmasque\b|demi-masque|respirat(?:or|ory protection)/],
  ['tablier', /vetements? de protection|\btablier\b|combinaison|protection (?:de la peau|du corps|corporelle)|vetement de travail|protective clothing|\bapron\b/], ['bottes', /\bbottes\b|chaussures de (?:securite|protection)|\bboots\b|safety (?:shoes|footwear)/]];
const FDS_EPI_LIB = [['gants', /protection des mains|hand protection|^\s*gants\b/], ['lunettes', /protection (?:des yeux|oculaire)|eye protection|protection des yeux/], ['masque', /protection (?:respiratoire|des voies respiratoires)|respiratory protection/],
  ['tablier', /protection (?:de la peau|du corps|corporelle)|skin (?:and body )?protection|body protection/], ['bottes', /protection des pieds|foot protection/], ['visiere', /protection du visage|face protection/]];
const FDS_EPI_REQ = /\bport(?:er|ez|e|ent|ant)\b|\bport d|\butilis(?:er|ez)\b|\bequiper|\bmunir|\bwear|\buse\b|\bmust\b|\bdoi(?:t|vent)\b|necessaire|obligatoire|requis|exige|indispensable|recommand|conseill|\bsont? (?:a )?(?:porter|prevoir)|^\s*-?\s*(?:des |un |une )?(?:gants|lunettes|bottes|tablier|combinaison|masque|ecran facial|visiere|demi-masque)\b/;
const FDS_EPI_NEG = /\b(?:non|pas)\s+(?:necessaire|requise?|obligatoire|indispensable|applicable|exigee?|prevue?|utile)s?\b|\baucune?\b|sans objet|n'est pas (?:necessaire|requis)|not (?:required|necessary|needed)|no special|^\s*-?\s*$/;
function fdsAnalyser(texte) {
  const T = String(texte || '').replace(/\r/g, '').replace(/[  ]/g, ' ');
  const lignes = T.split('\n').map((x) => x.replace(/\s+$/, '').replace(/^\s*[·•▪●◦]\s*/, '')); // puces de liste retirées (« · 1.3 », « • Fabricant : »)
  const F = lignes.map((x) => plier(x)); const rep = fdsLignesRepetees(lignes); const repete = (i) => rep.has(fdsCleRepet(lignes[i]));
  // rubriques 1 à 16 (« RUBRIQUE 2 : … », « RUBRIQUE 02: », « SECTION 2 », « 2. Identification des dangers ») et sous-rubriques « 1.3 »
  const reperer = (re) => { const d = {}; let dern = 0; F.forEach((f, i) => { const m = re.exec(f); if (!m) return; const k = +m[1]; if (k > dern && k <= 16 && d[k] == null) { d[k] = i; dern = k; } }); return d; };
  let debut = reperer(/^\s*(?:rubrique|section)\s*(\d{1,2})\b/); if (Object.keys(debut).length < 3) debut = reperer(/^\s*(\d{1,2})\s*[.:)]\s+[a-z]/);
  if (Object.keys(debut).length < 3) { const d2 = {}; let dern = 0; lignes.forEach((l, i) => { const m = /^\s*(\d{1,2})\s+[A-ZÀ-Ý]{4,}/.exec(l); if (!m) return; const k = +m[1]; if (k > dern && k <= 16 && d2[k] == null) { d2[k] = i; dern = k; } }); if (Object.keys(d2).length >= 3) debut = d2; } // « 2 IDENTIFICATION DES DANGERS »
  const ks = Object.keys(debut).map(Number).sort((a, b) => a - b); const fin = (k) => { const n = ks.find((x) => x > k); return n != null ? debut[n] : lignes.length; };
  const sec = (k) => (debut[k] != null ? { a: debut[k], b: fin(k) } : null);
  const sous = (k, s) => { const S = sec(k); if (!S) return null; const re = new RegExp(`^\\s*${k}\\s*\\.\\s*${s}\\b`); let a = -1; for (let i = S.a; i < S.b; i += 1) if (re.test(F[i])) { a = i; break; } if (a < 0) return null; let b = S.b; for (let i = a + 1; i < S.b; i += 1) { const m = new RegExp(`^\\s*${k}\\s*\\.\\s*(\\d{1,2})\\b`).exec(F[i]); if (m && +m[1] > s) { b = i; break; } } return { a, b }; };
  const tout = { a: 0, b: lignes.length }; const ok = ks.length >= 3; // au moins trois rubriques reconnues : lecture par rubrique
  const zone = (z) => z || tout;
  // valeur après l'étiquette, jusqu'au prochain grand blanc (colonne suivante) : « Nom du produit :   X   Code : 1 » → X
  const valeur = (i, re) => { const m = re.exec(F[i]); if (!m) return ''; return lignes[i].slice(m.index + m[0].length).replace(/^[\s:.\-–]+/, '').split(/\s{3,}/)[0].trim(); };
  const etiquette = (f) => /:\s*$/.test(f);
  // valeur d'une étiquette : sur la même ligne (« Nom du produit : X »), sinon (suivante) sur la ligne d'après (« Nom du produit : » puis « X »)
  const champ = (z, re, suivante, okv) => {
    const bon = (v) => v && /[a-z0-9]/i.test(v) && (!okv || okv(v));
    for (let i = z.a; i < z.b; i += 1) { if (!re.test(F[i])) continue; const v = valeur(i, re); if (bon(v)) return v; }
    if (suivante) for (let i = z.a; i < z.b; i += 1) { if (!re.test(F[i]) || bon(valeur(i, re))) continue; for (let j = i + 1; j < Math.min(z.b, i + 3); j += 1) { const x = lignes[j].trim(); if (!x || repete(j)) continue; if (!/:/.test(x) && !/^\s*\d+\s*\.\s*\d/.test(F[j])) { const v = x.split(/\s{3,}/)[0].trim(); if (bon(v)) return v; } break; } }
    return '';
  };
  const out = {};
  // 1. identification
  const s1 = ok ? sec(1) : null;
  const NOM_LIB = /(?:nom (?:du produit|de produit|commercial(?: du produit)?|de la preparation|du melange|de la substance)|designation(?: commerciale)?|denomination commerciale|appellation commerciale|identificateur (?:du|de) produit|trade name|product name|nom)\s*(?:\([^)]*\))?\s*[:.]?/;
  out.nom = champ(zone(s1), NOM_LIB, true, (v) => !/^(?:nom|designation|identificateur|code|reference|produit)\b/i.test(plier(v)) && !/^\d+$/.test(v));
  if (!out.nom && s1) { const z = sous(1, 1); if (z) for (let i = z.a + 1; i < z.b; i += 1) { const x = lignes[i].trim(); if (x && !/:/.test(x) && /[a-z]/i.test(x) && !repete(i)) { out.nom = x.split(/\s{3,}/)[0]; break; } } }
  const s13 = s1 ? sous(1, 3) : null; const zf = zone(s13 || s1);
  out.fabricant = '';
  for (let i = zf.a; i < zf.b && !out.fabricant; i += 1) { // étiquette « Fabricant », « Supplier », « Nom de la société »… : valeur sur la même ligne, sinon dans les lignes suivantes
    if (!FDS_SOC_LIB.test(F[i]) || /^\s*1\s*\.\s*3\b/.test(F[i]) && !/:/.test(F[i]) || /^\s*(?:rubrique|section)?\s*1\s*[.:)]?\s+identification\b|^\s*(?:rubrique|section)\s*1\b/.test(F[i])) continue; // titre de la rubrique 1 (« … de la société/l'entreprise ») : pas une étiquette
    const m = FDS_SOC_LIB.exec(F[i]); const reste = lignes[i].slice(m.index + m[0].length).replace(/^[^:]{0,40}?:\s*/, '').replace(/^[\s:.\-–/]+/, '');
    const v = reste.split(/\s{3,}/)[0].replace(/\s*(?:,|\s-\s)\s*\d.*$/, '').trim(); if (fdsSocieteOk(v) && !FDS_SOC_LIB.test(plier(v))) { out.fabricant = v; break; }
    for (let j = i + 1; j < Math.min(zf.b, i + 4); j += 1) { const x = lignes[j].trim(); if (!x || repete(j)) continue; const c = x.split(/\s{3,}/)[0].replace(/^[^:]{0,30}:\s*/, (p) => (FDS_SOC_LIB.test(plier(p)) ? '' : p)).replace(/\s*(?:,|\s-\s)\s*\d.*$/, '').trim(); if (fdsSocieteOk(c)) { out.fabricant = c; break; } }
  }
  if (!out.fabricant && s13) for (let i = s13.a + 1; i < s13.b; i += 1) { const x = lignes[i].trim(); if (!x || repete(i) || etiquette(F[i])) continue; const c = x.split(/\s{3,}/)[0].replace(/\s*(?:,|\s-\s)\s*\d.*$/, '').replace(/[,;]+$/, ''); if (fdsSocieteOk(c)) { out.fabricant = c; break; } }
  out.fabricant = out.fabricant.replace(/\s*(?:,|\s-\s)\s*\d.*$/, '').replace(/[,;]+$/, '').trim(); // « ACME SAS, 12 rue… » → ACME SAS
  const zU = s1 ? (sous(1, 4) || s1) : tout; const telRe = /(\+?\(?\d[\d\s().\-/]{7,}\d)/;
  for (let i = zU.a; i < zU.b && !out.urgence; i += 1) { if (s1 && zU === s1 && !/urgence|emergency/.test(F[i])) continue; if (!s1 && !/urgence|emergency/.test(F[i])) continue; for (let j = i; j < Math.min(zU.b, i + 3); j += 1) { const m = telRe.exec(lignes[j]); const tel = m ? m[1].replace(/\s*\([^)]*$/, '').trim() : ''; if (tel.replace(/\D/g, '').length >= 9) { const apres = lignes[j].slice(m.index + m[1].replace(/\s*\([^)]*$/, '').length).trim(); const par = /^\(([^)]{2,40})\)/.exec(apres);
    const avant = lignes[j].slice(0, m.index).replace(/^.*?(?:urgence|appel|emergency)[^:]*[:.]?/i, '').replace(/[\s:–-]+$/, '').trim(); out.urgence = `${avant && avant.length <= 40 && /[a-z]/i.test(avant) ? `${avant} : ` : ''}${tel}${par && !/^\d+$/.test(par[1].trim()) ? ` (${par[1].trim()})` : ''}`; break; } } }
  // date de révision (à défaut : date d'édition / d'émission) et version
  const dr = fdsRevision(lignes, F); out.fdsDate = dr.date; out.fdsVersion = dr.version;
  // 2. dangers : mentions H (celles du mélange, rubrique 2), pictogrammes, mention d'avertissement
  const s2 = ok ? sec(2) : null; const z2 = zone(s2); const s16 = ok ? sec(16) : null;
  const C1 = '(?:EUH\\s?\\d{3}[A-Za-z]?|H[2-4]\\d{2}(?:[A-Za-z]{1,2}(?![A-Za-z]))?)'; const codeRe = new RegExp(`\\b(${C1}(?:\\s*\\+\\s*${C1})*)`, 'g');
  const codes = []; const cles = []; const textes = {}; // cles : mentions telles qu'écrites (« H302+H332 » ensemble), codes : une par code
  const lireTextes = (z, garder) => { for (let i = z.a; i < z.b; i += 1) { const L = lignes[i]; const ms = Array.from(L.matchAll(codeRe)); ms.forEach((m, k) => {
    const cle = m[1].replace(/\s/g, ''); if (garder) { if (!cles.includes(cle)) cles.push(cle); cle.split('+').forEach((c) => { if (!codes.includes(c)) codes.push(c); }); }
    const fin2 = k + 1 < ms.length ? ms[k + 1].index : L.length; const t = L.slice(m.index + m[0].length, fin2).replace(/^[\s:.\-–—]+/, '').replace(/[\s+,;]+$/, '').trim();
    if (t.length >= 12 && /[a-zà-ÿ]{4}/i.test(t) && (!textes[cle] || (textes[cle].length < t.length && t.length < 260))) textes[cle] = t; }); } };
  lireTextes(z2, true); if (s16) lireTextes(s16, false);
  out.codesH = codes;
  // une ligne par mention ; un code sans texte déjà couvert par une mention combinée qui en a un n'est pas répété
  out.phrasesH = cles.filter((c) => textes[c] || !cles.some((d) => d !== c && textes[d] && d.split('+').includes(c))).map((c) => (textes[c] ? `${c} : ${textes[c]}` : c)).join('\n');
  const pictos = []; for (let i = z2.a; i < z2.b; i += 1) { for (const m of F[i].matchAll(/\b(?:ghs|sgh)\s?0?([1-9])\b/g)) { const k = `SGH0${m[1]}`; if (!pictos.includes(k)) pictos.push(k); } }
  out.pictosDeduits = !pictos.length && codes.length > 0;
  out.pictos = pictos.length ? HYG_PICTOS.map((x) => x[0]).filter((k) => pictos.includes(k)) : fdsPictosDeH(codes);
  for (let i = z2.a; i < z2.b && !out.mention; i += 1) {
    const m = /(?:mention d.?\s?avertissement|mot[- ]indicateur|mot de signalement|signal word)\s*(?:\([^)]*\))?\s*[:.]?\s*(?:(danger|attention|warning)\b)?/.exec(F[i]); if (!m) continue;
    if (m[1]) out.mention = m[1] === 'warning' ? 'attention' : m[1]; else if (i + 1 < z2.b) { const n = /^\s*(danger|attention|warning)\b/.exec(F[i + 1]); if (n) out.mention = n[1] === 'warning' ? 'attention' : n[1]; }
  }
  if (!out.mention && codes.length) { const hs = codes.map((c) => +(/^H(\d{3})/.exec(c) || [])[1]).filter(Boolean); if (hs.some((n) => [314, 318, 300, 301, 310, 311, 330, 331, 340, 350, 360, 370, 372, 224, 225, 271, 290].includes(n)) && !s2) out.mention = ''; }
  // 8. équipements de protection individuelle : systématiques (cochés) et conditionnels (notés avec leur condition) — choix validé « systématiques + note »
  const s8 = ok ? sec(8) : null; const epi = new Set(); const cond = {}; const z82 = s8 ? (sous(8, 2) || s8) : null;
  // une phrase n'exige une protection que si elle le demande (« porter », « utiliser », valeur d'une étiquette…) : un intitulé seul (« Protection des yeux / du visage ») ne compte pas
  const lire8 = (txt, conditionnel, libre) => { String(txt).split(/(?<=[.;!])\s+|\s{3,}/).forEach((g0) => { const g = plier(g0).trim(); if (!g || FDS_EPI_NEG.test(g)) return; if (!libre && !FDS_EPI_REQ.test(g)) return; const c = conditionnel || FDS_COND.test(g);
    FDS_EPI_MOTS.forEach(([k, re]) => { if (!re.test(g)) return; if (c) { if (!cond[k]) cond[k] = g0.trim().replace(/\s+/g, ' ').slice(0, 160); } else epi.add(k); }); }); };
  if (z82) { // paragraphes : une étiquette ou un intitulé (« Protection des mains : », « - Protection respiratoire ») et les lignes qui suivent
    const tete = (i) => { const f = F8[i].replace(/^\s*[-–]\s*/, ''); return /^[^:]{3,70}:/.test(f) || (f.length < 70 && !/[.;]\s*$/.test(f) && FDS_EPI_LIB.some(([, re]) => re.test(f))); };
    // 0.84.0-alpha.1 : intitulé sur la ligne de la sous-rubrique (« 8.2. Protection des mains : porter des gants… »)
    const lg8 = lignes.slice(); const F8 = F.slice(); let i = z82.a + 1; const h8 = lignes[z82.a].replace(/^\s*(?:\d{1,2}\s*\.\s*){1,3}\s*/, '');
    if (h8 !== lignes[z82.a] && FDS_EPI_LIB.some(([, re]) => re.test(plier(h8)))) { lg8[z82.a] = h8; F8[z82.a] = plier(h8); i = z82.a; }
    while (i < z82.b) {
      if (repete(i) || !lg8[i].trim()) { i += 1; continue; }
      const d = i; const L = [lg8[i]]; i += 1; while (i < z82.b && i - d < 14 && !tete(i)) { if (!repete(i) && lg8[i].trim()) L.push(lg8[i]); i += 1; }
      const t0 = L.join(' ').replace(/\s+/g, ' ').trim(); const f0 = plier(L[0]).replace(/^\s*[-–]\s*/, ''); const lib = /^([^:]{3,70}):\s*(.*)$/.exec(f0);
      const intitule = lib ? lib[1] : tete(d) ? f0 : ''; const kk = intitule ? (FDS_EPI_LIB.find(([, re]) => re.test(intitule)) || [])[0] : null;
      const corps = lib ? t0.slice(t0.indexOf(':') + 1).trim() : intitule ? t0.slice(L[0].length).trim() : t0;
      if (!kk) { lire8(corps, false, false); continue; }
      const avant = new Set([...epi, ...Object.keys(cond)]); lire8(corps, false, true);
      const v = plier(corps); if (!avant.has(kk) && !epi.has(kk) && !cond[kk] && v && !FDS_EPI_NEG.test(v) && FDS_EPI_REQ.test(v)) { const c1 = /^(.{3,160}?[.;])(?:\s|$)/.exec(corps); if (FDS_COND.test(v)) cond[kk] = (c1 ? c1[1] : corps).slice(0, 160); else epi.add(kk); }
    }
  }
  // conseil P280 de l'étiquette : protections que la rubrique 8 ne mentionne pas du tout (à défaut de la rubrique 8 : toutes)
  const cite = new Set(); if (z82) for (let i = z82.a; i < z82.b; i += 1) { [...FDS_EPI_MOTS, ...FDS_EPI_LIB].forEach(([k, re]) => { if (re.test(F[i])) cite.add(k); }); }
  const avant280 = new Set(epi); F.forEach((f, i) => { const m = /\bp ?280\b(.*)$/.exec(f); if (m) lire8(`${lignes[i].slice(m.index + m[0].length - m[1].length)} ${i + 1 < F.length && /^[a-z]/.test(F[i + 1]) ? lignes[i + 1] : ''}`, false, true); }); 
  [...epi].forEach((k) => { if (!avant280.has(k) && cite.has(k)) epi.delete(k); });
  F.forEach((f, i) => { const m2 = /\bp ?284\b(.*)$/.exec(f); if (m2) lire8(lignes[i].slice(m2.index + m2[0].length - m2[1].length), /\[/.test(m2[1]), true); }); // P284 « [Lorsque la ventilation …] »
  out.epi = HYG_EPI.map((x) => x[0]).filter((k) => epi.has(k));
  out.epiConditions = HYG_EPI.filter((x) => cond[x[0]] && !epi.has(x[0])).map(([k, l]) => `${l} : ${cond[k]}`).join('\n');
  // 10.5 matières incompatibles, 7.2 stockage : quelques lignes de texte (« aucune donnée disponible » : rien)
  const texteDe = (z, n) => { if (!z) return ''; const L = []; const h0 = lignes[z.a].replace(/^\s*(?:rubrique|section)?\s*(?:\d{1,2}\s*\.\s*){1,3}\s*/i, ''); if (/^[^:]{3,70}:\s*\S/.test(h0)) L.push(h0.trim()); /* 0.84.0-alpha.1 : texte sur la ligne de la sous-rubrique */ for (let i = z.a + 1; i < z.b; i += 1) { const x = lignes[i].trim(); if (x && !repete(i) && !/^(?:page|fiche de donnees|\(suite|made under licence|quick-fds)/i.test(plier(x))) L.push(x); } const t = L.join(' ').replace(/^[^:]{0,60}:\s*/, '').replace(/\s+/g, ' ').trim(); return FDS_RIEN.test(plier(t)) ? '' : t.slice(0, n); };
  out.incompatibilites = ok ? texteDe(sous(10, 5), 300) : ''; if (!out.incompatibilites && !ok) out.incompatibilites = champ(tout, /matieres incompatibles\s*[:.]?/, true).slice(0, 300);
  out.stockage = ok ? texteDe(sous(7, 2), 400) : '';
  // 4. premiers secours : une phrase par voie d'exposition
  out.secours = ok ? fdsSecours(lignes, F, sous(4, 1) || sec(4), repete) : '';
  // 3. composition : substances avec leur n° CAS (et la plage de concentration)
  // 0.84.0-alpha.1 : titre de la rubrique 3 absent du texte (dessiné en image) → bornée par ses sous-rubriques « 3.1 » / « 3.2 » et la rubrique 4
  const sec3 = sec(3) || (() => { const b = debut[4]; if (b == null) return null; let a = -1; for (let i = (debut[2] != null ? debut[2] : 0); i < b; i += 1) if (/^\s*3\s*\.\s*[12]\b/.test(F[i])) { a = i - 1; break; } return a >= 0 ? { a, b } : null; })();
  out.composition = ok ? fdsComposition(lignes, F, sec3, repete) : '';
  // nature du produit et forme (d'après le nom, l'usage, la composition, l'aspect)
  const s12 = s1 ? sous(1, 2) : null; const qui = plier([out.nom, out.composition, s12 ? lignes.slice(s12.a, s12.b).join(' ') : ''].join(' '));
  out.type = /chlor/.test(qui) && /alcalin|soude|potasse|hydroxyde|hypochlorite/.test(qui) ? 'alcalin_chlore' : /perac[eé]tique|peroxyde d.hydrogene|peracide|desinfect|biocide|ammonium quaternaire|chlorure de (?:benzalkonium|didecyl)/.test(qui) ? 'desinfectant'
    : /hydroxyde de (?:sodium|potassium)|\bsoude\b|potasse|alcalin|carbonate de sodium|metasilicate/.test(qui) ? 'alcalin' : /acide (?:phosphorique|nitrique|citrique|sulfurique|sulfamique|lactique|chlorhydrique|methanesulfonique|glycolique)|detartr/.test(qui) ? 'acide'
      : /soufre|metabisulfite|bisulfite|anhydride sulfureux|dioxyde de soufre/.test(qui) ? 'soufre' : /detergent neutre|\bneutre\b/.test(qui) ? 'neutre' : '';
  const s9 = ok ? sec(9) : null; const asp = champ(zone(s9), /(?:etat physique|aspect|forme physique|physical state|appearance)\s*(?:\([^)]*\))?\s*[:.]?/, true); const fa = plier(`${asp} ${s1 ? lignes.slice(s1.a, s1.b).join(' ') : ''}`.slice(0, 600));
  out.forme = /aerosol|\bgaz\b/.test(plier(asp)) ? 'gaz' : /liquide|liquid/.test(plier(asp)) ? 'liquide' : /poudre|granul|solide|cristal|powder|solid/.test(plier(asp)) ? 'poudre' : /\bgel\b|pate|mousse|paste/.test(plier(asp)) ? 'gel' : /aerosol/.test(fa) ? 'gaz' : '';
  const n = ['nom', 'fabricant', 'urgence', 'fdsDate', 'fdsVersion', 'mention', 'phrasesH', 'incompatibilites', 'stockage', 'composition', 'secours'].filter((k) => out[k]).length + (out.pictos.length ? 1 : 0) + (out.epi.length ? 1 : 0);
  out.rubriques = ks.length; out.trouves = n; out.fds = ks.length >= 3 || /fiche de donnees de securite|safety data sheet|1907\/2006/.test(plier(T));
  return out;
}
// date de révision et version d'une FDS : étiquettes par ordre de confiance ; parmi les dates de révision trouvées, la plus récente
// (« Version : N°2 (29/01/2020)   Révision : N°6 (18/03/2019) »), jamais une date « remplace » ni une date d'impression si une autre existe
function fdsRevision(lignes0, F) {
  const lignes = lignes0.slice(); const anglais = fdsEstAnglais(F); const fdsD = (x) => fdsDate(x, { anglais });
  const N = Math.min(F.length, 400); const cands = []; let version = '';
  const vNorm = (v) => String(v || '').replace(/\s+/g, '').replace(/,/g, '.').replace(/^0+(?=\d)/, (z) => z).slice(0, 20);
  const ajoute = (d, rang) => { if (d && (typeof dateRevOk !== 'function' || dateRevOk(d))) cands.push({ d, rang }); };
  const apres = (i, idx, n = 40) => lignes[i].slice(idx, idx + n);
  for (let i = 0; i < N; i += 1) {
    const blanc = (t) => t.replace(/\b(?:remplace|supersedes|replaces|version precedente|previous version|date de (?:la )?premiere|date de derniere parution)[^]*?(?=\s{3,}|$)/g, (z) => ' '.repeat(z.length));
    const f = blanc(F[i]); if (!f.trim()) continue; lignes[i] = lignes[i].split('').map((c, k) => (f[k] === ' ' && F[i][k] !== ' ' ? ' ' : c)).join('');
    let m;
    // « Version 8.1 (08-09-2025) » (Quick-FDS), « Fiche (signalétique) du 13/9/2022, révision 5 »
    if ((m = /\bversion\s*(?:n\s*[°o]|no\.?)?\s*[:.]?\s*(\d{1,3}(?:\s*[.,]\s*\d{1,3}){0,2})\s*\((\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})\)/.exec(f))) { ajoute(fdsD(m[2]), 1); if (!version) version = vNorm(m[1]); }
    if ((m = /\b(?:fiche(?: signaletique| de donnees de securite)?|fds|sds) du\s+(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})(?:\s*,\s*revision\s*(?:n\s*[°o])?\s*(\d{1,3}(?:[.,]\d{1,3})?))?/.exec(f))) { ajoute(fdsD(m[1]), 1); if (m[2] && !version) version = vNorm(m[2]); }
    // « Révisée le / version du : 25.02.2024 / 0013 »
    if ((m = /revise(?:e)? le\s*\/\s*version du\s*:?\s*(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})\s*\/\s*(\w{1,8})/.exec(f))) { ajoute(fdsD(m[1]), 1); if (!version) version = m[2]; }
    // étiquettes de révision (même ligne ou ligne suivante)
    const libs = [[/date de (?:la )?(?:revision|mise a jour|modification)|revise(?:e)? le|revue le|derniere revision|mise a jour le|date revision|revision date|date of revision|last revised|date de compilation\/revision/, 1],
      [/(?:^|\s)revision\s*(?:du|le)?\s*[:.]?(?!\s*n\s*[°o])/, 1], [/(?:^|\s)revision\s*:?\s*n\s*[°o]\s*\d+\s*\(/, 1],
      [/date d'(?:edition|emission|etablissement)|date de (?:creation|publication|l'edition|parution)|edite(?:e)? le|etablie? le|issue date|date of issue|date d'impression|imprime(?:e)? le|print(?:ing)? date|^\s*date\s*[:.]/, 2]];
    for (const [re, rang] of libs) { const r = new RegExp(re.source, 'g'); while ((m = r.exec(f))) { const rg = /impression|imprime|print/.test(m[0]) ? 3 : rang; const s = apres(i, m.index + m[0].length); const d = fdsD(s) || (!/\d/.test(s) && i + 1 < lignes.length ? fdsD(lignes[i + 1].slice(0, 40)) : null); ajoute(d, rg); if (!m[0].length) r.lastIndex += 1; } }
    // « Date de   : 10.09.2020 » puis « Compilation/Révision » (étiquette coupée sur deux lignes)
    if (/^\s*date de\s*:/.test(f) && i + 1 < N && /compilation|revision|mise a jour/.test(F[i + 1])) ajoute(fdsD(lignes[i]), 1);
    // version : « Version : 4.0 », « Version   : 1 . 1 », « Version CLP : N°5 », « Numéro de révision 3 », « Révision : 5 », « Rev. No. 2 »
    if (!version && (m = /(?<!remplace\s(?:la\s)?)\b(?:version|numero de (?:la )?(?:revision|version)|revision n(?:umero)?|n° de revision|rev\.?\s*no\.?)(?:\s*clp)?\s*(?:n\s*[°o]\.?|no\.?)?\s*[:.]?\s*(?:n\s*[°o]\s*)?(\d{1,3}(?:\s*[.,]\s*\d{1,3}){0,3})\b(?!\s*[/.-]\s*\d{1,2}[/.-])/.exec(f))) version = vNorm(m[1]);
  }
  // tableau d'en-tête : « Version   Date de révision:   … » puis « 4.4   06.06.2023   … » (valeurs dans la colonne de l'étiquette)
  for (let i = 0; i + 1 < Math.min(F.length, 120); i += 1) {
    const cl = lignes[i].split(/\s{3,}/).map((x) => plier(x).trim()); if (cl.length < 2 || !cl.some((x) => /^version\b|revision/.test(x))) continue;
    const vl = lignes[i + 1].split(/\s{3,}/).map((x) => x.trim()); if (vl.length < 2) continue;
    cl.forEach((c, k) => { const v = vl[k] || ''; if (/^version\b/.test(c) && !version && /^\d{1,3}(?:[.,]\d{1,3}){0,2}$/.test(v)) version = vNorm(v); if (/date de revision|revision date/.test(c)) ajoute(fdsD(v), 1); });
  }
  const meilleur = Math.min(...cands.map((x) => x.rang), 9); const date = cands.filter((x) => x.rang === meilleur).map((x) => x.d).sort().pop() || '';
  return { date, version: version.replace(/\.0+$/, (z) => (/\./.test(version.slice(0, -z.length)) ? '' : z)) };
}
// premiers secours (rubrique 4.1) : « Inhalation : … ; Peau : … ; Yeux : … ; Ingestion : … » (première phrase de chaque voie)
const FDS_VOIES = [['Inhalation', /inhalation|inhal/], ['Peau', /contact (?:avec la |cutane)|(?:^|\s)peau\b|skin/], ['Yeux', /contact (?:avec les |oculaire)|(?:^|\s)yeux\b|\beyes?\b/], ['Ingestion', /ingestion|ingere|swallow/]];
function fdsSecours(lignes, F, z, repete) {
  if (!z) return ''; const vus = {}; let cur = null; const ord = [];
  for (let i = z.a + 1; i < z.b; i += 1) {
    if (repete(i)) continue; const f = F[i]; const x = lignes[i].trim(); if (!x) continue; if (/^\s*4\s*\.\s*[2-9]\b/.test(f)) break;
    const v = FDS_VOIES.find(([, re]) => re.test(f.slice(0, 60)) && (/:/.test(f.slice(0, 70)) || /^\s*(?:apres |en cas d.|after |if )/.test(f) || f.length < 45));
    if (v && !vus[v[0]]) { cur = v[0]; ord.push(cur); const t = x.replace(/^[^:]{0,70}:\s*/, ''); vus[cur] = t && t !== x || !/:/.test(x) ? (t === x && f.length < 45 ? '' : t) : ''; continue; }
    if (cur && vus[cur].length < 200) vus[cur] = `${vus[cur]} ${x}`.trim();
  }
  const phrase = (t) => { const s = t.replace(/\s+/g, ' ').trim(); const m = /^(.{20,220}?[.!])(?:\s|$)/.exec(s); return (m ? m[1] : s.slice(0, 220)).trim(); };
  const L = ord.filter((k) => vus[k]).map((k) => `${k} : ${phrase(vus[k])}`);
  if (L.length) return L.join(' ; ');
  const t = []; for (let i = z.a + 1; i < z.b && t.join(' ').length < 300; i += 1) { if (!repete(i) && lignes[i].trim()) t.push(lignes[i].trim()); }
  const s = t.join(' ').replace(/\s+/g, ' ').trim(); return FDS_RIEN.test(plier(s)) ? '' : s.slice(0, 300);
}
// composition (rubrique 3) : chaque n° CAS est une substance ; son nom est sur la même ligne, juste avant ou juste après (mise en page en blocs),
// sa concentration dans le bloc (« 5 - 10 % », « >15,0-<=30,0 », « 2.5 <= x % < 10 »)
const FDS_CODE_CELL = /^(?:index|cas|ce|ec|einecs|elincs|reach|n°|no\b|numero|nr\.?|enregistrement|registration|ghs\d|sgh\d|wng|dgr|nota|\(?m ?=|eta|ate|oral|dermique|inhalatoire|h\d{3}|euh\d|\d[\d\s.,%<>=≤≥x-]*$)|(?:acute tox|skin (?:corr|irrit|sens)|eye (?:dam|irrit)|aquatic|flam\.?\s?liq|flam\.?\s?sol|flam\.?\s?gas|ox\.?\s?(?:liq|sol)|stot|met\.?\s?corr|resp\.?\s?sens|carc\.|muta\.|repr\.|asp\.?\s?tox|org\.?\s?perox|press\.?\s?gas|aerosol \d|h\d{3}|cat(?:egorie|egory)?\.?\s?\d)/;
const FDS_ENTETE_CELL = /^(?:identification|classification|nom(?: chimique)?|substance|composant|composition|concentration|teneur|%|description|melange|mixture|composants?|informations?|indications?|ingredients?|identite|chemical name|name|limites|remarque|note|n°|description|reglement|regulation|svhc|voir|cf\.|selon)\b/;
const FDS_PC_RE = /((?:[<>≤≥]=?\s*|(?:\d+(?:[.,]\d+)?\s*(?:<=?|≤)\s*)?x\s*%?\s*(?:<=?|≤)\s*)?\d+(?:[.,]\d+)?\s*(?:%\s*)?(?:(?:-|–|à|a|to)\s*(?:[<>≤≥]=?\s*)?\d+(?:[.,]\d+)?)?|(?:\d+(?:[.,]\d+)?\s*(?:<=?|≤)\s*)x\s*%?\s*(?:<|≤|<=)\s*\d+(?:[.,]\d+)?)\s*%?/;
// 0.90.0-alpha.1 (audit M-M11) : le n° CAS espacé peut être suivi de sa concentration (« 1310 - 73 - 2   10 - 20 % ») — seul un chiffre collé
// ou un autre groupe « - n » (n° INDEX) l'écarte
const fdsCasNorm = (l) => String(l || '').replace(/(?<![\d-]\s*)(\d{2,7})\s*-\s*(\d{2})\s*-\s*(\d)(?!\d)(?!\s*-\s*\d)/g, '$1-$2-$3');
function fdsComposition(lignes0, F0, z, repete) {
  if (!z) return '';
  // 0.84.0-alpha.1 (contrôle sur les documents de l'exploitation) : n° CAS écrits avec des espaces (« 16731 - 55 - 8 ») ; un n° INDEX
  // (« 016-094-00-1 ») n'est jamais pris pour un n° CAS (motifs bornés par (?<![\d-]) … (?![\d-]))
  const lignes = lignes0.map(fdsCasNorm); const F = lignes.map((x) => plier(x)); const bloc = []; let pctTete = false;
  for (let i = z.a + 1; i < z.b; i += 1) { if (repete(i) || /^\s*\(suite/.test(F[i])) continue; if (/^\s*3\s*\.\s*1\b.*(?:non applicable|not applicable)/.test(F[i])) continue; bloc.push(i); if (/(?:^|\s)%(?:\s|$)|concentration|teneur/.test(F[i]) && !/\d-\d{2}-\d/.test(F[i])) pctTete = true; }
  const cellules = (i) => lignes[i].split(/\s{3,}|\s*;\s+/).map((x) => x.trim()).filter(Boolean);
  const sansLib = (c) => String(c).replace(/^[-–:•·\s]+/, '').replace(/^(?:nom(?: chimique| de la substance)?|substance|identite(?: chimique)?|composant|chemical name|name)\s*[:.]\s*/i, '');
  const estNom = (c) => { const f = plier(sansLib(c)); if (!/[a-z]{3}/.test(f) || f.length > 120) return false; if (FDS_CODE_CELL.test(f) || FDS_ENTETE_CELL.test(f)) return false; if (/:/.test(f) || /^\d+\s*\.\s*\d/.test(f) || /\d{2,7}-\d{2}-\d/.test(f) || /\d{3,4}\/\d{4}|rubrique|section \d|texte integral|full text|\bvoir\b|\bsee\b|^contenu|observations|^type\b|facteur m|m factor|quantite|^limite|^\(\d\)|substance (?:classee|consideree)|^classification/.test(f)) return false; if (/^(?:skin|eye|acute|aquatic|flam|ox|stot|tox|corr|irrit|dam|chronic|liq|sol|sens)\b/.test(f)) return false; return true; };
  const casL = bloc.filter((i) => /(?<![\d-])\d{2,7}-\d{2}-\d(?![\d-])/.test(lignes[i]));
  if (!casL.length) return '';
  // orientation : nom avant le n° CAS (le plus courant) ou après (blocs « INDEX / CAS / EC / REACH » puis le nom)
  const nomAvant = (k) => { for (let j = bloc.indexOf(casL[k]) - 1, n = 0; j >= 0 && n < 3; j -= 1, n += 1) { const i = bloc[j]; if (k > 0 && i <= casL[k - 1]) break; const c = cellules(i).find(estNom); if (c) return { i, c: sansLib(c) }; } return null; };
  const nomApres = (k) => { const lim = k + 1 < casL.length ? casL[k + 1] : Infinity; for (let j = bloc.indexOf(casL[k]) + 1, n = 0; j < bloc.length && n < 6; j += 1, n += 1) { const i = bloc[j]; if (i >= lim) break; const c = cellules(i).find(estNom); if (c) return { i, c: sansLib(c) }; } return null; };
  const memeLigne = (i) => { const cs = cellules(i); const k = cs.findIndex((x) => /(?<![\d-])\d{2,7}-\d{2}-\d(?![\d-])/.test(x)); const avant = lignes[i].slice(0, lignes[i].search(/(?<![\d-])\d{2,7}-\d{2}-\d(?![\d-])/)).replace(/\(?\s*(?:n\s*[°o]?\s*)?cas\s*(?:n\s*[°o])?\)?\s*:?\s*$/i, '').trim(); const c0 = avant.split(/\s{3,}/).filter(Boolean)[0]; if (c0 && estNom(c0)) return sansLib(c0); const c1 = cs.slice(k + 1).find(estNom); return c1 ? sansLib(c1) : null; };
  const premier = casL[0]; const ap = !memeLigne(premier) && !nomAvant(0) && !!nomApres(0);
  const L = []; const pris = new Set();
  casL.forEach((i, k) => {
    let nom = memeLigne(i); let ni = i;
    if (!nom) { const r = ap ? nomApres(k) : nomAvant(k) || nomApres(k); if (r && !pris.has(r.i)) { nom = r.c; ni = r.i; } }
    if (!nom) return; pris.add(ni);
    nom = nom.replace(/^[-–:•·\s]+/, '').replace(/^(?:nom(?: chimique| de la substance)?|substance|identite(?: chimique)?|composant)\s*[:.]\s*/i, '').replace(/[:;,\-–\s]+$/, '').trim();
    const zone = []; const d = Math.min(i, ni); const f2 = Math.max(i, ni); for (let j = d - (ap ? 1 : 0); j <= f2 + 1 && j < lignes.length; j += 1) if (j >= 0 && (j === i || j === ni || (j > d && j < f2) || j === i - 1 && ap)) zone.push(lignes[j]);
    let pc = null; let note = 0; [lignes[i], ...zone].forEach((t) => { const s0 = t.replace(/\b01-\d{10}-\d{2}(?:-[\dx]{4})?\b|\beta\s*=.*$|\bate\s*=.*$|\b\d+(?:[.,]\d+)?\s*mg\/(?:kg|l)\b|(?<![\d-])\d{2,7}-\d{2}-\d(?![\d-])|\b\d{3}-\d{3}-\d\b|\b\d{3}-\d{3}-\d{2}-\d\b|\bH\d{3}\b|\bEUH\d{3}\b|\b(?:cat(?:egorie)?\.?)\s?\d\w?|\b\d[A-C]\b|\b[CM]\s*[≥>=<≤]+\s*\d+(?:[.,]\d+)?\s*%?|\([^)]*\)/gi, ' ');
      for (const m of s0.matchAll(new RegExp(FDS_PC_RE.source, 'g'))) { const z = m[0]; if (!/\d/.test(m[1] || '')) continue; const deux = (z.match(/\d+(?:[.,]\d+)?/g) || []).length >= 2;
        const n = /x/i.test(z) && deux ? 4 : deux && /%/.test(z) ? 3 : deux && pctTete && /[-–<>≤≥]/.test(z) ? 2 : /[<>≤≥]/.test(z) && /%/.test(z) ? 2 : /%/.test(z) ? 1 : 0;
        if (n > note) { note = n; pc = m[1].replace(/\s+/g, ' ').replace(/\s*%\s*/g, ' ').trim(); } } });
    const cle = plier(nom); if (L.some((x) => plier(x.nom) === cle)) return;
    L.push({ nom: /^[A-ZÀ-Ý0-9 ,.'()\-–]+$/.test(nom) && nom.length > 4 ? nom.charAt(0) + nom.slice(1).toLowerCase() : nom, pc });
  });
  return L.slice(0, 8).map((x) => `${x.nom}${x.pc ? ` (${x.pc} %)` : ''}`).join(', ');
}
