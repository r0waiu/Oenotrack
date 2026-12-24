// Base de test 0.173.0-alpha.1 (données fictives) : la base de test de la 0.172.0-alpha.1 avec deux soutirages fictifs d'une même saisie, chacun avec sa date et son heure. Dates fixes.
// → test/fixtures/base-0.173.0-alpha.1-dates.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, opsGroupeEnregistrer, mouvAction, replay };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.172.0-alpha.1-stock-hygiene.json'), 'utf8'))); L.syncConfig(d);
const m0 = d.contenants.find((c) => c.id === 'ct36'); ['a', 'b'].forEach((k) => d.contenants.push({ ...C(m0), id: `dt173${k}`, nom: `Cuve datée fictive ${k.toUpperCase()}`, volMax: 1000 }));
const R = L.replay(C(d)); const p0 = Object.values(R.portions).filter((x) => x.vol > 900 && R.lots[x.lotId].type !== 'lies').sort((a, b) => b.vol - a.vol)[0];
ok(L.opsGroupeEnregistrer(d, 'g173', [{ type: 'soutirage', date: '2026-12-18', heure: '09:30', portionId: p0.id, volL: 200, destId: 'dt173a', pertes: [], lignes: [], notes: 'Premier (fictif 173)' }, { type: 'soutirage', date: '2026-12-17', heure: '15:00', portionId: p0.id, volL: 150, destId: 'dt173b', pertes: [], lignes: [], notes: 'Second, la veille (fictif 173)' }].map((spec) => ({ titre: spec.notes, spec: { ...spec, groupe: { action: L.mouvAction('soutirage', 'soutirage') } } })), []), 'groupe');
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.173.0-alpha.1-dates.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
