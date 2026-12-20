// 31e-retour.js — 0.152.0-alpha.1 : retour arrière (geste ou bouton « retour » d'Android, balayage depuis le bord sur iPhone, bouton
// « Précédent » du navigateur). Œnotrack tient sur une seule page : chaque fenêtre ouverte et chaque changement d'écran fait par la
// personne ajoute une étape à l'historique du navigateur ; « retour » défait la dernière étape au lieu de quitter l'application.
// Ce fichier ne prend que les décisions (testables en Node) : l'historique lui-même est tenu par l'interface (40f-retour.jsx).
// Une étape = { n (rang dans l'historique), type: 'couche' (fenêtre, menu, recherche) | 'nav' (écran : onglet, sous-onglet), nav? (écran
// d'avant) }. Rang 0 = page de départ, rang 1 = garde (posée au premier geste) qui retient le premier « retour » au premier écran.
const RETOUR_QUITTER_MS = 2000; // second « retour » dans ce délai : l'application se ferme
const RETOUR_ATTENTE_MS = 1500; // retour en arrière lancé par Œnotrack (fenêtre fermée autrement) : délai au-delà duquel on n'attend plus
const RETOUR_QUITTER_TEXTE = 'Refaites retour pour quitter Œnotrack.';
const retourNavEgal = (a, b) => { const x = a || {}; const y = b || {}; return (x.tab || '') === (y.tab || '') && (x.sub || '') === (y.sub || '') && (x.sub2 || '') === (y.sub2 || ''); };
const retourBase = (garde) => (garde ? 1 : 0);
// rang où l'historique doit se trouver : la dernière étape encore ouverte, sinon la garde (ou la page de départ)
const retourCible = (pile, garde) => (Array.isArray(pile) ? pile : []).reduce((m, x) => Math.max(m, num(x && x.n)), retourBase(garde));
// « retour » arrivé au rang n : étapes au-dessus de n défaites — fenêtres fermées de la plus récente à la plus ancienne, écran d'avant la
// plus ancienne des étapes d'écran défaites ; ensuite, rang où aller encore (étapes déjà fermées autrement), fermeture proposée au premier
// écran (rien à défaire), garde à reposer
function retourDecision(pile, n, garde) {
  const P = (Array.isArray(pile) ? pile : []).filter(Boolean); const r = Math.max(0, Math.floor(num(n)));
  const haut = P.filter((x) => num(x.n) > r).sort((a, b) => num(b.n) - num(a.n));
  const navs = haut.filter((x) => x.type === 'nav');
  const reste = P.filter((x) => num(x.n) <= r);
  const fermer = haut.filter((x) => x.type !== 'nav');
  const nav = navs.length ? navs[navs.length - 1].nav || null : null;
  const rien = !fermer.length && !navs.length;
  const gardeApres = !!garde && r >= 1;
  const cible = retourCible(reste, gardeApres);
  return { fermer, nav, reste, rien, quitter: rien && r === 0, garde: gardeApres, aller: cible < r ? cible : null, regarder: r === 0 && !rien };
}
