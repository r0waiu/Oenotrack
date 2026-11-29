// Base de test 0.51.0-alpha.1 (données fictives) : la base 0.50.0-alpha.5 rouverte par cette version ; plan de vinification des effervescents
// créé depuis le Vignoble, sulfitage dosé dans toutes les colonnes (5 g/hL de métabisulfite, 7 pour les tailles), enzymage en Conventionnel
// → test/fixtures/base-0.51.0-alpha.1-plan.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && !/^(32-sync|33-cloud)/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, planVinifCreerVignoble, planVinifDosesSet, planVinifColonnes, APP_VERSION };')({});
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.50.0-alpha.5-coefs.json'), 'utf8'))); L.syncConfig(d);
const ok = (r, m) => { if (!r.ok) throw new Error(`${m} : ${r.msg}`); return r; };
const r = ok(L.planVinifCreerVignoble(d, { typeVin: 'effervescent', nom: 'Plan fictif des effervescents' }, ''), 'plan');
const p = d.plansVinif.find((x) => x.id === r.id); const so2 = p.lignes.find((l) => l.opId === 'sulfitage'); const enz = p.lignes.find((l) => l.opId === 'enzymage');
const sulf = d.produits.find((x) => x.famille === 'sulfitage'); const en = d.produits.find((x) => x.famille === 'enzyme');
L.planVinifColonnes(p).forEach((c) => { ok(L.planVinifDosesSet(d, p.id, so2.id, c.key, [{ produitId: sulf.id, dose: /taille/i.test(c.f.label) ? 7 : 5, unite: 'g/hL' }], ''), 'so2'); if (c.r.id === 'conv' && en) ok(L.planVinifDosesSet(d, p.id, enz.id, c.key, [{ produitId: en.id, dose: 1, unite: 'g/hL' }], ''), 'enzyme'); });
d.meta.modifLe = '2026-12-30T10:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.51.0-alpha.1-plan.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log(L.APP_VERSION, '→', out);
