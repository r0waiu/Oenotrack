/* ============ « FLACONS » À LA PLACE DE « BOUTEILLES » (0.105.0-alpha.1) ============
   Demande de l'exploitation (13/12/2026) : « sur plusieurs endroits il est inscrit bouteilles alors que ce peut être d'autres formats de
   flacons » — choix validé « tout le vocabulaire » (noms d'opérations et de modules compris ; restent les textes réglementaires — DRM,
   déclarations —, les noms de formats « Bouteille (75 cL) » et l'« équivalent bouteilles »).
   Migration une fois (flaconsMigrer105, dans normalizeDb, après opsMigrer095) : seules les valeurs d'origine encore en place changent
   (libellés et aides du catalogue des opérations, libellés des stades) ; le groupe « Tirage & bouteilles » devient « Tirage & flacons »
   pour toutes les opérations (même créées par l'exploitation, comme le renommage de groupe de 0.95). Une valeur réglée par l'exploitation
   est gardée ; trace settings.termes105 = { version, changements } SANS DATE (même trace sur tous les appareils). */
// [liste, id, champ, valeur d'origine d'avant 0.105] — la nouvelle valeur vient de DEFAULT_OPERATIONS / DEFAULT_STADES
const TERMES_105_ORIGINE = [["operations","entree_vin","aide","Vin reçu en contenant ou en bouteilles sur lattes : achat ou vin d’un partenaire, retour d’un stockage extérieur, ou stock de départ à la mise en service d’Œnotrack (l’origine se choisit dans le formulaire)."],
  ["operations","remuage","aide","Bouteilles remuées (gyropalettes ou pupitres) puis mises sur pointes : le dépôt est amené au col avant le dégorgement."],
  ["operations","casse_lattes","aide","Bouteilles cassées pendant le stockage sur lattes, le remuage ou la manipulation : elles sortent du stock (DRM : autres sorties)."],
  ["operations","mise_lattes","aide","Bouteilles couchées sur lattes après le tirage, ou remises sur lattes : nombre de bouteilles et emplacement de cave."],
  ["operations","poignettage","aide","Bouteilles secouées pour remettre le dépôt en suspension pendant le vieillissement sur lattes : le stade ne change pas."],
  ["operations","mise_pointes","aide","Bouteilles remuées rangées sur pointes, en masse ou en caisses, en attendant le dégorgement."],
  ["operations","deplacement_bouteilles","label","Déplacement de bouteilles"],
  ["operations","deplacement_bouteilles","aide","Bouteilles changées d’emplacement (cave, galerie, travée, pile, caisse-palette) : le stade ne change pas."],
  ["operations","controle_mousse","aide","Pression, sucres résiduels et température relevés sur des bouteilles témoins pendant la prise de mousse : le stade ne change pas."],
  ["operations","prelevement_bouteilles","label","Prélèvement de bouteilles"],
  ["operations","prelevement_bouteilles","aide","Bouteilles prises sur lattes ou sur pointes pour une dégustation, le laboratoire ou l’œnothèque : elles sortent du stock (DRM : dégustation, échantillons)."],
  ["operations","vente_lattes","aide","Bouteilles vendues ou cédées sur lattes à un autre opérateur : destinataire et document d’accompagnement ; elles sortent du stock."],
  ["operations","remise_cercle","aide","Bouteilles sur lattes, sur pointes ou dégorgées vidées et remises en cuve : un nouveau lot est créé, relié à ses lots d’origine ; déclaration préalable à l’organisme de contrôle selon le cahier des charges."],
  ["operations","transvasage","aide","Bouteilles dégorgées puis transvasées sous contre-pression vers un autre format (quarts, demies, grands formats) : le lot fini reçoit les flacons remplis ; formats permis, déclaration et registre selon le cahier des charges."],
  ["operations","inventaire_bouteilles","label","Inventaire des bouteilles"],
  ["operations","inventaire_bouteilles","aide","Écart constaté à l’inventaire des bouteilles (manquant ou excédent). Créée par l’inventaire de la Cave, jamais saisie seule."],
  ["operations","mise_bouteille","label","Mise en bouteille"],
  ["operations","mise_bouteille","aide","Vin tranquille ou doux mis en bouteille : saisi dans l’onglet « Mise en bouteille » (lot fini, bouchage, DDM, contrôles)."],
  ["stades","stabilise","label","Vin stabilisé, prêt à la mise en bouteille ou au tirage"],
  ["stades","en_bouteille","label","Mis en bouteille"],
  ["stades","en_bouteille","court","En bouteille"]];
const TERMES_105_GROUPES = [['Tirage & bouteilles', 'Tirage & flacons']];
function flaconsMigrer105(out) {
  const s = out.settings || (out.settings = {}); if (s.termes105) return out; const ch = [];
  const lists = out.lists || {}; const D = { operations: DEFAULT_OPERATIONS(), stades: DEFAULT_STADES() };
  TERMES_105_ORIGINE.forEach(([liste, id, f, de]) => {
    const L = Array.isArray(lists[liste]) ? lists[liste] : null; if (!L) return; const i = L.findIndex((x) => x && x.id === id); const d = D[liste].find((x) => x.id === id); if (i < 0 || !d) return;
    const a = d[f] == null ? '' : d[f]; if (a === de || (L[i][f] == null ? '' : L[i][f]) !== de) return;
    if (f === 'label' && L.some((y, j) => j !== i && y && norm(y.label) === norm(a))) return; // un autre élément porte déjà ce nom : libellé gardé
    L[i] = { ...L[i], [f]: a }; ch.push({ cle: `lists.${liste}.${id}.${f}`, de, a });
  });
  const O = Array.isArray(lists.operations) ? lists.operations : [];
  TERMES_105_GROUPES.forEach(([de, a]) => O.forEach((x, i) => { if (x && x.groupe === de) { O[i] = { ...x, groupe: a }; ch.push({ cle: `lists.operations.${x.id}.groupe`, de, a }); } }));
  s.termes105 = { version: APP_VERSION, changements: ch };
  return out;
}
