// Base de test 0.69.0-alpha.1 (données fictives) : la base 0.68.0-alpha.3 rouverte par cette version, puis
// une entrée d'hygiène à plusieurs cibles et plusieurs actions, une pesée refusée (Botrytis, oïdium), un pied de cuve levurien et
// sa réhydratation, un modèle d'impression du plan de nettoyage, une ligne de plan type et une parcelle à deux références cadastrales
// → test/fixtures/base-0.69.0-alpha.1-multi.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, hygieneSave, peseeSave, opSave, planImpressionSet, planTypeCharger, parcelleSave };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.68.0-alpha.3-consignes.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, n) => { if (!r || !r.ok) throw new Error(`fixture : ${n} : ${r && r.msg}`); return r; };
const ct = (d.contenants || []).slice(0, 2).map((c) => c.id); const eq = ((d.lists || {}).equipements || [])[0].id;
ok(L.hygieneSave(d, { date: '2026-10-05', cibleType: 'contenant', cibleId: ct[0], cibles: [{ type: 'contenant', id: ct[1] }, { type: 'equipement', id: eq }], actionId: 'nettoyage', actions: ['rincage', 'desinfection'], operateur: 'Opérateur fictif', produits: [], methode: 'Soude, rinçage, désinfection (fictif).' }), 'hygiène');
const ctx = { maintenant: '2026-09-25T08:00:00', par: '' };
ok(L.peseeSave(d, { date: '2026-09-25', heure: '09:10', cepageId: 'chard', brutKg: 1200, tareKg: 200, botrytis: 12, oidium: 3, refusee: true, refusMotif: 'sanitaire' }, null, ctx), 'pesée refusée');
const pd = ok(L.opSave(d, { type: 'preparation', date: '2026-10-01', ptype: 'pied_fa', qualifId: 'conv', code: 'PDL-26-01', volL: 20, eauL: 2, pied: { organisme: 'fa', protocole: 'fa_pied' }, lignes: [] }), 'pied de cuve').op;
ok(L.opSave(d, { type: 'alimentation', date: '2026-10-02', prepId: pd.prepId, etape: 'rehydratation', piedDe: pd.prepId, eauL: 1, lignes: [], mesures: { tempReleve: 37 } }), 'étape');
ok(L.planImpressionSet(d, { forme: 'fiches', groupe: 'type', rubriques: ['libelle', 'action', 'frequence', 'produits', 'temperature', 'epi'], entete: { code: 'QU-FICTIF-01', version: '2', application: '2026-09-01' }, historique: [{ version: '1', date: '2025-09-01', objet: 'Création (fictif)' }, { version: '2', date: '2026-09-01', objet: 'Ajout des EPI (fictif)' }] }, 'u1'), 'impression');
ok(L.planTypeCharger(d, ['pt_rouge_egrappoir'], false, 'u1'), 'plan type');
const p = (d.parcelles || [])[0]; if (p) ok(L.parcelleSave(d, { ...p, cadastre: 'ZA 12 ; ZA 13, ZB 4' }, p.id), 'parcelle');
d.settings.charte = 'terroir'; d.meta.modifLe = '2027-03-01T09:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.69.0-alpha.1-multi.json'), JSON.stringify(d));
console.log('base-0.69.0-alpha.1-multi.json :', L.APP_VERSION, '· pied', pd.prepId, '· hygiène multi-cibles · pesée refusée');
