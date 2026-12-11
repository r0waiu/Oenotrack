// Base de test 0.100.0-alpha.1 (données fictives) : la base 0.99.0-alpha.2 « sécurité » ouverte par cette version, avec des documents
// joints (métadonnées seulement, aucun fichier) qui exercent les documents « à la demande » : sur l'intrant fictif — une FDS en vigueur
// (jamais libérée), une FDS archivée (libérée en premier), une FT, un certificat ; sur un contenant — une notice.
// Rien de nouveau dans la base : les copies libérées, les épingles et les dernières ouvertures sont un état de l'appareil.
// → test/fixtures/base-0.100.0-alpha.1-documents.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, docMetaAdd, docsOccupation, docsLiberables };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.99.0-alpha.2-securite.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
const p = d.produits.find((x) => /sécurité 0\.99/.test(x.nom)); if (!p) throw new Error('intrant fictif attendu'); const c = d.contenants[0];
const cible = { type: 'produit', id: p.id };
ok(L.docMetaAdd(d, { id: 'docfx100fds2', nom: 'FDS sorbate fictif v2.pdf', mime: 'application/pdf', taille: 420000, cat: 'fds', cible, date: '2026-11-02', revision: '2026-10-15', version: '2.0' }), 'FDS en vigueur');
ok(L.docMetaAdd(d, { id: 'docfx100fds1', nom: 'FDS sorbate fictif v1.pdf', mime: 'application/pdf', taille: 380000, cat: 'fds', cible, date: '2025-03-10', revision: '2025-02-01', version: '1.0', archive: '2026-11-02' }), 'FDS archivée');
ok(L.docMetaAdd(d, { id: 'docfx100ft', nom: 'FT sorbate fictif.pdf', mime: 'application/pdf', taille: 250000, cat: 'ft', cible, date: '2026-11-02', revision: '2026-02-02' }), 'FT');
ok(L.docMetaAdd(d, { id: 'docfx100cert', nom: 'Certificat fictif.pdf', mime: 'application/pdf', taille: 90000, cat: 'certificat', cible, date: '2026-06-01' }), 'certificat');
ok(L.docMetaAdd(d, { id: 'docfx100notice', nom: 'Notice fictive de la cuve.pdf', mime: 'application/pdf', taille: 1200000, cat: 'notice', cible: { type: 'contenant', id: c.id }, date: '2026-01-15' }), 'notice');
d.meta = d.meta || {}; d.meta.modifLe = '2026-12-21T10:00:00Z';
const ids = ['docfx100fds2', 'docfx100fds1', 'docfx100ft', 'docfx100cert', 'docfx100notice']; const a = { locaux: ids, distants: Object.fromEntries(ids.map((k) => [k, `ref-${k}`])) };
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.100.0-alpha.1-documents.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out, '|', d.docs.length, 'documents | ordre de libération :', L.docsLiberables(d, a).map((x) => x.id.replace('docfx100', '')).join(' > '), '| libérables', L.docsOccupation(d, a).liberables.n);
