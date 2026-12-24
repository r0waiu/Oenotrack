// Base de test 0.170.0-alpha.1 (données fictives) : la base de test de la 0.169.0-alpha.1 avec deux cuves à lies fictives ; bourbes d'un marc
// gardées dans l'une, bourbes d'un autre marc envoyées directement en distillerie, dépôt d'un dégorgement gardé, bourbes d'un débourbage
// envoyées directement, puis un envoi groupé des deux cuves à lies. Dates fixes.
// → test/fixtures/base-0.170.0-alpha.1-lies.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, clone, replay, opSave, marcSave, distEnvoyer, distEnvoiForm, APP_VERSION };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; };
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.169.0-alpha.1-assistants.json'), 'utf8'))); L.syncConfig(d);
const m0 = d.contenants.find((c) => c.id === 'ct36'); ['a', 'b'].forEach((k) => d.contenants.push({ ...C(m0), id: `lv170${k}`, nom: `Cuve à lies fictive ${k.toUpperCase()}`, volMax: 500 }));
const EN = { destinataire: 'Distillerie fictive 170', ref: 'MVV 1', document: 'MVV' };
const fm = (o, p) => ({ date: o.date, heureDebut: o.marc.heureDebut, heureFin: o.marc.heureFin, equipementId: o.equipementId, charges: C(o.charges), code: o.parentSpec.code, designation: o.parentSpec.designation, millesime: o.parentSpec.millesime, qualifId: o.parentSpec.qualifId,
  frac: Object.fromEntries(o.fractions.map((f) => [f.fractionId, { volL: f.volL, contenantId: f.contenantId, code: f.code }])), tavp: o.marc.tavp, bourbesL: o.marc.bourbesL, operateurs: o.operateurs || [], ...p });
const marc = (date, p) => { const o = d.ops.find((x) => x.type === 'pressurage' && x.date === date); ok(L.marcSave(d, fm(o, p), o.id, { motif: 'Bourbes gardées (fictif)' }), `marc ${date}`); };
d.contenants.push({ ...C(m0), id: 'mv170', nom: 'Cuve de moût fictive 170', volMax: 3000 });
marc('2026-09-15', { bourbesL: 200, bourbesRecup: { recupId: 'lv170a' } }); marc('2026-09-12', { bourbesRecup: { envoiDist: EN } });
ok(L.opSave(d, { type: 'degorgement', date: '2026-10-08', sourceLotId: 'lot90', nb: 1000, prepUses: [], lignes: [], lotFiniSpec: { code: 'LF170-1', designation: 'Essai fictif 170', dosageGL: 6 }, depot: { volL: 25, recupId: 'lv170b' } }), 'dégorgement');
const R = L.replay(C(d)); const mo = Object.values(R.portions).find((p) => R.lots[p.lotId].code === 'M26-01-C' && p.vol > 600);
ok(L.opSave(d, { type: 'debourbage', date: '2026-10-20', portionId: mo.id, volL: 500, destId: 'mv170', pertes: [{ typeId: 'bourbes', volL: 20, envoiDist: EN }], lignes: [] }), 'débourbage');
const envoi = L.distEnvoiForm(d, L.replay(C(d)), ['lv170a', 'lv170b'], '2026-10-22'); envoi.destinataire = 'Distillerie fictive 170'; ok(L.distEnvoyer(d, envoi), 'envoi');
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.170.0-alpha.1-lies.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out, D.ops.filter((o) => o.lie || (o.groupe && o.groupe.action === 'multi:distillerie')).length);
