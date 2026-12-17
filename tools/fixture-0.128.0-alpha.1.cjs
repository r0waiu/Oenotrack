// Base de test 0.128.0-alpha.1 (données fictives) : le jeu d'exemple au 17/12/2026 avec des lignes de « Ma journée » écartées (une tâche
// d'hygiène clôturée, une opération à réaliser annulée, un relevé de fermentation et un ouillage écartés) et le rappel des ouillages
// désactivé dans les seuils. → test/fixtures/base-0.128.0-alpha.1-journee.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, sampleDb, getR, maJournee, journeeEcarter, previsionSave, suiviSeuilsSet, APP_VERSION };')({});
const d = L.normalizeDb(L.sampleDb()); L.syncConfig(d);
const ok = (r, quoi) => { if (!r || !r.ok) throw new Error(`${quoi} : ${r && r.msg}`); return r; };
const jour = '2026-12-17';
// une opération à réaliser fictive, en retard
const por = Object.values(L.getR(d).portions).find((p) => p.vol > 100);
ok(L.previsionSave(d, { type: 'intrant', date: '2026-11-30', f: { date: '2026-11-30', portionId: por.id, sousType: 'sulfitage' }, resume: 'Sulfitage fictif prévu avant la reprise' }), 'prévision');
const J = L.maJournee(d, L.getR(d), { aujourdhui: jour });
const de = (id) => (J.sections.find((s) => s.id === id) || { lignes: [] }).lignes;
const cles = [de('hygiene').find((l) => l.tache.origine !== 'verif'), de('previsions')[0], de('releves')[0], de('ouillages')[0]].filter(Boolean).map((l) => l.cle);
const r = ok(L.journeeEcarter(d, cles, { motif: 'Données importées : antérieur à la reprise', par: '', jour, maintenant: '2026-12-17T09:00:00Z' }), 'écarter');
ok(L.suiviSeuilsSet(d, { rappels: { ouillages: false } }, '', '2026-12-17T09:05:00Z'), 'rappels');
d.meta.version = L.APP_VERSION; d.meta.modifLe = '2026-12-17T18:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.128.0-alpha.1-journee.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out, '|', JSON.stringify(r.bilan), '| écartées :', (d.journeeEcartes || []).map((x) => x.id).join(', '), '| avant', J.n, 'après', L.maJournee(d, L.getR(d), { aujourdhui: jour }).n);
