// Base de test 0.102.0-alpha.1 (données fictives) : la base 0.101.0-alpha.1 « impression » ouverte par cette version, avec le lot 4 de
// l'audit des opérations — soutirage d'une cuve vers deux fûts et une cuve en une saisie (lies récupérées dans une cuve à lies), second
// soutirage dont les lies rejoignent le même lot de lies, filtration qui envoie une partie du vin dans une cuve occupée (transfert lié,
// réunion au versement), assemblage réparti dans deux cuves. → test/fixtures/base-0.102.0-alpha.1-mouvements.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, opSave, replay, clone, APP_VERSION, opsGroupeEnregistrer, groupeNouvelId, mouvReunionSpecs, mouvAction, liesDe, contName };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.101.0-alpha.1-impression.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const camp = d.campagnes.filter((c) => !c.figee).sort((a, b) => (a.debut < b.debut ? 1 : -1))[0]; const an = camp.debut.slice(0, 4);
const J = (n) => { const x = new Date(`${camp.debut}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const c0 = d.contenants.find((c) => c.type !== 'fut' && !/f[uû]t|barrique/i.test(c.typeId || ''));
const cuve = (id, nom, volMax) => d.contenants.push({ ...L.clone(c0), id, nom, volMax, statut: 'actif' });
cuve('c102-a', 'Cuve F102-A', 5000); cuve('c102-b', 'Cuve F102-B', 3000); cuve('c102-c', 'Cuve F102-C', 2500); cuve('c102-d', 'Cuve F102-D', 4000); cuve('c102-e', 'Cuve F102-E', 2500); cuve('c102-lies', 'Cuve à lies F102', 1000);
[1, 2].forEach((i) => d.contenants.push({ ...L.clone(c0), id: `f102-${i}`, nom: `Fût F102-${i}`, volMax: 228, type: 'fut', statut: 'actif' }));
const S = (x, ...a) => { const r = L.opSave(d, x, ...a); if (!r.ok) throw new Error(`${x.type} : ${r.msg}`); return r; };
const lot = (code) => ({ code, designation: code, millesime: an, type: 'vin_clair', qualifId: 'conv', cepages: {}, crus: {} });
const P = (cid) => Object.values(L.replay(d).portions).find((p) => p.contenantId === cid && p.vol > 0.5);
// deux vins fictifs
S({ type: 'reprise', date: J(305), contenantId: 'c102-a', volL: 3000, couleur: 'blanc', lotSpec: lot('VB102-1') });
S({ type: 'reprise', date: J(305), contenantId: 'c102-c', volL: 1000, couleur: 'blanc', lotSpec: lot('VB102-2') });
// 1. soutirage de la cuve A vers deux fûts et la cuve B, en une saisie ; 44 L de lies récupérés dans la cuve à lies (dernier mouvement)
{ const pa = P('c102-a').id; const com = { type: 'soutirage', date: J(306), portionId: pa, lignes: [], reunion: { defaut: 'reunir' } };
  const specs = L.mouvReunionSpecs([{ ...com, volL: 228, destId: 'f102-1', pertes: [] }, { ...com, volL: 228, destId: 'f102-2', pertes: [] }, { ...com, volL: 2544, destId: 'c102-b', pertes: [{ typeId: 'lies', volL: 44, recupId: 'c102-lies' }] }]);
  const r = L.opsGroupeEnregistrer(d, L.groupeNouvelId(d), specs.map((s) => ({ spec: { ...s, groupe: { action: L.mouvAction('soutirage', 'soutirage') } } })), [], {}); if (!r.ok) throw new Error(`soutirage en plusieurs mouvements : ${r.msg}`); }
// 2. second soutirage (autre lot) : ses lies rejoignent le lot de lies de la cuve à lies ; il reste 0 dans la cuve C
S({ type: 'soutirage', date: J(307), portionId: P('c102-c').id, volL: 1000, destId: 'c102-e', pertes: [{ typeId: 'lies', volL: 20, recupId: 'c102-lies' }], lignes: [], reunion: { defaut: 'reunir' } });
// 3. filtration de la cuve B : 10 L de pertes, 1 000 L envoyés dans la cuve E (occupée par l'autre lot : réunion au versement)
const filt = S({ type: 'filtration', date: J(308), portionId: P('c102-b').id, methodeId: (d.lists.methodesFiltration[0] || {}).id, equipementIds: [], lignes: [], pertes: [{ typeId: 'lies', volL: 10 }], envoi: { destId: 'c102-e', volL: 1000 }, reunion: { defaut: 'reunir' } });
// 4. assemblage du reste de la cuve B et d'un fût, réparti entre la cuve D (le reste) et la cuve C
const ass = S({ type: 'assemblage', date: J(309), sources: [{ portionId: P('c102-b').id, lotId: P('c102-b').lotId, volL: 1490 }, { portionId: P('f102-1').id, lotId: P('f102-1').lotId, volL: 228 }], destId: 'c102-d', repartition: [{ destId: 'c102-c', volL: 700 }], pertes: [], lignes: [], lotSpec: { code: 'AS102-1', designation: 'Assemblage fictif réparti', millesime: an, type: 'assemblage' } });
d.meta = d.meta || {}; d.meta.modifLe = `${J(309)}T10:00:00Z`;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.102.0-alpha.1-mouvements.json');
fs.writeFileSync(out, JSON.stringify(d));
const R = L.replay(d); const etat = (cid) => Object.values(R.portions).filter((p) => p.contenantId === cid && p.vol > 0.5).map((p) => `${R.lots[p.lotId].code}:${p.vol}`).join(' + ') || 'vide';
console.log(L.APP_VERSION, '→', out);
['c102-a', 'c102-b', 'c102-c', 'c102-d', 'c102-e', 'c102-lies', 'f102-1', 'f102-2'].forEach((c) => console.log(' ', L.contName(d, c), ':', etat(c)));
console.log('  liées :', d.ops.filter((o) => o.lie).map((o) => `${o.type}/${o.lie.pour}/${o.volL}`).join(', '), '| filtration', L.liesDe(d, filt.op.id).length, '| assemblage', L.liesDe(d, ass.op.id).length, '| avertissements', Object.keys(R.warn).filter((k) => d.ops.find((o) => o.id === k && o.date >= J(305))).map((k) => R.warn[k].join(' / ')).join(' || ') || 'aucun');
