// Base de test 0.113.0-alpha.1 (données fictives) : la base 0.112.0-alpha.1 « SO₂ » ouverte par cette version (catalogue complété des
// 27 opérations du lot 5, pertes « Eau retirée » et « Alcool retiré », trace settings.ops113), puis, sur le plus gros lot de vin en cuve :
// - une désalcoolisation partielle (40 L d'« Alcool retiré », TAV 12 → 8,5 % vol., champs d'origine) ;
// - un élevage sur lies (lies fines, début le 02/11/2026) ;
// - une destruction de vin (20 L) et une consommation interne (5 L).
// Sert au bloc 172. → test/fixtures/base-0.113.0-alpha.1-operations.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, replay, getR, opSave, champsValeurs, formulaireOrigine };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.112.0-alpha.1-so2.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const CH = (id, fv) => L.champsValeurs(L.formulaireOrigine(id).perso, fv); // valeurs des champs d'origine, comme le formulaire
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
if (!d.settings.ops113 || !d.lists.typesPerte.some((t) => t.id === 'alcool') || !d.lists.operations.some((o) => o.id === 'desalcoolisation')) throw new Error('migration 0.113 absente');
const date = '2026-11-02'; const R = L.getR(d, date);
const p = Object.values(R.portions).filter((x) => x.vol > 500 && R.lots[x.lotId] && !R.tir[x.lotId]).sort((a, b) => b.vol - a.vol)[0]; if (!p) throw new Error('portion');
const r1 = ok(L.opSave(d, { type: 'filtration', sousType: 'desalcoolisation', date, portionId: p.id, methodeId: (d.lists.methodesFiltration[0] || {}).id, pertes: [{ typeId: 'alcool', volL: 40 }], lignes: [], champs: CH('desalcoolisation', { oprocede: 'Osmose inverse', otypedesalc: 'Partielle', otavav: '12', otavap: '8,5' }), notes: 'Désalcoolisation fictive' }), 'désalcoolisation');
ok(L.opSave(d, { type: 'suivi', sousType: 'elevage_lies', date, portionId: p.id, lignes: [], prepUses: [], motif: 'Élevage sur lies', champs: CH('elevage_lies', { otypelies: 'Lies fines', odebut: date }) }), 'élevage sur lies');
ok(L.opSave(d, { type: 'sortie', sousType: 'destruction', date: '2026-11-03', portionId: p.id, volL: 20, motif: 'Destruction de vin', champs: CH('destruction', { ocausedest: 'Vin altéré' }) }), 'destruction');
ok(L.opSave(d, { type: 'sortie', sousType: 'consommation_interne', date: '2026-11-03', portionId: p.id, volL: 5, motif: 'Consommation interne' }), 'consommation interne');
const fin = L.normalizeDb(d); L.syncConfig(fin); fin.meta.version = L.APP_VERSION; fin.meta.modifLe = '2026-12-14T23:30:00Z';
const avant = (L.getR(L.normalizeDb(JSON.parse(JSON.stringify(base))), '2026-11-03').portions[p.id] || {}).vol; const apres = L.getR(fin, '2026-11-03').portions[p.id]; const v = apres ? apres.vol : NaN;
if (Math.abs(avant - 65 - v) > 0.01) throw new Error(`volume inattendu ${avant} → ${v}`);
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.113.0-alpha.1-operations.json');
fs.writeFileSync(out, JSON.stringify(fin));
console.log(L.APP_VERSION, '→', out, '| portion', p.id, '| lot', p.lotId, '|', avant, '→', v, '| désalcoolisation', r1.op.id);
