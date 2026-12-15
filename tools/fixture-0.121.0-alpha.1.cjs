// Base de test 0.121.0-alpha.1 (données fictives) : la base 0.120.0-alpha.1 « choix » ouverte par cette version, puis :
// - deux analyses fictives des lots de l'« Essai fictif 0.120 A » (estimation : moyenne pondérée) ;
// - deux analyses de cet essai : une saisie à la main, une reprise d'un bulletin par l'échantillon codé qui vise l'essai ;
// - un échantillon codé « prélevé » qui vise l'« Essai fictif 0.120 B » ;
// - séance « Dosage fictif 0.121 » (deux doses du même lot) avec l'analyse de la dose à 9 g/L (sucres en écart, SO₂ sous le plafond) ;
// - écart toléré du TAV réglé à 0,3 % vol pour l'équipe.
// Sert au bloc 180. → test/fixtures/base-0.121.0-alpha.1-analyses.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, getR, analyseSave, echantillonSave, bulletinEnregistrer, degSave, degDe, essaiSeuilsSet, fictifs };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.120.0-alpha.1-choix.json'), 'utf8'));
let d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
const a = d.utilisateurs.find((u) => u.identifiant === 'admin'); const J = '2026-12-15';
const fA = L.fictifs(d).find((f) => f.nom === 'Essai fictif 0.120 A'); const fB = L.fictifs(d).find((f) => f.nom === 'Essai fictif 0.120 B');
const [l1, l2] = fA.parts.map((p) => p.lotId);
ok(L.analyseSave(d, { date: '2026-12-10', lotId: l1, valeurs: { tav: '11', at: '6', ph: '3,0', so2t: '30' } }), 'analyse lot 1');
ok(L.analyseSave(d, { date: '2026-12-10', lotId: l2, valeurs: { tav: '12', at: '5', ph: '3,2', so2t: '40' } }), 'analyse lot 2');
ok(L.analyseSave(d, { date: J, fictifId: fA.id, valeurs: { tav: '11,6', at: '6', ph: '3,1', so2t: '36', so2l: '12', sucres: '1,5' }, notes: 'Analyse fictive à la cave' }), 'analyse essai A');
const ec = ok(L.echantillonSave(d, { date: J, fictifId: fA.id, labo: 'Laboratoire fictif' }, null, a.id), 'échantillon A');
ok(L.bulletinEnregistrer(d, { numero: 'B-FICTIF-121', analyses: [{ ref: ec.code, numero: 'LAB-121-1', echantillonId: ec.id, fictifId: fA.id, date: J, lotId: '', contenantId: '', valeurs: { tav: 11.7, so2t: 38 } }] }), 'bulletin A');
ok(L.echantillonSave(d, { date: J, fictifId: fB.id, labo: 'Laboratoire fictif' }, null, a.id), 'échantillon B');
const s = ok(L.degSave(d, { date: J, etape: 'dosage', genre: 'fiche', fiche: 'complete', titre: 'Dosage fictif 0.121', echantillons: [{ kind: 'lot', lotId: l1, libelle: 'Dose 6 g/L', couleur: 'blanc', dosage: { gL: '6' } }, { kind: 'lot', lotId: l1, libelle: 'Dose 9 g/L', couleur: 'blanc', dosage: { gL: '9' } }], degustateurs: [{ nom: 'Denis Fictif' }], animateurId: a.id }, null, a.id), 'séance dosage');
const x = L.degDe(d, s.id); const e9 = x.echantillons.find((e) => e.dosage && e.dosage.gL === 9);
ok(L.analyseSave(d, { date: J, degId: x.id, degEchId: e9.id, valeurs: { sucres: '10,5', so2t: '60' } }), 'analyse dose 9');
ok(L.essaiSeuilsSet(d, { tav: '0,3' }, a.id), 'seuil TAV');
const fin = L.normalizeDb(d); L.syncConfig(fin); fin.meta.version = L.APP_VERSION; fin.meta.modifLe = '2026-12-15T23:59:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.121.0-alpha.1-analyses.json');
fs.writeFileSync(out, JSON.stringify(fin));
console.log(L.APP_VERSION, '→', out, '| essai A', fA.id, '| échantillon', ec.code, '| séance', s.id, e9.id);
