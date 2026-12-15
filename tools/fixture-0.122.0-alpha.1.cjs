// Base de test 0.122.0-alpha.1 (données fictives) : la base 0.121.0-alpha.2 « projets » avec une fiche de dégustation de
// l'exploitation (copie de la fiche complète : échelle « Brillance » aux couleurs choisies, nombre « Température de service »
// expert seulement, oui / non obligatoire, présentation, arômes propres) et une séance qui s'en sert : une fiche simplifiée,
// une fiche expert (intensité d'un arôme). → test/fixtures/base-0.122.0-alpha.1-fiches.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, ftCopie, ftSave, degSave, degEvalSave };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.121.0-alpha.2-projets.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
const uid = (d.utilisateurs || [])[0] ? d.utilisateurs[0].id : undefined;
const c = L.ftCopie(d, 'complete'); c.nom = 'Fiche du chai fictive 122'; c.description = 'Vins clairs, panel fictif';
c.rubriques[0].criteres.push({ type: 'echelle', label: 'Brillance', couleurs: true, niveaux: [{ label: 'Terne', couleur: '#777777' }, { label: 'Lumineux', couleur: '#E8D46A' }, { label: 'Éclatant', couleur: '#FFF6B0' }] });
c.rubriques[2].criteres.push({ type: 'nombre', label: 'Température de service', min: 4, max: 20, unite: '°C', decimales: 0, expert: true });
c.rubriques[3].criteres.push({ type: 'ouinon', label: 'Défaut rédhibitoire', obligatoire: true });
c.intensiteDescripteurs = true; c.presentation = { titre: 'Fiche maison fictive', entete: 'Servir à 10 °C.', pied: '', couleur: '#8C6E2F' };
c.aromes = [{ id: 'agrumes', label: 'Agrumes', descripteurs: ['Citron', 'Pamplemousse'] }, { id: 'fleurs', label: 'Fleurs', descripteurs: ['Acacia'] }];
const rf = ok(L.ftSave(d, c, null, uid), 'fiche');
const ft = d.fichesDegustation.find((x) => x.id === rf.id); const ids = ft.rubriques.flatMap((r) => r.criteres).filter((x) => /^c\d/.test(x.id));
const [brill, temp, red] = ['Brillance', 'Température de service', 'Défaut rédhibitoire'].map((l) => ids.find((x) => x.label === l).id);
const rs = ok(L.degSave(d, { date: '2026-12-16', etape: 'vin_clair', genre: 'fiche', fiche: ft.id, niveauDefaut: 'simple', titre: 'Séance fictive 0.122', echantillons: [{ libelle: 'Cuve fictive A', couleur: 'blanc' }], degustateurs: [{ nom: 'Anne Fictive' }, { nom: 'Bruno Fictif' }] }, null, uid), 'séance');
const s = d.degustations.find((x) => x.id === rs.id);
ok(L.degEvalSave(d, s.id, { echantillonId: 'e1', degustateurId: 'd1', niveau: 'simple', valeurs: { teinte: 2, equilibre: 2, [brill]: 1, [red]: false }, note: '15', decision: 'retenu' }, uid), 'fiche simplifiée');
ok(L.degEvalSave(d, s.id, { echantillonId: 'e1', degustateurId: 'd2', niveau: 'expert', valeurs: { teinte: 3, [brill]: 2, [temp]: 11, [red]: false, garde: 2 }, notes: { oeil: 3, nez: 5, bouche: 6, harmonie: 2 }, aromes: ['agrumes:Citron'], aromesIntensite: { 'agrumes:Citron': 3 } }, uid), 'fiche expert');
d.meta.version = L.APP_VERSION; d.meta.modifLe = '2026-12-16T12:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.122.0-alpha.1-fiches.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out, '|', ft.id, s.id, s.evaluations.map((v) => v.niveau).join(','));
