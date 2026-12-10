// Base de test 0.94.0-alpha.1 (données fictives) : la base 0.93.0-alpha.1 « ergonomie » ouverte par cette version, avec une entrée de
// vin rattachée au lot réparti VR73-01 dans un contenant de plus — l'avis du formulaire (repriseRattachTexte) nomme les contenants du
// lot par contName, fonction que le lot 9 de l'audit complet a déplacée de l'interface vers le moteur.
// Le lot 9 n'ajoute aucun champ à la base. → test/fixtures/base-0.94.0-alpha.1-outillage.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, replay, opSave, contSave, repriseLotRattachable, repriseRattacherSpec, repriseRattachTexte };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.93.0-alpha.1-ergonomie.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
const date = '2026-12-10'; const site = d.sites[0].id;
ok(L.contSave(d, { nom: 'Cuve fictive 94', type: 'cuve', volMax: 2000, siteId: site }), 'contenant');
const cuve = d.contenants.find((c) => c.nom === 'Cuve fictive 94');
const x = L.repriseLotRattachable(d, 'VR73-01', date, 'vin'); if (!x) throw new Error('fixture : lot VR73-01 non rattachable');
const spec = { type: 'reprise', sousType: 'entree_vin', date, contenantId: cuve.id, volL: 300, lotSpec: { code: 'VR73-01', designation: 'saisie rattachée 94', millesime: '2026', type: 'vin_reserve', qualifId: 'conv', cepages: {}, crus: {} } };
ok(L.opSave(d, L.repriseRattacherSpec(d, spec, x), null, {}), 'entrée rattachée');
d.meta.modifLe = '2026-12-10T12:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.94.0-alpha.1-outillage.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out, '|', L.repriseRattachTexte(d, L.repriseLotRattachable(d, 'VR73-01', date, 'vin')));
