// Base de test 0.93.0-alpha.1 (données fictives) : la base 0.92.0-alpha.1 « sécurité » ouverte par cette version, avec de quoi essayer
// le lot 8 de l'audit complet — une mise en bouteille fictive et son habillage (montrés dans Mise en bouteille, plus dans Dégorgement),
// la mise en carton d'un lot dégorgé déjà présente (Dégorgement), des fournitures de tirage et de mise (chacune dans son module).
// Le lot 8 n'ajoute aucun champ à la base. → test/fixtures/base-0.93.0-alpha.1-ergonomie.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, replay, miseSave, misesListe, habillageSave, produitSave, habillagesPour, fournituresPour };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.92.0-alpha.1-securite.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
const date = '2026-12-09'; const R = L.replay(d, date);
const p = Object.values(R.portions).filter((x) => x.vol > 400 && (R.lots[x.lotId] || {}).type !== 'tirage').sort((a, b) => b.vol - a.vol)[0]; if (!p) throw new Error('aucune portion de plus de 400 L');
ok(L.miseSave(d, { date, heure: '09:00', sources: [{ portionId: p.id, volL: 225 }], formats: [{ format: 'bouteille', nb: 300 }], casse: 0, code: 'MB93-FX1', designation: 'Vin fictif 93 mis en bouteille', ddm: '2031-12-31', bouchage: { type: 'vis', capsule: 'non_crd' } }), 'mise');
const op = L.misesListe(d).find((o) => (o.lotSpec || {}).code === 'MB93-FX1') || L.misesListe(d)[0]; const fini = d.lotsFinis.find((f) => f.opId === op.id); if (!fini) throw new Error('lot fini de la mise introuvable');
ok(L.habillageSave(d, { type: 'habillage', date, source: { type: 'fini', id: fini.id }, nb: 120, code: 'H93-M1' }, null, { par: 'u1' }), 'habillage de la mise');
[['Capsule de tirage fictive 29', 'capsule'], ['Bouchon liège fictif 49×24', 'bouchon_mise'], ['Étiquette fictive cuvée 93', 'etiquette'], ['Bouteille fictive 75 cL', 'bouteille']].forEach(([nom, type]) => ok(L.produitSave(d, { nom, categorie: 'sec', unite: 'u', fourniture: { type, caracs: {} } }), nom));
d.meta.modifLe = '2026-12-09T12:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.93.0-alpha.1-ergonomie.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out, '| habillages Dégorgement', L.habillagesPour(d, 'degorgement').length, '· Mise', L.habillagesPour(d, 'mise').length, '| fournitures tirage', L.fournituresPour(d, 'tirage').length, '· mise', L.fournituresPour(d, 'mise').length);
