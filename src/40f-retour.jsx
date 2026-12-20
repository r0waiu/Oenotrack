// 40f-retour.jsx — 0.152.0-alpha.1 : retour arrière dans l'application (Android, iPhone, bouton « Précédent » du navigateur)
// Chaque fenêtre (fiche, confirmation, menu, recherche) et chaque changement d'écran ajoute une étape à l'historique du navigateur
// (pushState, même adresse) ; « retour » ferme la dernière fenêtre ouverte, sinon revient à l'écran d'avant. Une fenêtre fermée autrement
// (bouton, Échap) retire son étape : l'historique recule d'office. Au premier écran, un premier « retour » prévient, un second dans les
// deux secondes ferme l'application. Décisions : 31e-retour.js. Jamais dans une page intégrée à un cadre (claude.ai) : l'historique est
// celui de la page qui l'accueille.
const RETOUR = { actif: false, pile: [], n: 0, garde: false, attente: null, tAttente: null, file: [], recal: false, tQuitter: null, quitterJusqua: 0, nav: null, bloque: null, toast: null, enRetour: false };
const retourHist = () => (typeof window !== 'undefined' ? window.history : null);
function retourPossible() { try { return typeof window !== 'undefined' && !!window.history && typeof window.history.pushState === 'function' && window.top === window; } catch (e) { return false; } }
const retourEcrire = (n) => { try { retourHist().pushState({ oe: 1, n }, '', window.location.href); } catch (e) { /* ignoré */ } };
// garde au-dessus de la page de départ (premier geste, et à nouveau deux secondes après « Refaites retour pour quitter »)
function retourPoserGarde() {
  if (!RETOUR.actif || RETOUR.garde || RETOUR.n !== 0 || RETOUR.attente !== null || RETOUR.tQuitter) return;
  RETOUR.garde = true; RETOUR.n = 1; retourEcrire(1);
}
// étape ajoutée (fenêtre ouverte, écran changé) — mise en file quand l'historique est en train de reculer
function retourPousser(e) {
  if (!RETOUR.actif || !e) return e;
  const faire = () => {
    if (e.retire) return;
    if (!RETOUR.garde && RETOUR.n === 0) retourPoserGarde();
    const n = RETOUR.n + 1; e.n = n; RETOUR.pile.push(e); RETOUR.n = n; retourEcrire(n);
  };
  if (RETOUR.attente !== null) RETOUR.file.push(faire); else faire();
  return e;
}
function retourFinAttente() {
  clearTimeout(RETOUR.tAttente); RETOUR.tAttente = null; RETOUR.attente = null;
  const F = RETOUR.file; RETOUR.file = []; F.forEach((f) => { try { f(); } catch (err) { console.error(err); } });
  retourRecaler();
}
function retourAller(cible) {
  const d = cible - RETOUR.n; if (d >= 0) return;
  if (RETOUR.quitteLe && Date.now() - RETOUR.quitteLe < RETOUR_ATTENTE_MS) return; // page en train d'être rechargée ou quittée : un recul l'annulerait
  RETOUR.attente = cible; clearTimeout(RETOUR.tAttente); RETOUR.tAttente = setTimeout(retourFinAttente, RETOUR_ATTENTE_MS);
  try { retourHist().go(d); } catch (err) { retourFinAttente(); }
}
// fenêtre fermée autrement que par « retour » : l'historique recule jusqu'à la dernière étape encore ouverte
function retourRecaler() {
  if (RETOUR.recal || !RETOUR.actif) return; RETOUR.recal = true;
  Promise.resolve().then(() => { RETOUR.recal = false; if (RETOUR.attente !== null) return; const c = retourCible(RETOUR.pile, RETOUR.garde); if (c < RETOUR.n) retourAller(c); });
}
function retourRetirer(e) {
  if (!e || e.retire) return; e.retire = true;
  const i = RETOUR.pile.indexOf(e); if (i < 0) return; RETOUR.pile.splice(i, 1); retourRecaler();
}
function retourPop(ev) {
  if (!RETOUR.actif) return;
  const st = ev && ev.state;
  // entrée sans marque : nouvelle entrée ajoutée par le navigateur (lien « #… » suivi, qui déclenche aussi popstate), marquée à son rang
  if (!(st && st.oe)) { RETOUR.n += 1; try { retourHist().replaceState({ oe: 1, n: RETOUR.n }, '', window.location.href); } catch (e) { /* ignoré */ } return; }
  const avant = RETOUR.n; const n = Math.max(0, Math.floor(num(st.n)));
  RETOUR.n = n;
  if (RETOUR.attente !== null) { // recul lancé par Œnotrack : arrivé, rien d'autre à faire (sauf si la personne a aussi fait « retour »)
    const a = RETOUR.attente; clearTimeout(RETOUR.tAttente); RETOUR.tAttente = null; RETOUR.attente = null;
    if (n >= a) { const F = RETOUR.file; RETOUR.file = []; F.forEach((f) => { try { f(); } catch (err) { console.error(err); } }); retourRecaler(); return; }
  }
  // écran verrouillé : rien ne change dessous, l'étape est remise
  if (RETOUR.bloque && RETOUR.bloque()) { if (n < avant) { RETOUR.n = avant; retourEcrire(avant); } return; }
  if (n === 0 && RETOUR.quitterJusqua && Date.now() < RETOUR.quitterJusqua) return; // second « retour » : la page de départ est déjà là
  const d = retourDecision(RETOUR.pile, n, RETOUR.garde); RETOUR.pile = d.reste; RETOUR.garde = d.garde;
  RETOUR.enRetour = true;
  try {
    d.fermer.forEach((x) => { x.retire = true; try { if (x.fermer) x.fermer(); } catch (err) { console.error(err); } });
    if (d.nav && RETOUR.nav) { try { RETOUR.nav(d.nav); } catch (err) { console.error(err); } }
  } finally { RETOUR.enRetour = false; }
  if (d.quitter) {
    RETOUR.quitterJusqua = Date.now() + RETOUR_QUITTER_MS;
    if (RETOUR.toast) RETOUR.toast(RETOUR_QUITTER_TEXTE);
    clearTimeout(RETOUR.tQuitter);
    RETOUR.tQuitter = setTimeout(() => { RETOUR.tQuitter = null; RETOUR.quitterJusqua = 0; retourPoserGarde(); }, RETOUR_QUITTER_MS);
    return;
  }
  if (d.regarder) { retourPoserGarde(); return; }
  if (d.aller !== null) retourAller(d.aller);
}
// premier geste de la personne : garde posée (une entrée ajoutée sans geste serait sautée par le navigateur)
const retourQuitte = () => { RETOUR.quitteLe = Date.now(); };
function retourGeste() { if (RETOUR.actif && !RETOUR.garde && RETOUR.n === 0 && !RETOUR.tQuitter) retourPoserGarde(); }
function retourDemarrer() {
  if (RETOUR.actif || !retourPossible()) return () => {};
  RETOUR.actif = true; RETOUR.pile = []; RETOUR.garde = false;
  const st = retourHist().state; RETOUR.n = 0;
  try { retourHist().replaceState({ ...(st && typeof st === 'object' ? st : {}), oe: 1, n: 0 }, '', window.location.href); } catch (e) { /* ignoré */ }
  window.addEventListener('popstate', retourPop); window.addEventListener('pointerdown', retourGeste, true); window.addEventListener('keydown', retourGeste, true); window.addEventListener('beforeunload', retourQuitte);
  return () => {
    RETOUR.actif = false; window.removeEventListener('popstate', retourPop); window.removeEventListener('pointerdown', retourGeste, true); window.removeEventListener('keydown', retourGeste, true); window.removeEventListener('beforeunload', retourQuitte);
    clearTimeout(RETOUR.tAttente); clearTimeout(RETOUR.tQuitter); RETOUR.tQuitter = null; RETOUR.attente = null; RETOUR.file = []; RETOUR.pile = [];
  };
}
// fenêtre, menu ou panneau ouvert tant que « actif » : « retour » appelle fermer()
function useRetourCouche(actif, fermer) {
  const f = useRef(fermer); f.current = fermer;
  useEffect(() => {
    if (!actif) return undefined;
    const e = retourPousser({ type: 'couche', fermer: () => { if (f.current) f.current(); } });
    return () => retourRetirer(e);
  }, [!!actif]);
}
// à faire une fois l'historique arrivé (fenêtre qui vient de se fermer : son étape est retirée par un recul) — ex. adresse sans
// « #licence » après la fermeture d'une page légale ouverte par un lien (sinon le recul ramènerait le lien dans l'adresse)
function retourEnSuite(fn) {
  if (!RETOUR.actif) { fn(); return; }
  setTimeout(() => { if (RETOUR.attente !== null) RETOUR.file.push(fn); else fn(); }, 0);
}
// entrée ajoutée par le navigateur (lien « #licence » suivi) : marquée à son rang, adresse remise sans le lien — un retour en arrière
// jusqu'à elle ne rouvre jamais la page légale
function retourEntreeLien(url) {
  if (!RETOUR.actif) return;
  const st = retourHist().state;
  if (st && st.oe) { try { retourHist().replaceState(st, '', url); } catch (e) { /* ignoré */ } return; }
  RETOUR.n += 1; try { retourHist().replaceState({ oe: 1, n: RETOUR.n }, '', url); } catch (e) { /* ignoré */ }
}
// adresse retouchée sans perdre le rang de l'étape (entrée d'un lien suivi : marquée au passage)
function retourAdresse(url) {
  let st = null; try { st = retourHist().state; } catch (e) { /* ignoré */ }
  if (RETOUR.actif && !(st && st.oe)) { retourEntreeLien(url); return; }
  try { retourHist().replaceState(st, '', url); } catch (e) { /* ignoré */ }
}
// état d'un dépôt de l'historique remis tel quel (adresse retouchée sans perdre le rang de l'étape)
const retourEtatGarde = () => { try { return window.history.state; } catch (e) { return null; } };
