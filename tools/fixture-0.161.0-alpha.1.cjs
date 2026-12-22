// Base de test 0.161.0-alpha.1 (données fictives) : la base de test de la 0.160.0-alpha.1 avec un plan d'entretien fictif repris par
// l'assistant IA (réponse écrite ici, aucun appel) : une ligne nouvelle à échéance au compteur, une ligne du plan complétée, un matériel et
// un produit créés « à vérifier », une seule intervention passée retenue ; pages de fournisseurs et résultats d'une recherche en ligne sur
// un produit d'hygiène et un produit de maintenance. Dates fixes. → test/fixtures/base-0.161.0-alpha.1-import-maintenance.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, iaMdLire, iaMdAppliquer, iaMdCochesDefaut, prodLienSet, prodVeilleEnregistrer, prodFdsRequise, APP_VERSION };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const J = '2026-12-22'; const LE = '2026-12-22T09:00:00.000Z';
const ok = (r) => { if (!r.ok) throw new Error(r.msg); return r; };
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.160.0-alpha.1-maintenance.json'), 'utf8'))); L.syncConfig(d);
const lab = (id) => d.lists.equipements.find((e) => e.id === id).label;
const p = L.iaMdLire(d, {
  lignes: [
    { libelle: 'Étiqueteuse fictive : capteurs', materiels: ['M1'], type: 'preventive', echeances: [{ type: 'compteur', seuil: 300, unite: 'h' }], travaux: 'Nettoyer les capteurs, régler la courroie (fictif).', intervenant: 'Interne', produits: ['N1'], source: 'plan-fictif.xlsx' },
    { libelle: 'Toile du pressoir (fictif)', materiels: [lab('pressoir')], type: 'preventive', frequence: { n: 2, unite: 'an' }, travaux: 'Contrôler la toile.', enregistrement: 'Rapport du constructeur (fictif)', source: 'plan-fictif.xlsx' }],
  materiels: [{ code: 'M1', nom: 'Étiqueteuse fictive 161', marque: 'Labelis (fictif)', numSerie: 'ET-161', annee: '2021', source: 'plan-fictif.xlsx' }],
  produits: [{ code: 'N1', nom: 'Lubrifiant sec fictif 161', classe: 'NSF H1', fabricant: 'Lubrifo (fictif)', reference: 'LS-161', source: 'plan-fictif.xlsx' }],
  interventions: [{ date: '12/10/2026', materiel: 'M1', ligne: 'L1', type: 'preventive', travaux: 'Capteurs nettoyés (fictif)', resultat: 'conforme', compteur: 120, source: 'carnet-fictif.txt' }, { date: '03/09/2026', materiel: 'M1', type: 'preventive', travaux: 'Courroie réglée (fictif)', resultat: 'conforme', source: 'carnet-fictif.txt' }] });
const K = L.iaMdCochesDefaut(p); if (K.interventions.length || !p.lignes[1].complete || p.lignes.some((x) => x.msg)) throw new Error(JSON.stringify(p.lignes));
ok(L.iaMdAppliquer(d, { lignes: p.lignes.map((x) => ({ i: x.i, spec: x.spec, ...(x.complete ? { completer: x.complete.id, champs: K.champs[x.i] } : {}) })), materiels: p.materiels, produits: p.produits, interventions: p.interventions.filter((x) => x.spec.date === '2026-10-12'), trace: { usage: 'maintenanceDocs', modele: 'modele-essai', fournisseur: 'anthropic', le: LE }, nomsMateriels: { '@M1': 'Étiqueteuse fictive 161' } }, ''));
{ const e = d.planMaintenance.find((x) => /^Étiqueteuse fictive/.test(x.libelle)); d.maintenance.forEach((m) => { if (m.entreeId === e.id) m.entreeId = 'pmf-etiq'; }); e.id = 'pmf-etiq'; }
const ph = d.produitsHygiene.find((x) => !x.archive && L.prodFdsRequise(x)); const pm = d.produitsMaintenance.find((x) => x.actif !== false && L.prodFdsRequise(x) && !x.aVerifier);
[['produitHygiene', ph, '2026-10-01'], ['produitMaintenance', pm, '2026-11-05']].forEach(([type, q, date]) => { ok(L.prodLienSet(d, type, q.id, `https://exemple.invalid/${type}`));
  ok(L.prodVeilleEnregistrer(d, q.id, { date: J, page: `https://exemple.invalid/${type}`, fds: { url: `https://exemple.invalid/${type}/fds.pdf`, date, version: '9.0' }, ft: { url: '', date: '' }, fabricant: '', remarque: '', sources: [], service: 'anthropic', modele: 'modele-essai', verifie: { page: false, fds: false, ft: false }, trouve: true }, { type })); });
const dates = (x) => { ['le', 'maj'].forEach((k) => { if (typeof x[k] === 'string' && x[k] >= '2026-12-22') x[k] = LE; }); ['modifLe', 'cree', 'creeLe'].forEach((k) => { if (x[k] && x[k] >= '2026-12-22') x[k] = x[k].length > 10 ? LE : J; }); if (x.compteur && x.compteur.depuis) x.compteur.depuis = J; };
[...d.maintenance, ...(d.compteursReleves || []), ...d.planMaintenance, ...d.lists.equipements, ...d.produitsMaintenance, ...d.produitsHygiene, ...d.fournisseursMaintenance].forEach(dates);
if (JSON.stringify(L.normalizeDb(C(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
d.meta.version = L.APP_VERSION;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.161.0-alpha.1-import-maintenance.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log('écrit', out, ph.nom, pm.nom, d.planMaintenance.filter((x) => x.ia).map((x) => x.id).join());
