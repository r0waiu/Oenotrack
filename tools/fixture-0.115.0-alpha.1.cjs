// Base de test 0.115.0-alpha.1 (données fictives) : la base 0.114.0-alpha.1 « équipements » ouverte par cette version, puis :
// - formulaire du relevé de cuve close personnalisé : densité masquée, champ « Manomètre contrôlé par » (texte, obligatoire) ;
// - formulaire de la mise en flacons personnalisé : « Équipements utilisés » affiché (au lieu de replié), champ « Contrôle du bouchon »
//   (case) ; équipements proposés de la mise : dégorgement et habillage seulement ;
// - un relevé de cuve close enregistré le 05/11/2026 sur le plus gros lot de vin (pression 4 bar, manomètre contrôlé par « Camille ») ;
// - une stabilisation par le froid enregistrée le 05/11/2026 avec la « Pompe à pistons ».
// Sert au bloc 174. → test/fixtures/base-0.115.0-alpha.1-formulaires.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, getR, opSave, formulaireSave, opEquipSet, cuveCloseSave };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.114.0-alpha.1-equipements.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
ok(L.formulaireSave(d, 'suivi_cuve_close', { champs: { densite: { vis: 'masque' } }, perso: [{ id: 'cmano', label: 'Manomètre contrôlé par', type: 'texte', obligatoire: true }] }), 'formulaire du relevé');
ok(L.formulaireSave(d, 'mise_bouteille', { champs: { equipementIds: { vis: 'visible' } }, perso: [{ id: 'cbouchon', label: 'Contrôle du bouchon', type: 'ouinon' }] }), 'formulaire de la mise');
ok(L.opEquipSet(d, 'mise_bouteille', { types: ['degorgement'], ids: [] }), 'équipements de la mise');
const date = '2026-11-05'; const R = L.getR(d, date);
const P = Object.values(R.portions).filter((x) => x.vol > 500 && R.lots[x.lotId] && !R.tir[x.lotId]).sort((a, b) => b.vol - a.vol);
if (P.length < 2) throw new Error('portions');
const r1 = ok(L.cuveCloseSave(d, { date, portionId: P[0].id, pression: '4', champs: { cmano: 'Camille' } }, 'suivi'), 'relevé de cuve close');
const r2 = ok(L.opSave(d, { type: 'froid', sousType: 'froid', date, portionId: P[1].id, tempC: -4, jours: 8, lignes: [], equipementIds: ['pompe'] }), 'froid');
const fin = L.normalizeDb(d); L.syncConfig(fin); fin.meta.version = L.APP_VERSION; fin.meta.modifLe = '2026-12-14T23:55:00Z';
const o1 = fin.ops.find((o) => o.id === r1.op.id); if (!(o1.champs || []).some((c) => c.valeur === 'Camille')) throw new Error('champ du relevé perdu');
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.115.0-alpha.1-formulaires.json');
fs.writeFileSync(out, JSON.stringify(fin));
console.log(L.APP_VERSION, '→', out, '| relevé', r1.op.id, 'sur', P[0].id, '| froid', r2.op.id, 'sur', P[1].id);
