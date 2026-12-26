/* ============ LECTURE DES FICHES TECHNIQUES ET DES FDS DES PRODUITS (0.84.0-alpha.1) ============
   Audit de la détection (docs/audit-fiches-produits/RAPPORT.md) : une seule lecture pour les produits œnologiques (intrants),
   d'hygiène et de maintenance, par le script et par l'assistant IA, puis une réunion de la FT et de la FDS d'un même produit.
   Choix validés par l'exploitation :
   - « au cas par cas » : codes (mentions H, pictogrammes, dates, version, n° d'urgence) d'après le script ; textes et classements
     d'après l'IA ; sans IA, le script seul (corrigé) ;
   - « selon la rubrique » : la FT pour l'emploi (dose, concentration, température, contact, mode d'emploi, rinçage, contact alimentaire,
     bio, forme, couleur, conditionnement), la FDS pour la sécurité et la composition, sinon le document le plus récent ; les valeurs
     différentes sont montrées dans la revue (conflits) ;
   - « systématiques + note » : seules les protections exigées à chaque utilisation sont cochées, les autres notées avec leur condition ;
   - « oui, les images » : un scan sans texte part en images à l'IA ;
   - intrants : famille, unité, forme, conditionnement, dose maximale (→ règles du produit, « à vérifier ») et sécurité comme l'hygiène.
   Fonctions pures (testées en Node) ; l'interface : 65b-intrants-fiches.jsx (dépôt), 66b-hygiene-produits.jsx (fiche d'hygiène). */
const FP_DOMAINES = [['oenologique', 'Produit œnologique (intrant)', 'produit'], ['hygiene', 'Produit d’hygiène', 'produitHygiene'], ['maintenance', 'Produit de maintenance', 'produitMaintenance']];
const fpCibleType = (d) => (FP_DOMAINES.find((x) => x[0] === d) || FP_DOMAINES[0])[2];
const fpDomaineDeType = (t) => (FP_DOMAINES.find((x) => x[2] === t) || FP_DOMAINES[0])[0];
const FP_BIO = [['oui', 'Oui'], ['non', 'Non']];
const FP_BIO_OUI = /(?:utilisable|autorise|conforme|certifie|approuve|valide|allowed|approved|suitable|permitted|compliant|authori[sz]ed)[^.\n]{0,60}(?:agriculture biologique|(?:vinification|oenologie|production|usage|utilisation|viticulture) biologique|\bbio\b|2018\/848|\becocert\b|\bnop\b|\borganic\b)|(?:agriculture biologique|\bbio\b|\borganic\b)[^.\n]{0,40}: ?(?:oui|yes)\b/;
// champs lus : [clé, libellé, nature, rubrique (emploi : la FT d'abord ; securite : la FDS d'abord ; identite : le plus récent), longueur]
const FP_CHAMPS = [
  ['nom', 'Nom du produit', 'texte', 'identite', 120], ['fabricant', 'Fabricant', 'texte', 'identite', 120],
  ['nsfNumero', 'N° d’enregistrement NSF', 'choix', 'identite'], ['nsfCodes', 'Catégorie NSF', 'liste', 'identite'], ['nsfLe', 'Date du certificat NSF', 'texte', 'identite', 10], // 0.163.0-alpha.1
  ['nature', 'Nature', 'choix', 'emploi'], ['classeAlim', 'Classe alimentaire', 'choix', 'emploi'], ['famille', 'Famille', 'choix', 'emploi'], ['type', 'Nature', 'choix', 'emploi'], ['forme', 'Forme', 'choix', 'emploi'], ['couleur', 'Couleur, aspect', 'texte', 'emploi', 60],
  ['unite', 'Unité', 'choix', 'emploi'], ['conditionnement', 'Conditionnement', 'texte', 'emploi', 200], ['usage', 'Usage', 'texte', 'emploi', 300],
  ['doseEmploi', 'Dose d’emploi', 'texte', 'emploi', 300], ['doseMax', 'Dose maximale', 'dose', 'emploi'], ['modeEmploi', 'Mode d’emploi', 'texte', 'emploi', 2000],
  ['concMin', 'Concentration d’emploi minimale', 'nb', 'emploi'], ['concMax', 'Concentration d’emploi maximale', 'nb', 'emploi'], ['concUnite', 'Unité de concentration', 'choix', 'emploi'],
  ['lieux', 'Lieux d’emploi', 'liste', 'emploi'], // 0.197.0-alpha.1 : devinés d'après la FT, jamais cochés d'office
  ['temperature', 'Température d’emploi', 'texte', 'emploi', 60], ['contact', 'Temps de contact', 'texte', 'emploi', 60], ['rincage', 'Rinçage à l’eau potable', 'choix', 'emploi'],
  ['contactAlimentaire', 'Apte au contact alimentaire', 'bool', 'emploi'], ['bio', 'Utilisable en bio', 'choix', 'emploi'], ['conservation', 'Conservation', 'texte', 'emploi', 300],
  ['allergenesListe', 'Allergènes', 'liste', 'emploi'], ['allergenes', 'Allergènes : précisions', 'texte', 'emploi', 300], ['usageBio', 'Utilisation en bio : précisions', 'texte', 'emploi', 300], ['composition', 'Composition', 'texte', 'securite', 600], ['stockage', 'Stockage', 'texte', 'securite', 1000],
  ['mention', 'Mention d’avertissement', 'choix', 'securite'], ['pictos', 'Pictogrammes de danger', 'liste', 'securite'], ['phrasesH', 'Mentions de danger', 'texte', 'securite', 4000],
  ['epi', 'Protections individuelles (systématiques)', 'liste', 'securite'], ['epiConditions', 'Protections selon les cas', 'texte', 'securite', 600],
  ['incompatibilites', 'Matières incompatibles', 'texte', 'securite', 1000], ['secours', 'Premiers secours', 'texte', 'securite', 2000], ['urgence', 'Numéro d’appel d’urgence', 'texte', 'securite', 200],
];
const fpChamp = (k) => FP_CHAMPS.find((x) => x[0] === k) || [k, k, 'texte', 'identite', 300];
const fpLib = (k) => fpChamp(k)[1];
// au cas par cas : ce que le script lit mieux que l'IA (codes, dates, numéros)
const FP_SCRIPT_D_ABORD = ['nsfNumero', 'nsfCodes', 'nsfLe', 'phrasesH', 'pictos', 'urgence', 'date', 'version'];
// champs repris sur chaque sorte de produit (dans l'ordre de la revue)
const FP_CHAMPS_CIBLE = {
  produit: ['fabricant', 'famille', 'forme', 'unite', 'conditionnement', 'composition', 'doseEmploi', 'doseMax', 'modeEmploi', 'stockage', 'conservation', // bio, allergènes, contact alimentaire : détections (16p) ; 0.99.0-alpha.2 : plus de « précisions » (allergènes, bio)
    'mention', 'pictos', 'phrasesH', 'epi', 'epiConditions', 'incompatibilites', 'secours', 'urgence'],
  produitHygiene: ['nom', 'fabricant', 'type', 'forme', 'couleur', 'composition', 'concMin', 'concMax', 'concUnite', 'temperature', 'contact', 'rincage', 'contactAlimentaire', 'bio', 'modeEmploi', 'lieux',
    'mention', 'pictos', 'phrasesH', 'epi', 'epiConditions', 'incompatibilites', 'stockage', 'secours', 'urgence'],
  produitMaintenance: ['fabricant', 'nature', 'classeAlim', 'nsfNumero', 'nsfCodes', 'nsfLe', 'contactAlimentaire', 'usage', 'forme', 'couleur', 'conditionnement', 'composition', 'temperature', 'modeEmploi', 'bio', 'lieux',
    'mention', 'pictos', 'phrasesH', 'epi', 'epiConditions', 'incompatibilites', 'stockage', 'secours', 'urgence'], // 0.159.0-alpha.1 : comme les produits d'hygiène
};
// 0.99.0-alpha.2 : listes où un document ajoute sans jamais retirer (pictogrammes de danger, protections obligatoires), dans l'ordre des listes d'origine
const FP_LISTES_AJOUT = ['pictos', 'epi'];
function fpListeOrdre(k, L) {
  const U = uniq(L || []); const ref = k === 'pictos' && typeof HYG_PICTOS !== 'undefined' ? HYG_PICTOS.map((x) => x[0]) : k === 'epi' && typeof HYG_EPI !== 'undefined' ? HYG_EPI.map((x) => x[0]) : [];
  return [...ref.filter((x) => U.includes(x)), ...U.filter((x) => !ref.includes(x))];
}
const fpVide = (v) => v == null || v === '' || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length);
const fpEgal = (a, b) => { const n = (v) => (Array.isArray(v) ? [...v].map(String).sort().join('|') : v && typeof v === 'object' ? JSON.stringify(v) : norm(String(v == null ? '' : v)).replace(/\s+/g, ' ').trim()); return n(a) === n(b); };

/* ---------- domaine du produit d'après le document ---------- */
const FP_MOTS_HYG = /\bnettoy|desinfect|detartr|detergent|degraiss|biocide|\bcip\b|lessive|savon|hypochlorite|peracetique|peroxyde d.hydrogene|sanitaire|desodoris|lave-?vaisselle|surfaces?\b|\bsols?\b|vitres|wc\b|alcalin chlore|mousse active/;
const FP_MOTS_MAINT = /lubrifi|graisse|huile (?:de base|minerale|hydraulique|de chaine)|\bcolle\b|adhesif|thermofusible|encre|\bsolvant de nettoyage|degrippant|anti-?corrosion|joint|mastic|frein filet|aerosol technique|wd-?40|silicone|pate a joint|imprim/;
const FP_MOTS_OENO = /\bvin|\bmout|vinification|\bo(?:e)?nolog|technologie alimentaire|\bmechage|futs?\b|barriques?|fermentation|levure|\bg\/hl\b|\bml\/hl\b|2019\/934|clarification|collage|sulfit|tanin|enzym|bacteri|bentonite|tirage|liqueur|stabilis|conforme au codex|oiv/;
function fpDomaineDevine(texte, nom) {
  // 0.84.0-alpha.1 (contrôle sur les documents de l'exploitation) : dans une FDS, la rubrique 1.2 (« Utilisation identifiée : œnologie ») fait foi —
  // les conseils de nettoyage de la rubrique 6 (« nettoyer les sols ») faisaient prendre un produit œnologique pour un produit d'hygiène
  if (nsfEstCertificat(texte)) { const c = nsfLire(texte).codes; return c.length && c.every((x) => /^[AC]/.test(x)) ? 'hygiene' : 'maintenance'; } // 0.163.0-alpha.1
  const u = /1\.2\.?\s*(?:utilisations? identifi|identified uses?|relevant identified)[\s\S]{0,600}?(?=\n\s*1\.3\b|$)/i.exec(String(texte || '').slice(0, 8000));
  if (u) {
    const z = plier(u[0].replace(/^[^\n]*\n?/, '')); const k = (re) => (z.match(new RegExp(re.source, 'g')) || []).length;
    const o1 = k(FP_MOTS_OENO); const h1 = k(FP_MOTS_HYG); const m1 = k(FP_MOTS_MAINT);
    if (m1 > o1 && m1 > h1) return 'maintenance'; if (h1 > o1) return 'hygiene'; if (o1 > h1) return 'oenologique';
  }
  const t = plier(`${nom || ''} ${String(texte || '').slice(0, 6000)}`); const n = (re) => (t.match(new RegExp(re.source, 'g')) || []).length;
  const o = n(FP_MOTS_OENO); const h = n(FP_MOTS_HYG); const m = n(FP_MOTS_MAINT);
  if (!o && !h && !m) return '';
  if (m > h && m >= o * 0.6) return 'maintenance';
  if (h >= o * 0.6 && h >= 2) return 'hygiene';
  return o >= h ? 'oenologique' : 'hygiene';
}

/* ---------- lecture par le script ---------- */
// valeur d'une étiquette (« Conditionnement : … », « Aspect ...... poudre ») : même ligne, sinon les lignes suivantes (jusqu'à n)
function fpEtiquette(lignes, F, re, n = 3, max = 300) {
  for (let i = 0; i < F.length; i += 1) {
    const m = re.exec(F[i]); if (!m) continue;
    let v = lignes[i].slice(m.index + m[0].length).replace(/^[\s:.…\-–]+/, '').split(/\s{3,}/)[0].trim();
    if (!v) { const L = []; for (let j = i + 1; j < Math.min(F.length, i + 1 + n); j += 1) { const x = lignes[j].trim(); if (!x || /:\s*$/.test(x) || /^[A-ZÀ-Ý\s'’]{6,}$/.test(x) && L.length) break; L.push(x); } v = L.join(' ; '); }
    v = v.replace(/\s+/g, ' ').trim(); if (v && /[a-z0-9]/i.test(v)) return v.slice(0, max);
  }
  return '';
}
// forme d'après l'aspect, l'état physique, la présentation ou le nom
function fpFormeDe(t) {
  const f = plier(t);
  if (/aerosol|\bgaz\b|\bco2\b|bouteille de gaz|gaz comprime/.test(f)) return 'gaz'; if (/\bmeches?\b|disques? de soufre|pastilles? de soufre/.test(f)) return 'meche';
  if (/comprime|pastille|tablette|effervescent|\bsachets?-dose/.test(f)) return 'pastille'; if (/\bgel\b|pateu|\bpate\b|mousse|graisse/.test(f)) return 'gel';
  if (/liquide|solution|\bliquid|suspension|emulsion|\bhuile\b/.test(f)) return 'liquide'; if (/poudre|granul|micro-?granul|solide|cristal|paillett|copeaux|chips|powder|\bsolid/.test(f)) return 'poudre';
  return '';
}
// forme d'après le texte entier : le mot le plus fréquent, nettement (« dissoudre dans une solution » ne fait pas un liquide)
function fpFormeVote(T) {
  const f = plier(T); const n = (re) => (f.match(re) || []).length;
  const c = [['poudre', n(/\bpoudres?\b|\bgranul[ée]s?\b|microgranul|\bgranules?\b/g)], ['liquide', n(/\bliquides?\b/g)], ['pastille', n(/\bcomprimes?\b|\bpastilles?\b|\btablettes?\b/g)]].sort((a, b) => b[1] - a[1]);
  return c[0][1] >= 2 && c[0][1] >= 2 * c[1][1] ? c[0][0] : '';
}
// dose maximale (légale, autorisée) : { valeur, unite: 'g/hL' | 'mL/hL', texte }
const FP_DOSE_MAX_LIB = /dose (?:legale )?maxim(?:ale|um)(?: legale| autorisee| reglementaire| d.emploi)?|dose legale|limite legale|maximum (?:legal|autorise)|dose limite|ne pas depasser|max(?:imum)?\.? legal/;
// 0.90.0-alpha.1 (audit, lot 5) : milliers espacés (« 1 000 mg/L ») ; « 1.000 mg/L » ou « 1.000 mL/hL » lus 1 000 (un point suivi de trois
// chiffres devant des milligrammes ou des millilitres est un séparateur de milliers) ; « < 0,5 g/L » garde son signe (signe : '<' | '≤') ;
// phrase citée depuis son vrai début (elle perdait sa première lettre en tête de texte)
const FP_DOSE_NB = '(\\d{1,3}(?:[ \\u00a0\\u202f]\\d{3})+(?:[.,]\\d+)?|\\d+(?:[.,]\\d+)?)';
function fpDoseMaxDe(texte) {
  const T = String(texte || ''); const F = plier(T); const re = new RegExp(FP_DOSE_MAX_LIB.source, 'g'); let m;
  while ((m = re.exec(F))) {
    const s = T.slice(m.index + m[0].length, m.index + m[0].length + 140); const d = new RegExp(`([<≤]\\s*=?\\s*|inf[ée]rieure? (?:ou [ée]gale? )?[àa]\\s*)?${FP_DOSE_NB}\\s*(mg|g|kg|ml|cl|l)\\s*\\/\\s*(hl|l|100\\s*kg|kg|q|t)\\b`, 'i').exec(s);
    if (!d) continue; const u = d[3].toLowerCase(); const par = d[4].toLowerCase().replace(/\s+/g, '');
    if (par !== 'hl' && par !== 'l') continue; // par 100 kg de raisin : pas une dose dans le vin
    let brut = d[2].replace(/[ \u00a0\u202f]/g, ''); if (/^[1-9]\d{0,2}\.\d{3}$/.test(brut) && (u === 'mg' || u === 'ml')) brut = brut.replace('.', '');
    let v = num(brut.replace(',', '.'));
    const masse = ['mg', 'g', 'kg'].includes(u); const unite = masse ? 'g/hL' : 'mL/hL';
    const fac = { mg: 0.001, g: 1, kg: 1000, ml: 1, cl: 10, l: 1000 }[u] * (par === 'l' ? 100 : 1); v = Math.round(v * fac * 1000) / 1000; if (!(v > 0) || v > 100000) continue;
    const nl = T.lastIndexOf('\n', m.index - 1); const pt = T.lastIndexOf('. ', m.index - 1);
    const deb = Math.max(0, m.index - 60, nl + 1, pt < 0 ? 0 : pt + 2); const ph = /^[^;\n]{0,160}/.exec(T.slice(deb))[0].replace(/\.\s.*$/, '.').trim(); // la phrase de la dose, depuis son début
    const signe = d[1] ? (/≤|=|[ée]gal/i.test(d[1]) ? '≤' : '<') : '';
    return { valeur: v, unite, texte: ph.slice(0, 160), ...(signe ? { signe } : {}) };
  }
  return null;
}
const fpDoseMaxTexte = (d) => (d && hasNum(d.valeur) ? `${d.signe ? d.signe + ' ' : ''}${String(d.valeur).replace('.', ',')} ${d.unite}` : '');
// concentration d'emploi d'un produit d'hygiène : « 1 à 2 % », « 0,5-1 % », « 10 à 20 g/L », « pur »
function fpConcDe(texte) {
  const T = String(texte || ''); const F = plier(T);
  const zone = /(?:concentration|dosage|dose|dilution|utiliser (?:a|entre)|s.emploie (?:a|entre)|solution a|en solution|diluer)/;
  const L = T.split('\n'); const FL = F.split('\n');
  const lignes = []; for (let i = 0; i < FL.length; i += 1) if (zone.test(FL[i]) || (i > 0 && zone.test(FL[i - 1]) && FL[i - 1].length < 60)) lignes.push(L[i].replace(/ /g, ' '));
  // 0.84.0-alpha.1 : une plage (« 1 à 3 % ») l'emporte sur une valeur seule citée avant (« diluer à 2 % » du mode d'emploi)
  for (const s of lignes) {
    const m = /(\d+(?:[.,]\d+)?)\s*(?:%|(g\/l|ml\/l|g\/hl|ml\/hl))?\s*(?:a|à|-|–|et)\s*(\d+(?:[.,]\d+)?)\s*(%|g\/l|ml\/l|g\/hl|ml\/hl)/i.exec(s);
    if (m) { const u = m[4].replace(/l$/i, 'L').replace(/hl$/i, 'hL').replace(/^ml/i, 'mL'); return { concMin: num(m[1].replace(',', '.')), concMax: num(m[3].replace(',', '.')), concUnite: u === '%' ? '%' : u }; }
  }
  for (const s of lignes) {
    const m = /(\d+(?:[.,]\d+)?)\s*(%|g\/l|ml\/l|g\/hl|ml\/hl)(?![\w/])/i.exec(s);
    if (m && !/ph|°|densite/.test(plier(s.slice(Math.max(0, m.index - 12), m.index)))) { const u = m[2].replace(/l$/i, 'L').replace(/hl$/i, 'hL').replace(/^ml/i, 'mL'); const v = num(m[1].replace(',', '.')); if (u !== '%' || v <= 100) return { concMin: v, concMax: v, concUnite: u === '%' ? '%' : u }; }
  }
  if (/\b(?:pret a l.emploi|prete a l.emploi|utiliser pur|s.utilise pur|utilisation pure|utilise pur|ne pas diluer|sans dilution|non dilue|produit pur|aerosol|spray|bombe)\b/.test(F)) return { concUnite: 'pur' };
  return null;
}
// lecture complète par le script : FT ou FDS, produit œnologique, d'hygiène ou de maintenance
// 0.90.0-alpha.1 (audit, lot 5) : fiche technique qui décrit plusieurs produits (deux rubriques au moins — dose, mode d'emploi,
// conditionnement, composition, conservation — écrites chacune deux fois ou plus en tête de ligne) : seul le premier produit est lu, il faut le dire
const FP_RUBRIQUES_UNIQUES = [/^doses? (?:d.emploi|d.utilisation|recommandees?|conseillees?|moyennes?)\b/, /^(?:mode d.emploi|mise en (?:oe|œ)uvre|preparation)\b/, /^conditionnements?\b/, /^composition\b/, /^(?:conservation|stockage)\b/];
const fpPlusieursProduits = (F) => FP_RUBRIQUES_UNIQUES.filter((re) => (F || []).filter((l) => re.test(String(l).trim())).length >= 2).length >= 2;
const FP_PLUSIEURS_TEXTE = 'Ce document semble décrire plusieurs produits : seul le premier est lu. Vérifiez chaque valeur, ou déposez un document par produit.';
function fpLire(texte, o = {}) {
  const T = String(texte || '').replace(/\r/g, '').replace(/[  ]/g, ' '); const base = ficheAnalyser(T, { titre: o.titre, fichier: o.fichier });
  const genre = o.genre || base.genre; const lignes = T.split('\n').map((x) => x.replace(/^\s*[·•▪●◦]\s*/, '').replace(/\s+$/, '')); const F = lignes.map((x) => plier(x));
  const v = {}; const pose = (k, x) => { if (!fpVide(x) && fpVide(v[k])) v[k] = x; };
  pose('nom', base.nom); pose('fabricant', base.fabricant);
  let fds = null;
  if (genre === 'fds') {
    fds = fdsAnalyser(T);
    ['nom', 'fabricant', 'composition', 'stockage', 'mention', 'pictos', 'phrasesH', 'epi', 'epiConditions', 'incompatibilites', 'secours', 'urgence', 'type', 'forme'].forEach((k) => pose(k, fds[k]));
  } else {
    const inf = ficheInfosScript(T, genre); ['fabricant', 'composition', 'doseEmploi', 'modeEmploi', 'stockage', 'conservation', 'allergenes', 'usageBio'].forEach((k) => pose(k, inf[k]));
    const asp = fpEtiquette(lignes, F, /^(?:aspect|etat physique|forme(?: physique)?|presentation|consistance|etat)\b[\s.…]*[:.…]/, 1, 80); pose('forme', fpFormeDe(asp));
    const coul = fpEtiquette(lignes, F, /^(?:couleur|teinte|colour|color)\b[\s.…]*[:.…]?/, 1, 60); pose('couleur', String(coul || '').split(/\s+[•·▪]\s+|\s*\.{4,}|\s{3,}/)[0].trim()); // 0.84.0-alpha.1 : valeur seule (pas la rubrique suivante sur la même ligne)
    const c = fpConcDe(T); if (c) Object.keys(c).forEach((k) => pose(k, c[k]));
    // 0.84.0-alpha.1 (contrôle sur les documents de l'exploitation) : recherche dans le texte plié ligne à ligne (FJ) et valeur recopiée du même texte
    // d'origine (LJ) — avant, la liste des lignes servait de texte (lignes jointes par des virgules) et la valeur était prise à côté (« érature »)
    const FJ = F.join('\n'); const LJ = lignes.join('\n');
    // 0.159.0-alpha.1 : plage de service d'un lubrifiant, degrés négatifs compris (« −20 °C / +150 °C », « -10 à 90 °C »)
    const plage = /(?:plage (?:de temperatures?|thermique)(?: d.utilisation| d.emploi| de service)?|temperatures? (?:d.utilisation|d.emploi|de service|de travail))[^\n\d:]{0,20}[:.]?\s*((?:de\s*)?[-−–+]?\s*\d+\s*(?:°\s*c)?\s*(?:a|\/|et|jusqu.a)\s*[-−–+]?\s*\d+\s*°\s*c)/.exec(FJ);
    if (plage && /[-−–+]\s*\d/.test(plage[1])) pose('temperature', LJ.slice(plage.index + plage[0].length - plage[1].length, plage.index + plage[0].length).trim());
    const temp = /(?:temperature(?: d.utilisation| d.emploi| de travail)?|a une temperature de|utiliser a)\s*[:.]?\s*((?:de\s*)?(?:(?:\d+|ambiante)\s*(?:a|à|-|–)\s*)?\d+\s*°\s*c(?:\s*(?:a|à|-|–)\s*\d+\s*°\s*c)?|ambiante|froid|chaud)/.exec(FJ);
    if (temp) pose('temperature', LJ.slice(temp.index + temp[0].length - temp[1].length, temp.index + temp[0].length).trim());
    const ct = /(?:temps de contact|duree de contact|temps d.action|laisser agir|contact)\s*(?:minimum\s*)?(?:de\s*)?[:.]?\s*((?:\d+\s*(?:a|à|-|–)\s*)?\d+\s*(?:min(?:utes?)?|h(?:eures?)?|s(?:econdes?)?)\b)/.exec(FJ);
    if (ct) pose('contact', LJ.slice(ct.index + ct[0].length - ct[1].length, ct.index + ct[0].length).trim());
    if (/rincer (?:abondamment |soigneusement )?(?:a l.eau|a l.eau potable)|rincage (?:a l.eau|obligatoire|abondant)|suivi d.un rincage|puis rincer/.test(FJ)) pose('rincage', 'oui'); else if (/sans rincage|ne necessite pas de rincage|pas de rincage/.test(FJ)) pose('rincage', 'non');
    const cond = fpEtiquette(lignes, F, /^(?:conditionnements?|emballages?|presentation commerciale|contenances?|packaging)\b[\s.…]*[:.…]?/, 3, 200); pose('conditionnement', cond.replace(/^[;\s]+/, ''));
  }
  if (!v.forme) pose('forme', fpFormeDe(v.nom || '') || fpFormeVote(T));
  if (!v.fabricant) pose('fabricant', fpSocieteDe(lignes));
  if (!v.fabricant) pose('fabricant', fpFournisseurConnu(T)); // 0.84.0-alpha.1
  const ca = typeof maintContactDetecter === 'function' ? maintContactDetecter(T) : ''; if (ca === 'oui') pose('contactAlimentaire', true); else if (ca === 'non') pose('contactAlimentaire', false);
  // 0.203.0-alpha.1 (audit L3b-01) : « non utilisable en bio » était lu « oui » — la négation est jugée d'abord, phrase par phrase (16db)
  { const P = clPhrases(T); const b = clJuger(P, REV_BIO, REV_POS); if (b === 'non' || (b === 'oui' && P.some((x) => FP_BIO_OUI.test(x)))) pose('bio', b); }
  const A = typeof allergenesDetecter === 'function' ? allergenesDetecter(T) : { presents: [] }; if (A.presents && A.presents.length) pose('allergenesListe', A.presents);
  const dom = o.domaine || fpDomaineDevine(T, v.nom);
  if (dom === 'oenologique' || !dom) {
    const fam = typeof catFamilleDevine === 'function' ? (catFamilleDevine(v.nom || '') || catFamilleDevine(`${v.nom || ''} ${(v.composition || '')} ${T.slice(0, 600)}`)) : ''; pose('famille', fam);
    const dm = fpDoseMaxDe(T); if (dm) pose('doseMax', dm);
  }
  if (dom === 'oenologique' || !dom) { const u = fpUniteDe(v.doseEmploi, v.conditionnement, v.forme); pose('unite', u); }
  if (dom === 'maintenance') { const x = nsfLire(T); pose('nsfNumero', x.numero); pose('nsfCodes', x.codes); pose('nsfLe', x.le); const cl = x.codes.map((c) => NSF_CLASSES[c]).find(Boolean); pose('classeAlim', x.ingredient ? '' : maintClasseDetecter(T) || cl || ''); if (v.classeAlim) v.contactAlimentaire = maintClasseContact(v.classeAlim) === 'oui'; }
  if (dom === 'maintenance') pose('usage', fpEtiquette(lignes, F, /^(?:domaines? d.(?:utilisation|application|emploi)|utilisations?|applications?|usages?)\b[\s.…]*[:.…]/, 2, 300));
  if (dom === 'maintenance') pose('nature', maintNatureDevine(`${v.nom || ''} ${v.usage || ''}`) || maintNatureDevine(T.slice(0, 1500))); // 0.159.0-alpha.1
  if (genre !== 'fds' && (dom === 'hygiene' || dom === 'maintenance')) pose('lieux', fpLieuxDevines(T)); // 0.197.0-alpha.1
  return { genre, domaine: dom, date: base.date, version: base.version || (fds && fds.fdsVersion) || '', vals: v, fds: !!(fds && fds.fds), rubriques: base.rubriques, plusieurs: genre !== 'fds' && fpPlusieursProduits(F) };
}
// société citée avec sa forme juridique (« LAFFORT SAS », « Martin Vialatte SAS ») : la plus fréquente
function fpSocieteDe(lignes) {
  const n = {}; const re = /(?<![\wÀ-ÿŒœ])((?:[A-ZÀ-ÝŒ][\wÀ-ÿŒœ&'’.-]*\s){0,3}[A-ZÀ-ÝŒ][\wÀ-ÿŒœ&'’.-]*)\s*,?\s+(SAS|SASU|SARL|SA|S\.A\.S\.?|S\.A\.|GmbH|AG|S\.?p\.?A\.?|SRL|S\.L\.|SL|Ltd\.?|Limited|Inc\.?|B\.?V\.?|N\.?V\.?)\b/g;
  (lignes || []).forEach((l) => { for (const m of String(l).matchAll(re)) { const x = `${m[1].trim()} ${m[2]}`.replace(/\s+/g, ' '); if (!/^(?:le|la|les|de|du|des|et|en|par|pour|au|aux|selon|conforme|the)\b/i.test(x) && x.length <= 60) n[x] = (n[x] || 0) + 1; } });
  const L = Object.keys(n).sort((a, b) => n[b] - n[a]); return L[0] || '';
}
// fournisseurs d'intrants des catalogues intégrés (16k, liste Ecocert 16ka) : cités dans une FT sans forme juridique (« … SOFRALAB et ne peut
// être modifié sans son accord ») ; le plus cité l'emporte — seulement quand aucun fabricant n'a été lu autrement
const FP_FOURNISSEURS = [['Sofralab', /\bsofralab\b/], ['Laffort', /\blaffort\b/], ['Institut Œnologique de Champagne (IOC)', /\bioc\b|institut oenologique de champagne/], ['Martin Vialatte', /\bmartin vialatte\b/],
  ['Oenofrance', /\boenofrance\b/], ['Lallemand', /\blallemand\b/], ['Enartis', /\benartis\b/], ['AEB', /\baeb\b/], ['Erbslöh', /\berbsloh\b/], ['Fermentis', /\bfermentis\b/], ['Agrovin', /\bagrovin\b/],
  ['Lamothe-Abiet', /\blamothe[- ]abiet\b/], ['Oenobrands', /\boenobrands\b/], ['Novonesis', /\bnovonesis\b/], ['Danstar', /\bdanstar\b/], ['Station Œnotechnique de Champagne (SOEC)', /\bsoec\b|station oenotechnique de champagne/],
  ['Groupe ICV', /\bgroupe icv\b/], ['Seguin Moreau', /\bseguin moreau\b/], ['Pronektar', /\bpronektar\b/], ['Biossent', /\bbiossent\b/], ['Protea', /\bprotea\b/], ['Takabio', /\btakabio\b/]];
function fpFournisseurConnu(texte) {
  const F = plier(String(texte || '')); let best = ''; let n0 = 0;
  FP_FOURNISSEURS.forEach(([nom, re]) => { const n = (F.match(new RegExp(re.source, 'g')) || []).length; if (n > n0) { n0 = n; best = nom; } });
  return best;
}
// unité de stock d'un intrant : d'après la dose (g/hL → g, mL/hL → mL), sinon la forme et le conditionnement
function fpUniteDe(dose, cond, forme) {
  const d = String(dose || ''); if (/\b(?:mL|cL|L)\s*\//i.test(d)) return 'mL'; if (/\bkg\s*\//.test(d)) return 'kg'; if (/\b(?:g|mg)\s*\//.test(d)) return 'g';
  if (forme === 'pastille' || forme === 'meche') return 'u'; if (forme === 'liquide') return 'mL'; if (forme === 'poudre' || forme === 'gel') return 'g';
  const c = String(cond || ''); if (/\d\s*(?:L|mL)\b/.test(c)) return 'mL'; if (/\d\s*(?:kg|g)\b/.test(c)) return 'g'; return '';
}

/* ---------- assistant IA ---------- */
// texte d'une FDS ramené à l'utile (rubriques 1 à 4 et 7 à 10, sous-rubriques de 9 sans les valeurs détaillées) : la rubrique 10 n'est plus coupée
function fdsCondense(texte, max = 16000) {
  const T = String(texte || ''); if (T.length <= max) return T;
  const L = T.split('\n'); const F = L.map((x) => plier(x).replace(/^\s*[·•▪●◦]\s*/, ''));
  const rep = typeof fdsLignesRepetees === 'function' ? fdsLignesRepetees(L) : new Set(); const repete = (i) => rep.has(fdsCleRepet(L[i]));
  let rub = 0; const garde = [1, 2, 3, 4, 7, 8, 9, 10]; const parRub = {};
  F.forEach((f, i) => { const m = /^\s*(?:rubrique|section)\s*0?(\d{1,2})\b/.exec(f) || /^\s*(\d{1,2})\s*[.:)]?\s+[a-z]{4}/.exec(f); if (m && +m[1] > rub && +m[1] <= 16) rub = +m[1]; if (repete(i)) return; (parRub[rub] = parRub[rub] || []).push(L[i]); });
  const tete = (parRub[0] || []).slice(0, 12); const parts = [tete.join('\n')];
  const part = Math.floor((max - tete.join('\n').length) / garde.length);
  const poids = { 1: 0.8, 2: 1.3, 3: 1.4, 4: 0.8, 7: 1, 8: 1.4, 9: 0.6, 10: 0.7 };
  garde.forEach((k) => { const t = (parRub[k] || []).join('\n'); if (t) parts.push(t.slice(0, Math.round(part * poids[k]))); });
  return parts.filter(Boolean).join('\n').slice(0, max);
}
const IA_FP_VALEURS = () => ({
  famille: (typeof CATALOGUE_FAMILLES !== 'undefined' ? CATALOGUE_FAMILLES.map((x) => x[0]) : []), type: HYG_TYPES.map((x) => x[0]), forme: HYG_FORMES.map((x) => x[0]),
  concUnite: HYG_CONC.map((x) => x[0]), epi: HYG_EPI.map((x) => x[0]), pictos: HYG_PICTOS.map((x) => x[0]), allergenes: (typeof ALLERGENES !== 'undefined' ? ALLERGENES.map((x) => x[0]) : []),
});
const ias = (n) => ({ type: 'string', nullable: true, maxLength: n });
const IA_FP_SCHEMA = { type: 'object', properties: {
  domaine: ias(20), nom: ias(120), fabricant: ias(120), date: ias(20), version: ias(30), famille: ias(40), type: ias(30), forme: ias(20), couleur: ias(60), unite: ias(10), conditionnement: ias(200), usage: ias(300),
  doseEmploi: ias(300), doseMax: { type: 'object', nullable: true, properties: { valeur: { type: 'number', nullable: true, uniteDe: 'unite' }, unite: ias(20), texte: ias(200) } }, modeEmploi: ias(2000),
  concMin: { type: 'number', nullable: true }, concMax: { type: 'number', nullable: true }, concUnite: ias(10), temperature: ias(60), contact: ias(60), rincage: ias(10),
  nsfNumero: ias(20), nsfCategorie: ias(20), contactAlimentaire: { type: 'boolean', nullable: true }, bio: ias(10), conservation: ias(300), allergenes: { type: 'array', nullable: true, maxItems: 12, items: { type: 'string', maxLength: 20 } },
  composition: ias(600), stockage: ias(1000), mention: ias(20), pictos: { type: 'array', nullable: true, maxItems: 9, items: { type: 'string', maxLength: 8 } }, phrasesH: ias(4000),
  epi: { type: 'array', nullable: true, maxItems: 6, items: { type: 'string', maxLength: 12 } }, epiConditions: { type: 'array', nullable: true, maxItems: 8, items: { type: 'object', properties: { epi: ias(12), condition: ias(200) } } },
  incompatibilites: ias(1000), secours: ias(2000), urgence: ias(200),
} };
// une demande pour un document (ou plusieurs documents d'un même produit) : texte borné (FDS ramenée à l'utile), scan → images
function iaPromptFicheProduit(o) {
  o = o || {}; const V = IA_FP_VALEURS(); const docs = (o.documents || []).filter((d) => d && (d.texte || d.images));
  const budget = Math.max(6000, Math.floor(30000 / Math.max(1, docs.length)));
  const system = 'Tu aides une cave (vinification) à remplir la fiche de ses produits — produits œnologiques, produits de nettoyage et de désinfection, produits de maintenance — à partir des documents de leurs fournisseurs (fiche technique FT, fiche de données de sécurité FDS, certificat). Tu ne reprends que ce que les documents disent, sans rien inventer ni déduire, de façon concise. Tu réponds uniquement par un objet JSON valide.';
  const desc = [
    `"domaine": "oenologique" (ajouté au vin, au moût, auxiliaire de vinification) | "hygiene" (nettoyage, désinfection, détartrage) | "maintenance" (lubrifiant, graisse, colle, encre, solvant technique)`,
    '"nom": nom commercial tel qu’écrit', '"fabricant": raison sociale de la société qui fabrique ou commercialise', '"date": date de révision du document, AAAA-MM-JJ', '"version": n° de version ou de révision',
    `"famille": pour un produit œnologique, l’une de ${JSON.stringify(V.famille)}`, `"type": pour un produit d’hygiène, l’une de ${JSON.stringify(V.type)}`, `"forme": l’une de ${JSON.stringify(V.forme)} (poudre = poudre, granulés, solide ; gaz = aérosol)`,
    '"couleur": couleur ou aspect tel qu’écrit', '"unite": unité dans laquelle on dose le produit : "g", "kg", "mL", "L" ou "u"', '"conditionnement": conditionnements tels qu’écrits', '"usage": pour un produit de maintenance, son usage en une phrase',
    '"doseEmploi": doses d’emploi conseillées avec leurs unités', '"doseMax": dose maximale LÉGALE ou autorisée dans le vin seulement si le document l’écrit : {"valeur": nombre, "unite": "g/hL" | "mL/hL" | autre telle qu’écrite, "texte": phrase du document}',
    '"modeEmploi": préparation et mise en œuvre en deux ou trois phrases', `"concMin", "concMax": concentration d’emploi d’un produit d’hygiène (nombres) ; "concUnite": l’une de ${JSON.stringify(V.concUnite)} telle qu’écrite (jamais « % » si le document dit g/L ; "pur" pour un produit prêt à l’emploi, utilisé pur ou non dilué)`,
    '"temperature": température d’emploi telle qu’écrite', '"contact": temps de contact tel qu’écrit', '"rincage": "oui" si un rinçage à l’eau potable est demandé, "non" si le document dit sans rinçage',
    '"contactAlimentaire": true si le document dit le produit apte au contact des denrées (ou NSF H1, règlement 1935/2004), false s’il dit le contraire', '"bio": "oui" si utilisable en agriculture biologique d’après le document (2018/848, Ecocert…), "non" s’il dit le contraire',
    '"nsfNumero": n° d’enregistrement NSF du produit (chiffres ; jamais le n° de la société « Company No »)', '"nsfCategorie": code(s) de catégorie NSF tels qu’écrits (H1, H2, 3H, HT1, S3…)',
    '"conservation": durée de conservation, DDM, après ouverture', `"allergenes": allergènes PRÉSENTS déclarés, parmi ${JSON.stringify(V.allergenes)}`,
    '"composition": substances ou matières actives et leurs concentrations, en une phrase', '"stockage": conditions de stockage', '"mention": "danger" ou "attention" (mention d’avertissement du mélange)',
    `"pictos": pictogrammes du MÉLANGE parmi ${JSON.stringify(V.pictos)}`, '"phrasesH": mentions de danger H et EUH du MÉLANGE (rubrique 2, pas celles des substances de la rubrique 3), « code : texte » séparées par « ; »',
    `"epi": protections individuelles exigées à CHAQUE utilisation, parmi ${JSON.stringify(V.epi)} (une protection exigée seulement dans un cas précis — ventilation insuffisante, projection, transvasement, « si nécessaire » — va dans "epiConditions")`,
    '"epiConditions": [{"epi": l’une des protections, "condition": la condition telle qu’écrite}]', '"incompatibilites": matières incompatibles (rubrique 10.5)', '"secours": premiers secours en bref, par voie d’exposition', '"urgence": numéro d’appel d’urgence avec son libellé court',
  ];
  const parDoc = docs.map((d, i) => {
    const g = d.genre === 'fds' ? 'fiche de données de sécurité' : d.genre === 'ft' ? 'fiche technique' : d.genre === 'nsf' ? 'certificat d’enregistrement NSF' : d.genre === 'certificat' ? 'certificat ou attestation' : 'document';
    const t = d.genre === 'fds' ? fdsCondense(d.texte, budget) : String(d.texte || '').slice(0, budget);
    return `Document ${i + 1} : « ${String(d.fichier || 'document').slice(0, 120)} » (${g}${d.ocr ? ', texte reconnu sur un scan : il peut contenir des erreurs' : ''}${d.images ? `, ${d.images} image(s) de ses pages jointe(s)` : ''})${t ? `\n${iaDonnee(t)}` : ''}`;
  });
  const texte = `Produit : ${o.nom || '(d’après les documents)'}${o.domaine ? ` — ${(FP_DOMAINES.find((x) => x[0] === o.domaine) || [0, ''])[1]}` : ''}\n\n${parDoc.join('\n\n')}\n\nRéponds par un objet JSON avec ces clés (null quand les documents ne le disent pas) :\n${desc.map((x) => `- ${x}`).join('\n')}`;
  return { system, texte, max: 4000, schema: IA_FP_SCHEMA, nom: 'fiche_produit' };
}
function iaLireFicheProduit(o) {
  if (!o || typeof o !== 'object') return null; const out = {}; const V = IA_FP_VALEURS();
  const t = (k, n) => { const v = iaTexte(o[k], n); if (v && !/^(?:aucune? (?:information|indication|mention|donnee)|non (?:precise|indique|communique|disponible)e?s?|n\.?\s?d\.?)\.?$/i.test(plier(v))) out[k] = v; };
  const parmi = (k, L, cle) => { const v = iaNul(o[k]) ? '' : plier(String(o[k]).trim()).replace(/[’']/g, ' '); const x = L.find((y) => plier(y).replace(/[’']/g, ' ') === v); if (x) out[cle || k] = x; };
  t('nom', 120); t('fabricant', 120); const d = iaDateDe(o.date); if (d) out.date = d; t('version', 30);
  parmi('domaine', FP_DOMAINES.map((x) => x[0])); parmi('famille', V.famille); parmi('type', V.type); parmi('forme', V.forme); t('couleur', 60); parmi('unite', ['g', 'kg', 'mL', 'L', 'u']);
  if (o.unite && !out.unite) { const u = String(o.unite).trim().toLowerCase(); out.unite = u === 'ml' ? 'mL' : u === 'l' ? 'L' : u === 'g' || u === 'kg' || u === 'u' ? u : undefined; if (!out.unite) delete out.unite; }
  t('conditionnement', 200); t('usage', 300); t('doseEmploi', 300); t('modeEmploi', 2000); t('temperature', 60); t('contact', 60); t('conservation', 300);
  if (o.doseMax && typeof o.doseMax === 'object' && hasNum(o.doseMax.valeur) && num(o.doseMax.valeur) > 0) { const u = plier(String(o.doseMax.unite || '')).replace(/\s/g, ''); const un = /^(?:g|mg|kg)\/(?:hl|l)$/.test(u) ? 'g/hL' : /^(?:ml|cl|l)\/(?:hl|l)$/.test(u) ? 'mL/hL' : '';
    if (un) { const fac = ({ 'mg/l': 0.1, 'g/l': 100, 'kg/hl': 1000, 'cl/hl': 10, 'l/hl': 1000, 'ml/l': 100 })[u] || 1; out.doseMax = { valeur: Math.round(num(o.doseMax.valeur) * fac * 1000) / 1000, unite: un, texte: iaTexte(o.doseMax.texte, 160) || '' }; if (!clDoseOk(out.doseMax)) delete out.doseMax; /* 0.203.0-alpha.1 (L3b-05) : dose impossible jamais reprise */ } }
  ['concMin', 'concMax'].forEach((k) => { const v = o[k]; if (!iaNul(v) && hasNum(String(v).replace(',', '.')) && num(String(v).replace(',', '.')) >= 0) out[k] = num(String(v).replace(',', '.')); });
  if (!iaNul(o.concUnite)) { const u = plier(String(o.concUnite)).replace(/\s/g, ''); const x = HYG_CONC.find((y) => plier(y[0]) === u) || (/^%|pourcent|v\/v|p\/p|m\/m/.test(u) ? ['%'] : null); if (x) out.concUnite = x[0]; else { delete out.concMin; delete out.concMax; } } // unité non reconnue : pas de concentration supposée en %
  parmi('rincage', ['oui', 'non']); parmi('bio', ['oui', 'non']); if (typeof o.contactAlimentaire === 'boolean') out.contactAlimentaire = o.contactAlimentaire;
  { const n = /^\D{0,20}(\d{5,7})$/.exec(String(iaNul(o.nsfNumero) ? '' : o.nsfNumero).trim()); if (n) out.nsfNumero = n[1]; const c = nsfCodesNorm(iaNul(o.nsfCategorie) ? '' : o.nsfCategorie); if (c.length) out.nsfCodes = c; } // 0.163.0-alpha.1
  const al = (Array.isArray(o.allergenes) ? o.allergenes : []).map((x) => plier(String(x || '')).replace(/[^a-z]/g, '')).map((x) => V.allergenes.find((a) => plier(a) === x)).filter(Boolean); if (al.length) out.allergenesListe = uniq(al);
  t('composition', 600); t('stockage', 1000); parmi('mention', ['danger', 'attention']); if (!out.mention && /^warning$/i.test(String(o.mention || ''))) out.mention = 'attention';
  const pi = (Array.isArray(o.pictos) ? o.pictos : String(o.pictos || '').split(/[,;\s]+/)).map((x) => String(x || '').toUpperCase().replace(/^GHS/, 'SGH').replace(/^SGH(\d)$/, 'SGH0$1')).filter((x) => V.pictos.includes(x)); if (pi.length) out.pictos = uniq(pi);
  if (Array.isArray(o.phrasesH)) out.phrasesH = o.phrasesH.filter((x) => !iaNul(x)).join('\n').slice(0, 4000); else t('phrasesH', 4000); if (out.phrasesH) out.phrasesH = out.phrasesH.replace(/\s*;\s*(?=(?:EUH|H)\s?\d{3})/g, '\n');
  const ep = (Array.isArray(o.epi) ? o.epi : []).map((x) => plier(String(x || '')).replace(/[^a-z]/g, '')).filter((x) => V.epi.includes(x)); if (ep.length) out.epi = HYG_EPI.map((x) => x[0]).filter((k) => ep.includes(k));
  const ec = (Array.isArray(o.epiConditions) ? o.epiConditions : []).filter((x) => x && typeof x === 'object').map((x) => ({ k: plier(String(x.epi || '')).replace(/[^a-z]/g, ''), c: iaTexte(x.condition, 200) })).filter((x) => V.epi.includes(x.k) && x.c && !(out.epi || []).includes(x.k));
  if (ec.length) out.epiConditions = HYG_EPI.filter(([k]) => ec.some((x) => x.k === k)).map(([k, l]) => `${l} : ${ec.filter((x) => x.k === k).map((x) => x.c).join(' ; ')}`).join('\n').slice(0, 600);
  t('incompatibilites', 1000); t('secours', 2000); t('urgence', 200);
  return out;
}

/* ---------- réunions ---------- */
// script + IA d'un même document, au cas par cas : src = { clé: 'script' | 'ia' }
// 0.90.0-alpha.1 (audit M-M9) : pour un nombre ou un choix (FP_ECART_SCRIPT_IA), deux lectures différentes du même document sont un écart
// signalé — ecarts = [{ k, script, ia }] ; la valeur de l'IA reste retenue, mais elle n'est jamais cochée d'office (fpReunir : conflit « lecture »)
const FP_ECART_SCRIPT_IA = ['doseMax', 'concMin', 'concMax', 'concUnite', 'mention', 'forme', 'famille', 'type', 'unite', 'bio', 'contactAlimentaire']; // 0.203.0-alpha.1 : bio et contact alimentaire
const fpEgalChamp = (k, a, b) => (k === 'doseMax' ? !!a && !!b && Math.abs(num(a.valeur) - num(b.valeur)) < 1e-9 && String(a.unite || '') === String(b.unite || '')
  : k === 'concMin' || k === 'concMax' ? Math.abs(num(a) - num(b)) < 1e-9 : fpEgal(a, b));
function fpFusion(script, ia) {
  const vals = {}; const src = {}; const ecarts = []; const S = script || {}; const I = ia || {};
  uniq([...Object.keys(S), ...Object.keys(I)]).forEach((k) => {
    const s = S[k]; const i = I[k]; const scriptDabord = FP_SCRIPT_D_ABORD.includes(k);
    // conformité lue de deux façons : le refus est retenu (0.203.0-alpha.1)
    const refus = (k === 'bio' || k === 'contactAlimentaire') && !fpVide(s) && !fpVide(i) && !clEstOui(k, s);
    const [v, o] = refus ? [s, 'script'] : fpVide(i) ? [s, 'script'] : fpVide(s) ? [i, 'ia'] : scriptDabord ? [s, 'script'] : [i, 'ia'];
    if (!fpVide(v)) { vals[k] = v; src[k] = o === 'ia' && !fpVide(s) && clReglementaire(k) && fpEgalChamp(k, s, i) ? 'script' : o; } // valeur réglementaire lue pareil par les deux : pas « l'IA seule »
    if (!fpVide(s) && !fpVide(i) && !scriptDabord && FP_ECART_SCRIPT_IA.includes(k) && !fpEgalChamp(k, s, i)) ecarts.push({ k, script: s, ia: i });
  });
  return { vals, src, ecarts };
}
// plusieurs documents d'un même produit (FT, FDS…) : la FT pour l'emploi, la FDS pour la sécurité et la composition, sinon le plus récent ;
// lectures = [{ genre, date, fichier, vals, src, ecarts? }] → { vals, src: { clé: { fichier, genre, origine } }, conflits: [{ k, lib, valeurs: [{ v, fichier, genre, origine? }], retenu, lecture? }] }
// (lecture : true = le script et l'IA ont lu deux valeurs dans le même document, valeurs[].origine = 'script' | 'ia')
function fpReunir(lectures) {
  const L = (lectures || []).filter((x) => x && x.vals); const vals = {}; const src = {}; const conflits = [];
  const rang = (x, rub) => { const g = x.genre; const p = rub === 'emploi' ? (g === 'ft' ? 0 : g === 'fds' ? 2 : 1) : rub === 'securite' ? (g === 'fds' ? 0 : g === 'ft' ? 2 : 1) : 1; return p; };
  const cles = uniq(L.flatMap((x) => Object.keys(x.vals)));
  cles.forEach((k) => {
    const rub = fpChamp(k)[3]; const avec = L.filter((x) => !fpVide(x.vals[k]));
    if (!avec.length) return;
    const tri = avec.slice().sort((a, b) => rang(a, rub) - rang(b, rub) || String(b.date || '').localeCompare(String(a.date || '')));
    const r = tri[0]; vals[k] = r.vals[k]; src[k] = { fichier: r.fichier || '', genre: r.genre || '', origine: (r.src || {})[k] || 'script' };
    const diff = avec.filter((x) => !fpEgal(x.vals[k], r.vals[k]));
    if (diff.length && fpChamp(k)[2] !== 'texte') conflits.push({ k, lib: fpLib(k), valeurs: avec.map((x) => ({ v: x.vals[k], fichier: x.fichier || '', genre: x.genre || '' })), retenu: r.fichier || '' });
    else { const ec = (r.ecarts || []).find((e) => e.k === k); if (ec) conflits.push({ k, lib: fpLib(k), lecture: true, valeurs: [{ v: ec.script, fichier: r.fichier || '', genre: r.genre || '', origine: 'script' }, { v: ec.ia, fichier: r.fichier || '', genre: r.genre || '', origine: 'ia' }], retenu: r.fichier || '' }); }
  });
  return { vals, src, conflits };
}
// phrase d'un conflit (revue d'un dépôt, d'une FDS relue) : entre deux documents, ou entre les deux lectures d'un même document
function fpConflitTexte(c, nomDe) {
  if (!c) return ''; const N = nomDe || ((y) => y.fichier);
  if (c.lecture) { const de = (o) => fpTexte(c.k, (c.valeurs.find((y) => y.origine === o) || {}).v); return `Deux lectures différentes de « ${c.retenu} » : lecture automatique « ${de('script')} », assistant IA « ${de('ia')} » — à vérifier dans le document avant de reprendre la valeur.`; }
  return `Valeurs différentes : ${c.valeurs.map((y) => `${N(y)} « ${fpTexte(c.k, y.v)} »`).join(' · ')} — retenue : celle de « ${c.retenu} »`;
}
// valeur lisible d'un champ (revue, conflits)
function fpTexte(k, v) {
  if (fpVide(v)) return ''; const T = (L, x) => (L.find((y) => y[0] === x) || [x, x])[1];
  if (k === 'famille') return typeof famLabel === 'function' ? famLabel(v) : v; if (k === 'type') return T(HYG_TYPES, v); if (k === 'forme') return T(HYG_FORMES, v);
  if (k === 'nature') return T(PMAINT_NATURES, v); if (k === 'classeAlim') return T(PMAINT_CLASSES, v);
  if (k === 'nsfCodes') return v.join(', '); if (k === 'nsfLe') return fmtDate(v);
  if (k === 'mention') return T(HYG_MENTIONS, v); if (k === 'rincage') return v === 'oui' ? 'Rinçage à l’eau potable' : 'Sans rinçage'; if (k === 'bio') return v === 'oui' ? 'Oui' : 'Non';
  if (k === 'contactAlimentaire') return v ? 'Oui' : 'Non'; if (k === 'pictos') return v.map((c) => `${c} ${T(HYG_PICTOS, c)}`).join(', '); if (k === 'epi') return v.map((x) => T(HYG_EPI, x)).join(', ');
  if (k === 'lieux') return v.map(hygLieuNom).join(', ');
  if (k === 'allergenesListe') return v.map((x) => (typeof allergeneCourt === 'function' ? allergeneCourt(x) : x)).join(', '); if (k === 'doseMax') return fpDoseMaxTexte(v);
  if (k === 'concMin' || k === 'concMax') return String(v).replace('.', ','); if (k === 'unite') return v === 'u' ? 'unité(s)' : v;
  return String(v);
}

/* ---------- vers les fiches ---------- */
const fpQualifsBio = (db) => (typeof qualifList === 'function' ? qualifList(db) : []).filter((q) => q && !q.masque && qualifEstBio(q)).map((q) => q.id);
// valeurs d'une fiche existante dans le modèle des lectures (pour comparer)
function fpValeursCible(db, cible) {
  const p = typeof ficheObjDe === 'function' ? ficheObjDe(db, cible) : null; if (!p) return {}; const o = { ...p };
  if (cible.type === 'produit') { o.allergenesListe = Array.isArray(p.allergenesListe) ? p.allergenesListe : []; const r = (db.regles || []).find((x) => x.produitId === p.id && x.qualifId === 'conv'); if (r && hasNum(r.doseMax)) o.doseMax = { valeur: num(r.doseMax), unite: doseUnit(p.unite) }; o.bio = ''; }
  if (cible.type === 'produitHygiene') { o.contactAlimentaire = !!p.contactAlimentaire; }
  if (cible.type === 'produitMaintenance') { o.nsfNumero = nsfNumero(p); o.contactAlimentaire = p.contactAlimentaire === 'oui' ? true : p.contactAlimentaire === 'non' ? false : ''; }
  return o;
}
// propositions de la revue pour une fiche : champs lus qui complètent (cochés) ou changeraient (décochés) la fiche ; identiques omis
function fpPropositions(db, cible, reunion, creation) {
  const type = cible ? cible.type : 'produit'; const V = (reunion && reunion.vals) || {}; const cur = creation ? {} : fpValeursCible(db, cible);
  const out = [];
  const liste = [...(FP_CHAMPS_CIBLE[type] || []), ...(creation && type === 'produit' ? ['allergenesListe', 'bio'] : [])];
  liste.forEach((k) => {
    let v = V[k]; if (fpVide(v)) return;
    if (k === 'nom' && !creation) return; if (k === 'doseMax' && type === 'produit' && (!v || !hasNum(v.valeur))) return;
    if (type === 'produit' && k === 'unite' && !creation) return; // l'unité d'un intrant existant (stocks, doses) ne change pas d'après un document
    if (type === 'produitHygiene' && (k === 'concMin' || k === 'concMax')) v = num(v);
    const act = cur[k]; const vide = fpVide(act) || act === false && k !== 'contactAlimentaire';
    if (!vide && fpEgal(act, v)) return;
    const cf = ((reunion && reunion.conflits) || []).find((c) => c.k === k);
    // 0.99.0-alpha.2 : pictogrammes et protections déjà cochés sur la fiche — ceux du document s'y ajoutent (rien n'est retiré), cochés d'office
    let ajout = false;
    if (!vide && FP_LISTES_AJOUT.includes(k) && Array.isArray(act) && Array.isArray(v)) { const plus = v.filter((x) => !act.includes(x)); if (!plus.length) return; v = fpListeOrdre(k, [...act, ...plus]); ajout = true; }
    out.push({ k, lab: fpLib(k), v, aff: fpTexte(k, v), src: ((reunion.src || {})[k] || {}).origine || 'script', fichier: ((reunion.src || {})[k] || {}).fichier || '', actuel: vide ? '' : fpTexte(k, act), complete: (vide || ajout) && k !== 'lieux', ...(k === 'lieux' ? { devine: true } : {}), conflit: cf || null, ...(ajout ? { ajout: true } : {}) });
  });
  return out;
}
// champs d'un produit à créer (spec des fonctions d'enregistrement) — rien d'autre n'est inventé : les valeurs absentes gardent le défaut
function fpVersSpec(db, type, vals) {
  const V = vals || {}; const s = {}; const pose = (k, x) => { if (!fpVide(x)) s[k] = x; };
  if (type === 'produitHygiene') {
    ['nom', 'type', 'fabricant', 'composition', 'forme', 'temperature', 'contact', 'rincage', 'modeEmploi', 'mention', 'pictos', 'phrasesH', 'epi', 'epiConditions', 'incompatibilites', 'stockage', 'secours', 'urgence', 'couleur', 'concUnite', 'lieux'].forEach((k) => pose(k, V[k]));
    ['concMin', 'concMax'].forEach((k) => { if (hasNum(V[k])) s[k] = String(V[k]).replace('.', ','); });
    if (V.contactAlimentaire === true) s.contactAlimentaire = true;
    if (V.forme) s.unite = V.forme === 'liquide' || V.forme === 'gel' ? 'L' : V.forme === 'pastille' || V.forme === 'meche' || V.forme === 'gaz' ? 'u' : 'kg';
    if (V.bio === 'oui') { const b = fpQualifsBio(db); if (b.length) s.revendications = b; }
    return s;
  }
  if (type === 'produitMaintenance') {
    ['nom', 'fabricant', 'composition', 'stockage', 'usage', 'nature', 'classeAlim', 'nsfNumero', 'nsfCodes', 'nsfLe', 'forme', 'couleur', 'conditionnement', 'temperature', 'modeEmploi', 'mention', 'pictos', 'phrasesH', 'epi', 'epiConditions', 'incompatibilites', 'secours', 'urgence', 'lieux'].forEach((k) => pose(k, V[k]));
    if (V.bio === 'oui') { const b = fpQualifsBio(db); if (b.length) s.revendications = b; }
    if (typeof V.contactAlimentaire === 'boolean') s.contactAlimentaire = V.contactAlimentaire ? 'oui' : 'non';
    if (V.forme) s.unite = V.forme === 'liquide' ? 'L' : V.forme === 'poudre' || V.forme === 'gel' ? 'kg' : 'u';
    return s;
  }
  ['nom', 'fabricant', 'composition', 'doseEmploi', 'modeEmploi', 'stockage', 'conservation', 'forme', 'conditionnement', 'mention', 'pictos', 'phrasesH', 'epi', 'epiConditions', 'incompatibilites', 'secours', 'urgence'].forEach((k) => pose(k, V[k]));
  if (V.famille && typeof CAT_FAM !== 'undefined' && CAT_FAM[V.famille]) { s.famille = V.famille; s.categorie = famCategorie(V.famille); }
  s.unite = UNITES.includes(V.unite) ? V.unite : fpUniteDe(V.doseEmploi, V.conditionnement, V.forme) || 'g';
  if (Array.isArray(V.allergenesListe) && V.allergenesListe.length) s.allergenesListe = V.allergenesListe;
  return s;
}
// dose maximale lue → règles du produit (revendications où il est autorisé sans dose maximale), « à vérifier »
function fpDoseMaxAppliquer(db, produitId, dm, source, ia) {
  const p = (db.produits || []).find((x) => x.id === produitId); if (!p || !dm || !hasNum(dm.valeur) || !clDoseOk(dm) || doseUnit(p.unite) !== dm.unite) return 0; let n = 0;
  (db.regles || []).filter((r) => r.produitId === produitId && r.autorise && !hasNum(r.doseMax)).forEach((r) => { r.doseMax = num(dm.valeur); r.aVerifier = true; r.source = String(source || 'Fiche du fournisseur').slice(0, 120); if (ia) r.ia = clTrace(source); n += 1; });
  return n;
}
// informations cochées → fiche existante (le formulaire de l'hygiène les reprend lui-même) ; renvoie le nombre d'informations reprises
function fpAppliquer(db, cible, vals, o = {}) {
  if (!cible || !vals) return 0; const p = typeof ficheObjDe === 'function' ? ficheObjDe(db, cible) : null; if (!p) return 0; let n = 0;
  const type = cible.type; const spec = fpVersSpec(db, type, vals); const deIa = (k) => (o.ia || []).includes(k); // o.ia : clés lues par l'IA seule (0.203.0-alpha.1)
  Object.keys(vals).forEach((k) => {
    if (k === 'doseMax') { if (type === 'produit') n += fpDoseMaxAppliquer(db, p.id, vals[k], o.source, deIa(k)) ? 1 : 0; return; }
    if (k === 'bio') { if (type === 'produit' && vals.bio && typeof revendicationsAppliquer === 'function') { const b = fpQualifsBio(db); if (b.length) { const rv = {}; b.forEach((q) => { rv[q] = vals.bio === 'oui'; }); revendicationsAppliquer(db, p.id, rv, { uid: o.uid, source: o.source || 'Fiche du fournisseur', aVerifier: true, ia: deIa(k) }); n += 1; } } else if ((type === 'produitHygiene' || type === 'produitMaintenance') && spec.revendications) { p.revendications = uniq([...(p.revendications || []), ...spec.revendications]); n += 1; } return; }
    if (k === 'famille') { if (type === 'produit' && spec.famille) { p.famille = spec.famille; n += 1; } return; }
    if (k === 'contactAlimentaire') { if (type === 'produitMaintenance') p.contactAlimentaire = vals[k] ? 'oui' : 'non'; else if (type === 'produitHygiene') p.contactAlimentaire = !!vals[k]; else return; n += 1; return; }
    if (k === 'allergenesListe') { if (type === 'produit' && Array.isArray(vals[k])) { p.allergenesListe = ALLERGENES.map((a) => a[0]).filter((x) => uniq([...(p.allergenesListe || []), ...vals[k]]).includes(x)); p.allergenesAucun = false; n += 1; } return; }
    const ch = fpChamp(k); let v = vals[k]; if (fpVide(v)) return;
    if (k === 'concMin' || k === 'concMax') { if (type !== 'produitHygiene' || !hasNum(v)) return; v = Math.round(num(v) * 1000) / 1000; }
    else if (ch[2] === 'texte') v = String(v).trim().slice(0, ch[4] || 300);
    if (!(FP_CHAMPS_CIBLE[type] || []).includes(k) && !(type === 'produit' && k === 'unite')) return;
    if (k === 'nsfNumero') { if (nsfNumero(p) !== v) delete p.nsfVerif; if (!String(p.classeRef || '').trim() || String(p.classeRef).trim() === nsfNumero(p)) p.classeRef = v; } // 0.163.0-alpha.1 : autre certificat, à revérifier
    p[k] = Array.isArray(v) ? [...v] : v; n += 1;
    if (k === 'classeAlim') p.contactAlimentaire = maintClasseContact(v); // 0.159.0-alpha.1 : la classe donne l'aptitude au contact
  });
  if (n && o.ia) clMarquer(p, Object.keys(vals).filter((k) => deIa(k) && !fpVide(vals[k])), o.source);
  if (n && type !== 'produit') p.modifLe = todayISO();
  return n;
}
/* ---------- 0.99.0-alpha.2 : formulaire ouvert pendant qu'un dépôt complète la fiche ----------
   Les champs que la personne n'a pas modifiés suivent la base (sinon « Enregistrer » remettrait les anciennes valeurs). Avant : une liste vide
   du formulaire ([]) n'était pas reconnue comme « non modifiée » quand la fiche n'avait pas encore la liste — pictogrammes de danger et
   protections lus dans la FDS n'étaient pas cochés dans le formulaire, puis effacés à l'enregistrement. */
const FP_SUIVI_CLES = {
  produit: ['fabricant', 'composition', 'doseEmploi', 'modeEmploi', 'stockage', 'conservation', 'conditionnement', 'phrasesH', 'epiConditions', 'incompatibilites', 'secours', 'urgence',
    'forme', 'mention', 'pictos', 'epi', 'famille', 'allergenesListe', 'allergenesAucun'],
  produitHygiene: ['fabricant', 'type', 'forme', 'couleur', 'composition', 'concMin', 'concMax', 'concUnite', 'temperature', 'contact', 'rincage', 'contactAlimentaire', 'modeEmploi', 'lieux',
    'mention', 'pictos', 'phrasesH', 'epi', 'epiConditions', 'incompatibilites', 'stockage', 'secours', 'urgence', 'revendications', 'fdsDate', 'fdsVersion', 'ftDate'],
  produitMaintenance: ['fabricant', 'nature', 'classeAlim', 'classeRef', 'nsfNumero', 'nsfCodes', 'nsfLe', 'contactAlimentaire', 'usage', 'forme', 'couleur', 'conditionnement', 'composition', 'temperature', 'modeEmploi', 'lieux',
    'mention', 'pictos', 'phrasesH', 'epi', 'epiConditions', 'incompatibilites', 'stockage', 'secours', 'urgence', 'revendications', 'fdsDate', 'fdsVersion', 'ftDate'],
};
const fpSuiviVide = (v) => v == null || v === '' || v === false || (Array.isArray(v) && !v.length);
// même valeur dans le formulaire et dans la base : « 1,5 » = 1.5, liste vide = champ absent, ordre d'une liste indifférent
function fpSuiviCle(v) {
  if (fpSuiviVide(v)) return '';
  if (Array.isArray(v)) return JSON.stringify(v.map((x) => String(x)).sort());
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') { const t = v.trim(); return /^-?\d+(?:[.,]\d+)?$/.test(t) ? String(num(t)) : t; }
  return JSON.stringify(v);
}
const fpSuiviEgal = (a, b) => fpSuiviCle(a) === fpSuiviCle(b);
// valeur de la base écrite dans le formulaire, dans la forme du champ (liste, texte d'un nombre à virgule, case)
function fpSuiviValeur(cur, nv) {
  if (Array.isArray(cur) || Array.isArray(nv)) return Array.isArray(nv) ? nv.slice() : [];
  if (typeof cur === 'boolean') return typeof nv === 'boolean' ? nv : !fpSuiviVide(nv);
  if (typeof nv === 'number' && typeof cur !== 'number') return String(nv).replace('.', ',');
  return nv == null ? '' : nv;
}
// formulaire après un changement de la fiche (avant → apres) : un champ suit s'il est vide ou encore égal à la valeur d'avant
function fpSuiviFormulaire(form, avant, apres, cles) {
  const o = { ...(form || {}) }; let n = 0;
  (cles || []).forEach((k) => {
    const cur = o[k]; const av = avant ? avant[k] : undefined; const nv = apres ? apres[k] : undefined;
    if (fpSuiviEgal(av, nv)) return; // la fiche n'a pas changé ce champ
    if (!(fpSuiviVide(cur) || fpSuiviEgal(cur, av))) return; // modifié à la main dans le formulaire : gardé
    o[k] = fpSuiviValeur(cur, nv); n += 1;
  });
  return { form: o, n };
}
// dépôt : documents d'un même produit regroupés (nom lu, ou produit choisi) — clé de groupe
const fpGroupeCle = (cle, nom) => (cle && cle !== 'nouveau' ? cle : `nouveau:${norm(String(nom || '')).replace(/[^a-z0-9]+/g, ' ').trim()}`);
// produit créé depuis un dépôt (intrant, produit d'hygiène ou de maintenance) avec les informations cochées ; même nom : produit existant
function fpProduitCreer(db, domaine, s0, vals, o = {}) {
  const type = fpCibleType(domaine); const nom = String((s0 && s0.nom) || '').trim().slice(0, 90); if (!nom) return fail('Nom du produit à créer manquant.');
  const liste = type === 'produit' ? db.produits : type === 'produitHygiene' ? hygListe(db) : produitsMaint(db);
  const ex = (liste || []).find((p) => p && norm(p.nom).trim() === norm(nom).trim()); if (ex) return okr({ id: ex.id, type, existant: true });
  const V = vals || {}; const spec = { ...fpVersSpec(db, type, V), nom }; let r;
  if (type === 'produit') {
    const fab = spec.fabricant || (s0 && s0.fabricant) || ''; const fo = fab ? (db.fournisseurs || []).find((f) => norm(f.nom).trim() && (norm(fab).includes(norm(f.nom).trim()) || norm(f.nom).includes(norm(fab).trim()))) : null;
    r = produitSave(db, { categorie: (s0 && s0.categorie) || spec.categorie || 'oeno', fournisseurId: fo ? fo.id : '', actif: true, ...spec, nom });
    if (r.ok) { if (V.doseMax) fpDoseMaxAppliquer(db, r.id, V.doseMax, o.source, (o.ia || []).includes('doseMax')); if (V.bio) fpAppliquer(db, { type, id: r.id }, { bio: V.bio }, o); }
  } else if (type === 'produitHygiene') r = hygProduitSave(db, spec);
  else r = maintProduitSave(db, spec);
  if (r && r.ok && (o.ia || []).length) clMarquer(ficheObjDe(db, { type, id: r.id }), o.ia.filter((k) => !fpVide(V[k])), o.source); // 0.203.0-alpha.1 (L3b-05)
  return r && r.ok ? okr({ id: r.id, type }) : r;
}
