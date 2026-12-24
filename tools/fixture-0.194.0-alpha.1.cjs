// Base de test 0.194.0-alpha.1 (données fictives) : la base de test de la 0.193.0-alpha.1 avec un contrat d’achat fictif avec un prix et une échéance gardés, plus affichés. Dates fixes.
// → test/fixtures/base-0.194.0-alpha.1-masques.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, caSave, caEcheancesSet };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.193.0-alpha.1-facon.json'), 'utf8'))); L.syncConfig(d);
const r = ok(L.caSave(d, { partenaireId: d.apporteurs[0].id, type: 'ponctuel', statut: 'signe', campagneDebut: 2026, campagneFin: 2026, objet: { produit: 'raisins', unite: 'kg', quantite: 1000 }, prix: { mode: 'fixe', valeur: 1, unite: 'kg', paiement: 'libre' } }, '', '', LE), 'contrat');
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.194.0-alpha.1-masques.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
