/* ============ LOGO ANIMÉ (0.65.0-alpha.1 ; 0.85.0-alpha.5 : rien ne se relance après detruire) ============
   Copie de branding/logo/web/oenotrack-logo-anime.js (module ES), enveloppée pour la page unique sans modules : seul creerLogoAnime
   devient global, les constantes (physique, durées) restent locales et INCHANGÉES — ne pas les modifier sans l’accord de l’exploitation
   (bloc 95 et t124 vérifient que ce fichier reprend le module à l’identique). Utilisé par LogoOenotrack({ anime }) (42-vessels).
   Le clin d’œil des bulles (« billard ») est secret : aucun texte de l’interface ne l’annonce ni ne l’explique. */
const creerLogoAnime = (() => {
/*
 * Œnotrack — logo animé (monogramme A1 et logo complet M1)
 * ---------------------------------------------------------
 * Un seul module pour :
 *   - l'easter egg « billard » : une bulle touchée par le curseur part comme une
 *     boule de billard (secret : ne jamais l'annoncer dans l'interface) ;
 *   - les animations automatiques, jouées par l'application (lancement,
 *     chargement, inactivité, événements…).
 * Une seule physique est partagée : pendant une animation, les bulles restent
 *   des billes qui se heurtent, rebondissent sur la cuve et sur la barre du t.
 * Le t est joueur : dans le monogramme, il garde la cuve comme un flipper (il pivote
 *   d'un coup sec pour renvoyer une bulle qui approche de sa barre, et recule un peu
 *   quand une bulle le percute) ; dans le logo complet, le t de « track » se penche
 *   légèrement du côté où filent les bulles.
 *
 * Utilisation :
 *   import { creerLogoAnime } from './oenotrack-logo-anime.js';
 *   const logo = creerLogoAnime(svgEnLigne);          // options : { billard: false } coupe l'easter egg,
 *                                                     // { reduit: true } coupe tout (réglage « Réduire les animations »)
 *   await logo.jouer('ronde');                        // voir logo.animations
 *   logo.demarrerChargement(); … logo.arreterChargement();
 *   const arret = logo.activerInactivite({ delai: 300000 }); // animation au hasard après 5 min sans action
 *   logo.detruire();                                  // au démontage du composant
 *
 * Structure attendue du SVG (attributs data-oe) :
 *   [data-oe=mono] > [data-oe=corps] > anneau, e-haut, e-milieu (logo complet), e-bas,
 *     [data-oe=t] (t-arc, t-barre : le t du monogramme ; masqué dans le logo complet),
 *     cercles [data-bulle]
 *   Logo complet seulement : [data-oe=lettre] (n, o, r, a, c, k) et [data-oe=t-mot]
 *     (t-mot-arc, t-mot-barre) : le t doré de « track ». t-mot porte data-geo =
 *     « ancreX ancreY rayon angleHaut angleBas barreDébut barreFin épaisseur » (repère
 *     racine du SVG) : la géométrie du t, utilisée pour le faire changer de forme en vol.
 * Balisage de référence complet : demo-animations.html.
 * Repère du monogramme : 0 0 64 48, centre de la cuve (22, 24).
 * Avec prefers-reduced-motion, rien ne bouge : jouer() se résout tout de suite.
 */

const CENTRE = { x: 22, y: 24 };
const RAYON_TABLE = 16;
const RAYON_QUEUE = 0.6;
const TRANSFERT = 0.55;
const FROTTEMENT_ROULEMENT = 0.0045;
const FROTTEMENT_VISQUEUX = 0.992;
const RESTITUTION_BANDE = 0.62;
const RESTITUTION_BILLES = 0.93;
const VITESSE_MAX = 1.6;
const DELAI_RETOUR = 2500;
const NS = 'http://www.w3.org/2000/svg';

const lin = (p) => p;
const douce = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const sortie = (p) => 1 - Math.pow(1 - p, 3);
const rebond = (p) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); };
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const tween = (ms, f, ease = douce) => new Promise((res) => {
  const t0 = performance.now();
  const pas = (t) => { const p = Math.min(1, (t - t0) / ms); f(ease(p)); p < 1 ? requestAnimationFrame(pas) : res(); };
  requestAnimationFrame(pas);
});

function creerLogoAnime(svg, options = {}) {
  const neutre = { jouer: async () => {}, demarrerChargement() {}, arreterChargement() {}, activerInactivite: () => () => {}, detruire() {}, animations: [] };
  if (!svg) return neutre;
  const reduit = options.reduit || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduit) return neutre;

  const q = (s, r = svg) => r.querySelector(`[data-oe="${s}"]`);
  const mono = q('mono') || svg;
  const corps = q('corps', mono) || mono;
  const anneau = q('anneau', corps);
  const eH = q('e-haut', corps), eM = q('e-milieu', corps), eB = q('e-bas', corps);
  const tMono = q('t', corps), tArc = tMono && q('t-arc', tMono), tBarre = tMono && q('t-barre', tMono);
  const tMot = q('t-mot'), tMotArc = tMot && q('t-mot-arc', tMot), tMotBarre = tMot && q('t-mot-barre', tMot);
  const lettres = [...svg.querySelectorAll('[data-oe="lettre"]')];
  const complet = !!tMot;

  const bulles = [...corps.querySelectorAll('[data-bulle]')].map((el) => {
    const x = +el.getAttribute('cx'), y = +el.getAttribute('cy'), r = +el.getAttribute('r');
    return { el, x, y, r, hx: x, hy: y, vx: 0, vy: 0, m: r * r, pilotee: false, touchee: false };
  });

  // ---------- état ----------
  let tAngle = 0, tFin = 55;                       // rotation et longueur de la barre du t (monogramme)
  let tActif = !!tMono && !complet;                 // le t du monogramme est-il en place ?
  let gravite = { x: 0, y: 0 };
  let occupe = 0, raf = 0, dernierMouvement = 0, chargement = false, enCours = null;
  let detruit = false;                              // detruire() appelé : plus rien ne se relance (boucle, minuteur, animation)
  let queue = null, queueImage = null;
  let segPrec = null;
  // t joueur : le t du monogramme garde la cuve comme un flipper ; celui de « track » suit les bulles du regard
  let tVit = 0, angleLibre = true, recharge = 0, motLibre = true, motAngle = 0, motPivot = null;

  // ---------- utilitaires de repère ----------
  const versRacine = () => svg.getScreenCTM().inverse().multiply(corps.getScreenCTM());
  const ptRacine = (x, y) => { const m = versRacine(); return { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f, k: Math.hypot(m.a, m.b) }; };
  const versCorps = (e) => {
    const ctm = corps.getScreenCTM(); if (!ctm) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  };
  const barreD = (x1, y, x2) => `M${x1} ${y} H${x2}`;
  const lireBarre = (el) => { const n = el.getAttribute('d').match(/-?[\d.]+/g).map(Number); return { x1: n[0], y: n[1], x2: n[2] }; };
  const setAngle = (a) => { tAngle = a; tMono.setAttribute('transform', `rotate(${a.toFixed(2)} 22 24)`); };
  const setFin = (x) => { tFin = x; tBarre.setAttribute('d', barreD(34, 24, x.toFixed(2))); };
  const setCorps = (a) => corps.setAttribute('transform', a ? `rotate(${a.toFixed(2)} 22 24)` : '');
  const op = (el, v) => { if (el) el.style.opacity = v; };

  function obstacle() {
    if (!tMono || !tActif) return null;
    const a = (tAngle * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    const rot = (x, y) => ({ x: CENTRE.x + (x - CENTRE.x) * c - (y - CENTRE.y) * s, y: CENTRE.y + (x - CENTRE.x) * s + (y - CENTRE.y) * c });
    const p1 = rot(34, 24), p2 = rot(tFin, 24);
    return { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, r: 2 };
  }

  // ---------- physique ----------
  const lancer = () => { if (!raf && !detruit) raf = requestAnimationFrame(boucle); };

  function boucle(t) {
    raf = 0;
    const libres = bulles.filter((b) => !b.pilotee);

    // le t flipper : pivote d'un coup sec vers une bulle qui approche de sa barre, puis revient (ressort amorti)
    if (tActif && angleLibre) {
      if (t > recharge) {
        const o = obstacle();
        const distBarre = (x, y) => {
          const ox = o.x2 - o.x1, oy = o.y2 - o.y1, l2 = ox * ox + oy * oy || 1;
          const u = Math.max(0, Math.min(1, ((x - o.x1) * ox + (y - o.y1) * oy) / l2));
          return Math.hypot(x - (o.x1 + ox * u), y - (o.y1 + oy * u));
        };
        for (const b of libres) {
          if (Math.hypot(b.vx, b.vy) < 0.08) continue;
          const d = distBarre(b.x, b.y), dSuiv = distBarre(b.x + b.vx * 5, b.y + b.vy * 5);
          if (dSuiv < d && d < b.r + 2 + 5) {                      // une bulle fonce vers la barre
            let diff = (Math.atan2(b.y - CENTRE.y, b.x - CENTRE.x) * 180) / Math.PI - tAngle; diff = ((diff + 540) % 360) - 180;
            tVit += (Math.sign(diff) || (b.vy >= 0 ? 1 : -1)) * 7; recharge = t + 450; break;
          }
        }
      }
      tVit += -0.07 * tAngle; tVit *= 0.84;
      const a = Math.max(-35, Math.min(35, tAngle + tVit));
      if (Math.abs(a) > 0.01 || Math.abs(tVit) > 0.01) setAngle(a); else if (tAngle) { tVit = 0; setAngle(0); }
    }

    // coup de queue (easter egg)
    if (queue && queueImage) {
      const mx = queue.x - queueImage.x, my = queue.y - queueImage.y, L = Math.hypot(mx, my);
      for (const b of libres) {
        const min = b.r + RAYON_QUEUE;
        let u = L ? ((b.x - queueImage.x) * mx + (b.y - queueImage.y) * my) / (L * L) : 1;
        u = Math.max(0, Math.min(1, u));
        const dx = b.x - (queueImage.x + mx * u), dy = b.y - (queueImage.y + my * u), d = Math.hypot(dx, dy);
        if (d >= min) { b.touchee = false; continue; }
        if (b.touchee || L < 0.05) continue;
        b.touchee = true;
        const [nx, ny] = d > 0.15 ? [dx / d, dy / d] : [mx / L, my / L];
        const choc = Math.max(mx * nx + my * ny, L * 0.35);
        b.vx += nx * choc * TRANSFERT; b.vy += ny * choc * TRANSFERT;
        dernierMouvement = t;
      }
      queueImage = queue;
    }

    for (const b of libres) {
      b.vx += gravite.x; b.vy += gravite.y;
      let v = Math.hypot(b.vx, b.vy);
      if (v > VITESSE_MAX) { b.vx *= VITESSE_MAX / v; b.vy *= VITESSE_MAX / v; v = VITESSE_MAX; }
      b.x += b.vx; b.y += b.vy;
      if (v > 0) { const nv = Math.max(0, v * FROTTEMENT_VISQUEUX - FROTTEMENT_ROULEMENT); b.vx *= nv / v; b.vy *= nv / v; }
    }
    for (let i = 0; i < libres.length; i++) for (let j = i + 1; j < libres.length; j++) {
      const a = libres[i], b = libres[j];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001, min = a.r + b.r;
      if (d < min) {
        const nx = dx / d, ny = dy / d, rc = (min - d) / 2;
        a.x -= nx * rc; a.y -= ny * rc; b.x += nx * rc; b.y += ny * rc;
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel > 0) { const k = ((1 + RESTITUTION_BILLES) * rel) / (a.m + b.m); a.vx -= k * b.m * nx; a.vy -= k * b.m * ny; b.vx += k * a.m * nx; b.vy += k * a.m * ny; }
      }
    }
    for (const b of libres) {
      const dx = b.x - CENTRE.x, dy = b.y - CENTRE.y, d = Math.hypot(dx, dy), lim = RAYON_TABLE - b.r;
      if (d > lim) {
        const nx = dx / d, ny = dy / d; b.x = CENTRE.x + nx * lim; b.y = CENTRE.y + ny * lim;
        const vn = b.vx * nx + b.vy * ny;
        if (vn > 0) { b.vx -= (1 + RESTITUTION_BANDE) * vn * nx; b.vy -= (1 + RESTITUTION_BANDE) * vn * ny; }
      }
    }
    // barre du t : obstacle qui peut bouger (il transmet sa vitesse aux bulles)
    const o = obstacle();
    if (o) {
      for (const b of libres) {
        const ox = o.x2 - o.x1, oy = o.y2 - o.y1, l2 = ox * ox + oy * oy || 1;
        const u = Math.max(0, Math.min(1, ((b.x - o.x1) * ox + (b.y - o.y1) * oy) / l2));
        const px = o.x1 + ox * u, py = o.y1 + oy * u;
        const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy) || 0.001, min = b.r + o.r;
        if (d < min) {
          const nx = dx / d, ny = dy / d;
          b.x = px + nx * min; b.y = py + ny * min;
          let vox = 0, voy = 0;
          if (segPrec) { vox = px - (segPrec.x1 + (segPrec.x2 - segPrec.x1) * u); voy = py - (segPrec.y1 + (segPrec.y2 - segPrec.y1) * u); }
          const vn = (b.vx - vox) * nx + (b.vy - voy) * ny;
          if (vn < 0) {
            b.vx -= (1 + RESTITUTION_BANDE) * vn * nx; b.vy -= (1 + RESTITUTION_BANDE) * vn * ny; dernierMouvement = t;
            // le t encaisse : la bulle le fait reculer un peu
            if (angleLibre) tVit += ((px - CENTRE.x) * -ny - (py - CENTRE.y) * -nx) * -vn * 0.35;
          }
        }
      }
    }
    segPrec = o;

    const calme = libres.every((b) => b.vx === 0 && b.vy === 0);
    if (calme && !occupe && t - dernierMouvement > DELAI_RETOUR) {
      for (const b of libres) { b.x += (b.hx - b.x) * 0.06; b.y += (b.hy - b.y) * 0.06; }
    }
    let bouge = false;
    for (const b of libres) {
      b.el.setAttribute('cx', b.x.toFixed(2)); b.el.setAttribute('cy', b.y.toFixed(2));
      if (b.vx || b.vy || Math.hypot(b.x - b.hx, b.y - b.hy) > 0.02) bouge = true;
    }
    if (complet && motLibre && tMot) {
      if (!motPivot) { const bt = tMot.getBBox(); motPivot = { x: bt.x + bt.width / 2, y: bt.y + bt.height }; }
      const cible = Math.max(-7, Math.min(7, libres.reduce((sx, b) => sx + b.vx, 0) * 30));
      motAngle += (cible - motAngle) * 0.12;
      if (Math.abs(motAngle) > 0.02) { tMot.setAttribute('transform', `rotate(${motAngle.toFixed(2)} ${motPivot.x} ${motPivot.y})`); bouge = true; }
      else if (motAngle) { motAngle = 0; tMot.removeAttribute('transform'); }
    }
    if (tActif && angleLibre && (Math.abs(tAngle) > 0.01 || Math.abs(tVit) > 0.01)) bouge = true;
    if (bouge || occupe) raf = requestAnimationFrame(boucle);
  }

  // ---------- easter egg : écoute du pointeur ----------
  const surMouvement = (e) => { queue = versCorps(e); if (!queueImage) queueImage = queue; lancer(); };
  const surSortie = () => { queue = null; queueImage = null; bulles.forEach((b) => (b.touchee = false)); };
  const surAppui = (e) => {
    if (e.pointerType === 'mouse') return;
    const p = versCorps(e); if (!p) return;
    for (const b of bulles) {
      if (b.pilotee) continue;
      const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 0.001;
      if (d < b.r + 2) { b.vx += (dx / d) * 0.9; b.vy += (dy / d) * 0.9; dernierMouvement = performance.now(); lancer(); }
    }
  };
  if (options.billard !== false) {
    svg.addEventListener('pointermove', surMouvement);
    svg.addEventListener('pointerleave', surSortie);
    svg.addEventListener('pointerdown', surAppui);
  }

  // ---------- outils d'animation ----------
  async function occuper(fn) {
    occupe++; lancer();
    try { await fn(); } finally { occupe--; dernierMouvement = performance.now() - DELAI_RETOUR + 600; lancer(); }
  }
  const remettreBulles = (ms = 500) => {
    const dep = bulles.map((b) => ({ b, x: b.x, y: b.y }));
    bulles.forEach((b) => { b.pilotee = true; b.vx = b.vy = 0; });
    return tween(ms, (p) => dep.forEach(({ b, x, y }) => {
      b.x = x + (b.hx - x) * p; b.y = y + (b.hy - y) * p;
      b.el.setAttribute('cx', b.x.toFixed(2)); b.el.setAttribute('cy', b.y.toFixed(2));
    }), sortie).then(() => bulles.forEach((b) => (b.pilotee = false)));
  };
  const rayon = (b, v) => b.el.setAttribute('r', Math.max(0, v).toFixed(2));
  const cercle = (parent, x, y, r, style) => {
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', r);
    c.setAttribute('style', style || 'fill: var(--oe-logo-bulles, #D9A441)');
    parent.appendChild(c); return c;
  };
  const dessiner = (el, ms, ease = douce) => {
    const L = el.getTotalLength();
    el.style.strokeDasharray = `${L} ${L}`; el.style.strokeDashoffset = L;
    return tween(ms, (p) => (el.style.strokeDashoffset = L * (1 - p)), ease).then(() => { el.style.strokeDasharray = ''; el.style.strokeDashoffset = ''; });
  };
  const allonger = (el, ms, ease = sortie) => {
    const { x1, y, x2 } = lireBarre(el);
    el.setAttribute('d', barreD(x1, y, x1));
    return tween(ms, (p) => el.setAttribute('d', barreD(x1, y, (x1 + (x2 - x1) * p).toFixed(2))), ease);
  };

  // ---------- animations ----------
  const A = {};

  /* Monogramme — « La ronde du t » : la barre se rétracte dans la cuve, le t fait
     un tour complet de la cuve et sa pointe heurte les bulles, puis il reprend sa place. */
  const piloterT = async (fn) => { angleLibre = false; tVit = 0; try { await fn(); } finally { angleLibre = true; } };
  const piloterMot = async (fn) => { motLibre = false; motAngle = 0; if (tMot) tMot.removeAttribute('transform'); try { await fn(); } finally { motLibre = true; } };

  A.ronde = () => occuper(() => piloterT(async () => {
    if (!tActif) return;
    await tween(280, (p) => setFin(55 - 13 * p));
    await tween(2300, (p) => setAngle(360 * p), douce);
    setAngle(0);
    await tween(380, (p) => setFin(42 + 13 * p), rebond);
  }));

  /* Monogramme — « Jonglage » : une bulle est lancée vers le t, qui la renvoie
     d'un coup de barre (comme un flipper) aussi longtemps qu'elle revient. */
  A.jonglage = () => occuper(async () => {
    if (!tActif) return;
    const b = bulles.reduce((m, x) => (x.r > m.r ? x : m));
    for (const visee of [19, 29, 22]) {            // trois lancers, un peu au-dessus, au-dessous, au milieu de la barre
      const dx = 35 - b.x, dy = visee - b.y, d = Math.hypot(dx, dy) || 1;
      b.vx = (dx / d) * 1.1; b.vy = (dy / d) * 1.1;
      await attendre(1150);
    }
    await attendre(500);
    await remettreBulles(600);
  });

  /* Monogramme — « Effervescence » : de vraies bulles de champagne naissent au fond
     de la cuve et GROSSISSENT en montant (comme dans une flûte), puis les trois bulles
     du logo réapparaissent. */
  A.effervescence = () => occuper(async () => {
    bulles.forEach((b) => (b.pilotee = true));
    await tween(220, (p) => bulles.forEach((b) => rayon(b, b.r * (1 - p))));
    const montee = async (delai, x0) => {
      await attendre(delai);
      const c = cercle(corps, x0, 37, 0.4);
      await tween(1150, (p) => {
        c.setAttribute('cy', (37 - 26 * p).toFixed(2));
        c.setAttribute('cx', (x0 + Math.sin(p * 9) * 0.5).toFixed(2));
        c.setAttribute('r', (0.4 + 2 * p).toFixed(2));
        c.style.opacity = p > 0.85 ? (1 - p) / 0.15 : 1;
      }, (p) => p * p);
      c.remove();
    };
    await Promise.all([0, 160, 320, 480, 640, 800, 960].map((d, i) => montee(d, i % 2 ? 25 : 19)));
    bulles.forEach((b) => { b.x = b.hx; b.y = b.hy; b.vx = b.vy = 0; b.el.setAttribute('cx', b.hx); b.el.setAttribute('cy', b.hy); });
    await Promise.all(bulles.map((b, i) => attendre(i * 110).then(() => tween(420, (p) => rayon(b, b.r * p), rebond))));
    bulles.forEach((b) => (b.pilotee = false));
  });

  /* Les deux — « Apparition » (écran de démarrage) : la cuve se dessine, le E se
     trace, le t se pose, les bulles éclosent ; dans le logo complet, les lettres
     arrivent une à une et le t doré de « track » se trace en dernier, avec une étincelle. */
  A.apparition = () => occuper(async () => {
    bulles.forEach((b) => { b.pilotee = true; rayon(b, 0); });
    lettres.forEach((l) => op(l, 0));
    if (tMot) op(tMot, 0);
    const barresE = [eH, eM, eB].filter(Boolean).map((e) => ({ e, ...lireBarre(e) }));
    barresE.forEach(({ e, x1, y }) => { e.setAttribute('d', barreD(x1, y, x1)); op(e, 0); });
    if (tActif) { op(tMono, 0); }
    await dessiner(anneau, 650);
    await Promise.all(barresE.map(({ e, x1, y, x2 }, i) => attendre(i * 90).then(() => {
      op(e, 1);
      return tween(260, (p) => e.setAttribute('d', barreD(x1, y, (x1 + (x2 - x1) * p).toFixed(2))), sortie);
    })));
    if (tActif) { op(tMono, 1); await Promise.all([dessiner(tArc, 280), allonger(tBarre, 320)]); }
    await Promise.all(bulles.map((b, i) => attendre(i * 120).then(() => tween(420, (p) => rayon(b, b.r * p), rebond))));
    bulles.forEach((b) => (b.pilotee = false));
    if (complet) {
      await Promise.all(lettres.map((l, i) => attendre(i * 70).then(() => tween(320, (p) => { op(l, p); l.setAttribute('transform', `translate(0 ${(60 * (1 - p)).toFixed(1)})`); }, sortie))));
      op(tMot, 1);
      await Promise.all([dessiner(tMotArc, 320), allonger(tMotBarre, 340)]);
      await etincelle();
    }
  });

  async function etincelle() {
    const { x2, y } = lireBarre(tMotBarre);
    const pts = [0, 1, 2, 3, 4, 5].map((i) => {
      const a = (-90 + i * 60) * Math.PI / 180;
      return { a, c: cercle(svg, x2, y, 16, 'fill: var(--oe-logo-t, #B98F45)') };
    });
    await tween(520, (p) => pts.forEach(({ a, c }) => {
      c.setAttribute('cx', (x2 + Math.cos(a) * 110 * p).toFixed(1));
      c.setAttribute('cy', (y + Math.sin(a) * 110 * p).toFixed(1));
      c.setAttribute('r', (16 * (1 - p)).toFixed(1));
    }), sortie);
    pts.forEach(({ c }) => c.remove());
  }

  /* Logo complet — « Le t rentre à la cuve » : le t doré de « track » saute par-dessus
     « o » et « n » en changeant de forme pendant le vol (sa courbe se resserre, sa barre
     raccourcit) et atterrit EXACTEMENT sur le t du monogramme ; il fait alors sa ronde en
     bousculant les bulles, puis repart dans le mot en reprenant sa forme. */
  A.retour = () => occuper(() => piloterMot(async () => {
    if (!complet || !tMono || !tMot.dataset.geo) return;
    const g = tMot.dataset.geo.trim().split(/\s+/).map(Number);
    const mot = { ax: g[0], ay: g[1], R: g[2], a0: g[3], a1: g[4], b0: g[5], b1: g[6], swA: g[7], swB: g[7] };
    const ancre = ptRacine(40, 24), k = ancre.k;
    const cuve = { ax: ancre.x, ay: ancre.y, R: 18 * k, a0: -38, a1: 60, b0: -6 * k, b1: 15 * k,
      swA: (+tArc.getAttribute('stroke-width') || 4) * k, swB: (+tBarre.getAttribute('stroke-width') || 4) * k };
    const haut = (Math.sin((mot.a1 - mot.a0) * Math.PI / 360) * 2) * mot.R;   // hauteur du t du mot
    const vol = document.createElementNS(NS, 'g');
    const arcV = document.createElementNS(NS, 'path'), barV = document.createElementNS(NS, 'path');
    arcV.setAttribute('fill', 'none'); barV.setAttribute('fill', 'none'); barV.setAttribute('stroke-linecap', 'round');
    arcV.setAttribute('style', 'stroke: var(--oe-logo-t, #B98F45)'); barV.setAttribute('style', 'stroke: var(--oe-logo-t, #B98F45)');
    vol.append(arcV, barV); svg.appendChild(vol);
    const lerp = (u, v, p) => u + (v - u) * p;
    const forme = (p, saut) => {
      const R = Math.exp(lerp(Math.log(mot.R), Math.log(cuve.R), p));
      const ax = lerp(mot.ax, cuve.ax, p), ay = lerp(mot.ay, cuve.ay, p) - saut;
      const a0 = lerp(mot.a0, cuve.a0, p) * Math.PI / 180, a1 = lerp(mot.a1, cuve.a1, p) * Math.PI / 180;
      const cx = ax - R, cy = ay;
      arcV.setAttribute('d', `M${(cx + R * Math.cos(a0)).toFixed(1)} ${(cy + R * Math.sin(a0)).toFixed(1)} A${R.toFixed(1)} ${R.toFixed(1)} 0 0 1 ${(cx + R * Math.cos(a1)).toFixed(1)} ${(cy + R * Math.sin(a1)).toFixed(1)}`);
      barV.setAttribute('d', barreD((ax + lerp(mot.b0, cuve.b0, p)).toFixed(1), ay.toFixed(1), (ax + lerp(mot.b1, cuve.b1, p)).toFixed(1)));
      arcV.setAttribute('stroke-width', lerp(mot.swA, cuve.swA, p).toFixed(1));
      barV.setAttribute('stroke-width', lerp(mot.swB, cuve.swB, p).toFixed(1));
    };
    const voler = (aller, ms) => tween(ms, (q) => {
      const p = aller ? q : 1 - q;
      forme(douce(p), Math.abs(Math.sin(p * Math.PI * 3)) * haut * 0.4 * (1 - 0.5 * p));
    }, lin);
    // aller
    forme(0, 0); op(tMot, 0);
    await voler(true, 1500);
    op(tMono, 1); op(eM, 0); vol.style.display = 'none';
    tActif = true;
    await piloterT(async () => {
      await tween(260, (p) => setFin(55 - 13 * p));
      await tween(2100, (p) => setAngle(360 * p), douce);
      setAngle(0);
      await tween(320, (p) => setFin(42 + 13 * p), rebond);
    });
    await attendre(250);
    tActif = false; setAngle(0);
    // retour
    forme(1, 0); vol.style.display = ''; op(tMono, 0); op(eM, 1);
    await voler(false, 1300);
    op(tMot, 1); vol.remove();
  }));

  /* Logo complet — « La bulle voyageuse » : la plus petite bulle s'échappe de la cuve,
     rebondit sur « n » puis « o » en grossissant (elle monte !), heurte le t doré
     qui vacille, et éclate ; une nouvelle bulle renaît dans la cuve. */
  A.voyage = () => occuper(() => piloterMot(async () => {
    if (!complet) return;
    const b = bulles.reduce((m, x) => (x.r < m.r ? x : m));
    b.pilotee = true;
    const dep = ptRacine(b.x, b.y), sortieO = ptRacine(22, 1);
    const r0 = b.r * dep.k;
    rayon(b, 0);
    const c = cercle(svg, dep.x, dep.y, r0);
    const bbs = lettres.slice(0, 2).map((l) => l.getBBox());
    const tb = lireBarre(tMotBarre);
    const pts = [dep, sortieO, ...bbs.map((q) => ({ x: q.x + q.width / 2, y: q.y - r0 * 1.2 })), { x: tb.x1 + 30, y: tb.y - 40 }];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], z = pts[i], h = i === 1 ? 0 : 260, g = r0 * (1 + 0.25 * i);
      await tween(i === 1 ? 420 : 360, (p) => {
        c.setAttribute('cx', (a.x + (z.x - a.x) * p).toFixed(1));
        c.setAttribute('cy', (a.y + (z.y - a.y) * p - Math.sin(p * Math.PI) * h).toFixed(1));
        c.setAttribute('r', (r0 * (1 + 0.25 * (i - 1)) + (g - r0 * (1 + 0.25 * (i - 1))) * p).toFixed(1));
      }, i === 1 ? sortie : lin);
    }
    const bt = tMot.getBBox(), px = bt.x + bt.width / 2, py = bt.y + bt.height;
    const rf = +c.getAttribute('r');
    await Promise.all([
      tween(900, (p) => tMot.setAttribute('transform', `rotate(${(16 * Math.sin(p * Math.PI * 5) * Math.exp(-4 * p)).toFixed(2)} ${px} ${py})`), lin),
      tween(320, (p) => { c.setAttribute('r', (rf * (1 + 1.4 * p)).toFixed(1)); c.style.opacity = 1 - p; }, sortie),
    ]);
    c.remove(); tMot.removeAttribute('transform');
    b.x = b.hx; b.y = b.hy; b.vx = b.vy = 0; b.el.setAttribute('cx', b.hx); b.el.setAttribute('cy', b.hy);
    await tween(420, (p) => rayon(b, b.r * p), rebond);
    b.pilotee = false;
  }));

  /* Chargement (en boucle tant que l'application travaille) :
     monogramme : le t tourne autour de la cuve comme une aiguille et bouscule les bulles ;
     logo complet : la cuve pétille en continu et le t de « track » oscille doucement. */
  function demarrerChargement() {
    if (chargement || detruit) return;
    chargement = true;
    occuper(() => (complet ? piloterMot : piloterT)(async () => {
      if (!complet && tActif) {
        await tween(250, (p) => setFin(55 - 13 * p));
        let a = 0;
        while (chargement) { await tween(1400, (p) => setAngle(a + 360 * p), lin); }
        setAngle(0);
        await tween(320, (p) => setFin(42 + 13 * p), rebond);
      } else {
        const bt = tMot.getBBox(), px = bt.x + bt.width / 2, py = bt.y + bt.height;
        let i = 0;
        while (chargement) {
          const x0 = i++ % 2 ? 25 : 19;
          const c = cercle(corps, x0, 37, 0.4);
          await tween(700, (p) => {
            c.setAttribute('cy', (37 - 26 * p).toFixed(2)); c.setAttribute('r', (0.4 + 1.8 * p).toFixed(2));
            c.style.opacity = p > 0.85 ? (1 - p) / 0.15 : 1;
            tMot.setAttribute('transform', `rotate(${(4 * Math.sin((i + p) * Math.PI)).toFixed(2)} ${px} ${py})`);
          }, (p) => p * p);
          c.remove();
        }
        await tween(250, (p) => tMot.setAttribute('transform', `rotate(${(4 * Math.sin(i * Math.PI) * (1 - p)).toFixed(2)} ${px} ${py})`));
        tMot.removeAttribute('transform');
      }
    }));
  }

  let arretInactivite = null;
  /* Après inactivité : joue une animation au hasard quand personne n'a touché à
     l'application depuis « delai » ms (5 min par défaut), puis se réarme. Ne joue rien
     si l'onglet est caché. Renvoie une fonction pour l'arrêter. */
  function activerInactivite({ delai = 300000, animations } = {}) {
    if (arretInactivite) arretInactivite();
    if (detruit) return () => {};
    const liste = animations || (complet ? ['retour', 'voyage'] : ['ronde', 'effervescence', 'jonglage']);
    let minuteur = 0, actif = true;
    // une animation en cours au moment de l'arrêt ne réarme plus le minuteur en finissant
    const rearmer = () => { clearTimeout(minuteur); if (actif) minuteur = setTimeout(declencher, delai); };
    const declencher = async () => {
      if (document.visibilityState === 'visible') await api.jouer(liste[Math.floor(Math.random() * liste.length)]);
      rearmer();
    };
    const evts = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
    evts.forEach((e) => document.addEventListener(e, rearmer, { passive: true }));
    rearmer();
    const arret = () => { actif = false; clearTimeout(minuteur); evts.forEach((e) => document.removeEventListener(e, rearmer)); if (arretInactivite === arret) arretInactivite = null; };
    arretInactivite = arret;
    return arret;
  }

  const api = {
    animations: complet ? ['apparition', 'retour', 'voyage'] : ['apparition', 'ronde', 'effervescence', 'jonglage'],
    async jouer(nom) {
      if (!A[nom] || enCours || chargement || detruit) return;
      enCours = nom;
      try { await A[nom](); } finally { enCours = null; }
    },
    demarrerChargement,
    arreterChargement() { chargement = false; },
    activerInactivite,
    detruire() {
      detruit = true; chargement = false; cancelAnimationFrame(raf); raf = 0;
      if (arretInactivite) arretInactivite();
      svg.removeEventListener('pointermove', surMouvement);
      svg.removeEventListener('pointerleave', surSortie);
      svg.removeEventListener('pointerdown', surAppui);
    },
  };
  return api;
}
return creerLogoAnime;
})();
