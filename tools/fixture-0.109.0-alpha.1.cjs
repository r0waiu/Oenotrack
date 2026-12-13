// Base de test 0.109.0-alpha.1 (données fictives) : la base 0.108.0-alpha.2 « connexion » ouverte par cette version, puis
// - une liqueur de tirage fondue (500 g/L, 2 hL : 100 kg de sucre + 136,71 L de vin de fonte), le sucre noté par la fonte (ligne d'intrant),
//   stockée dans une cuve vide, puis transférée dans une autre cuve vide ;
// - une seconde liqueur stockée puis vidée (cuve libérée) ;
// - une analyse fictive de la première liqueur (SO₂ total 40 mg/L).
// Sert au bloc 168. → test/fixtures/base-0.109.0-alpha.1-liqueurs.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, replay, opSave, contSave, liqLigneSucre, liqueurFonteSpec, analyseSave };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.108.0-alpha.2-connexion.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
const site = d.sites[0].id;
['Cuve liqueur A', 'Cuve liqueur B', 'Cuve liqueur C'].forEach((nom) => ok(L.contSave(d, { nom, type: 'cuve', volMax: 500, siteId: site }), nom));
const C = (nom) => d.contenants.find((c) => c.nom === nom).id;
const date = '2027-03-10'; let R = L.replay(d, date);
const pv = Object.values(R.portions).filter((p) => p.vol > 300).sort((a, b) => b.vol - a.vol)[0]; if (!pv) throw new Error('aucun vin de fonte');
const suc = d.produits.find((p) => /sucre/i.test(p.nom) && /^(kg|g)$/i.test(p.unite || '')); if (!suc) throw new Error('aucun sucre');
const arr = d.arrivages.filter((a) => a.produitId === suc.id).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
const fo = L.liqueurFonteSpec({ titreGL: 500, sucreKg: 100, vinL: 136.71, volSucreLkg: 0.6329, densite: 1.178, tempC: 20, sucreProduitId: suc.id, sucreArrivageId: arr ? arr.id : '' });
const ls = L.liqLigneSucre(d, fo); if (!ls || !ls.ligne) throw new Error((ls && ls.erreur) || 'ligne de sucre');
const r1 = ok(L.opSave(d, { type: 'preparation', date, ptype: 'liqueur_tirage', qualifId: 'conv', code: 'LT-27-11', volL: 200, contenantId: C('Cuve liqueur A'), fonte: fo, sourcePortionId: pv.id, sourceVolL: 136.71, lignes: [ls.ligne] }), 'liqueur 1');
ok(L.opSave(d, { type: 'alimentation', date: '2027-03-12', prepId: r1.op.prepId, etape: 'transfert', versContenantId: C('Cuve liqueur B'), notes: 'Transfert fictif' }), 'transfert');
const r2 = ok(L.opSave(d, { type: 'preparation', date: '2027-03-11', ptype: 'liqueur_tirage', qualifId: 'conv', code: 'LT-27-12', volL: 50, contenantId: C('Cuve liqueur C'), fonte: L.liqueurFonteSpec({ titreGL: 500, sucreKg: 25 }), lignes: [] }), 'liqueur 2');
ok(L.opSave(d, { type: 'alimentation', date: '2027-03-13', prepId: r2.op.prepId, etape: 'vidage', volMesureL: 0, notes: 'Vidage fictif' }), 'vidage');
d.analyses.push({ id: 'an-liq-fictive', prepId: r1.op.prepId, lotId: '', date: '2027-03-11', valeurs: { so2t: 40 }, notes: 'Analyse fictive de la liqueur' });
const fin = L.normalizeDb(d); L.syncConfig(fin); fin.meta.version = L.APP_VERSION; fin.meta.modifLe = '2026-12-13T20:00:00Z';
const Rf = L.replay(fin); if (!Rf.contLiq[C('Cuve liqueur B')] || Rf.contLiq[C('Cuve liqueur A')] || Rf.contLiq[C('Cuve liqueur C')]) throw new Error('occupation des cuves inattendue');
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.109.0-alpha.1-liqueurs.json');
fs.writeFileSync(out, JSON.stringify(fin));
console.log(L.APP_VERSION, '→', out, '| liqueur en cuve B :', JSON.stringify(Rf.contLiq[C('Cuve liqueur B')]));
