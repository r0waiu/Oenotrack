/* ============ PERSONNALISATION GUIDÉE (0.43.0-alpha.3) : questionnaire de configuration, basique ou avancé ============
   À la toute première ouverture (après la page de présentation) ou depuis Paramètres : quelques questions sur l'exploitation, ses vins,
   ses revendications, son chai et son équipe ; les réponses deviennent un plan de changements (aperçu), appliqué en une fois.
   Rien n'est jamais supprimé : on affiche ou masque des onglets, on ajoute des revendications, des opérateurs, une campagne, on règle
   des valeurs ; une revendication déjà utilisée n'est jamais masquée. Le mot de passe du premier administrateur ne passe pas par ici
   (empreinte calculée par l'interface, securiteActiver). settings.personnalisation = { mode, reponses (sans compte), le, par, version }. */

const PERSO_MODES = [{ id: 'basique', label: 'Basique' }, { id: 'avance', label: 'Avancé' }];
const PERSO_MODULES_NOMS = { pressoir: 'Pressoir', tirage: 'Tirages', cave: 'Cave', degorgement: 'Dégorgement', mise: 'Mise en flacons', hygiene: 'Hygiène', equipements: 'Équipements', plan: 'Plan de vinification' };
const PERSO_SECTIONS = [['exploitation', 'Votre exploitation'], ['vins', 'Vos vins'], ['revendications', 'Revendications et labels'], ['chai', 'Cave et chai'], ['equipe', 'Équipe et accès'], ['donnees', 'Données et déclarations']];
const PERSO_REVENDICATIONS = [
  { id: 'conv', label: 'Conventionnel', court: 'CONV', couleur: '#5F7A8A', referentiels: [] },
  { id: 'bio', label: 'BIO', court: 'BIO', couleur: '#3E8E4E', referentiels: ['bio-ue'] },
  { id: 'dem', label: 'Demeter', court: 'DEM', couleur: '#8454B3', referentiels: ['demeter'] },
  { id: 'bdv', label: 'Biodyvin', court: 'BDV', couleur: '#6B8E3E', referentiels: ['biodyvin'] },
  { id: 'np', label: 'Nature & Progrès', court: 'N&P', couleur: '#4F8C77', referentiels: ['nature-progres'] },
  { id: 'vmn', label: 'Vin Méthode Nature', court: 'VMN', couleur: '#2F2F2F', referentiels: ['vmn'] },
  { id: 'biosuisse', label: 'Bio Suisse (Bourgeon)', court: 'BSU', couleur: '#5C8F2E', referentiels: ['bio-suisse'] }, /* 0.57.0-alpha.1 : export */
  { id: 'nop', label: 'USDA Organic (NOP)', court: 'NOP', couleur: '#2F6B3A', referentiels: ['nop-organic'] },
  { id: 'nopmw', label: 'Made with organic grapes (NOP)', court: 'NOP MW', couleur: '#557A3F', referentiels: ['nop-made-with'] },
  { id: 'hve', label: 'HVE', court: 'HVE', couleur: '#2E7DAF', referentiels: [], durable: true },
  { id: 'vdc', label: 'VDC', court: 'VDC', couleur: '#3C8D93', referentiels: [], durable: true }, /* 0.44.0-alpha.3 : Viticulture Durable en Champagne */
];
const PERSO_ONGLETS = [['vinification', 'Vinification (cuverie, opérations)'], ['pressoir', 'Pressoir'], ['previsions', 'À réaliser & fiches'], ['tirage', 'Tirages'], ['intrants', 'Intrants & Stocks'], ['trace', 'Traçabilité']];
const _persoMousse = (r) => (r.types || []).some((t) => t === 'effervescent' || t === 'ancestrale');
// 0.57.0-alpha.1 : réponses d'une version antérieure du questionnaire (région, statut et tirage uniques ; champs administratifs séparés) lues aussi
const persoRegionsDe = (r) => { const L = Array.isArray(r && r.regions) ? r.regions : (r && r.region ? [r.region] : []); return uniq(L.filter((g) => profilRegionDef(g))); };
const persoListe = (v) => (Array.isArray(v) ? v : v ? [v] : []);
const persoTirageIci = (r) => persoListe(r && r.tirage).some((x) => x !== 'aucun');
const persoChampagne = (r) => persoRegionsDe(r).includes('champagne');
// 0.58.0-alpha.1 : AOC Champagne cochée parmi les appellations (n° de récoltant CIVC, déclarations de tirage)
const PERSO_AOC_CHAMPAGNE = 'champagne:champagne';
const persoAocChampagne = (r) => Array.isArray(r && r.appellations) && r.appellations.includes(PERSO_AOC_CHAMPAGNE);
// types de vins possibles : ceux des appellations cochées (Vin de France ou indication non restreinte : tous), sinon ceux des vignobles
function persoTypesPossibles(r) {
  const tous = PROFIL_TYPES.map((x) => x[0]); const A = (Array.isArray(r && r.appellations) ? r.appellations : []).map((id) => appRefDef(id)).filter(Boolean);
  if (A.length) { if (A.some((a) => a.libre || appEstVsig(a))) return tous; const T = uniq(A.flatMap((a) => appTypes(a))); return tous.filter((t) => T.includes(t)); }
  const RR = persoRegionsDe(r); if (!RR.length) return tous; const at = appTypesRegion(RR); return at.libre ? tous : tous.filter((t) => at.possibles.includes(t));
}
const PERSO_ADMIN_CHAMPS = [
  { id: 'adresse', label: 'Adresse du siège', max: 200 },
  { id: 'evv', label: 'N° EVV (CVI)', aide: 'Repris par la DRM et les déclarations de tirage.', max: 40 },
  { id: 'accise', label: 'N° d’accise (entrepositaire agréé)', aide: '13 caractères : 2 lettres puis 11 lettres ou chiffres (ex. FR012345E6789).', max: 40, verifier: (v) => (typeof drmAcciseOk !== 'function' || drmAcciseOk(String(v).trim().toUpperCase()) ? '' : 'N° d’accise : 13 caractères (2 lettres puis 11 lettres ou chiffres).') },
  { id: 'codeRecoltant', label: 'N° de récoltant (CIVC)', aide: 'N° de ressortissant du Comité Champagne : déclarations de tirage et DRM.', max: 40, si: (r) => persoAocChampagne(r) },
];
// 0.200.0-alpha.1 : types de structure d'après la réponse « activité », options proposées
const structureTypesPerso = (r) => { const S = persoListe(r && r.statut); return structureTypesNorm([...structureTypesDeStatuts(S), ...(S.includes('prestataire') ? ['prestataire'] : [])]); };
const PERSO_SUIVIS = { contrats: 'Les contrats d’achat ou d’apport : quantités engagées et reçues', clients: 'Les vins de vos clients : ce qu’ils vous confient et ce que vous rendez' };
const persoAdminChamps = (r) => PERSO_ADMIN_CHAMPS.filter((c) => !c.si || c.si(r || {}));
// questions : mode (basique ⊂ avancé), section, type (texte | choix | multi | oui_non | nombre | date | liste | compte), secondes (durée estimée),
// si (réponses, contexte) → la question s'applique ; requis ; options ; contexte { premiere : première ouverture (choix de la base) }
// 0.200.0-alpha.1 : « Votre activité » d'abord (même question « statut » qu'avant : les réponses gardées restent lues), puis le niveau d'affichage
// 0.203.0-alpha.1 (audit L6b-08) : « auto » = réponse facultative d'un oui / non, choisie d'office — le module suit le niveau d'affichage, comme
// dans le questionnaire basique ; « Oui » l'affiche toujours, « Non » le masque
const PERSO_AUTO = 'Automatique : selon le nombre d’écrans choisi';
const PERSO_QUESTIONS = [
  { id: 'statut', mode: 'basique', section: 'exploitation', type: 'multi', texte: 'Quelle est votre activité ? (plusieurs choix possibles)', aide: 'Œnotrack montre ce qui lui est propre ; le reste est caché. Tout se change ensuite dans Paramètres › Structure & affichage.', options: () => [{ id: 'recoltant', label: 'Vigneron : vos raisins, vos vins' }, { id: 'negociant', label: 'Négoce : raisins, moûts ou vins achetés' }, { id: 'cooperative', label: 'Coopérative : apports de vos adhérents' }, { id: 'prestataire', label: 'Prestataire : travail pour d’autres (pressurage, tirage, stockage…)' }], requis: true, secondes: 10 },
  { id: 'niveau', mode: 'basique', section: 'exploitation', type: 'choix', texte: 'Combien d’écrans voulez-vous ?', aide: 'Rien n’est perdu : une page cachée revient dès qu’elle contient des données, ou quand vous la réaffichez dans Paramètres › Structure & affichage.', options: () => [{ id: 'essentiel', label: 'Essentiel : les écrans de tous les jours (recommandé pour commencer)' }, { id: 'complet', label: 'Complet : tous les écrans et tous les réglages' }], secondes: 10 },
  { id: 'suivis', mode: 'basique', section: 'exploitation', type: 'multi', texte: 'Que voulez-vous suivre en plus ?', aide: 'Proposé pour votre activité, facultatif ; s’active aussi plus tard au même endroit.', si: (r) => structureOptionsPour(structureTypesPerso(r)).length > 0, options: (r) => { const T = structureTypesPerso(r); return (T.length ? structureOptionsPour(T) : Object.keys(PERSO_SUIVIS)).map((id) => ({ id, label: PERSO_SUIVIS[id] })); }, secondes: 10 },
  { id: 'nom', mode: 'basique', section: 'exploitation', type: 'texte', texte: 'Nom de votre exploitation', aide: 'Il figure en tête des fiches, rapports et déclarations.', requis: true, secondes: 15 },
  /* 0.57.0-alpha.1 : plusieurs vignobles (tous égaux), appellations produites avant les types de vins (types proposés d'après elles), statuts et modes de tirage cumulables ; informations administratives réunies (le n° de ressortissant CIVC est le n° de récoltant) */
  { id: 'regions', mode: 'basique', section: 'exploitation', type: 'multi', texte: 'Dans quel(s) vignoble(s) produisez-vous ?', aide: 'Plusieurs choix possibles. Appellations, cépages, communes, pressurage et seuils réglementaires de chaque vignoble ; pour une pesée, un marc ou un lot, ceux de son origine.', options: () => PROFIL_REGIONS.map((r) => ({ id: r.id, label: r.nom })), requis: true, secondes: 12 },
  { id: 'appellations', mode: 'basique', section: 'vins', type: 'appellations', texte: 'Quelles appellations produisez-vous ?', aide: 'Cochez-les dans le référentiel officiel de vos vignobles (plusieurs choix possibles) : les types de vins, les communes et les cépages en sont déduits. Facultatif.', si: (r) => persoRegionsDe(r).some((g) => appRefRegion(g).length), secondes: 30 },
  { id: 'types', mode: 'basique', section: 'vins', type: 'multi', texte: 'Quels vins élaborez-vous ?', aide: 'Seuls les vins que vos appellations (ou, à défaut, vos vignobles) autorisent sont proposés.', options: (r) => persoTypesPossibles(r).map((id) => ({ id, label: (PROFIL_TYPES.find((x) => x[0] === id) || [id, id])[1] })), requis: true, secondes: 15 },
  { id: 'tirage', mode: 'basique', section: 'vins', type: 'multi', texte: 'Le tirage de vos effervescents se fait… (plusieurs choix possibles)', aide: 'Selon les cuvées ou les lignes, par exemple une partie par un prestataire et une autre avec votre matériel.', si: (r) => _persoMousse(r), options: () => [{ id: 'sur_place', label: 'Chez vous, avec votre matériel' }, { id: 'prestataire', label: 'Chez vous, par un prestataire de tirage' }, { id: 'aucun', label: 'Pas chez vous (vente de vins clairs, vins de base)' }], requis: true, secondes: 10 },
  { id: 'pressoir', mode: 'basique', section: 'chai', type: 'oui_non', texte: 'Pressurez-vous des raisins sur place ?', aide: 'Registre des pesées, carnet de pressoir, marcs.', secondes: 8 },
  { id: 'revendications', mode: 'basique', section: 'revendications', type: 'multi', texte: 'Sous quelles revendications produisez-vous ?', aide: 'Les règles d’intrants et les plafonds de chaque label s’appliquent d’office (à vérifier).', options: () => PERSO_REVENDICATIONS.map((q) => ({ id: q.id, label: q.label })), requis: true, secondes: 15 },
  { id: 'codeBio', mode: 'basique', section: 'revendications', type: 'texte', texte: 'Code d’agrément de votre organisme certificateur bio', aide: 'Il apparaîtra comme revendication à la place de « BIO » (ex. FR-BIO-01 pour Ecocert) ; la revendication reste du bio. Laissez vide pour afficher « BIO ».', si: (r) => Array.isArray(r.revendications) && r.revendications.includes('bio'), verifier: (v) => (codeAgrementValide(v) ? '' : 'Code d’agrément : pays, terme et numéro (ex. FR-BIO-01).'), secondes: 15 }, /* 0.45.0-alpha.1 */
  { id: 'hygiene', mode: 'basique', section: 'chai', type: 'oui_non', texte: 'Suivre l’hygiène : nettoyages, produits, plans ?', secondes: 8 },
  { id: 'acces', mode: 'basique', section: 'equipe', type: 'choix', texte: 'Qui utilisera Œnotrack ?', options: () => [{ id: 'seul', label: 'Moi seul, sur cet appareil' }, { id: 'equipe', label: 'Une équipe, chacun avec son identifiant' }], requis: true, secondes: 10 },
  { id: 'compte', mode: 'basique', section: 'equipe', type: 'compte', texte: 'Votre compte administrateur', aide: 'Identifiant et mot de passe (8 caractères au moins) ; un code de secours vous sera donné.', si: (r) => r.acces === 'equipe', requis: true, secondes: 45 },
  { id: 'donnees', mode: 'basique', section: 'donnees', type: 'choix', texte: 'Pour commencer…', si: (r, ctx) => !!(ctx && ctx.premiere), options: () => [{ id: 'vide', label: 'Partir d’une base vide, avec mes propres données' }, { id: 'exemple', label: 'Garder le jeu d’exemple pour découvrir' }], requis: true, secondes: 8 },
  // avancé
  { id: 'administratif', mode: 'avance', section: 'donnees', type: 'groupe', texte: 'Informations administratives', aide: 'Reprises par les fiches, la DRM et les déclarations de tirage.', champs: PERSO_ADMIN_CHAMPS, secondes: 50 },
  { id: 'cave', mode: 'avance', section: 'chai', type: 'oui_non', texte: 'Gardez-vous les flacons sur lattes dans votre cave ?', si: (r) => _persoMousse(r) && persoTirageIci(r), secondes: 8 },
  { id: 'degorgement', mode: 'avance', section: 'chai', type: 'oui_non', texte: 'Dégorgez-vous sur place ?', si: (r) => _persoMousse(r) && persoTirageIci(r), secondes: 8 },
  { id: 'equipements', mode: 'avance', section: 'chai', type: 'oui_non', texte: 'Suivre l’entretien et la maintenance des équipements ?', auto: PERSO_AUTO, secondes: 8 },
  { id: 'plan', mode: 'avance', section: 'vins', type: 'oui_non', texte: 'Utiliser un plan de vinification (doses par cépage, revendication et fraction) ?', auto: PERSO_AUTO, secondes: 10 },
  { id: 'planProposer', mode: 'avance', section: 'vins', type: 'oui_non', texte: 'À chaque nouveau lot, proposer les étapes du plan à prévoir ?', aide: 'Exemple : après un pressurage ou une entrée de moûts, Œnotrack propose d’ajouter à « À réaliser » les étapes du plan de vinification pour ce lot (débourbage, levurage, sulfitage…), avec leurs doses. Vous choisissez celles que vous gardez.', si: (r) => r.plan !== false, secondes: 10 },
  { id: 'referentiel', mode: 'avance', section: 'revendications', type: 'oui_non', texte: 'Alerter quand un intrant ou une dose dépasse un cahier des charges ?', secondes: 10 },
  { id: 'operateurs', mode: 'avance', section: 'equipe', type: 'liste', texte: 'Personnes qui réalisent les opérations (une par ligne)', aide: 'Prénom et nom ; elles signent les opérations, fiches et contrôles.', secondes: 40 },
  { id: 'verrou', mode: 'avance', section: 'equipe', type: 'nombre', texte: 'Verrouillage automatique après (minutes d’inactivité)', si: (r) => r.acces === 'equipe', min: 0, max: 480, secondes: 8 },
  { id: 'campagne', mode: 'avance', section: 'donnees', type: 'date', texte: 'Début de votre campagne (vendanges)', aide: 'Une campagne d’un an est créée à cette date si aucune ne la couvre.', secondes: 12 },
  { id: 'onglet', mode: 'avance', section: 'donnees', type: 'choix', texte: 'Onglet affiché à l’ouverture', options: () => PERSO_ONGLETS.map(([id, label]) => ({ id, label })), secondes: 8 },
];
const persoQuestion = (id) => PERSO_QUESTIONS.find((q) => q.id === id) || null;
const persoOptions = (q, r) => (typeof q.options === 'function' ? q.options(r || {}) : q.options || []); // 0.57.0-alpha.1 : options selon les réponses (types de vins)
// questions qui s'appliquent : celles du mode (l'avancé reprend le basique) dont la condition est remplie par les réponses
function persoQuestions(mode, reponses, ctx) {
  const r = reponses || {}; return PERSO_QUESTIONS.filter((q) => (mode === 'avance' || q.mode === 'basique') && (!q.si || q.si(r, ctx || {})));
}
// durée estimée en minutes (arrondie, au moins 1)
const persoDuree = (mode, reponses, ctx) => Math.max(1, Math.round(sum(persoQuestions(mode, reponses, ctx), (q) => q.secondes || 10) * 1.8 / 60)); // lecture comprise
// réponses par défaut : réglages actuels de la base (questionnaire relancé), sinon valeurs courantes
// 0.198.0-alpha.1 (audit E-M6) : le jeu d'exemple n'est pas l'exploitation — son nom, ses identifiants, ses vignobles, appellations et codes
// d'agrément ne remplissent jamais le questionnaire (réponses d'une base neuve) ; les réponses déjà données par la personne sont reprises
// 0.203.0-alpha.1 : module toujours affiché → oui, désactivé → non, sinon rien (automatique)
const persoModuleRegle = (db, m) => (!moduleActif(db, m) ? false : structureForce(db, `module:${m}`, structureReglage(db)) === 'affiche' ? true : null);
function persoDefauts(db, ctx) {
  if (db && db.meta && db.meta.exemple) { const s = db.settings || {}; const neuve = emptyDb(); neuve.settings = { ...neuve.settings, ...(s.personnalisation ? { personnalisation: s.personnalisation } : {}), ...(s.securite ? { securite: s.securite } : {}) }; if (Array.isArray(db.utilisateurs)) neuve.utilisateurs = db.utilisateurs; return persoDefauts(neuve, ctx); }
  const e = db.entreprise || {}; const pv0 = (db.settings && db.settings.profilViticole) || {}; const pv = profilViticole(db); const region = pv0.region || (champenois(db) ? 'champagne' : 'champagne');
  const regions = pv0.region ? pv.regions : [region];
  const types = Array.isArray(pv0.types) && pv0.types.length ? pv0.types : ((PROFIL_REGIONS.find((x) => x.id === region) || {}).types || ['effervescent', 'blanc']);
  const d = typeof drmReglage === 'function' ? drmReglage(db) : {}; const dt = (db.settings && db.settings.declarationTirage) || {}; const prev = { ...((db.settings && db.settings.personnalisation && db.settings.personnalisation.reponses) || {}) };
  const qs = qualifList(db).filter((q) => !q.masque).map((q) => q.id).filter((id) => PERSO_REVENDICATIONS.some((x) => x.id === id));
  const mousse = types.some((t) => t === 'effervescent' || t === 'ancestrale');
  const apps = ((db.lists && db.lists.appellations) || []).filter((a) => a && !a.masque && a.ref && a.ref.id && appRefDef(a.ref.id)).map((a) => a.ref.id);
  const S0 = structureReglage(db); const neuve = baseSansDonnees(db) && !S0.defini; // 0.200.0-alpha.1
  const statuts = S0.defini ? [...structureStatutsDeTypes(S0.types), ...(S0.types.includes('prestataire') ? ['prestataire'] : [])] : Array.isArray(e.statuts) && e.statuts.length ? e.statuts : [dt.statut || 'recoltant'];
  const base = { nom: e.nom || '', regions, appellations: apps, statut: statuts, niveau: S0.defini ? S0.niveau : neuve ? 'essentiel' : 'complet', suivis: [...(caActif(db) ? ['contrats'] : []), ...(pcActif(db) ? ['clients'] : [])], types, tirage: !mousse ? ['aucun'] : moduleActif(db, 'tirage') ? ['sur_place'] : ['aucun'], pressoir: moduleActif(db, 'pressoir'), revendications: neuve && !qs.some((id) => !['conv', 'bio', 'dem'].includes(id)) ? ['conv'] : qs.length ? qs : ['conv'], /* 0.200.0-alpha.1 : BIO et Demeter plus cochés d'office sur une base neuve */ hygiene: moduleActif(db, 'hygiene'),
    codeBio: (qualifList(db).find((q) => q.id === 'bio') || {}).codeAgrement || '', acces: securiteActive(db) ? 'equipe' : 'seul', donnees: 'vide', administratif: { adresse: e.adresse || '', evv: d.cvi || '', accise: d.accise || '', codeRecoltant: dt.codeRecoltant || d.civc || '' }, cave: moduleActif(db, 'cave'), degorgement: moduleActif(db, 'degorgement'), equipements: persoModuleRegle(db, 'equipements'),
    plan: persoModuleRegle(db, 'plan'), planProposer: typeof schemasReglage === 'function' ? schemasReglage(db).proposer : true, referentiel: typeof refActif === 'function' ? refActif(db) : true, operateurs: '', verrou: securiteReglages(db).verrouMin, campagne: `${new Date().getFullYear()}-08-01`, onglet: (db.settings && db.settings.ongletDefaut) || 'vinification' };
  // 0.57.0-alpha.1 : réponses gardées par une version antérieure du questionnaire, converties
  if (prev.region && !prev.regions) prev.regions = [prev.region]; delete prev.region;
  if (typeof prev.statut === 'string') prev.statut = [prev.statut]; if (typeof prev.tirage === 'string') prev.tirage = [prev.tirage];
  if (['adresse', 'evv', 'accise', 'codeRecoltant', 'civc'].some((k) => prev[k] !== undefined) && !prev.administratif) prev.administratif = { ...base.administratif, ...['adresse', 'evv', 'accise', 'codeRecoltant'].reduce((o, k) => (prev[k] ? { ...o, [k]: prev[k] } : o), {}), ...(prev.civc && !prev.codeRecoltant ? { codeRecoltant: prev.civc } : {}) };
  ['adresse', 'evv', 'accise', 'codeRecoltant', 'civc'].forEach((k) => delete prev[k]);
  ['equipements', 'plan'].forEach((k) => { if (prev[k] === true) delete prev[k]; }); // 0.203.0-alpha.1 : « oui » laissé d'office par une version antérieure ; un module toujours affiché est déjà lu dans les réglages
  if (S0.defini) { delete prev.statut; delete prev.niveau; delete prev.suivis; } // 0.200.0-alpha.1 : le réglage en vigueur l'emporte sur les réponses d'avant
  const out = { ...base, ...prev }; if (!(ctx && ctx.premiere)) delete out.donnees;
  out.types = (out.types || []).filter((t) => persoTypesPossibles(out).includes(t)); if (!out.types.length) out.types = persoTypesPossibles(out).slice(0, 1);
  return out;
}
// contrôle d'une réponse : message d'erreur, ou '' si elle convient
function persoValider(q, v, r) {
  if (!q) return 'Question inconnue.';
  if (q.type === 'groupe') { const o = v && typeof v === 'object' ? v : {}; for (const c of (q.champs || [])) { const x = String(o[c.id] == null ? '' : o[c.id]).trim(); if (!x) continue; if (x.length > (c.max || 200)) return `${c.label} : texte trop long.`; if (c.verifier) { const m = c.verifier(x); if (m) return m; } } return ''; }
  if (q.type === 'appellations') { if (v == null || (Array.isArray(v) && !v.length)) return q.requis ? 'Choisissez au moins une appellation.' : ''; if (!Array.isArray(v) || v.some((id) => !appRefDef(id))) return 'Appellation inconnue du référentiel.'; return v.length > 200 ? 'Trop d’appellations (200 au plus).' : ''; }
  const vide = v == null || v === '' || (Array.isArray(v) && !v.length);
  if (q.type === 'compte') { const c = v || {}; if (!String(c.identifiant || '').trim()) return 'Choisissez votre identifiant.'; if (!/^[\p{L}\p{N}._@-]+$/u.test(String(c.identifiant).trim())) return 'Identifiant : lettres, chiffres, point, tiret ou @, sans espace.'; if (String(c.mdp || '').length < 8) return 'Mot de passe : 8 caractères au moins.'; if (c.mdp !== c.mdp2) return 'Les deux mots de passe diffèrent.'; return ''; }
  if (vide) return q.requis ? 'Réponse attendue.' : '';
  if (q.type === 'choix' && !persoOptions(q, r).some((o) => o.id === v)) return 'Choix inconnu.';
  if (q.type === 'multi' && (!Array.isArray(v) || v.some((x) => !persoOptions(q, r).some((o) => o.id === x)))) return q.id === 'types' && r ? 'Ce type de vin n’est pas autorisé par vos appellations : retirez-le, ou ajoutez l’appellation qui l’autorise.' : 'Choix inconnu.';
  if (q.type === 'oui_non' && typeof v !== 'boolean') return 'Répondez oui ou non.';
  if (q.type === 'nombre') { if (!hasNum(v)) return 'Nombre attendu.'; if ((q.min != null && num(v) < q.min) || (q.max != null && num(v) > q.max)) return `Entre ${q.min} et ${q.max}.`; }
  if (q.type === 'date' && !isoOK(v)) return 'Date invalide.';
  if (q.type === 'texte' && String(v).length > 200) return 'Texte trop long (200 caractères au plus).';
  if (q.verifier) return q.verifier(v) || '';
  return '';
}
// toutes les réponses : { ok, erreurs: { id: message } }
function persoValiderTout(mode, reponses, ctx) {
  const erreurs = {}; persoQuestions(mode, reponses, ctx).forEach((q) => { const m = persoValider(q, (reponses || {})[q.id], reponses || {}); if (m) erreurs[q.id] = m; }); return { ok: !Object.keys(erreurs).length, erreurs };
}
// personnes : « Prénom Nom » par ligne → [{ prenom, nom }] sans doublon (ni avec les opérateurs existants)
function persoOperateurs(db, texte) {
  const vus = new Set(((db && db.operateurs) || []).map((o) => operateurCle(o.prenom, o.nom))); const out = [];
  String(texte || '').split(/\n|;/).map((x) => x.trim().replace(/\s+/g, ' ')).filter(Boolean).slice(0, 60).forEach((l) => { const [prenom, ...reste] = l.split(' '); const o = { prenom, nom: reste.join(' ') }; const k = operateurCle(o.prenom, o.nom); if (!vus.has(k)) { vus.add(k); out.push(o); } });
  return out;
}
// plan des changements (aperçu lisible + actions) à partir des réponses ; ne modifie pas la base
function persoPlan(db, mode, reponses, ctx) {
  const r = { ...(reponses || {}) }; const Q = persoQuestions(mode, r, ctx); const a = (id) => Q.some((q) => q.id === id); const ch = [];
  const pousser = (groupe, label, apres) => ch.push({ groupe, label, apres });
  const mousse = _persoMousse(r); const modules = {};
  const plan = { mode, entreprise: {}, profil: null, modules, revendications: null, drm: {}, declaration: {}, operateurs: [], campagne: null, referentiel: null, schemasProposer: null, verrouMin: null, ongletDefaut: null, baseVide: a('donnees') && r.donnees === 'vide', changements: ch };
  if (a('nom') && String(r.nom || '').trim()) { plan.entreprise.nom = String(r.nom).trim().slice(0, 120); pousser('exploitation', 'Nom de l’exploitation', plan.entreprise.nom); }
  const adm = (a('administratif') && r.administratif && typeof r.administratif === 'object') ? r.administratif : {}; const admV = (k) => String(adm[k] == null ? '' : adm[k]).trim();
  if (admV('adresse')) { plan.entreprise.adresse = admV('adresse').slice(0, 200); pousser('exploitation', 'Adresse', plan.entreprise.adresse); }
  // 0.57.0-alpha.1 : plusieurs vignobles, appellations cochées (types déduits d'elles), statuts cumulables
  const RR = persoRegionsDe(r); const apps = a('appellations') && Array.isArray(r.appellations) ? uniq(r.appellations.filter((id) => appRefDef(id))) : [];
  if (a('regions') && RR.length && Array.isArray(r.types) && r.types.length) { plan.profil = { regions: RR, region: RR[0], types: r.types, appellations: apps };
    pousser('vins', 'Profil viticole', `${RR.map((g) => profilRegionDef(g).nom).join(', ')} · ${r.types.map((t) => (PROFIL_TYPES.find((x) => x[0] === t) || [t, t])[1]).join(', ')}`);
    if (apps.length) pousser('vins', 'Appellations produites', apps.map((id) => appRefDef(id).nom).join(', ')); }
  const statuts = persoListe(r.statut).filter((x) => DECL_STATUTS_DECLARANT.some((y) => y.id === x));
  if (a('statut') && statuts.length) { plan.declaration.statut = statuts[0]; plan.entreprise.statuts = statuts; }
  // 0.200.0-alpha.1 : type de structure, niveau et options d'activité
  const TS = a('statut') ? structureTypesPerso(r) : [];
  if (TS.length && (structureNiveauOk(r.niveau) || structureReglage(db).defini)) {
    plan.structure = { types: TS, niveau: structureNiveauOk(r.niveau) ? r.niveau : structureReglage(db).niveau, forces: {} };
    const nl = (id) => STRUCTURE_NIVEAUX.find((x) => x.id === id).label; pousser('exploitation', 'Activité', TS.map((x) => STRUCTURE_TYPES.find((y) => y.id === x).label).join(', ')); pousser('exploitation', 'Niveau d’affichage', nl(plan.structure.niveau));
    const op = structureOptionsPour(TS); const su = a('suivis') ? persoListe(r.suivis).filter((x) => op.includes(x)) : []; if (TS.includes('cooperative') && !su.includes('contrats')) su.push('contrats');
    plan.structure.suivis = su; if (TS.includes('cooperative')) pousser('exploitation', 'Coopérative', 'activée'); if (su.includes('contrats')) pousser('exploitation', 'Contrats d’achat', 'activés'); if (su.includes('clients')) pousser('exploitation', 'Vins de vos clients', 'activés');
    // module demandé exprès (questions du mode avancé) : affiché même au niveau Essentiel
    if (a('equipements') && r.equipements === true) plan.structure.forces['module:equipements'] = 'affiche'; if (a('plan') && r.plan === true) plan.structure.forces['module:plan'] = 'affiche'; // 0.203.0-alpha.1 : seulement sur un « oui » choisi
  }
  // onglets : pressoir, tirage / cave / dégorgement, hygiène, équipements, plan
  const on = (id, v) => { modules[id] = !!v; };
  if (a('pressoir')) on('pressoir', r.pressoir !== false);
  if (mousse) { const ici = persoTirageIci(r); on('tirage', ici); on('cave', ici && (a('cave') ? r.cave !== false : true)); on('degorgement', ici && (a('degorgement') ? r.degorgement !== false : true)); } else if (r.types) { on('tirage', false); on('cave', false); on('degorgement', false); }
  if (Array.isArray(r.types) && r.types.length) on('mise', profilVeutMise(r.types)); // 0.50.0-alpha.2 : mise en bouteille des vins tranquilles et doux
  if (a('hygiene')) { on('hygiene', r.hygiene !== false); if (!a('equipements') || r.equipements == null) on('equipements', r.hygiene !== false); }
  if (a('equipements') && r.equipements != null) on('equipements', r.equipements !== false);
  if (a('plan') && r.plan != null) on('plan', r.plan !== false);
  // module actif mais caché par le niveau « Essentiel » : dit tel quel (0.203.0-alpha.1)
  const cacheParNiveau = (id) => { if (!plan.structure || plan.structure.niveau !== 'essentiel' || plan.structure.forces[`module:${id}`]) return false; const x = plan.baseVide ? emptyDb() : db; const E = structureEtat({ ...x, settings: { ...(x.settings || {}), modulesOff: Object.keys(modules).filter((m) => !modules[m]), structure: { types: plan.structure.types, niveau: plan.structure.niveau, forces: {} } } }, '', `module:${id}`); return !E.visible && E.raison === 'niveau'; };
  Object.keys(modules).forEach((id) => pousser('onglets', `Onglet ${PERSO_MODULES_NOMS[id] || id}`, !modules[id] ? 'masqué' : cacheParNiveau(id) ? 'caché tant qu’il est vide (niveau Essentiel)' : 'affiché'));
  if (a('revendications') && Array.isArray(r.revendications)) { const L = uniq(['conv', ...r.revendications]).filter((id) => PERSO_REVENDICATIONS.some((x) => x.id === id)); plan.revendications = L; pousser('revendications', 'Revendications proposées', L.map((id) => PERSO_REVENDICATIONS.find((x) => x.id === id).label).join(', ')); }
  if (a('codeBio') && Array.isArray(plan.revendications) && plan.revendications.includes('bio')) { plan.codeBio = codeAgrementValide(r.codeBio) ? codeAgrementNorm(r.codeBio) : ''; pousser('revendications', 'Code d’agrément bio (affiché comme revendication)', plan.codeBio || 'aucun : « BIO »'); }
  if (a('referentiel')) { plan.referentiel = r.referentiel !== false; pousser('revendications', 'Alertes de conformité (labels et cahiers des charges)', plan.referentiel ? 'activées' : 'désactivées'); }
  if (admV('evv')) plan.drm.cvi = admV('evv').slice(0, 40); if (admV('accise')) plan.drm.accise = admV('accise').slice(0, 40);
  // n° de récoltant = n° de ressortissant CIVC : un seul champ, repris par la DRM (CIVC) et les déclarations de tirage
  if (admV('codeRecoltant') && persoAocChampagne(r)) { plan.drm.civc = admV('codeRecoltant').slice(0, 40); plan.declaration.codeRecoltant = plan.drm.civc; }
  if (Object.keys(plan.drm).length) pousser('donnees', 'Identifiants douaniers et interprofessionnels', Object.values(plan.drm).join(' · '));
  if (a('planProposer')) { plan.schemasProposer = r.planProposer !== false; pousser('vins', 'Étapes du plan proposées à la création des lots', plan.schemasProposer ? 'oui' : 'non'); }
  if (a('operateurs')) { plan.operateurs = persoOperateurs(plan.baseVide ? {} : db, r.operateurs); if (plan.operateurs.length) pousser('equipe', 'Opérateurs ajoutés', plan.operateurs.map((o) => `${o.prenom} ${o.nom}`.trim()).join(', ')); }
  if (a('verrou') && hasNum(r.verrou)) { plan.verrouMin = Math.max(0, Math.min(480, Math.round(num(r.verrou)))); pousser('equipe', 'Verrouillage automatique', `${plan.verrouMin} min`); }
  if (a('campagne') && isoOK(r.campagne)) { const y = Number(r.campagne.slice(0, 4)); plan.campagne = { nom: `${y}-${y + 1}`, debut: r.campagne, fin: addDays(`${y + 1}${r.campagne.slice(4)}`, -1) }; pousser('donnees', 'Campagne', `${plan.campagne.nom} (${fmtDate(plan.campagne.debut)} → ${fmtDate(plan.campagne.fin)})`); }
  if (a('onglet') && PERSO_ONGLETS.some((x) => x[0] === r.onglet)) { plan.ongletDefaut = r.onglet; pousser('donnees', 'Onglet d’ouverture', (PERSO_ONGLETS.find((x) => x[0] === r.onglet) || [])[1]); }
  if (plan.baseVide) pousser('donnees', 'Base de départ', 'vide (le jeu d’exemple est retiré)');
  if (a('compte') && r.acces === 'equipe') pousser('equipe', 'Identifiants', 'activés, compte administrateur créé');
  return plan;
}
// onglet d'ouverture déjà en vigueur : le même réglage, ou « premier onglet » quand c'est lui qui s'ouvre
const persoOngletDeja = (db, id) => { const o = (db.settings && db.settings.ongletDefaut) || ''; if (o) return o === id; const L = modulesVisibles(db); return ongletsBarre(L)[0] === id; };
// application du plan (base déjà choisie : vide ou actuelle) ; rien n'est supprimé ; idempotente
function persoAppliquer(db, plan, uid) {
  if (!plan || typeof plan !== 'object') return fail('Plan de personnalisation vide.'); let n = 0;
  // 0.203.0-alpha.1 (audit L6b-08) : n ne compte que ce qui a vraiment changé (dates et auteurs ignorés) ; une réponse déjà en vigueur n'écrit rien
  const etat = () => JSON.stringify([db.entreprise, db.settings, db.lists, db.crus, db.drmProduits], (k, v) => (['le', 'par', 'maj', 'majPar', 'echelleLe', 'echellePar'].includes(k) ? undefined : v)); let avant = etat();
  const compter = () => { const a = etat(); if (a !== avant) n += 1; avant = a; };
  if (Object.keys(plan.entreprise || {}).length) { entrepriseSet(db, plan.entreprise); compter(); }
  if (plan.profil) { const RR = plan.profil.regions || [plan.profil.region]; const apps = plan.profil.appellations || [];
    if (apps.length) { // 0.57.0-alpha.1 : appellations cochées → liste de l'exploitation, puis réglage en direct (sans appellations d'exemple)
      apps.forEach((id) => { appellationDepuisRef(db, id); });
      const r = profilEnregistrer(db, { regions: RR, types: plan.profil.types, typesAuto: false }, uid); if (!r.ok) return r;
      vignobleCrusSynchroniser(db); vignobleCepagesSynchroniser(db); // communes des aires et cépages des cahiers des charges
    } else { const TY = plan.profil.types || []; // 0.203.0-alpha.1 : sans les appellations d'exemple d'un vin que le domaine ne produit pas
      const ids = profilPlan(db, RR, TY).map((x) => x.id).filter((id) => !id.startsWith('appellation:') || profilAppellationProduite(RR, TY, id.slice(12))); const r = profilAppliquer(db, RR, TY, ids, uid); if (!r.ok) return r; }
    compter(); }
  if (plan.structure) { const ST = plan.structure; const r = structureSet(db, { types: ST.types, niveau: ST.niveau }, uid); if (!r.ok) return r; compter(); // 0.200.0-alpha.1
    if ((ST.suivis || []).includes('contrats') && !caActif(db)) { caReglageSet(db, { actif: true }, uid); compter(); } if ((ST.suivis || []).includes('clients') && !pcActif(db)) { pcActiver(db, true, uid); compter(); } }
  Object.keys(plan.modules || {}).forEach((id) => { if (estModule(id) && id !== MODULE_FIXE && moduleActif(db, id) !== !!plan.modules[id]) { moduleActiver(db, id, !!plan.modules[id]); compter(); } });
  if (plan.structure) for (const cle of Object.keys(plan.structure.forces || {})) { const E = structureEtat(db, '', cle); if (!E.visible && E.raison !== 'force') { const r = structureForcer(db, cle, 'affiche', uid); if (!r.ok) return r; compter(); } }
  if (Array.isArray(plan.revendications)) {
    if (!Array.isArray(db.lists.qualifs) || !db.lists.qualifs.length) db.lists.qualifs = qualifList(db).map((x) => ({ ...x }));
    const Q = db.lists.qualifs;
    PERSO_REVENDICATIONS.filter((x) => plan.revendications.includes(x.id)).forEach((def) => { const id = def.id; let q = Q.find((x) => x && x.id === id); /* dans l'ordre du catalogue (HVE puis VDC) */
      if (!q) { q = { id, label: def.label, court: def.court, couleur: def.couleur, ...(def.referentiels.length ? { referentiels: def.referentiels } : {}) };
        /* 0.44.0-alpha.3 : certification de durabilité (HVE, VDC) rangée juste après Conventionnel (rang plus bas que Bio pour les assemblages) */
        const k = def.durable ? Math.max(-1, ...Q.map((x, j) => (x && (x.id === 'conv' || (PERSO_REVENDICATIONS.find((y) => y.id === x.id) || {}).durable) ? j : -1))) : -1;
        if (k >= 0) Q.splice(k + 1, 0, q); else Q.push(q); } else if (q.masque) q.masque = false; });
    Q.forEach((q) => { if (!q || q.id === 'conv' || plan.revendications.includes(q.id) || q.masque || !PERSO_REVENDICATIONS.some((x) => x.id === q.id)) return; /* une revendication propre à l'exploitation n'est jamais masquée */ if (typeof qualifUsage === 'function' && qualifUsage(db, q.id)) return; q.masque = true; });
    compter();
  }
  if (typeof plan.codeBio === 'string') { const q = qualifList(db).find((x) => x.id === 'bio'); if (q && (q.codeAgrement || '') !== plan.codeBio) { qualifCodeAgrementSet(db, 'bio', { codeAgrement: plan.codeBio }, uid); compter(); } } /* 0.45.0-alpha.1 */
  if (plan.referentiel != null && refActif(db) !== !!plan.referentiel) { refActiver(db, plan.referentiel); compter(); }
  if (Object.keys(plan.drm || {}).length) { let r = drmReglageSet(db, plan.drm); if (!r.ok) { const { accise, ...reste } = plan.drm; void accise; r = drmReglageSet(db, reste); } compter(); } // accise invalide : les autres identifiants sont gardés
  if (Object.keys(plan.declaration || {}).length) { declarationTirageReglagesSet(db, plan.declaration); compter(); }
  if (plan.schemasProposer != null && schemasReglage(db).proposer !== !!plan.schemasProposer) { db.settings.schemas = { ...((db.settings && db.settings.schemas) || {}), proposer: !!plan.schemasProposer }; compter(); }
  (plan.operateurs || []).forEach((o) => { if ((db.operateurs || []).some((x) => operateurCle(x.prenom, x.nom) === operateurCle(o.prenom, o.nom))) return; const r = operateurSave(db, o, null); if (r.ok) n += 1; });
  if (plan.campagne && !(db.campagnes || []).some((c) => c.debut <= plan.campagne.debut && c.fin >= plan.campagne.debut)) { const r = campCreate(db, plan.campagne.nom, plan.campagne.debut, plan.campagne.fin); if (r.ok) { db.settings.campagneActive = plan.campagne.nom; compter(); } }
  if (plan.verrouMin != null && securiteActive(db) && securiteReglages(db).verrouMin !== plan.verrouMin) { securiteRegler(db, { verrouMin: plan.verrouMin }); compter(); }
  if (plan.ongletDefaut && !persoOngletDeja(db, plan.ongletDefaut)) { ongletDefautSet(db, plan.ongletDefaut); compter(); }
  return okr({ n });
}
// trace des réponses (pour relancer le questionnaire) : jamais le compte ni le mot de passe
function persoMemoriser(db, mode, reponses, uid) {
  const r = { ...(reponses || {}) }; delete r.compte;
  if (Array.isArray(r.statut)) r.statut = r.statut.filter((x) => x !== 'prestataire'); // 0.200.0-alpha.1 : inconnu des versions antérieures ; gardé dans settings.structure
  db.settings.personnalisation = { mode, reponses: JSON.parse(JSON.stringify(r)), le: new Date().toISOString(), par: uid || '', version: APP_VERSION }; return okr();
}

/* ---------- visite guidée par chapitres (0.45.0-alpha.1) ----------
   Un chapitre par module (seuls les modules affichés et autorisés sont proposés) ; chaque étape ouvre l'onglet du chapitre (setTab,
   avec son sous-onglet `sub` quand le module le lit), ou clique le sous-onglet de rang `clic` (modules qui gardent leur sous-onglet),
   puis met en avant la cible : sélecteur CSS, ou « @onglets » (barre des sous-onglets du module). Une cible absente (module vide,
   droits en lecture) est sautée. 0.48.0-alpha.1 : « A || B » = cibles de repli, la première affichée l'emporte (un titre de section
   plutôt que toute la section, pour que la bulle ne recouvre pas ce qu'elle montre). 0.56.0-alpha.1 : `ouvrir` = bouton à ouvrir quand la cible
   est rangée (« ⋯ » de l'en-tête au téléphone), refermé ensuite ; chapitres revus (Tirages en 9 étapes, Cave, Dégorgement, Conformité,
   Paramètres) et guides « Comment faire ? » (GUIDES, 16za-guides.js) qui réutilisent cette visite pour « Me montrer ».
   0.56.0-alpha.1 : `si(db)` sur une étape = étape proposée seulement si la fonction est en service (vendanges rouges, tries, cuves closes,
   déclarations de tirage) : jamais comptée ni cherchée sinon ; un chapitre sans étape n'est pas proposé. */
const VISITE_CHAPITRES = [
  { id: 'prise', titre: 'Prise en main', module: null, etapes: [
    { cible: '[data-brand-presentation]', titre: 'Œnotrack', texte: 'Le logo ramène à la page de présentation de l’application.' },
    { cible: '.hdr-camp', titre: 'La campagne', texte: 'Choisissez la campagne affichée ; la pastille « Ouverte » ouvre le menu pour figer ou rouvrir la campagne (une campagne figée n’est plus modifiable).' },
    { cible: '[data-recherche-globale]', titre: 'Recherche', texte: 'Cherchez un lot, une cuve, une pesée ou un document par son nom, depuis n’importe quel onglet (Ctrl+K) : la fiche ou le document s’ouvre directement.' },
    { cible: '[data-menu-lateral] || #tab-vinification || [data-lieu-tel] || [role=tablist]', titre: 'Les onglets', texte: 'Le menu de gauche réunit les espaces et leurs modules. « Réduire le menu » le passe en icônes : il s’ouvre alors au passage de la souris ; « Garder le menu ouvert » le bloque ouvert. En haut de la page : les pages du module ouvert et, à droite, ses réglages. Les modules masqués ou non autorisés n’apparaissent pas (Paramètres › Structure & affichage).',
      texteTel: 'La barre du bas mène à la cuverie, à la saisie, à « Ma journée » et à la recherche ; « Menu » liste tous les modules. En haut, le nom de l’écran en cours ; dessous, les pages du module et ses réglages. Les modules masqués ou non autorisés n’apparaissent pas (Paramètres › Structure & affichage).' }, // 0.84.0-alpha.1 : menu latéral ; 0.94.0-alpha.3 : ouvert au survol
    { cible: '.hdr-status', ouvrir: '[data-hdr-plus]', titre: 'État de l’appareil', texte: 'Qui saisit, sauvegarde, synchronisation et thème de l’affichage.' },
    { cible: '[data-aide-bouton] || [data-barre-basse-item="menu"]', ouvrir: '[data-hdr-plus]', titre: 'Comment faire ?', texte: 'Des guides pas à pas, classés par thème et lisibles sans IA : « Ouvrir l’écran » mène au bon onglet, « Me montrer » le désigne comme cette visite. Avec un service d’IA réglé, posez aussi votre question en une phrase.' },
    { cible: '[data-ma-journee-ouvrir] || [data-barre-basse-item="afaire"]', titre: 'Ma journée', texte: 'Ce qui est à faire aujourd’hui, ligne par ligne : opérations prévues, relevés de fermentation, ouillages, hygiène et maintenance. Chaque ligne ouvre le formulaire prérempli et disparaît une fois saisie ; « 👁 Vu » la cache jusqu’à sa prochaine échéance.' }, // 0.107.0-alpha.1
    { cible: '[data-visite-bouton]', ouvrir: '[data-hdr-plus]', titre: 'Revoir la visite', texte: 'Ce bouton rouvre la visite : choisissez un chapitre ou faites tout le tour.' },
  ] },
  { id: 'cuverie', titre: 'Cuverie & lots', module: 'cuverie', etapes: [
    { cible: '.sitebar', titre: 'Sites de cuverie', texte: 'Vos cuveries et chais, chacun avec son plan.', sub: 'plan' },
    { cible: '.planwrap || [data-cuverie-vide]', titre: 'Plan de cave', texte: 'Chaque contenant montre son lot et son volume ; un clic ouvre sa fiche (lot, composition, analyses, historique).' },
    { cible: '[data-legende="plan"]', titre: 'Légende', texte: 'Couleurs et motifs au choix : cépages, fractions, millésimes, revendications, crus, stade, couleur.' },
    { cible: '[data-vg="cuverie-nouveau"]', titre: 'Contenants', texte: 'Ajoutez cuves, fûts et bacs ; le plan se modifie, le QR code d’une cuve s’imprime.' },
    { cible: '@onglets', titre: 'Autres vues', texte: 'Cartes, liste des lots, liste des contenants et barèmes de jaugeage (épalement).' },
    { cible: '[data-suivi-choix] || [data-cuverie-affichage] || .sitebar', titre: 'Pastilles de suivi', texte: '« Suivi » ajoute à chaque contenant du plan et des cartes une pastille de couleur : remplissage, jours depuis le dernier ouillage, fermentation, hygiène, dernière analyse ou volume réservé. Le choix reste sur cet appareil.', sub: 'plan' }, // 0.106.0-alpha.1
    { cible: '[data-ordre-ouvrir]', titre: 'Ordre d’affichage', texte: 'Changez l’ordre des sites, des contenants (vues Cartes et Liste, listes de choix) et des zones du plan.' }, // 0.62.0-alpha.1
    { cible: '[data-plan-cadre] || [data-vg="cuverie-nouveau"]', titre: 'Contenants à compartiments', texte: 'Un belon, une citerne ou une cuve à étages peut avoir plusieurs compartiments : chacun est dessiné dans son contenant et reçoit ses lots, ses opérations et son barème de jaugeage.' }, // 0.144.0-alpha.1
    { cible: '[data-cont-lot-ouvrir]', titre: 'Plusieurs contenants', texte: 'Créez d’un coup des fûts ou des cuves identiques : mêmes caractéristiques, un nom chacun (préfixe et numéro, ou liste de noms).' }, // 0.72.0-alpha.1
    { cible: '[data-zones-filtre] || .sitebar', titre: 'Zones du plan', texte: 'Sur un site, choisissez une ou plusieurs zones pour n’afficher et n’imprimer qu’elles ; « Site entier » revient à tout le site. L’encadré d’une zone suit ses contenants.' }, // 0.72.0-alpha.1
    { cible: '[data-zone-nouvelle] || [data-zones-filtre] || .sitebar', titre: 'Ranger dans une zone', texte: 'Un contenant : « 📍 Ranger dans une zone » de son menu « ⋯ » ou de sa fiche. Plusieurs : « ☑ Sélection multiple », puis « 📍 Ranger dans une zone ». « ＋ Zone » en crée une nouvelle.' }, // 0.72.0-alpha.2
    { cible: '[data-inventaire-ouvrir] || .sitebar', titre: 'Inventaire de cave', texte: '« 📋 Inventaire » liste les contenants qui contiennent du vin avec leur volume attendu : saisissez les volumes mesurés. Seuls les contenants en écart reçoivent un jaugeage, réunis dans le journal sous « Inventaire de cave » ; la feuille d’inventaire s’imprime pour le chai.' }, // 0.99.0-alpha.1
    { cible: '[data-vg="selection-multiple"] || .sitebar', titre: 'Remplir plusieurs contenants', texte: '« ☑ Sélection multiple », touchez les cuves, puis « ⋯ Autres opérations » : réception de vin (un seul lot réparti, ou un lot par contenant), réception de moûts, hygiène, ou une opération du catalogue (bâtonnage, remontage…) dans chaque cuve. Dans le formulaire d’une réception de vin, « ＋ Autre contenant » fait de même.' }, // 0.73.0-alpha.1
    { cible: '[data-fermentations] || @onglets', titre: 'Tableau des fermentations', texte: 'Toutes les cuves en fermentation sur un écran, les plus inquiétantes d’abord (arrêtée, lente, sans relevé récent), avec leur petite courbe ; « ＋ Relevés de ces cuves » les saisit ensemble.', sub: 'fermentations' }, // 0.106.0-alpha.1
  ] },
  { id: 'pressoir', titre: 'Pressoir', module: 'pressoir', etapes: [
    { cible: '[data-profil-actif]', titre: 'Profil viticole', texte: 'Fractions, rendements et vocabulaire de votre région.', sub: 'pesees' },
    { cible: '[data-nouvelle-pesee]', titre: 'Registre des pesées', texte: 'Chaque apport : apporteur, appellation, cru, cépage, poids, TAP (titre alcoométrique volumique en puissance) et état sanitaire.' },
    { cible: '@onglets', titre: 'Pressurages et carnet', texte: 'Marcs et carnet de pressoir (cuvée, tailles, rebêches), relevés par apporteur, bilan, journal et réglages.' },
    { cible: '[data-pressoir-campagne]', titre: 'Campagne des vendanges', texte: 'Choisissez la campagne de vendanges ; « ＋ Nouvelle campagne » en crée une sans quitter le Pressoir.', sub: 'pesees' }, // 0.57.0-alpha.1
    { si: (db) => profilVeutRouge(db), cible: '[data-encuvage-nouveau]', titre: 'Vendanges rouges', texte: 'Encuvage depuis les pesées (volume estimé par le rendement de chaque cépage), puis écoulage du vin de goutte et pressurage des marcs pour le vin de presse ; le rendement réel s’affiche.', sub: 'rouges' }, // 0.53.0-alpha.1
    { si: (db) => profilVeutTries(db), cible: '[data-tries]', titre: 'Tries des vins doux', texte: 'Pesées marquées « trie n° » avec la richesse en sucre et l’état des raisins, bilan par parcelle comparé au cahier des charges.', sub: 'tries' }, // 0.54.0-alpha.1
    { si: (db) => caActif(db), cible: '[data-ca-nouveau] || [data-contrats-achat]', titre: 'Contrats & apports', texte: 'Contrats d’achat : quantités engagées par campagne comparées aux pesées, aux entrées de moûts et aux réceptions de vin, livraisons hors contrat ; avec la coopérative, fichier des associés, relevés d’apports et document récapitulatif de l’engagement.', sub: 'contrats' }, // 0.135.0-alpha.1
    { si: (db) => rpActif(db), cible: '[data-rp] || [data-contrats-achat]', titre: 'Réserve de propriété', texte: 'Livraisons dont la réserve de propriété n’est pas levée, suivies dans les lots, les assemblages et les flacons.', sub: 'contrats' }, // 0.177.0-alpha.1
  ] },
  { id: 'ops', titre: 'Opérations & assemblages', module: 'ops', etapes: [
    { cible: '[data-nouvelle-op] || [data-groupe]', titre: 'Saisir une opération', texte: 'Bouton « ＋ Nouvelle opération » : recherche, favoris, dernières opérations utilisées et familles d’opérations ; avec l’assistant IA, décrivez ou dictez l’opération en une phrase, le formulaire s’ouvre prérempli. Le tirage, le remuage et le dégorgement se saisissent dans leurs onglets (Tirages, Cave, Dégorgement).', sub: 'journal' },
    { cible: 'select[aria-label="Type d’opération"]', titre: 'Journal des opérations', texte: 'Sous-onglet « Journal » : toutes les opérations de la campagne, filtrables, modifiables avec un motif tracé.' },
    { cible: '[data-journal-vue]', titre: 'Saisies groupées', texte: 'Une saisie groupée tient sur une ligne : « ▸ » montre chacune de ses opérations, « ✎ Corriger le groupe » et « ⋯ » agissent sur tout le groupe. « ☰ Détailler » remet une ligne par opération (choix retenu sur cet appareil).' }, // 0.74.0-alpha.5
    { cible: '[data-journal] select[data-tab-periode-choix]', titre: 'Période, colonnes et tri', texte: 'La période montre la campagne de l’en-tête, toutes les campagnes, une autre campagne ou du … au … (retenue jusqu’à « ↺ Campagne en cours »). Un clic sur le titre d’une colonne la trie, la filtre ou la masque ; « Colonnes… » choisit les colonnes et leur ordre. Il en va de même dans tous les tableaux de liste.' },
    { cible: '[data-nouvelle-op] || [data-groupe]', titre: 'Remplir la cuve', texte: 'Les boutons « ⤒ Remplir la cuve » et « ⤒ Plein » d’une réception de vin, d’une réception de moûts ou d’un transfert saisissent le volume qui fait le plein de chaque cuve, d’après ce qu’elle contient déjà (autre lot compris) ; le volume reste modifiable.' }, // 0.75.0-alpha.1
    { cible: '[data-nouvelle-op] || [data-groupe]', titre: 'Plusieurs contenants', texte: 'Dans le formulaire d’un ajout d’intrants, d’un relevé, d’un traitement par le froid, d’une filtration, d’un jaugeage ou d’une sortie, « ＋ Autre contenant » répète l’opération dans d’autres contenants : quantités à la même dose ou à la même quantité, relevés par contenant, « ✎ Détail » pour changer n’importe quel champ d’un contenant. Une opération est enregistrée par contenant, toutes ensemble.' }, // 0.99.0-alpha.1
    { cible: '[data-nouvelle-op] || [data-groupe]', titre: 'Formulaire de chaque opération', texte: 'Chaque opération a son propre formulaire : durée avec son unité, relevés propres à la pratique, « Plus de champs » pour les moins courants ; après un collage, la date de soutirage prévue propose de le planifier. Tout se règle dans le catalogue, bouton « Formulaire » de l’opération.' }, // 0.96.0-alpha.1
    { cible: '[data-nouvelle-op] || [data-groupe]', titre: 'Plusieurs mouvements, lies récupérées', texte: 'Un transfert, un soutirage ou un débourbage se saisit en plusieurs mouvements : « ＋ Autre destination », « ＋ Autre source », et chaque contenant est rempli tant que la source le permet. Une filtration ou un passage au froid peut envoyer le vin dans une autre cuve, un assemblage se répartir dans plusieurs cuves, et les lies se récupérer dans une cuve à lies au lieu de quitter la cave.' }, // 0.102.0-alpha.1
    { cible: '[data-nouvelle-op] || [data-groupe]', titre: 'Lies et bourbes : filtrer, envoyer', texte: 'Les bourbes d’un marc, les lies d’un soutirage et le dépôt d’un dégorgement vont dans une cuve à lies ou partent directement en distillerie. « Filtration des bourbes » rend le jus clair au moût. Une ou plusieurs cuves à lies s’envoient en une saisie, avec un bon imprimable.' }, // 0.170.0-alpha.1
    { cible: '[data-vg="declass"] > :first-child || [data-vg="declass"]', titre: 'Déclassements', texte: 'Un intrant non autorisé propose un déclassement : rien n’est appliqué sans votre validation.', sub: 'declass' },
    { cible: '[data-soleras]', titre: 'Réserves', texte: 'Réserve bloquée de Champagne (volume par lot et par année de récolte, déblocage, report) et réserves perpétuelles : une cuve rechargée chaque année, avec la part de chaque année et l’âge moyen.', sub: 'reserves', si: (db) => reservesPageVisible(db) }, // 0.176.0-alpha.1
    { cible: '[data-travail-facon]', titre: 'Travail à façon', texte: 'Un dossier suit le vin envoyé à un prestataire ou reçu d’un client, puis son retour : quantités, pertes, titres de mouvement et rappel des retours en retard.', sub: 'facon', si: (db) => tfActif(db) }, // 0.193.0-alpha.1
    { cible: '[data-pieds-cuve]', titre: 'Pieds de cuve', texte: 'Levures (FA) et bactéries lactiques (FML) : protocole choisi (levurage direct, pied de cuve, réactivation, co-inoculation…), étapes réhydratation, acclimatation et multiplications, puis ensemencement des cuves.', sub: 'pieds' }, // 0.69.0-alpha.1
    { cible: '[data-liqueurs-chaptal]', titre: 'Liqueurs de chaptalisation', texte: 'Liqueur de moût ou de vin selon les tables de chaptalisation, stockée en cuve et prise par les enrichissements ; l’enrichissement calcule la quantité, le volume final et les alertes.', sub: 'liqueurs' },
    { cible: '[data-ops-couleurs-filtre]', titre: 'Opérations par couleur', texte: 'Pastilles « Blanc · Rosé · Rouge » : seules les opérations de cette couleur de vin et les opérations communes sont proposées ; le menu d’une cuve se filtre seul sur la couleur du lot. Les couleurs de chaque opération se règlent dans le catalogue.', sub: 'catalogue' }, // 0.70.0-alpha.1
    { cible: '[data-vg="ops-catalogue"] || [data-ops-catalogue]', titre: 'Catalogue des opérations', texte: 'Vos opérations, leurs couleurs de vin, leurs champs, le changement de stade et la fiche imprimée.', sub: 'catalogue' },
  ] },
  { id: 'previsions', titre: 'À réaliser & fiches', module: 'previsions', etapes: [
    { cible: 'input[aria-label="Rechercher une opération à réaliser"]', titre: 'Opérations à réaliser', texte: 'Les opérations prévues (dont les étapes du plan de vinification), validées une fois faites.' },
    { cible: '[data-vg="fiche-jour"]', titre: 'Fiches de travail', texte: 'Fiche du jour par type d’opération, fiches d’une sélection, modèles de fiches.' },
  ] },
  { id: 'plan', titre: 'Plan de vinification', module: 'plan', etapes: [
    { cible: '[data-planv-edit] thead || [data-planv-tableau] thead || [data-planv-edit], [data-planv-tableau]', titre: 'Le plan', texte: 'Étapes, produits et doses par groupe de cépages, revendication et fraction ; chaque case se modifie sur place.', sub: 'plan' },
    { cible: '[data-planv-nouveau-type]', titre: 'Un plan par type de vin', texte: 'Créé depuis le Vignoble : cépages, fractions et revendications en colonnes ; un clic sur une case choisit les intrants et leur dose, qui préremplissent ensuite les opérations sur les cuves.' }, // 0.51.0-alpha.1
    { cible: '[data-planv-focus]', titre: 'Parcours d’une qualité', texte: 'Choisissez une colonne : les autres s’effacent ; une case hors règles (label, dose maximale, cahier des charges) est surlignée avec son motif.' },
    { cible: '[data-planv-variante]', titre: 'Variantes', texte: 'Un plan adapté à des partenaires, crus, échelles, revendications ou cépages ; la variante la plus précise s’applique.' },
    { cible: '[data-planv-importer]', titre: 'Import d’un tableur', texte: 'Reprenez votre plan Excel tel quel.' },
    { cible: '[data-planv-proposer]', titre: 'À la création d’un lot', texte: 'Les étapes du plan sont proposées, dans l’ordre, comme opérations à réaliser.' },
  ] },
  { id: 'tirage', titre: 'Tirages', module: 'tirage', etapes: [
    { cible: '[data-tirage-calcul] > :first-child || [data-tirage-calcul]', titre: 'Calculer le tirage', texte: 'Du vin aux cols ou des cols au vin : levain, liqueur, sucre et VRTP prévisionnel. Le point de tirage se choisit pour chaque cuvée ; le profil (levain, titre de liqueur, saccharose) se règle dans Paramètres › Calculs œnologiques.', sub: 'preparer' },
    { cible: '[data-vg="levains"] > :first-child || [data-vg="levains"]', titre: 'Levains', texte: 'Plan de propagation du dernier jour vers le premier, étapes (réhydratation, acclimatation, multiplications), alimentations et relevés jour par jour, recalibrage depuis le levain réellement disponible.' },
    { cible: '[data-liqueurs-tirage] > :first-child || [data-liqueurs-tirage]', titre: 'Fonte de liqueur', texte: '« ＋ Fonte de liqueur » : le titre et le volume donnent le sucre et le vin de fonte ; la liqueur peut être stockée dans une cuve vide, garde son titre et sa revendication et se verse ensuite dans la mixtion.' },
    { cible: '[data-vg="chantiers"] > :first-child || [data-vg="chantiers"]', titre: 'Chantiers de tirage', texte: 'Un chantier regroupe les lots d’une ou plusieurs journées : ligne de tirage, réalisation en interne ou par un prestataire (fournisseur marqué « prestataire de tirage » dans Intrants › Fournisseurs), documents de prestation, bilan et ordre de tirage imprimable.', sub: 'tirer' },
    { cible: '[data-vg="chantiers"] .tblwrap || [data-vg="chantiers"] > :last-child || [data-vg="chantiers"]', titre: 'Cuvées prévues', texte: 'Dans la fiche d’un chantier : plusieurs qualités à tirer, qualité calculée depuis les vins de base (couleur, revendication, échelle, mentions) et corrigeable ; la cuve de mixtion ou le lot de tirage se crée depuis la ligne de la cuvée.' },
    { cible: '[data-vg="tirage-nouveau"]', titre: 'Mixtion ou pompe doseuse', texte: 'Un lot de tirage se fait d’une seule façon : cuve de mixtion (levain et liqueur versés dans la cuve, correction de liqueur), pompe doseuse (liqueur et levain dosés en ligne, contrôles en cours de tirage), méthode ancestrale, ou par un prestataire sans détail de la liqueur ni du levain.' },
    { cible: '[data-tirage-fournitures] > :first-child || [data-tirage-fournitures]', titre: 'Fournitures', texte: 'Flacons, obturateurs, capsules : ce sont vos intrants, sans stock en double. Le tirage décompte cols et casse lot par lot ; un article peut être suivi sans décompte ; les retours au fournisseur sont tracés.', sub: 'fournitures' },
    { si: (db) => visiteDeclarationsTirage(db), cible: '[data-tirage-declarations] > :first-child || [data-tirage-declarations]', titre: 'Déclarations', texte: 'Déclaration préalable (AIDAC, au moins 48 h avant, une ligne par cuvée prévue) et de fin de tirage (Innov OI), quand un administrateur a activé ces documents expérimentaux : volumes, VRTP distinct, revendications par lot. Une déclaration déposée est figée ; la rouvrir demande un motif.', sub: 'declarations' },
  ] },
  { id: 'cave', titre: 'Cave', module: 'cave', etapes: [
    { cible: '[data-vg="cave-saisir"]', titre: 'Remuage et mouvements', texte: 'Le remuage, la mise sur pointes et les autres étapes du groupe « Tirage & flacons » se saisissent ici, plus dans Opérations. Chaque étape porte sur un nombre de flacons, ou sur tout le lot si le nombre est laissé vide.', sub: 'bouteilles' },
    { cible: '[data-vg="cave-bouteilles"] > :first-child || [data-vg="cave-bouteilles"]', titre: 'Flacons en cave', texte: 'Chaque lot de tirage : vins de base, flacons sur lattes et sur pointes, emplacements, âge sur lattes. Seuls les flacons sur pointes se dégorgent.', sub: 'bouteilles' },
    { cible: '[data-tirages] > :first-child || [data-tirages]', titre: 'Tirages enregistrés', texte: 'Chaque tirage : formats (du quart au nabuchodonosor), casse, VRTP, vins de base et suite au dégorgement. Les lots tirés ne sont plus listés dans la Vinification ni dans les Tirages ; leur traçabilité reste entière.', sub: 'bouteilles' }, // 0.141.0-alpha.1
    { cible: '[data-emplacements]', titre: 'Emplacements de cave', texte: 'La cave se décrit niveau par niveau : cave, galerie, travée, pile ou caisse-palette. Les flacons y sont rangés au tirage, au remuage ou par un déplacement ; l’emplacement n’est jamais obligatoire.', sub: 'emplacements' }, // 0.103.0-alpha.1
    { cible: '[data-emplacements-vue]', titre: 'Plan de cave', texte: 'La liste ou le plan : vos emplacements dessinés avec leurs flacons, selon le remplissage, l’état ou le lot. « Où est le lot » le retrouve d’un coup d’œil.', sub: 'emplacements' }, // 0.175.0-alpha.1
    { cible: '[data-remises]', titre: 'Remise en cercle', texte: 'Des flacons sur lattes, sur pointes ou dégorgés sont vidés et le vin revient en cuve dans un nouveau lot. La déclaration préalable à l’organisme de contrôle se prépare ici quand le document est activé.', sub: 'remise' },
    { cible: '[data-caisses-vue]', titre: 'Caisses et pupitres', texte: 'Flacons mis sur pupitre, en caisses (remuage, fil, bois) ou en gyropalette : nombre de caisses × flacons par caisse. Pupitres et gyropalettes avec leurs places libres ; suivi des caisses à activer (références, stock, inventaire).', sub: 'caisses' }, // 0.146.0-alpha.1
    { cible: '[data-caisses-vue]', titre: 'Rangement d’origine et caisses vidées', texte: 'Une étape de cave, une sortie ou un dégorgement peut prendre ses flacons sur pupitre, en vrac ou dans une référence de caisse ; le dégorgement dit combien de caisses il vide. La réception de flacons et l’inventaire suivent aussi le rangement, et l’inventaire compte les caisses vides.', sub: 'caisses' }, // 0.148.0-alpha.1
    { cible: '[data-vg="cave-saisir"]', titre: 'Casse sur lattes', texte: 'Des flacons cassés sur lattes se déclarent ici (nombre, format, motif) : ils sortent du stock et de la DRM. Un tirage en plusieurs formats se dégorge format par format.', sub: 'bouteilles' }, // 0.88.0-alpha.1
    { cible: '[data-bt-inventaire-ouvrir] || [data-vg="cave-bouteilles"]', titre: 'Inventaire des flacons', texte: '« 📋 Inventaire » liste chaque tas de flacons (lot, format, état, emplacement) avec le nombre attendu : saisissez le nombre compté. Seuls les écarts sont enregistrés — déplacement, manquant ou excédent.', sub: 'bouteilles' }, // 0.104.0-alpha.1
    { cible: '[data-vg="cave-mouvements"] > :first-child || [data-vg="cave-mouvements"]', titre: 'Mouvements en cave', texte: 'L’historique des mouvements de flacons, imprimable.', sub: 'bouteilles' },
  ] },
  { id: 'mise', titre: 'Mise en flacons', module: 'mise', etapes: [ // 0.50.0-alpha.2
    { cible: '[data-mise-nouvelle]', titre: 'Mettre en flacons', texte: 'Le vin pris en cuve devient un lot fini : n° de lot, DDM, bouchage, contrôles en ligne et fournitures. « ✓ Valider et lot suivant » enchaîne les lots d’un même chantier.', sub: 'mettre' },
    { si: (db) => visiteCuveClose(db), cible: '[data-cuves-closes]', titre: 'Cuves closes', texte: 'Prise de mousse en cuve close : pression relevée jusqu’à l’arrêt, puis mise isobarométrique (pression, dosage) qui crée un lot fini effervescent.', sub: 'mettre' }, // 0.54.0-alpha.2
    { cible: '[data-chantier-mise-nouveau]', titre: 'Chantiers de mise', texte: 'Une journée de mise, en interne ou chez un prestataire, avec la ligne et ses documents.', sub: 'mettre' },
    { cible: '@onglets', titre: 'Fournitures et habillage', texte: 'Flacons, bouchons, capsules et étiquettes ; habillage et mise en carton des lots en flacons.', sub: 'mettre' },
    { cible: '[data-conditionnements]', titre: 'Conditionnements', texte: 'Bag-in-box, fûts et kegs s’ajoutent aux flacons dans le formulaire de mise. Masquez ici ceux que vous n’utilisez pas et ajoutez les vôtres, avec leur contenance.', sub: 'reglages' }, // 0.104.0-alpha.1
  ] },
  { id: 'degorgement', titre: 'Dégorgement', module: 'degorgement', etapes: [
    { sub: 'degorger', cible: '[data-vg="degorgement-saisir"]', titre: 'Dégorger', texte: 'Dégorgement avec la liqueur d’expédition : le lot fini en reprend le SO₂, jamais le lot de tirage.' },
    { sub: 'degorger', cible: '[data-vg="degorgement-lots"] > :first-child || [data-vg="degorgement-lots"]', titre: 'Lots à dégorger', texte: 'Les flacons prêts, lot par lot, avec leurs vins de base.' },
    { sub: 'degorger', cible: '[data-vg="degorgement-saisir"]', titre: 'Flacons écartés, liqueur par flacon', texte: 'Le formulaire compte les flacons écartés motif par motif et calcule, d’après le titre de la liqueur, le volume de liqueur par flacon. « ✓ Valider et lot suivant » rouvre le formulaire pour le lot suivant, réglages gardés.' }, // 0.104.0-alpha.1
    { sub: 'liqueurs', cible: '[data-vg="liqueurs-expedition"] > :first-child || [data-vg="liqueurs-expedition"]', titre: 'Liqueur d’expédition', texte: 'Formulaire propre : base saccharose ou MCR, vin de réserve, cuve de stockage ; titre, TAV et SO₂ de chaque liqueur, leur reste et les lots finis qui les ont reçues.' },
    { sub: 'habillage', cible: '[data-habillages]', titre: 'Habillage et expédition', texte: 'Habillage, réétiquetage et mise en carton des lots finis, chacun avec son code de lot. Les cartons sans destinataire restent en stock : « Expédier… » note la date, le destinataire et les flacons partis.' },
    { si: (db) => !((opDef(db, 'transvasage') || {}).masque), sub: 'transvasage', cible: '[data-transvasages]', titre: 'Transvasage', texte: 'Des flacons dégorgés remplissent d’autres formats (quarts, demies, grands formats) : formats permis par le cahier des charges, registre de transvasement et, quand le document est activé, déclaration à l’organisme de défense et de gestion.' }, // 0.104.0-alpha.1
  ] },
  { id: 'analyses', titre: 'Analyses', module: 'analyses', etapes: [
    { cible: '[data-bulletins]', titre: 'Bulletins du laboratoire', texte: 'Déposez le PDF : les résultats sont lus et rattachés aux lots.', clic: 0 },
    { cible: '[data-vg="analyse-nouvelle"]', titre: 'Saisie', texte: 'Une analyse à la main, avec les modèles de fiches.' },
    { cible: '[data-ech-nouveau] || [data-echantillons]', titre: 'Échantillons codés', texte: 'Un code par prélèvement (EC26-0001…), sur l’étiquette et la feuille d’envoi : repris par le laboratoire, il rattache seul les résultats importés à la bonne cuve. « 📷 Scanner » lit une étiquette et ouvre la fiche de l’échantillon.', sub: 'echantillons' }, // 0.108.0-alpha.1
    { cible: '@onglets', titre: 'Paramètres et modèles', texte: 'Paramètres analysés, unités et modèles de fiches.' },
  ] },
  { id: 'degustation', titre: 'Dégustation', module: 'degustation', etapes: [ // 0.97.0-alpha.1
    { cible: '[data-dg-nouvelle]', titre: 'Nouvelle dégustation', texte: 'Choisissez l’étape (moûts, vins clairs, essais d’assemblage ou de dosage, vins sur lattes, flacons finis, achats), les vins et les dégustateurs. Une note et un mot suffisent ; la fiche complète reste à un geste.', sub: 'seances' },
    { cible: '[data-dg-nouvelle]', titre: 'Animateur et dégustateurs', texte: 'L’animateur invite les dégustateurs et voit toutes les fiches ; chacun ne voit que la sienne jusqu’à la clôture. « 👥 Accueil des dégustateurs » : chacun déguste sur l’appareil de l’animateur, un vin à la fois, pas à pas (avec les identifiants, un invité saisit son code de séance).', sub: 'seances' }, // 0.119.0-alpha.1
    { cible: '[data-dg-nouvelle]', titre: 'Choix d’assemblage', texte: 'Pour des essais d’assemblage, chacun classe les essais et donne son avis ; une fois la séance clôturée, la personne qui en a le droit retient un essai, avec son motif. « ➜ Tour suivant » garde les meilleurs essais pour un nouveau tour.', sub: 'seances' }, // 0.120.0-alpha.1
    { cible: '[data-dg-nouvel-essai]', titre: 'Essais comparatifs', texte: 'Triangulaire, duo-trio, par paires, préférence… : les verres sont codés et leur ordre tiré au sort, puis le résultat dit si la différence est perçue.', sub: 'seances' },
    { cible: '[data-dg-calculateur]', titre: 'Calculateur d’essais', texte: 'Pour un essai fait ailleurs : nombre de réponses, bonnes réponses, et combien de dégustateurs réunir.', sub: 'calculateur' },
    { cible: '[data-af-nouveau] || [data-af-vue]', titre: 'Projets d’assemblage', texte: 'Composez un essai d’assemblage avec les lots de la cave, en pourcentages ou en millilitres d’éprouvette : composition, analyses estimées, volume et flacons réalisables, puis le plan des mouvements de l’essai retenu.', sub: 'fictifs' }, // 0.98.0-alpha.1
    { cible: '[data-af-nouveau] || [data-af-vue]', titre: 'Analyses des essais', texte: 'Un essai reçoit ses analyses mesurées : saisies à la main ou reprises du fichier du laboratoire par un échantillon codé. Œnotrack les compare à l’estimation et signale un écart ; le mode expert montre aussi les essais côte à côte avec les notes du jury.', sub: 'fictifs' }, // 0.121.0-alpha.1
    { cible: '[data-ft-fiches]', titre: 'Fiches de dégustation', texte: 'Copiez une fiche d’origine ou créez la vôtre : rubriques, critères, échelles et couleurs, notation, descripteurs, présentation ; chaque élément pour la fiche simplifiée et expert, ou expert seulement. Le dégustateur choisit sa fiche en l’ouvrant.', sub: 'reglages' },
    { cible: '[data-ft-etapes]', titre: 'Fiche proposée par étape', texte: 'Choisissez la fiche que propose une nouvelle séance de chaque étape. Dans les réglages d’un critère, « Afficher seulement si… » le fait apparaître selon un autre critère ou la couleur du vin.', sub: 'reglages' }, // 0.123.0-alpha.1
    { cible: '[data-dg-aromes-plus]', titre: 'Vos descripteurs d’arômes', texte: 'Ajoutez vos mots à une famille d’arômes : ils sont proposés dans toutes les fiches de l’équipe.', sub: 'reglages' }, // 0.180.0-alpha.1
    { cible: '[data-dg-reglages]', titre: 'Options de la fiche', texte: 'Décochez les étapes, les critères et les familles d’arômes dont vous ne vous servez pas ; choisissez la notation.', sub: 'reglages' },
  ] },
  { id: 'intrants', titre: 'Intrants & stocks', module: 'intrants', etapes: [
    { cible: '[data-recap-ouvrir]', titre: 'Stocks et arrivages', texte: 'Chaque lot fournisseur, son restant et ses utilisations ; fiche récapitulative imprimable.', clic: 0 },
    { cible: '[data-regul-ouvrir]', titre: 'Régularisations', texte: 'Inventaire, casse, perte, péremption : tracées avec leur motif.' },
    { cible: '@onglets', titre: 'Produits, fiches et catalogues', texte: 'Règles par revendication, FT et FDS, catalogues des fournisseurs, labels et cahiers des charges, fournisseurs.' },
    { cible: '[data-labels] [role=tablist] || [data-labels]', titre: 'Labels & cahiers des charges', texte: 'Le référentiel réglementaire par label (UE, AOC Champagne, bio, Demeter…) : composés autorisés, doses, teneurs et SO₂ total, chacun avec son texte source ; vos corrections sont tracées et les alertes de conformité en découlent.', clic: 4 },
    { cible: '[data-fd-vue]', titre: 'Documents des fournisseurs', texte: 'Certificat bio, ISO 22000, attestations : rangés sur la fiche de chaque fournisseur avec leurs dates de validité ; ceux qui expirent sont listés en tête et comptés par la pastille.', sub: 'fourn' }, // 0.147.0-alpha.1
  ] },
  { id: 'hygiene', titre: 'Hygiène', module: 'hygiene', etapes: [
    { cible: '[data-vg="hygiene-nouvelle"]', titre: 'Journal d’hygiène', texte: 'Nettoyage, désinfection et rinçage des cuves, équipements et locaux ; chaque produit utilisé avec sa concentration et, si vous le notez, le lot du fournisseur.', sub: 'journal' },
    { cible: '[data-plan-ia-ouvrir]', ouvrir: '[data-plan-plus]', titre: 'Plan de nettoyage depuis vos documents', texte: '« 🤖 Proposer un plan » : joignez vos protocoles, fiches techniques, FDS ou plans d’équipements ; l’assistant IA propose les lignes du plan, les produits et les locaux manquants, à cocher et à vérifier.', sub: 'plan' }, // 0.67.0-alpha.1
    { cible: '[data-plan-type-ouvrir]', ouvrir: '[data-plan-plus]', titre: 'Plan type selon vos vins', texte: '« 📋 Charger un plan type » : lignes communes et lignes de vos types de vins (Paramètres › Vignoble), ajoutées sans doublon ; à l’impression, « ⚙ Modèle d’impression… » règle rubriques, regroupement, en-tête et historique, ou les reprend de votre document.', sub: 'plan' }, // 0.69.0-alpha.1
    { cible: '[data-hyg-lieux-reglages]', titre: 'Bureaux, sanitaires, cave…', texte: 'Vos zones de nettoyage sont aussi les lieux d’emploi des produits d’hygiène : chaque produit se réserve à un ou plusieurs lieux sur sa fiche. Elles se règlent dans Paramètres › Lieux.', sub: 'listes' }, // 0.162.0-alpha.1
    { cible: '[data-regles-frequence-ouvrir]', ouvrir: '[data-plan-plus]', titre: 'Règles de fréquence', texte: 'Vos propres fréquences : déclencheurs, conditions et délais, partagées par les lignes du plan qui les choisissent.', sub: 'plan' }, // 0.78.0-alpha.1
    { cible: '[data-plan-calendrier-ouvrir]', titre: 'Échéances et calendrier', texte: 'Chaque ligne du plan montre son état et sa prochaine échéance ; « 📅 Calendrier » montre les échéances à venir en frise, en grille du mois ou en agenda, à imprimer.', sub: 'plan' }, // 0.79.0-alpha.1
    { cible: '[data-plan-fermetures-ouvrir]', ouvrir: '[data-plan-plus]', titre: 'Périodes de fermeture', texte: 'Congés, inventaire : une échéance du calendrier qui tombe pendant une fermeture est reportée au premier jour ouvert.', sub: 'plan' }, // 0.80.0-alpha.1
    { cible: '[data-plan-imprimer]', ouvrir: '[data-plan-plus]', titre: 'Mise en page de l’impression', texte: '« 🖨 Imprimer le plan » : choisissez le papier (A4, A3 ou affiche en plusieurs feuilles A4), le nombre de feuilles ou la taille du texte, et les couleurs. Le même réglage existe pour le plan de vinification et le plan de maintenance ; il s’enregistre pour toute l’équipe.', sub: 'plan' }, // 0.101.0-alpha.1
    { cible: '[data-liste-produits]', titre: 'Liste des produits', texte: '« 🖨 Imprimer ou télécharger la liste » : tableau, affiche murale, vignettes ou liste par rubrique, avec les données de votre choix ; aussi en PDF, Excel ou CSV.', sub: 'produits' }, // 0.167.0-alpha.1
    { cible: '[data-hyg-reception-ouvrir] || [data-liste-produits]', titre: 'Réceptions et stock', texte: '« ＋ Réception… » enregistre une livraison avec les lots. Le stock baisse avec les quantités du journal d’hygiène et se recale par un inventaire, sur la fiche du produit.', sub: 'produits' }, // 0.172.0-alpha.1
    { cible: '@onglets', titre: 'Plan de nettoyage', texte: 'Tâches à faire, plan de nettoyage, produits d’hygiène et leurs FDS.' },
  ] },
  { id: 'equipements', titre: 'Équipements', module: 'equipements', etapes: [
    { cible: '[data-equip-parc] .lbl || [data-equip-parc]', titre: 'Parc', texte: 'Pressoirs, pompes, filtres, tireuses : fiche, documents et état.', sub: 'parc' },
    { cible: '@onglets', titre: 'Maintenance et vérifications', texte: 'À faire, maintenance, produits de maintenance (fiches remplies d’après la FT et la FDS, classe alimentaire, lots, fiches de sécurité) et vérifications périodiques.' },
    { sub: 'maintenance', cible: '[data-maint-vue="produits"]', titre: 'Certificats NSF et consommables', texte: '« Produits et consommables » : graisses, huiles et joints, mais aussi colles, encres et films de production ; catégorie et n° NSF, vérification dans l’annuaire officiel, matériel qui les emploie.' }, // 0.163.0-alpha.1
    { sub: 'maintenance', cible: '[data-maint-ia-ouvrir] || [data-maint-vue="plan"]', titre: 'Importer un plan de maintenance', texte: 'Un plan d’entretien, un carnet ou des notices lus par l’assistant IA : lignes, matériel, produits et interventions passées, à cocher un par un avant tout ajout.' }, // 0.161.0-alpha.1
    { sub: 'maintenance', cible: '[data-maint-calendrier-ouvrir] || [data-maint-vue="plan"]', titre: 'Plan de maintenance', texte: 'Plusieurs échéances par ligne (calendrier, usage calculé, compteur, moments du chai), alertes à activer ligne par ligne, contrôle de remise en service après une intervention, et calendrier de l’année à imprimer.' }, // 0.160.0-alpha.1
    { sub: 'maintenance', cible: '[data-maint-regles-ouvrir] || [data-maint-vue="plan"]', titre: 'Règles de maintenance', texte: 'Les mêmes échéances pour plusieurs matériels : une règle nommée, suivie par autant de lignes que voulu.' }, // 0.182.0-alpha.1
  ] },
  // 0.188.0-alpha.1 : pages Chercher et Contrôles
  { id: 'trace', titre: 'Traçabilité', module: 'trace', etapes: [
    { cible: '[data-trace-etapes]', titre: 'Chercher', texte: 'Un seul champ, du flacon à la parcelle : lot, cuve, carton, intrant, partenaire, n° de document ou date. Les pastilles cherchent par intrant, cru, parcelle, partenaire ou niveau de l’échelle des crus.', sub: 'chercher' },
    { cible: '[data-chercher-questions]', titre: 'Quatre questions prêtes', texte: 'D’où vient ce flacon, où est parti ce lot, qu’a-t-on fait à ce lot, que contenait la cave à une date.', sub: 'chercher' },
    { si: () => iaActive(null, 'traceRecherche').pret, cible: '[data-ia-recherche-question]', titre: 'Poser la question', texte: 'Avec l’assistant IA : « les lots qui ont reçu la bentonite lot BT-12 » devient une recherche, faite sur l’appareil.', sub: 'chercher' },
    { cible: '[data-page-trace="controles"]', titre: 'Contrôles', texte: 'Un dossier par type de contrôle : bio, Demeter, hygiène, appellation, douanes. Ses pièces, ses points à vérifier et le partage avec la personne qui contrôle.', sub: 'audit' },
    { cible: '[data-conformite-registre] > :first-child || [data-conformite-registre] || [data-page-trace="controles"]', titre: 'Conformité réglementaire', texte: 'Chaque lot comparé à sa revendication et aux labels visés : produit refusé, dose, teneur ou SO₂ total au-delà du plafond.', sub: 'conformite' },
    { cible: '[data-rapport-trace-ouvrir]', titre: 'Rapport de traçabilité', texte: 'Un rapport fait de blocs — intrants avec dose et n° de lot, raisins et moûts, lots de vin, opérations, analyses, hygiène — depuis des lots, un lot fini, une période, un intrant ou des contenants. Modèles prêts ou les vôtres ; impression, PDF, tableur, pièce d’audit.', sub: 'rapports' }, // 0.129.0-alpha.1
    { cible: '[data-documents-recherche]', titre: 'Chercher un document à imprimer', texte: 'Carnet de pressoir, étiquettes, plan de nettoyage… : écrivez un mot, le bouton ouvre l’écran qui l’imprime.', sub: 'rapports' },
  ] },
  { id: 'registres', titre: 'Registres & DRM', module: 'registres', etapes: [
    { cible: '[data-reg-groupe="exiges"] || [data-page-registres="registres"]', titre: 'Registres', texte: 'Trois groupes : à présenter, qualité et sécurité, listes de travail. Chaque carte dit le nombre de lignes, la dernière écriture et ce qui reste à compléter ; touchez-la pour ouvrir le registre.', sub: 'registres' },
    { cible: '[data-vg="registres-export"]', ouvrir: '[data-reg-options] > summary', titre: 'Tout exporter', texte: 'Tous les registres dans un classeur Excel, une feuille chacun, avec leurs mentions et leurs totaux.', sub: 'registres' },
    { cible: '[data-registre-imprimer]', titre: 'Imprimer un registre', texte: 'Page de garde avec la société et ses identifiants, totaux, pages numérotées et place des signatures ; le bilan matière s’imprime de même.', sub: 'reg:entrees_sorties' }, // 0.187.0-alpha.1
    { cible: '[data-registres-situation]', ouvrir: '[data-registre-ouvert] details > summary', titre: 'Registres à une date passée', texte: '« Situation au » : tous les registres au jour choisi, avec les volumes, les stades, les restants et les stocks de ce jour.', sub: 'reg:entrees_sorties' }, // 0.173.0-alpha.1
    // 0.183.0-alpha.1
    { si: () => iaActive(null, 'registresQuestion').pret, cible: '[data-reg-question]', titre: 'Poser une question aux registres', texte: 'En langage courant : l’assistant IA choisit le registre et les conditions sans voir vos données ; la recherche se fait sur cet appareil.', sub: 'registres' },
    { cible: '[data-page-registres="declarations"]', titre: 'Déclarations', texte: 'Ce qui est à préparer, dans l’ordre des dates, avec son état. Documents expérimentaux, à activer dans Paramètres : dates et chiffres sont à vérifier.', sub: 'declarations' },
    { si: (db) => docExpActif(db, 'drm'), cible: '[data-drm] > :first-child || [data-drm]', titre: 'DRM', texte: 'Déclaration récapitulative mensuelle : régime de chaque expédition de cartons, contrôle avant envoi (mois manquant, stocks, sorties à classer), XML pour CIEL et pour le CIVC.', sub: 'drm' },
    { si: (db) => pcActif(db), cible: '[data-pc-mouv-nouveau] || [data-comptes]', titre: 'Comptes des partenaires', texte: 'Vins confiés par des clients (façon, stockage) : un compte de volumes par catégorie, contrôlé avec la cave, avec un relevé par client.', sub: 'comptes' }, // 0.134.0-alpha.1
    { si: (db) => docExpActif(db, 'titresMouvement'), cible: '[data-titres] [data-titre-nouveau] || [data-titres]', titre: 'Titres de mouvement', texte: 'MVV, DAE et DSA préparés depuis la cave : Œnotrack liste les points à corriger et produit le fichier que vous déposez dans Gamma 2.', sub: 'titres' }, // 0.130.0-alpha.1
    { si: (db) => docExpActif(db, 'declarationRecolte'), cible: '[data-recolte] [data-dr-creer] || [data-recolte] [data-dr-tableau] || [data-recolte]', titre: 'Déclaration de récolte', texte: 'Les lignes A à T de VENDANGES calculées d’après vos pesées et vos pressurages, corrigeables, le fichier à déposer vous-même dans VENDANGES et les relevés à remettre à vos vendeurs.', sub: 'recolte' }, // 0.136.0-alpha.1
    { si: (db) => docExpActif(db, 'declarationProduction'), cible: '[data-production] [data-dp-creer] || [data-production] [data-dp-tableau] || [data-production]', titre: 'Déclaration de production', texte: 'Négociant vinificateur ou cave coopérative : une ligne par produit et par fournisseur ou apporteur, calculée d’après vos achats, corrigeable, à reporter dans VENDANGES ou à y déposer en fichier.', sub: 'production' }, // 0.139.0-alpha.1
  ] },
  // 0.58.0-alpha.2 : au téléphone, après l'étape « IA sur l'ordinateur » (rubrique ouverte), « ‹ Rubriques » rouvre la liste pour les étapes suivantes
  { id: 'params', titre: 'Paramètres', module: 'params', etapes: [
    { cible: '[data-params-menu]', titre: 'Rubriques', texte: 'Exploitation, vin et cuverie, équipe et sécurité, données et application, réglages des modules.' },
    { cible: '[data-params-item="listes"]', titre: 'Revendications', texte: 'Revendications et leur rang ; pour le bio, le code d’agrément de l’organisme certificateur.' },
    { cible: '[data-params-item="profil"]', titre: 'Vignoble', texte: 'Région, appellations, types de vins, communes et parcelles : Œnotrack s’adapte aussitôt (onglets, opérations, fractions), avec des exceptions possibles.' },
    { cible: '[data-params-item="carte"]', titre: 'Carte & cadastre', texte: 'Carte du cadastre des parcelles (Vignoble › Parcelles) : données publiques téléchargées à la demande, fond IGN activé par un administrateur, sources et licences.' }, // 0.55.0-alpha.1
    { cible: '[data-params-item="sites"]', titre: 'Lieux', texte: 'L’endroit unique où se créent sites, endroits où sont rangés cuves et flacons, pièces et éléments à nettoyer ; plans de vos bâtiments à importer, à redessiner, à imprimer et à colorer selon le nettoyage ; étiquettes QR à coller sur place.' }, // 0.162.0-alpha.1, 0.182.0-alpha.1
    { cible: '[data-params-item="apporteurs"]', titre: 'Partenaires', texte: 'Apporteurs et vendeurs de vins : identifiant officiel imprimé sur les bons de pesée et n° interne propre à l’exploitation, proposé à la création et utilisable dans le code des lots.' }, // 0.59.0-alpha.1
    { cible: '[data-params-item="codification"]', titre: 'Codification des lots', texte: 'Vue d’ensemble des codes de lots, stade par stade ; règle créée avec l’assistant, d’après un modèle ou dans l’atelier visuel (éléments colorés à glisser, « Selon… » pour les conditions, diagramme, aperçu) ; sans règle, le code d’Œnotrack reste.' }, // 0.59.0-alpha.1
    { cible: '[data-params-item="calculs"]', titre: 'Calculs œnologiques', texte: 'Sucre et densité, saccharose, profil de tirage, enrichissement et fin de fermentation.' },
    { cible: '[data-params-item="ia"]', titre: 'Assistant IA', texte: 'Votre service d’IA, l’interrupteur de chaque usage, ce qu’il envoie et le journal des envois ; l’IA ne fait que proposer.' },
    { cible: '[data-ia-local]', titre: 'IA sur l’ordinateur', texte: 'Guide pas à pas pour installer et relier un modèle d’IA gratuit (Ollama, LM Studio) : sans compte ni clé, rien ne sort de l’exploitation.', sub: 'ia' }, // 0.58.0-alpha.1
    { cible: '[data-params-item="utilisateurs"]', ouvrir: '[data-params-retour]', titre: 'Utilisateurs & droits', texte: 'Comptes, profils de droits par module, clés d’accès (empreinte, visage ou code PIN) acceptées ou retirées personne par personne, verrouillage.' },
    { cible: '[data-params-item="sauvegarde"]', ouvrir: '[data-params-retour]', titre: 'Sauvegardes et synchronisation', texte: 'Drive, dossier partagé ou réseau, chiffrement de l’équipe.' },
    { cible: '[data-params-item="experimental"]', ouvrir: '[data-params-retour]', titre: 'Documents expérimentaux', texte: 'DRM et déclarations de tirage, désactivées par défaut : un administrateur les active document par document ; bandeau, filigrane et fichiers « -EXPERIMENTAL » rappellent de tout vérifier avant envoi.' },
    { cible: '[data-params-groupe="modules-reglages"]', ouvrir: '[data-params-retour]', titre: 'Réglages des modules', texte: 'Catalogue des opérations, plan de vinification, barèmes et réglages de chaque module : ils s’ouvrent dans l’onglet du module.' },
    { cible: '[data-structure-niveau] || [data-structure-type]', titre: 'Structure & affichage', texte: 'Votre activité (vigneron, négoce, coopérative, prestataire) et le niveau « Essentiel » ou « Complet » règlent les écrans affichés ; « Pour moi » ne change que les vôtres. Une page cachée se réaffiche ici, sans rien perdre.', sub: 'structure' }, // 0.200.0-alpha.1
    { cible: '[data-structure-formulaires]', titre: 'Formulaires allégés', texte: 'Au niveau « Essentiel », les champs peu utilisés de chaque formulaire d’opération sont rangés dans « Plus de champs », au bas du formulaire : rien ne disparaît, le bloc s’ouvre d’office dès qu’un de ces champs est rempli. Un formulaire que vous avez personnalisé n’est pas touché.', sub: 'structure' }, // 0.201.0-alpha.1
    { cible: '[data-region-societe]', titre: 'Région et types de vins', texte: 'Votre région et vos types de vins règlent les opérations, cépages, appellations et fractions proposés.', sub: 'entreprise' },
    { cible: '[data-vignoble] [role=tablist] || [data-vignoble]', titre: 'Cahiers des charges', texte: 'Vignoble › Appellations : la fiche « 📜 Cahier des charges » de chaque appellation (cépages, rendements, richesse, TAV, enrichissement, mise en marché) ; ses alertes sur les lots et les parcelles ne bloquent jamais.', sub: 'profil' },
    { cible: '[data-icones-reglage]', titre: 'Icônes', texte: 'Les icônes sont dessinées pour Œnotrack, en deux couleurs qui suivent la charte ; les emoji de l’appareil restent au choix, sur cet appareil.', sub: 'base' },
    { cible: '[data-docs-espace]', titre: 'Place prise par les documents', texte: 'Ce que les documents joints occupent sur cet appareil. Avec un dossier relié, la copie locale des documents déjà envoyés peut être libérée : ils se téléchargent à l’ouverture ; les FDS en vigueur et les documents épinglés « Garder ici » restent toujours ici.', sub: 'sauvegarde' }, // 0.100.0-alpha.1
    { cible: '[data-chiffrement]', titre: 'Mot de passe de l’équipe', texte: 'Le chiffrement de l’équipe protège le dossier relié et les sauvegardes. Quand le mot de passe change, les documents déjà dans le dossier sont rechiffrés aussitôt, avec l’avancement affiché ici.', sub: 'sauvegarde' }, // 0.124.0-alpha.1
    { cible: '[data-installer]', titre: 'Installer l’application', texte: 'Œnotrack s’installe sur Windows, macOS, iPhone et iPad, Android et Linux : le système de l’appareil est reconnu et les gestes à faire sont affichés.', sub: 'base' }, // 0.66.0-alpha.1
    { cible: '[data-config-guidee]', titre: 'Configuration guidée', texte: 'Relancez le questionnaire, cette visite ou les guides « Comment faire ? ».', sub: 'base' },
  ] },
];
// conditions d'étapes (0.56.0-alpha.1) : fonctions en service selon le Vignoble ou les réglages de l'exploitation
const visiteCuveClose = (db) => ((((db || {}).settings || {}).profilViticole || {}).types || []).includes('cuve_close') || ((db || {}).ops || []).some(estCuveClose);
const visiteDeclarationsTirage = (db) => profilElementVisible(db, 'sub:declarationsTirage') && docExpActif(db, 'declarationsTirage');
// chapitres proposés : modules affichés et autorisés ; `voir(module)` = niveau d'accès (aucun → masqué) ; étapes dont la condition `si` est remplie
// 0.200.0-alpha.1 : `vis(module, page)` = page affichée (type de structure et niveau) ; les étapes d'une page cachée sont retirées (une étape sans
// `sub` reste sur la page de l'étape d'avant)
function visiteEtapesVisibles(c, vis) {
  if (!vis || !c.module) return c.etapes; let sub = ''; return c.etapes.filter((e) => { if (e.sub) sub = e.sub; else if (e.clic != null) sub = ''; const p = c.module === 'params' && !e.sub ? /^\[data-params-item="([\w-]+)"\]$/.exec(e.cible || '') : null; return vis(c.module, p ? p[1] : sub); });
}
function visiteChapitres(db, voir, vis) {
  return VISITE_CHAPITRES.filter((c) => !c.module || (moduleActif(db, c.module) && (!voir || voir(c.module))))
    .map((c) => (vis ? { ...c, etapes: visiteEtapesVisibles(c, vis) } : c))
    .map((c) => (c.etapes.some((e) => e.si) ? { ...c, etapes: c.etapes.filter((e) => !e.si || e.si(db)) } : c)).filter((c) => c.etapes.length);
}
/* 0.48.0-alpha.1 : parcours « Essentiel » (une étape choisie par grand module, dans l'ordre) et durée annoncée de la visite.
   Chaque étape garde le sous-onglet (ou le rang de sous-onglet) des étapes qui la précèdent dans son chapitre. */
const VISITE_ESSENTIEL = [['prise', 2], ['cuverie', 1], ['pressoir', 1], ['ops', 0], ['previsions', 0], ['tirage', 0], ['intrants', 0], ['trace', 0], ['params', 0], ['prise', 4]];
const VISITE_SECONDES_ETAPE = 8;
const visiteDuree = (n) => Math.max(1, Math.ceil(((n || 0) * VISITE_SECONDES_ETAPE) / 60));
function visiteEssentiel(db, voir, vis) {
  const C = visiteChapitres(db, voir);
  return VISITE_ESSENTIEL.map(([cid, i]) => {
    const c = C.find((x) => x.id === cid); const e = c && c.etapes[i]; if (!e) return null;
    let sub; let clic; c.etapes.slice(0, i + 1).forEach((x) => { if (x.sub) { sub = x.sub; clic = undefined; } if (x.clic != null) clic = x.clic; });
    if (vis && c.module && !vis(c.module, sub)) return null; // 0.200.0-alpha.1
    const et = { ...e }; if (sub) et.sub = sub; else delete et.sub; if (clic != null) et.clic = clic; else delete et.clic;
    return { id: c.id, titre: c.titre, module: c.module, etapes: [et] };
  }).filter(Boolean);
}
