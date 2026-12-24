// Base de test 0.186.0-alpha.1 (données fictives) : la base de test de la 0.185.0-alpha.1 avec un MVV de raisins préparé depuis une pesée, un DAE qui cite un document, le n° de site de la douane et une déclaration de récolte avec une ligne P1 (valeurs fictives). Dates fixes.
// → test/fixtures/base-0.186.0-alpha.1-titres.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, getR, siteSave, tmDepuisOps, tmSave, drDeclCreer, drDeclAjouterProduit, drDeclValeur, drCle };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.185.0-alpha.1-contrats.json'), 'utf8'))); L.syncConfig(d);
d.settings.experimental = { ...(d.settings.experimental || {}), titresMouvement: true, declarationRecolte: true, drm: true };
const s0 = d.sites[0]; ok(L.siteSave(d, { ...C(s0), codeDouane: 'FR00000000099' }, s0.id), 'site');
const T = ok(L.tmDepuisOps(d, L.getR(d), ['op206'], 'mvv'), 'raisins'); const t1 = ok(L.tmSave(d, T.titre, '', '', LE), 'mvv');
ok(L.tmSave(d, { type: 'dae', action: 'creation', date: '2026-12-22', heure: '09:00', documents: [{ description: 'Bon de livraison fictif', reference: 'BL-001' }], articles: [] }, '', '', LE), 'dae');
const r = ok(L.drDeclCreer(d, 2026, '', LE), 'récolte'); const app = ((d.lists.appellations || [])[0] || { id: '' }).id; ok(L.drDeclAjouterProduit(d, r.id, { appellationId: app, couleur: 'blanc' }, ''), 'produit'); ok(L.drDeclValeur(d, r.id, L.drCle(app, 'blanc'), 'P1', 50, ''), 'P1');
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.186.0-alpha.1-titres.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
