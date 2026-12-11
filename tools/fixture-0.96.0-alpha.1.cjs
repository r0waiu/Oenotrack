// Base de test 0.96.0-alpha.1 (données fictives) : la base 0.95.0-alpha.2 « opérations » ouverte par cette version, avec les saisies du lot 2
// de l'audit des opérations — formulaires d'origine : un remontage (durée en minutes, volume remonté, aération), un collage (durée de contact
// en jours, soutirage prévu et planifié dans « À réaliser »), une filtration (seuil, turbidités) ; et un formulaire déjà personnalisé par
// l'exploitation (« Pigeage » : un champ ajouté, densité masquée), qui ne doit pas recevoir les champs d'origine.
// → test/fixtures/base-0.96.0-alpha.1-formulaires.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, opSave, replay, formulaireDe, formulaireSave, champsValeurs, formuleVarsStd, planifsEnregistrer, cpCleUnite };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.95.0-alpha.2-operations.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
// formulaire personnalisé AVANT la 0.96 (forme écrite par une version antérieure) : jamais touché par les formulaires d'origine
d.formulaires = [...(d.formulaires || []), { id: 'pigeage', champs: { densite: { vis: 'masque' } }, perso: [{ id: 'cfx95pige', code: 'nombredepigeages', label: 'Nombre de pigeages (fictif)', type: 'nombre', position: 'fin' }], modifieLe: '2026-12-09' }];
const R = L.replay(d); const por = (code) => Object.values(R.portions).find((p) => p.vol > 1 && (R.lots[p.lotId] || {}).code === code);
const champs = (catId, type, f, fv) => L.champsValeurs(L.formulaireDe(d, catId).perso, fv, L.formuleVarsStd(type, f), null);
const pa = por('P26-03-C'); const pb = por('P26-04-C');
// remontage : durée en minutes, volume remonté, aération
{ const f = { date: '2026-12-12', portionId: pa.id, motif: 'Remontage', lignes: [], prepUses: [] };
  ok(L.opSave(d, { type: 'suivi', sousType: 'remontage', ...f, tempC: 18, densite: null, operateurs: [], notes: 'Remontage fictif', champs: champs('remontage', 'suivi', f, { oduree: '20', [L.cpCleUnite('oduree')]: 'min', ovolremonte: '35', oaeration: 'À l’air' }) }), 'remontage'); }
// collage : durée de contact en jours, soutirage prévu, planifié dans « À réaliser »
{ const f = { date: '2026-12-12', portionId: pb.id, motif: 'Collage', lignes: [], prepUses: [] }; const fv = { oduree: '10', osoutirage: '2026-12-22', oessai: true };
  const r = ok(L.opSave(d, { type: 'intrant', sousType: 'collage', ...f, operateurs: [], notes: 'Collage fictif', champs: champs('collage', 'intrant', f, fv) }), 'collage');
  ok(L.planifsEnregistrer(d, L.formulaireDe(d, 'collage').perso, fv, r.op), 'soutirage planifié'); }
// pigeage : formulaire personnalisé par l'exploitation (son champ seulement)
{ const f = { date: '2026-12-12', portionId: pa.id, motif: 'Pigeage', lignes: [], prepUses: [] };
  ok(L.opSave(d, { type: 'suivi', sousType: 'pigeage', ...f, tempC: null, densite: null, operateurs: [], notes: 'Pigeage fictif', champs: champs('pigeage', 'suivi', f, { cfx95pige: '2' }) }), 'pigeage'); }
d.meta.modifLe = '2026-12-12T09:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.96.0-alpha.1-formulaires.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out, d.ops.length, 'opérations', (d.previsions || []).length, 'à réaliser', JSON.stringify(d.ops.slice(-3).map((o) => o.champs)));
