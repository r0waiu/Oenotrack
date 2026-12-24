// Base de test 0.185.0-alpha.1 (données fictives) : la base de test de la 0.184.0-alpha.1 avec une livraison rattachée à la main, une autre laissée à part, un contrat aux prix par cru et par cépage, un statut, un SIRET et un n° de TVA fictifs. Dates fixes.
// → test/fixtures/base-0.185.0-alpha.1-contrats.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, caRattacher, caSave, apporteurSave, tvaDeSiret };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.184.0-alpha.1-mienne.json'), 'utf8'))); L.syncConfig(d);
const c = d.contratsAchat.find((x) => x.partenaireId === 'apt5'); ok(L.caRattacher(d, 'op206', c.id, '', LE), 'rattacher'); ok(L.caRattacher(d, 'op239', 'aucun', '', LE), 'laisser à part');
const cru = d.crus.find((x) => x.id === 'cru-passy-grigny'); const cep = d.lists.cepages[0];
ok(L.caSave(d, { ...C(c), prix: { ...C(c.prix || {}), mode: 'fixe', valeur: 6.5, unite: 'kg', paiement: (c.prix || {}).paiement || 'libre' }, prixLignes: [{ cruId: cru.id, valeur: 6.9 }, { cepageId: cep.id, valeur: 6.7 }, { cruId: cru.id, cepageId: cep.id, valeur: 7.1 }] }, c.id, '', LE), 'prix');
const a = d.apporteurs.find((x) => x.id === c.partenaireId); const siret = '99999999800019'; ok(L.apporteurSave(d, { ...C(a), statutPro: 'recoltant', siret, tva: L.tvaDeSiret(siret) }, a.id), 'statut');
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.185.0-alpha.1-contrats.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
