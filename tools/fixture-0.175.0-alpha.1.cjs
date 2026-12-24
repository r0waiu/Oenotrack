// Base de test 0.175.0-alpha.1 (données fictives) : la base de test de la 0.174.0-alpha.1 avec une galerie fictive, une palette de caisses avec sa capacité, déplacée une fois. Dates fixes.
// → test/fixtures/base-0.175.0-alpha.1-plan-flacons.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, emplacementSave, emplacementDeplacer };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.174.0-alpha.1-bio-echantillons.json'), 'utf8'))); L.syncConfig(d);
const s0 = d.sites[0].id; const g = ok(L.emplacementSave(d, { nom: 'Galerie fictive 175', genre: 'galerie', siteId: s0 }, null, '', LE), 'galerie'); const h = ok(L.emplacementSave(d, { nom: 'Galerie fictive 175 bis', genre: 'galerie', siteId: s0 }, null, '', LE), 'galerie bis'); const de = (nom) => d.emplacements.find((x) => x.nom === nom).id;
ok(L.emplacementSave(d, { nom: 'Palette fictive 175', genre: 'palette', parentId: de('Galerie fictive 175'), siteId: s0, capaciteCaisses: '20' }, null, '', LE), 'palette'); ok(L.emplacementDeplacer(d, de('Palette fictive 175'), { parentId: de('Galerie fictive 175 bis'), date: '2026-12-19' }, '', LE), 'déplacement');
d.emplacements.forEach((x) => { if (/175/.test(x.nom)) { x.le = LE; if (x.maj) x.maj = LE; } });
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.175.0-alpha.1-plan-flacons.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
