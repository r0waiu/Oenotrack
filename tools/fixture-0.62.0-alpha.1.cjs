// Base de test 0.62.0-alpha.1 (données fictives) : jeu d'exemple avec les sites inversés, les contenants du « Chai de Vertus » dans
// l'ordre choisi (tri « manuel »), des règles de codification pour le marc, les fractions, les vins de goutte et la mise en bouteille,
// un encuvage et un écoulage codés (traces) → test/fixtures/base-0.62.0-alpha.1-ordre.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { sampleDb, normalizeDb, syncConfig, getR, sitesOrdonner, contenantsOrdonner, codifVersionSet, opSave, encuvageSave, ecoulageSave, vendangesEnCuve, codifCodePropose, codifCtxEncuvage, codifCtxRougeSortie };')({});
const ok = (r) => { if (!r || !r.ok) throw new Error((r && r.msg) || 'échec'); return r; };
const d = L.normalizeDb(L.sampleDb()); L.syncConfig(d); const par = { par: 'u-fictif' };
ok(L.sitesOrdonner(d, ['site2', 'site1']));
ok(L.contenantsOrdonner(d, 'site2', d.contenants.filter((c) => c.siteId === 'site2').map((c) => c.id).reverse()));
ok(L.codifVersionSet(d, 'marc', { des: '2026-08-01', briques: [{ type: 'texte', valeur: 'M' }, { type: 'date', champ: 'annee', chiffres: 2 }, { type: 'compteur', chiffres: 2 }] }, par));
ok(L.codifVersionSet(d, 'fraction', { des: '2026-08-01', briques: [{ type: 'herite', mode: 'tout' }, { type: 'variable', variable: 'fraction', rendu: 'court' }] }, par));
ok(L.codifVersionSet(d, 'vendange_cuve', { des: '2026-08-01', briques: [{ type: 'texte', valeur: 'VC' }, { type: 'compteur', chiffres: 2 }] }, par));
ok(L.codifVersionSet(d, 'goutte', { des: '2026-08-01', briques: [{ type: 'herite', mode: 'tout' }, { type: 'texte', valeur: 'G' }] }, par));
ok(L.codifVersionSet(d, 'mise', { des: '2026-08-01', briques: [{ type: 'texte', valeur: 'B' }, { type: 'compteur', chiffres: 3 }] }, par));
const date = '2026-09-21'; const ap = ok(L.opSave(d, { type: 'apport', date, cepageId: 'pn', kg: 4000, qualifId: 'conv' })).op;
let R = L.getR(d, date); const vides = d.contenants.filter((c) => c.statut !== 'archive' && !Object.values(R.portions).some((p) => p.contenantId === c.id && p.vol > 0.5)).map((c) => c.id);
const sE = { date, charges: [{ apportId: ap.id, kg: 4000 }], contenantId: vides[0] }; ok(L.encuvageSave(d, { ...sE, code: L.codifCodePropose(d, 'vendange_cuve', L.codifCtxEncuvage(d, sE)) }));
R = L.getR(d, '2026-09-30'); const V = L.vendangesEnCuve(d, R)[0];
const sG = { date: '2026-09-30', portionId: V.portion.id, volL: 2500, destId: vides[1] }; ok(L.ecoulageSave(d, { ...sG, code: L.codifCodePropose(d, 'goutte', L.codifCtxRougeSortie(d, R, sG, 'ecoulage')) }));
d.meta.modifLe = '2027-01-01T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.62.0-alpha.1-ordre.json'), JSON.stringify(d));
console.log('base-0.62.0-alpha.1-ordre.json :', d.sites.map((s) => s.id).join(), (d.codifRegles || []).length, 'règles,', d.lots.filter((l) => l.codif).map((l) => l.code).join(' '));
