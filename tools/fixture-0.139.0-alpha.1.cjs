// Base de test 0.139.0-alpha.1 (données fictives) : le jeu d'exemple avec une déclaration de production de négociant vinificateur —
// achat d'un vendeur gardé dans la déclaration de récolte (motif « sinistre climatique »), deux lignes calculées avec leur n° EVV fictif,
// un volume issu corrigé, les lies corrigées, une ligne ajoutée à la main, déposée puis rouverte (historique). Horloge fixe.
// → test/fixtures/base-0.139.0-alpha.1-production.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, exempleDonnees, replay, getR, docExpSet, drDeclCampagne, drDeclCreer, drAchats, drDeclAchat, dpDeclCreer, dpDeclCampagne, dpLignes, dpDeclValeur, dpDeclLies, dpDeclAjouter, dpDeclDeposer, dpDeclRouvrir, APP_VERSION };')({});
const D = Date; const T0 = D.parse('2026-12-18T10:00:00Z');
global.Date = class extends D { constructor(...x) { if (x.length) super(...x); else super(T0); } static now() { return T0; } };
const C = (o) => JSON.parse(JSON.stringify(o)); const must = (r, quoi) => { if (!r || !r.ok) throw new Error(`${quoi} : ${r && r.msg}`); return r; };
let d; try {
  d = L.normalizeDb(L.exempleDonnees()); L.syncConfig(d);
  must(L.docExpSet(d, 'declarationProduction', true, ''), 'document');
  // 1. achat de vendange gardé dans la déclaration de récolte
  if (!L.drDeclCampagne(d, 2026)) must(L.drDeclCreer(d, 2026, '', '2026-12-18T10:00:00Z'), 'récolte');
  const dr = L.drDeclCampagne(d, 2026); const ach = L.drAchats(d, L.getR(C(d)), dr).find((x) => /Marchand/.test(x.nom));
  must(L.drDeclAchat(d, dr.id, ach.k, 'motif', 'SI', ''), 'motif');
  // 2. déclaration de production du négociant
  must(L.dpDeclCreer(d, 2026, 'negociant', '', '2026-12-18T10:00:00Z'), 'production'); const dp = L.dpDeclCampagne(d, 2026);
  const Ls = L.dpLignes(d, L.getR(C(d)), dp); let n = 1;
  Ls.forEach((l) => must(L.dpDeclValeur(d, dp.id, l.k, 'ident', `51000000${String(n++).padStart(2, '0')}`, ''), 'n° EVV'));
  must(L.dpDeclValeur(d, dp.id, Ls[0].k, 'volRaisins', Ls[0].v.volRaisins - 50, ''), 'volume'); must(L.dpDeclLies(d, dp.id, 120, ''), 'lies');
  const autre = d.apporteurs.find((a) => a.nom === 'Domaine Hennequin'); const app = d.lists.appellations.find((a) => /Saumur/.test(a.label));
  const aj = must(L.dpDeclAjouter(d, dp.id, { appellationId: app.id, couleur: 'blanc', partenaireId: autre.id }, ''), 'ligne ajoutée');
  must(L.dpDeclValeur(d, dp.id, aj.k, 'ident', '5100000099', ''), 'n° EVV'); must(L.dpDeclValeur(d, dp.id, aj.k, 'kg', 1500, ''), 'kg'); must(L.dpDeclValeur(d, dp.id, aj.k, 'volRaisins', 950, ''), 'volume');
  must(L.dpDeclDeposer(d, L.getR(C(d)), dp.id, { deposeLe: '2026-12-18', reference: 'DP-FICTIF-2026' }, ''), 'dépôt');
  must(L.dpDeclRouvrir(d, dp.id, 'Superficie à corriger', ''), 'réouverture');
} finally { global.Date = D; }
if (JSON.stringify(L.normalizeDb(C(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
const R = L.replay(d); if ((R.illisibles || []).length) throw new Error('Opération illisible');
d.meta.version = L.APP_VERSION;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.139.0-alpha.1-production.json');
fs.writeFileSync(out, JSON.stringify(d));
const p = d.declarationsProduction[0];
console.log(`${out} — ${d.ops.length} opérations, déclaration ${p.numero} (${p.type}, ${Object.keys(p.valeurs).length} lignes corrigées, ${p.ajouts.length} ajoutée, ${p.historique.length} dépôt rouvert), ${(fs.statSync(out).size / 1024).toFixed(0)} Ko`);
