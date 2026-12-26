// Base de test 0.202.0-alpha.1 (données fictives) : la base de test de la 0.201.0-alpha.1 avec un modèle de liste de produits à deux critères de couleur (fond selon la nature, bandeau selon le danger), le même choix pour le plan de nettoyage imprimé, le plan de maintenance avec son bandeau, une page cachée et un module remis en automatique par les interrupteurs (fictifs). Dates fixes.
// → test/fixtures/base-0.202.0-alpha.1-couleurs.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, lpModeleDe, lpModeleSave, planImpressionSet, planMaintCouleurSet, structureBasculer, syncConfig };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.201.0-alpha.1-sites.json'), 'utf8'))); L.syncConfig(d);
L.syncConfig(d);
const m = d.listesProduits.find((x) => x.domaine === 'hygiene');
if (!L.lpModeleSave(d, 'hygiene', { nom: m.nom, reglage: { ...L.lpModeleDe(d, 'hygiene', m.id).reglage, couleur: { param: 'nature', bandeau: { param: 'mention' } } } }, m.id, 'u', LE).ok) throw new Error('modèle');
if (!L.planImpressionSet(d, { couleur: { param: 'nature', bandeau: { param: 'mention' } } }, 'u').ok) throw new Error('plan de nettoyage');
if (d.planNettoyageImpression) d.planNettoyageImpression.le = LE;
if (!L.planMaintCouleurSet(d, { param: 'type', bandeau: { param: 'nature' } }, 'u', LE).ok) throw new Error('plan de maintenance');
if (!L.structureBasculer(d, 'sub:cuverie:fermentations', false, 'u', LE).ok) throw new Error('interrupteur');
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.202.0-alpha.1-couleurs.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
