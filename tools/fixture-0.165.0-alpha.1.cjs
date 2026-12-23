// Base de test 0.165.0-alpha.1 (données fictives) : la base de test de la 0.164.0-alpha.1 avec la fin de chaîne des flacons :
// - LF165-A (2 000 bouteilles, 8 g/L) habillé (1 500), mis en carton par 6 (900 sans destinataire, puis 480 expédiés ; 300 expédiés à leur date) ;
// - 12 flacons habillés prélevés, un écart d'inventaire de 6 flacons sur des cartons ;
// - 90 bouteilles transvasées en magnums et versées dans LF165-A (même lot de tirage, même dosage) ;
// - une réception de deux lots en une saisie ; une remise en cercle et des lies récupérées codées par leur règle. Dates fixes.
// → test/fixtures/base-0.165.0-alpha.1-flacons.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, opSave, replay, getR, clone, APP_VERSION, habillageSave, habExpedier, habStock, habInventaireCle, btInventaireEnregistrer, transvasageSpec, receptionLotsSave, codifVersionSet, remiseSave, codifCtxRemise, codifGenerer, codifTrace };')({});
const LE = '2026-12-23T18:00:00.000Z'; const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; };
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.164.0-alpha.1-plans.json'), 'utf8'))); L.syncConfig(d); const avant = L.clone(d);
const S = (x, ...a) => ok(L.opSave(d, x, ...a), x.sousType || x.type).op; const R = () => L.replay(L.clone(d));
const t24 = Object.values(R().lots).find((l) => l.code === 'T24-01').id;
// 1. dégorgement de 2 000 bouteilles, habillage, cartons, expéditions
const deg = S({ type: 'degorgement', date: '2026-12-01', sourceLotId: t24, nb: 2000, prepUses: [], lignes: [], lotFiniSpec: { code: 'LF165-A', designation: 'Brut fictif 165', dosageGL: 8 } }); const fini = deg.lotFiniId;
const H = (x, q) => ok(L.habillageSave(d, x, null, {}), q).id;
const hab = H({ type: 'habillage', date: '2026-12-03', source: { type: 'fini', id: fini }, nb: 1500, code: 'HB165-1', designation: 'Étiquette fictive' }, 'habillage');
const ct1 = H({ type: 'carton', date: '2026-12-04', source: { type: 'habillage', id: hab }, nb: 900, nbCartons: 150, parCarton: 6, code: 'CT165-1' }, 'carton en stock');
H({ type: 'carton', date: '2026-12-05', source: { type: 'habillage', id: hab }, nb: 300, nbCartons: 50, parCarton: 6, code: 'CT165-2', destinataire: 'Caviste fictif 165', ref: 'BL-165-2' }, 'carton expédié');
ok(L.habExpedier(d, [ct1], { date: '2026-12-08', destinataire: 'Restaurant fictif 165', ref: 'BL-165-3', nb: 480 }, { maintenant: LE }), 'expédition');
// 2. prélèvement de flacons habillés, inventaire d'une mise en carton
S({ type: 'casse', sousType: 'prelevement_bouteilles', date: '2026-12-09', finiId: fini, habId: hab, sourceLotId: '', nb: 12, format: 'bouteille', sortie: { nature: 'prelevement' }, motif: 'Dégustation fictive 165' });
ok(L.btInventaireEnregistrer(d, { date: '2026-12-10', comptes: { [L.habInventaireCle(ct1)]: { cartons: '69', unites: '0' } } }), 'inventaire');
// 3. transvasage versé dans LF165-A
const ts = L.transvasageSpec({ formats: [{ format: 'magnum', nb: '44' }], heure: '09:00', tempC: '4', pressionBar: '6', gaz: 'azote' }, 90 * 0.75, 0); if (ts.msg) throw new Error(ts.msg);
S({ type: 'degorgement', sousType: 'transvasage', date: '2026-12-11', sourceLotId: t24, nb: 90, prepUses: [], lignes: [], versFiniId: fini, versFiniSpec: { code: 'LF165-A', designation: 'Brut fictif 165', dosageGL: 8 }, transvasage: ts.transvasage });
// 4. réception de deux lots en une saisie
const rec = (code, mill, flacons, fi) => ({ type: 'reprise', sousType: 'entree_vin', origine: 'achat', apporteurId: 'apt6', date: '2026-12-12', notes: 'Bon fictif 165', volL: 0, nbBouteilles: flacons.filter((x) => x.etat === 'lattes').reduce((s, x) => s + x.nb, 0), flacons, ...(fi ? { fini: fi } : {}), lotSpec: { code, designation: `${code} (fictif)`, millesime: mill, type: 'cuvee_tirage', qualifId: 'conv', cepages: { chard: 100 }, crus: {}, echelle: '' } });
ok(L.receptionLotsSave(d, [rec('RF165-1', '2022', [{ format: 'bouteille', nb: 600, L: 0.75, etat: 'lattes' }]), rec('RF165-2', '2021', [{ format: 'magnum', nb: 120, L: 1.5, etat: 'degorges' }], { dosageGL: 6 })], {}), 'réception');
// 5. règles des remises en cercle et des lies, une saisie de chaque
[['remise', 'CER'], ['lies', 'LIE']].forEach(([st, t]) => ok(L.codifVersionSet(d, st, { des: '2026-12-01', briques: [{ id: `b165${st}1`, type: 'texte', valeur: t }, { id: `b165${st}2`, type: 'date', champ: 'annee', chiffres: 2 }, { id: `b165${st}3`, type: 'sep', valeur: '-' }, { id: `b165${st}4`, type: 'compteur', largeur: 2, raz: 'annee' }] }, { le: LE }), `règle ${st}`));
{ const sources = [{ kind: 'fini', finiId: fini, nb: '100' }]; const g = L.codifGenerer(d, 'remise', L.codifCtxRemise(d, R(), { date: '2026-12-14', contenantId: 'ct19', sources }, null)); if (!g.ok) throw new Error(g.msg);
  ok(L.remiseSave(d, { date: '2026-12-14', contenantId: 'ct19', volL: '74', code: g.code, codif: L.codifTrace(g, g.code, {}), sources }), 'remise en cercle'); }
S({ type: 'reprise', origine: 'depart', date: '2026-12-15', contenantId: 'ct23', volL: 3000, couleur: 'blanc', lotSpec: { code: 'VB165-1', designation: 'Vin fictif 165', millesime: '2026', type: 'vin_clair', qualifId: 'conv', cepages: {}, crus: {} } });
{ const p = Object.values(R().portions).find((x) => x.contenantId === 'ct23' && x.vol > 0.5); S({ type: 'soutirage', date: '2026-12-16', portionId: p.id, volL: 1500, destId: 'ct20', pertes: [{ typeId: 'lies', volL: 60, recupId: 'ct36' }], lignes: [] }); }
// dates d'enregistrement fixes
const fige = (x, y) => { if (!x || typeof x !== 'object') return; Object.keys(x).forEach((k) => { const v = x[k]; if (typeof v === 'string' && /^20\d\d-\d\d-\d\dT/.test(v) && (!y || y[k] !== v)) x[k] = LE; else if (v && typeof v === 'object') fige(v, y && y[k]); }); };
['ops', 'habillages', 'lotsFinis', 'lots', 'codifRegles', 'audit', 'meta'].forEach((k) => fige(d[k], avant[k]));
if (JSON.stringify(L.normalizeDb(L.clone(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
const Rf = R(); const n = avant.ops.length; const av = d.ops.slice(n).filter((o) => (Rf.warn[o.id] || []).length).map((o) => `${o.type} : ${Rf.warn[o.id].join(' / ')}`); if (av.length) console.log('avertissements', av);
d.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.165.0-alpha.1-flacons.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log('écrit', out, d.ops.length - n, 'opérations ;', ['fini', 'habillage'].map((t) => t === 'fini' ? L.habStock(d, { type: t, id: fini }) : L.habStock(d, { type: t, id: hab })), L.habStock(d, { type: 'habillage', id: ct1 }), Object.values(Rf.lots).slice(-6).map((l) => `${l.code}/${l.type}`).join(' '));
