// Base de test 0.149.0-alpha.1 (données fictives) : la base de test de la 0.148.0-alpha.1, avec trois documents joints (fiches seules,
// sans fichier) : certificat bio d'IOC (fd357) déposé sous « scan_0042.pdf » et nommé d'office (type, organisme, années) ; FDS du
// métabisulfite (pr42) déposée sous « FDS_MBK_v3_final(2).pdf » et renommée « FDS Métabisulfite (2025) » ; notice de la pompe à pistons
// gardée sous le nom de son fichier. Horloge fixe. → test/fixtures/base-0.149.0-alpha.1-noms.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, docMetaAdd, docTitreSet, fdDocNommerFichiers, APP_VERSION };')({});
const C = (o) => JSON.parse(JSON.stringify(o));
const ok = (r) => { if (!r.ok) throw new Error(r.msg); return r; };
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.148.0-alpha.1-cave.json'), 'utf8'))); L.syncConfig(d);
const LE = '2026-12-19T10:00:00.000Z'; const date = '2026-12-19';
const garde = (taille) => ({ statut: 'ok', usage: 'document', famille: 'pdf', type: 'pdf', nomType: 'PDF', raisons: [], avertissements: [], taille });
ok(L.docMetaAdd(d, { id: 'doc149a', nom: 'scan_0042.pdf', mime: 'application/pdf', taille: 48211, cat: 'certificat', cible: { type: 'fournisseurDoc', id: 'fd357' }, date, garde: garde(48211) }));
ok(L.fdDocNommerFichiers(d, 'fd357', '', LE));
ok(L.docMetaAdd(d, { id: 'doc149b', nom: 'FDS_MBK_v3_final(2).pdf', mime: 'application/pdf', taille: 91530, cat: 'fds', cible: { type: 'produit', id: 'pr42' }, date, garde: garde(91530) }));
ok(L.docTitreSet(d, 'doc149b', 'FDS Métabisulfite (2025)', '', LE));
ok(L.docMetaAdd(d, { id: 'doc149c', nom: 'notice-pompe.pdf', mime: 'application/pdf', taille: 30210, cat: 'notice', cible: { type: 'equipement', id: 'pompe' }, date, garde: garde(30210) }));
if (JSON.stringify(L.normalizeDb(C(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
d.meta.version = L.APP_VERSION;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.149.0-alpha.1-noms.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log('écrit', out, d.docs.map((x) => `${x.nom} → ${x.titre || '—'}`).join(' ; '));
