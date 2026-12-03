// Base de test 0.72.0-alpha.1 (données fictives) : la base 0.71.0-alpha.1 rouverte par cette version, puis 4 fûts fictifs créés en lot
// (bloc « Fût »), une zone automatique « Chai à fûts fictif » qui les regroupe, une zone dessinée « à l'ancienne » (sans mode) sur deux
// contenants du site, et des documents joints à un contenant et à un équipement → test/fixtures/base-0.72.0-alpha.1-zones.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, contsCreerLot, contNomsSerie, zoneSave, docMetaAdd, zonesRecaler, tileSize };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.71.0-alpha.1-complantation.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, n) => { if (!r || !r.ok) throw new Error(`fixture : ${n} : ${r && r.msg}`); return r; };
const site = d.sites[0];
const fut = (d.lists.typesContenant.find((t) => t.forme === 'fut') || {}).id; const chene = (d.lists.matieres.find((m) => m.finition === 'bois') || {}).id;
const noms = L.contNomsSerie(d, { prefixe: 'BF72-', debut: 1, chiffres: 2, nombre: 4 }).noms;
const lot = ok(L.contsCreerLot(d, { type: fut, matiere: chene, volMax: 228, siteId: site.id, fabricant: 'Tonnellerie fictive', annee: 2023, fut: { essence: 'chene_fr', origine: 'Forêt fictive', chauffe: 'moyenne_plus', grain: 'fin', premierVin: 2024 } }, noms), 'fûts en lot');
const z = ok(L.zoneSave(d, site.id, { label: 'Chai à fûts fictif', couleur: '#8454B3', w: 320, h: 200, contenants: lot.ids }), 'zone automatique');
// zone « d'avant 0.72 » : rectangle autour de deux contenants du site, sans mode ni rattachement
const deux = d.contenants.filter((c) => c.siteId === site.id && !lot.ids.includes(c.id) && c.x != null).slice(0, 2);
const x0 = Math.min(...deux.map((c) => c.x)) - 10; const y0 = Math.min(...deux.map((c) => c.y)) - 10;
const x1 = Math.max(...deux.map((c) => c.x + L.tileSize(d, c).w)) + 10; const y1 = Math.max(...deux.map((c) => c.y + L.tileSize(d, c).h)) + 10;
site.zones.push({ id: 'zn-ancienne72', label: 'Zone dessinée avant', x: x0, y: y0, w: x1 - x0, h: y1 - y0, couleur: '#5F7A8A' });
ok(L.docMetaAdd(d, { id: 'doc-fx72-ft', nom: 'fiche-technique-fictive.pdf', mime: 'application/pdf', taille: 1200, cat: 'alimentarite', cible: { type: 'contenant', id: lot.ids[0] } }), 'document du fût');
const eq = (d.lists.equipements || [])[0]; if (eq) ok(L.docMetaAdd(d, { id: 'doc-fx72-eq', nom: 'rapport-controle-fictif.pdf', mime: 'application/pdf', taille: 900, cat: 'controle', cible: { type: 'equipement', id: eq.id } }), 'document de l’équipement');
d.settings.charte = 'nuit'; d.meta.modifLe = '2027-05-02T09:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.72.0-alpha.1-zones.json'), JSON.stringify(d));
console.log('base-0.72.0-alpha.1-zones.json :', L.APP_VERSION, '· fûts', lot.ids.length, '· zones', site.zones.length, '(auto :', z.id, ')', '· documents', d.docs.filter((x) => /^doc-fx72/.test(x.id)).length);
