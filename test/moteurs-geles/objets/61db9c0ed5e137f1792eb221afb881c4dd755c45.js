/* =================================================================================================
   16yj-declaration-production.js — 0.139.0-alpha.1 : déclaration de production des acheteurs (négociant vinificateur, cave
   coopérative) et achats de vendanges d'un récoltant (dans sa déclaration de récolte, 16yh).
   Document expérimental (« declarationProduction » de DOCS_EXPERIMENTAUX) : Œnotrack prépare les données, rien n'est envoyé.
   Structure relevée le 18/12/2026 (documents de la douane, hors dépôt) : notice d'utilisation VENDANGES « Déclaration de production
   des négociants-vinificateurs et des caves coopératives » et schémas JSON des documents techniques DTI+ (négociants, caves
   coopératives, récoltants). Par produit (code, mention valorisante) et par fournisseur (n° EVV, ou n° de TVA hors de France) ou par
   apporteur (n° EVV) : zone de récolte, superficie, raisins achetés (kg) et volume issu, moûts achetés et volume issu (hL) ; produits
   associés (REB rebêches, RAP râpés, CDR complément de rendement) ; caves coopératives : apport de raisins (hL), moûts concentrés,
   jus de raisin, alcool ajouté (vins doux naturels), volume à éliminer avec le VCI, le VSI et l'eau éliminée ; négociants : lies ;
   volumes par site ; motif d'une modification après la date limite (ER, RV, AU). Date limite : 10 janvier de l'année qui suit la
   récolte. Achats d'un récoltant : vendeur (n° EVV ou TVA), motif (SI sinistre climatique, AD tolérance administrative), raisins
   (kg), moûts (hL), code produit. En Champagne, la déclaration se fait auprès du Comité Champagne : données à reporter.
   db.declarationsProduction = [{ id, numero (DP-AAAA), campagne, type: negociant | cooperative, date, statut: brouillon | deposee,
     valeurs { [ligne « produit#partenaire »]: { champ: valeur } }, ajouts [{ cle, partenaireId }], sites { [produit]: { [siteId]: L } },
     lies (L, négociant ; absent = proposé), declarant, faitA, signataire, notes, motifModification { code, libelle }, deposeLe,
     reference, instantane { lignes, lies, sites, declarant, le }, historique, par, le, maj, majPar }]
   0.186.0-alpha.1 : produits associés complets — râpé (RAP, AOC Châteauneuf-du-Pape) et complément de rendement (CDR, certains vins
     doux et vins doux naturels) saisis à la main, code proposé pour les rebêches et le râpé (table GAMREF, 16yd ; aucun code relevé pour
     le complément de rendement) ; fournisseur étranger (n° de TVA hors de France) : nom, adresse et pays ; n° de site de la douane
     (sites[].codeDouane, 13 caractères) à côté de chaque site. valeurs[ligne].{ rape, cdr, rapCode, cdrCode, adresse, pays }
   0.195.0-alpha.1 : valeurs[ligne].cdrMention (mention du complément de rendement) ; fichier pour VENDANGES : 16yk.
   declarationsRecolte[].achats = { [ligne]: { motif: SI | AD, kg?, moutL?, code? } } (achat compté seulement avec un motif)
   ================================================================================================= */

const DP_TYPES = [{ id: 'negociant', label: 'Négociant vinificateur' }, { id: 'cooperative', label: 'Cave coopérative' }];
// [clé, libellé, unité, types (vide = les deux)] ; volumes en litres, raisins en kg, superficie en ares
const DP_CHAMPS = [
  ['kg', 'Raisins achetés', 'kg', ['negociant']],
  ['apportRaisins', 'Apport de raisins', 'hL', ['cooperative']],
  ['volRaisins', 'Volume issu des raisins', 'hL', []],
  ['moutL', 'Moûts achetés ou apportés', 'hL', []],
  ['volMouts', 'Volume issu des moûts', 'hL', []],
  ['mc', 'Moûts concentrés obtenus', 'hL', ['cooperative']],
  ['jus', 'Jus de raisin obtenu', 'hL', ['cooperative']],
  ['alcool', 'Alcool ajouté (vins doux naturels)', 'hL', ['cooperative']],
  ['eliminer', 'Volume à éliminer (dépassement, lies)', 'hL', ['cooperative']],
  ['vci', 'Volume complémentaire individuel (VCI)', 'hL', ['cooperative']],
  ['vsi', 'Volume substituable individuel (VSI)', 'hL', ['cooperative']],
  ['eau', 'Eau éliminée (concentration)', 'hL', ['cooperative']],
  ['rebeche', 'Rebêches (produit associé)', 'hL', []],
  ['rape', 'Râpé (produit associé)', 'hL', []],
  ['cdr', 'Complément de rendement (produit associé)', 'hL', []],
];
const DP_CHAMPS_TEXTE = ['code', 'mention', 'zone', 'rebCode', 'rapCode', 'cdrCode', 'cdrMention', 'adresse', 'pays'];
// produits associés : [sigle de la douane, champ du volume, champ du code, libellé]
const DP_ASSOCIES = [['REB', 'rebeche', 'rebCode', 'Rebêches'], ['RAP', 'rape', 'rapCode', 'Râpé'], ['CDR', 'cdr', 'cdrCode', 'Complément de rendement']];
const DP_CODES_ASSOCIES = { rebeche: { blanc: '4B999B', rose: '4S999B', rouge: '4B999B' }, rape: { rouge: '4R999B' } };
const dpChampsDe = (type) => DP_CHAMPS.filter((c) => !c[3].length || c[3].includes(type));
// colonnes affichées : râpé et complément de rendement seulement quand une ligne est concernée ou en porte
const dpColonnes = (type, L) => dpChampsDe(type).filter((c) => !['rape', 'cdr'].includes(c[0]) || (L || []).some((l) => l && (num((l.v || {})[c[0]]) > 0 || (l.associes || []).includes(c[0]))));
const dpAssociesTexte = (l) => DP_ASSOCIES.filter((x) => num((l.v || {})[x[1]]) > 0).map((x) => `${x[0]} ${l[x[2]] || '—'}`).join(' · ');
// produits associés possibles pour une appellation (râpé : Châteauneuf-du-Pape ; complément de rendement : vins doux)
function dpAssociesPour(db, appId, couleur) {
  const app = ((db.lists && db.lists.appellations) || []).find((x) => x && x.id === appId); if (!app) return []; const ref = app.ref && app.ref.id ? appRefDef(app.ref.id) : null; const out = [];
  if (couleur === 'rouge' && /chateauneuf du pape/.test(norm(app.label).replace(/[^a-z0-9]+/g, ' '))) out.push('rape');
  if (ref && (ref.cats || []).some((x) => x === 'doux' || x === 'vdn')) out.push('cdr'); return out;
}
// pays d'un fournisseur étranger d'après les deux lettres de son n° de TVA
const DP_PAYS = { AT: 'Autriche', BE: 'Belgique', BG: 'Bulgarie', CH: 'Suisse', CY: 'Chypre', CZ: 'Tchéquie', DE: 'Allemagne', DK: 'Danemark', EE: 'Estonie', EL: 'Grèce', GR: 'Grèce', ES: 'Espagne', FI: 'Finlande', GB: 'Royaume-Uni', HR: 'Croatie', HU: 'Hongrie', IE: 'Irlande', IT: 'Italie', LT: 'Lituanie', LU: 'Luxembourg', LV: 'Lettonie', MT: 'Malte', NL: 'Pays-Bas', PL: 'Pologne', PT: 'Portugal', RO: 'Roumanie', SE: 'Suède', SI: 'Slovénie', SK: 'Slovaquie' };
const dpEtranger = (ident) => dpIdentNature(ident) === 'tva' && !/^FR/i.test(String(ident || '').replace(/\s/g, ''));
const dpPaysDe = (ident) => DP_PAYS[String(ident || '').replace(/\s/g, '').slice(0, 2).toUpperCase()] || '';
// n° de site de la douane (« code CVI du site », 13 caractères) : sites[].codeDouane
const dpSiteNom = (s) => (s ? `${s.nom}${s.codeDouane ? ` (${s.codeDouane})` : ''}` : '');
const DP_MOTIFS_MODIF = [{ id: 'ER', label: 'Erreur de saisie' }, { id: 'RV', label: 'Modification pour des besoins de revendication' }, { id: 'AU', label: 'Autre' }];
const DR_ACHAT_MOTIFS = [{ id: 'SI', label: 'Sinistre climatique' }, { id: 'AD', label: 'Tolérance administrative' }];
const DP_ZONES_JSON = { A: 'A', B: 'B', 'C I': 'C1', 'C II': 'C2', 'C III a': 'C3A', 'C III b': 'C3B' };
const DP_TOLERANCE_L = 100; // 1 hL
const DP_MAX_AJOUTS = 200;
const DP_MENTION = 'Document préparatoire : les valeurs sont à reporter dans le service en ligne VENDANGES de la douane, partie « Production », au plus tard le 10 janvier qui suit la récolte. Rien n’est envoyé.';
const DP_MENTION_CHAMPAGNE = 'En Champagne, la déclaration de production se fait auprès du Comité Champagne : données à reporter (format à vérifier).';
const DP_MENTION_ACHATS = 'Un récoltant ne déclare dans sa déclaration de récolte que les achats de vendanges faits à titre exceptionnel (sinistre climatique, tolérance administrative). Les autres achats relèvent de la déclaration de production d’un négociant.';

const dpDateLimite = (a) => `${num(a) + 1}-01-10`;
const dpCleLigne = (cle, pid) => `${cle}#${pid || ''}`;
const dpCleDecoupe = (k) => { const i = String(k || '').lastIndexOf('#'); return { cle: i < 0 ? String(k || '') : String(k).slice(0, i), partenaireId: i < 0 ? '' : String(k).slice(i + 1) }; };
const dpPartenaire = (db, pid) => (db.apporteurs || []).find((x) => x && x.id === pid) || null;
const dpAssocie = (db, p, a) => !!(p && p.associe && p.associe.actif !== false && !(p.associe.retrait && p.associe.retrait.date && p.associe.retrait.date <= `${a}-12-31`));
// n° EVV (CVI) : 10 caractères ; un n° de TVA étranger commence par deux lettres de pays
const dpIdentNature = (s) => { const t = String(s || '').replace(/\s/g, ''); if (!t) return ''; if (/^FR\d{10}$/i.test(t)) return 'evv'; if (/^[A-Za-z0-9]{10}$/.test(t) && !/^[A-Za-z]{2}\d{9,12}$/.test(t)) return 'evv'; if (/^[A-Za-z]{2}[0-9A-Za-z]{2,12}$/.test(t)) return 'tva'; return 'inconnu'; };

// rebêches et lies de chaque pesée (pressurages, au prorata des kilos chargés)
function dpPartsPesees(db) {
  const out = {}; const role = (id) => (typeof fracRole === 'function' ? fracRole(db, id) : '');
  const estLies = (id) => { const f = typeof fracDef === 'function' ? fracDef(db, id) : null; return /lie|bourbe/i.test(`${id || ''} ${(f && f.label) || ''}`); };
  (db.ops || []).forEach((o) => {
    if (!o || o.type !== 'pressurage' || o.sousType === 'encuvage') return; const ch = (o.charges || []).filter((c) => c && num(c.kg) > 0); const mk = sum(ch, (c) => num(c.kg)); if (!(mk > 0)) return;
    let reb = 0; let lies = 0; (o.fractions || []).forEach((f) => { const v = num(f && f.volL); if (!(v > 0)) return; if (role(f.fractionId) === 'rebeche') reb += v; else if (estLies(f.fractionId)) lies += v; });
    ch.forEach((c) => { const x = out[c.apportId] || (out[c.apportId] = { rebecheL: 0, liesL: 0 }); x.rebecheL += reb * (num(c.kg) / mk); x.liesL += lies * (num(c.kg) / mk); });
  });
  return out;
}

// ----- lignes calculées : une par produit et par fournisseur ou apporteur -----
function dpCalcul(db, R, a, type, exclus) {
  const recs = drReceptions(db, R, a); const sup = drSuperficies(db, recs); const parts = dpPartsPesees(db); const ex = exclus || new Set(); const par = {}; let liesL = 0; const nExclus = new Set();
  recs.filter((r) => !r.propre && r.pid).forEach((r) => { const k = dpCleLigne(r.cle, r.pid); if (ex.has(k)) { nExclus.add(k); return; } (par[k] = par[k] || []).push(r); });
  const lignes = Object.keys(par).map((k) => {
    const L = par[k]; const { cle, partenaireId } = dpCleDecoupe(k); const { appellationId, couleur } = drCleDecoupe(cle); const p = dpPartenaire(db, partenaireId) || {}; const s = sup(L);
    const rais = L.filter((r) => r.kind === 'pesee'); const mts = L.filter((r) => r.kind === 'mout');
    const reb = sum(rais, (r) => ((parts[r.opId] || {}).rebecheL || 0)); liesL += sum(rais, (r) => ((parts[r.opId] || {}).liesL || 0));
    const volR = Math.max(0, Math.round(sum(rais, (r) => r.volL) - reb)); const moutL = Math.round(sum(mts, (r) => r.moutL)); const sites = {};
    L.forEach((r) => Object.keys(r.sites || {}).forEach((x) => { sites[x] = (sites[x] || 0) + r.sites[x]; }));
    const rend = drRendement(db, appellationId, couleur);
    return { k, cle, partenaireId, appellationId, couleur, libelle: drLibelle(db, appellationId, couleur), code: drCode(db, appellationId, couleur), zone: drZonePropose(db, appellationId),
      nom: p.nom || '', ident: p.ident || '', associe: dpAssocie(db, p, a), ares: s.ares, parcelles: s.parcelles, kg: sum(rais, (r) => r.kg), volRaisins: volR, moutL, volMouts: moutL, rebeche: Math.round(reb),
      sites, kgNonPresse: sum(rais, (r) => r.kgNonPresse), estime: L.some((r) => r.estime), rendement: rend, eliminerPropose: type === 'cooperative' ? drDraPropose(volR + moutL, rend, s.ares) : 0, receptions: L.length, calcule: true };
  }).sort((x, y) => x.libelle.localeCompare(y.libelle, 'fr') || x.nom.localeCompare(y.nom, 'fr'));
  return { lignes, liesL: Math.round(liesL), exclus: nExclus.size };
}

// ----- déclarations -----
const dpDecls = (db) => (Array.isArray(db && db.declarationsProduction) ? db.declarationsProduction : []).filter(Boolean);
const dpDeclDe = (db, id) => dpDecls(db).find((d) => d.id === id) || null;
const dpDeclCampagne = (db, a) => ddRetenue(dpDecls(db).filter((d) => num(d.campagne) === num(a))); // 0.199.0-alpha.1 : 16ym
const dpModifiable = (d) => (!d ? fail('Déclaration introuvable.') : d.statut === 'deposee' ? fail('Déclaration déposée : rouvrez-la pour la modifier.') : null);
const dpTouche = (d, uid) => { d.maj = new Date().toISOString(); d.majPar = uid || ''; };
// type proposé : cave coopérative quand l'option coopérative est active ; 0.200.0-alpha.1 : aussi d'après l'activité et le statut de la société
// (coopérative seule ; coopérative et négoce à la fois sans l'option : négociant, comme avant), sinon négociant
const dpTypePropose = (db) => { if (typeof caCoopActif === 'function' && caCoopActif(db)) return 'cooperative'; const T = structureReglage(db).types; return T.includes('cooperative') && !T.includes('negoce') ? 'cooperative' : 'negociant'; };
function dpDeclCreer(db, a, type, uid, maintenant) {
  const n = Math.round(num(a)); if (!(n >= 1990 && n <= 2100)) return fail('Année des vendanges invalide.', { champ: 'campagne' });
  if (!DP_TYPES.some((t) => t.id === type)) return fail('Choisissez qui déclare : négociant vinificateur ou cave coopérative.', { champ: 'type' });
  if (dpDeclCampagne(db, n)) return fail(`La déclaration de production ${n} existe déjà.`, { champ: 'campagne' });
  if (!Array.isArray(db.declarationsProduction)) db.declarationsProduction = []; const id = nid(db, 'dp'); const le = maintenant || new Date().toISOString();
  db.declarationsProduction.push({ id, numero: `DP-${n}`, campagne: n, type, date: maintenant ? String(maintenant).slice(0, 10) : todayISO(), statut: 'brouillon', valeurs: {}, ajouts: [], sites: {}, declarant: drDeclarant(db), faitA: '', signataire: '', notes: '', par: uid || '', le, maj: le });
  return okr({ id });
}
function dpDeclType(db, id, type, uid) {
  const d = dpDeclDe(db, id); const m = dpModifiable(d); if (m) return m; if (!DP_TYPES.some((t) => t.id === type)) return fail('Type de déclarant inconnu.', { champ: 'type' });
  d.type = type; dpTouche(d, uid); return okr();
}
// achats que le récoltant a gardés dans sa déclaration de récolte : jamais déclarés deux fois
function dpExclus(db, R, a) {
  const dr = typeof drDeclCampagne === 'function' ? drDeclCampagne(db, a) : null; const s = new Set();
  if (dr) Object.keys(dr.achats || {}).forEach((k) => { if (dr.achats[k] && dr.achats[k].motif) s.add(k); });
  return s;
}
function dpLignes(db, R, d) {
  if (d && d.statut === 'deposee' && d.instantane && Array.isArray(d.instantane.lignes)) return d.instantane.lignes;
  const a = num(d && d.campagne); const type = (d && d.type) || 'negociant'; const calc = dpCalcul(db, R, a, type, dpExclus(db, R, a)).lignes; const ks = new Set(calc.map((c) => c.k));
  ((d && d.ajouts) || []).forEach((x) => { if (!x) return; const k = dpCleLigne(x.cle, x.partenaireId); if (ks.has(k)) return; ks.add(k); const { appellationId, couleur } = drCleDecoupe(x.cle); const p = dpPartenaire(db, x.partenaireId) || {};
    calc.push({ k, cle: x.cle, partenaireId: x.partenaireId, appellationId, couleur, libelle: drLibelle(db, appellationId, couleur), code: drCode(db, appellationId, couleur), zone: drZonePropose(db, appellationId), nom: p.nom || '', ident: p.ident || '', associe: dpAssocie(db, p, a),
      ares: 0, parcelles: [], kg: 0, volRaisins: 0, moutL: 0, volMouts: 0, rebeche: 0, sites: {}, kgNonPresse: 0, estime: false, rendement: drRendement(db, appellationId, couleur), eliminerPropose: 0, receptions: 0, ajout: true }); });
  return calc.map((c) => dpLigne(db, c, d));
}
function dpLigne(db, c, d) {
  const type = (d && d.type) || 'negociant'; const o = ((d && d.valeurs) || {})[c.k] || {}; const corr = {};
  const val = (k, def) => { if (hasNum(o[k])) { corr[k] = true; return num(o[k]); } return Math.max(0, Math.round(def || 0)); };
  const ares = hasNum(o.ares) ? (corr.ares = true, num(o.ares)) : c.ares;
  const v = { kg: val('kg', c.kg), apportRaisins: val('apportRaisins', c.volRaisins), volRaisins: val('volRaisins', c.volRaisins), moutL: val('moutL', c.moutL), volMouts: val('volMouts', c.volMouts), mc: val('mc', 0), jus: val('jus', 0), alcool: val('alcool', 0),
    eliminer: val('eliminer', c.eliminerPropose), vci: val('vci', 0), vsi: val('vsi', 0), eau: val('eau', 0), rebeche: val('rebeche', c.rebeche), rape: val('rape', 0), cdr: val('cdr', 0) };
  const t = (k, def) => { if (o[k] !== undefined) { corr[k] = true; return String(o[k]); } return def; };
  const ident = t('ident', c.ident); const etr = dpEtranger(ident); const ca = (k) => (v[k] > 0 ? (DP_CODES_ASSOCIES[k] || {})[c.couleur] || '' : '');
  const l = { ...c, type, code: t('code', c.code), mention: t('mention', ''), zone: t('zone', c.zone), rebCode: t('rebCode', ca('rebeche')), rapCode: t('rapCode', ca('rape')), cdrCode: t('cdrCode', ''), cdrMention: t('cdrMention', ''), ident,
    etranger: etr, adresse: etr ? t('adresse', tmAdresseTexte(tmPartenaire(db, c.partenaireId))) : '', pays: etr ? t('pays', dpPaysDe(ident)) : '', associes: dpAssociesPour(db, c.appellationId, c.couleur), ares, v, corrige: corr };
  l.alertes = dpAlertes(db, l); return l;
}
function dpAlertes(db, l) {
  const A = []; const v = l.v; const nat = dpIdentNature(l.ident);
  if (!nat) A.push({ k: 'ident', msg: `Indiquez le n° EVV (CVI) ${l.type === 'cooperative' ? 'de l’apporteur' : 'du fournisseur (ou son n° de TVA hors de France)'} : fiche du partenaire, champ « Identifiant ».` });
  else if (nat === 'inconnu') A.push({ k: 'ident', msg: 'Le n° EVV (CVI) compte 10 caractères ; un n° de TVA commence par le code du pays.' });
  else if (nat === 'tva' && l.type === 'cooperative') A.push({ k: 'ident', msg: 'Un apporteur de cave coopérative se déclare par son n° EVV (CVI).' });
  if (!String(l.code || '').trim()) A.push({ k: 'code', msg: 'Code produit à indiquer.' });
  if (!l.zone) A.push({ k: 'zone', msg: 'Zone de récolte à choisir.' });
  if (!(l.ares > 0)) A.push({ k: 'ares', msg: 'Superficie inconnue : indiquez la surface des parcelles du partenaire ou saisissez-la.' });
  if ((v.kg > 0 || v.apportRaisins > 0) && !(v.volRaisins > 0)) A.push({ k: 'volRaisins', msg: 'Le volume issu des raisins ne peut pas être nul quand des raisins sont déclarés.' });
  if (v.moutL > 0 && !(v.volMouts > 0)) A.push({ k: 'volMouts', msg: 'Le volume issu des moûts ne peut pas être nul quand des moûts sont déclarés.' });
  if (!(v.volRaisins > 0) && !(v.volMouts > 0) && !(v.kg > 0) && !(v.moutL > 0)) A.push({ k: 'vide', msg: 'Ni raisins ni moûts : ligne vide.' });
  if (v.rebeche > 0 && !String(l.rebCode || '').trim()) A.push({ k: 'rebCode', msg: 'Code du produit associé (rebêches) à indiquer.' });
  if (v.rape > 0 && !String(l.rapCode || '').trim()) A.push({ k: 'rapCode', msg: 'Code du produit associé (râpé) à indiquer.' });
  if (v.cdr > 0 && !String(l.cdrCode || '').trim()) A.push({ k: 'cdrCode', msg: 'Code du produit associé (complément de rendement) à indiquer.' });
  if (v.rape > 0 && !(l.associes || []).includes('rape')) A.push({ k: 'rape', msg: 'Le râpé ne concerne que l’AOC Châteauneuf-du-Pape (rouge).' });
  if (v.cdr > 0 && !(l.associes || []).includes('cdr')) A.push({ k: 'cdr', msg: 'Le complément de rendement ne concerne que certains vins doux et vins doux naturels.' });
  if (l.etranger && l.type === 'negociant' && (!String(l.adresse || '').trim() || !String(l.pays || '').trim())) A.push({ k: 'adresse', msg: 'Fournisseur hors de France : indiquez son adresse et son pays.' });
  if (l.type === 'cooperative') {
    if (typeof caCoopActif === 'function' && caCoopActif(db) && !l.associe) A.push({ k: 'associe', msg: 'Ce partenaire n’est pas associé coopérateur (fiche du partenaire) : vérifiez qu’il s’agit bien d’un apport.' });
    if (v.vci + v.vsi + v.eau > v.eliminer + DP_TOLERANCE_L && (v.vci > 0 || v.vsi > 0)) A.push({ k: 'eliminer', msg: 'Le VCI et le VSI sont compris dans le volume à éliminer.' });
  }
  if (l.kgNonPresse > 0.5) A.push({ k: 'presse', msg: `${fmt(l.kgNonPresse)} kg reçus pas encore pressés : leur volume n’est pas compté.` });
  if (l.estime) A.push({ k: 'estime', msg: 'Vendange encore en cuve : volume estimé à l’encuvage.' });
  return A;
}
// lies du négociant (proposées : fractions « lies » et « bourbes » des pressurages des achats)
function dpLies(db, R, d) {
  if (d && d.statut === 'deposee' && d.instantane && hasNum(d.instantane.lies)) return { volL: num(d.instantane.lies), corrige: true };
  if (d && hasNum(d.lies)) return { volL: num(d.lies), corrige: true };
  const a = num(d && d.campagne); return { volL: dpCalcul(db, R, a, 'negociant', dpExclus(db, R, a)).liesL, corrige: false };
}
// volumes par produit et par site (au prorata des sites des réceptions, valeurs corrigées gardées)
function dpSites(db, lignes, d) {
  if (d && d.statut === 'deposee' && d.instantane && Array.isArray(d.instantane.sites)) return d.instantane.sites;
  const par = {}; (lignes || []).forEach((l) => { const x = par[l.cle] || (par[l.cle] = { cle: l.cle, libelle: l.libelle, code: l.code, total: 0, base: {} }); x.total += l.v.volRaisins + l.v.volMouts; Object.keys(l.sites || {}).forEach((s) => { x.base[s] = (x.base[s] || 0) + l.sites[s]; }); });
  return Object.values(par).filter((x) => x.total > 0).map((x) => {
    const tb = sum(Object.keys(x.base), (s) => x.base[s]); const sites = {}; const corr = {}; const sc = ((d && d.sites) || {})[x.cle] || {};
    Object.keys(x.base).forEach((s) => { sites[s] = tb > 0 ? Math.round((x.base[s] / tb) * x.total) : 0; });
    const seul = (db.sites || []).filter(Boolean); if (!Object.keys(sites).length && seul.length === 1) sites[seul[0].id] = x.total;
    Object.keys(sc).forEach((s) => { if (hasNum(sc[s])) { sites[s] = num(sc[s]); corr[s] = true; } });
    const somme = sum(Object.keys(sites), (s) => sites[s]);
    return { cle: x.cle, libelle: x.libelle, code: x.code, total: Math.round(x.total), sites, corrige: corr, ecart: Math.abs(somme - x.total) > DP_TOLERANCE_L };
  }).sort((p, q) => p.libelle.localeCompare(q.libelle, 'fr'));
}
const DP_TEXTE_MAX = { code: 8, mention: 120, zone: 10, rebCode: 8, rapCode: 8, cdrCode: 8, cdrMention: 120, ident: 20, adresse: 160, pays: 60 };
function dpDeclValeur(db, id, k, champ, valeur, uid) {
  const d = dpDeclDe(db, id); const m = dpModifiable(d); if (m) return m; if (!k) return fail('Ligne introuvable.');
  d.valeurs = d.valeurs || {}; const o = { ...(d.valeurs[k] || {}) }; const c = `v:${k}:${champ}`; const vide = valeur === '' || valeur === null || valeur === undefined;
  if (DP_CHAMPS.some((x) => x[0] === champ)) { if (vide) delete o[champ]; else { if (!hasNum(valeur) || num(valeur) < 0) return fail(champ === 'kg' ? 'Quantité invalide (en kg, positive).' : 'Volume invalide (en litres, positif).', { champ: c }); o[champ] = Math.round(num(valeur)); } }
  else if (champ === 'ares') { if (vide) delete o.ares; else { if (!hasNum(valeur) || num(valeur) < 0) return fail('Superficie invalide.', { champ: c }); o.ares = Math.round(num(valeur) * 100) / 100; } }
  else if (champ === 'zone') { if (vide) delete o.zone; else { if (!DR_ZONES.includes(String(valeur))) return fail('Zone viticole inconnue.', { champ: c }); o.zone = String(valeur); } }
  else if (DP_CHAMPS_TEXTE.includes(champ) || champ === 'ident') { if (vide) delete o[champ]; else o[champ] = String(valeur).trim().slice(0, DP_TEXTE_MAX[champ]); }
  else return fail('Champ inconnu.');
  if (Object.keys(o).length) d.valeurs[k] = o; else delete d.valeurs[k]; dpTouche(d, uid); return okr();
}
function dpDeclLies(db, id, valeur, uid) {
  const d = dpDeclDe(db, id); const m = dpModifiable(d); if (m) return m;
  if (valeur === '' || valeur === null || valeur === undefined) delete d.lies; else { if (!hasNum(valeur) || num(valeur) < 0) return fail('Volume invalide (en litres, positif).', { champ: 'lies' }); d.lies = Math.round(num(valeur)); }
  dpTouche(d, uid); return okr();
}
function dpDeclSite(db, id, cle, siteId, valeur, uid) {
  const d = dpDeclDe(db, id); const m = dpModifiable(d); if (m) return m; if (!(db.sites || []).some((s) => s && s.id === siteId)) return fail('Site introuvable.');
  d.sites = d.sites || {}; const o = { ...(d.sites[cle] || {}) };
  if (valeur === '' || valeur === null || valeur === undefined) delete o[siteId]; else { if (!hasNum(valeur) || num(valeur) < 0) return fail('Volume invalide.', { champ: `site:${cle}:${siteId}` }); o[siteId] = Math.round(num(valeur)); }
  if (Object.keys(o).length) d.sites[cle] = o; else delete d.sites[cle]; dpTouche(d, uid); return okr();
}
function dpDeclAjouter(db, id, s, uid) {
  const d = dpDeclDe(db, id); const m = dpModifiable(d); if (m) return m; const appId = (s && s.appellationId) || ''; const couleur = (s && s.couleur) || ''; const pid = (s && s.partenaireId) || '';
  if (appId && !((db.lists && db.lists.appellations) || []).some((a) => a && a.id === appId)) return fail('Appellation introuvable.', { champ: 'appellationId' });
  if (!['blanc', 'rose', 'rouge'].includes(couleur)) return fail('Choisissez la couleur.', { champ: 'couleur' });
  if (!dpPartenaire(db, pid)) return fail(d.type === 'cooperative' ? 'Choisissez l’apporteur.' : 'Choisissez le fournisseur.', { champ: 'partenaireId' });
  const cle = drCle(appId, couleur); d.ajouts = (d.ajouts || []).filter(Boolean);
  if (d.ajouts.length >= DP_MAX_AJOUTS) return fail(`Au plus ${DP_MAX_AJOUTS} lignes ajoutées.`);
  if (d.ajouts.some((x) => x.cle === cle && x.partenaireId === pid)) return fail('Cette ligne figure déjà dans la déclaration.', { champ: 'partenaireId' });
  d.ajouts.push({ cle, partenaireId: pid }); dpTouche(d, uid); return okr({ k: dpCleLigne(cle, pid) });
}
function dpDeclRetirer(db, id, k, uid) {
  const d = dpDeclDe(db, id); const m = dpModifiable(d); if (m) return m; const { cle, partenaireId } = dpCleDecoupe(k);
  if (!(d.ajouts || []).some((x) => x && x.cle === cle && x.partenaireId === partenaireId)) return fail('Seule une ligne ajoutée à la main se retire.');
  d.ajouts = d.ajouts.filter((x) => x && !(x.cle === cle && x.partenaireId === partenaireId)); if (d.valeurs) delete d.valeurs[k]; dpTouche(d, uid); return okr();
}
function dpDeclInfos(db, id, s, uid) {
  const d = dpDeclDe(db, id); const m = dpModifiable(d); if (m) return m;
  ['faitA', 'signataire', 'notes'].forEach((k) => { if (s && s[k] !== undefined) d[k] = String(s[k] || '').slice(0, k === 'notes' ? 2000 : 120); });
  dpTouche(d, uid); return okr();
}
function dpDeclDeposer(db, R, id, s, uid) {
  const d = dpDeclDe(db, id); if (!d) return fail('Déclaration introuvable.'); if (d.statut === 'deposee') return fail('Déclaration déjà déposée.');
  const le = isoValide(s && s.deposeLe) ? s.deposeLe : todayISO(); if (le > todayISO()) return fail('La date du dépôt ne peut pas être dans le futur.', { champ: 'deposeLe' });
  const L = dpLignes(db, R, d); if (!L.length) return fail('Aucun achat ni apport à déclarer pour cette campagne.');
  const vide = L.find((l) => !(l.v.volRaisins > 0) && !(l.v.volMouts > 0)); if (vide) return fail(`« ${vide.libelle} — ${vide.nom} » : indiquez le volume issu des raisins ou des moûts.`, { champ: `v:${vide.k}:volRaisins` });
  const sansId = L.find((l) => !dpIdentNature(l.ident)); if (sansId) return fail(`« ${sansId.nom} » : n° EVV (CVI) manquant.`, { champ: `v:${sansId.k}:ident` });
  const dec = d.declarant && d.declarant.nom ? d.declarant : drDeclarant(db); if (!String(dec.nom || '').trim()) return fail('Indiquez le nom du déclarant (Paramètres › Société & opérateurs).', { champ: 'declarant' });
  const apres = Array.isArray(d.historique) && d.historique.length && le > dpDateLimite(d.campagne); let motif = null;
  if (apres) { const code = String((s && s.motifModif) || (d.motifModification || {}).code || ''); if (!DP_MOTIFS_MODIF.some((x) => x.id === code)) return fail('Après la date limite, indiquez le motif de la modification.', { champ: 'motifModif' });
    const lib = String((s && s.motifLibelle) || (d.motifModification || {}).libelle || '').trim(); if (code === 'AU' && !lib) return fail('Précisez le motif de la modification.', { champ: 'motifLibelle' }); motif = { code, libelle: code === 'AU' ? lib.slice(0, 1024) : '' }; }
  const lies = d.type === 'negociant' ? dpLies(db, R, d).volL : null;
  d.statut = 'deposee'; d.deposeLe = le; d.deposePar = uid || ''; d.reference = String((s && s.reference) || '').trim().slice(0, 80); if (motif) d.motifModification = motif; else delete d.motifModification;
  d.instantane = { lignes: clone(L), lies, sites: clone(dpSites(db, L, d)), declarant: dec, le: new Date().toISOString() }; dpTouche(d, uid); return okr();
}
function dpDeclRouvrir(db, id, motif, uid) {
  const d = dpDeclDe(db, id); if (!d) return fail('Déclaration introuvable.'); if (d.statut !== 'deposee') return fail('Cette déclaration n’est pas déposée.');
  const m = String(motif || '').trim(); if (!m) return fail('Indiquez le motif de la réouverture.', { champ: 'motif' });
  d.historique = [...(Array.isArray(d.historique) ? d.historique : []), { deposeLe: d.deposeLe, reference: d.reference || '', instantane: d.instantane || null, motifModification: d.motifModification || null, rouvertLe: new Date().toISOString(), motif: m.slice(0, 300), par: uid || '' }];
  d.statut = 'brouillon'; delete d.deposeLe; delete d.instantane; delete d.reference; dpTouche(d, uid); return okr();
}
function dpDeclDelete(db, id) {
  const d = dpDeclDe(db, id); if (!d) return fail('Déclaration introuvable.'); if (d.statut === 'deposee' || (Array.isArray(d.historique) && d.historique.length)) return fail('Une déclaration déposée ne se supprime pas (elle peut être rouverte).');
  db.declarationsProduction = dpDecls(db).filter((x) => x.id !== id); return okr();
}
const dpChampagne = (db, L) => (L || []).some((l) => (typeof edrAppChampagne === 'function' && edrAppChampagne(db, l.appellationId)) || /^1[BSR]080M/.test(String(l.code || '')));
// récapitulatifs de VENDANGES : par produit, par fournisseur ou apporteur
function dpRecapProduits(L) {
  const par = {}; (L || []).forEach((l) => { const x = par[l.cle] || (par[l.cle] = { cle: l.cle, libelle: l.libelle, code: l.code, n: 0, kg: 0, moutL: 0, volRaisins: 0, volMouts: 0, rebeche: 0, rape: 0, cdr: 0 }); x.n += 1; ['kg', 'moutL', 'volRaisins', 'volMouts', 'rebeche', 'rape', 'cdr'].forEach((k) => { x[k] += num(l.v[k]); }); });
  return Object.values(par).sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr'));
}
function dpRecapPartenaires(L) {
  const par = {}; (L || []).forEach((l) => { const x = par[l.partenaireId] || (par[l.partenaireId] = { partenaireId: l.partenaireId, nom: l.nom, ident: l.ident, n: 0, kg: 0, moutL: 0, volRaisins: 0, volMouts: 0 }); x.n += 1; ['kg', 'moutL', 'volRaisins', 'volMouts'].forEach((k) => { x[k] += l.v[k]; }); });
  return Object.values(par).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}
// tableur : déclaration, récapitulatifs, sites (volumes en hL)
function dpFeuilles(db, R, d) {
  const L = dpLignes(db, R, d); const T = (DP_TYPES.find((x) => x.id === d.type) || DP_TYPES[0]).label; const ch = dpColonnes(d.type, L); const etr = L.some((l) => l.etranger); const dec = (d.instantane && d.instantane.declarant) || d.declarant || drDeclarant(db);
  const val = (l, c) => (c[2] === 'kg' ? l.v[c[0]] : drHL(num(l.v[c[0]])));
  const F = [[`Déclaration de production ${d.campagne} — ${T}`, dec.nom, dec.evv ? `EVV ${dec.evv}` : ''], [DP_MENTION], [],
    ['Code produit', 'Produit', 'Mention valorisante', d.type === 'cooperative' ? 'Apporteur' : 'Fournisseur', 'N° EVV (CVI) ou TVA', 'Zone de récolte', 'Superficie (ha)', ...ch.map((c) => `${c[1]} (${c[2]})`), ...DP_ASSOCIES.filter((x) => ch.some((c) => c[0] === x[1])).map((x) => `Code du produit associé (${x[0]})`), ...(etr ? ['Adresse du fournisseur étranger', 'Pays'] : [])]];
  L.forEach((l) => F.push([l.code, l.libelle, l.mention, l.nom, l.ident, DP_ZONES_JSON[l.zone] || l.zone, Math.round(l.ares * 100) / 10000, ...ch.map((c) => val(l, c)), ...DP_ASSOCIES.filter((x) => ch.some((c) => c[0] === x[1])).map((x) => l[x[2]] || ''), ...(etr ? [l.adresse || '', l.pays || ''] : [])]));
  if (d.type === 'negociant') { F.push([]); F.push(['Lies (hL)', drHL(dpLies(db, R, d).volL)]); }
  const P = [['Produit', 'Code produit', 'Lignes', 'Raisins (kg)', 'Moûts (hL)', 'Volume issu des raisins (hL)', 'Volume issu des moûts (hL)', 'Rebêches (hL)', ...(ch.some((c) => c[0] === 'rape') ? ['Râpé (hL)'] : []), ...(ch.some((c) => c[0] === 'cdr') ? ['Complément de rendement (hL)'] : [])]];
  dpRecapProduits(L).forEach((x) => P.push([x.libelle, x.code, x.n, x.kg, drHL(x.moutL), drHL(x.volRaisins), drHL(x.volMouts), drHL(x.rebeche), ...(ch.some((c) => c[0] === 'rape') ? [drHL(x.rape)] : []), ...(ch.some((c) => c[0] === 'cdr') ? [drHL(x.cdr)] : [])]));
  const Q = [[d.type === 'cooperative' ? 'Apporteur' : 'Fournisseur', 'N° EVV (CVI) ou TVA', 'Lignes', 'Raisins (kg)', 'Moûts (hL)', 'Volume issu des raisins (hL)', 'Volume issu des moûts (hL)']];
  dpRecapPartenaires(L).forEach((x) => Q.push([x.nom, x.ident, x.n, x.kg, drHL(x.moutL), drHL(x.volRaisins), drHL(x.volMouts)]));
  const S = dpSites(db, L, d); const sites = (db.sites || []).filter((s) => s && S.some((x) => x.sites[s.id] > 0));
  const Sl = [['Code produit', 'Produit', 'Volume total (hL)', ...sites.map(dpSiteNom)]]; S.forEach((x) => Sl.push([x.code, x.libelle, drHL(x.total), ...sites.map((s) => drHL(x.sites[s.id] || 0))]));
  return [{ nom: 'Déclaration', lignes: F }, { nom: 'Par produit', lignes: P }, { nom: d.type === 'cooperative' ? 'Par apporteur' : 'Par fournisseur', lignes: Q }, { nom: 'Sites', lignes: Sl }];
}

// ----- achats de vendanges d'un récoltant (dans sa déclaration de récolte) -----
function drAchatsCalc(db, R, a) {
  const recs = drReceptions(db, R, a); const par = {};
  recs.filter((r) => !r.propre && r.pid).forEach((r) => { const k = dpCleLigne(r.cle, r.pid); (par[k] = par[k] || []).push(r); });
  return Object.keys(par).map((k) => { const L = par[k]; const { cle, partenaireId } = dpCleDecoupe(k); const { appellationId, couleur } = drCleDecoupe(cle); const p = dpPartenaire(db, partenaireId) || {};
    return { k, cle, partenaireId, appellationId, couleur, libelle: drLibelle(db, appellationId, couleur), code: drCode(db, appellationId, couleur), nom: p.nom || '', ident: p.ident || '',
      kg: sum(L.filter((r) => r.kind === 'pesee'), (r) => r.kg), moutL: Math.round(sum(L.filter((r) => r.kind === 'mout'), (r) => r.moutL)) }; })
    .sort((x, y) => x.nom.localeCompare(y.nom, 'fr') || x.libelle.localeCompare(y.libelle, 'fr'));
}
function drAchats(db, R, d) {
  if (d && d.statut === 'deposee' && d.instantane && Array.isArray(d.instantane.achats)) return d.instantane.achats;
  const o = (d && d.achats) || {};
  return drAchatsCalc(db, R, num(d && d.campagne)).map((x) => { const c = o[x.k] || {}; const corr = {}; const n = (k, def) => { if (hasNum(c[k])) { corr[k] = true; return num(c[k]); } return def; };
    const l = { ...x, motif: c.motif || '', kg: n('kg', x.kg), moutL: n('moutL', x.moutL), code: c.code !== undefined ? (corr.code = true, String(c.code)) : x.code, corrige: corr }; l.inclus = !!l.motif;
    l.alertes = l.inclus ? [...(dpIdentNature(l.ident) ? [] : [{ k: 'ident', msg: 'N° EVV (CVI) ou TVA du vendeur à indiquer (fiche du partenaire).' }]), ...(String(l.code || '').trim() ? [] : [{ k: 'code', msg: 'Code produit à indiquer.' }])] : [];
    return l; });
}
function drDeclAchat(db, id, k, champ, valeur, uid) {
  const d = drDeclDe(db, id); const m = drModifiable(d); if (m) return m; if (!k) return fail('Achat introuvable.');
  d.achats = d.achats || {}; const o = { ...(d.achats[k] || {}) }; const c = `achat:${k}:${champ}`; const vide = valeur === '' || valeur === null || valeur === undefined;
  if (champ === 'motif') { if (vide) delete o.motif; else { if (!DR_ACHAT_MOTIFS.some((x) => x.id === valeur)) return fail('Motif d’achat inconnu.', { champ: c }); o.motif = valeur; } }
  else if (champ === 'kg' || champ === 'moutL') { if (vide) delete o[champ]; else { if (!hasNum(valeur) || num(valeur) < 0) return fail('Quantité invalide.', { champ: c }); o[champ] = Math.round(num(valeur)); } }
  else if (champ === 'code') { if (vide) delete o.code; else o.code = String(valeur).trim().slice(0, 8); }
  else return fail('Champ inconnu.');
  if (Object.keys(o).length) d.achats[k] = o; else delete d.achats[k]; drTouche(d, uid); return okr();
}
function drAchatsFeuille(db, R, d) {
  const A = drAchats(db, R, d).filter((x) => x.inclus); if (!A.length) return null;
  const L = [[`Achats de vendanges — ${d.campagne}`], [DP_MENTION_ACHATS], [], ['Vendeur', 'N° EVV (CVI) ou TVA', 'Motif d’achat', 'Raisins (kg)', 'Moûts (hL)', 'Code produit', 'Produit']];
  A.forEach((x) => L.push([x.nom, x.ident, (DR_ACHAT_MOTIFS.find((m) => m.id === x.motif) || {}).label || x.motif, x.kg || '', x.moutL ? drHL(x.moutL) : '', x.code, x.libelle]));
  return { nom: 'Achats de vendanges', lignes: L };
}
