// Base de test 0.145.0-alpha.1 (données fictives) : la base de test de la 0.144.0-alpha.1 (contenants à compartiments), avec deux opérations à réaliser
// fictives (décembre 2026, mars 2027) et des réglages de tableaux gardés dans la base — journal des opérations (ordre, colonne masquée, tri) et liste des contenants (tri par nom décroissant)
// pour la personne de l'appareil (sans identifiants : « _ »). Horloge fixe. → test/fixtures/base-0.145.0-alpha.1-tableaux.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, tabReglageDbSet, previsionSave, APP_VERSION };')({});
const C = (o) => JSON.parse(JSON.stringify(o));
const ok = (r) => { if (!r.ok) throw new Error(r.msg); return r; };
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.144.0-alpha.1-compartiments.json'), 'utf8'))); L.syncConfig(d);
ok(L.tabReglageDbSet(d, '', 'journal-ops', { ordre: ['Date', 'Opération', 'Volume', 'Lots', 'Contenants', 'Détail', 'Opérateur(s)', 'Contrôle'], masquees: ['Détail'], tri: { col: 'Volume', sens: 'desc' } }, '2026-12-19T10:00:00.000Z'));
ok(L.previsionSave(d, { type: 'intrant', date: '2026-12-21', resume: 'Sulfitage fictif prévu (0.145)' }));
ok(L.previsionSave(d, { type: 'suivi', date: '2027-03-10', resume: 'Relevé fictif prévu dans la campagne suivante (0.145)' }));
d.previsions.forEach((x) => { x.creeLe = '2026-12-19'; });
ok(L.tabReglageDbSet(d, '', 'contenants', { tri: { col: 'Nom', sens: 'desc' } }, '2026-12-19T10:05:00.000Z'));
if (JSON.stringify(L.normalizeDb(C(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
d.meta.version = L.APP_VERSION;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.145.0-alpha.1-tableaux.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(`${out} — ${d.tableauxReglages.length} réglages de tableaux · ${d.ops.length} opérations · ${(fs.statSync(out).size / 1024).toFixed(0)} Ko`);
