// Base de test 0.127.0-alpha.1 (données fictives) : le jeu d'exemple avec une réception de vin fictive qui porte le n° du lot d'assemblage
// « AS25-01 » (deux lots, deux étapes : accepté) et deux contenants masqués du plan de cave (un vide, un qui contient du vin).
// → test/fixtures/base-0.127.0-alpha.1-etapes.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, sampleDb, opSave, getR, contsPlanMasquer, codeEtapeLot, APP_VERSION };')({});
const d = L.normalizeDb(L.sampleDb()); L.syncConfig(d);
const ok = (r, quoi) => { if (!r || !r.ok) throw new Error(`${quoi} : ${r && r.msg}`); return r; };
const date = '2026-11-20'; const R = L.getR(d, date);
const vides = d.contenants.filter((c) => c.statut !== 'archive' && !(R.contVol[c.id] > 0));
const pleins = d.contenants.filter((c) => c.statut !== 'archive' && R.contVol[c.id] > 0);
const as = d.lots.find((l) => l.code === 'AS25-01'); if (!as || L.codeEtapeLot(d, as) !== 'assemblage') throw new Error('lot d’assemblage AS25-01 attendu');
// réception de vin fictive (retour d'un stockage extérieur) au même n° que le lot d'assemblage : autre étape, accepté
ok(L.opSave(d, { type: 'reprise', origine: 'retour', date, contenantId: vides[0].id, volL: 300, lotSpec: { code: 'AS25-01', designation: 'Retour fictif', millesime: '2025', type: 'vin_reserve', qualifId: 'conv', cepages: {}, crus: {} } }), 'réception');
ok(L.contsPlanMasquer(d, [vides[1].id, pleins[0].id], true), 'masquage');
d.meta.version = L.APP_VERSION; d.meta.modifLe = '2026-12-17T16:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.127.0-alpha.1-etapes.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out, '|', d.lots.filter((l) => l.code === 'AS25-01').map((l) => L.codeEtapeLot(d, l)).join(' + '), '| masqués :', d.contenants.filter((c) => c.horsPlan === true).map((c) => c.nom).join(', '));
