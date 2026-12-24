// Base de test 0.174.0-alpha.1 (données fictives) : la base de test de la 0.173.0-alpha.1 avec un document fictif d'un fournisseur d'intrants (certificat bio expiré) et deux échantillons codés prélevés le même jour, dont un en attente. Dates fixes.
// → test/fixtures/base-0.174.0-alpha.1-bio-echantillons.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, fdDocSave, echantillonsCreer, replay };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.173.0-alpha.1-dates.json'), 'utf8'))); L.syncConfig(d);
const pr = d.produits.find((x) => x.fournisseurId); ok(L.fdDocSave(d, { domaine: 'intrants', fournisseurId: pr.fournisseurId, type: 'bio_ue', organisme: 'Organisme fictif 174', numero: 'FR-BIO-99.174', debut: '2025-01-01', fin: '2025-12-31', portee: 'tous', produitIds: [] }, null, '', LE), 'document'); d.fournisseursDocs.forEach((x) => { if (x.numero === 'FR-BIO-99.174') { x.le = LE; if (x.maj) x.maj = LE; } });
const R = L.replay(C(d)); const P = Object.values(R.portions).filter((x) => x.vol > 300).slice(0, 2); ok(L.echantillonsCreer(d, P.map((x) => ({ contenantId: x.contenantId })), { date: '2026-12-18', labo: 'Laboratoire fictif 174', demandes: 'pH, AT' }, '', LE), 'échantillons');
d.echantillons.forEach((x) => { if (x.labo === 'Laboratoire fictif 174') { x.le = LE; if (x.maj) x.maj = LE; } });
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.174.0-alpha.1-bio-echantillons.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
