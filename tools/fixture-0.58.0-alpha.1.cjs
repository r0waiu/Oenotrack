// Base de test 0.58.0-alpha.1 (données fictives) : la base 0.57.0-alpha.1 rouverte par cette version — règle de codification des moûts
// reçus (n° de chaque moût gardé avec sa trace), entrée de moûts de deux compartiments dans deux cuves puis une troisième entrée versée
// dans une cuve déjà occupée, réunion en lot de cuve (assemblage lot_cuve), revendication ajoutée (colonne reprise par le plan),
// parcelle dont la référence cadastrale suit ses parcelles cadastrales, assistant commun « modèle installé sur chaque ordinateur »
// → test/fixtures/base-0.58.0-alpha.1-niveaux.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && !/^(32-sync|33-cloud)/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, getR, opSave, codifVersionSet, codifGenerer, codifCtxMout, codifTrace, richListCont, plansVinifMaterialiser, parcelleCadastreRefs, iaEspaceLocalPoste, reunionCuvePreset, cuvesAReunir, APP_VERSION };')({});
const ok = (r) => { if (!r || !r.ok) throw new Error((r && r.msg) || 'échec'); return r; };
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.57.0-alpha.1-vignobles.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
L.plansVinifMaterialiser(d);
ok(L.codifVersionSet(d, 'mout_recu', { des: '2026-01-01', briques: [{ type: 'texte', valeur: 'MR' }, { type: 'date', champ: 'annee', chiffres: 2 }, { type: 'sep', valeur: '-' }, { type: 'compteur', chiffres: 3, raz: 'campagne' }] }, { par: 'u-fictif' }));
const R0 = L.getR(d, '2026-10-05'); const vides = d.contenants.filter((c) => c.statut !== 'archive' && !(R0.contVol[c.id] > 0) && c.volMax >= 2000).slice(0, 2);
if (vides.length < 2) throw new Error('pas assez de cuves vides');
const f = { date: '2026-10-05', millesime: '2026' };
const ligne = (e, reserves) => { const g = L.codifGenerer(d, 'mout_recu', { ...L.codifCtxMout(d, f, e), reserves }); return { ...e, numLot: g.code, codif: L.codifTrace(g, g.code, null) }; };
const e1 = ligne({ cepageId: 'chard', fractionId: 'cuvee', cruId: '', qualifId: 'conv', volL: 1000, dests: [{ contenantId: vides[0].id, volL: 1000 }] }, []);
const e2 = ligne({ cepageId: 'chard', fractionId: 'cuvee', cruId: '', qualifId: 'conv', volL: 800, dests: [{ contenantId: vides[1].id, volL: 800 }] }, [{ code: e1.numLot, cpt: e1.codif.cpt, cle: e1.codif.cle }]);
ok(L.opSave(d, { type: 'entree_mout', date: '2026-10-05', apporteurId: '', ref: 'BON-FICTIF-58', millesime: '2026', entrees: [e1, e2], lots: [{ contenantId: vides[0].id, code: 'M26-58A' }, { contenantId: vides[1].id, code: 'M26-58B' }] }));
const e3 = ligne({ cepageId: 'chard', fractionId: 'cuvee', cruId: '', qualifId: 'conv', volL: 500, dests: [{ contenantId: vides[0].id, volL: 500 }] }, []);
ok(L.opSave(d, { type: 'entree_mout', date: '2026-10-06', apporteurId: '', ref: 'BON-FICTIF-58B', millesime: '2026', entrees: [e3], lots: [{ contenantId: vides[0].id, code: 'M26-58C' }] }));
const R1 = L.getR(d, '2026-10-07'); const pr = L.reunionCuvePreset(d, R1, vides[0].id); if (!pr) throw new Error('réunion non proposée');
ok(L.opSave(d, { type: 'assemblage', sousType: 'lot_cuve', date: '2026-10-07', sources: pr.sources.map((s) => ({ portionId: s.portionId, lotId: R1.portions[s.portionId].lotId, volL: Number(s.volL) })), destId: vides[0].id, pertes: [], lignes: [], lotSpec: { code: 'LC26-01', designation: 'Lot de cuve fictif', millesime: '2026', type: 'assemblage' } }));
ok(L.richListCont(d, 'qualifs', 'add', null, { label: 'HVE fictive 58', copieDe: 'conv', uid: 'u-fictif' }));
ok(L.iaEspaceLocalPoste(d, 'ollama', 'gemma3:4b', 'u-fictif'));
d.meta.modifLe = '2026-12-27T10:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.58.0-alpha.1-niveaux.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out);
