// Base de test 0.166.0-alpha.1 (données fictives) : la base de test de la 0.165.0-alpha.1 avec un plan de bâtiment où lieux et éléments sont séparés :
// - « Niveau fictif 166 » (site1) : murs, deux lieux (chai et cuverie fictifs, type de zone « Cuverie »), une zone de cave ;
// - éléments : pressoirs (contour), laveuse (repère, posée hors des lieux), tuyaux (deux endroits), bac relié à la cuverie fictive ;
// - quatre zones de nettoyage dessinées comme le faisait la 0.165 (à transformer en lieux). Dates fixes.
// → test/fixtures/base-0.166.0-alpha.1-couches.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, clone, nid, APP_VERSION, elemSave, planLieuxSave, planLieuxDe, planFormeSave, planElementSave, planElementLier, planElementLien, planElementCadre };')({});
const LE = '2026-12-23T19:00:00.000Z'; const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; };
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.165.0-alpha.1-flacons.json'), 'utf8'))); L.syncConfig(d);
const loc = (label, genre, o) => `local:${ok(L.elemSave(d, { label, genre, lieux: ['site:site1'], ...o }), label).id}`;
const chai = loc('Chai fictif 166', 'piece', { zones: ['cuverie'] }); const cuv = loc('Cuverie fictive 166', 'piece', { zones: ['cuverie'] });
const press = loc('Pressoirs fictifs 166', 'element'); const lav = loc('Laveuse fictive 166', 'element'); const tuy = loc('Tuyaux fictifs 166', 'element'); const bac = loc('Bac fictif 166', 'element');
const pl = ok(L.planLieuxSave(d, { nom: 'Niveau fictif 166', siteId: 'site1', ratio: 1.3 }, null, '', LE)).id; const p = L.planLieuxDe(d, pl);
[[0.1, 0.05, 0.6, 0.05], [0.6, 0.05, 0.6, 0.95], [0.6, 0.95, 0.1, 0.95], [0.1, 0.95, 0.1, 0.05], [0.1, 0.25, 0.6, 0.25], [0.1, 0.62, 0.6, 0.62], [0.1, 0.8, 0.6, 0.8], [0.42, 0.25, 0.42, 0.62]].forEach(([x1, y1, x2, y2]) => ok(L.planElementSave(d, pl, 'murs', { x1, y1, x2, y2, t: 'mur' }, '', LE)));
[['nett:exterieurs', 0.1, 0.05, 0.5, 0.2], ['nett:exterieurs', 0.1, 0.8, 0.5, 0.15], ['nett:pressoir', 0.1, 0.25, 0.32, 0.37], ['nett:sanitaires', 0.42, 0.25, 0.18, 0.11]].forEach(([cle, x, y, w, h]) => p.formes.push({ id: L.nid(d, 'fl'), cle, x, y, w, h })); // dessins de la 0.165
const F = (o) => ok(L.planFormeSave(d, pl, o, '', LE), o.cle).id;
F({ cle: chai, x: 0.42, y: 0.36, w: 0.18, h: 0.26 }); F({ cle: cuv, x: 0.1, y: 0.62, w: 0.5, h: 0.18 });
F({ cle: press, x: 0.12, y: 0.31, w: 0.14, h: 0.2, mode: 'contour' }); F({ cle: lav, ...L.planElementCadre(p, [0.75, 0.15], 'repere'), mode: 'repere' });
F({ cle: tuy, ...L.planElementCadre(p, [0.35, 0.5], 'repere'), mode: 'repere' }); F({ cle: tuy, ...L.planElementCadre(p, [0.5, 0.7], 'repere'), mode: 'repere' });
const fb = F({ cle: bac, ...L.planElementCadre(p, [0.25, 0.7], 'repere'), mode: 'repere', couleur: '#2F6FB3' }); ok(L.planElementLier(d, pl, fb), 'lien');
if (JSON.stringify(L.normalizeDb(L.clone(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
d.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.166.0-alpha.1-couches.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log('écrit', out, p.formes.length, 'dessins');
