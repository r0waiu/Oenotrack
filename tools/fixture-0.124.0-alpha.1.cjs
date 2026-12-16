// Base de test 0.124.0-alpha.1 (données fictives) : la base 0.123.0-alpha.1 « conditions », dont le contenu du dossier a été remplacé par
// les données de cet appareil (souche « dossier ») après un changement du mot de passe de l'équipe : rechiffrement des documents du
// dossier en cours (deux faits sur sept ; clés fictives). → test/fixtures/base-0.124.0-alpha.1-dossier.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, baseDossierRemplace, docsRechiffrementDebut, docsRechiffrementNoter };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.123.0-alpha.1-conditions.json'), 'utf8'));
let d = L.normalizeDb(base); L.syncConfig(d);
const uid = (d.utilisateurs || [])[0] ? d.utilisateurs[0].id : '';
d = L.baseDossierRemplace(d, { maintenant: '2026-12-16T15:00:00.000Z', appareil: 'Ordinateur fictif 124', uid, dossier: 'Œnotrack fictif' });
L.docsRechiffrementDebut(d, { cleId: 'k124nouveaufictif', de: 'k123ancienfictif', maintenant: '2026-12-16T15:05:00.000Z', uid });
L.docsRechiffrementNoter(d, d.docs.slice(0, 2).map((x) => x.id));
d.meta.version = L.APP_VERSION; d.meta.modifLe = '2026-12-16T15:10:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.124.0-alpha.1-dossier.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out, '|', d.meta.souche.motif, d.settings.docsRechiffrement.ids.length, Object.keys(d.settings.docsRechiffrement.faits).length);
