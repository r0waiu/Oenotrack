// Base de test 0.97.0-alpha.1 (données fictives) : la base 0.96.0-alpha.1 « formulaires » ouverte par cette version, avec le module
// Dégustation — une dégustation de vins clairs à l'aveugle (deux vins de la cave, deux dégustateurs, quatre fiches, clôturée), un essai
// triangulaire d'assemblage (douze réponses, huit justes), un classement d'essais de dosage (trois échantillons, quatre dégustateurs),
// les réglages (étape « Moûts à la réception » et critère « Amertume » retirés) ; le type de contenant « Belon » ajouté une fois.
// → test/fixtures/base-0.97.0-alpha.1-degustation.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, getR, degSave, degDe, degEvalSave, degEssaiReponse, degClassementRang, degCloturer, degReglageSet, degEchantillonsProposes, degResultats };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.96.0-alpha.1-formulaires.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
const R = L.getR(d); const P = L.degEchantillonsProposes(d, R, 'vin_clair').filter((e) => e.lotId).slice(0, 2);
if (P.length < 2) throw new Error('deux vins de la cave attendus');
// 1. vins clairs, à l'aveugle, deux dégustateurs fictifs, quatre fiches, clôturée
{ const r = ok(L.degSave(d, { date: '2026-12-14', heure: '10:30', etape: 'vin_clair', genre: 'fiche', titre: 'Vins clairs fictifs', aveugle: true, fiche: 'complete', echantillons: P, degustateurs: [{ nom: 'Alix Fictive' }, { nom: 'Bruno Fictif' }] }, null, null), 'dégustation');
  const g = L.degDe(d, r.id); let i = 0;
  for (const dg of g.degustateurs) for (const e of g.echantillons) { i += 1;
    ok(L.degEvalSave(d, g.id, { echantillonId: e.id, degustateurId: dg.id, valeurs: { intensiteNez: 1 + (i % 2), acidite: 1 + (i % 3) }, aromes: i % 2 ? ['agrumes:Citron', 'fleurs:Fleurs blanches'] : ['fruits_blancs:Poire'], defauts: i === 4 ? ['reduit:Allumette'] : [],
      notes: { oeil: 2.5, nez: 4 + (i % 2), bouche: 5 + (i % 3), harmonie: 2 }, commentaire: `Fiche fictive ${i}`, decision: i === 4 ? 'a_revoir' : 'retenu' }), `fiche ${i}`); }
  ok(L.degCloturer(d, g.id, 'Conclusion fictive : les deux vins sont retenus pour l’assemblage.'), 'clôture'); }
// 2. essai triangulaire d'assemblage : douze réponses, huit justes
{ const r = ok(L.degSave(d, { date: '2026-12-15', etape: 'assemblage', genre: 'essai', titre: 'Essai A / B fictif', echantillons: [{ libelle: 'Assemblage fictif A', kind: 'essai', composition: '60 % cuve 1, 40 % cuve 2' }, { libelle: 'Assemblage fictif B', kind: 'essai', composition: '50 % cuve 1, 50 % cuve 2' }],
    degustateurs: Array.from({ length: 12 }, (_, k) => ({ nom: `Juge fictif ${k + 1}` })), essai: { type: 'triangulaire', alpha: 0.05 } }, null, null), 'essai');
  const g = L.degDe(d, r.id); g.degustateurs.forEach((dg, k) => ok(L.degEssaiReponse(d, g.id, dg.id, { correct: k < 8 }), `réponse ${k}`)); }
// 3. classement d'essais de dosage : trois échantillons, quatre dégustateurs
{ const r = ok(L.degSave(d, { date: '2026-12-16', etape: 'dosage', genre: 'classement', titre: 'Dosages fictifs', echantillons: [{ libelle: 'Dosage 4 g/L (fictif)', kind: 'essai' }, { libelle: 'Dosage 6 g/L (fictif)', kind: 'essai' }, { libelle: 'Dosage 8 g/L (fictif)', kind: 'essai' }],
    degustateurs: ['A', 'B', 'C', 'D'].map((x) => ({ nom: `Dégustateur fictif ${x}` })), classement: { critere: 'Du moins sucré au plus sucré' } }, null, null), 'classement');
  const g = L.degDe(d, r.id); const E = g.echantillons.map((e) => e.id);
  [[0, 1, 2], [0, 1, 2], [1, 0, 2], [0, 1, 2]].forEach((o, k) => ok(L.degClassementRang(d, g.id, g.degustateurs[k].id, o.map((i) => E[i])), `rang ${k}`)); }
ok(L.degReglageSet(d, { etapesOff: ['mout'], criteresOff: ['amertume'] }, null), 'réglages');
d.meta.modifLe = '2026-12-16T09:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.97.0-alpha.1-degustation.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out, (d.degustations || []).length, 'dégustations', d.degustations.map((g) => `${g.numero} ${g.genre} ${g.statut}`).join(' · '), JSON.stringify(d.settings.typeBelon097), JSON.stringify(d.settings.degustation));
