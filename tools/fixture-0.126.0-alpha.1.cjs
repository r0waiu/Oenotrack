// Base de test 0.126.0-alpha.1 (données fictives) : la base 0.125.0-alpha.1 « clair » avec une fiche de dégustation dont les critères
// s'affichent selon la revendication (« Expression biodynamique » : Demeter), l'étape (« Effervescence » : sur lattes, dosage, flacon fini)
// et la phase du vin (« Fruit du moût » : moût), et trois séances qui suivent le lot fini LF88-M : son lot de tirage (lot1018), un lot
// d'origine de celui-ci, puis le lot fini lui-même. → test/fixtures/base-0.126.0-alpha.1-fini.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, ftVide, ftSave, degSave, degEvalSave, ancestors, lotById, degCloturer };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.125.0-alpha.1-clair.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d); delete d.settings.chiffrement;
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
const uid = (d.utilisateurs || [])[0] ? d.utilisateurs[0].id : undefined;
const c = L.ftVide(); c.nom = 'Fiche fictive 126 selon le vin';
c.rubriques[0].criteres.push({ id: 'c2', type: 'texte', label: 'Expression biodynamique', cond: { mode: 'toutes', conditions: [{ type: 'revendication', valeurs: ['dem'] }] } });
c.rubriques[0].criteres.push({ id: 'c3', type: 'echelle', label: 'Effervescence', obligatoire: true, niveaux: [{ label: 'Faible' }, { label: 'Moyenne' }, { label: 'Vive' }], cond: { mode: 'une', conditions: [{ type: 'etape', valeurs: ['lattes', 'dosage', 'fini'] }] } });
c.rubriques[0].criteres.push({ id: 'c4', type: 'texte', label: 'Fruit du moût', cond: { mode: 'toutes', conditions: [{ type: 'phase', valeurs: ['mout'] }] } });
const rf = ok(L.ftSave(d, c, null, uid), 'fiche');
const fini = d.lotsFinis.find((x) => x.id === 'fini1022'); const amont = [...L.ancestors(d, fini.sourceLotId)];
const seance = (date, etape, ech, notes) => { const r = ok(L.degSave(d, { date, etape, genre: 'fiche', fiche: rf.id, niveauDefaut: 'expert', titre: `Séance fictive 126 · ${etape}`, echantillons: [ech], degustateurs: [{ nom: 'Anne Fictive' }, { nom: 'Bruno Fictif' }] }, null, uid), etape);
  notes.forEach((n, i) => ok(L.degEvalSave(d, r.id, { echantillonId: 'e1', degustateurId: `d${i + 1}`, niveau: 'expert', valeurs: { c1: 1, ...(['lattes', 'dosage', 'fini'].includes(etape) ? { c3: 2 } : {}) }, note: String(n) }, uid), `${etape} ${i}`)); return r.id; };
const lo = amont[0] ? L.lotById(d, amont[0]) : null;
if (lo) seance('2026-08-20', 'vin_clair', { kind: 'lot', lotId: lo.id, libelle: lo.code, couleur: 'blanc' }, [12, 13]);
const lt = L.lotById(d, fini.sourceLotId); seance('2026-10-01', 'lattes', { kind: 'lot', lotId: lt.id, libelle: lt.code, couleur: 'blanc', effervescent: true }, [14, 15]);
seance('2026-12-10', 'fini', { kind: 'fini', finiId: fini.id, libelle: fini.code, couleur: 'blanc', effervescent: true }, [16, 17]);
d.meta.version = L.APP_VERSION; d.meta.modifLe = '2026-12-16T18:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.126.0-alpha.1-fini.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out, '|', rf.id, fini.code, amont.length, lo && lo.code);
