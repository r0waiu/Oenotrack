// Base de test 0.106.0-alpha.1 (données fictives) : la base 0.105.0-alpha.1 « flacons » ouverte, puis trois relevés de fermentation
// fictifs sur une cuve d'un lot en fermentation alcoolique (densité qui ralentit jusqu'à l'arrêt : 1,080 → 1,079 → 1,0785) et un
// ouillage fictif de cette cuve. Rien de nouveau dans la base : la 0.106.0-alpha.1 n'ajoute que des vues (tableau des fermentations,
// pastilles de suivi, lecture des QR à la suite). Sert au bloc 164. → test/fixtures/base-0.106.0-alpha.1-suivi.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, opSave, replay, getR, enFA, addDays, fermTableau };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.105.0-alpha.1-flacons.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const R = L.getR(d);
const p = Object.values(R.portions).find((x) => x.vol > 100 && R.lots[x.lotId] && L.enFA(d, R.lots[x.lotId].stade)); if (!p) throw new Error('aucune cuve en FA');
const autre = Object.values(R.portions).find((x) => x.vol > 50 && x.contenantId !== p.contenantId && x.lotId === p.lotId) || Object.values(R.portions).find((x) => x.vol > 50 && x.contenantId !== p.contenantId && R.lots[x.lotId] && !L.enFA(d, R.lots[x.lotId].stade));
const der = d.ops.map((o) => o.date).filter(Boolean).sort().pop(); const j = (n) => L.addDays(der, n);
for (const [n, densite, tempC] of [[1, '1.080', '19'], [3, '1.079', '18.5'], [5, '1.0785', '18']]) { const r = L.opSave(d, { type: 'suivi', date: j(n), portionId: p.id, densite, tempC, notes: 'Relevé fictif' }); if (!r.ok) throw new Error(r.msg); }
if (autre) { const r = L.opSave(d, { type: 'transfert', sousType: 'ouillage', date: j(5), portionId: autre.id, destId: p.contenantId, volL: '5', notes: 'Ouillage fictif' }); if (!r.ok) throw new Error(r.msg); }
const fin = L.normalizeDb(d); L.syncConfig(fin); L.replay(fin);
fin.meta.version = L.APP_VERSION;
const F = L.fermTableau(fin, L.getR(fin), j(6)); const l = F.lignes.find((x) => x.contId === p.contenantId);
if (!l || l.etat !== 'arretee') throw new Error(`état attendu « arretee » : ${l && l.etat}`);
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.106.0-alpha.1-suivi.json');
fs.writeFileSync(out, JSON.stringify(fin));
console.log(`${out} — ${fin.ops.length} opérations, cuve ${p.contenantId} arrêtée le ${j(6)}${autre ? ', ouillage enregistré' : ''}`);
