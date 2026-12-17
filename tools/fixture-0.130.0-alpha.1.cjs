// Base de test 0.130.0-alpha.1 (données fictives) : le jeu d'exemple avec les réglages d'un expéditeur fictif et trois titres de
// mouvement Gamma 2 — un DAE déposé préparé depuis une sortie de cave, un MVV d'enlèvement à la propriété préparé depuis une entrée de
// moûts, un DSA en brouillon sans lot — plus un transporteur retenu et les coordonnées d'un partenaire.
// → test/fixtures/base-0.130.0-alpha.1-titres.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, sampleDb, getR, tmReglageSet, tmDepuisOps, tmSave, tmDeposer, tmFichier, tmDe, tmTransporteurRetenir, tmPartenaireRetenir, docExpSet, APP_VERSION };')({});
const d = L.normalizeDb(L.sampleDb()); L.syncConfig(d);
const ok = (r, quoi) => { if (!r || !r.ok) throw new Error(`${quoi} : ${r && r.msg}`); return r; };
const T0 = '2026-12-17T10:00:00Z';
d.settings.experimental = { ...(d.settings.experimental || {}), titresMouvement: true, par: '', le: T0 };
ok(L.tmReglageSet(d, { nom: 'Domaine Fictif', rue: 'rue des Essais', numero: '12', cp: '51200', ville: 'Épernay', accise: 'FR012345E6789', entrepot: 'FR012345E6789', bureau: 'FR005120', tva: 'FR00123456789' }, '', T0), 'expéditeur');
ok(L.tmTransporteurRetenir(d, { nom: 'Transports Fictifs', rue: 'zone des Essais', cp: '51100', ville: 'Reims', tva: 'FR11222333444' }, ''), 'transporteur');
const R = L.getR(d); const S = d.ops.filter((o) => o.type === 'sortie'); const s1 = S[S.length - 1]; const em = d.ops.find((o) => o.type === 'entree_mout');
// 1. DAE depuis la dernière sortie de cave, déposé
let t = ok(L.tmDepuisOps(d, R, [s1.id]), 'DAE proposé').titre;
t.heure = '08:30'; t.destinataire = { ...t.destinataire, nom: t.destinataire.nom || 'Négoce Fictif', ident: 'FR098765E4321', rue: 'route de la Marne', cp: '51150', ville: 'Tours-sur-Marne' }; t.livraison = { ident: 'FR098765E4321' };
t.transport.unites = [{ code: '2', immat: 'AB-123-CD', scelle: 'S-0042' }]; t.transport.transporteur = { nom: 'Transports Fictifs', rue: 'zone des Essais', cp: '51100', ville: 'Reims' }; t.facture = { numero: 'F-2026-118', date: s1.date };
t.articles.forEach((a) => { if (!(a.tav > 0)) a.tav = 11.5; });
const dae = ok(L.tmSave(d, t, null, '', T0), 'DAE').id; ok(L.tmDeposer(d, dae, { deposeLe: '2026-12-17', reference: '26FR0000000000000001' }, '', T0), 'dépôt du DAE');
// 2. MVV d'enlèvement à la propriété depuis l'entrée de moûts
t = ok(L.tmDepuisOps(d, R, [em.id]), 'MVV proposé').titre; t.heure = '07:00'; t.expedition = { nom: t.expedition.nom || 'Pressoir Fictif', rue: 'chemin des Vignes', cp: '51190', ville: 'Avize' };
t.articles.forEach((a) => { a.manips = ['0']; a.refractoUnite = 'TAV total en %vol'; a.refracto = 10.5; });
const mvv = ok(L.tmSave(d, t, null, '', T0), 'MVV').id; ok(L.tmFichier(d, mvv, T0), 'fichier du MVV');
if (t.vendeurId) ok(L.tmPartenaireRetenir(d, t.vendeurId, t.expedition), 'coordonnées du vendeur');
// 3. DSA en brouillon, sans lot (points à corriger)
const dsa = ok(L.tmSave(d, { type: 'dsa', date: '2026-12-18', heure: '', destinataire: { nom: 'Client Fictif' }, articles: [{ accise: 'W300', nc: '22041011', quantiteL: 45, colis: [{ type: 'CT', nb: 10 }], categorieVin: '3', descCom: 'Champagne brut (essai fictif)' }] }, null, '', T0), 'DSA').id;
// champ inconnu d'ici, comme l'écrirait une version plus récente : gardé
L.tmDe(d, dsa).suiviDouane = { etat: 'fictif' };
d.meta.version = L.APP_VERSION; d.meta.modifLe = '2026-12-17T22:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.130.0-alpha.1-titres.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out, '| titres', d.titresMouvement.map((x) => `${x.numero}:${x.statut}`).join(' '), '| ops', s1.id, em.id);
