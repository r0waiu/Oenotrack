// Base de test 0.123.0-alpha.1 (données fictives) : la base 0.122.0-alpha.1 « fiches » avec une fiche de dégustation dont le critère
// « Bulle » s'affiche seulement si « Effervescent » est coché (et un critère « Couleur rouge » seulement pour un vin rouge), la fiche
// proposée pour l'étape « Vins clairs », et une séance : une fiche sans « Bulle » (caché), une fiche avec. → test/fixtures/base-0.123.0-alpha.1-conditions.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, ftVide, ftSave, degSave, degEvalSave, degFichesEtapesSet };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.122.0-alpha.1-fiches.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
const uid = (d.utilisateurs || [])[0] ? d.utilisateurs[0].id : undefined;
const c = L.ftVide(); c.nom = 'Fiche conditionnelle fictive 123';
c.rubriques[0].criteres.push({ id: 'c2', type: 'ouinon', label: 'Effervescent' });
c.rubriques[0].criteres.push({ id: 'c3', type: 'echelle', label: 'Bulle', obligatoire: true, niveaux: [{ label: 'Fine' }, { label: 'Moyenne' }, { label: 'Grosse' }], cond: { mode: 'toutes', conditions: [{ type: 'champ', cle: 'c2', test: 'coche' }] } });
c.rubriques[0].criteres.push({ id: 'c4', type: 'texte', label: 'Nuance du rouge', cond: { mode: 'une', conditions: [{ type: 'couleur', valeurs: ['rouge'] }] } });
const rf = ok(L.ftSave(d, c, null, uid), 'fiche'); ok(L.degFichesEtapesSet(d, { vin_clair: rf.id }, uid), 'étape');
const rs = ok(L.degSave(d, { date: '2026-12-16', etape: 'vin_clair', genre: 'fiche', fiche: rf.id, niveauDefaut: 'expert', titre: 'Séance fictive 0.123', echantillons: [{ libelle: 'Cuve fictive C', couleur: 'blanc' }], degustateurs: [{ nom: 'Anne Fictive' }, { nom: 'Bruno Fictif' }] }, null, uid), 'séance');
const s = d.degustations.find((x) => x.id === rs.id);
ok(L.degEvalSave(d, s.id, { echantillonId: 'e1', degustateurId: 'd1', niveau: 'expert', valeurs: { c1: 1, c2: false }, note: '13' }, uid), 'fiche sans bulle');
ok(L.degEvalSave(d, s.id, { echantillonId: 'e1', degustateurId: 'd2', niveau: 'expert', valeurs: { c1: 2, c2: true, c3: 0 }, note: '16' }, uid), 'fiche avec bulle');
d.meta.version = L.APP_VERSION; d.meta.modifLe = '2026-12-16T14:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.123.0-alpha.1-conditions.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out, '|', rf.id, s.id, s.evaluations.length);
