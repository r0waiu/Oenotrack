// Base de test 0.64.0-alpha.1 (données fictives) : lots de cuve automatiques activés, règle « Lots de cuve » fictive (cépages de la
// cuvée + tailles + millésime + revendication + rang), trois pressurages versés dans la même cuve : lot de cuve créé aussitôt, code gardé
// (même cépage), puis nouveau lot de cuve (Chardonnay au-dessus du seuil) → test/fixtures/base-0.64.0-alpha.1-cuve-auto.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { sampleDb, normalizeDb, syncConfig, replay, codifTableSet, codifCleEnsemble, codifVersionSet, codifRegleOptions, opSave, marcSave, cuveAutoSet, cuveAutoDe, clone };')({});
const ok = (r) => { if (!r || !r.ok) throw new Error((r && r.msg) || 'échec'); return r; };
const d = L.normalizeDb(L.sampleDb()); L.syncConfig(d); const par = { par: 'u-fictif' };
L.codifTableSet(d, { id: 'tcep64', nom: 'Cépages fictifs 64', source: 'cepagesCuvee', lignes: [{ cle: 'chard', libelle: 'Chardonnay', code: 'CH' }, { cle: 'pm', libelle: 'Meunier', code: 'MN' }, { cle: 'pn', libelle: 'Pinot noir', code: 'PN' }, { cle: L.codifCleEnsemble(['chard', 'pm']), libelle: 'CM', code: 'CM' }] });
L.codifTableSet(d, { id: 'trev64', nom: 'Revendications fictives 64', source: 'revendication', lignes: [{ cle: 'conv', libelle: 'C', code: 'C' }, { cle: 'bio', libelle: 'B', code: 'B' }] });
ok(L.codifVersionSet(d, 'cuve', { des: '2026-08-01', note: 'Règle fictive', briques: [{ type: 'variable', nom: 'cep', variable: 'cepagesCuvee', rendu: 'table', tableId: 'tcep64', seuil: 10 }, { type: 'variable', variable: 'taillesCouleur', rendu: 'court', seuil: 10 }, { type: 'millesime', nom: 'mil', chiffres: 2, mode: 'tous', ordre: 'majoritaire', sep: '/', seuil: 10 }, { type: 'variable', nom: 'rev', variable: 'revendication', rendu: 'table', tableId: 'trev64' }, { type: 'sep', valeur: '-' }, { type: 'compteur', chiffres: 1, raz: 'campagne', razParties: ['cep', 'mil', 'rev'] }] }, par));
ok(L.cuveAutoSet(d, { actif: true }, 'u-fictif'));
const c0 = d.contenants.find((c) => c.type !== 'fut' && !/f[uû]t|barrique/i.test(c.typeId || '')); d.contenants.push({ ...L.clone(c0), id: 'ct-auto64', nom: 'Cuve fictive 64', volMax: 20000 });
const date = '2026-09-23'; const ap = (cep) => ok(L.opSave(d, { type: 'apport', date, cepageId: cep, kg: 4000, qualifId: 'conv' })).op;
const m = (h, cep, code) => ok(L.marcSave(d, { date, heureDebut: h, equipementId: 'pressoir', charges: [{ apportId: ap(cep).id, kg: 4000 }], code, frac: { cuvee: { volL: 2050, contenantId: 'ct-auto64' } } }, null, { par: 'u-fictif', maintenant: `${date}T${h}:00Z` }));
const r1 = m('08:00', 'pm', '40'); const r2 = m('10:00', 'pm', '41'); const r3 = m('12:00', 'chard', '42');
d.meta.modifLe = '2027-01-08T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.64.0-alpha.1-cuve-auto.json'), JSON.stringify(d));
console.log('base-0.64.0-alpha.1-cuve-auto.json :', [r1, r2, r3].map((r) => (r.cuveAuto ? r.cuveAuto.plans.map((p) => `${p.mode}:${p.code}`).join() : '—')).join(' | '));
