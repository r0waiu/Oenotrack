// Base de test 0.50.0-alpha.4 (données fictives) : la base 0.50.0-alpha.3 rouverte par cette version ; IGP Calvados (rangée en Normandie)
// reliée au référentiel, mise en bouteille en formats réservés à la mise (50 cL, clavelin) → test/fixtures/base-0.50.0-alpha.4-audit.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && !/^(32-sync|33-cloud)/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, appellationDepuisRef, miseSave, getR, APP_VERSION };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.50.0-alpha.3-cahiers.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r.ok) throw new Error(`${m} : ${r.msg}`); return r; };
ok(L.appellationDepuisRef(d, 'loire:calvados'), 'Calvados');
const R = L.getR(d, '2026-11-26'); const p = Object.values(R.portions).find((x) => x.vol > 60 && (R.lots[x.lotId] || {}).couleur);
ok(L.miseSave(d, { date: '2026-11-26', heure: '10:00', sources: [{ portionId: p.id, volL: 45 }], formats: [{ format: 'cinquante', nb: 60 }, { format: 'clavelin', nb: 20 }], casse: 1, code: 'MB26-FX2', designation: 'Vin fictif en 50 cL et clavelins', ddm: '2030-06-30', bouchage: { type: 'liege_naturel', capsule: 'non_crd' } }), 'mise');
d.meta.modifLe = '2026-12-28T10:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.50.0-alpha.4-audit.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log(L.APP_VERSION, '→', out);
