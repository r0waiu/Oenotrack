// Base de test 0.119.0-alpha.1 (données fictives) : la base 0.118.0-alpha.1 « catalogue » ouverte par cette version, puis :
// - identifiants déjà actifs dans la base reçue ; « admin » (Administrateur) gardé, ajout de « oper » (Opérateur de chai), « labo » (Laboratoire / œnologue, droits de
//   dégustation réglés : animer et résultats, sans le mode expert) — empreintes de mot de passe fictives (aucune connexion possible) ;
// - séance « Séance fictive 0.119 » animée par « admin » : dégustateurs « oper » (compte), « Claire Invitée » (invitée, code de séance
//   246810) et « Bruno Fictif » (sans compte) ; une fiche de « oper » et une de Claire ;
// - séance d'avant 0.119 (sans animateur ni rôles) gardée telle quelle.
// Sert au bloc 178. → test/fixtures/base-0.119.0-alpha.1-acces.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, utilisateurSave, profilSave, profilDe, degSave, degEvalSave, degCodeEmpreinte, degDe };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.118.0-alpha.1-catalogue.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
const mdp = (x) => ({ algo: 'PBKDF2-SHA256', iter: 600000, sel: Buffer.from(`sel-fictif-${x}`).toString('base64'), cle: Buffer.from(`cle-fictive-${x}`).toString('base64') });
const a = d.utilisateurs.find((u) => u.identifiant === 'admin'); if (!a) throw new Error('admin absent');
const o = ok(L.utilisateurSave(d, { identifiant: 'oper', nom: 'Oper Fictif', profilId: 'pf_operateur', mdp: mdp('oper') }), 'oper');
const lb = ok(L.utilisateurSave(d, { identifiant: 'labo', nom: 'Labo Fictif', profilId: 'pf_labo', mdp: mdp('labo') }), 'labo');
const pl = L.profilDe(d, 'pf_labo'); ok(L.profilSave(d, { nom: pl.nom, description: pl.description, modules: pl.modules, speciaux: pl.speciaux || {}, degustation: { animer: true, resultats: true, decider: false, expert: false } }, 'pf_labo'), 'profil labo');
const s0 = ok(L.degSave(d, { date: '2026-12-15', etape: 'vin_clair', genre: 'fiche', fiche: 'complete', titre: 'Séance fictive 0.119', echantillons: [{ libelle: 'Cuve fictive A', couleur: 'blanc' }, { libelle: 'Cuve fictive B', couleur: 'blanc' }],
  degustateurs: [{ uid: o.id, nom: 'Oper Fictif' }, { nom: 'Claire Invitée', invite: true }, { nom: 'Bruno Fictif' }], animateurId: a.id }, null, a.id), 'séance');
const s = L.degDe(d, s0.id); const [gO, gC] = s.degustateurs;
s.roles[gC.id] = { ...s.roles[gC.id], codeH: L.degCodeEmpreinte(s, '246810'), codeLe: '2026-12-15T09:00:00Z' };
ok(L.degEvalSave(d, s.id, { echantillonId: s.echantillons[0].id, degustateurId: gO.id, note: '14', decision: 'retenu' }, o.id), 'fiche oper');
ok(L.degEvalSave(d, s.id, { echantillonId: s.echantillons[1].id, degustateurId: gC.id, note: '12', commentaire: 'Fiche fictive' }, a.id), 'fiche Claire');
const fin = L.normalizeDb(d); L.syncConfig(fin); fin.meta.version = L.APP_VERSION; fin.meta.modifLe = '2026-12-15T23:59:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.119.0-alpha.1-acces.json');
fs.writeFileSync(out, JSON.stringify(fin));
console.log(L.APP_VERSION, '→', out, '| séance', s.id, '| rôles', JSON.stringify(s.roles), '| animateur', s.animateurId);
