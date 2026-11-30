// Base de test 0.59.0-alpha.1 (données fictives) : la base 0.58.0-alpha.2 rouverte par cette version — identifiants de la société
// (EVV, accise, n° de récoltant), n° interne des partenaires (format réglé, partenaires numérotés), règle de codification avec un
// élément « Selon… » et le n° interne du partenaire, condition « est l'un de », mise en forme « lettres et chiffres seulement »
// → test/fixtures/base-0.59.0-alpha.1-codification.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, entrepriseIdentifiantSet, partenaireNumReglageSet, partenairesNumeroter, apporteurSave, codifVersionSet, CODIF_MODELES, clone };')({});
const ok = (r) => { if (!r || !r.ok) throw new Error((r && r.msg) || 'échec'); return r; };
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.58.0-alpha.2-audit.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
ok(L.entrepriseIdentifiantSet(d, 'evv', 'FR5100000099')); ok(L.entrepriseIdentifiantSet(d, 'accise', 'FR099999E0001')); ok(L.entrepriseIdentifiantSet(d, 'recoltant', 'NM-99001'));
ok(L.partenaireNumReglageSet(d, { prefixe: 'AP', chiffres: 2 })); ok(L.partenairesNumeroter(d));
const a0 = d.apporteurs[0]; ok(L.apporteurSave(d, { ...L.clone(a0), ident: 'CVI 51 999 001', numInterne: 'AP90' }, a0.id));
// règle des lots de moûts reçus : n° interne du partenaire + lettre selon la couleur + année + compteur par partenaire
const selon = L.clone(L.CODIF_MODELES.find((m) => m.id === 'couleur-selon').briques[0]); selon.cas[0].si = { variable: 'couleur', test: 'parmi', valeurs: ['blanc', 'rose'] };
ok(L.codifVersionSet(d, 'mout_recu', { des: '2027-01-01', note: 'Règle fictive 0.59', briques: [
  { type: 'variable', variable: 'apporteurNum', rendu: 'valeur', defaut: 'EXP', nom: 'partenaire' }, { type: 'sep', valeur: '-' }, selon,
  { type: 'variable', variable: 'apporteurIdent', rendu: 'valeur', alnum: true, garder: 4, garderDe: 'fin', si: { variable: 'apporteurIdent', test: 'rempli' } },
  { type: 'date', champ: 'annee', chiffres: 2, encodage: 'chiffres' }, { type: 'compteur', chiffres: 2, alphabet: 'num', raz: 'campagne', depart: 1, pas: 1, razParties: ['partenaire'] }] }, { par: 'u-fictif', le: '2026-12-30T09:00:00Z' }));
d.meta.modifLe = '2026-12-30T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.59.0-alpha.1-codification.json'), JSON.stringify(d));
console.log('base-0.59.0-alpha.1-codification.json :', d.apporteurs.map((a) => a.numInterne).join(', '));
