// Base de test 0.71.0-alpha.1 (données fictives) : la base 0.70.0-alpha.1 rouverte par cette version, puis une parcelle fictive en
// complantation (Pinot noir, Meunier, Chardonnay), une pesée « en complantation » de cette parcelle, une pesée d'un seul cépage et un marc
// qui presse les deux dans une cuve vide → test/fixtures/base-0.71.0-alpha.1-complantation.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, parcelleSave, peseeSave, marcSave, replay, clone };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.70.0-alpha.1-couleurs.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, n) => { if (!r || !r.ok) throw new Error(`fixture : ${n} : ${r && r.msg}`); return r; };
const c0 = d.contenants.find((c) => c.type !== 'fut' && !/f[uû]t|barrique/i.test(c.typeId || ''));
d.contenants.push({ ...L.clone(c0), id: 'ct-cpl71', nom: 'Cuve fictive 71', volMax: 20000 });
const cru = d.crus[0].id; const op = (d.operateurs.find((o) => o.actif !== false) || {}).id;
const p = ok(L.parcelleSave(d, { nom: 'Vieilles vignes fictives 71', cruId: cru, cepageId: 'pn', cepages: ['pn', 'pm', 'chard'], surface: 25 }), 'parcelle');
const dt = '2026-09-25'; const ctx = { par: '', maintenant: `${dt}T08:00:00Z` };
const p1 = ok(L.peseeSave(d, { date: dt, heure: '08:00', kg: 3000, cepageId: 'pn', complantation: ['pn', 'pm', 'chard'], parcelleId: p.id, cruId: cru, qualifId: 'conv', operateurs: op ? [op] : [] }, null, ctx), 'pesée en complantation');
const p2 = ok(L.peseeSave(d, { date: dt, heure: '08:20', kg: 1000, cepageId: 'chard', cruId: cru, qualifId: 'conv', operateurs: op ? [op] : [] }, null, ctx), 'pesée simple');
ok(L.marcSave(d, { date: dt, heureDebut: '09:00', equipementId: 'pressoir', charges: [{ apportId: p1.op.id, kg: 3000 }, { apportId: p2.op.id, kg: 1000 }], code: 'FX71-CPL', frac: { cuvee: { volL: 2050, contenantId: 'ct-cpl71' } } }, null, { par: '', maintenant: `${dt}T09:00:00Z` }), 'marc');
d.settings.charte = 'terroir'; d.meta.modifLe = '2027-04-10T09:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.71.0-alpha.1-complantation.json'), JSON.stringify(d));
console.log('base-0.71.0-alpha.1-complantation.json :', L.APP_VERSION, '· parcelles en complantation', d.parcelles.filter((x) => x.cepages).length, '· pesées en complantation', d.ops.filter((o) => o.complantation).length);
