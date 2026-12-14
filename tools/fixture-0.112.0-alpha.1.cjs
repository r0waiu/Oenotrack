// Base de test 0.112.0-alpha.1 (données fictives) : la base 0.111.0-alpha.1 « liqueurs » ouverte par cette version, puis
// - le lot de tirage T88 vise le label Demeter (labels visés) ;
// - une analyse fictive de T88 (01/11/2026 : SO₂ total 60 mg/L, sucres 1 g/L).
// Au dégorgement, le plafond de SO₂ total suit alors la teneur en sucre du vin fini : 70 mg/L sous 12 g/L, 100 mg/L au-delà (Demeter).
// Sert au bloc 171. → test/fixtures/base-0.112.0-alpha.1-so2.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, replay, lotLabelsVises, analyseSave, liqSo2Plafond };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.111.0-alpha.1-liqueurs.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
const lot = d.lots.find((l) => l.code === 'T88'); if (!lot) throw new Error('lot T88');
ok(L.lotLabelsVises(d, lot.id, ['demeter']), 'labels visés');
ok(L.analyseSave(d, { date: '2026-11-01', lotId: lot.id, valeurs: { so2t: '60', sucres: '1' }, notes: 'Analyse fictive' }), 'analyse');
const fin = L.normalizeDb(d); L.syncConfig(fin); fin.meta.version = L.APP_VERSION; fin.meta.modifLe = '2026-12-14T23:00:00Z';
const R = L.replay(fin); const a = L.liqSo2Plafond(fin, R, lot.id, 9).valeur; const b = L.liqSo2Plafond(fin, R, lot.id, 41).valeur; if (a !== 70 || b !== 100) throw new Error(`plafonds inattendus ${a} ${b}`);
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.112.0-alpha.1-so2.json');
fs.writeFileSync(out, JSON.stringify(fin));
console.log(L.APP_VERSION, '→', out, '| lot', lot.id, '| plafonds', a, b);
