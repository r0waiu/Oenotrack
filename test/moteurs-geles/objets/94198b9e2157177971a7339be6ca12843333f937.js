/* ============ PROFILS VITICOLES (0.33.0-alpha.1) : région (bassins français, pays) et types de vins produits ============
   Un profil propose des changements, présentés un par un dans une liste à cocher (aperçu) avant d'être appliqués :
   - onglets : Tirages, Cave et Dégorgement affichés si l'exploitation produit des vins effervescents, masqués sinon ;
   - opérations : celles des vins rouges et rosés (macération, délestage, écoulage, saignée) et le remuage, affichées ou masquées ;
   - stades : « En macération (cuvaison) » ajouté pour les rouges ;
   - listes : cépages et appellations de la région ajoutés ; fractions « goutte » et « presse » hors Champagne ; fractions champenoises
     (tailles, rebêche) retirées du formulaire de pressurage hors Champagne (gardées dans la liste) ;
   - pressoir (profil de pressurage), région (spécificités champenoises, villages champenois inutilisés masqués), échelle de classement ;
   - seuil réglementaire : enrichissement maximal de la zone viticole (règlement (UE) 1308/2013, annexe VIII, vérifié).
   Personnalisations jamais écrasées : rien n'est supprimé ni renommé ; une opération, une fraction ou un seuil réglés à la main ne
   changent pas (seuls ceux encore à leur valeur d'origine, ou déjà changés par un profil, sont proposés) ; seuls les éléments cochés
   sont appliqués. settings.profilViticole { region, types, le, par, ops: [ids changés], fractions: [ids changés], chaptalMax } :
   champs inconnus gardés ; settings.region (champagne | autre) reste celui que lisent les versions antérieures.
   0.57.0-alpha.1 : plusieurs vignobles, tous égaux (settings.profilViticole.regions ; `region` = le premier, lu par les versions
   antérieures) : cépages et appellations d'exemple de tous, spécificités champenoises dès que la Champagne en fait partie, opérations du
   Jura si le Jura en fait partie, enrichissement par défaut le plus strict ; le profil de pressurage et l'enrichissement d'un lot suivent
   l'origine de la vendange (16oj-vignobles-multi.js). */
const PROFIL_TYPES = [
  ['blanc', 'Vins tranquilles blancs'], ['rose', 'Vins tranquilles rosés'], ['rouge', 'Vins tranquilles rouges'],
  ['effervescent', 'Vins effervescents (méthode traditionnelle)'], ['ancestrale', 'Effervescents en méthode ancestrale (une seule fermentation, finie en flacons)'],
  ['doux', 'Vins moelleux, liquoreux, vins doux naturels et vins de liqueur'],
  ['cuve_close', 'Vins effervescents en cuve close (prise de mousse en cuve, mise isobarométrique)'], // 0.54.0-alpha.2
];
const PROFIL_RACCOURCIS = [
  { id: 'champagne', label: 'Champagne', region: 'champagne', types: ['effervescent', 'blanc'] },
  { id: 'cremant', label: 'Crémant + vins tranquilles', types: ['effervescent', 'blanc', 'rose', 'rouge'] },
  { id: 'tranquilles', label: 'Vins tranquilles', types: ['blanc', 'rose', 'rouge'] },
  { id: 'rouges', label: 'Vins rouges', types: ['rouge'] },
];
// cépages : [id, libellé] ; même id d'une région à l'autre pour un même cépage
const PROFIL_C = (s) => s.split('|').map((x) => x.split(':'));
// enrichMax : enrichissement maximal (% vol) de la zone viticole de l'UE (règlement (UE) 1308/2013, annexe VIII partie I A.2 : zone A 3,
// zone B 2, zones C 1,5 ; zones : appendice 1 de l'annexe VII ; vérifié le 27/11/2026) — hors UE : 0 (pas de valeur) ; +0,5 possible les
// années exceptionnelles (point A.3), sucrage à sec exclu dans certains départements du Sud (point B.3)
const PROFIL_REGIONS = [
  { id: 'champagne', nom: 'Champagne', pays: 'France', types: ['effervescent', 'blanc'], echelle: 'champagne', enrichMax: 2,
    cepages: PROFIL_C('chard:Chardonnay|pn:Pinot noir|pm:Meunier'), appellations: ['Champagne', 'Coteaux champenois', 'Rosé des Riceys'] },
  { id: 'alsace', nom: 'Alsace', pays: 'France', types: ['blanc', 'effervescent'], echelle: 'alsace', enrichMax: 2,
    cepages: PROFIL_C('riesling:Riesling|gewurztraminer:Gewurztraminer|pinot_gris:Pinot gris|pinot_blanc:Pinot blanc|muscat:Muscat|sylvaner:Sylvaner|pn:Pinot noir'), appellations: ['Alsace', 'Alsace grand cru', 'Crémant d’Alsace'] },
  { id: 'bourgogne', nom: 'Bourgogne', pays: 'France', types: ['blanc', 'rouge'], echelle: 'bourgogne', enrichMax: 1.5,
    cepages: PROFIL_C('chard:Chardonnay|pn:Pinot noir|aligote:Aligoté|gamay:Gamay'), appellations: ['Bourgogne', 'Bourgogne Aligoté', 'Chablis', 'Mâcon', 'Crémant de Bourgogne'] },
  { id: 'beaujolais', nom: 'Beaujolais', pays: 'France', types: ['rouge'], echelle: 'generique', enrichMax: 1.5,
    cepages: PROFIL_C('gamay:Gamay|chard:Chardonnay'), appellations: ['Beaujolais', 'Beaujolais-Villages', 'Morgon', 'Fleurie'] },
  { id: 'bordeaux', nom: 'Bordeaux', pays: 'France', types: ['rouge', 'blanc'], echelle: 'generique', // 0.47.0-alpha.2 : Saint-Émilion seulement par l'appellation (16oc)
    enrichMax: 1.5,
    cepages: PROFIL_C('merlot:Merlot|cab_sauv:Cabernet-Sauvignon|cab_franc:Cabernet franc|petit_verdot:Petit Verdot|malbec:Malbec (Côt)|sauvignon:Sauvignon blanc|semillon:Sémillon|muscadelle:Muscadelle'),
    appellations: ['Bordeaux', 'Bordeaux supérieur', 'Médoc', 'Saint-Émilion', 'Sauternes', 'Crémant de Bordeaux'] },
  { id: 'loire', nom: 'Val de Loire', pays: 'France', types: ['blanc', 'rouge', 'rose', 'effervescent'], echelle: 'generique', enrichMax: 2,
    cepages: PROFIL_C('chenin:Chenin|sauvignon:Sauvignon blanc|melon:Melon de Bourgogne|cab_franc:Cabernet franc|gamay:Gamay|grolleau:Grolleau'), appellations: ['Muscadet', 'Anjou', 'Saumur', 'Touraine', 'Vouvray', 'Sancerre', 'Crémant de Loire'] },
  { id: 'rhone', nom: 'Vallée du Rhône', pays: 'France', types: ['rouge', 'blanc'], echelle: 'generique', enrichMax: 1.5,
    cepages: PROFIL_C('syrah:Syrah|grenache:Grenache|mourvedre:Mourvèdre|cinsault:Cinsault|viognier:Viognier|marsanne:Marsanne|roussanne:Roussanne'), appellations: ['Côtes du Rhône', 'Côtes du Rhône Villages', 'Châteauneuf-du-Pape', 'Crozes-Hermitage', 'Clairette de Die'] },
  { id: 'languedoc', nom: 'Languedoc-Roussillon', pays: 'France', types: ['rouge', 'rose', 'blanc'], echelle: 'generique', enrichMax: 1.5,
    cepages: PROFIL_C('grenache:Grenache|syrah:Syrah|carignan:Carignan|mourvedre:Mourvèdre|cinsault:Cinsault|picpoul:Piquepoul|muscat:Muscat'), appellations: ['Languedoc', 'Corbières', 'Minervois', 'Picpoul de Pinet', 'Côtes du Roussillon', 'Crémant de Limoux', 'Banyuls'] },
  { id: 'provence', nom: 'Provence', pays: 'France', types: ['rose', 'rouge', 'blanc'], echelle: 'generique', enrichMax: 1.5,
    cepages: PROFIL_C('grenache:Grenache|cinsault:Cinsault|syrah:Syrah|mourvedre:Mourvèdre|rolle:Rolle (Vermentino)|tibouren:Tibouren'), appellations: ['Côtes de Provence', 'Coteaux d’Aix-en-Provence', 'Bandol', 'Cassis'] },
  { id: 'sud_ouest', nom: 'Sud-Ouest', pays: 'France', types: ['rouge', 'blanc'], echelle: 'generique', enrichMax: 1.5,
    cepages: PROFIL_C('malbec:Malbec (Côt)|tannat:Tannat|negrette:Négrette|fer_servadou:Fer Servadou|colombard:Colombard|gros_manseng:Gros Manseng|petit_manseng:Petit Manseng'), appellations: ['Cahors', 'Madiran', 'Jurançon', 'Gaillac', 'Bergerac'] },
  { id: 'jura_savoie', nom: 'Jura et Savoie', pays: 'France', types: ['blanc', 'rouge'], echelle: 'generique', enrichMax: 2,
    cepages: PROFIL_C('savagnin:Savagnin|chard:Chardonnay|poulsard:Poulsard|trousseau:Trousseau|pn:Pinot noir|jacquere:Jacquère|mondeuse:Mondeuse|altesse:Altesse'), appellations: ['Côtes du Jura', 'Arbois', 'Château-Chalon', 'Crémant du Jura', 'Savoie', 'Roussette de Savoie'] },
  // 0.46.0-alpha.2 : bassin Charentes-Cognac (Pineau des Charentes, IGP Charentais) ; zone viticole de l'UE à vérifier (C I supposée)
  { id: 'charentes', nom: 'Charentes', pays: 'France', types: ['blanc', 'doux'], echelle: 'generique', enrichMax: 1.5,
    cepages: PROFIL_C('ugni_blanc:Ugni blanc|colombard:Colombard|folle_blanche:Folle blanche|montils:Montils|merlot:Merlot|cab_sauv:Cabernet-Sauvignon|cab_franc:Cabernet franc'), appellations: ['Pineau des Charentes', 'Charentais'] },
  // 0.50.0-alpha.4 : Normandie (IGP Calvados, rangée en Val de Loire dans le relevé principal) ; cépages : le cahier des charges n'en fixe pas ; zone viticole de l'UE : voir enrichMax
  { id: 'normandie', nom: 'Normandie', pays: 'France', types: ['blanc', 'rose', 'rouge'], echelle: 'generique', enrichMax: 2, cepages: [], /* zone viticole B (1308/2013, appendice 1 de l'annexe VII : département non cité) — relevé du 28/11/2026 */ appellations: ['Calvados'] },
  { id: 'corse', nom: 'Corse', pays: 'France', types: ['rouge', 'rose', 'blanc'], echelle: 'generique', enrichMax: 1.5,
    cepages: PROFIL_C('nielluccio:Nielluccio|sciaccarellu:Sciaccarellu|rolle:Rolle (Vermentino)'), appellations: ['Corse', 'Patrimonio', 'Ajaccio'] },
  { id: 'italie', nom: 'Italie', pays: 'Étranger', types: ['rouge', 'blanc'], echelle: 'generique', enrichMax: 1.5,
    cepages: PROFIL_C('sangiovese:Sangiovese|nebbiolo:Nebbiolo|barbera:Barbera|montepulciano:Montepulciano|glera:Glera|pinot_gris:Pinot gris|trebbiano:Trebbiano'), appellations: ['Chianti', 'Barolo', 'Prosecco', 'Franciacorta'] },
  { id: 'espagne', nom: 'Espagne', pays: 'Étranger', types: ['rouge', 'blanc'], echelle: 'generique', enrichMax: 1.5,
    cepages: PROFIL_C('tempranillo:Tempranillo|grenache:Grenache|mourvedre:Mourvèdre|albarino:Albariño|verdejo:Verdejo|macabeo:Macabeo|xarello:Xarel·lo'), appellations: ['Rioja', 'Ribera del Duero', 'Rías Baixas', 'Cava'] },
  { id: 'portugal', nom: 'Portugal', pays: 'Étranger', types: ['rouge', 'blanc'], echelle: 'generique', enrichMax: 1.5,
    cepages: PROFIL_C('touriga_nacional:Touriga Nacional|touriga_franca:Touriga Franca|tempranillo:Tempranillo|baga:Baga|alvarinho:Alvarinho|arinto:Arinto'), appellations: ['Douro', 'Porto', 'Vinho Verde', 'Dão'] },
  { id: 'allemagne', nom: 'Allemagne', pays: 'Étranger', types: ['blanc', 'rouge'], echelle: 'generique', enrichMax: 3,
    cepages: PROFIL_C('riesling:Riesling|pn:Pinot noir|muller_thurgau:Müller-Thurgau|sylvaner:Sylvaner|pinot_gris:Pinot gris|dornfelder:Dornfelder'), appellations: ['Mosel', 'Rheingau', 'Pfalz', 'Sekt'] },
  { id: 'suisse', nom: 'Suisse', pays: 'Étranger', types: ['blanc', 'rouge'], echelle: 'generique', enrichMax: 0,
    cepages: PROFIL_C('chasselas:Chasselas|pn:Pinot noir|gamay:Gamay|merlot:Merlot|petite_arvine:Petite Arvine'), appellations: ['Valais', 'Vaud', 'Genève', 'Tessin'] },
  { id: 'autriche', nom: 'Autriche', pays: 'Étranger', types: ['blanc', 'rouge'], echelle: 'generique', enrichMax: 2,
    cepages: PROFIL_C('gruner:Grüner Veltliner|blaufrankisch:Blaufränkisch|zweigelt:Zweigelt|riesling:Riesling'), appellations: ['Wachau', 'Kamptal', 'Burgenland'] },
  { id: 'etats_unis', nom: 'États-Unis', pays: 'Étranger', types: ['rouge', 'blanc'], echelle: 'generique', enrichMax: 0,
    cepages: PROFIL_C('cab_sauv:Cabernet-Sauvignon|chard:Chardonnay|pn:Pinot noir|zinfandel:Zinfandel|merlot:Merlot'), appellations: ['Napa Valley', 'Sonoma County', 'Willamette Valley'] },
  { id: 'australie', nom: 'Australie', pays: 'Étranger', types: ['rouge', 'blanc'], echelle: 'generique', enrichMax: 0,
    cepages: PROFIL_C('syrah:Syrah (Shiraz)|chard:Chardonnay|cab_sauv:Cabernet-Sauvignon|riesling:Riesling|semillon:Sémillon'), appellations: ['Barossa Valley', 'Hunter Valley', 'Margaret River'] },
  { id: 'autre', nom: 'Autre région', pays: 'Autre', types: ['blanc', 'rouge'], echelle: '', enrichMax: 0, cepages: [], appellations: [] },
];
const profilRegionDef = (id) => PROFIL_REGIONS.find((r) => r.id === id) || null;
const profilViticole = (db) => {
  const s = ((db && db.settings) || {}).profilViticole || {};
  const region = profilRegionDef(s.region) ? s.region : (champenois(db) ? 'champagne' : 'autre');
  const types = Array.isArray(s.types) && s.types.length ? s.types.filter((t) => PROFIL_TYPES.some((x) => x[0] === t)) : (profilRegionDef(region) || {}).types || [];
  const regions = profilRegionsNorm(s.regions, region); // 0.57.0-alpha.1 : plusieurs vignobles (le premier reste dans `region`)
  return { ...s, region, regions, types, defini: !!profilRegionDef(s.region) };
};
// 0.57.0-alpha.1 : vignobles de l'exploitation (tous égaux) ; settings.profilViticole.regions, absent = [region] (versions antérieures)
function profilRegionsNorm(L, region) { const out = uniq((Array.isArray(L) ? L : []).filter((id) => profilRegionDef(id) && id !== 'autre')); if (region && !out.includes(region) && profilRegionDef(region)) out.unshift(region); return out.length ? out : [region || 'autre']; }
const profilRegions = (db) => profilViticole(db).regions;
const profilMulti = (db) => profilRegions(db).length > 1;
const profilAChampagne = (db) => profilRegions(db).includes('champagne');
// région(s) en argument (texte ou liste) → liste de régions connues, sans doublon
const profilRegionsArg = (r) => { const L = uniq((Array.isArray(r) ? r : [r]).filter((id) => profilRegionDef(id))); return L.length > 1 ? L.filter((id) => id !== 'autre') : L; };
// 0.57.0-alpha.1 : échelle des crus voulue — Champagne si elle fait partie des vignobles ; sinon celle que proposent les appellations de la
// liste (hiérarchie la plus fréquente parmi les échelles des crus connues) ; sinon celle du premier vignoble
function profilEchelleVoulue(db, RR) {
  if (RR.includes('champagne')) return 'champagne';
  const ids = ECHELLE_PRESETS.map((x) => x.id); const n = {};
  ((db && db.lists && db.lists.appellations) || []).forEach((a) => { if (!a || a.masque || typeof appEchelleProposee !== 'function') return; const h = a.echelle && ids.includes(a.echelle) ? a.echelle : appEchelleProposee(a, RR[0]); if (ids.includes(h) && h !== 'generique') n[h] = (n[h] || 0) + 1; });
  const best = Object.keys(n).sort((a, b) => n[b] - n[a])[0]; return best || (profilRegionDef(RR[0]) || {}).echelle || '';
}
// enrichissement maximal de plusieurs zones : la plus stricte (lot sans origine connue)
const profilEnrichMax = (RR) => { const L = RR.map((id) => (profilRegionDef(id) || {}).enrichMax).filter((x) => x > 0); return L.length ? Math.min(...L) : 0; };
const PROFIL_MODULES_MOUSSE = ['tirage', 'cave', 'degorgement'];
const PROFIL_MODULES_NOMS = { tirage: 'Tirages', cave: 'Cave', degorgement: 'Dégorgement', mise: 'Mise en flacons' };
// 0.50.0-alpha.2 : mise en bouteille des vins tranquilles et doux (onglet « Mise en bouteille »)
const PROFIL_TYPES_MISE = ['blanc', 'rose', 'rouge', 'doux', 'cuve_close']; // 0.54.0-alpha.2 : mise isobarométrique d'une cuve close
const profilVeutMise = (T) => (T || []).some((t) => PROFIL_TYPES_MISE.includes(t));
// opérations proposées selon les types de vins (0.46.0-alpha.1 : vins rouges et rosés, vins doux) et la région (élevage sous voile : Jura)
const PROFIL_OPS = { rouge: ['maceration', 'delestage', 'ecoulage', 'eraflage', 'mpf_froid', 'mac_carbonique', 'mac_semi_carbonique', 'thermovinification', 'flash_detente', 'pigeage', 'mfc', 'pressurage_marcs', 'micro_oxygenation'],
  rose: ['maceration', 'saignee', 'eraflage', 'mpf_froid'], mousse: ['remuage'], doux: ['arret_fermentation', 'mutage', 'cryoextraction', 'elevage_oxydatif'], jura: ['elevage_voile'], cuve_close: ['prise_mousse_cuve', 'suivi_cuve_close', 'arret_cuve_close'],
  // 0.113.0-alpha.1 (audit des opérations, lot 5) : blancs et rosés (avant fermentation) et tous les vins tranquilles (fermentation, élevage)
  blanc: ['mac_pelliculaire', 'stabulation', 'hyperoxygenation'], tranquille: ['refroidissement', 'reprise_fermentation', 'elevage_lies'] };
const profilVeutTranquille = (T) => (T || []).some((t) => ['blanc', 'rose', 'rouge', 'doux'].includes(t)); // 0.113.0-alpha.1
// 0.113.0-alpha.1 : un vignoble de Champagne seule ne reçoit pas d'office les opérations des blancs et des vins tranquilles du lot 5
// (pressurage de raisins entiers, vins clairs : l'exploitation les affiche dans le catalogue si elle s'en sert)
const profilChampagneSeul = (RR) => Array.isArray(RR) && RR.length > 0 && RR.every((r) => r === 'champagne');
const PROFIL_STADE_MACERATION = { id: 'maceration', label: 'En macération (cuvaison)', court: 'Macération', phase: 'ferm', role: '', couleur: '#8E2F45' };
const PROFIL_FRACTIONS = [{ id: 'goutte', label: 'Goutte', suffix: 'G', pressurage: true }, { id: 'presse', label: 'Presse', suffix: 'P', pressurage: true }];
const PROFIL_FRACTIONS_CHAMPAGNE = ['taille1', 'taille2', 'rebeche'];

// aperçu : les changements que le profil apporterait à cette base ({ id, groupe, label, avant, apres, aVerifier })
// 0.203.0-alpha.1 (audit L6b-08) : une appellation d'exemple du profil est-elle celle d'un vin produit ? (Crémant sans effervescent : non)
// lu par la configuration guidée seulement (16z) ; appellation inconnue du référentiel : oui
function profilAppellationProduite(RR, T, label) {
  const d = T.length ? RR.map((g) => appRefParNom(label, g)).find(Boolean) : null; return !d || appTypes(d).some((t) => T.includes(t));
}
function profilPlan(db, regionArg, types) {
  const RR = profilRegionsArg(regionArg); const region = RR[0]; const R0 = profilRegionDef(region); if (!R0) return [];
  // 0.57.0-alpha.1 : plusieurs vignobles — cépages de tous, enrichissement le plus strict, spécificités champenoises si la Champagne en est
  const R = { ...R0, cepages: uniq(RR.flatMap((id) => profilRegionDef(id).cepages.map((c) => c.join(':')))).map((x) => x.split(':')), appellations: uniq(RR.flatMap((id) => profilRegionDef(id).appellations)), enrichMax: profilEnrichMax(RR), echelle: profilEchelleVoulue(db, RR) };
  const T = (types || []).filter((t) => PROFIL_TYPES.some((x) => x[0] === t)); const pv = profilViticole(db); const out = [];
  const mousse = T.includes('effervescent') || T.includes('ancestrale'); const champ = RR.includes('champagne');
  const pousser = (id, groupe, label, avant, apres, x) => out.push({ id, groupe, label, avant, apres, ...(x || {}) });
  // onglets
  PROFIL_MODULES_MOUSSE.forEach((m) => { const on = moduleActif(db, m); if (on !== mousse) pousser(`module:${m}`, 'onglets', PROFIL_MODULES_NOMS[m], on ? 'affiché' : 'masqué', mousse ? 'affiché' : 'masqué'); });
  { const on = moduleActif(db, 'mise'); const veut = profilVeutMise(T); if (on !== veut) pousser('module:mise', 'onglets', PROFIL_MODULES_NOMS.mise, on ? 'affiché' : 'masqué', veut ? 'affiché' : 'masqué'); }
  // opérations
  const ops = opList(db); const defOps = DEFAULT_OPERATIONS(); const deja = Array.isArray(pv.ops) ? pv.ops : [];
  const cRose = typeof champagneRoseActif === 'function' && champagneRoseActif(db, RR); // 0.63.0-alpha.1 : Champagne rosé (assemblage et saignée) → vinification en rouge
  const voulues = uniq([...(T.includes('rouge') || cRose ? PROFIL_OPS.rouge : []), ...(T.includes('rose') || cRose ? PROFIL_OPS.rose : []), ...(mousse ? PROFIL_OPS.mousse : []), ...(T.includes('doux') ? PROFIL_OPS.doux : []), ...(RR.includes('jura_savoie') ? PROFIL_OPS.jura : []), ...(T.includes('cuve_close') ? PROFIL_OPS.cuve_close : []), ...((T.includes('blanc') || T.includes('rose')) && !profilChampagneSeul(RR) ? PROFIL_OPS.blanc : []), ...(profilVeutTranquille(T) && !profilChampagneSeul(RR) ? PROFIL_OPS.tranquille : [])]);
  uniq(Object.values(PROFIL_OPS).flat()).forEach((id) => {
    const o = ops.find((x) => x.id === id); const d = defOps.find((x) => x.id === id); if (!o || !d) return;
    const libre = !!o.masque === !!d.masque || deja.includes(id); // à sa valeur d'origine, ou déjà changée par un profil
    const veut = voulues.includes(id); if (!libre || !!o.masque === !veut) return;
    pousser(`op:${id}`, 'operations', o.label, o.masque ? 'masquée' : 'proposée', veut ? 'proposée' : 'masquée');
  });
  // stades
  if (T.includes('rouge') && !stadeList(db).some((s) => s.id === PROFIL_STADE_MACERATION.id)) pousser('stade:maceration', 'stades', PROFIL_STADE_MACERATION.label, '', 'ajouté');
  // cépages, appellations (ajoutés s'ils manquent ; rien n'est retiré ni renommé)
  const cep = (db.lists && db.lists.cepages) || []; const has = (L, id, label) => L.some((x) => x.id === id || norm(x.label) === norm(label));
  R.cepages.forEach(([id, label]) => { if (!has(cep, id, label)) pousser(`cepage:${id}`, 'cepages', label, '', 'ajouté'); });
  const app = (db.lists && db.lists.appellations) || [];
  R.appellations.forEach((a) => { if (!app.some((x) => norm(x.label) === norm(a))) pousser(`appellation:${a}`, 'appellations', a, '', 'ajoutée'); });
  // fractions
  const fr = fracList(db); const defFr = DEFAULT_FRACTIONS(); const dejaF = Array.isArray(pv.fractions) ? pv.fractions : [];
  if (!champ) PROFIL_FRACTIONS.forEach((f) => { if (!fr.some((x) => x.id === f.id)) pousser(`fraction:${f.id}`, 'fractions', f.label, '', 'ajoutée'); });
  PROFIL_FRACTIONS_CHAMPAGNE.forEach((id) => {
    const f = fr.find((x) => x.id === id); const d = defFr.find((x) => x.id === id); if (!f || !d) return;
    const libre = (f.pressurage !== false) === (d.pressurage !== false) || dejaF.includes(id); const veut = champ; // proposée au pressurage
    if (!libre || (f.pressurage !== false) === veut) return;
    pousser(`pressfrac:${id}`, 'fractions', f.label, f.pressurage !== false ? 'au pressurage' : 'hors pressurage', veut ? 'au pressurage' : 'hors pressurage');
  });
  // pressoir, région, échelle
  const profP = champ ? 'champagne' : (mousse && R.pays === 'France' ? 'cremant' : 'libre'); const pp = pressoirParams(db);
  if (pp.id !== profP) pousser('pressoir', 'pressoir', 'Profil de pressurage', (PRESSOIR_PROFILS[pp.id] || {}).nom || pp.id, PRESSOIR_PROFILS[profP].nom);
  if (champenois(db) !== champ) pousser('region', 'pressoir', 'Spécificités champenoises', champenois(db) ? 'activées' : 'désactivées', champ ? 'activées' : 'désactivées');
  if (!champ && champenois(db)) { const n = (db.crus || []).filter((c) => !c.custom && !c.masque && !cruUsage(db, c.id)).length; if (n) pousser('crus', 'pressoir', 'Villages champenois jamais utilisés', `${n} proposés`, 'masqués'); }
  if (R.echelle && ((db.settings || {}).echellePreset || 'champagne') !== R.echelle) {
    const p = ECHELLE_PRESETS.find((x) => x.id === R.echelle); const ids = p ? p.items.map((x) => x.id) : [];
    // 0.57.0-alpha.1 : seuls comptent les crus utilisés ou créés à la main et affichés (les autres gardent leur niveau pour l'échelle quittée)
    const perte = (db.crus || []).filter((c) => c.echelle && !ids.includes(c.echelle) && (cruUsage(db, c.id) || (db.parcelles || []).some((x) => x && x.cruId === c.id) || (c.custom && !c.aire && !c.masque))).length;
    if (p && !perte) pousser('echelle', 'pressoir', 'Échelle de classement', ((ECHELLE_PRESETS.find((x) => x.id === ((db.settings || {}).echellePreset || 'champagne')) || {}).nom) || '', p.nom);
  }
  // seuil de la zone viticole : enrichissement maximal (règlement (UE) 1308/2013), sauf s'il a été réglé à la main
  const st = (db.settings || {}); const libreE = !hasNum(st.chaptalMax) || (hasNum(pv.chaptalMax) && num(pv.chaptalMax) === num(st.chaptalMax));
  if (R.enrichMax > 0 && libreE && chaptalReglages(db).max !== R.enrichMax) pousser('chaptal', 'seuils', 'Enrichissement maximal', `+${fmt(chaptalReglages(db).max, 1)} % vol`, `+${fmt(R.enrichMax, 1)} % vol`, { aVerifier: true });
  // 0.47.0-alpha.2 : unités d'acidité selon le pays (France : g/L H₂SO₄ ; ailleurs : acide tartrique, acide acétique), paramètres encore inutilisés
  const au = profilAciditeUnites(db, R); if (au) pousser('acidite', 'analyses', 'Unités d’acidité (AT, acidité volatile)', au.avant, au.apres);
  return out;
}
// paramètres AT et acidité volatile à leur unité d'origine et sans analyse : unités du pays proposées
function profilAciditeUnites(db, R) {
  const cible = ACIDITE_UNITES[R.pays === 'France' || R.pays === 'Autre' ? 'france' : 'etranger']; const P = db.analysesParams || [];
  const ids = ['at', 'av'].filter((id) => { const p = P.find((x) => x.id === id); return p && Object.values(ACIDITE_UNITES).some((u) => u[id] === p.unite) && p.unite !== cible[id] && !(db.analyses || []).some((a) => a && a.valeurs && hasNum(a.valeurs[id])); });
  if (!ids.length) return null; const u = (id) => (P.find((x) => x.id === id) || {}).unite;
  return { ids, cible, avant: ids.map((id) => u(id)).join(' · '), apres: ids.map((id) => cible[id]).join(' · ') };
}
const PROFIL_GROUPES = [['onglets', 'Onglets'], ['operations', 'Opérations'], ['stades', 'Stades'], ['cepages', 'Cépages'], ['appellations', 'Appellations'], ['fractions', 'Fractions'], ['pressoir', 'Pressoir, région et classement'], ['seuils', 'Seuils indicatifs (à vérifier)'], ['analyses', 'Unités d’analyse']];
// application : seuls les changements cochés (ids) ; profil enregistré (région, types, date, auteur)
function profilAppliquer(db, regionArg, types, ids, uid) {
  const RR = profilRegionsArg(regionArg); const region = RR[0]; const R0 = profilRegionDef(region); if (!R0) return fail('Région inconnue.');
  const R = { ...R0, cepages: uniq(RR.flatMap((id) => profilRegionDef(id).cepages.map((c) => c.join(':')))).map((x) => x.split(':')), enrichMax: profilEnrichMax(RR), echelle: profilEchelleVoulue(db, RR) };
  const T = uniq((types || []).filter((t) => PROFIL_TYPES.some((x) => x[0] === t))); if (!T.length) return fail('Choisissez au moins un type de vin.');
  const plan = profilPlan(db, RR, T); const pris = plan.filter((x) => (ids == null ? true : ids.includes(x.id)));
  const pv = profilViticole(db); const opsCh = Array.isArray(pv.ops) ? [...pv.ops] : []; const frCh = Array.isArray(pv.fractions) ? [...pv.fractions] : [];
  const champ = RR.includes('champagne'); let chaptalMax = hasNum(pv.chaptalMax) ? pv.chaptalMax : undefined;
  const k = (x) => x.id.slice(x.id.indexOf(':') + 1); const p0 = clone(db.settings.pressoir || {});
  pris.forEach((x) => {
    if (x.id.startsWith('module:')) moduleActiver(db, k(x), x.apres === 'affiché', { profil: true });
    else if (x.id.startsWith('op:')) { const o = db.lists.operations.find((y) => y.id === k(x)); if (o) { o.masque = x.apres === 'masquée'; if (!opsCh.includes(o.id)) opsCh.push(o.id); } }
    else if (x.id === 'stade:maceration') db.lists.stades.push({ ...PROFIL_STADE_MACERATION });
    else if (x.id.startsWith('cepage:')) { const c = R.cepages.find((y) => y[0] === k(x)); db.lists.cepages.push({ id: c[0], label: c[1] }); }
    else if (x.id.startsWith('appellation:')) { if (!Array.isArray(db.lists.appellations)) db.lists.appellations = []; const r = typeof appRefParNom === 'function' ? appRefParNom(k(x), region) : null; // 0.50.0-alpha.4 : reliée au référentiel quand le nom y est
      db.lists.appellations.push({ id: nid(db, 'app'), label: k(x), ...(r ? { ref: { id: r.id, region: r.region, pays: r.pays, signe: r.signe, eu: r.eu } } : {}) }); }
    else if (x.id.startsWith('fraction:')) { if (!Array.isArray(db.lists.fractions) || !db.lists.fractions.length) db.lists.fractions = DEFAULT_FRACTIONS(); db.lists.fractions.push({ ...PROFIL_FRACTIONS.find((f) => f.id === k(x)) }); }
    else if (x.id.startsWith('pressfrac:')) { if (!Array.isArray(db.lists.fractions) || !db.lists.fractions.length) db.lists.fractions = DEFAULT_FRACTIONS(); const f = db.lists.fractions.find((y) => y.id === k(x)); if (f) { f.pressurage = x.apres === 'au pressurage'; if (!frCh.includes(f.id)) frCh.push(f.id); } }
    else if (x.id === 'region') regionSet(db, champ ? 'champagne' : 'autre', { crus: pris.some((y) => y.id === 'crus') });
    else if (x.id === 'crus' && !pris.some((y) => y.id === 'region')) (db.crus || []).forEach((c) => { if (!c.custom && !c.masque && !cruUsage(db, c.id)) { c.masque = true; c.masqueRegion = true; } });
    else if (x.id === 'echelle') echellePreset(db, R.echelle);
    else if (x.id === 'chaptal') { db.settings.chaptalMax = R.enrichMax; chaptalMax = R.enrichMax; }
    else if (x.id === 'acidite') { const au = profilAciditeUnites(db, R); if (au) au.ids.forEach((id) => { const p = db.analysesParams.find((y) => y.id === id); if (p) p.unite = au.cible[id]; }); }
  });
  // profil de pressurage en dernier (le changement de région le remet à sa valeur par défaut)
  // 0.50.0-alpha.1 : valeurs réglées d'un profil de pressurage gardées (valeursProfils) et reprises quand on y revient
  if (pris.some((x) => x.id === 'pressoir')) { const profP = champ ? 'champagne' : (T.some((t) => t === 'effervescent' || t === 'ancestrale') && R.pays === 'France' ? 'cremant' : 'libre'); const p = db.settings.pressoir || {};
    const prev = { ...(p0.valeursProfils || {}) }; if (p0.profil && p0.valeurs && Object.keys(p0.valeurs).length) prev[p0.profil] = p0.valeurs;
    db.settings.pressoir = { ...p, profil: profP, valeurs: p0.profil === profP ? (p0.valeurs || {}) : (prev[profP] || {}), ...(Object.keys(prev).length ? { valeursProfils: prev } : {}) }; }
  db.settings.profilViticole = { ...((db.settings || {}).profilViticole || {}), region, regions: RR, types: T, le: todayISO(), par: uid || '', ops: opsCh, fractions: frCh, ...(chaptalMax !== undefined ? { chaptalMax } : {}) };
  return okr({ n: pris.length });
}
