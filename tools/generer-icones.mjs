// Icônes de toutes les plateformes (0.61.0-alpha.1), depuis les sources du logo : branding/logo/svg/ (monogramme Œ).
// Rendu des SVG par le Chromium de Playwright (déjà installé pour les tests), .ico et .icns écrits ici (entrées PNG),
// icônes sans transparence (iOS, apple-touch-icon) aplaties par Pillow. Remplace tools/icones.mjs (ancien logo).
// Couleurs (choix validé, confirmé en 0.65.0-alpha.1) : celles de la charte de base « Œnotrack » — fond ardoise #1E242B, Œ craie #F9F8F6,
// t (monogramme A1) et bulles or champagne #D2B26A / #E3C88A —
// appliquées ici aux sources du kit (vert vigne, blanc, or), qui restent inchangées dans branding/logo/.
// Sous 32 px rendus : version simplifiée (trait de 5, une seule bulle : oenotrack-monogramme-simplifie.svg), dérivée de la même source.
// 0.80.0-alpha.1 (demande de l'exploitation : un logo vectoriel utilisable) : favicon.svg prend les trois bulles (favicon complet, dérivé
// du favicon simplifié du kit) ; favicon.ico garde la version simplifiée en 16 et 32 px et prend les trois bulles en 48 px ;
// logos vectoriels aux couleurs de la charte de base dans branding/icones/svg/ (monogramme et logo complet, clair et sombre).
// Aucun projet natif dans le dépôt : iOS, Android, macOS, Windows et Linux sont rangés dans branding/icones/<plateforme>/ pour plus tard ;
// web/ sert au site (tools/paquet-web.py les copie dans le paquet). Usage : node tools/generer-icones.mjs
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
const require = createRequire(import.meta.url); const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const RACINE = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const SRC = path.join(RACINE, 'branding', 'logo', 'svg'); const OUT = path.join(RACINE, 'branding', 'icones');
const lire = (n) => fs.readFileSync(path.join(SRC, n), 'utf8');
const ecrire = (f, data) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); };
const ARDOISE = '#1E242B'; const CRAIE = '#F9F8F6'; const OR_CLAIR = '#E3C88A'; const OR = '#B49249';
// 0.65.0-alpha.1 : t doré du monogramme A1 — or champagne de la charte de base, plus soutenu que les bulles (clair #8C6E2F, sur fond ardoise #D2B26A)
const T_CLAIR = '#D2B26A'; const T_FONCE = '#8C6E2F';

// ---- sources et variantes dérivées (sans <title> : jamais d'infobulle)
const sansTitre = (s) => s.replace(/<title>[^<]*<\/title>/g, '');
const simple = lire('oenotrack-monogramme-simplifie.svg'); const bulleSimple = simple.match(/<circle cx="18" cy="30" r="4"[^>]*\/>/)[0];
// version simplifiée d'une source : trait de 5, les trois bulles remplacées par la bulle unique (même couleur)
const simplifier = (s) => {
  const bulles = [...s.matchAll(/<circle cx="[\d.]+" cy="[\d.]+" r="(?:3|2\.2|1\.5)" fill="([^"]+)"\/>/g)];
  if (bulles.length !== 3) throw new Error('bulles introuvables');
  let r = s.replace(bulles[0][0], bulleSimple.replace(/fill="[^"]+"/, `fill="${bulles[0][1]}"`)).replace(bulles[1][0], '').replace(bulles[2][0], '');
  return r.replace(/stroke-width="4"/g, 'stroke-width="5"');
};
// icône (fond plein) : vert vigne → ardoise, blanc → craie, or → or champagne clair ; monogramme seul (fond clair) : ardoise et or champagne
// icône (fond plein, kit : vert vigne, blanc, t #C9A24E, bulles #E3B55A) → ardoise, craie, t et bulles or champagne
const charte = (s) => s.replace(/fill="#1F4D3A"/g, `fill="${ARDOISE}"`).replace(/(stroke|fill)="#FFFFFF"/g, `$1="${CRAIE}"`).replace(/stroke="#C9A24E"/g, `stroke="${T_CLAIR}"`).replace(/fill="#E3B55A"/g, `fill="${OR_CLAIR}"`);
// monogramme sur fond clair (kit : vert vigne, t #B98F45, bulles #D9A441) → ardoise et or champagne
const charteClaire = (s) => s.replace(/stroke="#1F4D3A"/g, `stroke="${ARDOISE}"`).replace(/stroke="#B98F45"/g, `stroke="${T_FONCE}"`).replace(/fill="#D9A441"/g, `fill="${OR}"`);
const APP = charte(sansTitre(lire('oenotrack-icone-app-1024.svg'))); const MACOS = charte(sansTitre(lire('oenotrack-icone-macos-1024.svg')));
const MASK = charte(sansTitre(lire('oenotrack-icone-maskable-512.svg'))); const FAV_SIMPLE = charte(sansTitre(lire('favicon.svg')));
// favicon complet : même cadre que le favicon du kit, trait de 5 et les trois bulles du monogramme (or champagne clair)
const FAV = (() => {
  const b = FAV_SIMPLE.match(/<circle cx="18" cy="30" r="4" fill="([^"]+)"\/>/); if (!b) throw new Error('bulle du favicon introuvable');
  return FAV_SIMPLE.replace(b[0], [[18, 31, 3], [24, 21, 2.2], [19, 13, 1.5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${b[1]}"/>`).join('')).replace(/stroke-width="5\.5"/g, 'stroke-width="5"');
})();
// logos vectoriels aux couleurs de la charte de base : clair (ardoise, t #8C6E2F, bulles #B49249) depuis la version couleur du kit,
// sombre (craie, t #D2B26A, bulles #E3C88A, fond transparent) depuis la version « fond sombre »
const charteLogoClaire = (s) => s.replace(/(stroke|fill)="#1F4D3A"/g, `$1="${ARDOISE}"`).replace(/stroke="#B98F45"/g, `stroke="${T_FONCE}"`).replace(/fill="#D9A441"/g, `fill="${OR}"`);
const LOGOS_SVG = {
  'oenotrack-monogramme-clair.svg': charteLogoClaire(sansTitre(lire('oenotrack-monogramme-couleur.svg'))),
  'oenotrack-monogramme-sombre.svg': charte(sansTitre(lire('oenotrack-monogramme-fond-sombre.svg'))),
  'oenotrack-logo-complet-clair.svg': charteLogoClaire(sansTitre(lire('oenotrack-logo-complet-couleur.svg'))),
  'oenotrack-logo-complet-sombre.svg': charte(sansTitre(lire('oenotrack-logo-complet-fond-sombre.svg'))),
};
if (Object.values(LOGOS_SVG).some((s) => /#1F4D3A|#FFFFFF|#D9A441|#B98F45|#C9A24E|#E3B55A/.test(s))) throw new Error('couleurs du kit non remplacées (logos vectoriels)');
const MONO = charteClaire(sansTitre(lire('oenotrack-monogramme-couleur.svg')));
const A_AR = charte(sansTitre(lire('android-adaptive-arriere-plan-108.svg'))); const A_PP = charte(sansTitre(lire('android-adaptive-premier-plan-108.svg'))); const A_MO = sansTitre(lire('android-adaptive-monochrome-108.svg'));
if (![APP, MACOS, MASK, FAV, FAV_SIMPLE, A_AR, A_PP].every((s) => !/#1F4D3A|#FFFFFF|#D9A441|#C9A24E|#E3B55A/.test(s)) || /#1F4D3A|#D9A441|#B98F45/.test(MONO)) throw new Error('couleurs du kit non remplacées');
// iOS 18 : sombre = fond transparent, monogramme craie et or ; teinté = monogramme en niveaux de gris sur fond transparent (le système le teinte)
const APP_SOMBRE = APP.replace(`<rect width="1024" height="1024" fill="${ARDOISE}"/>`, '');
const APP_TEINTE = APP.replace(`<rect width="1024" height="1024" fill="${ARDOISE}"/>`, '').replace(new RegExp(`fill="${OR_CLAIR}"`, 'g'), 'fill="#B8B8B8"').replace(new RegExp(`stroke="${T_CLAIR}"`, 'g'), 'stroke="#D0D0D0"').replace(new RegExp(`stroke="${CRAIE}"`, 'g'), 'stroke="#FFFFFF"');
if (APP_SOMBRE.includes('<rect') || APP_TEINTE.includes('<rect')) throw new Error('fond de l’icône introuvable');
// Android hérité (avant Android 8) : premier plan sur l'arrière-plan, carré arrondi de 90 / 108 (marge comme les icônes du lanceur) ; rond : dans un cercle
const corps = (s) => s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const androidHerite = (rond) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="9 9 90 90"><defs><clipPath id="f">${rond ? '<circle cx="54" cy="54" r="45"/>' : '<rect x="9" y="9" width="90" height="90" rx="12"/>'}</clipPath></defs><g clip-path="url(#f)">${corps(A_AR)}${corps(A_PP)}</g></svg>`;

// ---- rendu
const navigateur = await chromium.launch(); const page = await navigateur.newPage();
async function png(svg, taille, { simplifie = taille < 32 } = {}) {
  const s = (simplifie ? simplifier(svg) : svg).replace(/<svg([^>]*?) width="\d+" height="\d+"/, '<svg$1').replace('<svg ', `<svg width="${taille}" height="${taille}" style="display:block" `);
  await page.setViewportSize({ width: taille, height: taille });
  await page.setContent(`<html><body style="margin:0;background:transparent">${s}</body></html>`);
  return page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: taille, height: taille } });
}
const pngFichier = async (f, svg, taille, o) => { ecrire(f, await png(svg, taille, o)); return f; };
// sans transparence (iOS, apple-touch-icon) : aplati sur l'ardoise par Pillow
const opaque = (f) => execFileSync('python3', ['-I', '-c', `import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGBA'); fond = Image.new('RGBA', im.size, '${ARDOISE}'); fond.alpha_composite(im); fond.convert('RGB').save(sys.argv[1], optimize=True)`, f]);
// .ico : entrées PNG (Windows Vista et ultérieurs, navigateurs)
const ico = (images) => {
  const tete = Buffer.alloc(6); tete.writeUInt16LE(0, 0); tete.writeUInt16LE(1, 2); tete.writeUInt16LE(images.length, 4);
  let off = 6 + 16 * images.length; const entrees = []; const donnees = [];
  for (const [t, b] of images) { const e = Buffer.alloc(16); e.writeUInt8(t >= 256 ? 0 : t, 0); e.writeUInt8(t >= 256 ? 0 : t, 1); e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6); e.writeUInt32LE(b.length, 8); e.writeUInt32LE(off, 12); off += b.length; entrees.push(e); donnees.push(b); }
  return Buffer.concat([tete, ...entrees, ...donnees]);
};
// .icns : entrées PNG (types d'Apple, @1x et @2x de 16 à 512)
const icns = (images) => {
  const blocs = images.map(([type, b]) => { const h = Buffer.alloc(8); h.write(type, 0, 'ascii'); h.writeUInt32BE(b.length + 8, 4); return Buffer.concat([h, b]); });
  const h = Buffer.alloc(8); h.write('icns', 0, 'ascii'); h.writeUInt32BE(8 + blocs.reduce((s, b) => s + b.length, 0), 4); return Buffer.concat([h, ...blocs]);
};
// SVG (rect, cercles, tracés, groupe translate + scale) → VectorDrawable d'Android
const attr = (el, n) => { const m = el.match(new RegExp(` ${n}="([^"]*)"`)); return m ? m[1] : null; };
const cercle = (cx, cy, r) => `M${cx - r},${cy} a${r},${r} 0 1,0 ${2 * r},0 a${r},${r} 0 1,0 ${-2 * r},0`;
function vectorDrawable(svg) {
  const vb = attr(svg.match(/<svg[^>]*>/)[0], 'viewBox').split(' ').map(Number);
  const trace = (el) => {
    const t = el.match(/^<(\w+)/)[1]; let d;
    if (t === 'rect') d = `M0,0h${attr(el, 'width')}v${attr(el, 'height')}h-${attr(el, 'width')}z`;
    else if (t === 'circle') d = cercle(+attr(el, 'cx'), +attr(el, 'cy'), +attr(el, 'r'));
    else d = attr(el, 'd');
    const fill = attr(el, 'fill'); const stroke = attr(el, 'stroke'); const a = [`android:pathData="${d}"`];
    if (fill && fill !== 'none') a.push(`android:fillColor="${fill}"`);
    if (stroke) a.push(`android:strokeColor="${stroke}"`, `android:strokeWidth="${attr(el, 'stroke-width') || 1}"`);
    if (attr(el, 'stroke-linecap')) a.push(`android:strokeLineCap="${attr(el, 'stroke-linecap')}"`);
    return `<path ${a.join(' ')}/>`;
  };
  const elements = (s) => [...s.matchAll(/<(rect|circle|path)\b[^>]*\/>/g)].map((m) => '    ' + trace(m[0])).join('\n');
  const g = svg.match(/<g transform="translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)">([\s\S]*?)<\/g>/);
  const dedans = g ? `  <group android:translateX="${g[1]}" android:translateY="${g[2]}" android:scaleX="${g[3]}" android:scaleY="${g[3]}">\n${elements(g[4])}\n  </group>` : elements(corps(svg));
  return `<?xml version="1.0" encoding="utf-8"?>\n<!-- Généré par tools/generer-icones.mjs depuis branding/logo/svg/ : ne pas modifier à la main -->\n<vector xmlns:android="http://schemas.android.com/apk/res/android"\n  android:width="${vb[2]}dp" android:height="${vb[3]}dp" android:viewportWidth="${vb[2]}" android:viewportHeight="${vb[3]}">\n${dedans}\n</vector>\n`;
}

const fichiers = {};
const note = (plateforme, f) => { (fichiers[plateforme] = fichiers[plateforme] || []).push(path.relative(RACINE, f)); };
// ---- Web / PWA
{
  const D = path.join(OUT, 'web');
  ecrire(path.join(D, 'favicon.svg'), FAV); note('web', path.join(D, 'favicon.svg'));
  ecrire(path.join(D, 'safari-pinned-tab.svg'), sansTitre(lire('safari-pinned-tab.svg'))); note('web', path.join(D, 'safari-pinned-tab.svg'));
  ecrire(path.join(D, 'favicon.ico'), ico([[16, await png(FAV_SIMPLE, 16, { simplifie: false })], [32, await png(FAV_SIMPLE, 32)], [48, await png(FAV, 48)]])); note('web', path.join(D, 'favicon.ico'));
  for (const [n, t] of [['icone-192.png', 192], ['icone-512.png', 512]]) note('web', await pngFichier(path.join(D, n), APP, t));
  note('web', await pngFichier(path.join(D, 'icone-maskable-512.png'), MASK, 512));
  const at = await pngFichier(path.join(D, 'apple-touch-icon.png'), APP, 180); opaque(at); note('web', at);
}
// ---- iOS (Assets.xcassets › AppIcon.appiconset : 1024 unique, sombre et teinté iOS 18 ; tailles historiques à côté)
{
  const D = path.join(OUT, 'ios', 'Assets.xcassets', 'AppIcon.appiconset');
  const f = await pngFichier(path.join(D, 'AppIcon-1024.png'), APP, 1024); opaque(f); note('ios', f);
  note('ios', await pngFichier(path.join(D, 'AppIcon-1024-sombre.png'), APP_SOMBRE, 1024));
  note('ios', await pngFichier(path.join(D, 'AppIcon-1024-teinte.png'), APP_TEINTE, 1024));
  ecrire(path.join(D, 'Contents.json'), JSON.stringify({ images: [
    { filename: 'AppIcon-1024.png', idiom: 'universal', platform: 'ios', size: '1024x1024' },
    { appearances: [{ appearance: 'luminosity', value: 'dark' }], filename: 'AppIcon-1024-sombre.png', idiom: 'universal', platform: 'ios', size: '1024x1024' },
    { appearances: [{ appearance: 'luminosity', value: 'tinted' }], filename: 'AppIcon-1024-teinte.png', idiom: 'universal', platform: 'ios', size: '1024x1024' },
  ], info: { author: 'xcode', version: 1 } }, null, 2) + '\n'); note('ios', path.join(D, 'Contents.json'));
  ecrire(path.join(OUT, 'ios', 'Assets.xcassets', 'Contents.json'), JSON.stringify({ info: { author: 'xcode', version: 1 } }, null, 2) + '\n');
  // iPhone, iPad, App Store (Xcode antérieurs à 14) : 20, 29, 40, 58, 60, 76, 80, 87, 120, 152, 167, 180, 1024 px
  for (const t of [20, 29, 40, 58, 60, 76, 80, 87, 120, 152, 167, 180, 1024]) { const g = await pngFichier(path.join(OUT, 'ios', 'tailles', `AppIcon-${t}.png`), APP, t); opaque(g); note('ios', g); }
}
// ---- Android (icône adaptative : premier plan, arrière-plan, monochrome Android 13+ ; PNG hérités ; Play Store)
{
  const R = path.join(OUT, 'android', 'res');
  for (const [n, s] of [['ic_launcher_background', A_AR], ['ic_launcher_foreground', A_PP], ['ic_launcher_monochrome', A_MO]]) { const f = path.join(R, 'drawable', `${n}.xml`); ecrire(f, vectorDrawable(s)); note('android', f); }
  const adapt = '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n  <background android:drawable="@drawable/ic_launcher_background"/>\n  <foreground android:drawable="@drawable/ic_launcher_foreground"/>\n  <monochrome android:drawable="@drawable/ic_launcher_monochrome"/>\n</adaptive-icon>\n';
  for (const n of ['ic_launcher', 'ic_launcher_round']) { const f = path.join(R, 'mipmap-anydpi-v26', `${n}.xml`); ecrire(f, adapt); note('android', f); }
  for (const [d, t] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]]) {
    note('android', await pngFichier(path.join(R, `mipmap-${d}`, 'ic_launcher.png'), androidHerite(false), t, { simplifie: false }));
    note('android', await pngFichier(path.join(R, `mipmap-${d}`, 'ic_launcher_round.png'), androidHerite(true), t, { simplifie: false }));
  }
  const p = await pngFichier(path.join(OUT, 'android', 'play-store-512.png'), APP, 512); opaque(p); note('android', p);
}
// ---- macOS (.icns de 16 à 1024, @1x et @2x ; dossier .iconset pour iconutil)
{
  const D = path.join(OUT, 'macos'); const I = path.join(D, 'oenotrack.iconset'); const cache = {};
  const r = async (t) => (cache[t] = cache[t] || await png(MACOS, t));
  for (const t of [16, 32, 128, 256, 512]) { ecrire(path.join(I, `icon_${t}x${t}.png`), await r(t)); ecrire(path.join(I, `icon_${t}x${t}@2x.png`), await r(t * 2)); note('macos', path.join(I, `icon_${t}x${t}.png`)); note('macos', path.join(I, `icon_${t}x${t}@2x.png`)); }
  ecrire(path.join(D, 'oenotrack.icns'), icns([['icp4', await r(16)], ['ic11', await r(32)], ['icp5', await r(32)], ['ic12', await r(64)], ['icp6', await r(64)], ['ic07', await r(128)], ['ic13', await r(256)], ['ic08', await r(256)], ['ic14', await r(512)], ['ic09', await r(512)], ['ic10', await r(1024)]]));
  note('macos', path.join(D, 'oenotrack.icns'));
}
// ---- Windows (.ico 16, 24, 32, 48, 64, 256)
{
  const f = path.join(OUT, 'windows', 'oenotrack.ico'); const L = [];
  for (const t of [16, 24, 32, 48, 64, 256]) L.push([t, await png(APP, t)]);
  ecrire(f, ico(L)); note('windows', f);
}
// ---- Linux (hicolor 16 → 512, SVG scalable, fichier .desktop)
{
  const D = path.join(OUT, 'linux', 'hicolor');
  for (const t of [16, 22, 24, 32, 48, 64, 128, 256, 512]) note('linux', await pngFichier(path.join(D, `${t}x${t}`, 'apps', 'oenotrack.png'), APP, t));
  const sc = path.join(D, 'scalable', 'apps', 'oenotrack.svg'); ecrire(sc, MONO); note('linux', sc);
  const de = path.join(OUT, 'linux', 'oenotrack.desktop');
  ecrire(de, '[Desktop Entry]\nType=Application\nName=Œnotrack\nComment=Traçabilité de cuverie et de chai\nExec=xdg-open https://oenotrack.pages.dev\nIcon=oenotrack\nTerminal=false\nCategories=Office;\n'); note('linux', de);
}
// ---- logos vectoriels aux couleurs de la charte de base (monogramme et logo complet, clair et sombre)
for (const [n, svg] of Object.entries(LOGOS_SVG)) { const f = path.join(OUT, 'svg', n); ecrire(f, svg); note('svg', f); }
await navigateur.close();
ecrire(path.join(OUT, 'fichiers.json'), JSON.stringify(fichiers, null, 1) + '\n');
for (const [p, l] of Object.entries(fichiers)) console.log(`${p} : ${l.length} fichier(s)`);
