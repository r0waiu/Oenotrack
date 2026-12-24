// Base de test 0.171.0-alpha.1 (données fictives) : la base de test de la 0.170.0-alpha.1 avec un modèle de rapport « un lot par page », sans graphiques et sans la colonne « Opérateurs » de l'essentiel, et un audit fictif dont le rapport est préparé d'office. Dates fixes.
// → test/fixtures/base-0.171.0-alpha.1-rapport.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, rtModeleSave, auditSave, auditRapportOffice, getR };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.170.0-alpha.1-lies.json'), 'utf8'))); L.syncConfig(d);
ok(L.rtModeleSave(d, { nom: 'Lots un par un (fictif 171)', desc: '', blocs: ['identite', 'essentiel', 'composition'], amont: true, aval: false, parLot: true, sansGraphes: true, colonnesOff: { 'essentiel|': ['Opérateurs'] } }, null, ''), 'modèle'); d.rapportsTrace.forEach((m) => { m.le = LE; if (m.maj) m.maj = LE; });
const a = ok(L.auditSave(d, null, { modeleId: 'bio', date: '2026-12-22', auditeur: 'Auditeur fictif 171', organisme: 'Organisme fictif', debut: '2026-08-01', fin: '2026-12-20' }), 'audit'); const id = a.id || (a.audit && a.audit.id) || d.audits[d.audits.length - 1].id; ok(L.auditRapportOffice(d, id, '', L.getR(C(d))), 'rapport');
d.audits.forEach((x) => { if (x.id === id) { ['le', 'maj', 'creeLe'].forEach((k) => { if (x[k]) x[k] = LE; }); (x.rapports || []).forEach((r) => { r.le = LE; }); } });
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.171.0-alpha.1-rapport.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
