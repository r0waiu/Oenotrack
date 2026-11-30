/* ============ LOGO — BULLES « BILLARD » (0.61.0-alpha.1) ============
   Copie de branding/logo/web/oenotrack-bulles-billard.js (module ES), enveloppée pour la page unique sans modules :
   seul animerBulles devient global, les constantes physiques restent locales et INCHANGÉES (ne pas les modifier sans l’accord
   de l’exploitation ; t124 vérifie que ce fichier reprend le module à l’identique). Utilisé par LogoOenotrack({ anime }) (42-vessels).
   Clin d’œil volontairement secret : aucun texte de l’interface ne l’annonce ni ne l’explique. */
const animerBulles = (() => {
/*
 * Œnotrack — bulles « billard » du monogramme
 * --------------------------------------------
 * Le O du Œ est la table, son bord intérieur la bande.
 * Le curseur garde son apparence normale et ne fait rien tant qu'il ne TOUCHE
 * pas une bulle. Une bulle touchée part comme une boule de billard : elle roule,
 * freine sur le tapis, rebondit de façon amortie sur la bande (pas comme une
 * balle rebondissante), peut heurter les autres bulles, puis s'arrête.
 * Après un moment d'immobilité, les bulles reprennent doucement leur place.
 *
 * Utilisation (sans framework) :
 *   import { animerBulles } from './oenotrack-bulles-billard.js';
 *   const arreter = animerBulles(document.querySelector('svg.oe-monogramme'));
 *   // arreter() pour tout détacher (démontage d'un composant React, etc.)
 *
 * Le SVG doit être en ligne (pas <img>) et ses bulles marquées data-bulle.
 * Coordonnées : repère du monogramme (viewBox 0 0 64 48), centre du O (22, 24).
 * Respecte prefers-reduced-motion : aucune animation dans ce cas.
 */

const CENTRE = { x: 22, y: 24 };
const RAYON_TABLE = 16;      // rayon intérieur du O (r 18 − demi-trait 2)
const RAYON_QUEUE = 0.6;     // pointe du curseur : il faut vraiment toucher la bulle
const TRANSFERT = 0.55;      // part de la vitesse du curseur transmise à la bulle
const FROTTEMENT_ROULEMENT = 0.0045; // freinage constant du tapis (unités / image²)
const FROTTEMENT_VISQUEUX = 0.992;   // léger amortissement proportionnel
const RESTITUTION_BANDE = 0.62;      // bande de billard : rebond nettement amorti
const RESTITUTION_BILLES = 0.93;     // choc bille contre bille : presque élastique
const VITESSE_MAX = 1.3;
const DELAI_RETOUR = 2500;   // ms d'immobilité avant le retour en place

function animerBulles(svg) {
  if (!svg) return () => {};
  const reduit = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduit) return () => {};

  const bulles = [...svg.querySelectorAll('[data-bulle]')].map((el) => {
    const x = +el.getAttribute('cx');
    const y = +el.getAttribute('cy');
    const r = +el.getAttribute('r');
    return { el, x, y, r, hx: x, hy: y, vx: 0, vy: 0, m: r * r };
  });
  if (!bulles.length) return () => {};

  let queue = null;          // position actuelle du curseur (repère SVG)
  let queueImage = null;     // position du curseur à l'image précédente
  let dernierMouvement = 0;
  let raf = 0;

  const versSvg = (e) => {
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  };

  const lancer = () => { if (!raf) raf = requestAnimationFrame(boucle); };

  const surMouvement = (e) => {
    queue = versSvg(e);
    if (!queueImage) queueImage = queue;
    lancer();
  };
  const surSortie = () => { queue = null; queueImage = null; for (const b of bulles) b.touchee = false; };
  const surAppui = (e) => {
    // Écran tactile : seule la bulle touchée part, à l'opposé du point d'appui
    if (e.pointerType === 'mouse') return;
    const p = versSvg(e);
    if (!p) return;
    for (const b of bulles) {
      const dx = b.x - p.x, dy = b.y - p.y;
      const d = Math.hypot(dx, dy) || 0.001;
      if (d < b.r + 2) {          // tolérance du doigt
        b.vx += (dx / d) * 0.9; b.vy += (dy / d) * 0.9;
        dernierMouvement = performance.now();
        lancer();
      }
    }
  };

  function boucle(t) {
    raf = 0;
    let enMouvement = false;

    // 1. La queue frappe les bulles. On teste tout le trajet du curseur depuis
    //    l'image précédente (et pas seulement sa position) : un geste vif ne
    //    « traverse » plus la bulle sans la toucher.
    if (queue && queueImage) {
      const mx = queue.x - queueImage.x, my = queue.y - queueImage.y;
      const longueur = Math.hypot(mx, my);
      for (const b of bulles) {
        const min = b.r + RAYON_QUEUE;
        // point du trajet le plus proche du centre de la bulle
        let u = longueur ? ((b.x - queueImage.x) * mx + (b.y - queueImage.y) * my) / (longueur * longueur) : 1;
        u = Math.max(0, Math.min(1, u));
        const px = queueImage.x + mx * u, py = queueImage.y + my * u;
        const dx = b.x - px, dy = b.y - py;
        const d = Math.hypot(dx, dy);
        if (d >= min) { b.touchee = false; continue; }
        if (b.touchee || longueur < 0.05) continue;   // un seul coup par contact
        b.touchee = true;
        // direction du choc : du point de contact vers le centre (coup décentré),
        // ou sens du geste si le curseur passe pile au centre
        let nx, ny;
        if (d > 0.15) { nx = dx / d; ny = dy / d; } else { nx = mx / longueur; ny = my / longueur; }
        const choc = Math.max(mx * nx + my * ny, longueur * 0.35);
        b.vx += nx * choc * TRANSFERT;
        b.vy += ny * choc * TRANSFERT;
        dernierMouvement = t;
      }
      queueImage = queue;
    }

    // 2. Roulement sur le tapis : freinage régulier jusqu'à l'arrêt complet
    for (const b of bulles) {
      let v = Math.hypot(b.vx, b.vy);
      if (v > VITESSE_MAX) { b.vx *= VITESSE_MAX / v; b.vy *= VITESSE_MAX / v; v = VITESSE_MAX; }
      b.x += b.vx; b.y += b.vy;
      if (v > 0) {
        const nv = Math.max(0, v * FROTTEMENT_VISQUEUX - FROTTEMENT_ROULEMENT);
        b.vx *= nv / v; b.vy *= nv / v;
      }
    }

    // 3. Chocs élastiques entre bulles (masse ∝ surface)
    for (let i = 0; i < bulles.length; i++) {
      for (let j = i + 1; j < bulles.length; j++) {
        const a = bulles[i], b = bulles[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const min = a.r + b.r;
        if (d < min) {
          const nx = dx / d, ny = dy / d;
          const recouvrement = (min - d) / 2;
          a.x -= nx * recouvrement; a.y -= ny * recouvrement;
          b.x += nx * recouvrement; b.y += ny * recouvrement;
          const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (rel > 0) {
            const k = ((1 + RESTITUTION_BILLES) * rel) / (a.m + b.m);
            a.vx -= k * b.m * nx; a.vy -= k * b.m * ny;
            b.vx += k * a.m * nx; b.vy += k * a.m * ny;
          }
        }
      }
    }

    // 4. Rebond sur la bande (bord intérieur du O)
    for (const b of bulles) {
      const dx = b.x - CENTRE.x, dy = b.y - CENTRE.y;
      const d = Math.hypot(dx, dy);
      const lim = RAYON_TABLE - b.r;
      if (d > lim) {
        const nx = dx / d, ny = dy / d;
        b.x = CENTRE.x + nx * lim; b.y = CENTRE.y + ny * lim;
        const vn = b.vx * nx + b.vy * ny;
        if (vn > 0) { b.vx -= (1 + RESTITUTION_BANDE) * vn * nx; b.vy -= (1 + RESTITUTION_BANDE) * vn * ny; }
      }
    }

    // 5. Retour en place une fois la partie terminée
    const calme = bulles.every((b) => b.vx === 0 && b.vy === 0);
    if (calme && t - dernierMouvement > DELAI_RETOUR) {
      for (const b of bulles) {
        b.x += (b.hx - b.x) * 0.06; b.y += (b.hy - b.y) * 0.06;
      }
    }

    for (const b of bulles) {
      b.el.setAttribute('cx', b.x.toFixed(2));
      b.el.setAttribute('cy', b.y.toFixed(2));
      if (b.vx !== 0 || b.vy !== 0 || Math.hypot(b.x - b.hx, b.y - b.hy) > 0.02) enMouvement = true;
    }

    if (enMouvement) raf = requestAnimationFrame(boucle);
  }

  svg.addEventListener('pointermove', surMouvement);
  svg.addEventListener('pointerleave', surSortie);
  svg.addEventListener('pointerdown', surAppui);

  return () => {
    cancelAnimationFrame(raf);
    svg.removeEventListener('pointermove', surMouvement);
    svg.removeEventListener('pointerleave', surSortie);
    svg.removeEventListener('pointerdown', surAppui);
    for (const b of bulles) { b.el.setAttribute('cx', b.hx); b.el.setAttribute('cy', b.hy); }
  };
}
return animerBulles;
})();
