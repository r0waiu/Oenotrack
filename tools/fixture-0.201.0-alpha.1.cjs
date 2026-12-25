// Base de test 0.201.0-alpha.1 (données fictives) : la base de test de la 0.200.0-alpha.1 avec un compte fictif limité à un site (autres sites masqués), une pesée dont le poids brut a été repris de la balance, le profil d’origine au nom d’avant (fictifs). Dates fixes.
// → test/fixtures/base-0.201.0-alpha.1-sites.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, estPesee, PROFILS_DEFAUT };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.200.0-alpha.1-structure.json'), 'utf8'))); L.syncConfig(d);
const p = d.ops.filter((o) => L.estPesee(o)).slice(-1)[0]; p.pesee = { ...p.pesee, lu: { brut: true } };
d.profils = L.PROFILS_DEFAUT().map((x) => (x.id === 'pf_labo' ? { ...x, nom: 'Laboratoire / œnologue' } : x));
d.utilisateurs = [{ id: 'u-fictif-quai', identifiant: 'quai', nom: 'Quai (fictif)', profilId: 'pf_quai', actif: true, sites: { ids: [d.sites[0].id], ailleurs: 'masque' } }];
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.201.0-alpha.1-sites.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
