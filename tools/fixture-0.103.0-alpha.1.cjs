// Base de test 0.103.0-alpha.1 (données fictives) : la base 0.102.0-alpha.1 « mouvements » ouverte par cette version, avec la première
// partie du lot 6 de l'audit des opérations — emplacements de cave (cave, série de travées, caisse-palette), tirage rangé par un
// déplacement, remuage partiel vers une travée, dégorgement des bouteilles sur pointes, prélèvement et vente sur lattes, poignettage
// de deux lots en une saisie, remise en cercle (bouteilles sur pointes et dégorgées) et sa déclaration préalable déposée.
// → test/fixtures/base-0.103.0-alpha.1-bouteilles.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, opSave, replay, clone, APP_VERSION, opsGroupeEnregistrer, groupeNouvelId, emplacementSave, emplacementsCreerSerie, emplacementChemin, emplacementsOccupation, btMultiAction, remiseSave, remiseCodeDefaut, remiseSources, declRemiseLignes, declRemiseSave, declRemiseDeposer, docExpSet, contName, btTasTexte };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.102.0-alpha.1-mouvements.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const camp = d.campagnes.filter((c) => !c.figee).sort((a, b) => (a.debut < b.debut ? 1 : -1))[0];
const J = (n) => { const x = new Date(`${camp.debut}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const ok = (r, quoi) => { if (!r || !r.ok) throw new Error(`${quoi} : ${r && r.msg}`); return r; };
const S = (x, ...a) => ok(L.opSave(d, x, ...a), x.sousType || x.type);
const lotDe = (code) => Object.values(L.replay(d).lots).find((l) => l.code === code);
const t26 = lotDe('T26-01').id; const t88 = lotDe('T88').id;
// emplacements : une cave, trois travées de 5 000 bouteilles, une caisse-palette
const site = d.sites[0].id;
const cave = ok(L.emplacementSave(d, { nom: 'Cave F103', siteId: site, genre: 'cave' }), 'cave').id;
const serie = ok(L.emplacementsCreerSerie(d, { parentId: cave, prefixe: 'Travée ', de: 1, a: 3, chiffres: 2, genre: 'travee', capacite: 5000 }), 'série'); const [tr1, tr2] = serie.ids;
const caisse = ok(L.emplacementSave(d, { nom: 'Caisse-palette P1', parentId: cave, genre: 'caisse', capacite: 500 }), 'caisse').id;
// 1. le lot T26-01 (6 900 bouteilles tirées) est rangé dans la travée 01
S({ type: 'etape', sousType: 'deplacement_bouteilles', date: J(310), lotId: t26, versPlace: tr1 });
// 2. remuage partiel : 2 000 bouteilles passent sur pointes, dans la travée 02
S({ type: 'etape', sousType: 'remuage', date: J(311), lotId: t26, newStade: 'sur_pointes', nb: 2000, dePlace: tr1, versPlace: tr2 });
// 3. poignettage de deux lots en une saisie (le stade ne change pas)
{ const r = L.opsGroupeEnregistrer(d, L.groupeNouvelId(d), [{ lotId: t26, nb: 1000, deStade: 'tire' }, { lotId: t88 }].map((x) => ({ spec: { type: 'etape', sousType: 'poignettage', date: J(312), ...x, groupe: { action: L.btMultiAction('poignettage') } } })), [], {}); ok(r, 'poignettage de deux lots'); }
// 4. dégorgement de 1 200 bouteilles sur pointes
S({ type: 'degorgement', date: J(313), sourceLotId: t26, nb: 1200, prepUses: [], lignes: [], lotFiniSpec: { code: 'LF103-A', designation: 'Brut fictif 103' } });
// 5. prélèvement de 6 bouteilles (dégustation) et vente de 300 bouteilles sur lattes
S({ type: 'casse', sousType: 'prelevement_bouteilles', date: J(314), sourceLotId: t26, nb: 6, deStade: 'tire', sortie: { nature: 'prelevement' }, motif: 'Dégustation fictive' });
S({ type: 'casse', sousType: 'vente_lattes', date: J(314), sourceLotId: t88, nb: 300, sortie: { nature: 'vente', ref: 'DAE-F103-1' }, motif: 'Cession fictive' });
// 6. remise en cercle : 400 bouteilles sur pointes et 200 bouteilles dégorgées, 440 L obtenus ; déclaration préalable déposée
const fini = d.lotsFinis.find((f) => f.code === 'LF103-A');
const c0 = d.contenants.find((c) => c.id === 'c102-a'); d.contenants.push({ ...L.clone(c0), id: 'c103-rc', nom: 'Cuve F103-RC', volMax: 1000, statut: 'actif' });
const sources = [{ kind: 'tirage', lotId: t26, nb: '400', deStade: 'sur_pointes' }, { kind: 'fini', finiId: fini.id, nb: '200' }];
const rem = ok(L.remiseSave(d, { date: J(316), contenantId: 'c103-rc', volL: '440', code: L.remiseCodeDefaut(d, J(316)), sources }), 'remise en cercle');
const opRem = d.ops.find((o) => o.id === rem.op.id);
ok(L.docExpSet(d, 'remiseCercle', true, ((d.utilisateurs || [])[0] || {}).id || ''), 'document expérimental');
const lignes = L.declRemiseLignes(d, L.replay(d), L.remiseSources(opRem));
const decl = ok(L.declRemiseSave(d, { dateOperation: J(316), volPrevuHL: '4,4', lignes, declarant: { nom: 'Domaine fictif F103', adresse: '1 rue de l’Exemple, 51000 Fictive', evv: '5100000000', civc: '00000' }, faitA: 'Fictive', signataire: 'A. Exemple', qualiteSignataire: 'gérant', date: '2026-12-08', opId: opRem.id }), 'déclaration');
ok(L.declRemiseDeposer(d, decl.id, { deposeLe: '2026-12-09', reference: 'AR-F103' }), 'dépôt');
opRem.remise.declarationId = decl.id;
d.meta = d.meta || {}; d.meta.modifLe = `${J(316)}T10:00:00Z`;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.103.0-alpha.1-bouteilles.json');
fs.writeFileSync(out, JSON.stringify(d));
const R = L.replay(d);
console.log(L.APP_VERSION, '→', out);
[t26, t88].forEach((id) => console.log(' ', R.lots[id].code, R.lots[id].stade, R.tir[id].nb, JSON.stringify(R.tir[id].tas), JSON.stringify(R.tir[id].sortis || {}), 'remis', R.tir[id].remis || 0));
const lr = R.lots[opRem.lotId]; console.log('  remise :', lr.code, lr.type, lr.stade, R.lotVol[opRem.lotId], 'parents', (lr.parentIds || []).map((x) => R.lots[x].code).join('+'), '| finisRemis', JSON.stringify(R.finisRemis), '| déclaration', d.declarationsRemise.map((x) => `${x.numero}/${x.statut}`).join(','));
console.log('  emplacements :', d.emplacements.map((e) => L.emplacementChemin(d, e.id)).join(' | '), '| avertissements', Object.keys(R.warn).filter((k) => d.ops.slice(-9).some((o) => o.id === k)).length);
