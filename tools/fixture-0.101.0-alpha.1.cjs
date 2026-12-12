// Base de test 0.101.0-alpha.1 (données fictives) : la base 0.100.0-alpha.1 « documents » ouverte par cette version, avec la mise en
// page des impressions de deux types de plan — plan de nettoyage : A3 en paysage, tenu sur 2 feuilles, contrasté, accent bleu ;
// plans de vinification : affiche de 6 feuilles A4, noir et blanc. Le plan de maintenance garde les valeurs par défaut (aucun élément).
// → test/fixtures/base-0.101.0-alpha.1-impression.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, impReglageSet, impReglage };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.100.0-alpha.1-documents.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
ok(L.impReglageSet(d, 'nettoyage', { format: 'a3', orientation: 'paysage', ajustement: 'feuilles', feuilles: 2, jeu: 'contraste', accent: '#0F4C81' }, ''), 'plan de nettoyage');
ok(L.impReglageSet(d, 'vinif', { format: 'affiche', affiche: 6, jeu: 'nb' }, ''), 'plans de vinification');
d.impressionsPlans.forEach((x, i) => { x.le = `2026-12-2${i + 2}T09:00:00.000Z`; });
d.meta = d.meta || {}; d.meta.modifLe = '2026-12-23T10:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.101.0-alpha.1-impression.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out, '|', d.impressionsPlans.map((x) => `${x.id} : ${x.format} ${x.orientation} ${x.jeu}`).join(' | '), '| maintenance enregistré :', L.impReglage(d, 'maintenance').enregistre);
