// Dates des textes légaux (0.203.0-alpha.1, audit L7-04) : chaque texte (mentions, confidentialité, CGU ; licence et réglementation suivies
// aussi) porte la date de sa dernière modification réelle, à côté de l'empreinte du texte (LEGAL_TEXTES, src/18-mentions.js).
//   node tools/textes-legaux.cjs --verifier            code 1 si un texte a changé sans que sa date suive
//   node tools/textes-legaux.cjs --dater [AAAA-MM-JJ]  écrit l'empreinte et la date (aujourd'hui par défaut) des seuls textes changés
// L'empreinte ne tient compte ni des commentaires, ni des attributs data-*, ni des classes, ni des espaces : seulement de ce qui est écrit.
const fs = require('fs'); const path = require('path'); const crypto = require('crypto');
const SRC = path.join(__dirname, '..', 'src'); const FICHIER = path.join(SRC, '18-mentions.js');
const TEXTES = { mentions: 'MentionsDoc', confidentialite: 'ConfidentialiteDoc', cgu: 'CguDoc', licence: 'LicenceDoc', reglementation: 'ReglementationDoc' };
const normal = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '').replace(/\s(data-[\w-]+|className)="[^"]*"/g, '').replace(/LEGAL_DATE|legalMaj\(m, '[a-z]+'\)|m\.maj \|\| /g, '').replace(/\s+/g, ' ').trim();
const morceau = (s, debut, fin) => { const i = s.indexOf(debut); const j = i < 0 ? -1 : s.indexOf(fin, i); if (j < 0) throw new Error(`« ${debut} » introuvable`); return s.slice(i, j); };
function empreintes(legal, mentions) {
  const o = {}; Object.entries(TEXTES).forEach(([id, f]) => {
    const t = normal(morceau(legal, `function ${f}(`, '\n}\n')) + (id === 'confidentialite' ? normal(morceau(mentions, 'const SERVICES_CHARGEMENT = [', '\n];')) : '');
    o[id] = crypto.createHash('sha256').update(t, 'utf8').digest('hex').slice(0, 16);
  }); return o;
}
const lireTable = (mentions) => { const o = {}; for (const m of morceau(mentions, 'const LEGAL_TEXTES = {', '\n};').matchAll(/^\s+(\w+): \{ maj: '(\d{4}-\d{2}-\d{2})', empreinte: '([0-9a-f]*)' \}/gm)) o[m[1]] = { maj: m[2], empreinte: m[3] }; return o; };
const lire = () => ({ legal: fs.readFileSync(path.join(SRC, '68l-legal.jsx'), 'utf8'), mentions: fs.readFileSync(FICHIER, 'utf8') });
function ecarts({ legal, mentions } = lire()) { const E = empreintes(legal, mentions); const T = lireTable(mentions); return Object.keys(TEXTES).filter((id) => !T[id] || T[id].empreinte !== E[id]).map((id) => ({ id, empreinte: E[id], avant: T[id] || null })); }
module.exports = { empreintes, lireTable, ecarts, TEXTES };

if (require.main === module) {
  const a = process.argv.slice(2);
  if (a[0] === '--dater') {
    const d = a[1] || new Date().toISOString().slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) { console.error('Date attendue : AAAA-MM-JJ'); process.exit(2); }
    const X = lire(); let s = X.mentions; const L = ecarts(X);
    L.forEach(({ id, empreinte }) => { const re = new RegExp(`(\\n\\s+${id}: \\{ maj: ')[^']*(', empreinte: ')[^']*'`); if (!re.test(s)) throw new Error(`ligne « ${id} » absente de LEGAL_TEXTES`); s = s.replace(re, `$1${d}$2${empreinte}'`); });
    if (L.length) fs.writeFileSync(FICHIER, s); console.log(L.length ? `Daté du ${d} : ${L.map((x) => x.id).join(', ')}` : 'Aucun texte changé.');
  } else {
    const L = ecarts(); if (L.length) { console.error(`✗ texte(s) légal(aux) changé(s) sans nouvelle date : ${L.map((x) => x.id).join(', ')} — node tools/textes-legaux.cjs --dater`); process.exit(1); }
    console.log('✓ textes légaux : chaque date correspond au texte affiché');
  }
}
