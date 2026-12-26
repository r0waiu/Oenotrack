/* ============ JEU D'EXEMPLE ENRICHI « MAISON À DEUX VIGNOBLES » (0.132.0-alpha.1) ============
   Le jeu d'exemple d'origine (35-seed.js : la maison champenoise) complété par un second vignoble en Val de Loire (chai à Saumur) et
   par un exemple de chaque grande fonction : vinification en rouge, blanc sec, liquoreux par tries, cuve close, mutage, chaîne des
   flacons (emplacements, remuage partiel, dégorgement détaillé, remise en cercle, habillage, mise en carton), laboratoire et dégustation, hygiène et
   maintenance, documents et déclarations.
   - exempleEnrichir(db) reçoit la base de sampleDb0() et lui AJOUTE des données (rien de l'exemple d'origine n'est modifié ni retiré) ;
   - tout passe par les fonctions du moteur (comme l'interface) ; seuls les réglages simples et les horodatages sont posés à la main ;
   - données fictives ; dates et heures écrites en dur (même jeu sur tous les appareils, quel que soit le jour). */
const EXEMPLE_MAINTENANT = '2026-12-15T09:00:00.000Z';
const EXEMPLE_JOUR = '2026-12-15';
// même gestion des identifiants que sampleDb() : sans marque d'appareil
function exempleDb() { const s = NID_SUFFIXE; NID_SUFFIXE = ''; const q = quaiAppareil(); quaiAppareilPoser(null); try { return exempleEnrichir(sampleDb0()); } finally { NID_SUFFIXE = s; quaiAppareilPoser(q); } }
// Le jeu que l'application ouvre : les données déjà construites (35c-exemple-donnees.js, écrit par tools/exemple-donnees.cjs), relues en
// quelques millisecondes — construire le jeu opération par opération prend plusieurs secondes sur un téléphone. Seuls les champs datés du
// jour (EXEMPLE_JOURS) et ceux qui portent la version (EXEMPLE_VERSIONS) sont posés à l'ouverture : exempleDonnees() rend alors exactement
// exempleDb() (contrôlé par les tests du moteur). Sans données embarquées, le jeu est construit.
function exempleDonnees() {
  if (typeof EXEMPLE_TXT === 'undefined' || !EXEMPLE_TXT) return exempleDb();
  const d = {}; Object.keys(EXEMPLE_TXT).forEach((k) => { d[k] = JSON.parse(EXEMPLE_TXT[k]); });
  const poser = (chemin, v) => { const K = chemin.split('.'); let o = d; for (let i = 0; i < K.length - 1; i++) { o = o == null ? o : o[K[i]]; } if (o != null && K[K.length - 1] in o) o[K[K.length - 1]] = v; };
  const jour = todayISO(); EXEMPLE_JOURS.forEach((c) => poser(c, jour)); EXEMPLE_VERSIONS.forEach((c) => poser(c, APP_VERSION)); EXEMPLE_VERSIONS_NUM.forEach((c) => poser(c, APP_NUM));
  return d;
}
// 0.137.0-alpha.1 : documents joints fictifs du jeu d'exemple — les métadonnées sont dans la base (db.docs), les fichiers sont des PDF
// fictifs écrits sur l'appareil à l'ouverture du jeu d'exemple (exempleDocOctets, rangés par l'interface : exempleDocsPoser)
const EXEMPLE_DOCS = [
  { id: 'docex-fds-sk', nom: 'FDS métabisulfite de potassium (exemple fictif).pdf', cat: 'fds', date: '2026-08-03', revision: '2025-06-12',
    lignes: ['Fiche de données de sécurité — Métabisulfite de potassium', 'Rubrique 1 : produit œnologique, fournisseur fictif.', 'Rubrique 2 : H302 Nocif en cas d’ingestion. H318 Provoque des lésions oculaires graves.', 'Rubrique 8 : gants, lunettes de protection.', 'Révision du 12/06/2025.'] },
  { id: 'docex-ft-lev', nom: 'Fiche technique levure (exemple fictif).pdf', cat: 'ft', date: '2026-08-03',
    lignes: ['Fiche technique — Levure sèche active de fermentation primaire', 'Dose conseillée : 20 g/hL, réhydratation dans dix fois son poids d’eau à 37 °C.', 'Conservation : au frais et au sec.'] },
  { id: 'docex-fds-meche', nom: 'FDS mèches de soufre (exemple fictif).pdf', cat: 'fds', date: '2026-11-02', revision: '2024-03-15',
    lignes: ['Fiche de données de sécurité — Mèches de soufre (disques 5 g)', 'Rubrique 2 : H315 Provoque une irritation cutanée.', 'Rubrique 7 : stocker au sec, à l’écart de toute flamme.', 'Révision du 15/03/2024.'] },
  { id: 'docex-ticket', nom: 'Ticket de pesée BP-S-0921 (exemple fictif).pdf', cat: 'bon', date: '2026-09-21',
    lignes: ['Ticket de pesée — Chai de Saumur', 'Le 21/09/2026 à 08:30 — Chenin, parcelle Les Perrières (Crémant de Loire).', 'Poids brut 2 365 kg, tare 165 kg, poids net 2 200 kg. TAP 9,6 % vol.'] },
  { id: 'docex-jauge', nom: 'Certificat de jaugeage Cuve S3 (exemple fictif).pdf', cat: 'verification', date: '2026-08-03',
    lignes: ['Certificat de jaugeage n° R.X1.26.00042', 'Cuve S3, inox, capacité 1 500 L.', 'Vérification du 15/07/2026 par un vérificateur agréé (fictif).'] },
  { id: 'docex-ordre', nom: 'Ordre de fabrication mises d’automne (exemple fictif).pdf', cat: 'ordre', date: '2026-11-20',
    lignes: ['Ordre de fabrication — Mises d’automne, chai de Saumur', 'Rouge 2025 (Cuve S4), blanc sec 2026 (Cuve S7), cuve close (CC1).', 'Bouchage, capsules, gaz et contrôles selon la fiche de chantier.'] }];
// PDF d'une page (police Helvetica, codage WinAnsi), sans contenu actif : octets identiques sur tous les appareils
function exempleDocOctets(id) {
  const d = EXEMPLE_DOCS.find((x) => x.id === id); if (!d) return new Uint8Array(0);
  const W = { '’': 0x92, 'œ': 0x9c, 'Œ': 0x8c, '—': 0x97, '–': 0x96, '…': 0x85, '€': 0x80 };
  const octets = (t) => { const o = []; for (const ch of String(t)) { const c = ch.codePointAt(0); if (W[ch]) o.push(W[ch]); else if (c < 256) o.push(c); else o.push(63); } return o; };
  const texte = (t) => octets(t).map((c) => (c === 40 || c === 41 || c === 92 ? `\\${String.fromCharCode(c)}` : String.fromCharCode(c))).join('');
  const L = ['EXEMPLE FICTIF — document du jeu d’exemple d’Œnotrack', ...d.lignes];
  let flux = 'BT\n/F1 13 Tf\n56 780 Td\n'; L.forEach((l, i) => { flux += `${i === 1 ? '/F2 11 Tf\n' : ''}(${texte(l)}) Tj\n0 -22 Td\n`; }); flux += 'ET\n';
  const objets = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    `<< /Length ${flux.length} >>\nstream\n${flux}endstream`];
  let s = '%PDF-1.4\n'; const pos = [];
  objets.forEach((o, i) => { pos.push(s.length); s += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = s.length; s += `xref\n0 ${objets.length + 1}\n0000000000 65535 f \n${pos.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objets.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
  const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i += 1) out[i] = s.charCodeAt(i) & 255; return out;
}
function exempleEnrichir(base) {
  const T0 = EXEMPLE_MAINTENANT;
  // l'état rejoué est gardé en mémoire par objet « base » (getR) : après chaque modification faite sur place, la suite travaille sur un
  // nouvel objet (mêmes collections), comme l'interface qui copie la base à chaque action ; l'objet reçu est remis à jour à la fin
  let db = { ...base };
  const must = (r, quoi) => { if (!r || !r.ok) throw new Error(`Jeu d’exemple enrichi${quoi ? ` (${quoi})` : ''} : ${(r && r.msg) || 'échec'}`); db = { ...db }; return r; };
  // horodatages posés par le moteur avec l'heure de l'appareil : ramenés à une heure fixe
  const fige = (o, quand) => { if (o && typeof o === 'object') ['le', 'maj', 'creeLe', 'clotureLe', 'codeLe'].forEach((k) => { if (typeof o[k] === 'string' && o[k]) o[k] = k === 'creeLe' ? String(quand || T0).slice(0, 10) : (quand || T0); }); return o; };
  // de même pour un élément et tout ce qu'il contient (séance de dégustation et ses fiches, chantier et ses cuvées…)
  const figeTout = (o, quand) => { if (Array.isArray(o)) o.forEach((x) => figeTout(x, quand)); else if (o && typeof o === 'object') { fige(o, quand); Object.keys(o).forEach((k) => figeTout(o[k], quand)); } return o; };
  const dernier = (L) => L[L.length - 1];
  // repères de l'exemple d'origine, retrouvés par leur nom ou leur code
  const trouve = (L, test, quoi) => { const x = (L || []).find(test); if (!x) throw new Error(`Jeu d’exemple enrichi : ${quoi} introuvable`); return x; };
  const ct = (nom) => trouve(db.contenants, (c) => c.nom === nom, `contenant ${nom}`).id;
  const lotDe = (code) => trouve(db.lots, (l) => l.code === code, `lot ${code}`).id;
  const pr = (nom) => trouve(db.produits, (p) => p.nom === nom, `produit ${nom}`).id;
  const ar = (numLot) => trouve(db.arrivages, (a) => a.numLot === numLot, `arrivage ${numLot}`).id;
  const cru = (nom) => trouve(db.crus, (c) => c.nom === nom, `cru ${nom}`).id;
  const opr = (prenom) => trouve(db.operateurs, (o) => o.prenom === prenom, `opérateur ${prenom}`).id;
  const apt = (nom) => trouve(db.apporteurs, (a) => a.nom === nom, `partenaire ${nom}`).id;
  const app = (refId) => trouve(db.lists.appellations, (a) => a.ref && a.ref.id === refId, `appellation ${refId}`).id;
  const ln = (produit, numLot, qty) => ({ produitId: pr(produit), arrivageId: ar(numLot), qty });
  const por = (code, cont, date) => { const lid = lotDe(code); const cid = ct(cont); return trouve(Object.values(replay(db, date).portions), (p) => p.lotId === lid && p.contenantId === cid && p.vol > 0.01, `cuve ${code} / ${cont}`); };
  // champs d'origine du formulaire d'une opération (durée, relevés…) : mêmes valeurs que saisies à l'écran
  const champs = (catId, fv) => champsValeurs(formulaireDe(db, catId).perso, fv, {});
  const S = (spec, quoi) => must(opSave(db, spec), quoi || `${spec.type} du ${spec.date}`).op;

  /* ===== 1. Vignoble : deux vignobles (Champagne, Val de Loire), appellations, parcelles ===== */
  must(profilEnregistrer(db, { regions: ['champagne', 'loire'], types: ['effervescent', 'blanc', 'rouge', 'doux', 'cuve_close'], typesAuto: false }, ''), 'vignoble');
  db.settings.profilViticole.le = EXEMPLE_JOUR;
  ['champagne:champagne', 'loire:saumur-champigny', 'loire:saumur', 'loire:coteaux du layon'].forEach((id) => must(vignobleAppellationAjouter(db, id, ''), `appellation ${id}`));
  db.settings.profilViticole.le = EXEMPLE_JOUR;
  const APP = { champ: app('champagne:champagne'), sc: app('loire:saumur-champigny'), sau: app('loire:saumur'), lay: app('loire:coteaux du layon') };
  // parcelles champenoises de l'exemple d'origine rattachées à l'appellation Champagne
  db.parcelles.slice().forEach((p) => must(parcelleSave(db, { ...p, appellationId: APP.champ }, p.id), `parcelle ${p.nom}`));
  must(apporteurSave(db, { nom: 'Domaine des Tuffeaux (fictif)', commune: 'Parnay', crusDefaut: [cru('Parnay')], cruAuto: true, notes: 'Vignes du chai de Saumur (exemple fictif)' }), 'partenaire');
  const TUF = apt('Domaine des Tuffeaux (fictif)');
  const PARC = {};
  [['poy', 'Clos des Hirondelles', 'Parnay', 'Les Hirondelles', 'AK 58', 120, 'cab_franc', '1992', APP.sc],
    ['riv', 'Les Rivières Hautes', 'Turquant', 'Les Rivières', 'B 412', 85, 'cab_franc', '2006', APP.sc],
    ['bre', 'La Butte aux Moulins', 'Montsoreau', 'Les Moulins', 'AD 77', 96, 'chenin', '1984', APP.sau],
    ['lay', 'Coteau des Brumes', 'Beaulieu-sur-Layon', 'Les Brumes', 'ZC 31', 64, 'chenin', '1971', APP.lay]]
    .forEach(([k, nom, commune, lieuDit, cadastre, surface, cepageId, annee, appellationId]) => { PARC[k] = must(parcelleSave(db, { nom, cruId: cru(commune), lieuDit, cadastre, surface, cepageId, annee, apporteurId: TUF, appellationId }), `parcelle ${nom}`).id; });

  // parcelle en complantation : deux cépages vendangés ensemble (proportions non connues, comptées à parts égales)
  const CAB_SAUV = trouve(db.lists.cepages, (c) => /cabernet.sauvignon/i.test(c.label), 'cépage Cabernet-Sauvignon').id;
  PARC.vv = must(parcelleSave(db, { nom: 'Les Vieilles Vignes', cruId: cru('Turquant'), lieuDit: 'Les Vignes Hautes', cadastre: 'B 87', surface: 22, cepageId: 'cab_franc', cepages: ['cab_franc', CAB_SAUV], annee: '1958', apporteurId: TUF, appellationId: APP.sc }), 'parcelle en complantation').id;

  /* ===== Réglages de la maison : identité, documents expérimentaux, codification, seuils du suivi ===== */
  must(entrepriseSet(db, { nom: 'Maison Morel & Fils (exemple fictif)', adresse: '12 avenue des Essais, 51200 Épernay', statuts: ['recoltant', 'negociant'] }), 'société');
  must(entrepriseIdentifiantSet(db, 'evv', 'FR5100000099'), 'EVV'); must(entrepriseIdentifiantSet(db, 'accise', 'FR012345E6789'), 'accise'); must(entrepriseIdentifiantSet(db, 'recoltant', '00000'), 'n° de récoltant');
  // documents réglementaires expérimentaux : activés dans l'exemple (à vérifier avant tout envoi réel)
  ['drm', 'declarationsTirage', 'titresMouvement', 'remiseCercle', 'transvasage'].forEach((id) => must(docExpSet(db, id, true, ''), `document ${id}`));
  db.settings.experimental.le = T0;
  // codification des lots : une règle en vigueur (mises en carton : EXP + année + compteur), une règle à venir (lots de tirage de 2027)
  const anneeCompteur = (lettres, chiffres, raz) => [{ type: 'texte', valeur: lettres }, { type: 'date', champ: 'annee', chiffres: 2, encodage: 'chiffres' }, { type: 'sep', valeur: '-' }, { type: 'compteur', chiffres, alphabet: 'num', raz, depart: 1, pas: 1 }];
  must(codifVersionSet(db, 'expedition', { des: '2026-11-01', note: 'Cartons expédiés : EXP, année, n° d’ordre de la campagne.', briques: anneeCompteur('EXP', 3, 'campagne') }, { par: '', le: '2026-10-28T09:00:00.000Z' }), 'règle de codification des cartons');
  must(codifVersionSet(db, 'tirage', { des: '2027-01-01', note: 'Lots de tirage à partir de 2027 : T, année, n° d’ordre.', briques: anneeCompteur('T', 2, 'annee') }, { par: '', le: '2026-12-12T09:00:00.000Z' }), 'règle de codification des tirages');
  // seuils du suivi de la cuverie et de « Ma journée » (communs à l'équipe)
  must(suiviSeuilsSet(db, { releveJours: 2, ouillageJours: 10, ouillageRetard: 21, analysesJours: 30, analysesAncien: 90 }, '', T0), 'seuils du suivi');

  /* ===== 2. Site « Chai de Saumur » : contenants, zones du plan, fût, belon, contenant masqué ===== */
  must(siteSave(db, { nom: 'Chai de Saumur', adresse: 'Route des Coteaux, Saumur · vins tranquilles du Val de Loire' }), 'site'); const SAU = dernier(db.sites).id;
  const CS = {};
  const cont = (k, nom, type, matiere, annee, volMax, x) => { CS[k] = must(contSave(db, { nom, type, matiere, annee, volMax, statut: 'actif', siteId: SAU, ...(x || {}) }), `contenant ${nom}`).id; };
  cont('s1', 'Cuve S1', 'cuve', 'inox', 2019, 6000); cont('s2', 'Cuve S2', 'cuve', 'inox', 2019, 4000); cont('s3', 'Cuve S3', 'cuve', 'inox', 2021, 1500); cont('s4', 'Cuve S4', 'cuve', 'beton', 2008, 2500);
  cont('s5', 'Cuve S5', 'cuve', 'inox', 2021, 4000); cont('s6', 'Cuve S6', 'cuve', 'inox', 2023, 1200); cont('s7', 'Cuve S7', 'cuve', 'inox', 2023, 4000); cont('s8', 'Cuve S8', 'cuve', 'inox', 2023, 4000);
  cont('cc1', 'Cuve close CC1', 'cuve', 'inox', 2024, 2000, { fabricant: 'Chaudronnerie du Saumurois (fictif)', notes: 'Cuve close isobarométrique, 8 bar' });
  cont('bel', 'Belon S', 'belon', 'inox', 2017, 3500, { notes: 'Bac de débourbage sous le pressoir' });
  cont('gv', 'Garde-vin S9', 'cuve', 'inox', 2015, 600, { notes: 'Garde-vin à chapeau flottant : lies et fonds de cuve' });
  const FUT = { essence: 'chene_fr', origine: 'Forêt de Tronçais', chauffe: 'moyenne', grain: 'fin' };
  must(contsCreerLot(db, { type: 'fut', matiere: 'chene', annee: 2024, volMax: 225, statut: 'actif', siteId: SAU, fabricant: 'Tonnellerie des Deux Rives (fictive)', fut: { ...FUT, premierVin: 2024 } }, ['Barrique S01', 'Barrique S02', 'Barrique S03', 'Barrique S04']), 'barriques');
  must(contsCreerLot(db, { type: 'fut', matiere: 'chene', annee: 2026, volMax: 225, statut: 'actif', siteId: SAU, fabricant: 'Tonnellerie des Deux Rives (fictive)', fut: { ...FUT, chauffe: 'legere', premierVin: 2026 } }, ['Barrique S05', 'Barrique S06']), 'barriques neuves');
  ['01', '02', '03', '04', '05', '06'].forEach((n) => { CS[`b${n}`] = ct(`Barrique S${n}`); });
  planAuto(db, SAU, false);
  must(zoneSave(db, SAU, { label: 'Cuverie inox', couleur: '#7C97A8', contenants: [CS.s1, CS.s2, CS.s3, CS.s5, CS.s6, CS.s7, CS.s8, CS.cc1] }), 'zone');
  must(zoneSave(db, SAU, { label: 'Chai à barriques', couleur: '#A9743F', contenants: ['01', '02', '03', '04', '05', '06'].map((n) => CS[`b${n}`]) }), 'zone');
  planAuto(db, SAU, false);
  must(contsPlanMasquer(db, [CS.gv], true), 'contenant masqué');
  // équipe du chai de Saumur
  const OPR = { jm: opr('Julien'), sl: opr('Sophie'), tg: opr('Thomas'), lf: opr('Léa'), cv: opr('Claire') };
  [['hb', 'Hélène', 'Bertin', 'Maître de chai', 'Chai de Saumur'], ['yr', 'Yann', 'Roussel', 'Caviste', 'Chai de Saumur']].forEach(([k, prenom, nom, fonction, notes]) => { OPR[k] = must(operateurSave(db, { prenom, nom, fonction, notes }), 'opérateur').id; fige(operateurDe(db, OPR[k]), '2026-08-01'); });
  const QS = [OPR.hb, OPR.yr];

  /* ===== intrants ajoutés (lots fournisseurs fictifs) ===== */
  must(fournisseurSave(db, { nom: 'Distillerie du Val (fictive)' }), 'fournisseur'); const FO_ALC = dernier(db.fournisseurs).id;
  must(produitSave(db, { nom: 'Alcool neutre vinique 96 %', categorie: 'oeno', unite: 'L', fournisseurId: FO_ALC }), 'alcool'); const P_ALC = dernier(db.produits).id;
  ['conv', 'bio', 'dem'].forEach((q, i) => regleSet(db, P_ALC, q, { autorise: i === 0, doseMax: null }));
  const arrivage = (produitId, numLot, dluo, date, qty) => must(arrivageSave(db, { produitId, numLot, dluo, date, qty }), `arrivage ${numLot}`).id;
  arrivage(P_ALC, 'AN-2608', '', '2026-08-25', 200);
  arrivage(pr('Levure fermentation primaire'), 'LP-1026', '2028-04-30', '2026-09-18', 3000);
  arrivage(pr('Sucre de canne'), 'SUC-2609', '', '2026-09-18', 500);
  arrivage(pr('Bentonite sodique'), 'BEN-4410', '2029-06-30', '2026-09-18', 5000);

  // matériel du chai de Saumur
  const EQ = {};
  [['pressoir', 'Pressoir pneumatique 6 000 kg (Saumur)', 'pressoir'], ['bascule', 'Bascule de quai (Saumur)', 'mesure'], ['pompe', 'Pompe à lobes (Saumur)', 'transfert'], ['froid', 'Groupe de froid (Saumur)', 'froid'], ['mise', 'Monobloc de mise en flacons (Saumur)', 'degorgement']]
    .forEach(([k, label, categorie]) => { EQ[k] = must(equipementSave(db, null, { label, categorie, siteId: SAU, etat: 'service' }), label).id; });
  const an = (date, code, cuve, modeleId, valeurs, x) => must(analyseSave(db, { date, lotId: lotDe(code), contenantId: cuve ? ct(cuve) : '', modeleId, valeurs, ...(x || {}) }), `analyse ${code}`);

  /* ===== 3. Rouge (Cabernet franc, Saumur-Champigny) : pesées, encuvage, cuvaison, écoulage, presse, FML, fûts ===== */
  // pesées du registre : saisies et validées comme dans l'onglet Pressoir (poids brut et tare des caisses, appellation, trie…)
  const pesee = (date, heure, cepageId, kg, parcelle, commune, appellationId, x) => {
    const caisses = Math.round(kg / 20); const tareKg = r2(caisses * 1.5);
    return must(peseeSave(db, { date, heure, cepageId, brutKg: r2(kg + tareKg), tareKg, caisses, etat: 'sain', balanceId: EQ.bascule, qualifId: 'conv', cruId: cru(commune), apporteurId: TUF, parcelleId: PARC[parcelle], appellationId,
      ref: `BP-S-${date.slice(5, 7)}${date.slice(8)}-${heure.replace(':', '')}`, operateurs: [OPR.yr], ...(x || {}) }, null, { par: '', maintenant: `${date}T${heure}:00` }), `pesée du ${date}`).op.id;
  };
  const cf1 = pesee('2026-09-24', '08:20', 'cab_franc', 3000, 'poy', 'Parnay', APP.sc, { tap: 12.6 });
  const cf2 = pesee('2026-09-24', '10:05', 'cab_franc', 1800, 'riv', 'Turquant', APP.sc, { tap: 12.9 });
  const cf3 = pesee('2026-09-24', '10:40', 'cab_franc', 600, 'vv', 'Turquant', APP.sc, { tap: 13.1, complantation: ['cab_franc', CAB_SAUV] });
  must(rougeRendementSet(db, 'cab_franc', 74), 'rendement');
  must(encuvageSave(db, { date: '2026-09-24', heure: '11:30', charges: [{ apportId: cf1, kg: 3000 }, { apportId: cf2, kg: 1800 }, { apportId: cf3, kg: 600 }], contenantId: CS.s1, code: 'VR26-S1', designation: 'Cabernet franc 2026 – Saumur-Champigny', stade: 'maceration', operateurs: QS, notes: 'Vendange éraflée, foulage léger.' }), 'encuvage');
  const releve = (sousType, date, code, cuve, densite, tempC, fv, x) => S({ type: 'suivi', sousType, date, portionId: por(code, cuve, date).id, lignes: [], prepUses: [], motif: (opDef(db, sousType) || {}).label || 'Suivi', densite, tempC, champs: champs(sousType, fv || {}), operateurs: QS, ...(x || {}) });
  S({ type: 'intrant', sousType: 'levurage', date: '2026-09-25', portionId: por('VR26-S1', 'Cuve S1', '2026-09-25').id, lignes: [ln('Levure fermentation primaire', 'LP-1026', 800)], motif: 'Levurage', operateurs: [OPR.hb] });
  releve('remontage', '2026-09-26', 'VR26-S1', 'Cuve S1', 1.086, 21, { oduree: '20', 'oduree:u': 'min', ovolremonte: '40', oaeration: 'À l’air' });
  releve('pigeage', '2026-09-28', 'VR26-S1', 'Cuve S1', 1.051, 26, { oduree: '15', 'oduree:u': 'min', omodepigeage: 'Pneumatique', opassages: '2' });
  releve('remontage', '2026-10-01', 'VR26-S1', 'Cuve S1', 1.012, 27, { oduree: '15', 'oduree:u': 'min', ovolremonte: '30', oaeration: 'Sans aération (fermé)' });
  releve('remontage', '2026-10-04', 'VR26-S1', 'Cuve S1', 0.996, 24, { oduree: '10', 'oduree:u': 'min', ovolremonte: '20', oaeration: 'Sans aération (fermé)' });
  // écoulage (vin de goutte) puis pressurage des marcs (vin de presse) : le volume estimé à l'encuvage est recalé sur les volumes mesurés
  must(ecoulageSave(db, { date: '2026-10-06', heure: '09:00', portionId: por('VR26-S1', 'Cuve S1', '2026-10-06').id, volL: 3280, destId: CS.s2, code: 'GR26-S1', designation: 'Saumur-Champigny 2026 – vin de goutte', operateurs: QS }), 'écoulage');
  must(presseMarcsSave(db, { date: '2026-10-07', heure: '10:30', portionId: por('VR26-S1', 'Cuve S1', '2026-10-07').id, volL: 640, destId: CS.s3, code: 'PR26-S1', designation: 'Saumur-Champigny 2026 – vin de presse', operateurs: QS }), 'pressurage des marcs');
  const etape = (date, code, newStade, x) => S({ type: 'etape', date, lotId: lotDe(code), newStade, operateurs: [OPR.hb], ...(x || {}) });
  etape('2026-10-10', 'GR26-S1', 'fin_fa', { sousType: 'fin_fa' }); etape('2026-10-10', 'PR26-S1', 'fin_fa', { sousType: 'fin_fa' });
  S({ type: 'intrant', sousType: 'ensemencement_fml', date: '2026-10-14', portionId: por('GR26-S1', 'Cuve S2', '2026-10-14').id, lignes: [ln('Bactéries lactiques (FML)', 'BL-2608', 15)], motif: 'Ensemencement bactérien', stade: 'fml', operateurs: [OPR.hb] });
  etape('2026-11-06', 'GR26-S1', 'fin_fml', { sousType: 'fin_fml' });
  S({ type: 'soutirage', date: '2026-11-09', portionId: por('GR26-S1', 'Cuve S2', '2026-11-09').id, destId: CS.s8, volL: 3280, pertes: [{ typeId: 'lies', volL: 70 }], lignes: [ln('Métabisulfite de potassium', 'SK-2609', 130)], equipementIds: [EQ.pompe], stade: 'vin_soutire', operateurs: [OPR.yr] });
  // mise en fût : une cuve vers six barriques, en une saisie (mouvements réunis en un groupe)
  { const gid = groupeNouvelId(db); const p = por('GR26-S1', 'Cuve S8', '2026-11-12');
    must(opsGroupeEnregistrer(db, gid, ['01', '02', '03', '04', '05', '06'].map((n) => ({ titre: `Barrique S${n}`, spec: { type: 'transfert', sousType: 'entonnage', date: '2026-11-12', portionId: p.id, destId: CS[`b${n}`], volL: 222, pertes: [], lignes: [], equipementIds: [EQ.pompe], operateurs: QS, groupe: { action: mouvAction('transfert', 'entonnage') } } }))), 'mise en fût'); }
  etape('2026-11-13', 'GR26-S1', 'elevage');
  releve('elevage_bois', '2026-12-04', 'GR26-S1', 'Barrique S03', undefined, 13, { oniveau: 'Léger creux', oouillage: true, oso2libre: '24' }, { operateurs: [OPR.yr] });
  S({ type: 'transfert', sousType: 'ouillage', date: '2026-12-04', portionId: por('GR26-S1', 'Cuve S8', '2026-12-04').id, destId: CS.b03, volL: 3, pertes: [], lignes: [], operateurs: [OPR.yr] });
  an('2026-10-05', 'VR26-S1', 'Cuve S1', 'm_ferm', { densite: 0.995, temp: 24, sucres: 1.8 }); an('2026-11-05', 'GR26-S1', 'Cuve S2', 'm_fml', { malique: 0.1, av: 0.31, ph: 3.62 });

  // rouge 2025 élevé en cuve béton : stock de départ du chai de Saumur, filtré puis mis en flacons (chantier de mise)
  S({ type: 'reprise', date: '2026-08-01', origine: 'depart', contenantId: CS.s4, volL: 2200, couleur: 'rouge', stade: 'elevage', operateurs: [OPR.hb],
    lotSpec: { code: 'SC25-01', designation: 'Saumur-Champigny 2025 – cuvée du chai', millesime: '2025', type: 'vin_clair', qualifId: 'conv', cepages: { cab_franc: 100 }, crus: { [cru('Parnay')]: 60, [cru('Turquant')]: 40 } } });
  an('2026-11-16', 'SC25-01', 'Cuve S4', 'm_clair', { tav: 12.8, at: 3.4, ph: 3.58, so2t: 62, so2l: 21 });
  S({ type: 'filtration', date: '2026-11-18', portionId: por('SC25-01', 'Cuve S4', '2026-11-18').id, lignes: [ln('Plaques de filtration', 'PLQ-77', 8)], methodeId: 'plaques', equipementIds: ['filtre'], pertes: [{ typeId: 'autre', volL: 46 }], stade: 'vin_filtre',
    champs: champs('filtration', { oseuil: '1,2', oturbav: '6,5', oturbap: '0,9', ointegrite: 'Conforme' }), operateurs: QS });
  must(fournisseurSave(db, { nom: 'Verrerie de l’Authion (fictive)' }), 'fournisseur'); const FO_VER = dernier(db.fournisseurs).id;
  const matiere = (nom, type, caracs, numLot, qty) => { must(produitSave(db, { nom, categorie: 'sec', unite: 'u', fournisseurId: FO_VER, fourniture: { type, caracs } }), nom); const id = dernier(db.produits).id; ['conv', 'bio', 'dem'].forEach((q) => regleSet(db, id, q, { autorise: true, doseMax: null })); return { produitId: id, arrivageId: arrivage(id, numLot, '', '2026-11-10', qty) }; };
  const F_BOU = matiere('Flacon ligérien 75 cl', 'bouteille', { verrier: 'Verrerie de l’Authion (fictive)', format: 'bouteille', teinte: 'feuille morte' }, 'FL-2611', 8000);
  const F_BCH = matiere('Bouchon liège naturel 45 × 24', 'bouchon_mise', { matiere: 'liège naturel', diametre: '24' }, 'BLN-2611', 6000);
  const CHM = must(chantierMiseSave(db, { nom: 'Mises d’automne – chai de Saumur', dateDebut: '2026-11-25', dateFin: '2026-12-08', realisation: 'interne', ligne: { rinceuse: true, tireuse: true, boucheuse: true, capsuleuse: true, inerteur: true, marquage: true, nbBecs: 8, cadenceColsH: 1500 }, notes: 'Rouge 2025, blanc sec 2026 puis cuve close.' }, null, ''), 'chantier de mise').id;
  fige(chantierMise(db, CHM), '2026-11-20T08:00:00.000Z');
  must(miseSave(db, { date: '2026-11-25', heure: '08:15', chantierId: CHM, sources: [{ portionId: por('SC25-01', 'Cuve S4', '2026-11-25').id, volL: 2154 }], formats: [{ format: 'bouteille', nb: 2800 }, { format: 'magnum', nb: 36 }], casse: 6, code: 'SC25-M1', designation: 'Saumur-Champigny 2025',
    bouchage: { type: 'liege_naturel', capsule: 'crd' }, filtration: 'plaques', gaz: ['azote'], fournitures: [F_BOU, F_BCH],
    controles: [{ heure: '08:40', type: 'so2l', mesure: 24, cible: 25 }, { heure: '09:30', type: 'niveau', mesure: 63, cible: 63 }, { heure: '10:15', type: 'o2', mesure: 0.6, cible: 1 }], operateurs: QS }), 'mise du rouge');
  const finiDe = (code) => trouve(db.lotsFinis, (f) => f.code === code, `lot fini ${code}`);
  // habillage ou mise en carton : le code suit la règle de codification en vigueur à cette date, sinon le code donné
  const habiller = (h, quand) => {
    const stade = h.type === 'carton' ? 'expedition' : 'habillage'; let x = h;
    if (codifActif(db, stade, h.date)) { const g = codifGenerer(db, stade, codifCtxHabillage(db, replay(db, h.date), h)); if (g && g.ok && g.code) x = { ...h, code: g.code, codif: codifTrace(g, g.code) }; }
    must(habillageSave(db, x, null, { par: '' }), `habillage ${x.code}`); const e = trouve(db.habillages, (y) => y.code === x.code, x.code); fige(e, quand); return e.id;
  };
  const H_SC = habiller({ type: 'habillage', date: '2026-11-27', heure: '14:00', source: { type: 'fini', id: finiDe('SC25-M1').id }, nb: 1200, code: 'H-SC25-01', designation: 'Saumur-Champigny 2025 – étiquette « Les Hirondelles »', operateurs: [OPR.yr] }, '2026-11-27T16:30:00.000Z');
  habiller({ type: 'carton', date: '2026-11-30', heure: '09:00', source: { type: 'habillage', id: H_SC }, nb: 600, nbCartons: 100, parCarton: 6, destinataire: 'Cave des Halles (client fictif)', ref: 'BL-S-2611-014', code: 'CT-SC25-01', designation: '100 cartons de 6 flacons', operateurs: [OPR.yr] }, '2026-11-30T11:00:00.000Z');

  /* ===== 4. Blanc sec (Chenin, Saumur) : pressurage, débourbage avec lies récupérées, enrichissement, fermentation suivie, collage, filtration, mise ===== */
  const ch1 = pesee('2026-09-28', '08:05', 'chenin', 2800, 'bre', 'Montsoreau', APP.sau, { tap: 11.3 });
  const ch2 = pesee('2026-09-28', '09:40', 'chenin', 2400, 'bre', 'Montsoreau', APP.sau, { tap: 11.5 });
  const presser = (date, code, desig, charges, fractions, marc) => {
    const op = S({ type: 'pressurage', date, equipementId: EQ.pressoir, charges, parentSpec: { code, designation: desig, millesime: '2026', qualifId: 'conv' }, fractions, marc, operateurs: QS }, `pressurage ${code}`);
    must(marcValider(db, op.id, { maintenant: `${date}T${marc.heureFin}:00` }), `marc ${code}`); return op;
  };
  presser('2026-09-28', 'PS26-01', 'Chenin 2026 – pressée Saumur 1', [{ apportId: ch1, kg: 2800 }, { apportId: ch2, kg: 2400 }], [{ fractionId: 'cuvee', volL: 3400, contenantId: CS.bel, code: 'PS26-01-C' }], { heureDebut: '10:15', heureFin: '13:40', tavp: 11.4, bourbesL: 140 });
  // débourbage : les bourbes sont récupérées dans le garde-vin (lot de lies), elles ne quittent pas la cave
  S({ type: 'debourbage', date: '2026-09-29', portionId: por('PS26-01-C', 'Belon S', '2026-09-29').id, destId: CS.s5, volL: 3400, pertes: [{ typeId: 'bourbes', volL: 140, recupId: CS.gv }], lignes: [ln('Enzyme pectolytique', 'ENZ-26-077', 60), ln('Métabisulfite de potassium', 'SK-2609', 160)], equipementIds: [EQ.pompe], stade: 'mout_debourbe', operateurs: QS });
  an('2026-09-29', 'PS26-01-C', 'Cuve S5', 'm_mout', { tap: 11.4, at: 5.6, ph: 3.14, azote: 148 });
  // enrichissement au moût concentré rectifié (tables de chaptalisation) : les valeurs calculées sont gardées avec l'opération
  { const date = '2026-09-30'; const p = por('PS26-01-C', 'Cuve S5', date); const R = replay(db, date); const teneur = liqMcrTeneur(db); const c = enrichCalcul(db, R, { volL: p.vol, tap: 11.4, tav: 12.2, methode: 'mcr', titre: teneur, teneur, regions: lotRegions(db, R, p.lotId) });
    if (!c || c.impossible) throw new Error('Jeu d’exemple enrichi : enrichissement impossible');
    const a3 = (x) => Math.round(num(x) * 1000) / 1000; const mcrL = Math.round(c.liqueurL * 10) / 10;
    const oe = S({ type: 'intrant', sousType: 'enrichissement', date, portionId: p.id, lignes: [ln('MCR (moût concentré rectifié)', 'MCR-2604', mcrL)], motif: 'Enrichissement', operateurs: [OPR.hb],
      enrichissement: { tap: 11.4, tav: 12.2, methodeSaisie: 'mcr', methode: 'mcr', source: 'civc', volL: Math.round(c.volL), volFinalL: Math.round(num(c.volFinalL)), augmentationL: a3(c.augmentationL), mcrL: a3(c.liqueurL), liqueurL: a3(c.liqueurL), teneur: c.teneur, sucreMCR: c.teneur, sucreProduitId: pr('MCR (moût concentré rectifié)') } });
    // 0.204.0-alpha.1 : le volume ajouté porte un identifiant à part — les identifiants suivants du jeu d'exemple ne changent pas
    const aj = db.ops.find((x) => x.id === oe.recalageId); if (aj) { aj.id = `${oe.id}-v`; oe.recalageId = aj.id; db.meta.seq -= 1; } }
  S({ type: 'intrant', sousType: 'levurage', date: '2026-10-01', portionId: por('PS26-01-C', 'Cuve S5', '2026-10-01').id, lignes: [ln('Levure fermentation primaire', 'LP-1026', 650)], motif: 'Levurage', stade: 'fa', operateurs: [OPR.hb] });
  [['2026-10-03', 1.079, 16], ['2026-10-06', 1.054, 17], ['2026-10-10', 1.022, 17.5], ['2026-10-15', 1.003, 16.5], ['2026-10-20', 0.994, 15]].forEach(([date, densite, tempC]) => S({ type: 'suivi', date, portionId: por('PS26-01-C', 'Cuve S5', date).id, lignes: [], prepUses: [], motif: 'Suivi de fermentation', densite, tempC, operateurs: [OPR.yr] }));
  etape('2026-10-22', 'PS26-01-C', 'fin_fa', { sousType: 'fin_fa' });
  // 0.204.0-alpha.1 : la cuve contient aussi les 68,7 L du MCR (audit L4-01)
  S({ type: 'soutirage', date: '2026-10-30', portionId: por('PS26-01-C', 'Cuve S5', '2026-10-30').id, destId: CS.s7, volL: 3328.7, pertes: [{ typeId: 'lies', volL: 128.7 }], lignes: [ln('Métabisulfite de potassium', 'SK-2609', 100)], equipementIds: [EQ.pompe], stade: 'vin_soutire', operateurs: [OPR.yr] });
  an('2026-11-02', 'PS26-01-C', 'Cuve S7', 'm_clair', { tav: 12.1, at: 4.9, ph: 3.21, so2t: 68, so2l: 24, sucres: 1.6 });
  // une partie du vin part en cuve close : sous-lot (nouveau n°) créé au transfert vers une cuve vide
  S({ type: 'transfert', date: '2026-11-04', portionId: por('PS26-01-C', 'Cuve S7', '2026-11-04').id, destId: CS.cc1, volL: 1296, pertes: [], lignes: [], equipementIds: [EQ.pompe], reunion: { cuves: { [CS.cc1]: { reunir: true, code: 'CC26-01' } } }, operateurs: [OPR.yr] });
  must(lotEdit(db, lotDe('CC26-01'), { code: 'CC26-01', designation: 'Chenin 2026 – vin de base pour la cuve close', millesime: '2026' }), 'désignation du sous-lot');
  // collage à la bentonite, puis l'enchaînement proposé (« Ensuite ? ») : soutirage planifié dix jours plus tard, réalisé à la date prévue
  { const date = '2026-11-10'; const p = por('PS26-01-C', 'Cuve S7', date);
    const op = S({ type: 'intrant', sousType: 'collage', date, portionId: p.id, lignes: [ln('Bentonite sodique', 'BEN-4410', 950)], motif: 'Collage', stade: 'vin_colle', operateurs: [OPR.hb],
      champs: champs('collage', { otestproteique: 'Test à la chaleur', oduree: '10', 'oduree:u': 'j', oessai: true, oincorporation: 'Au remontage' }) });
    const prop = trouve(ensuitePropositions(db, 'collage', { date, portionId: p.id }, fcContexte(db, replay(db, date), { date, portionId: p.id })), (x) => x.catId === 'soutirage', 'enchaînement du collage');
    const pv = must(ensuitePlanifier(db, prop, op), 'soutirage planifié').id; fige(db.previsions.find((x) => x.id === pv), date);
    const so = S({ type: 'soutirage', date: prop.date, portionId: por('PS26-01-C', 'Cuve S7', prop.date).id, destId: CS.s5, volL: 1904, pertes: [{ typeId: 'lies', volL: 34 }], lignes: [], equipementIds: [EQ.pompe], operateurs: [OPR.yr] });
    must(previsionStatut(db, pv, 'realisee', so.id), 'soutirage réalisé'); db.previsions.find((x) => x.id === pv).realiseLe = prop.date; }
  // filtration avec destination : le vin filtré est envoyé dans une autre cuve (transfert lié à la filtration)
  S({ type: 'filtration', date: '2026-11-26', portionId: por('PS26-01-C', 'Cuve S5', '2026-11-26').id, lignes: [], methodeId: 'tangentiel', equipementIds: ['tangent'], pertes: [{ typeId: 'autre', volL: 30 }], envoi: { destId: CS.s7 }, stade: 'vin_filtre',
    champs: champs('filtration', { oseuil: '0,45', oturbav: '4,2', oturbap: '0,4', ointegrite: 'Conforme' }), operateurs: QS });
  an('2026-11-30', 'PS26-01-C', 'Cuve S7', 'm_clair', { tav: 12.1, at: 4.8, ph: 3.22, so2t: 82, so2l: 31, sucres: 1.4 });
  must(miseSave(db, { date: '2026-12-03', heure: '08:00', chantierId: CHM, sources: [{ portionId: por('PS26-01-C', 'Cuve S7', '2026-12-03').id, volL: 1840 }], formats: [{ format: 'bouteille', nb: 2400 }, { format: 'bib5', nb: 8 }], casse: 4, code: 'SB26-M1', designation: 'Saumur blanc 2026 – Chenin sec', ddm: '2029-12-31',
    bouchage: { type: 'vis', capsule: '' }, filtration: 'sterilisante', gaz: ['azote'], fournitures: [F_BOU],
    controles: [{ heure: '08:30', type: 'so2l', mesure: 30, cible: 30 }, { heure: '09:15', type: 'volume', mesure: 751, cible: 750 }, { heure: '10:00', type: 'bouchage', action: 'Couple de serrage contrôlé sur 5 flacons : conforme' }], operateurs: QS }), 'mise du blanc');

  /* ===== 5. Liquoreux par tries (Chenin, Coteaux du Layon) : pesées par trie, réunion au versement, arrêt de la fermentation ===== */
  const tr1 = pesee('2026-10-13', '09:10', 'chenin', 700, 'lay', 'Beaulieu-sur-Layon', APP.lay, { trie: 1, sucres: 262, tap: 15.6, etatTrie: 'botrytis' });
  presser('2026-10-13', 'PL26-01', 'Chenin 2026 – Layon, 1re trie', [{ apportId: tr1, kg: 700 }], [{ fractionId: 'cuvee', volL: 330, contenantId: CS.s6, code: 'PL26-01-C' }], { heureDebut: '10:00', heureFin: '13:30', tavp: 15.6, bourbesL: 15 });
  const tr2 = pesee('2026-10-22', '09:30', 'chenin', 600, 'lay', 'Beaulieu-sur-Layon', APP.lay, { trie: 2, sucres: 291, tap: 17.3, etatTrie: 'botrytis' });
  // la 2e trie est versée dans la cuve de la 1re : « Réunir en un seul lot » (n° du lot de cuve saisi)
  { const op = S({ type: 'pressurage', date: '2026-10-22', equipementId: EQ.pressoir, charges: [{ apportId: tr2, kg: 600 }], parentSpec: { code: 'PL26-02', designation: 'Chenin 2026 – Layon, 2e trie', millesime: '2026', qualifId: 'conv' },
      fractions: [{ fractionId: 'cuvee', volL: 270, contenantId: CS.s6, code: 'PL26-02-C' }], marc: { heureDebut: '10:15', heureFin: '13:50', tavp: 17.3, bourbesL: 10 }, reunion: { defaut: 'reunir', cuves: { [CS.s6]: { reunir: true, code: 'CL26-01' } } }, operateurs: QS }, 'pressurage de la 2e trie');
    must(marcValider(db, op.id, { maintenant: '2026-10-22T13:50:00' }), 'marc de la 2e trie'); }
  must(lotEdit(db, lotDe('CL26-01'), { code: 'CL26-01', designation: 'Coteaux du Layon 2026 – tries réunies', millesime: '2026' }), 'désignation du lot de cuve');
  pesee('2026-10-29', '10:00', 'chenin', 250, 'lay', 'Beaulieu-sur-Layon', APP.lay, { trie: 3, sucres: 238, tap: 14.1, etatTrie: 'passerille', refusee: true, refusMotif: 'tap', refusPrecision: 'Trie trop peu concentrée pour la cuvée : vendange laissée au vigneron.' });
  S({ type: 'intrant', sousType: 'levurage', date: '2026-10-23', portionId: por('CL26-01', 'Cuve S6', '2026-10-23').id, lignes: [ln('Levure fermentation primaire', 'LP-1026', 150), ln('Métabisulfite de potassium', 'SK-2609', 40)], motif: 'Levurage', stade: 'fa', operateurs: [OPR.hb] });
  [['2026-10-28', 1.112, 17], ['2026-11-06', 1.088, 16], ['2026-11-14', 1.069, 15]].forEach(([date, densite, tempC]) => S({ type: 'suivi', date, portionId: por('CL26-01', 'Cuve S6', date).id, lignes: [], prepUses: [], motif: 'Suivi de fermentation', densite, tempC, operateurs: [OPR.yr] }));
  S({ type: 'froid', sousType: 'arret_fermentation', date: '2026-11-18', portionId: por('CL26-01', 'Cuve S6', '2026-11-18').id, tempC: 2, jours: 6, lignes: [ln('Métabisulfite de potassium', 'SK-2609', 85)], equipementIds: [EQ.froid], motif: 'Arrêt de la fermentation', stade: 'fin_fa',
    champs: champs('arret_fermentation', { odensitearret: '1,062', osucres: '120' }), operateurs: [OPR.hb] });
  an('2026-11-25', 'CL26-01', 'Cuve S6', 'm_clair', { tav: 12.3, at: 4.6, ph: 3.38, so2t: 104, so2l: 32, sucres: 118, av: 0.52 });

  /* ===== 6. Cuve close : liqueur et levain préparés au chai, prise de mousse, relevés de pression, arrêt, mise isobarométrique ===== */
  { const k = sucreVolPhysique(db); const p = () => por('CC26-01', 'Cuve close CC1', '2026-11-05');
    const fo = liqueurFonteSpec({ titreGL: 500, sucreKg: 30, vinL: 41, volSucreLkg: k, sucreProduitId: pr('Sucre de canne'), sucreArrivageId: ar('SUC-2609') }); const ls = liqLigneSucre(db, fo); if (!ls || !ls.ligne) throw new Error('Jeu d’exemple enrichi : sucre de la liqueur');
    const liq = S({ type: 'preparation', date: '2026-11-05', ptype: 'liqueur_tirage', qualifId: 'conv', code: 'LT-26-02', volL: 60, fonte: fo, sourcePortionId: p().id, sourceVolL: 41, lignes: [ls.ligne], operateurs: [OPR.hb] }, 'liqueur de tirage');
    const lev = S({ type: 'preparation', date: '2026-11-05', ptype: 'levain', qualifId: 'conv', code: 'LEV-26-02', volL: 40, lignes: [ln('Levure prise de mousse', 'PM-0126', 80), ln('Sucre de canne', 'SUC-2609', 2)], sourcePortionId: p().id, sourceVolL: 35, eauL: 4, operateurs: [OPR.hb] }, 'levain');
    const cc = (date) => por('CC26-01', 'Cuve close CC1', date).id;
    must(cuveCloseSave(db, { date: '2026-11-06', heure: '09:00', portionId: cc('2026-11-06'), prepUses: [{ prepId: liq.prepId, volL: 60 }, { prepId: lev.prepId, volL: 40 }], pointGL: 22, pressionVisee: 5.5, temp: 15, equipementIds: [EQ.froid], operateurs: [OPR.hb] }, 'prise'), 'prise de mousse');
    must(cuveCloseSave(db, { date: '2026-11-12', portionId: cc('2026-11-12'), pression: 2.3, temp: 15, densite: 0.999, operateurs: [OPR.yr] }, 'suivi'), 'relevé de pression');
    must(cuveCloseSave(db, { date: '2026-11-20', portionId: cc('2026-11-20'), pression: 4.7, temp: 14.5, densite: 0.994, operateurs: [OPR.yr] }, 'suivi'), 'relevé de pression');
    must(cuveCloseSave(db, { date: '2026-11-27', portionId: cc('2026-11-27'), pression: 5.4, temp: -2, operateurs: [OPR.hb] }, 'arret'), 'arrêt de la prise de mousse');
    must(miseSave(db, { date: '2026-12-08', heure: '08:30', chantierId: CHM, sources: [{ portionId: cc('2026-12-08'), volL: r2(por('CC26-01', 'Cuve close CC1', '2026-12-08').vol) }], formats: [{ format: 'bouteille', nb: 1760 }], casse: 9, code: 'CC26-M1', designation: 'Fines bulles de Chenin – cuve close', ddm: '2028-12-31',
      bouchage: { type: 'couronne', capsule: '' }, filtration: 'sterilisante', gaz: ['co2'], isobaro: { actif: true, pression: 5.2, temperature: 0, dosageGL: 12 }, fournitures: [F_BOU],
      controles: [{ heure: '09:00', type: 'co2', mesure: 9.6, cible: 10 }, { heure: '09:45', type: 'niveau', mesure: 62, cible: 63 }], operateurs: QS }), 'mise isobarométrique'); }

  /* ===== 7. Mutage : ratafia champenois (moût de taille muté à l'alcool, l'alcool est un intrant tracé) ===== */
  must(mutageSave(db, { date: '2026-09-15', heure: '16:00', portionId: por('M26-01-T1-2', 'Cuve 07', '2026-09-15').id, produitId: P_ALC, arrivageId: ar('AN-2608'), titre: 96, tav: 0, sucres: 168, tavVise: 18, operateurs: [OPR.jm], notes: 'Ratafia champenois : moût de taille muté avant tout départ en fermentation.' }), 'mutage');
  /* ===== 8. Chaîne des flacons en Champagne : emplacements, réception de flacons, remuage partiel, dégorgement détaillé, habillage, cartons ===== */
  const EPE = db.sites[0].id; const EMP = {};
  const place = (k, nom, genre, parent, capacite) => { EMP[k] = must(emplacementSave(db, { nom, genre, ...(parent ? { parentId: EMP[parent] } : { siteId: EPE }), ...(capacite ? { capacite } : {}) }, null, ''), `emplacement ${nom}`).id; };
  place('cave', 'Caves de l’avenue', 'cave'); place('galA', 'Galerie A', 'galerie', 'cave'); place('galB', 'Galerie B', 'galerie', 'cave');
  { const r = must(emplacementsCreerSerie(db, { parentId: EMP.galA, prefixe: 'Travée ', de: 1, a: 4, chiffres: 2, genre: 'travee', capacite: 6000 }, ''), 'travées'); r.ids.forEach((id, n) => { EMP[`tr${n + 1}`] = id; }); }
  place('gyro', 'Gyropalettes', 'gyropalette', 'galB', 2016); place('caisse', 'Caisse-palette P1', 'caisse', 'galB', 500);
  db.emplacements.forEach((e) => fige(e, '2026-08-05T08:00:00.000Z'));
  const T26 = lotDe('T26-01'); const T24 = lotDe('T24-01');
  const cave = (spec, quoi) => S({ operateurs: [OPR.sl], ...spec }, quoi);
  // rangement des lots sur lattes dans les travées (le stade ne change pas)
  cave({ type: 'etape', sousType: 'deplacement_bouteilles', date: '2026-08-10', lotId: T26, nb: 3500, versPlace: EMP.tr1 });
  cave({ type: 'etape', sousType: 'deplacement_bouteilles', date: '2026-08-10', lotId: T26, nb: 3400, dePlace: BT_SANS_PLACE, versPlace: EMP.tr2 });
  cave({ type: 'etape', sousType: 'deplacement_bouteilles', date: '2026-08-12', lotId: T24, nb: 6000, versPlace: EMP.tr3 });
  cave({ type: 'etape', sousType: 'deplacement_bouteilles', date: '2026-08-12', lotId: T24, nb: 6000, dePlace: BT_SANS_PLACE, versPlace: EMP.tr4 });
  // réception de flacons achetés à un partenaire : une ligne par format et par état (sur lattes, dégorgés)
  S({ type: 'reprise', origine: 'achat', sousType: 'entree_vin', date: '2026-08-20', apporteurId: apt('Maison Dubois'), ref: 'DAE 26FR0510000931', volL: 0, nbBouteilles: 2520, placeId: EMP.galB, operateurs: [OPR.sl, OPR.tg],
    flacons: [{ format: 'bouteille', nb: 2400, L: 0.75, etat: 'lattes' }, { format: 'magnum', nb: 120, L: 1.5, etat: 'lattes' }, { format: 'bouteille', nb: 300, L: 0.75, etat: 'degorges' }], fini: { dosageGL: 7 },
    lotSpec: { code: 'BB22-01', designation: 'Blanc de blancs 2022 – flacons achetés', millesime: '2022', type: 'cuvee_tirage', qualifId: 'conv', cepages: { chard: 100 }, crus: { [cru('Avize')]: 60, [cru('Cramant')]: 40 }, echelle: 'grand' } }, 'réception de flacons');
  const BB = lotDe('BB22-01');
  // contrôle de la prise de mousse et prélèvement de flacons pour le laboratoire
  cave({ type: 'etape', sousType: 'controle_mousse', date: '2026-10-15', lotId: T26, nb: 2, dePlace: EMP.tr1, champs: champs('controle_mousse', { opressionmousse: '6,1', otempmousse: '12', osucresres: '0,8', otemoins: '2', omesuremousse: 'Aphromètre' }) });
  cave({ type: 'casse', sousType: 'prelevement_bouteilles', date: '2026-10-15', sourceLotId: T26, nb: 2, dePlace: EMP.tr1, sortie: { nature: 'prelevement' }, motif: 'Contrôle de la prise de mousse (laboratoire)' });
  // remuage d'une partie des flacons seulement : 1 400 flacons passent sur pointes, en gyropalettes
  cave({ type: 'etape', sousType: 'remuage', date: '2026-11-02', lotId: BB, newStade: 'sur_pointes', nb: 1400, format: 'bouteille', deStade: 'tire', versPlace: EMP.gyro });
  // liqueur d'expédition : fonte au saccharose dans un vin de réserve, titre gardé avec la liqueur
  { const k = sucreVolPhysique(db); const re = liqExpRecette({ volL: 30, titreGL: 600, base: 'saccharose', k });
    const fo = liqueurFonteSpec({ titreGL: 600, base: 'saccharose', sucreKg: re.sucreKg, vinL: re.vinL, volSucreLkg: k, tavVin: 12, sucreProduitId: pr('Sucre de canne'), sucreArrivageId: ar('SUC-2609') }); fo.tavLiqueur = liqTavLiqueur(re.vinL, 12, 30);
    const ls = liqLigneSucre(db, fo); if (!ls || !ls.ligne) throw new Error('Jeu d’exemple enrichi : sucre de la liqueur d’expédition');
    const le = S({ type: 'preparation', date: '2026-11-10', ptype: 'liqueur_exp', qualifId: 'conv', code: 'LE-26-02', volL: 30, fonte: fo, sourcePortionId: por('JAR-01', 'Jarre 01', '2026-11-10').id, sourceVolL: r2(re.vinL), lignes: [ls.ligne, ln('Métabisulfite de potassium', 'SK-2609', 6)], operateurs: [OPR.jm] }, 'liqueur d’expédition');
    // dégorgement détaillé : flacons écartés par motif, liqueur par flacon d'après le dosage visé et le sucre résiduel du vin
    const dose = 6; const residuel = 1.5; const c = degLiqueurCalcul({ doseGL: dose, residuelGL: residuel, titreGL: 600, contenanceL: 0.75, nb: 1180 });
    S({ type: 'degorgement', date: '2026-11-18', heure: '08:30', sourceLotId: BB, nb: 1180, format: 'bouteille', dePlace: EMP.gyro, ecartees: [{ motif: 'couleuse', nb: 9 }, { motif: 'depot', nb: 11 }], prepUses: [{ prepId: le.prepId, volL: r2(c.totalL) }],
      liqueur: { titreGL: 600, mlCol: Math.round(c.mlCol * 100) / 100, residuelGL: residuel }, lignes: [ln('Bouchon liège champenois', 'BCH-2609', 1180), ln('Muselet', 'MUS-2609', 1180)], equipementIds: ['degorgeuse'],
      lotFiniSpec: { code: 'LF-26-002', designation: 'Blanc de blancs 2022 – extra brut, dégorgé novembre 2026', dosageGL: dose }, operateurs: [OPR.jm, OPR.sl] }, 'dégorgement détaillé'); }
  // transvasage : 60 flacons sur pointes vidés, 220 quarts remplis sous contre-pression ; déclaration de transvasement en brouillon
  { const ts = transvasageSpec({ formats: [{ format: 'quart', nb: '220' }], heure: '14:30', tempC: '4', pressionBar: '6', gaz: 'azote' }, 60 * 0.75, 0); if (ts.msg) throw new Error(`Jeu d’exemple enrichi : ${ts.msg}`);
    const op = S({ type: 'degorgement', sousType: 'transvasage', date: '2026-11-19', sourceLotId: BB, nb: 60, format: 'bouteille', dePlace: EMP.gyro, prepUses: [], lignes: [], lotFiniSpec: { code: 'LF-26-003', designation: 'Blanc de blancs 2022 – quarts', dosageGL: 6 }, transvasage: ts.transvasage, operateurs: [OPR.jm, OPR.sl] }, 'transvasage');
    const id = must(declTransvSave(db, { date: '2026-11-20', dateDebut: '2026-11-19', dateFin: '2026-11-19', heureFin: '16:30', lignes: declTransvLignes(db, replay(db), [op.id]), faitA: 'Épernay', signataire: 'Julien Morel', qualiteSignataire: 'chef de cave',
      declarant: { nom: 'Maison Morel & Fils (exemple fictif)', adresse: '12 avenue des Essais, 51200 Épernay', evv: 'FR5100000099', accise: 'FR012345E6789', civc: '00000' } }, null, ''), 'déclaration de transvasement').id;
    fige(db.declarationsTransvasage.find((x) => x.id === id), '2026-11-20T09:00:00.000Z'); }
  // habillage, mise en carton et expédition des lots finis
  const H1 = habiller({ type: 'habillage', date: '2026-10-20', heure: '09:00', source: { type: 'fini', id: finiDe('LF-26-001').id }, nb: 1800, code: 'H-26-001', designation: 'Brut – étiquette « Tradition »', operateurs: [OPR.sl] }, '2026-10-20T12:00:00.000Z');
  habiller({ type: 'carton', date: '2026-10-22', heure: '10:00', source: { type: 'habillage', id: H1 }, nb: 1200, nbCartons: 200, parCarton: 6, destinataire: 'Cavistes Réunis (client fictif)', ref: 'BL-2610-031', code: 'CT-26-001', designation: '200 cartons de 6 flacons', operateurs: [OPR.sl, OPR.tg] }, '2026-10-22T15:00:00.000Z');
  const H2 = habiller({ type: 'habillage', date: '2026-11-24', heure: '09:30', source: { type: 'fini', id: finiDe('LF-26-002').id }, nb: 600, code: 'H-26-002', designation: 'Blanc de blancs 2022 – coiffe or', operateurs: [OPR.sl] }, '2026-11-24T12:00:00.000Z');
  habiller({ type: 'carton', date: '2026-11-26', heure: '14:00', source: { type: 'habillage', id: H2 }, nb: 360, nbCartons: 60, parCarton: 6, destinataire: 'Restaurant Le Cellier (client fictif)', ref: 'BL-2611-047', code: 'CT-26-002', designation: '60 cartons de 6 flacons', operateurs: [OPR.sl] }, '2026-11-26T16:00:00.000Z');
  // casse de flacons dégorgés non habillés, puis inventaire des flacons : seul l'écart est enregistré
  cave({ type: 'casse', date: '2026-11-27', finiId: finiDe('LF-26-001').id, sourceLotId: '', nb: 3, format: 'bouteille', motif: 'Casse au chariot' });
  { const date = '2026-12-10'; const L = btInventaireLignes(db, replay(db, date)); const l = trouve(L, (x) => x.lotId === T26 && x.place === EMP.tr2, 'tas de l’inventaire');
    must(btInventaireEnregistrer(db, { date, comptes: { [l.cle]: String(l.attendu - 2) }, operateurs: [OPR.sl, OPR.tg], notes: 'Deux flacons cassés retrouvés en fond de travée.' }), 'inventaire des flacons'); }
  // remise en cercle : 120 magnums sur lattes vidés dans un fût ; déclaration préalable déposée plus de 48 heures avant l'opération
  { const date = '2026-12-07'; const src = [{ kind: 'tirage', lotId: BB, nb: 120, format: 'magnum' }];
    const dr = must(declRemiseSave(db, { date: '2026-12-03', dateOperation: date, heureOperation: '09:00', lignes: declRemiseLignes(db, replay(db, date), src), volPrevuHL: 1.76, declarant: declRemiseDeclarant(db), faitA: 'Épernay', signataire: 'Julien Morel', qualiteSignataire: 'chef de cave',
      notes: 'Magnums à la prise de mousse incomplète : vin remis en cercle pour un nouveau tirage.' }, null, ''), 'déclaration de remise en cercle').id;
    must(declRemiseDeposer(db, dr, { deposeLe: '2026-12-03', reference: 'Courriel du 03/12/2026 (exemple fictif)' }, ''), 'dépôt de la déclaration de remise en cercle');
    must(remiseSave(db, { date, heure: '09:00', sources: src, contenantId: ct('Fût 02'), volL: 176, code: 'RC26-01', designation: 'Blanc de blancs 2022 – remis en cercle', declarationId: dr, operateurs: [OPR.jm, OPR.sl], notes: 'Flacons vidés sous gaz inerte ; 4 L perdus à la vidange.' }), 'remise en cercle');
    figeTout(db.declarationsRemise.find((x) => x.id === dr), '2026-12-03T10:00:00.000Z'); }
  // chantier de tirage à venir : une cuvée prévue (qualité calculée depuis les vins de base), déclaration préalable en brouillon
  const CHT = must(chantierTirageSave(db, { nom: 'Tirage d’hiver 2027', dateDebut: '2027-01-19', dateFin: '2027-01-20', realisation: 'interne', ligne: { tireuse: 'Tireuse isobarométrique 16 becs', nbBecs: 16, capsuleuse: true, marquage: 'laser' }, notes: 'Vins clairs 2026 assemblés en décembre.' }, null, ''), 'chantier de tirage').id;
  { const p = por('RG26-02', 'Cuve 01', '2026-12-12');
    must(chantierCuveeSave(db, CHT, { nom: 'Blanc de blancs 2026', sources: [{ portionId: p.id, lotId: p.lotId, volL: 2370 }], pointGL: 24, mode: 'mixtion', formats: [{ format: 'bouteille', nb: 3300 }, { format: 'magnum', nb: 100 }], millesimeRevendique: true, notes: 'Cuvée de Chardonnay du Mesnil-sur-Oger.' }, null, ''), 'cuvée prévue');
    const ch = chantierTirage(db, CHT); fige(ch, '2026-12-12T10:00:00.000Z'); ch.cuvees.forEach((c) => fige(c, '2026-12-12T10:00:00.000Z')); }
  /* ===== 9. Opérations variées : saisie sur plusieurs contenants, inventaire de cave, opérations à réaliser ===== */
  // la même opération dans plusieurs contenants (suivi d'élevage de trois barriques, réunies en un groupe)
  { const date = '2026-11-27'; const gid = groupeNouvelId(db);
    must(opsGroupeEnregistrer(db, gid, [['01', 'Plein', '26'], ['02', 'Plein', '25'], ['04', 'Léger creux', '22']].map(([n, niveau, so2]) => ({ titre: `Barrique S${n}`,
      spec: { type: 'suivi', sousType: 'elevage_bois', date, portionId: por('GR26-S1', `Barrique S${n}`, date).id, lignes: [], prepUses: [], motif: 'Suivi d’élevage en fût', tempC: 13, champs: champs('elevage_bois', { oniveau: niveau, oouillage: niveau !== 'Plein', oso2libre: so2 }), operateurs: [OPR.yr], groupe: { action: opMultiAction(db, 'suivi', 'elevage_bois') } } }))), 'suivi de trois barriques'); }
  // inventaire de cave du chai de Saumur : seuls les écarts deviennent des jaugeages (ici 12 L manquent dans la cuve S3)
  must(inventaireEnregistrer(db, { date: '2026-12-11', siteId: SAU, mesures: { [CS.s3]: '628', [CS.s6]: '600', [CS.s8]: '1875' }, operateurs: QS, notes: 'Inventaire de fin d’année' }), 'inventaire de cave');
  // opérations à réaliser (« À réaliser & fiches », « Ma journée »)
  const prevoir = (type, date, code, cuve, resume, x) => { const id = must(previsionSave(db, { type, date, f: { date, portionId: por(code, cuve, EXEMPLE_JOUR).id, ...(x || {}) }, resume }), `à réaliser : ${resume}`).id; fige(db.previsions.find((p) => p.id === id), '2026-12-11'); return id; };
  prevoir('soutirage', '2026-12-17', 'PR26-S1', 'Cuve S3', 'Soutirage du vin de presse — Cuve S3 vers Cuve S2', { destId: CS.s2 });
  prevoir('intrant', '2026-12-14', 'CL26-01', 'Cuve S6', 'Sulfitage — ajustement du SO₂ libre du liquoreux (Cuve S6)', { sousType: 'sulfitage' });

  // vins de Champagne 2026 : fin de la fermentation malolactique de la cuve 03, vins clairs avant les dégustations d'assemblage
  etape('2026-11-16', 'P26-03-C', 'fin_fml', { sousType: 'fin_fml', operateurs: [OPR.jm] });
  etape('2026-11-30', 'P26-03-C', 'vin_clair', { operateurs: [OPR.jm] }); etape('2026-11-30', 'P26-05-C', 'vin_clair', { operateurs: [OPR.jm] });

  /* ===== 10. Laboratoire et dégustation : échantillons codés, séance clôturée, projets d'assemblage, décision, essai de dosage ===== */
  { const date = '2026-12-09'; const R = replay(db, date); const le2 = trouve(Object.values(R.preps), (x) => x.code === 'LE-26-02', 'liqueur LE-26-02');
    const rc = must(echantillonsCreer(db, [{ contenantId: ct('Cuve 01') }, { contenantId: CS.s6 }, { contenantId: CS.s3 }, { prepId: le2.id }], { date, heure: '10:15', labo: 'Laboratoire œnologique de la Côte (fictif)', demandes: 'TAV, AT, pH, SO₂ libre et total' }, '', `${date}T10:15:00.000Z`), 'échantillons');
    must(echantillonsStatut(db, rc.ids.slice(0, 3), 'envoye', '', `${date}T16:00:00.000Z`), 'échantillons envoyés');
    // résultats du premier échantillon reçus du laboratoire : l'analyse reprend la cuve, le lot et la date du prélèvement
    const e = db.echantillons.find((x) => x.id === rc.ids[0]);
    must(bulletinEnregistrer(db, { numero: 'LC-26-4471', analyses: [{ ref: e.code, numero: '26L08812', date, lotId: e.lotId, contenantId: e.contenantId, echantillonId: e.id, modeleId: 'm_clair', valeurs: { tav: 11.1, at: 4.9, ph: 3.08, so2t: 41, so2l: 13 } }] }), 'résultats du laboratoire');
    e.recuLe = '2026-12-12'; e.maj = '2026-12-12T09:30:00.000Z'; }
  // séance de dégustation des vins clairs 2026, à l'aveugle, trois dégustateurs, clôturée
  const JURY = [{ operateurId: OPR.jm }, { operateurId: OPR.cv }, { operateurId: OPR.hb }];
  const fiches = (id, notes) => { const g = degDe(db, id); g.degustateurs.forEach((dg, i) => g.echantillons.forEach((e, j) => { const n = notes[j][i];
    must(degEvalSave(db, id, { echantillonId: e.id, degustateurId: dg.id, ...n }, ''), `fiche ${i + 1}.${j + 1}`); })); };
  { const R = replay(db, '2026-12-02'); const P = degEchantillonsProposes(db, R, 'vin_clair'); const ech = (code, cuve) => trouve(P, (x) => x.lotId === lotDe(code) && x.contenantId === ct(cuve), `échantillon ${code}`);
    const id = must(degSave(db, { date: '2026-12-02', heure: '10:30', etape: 'vin_clair', genre: 'fiche', titre: 'Vins clairs 2026 – première revue', aveugle: true, fiche: 'complete', niveauDefaut: 'expert', echantillons: [ech('RG26-02', 'Cuve 01'), ech('P26-03-C', 'Cuve 03'), ech('P26-05-C', 'Cuve D1')], degustateurs: JURY }, null, ''), 'séance de dégustation').id;
    const f = (inez, acid, aromes, oeil, nez, bouche, harmonie, commentaire, decision, defauts) => ({ valeurs: { intensiteNez: inez, acidite: acid }, aromes, defauts: defauts || [], notes: { oeil, nez, bouche, harmonie }, commentaire, decision });
    fiches(id, [
      [f(2, 2, ['agrumes:Citron', 'fleurs:Fleurs blanches'], 2.5, 5, 6.5, 2.5, 'Net, tendu, belle longueur saline.', 'retenu'), f(2, 2, ['agrumes:Citron'], 2.5, 5, 6, 2.5, 'Droit et précis.', 'retenu'), f(1, 2, ['fruits_blancs:Poire'], 2.5, 4.5, 6, 2, 'Encore fermé, bonne tenue.', 'retenu')],
      [f(2, 1, ['fruits_blancs:Poire'], 2.5, 4.5, 6, 2, 'Rond, fruité, structure moyenne.', 'retenu'), f(1, 1, ['fruits_blancs:Poire'], 2, 4, 5.5, 2, 'Malo en cours : à regoûter.', 'a_revoir'), f(2, 1, ['fruits_blancs:Poire'], 2.5, 4.5, 5.5, 2, 'Souple.', 'retenu')],
      [f(1, 1, ['fruits_blancs:Poire'], 2, 4, 5, 1.5, 'Fruité simple, un peu court.', 'a_revoir'), f(1, 1, [], 2, 3.5, 5, 1.5, 'Légère réduction à l’ouverture.', 'a_revoir', ['reduit:Allumette']), f(1, 2, ['fruits_blancs:Poire'], 2, 4, 5, 2, 'Correct, pour la base.', 'retenu')]]);
    must(degCloturer(db, id, 'Le Chardonnay du Mesnil (Cuve 01) est réservé au Blanc de blancs 2026 ; les deux autres vins entrent dans les projets d’assemblage du brut sans année.', ''), 'clôture');
    figeTout(degDe(db, id), '2026-12-02T12:00:00.000Z'); }
  an('2026-12-01', 'P26-03-C', 'Cuve 03', 'm_clair', { tav: 10.9, at: 4.5, ph: 3.12, so2t: 32, so2l: 10 }); an('2026-12-01', 'P26-05-C', 'Cuve D1', 'm_clair', { tav: 10.7, at: 4.3, ph: 3.16, so2t: 30, so2l: 9 }); an('2026-12-01', 'RES-02', 'Foudre 01', 'm_clair', { tav: 11.4, at: 4.2, ph: 3.2, so2t: 48, so2l: 15 });
  // deux projets d'assemblage (rien ne bouge en cave) : le premier réserve ses volumes et a sa cuve d'assemblage
  const PA1 = must(fictifSave(db, { nom: 'Brut sans année – base 2026', date: '2026-12-04', saisie: 'pct', parts: [{ lotId: lotDe('P26-03-C'), pct: '40' }, { lotId: lotDe('P26-05-C'), pct: '35' }, { lotId: lotDe('RES-02'), pct: '25' }], volL: '3000', destId: ct('Cuve 02'), formatL: 0.75, notes: 'Pinot noir, Meunier et réserve perpétuelle.' }, null, ''), 'projet d’assemblage 1').id;
  const PA2 = must(fictifSave(db, { nom: 'Brut sans année – variante Pinot', date: '2026-12-04', saisie: 'ml', parts: [{ lotId: lotDe('P26-03-C'), ml: '55' }, { lotId: lotDe('P26-05-C'), ml: '30' }, { lotId: lotDe('RES-02'), ml: '15' }], formatL: 0.75 }, null, ''), 'projet d’assemblage 2').id;
  [PA1, PA2].forEach((id) => fige(fictifDe(db, id), '2026-12-04T09:00:00.000Z'));
  // analyse de laboratoire de l'essai (échantillon de paillasse) : comparée aux valeurs estimées d'après les lots
  must(analyseSave(db, { date: '2026-12-05', fictifId: PA1, valeurs: { tav: 10.9, at: 4.4, ph: 3.14, so2t: 34 }, notes: 'Échantillon de paillasse de l’essai' }), 'analyse de l’essai');
  // choix d'assemblage : chacun note et classe les essais, la séance est clôturée, puis l'essai retenu est décidé et ses mouvements planifiés
  { const R = replay(db, '2026-12-08'); const E = [PA1, PA2].map((x) => fictifEchantillon(db, R, fictifDe(db, x)));
    const id = must(degSave(db, { date: '2026-12-08', heure: '11:00', etape: 'assemblage', genre: 'fiche', fiche: 'rapide', titre: 'Brut sans année – choix de l’assemblage', choix: true, echantillons: E, degustateurs: JURY }, null, ''), 'séance de choix').id;
    const g = degDe(db, id); const [e1, e2] = g.echantillons.map((x) => x.id);
    const n = (note, commentaire, decision) => ({ valeurs: { intensiteNez: 2, acidite: 2 }, aromes: [], defauts: [], note, commentaire, decision });
    fiches(id, [[n('16', 'Équilibré, la réserve apporte du fond.', 'retenu'), n('15,5', 'Complet.', 'retenu'), n('16', 'Le plus abouti.', 'retenu')], [n('14', 'Plus vineux, moins de fraîcheur.', 'a_revoir'), n('14,5', 'Bon, un peu strict.', 'a_revoir'), n('13,5', 'Manque de rondeur.', 'ecarte')]]);
    g.degustateurs.forEach((dg) => must(degChoixRang(db, id, dg.id, [e1, e2]), 'classement'));
    must(degCloturer(db, id, 'Le premier essai est préféré à l’unanimité.', ''), 'clôture du choix');
    must(degDecider(db, id, e1, 'Préféré des trois dégustateurs : meilleur équilibre entre fraîcheur et vinosité.', ''), 'décision d’assemblage');
    must(fictifPlanifier(db, PA1, '2026-12-16'), 'mouvements planifiés');
    figeTout(degDe(db, id), '2026-12-08T12:30:00.000Z'); [PA1, PA2].forEach((x) => figeTout(fictifDe(db, x), '2026-12-08T12:30:00.000Z'));
    db.previsions.filter((p) => p.fictif).forEach((p) => fige(p, '2026-12-08')); }
  // essai de dosage : trois doses d'un lot sur lattes, classées par les dégustateurs
  { const id = must(degSave(db, { date: '2026-12-10', heure: '11:00', etape: 'dosage', genre: 'classement', titre: 'Brut 2024 – essai de dosage', echantillons: [['4', 'extra brut'], ['6', 'extra brut'], ['8', 'brut']].map(([gL, mention]) => ({ kind: 'tirage', lotId: T24, libelle: `T24-01 · ${gL} g/L (${mention})`, effervescent: true, dosage: { gL, titre: '600' } })),
      degustateurs: JURY, classement: { critere: 'Du moins dosé au plus dosé (perception du sucre)' } }, null, ''), 'essai de dosage').id;
    const g = degDe(db, id); const E = g.echantillons.map((e) => e.id); [[0, 1, 2], [0, 1, 2], [1, 0, 2]].forEach((o, k) => must(degClassementRang(db, id, g.degustateurs[k].id, o.map((i) => E[i])), 'rang du dosage'));
    must(degCloturer(db, id, 'Les trois doses sont bien distinguées ; le dosage à 6 g/L (extra brut) est retenu pour le prochain dégorgement.', ''), 'clôture du dosage'); figeTout(degDe(db, id), '2026-12-10T12:00:00.000Z'); }
  /* ===== 11. Qualité et conformité : hygiène (lots des produits), plan de nettoyage, maintenance, labels, stock, audit ===== */
  const PH = { soude: trouve(db.produitsHygiene, (x) => /^Soude/.test(x.nom), 'soude').id, apa: trouve(db.produitsHygiene, (x) => /peracétique/.test(x.nom), 'acide peracétique').id, citrique: trouve(db.produitsHygiene, (x) => /citrique/.test(x.nom), 'acide citrique').id };
  const PH_SO2 = must(hygProduitSave(db, { nom: 'Mèches de soufre (disques 5 g)', type: 'desinfectant', forme: 'solide', unite: 'u', composition: 'Soufre', rincage: 'non', contactAlimentaire: true, mention: 'attention', pictos: ['SGH07'], phrasesH: 'H315 : Provoque une irritation cutanée.', epi: ['gants', 'masque'],
    stockage: 'Au sec, à l’écart de toute flamme.', notes: 'Exemple : reprenez les informations de la fiche de données de sécurité (FDS) de votre fournisseur et joignez-la.' }), 'mèches de soufre').id;
  { const x = db.produitsHygiene.find((y) => y.id === PH_SO2); x.creeLe = '2026-11-02'; x.modifLe = '2026-11-02'; }
  const hyg = (x) => must(hygieneSave(db, { operateurs: [OPR.yr], ...x }), `hygiène du ${x.date}`);
  // journal d'hygiène du chai de Saumur : lot du fournisseur et péremption de chaque produit, plusieurs cibles et actions en une entrée
  hyg({ date: '2026-09-23', cibleType: 'contenant', cibleId: CS.s1, cibles: [{ type: 'contenant', id: CS.s1 }, { type: 'contenant', id: CS.s2 }], actionId: 'nettoyage', actions: ['nettoyage', 'desinfection'],
    produits: [{ produitId: PH.soude, conc: 2, quantite: 6, numLot: 'SC-2607-A', peremption: '2028-07-31' }, { produitId: PH.apa, conc: 0.5, quantite: 1.5, numLot: 'APA-2608-11', peremption: '2027-02-28' }], methode: 'boule de lavage, eau chaude 50 °C, rinçage à l’eau claire entre les deux produits', controle: { type: 'ph', resultat: 'conforme', valeur: '7' } });
  hyg({ date: '2026-09-27', cibleType: 'equipement', cibleId: EQ.pressoir, actionId: 'nettoyage', produits: [{ produitId: PH.soude, conc: 1.5, quantite: 4, numLot: 'SC-2607-A', peremption: '2028-07-31' }], methode: 'cage et maie brossées, rinçage abondant', controle: { type: 'visuel', resultat: 'conforme' } });
  hyg({ date: '2026-11-03', cibleType: 'contenant', cibleId: CS.cc1, actionId: 'detartrage', actions: ['detartrage', 'desinfection'], produits: [{ produitId: PH.citrique, conc: 2, quantite: 2, numLot: 'AC-2605-07', peremption: '2029-05-31' }, { produitId: PH.apa, conc: 0.5, quantite: 1, numLot: 'APA-2608-11', peremption: '2027-02-28' }],
    methode: 'détartrage, rinçage, puis désinfection en circulation 15 min et rinçage à l’eau claire', controle: { type: 'peroxyde', resultat: 'conforme', valeur: '0' } });
  // rinçages avant remplissage et après vidange (plan de nettoyage suivi depuis le 1er novembre)
  const rincer = (date, cuves) => hyg({ date, cibleType: 'contenant', cibleId: cuves[0], ...(cuves.length > 1 ? { cibles: cuves.map((id) => ({ type: 'contenant', id })) } : {}), actionId: 'rincage', produits: [{ produitId: HYG_EAU_ID }], methode: 'eau claire, boule de lavage', controle: { type: 'visuel', resultat: 'conforme' } });
  rincer('2026-11-08', [CS.s8]); rincer('2026-11-10', [CS.s2]); rincer('2026-11-19', [CS.s5]); rincer('2026-11-25', [CS.s7]); rincer('2026-11-27', [CS.s5]);
  hyg({ date: '2026-12-09', cibleType: 'contenant', cibleId: CS.cc1, actionId: 'rincage', actions: ['rincage', 'desinfection'], produits: [{ produitId: PH.apa, conc: 0.5, quantite: 1, numLot: 'APA-2608-11', peremption: '2027-02-28' }], methode: 'après la mise : rinçage, désinfection en circulation 15 min, rinçage à l’eau claire', controle: { type: 'peroxyde', resultat: 'conforme', valeur: '0' } });
  hyg({ date: '2026-11-11', cibleType: 'contenant', cibleId: CS.b05, cibles: [{ type: 'contenant', id: CS.b05 }, { type: 'contenant', id: CS.b06 }], actionId: 'rincage', produits: [], methode: 'barriques neuves : rinçage à l’eau chaude puis égouttage avant la mise en fût', controle: { type: 'visuel', resultat: 'conforme' } });
  hyg({ date: '2026-12-09', cibleType: 'contenant', cibleId: CS.s4, actionId: 'detartrage', produits: [{ produitId: PH.citrique, conc: 2, quantite: 3, numLot: 'AC-2605-07', peremption: '2029-05-31' }], methode: 'cuve béton vidée après la mise : détartrage, rinçage, séchage porte ouverte', controle: { type: 'visuel', resultat: 'non_conforme', valeur: 'tartre résiduel sous la porte' }, notes: 'À reprendre : second passage prévu.' });
  // règle de fréquence de l'exploitation, puis deux lignes du plan de nettoyage (fréquences, délais, site, produits)
  const REGLE = must(hygRegleSave(db, { nom: 'Barriques vides : méchage toutes les six semaines', declencheurs: [{ type: 'intervalle', n: 6, unite: 'semaines' }], conditions: [{ type: 'vide' }], retard: 3, nonConforme: 14, note: 'Fûts en attente de remplissage.' }, null, ''), 'règle de fréquence').id;
  fige(db.reglesFrequence.find((x) => x.id === REGLE), '2026-11-02T09:00:00.000Z');
  // l'identifiant d'une nouvelle ligne du plan est tiré de l'heure : remplacé par un identifiant de la base (même jeu partout)
  const lignePlan = (x, quoi) => { const id = must(planEntreeSave(db, x), quoi).id; db.planNettoyage.find((y) => y.id === id).id = nid(db, 'pn'); };
  lignePlan({ zone: 'cuverie', libelle: 'Barriques du chai de Saumur', cible: { type: 'contenants', ids: ['01', '02', '03', '04', '05', '06'].map((n) => CS[`b${n}`]) }, actionId: 'soufrage', frequences: [{ type: 'perso', regleId: REGLE }], produits: [{ produitId: PH_SO2 }],
    mode: 'Barrique rincée et égouttée, un disque de 5 g brûlé bonde fermée.', controle: 'olfactif', enregistrer: true, responsable: 'Caviste (Saumur)', danger: 'biologique', siteId: SAU, actif: true }, 'ligne du plan (barriques)');
  lignePlan({ zone: 'cuverie', libelle: 'Cuve close CC1', cible: { type: 'contenants', ids: [CS.cc1] }, actionId: 'desinfection', frequences: [{ type: 'avantRemplissage', heures: 24 }, { type: 'periodique', jours: 30, siVide: true }], delais: { retard: 2, nonConforme: 10 }, derniere: '2026-11-03',
    produits: [{ produitId: PH.apa, conc: 0.5, concUnite: '%' }], mode: 'Circulation en boucle fermée 15 min, joints de porte et soupape démontés, rinçage à l’eau claire.', contact: '15 min', controles: ['peroxyde', 'visuel'], attendu: '0 mg/L de peroxyde au rinçage', enregistrer: true,
    responsable: 'Maître de chai (Saumur)', dangers: ['biologique', 'chimique'], siteId: SAU, actif: true }, 'ligne du plan (cuve close)');
  must(hygFermeturesSet(db, [{ du: '2026-12-24', au: '2027-01-03', libelle: 'Fermeture de fin d’année' }], ''), 'fermeture');
  db.settings.hygieneFermetures.forEach((x) => fige(x, '2026-12-01T09:00:00.000Z'));
  // maintenance : produit de maintenance au stock suivi, utilisé dans une intervention (sortie de stock liée)
  const PM = must(maintProduitSave(db, { nom: 'Graisse alimentaire H1', fournisseur: 'Fournitures du Chai (fictif)', unite: 'kg', suiviStock: true, seuil: 0.5, contactAlimentaire: 'oui', caveVinif: 'oui', usage: 'Joints de portes de cuves, vannes, paliers de pompes' }), 'produit de maintenance').id;
  { const x = db.produitsMaintenance.find((y) => y.id === PM); x.modifLe = '2026-11-02'; x.cree = '2026-11-02'; }
  must(maintMouvementSave(db, { produitId: PM, type: 'entree', date: '2026-11-02', qty: 2, numLot: 'GA-2610-3' }, null, ''), 'entrée de graisse');
  must(maintInterventionSave(db, { date: '2026-11-21', equipementId: EQ.pompe, type: 'preventive', interventions: 'Lobes et garnitures contrôlés, paliers graissés, joints de raccords remplacés.', intervenant: 'Interne', resultat: 'conforme', produits: [{ produitId: PM, qty: 0.3, numLot: 'GA-2610-3' }], operateurs: [OPR.yr] }, null, ''), 'intervention de maintenance');
  (db.mouvementsMaintenance || []).forEach((x) => fige(x, '2026-11-21T10:00:00.000Z'));
  // revendication bio : code d'agrément de l'organisme certificateur (affiché partout à la place du nom) ; label visé en plus sur un lot
  must(qualifCodeAgrementSet(db, 'bio', { codeAgrement: 'FR-BIO-99', organisme: 'Organisme certificateur (fictif)' }, ''), 'code d’agrément'); db.lists.qualifs.find((q) => q.id === 'bio').agrementLe = T0;
  must(lotLabelsVises(db, lotDe('AMP-01'), ['vmn']), 'label visé');
  // régularisation de stock d'un intrant (sachet abîmé)
  { const id = must(regulSave(db, { arrivageId: ar('ENZ-26-077'), date: '2026-12-01', qty: 10, motif: 'casse', notes: 'Sachet entamé pris par l’humidité, jeté.' }, null, ''), 'régularisation de stock').id; fige(db.regulStocks.find((x) => x.id === id), '2026-12-01T09:00:00.000Z'); }
  // modèle de rapport de traçabilité de l'exploitation, audit bio en cours : demandes de l'auditrice, rapport préparé
  must(rtModeleSave(db, { nom: 'Dossier de lot pour un client', desc: 'Identité, composition, analyses et sorties d’un lot.', blocs: ['identite', 'composition', 'analyses', 'sorties'], amont: false, aval: true }, null, '', '2026-12-10T09:00:00.000Z'), 'modèle de rapport');
  { const au = must(auditSave(db, null, { modeleId: 'bio', debut: '2026-08-01', fin: '2026-12-15', date: '2026-12-14', auditeur: 'Camille Lenoir (auditrice fictive)', organisme: 'Organisme certificateur (fictif)', notes: 'Contrôle annuel : vendanges 2026.' }), 'audit').id;
    const a = db.audits.find((x) => x.id === au); a.creeLe = '2026-12-10T09:30:00.000Z';
    const d1 = must(auditDemandeSave(db, au, { texte: 'Traçabilité du Meunier Bio 2026 (cuve B1) : de la pesée aux intrants.' }, ''), 'demande 1').id;
    must(auditDemandeSave(db, au, { texte: 'Fiches techniques et certificats des intrants utilisés sur les lots bio.' }, ''), 'demande 2');
    must(auditRapportAjouter(db, au, { depart: { type: 'lots', ids: [lotDe('P26-04-C')] }, modele: RT_MODELES.find((m) => m.id === 'bio') }, '', replay(db), '2026-12-12T10:00:00.000Z'), 'rapport préparé');
    must(auditDemandeSave(db, au, { texte: 'Traçabilité du Meunier Bio 2026 (cuve B1) : de la pesée aux intrants.', statut: 'repondue', note: 'Rapport de traçabilité préparé (modèle « Audit bio / Demeter »).', le: '2026-12-12T10:05:00.000Z' }, '', d1), 'demande répondue');
    figeTout(a.demandes, '2026-12-11T09:00:00.000Z'); a.demandes.forEach((x) => { if (x.reponduLe) x.reponduLe = '2026-12-12T10:05:00.000Z'; }); }

  /* ===== 12. Documents et déclarations : titres de mouvement (Gamma 2), déclaration de tirage, plan de vinification ===== */
  must(tmReglageSet(db, { nom: 'Maison Morel & Fils (exemple fictif)', rue: 'avenue des Essais', numero: '12', cp: '51200', ville: 'Épernay', accise: 'FR012345E6789', entrepot: 'FR012345E6789', bureau: 'FR005120', tva: 'FR00123456789' }, '', T0), 'expéditeur des titres');
  must(tmTransporteurRetenir(db, { nom: 'Transports de la Marne (fictif)', rue: 'zone des Essais', cp: '51100', ville: 'Reims', tva: 'FR11222333444' }, ''), 'transporteur');
  // DRM : produits du Val de Loire ajoutés à ceux de la Champagne (rattachement manuel), lots du chai de Saumur rattachés à leur produit
  { const produit = (libelle, libelleFiscal) => must(drmProduitSave(db, { libelle, libelleFiscal, manuel: true }, null, ''), `produit de la DRM ${libelle}`).id;
    const D = { sc: produit('Saumur-Champigny', 'VT_IG_AOP'), sb: produit('Saumur blanc', 'VT_IG_AOP'), lay: produit('Coteaux du Layon', 'VT_IG_AOP'), cc: produit('Vin mousseux en cuve close (sans IG)', 'VM_SANS_IG_AUTRES') };
    [['sc', ['VR26-S1-M', 'VR26-S1', 'GR26-S1', 'PR26-S1', 'SC25-01', 'SC25-M1']], ['sb', ['PS26-01', 'PS26-01-C', 'SB26-M1']], ['lay', ['PL26-01', 'PL26-01-C', 'PL26-02', 'PL26-02-C', 'CL26-01']], ['cc', ['CC26-01', 'CC26-M1']]]
      .forEach(([k, codes]) => codes.forEach((code) => must(drmRattacher(db, lotDe(code), D[k]), `rattachement de ${code}`)));
    must(drmRattacher(db, lotDe('LI26-01'), 'ex-lies'), 'rattachement des lies'); }
  // DAE préparé depuis la sortie de cave du 3 novembre (vente en vrac), puis marqué déposé
  { const so = trouve(db.ops, (o) => o.type === 'sortie' && o.date === '2026-11-03', 'sortie de cave'); const t = must(tmDepuisOps(db, replay(db), [so.id]), 'DAE proposé').titre;
    t.heure = '08:30'; t.destinataire = { ...t.destinataire, nom: t.destinataire.nom || 'Maison Dubois', ident: 'FR098765E4321', rue: 'route de la Marne', cp: '51190', ville: 'Avize' }; t.livraison = { ident: 'FR098765E4321' };
    t.transport.unites = [{ code: '2', immat: 'AB-123-CD', scelle: 'S-0042' }]; t.transport.transporteur = { nom: 'Transports de la Marne (fictif)', rue: 'zone des Essais', cp: '51100', ville: 'Reims' }; t.facture = { numero: 'F-2026-118', date: so.date };
    t.articles.forEach((a) => { if (!(a.tav > 0)) a.tav = 11.5; });
    const id = must(tmSave(db, t, null, '', '2026-11-02T16:00:00.000Z'), 'DAE').id; must(tmDeposer(db, id, { deposeLe: '2026-11-03', reference: '26FR0000000000000001' }, '', '2026-11-03T08:00:00.000Z'), 'dépôt du DAE'); }
  // MVV d'enlèvement à la propriété préparé depuis l'entrée de moûts du 14 septembre : resté en brouillon (points à corriger)
  { const em = trouve(db.ops, (o) => o.type === 'entree_mout', 'entrée de moûts'); const t = must(tmDepuisOps(db, replay(db), [em.id]), 'MVV proposé').titre; t.heure = '07:00';
    t.expedition = { nom: t.expedition.nom || 'Maison Dubois', rue: 'chemin des Vignes', cp: '51190', ville: 'Avize' }; t.articles.forEach((a) => { a.manips = ['0']; a.refractoUnite = 'TAV total en %vol'; a.refracto = 10.2; });
    must(tmSave(db, t, null, '', '2026-12-13T10:00:00.000Z'), 'MVV'); if (t.vendeurId) must(tmPartenaireRetenir(db, t.vendeurId, t.expedition), 'coordonnées du vendeur'); }
  db.settings.titres.le = T0;
  // déclaration préalable de tirage (brouillon) du chantier de janvier
  { const id = must(declarationTirageSave(db, { type: 'prealable', chantierId: CHT, date: '2026-12-14', champs: { dateTirage: '2027-01-19', lieuTirage: 'Cuverie d’Épernay', lieuStockage: 'Caves de l’avenue, Épernay', faitA: 'Épernay', signataire: 'Julien Morel' } }, null, ''), 'déclaration préalable').id;
    fige(db.declarationsTirage.find((x) => x.id === id), '2026-12-14T09:00:00.000Z'); }
  // plan de vinification des rouges : colonnes tirées du Vignoble, doses par case (préremplies ensuite dans les opérations)
  { const id = must(planVinifCreerVignoble(db, { typeVin: 'rouge', nom: 'Rouges du Val de Loire – itinéraire 2026' }, ''), 'plan de vinification').id; const p = db.plansVinif.find((x) => x.id === id);
    const ligne = (opId) => p.lignes.find((l) => l.opId === opId); const dose = (opId, produit, d, unite, filtre) => { const l = ligne(opId); if (!l) return; planVinifColonnes(p).filter((c) => !filtre || filtre(c)).forEach((c) => must(planVinifDosesSet(db, id, l.id, c.key, [{ produitId: pr(produit), dose: d, unite }], ''), `dose ${opId}`)); };
    dose('sulfitage', 'Métabisulfite de potassium', 5, 'g/hL'); dose('levurage', 'Levure fermentation primaire', 20, 'g/hL'); dose('ensemencement_fml', 'Bactéries lactiques (FML)', 1, 'g/hL', (c) => c.r.id === 'conv');
    const q = db.plansVinif.find((x) => x.id === id); figeTout(q, '2026-09-01T09:00:00.000Z'); if (q.cree) q.cree = '2026-09-01'; }

  /* ===== 13. Compléments : barème de jaugeage, fiche de dégustation de l'exploitation, prestations viniques ===== */
  // barème de jaugeage de la cuve S3 (hauteur de vin en cm → volume en litres), relié au contenant
  { const id = must(baremeSave(db, { nom: 'Cuve S3 – barème de jaugeage', cible: 'contenant', contenantId: CS.s3, mesure: 'hauteur', points: [[0, 0], [10, 78], [20, 162], [40, 330], [60, 498], [80, 666], [100, 834], [120, 1002], [140, 1170], [160, 1338], [178, 1500]],
      meta: { organisme: 'Vérificateur agréé (fictif)', certificat: 'R.X1.26.00042', date: '2026-07-15', capacite: 1500, uniteH: 'cm' } }), 'barème de jaugeage').id;
    const b = db.baremes.find((x) => x.id === id); b.creeLe = '2026-08-03T09:00:00.000Z'; b.modifLe = '2026-08-03T09:00:00.000Z'; }
  // fiche de dégustation de l'exploitation : copie de la fiche rapide, renommée (proposée ensuite à la création d'une séance)
  { const c = ftCopie(db, 'rapide'); c.nom = 'Revue rapide du chai de Saumur'; c.description = 'Tour de cave hebdomadaire : nez, défauts, note et avis.'; c.presentation = { ...(c.presentation || {}), titre: 'Revue de cave – chai de Saumur' };
    const id = must(ftSave(db, c, null, ''), 'fiche de dégustation').id; figeTout(db.fichesDegustation.find((x) => x.id === id), '2026-11-02T09:00:00.000Z'); }
  // prestations viniques : les bourbes récupérées dans le garde-vin sont livrées à la distillerie (« Livré à »)
  S({ type: 'sortie', sousType: 'distillerie', date: '2026-12-05', portionId: por('LI26-01', 'Garde-vin S9', '2026-12-05').id, volL: 140, motif: 'Prestations viniques', destinataire: 'Distillerie du Val (fictive)', ref: 'DSA 26-1205-01',
    champs: champs('distillerie', { odestination: 'Distillerie', onature: 'Bourbes', otav: '4,5' }), operateurs: [OPR.yr] });

  /* ===== 14. (0.137.0-alpha.1) Crémant de Loire et liqueur de chaptalisation, client qui confie son vin, contrats d'achat et coopérative,
     déclaration de récolte 2026 (eDR Champagne, relevés des vendeurs), documents joints fictifs ===== */
  // vin de base de Crémant de Loire : pesées, pressurage, liqueur de chaptalisation préparée en cuve (moût de fonte), enrichissement qui la verse
  must(vignobleAppellationAjouter(db, 'loire:cremant de loire', ''), 'appellation Crémant de Loire'); db.settings.profilViticole.le = EXEMPLE_JOUR;
  APP.cl = app('loire:cremant de loire');
  PARC.per = must(parcelleSave(db, { nom: 'Les Perrières', cruId: cru('Saumur'), lieuDit: 'Les Perrières', cadastre: 'BK 19', surface: 70, cepageId: 'chenin', annee: '2001', apporteurId: TUF, appellationId: APP.cl }), 'parcelle Les Perrières').id;
  cont('s10', 'Cuve S10', 'cuve', 'inox', 2025, 3500); cont('s11', 'Cuve S11 (liqueurs)', 'cuve', 'inox', 2025, 250, { notes: 'Petite cuve des liqueurs de chaptalisation' });
  const cl1 = pesee('2026-09-21', '08:30', 'chenin', 2200, 'per', 'Saumur', APP.cl, { tap: 9.6 });
  const cl2 = pesee('2026-09-21', '10:10', 'chenin', 1800, 'per', 'Saumur', APP.cl, { tap: 9.7 });
  presser('2026-09-21', 'PCL26-01', 'Chenin 2026 – Crémant de Loire, pressée 1', [{ apportId: cl1, kg: 2200 }, { apportId: cl2, kg: 1800 }], [{ fractionId: 'cuvee', volL: 2500, contenantId: CS.s10, code: 'PCL26-01-C' }], { heureDebut: '11:00', heureFin: '14:30', tavp: 9.6, bourbesL: 90 });
  an('2026-09-21', 'PCL26-01-C', 'Cuve S10', 'm_mout', { tap: 9.6, at: 7.4, ph: 3.02, azote: 162 });
  { const date = '2026-09-22'; const k = sucreVolPhysique(db); const p = por('PCL26-01-C', 'Cuve S10', date); const sMout = Math.round(9.6 * chaptalReglages(db).sucresTap * 10) / 10;
    const rc = must(liqChaptalRecette(db, { methode: 'liqueur_mout', titreGL: 600, volL: 160, sMout, k }), 'recette de la liqueur de chaptalisation');
    const fo = liqueurFonteSpec({ titreGL: 600, methode: 'liqueur_mout', teneurGL: rc.teneurGL, sMout, sucreKg: Math.round(rc.sucreKg * 10) / 10, vinL: Math.round(rc.baseL * 10) / 10, volSucreLkg: k, sucreProduitId: pr('Sucre de canne'), sucreArrivageId: ar('SUC-2609') });
    const ls = liqLigneSucre(db, fo); if (!ls || !ls.ligne) throw new Error('Jeu d’exemple enrichi : sucre de la liqueur de chaptalisation');
    const lch = S({ type: 'preparation', date, ptype: 'liqueur_chaptal', qualifId: 'conv', code: 'LCH-26-01', volL: 160, contenantId: CS.s11, fonte: fo, sourcePortionId: p.id, sourceVolL: fo.vinL, lignes: [ls.ligne], operateurs: [OPR.hb], notes: 'Liqueur de moût à 600 g/L, préparée avec le moût de la cuve S10.' }, 'liqueur de chaptalisation');
    const d2 = '2026-09-23'; const p2 = por('PCL26-01-C', 'Cuve S10', d2); const R = replay(db, d2);
    const c = enrichCalcul(db, R, { volL: p2.vol, tap: 9.6, tav: 10.8, methode: 'liqueur', prepId: lch.prepId, regions: lotRegions(db, R, p2.lotId) });
    if (!c || c.impossible || !(c.liqueurL > 0)) throw new Error('Jeu d’exemple enrichi : enrichissement par la liqueur impossible');
    const vL = Math.round(c.liqueurL * 10) / 10; if (vL > 160) throw new Error(`Jeu d’exemple enrichi : liqueur insuffisante (${vL} L)`);
    S({ type: 'intrant', sousType: 'enrichissement', date: d2, portionId: p2.id, lignes: [], prepUses: [{ prepId: lch.prepId, volL: vL }], motif: 'Enrichissement', operateurs: [OPR.hb],
      enrichissement: { tap: 9.6, tav: 10.8, methodeSaisie: 'liqueur', methode: 'liqueur_mout', prepId: lch.prepId, titre: 600, teneur: c.teneur, liqueurL: vL, volL: Math.round(c.volL), volFinalL: Math.round(c.volL + num(c.augmentationL)), augmentationL: Math.round(num(c.augmentationL) * 1000) / 1000, source: 'civc' } }); }
  S({ type: 'intrant', sousType: 'levurage', date: '2026-09-23', portionId: por('PCL26-01-C', 'Cuve S10', '2026-09-23').id, lignes: [ln('Levure fermentation primaire', 'LP-1026', 500)], motif: 'Levurage', stade: 'fa', operateurs: [OPR.hb] });
  [['2026-09-26', 1.061, 17], ['2026-10-01', 1.024, 17.5], ['2026-10-06', 0.995, 16]].forEach(([date, densite, tempC]) => S({ type: 'suivi', date, portionId: por('PCL26-01-C', 'Cuve S10', date).id, lignes: [], prepUses: [], motif: 'Suivi de fermentation', densite, tempC, operateurs: [OPR.yr] }));
  etape('2026-10-08', 'PCL26-01-C', 'fin_fa', { sousType: 'fin_fa' }); etape('2026-11-30', 'PCL26-01-C', 'vin_clair');
  an('2026-11-30', 'PCL26-01-C', 'Cuve S10', 'm_clair', { tav: 10.8, at: 6.6, ph: 3.06, so2t: 36, so2l: 12, sucres: 1.2 });

  // client qui confie son vin (comptes de propriété, option activée) : vin reçu au chai de Saumur, compte du client, lot attribué
  must(pcActiver(db, true, '', T0), 'comptes des partenaires');
  must(apporteurSave(db, { nom: 'Domaine des Coteaux Gris (client fictif)', commune: 'Brézé', notes: 'Vin confié pour élevage et mise à façon (exemple fictif)', compte: { client: true, relation: 'facon', taux: 0.5 } }), 'client');
  const CLI = apt('Domaine des Coteaux Gris (client fictif)');
  const rcp = S({ type: 'reprise', date: '2026-12-10', origine: 'achat', apporteurId: CLI, contenantId: CS.s5, volL: 1800, couleur: 'blanc', stade: 'elevage', ref: 'BR-2612-03', operateurs: QS,
    lotSpec: { code: 'CG25-01', designation: 'Saumur blanc 2025 – vin confié par le Domaine des Coteaux Gris', millesime: '2025', type: 'vin_clair', qualifId: 'conv', cepages: { chenin: 100 }, crus: { [cru('Saumur')]: 100 } } }, 'vin confié');
  { const R = replay(db, '2026-12-10'); const e = pcEtat(db, R, { kind: 'lot', id: lotDe('CG25-01') }); if (!e) throw new Error('Jeu d’exemple enrichi : vin confié');
    must(pcMouvSave(db, { date: '2026-12-10', partenaireId: CLI, type: 'confie', cat: pcCatDeCle(e.cle), volL: 1800, piece: 'BR-2612-03', opId: rcp.id, lotIds: [lotDe('CG25-01')], notes: 'Élevage sur lies jusqu’au printemps, puis mise à façon.' }, null, '', '2026-12-10T15:00:00.000Z'), 'vin confié au compte');
    must(pcAttribuer(db, R, { partenaireId: CLI, kind: 'lot', id: lotDe('CG25-01'), date: '2026-12-10' }, '', '2026-12-10T15:00:00.000Z'), 'lot attribué'); }

  // contrats d'achat (raisins, moûts), coopérative : un contrat pluriannuel enregistré, un contrat d'une campagne, un contrat de moûts, un associé
  must(caReglageSet(db, { actif: true, cooperative: true, tolerance: 10, retrait: 'Retrait d’un associé : à la fin de l’engagement, préavis de trois mois (statuts fictifs).', prix: 'Acompte à la livraison, solde après l’assemblée générale (exemple fictif).' }, '', T0), 'contrats d’achat');
  const CA1 = must(caSave(db, { partenaireId: apt('GAEC des Crayères'), type: 'pluriannuel', statut: 'enregistre', numeroInterpro: 'CC-2024-00000 (fictif)', enregistreLe: '2024-07-01', dateSignature: '2024-06-20', campagneDebut: 2024, campagneFin: 2028,
    objet: { produit: 'raisins', unite: 'kg', quantite: 3500, appellationIds: [APP.champ], cepageIds: ['pn'] }, prix: { mode: 'fixe', valeur: 7.6, unite: 'kg', paiement: 'champagne4' }, notes: 'Pinot noir de Verzenay.' }, null, '', '2024-06-20T10:00:00.000Z'), 'contrat 1').id;
  must(caAvenantSave(db, CA1, { date: '2026-08-20', campagne: 2026, quantite: 3800, motif: 'Rendement 2026 annoncé par l’appellation', numeroInterpro: '' }, null, '', '2026-08-20T10:00:00.000Z'), 'avenant');
  must(caEcheancesSet(db, CA1, 2026, caEcheancesProposees(caContratDe(db, CA1), 2026, [])), 'échéances');
  must(caEcheancePayer(db, CA1, 2026, caPaiements(caContratDe(db, CA1), 2026)[0].id, '2026-12-05', 'VIR-2612-005'), 'échéance payée');
  const CA2 = must(caSave(db, { partenaireId: apt('EARL Marchand'), type: 'ponctuel', statut: 'signe', dateSignature: '2026-07-15', campagneDebut: 2026, campagneFin: 2026,
    objet: { produit: 'raisins', unite: 'kg', quantite: 4000, cepageIds: ['pm'], cruIds: [cru('Passy-Grigny')] }, prix: { mode: 'fixe', valeur: 6.9, unite: 'kg', paiement: 'acompte15' }, notes: 'Meunier de Passy-Grigny.' }, null, '', '2026-07-15T10:00:00.000Z'), 'contrat 2').id;
  { const l = caSuivi(db, 2026).lignes.find((x) => x.contrat.id === CA2); must(caEcheancesSet(db, CA2, 2026, caEcheancesProposees(caContratDe(db, CA2), 2026, (l && l.items) || [])), 'échéances du contrat 2'); }
  must(caSave(db, { partenaireId: apt('Maison Dubois'), type: 'ponctuel', statut: 'signe', dateSignature: '2026-08-01', campagneDebut: 2026, campagneFin: 2026, objet: { produit: 'mouts', unite: 'hL', quantite: 26 },
    prix: { mode: 'fixe', valeur: 1150, unite: 'hL', paiement: 'libre', texte: 'Paiement à 60 jours de la livraison.' } }, null, '', '2026-08-01T10:00:00.000Z'), 'contrat 3');
  { const H = trouve(db.apporteurs, (a) => a.nom === 'Domaine Hennequin', 'Domaine Hennequin');
    must(apporteurSave(db, { ...H, associe: { numero: 'A-0007', adhesion: '2019-03-01', parts: [{ categorie: 'Parts sociales', nombre: 40, valeur: 15.25 }], engagement: { type: 'total', surfaceHa: 1.8, duree: 5, debut: '2024-08-01', tacite: true }, notes: 'Exemple fictif.' } }, H.id), 'associé coopérateur'); }
  figeTout(db.contratsAchat);

  // déclaration de récolte 2026 (document expérimental) : vos domaines, faire-valoir des parcelles, eDR Champagne, relevés des vendeurs
  must(docExpSet(db, 'declarationRecolte', true, ''), 'document declarationRecolte'); db.settings.experimental.le = T0;
  must(drReglageSet(db, { propres: [TUF, apt('Lefèvre Père & Fils')] }, '', T0), 'votre récolte');
  { const par = (nom) => trouve(db.parcelles, (p) => p.nom === nom, `parcelle ${nom}`);
    const pfv = (nom, x) => { const p = par(nom); must(parcelleSave(db, { ...p, ...x }, p.id), `faire-valoir ${nom}`); };
    pfv('Les Crayères', { faireValoir: 'fermage' }); pfv('Mont des Moulins', { faireValoir: 'metayage_especes', bailleur: 'Bailleur fictif', partage: 0.75 }); }
  { const id = must(drDeclCreer(db, 2026, '', T0), 'déclaration de récolte').id;
    must(drDeclInfos(db, id, { faitA: 'Épernay', signataire: 'Julien Morel', notes: 'Brouillon à vérifier avant la saisie dans VENDANGES (exemple fictif).' }, ''), 'informations de la déclaration');
    must(drDeclDestination(db, id, drCle(APP.sau, 'blanc'), { ligne: 'H', nom: 'Cave voisine (fictive)', moutL: 200, volL: 200 }, null, ''), 'moûts vendus');
    must(edrDeclReglage(db, id, 'pressoir', 'Centre de pressurage de l’avenue (fictif)', ''), 'pressoir de l’eDR');
    figeTout(drDeclDe(db, id)); }

  // documents joints fictifs : fiches de données de sécurité, fiche technique, ticket de pesée, certificat de jaugeage, ordre de fabrication
  // (les fichiers sont des PDF fictifs écrits sur l'appareil à l'ouverture du jeu d'exemple : exempleDocOctets)
  { const tk = trouve(db.ops, (o) => o.id === cl1, 'pesée du Crémant');
    const cibles = { 'docex-fds-sk': { type: 'produit', id: pr('Métabisulfite de potassium') }, 'docex-ft-lev': { type: 'produit', id: pr('Levure fermentation primaire') }, 'docex-fds-meche': { type: 'produitHygiene', id: PH_SO2 },
      'docex-ticket': { type: 'op', id: tk.id }, 'docex-jauge': { type: 'contenant', id: CS.s3 }, 'docex-ordre': { type: 'chantierMise', id: CHM } };
    EXEMPLE_DOCS.forEach((x) => must(docMetaAdd(db, { id: x.id, nom: x.nom, mime: 'application/pdf', taille: exempleDocOctets(x.id).length, cat: x.cat, cible: cibles[x.id], date: x.date, ...(x.revision ? { revision: x.revision } : {}),
      garde: { statut: 'ok', usage: 'document', famille: 'pdf', type: 'pdf', nomType: 'PDF', raisons: [], avertissements: [], taille: exempleDocOctets(x.id).length } }), `document ${x.nom}`)); }
  { const D = { cl: must(drmProduitSave(db, { libelle: 'Crémant de Loire (vins de base)', libelleFiscal: 'VT_IG_AOP', manuel: true }, null, ''), 'produit de la DRM Crémant de Loire').id };
    const sb = trouve(drmProduitsMaterialiser(db), (p) => p.libelle === 'Saumur blanc', 'produit Saumur blanc').id;
    ['PCL26-01', 'PCL26-01-C'].forEach((code) => must(drmRattacher(db, lotDe(code), D.cl), `rattachement de ${code}`)); must(drmRattacher(db, lotDe('CG25-01'), sb), 'rattachement du vin confié'); }

  Object.keys(db).forEach((k) => { base[k] = db[k]; });
  return base;
}
