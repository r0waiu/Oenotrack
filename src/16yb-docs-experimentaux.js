/* ============ DOCUMENTS RÉGLEMENTAIRES EXPÉRIMENTAUX (0.52.0-alpha.1) ============
   Demande de l'exploitation : les documents sensibles (DRM / DRA — XML CIEL et CIVC —, déclarations de tirage — préalable AIDAC, fin de
   tirage Innov OI) restent « 🧪 expérimentaux » tant qu'ils n'ont pas été réellement approuvés (dépôt réel accepté par la douane ou
   l'interprofession, confirmé par l'exploitation). L'approbation est inscrite ICI, dans le code, version par version (`approuve` :
   { version, le, reference }) ; elle ne se coche pas dans la base.
   - document expérimental : désactivé par défaut, activé par un administrateur (settings.experimental = { [id]: true | false, par, le }) ;
     une fois activé, bandeau sur chaque écran et mention « EXPÉRIMENTAL » sur chaque fichier produit (nom du fichier, filigrane de
     l'impression et du PDF) ; le XML reste conforme au schéma (aucune balise ajoutée) ;
   - document approuvé : toujours disponible, sans bandeau ni mention ;
   - versions antérieures : ignorent settings.experimental (elles affichent ces documents comme avant). */
const DOCS_EXPERIMENTAUX = [
  { id: 'drm', label: 'DRM / DRA (XML CIEL et CIVC, CSV, impression)', ou: 'Registres › Déclarations', approuve: null },
  { id: 'declarationsTirage', label: 'Déclarations de tirage (préalable AIDAC, fin de tirage et revendication Innov OI, CSV, impression)', ou: 'Tirages › 📄 Déclarations', approuve: null },
  { id: 'remiseCercle', label: 'Déclaration préalable de remise en cercle (organisme de contrôle, recette des douanes ; impression, PDF)', ou: 'Cave › Remise en cercle', approuve: null }, // 0.103.0-alpha.1
  { id: 'transvasage', label: 'Déclaration de transvasement (organisme de défense et de gestion ; impression, PDF)', ou: 'Dégorgement › Transvasage', approuve: null }, // 0.104.0-alpha.1
  { id: 'titresMouvement', label: 'Titres de mouvement Gamma 2 : MVV, DAE, DAES, DSA (fichier à déposer en DTI+, récapitulatif imprimable)', ou: 'Registres › Déclarations', approuve: null }, // 0.130.0-alpha.1
  { id: 'declarationRecolte', label: 'Déclaration de récolte de vos parcelles et relevés pour vos vendeurs (à reporter dans VENDANGES ; impression, tableur)', ou: 'Registres › Déclarations', approuve: null }, // 0.136.0-alpha.1
  { id: 'declarationProduction', label: 'Déclaration de production d’un négociant vinificateur ou d’une cave coopérative (à reporter dans VENDANGES ; impression, tableur)', ou: 'Registres › Déclarations', approuve: null }, // 0.139.0-alpha.1
  { id: 'travailFacon', label: 'Travail à façon : dossiers d’envoi et de retour, titres aller et retour, mouvements temporaires proposés pour la DRM (relevé imprimable, tableur)', ou: 'Opérations & Assemblages › Travail à façon', approuve: null }, // 0.193.0-alpha.1
  { id: 'dai', label: 'Déclaration annuelle d’inventaire (stock théorique, stock réel, pertes ; à reporter dans le service de la douane ; impression, tableur)', ou: 'Registres › Déclarations', approuve: null }, // 0.192.0-alpha.1
  { id: 'stockJuillet', label: 'Déclaration de stock au 31 juillet, par produit et par site (à reporter dans STOCK ; impression, tableur)', ou: 'Registres › Déclarations', approuve: null }, // 0.192.0-alpha.1
  { id: 'clotureAnnuelle', label: 'Procès-verbal de clôture annuelle des registres (impression, tableur)', ou: 'Registres › Déclarations', approuve: null }, // 0.192.0-alpha.1
  { id: 'ecrituresValidation', label: 'Validation des écritures du mois (n° continu, empreintes chaînées, correction avec motif)', ou: 'Registres › Écritures et corrections', approuve: null }, // 0.191.0-alpha.1
  { id: 'ecrituresDelais', label: 'Délais d’inscription des écritures (signalés, jamais bloquants)', ou: 'Registres › Écritures et corrections', approuve: null }, // 0.191.0-alpha.1
];
// 0.187.0-alpha.1 : expérimentaux mais toujours affichés (aucune activation) : pastille, bandeau, filigrane, noms de fichiers et mentions des exports
const DOCS_EXP_OUVERTS = [
  { id: 'registresDouaniers', label: 'Registres douaniers et dossier « Douanes » (entrées, sorties, apports, enrichissement, transvasement, mises, stocks, bilans, réserve)', ou: 'Registres ; Traçabilité › Contrôles', ouvert: true, approuve: null },
];
const docExpDef = (id) => [...DOCS_EXPERIMENTAUX, ...DOCS_EXP_OUVERTS].find((x) => x.id === id) || null;
// toujours expérimental tant que le code ne porte pas son approbation
const docExpEstExperimental = (id) => { const d = docExpDef(id); return !!d && !d.approuve; };
// disponible : approuvé, ou expérimental activé par un administrateur
const docExpActif = (db, id) => { const d = docExpDef(id); if (!d) return true; if (d.approuve || d.ouvert) return true;
  try { if (typeof window !== 'undefined' && window.__oenotrackTests && window.__docsExperimentaux) return true; } catch (e) { /* ignoré */ } // tests d'interface écrits avant 0.52
  const s = (db && db.settings && db.settings.experimental) || {}; return s[id] === true; };
function docExpSet(db, id, actif, uid) {
  const d = docExpDef(id); if (!d) return fail('Document inconnu.'); if (d.approuve) return fail('Ce document est approuvé : il n’est plus expérimental.');
  if (d.ouvert) return fail('Ce document est toujours affiché : rien à activer.');
  db.settings = db.settings || {}; db.settings.experimental = { ...(db.settings.experimental || {}), [id]: !!actif, par: uid || '', le: new Date().toISOString() };
  return okr();
}
// nom d'un fichier produit par un document expérimental : « …-EXPERIMENTAL.ext »
const docExpNomFichier = (id, nom) => { if (!docExpEstExperimental(id)) return nom; const s = String(nom || ''); const i = s.lastIndexOf('.'); return i > 0 ? `${s.slice(0, i)}-EXPERIMENTAL${s.slice(i)}` : `${s}-EXPERIMENTAL`; };
