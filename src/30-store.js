/* ============ STORE : base, opérations, alertes, campagnes, persistance ============ */
// 0.48.0-alpha.1 : fail(message, { champ }) — le champ du formulaire en cause (facultatif) ; r.ok et r.msg inchangés
const fail = (msg, extra) => ({ ...(extra && typeof extra === 'object' ? extra : {}), ok: false, msg });
const okr = (extra) => ({ ok: true, ...(extra || {}) });

const DEFAULT_PARAMS = () => ([
  { id: 'tap', nom: 'TAP', unite: '% vol.', dec: 1 }, { id: 'tav', nom: 'TAV acquis', unite: '% vol.', dec: 1 }, { id: 'at', nom: 'AT', unite: 'g/L H₂SO₄', dec: 2 }, { id: 'ph', nom: 'pH', unite: '', dec: 2 }, // TAP : moûts ; TAV acquis : vins (0.47.0-alpha.2)
  { id: 'azote', nom: 'Azote assimilable', unite: 'mg/L', dec: 0 }, { id: 'so2t', nom: 'SO₂ total', unite: 'mg/L', dec: 0 }, { id: 'so2l', nom: 'SO₂ libre', unite: 'mg/L', dec: 0 },
  { id: 'dbase', nom: 'Densité vin de base', unite: '', dec: 4 }, { id: 'dmix', nom: 'Densité mixtion', unite: '', dec: 4 },
  ...SUIVI_PARAMS(),
]);
// suivi de vinification : fermentations (densité, température, sucres) et FML (acide malique), acidité volatile
const SUIVI_PARAMS = () => ([
  { id: 'densite', nom: 'Densité (masse volumique à 20 °C)', unite: 'g/mL', dec: 3 }, { id: 'temp', nom: 'Température', unite: '°C', dec: 1 }, { id: 'sucres', nom: 'Sucres (glucose + fructose)', unite: 'g/L', dec: 1 },
  { id: 'malique', nom: 'Acide malique', unite: 'g/L', dec: 2 }, { id: 'av', nom: 'Acidité volatile', unite: 'g/L H₂SO₄', dec: 2 },
]);
const SUIVI_MODELES = () => ([
  { id: 'm_ferm', nom: 'Suivi de fermentation', etape: 'Fermentation alcoolique', paramIds: ['densite', 'temp', 'sucres'] },
  { id: 'm_fml', nom: 'Contrôle FML', etape: 'Fermentation malolactique', paramIds: ['malique', 'av', 'ph'] },
]);
const DEFAULT_MODELES = () => ([
  { id: 'm_mout', nom: 'Moût', etape: 'Débourbage', paramIds: ['tap', 'at', 'ph', 'azote'] },
  { id: 'm_clair', nom: 'Vin clair', etape: 'Vinification', paramIds: ['tav', 'at', 'ph', 'so2t', 'so2l'] },
  { id: 'm_pretirage', nom: 'Pré-tirage', etape: 'Tirage', paramIds: ['tav', 'at', 'ph', 'so2t', 'dbase', 'dmix'] },
  ...SUIVI_MODELES(),
]);

function emptyDb(campNom) {
  const y = yearOf(todayISO()); const m = parseInt(todayISO().slice(5, 7), 10);
  const y0 = m >= 8 ? y : y - 1; // campagne : 1er août → 31 juillet
  const nom = campNom || `${y0}-${y0 + 1}`;
  return {
    app: APP_ID, schema: SCHEMA,
    meta: { seq: 0, opSeq: 0, creeLe: todayISO(), derniereExport: null, exemple: false, creeAvec: APP_VERSION, appVersion: APP_VERSION, versions: [APP_VERSION] },
    settings: { campagneActive: nom, coefSucre: COEF_SUCRE_DEFAUT, volBouteilleL: 0.75, objectifTirageGL: 24, siteActif: 'all', domaine: '', couleurDefaut: 'blanc', echelleNom: 'Échelle des crus', echellePreset: 'champagne', planHygieneDepuis: todayISO() },
    lists: DEFAULT_LISTS(),
    sites: [{ id: 'site1', nom: 'Cuverie principale', adresse: '', zones: [] }],
    crus: DEFAULT_CRUS(), parcelles: [], apporteurs: [], apparence: DEFAULT_APPARENCE(),
    campagnes: [{ id: nom, nom, debut: `${y0}-08-01`, fin: `${y0 + 1}-07-31`, figee: false, snapshot: null, ouverture: null }],
    contenants: [], lots: [], lotsFinis: [], ops: [], alertes: [],
    fournisseurs: [], produits: [], arrivages: [], regles: [],
    analyses: [], analysesParams: DEFAULT_PARAMS(), analysesModeles: DEFAULT_MODELES(),
    hygiene: [],
    entreprise: { nom: '', adresse: '', logo: '', logoW: 0, logoH: 0 },
    docs: [], previsions: [], fiches: [], modelesFiches: [],
    operateurs: [], // personnes qui réalisent les opérations (Paramètres › Société & opérateurs)
    utilisateurs: [], profils: [], audit: [], // identifiants, profils de droits, journal des accès (0.15.0-alpha.1 ; inactifs tant qu'on ne les active pas)
    baremes: [], // barèmes de jaugeage des cuves et des citernes (0.17.0-alpha.1)
    produitsHygiene: typeof hygEauProduit === 'function' ? [hygEauProduit()] : [], // 0.83.0-alpha.1 : l'eau, produit de base (16ch) ; produits de nettoyage et de désinfection : FDS, fiches techniques, emploi (0.18.0-alpha.1)
    formulaires: [], // formulaires d'opération personnalisés : champs affichés / masqués / obligatoires, champs personnalisés (0.16.0-alpha.1)
    journalPressoir: [], // journal du pressoir : validations, corrections et annulations des pesées et des marcs (0.24.0-alpha.1, ajout seul)
    // plans d'hygiène (0.26.0-alpha.1) : plan de nettoyage et de désinfection, plan de maintenance, interventions, non-conformités justifiées
    planNettoyage: PLAN_NETTOYAGE_MODELE(), planMaintenance: PLAN_MAINTENANCE_MODELE(), maintenance: [], hygieneAcquits: [], reglesFrequence: [], impressionsPlans: [], // 0.101.0-alpha.1 : mise en page des impressions des plans (16cba) ; 0.78.0-alpha.1 : règles de fréquence de l'exploitation (16ce)
  };
}

const dlFr0 = (d) => ((d && d.lists) || {}).fractions; // liste de fractions enregistrée dans la base d'origine
// 0.58.0-alpha.2 (audit, lot B) : éléments vides (null, texte à la place d'un objet) retirés des collections de premier niveau, des listes
// et des sous-listes connues des opérations — ce n'est pas une perte (rien n'y était lisible) ; les éléments touchés sont des copies
const NORM_COLLECTIONS = ['ticketsImprimes' /* 0.200.0-alpha.1 */, 'materielPrete' /* 0.199.0-alpha.1 */, 'journalPressoir', 'audits', 'catalogues', 'drmSorties', 'drmDeclarations' /* 0.198.0-alpha.1 */, 'drmHistorique' /* 0.203.0-alpha.1 */, 'drmCartons' /* 0.204.0-alpha.1 */, 'registresQuestions' /* 0.197.0-alpha.1 */, 'dossiersFacon' /* 0.193.0-alpha.1 */, 'declarationsAnnuelles' /* 0.192.0-alpha.1 */, 'bilansBio' /* 0.192.0-alpha.1 */, 'ecritures', 'ecrituresChaine' /* 0.191.0-alpha.1 */, 'blocages', 'rappels' /* 0.190.0-alpha.1 */, 'reglesMaintenance' /* 0.182.0-alpha.1 */, 'soleras' /* 0.176.0-alpha.1 */, 'mouvementsHygiene' /* 0.172.0-alpha.1 */, 'listesProduits' /* 0.167.0-alpha.1 */, 'plansCuverie' /* 0.164.0-alpha.1 */, 'plansLieux' /* 0.162.0-alpha.1 */, 'compteursReleves', 'fournisseursHygiene', 'fournisseursMaintenance', 'fournisseursDocs', 'caissesRefs', 'caissesMouvements', 'structureChoix' /* 0.200.0-alpha.1 */, 'tableauxReglages', 'conformiteEcarts', 'declarationsProduction', 'declarationsRecolte', 'contratsAchat', 'comptesMouvements', 'comptesAttributions', 'titresMouvement', 'rapportsTrace', 'journeeEcartes', 'campagnes', 'contenants', 'lots', 'lotsFinis', 'ops', 'alertes', 'fournisseurs', 'produits', 'arrivages', 'regles', 'analyses', 'analysesParams', 'analysesModeles', 'hygiene', 'sites', 'apporteurs', 'parcelles', 'crus', 'docs', 'previsions', 'fiches', 'modelesFiches', 'operateurs', 'utilisateurs', 'profils', 'formulaires', 'baremes', 'produitsHygiene', 'planNettoyage', 'planMaintenance', 'maintenance', 'hygieneAcquits',
  'habillages', 'chantiersTirage', 'chantiersMise', 'declarationsTirage', 'plansVinif', 'schemas', 'codifRegles', 'codifTables', 'regulStocks', 'produitsMaintenance', 'mouvementsMaintenance', 'reglesFrequence', 'auditArchives', 'degustations', 'fichesDegustation', 'assemblagesFictifs', 'impressionsPlans', 'emplacements', 'declarationsRemise', 'declarationsTransvasage', 'echantillons' /* 0.108.0-alpha.1 */,
  'audit', 'auditModeles', 'codifModelesExpl', 'drmProduits', 'drmRattachements', 'gardeJournal', 'plafonds' /* 0.203.0-alpha.1 (audit L1-12) */];
const NORM_SOUS_LISTES = ['entrees', 'fractions', 'sources', 'lignes', 'pertes', 'prepUses', 'charges', 'lots', 'partenaires', 'formats', 'fournitures', 'jaugesCuves'];
// 0.198.0-alpha.1 (audit T-04, T-10) : listes connues des autres collections — éléments vides retirés ; une liste illisible est mise de côté
// (« <champ>Illisible », rien n'est perdu) ; listes et valeurs sans lesquelles un écran s'arrête
const NORM_LISTES_DE = { dossiersFacon: ['lignes', 'retours', 'prestations'], titresMouvement: ['articles', 'opIds'], contratsAchat: ['avenants'], degustations: ['echantillons', 'degustateurs', 'evaluations'], assemblagesFictifs: ['parts'], lots: ['parentIds', 'sources', 'apports'], lotsFinis: ['prepIds', 'formats'], fiches: ['sources'], baremes: ['corrections', 'lignes'], catalogues: ['lignes'], produitsHygiene: ['revendications', 'pictos', 'epi'], plansLieux: ['formes'], chantiersTirage: ['cuvees'], ecritures: ['ch'], formulaires: ['perso'], apporteurs: ['crusDefaut'] };
const NORM_EXIGES = { degustations: ['echantillons', 'degustateurs'] };
const NORM_TEXTES = { produits: 'nom', produitsMaintenance: 'nom', produitsHygiene: 'nom', lots: 'code' };
function normCollections(out) {
  const change = (k, f) => { if (!Array.isArray(out[k])) return; let n = false; const L = out[k].map((x) => { if (!normObj(x)) return x; const y = f(x); if (y !== x) n = true; return y; }); if (n) out[k] = L; };
  NORM_COLLECTIONS.forEach((k) => { if (out[k] !== undefined && out[k] !== null && !Array.isArray(out[k])) { out[`${k}Illisible`] = out[k]; out[k] = []; } });
  Object.keys(NORM_LISTES_DE).forEach((k) => change(k, (x) => { let c = x; NORM_LISTES_DE[k].forEach((f) => { const v = x[f];
    if (Array.isArray(v)) { if (v.some((y) => y === null || y === undefined)) c = { ...c, [f]: v.filter((y) => y !== null && y !== undefined) }; }
    else if (v !== undefined && v !== null && v !== '') c = { ...c, [f]: [], [`${f}Illisible`]: v };
    else if ((NORM_EXIGES[k] || []).includes(f)) c = { ...c, [f]: [] }; }); return c; }));
  Object.keys(NORM_TEXTES).forEach((k) => change(k, (x) => (typeof x[NORM_TEXTES[k]] === 'string' ? x : { ...x, [NORM_TEXTES[k]]: x[NORM_TEXTES[k]] == null ? '' : String(x[NORM_TEXTES[k]]) })));
  change('analyses', (x) => (normObj(x.valeurs) ? x : { ...x, valeurs: {} }));
  return out;
}
const normObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
function normSansVides(out) {
  normCollections(out);
  NORM_COLLECTIONS.forEach((k) => { if (Array.isArray(out[k]) && out[k].some((x) => !normObj(x))) out[k] = out[k].filter(normObj); });
  if (normObj(out.lists)) Object.keys(out.lists).forEach((k) => { const L = out.lists[k]; if (Array.isArray(L) && L.some((x) => x === null || x === undefined)) out.lists[k] = L.filter((x) => x !== null && x !== undefined); });
  if (Array.isArray(out.ops)) out.ops = out.ops.map((o) => {
    let c = null; NORM_SOUS_LISTES.forEach((k) => { const L = o[k]; if (Array.isArray(L) && L.some((x) => !normObj(x))) { c = c || { ...o }; c[k] = L.filter(normObj); } });
    const E = (c || o).entrees; if (Array.isArray(E) && E.some((e) => Array.isArray(e.dests) && e.dests.some((x) => !normObj(x)))) { c = c || { ...o }; c.entrees = E.map((e) => (Array.isArray(e.dests) && e.dests.some((x) => !normObj(x)) ? { ...e, dests: e.dests.filter(normObj) } : e)); }
    return c || o;
  });
  return out;
}
function normalizeDb(d) {
  const e = emptyDb(); const old = (d.schema || 1) < 2; // sauvegardes de la v1 « Cuverie champenoise » : migration automatique
  const out = { ...e, ...d, meta: { ...e.meta, ...(d.meta || {}) }, settings: { ...e.settings, ...(d.settings || {}) }, lists: { ...e.lists, ...(d.lists || {}) } };
  ['campagnes', 'contenants', 'lots', 'lotsFinis', 'ops', 'alertes', 'fournisseurs', 'produits', 'arrivages', 'regles', 'analyses', 'analysesParams', 'analysesModeles', 'hygiene', 'sites', 'apporteurs', 'parcelles', 'docs', 'previsions', 'fiches', 'modelesFiches', 'operateurs', 'utilisateurs', 'profils', 'audit', 'formulaires', 'baremes', 'produitsHygiene', 'journalPressoir', 'planNettoyage', 'planMaintenance', 'maintenance', 'hygieneAcquits', 'reglesFrequence'].forEach((k) => { if (Array.isArray(out[k])) return; if (out[k]) out[`${k}Illisible`] = out[k]; /* 0.203.0-alpha.1 (audit L2-10) : gardé à part, comme pour les autres collections */ out[k] = e[k]; });
  normSansVides(out); // 0.58.0-alpha.2 : éléments vides (null) retirés des collections et des sous-listes connues (copies : la base reçue n'est pas modifiée)
  if (out.settings.charte === 'craie') out.settings.charte = 'oenotrack'; // « Craie & Champagne » est devenue la charte Œnotrack par défaut
  if (out.settings.charte && typeof CHARTES !== 'undefined' && !CHARTES.some((c) => c.id === out.settings.charte)) out.settings.charte = 'oenotrack';
  out.entreprise = { ...e.entreprise, ...(d.entreprise && typeof d.entreprise === 'object' ? d.entreprise : {}) };
  if (!Array.isArray(d.crus)) out.crus = DEFAULT_CRUS();
  if (!out.campagnes.length) out.campagnes = e.campagnes;
  if (!out.campagnes.find((c) => c.id === out.settings.campagneActive)) out.settings.campagneActive = out.campagnes[out.campagnes.length - 1].id;
  // listes : types de contenants (forme) et matières (couleur, finition)
  const dl = DEFAULT_LISTS(); const mergeList = (key, extra) => {
    // 0.58.0-alpha.2 : liste illisible (texte, objet) → valeurs par défaut ; éléments vides ignorés
    const cur = out.lists[key] = Array.isArray(out.lists[key]) ? out.lists[key].filter((x) => x && typeof x === 'object').map((x) => ({ ...x })) : dl[key].map((x) => ({ ...x }));
    if (old) dl[key].forEach((x) => { if (!cur.some((y) => y.id === x.id)) cur.push({ ...x }); });
    cur.forEach((x) => { const dflt = dl[key].find((y) => y.id === x.id); extra.forEach(([f, fb]) => { if (x[f] == null || x[f] === '') x[f] = dflt ? dflt[f] : fb; }); });
  };
  // 0.47.0-alpha.2 : une base sans liste de fractions enregistrée qui utilise la 2e taille (retirée des valeurs d'une base neuve) la retrouve
  if (!Array.isArray(dlFr0(d)) && (out.ops || []).some((o) => o && (o.fractionId === 'taille2' || (o.fractions || []).some((f) => f && f.fractionId === 'taille2') || (o.entrees || []).some((e) => e && e.fractionId === 'taille2')))) out.lists.fractions = [...(out.lists.fractions || []), { id: 'taille2', label: '2e taille', suffix: 'T2', pressurage: true }];
  mergeList('typesContenant', [['forme', 'cuve']]); if (typeof typeBelonAssurer === 'function') typeBelonAssurer(out); /* 0.97.0-alpha.1 : type « Belon », une fois (settings.typeBelon097) */ if (typeof degRecettesRestaurer === 'function') degRecettesRestaurer(out); /* 0.98.0-alpha.1 : recettes et doses des échantillons retrouvées */ mergeList('matieres', [['couleur', '#B9C4CC'], ['finition', 'lisse']]); mergeList('fractions', [['suffix', ''], ['pressurage', true]]);
  // entrées de moûts « v2 » (une cuve, fraction et revendication globales) → moûts par ligne avec destinations
  out.ops = out.ops.map((o) => {
    if (o.type !== 'entree_mout' || Array.isArray(o.lots)) return o;
    const { contenantId, lotId, portionId, lotSpec, fractionId, ...rest } = o; const sp = lotSpec || {};
    return { ...rest, millesime: o.millesime || sp.millesime || '', immat: o.immat || '',
      entrees: (o.entrees || []).map((e) => ({ compartiment: e.compartiment || '', millesime: e.millesime || o.millesime || sp.millesime || '', cepageId: e.cepageId, fractionId: e.fractionId || fractionId || '', cruId: e.cruId || '', qualifId: e.qualifId || sp.qualifId || 'conv', apporteurId: e.apporteurId || o.apporteurId || '', volL: num(e.volL), dests: [{ contenantId, volL: num(e.volL) }] })),
      lots: [{ contenantId, lotId, portionId, code: sp.code || '', designation: sp.designation || '' }] };
  });
  // sites & plan de cave
  out.sites = out.sites.map((s) => ({ zones: [], adresse: '', ...s, zones: Array.isArray(s.zones) ? s.zones : [] }));
  if (!out.sites.length) out.sites = e.sites;
  if (out.settings.siteActif !== 'all' && !out.sites.some((s) => s.id === out.settings.siteActif)) out.settings.siteActif = 'all';
  out.contenants = out.contenants.map((c) => ({ ...c, siteId: out.sites.some((s) => s.id === c.siteId) ? c.siteId : out.sites[0].id }));
  out.sites.forEach((s) => planAuto(out, s.id, true));
  // partage des partenaires des lots de moût recalculé (une version antérieure qui a réécrit l'entrée ne connaissait qu'un partenaire par compartiment)
  out.lots = (() => { const maj = {}; out.ops.forEach((o) => { if (!o || o.type !== 'entree_mout' || !(o.entreesExtra || []).some((x) => x && (x.apporteurs || []).length) && !(o.entrees || []).some((e) => e && (e.apporteurs || []).length)) return; moutLots(o).forEach((l) => { if (l.lotId) maj[l.lotId] = moutApporteursLot(o, l); }); });
    return Object.keys(maj).length ? out.lots.map((x) => (x && maj[x.id] && x.origine ? { ...x, origine: { ...x.origine, apporteurs: maj[x.id] } } : x)) : out.lots; })();
  // entrées de moûts réécrites par une version antérieure : la copie 0.14.0-alpha.1 des compartiments (entreesExtra) est gardée et l'opération
  // remarquée « 0.14.0-alpha.1 » pour que cette copie survive aussi à la modification suivante faite avec cette version
  out.ops = out.ops.map((o) => (o && o.type === 'entree_mout' && Array.isArray(o.entreesExtra) && o.entreesExtra.some((x) => x && Object.keys(x).length) && num(o.av) < 1004 ? { ...o, av: 1004 } : o));
  // documents joints à une opération à réaliser puis validée par une version antérieure : rattachés à l'opération réalisée
  out.docs = out.docs.map((x) => { if (!x || !x.cible || x.cible.type !== 'prev') return x; const p = out.previsions.find((y) => y.id === x.cible.id); return p && p.statut === 'realisee' && p.opId && out.ops.some((o) => o.id === p.opId) ? { ...x, cible: { type: 'op', id: p.opId } } : x; });
  // apparence
  const ap = d.apparence || {}; const da = DEFAULT_APPARENCE();
  out.apparence = { ...da, ...ap, cepageColors: { ...da.cepageColors, ...(ap.cepageColors || {}) }, qualifColors: { ...da.qualifColors, ...(ap.qualifColors || {}) }, echelleColors: { ...da.echelleColors, ...(ap.echelleColors || {}) }, melanges: Array.isArray(ap.melanges) ? ap.melanges : [] };
  // stades, couleurs du vin, échelle des crus (listes personnalisables) — bases antérieures : valeurs par défaut
  const dlists = d.lists || {};
  if (!Array.isArray(dlists.echelles) || !dlists.echelles.length) out.lists.echelles = DEFAULT_ECHELLES().map((x) => ({ ...x, couleur: (ap.echelleColors || {})[x.id] || x.couleur }));
  if (!Array.isArray(dlists.stades) || !dlists.stades.length) out.lists.stades = DEFAULT_STADES();
  if (!Array.isArray(dlists.couleursVin) || !dlists.couleursVin.length) out.lists.couleursVin = DEFAULT_COULEURS_VIN();
  // revendications (0.18.0-alpha.1) : bases antérieures → Conventionnel, BIO (FR-BIO-01 avant 0.45.0-alpha.1), Demeter avec leurs couleurs ; « conv » toujours en tête
  // 0.58.0-alpha.2 : revendication sans identifiant (base abîmée) gardée, avec un identifiant et masquée (elle était retirée)
  { const Q0 = Array.isArray(dlists.qualifs) ? dlists.qualifs.filter((x) => x && typeof x === 'object') : null; const sansId = Q0 ? Q0.filter((x) => !x.id) : [];
    const defs = () => DEFAULT_QUALIFS().map((x) => ({ ...x, couleur: (ap.qualifColors || {})[x.id] || x.couleur }));
    const base = !Q0 || !Q0.some((x) => x.id) ? defs() : Q0.filter((x) => x.id);
    const pris = new Set(base.map((x) => x.id)); const ajout = sansId.map((x) => { const b = 'q_' + (norm(String(x.label || x.code || '')).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 20) || 'sans_id'); let id = b; let k = 2; while (pris.has(id)) { id = `${b}_${k}`; k += 1; } pris.add(id); return { ...x, id, label: x.label || x.code || 'Revendication sans nom', masque: true }; });
    out.lists.qualifs = [...base, ...ajout]; if (Q0 && Q0.some((x) => x.id)) out.lists.qualifs = qualifList(out).map((x) => ({ ...x })); }
  out.lists.stades = out.lists.stades.map((x) => ({ phase: 'vin', role: '', ...x }));
  if (!out.settings.suiviV3) { // une seule fois : paramètres et modèles de suivi des fermentations
    out.analysesParams = out.analysesParams.slice(); out.analysesModeles = out.analysesModeles.slice(); // 0.58.0-alpha.2 : copies (la base reçue n'est pas modifiée)
    SUIVI_PARAMS().forEach((p) => { if (!out.analysesParams.some((x) => x.id === p.id)) out.analysesParams.push(p); });
    SUIVI_MODELES().forEach((m) => { if (!out.analysesModeles.some((x) => x.id === m.id)) out.analysesModeles.push(m); });
    if (!(out.lists.stades.find((x) => x.id === 'fin_fml') || {}).role && !out.lists.stades.some((x) => x.role === 'finfml')) { const f = out.lists.stades.find((x) => x.id === 'fin_fml'); if (f) f.role = 'finfml'; }
    out.settings.suiviV3 = true;
  }
  out.ops = out.ops.map((o) => (o.type === 'etape' && o.newType && !o.newStade ? { ...o, newStade: stadeFromType(o.newType) } : o));
  // 0.9.0-alpha.1 : nouveaux stades par défaut (vin soutiré, collé, filtré, sur pointes) insérés à leur place ; règles de mélange ; catalogue d'opérations
  if (!out.settings.stadesV9) {
    const D = DEFAULT_STADES(); D.forEach((x, i) => { if (out.lists.stades.some((y) => y.id === x.id)) return; let pos = -1; for (let j = i - 1; j >= 0 && pos < 0; j -= 1) pos = out.lists.stades.findIndex((y) => y.id === D[j].id); out.lists.stades.splice(pos + 1, 0, { phase: 'vin', role: '', ...x }); });
    if (!Array.isArray(dlists.stadesMelanges)) out.lists.stadesMelanges = DEFAULT_STADES_MELANGES();
    out.settings.stadesV9 = true;
  }
  if (!Array.isArray(out.lists.stadesMelanges)) out.lists.stadesMelanges = DEFAULT_STADES_MELANGES();
  // 0.50.0-alpha.2 : stade « Mis en bouteille » (vins tranquilles et doux) ajouté une fois à une base existante (retiré ensuite : pas remis)
  // 0.50.0-alpha.2 : nouvel onglet « Mise en bouteille » masqué une fois pour un profil défini sans vin tranquille ni doux (Champagne seul)
  if (!out.settings.moduleMise050) { const pv = out.settings.profilViticole || {}; if (Array.isArray(pv.types) && pv.types.length && !profilVeutMise(pv.types) && !(out.settings.modulesOff || []).includes('mise')) out.settings.modulesOff = [...(Array.isArray(out.settings.modulesOff) ? out.settings.modulesOff : []), 'mise']; out.settings.moduleMise050 = true; }
  if (!out.settings.stadeMise050) { if (!out.lists.stades.some((y) => y && (y.id === 'en_bouteille' || y.role === 'mise'))) out.lists.stades.push({ phase: 'bout', role: 'mise', ...DEFAULT_STADES().find((x) => x.id === 'en_bouteille') }); out.settings.stadeMise050 = true; }
  { const D = DEFAULT_OPERATIONS(); const cur = Array.isArray(dlists.operations) ? dlists.operations.filter((x) => x && x.id).map((x) => ({ ...x })) : [];
    D.forEach((x, i) => { if (cur.some((y) => y.id === x.id)) return; let pos = -1; for (let j = i - 1; j >= 0 && pos < 0; j -= 1) pos = cur.findIndex((y) => y.id === D[j].id); cur.splice(pos + 1, 0, { ...x }); });
    // opérations d'origine : les réglages de l'utilisateur priment, les nouveaux champs par défaut complètent ; comportement toujours d'origine
    out.lists.operations = cur.map((y) => { const x = D.find((z) => z.id === y.id); return x ? { ...x, ...y, base: x.base } : (y.base ? y : { ...y, base: 'suivi' }); });
    // libellé d'origine renommé (0.25.0-alpha.2) : « Apport vendange » → « Pesée de vendange » (un libellé choisi par l'utilisateur est gardé)
    out.lists.operations.forEach((y) => { if (y.id === 'apport' && y.label === 'Apport vendange') y.label = 'Pesée de vendange'; if (y.id === 'remontage' && y.label === 'Remontage / pigeage') y.label = 'Remontage'; if (y.id === 'reprise' && y.label === 'Reprise de stock') y.label = 'Reprise de stock (externes)'; }); } // 0.46.0-alpha.1 : pigeage séparé
  // compatibilité entre versions : les champs inconnus (créés par une version plus récente) sont conservés tels quels,
  // le marqueur de schéma ne redescend jamais, et la base garde la trace des versions qui l'ont ouverte
  out.app = APP_ID; out.schema = Math.max(SCHEMA, num(d.schema));
  const dm = d.meta || {}; const vs = Array.isArray(dm.versions) ? dm.versions.filter((x) => typeof x === 'string') : [];
  out.meta = { ...out.meta, creeAvec: dm.creeAvec || (old ? 'Cuverie champenoise' : vs[0] || '0.7.0-alpha.1 ou antérieure'), appVersion: APP_VERSION, versions: vs.includes(APP_VERSION) ? vs : [...vs, APP_VERSION].slice(-30) };
  if (typeof parcellesCadastreRapprocher === 'function') parcellesCadastreRapprocher(out); // 0.58.0-alpha.2 : parcelle déliée ou reliée par une version antérieure
  if (typeof plansVinifRevendicationsCompleter === 'function') plansVinifRevendicationsCompleter(out); // 0.58.0-alpha.1 : colonne d'une revendication ajoutée (après une synchronisation)
  if (typeof plansVinifConvertirSchemas === 'function') plansVinifConvertirSchemas(out); // 0.43.0-alpha.2 : schémas → variantes du plan de vinification (une fois)
  if (typeof refMigrerLabels === 'function') refMigrerLabels(out); // 0.43.0-alpha.1 : AVN → VMN (Vin Méthode Nature), bascule tracée
  bioMigrerLibelle(out); // 0.45.0-alpha.1 : nom d'exemple « FR-BIO-01 » → « BIO » (une fois, tracé dans settings.bioLibelle)
  if (typeof hygFrequencesMigrer === 'function') hygFrequencesMigrer(out); // 0.77.0-alpha.1 : fréquences structurées du plan de nettoyage (textes libres convertis une fois, tracé dans settings.frequences077)
  if (typeof hygEauAssurer === 'function') hygEauAssurer(out); // 0.83.0-alpha.1 : l'eau, produit de nettoyage de base (une fois, tracé dans settings.eauHygiene083)
  if (typeof nomsCasseMigrer === 'function') nomsCasseMigrer(out); // 0.76.0-alpha.1 : noms d'intrants, de produits et de fournisseurs tout en capitales mis en forme (une fois, tracé dans settings.nomsCasse076)
  if (typeof opsMigrer095 === 'function') opsMigrer095(out); // 0.95.0-alpha.2 : opérations renommées et reclassées (valeurs encore d'origine seulement, une fois, tracé dans settings.termes095)
  if (!out.settings.termes047) ['analysesParams', 'analysesModeles', 'planNettoyage', 'plansVinif', 'formulaires'].forEach((k) => { if (Array.isArray(out[k])) out[k] = clone(out[k]); }); // 0.198.0-alpha.1 (audit T-11) : la base reçue n'est pas modifiée
  if (!out.settings.termes047 && out.settings.tirageProfil && typeof out.settings.tirageProfil === 'object') out.settings.tirageProfil = { ...out.settings.tirageProfil };
  termesMigrer047(out); // 0.47.0-alpha.2 : libellés et coefficients d'origine corrigés (une fois, tracé dans settings.termes047 ; valeurs réglées gardées)
  if (typeof flaconsMigrer105 === 'function') flaconsMigrer105(out); // 0.105.0-alpha.1 : « flacons » à la place de « bouteilles » (valeurs encore d'origine, une fois, settings.termes105 ; après 0.47 et 0.95)
  if (typeof ops113Migrer === 'function') ops113Migrer(out); // 0.113.0-alpha.1 : pertes « Eau retirée », « Alcool retiré » et opérations du lot 5 utiles d'après le Vignoble (une fois, settings.ops113)
  if (typeof opsFusionMigrer131 === 'function') opsFusionMigrer131(out); // 0.131.0-alpha.1 : opérations fusionnées — libellés et aides des opérations gardées (une fois, settings.ops131)
  stades204Migrer(out); // 0.204.0-alpha.1 : stades « Vin muté » et « Sous voile », aides (une fois, settings.stades204)
  if (typeof ops117Migrer === 'function') ops117Migrer(out); // 0.117.0-alpha.1 : « Débourbage à froid » masqué une fois s'il n'a jamais servi (settings.ops117)
  if (typeof opsMigrer204 === 'function') opsMigrer204(out); // 0.204.0-alpha.1 : aide et couleurs de la saignée, phases de quelques opérations, opérations du Vignoble (une fois, settings.catalogue204)
  if (typeof fdListesAssurer === 'function') fdListesAssurer(out);
  if (typeof elemSuivre === 'function') elemSuivre(out); // 0.164.0-alpha.1 : éléments suivis par endroit
  if (typeof hygLocauxSuivre === 'function') hygLocauxSuivre(out); // 0.162.0-alpha.1 : nom des locaux créés depuis un site, une zone ou un emplacement
  if (typeof fdMarquesFichesAssurer === 'function') fdMarquesFichesAssurer(out);
  if (typeof fdFabricantsAssurer === 'function') fdFabricantsAssurer(out); // 0.154.0-alpha.1 : fabricant des produits relié à la fiche du même nom // 0.153.0-alpha.1 : marques sans fiche reçoivent leur fiche commune // 0.147.0-alpha.1 : fournisseurs tapés sur les produits d'hygiène et de maintenance repris dans leur liste (identifiant tiré du nom)
  repliCuveReparer(out); // 0.176.0-alpha.1 : repli d'une cuve corrigé par une version antérieure
  finisRepliAppliquer(out); // 0.196.0-alpha.1 : revendication d'un lot fini replié
  if (typeof repriseLotsReparer === 'function') repriseLotsReparer(out); // 0.73.0-alpha.1 : lots répartis corrigés par une version antérieure
  if (typeof transvasageApportsReparer === 'function') transvasageApportsReparer(out); // 0.165.0-alpha.1 : transvasage versé dans un lot fini existant
  if (typeof transvasageFinisReparer === 'function') transvasageFinisReparer(out); // 0.104.0-alpha.1 : lot fini d'un transvasage corrigé par une version antérieure
  if (typeof auditArchivesAppliquer === 'function') auditArchivesAppliquer(out); // 0.86.0-alpha.1 : entrées archivées (registre de l'appareil) retirées du journal
  if (typeof auditJournalReparer === 'function') auditJournalReparer(out); // 0.66.0-alpha.4 : n° en double du journal des accès (compteur revenu en arrière)
  idsSeqPlancher(out); // 0.66.0-alpha.4 : le compteur des identifiants ne redonne jamais un n° déjà pris
  syncConfig(out);
  return out;
}
/* 0.66.0-alpha.4 — compteur des identifiants (nid : préfixe + n° de meta.seq + étiquette de l'appareil) : après une restauration, la reprise
   d'un dossier ou la réunion du journal des accès, meta.seq pouvait être plus petit que des n° déjà donnés ; les éléments suivants
   reprenaient alors un identifiant déjà pris (journal des accès en double, signalé à chaque synchronisation comme « réécrit ailleurs »).
   Le compteur est relevé au plus grand n° des identifiants de la base (collections et listes) ; il ne descend jamais. */
const ID_SEQ_RE = /^[A-Za-z_]+(\d+)(?:-[a-z0-9]+)?$/;
function idsSeqMax(db) {
  let m = 0; const voir = (L) => { if (!Array.isArray(L)) return; for (const x of L) { if (!x || typeof x !== 'object' || typeof x.id !== 'string') continue; const r = ID_SEQ_RE.exec(x.id); if (r) { const n = +r[1]; if (n > m && n < 1e12) m = n; } } };
  Object.keys(db || {}).forEach((k) => { if (k !== 'meta') voir(db[k]); });
  // 0.150.0-alpha.1 : identifiants d'origine des listes personnalisables (« iso22000 ») jamais pris pour un n° tiré par le compteur
  const ORIG = new Set(typeof HYG_LISTES_DEF !== 'undefined' ? HYG_LISTES_DEF.flatMap((d) => (d.origine || []).map((x) => x[0])) : []);
  Object.keys((db && db.lists) || {}).forEach((k) => voir((Array.isArray(db.lists[k]) ? db.lists[k] : []).filter((x) => !(x && ORIG.has(x.id)))));
  return m;
}
function idsSeqPlancher(db) {
  if (!db || typeof db !== 'object') return db; db.meta = db.meta || {};
  const m = idsSeqMax(db); if (m > num(db.meta.seq)) db.meta.seq = m;
  return db;
}

/* ---------- persistance locale ---------- */
// 0.38.0-alpha.1 : la base est lue dans le coffre de l'appareil (33d-coffre.js : déchiffrée au démarrage, en clair en mémoire seulement) ;
// données écrites à côté par une version antérieure (enveloppe lue comme une base vide) : réunies sans base commune, rien n'est perdu
// 0.38.0-alpha.3 : la base de l'appareil l'emporte sur ces données (valeurs par défaut de la version antérieure), et chaque version
// écartée va au journal des conflits (reprenable) ; base présente mais illisible : jamais remplacée par l'exemple (voir loadDbIllisible)
const LOAD_SANS_NULS = (o) => { if (o && typeof o === 'object' && !Array.isArray(o)) Object.keys(o).forEach((k) => { if (Array.isArray(o[k]) && o[k].some((x) => x == null)) o[k] = o[k].filter((x) => x != null); }); return o; };
let _loadIllisible = false; // base présente mais illisible : la sauvegarde automatique est suspendue (rien n'est écrasé)
const loadDbIllisible = () => _loadIllisible;
const loadDbDebloquer = () => { _loadIllisible = false; }; // base remplacée volontairement (sauvegarde restaurée)
function loadDb() {
  let raw = null;
  try {
    raw = coffreLire(STORAGE_KEY);
    if (raw) {
      const j = JSON.parse(raw); const repares = baseReparations(j); /* 0.203.0-alpha.1 : dites à l'ouverture */ let db; try { db = normalizeDb(j); } catch (e) { db = normalizeDb(LOAD_SANS_NULS(j)); } // élément vide (null) dans une collection
      profils200Migrer(db); // 0.200.0-alpha.1 : profils « Quai / pesées », « Administratif » et « Qualité » (une fois, settings.profils200)
      const anc = _coffre.ancien;
      if (anc) {
        try {
          const fu = syncFusion(null, db, normalizeDb(LOAD_SANS_NULS(clone(anc))), { gagnant: 'appareil' }); const nd = normalizeDb(fu.db);
          if (fu.conflits.length) nd.meta.syncConflits = syncConflitsGarder([...fu.conflits.map((c) => ({ ...c, date: new Date().toISOString(), fichier: 'version antérieure sur cet appareil' })), ...((db.meta && db.meta.syncConflits) || [])]);
          _coffre.ancien = null; return { db: nd, fromStorage: true, reunie: true, repares };
        } catch (e) { /* base chiffrée seule */ }
      }
      return { db, fromStorage: true, repares };
    }
  } catch (e) { if (raw) { _loadIllisible = true; return { db: null, fromStorage: false, illisible: true }; } /* stockage indisponible */ }
  for (const k of OLD_STORAGE_KEYS) { // première ouverture d'Œnotrack : reprise automatique des données de « Cuverie champenoise »
    try { const raw = window.localStorage.getItem(k); if (raw) { const db = normalizeDb(JSON.parse(raw)); return { db, fromStorage: true, migrated: true }; } } catch (e) { /* ignoré */ }
  }
  return { db: null, fromStorage: false };
}
function saveDb(db) {
  if (_loadIllisible || ongletBloque()) return false; // base de l'appareil illisible : gardée telle quelle (voir loadDb) ; autre onglet actif (33e)
  try { return coffreEcrire(STORAGE_KEY, JSON.stringify(db)); } catch (e) { return false; }
}
function exportJSON(db) { return JSON.stringify(db, null, 2); }
function importJSON(text) {
  let d; try { d = JSON.parse(text); } catch (e) { throw new Error('Fichier illisible : ce n’est pas un JSON valide.'); }
  return importObj(d);
}
// Toute base Œnotrack (ou « Cuverie champenoise ») de n'importe quelle version : migrée vers la version courante, sans rien perdre
// 0.82.0-alpha.1 : opts.sansModeles (import d'une sauvegarde, remplacement total) — une sauvegarde d'avant les plans d'hygiène (0.26) ou
// d'avant la liste des locaux ne reçoit ni plan de nettoyage ou de maintenance modèle, ni équipements ou locaux types : seules ses données
function importObj(d, opts) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.ops) || !Array.isArray(d.lots) || !Array.isArray(d.contenants)) throw new Error('Ce fichier ne ressemble pas à une sauvegarde Œnotrack (opérations, lots ou contenants manquants).');
  if (d.app && d.app !== APP_ID && d.app !== 'cuverie-champenoise') throw new Error('Ce fichier provient d’une autre application.');
  if (opts && opts.sansModeles && (d.schema || 1) >= 2) {
    const c = { ...d }; BASE_PLANS_HYGIENE.forEach((k) => { if (!Array.isArray(c[k])) c[k] = []; });
    if (c.lists && typeof c.lists === 'object' && !Array.isArray(c.lists)) { const l = { ...c.lists }; BASE_LISTES_TYPES.forEach((k) => { if (!Array.isArray(l[k])) l[k] = []; }); c.lists = l; }
    return normalizeDb(c);
  }
  return normalizeDb(d);
}

/* ---------- unicité & usages ---------- */
const nameTaken = (arr, nom, selfId, key = 'nom') => arr.some((x) => x.id !== selfId && norm(x[key]).trim() === norm(nom).trim());
function listUsage(db, key, id) {
  switch (key) {
    case 'cepages': return db.ops.filter((o) => o.cepageId === id || (Array.isArray(o.complantation) && o.complantation.includes(id)) || (o.entrees || []).some((x) => x.cepageId === id)).length + (db.parcelles || []).filter((p) => p && Array.isArray(p.cepages) && p.cepages.includes(id)).length + db.lots.filter((l) => l.origine && l.origine.cepages && l.origine.cepages[id] != null).length;
    case 'matieres': return db.contenants.filter((c) => c.matiere === id).length;
    case 'typesContenant': return db.contenants.filter((c) => c.type === id).length;
    case 'typesPerte': return db.ops.filter((o) => (o.pertes || []).some((p) => p.typeId === id) || o.typeId === id).length;
    case 'methodesFiltration': return db.ops.filter((o) => o.methodeId === id).length;
    // 0.91.0-alpha.1 (audit M-M14) : aussi les lignes du plan de nettoyage qui le désignent, les opérations à réaliser, la maintenance (plan, interventions) et ses documents
    case 'equipements': return db.ops.filter((o) => opUtiliseEquip(o, id)).length + db.hygiene.filter((h) => hygVise(h, 'equipement', id)).length
      + (typeof refsPendantes === 'function' ? refsPendantes(db, 'equipement', id).total : 0)
      + (db.maintenance || []).filter((m) => m && m.equipementId === id).length + (db.planMaintenance || []).filter((x) => x && Array.isArray(x.equipementIds) && x.equipementIds.includes(id)).length
      + (db.docs || []).filter((d) => d && d.cible && d.cible.type === 'equipement' && d.cible.id === id).length
      + (db.compteursReleves || []).filter((x) => x && x.equipementId === id).length;
    // 0.57.0-alpha.1 : les lignes du modèle de plan de nettoyage encore intactes (modele: true) ne comptent pas : elles suivent la liste
    case 'actionsHygiene': return db.hygiene.filter((h) => hygActionsDe(h).includes(id)).length + (db.planNettoyage || []).filter((x) => x && !x.modele && x.actionId === id).length;
    case 'locaux': return db.hygiene.filter((h) => hygVise(h, 'local', [id, ...sousElements(db, id).map((l) => l.id)])).length + (db.planNettoyage || []).filter((x) => x && !x.modele && x.cible && x.cible.type === 'locaux' && (x.cible.ids || []).includes(id)).length;
    case 'fractions': return db.ops.filter((o) => o.fractionId === id || (o.fractions || []).some((f) => f.fractionId === id) || (o.type === 'entree_mout' && (o.entrees || []).some((e) => e.fractionId === id))).length + db.lots.filter((l) => l.fractionId === id && !db.ops.some((o) => o.id === l.opId)).length;
    case 'stades': return db.lots.filter((l) => l.stade === id).length + db.ops.filter((o) => o.stade === id || o.newStade === id).length + opList(db).filter((x) => x.stadeAuto && x.stadeAuto.actif && x.stadeAuto.stade === id).length;
    case 'couleursVin': return db.lots.filter((l) => l.couleur === id).length + db.ops.filter((o) => o.couleur === id || (o.entrees || []).some((e) => e.couleur === id)).length + (db.lotsFinis || []).filter((l) => l.couleur === id).length;
    case 'echelles': return db.crus.filter((c) => c.echelle === id).length + db.lots.filter((l) => l.origine && l.origine.echelle === id).length + db.ops.filter((o) => o.lotSpec && o.lotSpec.echelle === id).length;
    case 'qualifs': return qualifUsage(db, id);
    case 'appellations': return (db.parcelles || []).filter((p) => p && p.appellationId === id).length + (db.ops || []).filter((o) => o && ((o.type === 'apport' && o.pesee && o.pesee.appellationId === id) || (estVenteRaisins(o) && o.venteRaisins.appellationId === id) || (o.repli && o.repli.appellationId === id))).length; /* 0.176.0-alpha.1 : appellation de repli */ // 0.50.0-alpha.1 : parcelles rattachées ; 0.57.0-alpha.1 : pesées
    default: return 0;
  }
}

/* ---------- entités créées/mises à jour par une opération ---------- */
function upsert(arr, item) { const i = arr.findIndex((x) => x.id === item.id); if (i >= 0) arr[i] = { ...arr[i], ...item }; else arr.push(item); }

// 0.58.0-alpha.2 : ligne retrouvée par sa clé (fraction, cuve), sinon par sa place quand le nombre de lignes est inchangé (cuve corrigée :
// le lot et sa portion gardent leurs identifiants, les opérations suivantes les retrouvent) ; une ligne d'avant ne sert qu'une fois
function assignIdsLignes(L, A, cle) {
  const lignes = (L || []).filter((x) => x && typeof x === 'object'); const anc = ((A || [])).filter((x) => x && typeof x === 'object'); const pris = new Set();
  const trouve = lignes.map((l) => { const o = anc.find((x) => !pris.has(x) && x[cle] === l[cle]); if (o) pris.add(o); return o || null; });
  if (lignes.length === anc.length) { const libres = anc.filter((x) => !pris.has(x)); trouve.forEach((o, i) => { if (!o) trouve[i] = libres.shift() || null; }); } // lignes restantes appariées dans l'ordre
  return lignes.map((l, i) => ({ l, o: trouve[i] }));
}
function assignIds(db, op, old) {
  const keep = (k, p) => { op[k] = (old && old[k]) || nid(db, p); };
  switch (op.type) {
    case 'pressurage':
      keep('parentLotId', 'lot');
      op.fractions = assignIdsLignes(op.fractions, old && old.fractions, 'fractionId').map(({ l: f, o: of }) => ({ ...f, lotId: (of && of.lotId) || nid(db, 'lot'), portionId: (of && of.portionId) || nid(db, 'por') }));
      break;
    case 'debourbage': case 'soutirage': case 'transfert': keep('outPortionId', 'por'); break;
    case 'assemblage': keep('lotId', 'lot'); keep('outPortionId', 'por'); break;
    case 'tirage': keep('lotId', 'lot'); if (estMise(op)) keep('lotFiniId', 'fini'); break; // 0.50.0-alpha.2 : lot fini de la mise
    case 'preparation': keep('prepId', 'prep'); break;
    case 'degorgement': if (op.versFiniId) delete op.lotFiniId; else keep('lotFiniId', 'fini'); break; // 0.165.0-alpha.1 : transvasage versé dans un lot fini existant
    case 'reprise': if (!(op.lotPartage && op.lotId)) keep('lotId', 'lot'); if (op.contenantId) keep('portionId', 'por'); if (Array.isArray(op.flacons) && receptionFinis(receptionFlacons(op)).length) keep('lotFiniId', 'fini'); else delete op.lotFiniId; break; // 0.105.0-alpha.1 : lot fini des flacons dégorgés ou mis reçus // 0.73.0-alpha.1 : lot réparti (lotId de la première)
    case 'entree_mout': op.lots = assignIdsLignes(op.lots, old && old.lots, 'contenantId').map(({ l, o: ol }) => ({ ...l, lotId: (ol && ol.lotId) || nid(db, 'lot'), portionId: (ol && ol.portionId) || nid(db, 'por') })); break;
    default: break;
  }
}

// 0.198.0-alpha.1 (audit T-05) : opérations qui ne créent ni ne changent aucun lot — l'état n'est pas rejoué pour rien à chaque champ saisi
const OPS_SANS_LOT = ['apport', 'suivi', 'froid', 'intrant', 'filtration', 'jaugeage', 'transfert', 'soutirage', 'debourbage', 'sortie', 'casse', 'preparation', 'alimentation'];
function syncEntities(db, op) {
  if (OPS_SANS_LOT.includes(op.type)) return;
  const Rd = replay(db, op.date);
  const lq = (id) => (Rd.lots[id] || lotById(db, id) || {}).qualif || 'conv';
  if (op.type === 'pressurage') {
    const ps = op.parentSpec || {};
    const apports = (op.charges || []).map((c) => { const a = db.ops.find((o) => o.id === c.apportId); return a ? { apportId: a.id, cepageId: a.cepageId, ...(apportComplante(a) ? { complantation: apportCepages(a) } : {}), kg: num(c.kg), qualifId: a.qualifId, cruId: a.cruId || '', apporteurId: a.apporteurId || '', parcelleId: a.parcelleId || '' } : null; }).filter(Boolean);
    const vin = { stade: op.stade || stadeRole(db, 'entree') || 'mout', couleur: op.couleur || couleurDefaut(db) };
    upsert(db.lots, { id: op.parentLotId, code: ps.code, designation: ps.designation, millesime: ps.millesime, type: 'pressee', qualif: ps.qualifId, parentIds: [], sources: [], apports, opId: op.id, date: op.date, ...vin, ...(ps.codif ? { codif: ps.codif } : {}) });
    (op.fractions || []).forEach((f) => upsert(db.lots, { id: f.lotId, code: f.code, designation: `${ps.designation || ps.code} – ${fracLabel(db, f.fractionId)}`, millesime: ps.millesime, type: 'fraction', qualif: ps.qualifId, parentIds: [op.parentLotId], sources: [], fractionId: f.fractionId, opId: op.id, date: op.date, ...vin, ...(f.codif ? { codif: f.codif } : {}) }));
  }
  if (op.type === 'assemblage' || op.type === 'tirage') {
    const sp = op.lotSpec || {}; const srcs = (op.sources || []);
    const prepQ = (op.prepUses || []).map((u) => (Rd.preps[u.prepId] || {}).qualif).filter(Boolean);
    const qs = [...srcs.map((s) => lq(s.lotId)), ...(op.type === 'tirage' ? prepQ : [])];
    const q = qs.length ? minQualif(qs) : 'conv';
    const agg = {}; srcs.forEach((s) => { agg[s.lotId] = (agg[s.lotId] || 0) + num(s.volL); });
    const mise = estMise(op); const type = mise ? 'mise_bouteille' : op.type === 'tirage' ? 'cuvee_tirage' : (sp.type || 'assemblage');
    const srcL = Object.keys(agg).map((k) => Rd.lots[k] || lotById(db, k) || {});
    const stade = op.stade || (mise ? (stadeRole(db, 'mise') || 'en_bouteille') : op.type === 'tirage' ? stadeRole(db, 'tirage') : stadeAssemblage(db, srcL.map((l) => l.stade))) || 'assemble';
    upsert(db.lots, { id: op.lotId, code: sp.code, designation: sp.designation, millesime: sp.millesime, type, qualif: q, parentIds: Object.keys(agg), sources: Object.keys(agg).map((k) => ({ lotId: k, volL: r2(agg[k]) })), opId: op.id, date: op.date, stade, couleur: op.couleur || mixCouleur(db, srcL.map((l) => l.couleur)) || couleurDefaut(db), ...(sp.codif ? { codif: sp.codif } : {}), ...(sp.fractionId ? { fractionId: sp.fractionId } : {}) /* 0.53.0-alpha.1 : vin de goutte, vin de presse */, ...(op.mixtion ? { mixtion: true } : {}), ...(typeof sp.millesimeRevendique === 'boolean' ? { millesimeRevendique: sp.millesimeRevendique } : {}) /* 0.58.0-alpha.2 */ });
    // 0.50.0-alpha.2 : la mise en bouteille crée aussitôt le lot fini (habillage, mise en carton, DRM) ; même code que le lot de mise
    if (mise && op.lotFiniId) { const lo = db.lots.find((x) => x.id === op.lotId) || {}; const M = op.mise || {}; if (!db.lotsFinis) db.lotsFinis = [];
      upsert(db.lotsFinis, { id: op.lotFiniId, code: sp.code, designation: sp.designation, sourceLotId: op.lotId, date: op.date, nb: num(op.nbBouteilles), qualif: q, opId: op.id, couleur: lo.couleur || couleurDefaut(db), mise: true, ...(M.ddm ? { ddm: M.ddm } : {}), formats: tirageFormatsDe(op), volBouteilleL: num(op.volBouteilleL) || 0.75, ...(sp.codif ? { codif: sp.codif } : {}) }); }
  }
  if (op.type === 'reprise') {
    const sp = op.lotSpec || {};
    const FL = Array.isArray(op.flacons) && op.flacons.length && !(typeof estRemise === 'function' && estRemise(op)) ? receptionFlacons(op) : null; // 0.105.0-alpha.1 : réception de flacons
    const stade = op.stade || (FL ? receptionStadeLot(db, FL) : num(op.nbBouteilles) > 0 ? stadeRole(db, 'tirage') : stadeRole(db, 'clair')) || stadeFromType(sp.type);
    // 0.103.0-alpha.1 : remise en cercle — le lot créé descend des lots de bouteilles (lignée et composition lues par toutes les versions)
    const remS = typeof estRemise === 'function' && estRemise(op) ? remiseSources(op).filter((x) => x.lotId) : []; const remAgg = {}; remS.forEach((x) => { remAgg[x.lotId] = (remAgg[x.lotId] || 0) + num(x.nb) * (num(x.L) || 0.75); });
    upsert(db.lots, { id: op.lotId, code: sp.code, designation: sp.designation, millesime: sp.millesime, type: sp.type || 'vin_clair', qualif: sp.qualifId || 'conv', parentIds: Object.keys(remAgg), sources: Object.keys(remAgg).map((k) => ({ lotId: k, volL: r2(remAgg[k]) })), ...(remS.length ? { remiseCercle: true } : {}), origine: { cepages: sp.cepages || {}, crus: sp.crus || {}, echelle: sp.echelle || '', ...(op.apporteurId ? { apporteurs: { [op.apporteurId]: 1 } } : {}) }, opId: op.id, date: op.date, reprise: true, ...(sp.codif ? { codif: sp.codif } : {}), ...(sp.codeFournisseur ? { codeFournisseur: sp.codeFournisseur } : {}), stade, couleur: op.couleur || couleurDefaut(db) });
    // 0.73.0-alpha.1 : lot réparti dans plusieurs contenants — créé par la première opération ; les caractéristiques corrigées depuis
    // l'une d'elles sont recopiées dans les autres (elles restent identiques : une version antérieure qui recrée le lot le recrée à l'identique)
    // 0.105.0-alpha.1 : flacons dégorgés ou mis reçus → lot fini (même code que le lot), retiré quand la réception n'en a plus
    if (FL && op.lotFiniId) { const F = receptionFinis(FL); const e = receptionFiniEtat(FL); const n = receptionNb(F); const v = receptionVolL(F); const lo = db.lots.find((x) => x.id === op.lotId) || {}; if (!db.lotsFinis) db.lotsFinis = [];
      const av = db.lotsFinis.find((x) => x && x.id === op.lotFiniId) || {}; const FI = op.fini || {};
      upsert(db.lotsFinis, { ...av, id: op.lotFiniId, code: sp.code, designation: sp.designation, sourceLotId: op.lotId, date: op.date, nb: n, qualif: sp.qualifId || 'conv', opId: op.id, couleur: lo.couleur || op.couleur || couleurDefaut(db), formats: F.map((x) => ({ format: x.format, nb: x.nb, L: x.L })), volBouteilleL: n > 0 ? Math.round(v / n * 1e6) / 1e6 : 0.75, reception: true, stade: e === 'mis' ? stadeRole(db, 'mise') || 'en_bouteille' : stadeRole(db, 'degorgement') || 'degorge', ...(e === 'mis' ? { mise: true } : {}), ...(hasNum(FI.dosageGL) ? { dosageGL: num(FI.dosageGL) } : {}), ...(FI.ddm ? { ddm: FI.ddm } : {}), ...(sp.codif ? { codif: sp.codif } : {}) });
      const fx = db.lotsFinis.find((x) => x && x.id === op.lotFiniId); if (fx) { if (e !== 'mis') delete fx.mise; if (!hasNum(FI.dosageGL)) delete fx.dosageGL; if (!FI.ddm) delete fx.ddm; } }
    if (op.type === 'reprise' && !op.lotFiniId && Array.isArray(db.lotsFinis)) db.lotsFinis = db.lotsFinis.filter((x) => !(x && x.opId === op.id && x.reception));
    if (typeof repriseSoeurs === 'function') { const S = repriseSoeurs(db, op); if (op.lotPartage || S.length) { const lo = db.lots.find((l) => l.id === op.lotId); if (lo) lo.opId = op.lotPartage || op.id;
      S.forEach((o) => { o.lotSpec = clone(op.lotSpec || {}); if (op.apporteurId) o.apporteurId = op.apporteurId; else delete o.apporteurId; if (op.couleur) o.couleur = op.couleur; if (op.stade) o.stade = op.stade; if (op.categorie) o.categorie = op.categorie; else delete o.categorie; /* 0.204.0-alpha.1 */ }); } }
  }
  if (op.type === 'entree_mout') { // un lot « Moût » par cuve : mélange (au prorata des volumes) des moûts qui y sont versés
    const add = (m, k, v) => { m[k] = (m[k] || 0) + v; }; const keep = [];
    moutLots(op).forEach((l) => {
      const cep = {}, cru = {}, app = {}, fra = {}, qua = {}, mil = {}, par = {}, cf = {};
      l.parts.forEach((p) => { add(cf, `${p.e.cepageId || '?'}|${p.e.fractionId || '?'}`, p.vol); add(par, p.e.parcelleId || '?', p.vol); add(mil, String(p.e.millesime || op.millesime || yearOf(op.date)), p.vol); add(cep, p.e.cepageId, p.vol); add(cru, p.e.cruId || '?', p.vol);  add(fra, p.e.fractionId || '?', p.vol); add(qua, p.e.qualifId || 'conv', p.vol); });
      Object.assign(app, moutApporteursLot(op, l));
      const fr = Object.keys(fra).filter((k) => k !== '?');
      upsert(db.lots, { id: l.lotId, code: l.code, designation: l.designation || l.code, millesime: Object.keys(mil).sort().join(' + '), type: 'mout', qualif: minQualif(l.qualifs), parentIds: [], sources: [], origine: { cepages: cep, crus: cru, apporteurs: app, fractions: fra, qualifs: qua, millesimes: mil, parcelles: par, cepFrac: cf }, fractionId: fr.length === 1 ? fr[0] : '', contenantId: l.contenantId, opId: op.id, date: op.date, mout: true,
        stade: op.stade || stadeRole(db, 'entree') || 'mout', couleur: mixCouleur(db, l.parts.map((p) => p.e.couleur || op.couleur || couleurDefaut(db))) || couleurDefaut(db) });
      { const lc = (op.lots || []).find((x) => x.lotId === l.lotId); const lo = db.lots.find((x) => x.id === l.lotId); if (lo && lc && lc.codif) lo.codif = lc.codif; } // codification (0.41.0-alpha.1)
      keep.push(l.lotId);
    });
    db.lots = db.lots.filter((x) => !(x.opId === op.id && x.type === 'mout' && !keep.includes(x.id))); // cuve retirée de l'entrée : son lot disparaît
  }
  if (op.type === 'etape') codifEtapeAppliquer(db, op); // nouveau code au changement de stade (0.41.0-alpha.1)
  if (op.type === 'degorgement' && op.versFiniId && !op.lotFiniId && Array.isArray(db.lotsFinis)) db.lotsFinis = db.lotsFinis.filter((x) => !(x && x.opId === op.id)); // 0.165.0-alpha.1 : le transvasage n'a plus son propre lot fini
  if (op.type === 'degorgement' && op.lotFiniId) {
    const sp = op.lotFiniSpec || {};
    const prepQ = (op.prepUses || []).map((u) => (Rd.preps[u.prepId] || {}).qualif).filter(Boolean);
    const q = minQualif([lq(op.sourceLotId), ...prepQ]);
    if (!db.lotsFinis) db.lotsFinis = [];
    const fmL = op.format ? num(op.volBouteilleL) || (tirageFormat(op.format) || {}).L || 0 : 0; // 0.88.0-alpha.1 (audit M-M5) : format des bouteilles dégorgées
    const TF = estTransvasage(op) ? transvasageFormats(op) : []; const tn = sum(TF, (x) => x.nb); // 0.104.0-alpha.1 : transvasage — le lot fini reçoit les flacons d'arrivée
    upsert(db.lotsFinis, { id: op.lotFiniId, code: sp.code, designation: sp.designation, sourceLotId: op.sourceLotId, date: op.date, nb: tn > 0 ? tn : num(op.nb), qualif: q, dosageGL: sp.dosageGL, ...(tn > 0 ? { formats: TF, volBouteilleL: Math.round(sum(TF, (x) => x.nb * x.L) / tn * 1e6) / 1e6, transvasage: true } : fmL ? { formats: [{ format: op.format, nb: num(op.nb), L: fmL }], volBouteilleL: fmL } : {}), prepIds: (op.prepUses || []).map((u) => u.prepId), opId: op.id, couleur: (Rd.lots[op.sourceLotId] || {}).couleur || couleurDefaut(db), stade: estSansDegorgement(op) ? stadeRole(db, 'mise') || 'en_bouteille' : stadeRole(db, 'degorgement') || 'degorge', ...(estSansDegorgement(op) ? { sansDegorgement: true } : {}) /* 0.204.0-alpha.1 */, ...(sp.codif ? { codif: sp.codif } : {}), ...(typeof sp.millesimeRevendique === 'boolean' ? { millesimeRevendique: sp.millesimeRevendique } : {}) /* 0.58.0-alpha.2 */ });
  }
  if (op.type === 'degorgement' || op.type === 'reprise') finisApportsRecaler(db); // 0.165.0-alpha.1 : lots finis qui reçoivent des transvasages
}

/* ---------- alertes de déclassement ---------- */
const proposedQualif = (db, produitId, from) => { for (let r = rang(from) - 1; r >= 1; r--) { const q = QUALIFS.find((x) => x.rang === r); if (ruleAllows(db, produitId, q.id)) return q.id; } return 'conv'; };
const alKey = (a) => `${a.produitId || 'prep:' + a.prepId}|${a.lotId}`;
function refreshAlerts(db, op) {
  const vide = (L) => !(Array.isArray(L) && L.length); // 0.198.0-alpha.1 : un relevé ou un mouvement sans intrant n'a pas d'alerte à chercher
  if (['suivi', 'transfert', 'soutirage', 'debourbage', 'sortie', 'froid', 'filtration', 'jaugeage', 'apport'].includes(op.type) && vide(op.lignes) && vide(op.prepUses) && !(db.alertes || []).some((a) => a && a.opId === op.id)) return;
  const R = replay(db);
  const wanted = R.apps.filter((a) => a.opId === op.id && a.unauth && a.lotId);
  const wk = new Set(wanted.map(alKey));
  db.alertes = db.alertes.filter((al) => !(al.opId === op.id && al.statut === 'attente' && !wk.has(alKey(al))));
  wanted.forEach((a) => {
    if (db.alertes.some((al) => al.opId === op.id && alKey(al) === alKey(a))) return;
    const lot = R.lots[a.lotId]; const from = a.qualif || (lot && lot.qualif) || 'conv';
    const isPrep = a.kind === 'prep';
    const to = isPrep ? a.prepQualif : proposedQualif(db, a.produitId, from);
    if (rang(to) >= rang(from)) return;
    const pr = db.produits.find((p) => p.id === a.produitId); const prep = R.preps[a.prepId];
    db.alertes.push({ id: nid(db, 'al'), opId: op.id, date: op.date, lotId: a.lotId, contenantId: a.contenantId || null, produitId: a.produitId || null, prepId: isPrep ? a.prepId : null, kind: isPrep ? 'prep' : 'intrant', from, to, statut: 'attente', motif: isPrep ? `Préparation ${prep ? prep.code : ''} (${qLabel(to)}) ajoutée à un lot ${qLabel(from)}` : `${pr ? pr.nom : 'Intrant'} non autorisé en ${qLabel(from)}` });
  });
}
function propagate(db, lotId) {
  const R = replay(db);
  childrenOf(db, lotId).forEach((ch) => {
    const cur = R.lots[ch.id]; if (!cur) return;
    const srcQ = (ch.parentIds || []).map((p) => (R.lots[p] || {}).qualif).filter(Boolean);
    if (!srcQ.length) return; const exp = minQualif(srcQ);
    if (rang(cur.qualif) > rang(exp) && !db.alertes.some((a) => a.lotId === ch.id && a.kind === 'propagation' && a.statut === 'attente' && a.to === exp)) {
      db.alertes.push({ id: nid(db, 'al'), opId: ch.opId, date: todayISO(), lotId: ch.id, produitId: null, prepId: null, kind: 'propagation', from: cur.qualif, to: exp, statut: 'attente', motif: `Un lot d’origine (${(R.lots[lotId] || {}).code}) a été déclassé en ${qLabel(R.lots[lotId].qualif)}` });
    }
  });
}
function alertValidate(db, id, date, operateurs) {
  const a = db.alertes.find((x) => x.id === id); if (!a || a.statut !== 'attente') return fail('Alerte introuvable ou déjà traitée.');
  const par = operateursValides(db, operateurs); if (!par.length && (db.settings || {}).operateurObligatoire) return fail('Indiquez qui valide le déclassement (opérateur).');
  const d = date || todayISO(); const c = campOf(db, d);
  if (!c) return fail('Aucune campagne ne couvre la date de validation.');
  if (c.figee) return fail(`La campagne ${c.nom} est figée : rouvrez-la ou choisissez une autre date.`);
  const cur = (replay(db).lots[a.lotId] || {}).qualif;
  if (par.length) a.decidePar = par; else delete a.decidePar;
  if (cur && rang(cur) <= rang(a.to)) { a.statut = 'valide'; a.decidedOn = d; a.dejaFait = true; return okr(); }
  const op = { id: nid(db, 'op'), seq: ++db.meta.opSeq, type: 'declassement', date: d, lotId: a.lotId, qualifId: a.to, alerteId: a.id, notes: a.motif, av: APP_NUM, ...(par.length ? { operateurs: par } : {}) };
  db.ops.push(op); a.statut = 'valide'; a.decidedOn = d; a.decisionOpId = op.id;
  propagate(db, a.lotId);
  return okr();
}
function alertRefuse(db, id, operateurs) {
  const a = db.alertes.find((x) => x.id === id); if (!a || a.statut !== 'attente') return fail('Alerte introuvable ou déjà traitée.');
  const par = operateursValides(db, operateurs); if (!par.length && (db.settings || {}).operateurObligatoire) return fail('Indiquez qui refuse le déclassement (opérateur).');
  if (par.length) a.decidePar = par; else delete a.decidePar;
  a.statut = 'refuse'; a.decidedOn = todayISO(); return okr();
}

/* ---------- enregistrer / supprimer une opération ---------- */
// opts (0.24.0-alpha.1, pesées et marcs du registre du pressoir) : { motif (correction d'une saisie validée), par (utilisateur),
//   maintenant (heure de saisie, ISO), apercu (aperçu du formulaire : pas de motif exigé) }
// 0.58.0-alpha.2 (audit, lot B, choix validé « dépendances = confirmation ») : opts.forcer — une modification qui rend introuvable une portion,
//   une préparation, un apport ou un lot dont d'autres opérations ont besoin est refusée sans lui ({ confirmer: true, dependants }) ;
//   une opération saisie avec son heure prend sa place dans la journée (opSeqPour) ; une campagne postérieure figée bloque l'enregistrement
function opSave(db, spec, editingId, opts) {
  const old = editingId ? db.ops.find((o) => o && o.id === editingId) : null;
  if (!isoOK(spec.date)) return fail('Date invalide.', { champ: 'date' });
  const camp = campOf(db, spec.date);
  if (!camp) return fail('Aucune campagne ne couvre cette date. Créez-la dans Paramètres › Campagnes.', { champ: 'date' });
  if (camp.figee) return fail(`La campagne ${camp.nom} est figée : rouvrez-la pour enregistrer ou modifier une opération à cette date.`, { champ: 'date' });
  if (old && isLocked(db, old.date)) return fail('Cette opération appartient à une campagne figée.');
  // 0.204.0-alpha.1 : volume ajouté par un enrichissement — il suit son opération, jamais corrigé seul
  if (old && old.sousType === ENR_SOUS_TYPE) { const o0 = (db.ops || []).find((o) => o && o.recalageId === old.id); if (o0) return fail(`Cette opération a été créée par « ${opNom(o0)} » du ${fmtDate(o0.date)} : modifiez cette opération d’origine.`); }
  // 0.102.0-alpha.1 : une opération liée (transfert d'une filtration ou d'un assemblage réparti, lies récupérées) suit son opération d'origine
  if (old && typeof lieEst === 'function' && lieEst(old) && !(opts && opts.lieInterne)) { const o0 = lieOrigine(db, old); if (o0) return fail(`Cette opération a été créée par « ${opNom(o0)} » du ${fmtDate(o0.date)} : modifiez cette opération d’origine.`); }
  { const fg = campFigeeApres(db, old && old.date < spec.date ? old.date : spec.date); if (fg) return fail(`La campagne ${fg.nom}, postérieure, est figée : ses stocks dépendent de cette opération. Rouvrez-la d’abord (Paramètres › Campagnes).`, { champ: 'date' }); }
  // 0.70.0-alpha.1 : réunion en un seul lot au versement (choix de la saisie) — normalisée, n° saisis contrôlés avant tout changement
  // 0.104.0-alpha.1 : bouteilles écartées et liqueur par bouteille d'un dégorgement contrôlées ici aussi (refus sous le champ), liste vide retirée
  if (spec.type === 'degorgement' && typeof btEcartsNorm === 'function') {
    if (spec.ecartees !== undefined) { const en = btEcartsNorm(spec.ecartees); if (en.msg) return fail(en.msg, { champ: en.champ }); if (en.ecartees.length) spec.ecartees = en.ecartees; else delete spec.ecartees; }
    if (spec.liqueur !== undefined) { const ln = degLiqueurNorm(spec.liqueur || {}); if (ln.msg) return fail(ln.msg, { champ: ln.champ }); if (ln.liqueur) spec.liqueur = ln.liqueur; else delete spec.liqueur; }
  }
  if (spec.reunion !== undefined && typeof reunionNorm === 'function') { const rn = reunionNorm(spec.reunion); if (rn) spec.reunion = rn; else delete spec.reunion; }
  if (spec.reunion && typeof reunionCodesControle === 'function') { const m = reunionCodesControle(db, spec, old); if (m) return fail(m, { champ: 'reunion' }); }
  // 0.138.0-alpha.1 : compte du client (case du formulaire) — normalisé ; copie gardée pour tout remettre si le compte deviendrait négatif
  if (spec.compte !== undefined && typeof pcCompteNormOp === 'function') { const c = pcCompteNormOp(spec.compte); if (c) spec.compte = c; else delete spec.compte; }
  const sauveC = !(opts && opts.apercu) && typeof pcLieConcerne === 'function' && pcLieConcerne(db, 'op', spec, old) ? { ops: db.ops.slice(), lots: db.lots.slice(), lotsFinis: Array.isArray(db.lotsFinis) ? db.lotsFinis.slice() : db.lotsFinis, journalPressoir: Array.isArray(db.journalPressoir) ? db.journalPressoir.slice() : db.journalPressoir, cm: db.comptesMouvements, ca: db.comptesAttributions, seq: db.meta.opSeq } : null;
  const verifDep = !!(old && !(opts && (opts.forcer || opts.apercu)) && opCreeQuelqueChose(old));
  const Ravant = verifDep ? replay(db) : null; const sauve = verifDep ? { ops: db.ops.slice(), lots: db.lots.slice(), lotsFinis: Array.isArray(db.lotsFinis) ? db.lotsFinis.slice() : db.lotsFinis, journalPressoir: Array.isArray(db.journalPressoir) ? db.journalPressoir.slice() : db.journalPressoir } : null;
  // compatibilité : une opération créée par une version plus récente garde ses champs inconnus ; le n° de fiche est conservé
  // « av » = la version la plus récente dont l'opération porte des données : réécrite ici, elle garde ce marqueur pour que les champs
  // d'une version plus récente survivent aussi aux modifications suivantes (0.14.0-alpha.1)
  const neuf = old && num(old.av) > APP_NUM;
  // qui a saisi (et corrigé) l'opération : gardé quand on la modifie (la garde des droits ajoute « corrigée par »)
  // saisie groupée (0.29.0-alpha.1) : une opération corrigée seule reste dans son groupe
  const marques = {}; if (old) ['saisiPar', 'saisiLe', 'modifiePar', 'modifieLe', 'groupe', 'depassement', 'schema', 'ia', 'cuveAuto', 'reunion', 'complantation', 'lotPartage', 'inventaire', 'lie', 'envoi', 'repartition', 'titreId', 'compte', 'consommables', 'echantillonConserve', 'refDeclaration', 'blocages'].forEach((k) => { if (old[k] !== undefined && spec[k] === undefined) marques[k] = old[k]; });
  const seqH = opSeqPour(db, spec, old); // 0.58.0-alpha.2 : place dans la journée selon l'heure (sinon : celle d'avant, ou à la fin)
  // 0.88.0-alpha.1 (audit M-M2, choix validé « refuser ») : volume au-delà du stock d'une cuve, pertes plus grandes que le volume repris,
  // bouteilles dégorgées ou cassées au-delà de celles sur lattes → refus sous le champ (tolérance 0,5 L) ; pas pour un aperçu
  if (!(opts && opts.apercu) && typeof opVolumesControle === 'function') { const vc = opVolumesControle(db, spec, old, old ? seqH : (seqH === num(db.meta.opSeq) + 1 ? Infinity : seqH)); if (vc) return fail(vc.msg, { champ: vc.champ }); }
  const op = { ...(neuf ? old : {}), ...marques, ...spec, ...(old && old.ficheOrdre ? { ficheOrdre: old.ficheOrdre } : {}), id: old ? old.id : nid(db, 'op'), seq: old ? seqH : (seqH === num(db.meta.opSeq) + 1 ? ++db.meta.opSeq : seqH), av: neuf ? num(old.av) : APP_NUM };
  if (Array.isArray(op.complantation) && !op.complantation.length) delete op.complantation; // 0.71.0-alpha.1 : complantation retirée par le formulaire de pesée
  { const dc = !op.lie && typeof distControle === 'function' ? distControle(db, op) : null; if (dc) return fail(dc.msg, { champ: dc.champ }); distSpecNorm(op); } // 0.170.0-alpha.1 : dépôts envoyés directement en distillerie
  if (spec.consommables !== undefined) { const c = consoNorm(db, consoPossible(op.type) ? spec.consommables : [], old && old.consommables); if (c.msg) return fail(c.msg, { champ: c.champ }); if (c.lignes.length) op.consommables = c.lignes; else delete op.consommables; } // 0.182.0-alpha.1 : colles, encres… d'un tirage ou d'une mise
  // 0.102.0-alpha.1 : destination d'une filtration ou d'un froid, autres cuves d'un assemblage — normalisées (null ou liste vide = retirées)
  if (typeof lieEnvoiNorm === 'function') { if (op.envoi !== undefined) { const e = lieEnvoiNorm(op.envoi); if (e) op.envoi = e; else delete op.envoi; } if (op.repartition !== undefined) { const L = Array.isArray(op.repartition) && op.repartition.length > LIE_REPARTITION_MAX ? op.repartition : lieRepartitionNorm(op.repartition); if (L.length) op.repartition = L; else delete op.repartition; } }
  if (spec.ia !== undefined) { const t = typeof iaTraceNorm === 'function' ? iaTraceNorm(spec.ia) : null; if (t) op.ia = t; else delete op.ia; } // 0.49.0-alpha.1 : proposé par l'IA, relu et validé
  // registre des pesées et carnet de pressoir : n° continu, données gardées, motif exigé pour corriger une saisie validée (journal)
  const rg = registreAvantEnregistrer(db, old, op, opts); if (!rg.ok) return rg;
  if (op.type === 'entree_mout') { const ex = entreesExtraDe(op.entrees); if (ex) op.entreesExtra = ex; else if (!neuf) delete op.entreesExtra; }
  assignIds(db, op, old);
  if (old) db.ops[db.ops.indexOf(old)] = op; else db.ops.push(op);
  syncEntities(db, op);
  // 0.204.0-alpha.1 (audit L4-01) : volume du sucre ou du MCR ajouté à la cuve par un jaugeage lié, juste après l'enrichissement
  const enrV = enrVolAppliquer(db, op, old);
  // 0.64.0-alpha.1 : lots de cuve automatiques — mélanges de l'opération recalculés (avant le contrôle des dépendances : un mélange retiré
  // dont d'autres opérations dépendent demande confirmation, comme une fraction retirée)
  const cuveAuto = typeof cuveAutoAppliquer === 'function' ? cuveAutoAppliquer(db, op) : null;
  // 0.102.0-alpha.1 : opérations liées (transfert après une filtration ou un froid, répartition d'un assemblage, lies récupérées) recréées avec leur origine
  const sauveL = !sauve && typeof liesDemandes === 'function' && (liesDemandes(op).n || liesDe(db, op.id).length) ? { ops: db.ops.slice(), lots: db.lots.slice() } : null;
  const liesR = typeof liesAppliquer === 'function' ? liesAppliquer(db, op) : null;
  if (liesR && !liesR.ok) { const sv = sauve || sauveL; if (sv) { db.ops = sv.ops; db.lots = sv.lots; if (sauve) { db.lotsFinis = sauve.lotsFinis; db.journalPressoir = sauve.journalPressoir; } } if (!old) db.ops = db.ops.filter((o) => o !== op); return liesR; }
  if ((old || enrV) && typeof cuveAutoRecaler === 'function') cuveAutoRecaler(db, old && (old.date < op.date || (old.date === op.date && num(old.seq) < num(op.seq))) ? old : op); // mélanges suivants recalés sur les volumes réels
  if (verifDep) { // 0.58.0-alpha.2 : dépendants cassés → refus (rien n'est changé), sauf confirmation (opts.forcer)
    const dependants = opDependantsCasses(db, Ravant, replay(db), op.id);
    if (dependants.length) { db.ops = sauve.ops; db.lots = sauve.lots; db.lotsFinis = sauve.lotsFinis; db.journalPressoir = sauve.journalPressoir;
      return fail(`Cette modification touche ${dependants.length} opération(s) qui en dépendent (${dependants.slice(0, 3).map((x) => `${x.nom} du ${fmtDate(x.date)}`).join(', ')}${dependants.length > 3 ? '…' : ''}) : confirmez pour l’enregistrer quand même.`, { confirmer: true, dependants }); }
  }
  if (sauveC) { // 0.138.0-alpha.1 : mouvements du compte du client créés, corrigés ou retirés avec l'opération
    const rc = pcLieAppliquer(db, 'op', op, { nouveau: !old, uid: (old && old.saisiPar) || '' });
    if (!rc.ok) { db.ops = sauveC.ops; db.lots = sauveC.lots; db.lotsFinis = sauveC.lotsFinis; db.journalPressoir = sauveC.journalPressoir; db.comptesMouvements = sauveC.cm; db.comptesAttributions = sauveC.ca; db.meta.opSeq = sauveC.seq; return rc; }
  }
  refreshAlerts(db, op); finisRepliAppliquer(db);
  const lies = (liesR && liesR.lies) || []; if (liesR && (liesR.plans || []).length) { const ca = cuveAuto || { plans: [], ignores: [] }; return okr({ op, cuveAuto: { plans: [...ca.plans, ...liesR.plans], ignores: ca.ignores || [] }, lies }); }
  return okr({ op, ...(cuveAuto && (cuveAuto.plans.length || cuveAuto.ignores.length) ? { cuveAuto } : {}), ...(lies.length ? { lies } : {}) });
}
// 0.58.0-alpha.2 : l'opération crée-t-elle des lots, portions, préparations, lots finis ou apports dont d'autres peuvent dépendre ?
const opCreeQuelqueChose = (op) => { const c = opCreates(op); return !!(c.lots.length || c.portions.length || c.preps.length || c.finis.length || c.apports.length); };
// opérations (autres que opId) qui reçoivent un nouvel avertissement « introuvable » entre deux rejeux : [{ id, type, date, nom, msg }]
function opDependantsCasses(db, Ravant, Rapres, opId) {
  const n = (L) => (L || []).filter((m) => /introuvable/i.test(String(m))).length; const out = [];
  Object.keys((Rapres && Rapres.warn) || {}).forEach((id) => {
    if (id === opId || n(Rapres.warn[id]) <= n(((Ravant && Ravant.warn) || {})[id])) return;
    const o = (db.ops || []).find((x) => x && x.id === id); if (!o) return;
    out.push({ id, type: o.type, date: o.date, seq: o.seq, nom: opNom(o), msg: (Rapres.warn[id] || []).find((m) => /introuvable/i.test(String(m))) || '' });
  });
  return out.sort(byDate);
}
// campagne figée qui commence après cette date (ses stocks d'ouverture et de clôture en dépendent)
const campFigeeApres = (db, date) => (db.campagnes || []).filter((c) => c && c.figee && c.debut > date).sort((a, b) => (a.debut < b.debut ? -1 : 1))[0] || null;
// 0.58.0-alpha.2 : ce que la suppression d'une opération laisse rattaché à ses lots (analyses, documents, prévisions, cuvées prévues) ;
// rien n'est effacé : la suppression les demande confirmées (opDelete(…, { forcer: true }))
function opSupprimerLiens(db, op) {
  if (!op) return []; const made = opCreates(op); const lots = new Set(made.lots.filter(Boolean)); const por = new Set(made.portions.filter(Boolean)); const fin = new Set(made.finis.filter(Boolean));
  // 0.198.0-alpha.1 (audit T-08) : titre de mouvement et déclarations déposés qui citent l'opération, même quand elle ne crée aucun lot
  const out = []; const depose = (coll, ok, type) => (Array.isArray(db[coll]) ? db[coll] : []).forEach((x) => { if (x && x.statut && x.statut !== 'brouillon' && ok(x)) out.push({ type, id: x.id, date: x.deposeLe || x.date || '', lot: '', nom: x.numero || '' }); });
  depose('titresMouvement', (x) => (Array.isArray(x.opIds) && x.opIds.includes(op.id)) || (op.titreId && x.id === op.titreId), 'titre');
  depose('declarationsRemise', (x) => x.opId === op.id || (op.remise && op.remise.declarationId === x.id), 'declaration'); depose('declarationsTransvasage', (x) => Array.isArray(x.opIds) && x.opIds.includes(op.id), 'declaration'); depose('declarationsTirage', (x) => Array.isArray(x.opIds) && x.opIds.includes(op.id), 'declaration');
  if (!lots.size && !por.size && !fin.size) return out;
  const code = (id) => ((db.lots || []).find((l) => l && l.id === id) || (db.lotsFinis || []).find((l) => l && l.id === id) || {}).code || '';
  (Array.isArray(db.blocages) ? db.blocages : []).forEach((b) => { if (b && !b.leveLe && ((b.kind === 'lot' && lots.has(b.cibleId)) || (b.kind === 'fini' && fin.has(b.cibleId)))) out.push({ type: 'blocage', id: b.id, date: String(b.le || '').slice(0, 10), lot: code(b.cibleId), nom: b.motif || '' }); });
  (Array.isArray(db.echantillons) ? db.echantillons : []).forEach((x) => { if (x && x.statut !== 'annule' && lots.has(x.lotId)) out.push({ type: 'echantillon', id: x.id, date: x.date || '', lot: code(x.lotId), nom: x.code || '' }); });
  (db.analyses || []).forEach((a) => { if (a && (lots.has(a.lotId) || fin.has(a.lotId) || fin.has(a.lotFiniId))) out.push({ type: 'analyse', id: a.id, date: a.date || '', lot: code(a.lotId || a.lotFiniId) }); });
  (db.docs || []).forEach((x) => { const c = x && x.cible; if (c && ((c.type === 'lot' && lots.has(c.id)) || (c.type === 'fini' && fin.has(c.id)))) out.push({ type: 'document', id: x.id, date: String(x.le || x.date || '').slice(0, 10), lot: code(c.id), nom: (typeof docNom === 'function' ? docNom(x) : x.nom) || '' }); });
  (db.previsions || []).forEach((p) => { if (p && p.statut !== 'realisee' && (lots.has(p.lotId) || por.has(p.portionId) || (p.f && (por.has(p.f.portionId) || lots.has(p.f.lotId))))) out.push({ type: 'prevision', id: p.id, date: p.date || '', lot: code(p.lotId) }); });
  (db.chantiersTirage || []).forEach((ch) => (ch && Array.isArray(ch.cuvees) ? ch.cuvees : []).forEach((cv) => { if (cv && (cv.sources || []).some((x) => x && (lots.has(x.lotId) || por.has(x.portionId)))) out.push({ type: 'cuvee', id: cv.id, date: ch.dateDebut || '', lot: '', nom: `${cv.nom || cv.id} (${ch.numero || ch.nom || ''})` }); }));
  return out;
}
const OP_LIEN_NOMS = { analyse: 'Analyse', document: 'Document', prevision: 'Opération à réaliser', cuvee: 'Cuvée prévue', titre: 'Titre de mouvement', declaration: 'Déclaration déposée', blocage: 'Lot bloqué', echantillon: 'Échantillon codé' };
const opLienTexte = (x) => `${OP_LIEN_NOMS[x.type] || x.type}${x.nom ? ` « ${x.nom} »` : ''}${x.lot ? ` — lot ${x.lot}` : ''}${x.date ? ` (${fmtDate(x.date)})` : ''}`;
// opts (0.24.0-alpha.1) : { motif, par } — annulation d'une pesée ou d'un marc validé (gardée au journal du pressoir)
// 0.58.0-alpha.2 : opts.forcer — analyses, documents, prévisions ou cuvées prévues rattachés aux lots créés : refus sans confirmation
//   ({ confirmer: true, liens }) ; après confirmation, ils restent dans la base (rattachés à l'ancien lot) ; un jaugeage de recalage
//   lié (recalageId) ne se supprime jamais seul
function opDelete(db, id, opts) {
  const op = db.ops.find((o) => o && o.id === id); if (!op) return fail('Opération introuvable.');
  if (isLocked(db, op.date)) return fail('Opération verrouillée : la campagne est figée.');
  { const fg = campFigeeApres(db, op.date); if (fg) return fail(`La campagne ${fg.nom}, postérieure, est figée : ses stocks dépendent de cette opération. Rouvrez-la d’abord (Paramètres › Campagnes).`); }
  if (estReserveOp(op)) { const m = reserveRefus(db, op.id); if (m) return fail(m); } // 0.176.0-alpha.1 : volume bloqué jamais négatif
  { const mere = db.ops.find((o) => o && o.recalageId === op.id); if (mere) return fail(`Ce jaugeage de recalage a été créé par « ${opNom(mere)} » du ${fmtDate(mere.date)} : supprimez cette opération (le jaugeage part avec elle).`); }
  // 0.64.0-alpha.1 : un mélange automatique en cuve part avec son opération d'origine, jamais seul
  if (op.cuveAuto && !(opts && opts.cuveAutoInterne)) { const o = typeof cuveAutoOrigine === 'function' ? cuveAutoOrigine(db, op) : null; if (o) return fail(`Ce lot de cuve a été réuni automatiquement par « ${opNom(o)} » du ${fmtDate(o.date)} : modifiez ou supprimez cette opération (le mélange part avec elle).`); }
  // 0.102.0-alpha.1 : une opération liée part avec son opération d'origine, jamais seule
  if (typeof lieEst === 'function' && lieEst(op) && !(opts && opts.lieInterne)) { const o = lieOrigine(db, op); if (o) return fail(`Cette opération a été créée par « ${opNom(o)} » du ${fmtDate(o.date)} : modifiez ou supprimez cette opération d’origine (elle part avec elle).`); }
  const autos = !(opts && opts.cuveAutoInterne) && typeof cuveAutoDe === 'function' ? cuveAutoDe(db, op.id) : []; const autoIds = new Set(autos.map((a) => a.id));
  const liees = !(opts && opts.lieInterne) && typeof liesDe === 'function' ? liesDe(db, op.id) : []; liees.forEach((a) => { autoIds.add(a.id); (typeof cuveAutoDe === 'function' ? cuveAutoDe(db, a.id) : []).forEach((x) => autoIds.add(x.id)); if (typeof repriseSoeurs === 'function') repriseSoeurs(db, a).forEach((o) => autoIds.add(o.id)); });
  for (const a of liees) { const fam = [a, ...(typeof cuveAutoDe === 'function' ? cuveAutoDe(db, a.id) : [])]; const dp = fam.flatMap((x) => dependentsOf(db, x)).filter((o) => !autoIds.has(o.id) && o.id !== op.id); const qui = `${dp.slice(0, 3).map((o) => `${opNom(o)} du ${fmtDate(o.date)}`).join(', ')}${dp.length > 3 ? '…' : ''}`; const nq = uniq(dp.map((o) => o.id)).length;
    if (dp.length) return fail(a.lie.pour === 'lies' ? `Suppression impossible : les lies récupérées par cette opération sont reprises par ${nq} opération(s) (${qui}). Supprimez-les d’abord.` : `Suppression impossible : le transfert lié à cette opération est repris par ${nq} opération(s) (${qui}). Supprimez-les d’abord.`); }
  // 0.73.0-alpha.1 : lot réparti dans plusieurs contenants — les autres contenants ne dépendent pas de celui-ci ; la suivante devient la première
  const soeurs = typeof repriseSoeurs === 'function' ? repriseSoeurs(db, op) : []; soeurs.forEach((o) => autoIds.add(o.id));
  for (const a of autos) { const dp = dependentsOf(db, a).filter((o) => !autoIds.has(o.id)); if (dp.length) return fail(`Suppression impossible : le lot de cuve ${(a.lotSpec || {}).code || ''}, réuni automatiquement par cette opération, est repris par ${dp.length} opération(s) (${dp.slice(0, 3).map((o) => `${opNom(o)} du ${fmtDate(o.date)}`).join(', ')}${dp.length > 3 ? '…' : ''}). Supprimez-les d’abord.`); }
  { const mf = finiSuppressionControle(db, op); if (mf) return fail(mf); } // 0.165.0-alpha.1 : lot fini encore cité, flacons d'un transvasage déjà utilisés
  const dep = dependentsOf(db, op).filter((o) => !autoIds.has(o.id));
  if (dep.length) return fail(`Suppression impossible : ${dep.length} opération(s) en dépendent (${dep.slice(0, 3).map((o) => `${opNom(o)} du ${fmtDate(o.date)}`).join(', ')}${dep.length > 3 ? '…' : ''}). Supprimez-les d’abord.`);
  if (op.type !== 'declassement' && db.alertes.some((a) => a.opId === op.id && a.statut === 'valide' && a.decisionOpId)) return fail('Un déclassement validé dépend de cette opération : supprimez d’abord l’opération « Déclassement validé » correspondante.');
  if (!(opts && opts.forcer)) { const liens = [...opSupprimerLiens(db, op), ...autos.flatMap((a) => opSupprimerLiens(db, a)), ...liees.filter((a) => !(a.type === 'reprise' && (a.lotPartage || repriseSoeurs(db, a).length))).flatMap((a) => opSupprimerLiens(db, a))]; if (liens.length) return fail(`${liens.length} élément(s) sont rattachés aux lots de cette opération (${liens.slice(0, 3).map(opLienTexte).join(', ')}${liens.length > 3 ? '…' : ''}) : confirmez pour la supprimer quand même (ils restent dans la base).`, { confirmer: true, liens }); }
  if (typeof pcLieRetirer === 'function') { const pr = pcLieRetirer(db, 'op', op.id, true); if (!pr.ok) return pr; } // 0.138.0-alpha.1 : compte du client
  const rg = registreAvantSupprimer(db, op, opts); if (!rg.ok) return rg;
  if (soeurs.length) repriseAvantSupprimer(db, op);
  if (typeof pcLieRetirer === 'function') pcLieRetirer(db, 'op', op.id);
  const made = opCreates(op);
  const hab = (db.habillages || []).filter((h) => h && h.source && h.source.type === 'fini' && made.finis.includes(h.source.id)); // habillages du lot fini (0.41.0-alpha.1)
  if (hab.length) return fail(`Suppression impossible : ${hab.length} habillage(s) en dépendent (${hab.slice(0, 3).map((h) => h.code).join(', ')}). Supprimez-les d’abord.`);
  for (const a of [...liees].reverse()) { const r = opDelete(db, a.id, { ...(opts || {}), lieInterne: true, forcer: true }); if (!r.ok) return fail(`Opération liée « ${opNom(a)} » : ${r.msg}`); } // 0.102.0-alpha.1 : opérations liées retirées avec leur origine
  [...autos].reverse().forEach((a) => { const m = opCreates(a); db.ops = db.ops.filter((o) => o.id !== a.id); db.lots = db.lots.filter((l) => !m.lots.includes(l.id)); db.docs = (db.docs || []).filter((x) => !(x.cible && x.cible.type === 'op' && x.cible.id === a.id)); db.alertes = db.alertes.filter((al) => al.opId !== a.id); }); // mélanges automatiques retirés avec leur origine
  if (op.type === 'etape') codifEtapeAnnuler(db, op);
  { const aj = enrAjoutDe(db, op); db.ops = db.ops.filter((o) => o.id !== id && o !== aj); } // 0.204.0-alpha.1 : volume d'un enrichissement retiré avec lui
  // l'opération réalisait une opération à réaliser : celle-ci revient « à réaliser » et récupère les documents joints
  const prevs = (db.previsions || []).filter((p) => p.opId === id); prevs.forEach((p) => { p.statut = 'prevue'; p.opId = null; delete p.realiseLe; });
  if (prevs.length) docsDeplacer(db, { type: 'op', id }, { type: 'prev', id: prevs[0].id });
  else db.docs = (db.docs || []).filter((x) => !(x.cible && x.cible.type === 'op' && x.cible.id === id));
  db.lots = db.lots.filter((l) => !made.lots.includes(l.id));
  db.lotsFinis = (db.lotsFinis || []).filter((f) => !made.finis.includes(f.id));
  if (op.type === 'degorgement') finisApportsRecaler(db); // 0.165.0-alpha.1
  if (op.type === 'declassement') { const a = db.alertes.find((x) => x.id === op.alerteId); if (a) { a.statut = 'attente'; delete a.decidedOn; delete a.decisionOpId; } }
  db.alertes = db.alertes.filter((a) => !(a.opId === id));
  if (typeof cuveAutoRecaler === 'function') cuveAutoRecaler(db, op); // 0.64.0-alpha.1 : mélanges automatiques suivants recalés
  finisRepliAppliquer(db);
  return okr();
}
function opToggleVerified(db, id) { const o = db.ops.find((x) => x.id === id); if (o) o.verifie = !o.verifie; return okr(); }

/* ---------- aperçu sans enregistrer (avertissements, alertes, qualification résultante) ---------- */
function previewOp(db, spec, editingId) {
  const d = clone(db);
  const r = opSave(d, spec, editingId, { apercu: true });
  if (!r.ok) return { ok: false, msg: r.msg, champ: r.champ || '', warnings: [], alerts: [], lot: null };
  const R = replay(d, null, typeof hygEvenementsUtiles === 'function' && hygEvenementsUtiles(d) ? { evenements: true } : undefined); // événements : contrôles des plans d'hygiène à la saisie (0.26.0-alpha.1)
  const before = new Set(db.alertes.map((a) => a.id));
  // dépassements (0.30.0-alpha.1) : dose, dose cumulée, SO₂ total estimé des lots que l'opération sulfite au-delà du plafond de leur revendication
  const depassements = [...(R.depass[r.op.id] || [])]; const just = !!(r.op.depassement && r.op.depassement.motif);
  Object.keys(R.so2Ev || {}).filter((k) => R.so2Ev[k].some((x) => x.opId === r.op.id)).forEach((lotId) => { const e = so2TotalEstime(d, R, lotId);
    if (e.depasse) depassements.push({ type: 'so2t', opId: r.op.id, lotId, valeur: e.estime, max: e.plafond.valeur, unite: 'mg/L', qualif: (R.lots[lotId] || {}).qualif, aVerifier: !!e.plafond.aVerifier, justifie: just, estimation: e }); });
  const old0 = editingId ? db.ops.find((o) => o && o.id === editingId) : null; // 0.58.0-alpha.2 : opérations qui en dépendent, cassées par la modification (rejeu direct : la base peut changer sur place)
  const dependants = old0 && opCreeQuelqueChose(old0) ? opDependantsCasses(d, replay(db), R, r.op.id) : [];
  const reunion = typeof reunionCandidats === 'function' && cuveAutoTypeOk(r.op) ? reunionCandidats(d, r.op) : []; // 0.70.0-alpha.1
  if (typeof liesDe === 'function' && typeof reunionCandidats === 'function') liesDe(d, r.op.id).filter((x) => x.type === 'transfert').forEach((x) => { try { reunionCandidats(d, x).forEach((c) => { if (!reunion.some((y) => y.cid === c.cid)) reunion.push(c); }); } catch (e) { /* aperçu seulement */ } }); // 0.102.0-alpha.1 : transferts liés
  return { ok: true, dependants, cuveAuto: r.cuveAuto || null, reunion, lies: r.lies || [], op: r.op, warnings: [...(R.warn[r.op.id] || []), ...(enrAjoutDe(d, r.op) ? R.warn[r.op.recalageId] || [] : [])], alerts: d.alertes.filter((a) => a.opId === r.op.id && a.statut === 'attente' && !before.has(a.id)), lot: r.op.lotId ? (R.lots[r.op.lotId] || null) : null, R, depassements };
}

/* ---------- campagnes ---------- */
function campCreate(db, nom, debut, fin) {
  if (!nom.trim()) return fail('Nom de campagne requis.');
  if (nameTaken(db.campagnes, nom, null, 'nom')) return fail('Une campagne porte déjà ce nom.');
  if (!isoOK(debut) || !isoOK(fin) || fin < debut) return fail('Dates de campagne invalides.');
  if (db.campagnes.some((c) => debut <= c.fin && fin >= c.debut)) return fail('Les dates chevauchent une campagne existante.');
  // campagne antérieure (0.34.0-alpha.1) : avant toutes les campagnes existantes, elle démarre vide (aucun lot ni volume en cuve) — voir campEtatR
  const anterieure = db.campagnes.length > 0 && db.campagnes.every((c) => fin < c.debut);
  db.campagnes.push({ id: nom.trim(), nom: nom.trim(), debut, fin, figee: false, snapshot: null, ouverture: null, ...(anterieure ? { anterieure: true } : {}) });
  db.campagnes.sort((a, b) => (a.debut < b.debut ? -1 : 1)); return okr({ anterieure });
}
/* état affiché pour la campagne active (0.34.0-alpha.1) : une campagne antérieure montre l'état rejoué jusqu'à sa fin — seules ses propres
   opérations (et celles d'avant) comptent, jamais les lots et volumes des campagnes suivantes ; les autres campagnes : état complet, comme avant.
   Rien n'est stocké : les opérations saisies dans la campagne antérieure se répercutent ensuite normalement dans les suivantes. */
const campEtatDate = (c) => (c && c.anterieure && isoOK(c.fin) ? c.fin : undefined);
const campEtatR = (db, c) => getR(db, campEtatDate(c));
function campFreeze(db, id) {
  const c = db.campagnes.find((x) => x.id === id); if (!c) return fail('Campagne introuvable.');
  // 0.58.0-alpha.2 : les stocks d'une campagne dépendent des précédentes — figer d'abord les campagnes antérieures (symétrique de campReopen)
  const avant = db.campagnes.filter((x) => x && x.id !== c.id && x.debut < c.debut && !x.figee).sort((a, b) => (a.debut < b.debut ? -1 : 1))[0];
  if (avant) return fail(`Figer impossible : la campagne ${avant.nom}, antérieure, est encore ouverte. Figez-la d’abord.`);
  c.ouverture = { ...snapshotAt(db, addDays(c.debut, -1)), veille: true }; // 0.204.0-alpha.1 (audit L5-17) : stock de la veille, comme le bilan matière et la DRM (les reprises du 1er jour sont des entrées de la campagne)
  c.snapshot = snapshotAt(db, c.fin);                  // stocks de clôture = ouverture de la suivante
  c.figee = true; c.figeLe = todayISO(); return okr();
}
function campReopen(db, id) {
  const c = db.campagnes.find((x) => x.id === id); if (!c) return fail('Campagne introuvable.');
  const later = db.campagnes.find((x) => x.debut > c.debut && x.figee);
  if (later) return fail(`Réouverture impossible : la campagne ${later.nom}, postérieure, est figée. Rouvrez-la d’abord.`);
  c.figee = false; c.snapshot = null; c.ouverture = null; delete c.figeLe; return okr();
}
