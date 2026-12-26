/* Œnotrack 0.130.0-alpha.1 — titres de mouvement Gamma 2 : MVV (raisins, moûts, lies et bourbes), DAE (droits suspendus),
   DSA (droits acquittés, France), enlèvement à la propriété. Œnotrack prépare le FICHIER que l'on dépose soi-même dans
   Gamma 2 (mode « DTI+ », format JSON) : aucune liaison directe avec la douane, rien n'est envoyé.
   Format relevé le 17/12/2026 dans la documentation publiée par la douane (douane.gouv.fr › Échange de données informatisé ›
   GAMMA2 : « Documentation V4.3.0 (DTI+ DAE et DSA/MVV) » du 13/07/2026, tables de référence MVV du 09/04/2025, guide des
   erreurs en DTI+) — documents lus HORS dépôt. Document EXPÉRIMENTAL (`titresMouvement` de DOCS_EXPERIMENTAUX) tant qu'un
   dépôt réel n'a pas été accepté : les listes de codes proposées (colis, transport, nomenclature) sont « à vérifier ».
   Données : db.titresMouvement [{ id, numero (n° de référence local, LRN), type: mvv | dae | dsa, action: creation |
     enlevement, circulation: france | ue | export, date, heure, destinataire { partenaireId, ident, tva, ut, nom, rue,
     numero, cp, ville }, livraison { ident, nom, rue, numero, cp, ville }, expedition { nom, rue, numero, cp, ville }
     (enlèvement : locaux du vendeur), paysTiers, bureauExport, bureauDest, facture { numero, date }, transport { mode,
     duree, uniteDuree: H | J, organisateur, transporteur { nom, tva, rue, numero, cp, ville }, unites [{ code, immat,
     scelle }] }, destinationType, garantie, articles [...], opIds [], notes, statut: brouillon | depose, deposeLe,
     reference (n° rendu par Gamma 2), instantane, historique, par, le, maj }] ; réglages de l'expéditeur
     db.settings.titres { accise, entrepot, bureau, tva, nom, rue, numero, cp, ville, zoneMvv, zoneDae, garantie,
     transporteurs [...], par, le } ; lien avec le journal : ops[].titreId.
   0.195.0-alpha.1 — DAES (vins en droits acquittés vers un professionnel d'un autre État membre) : même fichier que le DAE (modèle DAES
     et règles de la documentation V4.3.0), gardé sous type 'dae' + droits: 'acquittes' (une version antérieure y voit un DAE, que Gamma 2
     refuserait, jamais un DSA) ; destination 9 | 10, garant : le destinataire ; n° d'expéditeur certifié : db.settings.titres.certifie. */

const TM_TYPES = [
  { id: 'mvv', label: 'MVV', nom: 'Mouvement vitivinicole', aide: 'Raisins, moûts, bourbes, lies et bas vins de dégorgement.' },
  { id: 'dae', label: 'DAE', nom: 'Document d’accompagnement électronique', aide: 'Vins en droits suspendus : vins clairs, flacons, rebêches vers la distillerie, export.' },
  { id: 'dsa', label: 'DSA', nom: 'Document simplifié d’accompagnement', aide: 'Vins en droits acquittés, en France.' },
  { id: 'daes', label: 'DAES', nom: 'Document d’accompagnement électronique simplifié', aide: 'Vins en droits acquittés vers un professionnel d’un autre État de l’Union européenne.' },
];
// type montré : un DAES est gardé comme un DAE en droits acquittés
const tmEstDaes = (t) => !!t && (t.type === 'daes' || (t.type === 'dae' && t.droits === 'acquittes'));
const tmTypeDe = (t) => (tmEstDaes(t) ? 'daes' : (t && t.type) || '');
const TM_DEST_DAES = [['9', 'Destinataire certifié'], ['10', 'Destinataire certifié temporaire']];
const tmDestDaes = (t) => (TM_DEST_DAES.some((x) => x[0] === String((t && t.destinationType) || '')) ? String(t.destinationType) : '9');
const tmType = (id) => TM_TYPES.find((x) => x.id === id) || null;
const TM_CIRCULATIONS = [{ id: 'france', code: 'FRANCE', label: 'France' }, { id: 'ue', code: 'UNION EUROPEENNE', label: 'Union européenne' }, { id: 'export', code: 'EXPORT', label: 'Export (pays tiers, départements d’outre-mer)' }];
const TM_ACTIONS = [{ id: 'creation', code: 'CREATION', label: 'Expédition depuis mes locaux' }, { id: 'enlevement', code: 'CREATION_ENLEVEMENT_PROPRIETE', label: 'Enlèvement à la propriété (j’enlève chez le vendeur)' }];
// MVV — désignation des produits (référentiel 77) : colonnes requises (R), facultatives (F) ou sans objet (-), dans l'ordre de TM_MVV_COLS
const TM_MVV_COLS = ['recipient', 'ao', 'appellation', 'millesime', 'cepage', 'refracto', 'sucre', 'manips', 'zone', 'vracPoids', 'vracVolume', 'nvRecipients', 'nvBrut', 'nvNet', 'nvVolume'];
const TM_PRODUITS_MVV = [
  { id: 'M001', label: 'Raisin frais', m: 'RRR-R---RRRRRR-', nc: ['08061090'] },
  { id: 'M002', label: 'Jus de raisin', m: 'RRRFR---RRRRRRR', nc: ['20096110', '20096190', '20096911', '20096919'] },
  { id: 'M003', label: 'Moût de raisin', m: 'RRRFRR-RRRRRRRR', nc: ['20096110', '20096190', '20096911', '20096919', '20096990'] },
  { id: 'M004', label: 'Moût concentré', m: 'R-----R--RRRRRR', nc: ['20096110', '20096190', '20096911', '20096919'] },
  { id: 'M005', label: 'Moût concentré rectifié', m: 'R-----R--RRRRRR', nc: ['20096110', '20096190', '20096911', '20096919'] },
  { id: 'M006', label: 'Marcs', m: '---------R-----', nc: ['23080019', '23080011'] },
  { id: 'M007', label: 'Lies et bourbes', m: '---------RR----', nc: ['23070019', '23070011'] },
];
const tmProduitMvv = (id) => TM_PRODUITS_MVV.find((x) => x.id === id) || null;
// R | F | '' : ce que la douane attend d'une colonne pour un type de produit
const tmMvvCol = (prod, col) => { const p = tmProduitMvv(prod); const i = TM_MVV_COLS.indexOf(col); const c = p && i >= 0 ? p.m[i] : '-'; return c === '-' ? '' : c; };
const TM_NC_LIBELLES = { '08061090': 'Raisins frais (autres que de table)', 20096110: 'Brix ≤ 30, valeur > 18 € par 100 kg', 20096190: 'Brix ≤ 30, autres', 20096911: 'Brix > 67, valeur ≤ 22 € par 100 kg', 20096919: 'Brix > 67, autres',
  20096990: 'Moûts, autres (guide du SGV)', 23080011: 'Marcs : titre ≤ 4,3 % mas, matière sèche ≥ 40 %', 23080019: 'Marcs, autres', 23070011: 'Lies : titre ≤ 7,9 % mas, matière sèche ≥ 25 %', 23070019: 'Lies, autres',
  22041011: 'Champagne', 22041093: 'Autres vins mousseux avec AOP', 22042106: 'Vins avec AOP, bouchon champignon, 2 L au plus', 22042938: 'Autres vins blancs avec AOP, plus de 10 L', 22042958: 'Autres vins avec AOP (rouges, rosés), plus de 10 L', 22042983: 'Autres vins blancs sans AOP ni IGP, plus de 10 L (rebêches, DRA)', 22042984: 'Autres vins sans AOP ni IGP, plus de 10 L' };
const TM_AO = [['1', 'AOP'], ['2', 'IGP'], ['3', 'Sans indication géographique']];
const TM_ZONES_MVV = [['1', 'B'], ['2', 'C I'], ['3', 'C II'], ['4', 'C III b']];
const TM_ZONES_DAE = [['1', 'A'], ['2', 'B'], ['3', 'C I'], ['4', 'C II'], ['5', 'C III a'], ['6', 'C III b']];
const TM_REFRACTO = ['TAV total en %vol', 'masse volumique en g/cm3'];
const TM_MANIPS_MOUTS = [['0', 'Aucune manipulation'], ['1', 'Le produit a été enrichi'], ['2', 'Le produit a été acidifié'], ['3', 'Le produit a été désacidifié'], ['4', 'Ajout d’un produit d’une autre unité géographique'],
  ['5', 'Ajout d’un produit d’une autre variété de vigne'], ['6', 'Ajout d’un produit d’une autre année de récolte'], ['7', 'Pratique œnologique expérimentale'], ['8', 'Autres']];
// DAE et DSA — listes proposées (codes du système européen des accises), à vérifier dans GAMREF
const TM_ACCISES = [['W200', 'Vins tranquilles'], ['W300', 'Vins mousseux'], ['I000', 'Produits intermédiaires']];
const TM_NC_VIN = { W200: ['22042938', '22042958', '22042983', '22042984'], W300: ['22041011', '22041093'], I000: [] };
const TM_CATEG_VIN = [['1', 'Vin sans AOP ni IGP'], ['2', 'Vin de cépage sans AOP ni IGP'], ['3', 'Vin avec AOP ou IGP'], ['4', 'Vin importé'], ['5', 'Autre']];
const TM_OPS_VIN = [['0', 'Aucune manipulation'], ['1', 'Le produit a été enrichi'], ['2', 'Le produit a été acidifié'], ['3', 'Le produit a été désacidifié'], ['4', 'Le produit a été édulcoré'], ['9', 'Morceaux de bois de chêne utilisés'], ['12', 'Autres']];
const TM_COLIS = [{ id: 'VL', label: 'Vrac liquide (citerne)', nb: false }, { id: 'BO', label: 'Bouteilles', nb: true }, { id: 'CT', label: 'Cartons', nb: true }, { id: 'PX', label: 'Palettes', nb: true }, { id: 'BA', label: 'Tonneaux, fûts', nb: true }];
const tmColis = (id) => TM_COLIS.find((x) => x.id === id) || null;
const TM_MODES = [['3', 'Route'], ['2', 'Rail'], ['1', 'Mer'], ['4', 'Air'], ['8', 'Voie navigable'], ['0', 'Autre']];
const TM_UNITES = [['2', 'Véhicule'], ['3', 'Remorque'], ['4', 'Tracteur'], ['1', 'Conteneur']];
const TM_DEST_TYPES = [['1', 'Entrepôt fiscal (entrepositaire agréé)'], ['2', 'Destinataire enregistré'], ['4', 'Livraison directe'], ['6', 'Export']];
const TM_ORGANISATEURS = [['1', 'L’expéditeur'], ['2', 'Le destinataire']];
const TM_GARANTS = [['1', 'L’expéditeur'], ['2', 'Le transporteur'], ['3', 'Le propriétaire des produits'], ['4', 'Le destinataire']];
const TM_ADR = [['nom', 182], ['rue', 65], ['numero', 11], ['cp', 10], ['ville', 50]];
const TM_MAX = { articles: 60, unites: 9, notes: 600, transporteurs: 40 };
const TM_RE = { accise: /^[A-Z]{2}[a-zA-Z0-9]{11}$/, bureau: /^[A-Z]{2}[a-zA-Z0-9]{6}$/, nc: /^[0-9]{8}$/, heure: /^([01]\d|2[0-3]):[0-5]\d$/, pays: /^[A-Z]{2}$/ };

// ----- tables de référence (16yd, générées) -----
let TM_CEPAGES_CACHE = null; let TM_APP_CACHE = null;
const tmLignes = (txt) => String(txt || '').split('\n').map((l) => { const i = l.indexOf('|'); return i > 0 ? [l.slice(0, i), l.slice(i + 1)] : null; }).filter(Boolean);
const tmCepages = () => TM_CEPAGES_CACHE || (TM_CEPAGES_CACHE = tmLignes(typeof TM_CEPAGES_TXT === 'string' ? TM_CEPAGES_TXT : ''));
const tmAppellations = () => TM_APP_CACHE || (TM_APP_CACHE = [...tmLignes(typeof TM_APPELLATIONS_TXT === 'string' ? TM_APPELLATIONS_TXT : ''), ...tmLignes(typeof TM_IGP_TXT === 'string' ? TM_IGP_TXT : '')]); // 0.186.0-alpha.1 : codes de base des IGP
const tmCle = (s) => norm(s).replace(/[^a-z0-9]+/g, ' ').trim();
const tmCepageLibelle = (code) => { const c = tmCepages().find((x) => x[0] === String(code || '')); return c ? c[1] : ''; };
// 0.186.0-alpha.1 : un code d'IGP avec cépage ou mention (« 3B001 BX ») n'est pas dans la table relevée : libellé de son code de base
const tmAppellationLibelle = (code) => { const k = String(code || ''); const L = tmAppellations(); const c = L.find((x) => x[0] === k) || (/^3[BRS]\d{3}./.test(k) ? L.find((x) => x[0] === k.slice(0, 5)) : null); return c ? c[1] : ''; };
// code de la douane d'un cépage de la liste de l'exploitation, d'après son nom (« Pinot noir » → 1511 « PINOT NOIR N »)
function tmCepageCode(db, cepId) {
  const c = ((db && db.lists && db.lists.cepages) || []).find((x) => x && x.id === cepId); const nom = tmCle(c ? c.label : cepId).replace(/^pinot meunier$/, 'meunier'); if (!nom) return '';
  const L = tmCepages(); const sans = (l) => tmCle(l).replace(/ (b|n|g|rs|rg|r)$/, '');
  const t = L.find((x) => sans(x[1]) === nom) || L.find((x) => tmCle(x[1]) === nom); return t ? t[0] : '';
}
function tmChercher(L, q, limite) {
  const mots = tmCle(q).split(' ').filter(Boolean); if (!mots.length) return [];
  const out = []; for (const x of L) { const k = `${tmCle(x[0])} ${tmCle(x[1])}`; if (mots.every((m) => k.includes(m))) { out.push(x); if (out.length >= (limite || 30)) break; } }
  return out;
}
const tmCepagesChercher = (q, limite) => tmChercher(tmCepages(), q, limite);
const tmAppellationsChercher = (q, limite) => tmChercher(tmAppellations(), q, limite);
// code d'appellation proposé : nom de l'appellation + couleur, vin fini ou « vin destiné à l'élaboration » (toujours à vérifier)
function tmAppellationPropose(nomApp, couleur, o) {
  const nom = tmCle(nomApp).replace(/^igp /, ''); if (!nom) return ''; const coul = { blanc: 'blanc', rose: 'rose', rouge: 'rouge' }[couleur] || 'blanc'; const L = tmAppellations();
  if (nom === 'champagne') { const l = coul === 'rose' ? 'S' : coul === 'rouge' ? 'R' : 'B'; return o && o.fini && l !== 'R' ? `1${l}080M 1` : `1${l}080M`; }
  const exact = L.find((x) => tmCle(x[1]) === `${nom} ${coul}`) || L.find((x) => tmCle(x[1]) === nom) || L.find((x) => { const k = tmCle(x[1]); return k.startsWith(`${nom} `) && k.endsWith(coul) && k.split(' ').length <= nom.split(' ').length + 1; });
  return exact ? exact[0] : '';
}

// ----- réglages de l'expéditeur -----
const tmTxt = (v, n) => String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
function tmAdresse(x) { const o = {}; TM_ADR.forEach(([k, n]) => { o[k] = tmTxt(x && x[k], n); }); return o; }
const tmAdresseVide = (a) => !a || !TM_ADR.some(([k]) => a[k]);
const tmAdresseTexte = (a) => (a ? [[a.numero, a.rue].filter(Boolean).join(' '), [a.cp, a.ville].filter(Boolean).join(' ')].filter(Boolean).join(', ') : '');
function tmReglage(db) {
  const s = (db && db.settings && db.settings.titres) || {}; const e = (db && db.entreprise) || {}; const d = typeof drmReglage === 'function' ? drmReglage(db) : {};
  const zone = typeof champenois === 'function' && champenois(db);
  return { ...tmAdresse({ ...s, nom: s.nom || e.nom || '' }), accise: tmTxt(s.accise || d.accise, 13), entrepot: tmTxt(s.entrepot, 13), certifie: tmTxt(s.certifie, 13), bureau: tmTxt(s.bureau, 8), tva: tmTxt(s.tva, 14),
    zoneMvv: TM_ZONES_MVV.some((z) => z[0] === s.zoneMvv) ? s.zoneMvv : zone ? '1' : '', zoneDae: TM_ZONES_DAE.some((z) => z[0] === s.zoneDae) ? s.zoneDae : zone ? '2' : '',
    garantie: TM_GARANTS.some((g) => g[0] === String(s.garantie)) ? String(s.garantie) : '1',
    transporteurs: (Array.isArray(s.transporteurs) ? s.transporteurs : []).filter((t) => t && t.id && t.nom).map((t) => ({ id: t.id, tva: tmTxt(t.tva, 14), ...tmAdresse(t) })), enregistre: !!(db && db.settings && db.settings.titres) };
}
function tmReglageControle(s) {
  if (s.accise && !TM_RE.accise.test(s.accise)) return { msg: 'N° d’accise invalide : deux lettres puis onze caractères (exemple : FR012345E6789).', champ: 'accise' };
  if (s.certifie && !TM_RE.accise.test(s.certifie)) return { msg: 'N° d’expéditeur certifié invalide : deux lettres puis onze caractères.', champ: 'certifie' };
  if (s.entrepot && s.entrepot.length !== 13) return { msg: 'Le n° de l’entrepôt fiscal compte treize caractères.', champ: 'entrepot' };
  if (s.bureau && !TM_RE.bureau.test(s.bureau)) return { msg: 'Code du bureau de douane invalide : deux lettres puis six caractères (exemple : FR005120).', champ: 'bureau' };
  return null;
}
function tmReglageSet(db, patch, uid, maintenant) {
  const av = (db.settings && db.settings.titres) || {}; const R0 = tmReglage(db); const p = patch || {};
  const s = { ...R0, ...Object.fromEntries(Object.keys(p).filter((k) => k !== 'transporteurs').map((k) => [k, typeof p[k] === 'string' ? p[k].trim() : p[k]])) };
  const n = { ...tmAdresse(s), accise: tmTxt(s.accise, 13).toUpperCase(), entrepot: tmTxt(s.entrepot, 13), ...(s.certifie || av.certifie ? { certifie: tmTxt(s.certifie, 13).toUpperCase() } : {}), bureau: tmTxt(s.bureau, 8), tva: tmTxt(s.tva, 14), zoneMvv: s.zoneMvv || '', zoneDae: s.zoneDae || '', garantie: String(s.garantie || '1') };
  const c = tmReglageControle(n); if (c) return fail(c.msg, { champ: c.champ });
  let T = Array.isArray(av.transporteurs) ? av.transporteurs : [];
  if (Array.isArray(p.transporteurs)) { T = p.transporteurs.filter((t) => t && tmTxt(t.nom, 182)).slice(0, TM_MAX.transporteurs).map((t) => ({ id: t.id || nid(db, 'tmt'), tva: tmTxt(t.tva, 14), ...tmAdresse(t) })); }
  if (!db.settings) db.settings = {};
  db.settings.titres = { ...av, ...n, transporteurs: T, par: uid || '', le: maintenant || new Date().toISOString() }; delete db.settings.titres.enregistre; return okr();
}
// transporteur retenu pour les prochains titres (même nom : mis à jour)
function tmTransporteurRetenir(db, t, uid) {
  const a = tmAdresse(t); if (!a.nom) return fail('Indiquez le nom du transporteur.', { champ: 'transporteur.nom' }); const R0 = tmReglage(db);
  const L = R0.transporteurs.filter((x) => tmCle(x.nom) !== tmCle(a.nom)); L.push({ id: (R0.transporteurs.find((x) => tmCle(x.nom) === tmCle(a.nom)) || {}).id || '', tva: tmTxt(t.tva, 14), ...a });
  return tmReglageSet(db, { transporteurs: L.sort((x, y) => x.nom.localeCompare(y.nom, 'fr')) }, uid);
}
// coordonnées d'un partenaire pour les titres (n° d'accise, entrepôt, adresse) : gardées avec lui, reprises au titre suivant
const tmPartenaire = (db, pid) => { const p = ((db && db.apporteurs) || []).find((x) => x && x.id === pid); if (!p) return null; const g = p.titre || {}; return { partenaireId: p.id, ident: tmTxt(g.ident, 16), entrepot: tmTxt(g.entrepot, 16), tva: tmTxt(g.tva, 14), ...tmAdresse({ ...g, nom: g.nom || p.nom, ville: g.ville || p.commune || '' }) }; };
function tmPartenaireRetenir(db, pid, d) {
  const p = ((db && db.apporteurs) || []).find((x) => x && x.id === pid); if (!p) return fail('Partenaire introuvable.');
  p.titre = { ...(p.titre || {}), ...tmAdresse(d), ident: tmTxt(d && d.ident, 16), entrepot: tmTxt(d && d.entrepot, 16), tva: tmTxt(d && d.tva, 14) }; return okr();
}

// ----- titres -----
const tmTitres = (db) => (Array.isArray(db && db.titresMouvement) ? db.titresMouvement.filter((t) => t && t.id) : []);
const tmDe = (db, id) => tmTitres(db).find((t) => t.id === id) || null;
const tmPrefixe = (type) => String(type || '').toUpperCase();
function tmNumero(db, type, date, saufId) {
  const aa = String(yearOf(isoValide(date) ? date : todayISO())).slice(2); const pre = `${tmPrefixe(type)}${aa}-`;
  const n = tmTitres(db).filter((t) => t.id !== saufId && String(t.numero || '').startsWith(pre)).reduce((m, t) => Math.max(m, parseInt(String(t.numero).slice(pre.length), 10) || 0), 0) + 1;
  return `${pre}${pad(n, 4)}`;
}
const tmNombre = (v) => (hasNum(v) ? num(v) : null);
function tmArticleNorm(type, x, i) {
  const a = { id: tmTxt(x.id, 12) || `a${i + 1}` }; const refus = (msg, k) => ({ msg, champ: `articles.${i}.${k}` });
  ['lotId', 'finiId', 'opId', 'habId'].forEach((k) => { if (x[k]) a[k] = String(x[k]); });
  a.code = tmTxt(x.code, 60); a.designation = tmTxt(x.designation, 200);
  const nb = (k, max, lib) => { if (x[k] === undefined || x[k] === null || String(x[k]).trim() === '') return null; const v = tmNombre(x[k]); if (v === null || v < 0 || v > max) return refus(`${lib} : nombre invalide.`, k); a[k] = v; return null; };
  let r = nb('poidsBrut', 1e9, 'Poids brut') || nb('poidsNet', 1e9, 'Poids net'); if (r) return r;
  if (type === 'mvv') {
    a.produit = tmProduitMvv(x.produit) ? x.produit : ''; a.recipients = x.recipients === true; a.ao = TM_AO.some((o) => o[0] === String(x.ao || '')) ? String(x.ao) : ''; a.appellation = String(x.appellation || '').replace(/\s+$/, '').slice(0, 8);
    a.millesime = tmTxt(x.millesime, 4); a.cepage = tmTxt(x.cepage, 4); a.refractoUnite = TM_REFRACTO.includes(x.refractoUnite) ? x.refractoUnite : ''; a.zone = TM_ZONES_MVV.some((z) => z[0] === String(x.zone || '')) ? String(x.zone) : '';
    a.nc = tmTxt(x.nc, 8); a.manips = uniq((Array.isArray(x.manips) ? x.manips : []).map(String).filter((m) => TM_MANIPS_MOUTS.some((o) => o[0] === m))); a.manipCommentaire = tmTxt(x.manipCommentaire, 50);
    r = nb('refracto', 99, 'Indice réfractométrique') || nb('sucre', 2000, 'Teneur en sucre') || nb('nbRecipients', 1e8, 'Nombre de récipients') || nb('contenance', 60, 'Contenance (60 litres au plus)') || nb('volumeHL', 1e7, 'Volume total'); if (r) return r;
    if (a.millesime && !/^(19|20)\d\d$/.test(a.millesime)) return refus('Millésime invalide (quatre chiffres).', 'millesime');
    if (a.cepage && !/^\d{1,4}$/.test(a.cepage)) return refus('Code du cépage invalide (chiffres de la table de la douane).', 'cepage');
  } else {
    a.accise = tmTxt(x.accise, 4).toUpperCase(); a.nc = tmTxt(x.nc, 8); a.marqueFiscale = tmTxt(x.marqueFiscale, 350); a.descCom = tmTxt(x.descCom, 350); a.marque = tmTxt(x.marque, 350); a.origine = tmTxt(x.origine, 350); a.autreInfo = tmTxt(x.autreInfo, 350);
    a.categorieVin = TM_CATEG_VIN.some((o) => o[0] === String(x.categorieVin || '')) ? String(x.categorieVin) : ''; a.zoneVin = TM_ZONES_DAE.some((z) => z[0] === String(x.zoneVin || '')) ? String(x.zoneVin) : '';
    a.operations = uniq((Array.isArray(x.operations) ? x.operations : []).map(String).filter((m) => /^\d{1,2}$/.test(m)));
    a.colis = (Array.isArray(x.colis) ? x.colis : []).filter((c) => c && tmTxt(c.type, 2)).slice(0, 9).map((c) => ({ type: tmTxt(c.type, 2).toUpperCase(), ...(hasNum(c.nb) ? { nb: Math.round(num(c.nb)) } : {}) }));
    r = nb('quantiteL', 1e9, 'Quantité') || nb('tav', 100, 'Titre alcoométrique') || nb('prix', 1e9, 'Prix'); if (r) return r;
  }
  if (a.nc && !TM_RE.nc.test(a.nc)) return refus('Le code de la nomenclature combinée compte huit chiffres.', 'nc');
  return { article: a };
}
function tmNorm(db, s, old) {
  const vu = tmType(s.type) ? tmTypeDe(s) : old ? tmTypeDe(old) : ''; const daes = vu === 'daes'; const type = daes ? 'dae' : vu; if (!type) return { msg: 'Choisissez le type du titre de mouvement.', champ: 'type' };
  if (!isoValide(s.date)) return { msg: 'Indiquez la date de départ des marchandises.', champ: 'date' };
  const heure = tmTxt(s.heure, 5); if (heure && !TM_RE.heure.test(heure)) return { msg: 'Heure de départ invalide (hh:mm).', champ: 'heure' };
  const action = type !== 'dae' && s.action === 'enlevement' ? 'enlevement' : 'creation';
  const circulation = type === 'mvv' && action === 'creation' && TM_CIRCULATIONS.some((c) => c.id === s.circulation) ? s.circulation : 'france';
  const A = []; for (const x of (Array.isArray(s.articles) ? s.articles : [])) { if (!x || typeof x !== 'object') continue; const r = tmArticleNorm(type, x, A.length); if (r.msg) return r; A.push(r.article); }
  if (A.length > TM_MAX.articles) return { msg: `Un titre porte au plus ${TM_MAX.articles} produits.`, champ: 'articles' };
  const d = s.destinataire || {}; const tr = s.transport || {}; const duree = tmNombre(tr.duree);
  if (tr.duree !== undefined && tr.duree !== null && String(tr.duree).trim() !== '' && (duree === null || duree < 1 || duree > 99 || Math.round(duree) !== duree)) return { msg: 'Durée du transport : un nombre entier d’heures ou de jours.', champ: 'transport.duree' };
  const pays = tmTxt(s.paysTiers, 2).toUpperCase(); if (pays && !TM_RE.pays.test(pays)) return { msg: 'Pays de destination : code à deux lettres (exemple : CH).', champ: 'paysTiers' };
  const bex = tmTxt(s.bureauExport, 8); if (bex && !TM_RE.bureau.test(bex)) return { msg: 'Code du bureau d’export invalide : deux lettres puis six caractères.', champ: 'bureauExport' };
  const bde = tmTxt(s.bureauDest, 8); if (bde && !TM_RE.bureau.test(bde)) return { msg: 'Code du bureau de destination invalide : deux lettres puis six caractères.', champ: 'bureauDest' };
  const dj = tmDocumentsNorm(s.documents); if (dj.msg) return dj; // 0.186.0-alpha.1 : documents cités dans un DAE
  const f = s.facture || {}; if (f.date && !isoValide(f.date)) return { msg: 'Date de la facture invalide.', champ: 'facture.date' };
  return { titre: { type, action, circulation, date: s.date, heure,
    destinataire: { partenaireId: d.partenaireId ? String(d.partenaireId) : '', ident: tmTxt(d.ident, 16), tva: tmTxt(d.tva, 14), ut: tmTxt(d.ut, 35), ...tmAdresse(d) },
    livraison: { ident: tmTxt((s.livraison || {}).ident, 16), ...tmAdresse(s.livraison) }, expedition: tmAdresse(s.expedition), paysTiers: pays, bureauExport: bex, bureauDest: bde,
    facture: { numero: tmTxt(f.numero, 35), date: f.date || '' },
    transport: { mode: TM_MODES.some((m) => m[0] === String(tr.mode)) ? String(tr.mode) : '', duree, uniteDuree: tr.uniteDuree === 'J' ? 'J' : 'H', organisateur: TM_ORGANISATEURS.some((o) => o[0] === String(tr.organisateur)) ? String(tr.organisateur) : '1',
      transporteur: { tva: tmTxt((tr.transporteur || {}).tva, 14), ...tmAdresse(tr.transporteur) },
      unites: (Array.isArray(tr.unites) ? tr.unites : []).filter((u) => u && (u.code || u.immat)).slice(0, TM_MAX.unites).map((u) => ({ code: TM_UNITES.some((o) => o[0] === String(u.code)) ? String(u.code) : '2', immat: tmTxt(u.immat, 35), scelle: tmTxt(u.scelle, 35) })) },
    ...(daes || (old && old.droits !== undefined) ? { droits: daes ? 'acquittes' : '' } : {}),
    destinationType: daes ? tmDestDaes(s) : type === 'dae' ? (TM_DEST_TYPES.some((o) => o[0] === String(s.destinationType)) ? String(s.destinationType) : '1') : '', garantie: daes ? '4' : type === 'dae' ? (TM_GARANTS.some((o) => o[0] === String(s.garantie)) ? String(s.garantie) : tmReglage(db).garantie) : '',
    articles: A, ...(type === 'dae' && (dj.documents.length || (old && Array.isArray(old.documents))) ? { documents: dj.documents } : {}), notes: tmTxt(s.notes, TM_MAX.notes) } };
}
function tmSave(db, s, id, uid, maintenant) {
  const old = id ? tmDe(db, id) : null; if (id && !old) return fail('Titre de mouvement introuvable.'); if (old && old.statut === 'depose') return fail('Ce titre est déposé : rouvrez-le pour le modifier.');
  const n = tmNorm(db, s || {}, old); if (n.msg) return fail(n.msg, { champ: n.champ });
  let numero = tmTxt(s.numero, 22); if (!numero) numero = old && old.numero && tmTypeDe(old) === tmTypeDe(n.titre) ? old.numero : tmNumero(db, tmTypeDe(n.titre), n.titre.date, id);
  if (tmTitres(db).some((t) => t.id !== id && tmCle(t.numero) === tmCle(numero))) return fail(`Le n° de référence « ${numero} » est déjà porté par un autre titre.`, { champ: 'numero' });
  const opIds = uniq((Array.isArray(s.opIds) ? s.opIds : old ? old.opIds || [] : []).filter((o) => (db.ops || []).some((x) => x && x.id === o)));
  const le = maintenant || new Date().toISOString();
  if (!Array.isArray(db.titresMouvement)) db.titresMouvement = [];
  let rid = id;
  if (old) Object.assign(old, n.titre, { numero, opIds, maj: le, majPar: uid || '' });
  else { rid = nid(db, 'tm'); db.titresMouvement.push({ id: rid, numero, ...n.titre, opIds, statut: 'brouillon', par: uid || '', le }); }
  return okr({ id: rid, numero });
}
function tmDelete(db, id) {
  const t = tmDe(db, id); if (!t) return fail('Titre de mouvement introuvable.'); if (t.statut === 'depose' || (Array.isArray(t.historique) && t.historique.length)) return fail('Un titre déposé ne se supprime pas (il peut être rouvert).');
  db.titresMouvement = db.titresMouvement.filter((x) => x && x.id !== id); tmDocsRetirer(db, id); return okr();
}
// lien avec le journal : une opération (sortie, entrée de moûts) et son titre. Le lien est gardé du côté du titre (t.opIds) ;
// une sortie saisie depuis un titre porte aussi op.titreId. Une opération n'est jamais modifiée par un titre (campagne figée, droits).
// 0.133.0-alpha.1 : titre d'une opération montré dans son résumé (journal, registres, rapports) — n° rendu par Gamma 2 une fois déposé ;
// lu seulement (un titre ne modifie jamais une opération) ; index des titres par opération gardé par base (journal de milliers de lignes)
const TM_INDEX_OPS = new WeakMap();
function tmTitreDeOp(db, op) {
  if (!db || !op || !op.id || typeof docExpActif !== 'function' || !docExpActif(db, 'titresMouvement')) return null;
  const T = tmTitres(db); if (!T.length) return null; const sig = T.map((t) => `${t.id}:${(t.opIds || []).length}:${t.maj || t.le || ''}`).join('|');
  let C = TM_INDEX_OPS.get(db);
  if (!C || C.sig !== sig) { const M = new Map(); T.forEach((t) => (Array.isArray(t.opIds) ? t.opIds : []).forEach((id) => { if (!M.has(id)) M.set(id, t); })); C = { sig, M }; TM_INDEX_OPS.set(db, C); }
  return (op.titreId && tmDe(db, op.titreId)) || C.M.get(op.id) || null;
}
function tmOpTexte(db, op) {
  const t = tmTitreDeOp(db, op); if (!t) return ''; const ty = (tmType(tmTypeDe(t)) || {}).label || String(t.type || '').toUpperCase();
  return t.statut === 'depose' && t.reference ? `${ty} ${t.numero} déposé, n° ${t.reference}` : `${ty} ${t.numero} en brouillon`;
}
const tmDeOp = (db, opId) => { const op = (db.ops || []).find((x) => x && x.id === opId); return (op && op.titreId && tmDe(db, op.titreId)) || tmTitres(db).find((t) => (t.opIds || []).includes(opId)) || null; };
const tmOps = (db, t) => (db.ops || []).filter((o) => o && t && (o.titreId === t.id || (t.opIds || []).includes(o.id)));
function tmLierOp(db, id, opId, lier) {
  const t = tmDe(db, id); const op = (db.ops || []).find((x) => x && x.id === opId); if (!t || !op) return fail('Titre ou opération introuvable.');
  const autre = lier !== false ? tmDeOp(db, opId) : null; if (autre && autre.id !== id) return fail(`Cette opération est déjà reliée au titre ${autre.numero}.`);
  if (lier === false && op.titreId === id) return fail('Cette sortie a été saisie depuis ce titre : elle lui reste reliée.');
  t.opIds = uniq([...(t.opIds || []).filter((o) => o !== opId), ...(lier === false ? [] : [opId])]); return okr();
}

// ----- contrôles avant le fichier : ce que Gamma 2 refuserait -----
const tmExpedition = (db, t) => { const S = tmReglage(db); return t.action === 'enlevement' ? { ...t.expedition } : { nom: S.nom, rue: S.rue, numero: S.numero, cp: S.cp, ville: S.ville }; };
const tmArticleNom = (t, a, i) => a.code || a.designation || `produit n° ${i + 1}`;
function tmVerifier(db, t, maintenant) {
  const P = []; const S = tmReglage(db); const pt = (champ, msg, grave) => P.push({ champ, msg, grave: grave !== false });
  const adr = (a, champ, quoi) => { if (!a || !a.nom) pt(`${champ}.nom`, `Indiquez le nom ${quoi}.`); if (!a || !a.rue) pt(`${champ}.rue`, `Indiquez la rue ${quoi}.`); if (!a || !a.cp) pt(`${champ}.cp`, `Indiquez le code postal ${quoi}.`); if (!a || !a.ville) pt(`${champ}.ville`, `Indiquez la commune ${quoi}.`); };
  const daes = tmEstDaes(t); if (t.numero && (db.titresMouvement || []).some((x) => x && x.id !== t.id && x.type === t.type && String(x.numero || '').trim().toLowerCase() === String(t.numero).trim().toLowerCase())) pt('numero', 'Un autre titre porte déjà ce numéro : changez-le avant le dépôt.'); // 0.198.0-alpha.1 (audit T-03)
  if (daes) { if (!S.certifie) pt('reglages.certifie', 'Indiquez votre n° d’expéditeur certifié dans les réglages de l’expéditeur (DAES).'); else if (!TM_RE.accise.test(S.certifie)) pt('reglages.certifie', 'Votre n° d’expéditeur certifié est invalide (réglages de l’expéditeur).'); }
  else if (!S.accise) pt('reglages.accise', 'Indiquez votre n° d’accise dans les réglages de l’expéditeur.'); else if (!TM_RE.accise.test(S.accise)) pt('reglages.accise', 'Votre n° d’accise est invalide (réglages de l’expéditeur).');
  if (!S.nom || !S.rue || !S.cp || !S.ville) pt('reglages.adresse', 'Complétez le nom et l’adresse de l’expéditeur dans les réglages.');
  if (t.type === 'dae') { if (!S.entrepot && !daes) pt('reglages.entrepot', 'Indiquez le n° de votre entrepôt fiscal dans les réglages de l’expéditeur.'); if (!S.bureau) pt('reglages.bureau', 'Indiquez le code du bureau de douane dont vous dépendez dans les réglages.'); }
  if (!isoValide(t.date)) pt('date', 'Indiquez la date de départ des marchandises.'); if (!TM_RE.heure.test(t.heure || '')) pt('heure', 'Indiquez l’heure de départ des marchandises.');
  if (isoValide(t.date) && TM_RE.heure.test(t.heure || '') && maintenant && new Date(`${t.date}T${t.heure}:00`).getTime() < new Date(maintenant).getTime()) pt('date', 'La date et l’heure de départ sont passées : Gamma 2 demande un départ postérieur au dépôt du fichier.', false);
  const d = t.destinataire || {}; const enl = t.action === 'enlevement';
  if (enl) adr(t.expedition, 'expedition', 'du lieu d’enlèvement (locaux du vendeur)');
  else if (t.type === 'dae') {
    adr(d, 'destinataire', 'du destinataire'); const ty = t.destinationType;
    if (daes) { if (!d.ident) pt('destinataire.ident', 'Indiquez le n° d’accise du destinataire certifié.'); else if (/^FR/i.test(d.ident)) pt('destinataire.ident', 'Un DAES part vers un autre État de l’Union européenne : ce destinataire est en France (DSA).'); }
    else if (['1', '2', '4'].includes(ty) && !d.ident) pt('destinataire.ident', 'Indiquez le n° d’accise du destinataire.');
    if (ty === '1' && !daes && !(t.livraison || {}).ident) pt('livraison.ident', 'Indiquez le n° de l’entrepôt fiscal de livraison (il peut différer du n° d’accise du destinataire).');
    if (ty === '6' && !daes) { if (!t.bureauExport) pt('bureauExport', 'Indiquez le code du bureau d’export.'); if (!t.paysTiers) pt('paysTiers', 'Indiquez le pays de destination.'); }
    if (!(t.facture || {}).numero) pt('facture.numero', 'Indiquez le n° de la facture ou du bon de livraison (Gamma 2 l’exige pour un DAE).');
  } else {
    if (!d.nom) pt('destinataire.nom', 'Indiquez le nom du destinataire.');
    if (t.type === 'mvv' && t.circulation === 'export' && !t.paysTiers) pt('paysTiers', 'Indiquez le pays de destination.');
    if (t.type === 'mvv' && t.circulation !== 'france' && d.ident) pt('destinataire.ident', 'Le n° d’identification du destinataire ne s’applique qu’en France : retirez-le.');
  }
  const tr = t.transport || {};
  if (!tr.mode) pt('transport.mode', 'Indiquez le mode de transport.', t.type === 'dae'); if (!tr.duree) pt('transport.duree', 'Indiquez la durée du transport.', t.type === 'dae');
  if (tr.duree && tr.uniteDuree === 'H' && tr.duree > 24) pt('transport.duree', 'En heures, la durée du transport ne dépasse pas 24 : comptez en jours.');
  if (tr.duree && tr.uniteDuree === 'J' && t.type === 'dae' && tr.duree > 92) pt('transport.duree', 'La durée du transport d’un DAE ne dépasse pas 92 jours.');
  if (t.type === 'dae' && !(tr.unites || []).length) pt('transport.unites', 'Indiquez au moins une unité de transport (véhicule, remorque, conteneur).');
  (tr.unites || []).forEach((u, i) => { if (!u.immat) pt(`transport.unites.${i}.immat`, 'Indiquez l’immatriculation ou l’identité de l’unité de transport.', t.type === 'dae'); });
  const T = tr.transporteur || {}; if (T.nom && (!T.rue || !T.cp || !T.ville) && t.type === 'dae') pt('transport.transporteur', 'Complétez l’adresse du transporteur (rue, code postal, commune) ou retirez son nom.');
  if (!(t.articles || []).length) pt('articles', 'Ajoutez au moins un produit.');
  (t.articles || []).forEach((a, i) => { const k = (c) => `articles.${i}.${c}`; const nomA = tmArticleNom(t, a, i);
    if (t.type === 'mvv') {
      const p = tmProduitMvv(a.produit); if (!p) { pt(k('produit'), `${nomA} : choisissez le type de produit.`); return; } const col = (c) => tmMvvCol(a.produit, c);
      if (!a.nc) pt(k('nc'), `${nomA} : indiquez le code de la nomenclature combinée.`, false); else if (!p.nc.includes(a.nc)) pt(k('nc'), `${nomA} : le code ${a.nc} n’est pas proposé par la douane pour « ${p.label} » (à vérifier).`, false);
      if (col('ao') === 'R' && !a.ao) pt(k('ao'), `${nomA} : indiquez l’appellation d’origine (AOP, IGP ou sans indication).`);
      if (col('appellation') === 'R' && !a.appellation) pt(k('appellation'), `${nomA} : indiquez le code de l’appellation (table de la douane).`); else if (a.appellation && (a.appellation.length < 5 || a.appellation.length > 8)) pt(k('appellation'), `${nomA} : le code de l’appellation compte cinq à huit caractères.`);
      else if (a.appellation && a.appellation[0] !== '3' && !tmAppellationLibelle(a.appellation)) pt(k('appellation'), `${nomA} : le code d’appellation ${a.appellation} n’est pas dans la table relevée (à vérifier dans GAMREF).`, false);
      if (col('cepage') === 'R' && !a.cepage) pt(k('cepage'), `${nomA} : indiquez le cépage (code de la table de la douane).`); else if (a.cepage && !tmCepageLibelle(a.cepage)) pt(k('cepage'), `${nomA} : le code de cépage ${a.cepage} n’est pas dans la table relevée (à vérifier dans GAMREF).`, false);
      if (col('zone') === 'R' && !a.zone) pt(k('zone'), `${nomA} : indiquez la zone viticole.`);
      if (col('refracto') === 'R' && (!a.refractoUnite || !(a.refracto > 0))) pt(k('refracto'), `${nomA} : indiquez le TAV total (% vol) ou la masse volumique (g/cm³) du moût.`);
      if (a.refractoUnite === TM_REFRACTO[1] && a.refracto >= 10) pt(k('refracto'), `${nomA} : la masse volumique s’écrit en g/cm³ (exemple : 1,0745).`);
      if (col('sucre') === 'R' && !(a.sucre > 0)) pt(k('sucre'), `${nomA} : indiquez la teneur en sucre.`);
      if (col('manips') === 'R' && !(a.manips || []).length) pt(k('manips'), `${nomA} : indiquez les manipulations du moût (« Aucune manipulation » s’il n’y en a pas).`);
      if ((a.manips || []).includes('0') && a.manips.length > 1) pt(k('manips'), `${nomA} : « Aucune manipulation » ne se combine pas avec une autre.`);
      if ((a.manips || []).includes('8') && !a.manipCommentaire) pt(k('manipCommentaire'), `${nomA} : précisez la manipulation « Autres » (50 caractères au plus).`, false);
      if (col('recipient') && a.recipients) {
        if (!(a.nbRecipients > 0)) pt(k('nbRecipients'), `${nomA} : indiquez le nombre de récipients.`); if (!(a.contenance > 0)) pt(k('contenance'), `${nomA} : indiquez la contenance d’un récipient (en litres, 60 au plus).`);
        if (!(a.poidsBrut > 0)) pt(k('poidsBrut'), `${nomA} : indiquez le poids brut.`); if (!(a.poidsNet > 0)) pt(k('poidsNet'), `${nomA} : indiquez le poids net.`);
        if (col('nvVolume') === 'R' && !(a.volumeHL > 0)) pt(k('volumeHL'), `${nomA} : indiquez le volume total.`);
      } else { if (col('vracPoids') === 'R' && !(a.poidsNet > 0)) pt(k('poidsNet'), `${nomA} : indiquez le poids net (en kg).`); if (col('vracVolume') === 'R' && !(a.volumeHL > 0)) pt(k('volumeHL'), `${nomA} : indiquez le volume total (en hL).`); }
    } else {
      if (!/^[A-Z][0-9]{3}$/.test(a.accise || '')) pt(k('accise'), `${nomA} : choisissez la catégorie de produit soumis à accise.`);
      if (!a.nc) pt(k('nc'), `${nomA} : indiquez le code de la nomenclature combinée (huit chiffres).`);
      if (!(a.quantiteL > 0)) pt(k('quantiteL'), `${nomA} : indiquez la quantité (en litres).`); if (!(a.poidsNet > 0)) pt(k('poidsNet'), `${nomA} : indiquez le poids net (en kg).`); if (!(a.poidsBrut > 0)) pt(k('poidsBrut'), `${nomA} : indiquez le poids brut (en kg).`);
      if (a.poidsBrut > 0 && a.poidsNet > 0 && a.poidsBrut < a.poidsNet) pt(k('poidsBrut'), `${nomA} : le poids brut ne peut pas être inférieur au poids net.`);
      if (!(a.tav > 0)) pt(k('tav'), `${nomA} : indiquez le titre alcoométrique (% vol).`);
      if (!(a.colis || []).length) pt(k('colis'), `${nomA} : indiquez le conditionnement (vrac, bouteilles, cartons…).`);
      (a.colis || []).forEach((c) => { const def = tmColis(c.type); if (def && def.nb && !(c.nb > 0)) pt(k('colis'), `${nomA} : indiquez le nombre de colis « ${def.label} ».`); });
      if (/^W/.test(a.accise || '') && !a.categorieVin) pt(k('categorieVin'), `${nomA} : indiquez la catégorie du produit vitivinicole.`);
    }
    if (a.poidsBrut > 0 && a.poidsNet > 0 && a.poidsBrut < a.poidsNet && t.type === 'mvv') pt(k('poidsBrut'), `${nomA} : le poids brut ne peut pas être inférieur au poids net.`);
  });
  return P;
}
const tmGraves = (P) => P.filter((p) => p.grave);

// ----- le fichier pour Gamma 2 -----
// nombre écrit pour la douane : point décimal, décimales inutiles retirées
const tmNb = (v, dec) => { const n = num(v); if (!(n >= 0)) return ''; const s = n.toFixed(dec === undefined ? 2 : dec); return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s; };
// objet sans balise vide (une balise présente mais vide fait échouer le dépôt)
function tmSansVides(o) {
  if (Array.isArray(o)) { const L = o.map(tmSansVides).filter((x) => x !== undefined); return L.length ? L : undefined; }
  if (o && typeof o === 'object') { const r = {}; Object.keys(o).forEach((k) => { const v = tmSansVides(o[k]); if (v !== undefined) r[k] = v; }); return Object.keys(r).length ? r : undefined; }
  if (o === '' || o === null || o === undefined) return undefined; return o;
}
const tmLangue = (v) => (v ? { _content_: v, __language: 'fr' } : undefined);
const tmBrouillonNom = (t, maintenant) => { const d = new Date(maintenant || Date.now()); return `${t.numero} ${pad(d.getDate())}${pad(d.getMonth() + 1)}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`.slice(0, 50); };
const tmDuree = (t, jour) => { const tr = t.transport || {}; return tr.duree ? `${tr.uniteDuree === 'J' ? jour : 'H'}${pad(Math.round(tr.duree))}` : ''; };
function tmObjetDae(db, t, maintenant) {
  const S = tmReglage(db); const d = t.destinataire || {}; const l = t.livraison || {}; const daes = tmEstDaes(t); const ty = daes ? tmDestDaes(t) : t.destinationType || '1'; const tr = t.transport || {}; const T = tr.transporteur || {};
  const liv = { nom: l.nom || d.nom, rue: l.rue || d.rue, numero: l.rue ? l.numero : d.numero, cp: l.cp || d.cp, ville: l.ville || d.ville };
  return { DraftName: tmBrouillonNom(t, maintenant), SubmittedDraftOfEADESAD: {
    ConsigneeTrader: { Traderid: ['1', '2', '4', '9', '10'].includes(ty) || (ty === '6' && d.ident) ? d.ident : '', TraderName: d.nom, StreetName: d.rue, StreetNumber: d.numero, Postcode: d.cp, City: d.ville },
    ...(ty === '6' ? { ExportCountryDestination: { CountryDestination: t.paysTiers } } : {}),
    ConsignorTrader: { TraderExciseNumber: daes ? S.certifie : S.accise },
    PlaceOfDispatchTrader: { ReferenceOfTaxWarehouse: daes ? '' : S.entrepot, TraderName: S.nom, StreetName: S.rue, StreetNumber: S.numero, Postcode: S.cp, City: S.ville },
    ...(ty === '6' ? { DeliveryPlaceCustomsOffice: { ReferenceNumber: t.bureauExport } } : { DeliveryPlaceTrader: { Traderid: ty === '1' ? l.ident : '', TraderName: liv.nom, StreetName: liv.rue, StreetNumber: liv.numero, Postcode: liv.cp, City: liv.ville } }),
    ...(T.nom ? { FirstTransporterTrader: { VatNumber: T.tva, TraderName: T.nom, StreetName: T.rue, StreetNumber: T.numero, Postcode: T.cp, City: T.ville } } : {}),
    TransportDetails: (tr.unites || []).map((u, i) => ({ TransportUnitCode: u.code, IdentityOfTransportUnits: u.immat, CommercialSealIdentification: u.scelle, ...(!i && typeof tfMentionTitre === 'function' ? { ComplementaryInformation: tmLangue(tfMentionTitre(db, t)) } : {}) })), // 0.193.0-alpha.1 : mention « travail à façon » (case 16f)
    EadEsad: { LocalReferenceNumber: t.numero, InvoiceNumber: (t.facture || {}).numero, InvoiceDate: (t.facture || {}).date, OriginTypeCode: daes ? 3 : 1, DateOfDispatch: t.date, TimeOfDispatch: `${t.heure}:00` },
    HeaderEadEsad: { DestinationTypeCode: +ty, JourneyTime: tmDuree(t, 'D'), TransportArrangement: +(tr.organisateur || 1) },
    TransportMode: { TransportModeCode: tr.mode },
    DocumentCertificate: tmDocumentsFichier(t),
    MovementGuarantee: { GuarantorTypeCode: daes ? 4 : +(t.garantie || S.garantie || 1) },
    BodyEadEsad: (t.articles || []).map((a, i) => ({ BodyRecordUniqueReference: String(i + 1), ExciseProductCode: a.accise, CnCode: a.nc, Quantity: tmNb(a.quantiteL, 3), GrossMass: tmNb(a.poidsBrut, 2), NetMass: tmNb(a.poidsNet, 2),
      AlcoholicStrengthByVolumeInPercentage: tmNb(a.tav, 2), FiscalMarkUsedFlag: a.marqueFiscale ? 1 : 0, FiscalMark: tmLangue(a.marqueFiscale), DesignationOfOrigin: tmLangue(a.origine), CommercialDescription: tmLangue(a.descCom), BrandNameOfProducts: tmLangue(a.marque),
      Package: (a.colis || []).map((c) => ({ KindOfPackages: c.type, NumberOfPackages: c.nb > 0 ? String(c.nb) : '' })),
      ...(/^W/.test(a.accise || '') && a.categorieVin ? { WineProduct: { WineProductCategory: +a.categorieVin, WineGrowingZoneCode: ['1', '3'].includes(a.categorieVin) ? a.zoneVin : '', OtherInformation: tmLangue(a.autreInfo), WineOperation: (a.operations || []).map((c) => ({ WineOperationCode: c })) } } : {}) })),
    Attributes: { SubmissionMessageType: daes ? 3 : 1, DeferredSubmissionFlag: 0 },
    CompetentAuthorityDispatchOffice: { ReferenceNumber: S.bureau } } };
}
function tmObjetMvvDsa(db, t, maintenant) {
  const S = tmReglage(db); const enl = t.action === 'enlevement'; const mvv = t.type === 'mvv'; const circ = (TM_CIRCULATIONS.find((c) => c.id === t.circulation) || TM_CIRCULATIONS[0]); const tr = t.transport || {}; const T = tr.transporteur || {};
  const nous = { ident: S.accise, tva: S.tva, nom: S.nom, rue: S.rue, numero: S.numero, cp: S.cp, ville: S.ville };
  const d = enl ? nous : t.destinataire || {}; const l = enl ? { ...nous, ident: S.entrepot } : t.livraison || {}; const exp = tmExpedition(db, t);
  const article = (a, i) => { if (!mvv) return { nRefArt: String(i + 1), CategorieProduitAccise: a.accise, CnCode: a.nc, Prix: a.prix > 0 ? tmNb(a.prix, 2) : '', Quantite: tmNb(a.quantiteL, 3), PoidsBrut: tmNb(a.poidsBrut, 2), PoidsNet: tmNb(a.poidsNet, 2), TenAlc: tmNb(a.tav, 2), MarFisc: a.marqueFiscale, DescCom: a.descCom, NomMarqProd: a.marque,
      Conditionnement: (a.colis || []).map((c) => ({ TypeCol: c.type, NbCol: c.nb > 0 ? String(c.nb) : '' })),
      ...(/^W/.test(a.accise || '') && a.categorieVin ? { ProduitVinicole: { CategProduitVini: +a.categorieVin, WineGrowingZoneCode: ['1', '3'].includes(a.categorieVin) ? a.zoneVin : '', AutreInfo: a.autreInfo, OperationVinicole: (a.operations || []).map((c) => ({ CodeManipu: c })) } } : {}) };
    const col = (c) => tmMvvCol(a.produit, c); const rec = !!col('recipient') && a.recipients;
    return { nRefArt: String(i + 1), TypeProduit: a.produit, ...(col('recipient') ? { ProduitRecipient: rec ? 1 : 0 } : {}), AppellationOrigine: col('ao') ? a.ao : '', AppellationAbregee: col('appellation') ? a.appellation : '', Millesime: col('millesime') ? a.millesime : '', Cepage: col('cepage') ? a.cepage : '',
      ...(col('refracto') && a.refractoUnite && a.refracto > 0 ? { UniteIndiceRefractometrique: a.refractoUnite, IndiceRefractometrique: tmNb(a.refracto, a.refractoUnite === TM_REFRACTO[0] ? 1 : 4) } : {}), TeneurSucre: col('sucre') && a.sucre > 0 ? tmNb(a.sucre, 1) : '',
      ...(rec ? { NbRecipient: tmNb(a.nbRecipients, 0), Contenance: tmNb(a.contenance, 2), PoidsBrutRecipient: tmNb(a.poidsBrut, 2), PoidsNetRecipient: tmNb(a.poidsNet, 2), VolumeTotalRecipient: col('nvVolume') && a.volumeHL > 0 ? tmNb(a.volumeHL, 2) : '' } : {}),
      CnCode: a.nc, CodeZoneViti: col('zone') ? a.zone : '', ...(rec ? {} : { PoidsNet: col('vracPoids') && a.poidsNet > 0 ? tmNb(a.poidsNet, 2) : '', VolumeTotal: col('vracVolume') && a.volumeHL > 0 ? tmNb(a.volumeHL, 2) : '' }),
      ManipulationMouts: col('manips') ? (a.manips || []).map((c) => ({ CodeManipulationMouts: c })) : [], CommentaireManipulationMout: col('manips') ? a.manipCommentaire : '' }; };
  return { NomBrouillon: tmBrouillonNom(t, maintenant), MVVDSA: {
    Entete: { TypeAction: (TM_ACTIONS.find((x) => x.id === t.action) || TM_ACTIONS[0]).code }, Circulation: { TypeCirculation: circ.code }, ReferenceMouvement: { TypeDocument: mvv ? 'MVV' : 'DSA', Regularisation: 0 },
    ReferenceTrajet: { LRN: t.numero, Nfact: (t.facture || {}).numero, DateFact: (t.facture || {}).date, DateDepartMarchandises: t.date, HeureDepartMarchandise: t.heure ? `${t.heure}:00` : '' },
    Destinataire: { IDDest: circ.id === 'france' ? d.ident : '', TVADest: mvv && circ.id === 'ue' ? d.tva : '', NomDest: d.nom, AdrDest: d.rue, NumAdrDest: d.numero, CPDest: d.cp, VilleDest: d.ville, NumUT: mvv ? '' : (t.destinataire || {}).ut },
    ...(mvv && circ.id === 'export' ? { PaysTiersDestination: { PaysTiersDestination: t.paysTiers }, BureauExport: { RefBurExport: t.bureauExport } } : { LieuLivraison: { IDOpeLiv: l.ident, NomOpeLiv: l.nom, AdrOpeLiv: l.rue, NumAdrOpeLiv: l.numero, CPOpeLiv: l.cp, VilleOpeLiv: l.ville } }),
    ...(mvv && circ.id === 'france' ? { AutoriteCompetenteLieuDestination: { CodeBurDest: enl ? S.bureau : t.bureauDest } } : {}),
    Expediteur: { IDExp: S.accise, TVAExp: mvv && circ.id === 'ue' ? S.tva : '', NomExp: S.nom, AdrExp: S.rue, NumAdrExp: S.numero, CPExp: S.cp, VilleExp: S.ville },
    LieuExpedition: { NRefEntrFis: enl ? '' : S.entrepot, NomLiExp: exp.nom, AdrLiExp: exp.rue, NumAdrLiExp: exp.numero, CPLiExp: exp.cp, VilleLiExp: exp.ville },
    ...(mvv ? { AutoriteCompetenteLieuExpedition: { CodeBurExp: S.bureau } } : {}),
    ModeTransport: { Duree: tmDuree(t, 'J'), ModeTransp: tr.mode }, Transporteur: { NumTVAOrgTransp: T.tva, NomOrgTransp: T.nom, AdrOrgTransp: T.rue, NumAdrOrgTransp: T.numero, CPOrgTransp: T.cp, VilleOrgTransp: T.ville },
    DetailsTransport: (tr.unites || []).map((u) => ({ TransportUnitCode: u.code, IDUnitTransp: u.immat })), Article: (t.articles || []).map(article) } };
}
const tmObjet = (db, t, maintenant) => tmSansVides(t.type === 'dae' ? tmObjetDae(db, t, maintenant) : tmObjetMvvDsa(db, t, maintenant));
const tmFichierNom = (t) => `gamma2-${tmTypeDe(t)}-${String(t.numero || '').replace(/[^A-Za-z0-9_-]+/g, '-')}.json`;
// le fichier à déposer dans Gamma 2 (« Intégration DTI+ ») ; refusé tant qu'un point bloquant reste
function tmFichier(db, id, maintenant) {
  const t = typeof id === 'string' ? tmDe(db, id) : id; if (!t) return fail('Titre de mouvement introuvable.');
  const P = tmVerifier(db, t, maintenant); const G = tmGraves(P); if (G.length) return fail(G.length === 1 ? G[0].msg : `${G.length} points à corriger avant de préparer le fichier. Le premier : ${G[0].msg}`, { champ: G[0].champ, points: P });
  const objet = tmObjet(db, t, maintenant); return okr({ nom: tmFichierNom(t), objet, texte: JSON.stringify(objet, null, 2), points: P });
}
// dépôt : le titre est figé tel qu'envoyé, avec le n° rendu par Gamma 2 (CRA d'un DAE, n° du MVV ou du DSA)
function tmDeposer(db, id, s, uid, maintenant) {
  const t = tmDe(db, id); if (!t) return fail('Titre de mouvement introuvable.'); if (t.statut === 'depose') return fail('Titre déjà déposé.');
  const le = isoValide(s && s.deposeLe) ? s.deposeLe : todayISO(); if (le > todayISO()) return fail('La date du dépôt ne peut pas être dans le futur.', { champ: 'deposeLe' });
  const ref = tmTxt(s && s.reference, 40); if (!ref) return fail('Indiquez le n° de référence rendu par Gamma 2.', { champ: 'reference' });
  const G = tmGraves(tmVerifier(db, t)); if (G.length) return fail(`Ce titre a encore ${G.length} point(s) à corriger : ${G[0].msg}`, { champ: G[0].champ });
  t.statut = 'depose'; t.deposeLe = le; t.deposePar = uid || ''; t.reference = ref; t.instantane = { objet: tmObjet(db, t, maintenant), le: maintenant || new Date().toISOString(), ops: tmOpsAuDepot(db, t) };
  return okr();
}
function tmRouvrir(db, id, motif, uid, maintenant) {
  const t = tmDe(db, id); if (!t) return fail('Titre de mouvement introuvable.'); if (t.statut !== 'depose') return fail('Ce titre n’est pas déposé.');
  const m = tmTxt(motif, 300); if (!m) return fail('Indiquez le motif de la réouverture.', { champ: 'motif' });
  t.historique = [...(Array.isArray(t.historique) ? t.historique : []), { deposeLe: t.deposeLe, reference: t.reference || '', instantane: t.instantane || null, rouvertLe: maintenant || new Date().toISOString(), motif: m, par: uid || '' }];
  t.statut = 'brouillon'; delete t.deposeLe; delete t.instantane; delete t.reference; delete t.deposePar; return okr();
}

// ----- titre déposé confronté au journal (0.203.0-alpha.1, audit L5-08) -----
// quantité d'une opération reliée : { q, u: 'L' | 'kg' | 'flacons' } ; ex = expédition visée d'une mise en carton
function tmOpQuantite(op) {
  if (!op) return null; if (op.type === 'apport') return { q: num(op.kg), u: 'kg' }; if (op.type === 'casse') return { q: num(op.nb), u: 'flacons' };
  if (op.type === 'entree_mout') return { q: r2(sum(typeof moutLots === 'function' ? moutLots(op) : [], (l) => num(l.vol))), u: 'L' }; return { q: r2(num(op.volL)), u: 'L' };
}
const tmQteTexte = (x) => (x.u === 'kg' ? `${fmt(x.q, 0)} kg` : x.u === 'flacons' ? `${fmt(x.q, 0)} flacons` : `${fmt(x.q / 100, 2)} hL`);
// expédition d'une mise en carton citée par un titre : celle du jour du dépôt (exId), sinon la dernière
function tmHabEtat(db, habId, exId) {
  const h = (db.habillages || []).find((x) => x && x.id === habId); if (!h) return null; const L = Array.isArray(h.expeditions) && h.expeditions.length ? habExpeditions(h) : []; if (!L.length) return exId ? null : { date: h.date || '', q: num(h.nb), u: 'flacons', exId: '' };
  const e = exId ? L.find((x) => x.id === exId) : L[L.length - 1]; return e ? { date: e.date || '', q: num(e.nb), u: 'flacons', exId: e.id || '' } : null;
}
// ce que disaient les saisies reliées le jour du dépôt : [{ id, kind: 'op' | 'hab', date, q, u, exId? }]
function tmOpsAuDepot(db, t) {
  const H = uniq((t.articles || []).map((a) => a && a.habId).filter(Boolean)).map((id) => { const e = tmHabEtat(db, id); return e ? { id, kind: 'hab', ...e } : null; }).filter(Boolean);
  return [...tmOps(db, t).map((o) => ({ id: o.id, kind: 'op', date: o.date || '', ...tmOpQuantite(o) })), ...H];
}
const tmQteEgale = (a, b) => Math.abs(num(a) - num(b)) <= 0.5;
/* écarts d'un titre déposé avec les saisies reliées, corrigées ensuite : [{ k: quantite | date | absente, id, kind, msg }] ; rien n'est modifié.
   Saisie connue au dépôt : comparée à ce qu'elle disait ce jour-là. Titre déposé sans ce relevé (version antérieure) ou sortie saisie après
   le dépôt : comparée à la quantité du produit qui porte la même opération ou le même lot, et à la date de départ. */
function tmEcarts(db, t) {
  if (!t || t.statut !== 'depose') return []; const out = []; const add = (k, id, kind, msg) => out.push({ k, id, kind, msg }); const S = Array.isArray((t.instantane || {}).ops) ? t.instantane.ops.filter((x) => x && x.id) : []; const vus = new Set();
  const comparer = (s, now) => {
    if (now.date !== s.date) add('date', s.id, s.kind, `Saisie datée du ${fmtDate(now.date)} : elle était datée du ${fmtDate(s.date)} au dépôt du titre.`);
    if (now.u !== s.u || !tmQteEgale(now.q, s.q)) add('quantite', s.id, s.kind, `Saisie du ${fmtDate(now.date)} : ${tmQteTexte(now)} aujourd’hui, ${tmQteTexte(s)} au dépôt du titre.`);
  };
  S.forEach((s) => {
    vus.add(s.id); let now = null; if (s.kind === 'hab') now = tmHabEtat(db, s.id, s.exId || ''); else { const o = (db.ops || []).find((x) => x && x.id === s.id); if (o) now = { date: o.date || '', ...tmOpQuantite(o) }; }
    if (!now) add('absente', s.id, s.kind || 'op', `La saisie du ${fmtDate(s.date)} (${tmQteTexte(s)}) reliée à ce titre n’existe plus.`); else comparer(s, now);
  });
  const reste = tmOps(db, t).filter((o) => !vus.has(o.id) && (o.type === 'sortie' || o.type === 'entree_mout')); if (!reste.length) return out;
  const R = getR(db); const par = new Map(); const tL = (a) => (t.type === 'mvv' ? num(a.volumeHL) * 100 : num(a.quantiteL));
  reste.forEach((o) => { const lots = o.type === 'entree_mout' ? [] : [tmLotDeOp(db, R, o)]; const A = (t.articles || []).filter((a) => a && (a.opId ? a.opId === o.id : lots.includes(a.lotId)) && tL(a) > 0); if (!A.length) return; const cle = A.map((a) => a.id).join('|'); const g = par.get(cle) || { A, ops: [] }; g.ops.push(o); par.set(cle, g); });
  par.forEach((g) => {
    const q = sum(g.ops, (o) => tmOpQuantite(o).q); const v = sum(g.A, tL); const o = g.ops[g.ops.length - 1];
    if (!tmQteEgale(q, v)) add('quantite', o.id, 'op', `Saisie du ${fmtDate(o.date)} : ${tmQteTexte({ q, u: 'L' })} aujourd’hui, ${tmQteTexte({ q: v, u: 'L' })} sur le titre déposé.`);
    if (o.date !== t.date && g.ops.length === 1) add('date', o.id, 'op', `Saisie datée du ${fmtDate(o.date)} : le titre déposé part le ${fmtDate(t.date)}.`);
  });
  return out;
}
// titres déposés en écart, gardés par base (journal, DRM, dossiers) ; du, au : seulement les saisies ou le départ de la période
const TM_ECARTS_CACHE = new WeakMap();
function tmTitresEnEcart(db, du, au) {
  if (typeof docExpActif !== 'function' || !docExpActif(db, 'titresMouvement')) return []; let L = TM_ECARTS_CACHE.get(db);
  if (!L || L.titres !== db.titresMouvement || L.ops !== db.ops) { L = { titres: db.titresMouvement, ops: db.ops, L: tmTitres(db).filter((t) => t.statut === 'depose').map((t) => ({ t, ecarts: tmEcarts(db, t) })).filter((x) => x.ecarts.length) }; TM_ECARTS_CACHE.set(db, L); }
  const dans = (d) => isoOK(d) && d >= du && d <= au; if (!du) return L.L;
  return L.L.filter((x) => dans(x.t.date) || x.ecarts.some((e) => dans(((db.ops || []).find((o) => o && o.id === e.id) || {}).date)));
}
const tmEcartsOp = (db, op) => { const t = tmTitreDeOp(db, op); return t ? tmEcarts(db, t).filter((e) => e.id === op.id) : []; };

// ----- préremplissage depuis la cave -----
const TM_MASSE_VOL = { mout: 1.075, vin: 0.994 }; // kg par litre, valeurs proposées (à corriger d'après la pesée)
const tmKg = (v) => Math.round(v * 10) / 10;
// nature d'un lot pour la douane : rebêches (vin sans indication, sous DAE ou DSA), lies et bourbes (MVV), moût (MVV), vin mousseux en flacons, vin
function tmNatureLot(db, R, lot) {
  if (!lot) return 'vin'; const fr = lot.fractionId || ''; const role = fr && typeof fracRole === 'function' ? fracRole(db, fr) : '';
  if (role === 'rebeche') return 'rebeche'; if ((typeof lotEstLies === 'function' && lotEstLies(lot)) || /^(lies|bourbes)$/.test(fr)) return 'lies';
  // 0.204.0-alpha.1 (audit L4-05) : catégorie prouvée (16lb) — un moût muté est un produit intermédiaire (DAE), jamais un moût (MVV)
  const c = lotCategorie(db, R, lot.id); if (c.prouvee || c.id === 'cuve_close') return { liqueur: 'mute', cuve_close: 'mousseux', gazeifie: 'mousseux' }[c.id] || 'petillant';
  if (R && R.tir && R.tir[lot.id]) return 'mousseux'; return typeof stadePhase === 'function' && ['mout', 'ferm'].includes(stadePhase(db, lot.stade)) ? 'mout' : 'vin';
}
// ce que l'on sait d'un lot pour un titre : désignation (revendication, crus), appellation, couleur, millésime, cépage principal, analyses
function tmLotInfos(db, R, lotId, date) {
  const lot = (R && R.lots && R.lots[lotId]) || (db.lots || []).find((l) => l && l.id === lotId) || null; if (!lot) return null;
  const comp = R && R.lots && R.lots[lotId] ? composition(db, R, lotId) : { cepages: {}, crus: {}, millesimes: {} };
  const tri = (o) => Object.keys(o || {}).filter((k) => k && k !== '?').sort((a, b) => o[b] - o[a]);
  const cep = tri(comp.cepages); const crus = tri(comp.crus).map((c) => ((db.crus || []).find((x) => x && x.id === c) || {}).nom).filter(Boolean);
  const A = typeof lotAppellations === 'function' && R && R.lots && R.lots[lotId] ? lotAppellations(db, R, lotId).filter((a) => a.appId) : [];
  const app = A[0] || null; const appDef = app ? ((db.lists && db.lists.appellations) || []).find((x) => x && x.id === app.appId) : null;
  const signe = String((appDef && appDef.ref && appDef.ref.signe) || '').toUpperCase(); const nomApp = app ? app.label : typeof champenois === 'function' && champenois(db) ? 'Champagne' : '';
  const an = typeof essaiDernieresLot === 'function' ? essaiDernieresLot(db, lotId, date) : {};
  const mill = lot.millesime && lot.millesime !== 'NV' && /^(19|20)\d\d$/.test(String(lot.millesime)) ? String(lot.millesime) : '';
  const cepNoms = cep.slice(0, 4).map((c) => (((db.lists && db.lists.cepages) || []).find((x) => x && x.id === c) || {}).label || '').filter(Boolean);
  const cat = lotCategorie(db, R, lotId); const ti = lotTitre(db, R, lotId, 'tav', date); // 0.204.0-alpha.1 : catégorie, TAV après la dernière opération qui le change
  return { lot, cat, catTexte: cat.prouvee || cat.mentions.length ? catTexte(cat) : '', nature: tmNatureLot(db, R, lot), code: lot.code || '', couleur: lot.couleur || '', millesime: mill, cepageId: cep[0] || '', cepages: cepNoms, crus: crus.slice(0, 6), appellation: nomApp, niveau: app ? app.niveauLabel || '' : '', ao: /IGP/.test(signe) ? '2' : nomApp ? '1' : '',
    qualif: lot.qualif && lot.qualif !== 'conv' ? qLabel(lot.qualif) : '', tav: ti ? ti.v : an.tav ? an.tav.v : an.tap ? an.tap.v : null, tap: an.tap ? an.tap.v : null, densite: an.densite ? an.densite.v : null,
    designation: [nomApp, app && app.niveauLabel, cat.prouvee || cat.mentions.length ? catTexte(cat) : '', typeof couleurLabel === 'function' && lot.couleur ? couleurLabel(db, lot.couleur) : '', mill, lot.qualif && lot.qualif !== 'conv' ? qLabel(lot.qualif) : '', crus.length ? `crus : ${crus.slice(0, 6).join(', ')}` : '', cepNoms.length ? `cépages : ${cepNoms.join(', ')}` : ''].filter(Boolean).join(' · ') };
}
// article proposé pour un lot : o { volL, produit (MVV), nb + contenanceL (flacons), fini }
function tmArticleDepuisLot(db, R, type, lotId, o) {
  const I = tmLotInfos(db, R, lotId, o && o.date); const S = tmReglage(db); const volL = num(o && o.volL); const base = { lotId: lotId || '', code: I ? I.code : '', designation: I ? I.designation : '', ...(o && o.opId ? { opId: o.opId } : {}), ...(o && o.finiId ? { finiId: o.finiId } : {}) };
  const nature = I ? I.nature : 'vin'; const mout = nature === 'mout'; const reb = nature === 'rebeche';
  if (type === 'mvv') {
    const lies = nature === 'lies'; const produit = (o && o.produit) || (lies ? 'M007' : 'M003'); const P = tmProduitMvv(produit); const dens = I && I.densite > 0.9 && I.densite < 1.2 ? I.densite : TM_MASSE_VOL.mout;
    return { ...base, produit, recipients: false, ao: tmMvvCol(produit, 'ao') ? (I && I.ao) || '' : '', appellation: tmMvvCol(produit, 'appellation') && I ? tmAppellationPropose(I.appellation, I.couleur, {}) : '', millesime: tmMvvCol(produit, 'millesime') && I ? I.millesime : '',
      cepage: tmMvvCol(produit, 'cepage') && I ? tmCepageCode(db, I.cepageId) : '', zone: tmMvvCol(produit, 'zone') ? S.zoneMvv : '', nc: P ? P.nc[0] : '',
      ...(tmMvvCol(produit, 'refracto') ? (I && I.densite > 0.9 && I.densite < 1.2 ? { refractoUnite: TM_REFRACTO[1], refracto: I.densite } : I && I.tap > 0 ? { refractoUnite: TM_REFRACTO[0], refracto: Math.round(I.tap * 10) / 10 } : { refractoUnite: TM_REFRACTO[0] }) : {}),
      manips: [], ...(volL > 0 ? { volumeHL: Math.round(volL) / 100, poidsNet: tmKg(volL * (lies ? 1 : dens)) } : {}) };
  }
  const igp = !!I && I.ao === '2'; // 0.204.0-alpha.1 : vin muté = produit intermédiaire (I000), pétillant = vin tranquille au sens de l'accise (W200), jusqu'à 1,2 % vol pas d'accise
  // (directive 92/83/CEE, articles 8 et 17) ; codes de nomenclature à compléter (laissés vides : signalés parmi les points à corriger)
  const mute = nature === 'mute'; const petillant = nature === 'petillant'; const sansAlcool = !!I && I.cat.mentions.includes('desalc_total');
  const mousseux = !mute && !petillant && (!!(o && o.fini) || nature === 'mousseux'); const accise = sansAlcool ? '' : mute ? 'I000' : mousseux ? 'W300' : 'W200'; const flacons = num(o && o.nb) > 0; const blanc = !I || I.couleur !== 'rouge';
  const champ = !!I && tmCle(I.appellation) === 'champagne'; const aop = !!(I && I.ao) && !reb; const nc = sansAlcool ? '22029919' : (igp && !reb) || mute || petillant ? '' : mousseux ? (champ ? '22041011' : '22041093') : aop ? (blanc ? '22042938' : '22042958') : blanc ? '22042983' : '22042984';
  const net = volL > 0 ? tmKg(volL * (mout ? TM_MASSE_VOL.mout : TM_MASSE_VOL.vin)) : null; const tare = flacons ? num(o.nb) * (num(o.contenanceL) >= 1.4 ? 1.7 : 0.85) : 0;
  return { ...base, accise, nc, ...(volL > 0 ? { quantiteL: Math.round(volL * 100) / 100, poidsNet: net, poidsBrut: tmKg(net + tare) } : {}), ...(I && I.tav > 0 ? { tav: I.tav } : {}),
    descCom: reb ? 'Rebêches' : I ? [I.appellation, I.niveau, I.catTexte, I.millesime, I.qualif].filter(Boolean).join(' ') : '', origine: I && !reb ? I.appellation : '', autreInfo: I && I.cepages.length ? `Cépages : ${I.cepages.join(', ')}` : '',
    categorieVin: aop ? '3' : '1', zoneVin: S.zoneDae, operations: I && I.cat.mentions.includes('edulcore') ? ['4'] : [], colis: flacons ? [{ type: 'BO', nb: Math.round(num(o.nb)) }] : [{ type: 'VL' }] };
}
// type de titre proposé pour une opération du journal
function tmTypePropose(db, R, op) {
  if (!op) return 'dae'; if (op.type === 'entree_mout' || op.type === 'apport') return 'mvv';
  const p = op.portionId && R && R.portions ? R.portions[op.portionId] : null; const lotId = op.lotId || (p && p.lotId) || tmLotDeOp(db, R, op); const lot = lotId && R && R.lots ? R.lots[lotId] : null;
  const n = tmNatureLot(db, R, lot); return n === 'lies' || n === 'mout' ? 'mvv' : 'dae';
}
// lot d'une sortie d'après les flux rejoués (la cuve peut avoir été vidée par la sortie)
function tmLotDeOp(db, R, op) { const f = ((R && R.flows) || []).find((x) => x && x.opId === op.id && x.lotId); return f ? f.lotId : op.lotId || ''; }
const TM_OPS_TITRE = ['sortie', 'entree_mout', 'casse', 'apport'];
const tmOpTitrable = (op) => !!op && (op.type !== 'apport' || tmPeseeTitrable(op)) && TM_OPS_TITRE.includes(op.type) && (op.type !== 'casse' || (op.sortie && op.sortie.nature === 'vente'));
// brouillon proposé d'après une ou plusieurs opérations (jamais enregistré ici) → okr({ titre })
function tmDepuisOps(db, R, opIds, type0) {
  const ops = uniq(opIds || []).map((id) => (db.ops || []).find((o) => o && o.id === id)).filter(tmOpTitrable); if (!ops.length) return fail('Aucune sortie de cave, entrée de moûts ni pesée à reprendre.');
  const deja = ops.map((o) => tmDeOp(db, o.id)).find(Boolean); if (deja) return fail(`Cette opération a déjà son titre de mouvement (${deja.numero}).`, { titreId: deja.id });
  const o0 = ops[0]; const rais = o0.type === 'apport'; const type = rais ? 'mvv' : tmType(type0) ? type0 : tmTypePropose(db, R, o0); const enl = rais || o0.type === 'entree_mout';
  if (ops.some((o) => (o.type === 'apport') !== rais)) return fail('Des raisins ne se mêlent pas à d’autres produits dans un titre préparé depuis les pesées.');
  if (enl && ops.some((o) => o.type !== o0.type)) return fail('Une entrée de moûts se reprend seule dans un titre d’enlèvement.');
  if (rais && ops.some((o) => o.apporteurId !== o0.apporteurId)) return fail('Un titre d’enlèvement ne porte que les raisins d’un seul vendeur.'); // 0.186.0-alpha.1
  const A = []; let pid = ''; let nomDest = '';
  if (rais) { pid = o0.apporteurId; tmArticlesRaisins(db, R, ops).forEach((a) => A.push(a)); }
  ops.forEach((op) => {
    if (op.type === 'apport') return;
    if (op.type === 'entree_mout') { pid = pid || op.apporteurId || (typeof moutPartenaires === 'function' ? moutPartenaires(op)[0].apporteurId : '');
      (typeof moutLots === 'function' ? moutLots(op) : []).forEach((l) => { if (l.vol > 0) A.push(tmArticleDepuisLot(db, R, 'mvv', l.lotId, { volL: l.vol, opId: op.id, date: op.date })); });
    } else if (op.type === 'casse') { const t = R && R.tir ? R.tir[op.sourceLotId || op.lotId] : null; const lotId = op.sourceLotId || op.lotId; const cL = (t && typeof tirFormatL === 'function' ? tirFormatL(t, op.format) : 0) || 0.75;
      A.push(tmArticleDepuisLot(db, R, type, lotId, { volL: num(op.nb) * cL, nb: num(op.nb), contenanceL: cL, fini: true, opId: op.id, date: op.date })); pid = pid || (op.sortie && op.sortie.destinataireId) || '';
    } else { const lotId = tmLotDeOp(db, R, op); A.push(tmArticleDepuisLot(db, R, type, lotId, { volL: num(op.volL), opId: op.id, date: op.date })); nomDest = nomDest || tmTxt(op.destinataire, 182); pid = pid || op.apporteurId || ''; }
  });
  const P = pid ? tmPartenaire(db, pid) : null; const S = tmReglage(db);
  const titre = { type: enl && type === 'dae' ? 'mvv' : type, action: enl ? 'enlevement' : 'creation', circulation: 'france', date: o0.date, heure: TM_RE.heure.test(o0.heure || '') ? o0.heure : '',
    destinataire: enl ? {} : P ? { partenaireId: P.partenaireId, ident: P.ident, tva: P.tva, nom: P.nom, rue: P.rue, numero: P.numero, cp: P.cp, ville: P.ville } : { nom: nomDest },
    livraison: !enl && P && P.entrepot ? { ident: P.entrepot } : {}, expedition: enl && P ? { nom: P.nom, rue: P.rue, numero: P.numero, cp: P.cp, ville: P.ville } : {}, ...(enl && P ? { vendeurId: P.partenaireId } : {}),
    facture: { numero: tmTxt(o0.ref, 35), date: '' }, transport: { mode: '3', duree: 4, uniteDuree: 'H', organisateur: '1', transporteur: {}, unites: [{ code: '2', immat: '', scelle: '' }] },
    destinationType: '1', garantie: S.garantie, articles: A, opIds: ops.map((o) => o.id), notes: '' };
  return okr({ titre });
}
// l'autre sens : la sortie de cave préremplie pour chaque produit du titre qui porte un lot (formulaire « sortie »)
function tmSortiesProposees(db, R, t) {
  if (!t || t.action === 'enlevement') return []; const faits = new Set(tmOps(db, t).map((o) => tmLotDeOp(db, getR(db), o)));
  return (t.articles || []).filter((a) => a.lotId && !a.finiId && !faits.has(a.lotId)).map((a) => { const volL = t.type === 'mvv' ? num(a.volumeHL) * 100 : num(a.quantiteL);
    const P = Object.values((R && R.portions) || {}).filter((p) => p.lotId === a.lotId && p.vol > 0).sort((x, y) => y.vol - x.vol);
    const v1 = P.length && volL > 0 ? Math.min(volL, Math.round(P[0].vol * 100) / 100) : volL; // un lot réparti dans plusieurs cuves : la sortie de la plus grande, les autres se saisissent ensuite
    return { articleId: a.id, lotId: a.lotId, code: a.code, volL, portionId: P.length ? P[0].id : '', preset: { date: t.date, heure: t.heure || '', portionId: P.length ? P[0].id : '', volL: v1 > 0 ? String(v1).replace('.', ',') : '', ref: t.reference || t.numero, destinataire: (t.destinataire || {}).nom || '', titreId: t.id } }; });
}
// résumé d'un titre pour les listes et l'impression
const tmDestinataireNom = (db, t) => (t.action === 'enlevement' ? (t.expedition || {}).nom : (t.destinataire || {}).nom) || '';
function tmQuantiteTexte(t) {
  const A = t.articles || []; if (!A.length) return ''; if (t.type === 'mvv') { const hl = sum(A, (a) => num(a.volumeHL)); const kg = sum(A, (a) => num(a.poidsNet)); return hl > 0 ? `${fmt(hl, 2)} hL` : kg > 0 ? `${fmt(kg, 0)} kg` : ''; }
  const l = sum(A, (a) => num(a.quantiteL)); return l > 0 ? `${fmt(l / 100, 2)} hL` : '';
}
const tmProduitNom = (t, a) => (t.type === 'mvv' ? (tmProduitMvv(a.produit) || {}).label || '' : (TM_ACCISES.find((x) => x[0] === a.accise) || [])[1] || a.accise || '');
// sorties de cave et entrées de moûts sans titre (rappel, jamais un refus) depuis une date
const tmOpsSansTitre = (db, depuis) => (db.ops || []).filter((o) => tmOpTitrable(o) && o.type !== 'apport' && (!depuis || o.date >= depuis) && !tmDeOp(db, o.id));
// lots proposés pour un produit du titre : vins et moûts en cuve (volume), flacons sur lattes ou sur pointes (nombre)
function tmLotsProposes(db, R) {
  const V = {}; Object.values((R && R.portions) || {}).forEach((p) => { if (p && p.vol > 0) V[p.lotId] = (V[p.lotId] || 0) + p.vol; });
  const out = Object.keys(V).map((id) => ({ id, kind: 'vrac', code: (R.lots[id] || {}).code || id, volL: V[id] }));
  Object.keys((R && R.tir) || {}).forEach((id) => { const t = R.tir[id]; if (t && t.nb > 0 && !(R.mises && R.mises[id])) out.push({ id, kind: 'flacons', code: (R.lots[id] || {}).code || id, nb: t.nb, contenanceL: typeof tirFormatL === 'function' ? tirFormatL(t, Object.keys(t.restants || {})[0]) : 0.75 }); });
  return out.sort((a, b) => frCompareNum(a.code, b.code));
}
// mise en carton (expédition de flacons finis) → brouillon de DAE ou de DSA
const tmDeHab = (db, habId) => tmTitres(db).find((t) => (t.articles || []).some((a) => a.habId === habId)) || null;
function tmDepuisHabillage(db, R, habId, type0) {
  const h0 = (db.habillages || []).find((x) => x && x.id === habId); if (!h0) return fail('Mise en carton introuvable.');
  // 0.165.0-alpha.1 : cartons expédiés ensuite — le titre reprend la dernière expédition saisie (date, flacons, cartons, destinataire, référence)
  const ex = Array.isArray(h0.expeditions) && h0.expeditions.length ? habExpeditions(h0).slice(-1)[0] : null; const h = ex ? { ...h0, date: ex.date, heure: '', nb: ex.nb, nbCartons: ex.nbCartons || 0, destinataire: ex.destinataire, ref: ex.ref } : h0; const deja = tmDeHab(db, habId); if (deja) return fail(`Cette expédition a déjà son titre de mouvement (${deja.numero}).`, { titreId: deja.id });
  let src = h.source; for (let i = 0; i < 6 && src && src.type === 'habillage'; i += 1) src = ((db.habillages || []).find((x) => x && x.id === src.id) || {}).source;
  const fini = src && src.type === 'fini' ? (db.lotsFinis || []).find((x) => x && x.id === src.id) : null; const cL = num(fini && fini.volBouteilleL) || 0.75; const type = type0 === 'dsa' ? 'dsa' : 'dae';
  const a = tmArticleDepuisLot(db, R, type, fini ? fini.sourceLotId : '', { volL: num(h.nb) * cL, nb: num(h.nb), contenanceL: cL, fini: !(fini && fini.mise), finiId: fini ? fini.id : '', date: h.date });
  a.habId = habId; a.code = h.code || (fini ? fini.code : '') || a.code; if (h.designation) a.descCom = tmTxt(h.designation, 350); if (num(h.nbCartons) > 0) a.colis = [{ type: 'CT', nb: Math.round(num(h.nbCartons)) }];
  const S = tmReglage(db);
  return okr({ titre: { type, action: 'creation', circulation: 'france', date: h.date, heure: TM_RE.heure.test(h.heure || '') ? h.heure : '', destinataire: { nom: tmTxt(h.destinataire, 182) }, livraison: {}, expedition: {}, facture: { numero: tmTxt(h.ref, 35), date: '' },
    transport: { mode: '3', duree: 1, uniteDuree: 'J', organisateur: '1', transporteur: {}, unites: [{ code: '2', immat: '', scelle: '' }] }, destinationType: '1', garantie: S.garantie, articles: [a], opIds: [], notes: '' } });
}
