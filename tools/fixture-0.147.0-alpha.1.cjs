// Base de test 0.147.0-alpha.1 (données fictives) : la base de test de la 0.146.0-alpha.1 (caisses et pupitres), avec les documents des
// fournisseurs : Sofralab (fo14) — certificat bio expiré le 30/06/2026 et ISO 22000 valable jusqu'au 30/06/2027 ; IOC (fo16) — certificat bio
// valable, liste des intrants utilisables en bio pour un seul produit ; un fournisseur d'hygiène fictif tapé sur la soude (repris dans la liste)
// avec une attestation d'alimentarité qui expire le 05/01/2027 (bientôt) ; un fournisseur de maintenance fictif et son enregistrement NSF H1.
// Horloge fixe. → test/fixtures/base-0.147.0-alpha.1-fournisseurs.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, fdDocSave, hygProduitSave, maintProduitSave, fdListe, APP_VERSION };')({});
const C = (o) => JSON.parse(JSON.stringify(o));
const ok = (r) => { if (!r.ok) throw new Error(r.msg); return r; };
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.146.0-alpha.1-caisses.json'), 'utf8'))); L.syncConfig(d);
const LE = '2026-12-19T09:00:00.000Z';
const soude = d.produitsHygiene.find((p) => /^Soude/.test(p.nom));
ok(L.hygProduitSave(d, { ...soude, fournisseur: 'Hygiène du Chai (fictif)' }, soude.id));
ok(L.maintProduitSave(d, { nom: 'Graisse alimentaire H1 (fictive)', fournisseur: 'Lubrifiants de Champagne (fictif)', unite: 'u' }, null));
d.produitsHygiene.forEach((p) => { if (p.id === soude.id) p.modifLe = '2026-12-19'; }); d.produitsMaintenance.forEach((p) => { p.modifLe = '2026-12-19'; p.cree = '2026-12-19'; });
const fh = L.fdListe(d, 'hygiene')[0].id; const fm = L.fdListe(d, 'maintenance')[0].id;
ok(L.fdDocSave(d, { domaine: 'intrants', fournisseurId: 'fo14', type: 'bio_ue', organisme: 'Ecocert', numero: 'FR-BIO-01.000-0000001.2025.001', debut: '2025-07-01', fin: '2026-06-30' }, null, '', LE));
ok(L.fdDocSave(d, { domaine: 'intrants', fournisseurId: 'fo14', type: 'iso22000', organisme: 'Organisme fictif', numero: 'ISO-FICTIF-0001', debut: '2024-07-01', fin: '2027-06-30' }, null, '', LE));
ok(L.fdDocSave(d, { domaine: 'intrants', fournisseurId: 'fo16', type: 'bio_ue', organisme: 'Ecocert', numero: 'FR-BIO-01.000-0000002.2026.001', debut: '2026-01-01', fin: '2027-12-31' }, null, '', LE));
ok(L.fdDocSave(d, { domaine: 'intrants', fournisseurId: 'fo16', type: 'liste_bio', debut: '2026-01-01', fin: '2027-12-31', portee: 'produits', produitIds: ['pr43'] }, null, '', LE));
ok(L.fdDocSave(d, { domaine: 'hygiene', fournisseurId: fh, type: 'alimentarite', numero: 'ATT-FICTIVE-12', debut: '2024-01-05', fin: '2027-01-05' }, null, '', LE));
ok(L.fdDocSave(d, { domaine: 'maintenance', fournisseurId: fm, type: 'nsf', organisme: 'NSF', numero: '000000-FICTIF', debut: '2025-01-01' }, null, '', LE));
if (JSON.stringify(L.normalizeDb(C(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
d.meta.version = L.APP_VERSION;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.147.0-alpha.1-fournisseurs.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(`${out} — ${d.fournisseursDocs.length} documents · ${d.fournisseursHygiene.length} fournisseur(s) d'hygiène · ${d.fournisseursMaintenance.length} de maintenance · ${(fs.statSync(out).size / 1024).toFixed(0)} Ko`);
