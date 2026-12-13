// Base de test 0.107.0-alpha.1 (données fictives) : la base 0.106.0-alpha.1 « suivi » ouverte, puis les seuils du suivi réglés pour
// l'équipe (ouillage tous les 10 jours, en retard après 21 ; relevé de fermentation tous les 2 jours) et une opération à réaliser
// fictive (sulfitage prévu le lendemain du dernier relevé). « Ma journée » n'enregistre rien d'autre que les seuils.
// Sert au bloc 165. → test/fixtures/base-0.107.0-alpha.1-journee.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, replay, getR, addDays, suiviSeuilsSet, previsionSave, maJournee, enFA };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.106.0-alpha.1-suivi.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const rs = L.suiviSeuilsSet(d, { ouillageJours: 10, ouillageRetard: 21, releveJours: 2 }, 'u-fictif', '2027-06-01T08:00:00.000Z'); if (!rs.ok) throw new Error(rs.msg);
const rel = d.ops.filter((o) => o.type === 'suivi' && o.notes === 'Relevé fictif').map((o) => o.date).sort(); const jour = L.addDays(rel[rel.length - 1], 1);
const R = L.getR(d); const p = Object.values(R.portions).find((x) => x.vol > 100 && R.lots[x.lotId] && L.enFA(d, R.lots[x.lotId].stade));
const rp = L.previsionSave(d, { type: 'intrant', date: jour, f: { date: jour, portionId: p.id, lignes: [], notes: '' }, resume: 'Sulfitage fictif prévu', notes: '' }); if (!rp || !rp.ok) throw new Error((rp && rp.msg) || 'prévision refusée');
d.previsions.find((x) => x.id === rp.id).creeLe = rel[0]; // date fixe : la base de test ne dépend pas du jour où elle est produite
const fin = L.normalizeDb(d); L.syncConfig(fin); L.replay(fin);
fin.meta.version = L.APP_VERSION;
const J = L.maJournee(fin, L.getR(fin), { aujourdhui: jour });
if (!J.sections.find((s) => s.id === 'previsions').n) throw new Error('aucune opération à réaliser dans Ma journée');
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.107.0-alpha.1-journee.json');
fs.writeFileSync(out, JSON.stringify(fin));
console.log(`${out} — ${fin.ops.length} opérations, Ma journée du ${jour} : ${J.sections.map((s) => `${s.id} ${s.n}`).join(', ')}`);
