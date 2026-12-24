// Base de test 0.178.0-alpha.1 (données fictives) : la base de test de la 0.177.0-alpha.1 avec deux échantillons fictifs envoyés sous un n° de commande, un ouillage marqué « vu ». Dates fixes.
// → test/fixtures/base-0.178.0-alpha.1-journee.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, echantillonsCreer, echantillonsEnvoyer, journeeVoir, maJournee, getR };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.177.0-alpha.1-propriete.json'), 'utf8'))); L.syncConfig(d);
const NOW = '2026-12-20T09:00:00.000Z'; const R = L.getR(C(d)); const cu = [...new Set(Object.values(R.portions).filter((x) => x.vol > 50).map((x) => x.contenantId))].slice(0, 2);
ok(L.echantillonsCreer(d, cu.map((x) => ({ contenantId: x })), { date: '2026-12-18', labo: 'Laboratoire fictif' }, '', NOW), 'échantillons'); ok(L.echantillonsEnvoyer(d, d.echantillons.slice(-2).map((x) => x.id), { commande: 'CMD-FIC-178', labo: 'Laboratoire fictif' }, '', NOW), 'envoi');
const J = L.maJournee(d, L.getR(C(d)), { aujourdhui: '2026-12-20' }); const li = J.sections.flatMap((s) => s.lignes).find((x) => /^(ou|fr):/.test(x.cle)) || J.sections.flatMap((s) => s.lignes)[0]; ok(L.journeeVoir(d, [li.cle], { par: '', jour: '2026-12-20', maintenant: NOW }), 'vu');
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.178.0-alpha.1-journee.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
