// Base de test 0.150.0-alpha.1 (données fictives) : la base de test de la 0.149.0-alpha.1, avec : Csgv (fo18) revendeur des marques
// « IOC » (reliée par son nom au fournisseur IOC) et « Martin Œnologie (fictif) » (pas encore dans la liste) ; la bentonite (pr50, achetée
// chez Csgv) fabriquée par IOC ; un ancien certificat bio d'IOC (2024-2025), remplacé donc archivé ; un document de type saisi
// « Fiche de spécification produit » chez Csgv. Horloge fixe. → test/fixtures/base-0.150.0-alpha.1-marques.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, fdMarquesSet, fdDocSave, APP_VERSION };')({});
const C = (o) => JSON.parse(JSON.stringify(o));
const ok = (r) => { if (!r.ok) throw new Error(r.msg); return r; };
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.149.0-alpha.1-noms.json'), 'utf8'))); L.syncConfig(d);
const LE = '2026-12-19T14:00:00.000Z';
ok(L.fdMarquesSet(d, 'intrants', 'fo18', [{ nom: 'IOC' }, { nom: 'Martin Œnologie (fictif)' }], '', LE));
d.produits.find((p) => p.id === 'pr50').fabricant = 'IOC';
ok(L.fdDocSave(d, { domaine: 'intrants', fournisseurId: 'fo16', type: 'bio_ue', organisme: 'Ecocert', numero: 'FR-BIO-01.000-0000016.2024.001', debut: '2024-01-01', fin: '2025-12-31', portee: 'tous' }, null, '', LE));
ok(L.fdDocSave(d, { domaine: 'intrants', fournisseurId: 'fo18', typeTexte: 'Fiche de spécification produit', organisme: '', numero: 'SPEC-2026', debut: '2026-01-01', fin: '2027-12-31', portee: 'tous' }, null, '', LE));
{ const a = L.normalizeDb(C(d)); const K = Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(d[k])); K.forEach((k) => console.log('diff', k, JSON.stringify(a[k]).slice(0, 400), ' // ', JSON.stringify(d[k]).slice(0, 400))); if (K.length) throw new Error('Normalisation non idempotente'); }
d.meta.version = L.APP_VERSION;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.150.0-alpha.1-marques.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log('écrit', out, d.fournisseurs.find((f) => f.id === 'fo18').marques, (d.lists.fdTypes || []).filter((x) => x.perso));
