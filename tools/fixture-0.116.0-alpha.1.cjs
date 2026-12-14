// Base de test 0.116.0-alpha.1 (données fictives) : la base 0.115.0-alpha.1 « formulaires » ouverte par cette version, puis :
// - formulaire du froid : champ ajouté « Méthode de refroidissement » (liste : groupe froid, échangeur, stabulation) ; champ ajouté
//   « Durée de stabulation (h) » (nombre, obligatoire) affiché seulement si la méthode est « stabulation » ; « Température (°C) » affichée
//   seulement pour un vin blanc ou rosé ;
// - une stabilisation par le froid enregistrée le 06/11/2026 par échangeur (durée de stabulation non demandée).
// Sert au bloc 175. → test/fixtures/base-0.116.0-alpha.1-conditions.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, getR, opSave, formulaireSave, formulaireDe, champsErreurDetail, champsValeurs, formuleVarsStd };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.115.0-alpha.1-formulaires.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
const cfg0 = L.formulaireDe(d, 'froid');
ok(L.formulaireSave(d, 'froid', { champs: { ...cfg0.champs, tempC: { si: { mode: 'toutes', conditions: [{ type: 'couleur', valeurs: ['blanc', 'rose'] }] } } },
  perso: [...cfg0.perso, { id: 'cmethode', label: 'Méthode de refroidissement', type: 'liste', options: ['groupe froid', 'échangeur', 'stabulation'] },
    { id: 'cstab', label: 'Durée de stabulation (h)', type: 'nombre', obligatoire: true, si: { mode: 'toutes', conditions: [{ type: 'champ', cle: 'perso:cmethode', test: 'egal', valeur: 'stabulation' }] } }] }), 'formulaire du froid');
const date = '2026-11-06'; const R = L.getR(d, date);
const p = Object.values(R.portions).filter((x) => x.vol > 500 && R.lots[x.lotId] && !R.tir[x.lotId]).sort((a, b) => b.vol - a.vol)[2];
const f = { date, portionId: p.id, champs: { cmethode: 'échangeur' } };
const e = L.champsErreurDetail(d, 'froid', 'froid', f, {}); if (e) throw new Error(`durée exigée à tort : ${e.msg}`);
const champs = L.champsValeurs(L.formulaireDe(d, 'froid').perso, f.champs, L.formuleVarsStd('froid', f), []);
const r = ok(L.opSave(d, { type: 'froid', sousType: 'froid', date, portionId: p.id, tempC: null, jours: 3, lignes: [], champs }), 'froid par échangeur');
const fin = L.normalizeDb(d); L.syncConfig(fin); fin.meta.version = L.APP_VERSION; fin.meta.modifLe = '2026-12-14T23:58:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.116.0-alpha.1-conditions.json');
fs.writeFileSync(out, JSON.stringify(fin));
console.log(L.APP_VERSION, '→', out, '| froid', r.op.id, 'sur', p.id, '(lot', p.lotId, ')');
