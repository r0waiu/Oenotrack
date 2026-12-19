// Base de test 0.146.0-alpha.1 (données fictives) : la base de test de la 0.145.0-alpha.1 (réglages des tableaux), avec le suivi des caisses activé,
// deux références de caisses fictives (caisse de remuage de 500 flacons, caisse bois de 300 flacons), deux pupitres de 120 places et une gyropalette
// de 504 places (emplacements de cave), des entrées de caisses, et sur le lot T26-01 : 100 flacons mis sur pupitre, 1 000 flacons mis en 2 caisses de
// remuage puis placés en gyropalette, 650 flacons en 3 caisses bois (dernière : 50). Horloge fixe. → test/fixtures/base-0.146.0-alpha.1-caisses.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, getR, opSave, caissesActiver, caisseRefSave, caisseMouvSave, emplacementSave, APP_VERSION };')({});
const C = (o) => JSON.parse(JSON.stringify(o));
const ok = (r) => { if (!r.ok) throw new Error(r.msg); return r; };
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.145.0-alpha.1-tableaux.json'), 'utf8'))); L.syncConfig(d);
const LE = '2026-12-19T09:00:00.000Z';
ok(L.caissesActiver(d, true, '', LE));
const rem = ok(L.caisseRefSave(d, { nom: 'Caisse de remuage 500 (fictive)', type: 'remuage', matiere: 'metal', contenances: { bouteille: '500', magnum: '250' } }, null, '', LE)).id;
const bois = ok(L.caisseRefSave(d, { nom: 'Caisse bois 300 (fictive)', type: 'bois', matiere: 'bois', contenances: { bouteille: '300' } }, null, '', LE)).id;
const site = d.sites[0].id;
const p1 = ok(L.emplacementSave(d, { nom: 'Pupitre 01', genre: 'pupitre', siteId: site, capacite: '120' }, null, '')).id;
ok(L.emplacementSave(d, { nom: 'Pupitre 02', genre: 'pupitre', siteId: site, capacite: '120' }, null, ''));
const gy = ok(L.emplacementSave(d, { nom: 'Gyropalette A', genre: 'gyropalette', siteId: site, capacite: '1008' }, null, '')).id;
ok(L.caisseMouvSave(d, L.getR(C(d), '2026-12-01'), { refId: rem, date: '2026-12-01', type: 'entree', qty: '6', motif: 'Achat fictif' }, null, '', LE));
ok(L.caisseMouvSave(d, L.getR(C(d), '2026-12-01'), { refId: bois, date: '2026-12-01', type: 'entree', qty: '4', motif: 'Achat fictif' }, null, '', LE));
const T26 = Object.values(L.getR(C(d)).tir).find((t) => t.nb > 0 && t.date === '2026-04-02').lotId;
ok(L.opSave(d, { type: 'etape', sousType: 'mise_pupitre', date: '2026-12-16', lotId: T26, nb: 100, versPlace: p1, rangement: { mode: 'pupitre' } }));
ok(L.opSave(d, { type: 'etape', sousType: 'mise_caisse', date: '2026-12-16', lotId: T26, nb: 1000, rangement: { mode: 'caisse', type: 'remuage', refId: rem, nbCaisses: 2, par: 500 } }));
ok(L.opSave(d, { type: 'etape', sousType: 'mise_gyropalette', date: '2026-12-17', lotId: T26, nb: 1000, deRang: 'caisse', versPlace: gy }));
ok(L.opSave(d, { type: 'etape', sousType: 'mise_caisse', date: '2026-12-17', lotId: T26, nb: 650, rangement: { mode: 'caisse', type: 'bois', refId: bois, nbCaisses: 3, par: 300, derniere: 50 } }));
d.emplacements.forEach((e) => { e.le = LE; if (e.maj) e.maj = LE; });
const ops = d.ops.filter((o) => o.date >= '2026-12-16' && o.lotId === T26); ops.forEach((o) => { if (o.modifLe) o.modifLe = LE; if (o.creeLe) o.creeLe = LE; });
if (JSON.stringify(L.normalizeDb(C(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
d.meta.version = L.APP_VERSION;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.146.0-alpha.1-caisses.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(`${out} — ${d.caissesRefs.length} références · ${d.caissesMouvements.length} mouvements · ${d.ops.length} opérations · ${(fs.statSync(out).size / 1024).toFixed(0)} Ko`);
