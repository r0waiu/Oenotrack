// Base de test 0.99.0-alpha.2 (données fictives) : la base 0.99.0-alpha.1 « multi » ouverte par cette version, avec
// — un intrant qui reçoit la sécurité lue dans une FDS fictive (pictogramme, protection obligatoire, protections selon les cas), puis un
//   second document fictif dont la protection s'ajoute à la liste (rien n'est retiré) ;
// — un intrant qui garde des « précisions » saisies avant (allergènes, bio) : champs retirés du formulaire, textes gardés dans la base.
// → test/fixtures/base-0.99.0-alpha.2-securite.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, fpLire, fpReunir, fpPropositions, fpAppliquer, produitSave };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.99.0-alpha.1-multi.json'), 'utf8'));
const TX = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'fiches-produits', 'textes-fictifs.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
// 1. intrant fictif sans sécurité, puis FDS fictive reprise (cases cochées par défaut)
const a = ok(L.produitSave(d, { nom: 'Sorbate fictif (sécurité 0.99)', categorie: 'oeno', unite: 'g', actif: true }), 'produit'); const cible = { type: 'produit', id: a.id };
const lire = (texte, fichier) => { const x = L.fpLire(texte, { fichier, genre: 'fds', domaine: 'oenologique' }); return L.fpReunir([{ genre: 'fds', date: x.date, fichier, vals: x.vals, src: {} }]); };
const R1 = lire(TX.sorbateFds, 'FDS sorbate fictif.txt'); const P1 = L.fpPropositions(d, cible, R1, false).filter((x) => x.complete);
L.fpAppliquer(d, cible, Object.fromEntries(P1.map((x) => [x.k, x.v])), { source: 'Fiche : FDS sorbate fictif.txt' });
// 2. second document fictif : des gants en plus — ajoutés à la liste
const R2 = { vals: { epi: ['gants'], pictos: ['SGH07'] }, src: {}, conflits: [] }; const P2 = L.fpPropositions(d, cible, R2, false);
if (P2.length !== 1 || !P2[0].ajout) throw new Error('ajout à la liste attendu');
L.fpAppliquer(d, cible, { epi: P2[0].v }, { source: 'Fiche : second document fictif' });
const p = d.produits.find((x) => x.id === a.id); if (p.epi.join() !== 'gants,lunettes' || p.pictos.join() !== 'SGH07') throw new Error(`sécurité inattendue : ${p.epi} / ${p.pictos}`);
// 3. intrant avec des « précisions » d'avant
const b = ok(L.produitSave(d, { nom: 'Colle fictive (précisions 0.99)', categorie: 'oeno', unite: 'g', actif: true, allergenes: 'lysozyme issu de l’œuf (texte fictif)', usageBio: 'règlement (UE) 2018/848 (texte fictif)' }), 'produit 2');
const q = d.produits.find((x) => x.id === b.id); if (!q.allergenes || !q.usageBio) throw new Error('précisions non gardées');
d.meta = d.meta || {}; d.meta.modifLe = '2026-12-20T10:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.99.0-alpha.2-securite.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log('écrit', out, '—', d.produits.length, 'produits ;', p.nom, p.mention, p.pictos, p.epi, '|', p.epiConditions);
