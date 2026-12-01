/* ============ LOGO ŒNOTRACK (0.65.0-alpha.1 : logo complet M1 et monogramme A1, animés) ============
   Deux logos (branding/logo/README.md), à ne jamais mélanger :
   - complet (M1) : le Œ-cuve à bulles, « no », le t doré, « rack » — dès que la place le permet (au moins LOGO_COMPLET_MIN px de large) ;
     son Œ n'a pas de t doré (masqué : le t a repris sa place dans « track ») ;
   - monogramme (A1) : le Œ seul, le bord droit doré du O traversé par la barre du milieu du E forme le t de « track » — icônes,
     en-tête réduit, petits espaces ; sous 32 px de haut : version simplifiée (trait de 5, une seule bulle).
   Balisage = page de référence branding/logo/web/demo-animations.html (data-oe, data-bulle, data-geo), exigé par creerLogoAnime (42a).
   Couleurs par variables seulement : --oe-logo-trait (Œ et lettres, sinon currentColor), --oe-logo-t (t doré), --oe-logo-bulles —
   générées par tools/chartes.py pour chaque charte et chaque mode ; en-tête : celles du bandeau (-bande) ; papier : couleurs fixes.
   Animations automatiques : apparition (lancement, connexion : une fois par session), chargement (opérations longues, Sablier),
   0.65.0-alpha.2 : animation au hasard toutes les 2 à 5 minutes, même pendant l'utilisation (logo de l'en-tête ; remplace l'inactivité) ;
   jouer() appelable plus tard depuis une opération (logoJouer).
   Clin d'œil des bulles (« billard ») et t joueur : secrets — aucun texte, infobulle (<title>, title), curseur ou indice dans l'interface. */
const LOGO_LETTRES = [
  'M1216.0 900V407H1317.0V481H1333.0Q1347.0 451 1383.0 425.0Q1419.0 399 1490.0 399Q1546.0 399 1589.5 424.0Q1633.0 449 1658.0 494.5Q1683.0 540 1683.0 604V900H1580.0V612Q1580.0 548 1548.0 517.5Q1516.0 487 1460.0 487Q1396.0 487 1357.5 529.0Q1319.0 571 1319.0 651V900Z',
  'M2072.0 914Q1998.0 914 1940.5 883.5Q1883.0 853 1850.0 796.0Q1817.0 739 1817.0 661V646Q1817.0 568 1850.0 511.5Q1883.0 455 1940.5 424.0Q1998.0 393 2072.0 393Q2146.0 393 2204.0 424.0Q2262.0 455 2295.0 511.5Q2328.0 568 2328.0 646V661Q2328.0 739 2295.0 796.0Q2262.0 853 2204.0 883.5Q2146.0 914 2072.0 914ZM2072.0 822Q2140.0 822 2182.5 778.5Q2225.0 735 2225.0 658V649Q2225.0 572 2183.0 528.5Q2141.0 485 2072.0 485Q2005.0 485 1962.5 528.5Q1920.0 572 1920.0 649V658Q1920.0 735 1962.5 778.5Q2005.0 822 2072.0 822Z',
  'M2956.0 900V407H3057.0V465H3073.0Q3085.0 434 3111.5 419.5Q3138.0 405 3177.0 405H3236.0V498H3173.0Q3123.0 498 3091.0 525.5Q3059.0 553 3059.0 610V900Z',
  'M3506.0 914Q3453.0 914 3411.5 896.0Q3370.0 878 3345.5 843.0Q3321.0 808 3321.0 758Q3321.0 707 3345.5 673.5Q3370.0 640 3412.5 623.0Q3455.0 606 3509.0 606H3659.0V574Q3659.0 531 3633.0 505.0Q3607.0 479 3553.0 479Q3500.0 479 3472.0 504.0Q3444.0 529 3435.0 569L3339.0 538Q3351.0 498 3377.5 465.5Q3404.0 433 3448.0 413.0Q3492.0 393 3554.0 393Q3650.0 393 3705.0 442.0Q3760.0 491 3760.0 581V784Q3760.0 814 3788.0 814H3830.0V900H3753.0Q3718.0 900 3696.0 882.0Q3674.0 864 3674.0 833V830H3659.0Q3651.0 845 3635.0 865.0Q3619.0 885 3588.0 899.5Q3557.0 914 3506.0 914ZM3521.0 829Q3583.0 829 3621.0 793.5Q3659.0 758 3659.0 696V686H3515.0Q3474.0 686 3449.0 703.5Q3424.0 721 3424.0 755Q3424.0 789 3450.0 809.0Q3476.0 829 3521.0 829Z',
  'M4169.0 914Q4098.0 914 4040.5 884.0Q3983.0 854 3949.5 797.0Q3916.0 740 3916.0 660V647Q3916.0 567 3949.5 510.5Q3983.0 454 4040.5 423.5Q4098.0 393 4169.0 393Q4240.0 393 4290.0 419.0Q4340.0 445 4370.5 488.0Q4401.0 531 4410.0 583L4310.0 604Q4305.0 571 4289.0 544.0Q4273.0 517 4244.0 501.0Q4215.0 485 4171.0 485Q4128.0 485 4093.5 504.5Q4059.0 524 4039.0 560.5Q4019.0 597 4019.0 649V658Q4019.0 710 4039.0 747.0Q4059.0 784 4093.5 803.0Q4128.0 822 4171.0 822Q4236.0 822 4270.0 788.5Q4304.0 755 4313.0 703L4413.0 726Q4401.0 777 4370.5 820.0Q4340.0 863 4290.0 888.5Q4240.0 914 4169.0 914Z',
  'M4542.0 900V200H4645.0V599H4661.0L4855.0 407H4992.0L4743.0 646L5000.0 900H4864.0L4661.0 695H4645.0V900Z',
]; // n, o, r, a, c, k (page de référence, identiques à oenotrack-logo-complet-couleur.svg)
const LOGO_T_MOT = { geo: '2600.0 440.0 700 -16.260 41.082 -100 230 80', arc: 'M2572.0 244.0 A700 700 0 0 1 2427.6 900.0', barre: 'M2500.0 440.0 H2830.0', ep: 80 };
const LOGO_COMPLET_VB = '0 120 5067 860'; const LOGO_COMPLET_RATIO = 5067 / 860; const LOGO_COMPLET_MIN = 120;
const LOGO_T_ARC = 'M36.2 12.9 A18.0 18.0 0 0 1 31.0 39.6';
const LOGO_BULLES = [[18, 31, 3], [24, 21, 2.2], [19, 13, 1.5]];
const LOGO_BULLE_SIMPLE = [18, 30, 4];
// papier (rapports, impression, PDF) : charte de base « Œnotrack » (ardoise et or champagne, choix validé) ; « noir » : impression monochrome
const LOGO_COULEURS_STATIQUES = { couleur: { trait: '#1E242B', t: '#8C6E2F', bulles: '#B49249' }, noir: { trait: '#000000', t: '#000000', bulles: '#000000' } };

/* ---------- réglage « Réduire les animations » (propre à l'appareil, choix validé : coupe le logo animé et les transitions) ---------- */
const ANIM_CLE = 'oenotrack-animations';
function animationsReglage() { try { return window.localStorage.getItem(ANIM_CLE) === 'reduire' ? 'reduire' : 'systeme'; } catch (e) { return 'systeme'; } }
function animationsSysteme() { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
function animationsReduites() { return animationsReglage() === 'reduire' || animationsSysteme(); }
function animationsAttribut() { try { const el = document.documentElement; if (animationsReglage() === 'reduire') el.setAttribute('data-animations', 'reduites'); else el.removeAttribute('data-animations'); } catch (e) { /* hors page */ } }
function animationsReglageSet(v) {
  try { if (v === 'reduire') window.localStorage.setItem(ANIM_CLE, 'reduire'); else window.localStorage.removeItem(ANIM_CLE); } catch (e) { /* stockage refusé */ }
  animationsAttribut(); try { window.dispatchEvent(new Event('oenotrack-animations')); } catch (e) { /* hors page */ }
}
animationsAttribut();
function useAnimationsReduites() {
  const [r, setR] = useState(animationsReduites);
  useEffect(() => {
    const f = () => setR(animationsReduites()); window.addEventListener('oenotrack-animations', f); let mq = null;
    try { mq = window.matchMedia('(prefers-reduced-motion: reduce)'); if (mq.addEventListener) mq.addEventListener('change', f); else mq.addListener(f); } catch (e) { mq = null; }
    return () => { window.removeEventListener('oenotrack-animations', f); try { if (mq) { if (mq.removeEventListener) mq.removeEventListener('change', f); else mq.removeListener(f); } } catch (e) { /* rien */ } };
  }, []);
  return r;
}
function useEtroit(px = 1024) {
  const q = `(max-width:${px}px)`; const lire = () => { try { return window.matchMedia(q).matches; } catch (e) { return false; } };
  const [v, setV] = useState(lire);
  useEffect(() => { let mq = null; const f = () => setV(lire()); try { mq = window.matchMedia(q); if (mq.addEventListener) mq.addEventListener('change', f); else mq.addListener(f); } catch (e) { mq = null; } return () => { try { if (mq) { if (mq.removeEventListener) mq.removeEventListener('change', f); else mq.removeListener(f); } } catch (e) { /* rien */ } }; }, [q]);
  return v;
}

/* ---------- logos animés affichés, animation à la demande, chargement pendant les opérations longues ---------- */
const LOGOS_ANIMES = new Set();
const logoVisible = (x) => { try { const r = x.svg.getBoundingClientRect(); return x.svg.isConnected && r.width > 0 && r.height > 0; } catch (e) { return false; } };
function logoPrincipal() { const L = [...LOGOS_ANIMES].filter((x) => !x.sablier && logoVisible(x)); return L.find((x) => x.principal) || L[0] || null; }
// jouer une animation sur le logo visible — prévu pour les événements métier (aucun pour l'instant)
function logoJouer(nom) { const x = logoPrincipal(); return x ? x.logo.jouer(nom) : Promise.resolve(); }
const LOGO_OCCUPATION_DELAI = 400; // une opération plus longue fait passer le logo visible en chargement
const LOGO_OCCUPATION = { n: 0, minuteur: 0, actif: null };
function logoOccupationDebut() {
  LOGO_OCCUPATION.n++;
  if (LOGO_OCCUPATION.n === 1) LOGO_OCCUPATION.minuteur = setTimeout(() => { LOGO_OCCUPATION.minuteur = 0; const x = logoPrincipal(); if (x && LOGO_OCCUPATION.n > 0) { LOGO_OCCUPATION.actif = x; x.logo.demarrerChargement(); } }, LOGO_OCCUPATION_DELAI);
}
function logoOccupationFin() {
  LOGO_OCCUPATION.n = Math.max(0, LOGO_OCCUPATION.n - 1);
  if (!LOGO_OCCUPATION.n) { clearTimeout(LOGO_OCCUPATION.minuteur); LOGO_OCCUPATION.minuteur = 0; if (LOGO_OCCUPATION.actif) { LOGO_OCCUPATION.actif.logo.arreterChargement(); LOGO_OCCUPATION.actif = null; } }
}
// synchronisation, imports, exports, rapports et PDF : logoOccupation(() => travail)
async function logoOccupation(fn) { logoOccupationDebut(); try { return await fn(); } finally { logoOccupationFin(); } }
// apparition : une fois par session et par lieu (« lancement » : en-tête ou présentation ; « connexion »)
function logoApparitionAJouer(cle) { if (!cle) return false; try { const k = `oenotrack-logo-apparition-${cle}`; if (window.sessionStorage.getItem(k)) return false; window.sessionStorage.setItem(k, '1'); return true; } catch (e) { return false; } }
const logoInactiviteDelai = (v) => (window.__oenotrackTests && window.__logoInactiviteMs) || (typeof v === 'number' ? v : 300000);
// 0.65.0-alpha.2 (demande de l'exploitation) : animation au hasard toutes les 2 à 5 minutes, même pendant l'utilisation (onglet visible) ;
// tests : window.__logoAleatoireMs = [min, max]
const LOGO_ALEATOIRE_MS = [120000, 300000];
const logoAleatoireBornes = (v) => { const t = window.__oenotrackTests && window.__logoAleatoireMs; const b = Array.isArray(t) ? t : Array.isArray(v) ? v : LOGO_ALEATOIRE_MS; return [Math.max(0, +b[0] || 0), Math.max(+b[0] || 0, +b[1] || 0)]; };

// largeur disponible du parent (variante « auto ») : le parent doit avoir sa propre largeur
function useLargeurParent(ref, actif) {
  const [l, setL] = useState(null);
  useEffect(() => {
    const el = actif && ref.current && ref.current.parentElement; if (!el) return undefined;
    const mesure = () => setL(el.clientWidth); mesure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(mesure); ro.observe(el); return () => ro.disconnect();
  }, [actif]);
  return l;
}

/* variante : 'complet' | 'monogramme' | 'auto' (complet si le parent fait au moins LOGO_COMPLET_MIN px) ; hauteur en px ;
   anime : creerLogoAnime (sauf « Réduire les animations ») ; statique : true | 'couleur' | 'noir' (papier, jamais animé) ;
   decoratif : dans un lien qui porte le libellé ; apparition : clé de session ; inactivite : true (5 min) ou délai en ms ;
   aleatoire : true (toutes les 2 à 5 min, même pendant l'utilisation) ou [min, max] en ms — une animation tirée au hasard, sauf l'apparition ;
   principal : logo de l'en-tête (chargement, logoJouer) ; chargement : t en aiguille (Sablier) ; billard : false pour un indicateur */
function LogoOenotrack({ variante = 'monogramme', hauteur = 40, anime = false, statique = false, decoratif = false, className = '', apparition = '', inactivite = false, aleatoire = false, principal = false, chargement = false, billard = true }) {
  const ref = useRef(null);
  const reduites = useAnimationsReduites();
  const largeur = useLargeurParent(ref, variante === 'auto');
  const complet = variante === 'complet' || (variante === 'auto' && (largeur == null || largeur >= LOGO_COMPLET_MIN));
  const simple = !complet && hauteur < 32;
  const avecAnim = !statique && !!(anime || chargement);
  const cle = `${complet ? 'c' : simple ? 's' : 'm'}${reduites ? 'r' : 'a'}`;
  useEffect(() => {
    const svg = ref.current; if (!avecAnim || !svg) return undefined;
    const logo = creerLogoAnime(svg, { reduit: reduites, billard: billard && !simple });
    const x = { svg, logo, principal, sablier: !!chargement }; LOGOS_ANIMES.add(x);
    if (apparition && !reduites && logoApparitionAJouer(apparition)) logo.jouer('apparition');
    if (inactivite) logo.activerInactivite({ delai: logoInactiviteDelai(inactivite) });
    if (chargement) logo.demarrerChargement();
    // animation au hasard à intervalle aléatoire (jamais l'apparition ; rien si l'onglet est caché ; jouer() ignore la demande pendant une autre animation ou un chargement)
    let minuteur = 0; let fini = false;
    const armer = () => { const [a, b] = logoAleatoireBornes(aleatoire); minuteur = setTimeout(auHasard, a + Math.random() * (b - a)); };
    const auHasard = async () => {
      if (fini) return;
      const L = (logo.animations || []).filter((n) => n !== 'apparition');
      if (L.length && document.visibilityState === 'visible') { try { await logo.jouer(L[Math.floor(Math.random() * L.length)]); } catch (e) { /* rien */ } }
      if (!fini) armer();
    };
    if (aleatoire && !reduites) armer();
    return () => { fini = true; clearTimeout(minuteur); LOGOS_ANIMES.delete(x); if (LOGO_OCCUPATION.actif === x) LOGO_OCCUPATION.actif = null; logo.detruire(); };
  }, [cle, avecAnim]); // eslint-disable-line react-hooks/exhaustive-deps
  const a11y = decoratif ? { 'aria-hidden': 'true', focusable: 'false' } : { role: 'img', 'aria-label': 'Œnotrack' };
  const st = statique ? LOGO_COULEURS_STATIQUES[statique === 'noir' ? 'noir' : 'couleur'] : null;
  const trait = st ? st.trait : 'var(--oe-logo-trait, currentColor)'; const tc = st ? st.t : 'var(--oe-logo-t)'; const bc = st ? st.bulles : 'var(--oe-logo-bulles)';
  const ep = simple ? 5 : 4; const epT = simple ? 5.5 : 4.4; const bulles = simple ? [LOGO_BULLE_SIMPLE] : LOGO_BULLES;
  const E = (oe, d) => <path data-oe={oe} d={d} fill="none" style={{ stroke: trait }} strokeWidth={ep} strokeLinecap="round" />;
  const L = (d, i) => <path key={`l${i}`} data-oe="lettre" d={d} style={{ fill: trait }} />;
  return (
    <svg key={cle} ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox={complet ? LOGO_COMPLET_VB : '0 0 64 48'} overflow="visible" height={hauteur} width={Math.round(hauteur * (complet ? LOGO_COMPLET_RATIO : 64 / 48))} className={`oe-logo${className ? ` ${className}` : ''}`} data-logo={complet ? 'complet' : 'monogramme'} data-logo-simple={simple ? '' : undefined} translate="no" {...a11y} style={avecAnim && !reduites ? { touchAction: 'manipulation' } : undefined}>
      <g data-oe="mono" transform={complet ? 'translate(5.0 130.0) scale(17.500)' : undefined}>
        <g data-oe="corps">
          <circle data-oe="anneau" cx="22" cy="24" r="18" fill="none" style={{ stroke: trait }} strokeWidth={ep} />
          {E('e-haut', 'M40 6 H60')}{complet ? E('e-milieu', 'M40 24 H55') : null}{E('e-bas', 'M40 42 H60')}
          {complet && st ? null : (
            <g data-oe="t" style={complet ? { opacity: 0 } : undefined}>
              <path data-oe="t-arc" d={LOGO_T_ARC} fill="none" style={{ stroke: tc }} strokeWidth={epT} />
              <path data-oe="t-barre" d="M34 24 H55" fill="none" style={{ stroke: tc }} strokeWidth={ep} strokeLinecap="round" />
            </g>)}
          {bulles.map(([x, y, r]) => <circle key={`${x}-${y}`} data-bulle={st ? undefined : ''} cx={x} cy={y} r={r} style={{ fill: bc }} />)}
        </g>
      </g>
      {complet ? <>
        {LOGO_LETTRES.slice(0, 2).map(L)}
        <g data-oe="t-mot" data-geo={LOGO_T_MOT.geo}>
          <path data-oe="t-mot-arc" d={LOGO_T_MOT.arc} fill="none" style={{ stroke: tc }} strokeWidth={LOGO_T_MOT.ep} />
          <path data-oe="t-mot-barre" d={LOGO_T_MOT.barre} fill="none" style={{ stroke: tc }} strokeWidth={LOGO_T_MOT.ep} strokeLinecap="round" />
        </g>
        {LOGO_LETTRES.slice(2).map((d, i) => L(d, i + 2))}
      </> : null}
    </svg>
  );
}
// indicateur d'attente (à la place de « ⏳ », choix validé) : petit monogramme dont le t tourne comme une aiguille ; immobile si animations réduites
const Sablier = ({ taille = 18, className = '' }) => <span className={`oe-sablier${className ? ` ${className}` : ''}`} aria-hidden="true"><LogoOenotrack variante="monogramme" hauteur={taille} chargement billard={false} decoratif /></span>;
// 0.43.0-alpha.1 : onClick → le logo ramène à la page de présentation ; 0.65.0-alpha.1 : logo complet, monogramme en compact jusqu'à 1024 px ;
// animé par défaut (tous les logos affichés à l'écran) ; le lien porte le libellé (aria-label, sans infobulle)
const Brand = ({ size = 34, onClick, anime = true, compact = false, apparition = '', principal = false, inactivite = false, aleatoire = false }) => {
  const etroit = useEtroit(1024); const mono = compact && etroit;
  const logo = <LogoOenotrack variante={mono ? 'monogramme' : 'complet'} hauteur={mono ? 34 : size} anime={anime} decoratif={!!onClick} apparition={apparition} principal={principal} inactivite={inactivite} aleatoire={aleatoire} />;
  return onClick ? <button type="button" className="brand-lien brand-logo" onClick={onClick} aria-label="Page de présentation d’Œnotrack" data-brand-presentation="">{logo}</button> : <div className="brand-logo">{logo}</div>;
};
