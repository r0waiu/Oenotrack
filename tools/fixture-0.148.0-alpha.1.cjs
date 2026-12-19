// Base de test 0.148.0-alpha.1 (données fictives) : la base de test de la 0.147.0-alpha.1, avec les restes de la cave :
// remuage de 300 flacons de T26-01 pris dans les caisses de remuage (rangement d'origine) ; réception RC-148 de 1 000 bouteilles en
// 2 caisses de remuage sur la gyropalette et 60 magnums sur le pupitre 01 (emplacement et rangement par ligne) ; inventaire des flacons
// du 19/12/2026 : 10 flacons manquants dans les caisses bois et caisses vides comptées ; certificat bio de Sofralab écarté avec un motif
// sur le lot P26-04-C. Horloge fixe. → test/fixtures/base-0.148.0-alpha.1-cave.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, opSave, getR, receptionFlaconsNorm, receptionCompat, receptionTypeLot, btInventaireLignes, btInventaireEnregistrer, conformiteEcarter, lotConformite, confCle, APP_VERSION };')({});
const C = (o) => JSON.parse(JSON.stringify(o));
const ok = (r) => { if (!r.ok) throw new Error(r.msg); return r; };
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.147.0-alpha.1-fournisseurs.json'), 'utf8'))); L.syncConfig(d);
const LE = '2026-12-19T09:00:00.000Z'; const date = '2026-12-19';
ok(L.opSave(d, { type: 'etape', date, lotId: 'lot183', nb: 300, deRang: 'caisse', deRef: 'cai343', newStade: 'sur_pointes', notes: 'Remuage des caisses de remuage (fictif)' }));
const fl = L.receptionFlaconsNorm(d, [{ format: 'bouteille', nb: '1000', etat: 'lattes', place: 'emp347', rangement: { mode: 'caisse', refId: 'cai343', nbCaisses: '2' } }, { format: 'magnum', nb: '60', etat: 'pointes', place: 'emp345', rangement: { mode: 'pupitre' } }]); if (fl.msg) throw new Error(fl.msg);
ok(L.opSave(d, { type: 'reprise', origine: 'depart', date, notes: '', volL: 0, flacons: fl.flacons, ...L.receptionCompat(fl.flacons), placeId: 'emp346', lotSpec: { code: 'RC-148', designation: 'Réception fictive en caisses', millesime: '2020', type: L.receptionTypeLot(fl.flacons), qualifId: 'conv', cepages: {}, crus: {}, echelle: '' } }));
const R = L.getR(C(d), date); const LI = L.btInventaireLignes(d, R, { lotIds: ['lot183'] }); const bois = LI.find((l) => l.ref === 'cai344');
ok(L.btInventaireEnregistrer(d, { date, lotIds: ['lot183'], comptes: { [bois.cle]: String(bois.attendu - 10) }, caisses: { cai344: '2' }, notes: 'fictif' }, { par: '', maintenant: LE }));
const a = L.lotConformite(d, L.getR(C(d)), 'lot231').find((x) => x.type === 'fournisseurBio' && x.produitId === 'pr42');
ok(L.conformiteEcarter(d, L.getR(C(d)), 'lot231', L.confCle(a), 'Certificat 2026-2027 reçu par courriel (fictif)', '', LE));
(d.ops || []).forEach((o) => { if (o.date === date) { if (o.modifLe) o.modifLe = date; if (o.cree) o.cree = date; } });
if (JSON.stringify(L.normalizeDb(C(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
d.meta.version = L.APP_VERSION;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.148.0-alpha.1-cave.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log('écrit', out, d.ops.length, 'opérations');
