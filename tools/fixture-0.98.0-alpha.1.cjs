// Base de test 0.98.0-alpha.1 (données fictives) : la base 0.97.0-alpha.1 « dégustation » ouverte par cette version, avec trois
// assemblages fictifs — « Essai fictif A » (trois lots saisis en mL d'éprouvette, 10 hL à assembler dans une cuve, plan des mouvements
// ajouté aux opérations à réaliser), « Essai fictif B » (deux lots en pourcentages, 1 hL, un lot partagé avec A : volumes réservés),
// « Essai fictif C » (écarté) —, une dégustation des essais A et B (recettes figées, deux dégustateurs, quatre fiches) et un classement
// d'essais de dosage (trois doses en g/L, titre de la liqueur). → test/fixtures/base-0.98.0-alpha.1-fictifs.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, getR, fictifLots, fictifSave, fictifDe, fictifStatut, fictifPlan, fictifPlanifier, fictifCalcul, fictifEchantillon, remplirPlace, degSave, degDe, degEvalSave, degClassementRang };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.97.0-alpha.1-degustation.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
let R = L.getR(d); const lots = L.fictifLots(d, R).filter((x) => x.stockL >= 250);
const sites = [...new Set(lots.map((x) => x.portions[0].siteId))]; if (sites.length < 2) throw new Error('des lots sur deux sites attendus');
// cuve d'assemblage : la cuve vide la plus grande ; lots : deux du site de la cuve, un d'un autre site
const vides = d.contenants.filter((c) => c.statut !== 'archive').map((c) => ({ c, p: L.remplirPlace(d, R, c.id, 0) })).filter((x) => x.p.contenu < 1 && x.p.cap >= 2000).sort((a, b) => b.p.cap - a.p.cap);
if (!vides.length) throw new Error('une cuve vide attendue'); const dest = vides[0].c;
const ici = lots.filter((x) => x.portions[0].siteId === dest.siteId); const ailleurs = lots.filter((x) => x.portions[0].siteId !== dest.siteId);
if (ici.length < 2 || !ailleurs.length) throw new Error(`lots : ${ici.length} sur le site de la cuve, ${ailleurs.length} ailleurs`);
const [l1, l2] = ici; const l3 = ailleurs[0];
const a = ok(L.fictifSave(d, { nom: 'Essai fictif A', date: '2026-12-17', saisie: 'ml', parts: [{ lotId: l1.lotId, ml: '60' }, { lotId: l3.lotId, ml: '20' }, { lotId: l2.lotId, ml: '20' }], volL: '1000', destId: dest.id, formatL: 0.75, notes: 'Essai fictif : base du brut sans année.' }, null, null), 'essai A');
const b = ok(L.fictifSave(d, { nom: 'Essai fictif B', date: '2026-12-17', saisie: 'pct', parts: [{ lotId: l3.lotId, pct: '50' }, { lotId: l2.lotId, pct: '50' }], volL: '100', formatL: 1.5 }, null, null), 'essai B');
const c = ok(L.fictifSave(d, { nom: 'Essai fictif C', date: '2026-12-17', saisie: 'pct', parts: [{ lotId: l1.lotId, pct: '70' }, { lotId: l2.lotId, pct: '30' }] }, null, null), 'essai C');
ok(L.fictifStatut(d, c.id, 'ecarte'), 'essai C écarté');
ok(L.fictifPlanifier(d, a.id, '2026-12-18'), 'plan de A');
// dégustation des essais A et B : deux dégustateurs fictifs, quatre fiches
R = L.getR(d); const ech = (id) => { const e = L.fictifEchantillon(d, R, L.fictifDe(d, id)); return { kind: e.kind, fictifId: e.fictifId, libelle: e.libelle, couleur: e.couleur, composition: e.composition }; };
{ const r = ok(L.degSave(d, { date: '2026-12-18', etape: 'assemblage', genre: 'fiche', titre: 'Essais fictifs A et B', fiche: 'rapide', echantillons: [ech(a.id), ech(b.id)], degustateurs: [{ nom: 'Alix Fictive' }, { nom: 'Bruno Fictif' }] }, null, null), 'dégustation des essais');
  const g = L.degDe(d, r.id); let i = 0; for (const dg of g.degustateurs) for (const e of g.echantillons) { i += 1; ok(L.degEvalSave(d, g.id, { echantillonId: e.id, degustateurId: dg.id, valeurs: {}, aromes: [], defauts: [], note: 13 + i, commentaire: `Fiche fictive ${i}`, decision: e.id === g.echantillons[0].id ? 'retenu' : 'a_revoir' }), `fiche ${i}`); } }
// classement d'essais de dosage : trois doses, titre de la liqueur
{ const r = ok(L.degSave(d, { date: '2026-12-18', etape: 'dosage', genre: 'classement', titre: 'Doses fictives', echantillons: [{ libelle: 'Essai fictif · 0 g/L', kind: 'essai', effervescent: true, dosage: { gL: '0' } }, { libelle: 'Essai fictif · 9 g/L', kind: 'essai', effervescent: true, dosage: { gL: '9', titre: '700' } }, { libelle: 'Essai fictif · 4,5 g/L', kind: 'essai', effervescent: true, dosage: { gL: '4,5', titre: '700' } }],
    degustateurs: ['A', 'B', 'C'].map((x) => ({ nom: `Dégustateur fictif ${x}` })), classement: { critere: 'Du moins dosé au plus dosé' } }, null, null), 'classement des doses');
  const g = L.degDe(d, r.id); const E = g.echantillons.map((e) => e.id); [[0, 2, 1], [0, 2, 1], [2, 0, 1]].forEach((o, k) => ok(L.degClassementRang(d, g.id, g.degustateurs[k].id, o.map((i) => E[i])), `rang ${k}`)); }
// dates d'écriture fixées (fichier reproductible)
d.assemblagesFictifs.forEach((f) => { f.le = '2026-12-17T09:00:00.000Z'; f.maj = '2026-12-17T09:00:00.000Z'; }); d.degustations.slice(-2).forEach((g) => { g.le = '2026-12-18T09:00:00.000Z'; g.maj = '2026-12-18T09:00:00.000Z'; (g.evaluations || []).forEach((v) => { v.le = '2026-12-18T09:30:00.000Z'; }); });
(d.previsions || []).filter((p) => p.fictif).forEach((p) => { ['le', 'creeLe', 'maj'].forEach((k) => { if (p[k]) p[k] = '2026-12-17T09:10:00.000Z'; }); });
d.meta.modifLe = '2026-12-18T10:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.98.0-alpha.1-fictifs.json');
fs.writeFileSync(out, JSON.stringify(d));
const pl = L.fictifPlan(d, L.getR(d), L.fictifDe(d, a.id)); const ca = L.fictifCalcul(d, L.getR(d), L.fictifDe(d, a.id));
console.log(L.APP_VERSION, '→', out, d.assemblagesFictifs.map((f) => `${f.numero} ${f.nom} ${f.statut} ${f.volL || '-'}`).join(' · '), '| cuve', dest.nom, '| lots', [l1, l3, l2].map((x) => `${x.code}@${x.portions[0].siteId}:${x.stockL}:${x.qualif}`).join(' '), '| plan', pl.etapes.map((e) => e.type).join(' '), '| réalisable', ca.realisableL, ca.bouteillesMax, '| prévisions', d.previsions.filter((p) => p.fictif).length, '| dégustations', d.degustations.length, Object.keys(d.previsions.find((p) => p.fictif)).join(','));
