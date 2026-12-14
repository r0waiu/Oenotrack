// Base de test 0.110.0-alpha.1 (données fictives) : la base 0.109.0-alpha.1 « liqueurs » ouverte par cette version, puis
// - une liqueur d'expédition (saccharose, 600 g/L, 100 L, vin de réserve à 12 % vol → TAV 7,44 %) stockée dans la cuve C, libérée en 0.109 ;
// - une liqueur de chaptalisation (liqueur de moût des tables, 600 g/L, 6 hL, moût à 160 g/L) stockée dans une nouvelle cuve D ;
// - un enrichissement qui verse 2 hL de cette liqueur dans une cuve (méthode, titre, volume final gardés).
// Sert au bloc 169. → test/fixtures/base-0.110.0-alpha.1-liqueurs.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, replay, opSave, contSave, liqueurFonteSpec, liqExpRecette, liqChaptalRecette, liqTavLiqueur, enrichCalcul };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.109.0-alpha.1-liqueurs.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
ok(L.contSave(d, { nom: 'Cuve liqueur D', type: 'cuve', volMax: 800, siteId: d.sites[0].id }), 'cuve D');
const C = (nom) => d.contenants.find((c) => c.nom === nom).id;
const k = 0.6329;
const re = L.liqExpRecette({ volL: 100, titreGL: 600, base: 'saccharose', k });
const foE = L.liqueurFonteSpec({ titreGL: 600, base: 'saccharose', sucreKg: re.sucreKg, vinL: re.vinL, volSucreLkg: k, tavVin: 12 }); foE.tavLiqueur = L.liqTavLiqueur(re.vinL, 12, 100);
const rE = ok(L.opSave(d, { type: 'preparation', date: '2027-03-14', ptype: 'liqueur_exp', qualifId: 'conv', code: 'LE-27-11', volL: 100, contenantId: C('Cuve liqueur C'), fonte: foE, lignes: [] }), 'liqueur d’expédition');
const rc = L.liqChaptalRecette(d, { methode: 'liqueur_mout', titreGL: 600, volL: 600, sMout: 160, k });
const foC = L.liqueurFonteSpec({ titreGL: 600, methode: 'liqueur_mout', teneurGL: rc.teneurGL, sMout: 160, sucreKg: Math.round(rc.sucreKg * 100) / 100, vinL: Math.round(rc.baseL * 100) / 100, volSucreLkg: k });
const rC = ok(L.opSave(d, { type: 'preparation', date: '2027-03-14', ptype: 'liqueur_chaptal', qualifId: 'conv', code: 'LCH-27-01', volL: 600, contenantId: C('Cuve liqueur D'), fonte: foC, lignes: [] }), 'liqueur de chaptalisation');
const R = L.replay(d, '2027-03-15'); const p = Object.values(R.portions).filter((x) => x.vol > 2000 && !Object.keys(R.contLiq || {}).includes(x.contenantId)).sort((a, b) => b.vol - a.vol)[0]; if (!p) throw new Error('aucune cuve à enrichir');
const en = { tap: 9, tav: 10, methodeSaisie: 'liqueur', methode: 'liqueur_mout', prepId: rC.op.prepId, titre: 600, teneur: 600, liqueurL: 200, volL: Math.round(p.vol), volFinalL: Math.round(p.vol + 200 * Math.min(1, foC.sucreKg * k / 600)), source: 'civc' };
ok(L.opSave(d, { type: 'intrant', sousType: 'enrichissement', date: '2027-03-15', portionId: p.id, motif: 'Enrichissement fictif', lignes: [], prepUses: [{ prepId: rC.op.prepId, volL: 200 }], enrichissement: en }), 'enrichissement');
const fin = L.normalizeDb(d); L.syncConfig(fin); fin.meta.version = L.APP_VERSION; fin.meta.modifLe = '2026-12-14T20:00:00Z';
const Rf = L.replay(fin); if (!Rf.contLiq[C('Cuve liqueur C')] || !Rf.contLiq[C('Cuve liqueur D')] || Math.abs(Rf.preps[rC.op.prepId].remaining - 400) > 0.01) throw new Error('état inattendu');
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.110.0-alpha.1-liqueurs.json');
fs.writeFileSync(out, JSON.stringify(fin));
console.log(L.APP_VERSION, '→', out, '| expédition', rE.op.prepId, '| chaptalisation', rC.op.prepId, 'reste', Rf.preps[rC.op.prepId].remaining);
