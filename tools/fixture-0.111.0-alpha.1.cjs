// Base de test 0.111.0-alpha.1 (données fictives) : la base 0.110.0-alpha.1 « liqueurs » ouverte par cette version, puis
// - réglages des liqueurs de l'équipe : MCR à 830 g/L, liqueur d'expédition à 650 g/L, brut proposé à 8 g/L ;
// - la liqueur de chaptalisation LCH-27-01 (400 L restants) vidée de la cuve D le 20/03/2027 (étape « vidage ») ;
// - un sucre fictif avec son lot de fournisseur et une liqueur d'expédition LE-27-12 dont le sucre est une ligne d'intrant (fiche de fonte).
// Sert au bloc 170. → test/fixtures/base-0.111.0-alpha.1-liqueurs.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, replay, opSave, liqueurFonteSpec, liqExpRecette, liqLigneSucre, liqReglageSet, produitSave, arrivageSave };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.110.0-alpha.1-liqueurs.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
ok(L.liqReglageSet(d, { mcrTeneurGL: 830, titreExpGL: 650, dosages: { brut: 8 } }, 'u-admin', '2027-03-16T08:00:00Z'), 'réglages');
const lch = Object.values(L.replay(d).preps).find((p) => p.code === 'LCH-27-01');
ok(L.opSave(d, { type: 'alimentation', date: '2027-03-20', prepId: lch.id, etape: 'vidage', volMesureL: 0, notes: 'Vidage fictif de la cuve D' }), 'vidage');
const rp = ok(L.produitSave(d, { nom: 'Sucre de fonte fictif', unite: 'kg', categorie: 'oeno', actif: true }), 'sucre'); const pid = rp.id || (d.produits.find((p) => p.nom === 'Sucre de fonte fictif') || {}).id;
ok(L.arrivageSave(d, { produitId: pid, date: '2027-03-01', qty: 200, numLot: 'SUC-FICTIF-01', dluo: '2028-12-31' }), 'lot du sucre');
const arr = d.arrivages.find((a) => a.numLot === 'SUC-FICTIF-01');
const k = 0.6329; const re = L.liqExpRecette({ volL: 50, titreGL: 650, base: 'saccharose', k });
const fo = L.liqueurFonteSpec({ titreGL: 650, base: 'saccharose', sucreKg: Math.round(re.sucreKg * 100) / 100, vinL: Math.round(re.vinL * 100) / 100, volSucreLkg: k, sucreProduitId: pid, sucreArrivageId: arr.id });
const ls = L.liqLigneSucre(d, fo); if (!ls || !ls.ligne) throw new Error('ligne de sucre');
ok(L.opSave(d, { type: 'preparation', date: '2027-03-21', ptype: 'liqueur_exp', qualifId: 'conv', code: 'LE-27-12', volL: 50, fonte: fo, lignes: [ls.ligne], operateurs: (d.operateurs || []).slice(0, 1).map((o) => o.id) }), 'liqueur d’expédition LE-27-12');
const fin = L.normalizeDb(d); L.syncConfig(fin); fin.meta.version = L.APP_VERSION; fin.meta.modifLe = '2026-12-14T22:00:00Z';
const Rf = L.replay(fin); const p = Object.values(Rf.preps).find((x) => x.code === 'LCH-27-01'); if (!p || Math.abs(p.remaining) > 0.01) throw new Error('vidage inattendu');
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.111.0-alpha.1-liqueurs.json');
fs.writeFileSync(out, JSON.stringify(fin));
console.log(L.APP_VERSION, '→', out, '| sucre', pid, '| lot', arr.id);
