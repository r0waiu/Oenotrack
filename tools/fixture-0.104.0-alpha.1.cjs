// Base de test 0.104.0-alpha.1 (données fictives) : la base 0.103.0-alpha.2 « souche » ouverte par cette version, avec la seconde partie
// du lot 6 de l'audit des opérations — dégorgement avec des bouteilles écartées (deux motifs) et la liqueur par bouteille, transvasage de
// 80 bouteilles vers 295 quarts et sa déclaration de transvasement déposée, inventaire des bouteilles (un déplacement, un manquant, un
// excédent), conditionnement de l'exploitation « Cubi fictif (5 L) » et fût de 30 L masqué.
// → test/fixtures/base-0.104.0-alpha.1-degorgement.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, opSave, replay, getR, clone, APP_VERSION, btTas, transvasageSpec, declTransvLignes, declTransvSave, declTransvDeposer, btInventaireLignes, btInventaireEnregistrer, conditionnementSave, conditionnementMasquer, docExpSet, estTransvasage, drmCalcul };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.103.0-alpha.2-souche.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, quoi) => { if (!r || !r.ok) throw new Error(`${quoi} : ${r && r.msg}`); return r; };
const S = (x, ...a) => ok(L.opSave(d, x, ...a), x.sousType || x.type);
const derniere = d.ops.map((o) => o.date).sort().pop(); const J = (n) => { const x = new Date(`${derniere}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const lotDe = (code) => Object.values(L.replay(d).lots).find((l) => l.code === code); const t26 = lotDe('T26-01').id;
// 1. remuage de 1 000 bouteilles de plus, puis dégorgement de 300 bouteilles : 12 écartées (8 couleuses, 4 sans pression), liqueur à 600 g/L
S({ type: 'etape', sousType: 'remuage', date: J(1), lotId: t26, newStade: 'sur_pointes', nb: 1000, deStade: 'tire' });
S({ type: 'degorgement', date: J(3), sourceLotId: t26, nb: 300, ecartees: [{ motif: 'couleuse', nb: 8 }, { motif: 'pression', nb: 4 }], prepUses: [], lignes: [], lotFiniSpec: { code: 'LF104-A', designation: 'Brut fictif 104', dosageGL: 8 }, liqueur: { titreGL: 600, mlCol: 10 } });
// 2. transvasage : 80 bouteilles vidées, 295 quarts remplis à 4 °C sous 6 bar d'azote
const ts = L.transvasageSpec({ formats: [{ format: 'quart', nb: '295' }], heure: '08:30', tempC: '4', pressionBar: '6', gaz: 'azote' }, 80 * 0.75, 0); if (ts.msg) throw new Error(ts.msg);
S({ type: 'degorgement', sousType: 'transvasage', date: J(5), sourceLotId: t26, nb: 80, prepUses: [], lignes: [], lotFiniSpec: { code: 'LF104-Q', designation: 'Brut fictif 104, quarts' }, transvasage: ts.transvasage });
const opTv = d.ops.find((o) => L.estTransvasage(o));
// 3. déclaration de transvasement (document expérimental activé), déposée
ok(L.docExpSet(d, 'transvasage', true, ''), 'document expérimental');
const lignes = L.declTransvLignes(d, L.replay(d), [opTv.id]);
const decl = ok(L.declTransvSave(d, { dateDebut: J(5), dateFin: J(5), heureFin: '11:30', lignes, declarant: { nom: 'Domaine fictif F104', adresse: '1 rue de l’Exemple, 51000 Fictive', evv: '5100000000', civc: '00000' }, faitA: 'Fictive', signataire: 'A. Exemple', qualiteSignataire: 'gérant', date: '2026-12-10' }), 'déclaration');
ok(L.declTransvDeposer(d, decl.id, { deposeLe: '2026-12-10', reference: 'TV-FICTIF-1' }), 'dépôt');
// 4. inventaire des bouteilles : 5 bouteilles manquent au premier tas, 3 sont retrouvées sans emplacement ; puis 7 en plus au second
{ const LI = L.btInventaireLignes(d, L.getR(d, J(8))); const c = { [LI[0].cle]: String(LI[0].attendu - 5) }; const plus = [{ lotId: LI[0].lotId, stade: LI[0].stade, format: LI[0].format, place: '-', nb: '3' }];
  ok(L.btInventaireEnregistrer(d, { date: J(8), comptes: c, plus }), 'inventaire');
  const L2 = L.btInventaireLignes(d, L.getR(d, J(9))); ok(L.btInventaireEnregistrer(d, { date: J(9), comptes: { [L2[1].cle]: String(L2[1].attendu + 7) } }), 'inventaire (excédent)'); }
// 5. conditionnements de la mise : un conditionnement de l'exploitation, le fût de 30 L masqué
ok(L.conditionnementSave(d, { label: 'Cubi fictif', L: '5', genre: 'bib' }), 'conditionnement'); ok(L.conditionnementMasquer(d, 'fut30', true), 'masquer');
const fin = L.normalizeDb(d); L.syncConfig(fin);
const R = L.replay(fin); const avert = fin.ops.slice(-8).filter((o) => (R.warn[o.id] || []).length).map((o) => `${o.type} ${o.sousType || ''} : ${(R.warn[o.id] || []).join(' / ')}`); if (avert.length) throw new Error(`avertissements : ${avert.join(' | ')}`);
fin.meta.version = L.APP_VERSION;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.104.0-alpha.1-degorgement.json');
fs.writeFileSync(out, JSON.stringify(fin));
console.log(`${out} — ${fin.ops.length} opérations, ${fin.lotsFinis.length} lots finis, ${fin.declarationsTransvasage.length} déclaration(s) de transvasement, ${(fin.lists.conditionnements || []).length} conditionnement(s) réglé(s)`);
