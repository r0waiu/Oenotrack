// Base de test 0.163.0-alpha.1 (données fictives) : la base de test de la 0.162.0-alpha.1 avec les certificats NSF et les consommables —
// une graisse H1 vérifiée dans l'annuaire, une huile H1 sans certificat, une colle S3 jamais vérifiée reliée à la tireuse, une encre sans
// classe NSF, un solvant d'encre introuvable ; délai de vérification de 6 mois ; une intervention avec la graisse. Dates fixes.
// → test/fixtures/base-0.163.0-alpha.1-nsf.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, maintProduitSave, nsfVerifier, nsfReglageSet, maintInterventionSave, nsfEtat, APP_VERSION };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const J = '2026-12-22'; const LE = '2026-12-22T18:00:00.000Z';
const ok = (r) => { if (!r.ok) throw new Error(r.msg); return r; };
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.162.0-alpha.1-lieux-hygiene.json'), 'utf8'))); L.syncConfig(d);
const P = (s) => { const id = ok(L.maintProduitSave(d, { unite: 'kg', fabricant: 'Lubrifo (fictif)', ...s })).id; const p = d.produitsMaintenance.find((x) => x.id === id); p.cree = J; p.modifLe = J; return p; };
const g = P({ nom: 'Graisse fictive 163', nature: 'graisse', classeAlim: 'h1', nsfNumero: '123456', nsfCodes: ['H1'], nsfLe: '2025-04-08', equipementIds: ['pompe'] });
P({ nom: 'Huile fictive 163', nature: 'huile', classeAlim: 'h1', unite: 'L', equipementIds: ['pompe', 'tireuse'] });
P({ nom: 'Colle fictive 163', nature: 'colle', nsfCodes: ['S3'], nsfNumero: '234567', contactAlimentaire: 'oui', equipementIds: ['tireuse'], suiviStock: true, seuil: '2' });
P({ nom: 'Encre fictive 163', nature: 'encre', unite: 'L', equipementIds: ['tireuse'] });
const s = P({ nom: 'Solvant d’encre fictif 163', nature: 'encre_solvant', nsfCodes: ['K1'], nsfNumero: '345678', unite: 'L' });
P({ nom: 'Joint d’étiqueteuse fictif 163', nature: 'joint', famille: 'consommable', unite: 'u' });
ok(L.nsfVerifier(d, g.id, 'trouve', '', '2026-11-15')); ok(L.nsfVerifier(d, s.id, 'absent', '', '2026-12-01')); [g, s].forEach((p) => { p.modifLe = J; }); ok(L.nsfReglageSet(d, { mois: 6 }, '', LE));
ok(L.maintInterventionSave(d, { date: J, type: 'preventive', equipementId: 'pompe', interventions: 'Paliers graissés (fictif 163)', resultat: 'conforme', statut: 'faite', produits: [{ produitId: g.id, qty: '', numLot: 'G163' }] }, null, ''));
d.fournisseursMaintenance.forEach((f) => { ['le', 'maj'].forEach((k) => { if (typeof f[k] === 'string' && f[k] > J) f[k] = LE; }); }); const m = d.maintenance[d.maintenance.length - 1]; ['le', 'maj', 'creeLe', 'modifLe'].forEach((k) => { if (typeof m[k] === 'string' && m[k].length > 10) m[k] = LE; });
if (JSON.stringify(L.normalizeDb(C(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
d.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.163.0-alpha.1-nsf.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log('écrit', out, d.produitsMaintenance.length, L.nsfEtat(d, g, J).label);
