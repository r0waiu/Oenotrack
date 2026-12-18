// Base de test 0.131.0-alpha.1 (données fictives), ÉCRITE PAR LE MOTEUR GELÉ DE LA 0.130.0-alpha.1 : le jeu d'exemple où les quatre
// opérations fusionnées en 0.131 ont servi —
// - une stabilisation protéique (test à la chaleur), un ajustement du CO₂ (CO₂ dissous 600 → 900 mg/L), une livraison en vinaigrerie (30 L) ;
// - une stabilisation protéique à réaliser ; « Prestations viniques (distillerie) » renommée par l'exploitation (libellé gardé) ;
// - deux documents fictifs : l'un signalé à tort « module de désarmement injoignable », l'autre noté « désarmé ».
// Sert au bloc 192. → test/fixtures/base-0.131.0-alpha.1-fusion.json
const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const gel = path.join(__dirname, '..', 'test', 'anciennes', '0.130.0-alpha.1');
if (!fs.existsSync(gel)) execFileSync('node', [path.join(__dirname, 'moteurs-geles.cjs'), 'restaurer'], { stdio: 'ignore' });
const files = fs.readdirSync(gel).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(gel, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, sampleDb, APP_VERSION, getR, opSave, previsionSave, opCatSave, champsValeurs, formulaireOrigine };')({});
if (L.APP_VERSION !== '0.130.0-alpha.1') throw new Error('moteur gelé attendu : 0.130.0-alpha.1');
const d = L.normalizeDb(L.sampleDb()); L.syncConfig(d);
const CH = (id, fv) => L.champsValeurs(L.formulaireOrigine(id).perso, fv);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
const date = '2026-11-20'; const R = L.getR(d, date);
const P = Object.values(R.portions).filter((x) => x.vol > 500 && R.lots[x.lotId] && !R.tir[x.lotId]).sort((a, b) => b.vol - a.vol); const p = P[0]; if (!p) throw new Error('cuve');
const o1 = ok(L.opSave(d, { type: 'intrant', sousType: 'stab_proteique', date, portionId: p.id, lignes: [], prepUses: [], motif: 'Stabilisation protéique', champs: CH('stab_proteique', { otestproteique: 'Test à la chaleur' }), notes: 'Stabilisation protéique fictive' }), 'stabilisation protéique').op;
const o2 = ok(L.opSave(d, { type: 'intrant', sousType: 'ajustement_co2', date, portionId: p.id, lignes: [], prepUses: [], motif: 'Ajustement du CO₂', champs: CH('ajustement_co2', { oco2av: '600', oco2ap: '900' }) }), 'ajustement du CO₂').op;
const o3 = ok(L.opSave(d, { type: 'sortie', sousType: 'vinaigrerie', date: '2026-11-21', portionId: p.id, volL: 30, motif: 'Vinaigrerie' }), 'vinaigrerie').op;
ok(L.previsionSave(d, { type: 'intrant', date: '2026-12-20', f: { sousType: 'stab_proteique', portionId: p.id, date: '2026-12-20', lignes: [], motif: 'Stabilisation protéique' }, resume: 'Stabilisation protéique (bentonite) · cuve fictive' }), 'opération à réaliser');
// libellé réglé par l'exploitation : jamais changé par la 0.131
{ const i = d.lists.operations.findIndex((x) => x.id === 'distillerie'); d.lists.operations[i] = { ...d.lists.operations[i], label: 'Distillerie de la coopérative' }; }
const prod = (d.produits || [])[0] || { id: '' };
d.docs = [...(d.docs || []),
  { id: 'doc-fictif-131-a', nom: 'ft-fictive-injoignable.pdf', mime: 'application/pdf', taille: 1200, cat: 'ft', date: '2026-12-17', cible: { type: 'produit', id: prod.id }, garde: { statut: 'suspect', le: '2026-12-17', famille: 'pdf', notes: ['PDF avec contenu actif (action automatique) : le module de désarmement est injoignable (connexion internet ?)'] } },
  { id: 'doc-fictif-131-b', nom: 'ft-fictive-desarmee.pdf', mime: 'application/pdf', taille: 900, cat: 'ft', date: '2026-12-17', cible: { type: 'produit', id: prod.id }, garde: { statut: 'nettoye', le: '2026-12-17', famille: 'pdf', notes: ['PDF désarmé : action automatique retiré'] } }];
const fin = L.normalizeDb(d); L.syncConfig(fin); fin.meta.version = L.APP_VERSION; fin.meta.modifLe = '2026-12-18T09:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.131.0-alpha.1-fusion.json');
fs.writeFileSync(out, JSON.stringify(fin));
console.log('écrite par', L.APP_VERSION, '→', out, '| ops', o1.id, o2.id, o3.id, '| cuve', p.id, '| prévisions', fin.previsions.length, '| docs', fin.docs.length);
