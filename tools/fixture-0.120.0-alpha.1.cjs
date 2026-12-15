// Base de test 0.120.0-alpha.1 (données fictives) : la base 0.119.0-alpha.1 « accès » ouverte par cette version, puis :
// - un lot réparti dans deux cuves (transfert fictif de 600 L) ;
// - deux assemblages fictifs « Essai fictif 0.120 A » (une part prise dans une cuve précise, volume réservé, cuve d'assemblage) et « B » ;
// - séance « Choix fictif 0.120 » (choix d'assemblage) : deux dégustateurs, fiches, classements, clôturée, décision prise par « admin »
//   (A retenu, B écarté), mouvements de A ajoutés à « À réaliser » ; tour 2 créé avec les deux essais ;
// - une fiche notée dans la famille « rosé » (teinte « Saumon ») d'un échantillon blanc.
// Sert au bloc 179. → test/fixtures/base-0.120.0-alpha.1-choix.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, getR, opSave, fictifSave, fictifEchantillon, fictifDe, fictifPlanifier, degSave, degEvalSave, degChoixRang, degCloturer, degDecider, degTourSuivant, degDe, remplirCapacite };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.119.0-alpha.1-acces.json'), 'utf8'));
let d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
const a = d.utilisateurs.find((u) => u.identifiant === 'admin'); const J = '2026-12-15';
let R = L.getR(d); const P = Object.values(R.portions).filter((p) => p.vol >= 1500).sort((x, y) => y.vol - x.vol);
const vides = (d.contenants || []).filter((c) => !Object.values(R.portions).some((p) => p.contenantId === c.id && p.vol > 0) && L.remplirCapacite(d, c) >= 1000);
const pA = P[0]; const pB = P.find((p) => p.lotId !== pA.lotId);
ok(L.opSave(d, { type: 'transfert', date: J, portionId: pA.id, destId: vides[0].id, volL: '600' }), 'transfert');
d = JSON.parse(JSON.stringify(d)); R = L.getR(d);
const fA = ok(L.fictifSave(d, { nom: 'Essai fictif 0.120 A', date: J, saisie: 'pct', parts: [{ lotId: pA.lotId, contenantId: vides[0].id, pct: 50 }, { lotId: pB.lotId, pct: 50 }], volL: '400', destId: vides[1].id }, null, a.id), 'fictif A');
const fB = ok(L.fictifSave(d, { nom: 'Essai fictif 0.120 B', date: J, saisie: 'pct', parts: [{ lotId: pA.lotId, contenantId: pA.contenantId, pct: 30 }, { lotId: pB.lotId, pct: 70 }] }, null, a.id), 'fictif B');
const E = [L.fictifEchantillon(d, R, L.fictifDe(d, fA.id)), L.fictifEchantillon(d, R, L.fictifDe(d, fB.id))];
const s0 = ok(L.degSave(d, { date: J, etape: 'assemblage', genre: 'fiche', fiche: 'rapide', titre: 'Choix fictif 0.120', choix: true, echantillons: E, degustateurs: [{ nom: 'Alice Fictive' }, { nom: 'Bruno Fictif' }], animateurId: a.id }, null, a.id), 'séance');
const s = L.degDe(d, s0.id); const [e1, e2] = s.echantillons.map((x) => x.id); const [g1, g2] = s.degustateurs.map((x) => x.id);
ok(L.degEvalSave(d, s.id, { echantillonId: e1, degustateurId: g1, note: '16', decision: 'retenu' }, a.id), 'f1'); ok(L.degEvalSave(d, s.id, { echantillonId: e2, degustateurId: g1, note: '13', decision: 'a_revoir' }, a.id), 'f2');
ok(L.degEvalSave(d, s.id, { echantillonId: e1, degustateurId: g2, note: '15', decision: 'retenu' }, a.id), 'f3'); ok(L.degEvalSave(d, s.id, { echantillonId: e2, degustateurId: g2, note: '14', decision: 'ecarte' }, a.id), 'f4');
ok(L.degChoixRang(d, s.id, g1, [e1, e2]), 'r1'); ok(L.degChoixRang(d, s.id, g2, [e1, e2]), 'r2');
ok(L.degCloturer(d, s.id, 'Essai A préféré', a.id), 'clôture');
ok(L.degDecider(d, s.id, e1, 'Préféré du jury fictif', a.id), 'décision');
ok(L.fictifPlanifier(d, fA.id, J), 'plan');
const t2 = ok(L.degTourSuivant(d, s.id, [e1, e2], a.id, J), 'tour 2');
const s3 = ok(L.degSave(d, { date: J, etape: 'vin_clair', genre: 'fiche', fiche: 'complete', titre: 'Nuancier fictif 0.120', echantillons: [{ libelle: 'Échantillon fictif', couleur: 'blanc' }], degustateurs: [{ nom: 'Denis Fictif' }], animateurId: a.id }, null, a.id), 'séance nuancier');
const x3 = L.degDe(d, s3.id); ok(L.degEvalSave(d, x3.id, { echantillonId: x3.echantillons[0].id, degustateurId: x3.degustateurs[0].id, famille: 'rose', valeurs: { teinte: 3, intensiteCouleur: 1 }, note: '15' }, a.id), 'fiche rosé');
const fin = L.normalizeDb(d); L.syncConfig(fin); fin.meta.version = L.APP_VERSION; fin.meta.modifLe = '2026-12-15T23:59:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.120.0-alpha.1-choix.json');
fs.writeFileSync(out, JSON.stringify(fin));
console.log(L.APP_VERSION, '→', out, '| séance', s.id, '| tour 2', t2.id, '| fictifs', fA.id, fB.id);
