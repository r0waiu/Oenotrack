/* ============ CONFIGURATION GUIDÉE — PARCOURS DE QUESTIONS-RÉPONSES AVEC L'IA (0.62.0-alpha.1, choix validés) ============
   Plus poussé que la configuration avancée : l'IA pose des lots de 3 à 5 questions adaptées aux réponses précédentes (au plus
   IA_PARCOURS_TOURS_MAX tours, « J'ai fini » à tout moment), puis propose, à cocher :
     - les réponses aux questions de la configuration guidée (contrôlées par persoValider, reprises par le questionnaire avancé) ;
     - les opérations du catalogue à afficher ou masquer d'après les pratiques décrites (exceptions notées dans le Vignoble) ;
     - les sous-fractions de pressurage à ajouter (1re / 2e taille, cœur de cuvée…, avec leur rôle) ;
     - une chaîne type de codification (CODIF_CHAINES), appliquée seulement aux stades encore sans règle.
   Données (choix validé « réponses + réglages actuels », usage `configurationParcours`, niveau 2, désactivé par défaut, aperçu avant envoi) :
   les réponses du parcours, les questions de la configuration et les réglages actuels — vignobles, appellations, types de vins,
   revendications, fractions, opérations du catalogue, onglets affichés, stades codifiés. Jamais les partenaires, les personnes, les
   comptes ni les identifiants douaniers. Rien n'est appliqué sans « Appliquer » (iaParcoursAppliquer : tout ou rien). */

const IA_PARCOURS_TOURS_MAX = 6; const IA_PARCOURS_QUESTIONS_MAX = 5; const IA_PARCOURS_OPTIONS_MAX = 8;
const IA_PARCOURS_TYPES = ['choix', 'multi', 'oui_non', 'nombre', 'texte'];
const IA_PARCOURS_THEMES = ['Exploitation et vignoble', 'Vendanges et pressurage', 'Vinification et élevage', 'Prise de mousse et tirage', 'Mise en bouteille et expédition', 'Traçabilité et codification', 'Équipe et organisation'];

const IA_PARCOURS_SCHEMA = { type: 'object', required: ['fini'], properties: {
  theme: { type: 'string', maxLength: 80, nullable: true }, progression: { type: ['number', 'string'], nullable: true }, fini: { type: ['boolean', 'string'] },
  questions: { type: 'array', nullable: true, maxItems: 8, items: { type: 'object', properties: {
    id: { type: 'string', maxLength: 40, nullable: true }, texte: { type: 'string', maxLength: 300, nullable: true }, aide: { type: 'string', maxLength: 300, nullable: true }, type: { type: 'string', maxLength: 20, nullable: true },
    options: { type: 'array', nullable: true, maxItems: 12, items: { type: ['object', 'string'], properties: { id: { type: 'string', maxLength: 40, nullable: true }, label: { type: 'string', maxLength: 120, nullable: true } } } } } } },
  propositions: { type: 'object', nullable: true, properties: {
    reponses: { type: 'array', nullable: true, maxItems: 40, items: { type: 'object', properties: { id: { type: 'string', maxLength: 40, nullable: true }, valeur: { type: ['string', 'number', 'boolean', 'array'], nullable: true, maxLength: 600, items: { type: 'string', maxLength: 80 } } } } },
    operations: { type: 'array', nullable: true, maxItems: 40, items: { type: 'object', properties: { id: { type: 'string', maxLength: 60, nullable: true }, afficher: { type: ['boolean', 'string'], nullable: true }, raison: { type: 'string', maxLength: 240, nullable: true } } } },
    fractions: { type: 'array', nullable: true, maxItems: 10, items: { type: 'object', properties: { label: { type: 'string', maxLength: 40, nullable: true }, role: { type: 'string', maxLength: 20, nullable: true }, raison: { type: 'string', maxLength: 240, nullable: true } } } },
    codification: { type: 'object', nullable: true, properties: { chaine: { type: 'string', maxLength: 20, nullable: true }, raison: { type: 'string', maxLength: 300, nullable: true } } },
    remarques: { type: 'array', nullable: true, maxItems: 8, items: { type: 'string', maxLength: 300 } } } } } };

// réglages actuels envoyés (jamais les partenaires, les personnes, les comptes, les identifiants)
function iaParcoursReglages(db) {
  const s = (db && db.settings) || {}; const pv = s.profilViticole || {}; const L = (db && db.lists) || {};
  const regions = typeof profilRegions === 'function' ? profilRegions(db) : [pv.region || s.region].filter(Boolean);
  const apps = (L.appellations || []).filter((a) => a && !a.masque).map((a) => a.label).slice(0, 40);
  const quals = (L.qualifs || []).filter((q) => q && !q.masque).map((q) => q.label || q.nom || q.id);
  const fr = (L.fractions || []).map((f) => `${f.label}${f.role ? ` (${f.role})` : ''}`);
  const ops = (L.operations || []).filter((o) => o && o.id && !o.interne).map((o) => `${o.id} | ${o.label}${o.masque ? ' | masquée' : ''}`);
  const off = Array.isArray(s.modulesOff) ? s.modulesOff : [];
  const codifs = (db.codifRegles || []).filter((r) => r && (r.versions || []).some((v) => v && !v.defaut && (v.briques || []).length)).map((r) => r.id);
  return [`Vignobles : ${regions.join(', ') || 'non définis'}`, `Appellations : ${apps.join(', ') || 'aucune'}`, `Types de vins : ${(pv.types || []).join(', ') || 'non définis'}`,
    `Revendications : ${quals.join(', ') || 'aucune'}`, `Fractions de pressurage (libellé (rôle)) : ${fr.join(', ')}`, `Onglets masqués : ${off.join(', ') || 'aucun'}`,
    `Stades déjà codifiés : ${codifs.join(', ') || 'aucun (code d’Œnotrack partout)'}`, `Opérations du catalogue (identifiant | nom | état) :\n${ops.join('\n')}`].join('\n');
}
// texte des tours déjà joués
const iaParcoursHistorique = (tours) => (tours || []).map((t, i) => `Tour ${i + 1}${t.theme ? ` — ${t.theme}` : ''} :\n${(t.questions || []).map((q) => `- ${q.texte} → ${iaParcoursReponseTexte(q) || '(sans réponse)'}`).join('\n')}`).join('\n\n');
function iaParcoursReponseTexte(q) {
  const r = q && q.reponse; if (r == null || r === '' || (Array.isArray(r) && !r.length)) return '';
  const lib = (id) => ((q.options || []).find((o) => o.id === id) || {}).label || String(id);
  if (q.type === 'multi') return [...(Array.isArray(r) ? r : [r]).map(lib), ...(q.autre ? [q.autre] : [])].join(' ; ');
  if (q.type === 'choix') return [lib(r), q.autre].filter(Boolean).join(' ; '); if (q.type === 'oui_non') return r === true ? 'oui' : r === false ? 'non' : String(r);
  return String(r);
}
// demande d'un tour : questions suivantes, ou propositions (conclure, ou dernier tour)
function iaParcoursPrompt(db, tours, o) {
  o = o || {}; const n = (tours || []).length; const conclure = !!o.conclure || n >= IA_PARCOURS_TOURS_MAX;
  const system = 'Tu es un œnologue-conseil qui aide une cave à configurer l’application de traçabilité Œnotrack par un jeu de questions-réponses. Vocabulaire viticole et œnologique exact (champenois en Champagne : moût, cuvée, taille, rebêches, tirage, liqueur de tirage et d’expédition, dégorgement…). Pose des questions concrètes sur les pratiques de la cave, qui vont au-delà d’un questionnaire standard : pratiques de vinification et d’élevage, pressurage, organisation des lots, traçabilité. Une question à la fois par sujet, réponses courtes à cliquer. N’invente aucune donnée réglementaire. Ne demande jamais de nom de personne, de partenaire, d’identifiant douanier ni de mot de passe.';
  const Q = iaPersoQuestions();
  const texte = [
    `Réglages actuels de l’application :\n${iaParcoursReglages(db)}`,
    n ? `Réponses déjà données :\n${iaParcoursHistorique(tours)}` : 'Aucune réponse encore : commence par l’exploitation et ses vins.',
    conclure
      ? `Le parcours est terminé : réponds avec "fini": true, sans questions, et des "propositions" :
- reponses : réponses aux questions de la configuration guidée (identifiant | type | question | choix possibles) que les réponses permettent de déduire clairement :\n${Q.map((q) => `${q.id} | ${q.type} | ${q.texte}${q.choix ? ` | ${q.choix.map((c) => `${c.id} = ${c.label}`).join(' ; ')}` : ''}`).join('\n')}
- operations : opérations du catalogue à afficher ("afficher": true) ou à masquer (false) d’après les pratiques décrites, avec leur identifiant exact et une raison courte ; seulement celles dont l’état doit changer ;
- fractions : sous-fractions de pressurage à ajouter si la cave les sépare (libellé, rôle : cuvee | taille | rebeche | autre), absentes de la liste actuelle ;
- codification : chaîne type de codification des lots la plus proche de l’organisation décrite — "negoce" (maison de négoce : réception des moûts, dépôts, références d’habillage) ou "maison" (récoltant-manipulant ou maison qui presse : marcs numérotés, cépages et millésimes, marques et cuvées) — ou "" si rien ne s’impose ;
- remarques : points à vérifier par la cave.`
      : `Pose le tour ${n + 1} sur ${IA_PARCOURS_TOURS_MAX} : 3 à ${IA_PARCOURS_QUESTIONS_MAX} questions sur un même thème (thèmes possibles : ${IA_PARCOURS_THEMES.join(', ')}), sans reposer ce qui est déjà répondu ou déjà réglé. Types : choix (une réponse), multi (plusieurs), oui_non, nombre, texte (réponse libre courte). Pour choix et multi, 2 à ${IA_PARCOURS_OPTIONS_MAX} options { id, label }. "progression" = pourcentage estimé du parcours. Mets "fini": true si tu as assez d’éléments.`,
    'Réponds par : {"theme": "…", "progression": 40, "fini": false, "questions": [{"id": "q1", "texte": "…", "aide": "…", "type": "choix", "options": [{"id": "a", "label": "…"}]}], "propositions": {"reponses": [{"id": "…", "valeur": …}], "operations": [{"id": "…", "afficher": true, "raison": "…"}], "fractions": [{"label": "…", "role": "taille", "raison": "…"}], "codification": {"chaine": "maison", "raison": "…"}, "remarques": ["…"]}}',
  ].join('\n\n');
  return { system, texte, schema: IA_PARCOURS_SCHEMA, nom: 'parcours_configuration', max: conclure ? 3000 : 1800, conclure };
}
const iaParcoursBool = (v) => (v === true || (typeof v === 'string' && /^(oui|yes|vrai|true)$/i.test(v.trim())) ? true : v === false || (typeof v === 'string' && /^(non|no|faux|false)$/i.test(v.trim())) ? false : null);
// questions reçues → questions affichables (types connus, options dédoublonnées ; « oui / non » sans options)
function iaParcoursQuestions(L) {
  const out = []; const ids = new Set();
  (Array.isArray(L) ? L : []).forEach((q, i) => {
    if (!q || out.length >= IA_PARCOURS_QUESTIONS_MAX) return; const texte = String(q.texte || '').trim(); if (!texte) return;
    let type = IA_PARCOURS_TYPES.includes(q.type) ? q.type : 'texte'; let id = String(q.id || '').trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) || `q${i + 1}`; while (ids.has(id)) id = `${id}_`; ids.add(id);
    const vus = new Set(); const options = (Array.isArray(q.options) ? q.options : []).map((o, k) => (typeof o === 'string' ? { id: `o${k + 1}`, label: o } : { id: String((o && o.id) || `o${k + 1}`).slice(0, 40), label: String((o && o.label) || (o && o.id) || '').trim() }))
      .filter((o) => o.label && !vus.has(norm(o.label)) && vus.add(norm(o.label))).slice(0, IA_PARCOURS_OPTIONS_MAX);
    if ((type === 'choix' || type === 'multi') && options.length < 2) type = 'texte';
    out.push({ id, texte: texte.slice(0, 300), ...(q.aide ? { aide: String(q.aide).slice(0, 300) } : {}), type, ...(type === 'choix' || type === 'multi' ? { options } : {}) });
  });
  return out;
}
// propositions finales contrôlées : seulement ce qui change quelque chose, sur des éléments connus
function iaParcoursPropositions(db, P) {
  P = P || {}; const L = (db && db.lists) || {}; const ops = L.operations || [];
  const rep = iaPersoReponses({ reponses: P.reponses || [] });
  const vusO = new Set(); const operations = (Array.isArray(P.operations) ? P.operations : []).map((x) => {
    const o = x && ops.find((y) => y && y.id === String(x.id || '').trim()); const af = iaParcoursBool(x && x.afficher);
    if (!o || o.interne || af === null || vusO.has(o.id) || af === !o.masque) return null; vusO.add(o.id);
    return { id: o.id, label: o.label, afficher: af, raison: String((x && x.raison) || '').slice(0, 240) };
  }).filter(Boolean);
  const vusF = new Set((L.fractions || []).map((f) => norm(f.label).trim())); const fractions = (Array.isArray(P.fractions) ? P.fractions : []).map((x) => {
    const label = String((x && x.label) || '').trim().slice(0, 40); if (!label || vusF.has(norm(label).trim())) return null; vusF.add(norm(label).trim());
    const role = fracRoleOk(x && x.role) ? x.role : fracRoleDevine(label); return { label, role, raison: String((x && x.raison) || '').slice(0, 240) };
  }).filter(Boolean).slice(0, 6);
  let codification = null; const ch = P.codification && CODIF_CHAINES.find((c) => c.id === String(P.codification.chaine || '').trim());
  if (ch) { const libres = ch.regles.map((r) => r.stade).filter((st) => !iaParcoursStadeRegle(db, st));
    if (libres.length) codification = { chaine: ch.id, label: (CODIF_CHAINES_COURT && CODIF_CHAINES_COURT[ch.id]) || ch.id, raison: String(P.codification.raison || '').slice(0, 300), stades: libres }; }
  const remarques = (Array.isArray(P.remarques) ? P.remarques : []).map((s) => String(s || '').trim()).filter(Boolean).slice(0, 8);
  return { reponses: rep.reponses, refusees: rep.refusees, operations, fractions, codification, remarques };
}
const iaParcoursStadeRegle = (db, st) => !!(codifRegleDe(db, st) && (codifRegleDe(db, st).versions || []).some((v) => v && !v.defaut && (v.briques || []).length));
// réponse de l'IA → { theme, progression, fini, questions, propositions }
function iaParcoursLire(db, valeur, o) {
  const v = valeur || {}; const questions = iaParcoursQuestions(v.questions); const p = Math.round(num(v.progression));
  const fini = iaParcoursBool(v.fini) === true || !!(o && o.conclure) || !questions.length;
  return { theme: String(v.theme || '').trim().slice(0, 80), progression: Math.max(0, Math.min(100, p || 0)), fini, questions: fini ? [] : questions, propositions: fini ? iaParcoursPropositions(db, v.propositions) : null };
}
// réponse à une question du parcours : valeur contrôlée selon le type (choix connu, nombre, texte borné)
function iaParcoursRepondre(q, v, autre) {
  const ids = (q.options || []).map((x) => x.id); let r = v;
  if (q.type === 'choix') r = ids.includes(v) ? v : ''; else if (q.type === 'multi') r = uniq((Array.isArray(v) ? v : []).filter((x) => ids.includes(x)));
  else if (q.type === 'oui_non') r = v === true || v === false ? v : ''; else if (q.type === 'nombre') r = hasNum(v) ? num(v) : ''; else r = String(v == null ? '' : v).slice(0, 300);
  return { ...q, reponse: r, ...(autre && String(autre).trim() && (q.type === 'choix' || q.type === 'multi') ? { autre: String(autre).trim().slice(0, 200) } : {}) };
}
// application des propositions cochées (hors réponses du questionnaire) : tout ou rien → okr({ n, details })
// choix = { operations [{ id, afficher }], fractions [{ label, role }], codification: { chaine, des } | null }
function iaParcoursAppliquer(db, choix, o) {
  o = o || {}; const c = choix || {}; const w = clone({ lists: db.lists, codifRegles: db.codifRegles || [], codifTables: db.codifTables || [], settings: db.settings, meta: db.meta }); const x = { ...db, ...w }; const details = [];
  for (const p of (c.operations || [])) {
    const op = (x.lists.operations || []).find((y) => y && y.id === p.id); if (!op) return fail(`Opération inconnue (${p.id}).`);
    const r = opCatSave(x, { ...op, masque: !p.afficher }); if (!r.ok) return fail(`${op.label} : ${r.msg}`); details.push(`${p.afficher ? 'Affichée' : 'Masquée'} : ${op.label}`);
  }
  for (const f of (c.fractions || [])) { const r = fractionCont(x, 'add', null, { label: f.label, role: f.role, pressurage: true }); if (!r.ok) return fail(`${f.label} : ${r.msg}`); details.push(`Fraction ajoutée : ${f.label}`); }
  if (c.codification && c.codification.chaine) {
    const P = codifChaineProposition(x, c.codification.chaine); if (!P.ok) return P;
    const props = P.propositions.filter((p) => !iaParcoursStadeRegle(x, p.stade));
    if (props.length) { const r = codifPropositionsAppliquer(x, { ...P, propositions: props, des: c.codification.des || todayISO(), par: o.par || '', modele: P.chaine, note: 'Chaîne type proposée par le parcours de configuration' }); if (!r.ok) return r; details.push(`Codification : ${props.length} règle(s) — ${(CODIF_CHAINES_COURT && CODIF_CHAINES_COURT[P.chaine]) || P.chaine}`); }
  }
  db.lists = x.lists; db.codifRegles = x.codifRegles; db.codifTables = x.codifTables; db.settings = x.settings; db.meta = x.meta;
  return okr({ n: details.length, details });
}
