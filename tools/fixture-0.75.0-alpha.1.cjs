// Base de test 0.75.0-alpha.1 (données fictives) : la base 0.74.0-alpha.5 rouverte par cette version, puis une entrée de vin fictive
// dans deux contenants dont les volumes sont ceux du bouton « ⤒ Remplir les 2 cuves » : un contenant vide rempli en totalité et un
// contenant déjà rempli en partie par un autre lot, complété jusqu'au plein → test/fixtures/base-0.75.0-alpha.1-remplir.json
// (rien de nouveau dans la base : le bouton ne fait que remplir les champs du formulaire)
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, repriseMultiSave, replay, getR, remplirToutes, opSave, contSave };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.74.0-alpha.5-journal.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, n) => { if (!r || !r.ok) throw new Error(`fixture : ${n} : ${r && r.msg}`); return r; };
function num(x) { return Number(String(x == null ? '' : x).replace(',', '.')) || 0; }
const date = '2027-05-25';
// deux cuves fictives neuves (capacités 2 500 L et 1 800 L)
const site = (d.sites[0] || {}).id; const type = (d.lists.typesContenant[0] || {}).id; const mat = (d.lists.matieres[0] || {}).id;
const c1 = ok(L.contSave(d, { nom: 'Cuve fictive 75 A', type, matiere: mat, volMax: 2500, siteId: site, statut: 'actif' }), 'cuve A');
const c2 = ok(L.contSave(d, { nom: 'Cuve fictive 75 B', type, matiere: mat, volMax: 1800, siteId: site, statut: 'actif' }), 'cuve B');
const vides = [c1.id, c2.id].map((id) => d.contenants.find((c) => c.id === id));
if (vides.some((c) => !c)) throw new Error('fixture : cuves');
const ls = (code) => ({ code, designation: `Vin fictif ${code}`, millesime: '2026', type: 'vin_reserve', qualifId: 'conv', cepages: { [d.lists.cepages[0].id]: 100 }, crus: {} });
// un autre lot remplit le second contenant en partie (300 L)
ok(L.opSave(d, { type: 'reprise', date, contenantId: vides[1].id, volL: 300, kind: 'vin', lotSpec: ls('RP75-A') }), 'lot déjà présent');
const R = L.getR(d, date);
const r = L.remplirToutes(d, R, [{ cid: vides[0].id, volL: '' }, { cid: vides[1].id, volL: '' }]);
if (r.resume.remplies !== 2) throw new Error('fixture : remplissage');
ok(L.repriseMultiSave(d, { type: 'reprise', sousType: 'entree_vin', date, contenantId: vides[0].id, volL: num(r.vols[0]), lotSpec: ls('VR75-01') }, [{ contenantId: vides[1].id, volL: num(r.vols[1]) }], false, {}), 'entrée remplie');
d.meta.modifLe = '2027-05-25T09:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.75.0-alpha.1-remplir.json'), JSON.stringify(d));
console.log('base-0.75.0-alpha.1-remplir.json :', L.APP_VERSION, vides.slice(0, 2).map((c) => `${c.id} ${c.volMax}`), r.vols);
