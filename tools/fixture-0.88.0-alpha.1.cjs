// Base de test 0.88.0-alpha.1 (données fictives) : la base 0.87.0-alpha.1 « supprimes » ouverte par cette version, avec le lot 4 de l'audit
// complet — lot réparti dans deux cuves dont une seule est sulfitée, tirage en deux formats (bouteilles et magnums), liqueur d'expédition
// faite avec une taille, dégorgement de magnums (format), dégorgement sans liqueur avec un intrant, casse sur lattes, ouillage d'un fût
// avec un autre lot, mise en carton avec destinataire. → test/fixtures/base-0.88.0-alpha.1-volumes.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, opSave, replay, repriseMultiSave, so2Teneur, clone, campOf, APP_VERSION };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.87.0-alpha.1-supprimes.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const camp = d.campagnes.filter((c) => !c.figee).sort((a, b) => (a.debut < b.debut ? 1 : -1))[0]; const an = camp.debut.slice(0, 4);
const J = (n) => { const x = new Date(`${camp.debut}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const c0 = d.contenants.find((c) => c.type !== 'fut' && !/f[uû]t|barrique/i.test(c.typeId || ''));
[1, 2, 3, 4, 5].forEach((i) => d.contenants.push({ ...L.clone(c0), id: `c88-${i}`, nom: `Cuve F88-${i}`, volMax: 5000, statut: 'actif' }));
d.contenants.push({ ...L.clone(c0), id: 'f88-1', nom: 'Fût F88', volMax: 228, type: 'fut', statut: 'actif' });
const S = (x, ...a) => { const r = L.opSave(d, x, ...a); if (!r.ok) throw new Error(`${x.type} : ${r.msg}`); return r; };
const lot = (code) => ({ code, designation: code, millesime: an, type: 'vin_clair', qualifId: 'conv', cepages: {}, crus: {} });
const P = (cid) => Object.values(L.replay(d).portions).find((p) => p.contenantId === cid && p.vol > 0.5);
{ const r = L.repriseMultiSave(d, { type: 'reprise', date: J(60), contenantId: 'c88-1', volL: 2050, couleur: 'blanc', lotSpec: lot('VB88') }, [{ contenantId: 'c88-2', volL: 2050 }], false, {}); if (!r.ok) throw new Error(r.msg); }
S({ type: 'reprise', date: J(60), contenantId: 'c88-3', volL: 500, couleur: 'blanc', lotSpec: lot('TA88') });
S({ type: 'reprise', date: J(60), contenantId: 'f88-1', volL: 220, couleur: 'blanc', lotSpec: lot('FU88') });
S({ type: 'reprise', date: J(60), contenantId: 'c88-4', volL: 300, couleur: 'blanc', lotSpec: lot('OU88') });
const so = d.produits.find((p) => L.so2Teneur(p) != null); const arr = d.arrivages.find((a) => a.produitId === so.id);
const t = L.so2Teneur(so); const q50 = Math.round(50 * 2050 / (t * 1000) * 100) / 100; // 50 mg/L dans la seule cuve F88-1
S({ type: 'intrant', sousType: 'sulfitage', date: J(61), portionId: P('c88-1').id, lignes: [{ produitId: so.id, arrivageId: arr.id, qty: q50 }], prepUses: [] });
const tir = S({ type: 'tirage', date: J(70), sources: [{ portionId: P('c88-1').id, lotId: P('c88-1').lotId, volL: 1050 }], prepUses: [], lignes: [], nbBouteilles: 1200, volBouteilleL: 0.875, formats: [{ format: 'bouteille', nb: 1000, L: 0.75 }, { format: 'magnum', nb: 200, L: 1.5 }], lotSpec: { code: 'T88', designation: 'T88', millesime: an } });
const prep = S({ type: 'preparation', date: J(71), ptype: 'liqueur_exp', qualifId: 'conv', code: 'LE88', volL: 60, sourcePortionId: P('c88-3').id, sourceVolL: 30, lignes: [] });
const dM = S({ type: 'degorgement', date: J(90), sourceLotId: tir.op.lotId, nb: 200, format: 'magnum', volBouteilleL: 1.5, prepUses: [{ prepId: prep.op.prepId, volL: 3 }], lignes: [], lotFiniSpec: { code: 'LF88-M', designation: 'Magnums fictifs' } });
S({ type: 'degorgement', date: J(91), sourceLotId: tir.op.lotId, nb: 100, format: 'bouteille', volBouteilleL: 0.75, prepUses: [], lignes: [{ produitId: so.id, arrivageId: arr.id, qty: Math.round(10 * 75 / (t * 1000) * 1000) / 1000 }], lotFiniSpec: { code: 'LF88-Z', designation: 'Zéro dosage fictif' } });
S({ type: 'casse', sousType: 'casse_lattes', date: J(92), sourceLotId: tir.op.lotId, nb: 12, format: 'bouteille', motif: 'remuage' });
S({ type: 'transfert', sousType: 'ouillage', date: J(93), portionId: P('c88-4').id, volL: 5, destId: 'f88-1', pertes: [], lignes: [] });
d.habillages = [...(d.habillages || []), { id: 'hab88', type: 'carton', date: J(95), source: { type: 'fini', id: dM.op.lotFiniId }, nb: 60, nbCartons: 10, parCarton: 6, destinataire: 'Caviste Fictif 88', ref: 'DAE-88-FICTIF', code: 'EXP88' }];
d.meta.modifLe = `${J(95)}T10:00:00Z`;
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.88.0-alpha.1-volumes.json'), JSON.stringify(d));
console.log('base-0.88.0-alpha.1-volumes.json :', L.APP_VERSION, '· campagne', camp.nom, '· opérations', d.ops.length, '· SO₂', so.nom, q50, so.unite);
