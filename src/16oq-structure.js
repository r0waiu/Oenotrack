/* ============ TYPE DE STRUCTURE ET NIVEAU D'AFFICHAGE (0.200.0-alpha.1) ============
   Choix validés par l'exploitation : « type + niveau » (l'activité ajoute ce qui lui est propre, « Essentiel » ou « Complet » règle le nombre
   d'écrans), « caché, à réactiver dans Paramètres », « équipe + choix de chacun ».
   - settings.structure = { types: [vigneron | negoce | cooperative | prestataire], niveau: essentiel | complet, forces: { clé: affiche | masque },
     par, le } — ABSENT : tout est affiché comme avant (une base ouverte ne change pas toute seule) ;
   - structureChoix = [{ id (tiré du compte), personne, niveau, le }] : niveau choisi par une personne, sur tous ses appareils (identifiants
     activés seulement) ; chacun ne change que le sien, rien au journal des accès ;
   - structureVisible(db, uid, clé) : seule question posée par l'interface. Clés : module:<id>, sub:<module>:<page>, params:<rubrique>,
     registre:<id>, op:<id>, option:<id>. Une clé inconnue est affichée.
   Cacher ne désactive rien : aucune donnée ni aucun calcul ne change, un lien direct ouvre toujours la page. Un élément qui contient déjà des
   données reste affiché tant qu'on ne l'a pas masqué exprès. */
const STRUCTURE_TYPES = [
  { id: 'vigneron', label: 'Vigneron', aide: 'Vos raisins et vos vins.', statut: 'recoltant' },
  { id: 'negoce', label: 'Négoce', aide: 'Raisins, moûts ou vins achetés.', statut: 'negociant' },
  { id: 'cooperative', label: 'Coopérative', aide: 'Apports de vos adhérents.', statut: 'cooperative' },
  { id: 'prestataire', label: 'Prestataire', aide: 'Travail pour d’autres : pressurage, tirage, élevage, stockage.', statut: '' },
];
const STRUCTURE_NIVEAUX = [
  { id: 'essentiel', label: 'Essentiel', aide: 'Les écrans de tous les jours. Le reste est caché, et revient dès qu’il contient des données.' },
  { id: 'complet', label: 'Complet', aide: 'Tous les écrans, sauf ceux propres à une autre activité que la vôtre.' },
];
const STRUCTURE_FORCES = ['affiche', 'masque'];
const STRUCTURE_DB = 'structureChoix';
const STRUCTURE_GROUPES = [['modules', 'Modules'], ['pages', 'Pages des modules'], ['params', 'Rubriques des Paramètres'], ['operations', 'Opérations proposées'], ['registres', 'Registres'], ['options', 'Options d’activité']];

/* ---------- ce que contient déjà la base (jamais gardé) ---------- */
const _structOps = new WeakMap(); // par liste d'opérations : relu si leur nombre change
function structureOps(db) {
  const L = Array.isArray(db && db.ops) ? db.ops : []; const m = _structOps.get(L); if (m && m.n === L.length) return m;
  const x = { n: L.length, ids: new Set(), preps: new Set(), apporteurs: false };
  L.forEach((o) => { if (!o) return; x.ids.add(o.sousType || o.type); if (o.ptype) x.preps.add(o.ptype); if (o.type === 'apport' && o.apporteurId) x.apporteurs = true; });
  _structOps.set(L, x); return x;
}
const structureN = (db, ...cles) => cles.some((k) => Array.isArray(db && db[k]) && db[k].some((x) => x && typeof x === 'object'));
const structureFdDocs = (db, d) => (Array.isArray(db.fournisseursDocs) ? db.fournisseursDocs : []).some((x) => x && x.domaine === d);
// matériel dont la fiche a été remplie (les types d'une base neuve n'ont qu'un nom)
const structureMateriel = (db) => (((db && db.lists) || {}).equipements || []).some((e) => e && Object.keys(e).some((k) => !['id', 'label'].includes(k) && e[k] !== '' && e[k] != null && e[k] !== false && !(Array.isArray(e[k]) && !e[k].length)));
// base où aucun matériel n'est confirmé (ni contenant, ni opération, ni nettoyage, ni fiche de matériel remplie) : les lignes modèles des plans
// de nettoyage et de maintenance n'y rappellent rien
const structureBaseNue = (db) => !structureN(db, 'contenants', 'ops', 'hygiene', 'maintenance') && !structureMateriel(db);

/* ---------- éléments ----------
   [clé, libellé, essentiel (true = tous les types, liste de types, false = seulement en Complet), { types : propre à ces activités, donnees(db) }] */
const _GROS = ['negoce', 'cooperative'];
const _PRO = ['negoce', 'cooperative', 'prestataire'];
const STRUCTURE_ELEMENTS_DEF = [
  // modules
  ['module:pressoir', 'Pressoir', true], ['module:analyses', 'Analyses', true], ['module:intrants', 'Intrants & Stocks', true], ['module:hygiene', 'Hygiène', true],
  ['module:tirage', 'Tirages', true], ['module:cave', 'Cave', true], ['module:degorgement', 'Dégorgement', true], ['module:mise', 'Mise en flacons', true],
  ['module:previsions', 'À réaliser & fiches', _PRO, { donnees: (db) => (db.previsions || []).some((p) => p && p.statut === 'prevue') || structureN(db, 'fiches') }],
  ['module:plan', 'Plan de vinification', false, { donnees: (db) => structureN(db, 'plansVinif') }],
  ['module:degustation', 'Dégustation', false, { donnees: (db) => structureN(db, 'degustations', 'assemblagesFictifs', 'fichesDegustation') }],
  ['module:equipements', 'Équipements', _PRO, { donnees: (db) => structureN(db, 'maintenance', 'produitsMaintenance', 'compteursReleves') || structureMateriel(db) || (db.planMaintenance || []).some((x) => x && !x.modele) }],
  // pages
  ['sub:cuverie:liste', 'Contenants (liste)', _PRO], ['sub:cuverie:fermentations', 'Fermentations', true], ['sub:cuverie:jaugeage', 'Barèmes de jaugeage', _GROS, { donnees: (db) => structureN(db, 'baremes') }],
  ['sub:pressoir:releves', 'Relevés par apporteur', true, { types: _PRO, donnees: (db) => structureOps(db).apporteurs }], ['sub:pressoir:bilan', 'Bilan', true], ['sub:pressoir:journal', 'Journal', ['cooperative']], ['sub:pressoir:reglages', 'Réglages', false],
  ['sub:ops:pieds', 'Pieds de cuve', false, { donnees: (db) => ['pied_fa', 'pied_mlf'].some((x) => structureOps(db).preps.has(x)) }],
  ['sub:ops:liqueurs', 'Liqueurs de chaptalisation', false, { donnees: (db) => structureOps(db).preps.has('liqueur_chaptal') }],
  ['sub:ops:declass', 'Déclassements', _GROS, { donnees: (db) => structureN(db, 'alertes') }],
  ['sub:ops:reserves', 'Réserves', _GROS, { donnees: (db) => structureN(db, 'soleras') || structureOps(db).ids.has('mise_reserve') || reserveUtilisee(db) }],
  ['sub:ops:facon', 'Travail à façon', true, { types: ['negoce', 'prestataire'], donnees: (db) => tfActif(db) }],
  ['sub:ops:catalogue', 'Catalogue des opérations', false],
  ['sub:previsions:modeles', 'Modèles de fiches', _GROS, { donnees: (db) => structureN(db, 'modelesFiches') }],
  ['sub:analyses:echantillons', 'Échantillons', _GROS, { donnees: (db) => structureN(db, 'echantillons') }], ['sub:analyses:modeles', 'Réglages', false],
  ['sub:degustation:calculateur', 'Calculateur d’essais', false], ['sub:degustation:reglages', 'Réglages', false],
  ['sub:tirage:fournitures', 'Fournitures', _PRO, { donnees: (db) => (db.produits || []).some((p) => p && p.fourniture && p.fourniture.type) }], ['sub:tirage:reglages', 'Réglages', false],
  ['sub:cave:emplacements', 'Emplacements', _PRO, { donnees: (db) => structureN(db, 'emplacements') }],
  ['sub:cave:remise', 'Remise en cercle', false, { donnees: (db) => structureN(db, 'declarationsRemise') || structureOps(db).ids.has('remise_cercle') }],
  ['sub:cave:caisses', 'Caisses & pupitres', _GROS, { donnees: (db) => structureN(db, 'caissesRefs', 'caissesMouvements') || caissesActif(db) || (db.emplacements || []).some((e) => e && (e.genre === 'pupitre' || e.genre === 'gyropalette')) }],
  ['sub:degorgement:transvasage', 'Transvasage', ['negoce', 'prestataire'], { donnees: (db) => structureN(db, 'declarationsTransvasage') || structureOps(db).ids.has('transvasage') }],
  ['sub:mise:fournitures', 'Fournitures', _PRO, { donnees: (db) => (db.produits || []).some((p) => p && p.fourniture && p.fourniture.type) }], ['sub:mise:reglages', 'Réglages', false],
  ['sub:intrants:catalogues', 'Catalogues', _GROS, { donnees: (db) => structureN(db, 'catalogues') }], ['sub:intrants:labels', 'Labels & cahiers des charges', _GROS, { donnees: (db) => structureN(db, 'plafonds') }],
  ['sub:intrants:fourn', 'Fournisseurs', _PRO, { donnees: (db) => structureN(db, 'fournisseurs') || structureFdDocs(db, 'intrants') }],
  ['sub:hygiene:maintenance', 'Maintenance', _PRO], ['sub:hygiene:fournisseurs', 'Fournisseurs', _PRO, { donnees: (db) => structureN(db, 'fournisseursHygiene') || structureFdDocs(db, 'hygiene') }], ['sub:hygiene:listes', 'Réglages', false],
  ['sub:equipements:fournisseurs', 'Fournisseurs', _PRO, { donnees: (db) => structureN(db, 'fournisseursMaintenance') || structureFdDocs(db, 'maintenance') }], ['sub:equipements:listes', 'Réglages', false],
  ['sub:registres:declarations', 'Déclarations', _PRO, { donnees: (db) => DOCS_EXPERIMENTAUX.some((d) => !/^(ecritures|travailFacon)/.test(d.id) && docExpActif(db, d.id)) }],
  // rubriques des Paramètres (Société, Lieux, Partenaires, Vignoble, Campagnes, listes, comptes, sécurité, sauvegarde, IA et affichage : toujours là)
  ['params:codification', 'Codification des lots', _GROS, { donnees: (db) => structureN(db, 'codifRegles', 'codifTables', 'codifModelesExpl') }],
  ['params:contenants', 'Contenants & couleurs', false], ['params:calculs', 'Calculs œnologiques', false], ['params:modules', 'Modules', false],
  ['params:experimental', 'Documents expérimentaux', _PRO, { donnees: (db) => DOCS_EXPERIMENTAUX.some((d) => docExpActif(db, d.id)) }],
  ['params:carte', 'Carte & cadastre', false, { donnees: (db) => Object.keys(((((db || {}).settings || {}).carto) || {}).communes || {}).length > 0 }],
  // options propres à une activité (cartes de Paramètres › Partenaires)
  ['option:contrats', 'Contrats d’achat', true, { types: _GROS, donnees: (db) => caActif(db) || structureN(db, 'contratsAchat') }],
  ['option:clients', 'Vins de vos clients', true, { types: _PRO, donnees: (db) => pcActif(db) || structureN(db, 'comptesMouvements') }],
];
// opérations gardées pour le niveau Complet (toujours trouvées par la recherche du choix d'opérations ; celles qui ont servi restent proposées)
const STRUCTURE_OPS = { desacidification: false, flottation: _GROS, filtration_bourbes: _GROS, rechauffage: _GROS, inertage: _GROS, stab_electrodialyse: _GROS, centrifugation: _GROS, mise_reserve: _GROS, repli_revendication: _GROS, echantillon: _GROS, degustation: _GROS,
  mise_lattes: false, poignettage: false, mise_pointes: _GROS, deplacement_bouteilles: _GROS, controle_mousse: _GROS, mise_pupitre: false, mise_caisse: _GROS, mise_gyropalette: _GROS, remise_cercle: false, transvasage: ['negoce', 'prestataire'] };
// registres montrés même vides au niveau Essentiel ; les autres reviennent dès qu'ils ont une ligne
const STRUCTURE_REGISTRES = { operations: true, entrees_sorties: true, intrants: true, analyses: true, hygiene: true, stocks: true, pesees: true, carnet: true, bilan: true, enrichissement: true, apports: _GROS, sorties: _PRO, arrivages: _GROS, comptes: _PRO, contenants: _GROS };
const STRUCTURE_REG_NOMS = { habillages: 'Habillages et mises en carton', parcelles: 'Parcellaire', sorties: 'Sorties de cave', mises: 'Mises en flacons', consommables: 'Consommables des flacons', degustations: 'Dégustations', arrivages: 'Arrivages d’intrants', analyses: 'Analyses', hygiene: 'Journal d’hygiène', declassements: 'Déclassements', operateurs: 'Activité des opérateurs', operateurs_liste: 'Opérateurs', contenants: 'Contenants', carnet: 'Carnet de pressoir', bilanbio: 'Bilan par revendication', comptes: 'Vins de vos clients', ecritures: 'Écritures et corrections' };
// jamais cachés : on doit toujours pouvoir régler, chercher, contrôler et corriger
const STRUCTURE_FIXES = ['module:params', 'module:cuverie', 'module:ops', 'module:trace', 'module:registres', 'sub:trace:chercher', 'sub:trace:controles', 'sub:ops:journal', 'sub:registres:registres', 'params:structure'];
// réglages rangés dans un module : cachés avec leur page
const STRUCTURE_LIES = { 'params:operations': 'sub:ops:catalogue', 'params:schemas': 'module:plan', 'params:jaugeage': 'sub:cuverie:jaugeage', 'params:reglages-pressoir': 'sub:pressoir:reglages', 'params:reglages-tirage': 'sub:tirage:reglages', 'params:reglages-analyses': 'sub:analyses:modeles', 'params:reglages-hygiene': 'sub:hygiene:listes', 'params:reglages-equipements': 'sub:equipements:listes', 'params:reglages-mise': 'sub:mise:reglages', 'registre:comptes': 'option:clients' };
const structureGroupeDe = (cle) => ({ module: 'modules', sub: 'pages', params: 'params', op: 'operations', registre: 'registres', option: 'options' }[String(cle).split(':')[0]] || 'pages');
let _structDefs = null;
function structureDefs() {
  if (_structDefs) return _structDefs; const M = new Map(); const add = (cle, label, essentiel, o) => M.set(cle, { cle, label, essentiel, groupe: structureGroupeDe(cle), types: (o && o.types) || null, donnees: (o && o.donnees) || null });
  STRUCTURE_ELEMENTS_DEF.forEach((x) => add(...x));
  const O = DEFAULT_OPERATIONS(); Object.keys(STRUCTURE_OPS).forEach((id) => { const d = O.find((x) => x.id === id); if (d) add(`op:${id}`, d.label, STRUCTURE_OPS[id], { donnees: (db) => structureOps(db).ids.has(id) }); });
  uniq([...Object.keys(REG_COURTS), ...Object.keys(STRUCTURE_REG_NOMS)]).filter((id) => id !== 'comptes').forEach((id) => add(`registre:${id}`, REG_COURTS[id] || STRUCTURE_REG_NOMS[id], STRUCTURE_REGISTRES[id] || false));
  _structDefs = M; return M;
}
const structureElement = (cle) => structureDefs().get(cle) || null;

/* ---------- réglage commun et choix de chacun ---------- */
const structureTypesNorm = (T) => STRUCTURE_TYPES.map((x) => x.id).filter((id) => (Array.isArray(T) ? T : []).includes(id));
const structureTypesDeStatuts = (S) => STRUCTURE_TYPES.filter((x) => x.statut && (Array.isArray(S) ? S : []).includes(x.statut)).map((x) => x.id);
const structureStatutsDeTypes = (T) => STRUCTURE_TYPES.filter((x) => x.statut && (Array.isArray(T) ? T : []).includes(x.id)).map((x) => x.statut);
const structureNiveauOk = (n) => STRUCTURE_NIVEAUX.some((x) => x.id === n);
// réglage lu : non défini → niveau Complet et types d'après la Société (récoltant par défaut), rien de caché
function structureReglage(db) {
  const s = ((db && db.settings) || {}).structure; const o = s && typeof s === 'object' && !Array.isArray(s) ? s : null; const F = {};
  if (o && o.forces && typeof o.forces === 'object') Object.keys(o.forces).forEach((k) => { if (STRUCTURE_FORCES.includes(o.forces[k])) F[k] = o.forces[k]; });
  const T = structureTypesNorm(o && o.types); const S = structureTypesDeStatuts(((db && db.entreprise) || {}).statuts); const defini = !!(o && structureNiveauOk(o.niveau));
  return { defini, types: T.length ? T : S.length ? S : ['vigneron'], niveau: defini ? o.niveau : 'complet', forces: F, par: (o && o.par) || '', le: (o && o.le) || '' };
}
const structureChoixId = (uid) => `sc-${hash36(String(uid || ''))}`;
function structureChoixDe(db, uid) {
  if (!uid || !securiteActive(db)) return ''; const L = Array.isArray(db && db[STRUCTURE_DB]) ? db[STRUCTURE_DB] : [];
  const x = L.find((e) => e && e.id === structureChoixId(uid) && e.personne === uid); return x && structureNiveauOk(x.niveau) ? x.niveau : '';
}
function structureChoixSet(db, uid, niveau, maintenant) {
  if (!uid || !securiteActive(db)) return fail('Le choix de chacun demande des identifiants : réglez le niveau commun.');
  if (niveau && !structureNiveauOk(niveau)) return fail('Niveau inconnu.');
  if (!Array.isArray(db[STRUCTURE_DB])) db[STRUCTURE_DB] = []; const id = structureChoixId(uid); const L = db[STRUCTURE_DB]; const i = L.findIndex((e) => e && e.id === id);
  if (!niveau) { if (i >= 0) L.splice(i, 1); return okr({ niveau: '' }); }
  const el = { id, personne: uid, niveau, le: maintenant || new Date().toISOString() }; if (i >= 0) L[i] = { ...L[i], ...el }; else L.push(el); return okr({ niveau });
}
// contrôle des droits : chacun ne change que son propre choix (message de refus, sinon '')
function structureGardeRefus(avant, apres, uid) {
  const m = (L) => new Map((Array.isArray(L) ? L : []).filter((e) => e && e.id).map((e) => [e.id, e])); const a = m(avant); const b = m(apres);
  for (const k of new Set([...a.keys(), ...b.keys()])) { const x = a.get(k); const y = b.get(k); if (JSON.stringify(x) !== JSON.stringify(y) && ((x && x.personne !== uid) || (y && (y.personne !== uid || y.id !== structureChoixId(uid))))) return 'chacun ne choisit que son propre niveau d’affichage'; }
  return '';
}
const structureNiveau = (db, uid) => structureChoixDe(db, uid) || structureReglage(db).niveau;

/* ---------- visible ou caché ---------- */
// exceptions en vigueur : celles du réglage, un module désactivé (Paramètres › Modules), les onglets forcés dans le Vignoble
function structureForce(db, cle, S) {
  const s = S || structureReglage(db);
  if (cle.startsWith('module:')) {
    const id = cle.slice(7);
    if (profilEstDirect(db) && [...PROFIL_MODULES_MOUSSE, 'mise'].includes(id)) { const f = profilForces(db)[cle]; if (f) return f; if (!moduleActif(db, id)) return ''; } else if (!moduleActif(db, id)) return 'masque';
  }
  return s.forces[cle] || '';
}
/* pourquoi un élément est montré ou caché → { visible, raison } ; raisons : fixe, force, vignoble (module que vos vins ne demandent pas),
   libre (rien de réglé), activite (propre à une autre activité), niveau (gardé pour Complet), donnees (contient des données), utile */
function structureEtat(db, uid, cle0, o) {
  const cle = STRUCTURE_LIES[cle0] || cle0; if (STRUCTURE_FIXES.includes(cle)) return { visible: true, raison: 'fixe' };
  const S = structureReglage(db);
  // réglage d'un module désactivé, rien de réglé : il reste dans Paramètres, comme avant (rien de perdu)
  if (cle !== cle0 && cle0.startsWith('params:') && !S.defini && !S.forces[cle] && structureChoixDe(db, uid) !== 'essentiel') return { visible: true, raison: 'libre' };
  const f = structureForce(db, cle, S); if (f) return { visible: f === 'affiche', raison: 'force', force: f };
  if (cle.startsWith('module:') && !moduleActif(db, cle.slice(7))) return { visible: false, raison: 'vignoble' };
  const niveau = structureChoixDe(db, uid) || S.niveau; if (!S.defini && niveau === 'complet') return { visible: true, raison: 'libre' };
  const el = structureElement(cle); const reg = cle.startsWith('registre:'); if (!el && !reg) return { visible: true, raison: 'libre' };
  const E = el || { essentiel: false }; const plein = () => { try { return !!(E.donnees && E.donnees(db)) || !!(o && o.n > 0); } catch (e) { return true; } };
  if (E.types && !E.types.some((t) => S.types.includes(t))) return plein() ? { visible: true, raison: 'donnees' } : { visible: false, raison: 'activite' };
  if (niveau === 'complet') return { visible: true, raison: 'utile' };
  if (E.essentiel === true || (Array.isArray(E.essentiel) && E.essentiel.some((t) => S.types.includes(t)))) return { visible: true, raison: 'utile' };
  return plein() ? { visible: true, raison: 'donnees' } : { visible: false, raison: 'niveau' };
}
const structureVisible = (db, uid, cle, o) => structureEtat(db, uid, cle, o).visible;
// page d'un module (sous-onglet) : aussi cachée avec son module
const structurePageVisible = (db, uid, mod, sub) => structureVisible(db, uid, `module:${mod}`) && (!sub || structureVisible(db, uid, mod === 'params' ? `params:${sub}` : `sub:${mod}:${sub}`));
// opération proposée au choix (« ＋ Opération », Cave…)
const structureOpVisible = (db, uid, id) => structureVisible(db, uid, `op:${id}`);
// page de réglage : tous les éléments avec leur état commun (sans le choix de la personne)
function structureEtats(db) {
  const nomMod = (cle) => { const p = cle.split(':'); return p[0] === 'sub' ? p[1] : ''; };
  return [...structureDefs().values()].filter((e) => !(e.cle.startsWith('op:') && (opDef(db, e.cle.slice(3)) || {}).masque)).map((e) => { const x = structureEtat(db, '', e.cle); return { cle: e.cle, label: e.label, groupe: e.groupe, module: nomMod(e.cle), force: x.force || '', visible: x.visible, raison: x.raison }; });
}
const STRUCTURE_RAISONS = { force: { affiche: 'toujours affiché', masque: 'toujours masqué' }, vignoble: 'caché : vos vins ne le demandent pas (Vignoble)', libre: 'affiché', activite: 'caché : propre à une autre activité', niveau: 'caché au niveau Essentiel', donnees: 'affiché : contient des données', utile: 'affiché' };
const structureRaisonTexte = (x) => (x.raison === 'force' ? STRUCTURE_RAISONS.force[x.force] : x.raison === 'niveau' && String(x.cle).startsWith('registre:') ? 'caché tant qu’il est vide' : STRUCTURE_RAISONS[x.raison] || '');

/* ---------- enregistrement ---------- */
function structureEcrire(db, patch, uid, maintenant) {
  const av = (db.settings || {}).structure; const o = av && typeof av === 'object' && !Array.isArray(av) ? av : {}; const S = structureReglage(db);
  db.settings = db.settings || {}; db.settings.structure = { ...o, types: S.types, niveau: S.niveau, forces: { ...(o.forces || {}) }, ...patch, par: uid || '', le: maintenant || new Date().toISOString() };
}
/* types et niveau : la Société (statuts repris par les déclarations) suit les types ; un type coché exprès active son option quand elle va de
   soi (coopérative) — jamais désactivée ensuite d'office. o = { types?, niveau? } */
function structureSet(db, o, uid, maintenant) {
  const x = o || {}; const S = structureReglage(db); const patch = {};
  if (x.types !== undefined) {
    if (!Array.isArray(x.types) || x.types.some((t) => !STRUCTURE_TYPES.some((y) => y.id === t))) return fail('Activité inconnue.', { champ: 'types' });
    const T = structureTypesNorm(x.types); if (!T.length) return fail('Choisissez au moins une activité.', { champ: 'types' }); patch.types = T;
  }
  if (x.niveau !== undefined) { if (!structureNiveauOk(x.niveau)) return fail('Niveau inconnu.', { champ: 'niveau' }); patch.niveau = x.niveau; }
  structureEcrire(db, patch, uid, maintenant); const active = [];
  if (patch.types) {
    const st = structureStatutsDeTypes(patch.types); const e = db.entreprise || {};
    if (JSON.stringify(st) !== JSON.stringify(structureStatutsDeTypes(structureTypesDeStatuts(e.statuts)))) db.entreprise = { ...e, statuts: st };
    const dt = (db.settings || {}).declarationTirage || {}; if (dt.statut && st.length && !st.includes(dt.statut)) declarationTirageReglagesSet(db, { statut: st[0] });
    if (patch.types.includes('cooperative') && !caCoopActif(db) && !(S.defini && S.types.includes('cooperative'))) { const r = caReglageSet(db, { actif: true, cooperative: true }, uid, maintenant); if (!r.ok) return r; active.push('cooperative'); }
  }
  return okr({ active });
}
// Société › Statut changé : les types suivent (réglage défini seulement ; « prestataire » n'est pas un statut, il est gardé)
function structureDepuisStatuts(db, statuts) {
  const o = ((db && db.settings) || {}).structure; if (!structureReglage(db).defini) return; const T = structureTypesDeStatuts(statuts); if (!T.length) return;
  db.settings.structure = { ...o, types: structureTypesNorm([...T, ...(Array.isArray(o.types) && o.types.includes('prestataire') ? ['prestataire'] : [])]) };
}
// exception d'un élément : 'affiche' | 'masque' | '' (automatique)
function structureForcer(db, cle, valeur, uid, maintenant) {
  if (!structureElement(cle)) return fail('Élément inconnu.'); if (valeur && !STRUCTURE_FORCES.includes(valeur)) return fail('Valeur inconnue : « toujours affiché », « toujours masqué » ou automatique.');
  if (cle.startsWith('module:')) { // le module lui-même suit (réglage lu par toutes les versions) ; onglets du Vignoble : une seule exception, la sienne
    const id = cle.slice(7);
    if (profilEstDirect(db) && [...PROFIL_MODULES_MOUSSE, 'mise'].includes(id)) { const r = profilForcer(db, cle, valeur || '', uid); if (!r.ok) return r; valeur = ''; } else { const r = moduleActiver(db, id, valeur !== 'masque', { structure: true }); if (!r.ok) return r; }
  }
  const o = (db.settings || {}).structure; const F = { ...((o && o.forces) || {}) }; if (valeur) F[cle] = valeur; else delete F[cle];
  if (o || Object.keys(F).length) { const def = structureReglage(db).defini; if (def) structureEcrire(db, { forces: F }, uid, maintenant); else db.settings.structure = { ...(o || {}), forces: F, par: uid || '', le: maintenant || new Date().toISOString() }; }
  return okr();
}
// module activé ou désactivé dans Paramètres › Modules : une exception contraire est retirée
function structureNoterModule(db, id, actif) { const o = (db.settings || {}).structure; const f = o && o.forces && o.forces[`module:${id}`]; if (f && (f === 'affiche') !== !!actif) { const F = { ...o.forces }; delete F[`module:${id}`]; db.settings.structure = { ...o, forces: F }; } }

/* ---------- options et documents proposés ---------- */
// options utiles à ces activités (proposées, activées une par une ; coopérative : activée avec le type)
const structureOptionsPour = (T) => [...(T.some((t) => _GROS.includes(t)) ? ['contrats'] : []), ...(T.some((t) => t === 'prestataire' || t === 'negoce') ? ['clients'] : [])];
// documents administratifs utiles : proposés, jamais activés d'office
function structureDocsProposes(db, types) {
  const T = types || structureReglage(db).types; const mousse = moduleActif(db, 'tirage'); const L = ['drm'];
  if (T.includes('vigneron') || T.includes('cooperative')) L.push('declarationRecolte'); if (T.some((t) => _GROS.includes(t))) L.push('declarationProduction', 'clotureAnnuelle'); if (T.some((t) => _PRO.includes(t))) L.push('titresMouvement'); if (T.some((t) => t === 'prestataire' || t === 'negoce')) L.push('travailFacon');
  L.push('stockJuillet', 'dai'); if (mousse && profilAChampagne(db)) L.push('declarationsTirage');
  return DOCS_EXPERIMENTAUX.filter((d) => L.includes(d.id) && !d.approuve).map((d) => d.id);
}
function structureDocsActiver(db, ids, uid) {
  let n = 0; for (const id of uniq(Array.isArray(ids) ? ids : [])) { if (docExpActif(db, id)) continue; const r = docExpSet(db, id, true, uid); if (!r.ok) return r; n += 1; } return okr({ n });
}
// aperçu : ce qui sera caché avec ces types et ce niveau, sur une base donnée → [{ cle, label, module, groupe }]
function structureCaches(db, types, niveau) {
  const d = { ...db, settings: { ...(db.settings || {}), structure: { ...(((db.settings || {}).structure) || {}), types, niveau } } };
  return structureEtats(d).filter((x) => !x.visible && x.groupe !== 'registres' && x.groupe !== 'operations');
}
