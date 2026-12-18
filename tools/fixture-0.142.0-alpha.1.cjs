// Base de test 0.142.0-alpha.1 (données fictives) : la base d'exemple d'origine avec un charbon œnologique fictif (dose maximale 100 g/hL)
// donné deux fois à 80 g/hL sur P26-03-C (cumul 160 g/hL, chaque traitement sous le plafond), AS25-02 visé Demeter et sulfité sans analyse
// de SO₂ total (information), et l'alerte « Lysozyme non autorisé » de P26-04-C écartée avec son motif. Horloge fixe.
// → test/fixtures/base-0.142.0-alpha.1-conformite.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, sampleDb, getR, opSave, produitSave, regleSet, conformiteEcarter, lotsNonConformes, refAlerteTexte, confCle, APP_VERSION };')({});
const D = Date; const T0 = D.parse('2026-12-18T10:00:00Z');
global.Date = class extends D { constructor(...x) { if (x.length) super(...x); else super(T0); } static now() { return T0; } };
const C = (o) => JSON.parse(JSON.stringify(o)); const must = (r, q) => { if (!r || !r.ok) throw new Error(`${q} : ${r && r.msg}`); return r; };
let d; try {
  d = L.normalizeDb(L.sampleDb()); L.syncConfig(d);
  must(L.produitSave(d, { nom: 'Charbon œnologique (fictif)', unite: 'g', famille: 'charbon', categorie: 'traitement' }), 'charbon');
  const ch = d.produits.find((p) => p.nom === 'Charbon œnologique (fictif)');
  must(L.regleSet(d, ch.id, 'conv', { autorise: true, doseMax: 100 }), 'règle');
  const R0 = L.getR(C(d)); const por = (code) => Object.values(R0.portions).find((p) => R0.lots[p.lotId].code === code && p.vol > 100);
  const p3 = por('P26-03-C'); const q = Math.round(p3.vol / 100 * 80);
  must(L.opSave(d, { type: 'intrant', date: '2026-12-10', portionId: p3.id, lignes: [{ produitId: ch.id, qty: String(q) }] }, null, { forcer: true }), 'charbon 1');
  must(L.opSave(d, { type: 'intrant', date: '2026-12-12', portionId: p3.id, lignes: [{ produitId: ch.id, qty: String(q) }] }, null, { forcer: true }), 'charbon 2');
  const as = d.lots.find((l) => l.code === 'AS25-02'); as.labelsVises = ['demeter'];
  d.analyses = d.analyses.filter((a) => !(a.lotId === as.id && a.valeurs && a.valeurs.so2t != null));
  const pa = por('AS25-02'); const mb = d.produits.find((p) => p.nom === 'Métabisulfite de potassium');
  must(L.opSave(d, { type: 'intrant', date: '2026-12-11', portionId: pa.id, lignes: [{ produitId: mb.id, qty: String(Math.round(100 * pa.vol / 500)) }], depasseMotif: 'Sulfitage fictif (base de test)' }, null, { forcer: true }), 'sulfitage');
  const R = L.getR(C(d)); const ly = L.lotsNonConformes(d, R, true).find((x) => R.lots[x.lotId].code === 'P26-04-C');
  must(L.conformiteEcarter(d, R, ly.lotId, L.confCle(ly.alertes[0]), 'Lysozyme retiré du protocole (motif fictif)', '', '2026-12-18T10:00:00Z'), 'écart');
} finally { global.Date = D; }
if (JSON.stringify(L.normalizeDb(C(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
d.meta.version = L.APP_VERSION;
const R = L.getR(C(d));
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.142.0-alpha.1-conformite.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(out); L.lotsNonConformes(d, R, true).forEach((x) => console.log(' ', R.lots[x.lotId].code, x.alertes.map((a) => `${L.refAlerteTexte(d, a)}${a.info ? ' [info]' : ''}${a.ecarte ? ' [écartée]' : ''}`).join(' ; ')));
