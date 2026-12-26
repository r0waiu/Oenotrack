// Compilation : concatène src/*.js(x) → compile le JSX (esbuild) → injecte dans src/head.html → dist/cuverie.html
// Options (0.29.0-alpha.1) :
//   --dev              code lisible (non compacté), pour déboguer ; par défaut le code est compacté (espaces, syntaxe, noms locaux), les noms
//                      globaux restent intacts (les tests et la console appellent les fonctions par leur nom)
//   --source           joint le code source JSX complet dans la page (bloc <script type="text/plain" id="jsx-source">) ; par défaut
//                      il n'est plus joint : le code source est publié à part (code-source.zip du paquet web, dépôt GitHub)
//   --sortie=chemin    fichier produit (défaut : dist/cuverie.html)
//   --silencieux       n'affiche que les erreurs
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import crypto from 'crypto';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const esbuild = require('/opt/npm-tools/node_modules/esbuild');

const args = process.argv.slice(2); const opt = (n) => args.includes(`--${n}`); const val = (n) => { const a = args.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : null; };
const inconnues = args.filter((a) => !/^--(dev|source|silencieux|sortie=.+)$/.test(a)); if (inconnues.length) { console.error(`Option inconnue : ${inconnues.join(' ')} (options : --dev, --source, --sortie=chemin, --silencieux)`); process.exit(2); }
const dev = opt('dev'); const avecSource = opt('source'); const silencieux = opt('silencieux');
const dir = path.dirname(new URL(import.meta.url).pathname);
const srcDir = path.join(dir, 'src'); const distDir = path.join(dir, 'dist'); fs.mkdirSync(distDir, { recursive: true });
const sortie = val('sortie') ? path.resolve(val('sortie')) : path.join(distDir, 'cuverie.html');
const files = fs.readdirSync(srcDir).filter(f => /\.(js|jsx)$/.test(f)).sort();
let jsx = '';
for (const f of files) jsx += `\n// ===== ${f} =====\n` + fs.readFileSync(path.join(srcDir, f), 'utf8') + '\n';

fs.writeFileSync(path.join(distDir, 'app.src.jsx'), jsx);
let out;
try {
  out = esbuild.transformSync(jsx, { loader: 'jsx', jsx: 'transform', target: 'es2019', legalComments: 'none', charset: 'utf8',
    ...(dev ? { minify: false } : { minifyWhitespace: true, minifySyntax: true, minifyIdentifiers: true }) });
// 0.38.0-alpha.3 : minifyIdentifiers ne raccourcit que les noms LOCAUX (le code est un script, pas un module : fonctions et constantes
// globales gardent leur nom, les tests et la console les appellent toujours) — environ 100 Ko de moins
} catch (e) {
  console.error('ERREUR DE COMPILATION'); console.error(e.errors ? e.errors.map(x => `${x.location ? x.location.line + ':' + x.location.column : ''} ${x.text}`).join('\n') : e);
  process.exit(1);
}
fs.writeFileSync(path.join(distDir, 'app.js'), out.code);

// 0.38.0-alpha.1 : Tailwind précompilé (plus de compilateur chargé depuis un CDN à l'ouverture) et bibliothèques vérifiées
// (empreintes de src/16r-bibliotheques.js comparées aux paquets npm installés : la construction s'arrête si l'une ne correspond plus)
const NM = '/opt/npm-tools/node_modules';
const bibTexte = fs.readFileSync(path.join(srcDir, '16r-bibliotheques.js'), 'utf8');
const BIB = JSON.parse(bibTexte.slice(bibTexte.indexOf('{', bibTexte.indexOf('/*BIB-DEBUT*/')), bibTexte.lastIndexOf('}', bibTexte.indexOf('/*BIB-FIN*/')) + 1));
const bibFichier = (b) => path.join(NM, b.npm.replace(/@[^@/]+$/, ''), b.fichier);
const bibPb = [];
for (const [nom, b] of Object.entries(BIB)) {
  const f = bibFichier(b); if (!fs.existsSync(f)) { bibPb.push(`${nom} : ${f} absent (npm install ${b.npm})`); continue; }
  const v = JSON.parse(fs.readFileSync(path.join(NM, b.npm.replace(/@[^@/]+$/, ''), 'package.json'), 'utf8')).version; if (`${b.npm.replace(/@[^@/]+$/, '')}@${v}` !== b.npm) bibPb.push(`${nom} : version ${v} installée, ${b.npm} attendue`);
  const o = fs.readFileSync(f); const h = `sha384-${crypto.createHash('sha384').update(o).digest('base64')}`; if (h !== b.sri) bibPb.push(`${nom} : empreinte ${h} ≠ ${b.sri}`);
  if (b.sha256 && `sha256-${crypto.createHash('sha256').update(o).digest('base64')}` !== b.sha256) bibPb.push(`${nom} : empreinte SHA-256 différente`);
}
if (bibPb.length) { console.error('BIBLIOTHÈQUES NON VÉRIFIÉES\n' + bibPb.join('\n')); process.exit(1); }
const TW_CONFIG = {
  content: [{ raw: jsx, extension: 'jsx' }, { raw: fs.readFileSync(path.join(srcDir, 'head.html'), 'utf8'), extension: 'html' }],
  theme: { extend: {
    colors: { bg: 'var(--bg)', surface: 'var(--surface)', surface2: 'var(--surface2)', ink: 'var(--ink)', ink2: 'var(--ink2)', line: 'var(--line)', accent: 'var(--accent)', accentSoft: 'var(--accentSoft)', accentInk: 'var(--accentInk)', gold: 'var(--gold)', goldSoft: 'var(--goldSoft)', ok: 'var(--ok)', okSoft: 'var(--okSoft)', warn: 'var(--warn)', warnSoft: 'var(--warnSoft)', bad: 'var(--bad)', badSoft: 'var(--badSoft)', qconv: 'var(--qconv)', qbio: 'var(--qbio)', qdem: 'var(--qdem)' },
    borderColor: { DEFAULT: 'var(--line)' },
    fontFamily: { display: ['"Barlow Condensed"', 'Arial Narrow', 'sans-serif'], sans: ['Barlow', 'system-ui', 'sans-serif'], mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'], serif: ['"Cormorant Garamond"', 'Georgia', 'serif'] },
  } },
};
const twReq = createRequire(fs.realpathSync(path.join(NM, 'tailwindcss', 'package.json')));
const twCss = (await twReq('postcss')([twReq('tailwindcss')(TW_CONFIG)]).process('@tailwind base;@tailwind components;@tailwind utilities;', { from: undefined })).css;
const twMin = esbuild.transformSync(twCss, { loader: 'css', minify: true, legalComments: 'none' }).code;
let head = fs.readFileSync(path.join(srcDir, 'head.html'), 'utf8');
head = head.replace('/*__TAILWIND__*/', () => twMin.replace(/<\/style/gi, '<\\/style'));
for (const [nom, b] of Object.entries(BIB)) head = head.split(`__SRI_${nom}__`).join(b.sri);
const safe = s => s.replace(/<\/script/gi, '<\\/script');
head = head.replace('/*__APPJS__*/', () => safe(out.code)).replace('<!--__JSXSRC__-->', () => (avecSource ? `<script type="text/plain" id="jsx-source">\n${safe(jsx)}\n</script>` : ''));
// 0.58.0-alpha.2 (audit A6) : politique de sécurité du contenu du fichier seul (dist/cuverie.html) — scripts de la page (empreintes SHA-256 des
// scripts en ligne), bibliothèques de jsDelivr /npm/ (vérifiées par leur empreinte), connexion Google, modules vérifiés importés depuis la mémoire
// (blob:) ; connexions limitées aux services d'Œnotrack (comme tools/paquet-web.py, qui remplace cette balise par la politique du site).
// Le harnais de tests (test/ui.mjs) retire la balise, comme les attributs integrity (copies de test servies sur http://app.test/).
// 0.92.0-alpha.1 (audit S-m15) : jsDelivr limité aux paquets et versions exactes de BIB_TABLE (avant : tout /npm/, donc n'importe quel paquet
// npm exécutable en cas d'injection) — un chemin qui finit par « / » vaut pour tout ce qu'il contient
const CSP_CDN = [...new Set(Object.values(BIB).map((b) => `https://cdn.jsdelivr.net/npm/${b.npm}/`))].sort();
const CSP_CONNECT = ["'self'", 'blob:', 'data:', ...CSP_CDN, 'https://api.anthropic.com', 'https://api.openai.com', 'https://generativelanguage.googleapis.com', 'https://api.mistral.ai', 'https://openrouter.ai',
  'https://www.googleapis.com', 'https://oauth2.googleapis.com', 'https://accounts.google.com', 'https://graph.microsoft.com', 'https://login.microsoftonline.com', 'https://login.live.com',
  'https://api.onedrive.com', 'https://*.sharepoint.com', 'https://*.1drv.com', 'https://*.livefilestore.com', 'https://*.microsoftpersonalcontent.com',
  'https://api.dropboxapi.com', 'https://content.dropboxapi.com', 'https://*.dropboxusercontent.com',
  'http://localhost:11434', 'http://localhost:1234', 'http://127.0.0.1:11434', 'http://127.0.0.1:1234', 'https://cadastre.s3.rbx.io.cloud.ovh.net', 'https://data.geopf.fr'];
const cspHashes = [...new Set([...head.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${crypto.createHash('sha256').update(m[1], 'utf8').digest('base64')}'`))].sort();
const cspFichier = ["default-src 'self'", `script-src 'self' ${cspHashes.join(' ')} 'wasm-unsafe-eval' blob: ${CSP_CDN.join(' ')} https://accounts.google.com/gsi/client`, "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com/gsi/style", "font-src 'self' data: https://fonts.gstatic.com", "img-src 'self' data: blob:", "media-src 'self' blob:",
  `connect-src ${CSP_CONNECT.join(' ')}`, "frame-src 'self' blob: https://accounts.google.com", "object-src 'none'", "base-uri 'self'", "form-action 'self'"].join('; ');
head = head.replace('<title>Œnotrack</title>', () => `<title>Œnotrack</title>\n<meta http-equiv="Content-Security-Policy" content="${cspFichier}">`);
if (!head.includes('http-equiv="Content-Security-Policy"')) { console.error('ERREUR : balise de la politique de sécurité (CSP) non insérée (titre de head.html changé ?)'); process.exit(1); }
// 0.203.0-alpha.1 (audit L8-02) : l'hébergeur du site refuse un fichier de plus de 25 Mio — prévenir à 22, s'arrêter à 24,5 (tools/taille-page.json,
// aussi lu par paquet-web.py) ; code lisible ou source jointe : jamais publiés, non concernés
const TAILLE = JSON.parse(fs.readFileSync(path.join(dir, 'tools', 'taille-page.json'), 'utf8')); const MIO = 1048576; const mio = (n) => (n / MIO).toFixed(1).replace('.', ',');
const pesee = Buffer.byteLength(head, 'utf8'); const publiee = !dev && !avecSource;
if (publiee && pesee > TAILLE.arretMio * MIO) { console.error(`ERREUR : la page pèse ${mio(pesee)} Mio — l’hébergeur du site refuse un fichier de plus de ${TAILLE.limiteMio} Mio (arrêt à ${String(TAILLE.arretMio).replace('.', ',')} Mio). Il faut alléger la page (tables de traduction, données de référence) avant de publier.`); process.exit(1); }
if (publiee && pesee > TAILLE.alerteMio * MIO) console.error(`ATTENTION : la page pèse ${mio(pesee)} Mio, la limite de l’hébergeur est de ${TAILLE.limiteMio} Mio : à alléger bientôt.`);
fs.writeFileSync(sortie, head);
if (!silencieux) {
  const ko = (n) => `${(n / 1024).toFixed(0)} Ko`; const gz = zlib.gzipSync(Buffer.from(head, 'utf8'), { level: 9 }).length;
  console.log('OK', files.length, 'fichiers;', ko(Buffer.byteLength(head, 'utf8')), `(${ko(gz)} compressé pour le réseau)`, dev ? '· lisible (--dev)' : '· compacté', avecSource ? '· source jointe' : '', publiee ? `· marge ${mio(TAILLE.limiteMio * MIO - pesee)} Mio avant la limite de l’hébergeur` : '', '→', path.relative(process.cwd(), sortie) || sortie);
}
