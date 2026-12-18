// Base de test 0.140.0-alpha.1 (données fictives) : la base d'exemple d'origine dont les alertes du plan de nettoyage ont été réglées
// depuis le plan — une section entière sans alerte, une ligne d'une autre section sans alerte, une ligne d'origine rendue « consigne »
// réactivée. Horloge fixe. → test/fixtures/base-0.140.0-alpha.1-alertes.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, sampleDb, replay, planNettoyage, planAlertesSet, APP_VERSION };')({});
const D = Date; const T0 = D.parse('2026-12-18T10:00:00Z');
global.Date = class extends D { constructor(...x) { if (x.length) super(...x); else super(T0); } static now() { return T0; } };
const must = (r, quoi) => { if (!r || !r.ok) throw new Error(`${quoi} : ${r && r.msg}`); return r; };
const C = (o) => JSON.parse(JSON.stringify(o));
let d; try {
  d = L.normalizeDb(L.sampleDb()); L.syncConfig(d); const P = L.planNettoyage(d);
  const zones = [...new Set(P.map((e) => e.zone || 'autre'))];
  must(L.planAlertesSet(d, P.filter((e) => (e.zone || 'autre') === zones[0]).map((e) => e.id), false), 'section');
  const autre = P.find((e) => (e.zone || 'autre') === zones[1] && e.enregistrer !== false); must(L.planAlertesSet(d, [autre.id], false), 'ligne');
  const consigne = P.find((e) => (e.zone || 'autre') !== zones[0] && e.enregistrer === false && e.id !== autre.id); if (consigne) must(L.planAlertesSet(d, [consigne.id], true), 'consigne réactivée');
} finally { global.Date = D; }
if (JSON.stringify(L.normalizeDb(C(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
d.meta.version = L.APP_VERSION;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.140.0-alpha.1-alertes.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(`${out} — ${L.planNettoyage(d).length} lignes du plan, ${L.planNettoyage(d).filter((e) => e.enregistrer === false).length} sans alerte, ${(fs.statSync(out).size / 1024).toFixed(0)} Ko`);
