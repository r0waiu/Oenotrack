// Base de test 0.144.0-alpha.1 (données fictives) : la base d'exemple d'origine, avec un belon à trois compartiments (le premier
// reçoit un transfert fictif), une citerne à deux compartiments et une cuve à deux étages, tous sur le premier site.
// Horloge fixe. → test/fixtures/base-0.144.0-alpha.1-compartiments.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, sampleDb, getR, contSave, opSave, compDe, APP_VERSION };')({});
const D = Date; const T0 = D.parse('2026-12-19T10:00:00Z');
global.Date = class extends D { constructor(...x) { if (x.length) super(...x); else super(T0); } static now() { return T0; } };
const C = (o) => JSON.parse(JSON.stringify(o));
const ok = (r) => { if (!r.ok) throw new Error(r.msg); return r; };
let d; try {
  d = L.normalizeDb(L.sampleDb()); L.syncConfig(d);
  const site = d.sites[0].id; const mat = (d.lists.matieres[0] || {}).id;
  const b = ok(L.contSave(d, { nom: 'Belon fictif B', type: 'belon', matiere: mat, siteId: site, compartiments: [{ nom: 'Belon fictif B · 1', volMax: 800 }, { nom: 'Belon fictif B · 2', volMax: 1200 }, { nom: 'Belon fictif B · 3', volMax: 600 }] }));
  ok(L.contSave(d, { nom: 'Citerne fictive C', type: 'citerne', matiere: mat, siteId: site, compartiments: [{ nom: 'Citerne fictive C · 1', volMax: 3000 }, { nom: 'Citerne fictive C · 2', volMax: 2000 }] }));
  ok(L.contSave(d, { nom: 'Cuve fictive à étages', type: 'cuve', matiere: mat, siteId: site, compartiments: [{ nom: 'Étage haut', volMax: 1500 }, { nom: 'Étage bas', volMax: 2500 }] }));
  const R = L.getR(C(d)); const src0 = Object.values(R.portions).filter((p) => p.vol > 600).sort((x, y) => (x.id < y.id ? -1 : 1))[0];
  const k1 = L.compDe(d, b.id)[0];
  ok(L.opSave(d, { type: 'transfert', date: '2026-12-15', portionId: src0.id, volL: 500, destId: k1.id, pertes: [], lignes: [], notes: 'Transfert fictif dans un compartiment (0.144)' }));
} finally { global.Date = D; }
if (JSON.stringify(L.normalizeDb(C(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
d.meta.version = L.APP_VERSION;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.144.0-alpha.1-compartiments.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(`${out} — ${d.contenants.filter((c) => c.compDe).length} compartiments · ${d.ops.length} opérations · ${(fs.statSync(out).size / 1024).toFixed(0)} Ko`);
