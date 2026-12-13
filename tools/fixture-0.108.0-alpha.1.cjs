// Base de test 0.108.0-alpha.1 (données fictives) : la base 0.107.0-alpha.1 « journée » ouverte, puis deux échantillons codés (une cuve,
// une préparation), le fichier fictif d'un laboratoire importé (format long : une ligne par résultat, code dans la référence du client),
// une analyse de la préparation, un libellé du laboratoire rattaché à un paramètre et un format de colonnes retenu.
// Sert au bloc 166. → test/fixtures/base-0.108.0-alpha.1-echantillons.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, replay, getR, echantillonsCreer, bulletinAnalyser, bulletinLignesDeTableau, bulletinRattacher, bulletinEnregistrer, labosCorrespondancesSet, labosFormatSave, echantillonsStatut };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.107.0-alpha.1-journee.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d); const LE = '2027-06-02T08:00:00.000Z';
const R = L.getR(d); const pr = Object.values(R.portions).find((x) => x.vol > 100); const prep = Object.values(R.preps)[0];
const date = '2027-06-02';
const rc = L.echantillonsCreer(d, [{ contenantId: pr.contenantId }, { prepId: prep.id }], { date, labo: 'Laboratoire fictif', demandes: 'SO2 libre et total' }, 'u-fictif', LE); if (!rc.ok) throw new Error(rc.msg);
L.echantillonsStatut(d, rc.ids, 'envoye', 'u-fictif', LE);
const E = ['Dossier', 'Echantillon', 'Identification', 'Paramètre', 'Résultat', 'Unité', 'Référence client'];
const rows = [E, ['FX-1', '27FX0001', 'CUVE FICTIVE', 'so2libre', '22', 'mg/L', rc.codes[0]], ['FX-1', '27FX0001', 'CUVE FICTIVE', 'so2total', '64', 'mg/L', rc.codes[0]], ['FX-1', '27FX0001', 'CUVE FICTIVE', 'acidegluconique', '0,4', 'g/L', rc.codes[0]],
  ['FX-1', '27FX0002', 'LIQ FICTIVE', 'so2total', '1200', 'mg/L', rc.codes[1]]];
const rco = L.labosCorrespondancesSet(d, { acidegluconique: 'at' }, 'u-fictif', LE); if (!rco.ok) throw new Error(rco.msg);
const res = L.bulletinAnalyser(d, L.getR(d), L.bulletinLignesDeTableau(rows));
const plan = { numero: res.numero, analyses: res.echantillons.map((e) => { const r = L.bulletinRattacher(d, (x) => L.getR(d, x), e, res.date); return { ref: e.ref, numero: e.numero, date: r.date, lotId: r.lotId, prepId: r.prepId, contenantId: r.contenantId, echantillonId: r.echantillonId, valeurs: Object.fromEntries(Object.keys(e.valeurs).map((k) => [k, e.valeurs[k].v])) }; }) };
const re = L.bulletinEnregistrer(d, plan); if (!re.ok) throw new Error(re.msg);
const lignesB = L.bulletinLignesDeTableau([['Num', 'Ref cli', 'Mesure', 'Val'], ['X1', rc.codes[0], 'pH', '3,21']]);
const rf = L.labosFormatSave(d, { nom: 'Labo fictif B', forme: 'long', ligne: 0, colonnes: { echantillon: 0, refs: [1], parametre: 2, resultat: 3 } }, 'u-fictif', LE, lignesB); if (!rf.ok) throw new Error(rf.msg);
d.analyses.forEach((a) => { if (a.echantillonId) a.notes = 'Analyse fictive'; });
d.echantillons.forEach((e) => { e.recuLe = date; e.maj = LE; });
const fin = L.normalizeDb(d); L.syncConfig(fin); L.replay(fin); fin.meta.version = L.APP_VERSION;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.108.0-alpha.1-echantillons.json');
fs.writeFileSync(out, JSON.stringify(fin));
console.log(`${out} — ${fin.echantillons.length} échantillons (${rc.codes.join(', ')}), ${fin.analyses.filter((a) => a.echantillonId).length} analyses rattachées`);
