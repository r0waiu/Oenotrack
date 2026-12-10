/* ============ INSTALLER ŒNOTRACK SUR CHAQUE SYSTÈME (0.66.0-alpha.1) ============
   Œnotrack en ligne s'installe comme une application (application web progressive), sans magasin d'applications, sur Windows, macOS,
   iPhone et iPad, Android et Linux. Ce fichier (sans interface, testable en Node) reconnaît le système et le navigateur d'après
   l'identification du navigateur (`installSysteme`, `installNavigateur`) et donne les gestes à faire (`installEtapes`) ; l'interface
   (`InstallerGuide`, 68j) les montre sur la page de présentation, dans Paramètres › Affichage & application, depuis l'icône 📲 en bas
   à droite et le lien du pied de page. 0.66.0-alpha.3 (demande de l'exploitation) : bandeau retiré (l'icône suffit) ; application
   installée reconnue dans tous les modes d'affichage d'une application (`installModeApp`). Textes traduits (table 17zzza). */
const INSTALL_SYSTEMES = [
  { id: 'windows', nom: 'Windows', icone: '🪟' },
  { id: 'macos', nom: 'macOS', icone: '💻' },
  { id: 'ios', nom: 'iPhone et iPad', icone: '📱' },
  { id: 'android', nom: 'Android', icone: '🤖' },
  { id: 'linux', nom: 'Linux', icone: '🐧' },
];
const INSTALL_NAVIGATEURS = { chrome: 'Chrome', edge: 'Edge', firefox: 'Firefox', safari: 'Safari', samsung: 'Samsung Internet', opera: 'Opera', autre: '' };
// système d'après l'identification du navigateur ; un iPad récent se présente comme un Mac : écran tactile → iPad (`tactile`)
function installSysteme(ua, tactile) {
  const u = String(ua || '');
  if (/Android/i.test(u)) return 'android';
  if (/iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && tactile)) return 'ios';
  if (/Windows/.test(u)) return 'windows';
  if (/Macintosh|Mac OS X/.test(u)) return 'macos';
  if (/CrOS/.test(u)) return '';
  if (/Linux|X11/.test(u)) return 'linux';
  return '';
}
function installNavigateur(ua) {
  const u = String(ua || '');
  if (/EdgA?\/|EdgiOS\//.test(u)) return 'edge';
  if (/SamsungBrowser\//.test(u)) return 'samsung';
  if (/Firefox\/|FxiOS\//.test(u)) return 'firefox';
  if (/OPR\/|Opera/.test(u)) return 'opera';
  if (/CriOS\/|Chrome\/|Chromium\//.test(u)) return 'chrome';
  if (/Safari\//.test(u)) return 'safari';
  return 'autre';
}
// gestes par système et par navigateur ; `navs` : navigateurs qui installent, le premier est conseillé ; `chromium` = Chrome, Edge, Opera, Brave…
const INSTALL_ORDI_CHROMIUM = ['Cliquez sur l’icône d’installation, à droite de la barre d’adresse (un écran avec une flèche).', 'Ou ouvrez le menu du navigateur et choisissez « Installer Œnotrack… » (dans Chrome, parfois sous « Caster, enregistrer et partager » ; dans Edge, sous « Applications »).', 'Confirmez avec « Installer ».'];
const INSTALL_GESTES = {
  windows: { navs: ['edge', 'chrome', 'opera'], conseille: 'edge', etapes: { chromium: INSTALL_ORDI_CHROMIUM }, resultat: 'Œnotrack s’ouvre dans sa propre fenêtre et se retrouve dans le menu Démarrer ; vous pouvez l’épingler à la barre des tâches.' },
  macos: { navs: ['safari', 'chrome', 'edge', 'opera'], conseille: 'safari', etapes: { safari: ['Dans Safari (macOS Sonoma ou plus récent), ouvrez le menu Fichier.', 'Choisissez « Ajouter au Dock ».', 'Confirmez avec « Ajouter ».'], chromium: INSTALL_ORDI_CHROMIUM }, resultat: 'Œnotrack apparaît dans le Dock et le Launchpad, dans sa propre fenêtre.' },
  ios: { navs: ['safari', 'chrome', 'edge', 'firefox'], conseille: 'safari', etapes: { safari: ['Touchez le bouton Partager (un carré avec une flèche vers le haut).', 'Faites défiler et choisissez « Sur l’écran d’accueil ».', 'Touchez « Ajouter ».'], autre: ['Touchez le bouton Partager (dans la barre d’adresse ou dans le menu ⋯).', 'Choisissez « Sur l’écran d’accueil ».', 'Touchez « Ajouter ».'] }, resultat: 'L’icône d’Œnotrack apparaît sur l’écran d’accueil ; il s’ouvre en plein écran.' },
  android: { navs: ['chrome', 'samsung', 'edge', 'firefox', 'opera'], conseille: 'chrome', etapes: { chromium: ['Ouvrez le menu ⋮ (en haut à droite).', 'Choisissez « Installer l’application » (ou « Ajouter à l’écran d’accueil »).', 'Confirmez avec « Installer ».'], samsung: ['Ouvrez le menu ☰ (en bas à droite).', 'Choisissez « Ajouter la page à » › « Écran d’accueil ».', 'Confirmez avec « Ajouter ».'], edge: ['Ouvrez le menu ⋯ (en bas).', 'Choisissez « Ajouter au téléphone ».', 'Confirmez avec « Installer ».'], firefox: ['Ouvrez le menu ⋮.', 'Choisissez « Ajouter à l’écran d’accueil ».', 'Confirmez avec « Ajouter ».'] }, resultat: 'Œnotrack apparaît avec vos autres applications et s’ouvre en plein écran.' },
  linux: { navs: ['chrome', 'edge', 'opera'], conseille: 'chrome', etapes: { chromium: INSTALL_ORDI_CHROMIUM }, resultat: 'Œnotrack s’ajoute au menu des applications de votre bureau, dans sa propre fenêtre.' },
};
const installChromium = (nav) => nav === 'chrome' || nav === 'edge' || nav === 'opera';
function installEtapesDe(g, nav) {
  if (g.etapes[nav]) return g.etapes[nav];
  if (installChromium(nav) && g.etapes.chromium) return g.etapes.chromium;
  return g.etapes.autre || null;
}
// → { systeme, navigateur (celui dont les gestes sont donnés), etapes, resultat, navigateurs (noms), conseil ('' ou texte) }
function installEtapes(systeme, nav) {
  const g = INSTALL_GESTES[systeme]; if (!g) return null;
  const ok = g.navs.includes(nav);
  const n = ok ? nav : g.conseille;
  const etapes = installEtapesDe(g, n) || installEtapesDe(g, g.conseille);
  const navigateurs = g.navs.map((x) => INSTALL_NAVIGATEURS[x]).join(', ');
  const conseil = ok || !nav || nav === 'autre' ? '' : `${INSTALL_NAVIGATEURS[nav] || nav} n’installe pas toujours Œnotrack : le plus simple est d’ouvrir cette adresse dans ${INSTALL_NAVIGATEURS[g.conseille]}.`;
  return { systeme, navigateur: n, etapes: etapes.slice(), resultat: g.resultat, navigateurs, conseil };
}
// 0.66.0-alpha.3 : Œnotrack ouvert comme application installée — tous les modes d'affichage d'une application, pas seulement « standalone »
// (le manifeste autorise aussi « minimal-ui ») ; `correspond(requête)` = window.matchMedia(requête).matches
const INSTALL_MODES_APP = ['standalone', 'minimal-ui', 'fullscreen', 'window-controls-overlay'];
const installModeApp = (correspond) => INSTALL_MODES_APP.some((m) => { try { return !!correspond(`(display-mode: ${m})`); } catch (e) { return false; } });
// icône 📲 flottante en bas de l'écran tant qu'Œnotrack n'est pas installé : seulement sur Œnotrack en ligne (manifeste), hors d'un cadre,
// masquable par « Ne plus afficher l’icône » (clé propre à l'appareil, jamais dans la base) ; une installation acceptée la marque « installe »
const INSTALL_ICONE_CLE = 'oenotrack-installer-icone';
function installIconeEtat() { try { const v = JSON.parse(window.localStorage.getItem(INSTALL_ICONE_CLE) || 'null'); return v && typeof v === 'object' ? String(v.choix || 'ferme') : ''; } catch (e) { return ''; } }
function installIconeVu() { return !!installIconeEtat(); }
function installIconeMarquer(choix) { try { window.localStorage.setItem(INSTALL_ICONE_CLE, JSON.stringify({ choix: choix || 'ferme', le: new Date().toISOString() })); } catch (e) { /* stockage indisponible */ } }
const installProposable = ({ installee, cadre, enLigne }) => !installee && !cadre && !!enLigne;
const installIconeAAfficher = (o) => installProposable(o) && !o.vu;
// lien du pied de page : toujours là tant qu'Œnotrack n'est pas installé, même après « Ne plus afficher l’icône » ; jamais dans l'application
// installée ni après une installation acceptée sur cet appareil (`installeIci`)
const installPiedAAfficher = (o) => installProposable(o) && !o.installeIci;
