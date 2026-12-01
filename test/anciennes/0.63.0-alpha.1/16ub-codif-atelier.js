/* ============ CODIFICATION DES LOTS — ATELIER (0.59.0-alpha.1, refonte validée ; 0.61.0-alpha.3 : modèles par stade des chaînes types) ============
   Moteur de la nouvelle présentation (Paramètres › Codification des lots : vue d'ensemble, assistant, atelier visuel) :
   - élément « Selon… » (choix validé « élément à cas ») : { type: 'selon', nom, cas: [{ id, si: { variable, test, valeur | valeurs },
     briques: [éléments simples] }], sinon: [éléments simples] } — le premier cas dont la condition est remplie s'écrit, sinon « sinon » ;
     éléments simples = texte, séparateur, date, millésime, donnée, choix dans une table, reprise (jamais un compteur ni un autre « Selon… ») ;
     une version antérieure écrit un « Selon… » vide (élément inconnu) et ne peut pas enregistrer une règle qui en contient ;
   - conditions : valeur comparée à l'identifiant, au libellé ou au code court d'un élément de liste ; tests « est l'un de » / « n'est aucun de »
     (16u : codifCondition) ;
   - résumés en clair (codifBriqueResume, codifRegleResume), diagramme des conditions (codifDiagramme) ;
   - données du lot classées par thème (CODIF_VARS_GROUPES) ; modèles de départ (CODIF_MODELES, codifModeleCharger) ;
   - assistant en questions simples (CODIF_ASSISTANT, codifAssistant) ; vue d'ensemble des stades (codifVueEnsemble). */

/* ---------- parcours des éléments (y compris ceux des cas d'un « Selon… ») ---------- */
// liste à plat : éléments, éléments des cas et du « sinon », et une pseudo-brique { si } par condition de cas (tables utilisées)
function codifBriquesAplat(briques) {
  const out = [];
  (Array.isArray(briques) ? briques : []).filter(Boolean).forEach((b) => {
    out.push(b);
    if (b.type === 'selon') { (b.cas || []).filter(Boolean).forEach((c) => { if (c.si) out.push({ type: 'condition', si: c.si }); out.push(...codifBriquesAplat(c.briques)); }); out.push(...codifBriquesAplat(b.sinon)); }
  });
  return out;
}
// copie transformée (import : tables renommées), cas compris
function codifBriquesMap(briques, f) {
  return (Array.isArray(briques) ? briques : []).filter(Boolean).map((b) => {
    const x = f(b); if (b.type !== 'selon') return x;
    return { ...x, cas: (b.cas || []).filter(Boolean).map((c) => { const y = f({ type: 'condition', si: c.si }); return { ...c, si: y.si, briques: codifBriquesMap(c.briques, f) }; }), sinon: codifBriquesMap(b.sinon, f) };
  });
}

/* ---------- « Selon… » ---------- */
const CODIF_SELON_INTERDITS = ['compteur', 'selon'];
const codifSelonCas = (db, ctx, b, parts) => (b.cas || []).filter(Boolean).find((c) => c.si && c.si.variable && codifCondition(db, ctx, c.si, parts)) || null;
function codifSelonValider(db, st, b) {
  const C = (b.cas || []).filter(Boolean); if (!C.length) return fail('« Selon… » : ajoutez au moins un cas (si…).');
  for (const c of C) {
    const si = c.si || {}; if (!si.variable || !CODIF_TESTS.some((x) => x.id === si.test)) return fail('« Selon… » : chaque cas a besoin d’une condition complète.');
    if (['egal', 'different'].includes(si.test) && !String(si.valeur || '').trim()) return fail('« Selon… » : indiquez la valeur attendue de chaque cas.');
    if (['parmi', 'horsDe'].includes(si.test) && !(Array.isArray(si.valeurs) ? si.valeurs.length : String(si.valeur || '').trim())) return fail('« Selon… » : choisissez au moins une valeur pour chaque cas.');
  }
  for (const L of [...C.map((c) => c.briques || []), b.sinon || []]) {
    const B = L.filter(Boolean); if (B.some((x) => CODIF_SELON_INTERDITS.includes(x.type))) return fail('« Selon… » : un cas ne peut contenir ni compteur ni autre « Selon… ».');
    if (B.length) { const r = codifValider(db, st.id, B); if (!r.ok) return r; }
  }
  return okr();
}
const codifSelonNeuf = () => ({ type: 'selon', cas: [{ id: 'cas1', si: { variable: 'couleur', test: 'egal', valeur: '' }, briques: [{ type: 'texte', valeur: 'B' }] }], sinon: [{ type: 'texte', valeur: 'X' }] });

/* ---------- données du lot par thème ---------- */
const CODIF_VARS_GROUPES = [
  { id: 'origine', label: 'Origine de la vendange', vars: ['cepage', 'cepages', 'cru', 'echelle', 'fraction', 'fractions', 'marc'] },
  { id: 'partenaire', label: 'Partenaire', vars: ['apporteur', 'apporteurNum', 'apporteurIdent'] },
  { id: 'vin', label: 'Vin', vars: ['couleur', 'stade', 'revendication'] },
  { id: 'cave', label: 'Cave', vars: ['contenant', 'site', 'codeFournisseur'] },
  { id: 'bouteilles', label: 'Bouteilles et expédition', vars: ['nb', 'format', 'nbCartons', 'dosage', 'dosageMention'] },
];
// toutes les variables, groupées (une variable non classée va dans « Autres »)
function codifVarsGroupees() {
  const vus = new Set(CODIF_VARS_GROUPES.flatMap((g) => g.vars));
  const G = CODIF_VARS_GROUPES.map((g) => ({ ...g, vars: g.vars.map((id) => CODIF_VARS.find((v) => v.id === id)).filter(Boolean) }));
  const autres = CODIF_VARS.filter((v) => !vus.has(v.id)); if (autres.length) G.push({ id: 'autres', label: 'Autres', vars: autres });
  return G;
}

/* ---------- résumés en clair ---------- */
// T(modèle, valeurs) : traduction du modèle (interface) puis remplacement de {a}, {b}… ; sans T : français
const codifT0 = (m, v) => String(m).replace(/\{([a-j])\}/g, (_, k) => (v && v[k] != null ? String(v[k]) : ''));
const codifTr = (T) => (typeof T === 'function' ? T : codifT0);
const codifVarLabel = (id) => (CODIF_VARS.find((x) => x.id === id) || {}).label || id;
function codifCondVariableLabel(db, v, T) {
  const t = codifTr(T); const s = String(v || '');
  if (s.startsWith('choix:')) return t('choix « {a} »', { a: (codifTable(db, s.slice(6)) || {}).nom || '?' });
  if (s.startsWith('partie:')) return t('partie « {a} »', { a: s.slice(7) });
  return t(codifVarLabel(s));
}
// valeur attendue lisible : libellé de l'élément de liste quand on reconnaît son identifiant
function codifValeurLisible(db, variable, v) {
  const s = String(v || ''); const def = CODIF_VARS.find((x) => x.id === variable);
  if (def && def.liste) { const e = codifElementsListe(db, variable).find((x) => x.cle === s); if (e) return e.libelle; }
  if (String(variable || '').startsWith('choix:')) { const t = codifTable(db, variable.slice(6)); const l = t && (t.lignes || []).find((x) => x.id === s || x.cle === s); if (l) return l.libelle || l.cle; }
  return s;
}
const codifValeursDe = (si) => (Array.isArray(si && si.valeurs) ? si.valeurs : String((si && si.valeur) || '').split(/\s*[,;]\s*/).filter(Boolean));
function codifCondTexte(db, si, T) {
  const t = codifTr(T); if (!si || !si.variable) return t('toujours');
  const test = t((CODIF_TESTS.find((x) => x.id === si.test) || {}).label || si.test || ''); const V = codifCondVariableLabel(db, si.variable, T);
  if (['parmi', 'horsDe'].includes(si.test)) return t('{a} {b} {c}', { a: V, b: test, c: codifValeursDe(si).map((x) => codifValeurLisible(db, si.variable, x)).join(', ') || '…' });
  if (['egal', 'different'].includes(si.test)) return t('{a} {b} {c}', { a: V, b: test, c: codifValeurLisible(db, si.variable, si.valeur) || '…' });
  return t('{a} {b}', { a: V, b: test });
}
function codifBriqueResume(db, b, T) {
  const t = codifTr(T); const tab = (id) => (codifTable(db, id) || {}).nom || '?';
  const enc = (lib, x, n) => (x.encodage === 'champenois' ? t('{a} en code champenois', { a: lib }) : x.encodage === 'lettres' ? t('{a} en lettres', { a: lib }) : x.encodage === 'table' ? t('{a} par la table « {b} »', { a: lib, b: tab(x.tableId) }) : t('{a} sur {b} chiffre(s)', { a: lib, b: n }));
  const liste = (L) => ((L || []).filter(Boolean).map((x) => codifBriqueResume(db, x, T)).join(' + ') || t('rien'));
  switch (b && b.type) {
    case 'texte': return `« ${b.valeur || ''} »`;
    case 'sep': return t('séparateur « {a} »', { a: b.valeur || '' });
    case 'date': { const d = CODIF_DATES.find((x) => x.id === b.champ) || {}; return enc(t(d.label || 'Date'), b, num(b.chiffres) || d.chiffres || 2); }
    case 'millesime': return enc(t('Millésime'), b, num(b.chiffres) || 2);
    case 'compteur': { const al = { num: 'en chiffres', alpha: 'en lettres', alphaInv: 'en lettres à rebours', perso: 'alphabet personnalisé' }[b.alphabet || 'num'] || 'en chiffres'; const raz = (CODIF_RAZ.find((x) => x.id === (b.raz || 'jamais')) || {}).label || '';
      const c = t('Compteur {a} sur {b} caractère(s), remise à zéro : {c}', { a: t(al), b: Math.max(1, num(b.chiffres) || 1), c: t(raz) }); return (b.razParties || []).length ? t('{a}, et pour chaque {b}', { a: c, b: b.razParties.join(' + ') }) : c; }
    case 'variable': { const lib = t(codifVarLabel(b.variable || '')); return b.rendu === 'table' ? t('{a} (table « {b} »)', { a: lib, b: tab(b.tableId) }) : b.rendu === 'court' ? t('{a} (code court)', { a: lib }) : lib; }
    case 'choix': return t('Choix dans « {a} »', { a: tab(b.tableId) });
    case 'herite': return b.mode === 'partie' ? t('Partie « {a} » du code précédent', { a: b.partie || '?' }) : b.mode === 'position' ? t('Caractères {a} à {b} du code précédent', { a: num(b.debut) || 1, b: num(b.fin) || t('la fin') }) : t('Code précédent entier');
    case 'selon': { const C = (b.cas || []).filter(Boolean);
      return t('[Selon : {a}]', { a: [...C.map((c, k) => t(k ? 'sinon si {a} → {b}' : 'si {a} → {b}', { a: codifCondTexte(db, c.si, T), b: liste(c.briques) })), t('sinon → {a}', { a: liste(b.sinon) })].join(' ; ') }); }
    default: return String((b && b.type) || '');
  }
}
// la règle en une phrase : « L » + Année sur 2 chiffre(s) + séparateur « - » + Compteur…
const codifRegleResume = (db, briques, T) => (Array.isArray(briques) ? briques : []).filter(Boolean).map((b) => `${codifBriqueResume(db, b, T)}${b.si && b.si.variable && b.type !== 'selon' ? ` ${codifTr(T)('(seulement si {a})', { a: codifCondTexte(db, b.si, T) })}` : ''}`).join(' + ');
// diagramme : une étape par élément ; condition simple (si… sinon rien) ou cas d'un « Selon… »
function codifDiagramme(db, briques, T) {
  const t = codifTr(T); const liste = (L) => (L || []).filter(Boolean).map((x) => codifBriqueResume(db, x, T)).join(' + ') || t('rien');
  return (Array.isArray(briques) ? briques : []).filter(Boolean).map((b, i) => {
    const n = { i, type: b.type, nom: String(b.nom || '').trim(), label: t((CODIF_BRIQUES.find((x) => x.id === b.type) || {}).label || b.type), resume: b.type === 'selon' ? '' : codifBriqueResume(db, b, T) };
    if (b.type === 'selon') { n.cas = (b.cas || []).filter(Boolean).map((c) => ({ si: codifCondTexte(db, c.si, T), alors: liste(c.briques) })); n.sinon = liste(b.sinon); }
    else if (b.si && b.si.variable) { n.si = codifCondTexte(db, b.si, T); n.sinon = b.reserver && num(b.largeur) > 0 ? t('{a} caractère(s) réservé(s)', { a: num(b.largeur) }) : t('rien'); }
    return n;
  });
}

/* ---------- modèles de départ ---------- */
// stades : stades proposés (absent = tous) ; tables : tables créées au chargement si aucune du même nom n'existe (lignes d'exemple à adapter)
const CODIF_MODELES = [
  { id: 'annee-compteur', label: 'Lettre + année + compteur', exemple: 'L26-001', desc: 'Le plus simple : une lettre, l’année sur deux chiffres, un tiret et un compteur sur trois chiffres remis à zéro chaque année.',
    briques: [{ type: 'texte', valeur: 'L' }, { type: 'date', champ: 'annee', chiffres: 2, encodage: 'chiffres' }, { type: 'sep', valeur: '-' }, { type: 'compteur', chiffres: 3, alphabet: 'num', raz: 'annee', depart: 1, pas: 1 }] },
  { id: 'campagne-compteur', label: 'Compteur par vendange', exemple: 'M26-01', desc: 'Lettre, année, compteur remis à zéro à chaque vendange (campagne).',
    briques: [{ type: 'texte', valeur: 'M' }, { type: 'date', champ: 'annee', chiffres: 2, encodage: 'chiffres' }, { type: 'sep', valeur: '-' }, { type: 'compteur', chiffres: 2, alphabet: 'num', raz: 'campagne', depart: 1, pas: 1 }] },
  { id: 'champenois', label: 'Date en code champenois', exemple: 'HSSN22A', desc: 'Année et mois en code champenois (1 = C, 2 = H… 0 = S), jour du mois, puis une lettre par lot du jour.',
    briques: [{ type: 'date', champ: 'annee', chiffres: 2, encodage: 'champenois' }, { type: 'date', champ: 'mois', chiffres: 2, encodage: 'champenois' }, { type: 'date', champ: 'jour', chiffres: 2, encodage: 'chiffres' }, { type: 'compteur', chiffres: 1, alphabet: 'alpha', raz: 'jour', depart: 1, pas: 1 }] },
  { id: 'cuvee-millesime', label: 'Cuvée choisie + millésime', exemple: 'BR-26-01', desc: 'La cuvée choisie à la saisie (table « Cuvée », à compléter), le millésime et un compteur par cuvée.', stades: ['assemblage', 'tirage', 'degorgement', 'habillage', 'expedition', 'lattes_achat'],
    tables: [{ cle: 'cuvee', nom: 'Cuvée', lignes: [{ libelle: 'Brut', code: 'BR' }, { libelle: 'Rosé', code: 'RO' }, { libelle: 'Blanc de blancs', code: 'BB' }] }],
    briques: [{ type: 'choix', tableId: '@cuvee', nom: 'cuvée' }, { type: 'sep', valeur: '-' }, { type: 'millesime', chiffres: 2, mode: 'majoritaire', sep: '', nv: 'NV', encodage: 'chiffres' }, { type: 'sep', valeur: '-' }, { type: 'compteur', chiffres: 2, alphabet: 'num', raz: 'annee', depart: 1, pas: 1, razParties: ['cuvée'] }] },
  { id: 'marc', label: 'N° de marc du carnet', exemple: 'P26-007', desc: 'Le n° de marc du carnet de pressoir, sur trois chiffres.', stades: ['marc'],
    briques: [{ type: 'texte', valeur: 'P' }, { type: 'date', champ: 'annee', chiffres: 2, encodage: 'chiffres' }, { type: 'sep', valeur: '-' }, { type: 'variable', variable: 'marc', rendu: 'valeur', largeur: 3, remplir: '0', aligne: 'droite' }] },
  { id: 'partenaire', label: 'N° interne du partenaire', exemple: 'P012-26-03', desc: 'Le n° interne du partenaire (fiche du partenaire), l’année et un compteur propre à chaque partenaire.', stades: ['mout_recu', 'mout', 'marc', 'vin', 'lattes_achat'],
    briques: [{ type: 'variable', variable: 'apporteurNum', rendu: 'valeur', defaut: 'EXP', nom: 'partenaire' }, { type: 'sep', valeur: '-' }, { type: 'date', champ: 'annee', chiffres: 2, encodage: 'chiffres' }, { type: 'sep', valeur: '-' }, { type: 'compteur', chiffres: 2, alphabet: 'num', raz: 'campagne', depart: 1, pas: 1, razParties: ['partenaire'] }] },
  { id: 'couleur-selon', label: 'Lettre selon la couleur', exemple: 'B26-01 / R26-01', desc: 'Exemple de « Selon… » : B pour un blanc, R pour un rosé, N sinon ; puis l’année et un compteur.',
    briques: [{ type: 'selon', nom: 'couleur', cas: [{ id: 'cas1', si: { variable: 'couleur', test: 'egal', valeur: 'blanc' }, briques: [{ type: 'texte', valeur: 'B' }] }, { id: 'cas2', si: { variable: 'couleur', test: 'egal', valeur: 'rose' }, briques: [{ type: 'texte', valeur: 'R' }] }], sinon: [{ type: 'texte', valeur: 'N' }] },
      { type: 'date', champ: 'annee', chiffres: 2, encodage: 'chiffres' }, { type: 'sep', valeur: '-' }, { type: 'compteur', chiffres: 2, alphabet: 'num', raz: 'annee', depart: 1, pas: 1 }] },
  { id: 'heritage', label: 'Code précédent + suite', exemple: 'P26-01-A', desc: 'Le code de l’étape précédente, un tiret et une lettre par lot.', parent: true,
    briques: [{ type: 'herite', mode: 'tout' }, { type: 'sep', valeur: '-' }, { type: 'compteur', chiffres: 1, alphabet: 'alpha', raz: 'jamais', depart: 1, pas: 1 }] },
];
// 0.61.0-alpha.3 : modèles simples, puis ceux du stade tirés des chaînes types anonymisées (codifModelesChaines, 16uc)
const codifModelesPour = (stade) => { const st = codifStadeDef(stade) || {};
  return [...CODIF_MODELES.filter((m) => (!m.stades || m.stades.includes(stade) || st.perso) && (!m.parent || !!st.parent)), ...codifModelesChaines().filter((m) => m.stades.includes(stade))]; };
const codifModeleDe = (id) => CODIF_MODELES.find((x) => x.id === id) || codifModelesChaines().find((x) => x.id === id) || null;
// briques du modèle ; les tables nécessaires sont reprises (même nom) ou créées (lignes d'exemple ; table liée à une liste : lignes résolues sur la base) → { briques, tablesCreees, modele (chaîne type) }
function codifModeleCharger(db, modeleId, opts) {
  const m = codifModeleDe(modeleId) || (typeof codifModeleExplDe === 'function' ? codifModeleExplDe(db, modeleId) : null); if (!m) return fail('Modèle inconnu.'); const ren = {}; const creees = []; // 0.63.0-alpha.1 : modèles de l'exploitation (« expl:… »)
  for (const t of m.tables || []) {
    const ex = codifTables(db).find((y) => norm(y.nom).trim() === norm(t.nom).trim());
    if (ex) { ren[t.cle] = ex.id; continue; }
    const tt = t.par ? codifTableModeleResoudre(db, t) : { nom: t.nom, source: t.source || 'libre', lignes: (t.lignes || []).map((l) => ({ ...l })) };
    const r = codifTableSet(db, tt, opts || {}); if (!r.ok) return r; ren[t.cle] = r.id; creees.push(t.nom);
  }
  return okr({ briques: codifPropBriques(m.briques, ren), tablesCreees: creees, ...(m.chaine ? { modele: m.chaine } : {}), ...(m.expl ? { modeleExpl: m.expl, ...(m.unicite ? { unicite: m.unicite } : {}) } : {}) });
}

/* ---------- assistant : questions simples → règle ---------- */
const CODIF_ASSISTANT = [
  { id: 'herite', texte: 'Reprendre le code de l’étape précédente au début ?', type: 'oui_non', si: (st) => !!(st && st.parent) },
  { id: 'prefixe', texte: 'Par quoi le code commence-t-il ?', aide: 'Une ou quelques lettres fixes (ex. L, T, MB). Laisser vide pour ne rien mettre.', type: 'texte' },
  { id: 'date', texte: 'Quelle date mettre ?', type: 'choix', options: [['aucune', 'Aucune'], ['a2', 'Année sur 2 chiffres (26)'], ['a4', 'Année sur 4 chiffres (2026)'], ['a2m', 'Année et mois (2611)'], ['quantieme', 'Année et quantième (26331)'], ['champenois', 'Année et mois en code champenois (HSCC)']] },
  { id: 'donnees', texte: 'Quelles données du lot ajouter ?', aide: 'Écrites avec leur code court quand la liste en a un (Paramètres › Listes).', type: 'multi' },
  { id: 'sep', texte: 'Quel séparateur entre les parties ?', type: 'choix', options: [['', 'Aucun'], ['-', 'Tiret (-)'], ['/', 'Barre (/)'], ['.', 'Point (.)'], [' ', 'Espace']] },
  { id: 'compteur', texte: 'Ajouter un compteur à la fin ?', type: 'choix', options: [['0', 'Non'], ['1', 'Oui, 1 chiffre (1, 2…)'], ['2', 'Oui, 2 chiffres (01, 02…)'], ['3', 'Oui, 3 chiffres (001…)'], ['4', 'Oui, 4 chiffres (0001…)'], ['A', 'Oui, une lettre (A, B…)']] },
  { id: 'raz', texte: 'Quand le compteur repart-il à 1 ?', type: 'choix', options: CODIF_RAZ.map((x) => [x.id, x.label]), si: (st, r) => !!(r && r.compteur && r.compteur !== '0') },
];
const CODIF_ASSISTANT_DEFAUT = { herite: false, prefixe: 'L', date: 'a2', donnees: [], sep: '-', compteur: '3', raz: 'annee' };
const codifAssistantQuestions = (stade, r) => { const st = codifStadeDef(stade); return CODIF_ASSISTANT.filter((q) => !q.si || q.si(st, r || {})); };
// variables proposées par l'assistant : millésime (brique), puis les données de liste et le n° interne du partenaire, n° de marc
const codifAssistantDonnees = (stade) => [['millesime', 'Millésime'], ...['cepage', 'cru', 'echelle', 'fraction', 'couleur', 'revendication', 'apporteurNum', 'contenant'].map((id) => [id, codifVarLabel(id)]), ...(stade === 'marc' ? [['marc', codifVarLabel('marc')]] : [])];
function codifAssistant(stade, rep) {
  const r = { ...CODIF_ASSISTANT_DEFAUT, ...(rep || {}) }; const st = codifStadeDef(stade) || {}; const sep = String(r.sep == null ? '' : r.sep);
  const groupes = [];
  if (r.herite && st.parent) groupes.push([{ type: 'herite', mode: 'tout' }]);
  const tete = []; const pre = String(r.prefixe || '').trim(); if (pre) tete.push({ type: 'texte', valeur: pre.slice(0, 20) });
  const d2 = (champ, extra) => ({ type: 'date', champ, chiffres: 2, encodage: 'chiffres', ...(extra || {}) });
  if (r.date === 'a2') tete.push(d2('annee')); else if (r.date === 'a4') tete.push(d2('annee', { chiffres: 4 }));
  else if (r.date === 'a2m') tete.push(d2('annee'), d2('mois')); else if (r.date === 'quantieme') tete.push(d2('annee'), { type: 'date', champ: 'quantieme', chiffres: 3, encodage: 'chiffres' });
  else if (r.date === 'champenois') tete.push(d2('annee', { encodage: 'champenois' }), d2('mois', { encodage: 'champenois' }));
  if (tete.length) groupes.push(tete);
  const D = (Array.isArray(r.donnees) ? r.donnees : []).filter((id) => id === 'millesime' || CODIF_VARS.some((v) => v.id === id));
  // une donnée par partie ; une donnée qui peut manquer (partenaire, cru…) n'écrit son séparateur que si elle est renseignée
  D.forEach((id) => groupes.push(id === 'millesime' ? [{ type: 'millesime', chiffres: 2, mode: 'majoritaire', sep: '', nv: 'NV', encodage: 'chiffres' }] : [{ type: 'variable', variable: id, rendu: (CODIF_VARS.find((v) => v.id === id) || {}).liste ? 'court' : 'valeur', ...(id === 'apporteurNum' ? { nom: 'partenaire' } : {}) }]));
  const c = String(r.compteur || '0');
  if (c !== '0') groupes.push([{ type: 'compteur', chiffres: c === 'A' ? 1 : Math.max(1, Math.min(6, +c || 2)), alphabet: c === 'A' ? 'alpha' : 'num', raz: CODIF_RAZ.some((x) => x.id === r.raz) ? r.raz : 'annee', depart: 1, pas: 1, ...(D.includes('apporteurNum') ? { razParties: ['partenaire'] } : {}) }]);
  const out = []; groupes.forEach((g, k) => { const v = g[0].type === 'variable' ? g[0].variable : ''; if (k && sep) out.push({ type: 'sep', valeur: sep, ...(v ? { si: { variable: v, test: 'rempli' } } : {}) }); out.push(...g); });
  return out.length ? okr({ briques: out }) : fail('Choisissez au moins un élément (texte, date, donnée ou compteur).');
}

/* ---------- vue d'ensemble ---------- */
// chaque regroupement et ses stades : règle en vigueur à la date (résumé), code d'Œnotrack sinon, stade dont le code peut être repris
function codifVueEnsemble(db, date, T) {
  const d = isoOK(date) ? date : todayISO();
  return CODIF_GROUPES.map((g) => ({ ...g, stades: CODIF_STADES.filter((s) => s.groupe === g.id).map((s) => { const v = codifVersion(db, s.id, d); const pv = codifVersions(db, s.id).filter((x) => x.des && x.des > d && !x.defaut);
    return { id: s.id, label: s.label, parent: s.parent || '', actif: !!v, depuis: v ? v.des || '' : '', resume: v ? codifRegleResume(db, v.briques, T) : '', defaut: s.defaut || '', aVenir: pv.length ? pv[0].des : '', lots: codifEnregistrements(db, s.id).filter((r) => r.codif && r.codif.stade === s.id).length }; }) }));
}
