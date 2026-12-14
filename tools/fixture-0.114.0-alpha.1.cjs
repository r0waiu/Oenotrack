// Base de test 0.114.0-alpha.1 (données fictives) : la base 0.113.0-alpha.1 « opérations » ouverte par cette version, puis :
// - équipements proposés : la filtration propose les filtres et la « Pompe à pistons » (réglage de l'exploitation) ;
// - une opération de l'exploitation « Soutirage sur lies fines » (comportement soutirage, pompes et matériel de cuverie) enregistrée
//   le 04/11/2026 du plus gros lot de vin vers un contenant vide, avec la pompe ;
// - une opération de l'exploitation « Reprise de vin de réserve » (comportement réception de vin) : 300 L en stock de départ ;
// - une opération de l'exploitation « Prélèvement pour l'œnothèque » (sortie de flacons, nature prélèvement), sans saisie.
// Sert au bloc 173. → test/fixtures/base-0.114.0-alpha.1-equipements.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, getR, opSave, opCatSave, opEquipSet };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.113.0-alpha.1-operations.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
ok(L.opEquipSet(d, 'filtration', { types: ['filtration'], ids: ['pompe'] }), 'équipements de la filtration');
const s1 = ok(L.opCatSave(d, { base: 'soutirage', label: 'Soutirage sur lies fines', equipements: { types: ['transfert', 'cuverie'], ids: [] } }), 'soutirage perso').id;
const s2 = ok(L.opCatSave(d, { base: 'reprise', label: 'Reprise de vin de réserve' }), 'réception perso').id;
ok(L.opCatSave(d, { base: 'casse', label: 'Prélèvement pour l’œnothèque', sortie: 'prelevement' }), 'sortie perso');
const date = '2026-11-04'; const R = L.getR(d, date);
const p = Object.values(R.portions).filter((x) => x.vol > 500 && R.lots[x.lotId] && !R.tir[x.lotId]).sort((a, b) => b.vol - a.vol)[0];
const occ = new Set(Object.values(R.portions).filter((x) => x.vol > 0).map((x) => x.contenantId));
const libres = d.contenants.filter((c) => c.statut !== 'archive' && !occ.has(c.id) && (c.volMax || 0) >= 2000);
const dest = libres[0]; const dest2 = libres[1]; if (!p || !dest || !dest2) throw new Error('portion ou contenant libre');
const r1 = ok(L.opSave(d, { type: 'soutirage', sousType: s1, date, portionId: p.id, volL: 300, destId: dest.id, pertes: [], lignes: [], equipementIds: ['pompe'] }), 'soutirage sur lies fines');
const r2 = ok(L.opSave(d, { type: 'reprise', sousType: s2, origine: 'depart', date, contenantId: dest2.id, volL: 300, lotSpec: { code: 'RVR26-01', designation: 'Réserve reprise', millesime: 'NV', type: 'vin_reserve', qualifId: 'conv', cepages: { chard: 100 } } }), 'reprise de réserve');
const fin = L.normalizeDb(d); L.syncConfig(fin); fin.meta.version = L.APP_VERSION; fin.meta.modifLe = '2026-12-14T23:45:00Z';
const o2 = fin.ops.find((o) => o.id === r2.op.id); if (o2.sousType !== s2 || o2.origine !== 'depart') throw new Error('sous-type de la réception perdu');
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.114.0-alpha.1-equipements.json');
fs.writeFileSync(out, JSON.stringify(fin));
console.log(L.APP_VERSION, '→', out, '| portion', p.id, '→', dest.id, '| soutirage', r1.op.id, '| réception', r2.op.id, 'dans', dest2.id);
