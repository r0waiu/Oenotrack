// Base de test 0.54.0-alpha.2 (données fictives) : la base 0.54.0-alpha.1 rouverte par cette version ; parcelles d'un lot de tirage
// rattachées au Crémant d'Alsace (fictif) ; une cuve close fictive (prise de mousse, relevé, arrêt) et sa mise isobarométrique
// → test/fixtures/base-0.54.0-alpha.2-cuve-close.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && !/^(32-sync|33-cloud)/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, replay, composition, appellationDepuisRef, cuveCloseSave, cuvesCloses, miseSave, APP_VERSION };')({});
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.54.0-alpha.1-doux.json'), 'utf8'))); L.syncConfig(d);
const ok = (r, m) => { if (!r.ok) throw new Error(`${m} : ${r.msg}`); return r; };
let R = L.replay(d); const tir = d.ops.find((o) => o.type === 'tirage' && R.tir[o.lotId]); const P = Object.keys(L.composition(d, R, tir.lotId).parcelles || {});
L.appellationDepuisRef(d, "alsace:cremant d'alsace"); const ca = d.lists.appellations.find((x) => x.ref && x.ref.id === "alsace:cremant d'alsace"); d.parcelles.forEach((x) => { if (P.includes(x.id)) x.appellationId = ca.id; });
const date = '2026-11-21'; R = L.replay(d, date);
const p = Object.values(R.portions).filter((x) => x.vol > 500 && !R.tir[x.lotId]).sort((a, b) => b.vol - a.vol)[1]; const prep = Object.values(R.preps || {}).find((x) => (x.ptype === 'liqueur_tirage' || x.ptype === 'levain') && x.vol > 20);
ok(L.cuveCloseSave(d, { date, portionId: p.id, prepUses: [{ prepId: prep.id, volL: 10 }], pointGL: 24, pressionVisee: 6 }, 'prise'), 'prise');
ok(L.cuveCloseSave(d, { date: '2026-11-26', portionId: p.id, pression: 3.1, temp: 16 }, 'suivi'), 'suivi');
ok(L.cuveCloseSave(d, { date: '2026-12-03', portionId: p.id, pression: 5.9, temp: -2 }, 'arret'), 'arrêt');
R = L.replay(d); const C = L.cuvesCloses(d, R)[0];
ok(L.miseSave(d, { date: '2026-12-11', sources: [{ portionId: C.portion.id, volL: 450 }], formats: [{ format: 'bouteille', nb: 600 }], code: 'CC26-FX1', isobaro: { actif: true, pression: 5.5, temperature: -1, dosageGL: 9 } }), 'mise');
d.meta.modifLe = '2027-01-05T10:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.54.0-alpha.2-cuve-close.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log(L.APP_VERSION, '→', out);
