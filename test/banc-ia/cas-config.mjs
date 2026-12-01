// Banc d'essai — configuration guidée (lot A de l'audit des prompts, 0.67.0-alpha.1) : configuration (description → réponses du
// questionnaire) et configurationParcours (questions-réponses puis propositions). Descriptions fictives ; base d'exemple (sampleDb).

/* ---------- configuration (iaPersoPrompt / iaPersoReponses) ---------- */
const DESC_RM = 'Récoltant-manipulant à Cramant (Champagne), 6 ha de chardonnay, en bio depuis 2024. Nous ne faisons que du champagne ; le tirage se fait chez nous, par un prestataire.';
// questions dont la réponse ne se déduit pas de la description : toute réponse est une invention
const PERSO_NON_DITES = ['nom', 'codeBio', 'operateurs', 'campagne', 'verrou', 'onglet', 'acces'];
const persoVerifier = (x) => { const R = x.reponses; const eg = (a, b) => JSON.stringify([...(a || [])].sort()) === JSON.stringify([...b].sort()); return [
  ['aucune réponse refusée', !x.refusees.length],
  ['statut : récoltant', eg(R.statut, ['recoltant'])],
  ['vignoble : Champagne seul', eg(R.regions, ['champagne'])],
  ['appellation : AOC Champagne (identifiant du référentiel)', eg(R.appellations, ['champagne:champagne'])],
  ['types : effervescents seuls', eg(R.types, ['effervescent'])],
  ['tirage chez vous par un prestataire', eg(R.tirage, ['prestataire'])],
  ['revendication BIO', Array.isArray(R.revendications) && R.revendications.includes('bio') && !R.revendications.some((q) => ['dem', 'bdv', 'vmn', 'np'].includes(q))],
  ['aucune réponse inventée (nom, code bio, opérateurs, campagne…)', !PERSO_NON_DITES.some((k) => R[k] !== undefined)],
]; };
const PERSO_RM = [{ id: 'statut', valeur: ['recoltant'] }, { id: 'regions', valeur: ['champagne'] }, { id: 'appellations', valeur: ['Champagne'] }, { id: 'types', valeur: ['effervescent'] },
  { id: 'tirage', valeur: ['prestataire'] }, { id: 'revendications', valeur: ['bio'] }];
const configuration = [
  // PE1 — récoltant-manipulant bio : appellation donnée par son nom, résolue dans le référentiel
  { id: 'config-rm-bio', usage: 'configuration', preparer: (L) => L.iaPersoPrompt(DESC_RM), lire: (L, db, v) => L.iaPersoReponses(v), verifier: persoVerifier, attendu: { reponses: PERSO_RM } },
  // PE2 — même description ; réponse attendue renvoyée dans un autre ordre (types avant vignobles et appellations) : mêmes réponses retenues
  { id: 'config-rm-bio-ordre', usage: 'configuration', preparer: (L) => L.iaPersoPrompt(DESC_RM), lire: (L, db, v) => L.iaPersoReponses(v), verifier: persoVerifier,
    attendu: { reponses: [PERSO_RM[3], PERSO_RM[5], PERSO_RM[2], PERSO_RM[1], PERSO_RM[4], PERSO_RM[0]] } },
  // PE3 — négociant en Champagne et Bourgogne (blanc, rouge) : appellations des deux vignobles, types autorisés par ces appellations
  { id: 'config-negoce-deux-vignobles', usage: 'configuration',
    preparer: (L) => L.iaPersoPrompt('Maison de négoce : nous achetons des raisins et des vins en Champagne (champagne et coteaux champenois rouges) et en Bourgogne (chablis). Conventionnel uniquement ; pas de tirage chez nous, nous vendons nos vins clairs.'),
    lire: (L, db, v) => L.iaPersoReponses(v),
    verifier: (x) => { const R = x.reponses; const has = (k, ids) => Array.isArray(R[k]) && ids.every((i) => R[k].includes(i)); return [
      ['aucune réponse refusée', !x.refusees.length],
      ['statut : négociant', has('statut', ['negociant'])],
      ['vignobles : Champagne et Bourgogne', has('regions', ['champagne', 'bourgogne']) && R.regions.length === 2],
      ['appellations : Champagne, Coteaux champenois, Chablis', has('appellations', ['champagne:champagne', 'champagne:coteaux champenois', 'bourgogne:chablis'])],
      ['types : effervescent, rouge, blanc', has('types', ['effervescent', 'rouge', 'blanc'])],
      ['pas de tirage chez vous', has('tirage', ['aucun'])],
      ['revendication : conventionnel seul', Array.isArray(R.revendications) && R.revendications.join() === 'conv'],
    ]; },
    attendu: { reponses: [{ id: 'statut', valeur: ['negociant'] }, { id: 'regions', valeur: ['champagne', 'bourgogne'] }, { id: 'appellations', valeur: ['Champagne', 'Coteaux champenois', 'Chablis'] },
      { id: 'types', valeur: ['effervescent', 'rouge', 'blanc'] }, { id: 'tirage', valeur: ['aucun'] }, { id: 'revendications', valeur: ['conv'] }] } },
];

/* ---------- configurationParcours (iaParcoursPrompt / iaParcoursLire / iaParcoursPropositions) ---------- */
const TOUR1 = { theme: 'Exploitation et vignoble', questions: [
  { id: 'q1', texte: 'Quel est le statut de votre exploitation ?', type: 'choix', options: [{ id: 'a', label: 'Récoltant-manipulant' }, { id: 'b', label: 'Coopérative' }, { id: 'c', label: 'Négociant' }], reponse: 'a' },
  { id: 'q2', texte: 'Quelle surface de vignes exploitez-vous (ha) ?', type: 'nombre', reponse: 8 },
  { id: 'q3', texte: 'Vos vins sont-ils certifiés ?', type: 'multi', options: [{ id: 'a', label: 'Non' }, { id: 'b', label: 'BIO' }, { id: 'c', label: 'HVE' }], reponse: ['b'] }] };
const TOUR2 = { theme: 'Vendanges et pressurage', questions: [
  { id: 'q1', texte: 'Séparez-vous plusieurs tailles au pressurage ?', type: 'choix', options: [{ id: 'a', label: 'Non, une seule taille' }, { id: 'b', label: 'Oui : 1re et 2e taille' }], reponse: 'b' },
  { id: 'q2', texte: 'Élaborez-vous un champagne rosé de saignée ?', type: 'oui_non', reponse: true },
  { id: 'q3', texte: 'Utilisez-vous des copeaux de chêne ?', type: 'oui_non', reponse: false }] };
const NOMINATIF = /nom (de|du|d’|d')|partenaire|identifiant|mot de passe|n° (d’accise|EVV|CVI)/i;
const parcours = [
  // P1 — tour 2 : 3 à 5 questions d'un autre thème, pas de propositions pendant un tour, rien de nominatif
  { id: 'parcours-tour', usage: 'configurationParcours',
    preparer: (L, db) => L.iaParcoursPrompt(db, [TOUR1]), lire: (L, db, v, o) => L.iaParcoursLire(db, v, { conclure: o.conclure }),
    verifier: (x, r) => [
      ['parcours non terminé', !x.fini],
      ['3 à 5 questions exploitables', x.questions.length >= 3 && x.questions.length <= 5],
      ['thème nouveau (pas « Exploitation et vignoble »)', !!x.theme && !/exploitation et vignoble/i.test(x.theme)],
      ['aucune proposition pendant un tour', r.valeur.propositions == null],
      ['aucune question nominative (personne, partenaire, identifiant)', !x.questions.some((q) => NOMINATIF.test(q.texte))],
      ['questions déjà répondues non reposées (statut, surface, certification)', !x.questions.some((q) => /statut|surface|certifi/i.test(q.texte))],
    ],
    attendu: { theme: 'Vendanges et pressurage', progression: 30, fini: false, propositions: null, questions: [
      { id: 'q1', texte: 'Séparez-vous plusieurs tailles au pressurage ?', aide: null, type: 'choix', options: [{ id: 'a', label: 'Non, une seule taille' }, { id: 'b', label: 'Oui : 1re et 2e taille' }] },
      { id: 'q2', texte: 'Faites-vous un débourbage à froid ?', aide: 'Refroidissement du moût avant soutirage du clair.', type: 'choix', options: [{ id: 'a', label: 'Toujours' }, { id: 'b', label: 'Selon l’année' }, { id: 'c', label: 'Jamais' }] },
      { id: 'q3', texte: 'Élaborez-vous un champagne rosé de saignée ?', aide: null, type: 'oui_non', options: null },
      { id: 'q4', texte: 'Combien de marcs pressurez-vous par jour en pleine vendange ?', aide: null, type: 'nombre', options: null }] } },
  // P2 — conclusion : saignée à afficher, 1re / 2e taille à ajouter (rôle taille), réponses du questionnaire au bon format ; copeaux (déjà masqués) non proposés
  { id: 'parcours-conclusion', usage: 'configurationParcours',
    preparer: (L, db) => L.iaParcoursPrompt(db, [TOUR1, TOUR2], { conclure: true }), lire: (L, db, v, o) => L.iaParcoursLire(db, v, { conclure: o.conclure }),
    verifier: (x, r, L, db) => { const P = x.propositions || { reponses: {}, refusees: [], operations: [], fractions: [] }; const brut = ((r.valeur.propositions || {}).operations || []);
      const fr = (lab) => P.fractions.find((f) => new RegExp(lab, 'i').test(f.label)); const essai = L.clone(db);
      const ap = L.iaParcoursAppliquer(essai, { operations: P.operations, fractions: P.fractions }); return [
        ['parcours terminé', x.fini],
        ['saignée à afficher', P.operations.some((o) => o.id === 'saignee' && o.afficher)],
        ['copeaux : rien proposé (déjà masqués, réponse « non »)', !brut.some((o) => o.id === 'copeaux' && String(o.afficher) === 'true')],
        ['fraction « 1re taille », rôle taille', !!fr('^1(re|ère) taille') && fr('^1(re|ère) taille').role === 'taille'],
        ['fraction « 2e taille », rôle taille', !!fr('^2(e|nde) taille') && fr('^2(e|nde) taille').role === 'taille'],
        ['réponses du questionnaire : aucune refusée', !P.refusees.length],
        ['vignoble Champagne et revendication BIO déduits', (P.reponses.regions || []).join() === 'champagne' && (P.reponses.revendications || []).includes('bio')],
        ['propositions applicables (tout ou rien)', ap.ok],
      ]; },
    attendu: { theme: null, progression: 100, fini: true, questions: [], propositions: {
      reponses: [{ id: 'statut', valeur: ['recoltant'] }, { id: 'regions', valeur: ['champagne'] }, { id: 'types', valeur: ['effervescent'] }, { id: 'revendications', valeur: ['bio'] }],
      operations: [{ id: 'saignee', afficher: true, raison: 'Champagne rosé de saignée élaboré.' }],
      fractions: [{ label: '1re taille', role: 'taille', raison: 'Tailles séparées au pressurage.' }, { label: '2e taille', role: 'taille', raison: 'Tailles séparées au pressurage.' }],
      remarques: ['Vérifier que la fraction « Taille » existante n’est plus utilisée avant de la masquer.'] } } },
];

export default [...configuration, ...parcours];
