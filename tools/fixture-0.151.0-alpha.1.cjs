// Base de test 0.151.0-alpha.1 (données fictives) : la base de test de la 0.150.0-alpha.1, avec la fiche commune de la marque « Martin
// Œnologie (fictif) » (revendue par Csgv) et son certificat bio ; la terre de diatomées (pr51, achetée chez Csgv) fabriquée par cette
// marque ; O2C (fo15) revend aussi Martin Œnologie (même fiche). Horloge fixe. → test/fixtures/base-0.151.0-alpha.1-marques.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, fdMarqueFiche, fdMarquesSet, fdDocSave, APP_VERSION };')({});
const C = (o) => JSON.parse(JSON.stringify(o));
const ok = (r) => { if (!r.ok) throw new Error(r.msg); return r; };
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.150.0-alpha.1-marques.json'), 'utf8'))); L.syncConfig(d);
const LE = '2026-12-20T09:30:00.000Z'; const M = 'Martin Œnologie (fictif)';
const fm = ok(L.fdMarqueFiche(d, 'intrants', 'fo18', M, '', LE));
ok(L.fdMarquesSet(d, 'intrants', 'fo15', [{ nom: M }], '', LE));
d.produits.find((p) => p.id === 'pr51').fabricant = M;
ok(L.fdDocSave(d, { domaine: 'intrants', fournisseurId: fm.id, type: 'bio_ue', organisme: 'Ecocert', numero: 'FR-BIO-01.000-0000099.2026.001', debut: '2026-04-01', fin: '2028-03-31', portee: 'tous' }, null, '', LE));
{ const a = L.normalizeDb(C(d)); const K = Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(d[k])); if (K.length) throw new Error('Normalisation non idempotente : ' + K.join(', ')); }
d.meta.version = L.APP_VERSION;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.151.0-alpha.1-marques.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log('écrit', out, fm.id, d.fournisseurs.find((f) => f.id === fm.id));
