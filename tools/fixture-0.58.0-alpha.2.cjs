// Base de test 0.58.0-alpha.2 (données fictives) : la base 0.58.0-alpha.1 rouverte par cette version (audit complet) — deux opérations
// du même jour saisies dans le désordre avec leur heure (seq fractionnaire), cuvée prévue marquée « millésimé » (millesimeRevendique),
// appellation ajoutée avec un identifiant déterministe (app-…), revendication ajoutée (planJour), journal de conflits réuni
// → test/fixtures/base-0.58.0-alpha.2-audit.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, getR, opSave, richListCont, vignobleAppellationAjouter, chantierCuveeSave, chantierCuvees, appRefParNom };')({});
const ok = (r) => { if (!r || !r.ok) throw new Error((r && r.msg) || 'échec'); return r; };
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.58.0-alpha.1-niveaux.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
// deux opérations du même jour : le jaugeage du soir saisi d'abord, la sortie du matin ensuite (rejouée avant grâce à son heure)
const R = L.getR(d, '2026-12-20'); const p = Object.values(R.portions).filter((x) => x.vol > 600).sort((a, b) => b.vol - a.vol)[0];
if (!p) throw new Error('aucune cuve assez pleine');
ok(L.opSave(d, { type: 'jaugeage', date: '2026-12-20', heure: '18:00', portionId: p.id, volMesure: Math.round(p.vol - 150), motif: 'Jaugeage du soir (fictif)' }));
ok(L.opSave(d, { type: 'sortie', date: '2026-12-20', heure: '08:00', portionId: p.id, volL: 100, motif: 'vrac' }));
// cuvée prévue marquée « millésimé »
const ch = (d.chantiersTirage || []).find((c) => L.chantierCuvees(c).length);
if (ch) { const cv = L.chantierCuvees(ch)[0]; ok(L.chantierCuveeSave(d, ch.id, { ...cv, millesimeRevendique: true }, cv.id, 'u-fictif')); }
// appellation ajoutée (identifiant déterministe) et revendication ajoutée (planJour)
const rr = L.appRefParNom('Floc de Gascogne'); if (!rr) throw new Error('Floc de Gascogne introuvable'); ok(L.vignobleAppellationAjouter(d, rr.id, 'u-fictif'));
ok(L.richListCont(d, 'qualifs', 'add', null, { label: 'Label fictif 58-2', copieDe: 'conv', uid: 'u-fictif' }));
d.meta.modifLe = '2026-12-28T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.58.0-alpha.2-audit.json'), JSON.stringify(d));
console.log('base-0.58.0-alpha.2-audit.json :', d.ops.length, 'opérations');
