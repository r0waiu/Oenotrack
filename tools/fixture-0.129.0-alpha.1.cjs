// Base de test 0.129.0-alpha.1 (données fictives) : le jeu d'exemple avec deux modèles de rapport de traçabilité de l'exploitation (dont un
// qui porte un bloc inconnu, comme l'écrirait une version plus récente) et un audit bio fictif pour lequel un rapport de traçabilité du lot
// d'assemblage est préparé. → test/fixtures/base-0.129.0-alpha.1-rapports.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, sampleDb, getR, rtModeleSave, rtModeleDe, rtConstruire, auditSave, auditRapportAjouter, RT_MODELES, APP_VERSION };')({});
const d = L.normalizeDb(L.sampleDb()); L.syncConfig(d);
const ok = (r, quoi) => { if (!r || !r.ok) throw new Error(`${quoi} : ${r && r.msg}`); return r; };
const m1 = ok(L.rtModeleSave(d, { nom: 'Contrôle interne — intrants et lots', desc: 'Modèle fictif : ajouts, cumul et filiation.', blocs: ['essentiel', 'cumul', 'lots'], amont: true, aval: false }, null, '', '2026-12-17T10:00:00Z'), 'modèle 1').id;
const m2 = ok(L.rtModeleSave(d, { nom: 'Dossier de lot client', desc: 'Modèle fictif : identité, composition, analyses, sorties.', blocs: ['identite', 'composition', 'analyses', 'sorties'], amont: false, aval: true }, null, '', '2026-12-17T10:05:00Z'), 'modèle 2').id;
// bloc inconnu d'ici, comme l'écrirait une version plus récente : gardé, jamais affiché
d.rapportsTrace.find((m) => m.id === m2).blocs.push('empreinteCarbone');
const R = L.getR(d); const as = Object.values(R.lots).find((l) => l.type === 'assemblage');
const au = ok(L.auditSave(d, null, { modeleId: 'bio', debut: '2025-08-01', fin: '2026-07-31', date: '2026-12-17', auditeur: 'Auditrice fictive', organisme: 'Organisme fictif' }), 'audit').id;
const rp = ok(L.auditRapportAjouter(d, au, { depart: { type: 'lots', ids: [as.id] }, modele: L.RT_MODELES.find((m) => m.id === 'bio') }, '', R, '2026-12-17T10:10:00Z'), 'rapport préparé').id;
d.meta.version = L.APP_VERSION; d.meta.modifLe = '2026-12-17T20:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.129.0-alpha.1-rapports.json');
fs.writeFileSync(out, JSON.stringify(d));
const r = L.rtConstruire(d, L.getR(d), { type: 'lots', ids: [as.id] }, L.rtModeleDe(d, m1));
console.log(L.APP_VERSION, '→', out, '| modèles', m1, m2, '| audit', au, 'rapport', rp, '|', r.titre, JSON.stringify(r.perimetre));
