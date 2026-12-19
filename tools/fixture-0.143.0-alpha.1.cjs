// Base de test 0.143.0-alpha.1 (données fictives) : la base d'exemple d'origine, avec une analyse fictive dans chaque campagne
// et une campagne 2024-2025 sans opération (période « une autre campagne »). Rien de nouveau dans la base : les réglages des tableaux
// sont gardés sur l'appareil. Horloge fixe. → test/fixtures/base-0.143.0-alpha.1-tableaux.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, sampleDb, getR, campCreate, APP_VERSION };')({});
const D = Date; const T0 = D.parse('2026-12-18T10:00:00Z');
global.Date = class extends D { constructor(...x) { if (x.length) super(...x); else super(T0); } static now() { return T0; } };
const C = (o) => JSON.parse(JSON.stringify(o));
let d; try {
  d = L.normalizeDb(L.sampleDb()); L.syncConfig(d);
  const r = L.campCreate(d, '2024-2025', '2024-08-01', '2025-07-31'); if (!r.ok) throw new Error(r.msg);
  const R = L.getR(C(d)); const lots = Object.values(R.lots).filter((l) => (R.lotVol[l.id] || 0) > 100);
  d.campagnes.filter((c) => c.nom !== '2024-2025').forEach((c, i) => { const l = lots[i % lots.length]; d.analyses.push({ id: `an-t143-${i}`, date: c.debut.slice(0, 4) + '-10-15', lotId: l.id, contenantId: '', modeleId: '', valeurs: { ph: 3.1 + i / 10 }, notes: 'Analyse fictive (0.143)' }); });
} finally { global.Date = D; }
if (JSON.stringify(L.normalizeDb(C(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
d.meta.version = L.APP_VERSION;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.143.0-alpha.1-tableaux.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(`${out} — ${d.campagnes.map((c) => c.nom).join(', ')} · ${d.ops.length} opérations · ${d.analyses.length} analyses · ${(fs.statSync(out).size / 1024).toFixed(0)} Ko`);
