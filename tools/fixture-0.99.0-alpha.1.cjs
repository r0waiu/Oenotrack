// Base de test 0.99.0-alpha.1 (données fictives) : la base 0.98.0-alpha.1 « assemblages fictifs » ouverte par cette version, avec des
// opérations saisies dans plusieurs contenants (lot 3 de l'audit des opérations) — un sulfitage sur trois cuves (même dose, action
// « op:sulfitage »), un traitement par le froid sur deux cuves (températures différentes, action « multi:froid »), un groupe planifié
// de deux bâtonnages — et un inventaire de cave (trois contenants mesurés, deux écarts → deux jaugeages réunis « Inventaire de cave »).
// → test/fixtures/base-0.99.0-alpha.1-multi.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { num, normalizeDb, syncConfig, APP_VERSION, getR, contName, opsGroupeEnregistrer, groupeNouvelId, previsionsGroupeEnregistrer, opMultiQte, opMultiAction, inventaireLignes, inventaireEnregistrer, opsDuGroupe };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.98.0-alpha.1-fictifs.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
const date = d.ops.map((o) => o.date).sort().pop(); const opts = { par: '', maintenant: '2026-12-19T09:00:00.000Z' };
let R = L.getR(d, date);
// cuves d'un seul lot, en vrac, de plus de 3 hL
const seules = d.contenants.filter((c) => c.statut !== 'archive').map((c) => ({ c, P: Object.values(R.portions).filter((p) => p.contenantId === c.id && p.vol > 0.5) })).filter((x) => x.P.length === 1 && x.P[0].vol >= 300).map((x) => ({ c: x.c, p: x.P[0] }));
if (seules.length < 7) throw new Error(`sept cuves d'un seul lot attendues (${seules.length})`);
const pr = d.produits.find((x) => /bisulfite/i.test(x.nom) && x.unite === 'g'); if (!pr) throw new Error('métabisulfite attendu');
// 1. sulfitage sur trois cuves : 3 g/hL sur la première, même dose sur les autres
const S = seules.slice(0, 3); const q0 = Math.round((3 * S[0].p.vol) / 100);
const g1 = L.groupeNouvelId(d);
ok(L.opsGroupeEnregistrer(d, g1, S.map((x, i) => ({ titre: x.c.nom, spec: { type: 'intrant', sousType: 'sulfitage', date, portionId: x.p.id, motif: 'Sulfitage', prepUses: [], notes: 'Saisie fictive sur trois cuves',
  lignes: [{ produitId: pr.id, arrivageId: '', qty: i ? L.num(L.opMultiQte('dose', String(q0), S[0].p.vol, x.p.vol, 'g')) : q0 }], groupe: { action: L.opMultiAction(d, 'intrant', 'sulfitage') } } })), [], opts), 'sulfitage');
// 2. traitement par le froid sur deux cuves, températures différentes
const F = seules.slice(3, 5); const g2 = L.groupeNouvelId(d);
ok(L.opsGroupeEnregistrer(d, g2, F.map((x, i) => ({ titre: x.c.nom, spec: { type: 'froid', sousType: '', date, portionId: x.p.id, tempC: i ? -2 : -4, jours: 6, lignes: [], notes: '', groupe: { action: L.opMultiAction(d, 'froid', 'froid') } } })), [], opts), 'froid');
// 3. groupe planifié : deux bâtonnages à réaliser
const B = seules.slice(0, 2); const g3 = L.groupeNouvelId(d);
ok(L.previsionsGroupeEnregistrer(d, g3, B.map((x) => ({ type: 'suivi', date, f: { date, sousType: 'batonnage', portionId: x.p.id, motif: 'Bâtonnage', lignes: [], prepUses: [], densite: '', tempC: '', notes: '', operateurs: [], champs: {} }, resume: `Bâtonnage · ${x.c.nom}`, notes: '', groupe: { action: L.opMultiAction(d, 'suivi', 'batonnage') } })), []), 'bâtonnages planifiés');
// 4. inventaire : trois contenants mesurés, deux écarts
R = L.getR(d, date); const I = seules.slice(4, 7); const IL = L.inventaireLignes(d, R, { contIds: I.map((x) => x.c.id) });
const mes = {}; mes[IL[0].contId] = IL[0].attenduL; mes[IL[1].contId] = IL[1].attenduL - 40; mes[IL[2].contId] = IL[2].attenduL + 15;
const inv = ok(L.inventaireEnregistrer(d, { date, contIds: I.map((x) => x.c.id), mesures: mes, notes: 'fin d’année fictive' }, opts), 'inventaire');
// dates d'écriture fixées (fichier reproductible)
(d.previsions || []).filter((p) => p.groupe && p.groupe.id === g3).forEach((p) => { ['le', 'creeLe', 'maj'].forEach((k) => { if (p[k]) p[k] = '2026-12-19'; }); });
d.meta.modifLe = '2026-12-19T10:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.99.0-alpha.1-multi.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out, '| date', date, '| sulfitage', L.opsDuGroupe(d, g1).map((o) => `${L.contName(d, R.portions[o.portionId].contenantId)}:${o.lignes[0].qty}`).join(' '), '| froid', L.opsDuGroupe(d, g2).map((o) => o.tempC).join('/'), '| inventaire', inv.n, 'écart(s) sur', inv.mesurees, '| groupes', g1, g2, g3, inv.gid);
