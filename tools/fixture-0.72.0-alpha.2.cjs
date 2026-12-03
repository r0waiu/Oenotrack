// Base de test 0.72.0-alpha.2 (données fictives) : la base 0.72.0-alpha.1 rouverte par cette version, puis des contenants rangés par
// « 📍 Ranger dans une zone » : deux contenants ajoutés à la zone automatique des fûts, un contenant placé hors zone, et une nouvelle
// zone créée sur place avec deux contenants → test/fixtures/base-0.72.0-alpha.2-ranger.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, zoneSave, contsZoneSet, contZoneId, zoneMembres };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.72.0-alpha.1-zones.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, n) => { if (!r || !r.ok) throw new Error(`fixture : ${n} : ${r && r.msg}`); return r; };
const site = d.sites[0]; const zA = site.zones.find((z) => z.mode === 'auto');
const libres = d.contenants.filter((c) => c.siteId === site.id && c.statut !== 'archive' && !L.contZoneId(d, c));
if (libres.length < 5) throw new Error('fixture : pas assez de contenants hors zone');
ok(L.contsZoneSet(d, [libres[0].id, libres[1].id], zA.id), 'deux contenants dans la zone des fûts');
ok(L.contsZoneSet(d, [libres[2].id], 'aucune'), 'hors zone');
const nz = ok(L.zoneSave(d, site.id, { label: 'Quai fictif', couleur: '#C07A2C', x: null, y: null, w: 320, h: 200 }), 'nouvelle zone');
ok(L.contsZoneSet(d, [libres[3].id, libres[4].id], nz.id), 'deux contenants dans la nouvelle zone');
d.meta.modifLe = '2027-05-05T09:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.72.0-alpha.2-ranger.json'), JSON.stringify(d));
console.log('base-0.72.0-alpha.2-ranger.json :', L.APP_VERSION, '· zone des fûts', L.zoneMembres(d, site.id, zA.id).length, '· quai', L.zoneMembres(d, site.id, nz.id).length, '· zones', site.zones.length);
