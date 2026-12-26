// Base de test 0.203.0-alpha.1 (données fictives) : la base de test de la 0.202.0-alpha.1 avec deux pesées de deux quais (lettres A et B), une DRM déposée puis rouverte avec son motif, un titre déposé, un produit dont une information lue par l’IA reste à vérifier et une suppression retenue (fictifs). Dates fixes.
// → test/fixtures/base-0.203.0-alpha.1-sur.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, clMarquer, quaiAppareilPoser, peseeSave, drmDeposer, drmRouvrir, syncMarqueEmpreinte };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.202.0-alpha.1-couleurs.json'), 'utf8'))); L.syncConfig(d);
const LE2 = '2026-12-26T12:00:00.000Z'; const J = '2026-09-22';
const peser = (ap, heure, kg) => { L.quaiAppareilPoser({ ap, lettre: '' }); ok(L.peseeSave(d, { date: J, heure, kg, cepageId: d.lists.cepages[0].id, qualifId: 'conv', operateurs: [] }, null, { par: '', maintenant: `${J}T${heure}:00.000Z` }), 'pesée'); };
peser('quai-un', '08:00', 1800); peser('quai-deux', '08:10', 1650); peser('quai-un', '08:20', 1720); L.quaiAppareilPoser(null);
const Jp = d.journalPressoir || []; Jp.forEach((x) => { if (x && x.le && x.le > '2026-12-24') x.le = LE2; });
d.settings.drm = { ...(d.settings.drm || {}), accise: 'FR012345E6789' };
ok(L.drmDeposer(d, 'M:2026-10', 'u'), 'dépôt'); { const dep = d.drmDeclarations.find((x) => x.periode === 'M:2026-10'); if (dep.deposeeLe) dep.deposeeLe = LE; }
ok(L.drmRouvrir(d, 'M:2026-10', 'Flacons oubliés (fictif)', 'u', LE2), 'réouverture');
const ph = d.produits.find((x) => x.nom); L.clMarquer(ph, ['doseMax'], 'fiche-technique-fictive.pdf'); if (ph.iaAVerifier) ph.iaAVerifier.le = LE2;
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.203.0-alpha.1-sur.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
