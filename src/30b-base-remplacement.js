/* ============ 0.82.0-alpha.1 — REMPLACEMENT DE LA BASE : base vierge, réinitialisation à vide, import d'une sauvegarde ============
   Choix validés par l'exploitation :
   - réinitialisation « strictement vide » : aucune donnée de l'exploitation ni modèle de départ (crus, équipements et locaux types, plans
     de nettoyage et de maintenance modèles) ; restent les référentiels techniques nécessaires au fonctionnement (catalogue des opérations,
     stades, couleurs, fractions, cépages, revendications, types de contenants, paramètres et modèles d'analyses) et un site vierge sans zone
     (sans site, aucun contenant ne peut être créé) ; « purge, sécurité gardée » : comptes, profils, réglages de sécurité, chiffrement de
     l'équipe et assistant IA commun gardés, le reste (journaux compris) repart de zéro ; sur l'appareil : documents, instantanés de
     synchronisation, cache du cadastre et préférences d'affichage effacés, dossier de synchronisation délié (jamais vidé), un seul point de
     restauration gardé (68w-base-remplacement.jsx) ;
   - import d'un fichier JSON « remplacement total » : tout vient du fichier (données, réglages, listes, journaux), une ancienne sauvegarde
     sans plan de nettoyage ni de maintenance n'en reçoit plus de modèle (importObj(d, { sansModeles: true })) ; seules exceptions de
     sécurité : un fichier sans aucun compte garde les comptes de l'appareil, un non-administrateur ne change ni comptes ni sécurité ;
   - première synchronisation d'un appareil « vierge » (jeu d'exemple, même retouché, ou base sans aucune donnée de l'exploitation) : la
     base du dossier est reprise telle quelle, jamais réunie avec le jeu d'exemple — même si l'appareil garde un instantané d'une
     synchronisation d'avant (33-cloud.js, 68f-drive.jsx). */

// collections de données de l'exploitation : une seule d'entre elles non vide suffit à dire que la base contient des saisies
const BASE_DONNEES_METIER = ['materielPrete' /* 0.199.0-alpha.1 */, 'ecrituresChaine' /* 0.191.0-alpha.1 */, 'blocages', 'rappels', 'contenants', 'lots', 'lotsFinis', 'ops', 'analyses', 'arrivages', 'produits', 'fournisseurs', 'hygiene', 'parcelles', 'apporteurs', 'docs', 'previsions', 'fiches',
  'maintenance', 'compteursReleves', 'hygieneAcquits', 'habillages', 'regulStocks', 'chantiersTirage', 'chantiersMise', 'declarationsTirage', 'baremes', 'produitsHygiene', 'produitsMaintenance', 'mouvementsMaintenance', 'soleras' /* 0.176.0-alpha.1 */, 'mouvementsHygiene',
  'dossiersFacon', 'plansLieux', 'plansCuverie', 'plansVinif', 'declarationsRecolte', 'declarationsProduction', 'declarationsAnnuelles', 'bilansBio', 'reglesFrequence', 'reglesMaintenance', 'codifRegles', 'codifTables', 'codifModelesExpl', 'audits', 'degustations', 'assemblagesFictifs', 'fichesDegustation', 'titresMouvement', 'contratsAchat', 'comptesMouvements', 'comptesAttributions', 'emplacements', 'caissesRefs', 'caissesMouvements', 'fournisseursHygiene', 'fournisseursMaintenance', 'fournisseursDocs', 'declarationsRemise', 'declarationsTransvasage', 'echantillons'];
// lignes des plans d'hygiène : seules comptent celles que l'exploitation a créées ou modifiées (les lignes du modèle d'origine portent modele: true)
const BASE_PLANS_HYGIENE = ['planNettoyage', 'planMaintenance'];
const baseNbDonnees = (db) => {
  if (!db || typeof db !== 'object') return 0;
  const n = (k) => (Array.isArray(db[k]) ? db[k].filter((x) => x && typeof x === 'object' && !(k === 'produitsHygiene' && x.origine === 'eau')).length : 0); // 0.83.0-alpha.1 : l'eau d'origine n'est pas une donnée de l'exploitation
  return BASE_DONNEES_METIER.reduce((s, k) => s + n(k), 0) + BASE_PLANS_HYGIENE.reduce((s, k) => s + (Array.isArray(db[k]) ? db[k].filter((x) => x && typeof x === 'object' && !x.modele).length : 0), 0);
};
const baseSansDonnees = (db) => baseNbDonnees(db) === 0;
// appareil « vierge » : jeu d'exemple (même retouché) ou aucune donnée de l'exploitation — la base d'un dossier partagé le remplace sans réunion
const baseVierge = (db) => !!(db && db.meta && db.meta.exemple) || baseSansDonnees(db);

/* 0.203.0-alpha.1 (audit L1-01) — appareil réglé (société, sites, listes, vignoble, comptes…) mais sans donnée de cave : il restait « vierge »
   et ses réglages étaient remplacés sans question au premier reliage. baseReglages(db) → natures de réglages faits par l'exploitation
   ([] : base neuve) ; jamais le jeu d'exemple. Seuls comptent des signes sûrs : un élément ajouté à une liste d'origine, une valeur
   saisie — jamais un libellé d'origine changé d'une version à l'autre ni une trace de migration. */
const BASE_LISTES_ANCIENNES = ['taille2', 'centrif']; // éléments d'origine des versions d'avant 0.47, jamais un réglage
const BASE_REGLAGES_SETTINGS = ['drm', 'declarationTirage', 'pressoir', 'rendementsEncuvage', 'tirageProfil', 'contratsAchat', 'partenairesComptes', 'recolte', 'titres', 'liqueurs', 'suiviSeuils', 'degustation', 'structure', 'labos', 'referentiel', 'caisses', 'modulesOff', 'lotsCuveAuto', 'partenairesNum', 'qr', 'fermentation', 'couleursProduits', 'hygieneFermetures', 'travailFacon', 'exercice', 'experimental', 'personnalisation', 'nsf', 'carto'];
const BASE_REGLAGES_COLLECTIONS = ['formulaires', 'modelesFiches', 'regles', 'plafonds', 'catalogues', 'drmProduits', 'drmRattachements', 'drmSorties', 'drmCartons', 'drmDeclarations', 'schemas', 'rapportsTrace', 'impressionsPlans', 'listesProduits'];
function baseReglages(db) {
  if (!db || typeof db !== 'object' || (db.meta && db.meta.exemple)) return []; const out = []; const st = db.settings || {}; const neuve = normalizeDb(emptyDb());
  const plein = (x) => (Array.isArray(x) ? x.length > 0 : syncEstObj(x) ? Object.keys(x).some((k) => !['le', 'par', 'maj'].includes(k) && x[k] !== '' && x[k] !== null && x[k] !== undefined) : !!x);
  const ajoute = (L, L0) => { const ids = new Set((L0 || []).map((x) => x && x.id)); return (Array.isArray(L) ? L : []).some((x) => x && typeof x === 'object' && x.id && !ids.has(x.id) && !BASE_LISTES_ANCIENNES.includes(x.id)); };
  if (plein(st.domaine) || Object.values(db.entreprise || {}).some((x) => (typeof x === 'string' ? x.trim() !== '' : plein(x)))) out.push('la société');
  const S = Array.isArray(db.sites) ? db.sites.filter(Boolean) : []; const nomNeuf = ((neuve.sites || [])[0] || {}).nom;
  if (S.length > 1 || S.some((x) => (x.nom && x.nom !== nomNeuf) || x.adresse || (x.zones || []).length)) out.push('les sites');
  if (syncEstObj(st.profilViticole) && plein(st.profilViticole)) out.push('le vignoble');
  if ((db.utilisateurs || []).length || (db.operateurs || []).some((x) => x && (x.nom || x.prenom))) out.push('les comptes et les opérateurs');
  const L0 = neuve.lists || {}; if (Object.keys(db.lists || {}).some((k) => ajoute(db.lists[k], L0[k])) || ajoute(db.crus, neuve.crus) || ajoute(db.analysesParams, neuve.analysesParams) || ajoute(db.analysesModeles, neuve.analysesModeles)) out.push('les listes');
  if (BASE_REGLAGES_SETTINGS.some((k) => plein(st[k])) || BASE_REGLAGES_COLLECTIONS.some((k) => plein(db[k]))) out.push('les réglages');
  return out;
}

// listes « types » d'une base neuve, vidées par la réinitialisation (référentiels techniques gardés)
const BASE_LISTES_TYPES = ['equipements', 'locaux'];
// base strictement vide : emptyDb sans crus, sans équipements ni locaux types, sans plans de nettoyage et de maintenance modèles
function baseStrictementVide(campNom) {
  const e = emptyDb(campNom);
  e.crus = []; BASE_LISTES_TYPES.forEach((k) => { e.lists[k] = []; }); BASE_PLANS_HYGIENE.forEach((k) => { e[k] = []; });
  e.sites = [{ id: 'site1', nom: 'Cuverie principale', adresse: '', zones: [] }];
  e.meta.baseVide = { le: todayISO(), version: APP_VERSION };
  return e;
}

// réglages de sécurité gardés par la réinitialisation (« purge, sécurité gardée »)
const REINIT_GARDES = ['utilisateurs', 'profils', 'settings.securite', 'settings.chiffrement', 'settings.ia', 'auditArchives']; // 0.86.0-alpha.1 : registre des archives du journal gardé
/**
 * Base de l'appareil après « Réinitialiser à vide ».
 * av : base actuelle ; o : { uid, appareil, campNom } → base normalisée, strictement vide, comptes et sécurité de av gardés
 */
/* ---------- souche de la base (0.103.0-alpha.2) ----------
   Chaque remplacement voulu de toute la base (remise à zéro, sauvegarde importée) ouvre une nouvelle « souche » :
   meta.souche = { id, le (date et heure ISO), motif: 'vide' | 'import' }. Elle voyage avec la base dans le dossier de synchronisation : un
   appareil encore sur l'ancienne base le voit et demande quoi faire au lieu de réunir d'office ses anciennes données avec les nouvelles.
   Bases remplacées avant cette version : la souche se lit dans meta.restaureLe (import, restauration) ou meta.baseVide.le (remise à zéro). */
function baseSoucheNouvelle(motif, o) { const le = (o && o.maintenant) || new Date().toISOString(); return { id: `sc${hash36(`${le}|${motif}|${(o && o.appareil) || ''}|${(o && o.uid) || ''}`)}`, le, motif }; }
function baseSouche(db) {
  const m = (db && db.meta) || {}; if (m.souche && typeof m.souche === 'object' && m.souche.id) return { id: String(m.souche.id), le: String(m.souche.le || ''), motif: String(m.souche.motif || '') };
  const C = []; if (m.restaureLe) C.push({ id: `r:${m.restaureLe}`, le: String(m.restaureLe), motif: 'import' }); if (m.baseVide && m.baseVide.le) C.push({ id: `v:${m.baseVide.le}`, le: String(m.baseVide.le), motif: 'vide' });
  return C.sort((x, y) => (x.le < y.le ? 1 : x.le > y.le ? -1 : 0))[0] || null;
}
function baseReinitialisee(av, o) {
  o = o || {};
  const nd = normalizeDb(baseStrictementVide(o.campNom));
  if (av && typeof av === 'object') {
    REINIT_GARDES.forEach((cle) => { const v = syncSensibleLire(av, cle); if (v !== undefined) syncSensibleEcrire(nd, cle, clone(v)); });
    nd.meta.seq = Math.max(num(nd.meta.seq), num(av.meta && av.meta.seq)); idsSeqPlancher(nd); // 0.66.0-alpha.4 : jamais un n° déjà donné sur cet appareil
    // 0.198.0-alpha.1 (audit S-05) : remise à zéro par un non-administrateur → le journal des accès reste (administrateur : vidé, choix de la 0.82)
    if (o.admin === false && securiteActive(av) && Array.isArray(av.audit)) nd.audit = clone(av.audit);
    if (av.meta && av.meta.opSeq) nd.meta.opSeq = Math.max(num(nd.meta.opSeq), num(av.meta.opSeq));
  }
  if (securiteActive(nd)) auditAjouter(nd, { uid: o.uid || '', action: 'securite', resume: 'Base réinitialisée à vide (comptes gardés)', ...(o.appareil ? { appareil: o.appareil } : {}) });
  nd.meta.souche = baseSoucheNouvelle('vide', o); // 0.103.0-alpha.2 : nouvelle souche — les autres appareils encore sur l'ancienne base le verront
  return nd;
}

/**
 * Base de l'appareil après l'import d'une sauvegarde (remplacement total).
 * av : base actuelle ; nd : base du fichier, déjà migrée (importObj) ; o : { admin, uid, appareil, fichier }
 * → tout vient du fichier ; exceptions de sécurité : fichier sans compte → comptes, profils et réglages de sécurité de l'appareil gardés ;
 *   non-administrateur → comptes, profils, sécurité, chiffrement, assistant IA commun et documents expérimentaux de l'appareil gardés.
 *   Le journal des accès est celui du fichier, sauf quand les comptes de l'appareil sont gardés (leur historique les suit).
 */
function baseImportee(av, nd, o) {
  o = o || {}; const g = { ...nd, settings: { ...(nd.settings || {}) }, meta: { ...(nd.meta || {}) } }; let garde = [];
  delete g.meta.syncQuarantaine; // propre à l'appareil qui a écrit le fichier, jamais reprise
  if (av && typeof av === 'object') {
    if (securiteActive(av)) {
      const admin = !!o.admin; garde = !admin ? SYNC_SENSIBLES : !securiteActive(nd) ? ['utilisateurs', 'profils', 'settings.securite'] : [];
      garde.forEach((cle) => { const v = syncSensibleLire(av, cle); syncSensibleEcrire(g, cle, v === undefined ? undefined : clone(v)); });
      if (garde.length) g.audit = syncAuditReunir(av.audit, nd.audit, { archives: typeof auditArchivesCles === 'function' ? auditArchivesCles(g) : null }).liste;
      const Q = syncQuarantaineDe(av); if (!admin && Q.length) g.meta.syncQuarantaine = clone(Q);
    }
    g.meta.seq = Math.max(num(g.meta.seq), num(av.meta && av.meta.seq)); idsSeqPlancher(g);
  }
  if (securiteActive(g)) auditAjouter(g, { uid: o.uid || '', action: 'securite', resume: `Sauvegarde importée : toute la base est remplacée${o.fichier ? ` (${String(o.fichier).slice(0, 80)})` : ''}${garde.length ? ' — comptes et sécurité de l’appareil gardés' : ''}`, ...(o.appareil ? { appareil: o.appareil } : {}) });
  g.meta.souche = baseSoucheNouvelle('import', o); // 0.103.0-alpha.2 : nouvelle souche (toute la base est remplacée)
  return g;
}

/* 0.124.0-alpha.1 — « Remplacer le contenu du dossier par les données de cet appareil » (choix validé : administrateurs seulement,
   confirmation forte, copie de l'ancien contenu gardée dans historique/) : la base de l'appareil ouvre une nouvelle souche (motif
   « dossier ») ; les autres appareils, encore sur l'ancien contenu, le voient et choisissent (reprendre ou réunir). */
function baseDossierRemplace(L, o) {
  o = o || {}; const g = clone(L); g.meta = { ...(g.meta || {}) }; g.meta.souche = baseSoucheNouvelle('dossier', o);
  if (securiteActive(g)) auditAjouter(g, { uid: o.uid || '', action: 'securite', resume: `Contenu du dossier de synchronisation remplacé par les données de cet appareil${o.dossier ? ` (${String(o.dossier).slice(0, 80)})` : ''}`, ...(o.appareil ? { appareil: o.appareil } : {}) });
  return g;
}
// nom de la copie de l'ancien contenu, rangée dans historique/ : oenotrack-base-avant-remplacement-AAAA-MM-JJ-HHMMSS[-n].json
function cloudCopieNom(iso, essai) {
  const t = String(iso || '').replace(/[^0-9]/g, ''); const j = t.length >= 14 ? `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}-${t.slice(8, 14)}` : 'copie';
  return `oenotrack-base-avant-remplacement-${j}${essai ? `-${essai + 1}` : ''}.json`;
}

// préférences de cet appareil effacées par la réinitialisation (vues, colonnes, filtres, dernière page, journal de l'assistant IA) ;
// gardés : langue, thème, animations, session, coffre, réglages de l'IA, identifiants des services, nom de l'appareil, clés d'accès
const APPAREIL_PREFS_PURGE = ['oenotrack-quai-appareil' /* 0.203.0-alpha.1 : quai de cet appareil et sa lettre */, 'oenotrack-balance' /* 0.201.0-alpha.1 : balance reliée (port, format) */, 'oenotrack-quai' /* 0.200.0-alpha.1 : pesées à la suite */, 'oenotrack-journee' /* 0.196.0-alpha.1 : lieu et mise en page de « Ma journée » */, 'oenotrack-controle' /* 0.190.0-alpha.1 : contrôle ouvert sur place */, 'oenotrack-docs-desarmes' /* 0.184.0-alpha.1 : PDF désarmés à renvoyer dans le dossier relié */, 'oenotrack-docs-texte', 'oenotrack-docs-nommer' /* 0.183.0-alpha.1 : lecture du texte des documents, nom avant de joindre */, 'oenotrack-plan-masques' /* 0.181.0-alpha.1 : contenants masqués du plan sur cet appareil */, 'oenotrack-tableaux' /* 0.143.0-alpha.1 : colonnes, tri et période des tableaux */, 'oenotrack-degustation-mode' /* 0.119.0-alpha.1 : mode simplifié ou expert de la dégustation */, 'oenotrack-cuverie-suivi' /* 0.106.0-alpha.1 : thème de suivi du plan */, 'oenotrack-cave-vue' /* 0.103.0-alpha.1 : sous-onglet de la Cave */, 'oenotrack-emplacements-vue' /* 0.175.0-alpha.1 : liste ou plan, thème du plan de cave */, 'oenotrack-docs-appareil' /* 0.100.0-alpha.1 : épingles et dernières ouvertures des documents */, 'oenotrack-tirage-vue', 'oenotrack-mise-vue', 'oenotrack-degorgement-vue', 'oenotrack-maint-vue', 'oenotrack-labels-vue', 'oenotrack-derniere-page', 'oenotrack-aides', 'oenotrack-ops-choix',
  'oenotrack-listes-replis', 'oenotrack-journal-vue', 'oenotrack-cuverie-vue', 'oenotrack-cuverie-zones', 'oenotrack-hyg-calendrier', 'oenotrack-etiquettes', 'oenotrack-plan-impression',
  'oenotrack-rapport-sections', 'oenotrack-rapport-trace', 'oenotrack-liste-produits' /* 0.129.0-alpha.1 : dernier modèle de rapport de traçabilité choisi */, 'oenotrack-trace-sections', 'oenotrack-so2-cible', 'oenotrack-fiches-perso', 'oenotrack-operateur', 'oenotrack-ia-journal', 'oenotrack-rappel-sauvegarde',
  'oenotrack-menu-lateral', // 0.84.0-alpha.1 : menu latéral replié sur cet appareil
  'oenotrack-stabilite', 'cuverie-champenoise-db-v1']; // 0.87.0-alpha.1 (audit S-m16, S-M5) : relevés de stabilité, copie en clair de « Cuverie champenoise »
const APPAREIL_PREFS_PREFIXES = ['oenotrack-recap-'];
const appareilPrefAPurger = (k) => APPAREIL_PREFS_PURGE.includes(k) || APPAREIL_PREFS_PREFIXES.some((p) => String(k).startsWith(p));
// documents de l'appareil à effacer : ceux qu'aucune fiche de la base ne cite (après un import ou une reprise du dossier)
const docsOrphelins = (cles, db) => { const ids = new Set(((db && db.docs) || []).map((d) => d && d.id)); return (cles || []).filter((k) => !ids.has(k)); };
