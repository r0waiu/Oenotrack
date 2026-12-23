// Base de test 0.164.0-alpha.1 (données fictives) : la base de test de la 0.163.0-alpha.1 avec un élément à nettoyer suivi dans deux endroits
// (une ligne du plan, un endroit nettoyé), un élément relié à trois endroits suivi pour l'ensemble, une pièce, un plan de bâtiment dessiné
// (murs, porte, fenêtre, escalier, texte, pièce de forme libre, échelle) et le fond du plan de cuverie d'un site. Dates fixes.
// → test/fixtures/base-0.164.0-alpha.1-plans.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, elemSave, sousElements, planEntreeSave, hygieneSave, planLieuxSave, planElementSave, planEchelleSet, planFormeSave, planCuverieSave, APP_VERSION };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const J = '2026-12-23'; const LE = '2026-12-23T18:00:00.000Z';
const ok = (r) => { if (!r.ok) throw new Error(`${r.msg} (${r.champ || ''})`); return r; };
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.163.0-alpha.1-nsf.json'), 'utf8'))); L.syncConfig(d);
const avant = C(d);
const pi = ok(L.elemSave(d, { label: 'Quai fictif 164', genre: 'piece', lieux: ['site:site2'], zones: ['exterieurs'] })).id;
const e1 = ok(L.elemSave(d, { label: 'Caniveaux fictifs 164', genre: 'element', lieux: ['site:site1', `local:${pi}`], zones: ['cuverie'], suivi: 'separe' })).id;
ok(L.elemSave(d, { label: 'Tuyaux fictifs 164', genre: 'element', lieux: ['site:site1', 'site:site2', `local:${pi}`], zones: ['cuverie', 'cave'] }));
const pl = ok(L.planEntreeSave(d, { libelle: 'Caniveaux (fictif 164)', zone: 'cuverie', cible: { type: 'locaux', ids: [e1] }, actionId: 'nettoyage', frequences: [{ type: 'periodique', jours: 7 }], derniere: '2026-12-01', enregistrer: true }));
ok(L.hygieneSave(d, { date: J, cibleType: 'local', cibleId: L.sousElements(d, e1)[0].id, actionId: 'nettoyage' }));
const p = ok(L.planLieuxSave(d, { nom: 'Bâtiment fictif 164', siteId: 'site1', ratio: 1.5 }, null, '', LE)).id; const E = (k, s) => ok(L.planElementSave(d, p, k, s, '', LE)).id;
const m1 = E('murs', { x1: 0.1, y1: 0.1, x2: 0.9, y2: 0.1 }); E('murs', { x1: 0.9, y1: 0.1, x2: 0.9, y2: 0.8 }); E('murs', { x1: 0.9, y1: 0.8, x2: 0.1, y2: 0.8 }); E('murs', { x1: 0.1, y1: 0.8, x2: 0.1, y2: 0.1 }); const m5 = E('murs', { x1: 0.5, y1: 0.1, x2: 0.5, y2: 0.8, t: 'cloison' });
ok(L.planEchelleSet(d, p, [0.1, 0.1], [0.9, 0.1], 20, '', LE)); E('ouvertures', { t: 'porte', mur: m5, pos: 0.4 }); E('ouvertures', { t: 'fenetre', mur: m1, pos: 0.8 }); E('reperes', { t: 'escalier', x: 0.8, y: 0.7, a: 90 }); E('reperes', { t: 'texte', x: 0.3, y: 0.2, texte: 'Accueil fictif' });
ok(L.planFormeSave(d, p, { cle: `local:${pi}`, pts: [[0.1, 0.1], [0.5, 0.1], [0.5, 0.5], [0.3, 0.5], [0.3, 0.8], [0.1, 0.8]] }, '', LE));
const q = ok(L.planCuverieSave(d, 'site2', { ratio: 1.4, x: 20, y: 20, w: 900 }, '', LE)).id; [[0.02, 0.02, 0.98, 0.02], [0.98, 0.02, 0.98, 0.98], [0.98, 0.98, 0.02, 0.98], [0.02, 0.98, 0.02, 0.02]].forEach(([x1, y1, x2, y2]) => ok(L.planElementSave(d, q, 'murs', { x1, y1, x2, y2 }, '', LE)));
// dates de l'enregistrement ramenées à une heure fixe
const fige = (x, y) => { if (!x || typeof x !== 'object') return; Object.keys(x).forEach((k) => { const v = x[k]; if (typeof v === 'string' && /^20\d\d-\d\d-\d\d(T.*)?$/.test(v) && (!y || y[k] !== v) && ['le', 'maj', 'cree', 'creeLe', 'modifLe', 'depuis'].includes(k)) x[k] = v.length > 10 ? LE : J; else if (v && typeof v === 'object') fige(v, y && y[k]); }); };
['hygiene', 'planNettoyage', 'plansLieux', 'plansCuverie', 'audit'].forEach((k) => fige(d[k], avant[k])); const en = d.planNettoyage.find((x) => x.id === pl.id); if (en.id.length > 12) { const n = 'pn-fictif164'; d.planNettoyage.forEach((x) => { if (x.id === pl.id) x.id = n; }); }
if (JSON.stringify(L.normalizeDb(C(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
d.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.164.0-alpha.1-plans.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log('écrit', out, d.plansLieux.length, d.plansCuverie.length, d.lists.locaux.length);
