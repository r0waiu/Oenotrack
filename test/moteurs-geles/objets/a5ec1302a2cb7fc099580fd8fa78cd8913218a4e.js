/* ============ DÉGUSTATION : STATISTIQUES DES ESSAIS (0.97.0-alpha.1 — module Dégustation) ============
   Fonctions pures, sans bibliothèque : lois (normale, binomiale, khi-deux, F), tests discriminatifs (triangulaire, duo-trio, 2 sur 5, paires
   2-AFC, 3-AFC, tétrade, A – non A : différence et similitude, proportion de discriminateurs, d'), classement par rangs (Friedman, Page,
   plus petite différence significative), préférence par paires, notes (analyse de variance produit × dégustateur), « juste comme il faut »
   (pénalités), descripteurs cochés (Q de Cochran), plan de présentation équilibré et codes à trois chiffres.
   Références de méthode : ISO 4120 (triangulaire), ISO 10399 (duo-trio), ISO 5495 (paires), ISO 6658, ISO 8587 (classement), ISO 13299 (profil). */
/* ---------- lois ---------- */
const dgLnGamma = (x) => { const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]; let y = x; let t = x + 5.5; t -= (x + 0.5) * Math.log(t); let s = 1.000000000190015; for (let j = 0; j < 6; j += 1) { y += 1; s += c[j] / y; } return -t + Math.log(2.5066282746310005 * s / x); };
// bêta incomplète régularisée I_x(a, b) (fraction continue de Lentz)
function dgBetaInc(x, a, b) {
  if (x <= 0) return 0; if (x >= 1) return 1;
  const bt = Math.exp(dgLnGamma(a + b) - dgLnGamma(a) - dgLnGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  const cf = (xx, aa, bb) => { const TINY = 1e-300; let c = 1; let d = 1 - (aa + bb) * xx / (aa + 1); if (Math.abs(d) < TINY) d = TINY; d = 1 / d; let h = d;
    for (let m = 1; m <= 300; m += 1) { const m2 = 2 * m; let an = m * (bb - m) * xx / ((aa + m2 - 1) * (aa + m2)); d = 1 + an * d; if (Math.abs(d) < TINY) d = TINY; c = 1 + an / c; if (Math.abs(c) < TINY) c = TINY; d = 1 / d; h *= d * c;
      an = -(aa + m) * (aa + bb + m) * xx / ((aa + m2) * (aa + m2 + 1)); d = 1 + an * d; if (Math.abs(d) < TINY) d = TINY; c = 1 + an / c; if (Math.abs(c) < TINY) c = TINY; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-14) break; }
    return h; };
  return x < (a + 1) / (a + b + 2) ? bt * cf(x, a, b) / a : 1 - bt * cf(1 - x, b, a) / b;
}
// gamma incomplète régularisée P(a, x)
function dgGammaP(a, x) {
  if (x <= 0) return 0;
  if (x < a + 1) { let ap = a; let sum = 1 / a; let del = sum; for (let n = 0; n < 500; n += 1) { ap += 1; del *= x / ap; sum += del; if (Math.abs(del) < Math.abs(sum) * 1e-15) break; } return sum * Math.exp(-x + a * Math.log(x) - dgLnGamma(a)); }
  const TINY = 1e-300; let b = x + 1 - a; let c = 1 / TINY; let d = 1 / b; let h = d;
  for (let i = 1; i < 500; i += 1) { const an = -i * (i - a); b += 2; d = an * d + b; if (Math.abs(d) < TINY) d = TINY; c = b + an / c; if (Math.abs(c) < TINY) c = TINY; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-15) break; }
  return 1 - Math.exp(-x + a * Math.log(x) - dgLnGamma(a)) * h;
}
const dgPhi = (z) => { // fonction de répartition de la loi normale
  if (z < -8) return 0; if (z > 8) return 1; let s = z; let t = z; for (let i = 1; i < 200; i += 1) { t *= z * z / (2 * i + 1); s += t; if (Math.abs(t) < 1e-17) break; } return 0.5 + s * Math.exp(-0.5 * z * z) / 2.5066282746310002; };
const dgPhiDens = (z) => Math.exp(-0.5 * z * z) / 2.5066282746310002;
function dgPhiInv(p) { // quantile de la loi normale (Acklam), affiné par une étape de Newton
  if (!(p > 0 && p < 1)) return p <= 0 ? -Infinity : Infinity;
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239]; const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783]; const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  let x; const pl = 0.02425;
  if (p < pl) { const q = Math.sqrt(-2 * Math.log(p)); x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  else if (p > 1 - pl) { const q = Math.sqrt(-2 * Math.log(1 - p)); x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  else { const q = p - 0.5; const r = q * q; x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
  const e = dgPhi(x) - p; return x - e / dgPhiDens(x);
}
const dgKhi2Sup = (x, ddl) => (x <= 0 ? 1 : 1 - dgGammaP(ddl / 2, x / 2)); // P(Khi² ≥ x)
const dgFSup = (f, d1, d2) => (f <= 0 ? 1 : dgBetaInc(d2 / (d2 + d1 * f), d2 / 2, d1 / 2)); // P(F ≥ f)
const dgTSup2 = (t, ddl) => dgBetaInc(ddl / (ddl + t * t), ddl / 2, 0.5); // P(|T| ≥ |t|)
function dgTInv2(alpha, ddl) { let lo = 0; let hi = 200; for (let i = 0; i < 100; i += 1) { const m = (lo + hi) / 2; if (dgTSup2(m, ddl) > alpha) lo = m; else hi = m; } return (lo + hi) / 2; } // quantile bilatéral de Student
// binomiale : P(X ≥ k) et P(X ≤ k) exactes (par la bêta incomplète)
const dgBinomSup = (k, n, p) => (k <= 0 ? 1 : k > n ? 0 : dgBetaInc(p, k, n - k + 1));
const dgBinomInf = (k, n, p) => (k < 0 ? 0 : k >= n ? 1 : 1 - dgBetaInc(p, k + 1, n - k));
// intégrale de g(z)·φ(z) sur la droite (Simpson, bornes ±8)
function dgIntNorm(g, a, b) { const A = a == null ? -8 : a; const B = b == null ? 8 : b; const n = 800; const h = (B - A) / n; let s = 0; for (let i = 0; i <= n; i += 1) { const z = A + i * h; s += (i === 0 || i === n ? 1 : i % 2 ? 4 : 2) * g(z) * dgPhiDens(z); } return s * h / 3; }

/* ---------- tests discriminatifs ---------- */
// pg : probabilité de bonne réponse au hasard ; pc(d) : fonction psychométrique (modèle de Thurstone), null si elle n'est pas donnée
const DG_ESSAIS = {
  triangulaire: { nom: 'Essai triangulaire', pg: 1 / 3, echantillons: 3, norme: 'ISO 4120', pc: (d) => 2 * dgIntNorm((z) => dgPhi(-z * Math.sqrt(3) + d * Math.sqrt(2 / 3)) + dgPhi(-z * Math.sqrt(3) - d * Math.sqrt(2 / 3)), 0, 8) },
  duo_trio: { nom: 'Essai duo-trio', pg: 1 / 2, echantillons: 3, norme: 'ISO 10399', pc: (d) => 1 - dgPhi(d / Math.sqrt(2)) - dgPhi(d / Math.sqrt(6)) + 2 * dgPhi(d / Math.sqrt(2)) * dgPhi(d / Math.sqrt(6)) },
  paires: { nom: 'Essai par paires (2-AFC)', pg: 1 / 2, echantillons: 2, norme: 'ISO 5495', pc: (d) => dgPhi(d / Math.sqrt(2)) },
  trois_afc: { nom: 'Essai 3-AFC', pg: 1 / 3, echantillons: 3, norme: 'ISO 13301', pc: (d) => dgIntNorm((z) => dgPhi(z + d) * dgPhi(z + d)) },
  tetrade: { nom: 'Essai tétrade', pg: 1 / 3, echantillons: 4, norme: '', pc: (d) => 1 - 2 * dgIntNorm((z) => 2 * dgPhi(z) * dgPhi(z - d) - dgPhi(z - d) * dgPhi(z - d)) },
  deux_sur_cinq: { nom: 'Essai 2 sur 5', pg: 1 / 10, echantillons: 5, norme: 'ISO 6658', pc: null },
};
// d' pour une proportion de bonnes réponses (dichotomie ; null hors modèle ou au niveau du hasard)
function dgDPrime(essai, pc) { const E = DG_ESSAIS[essai]; if (!E || !E.pc || !(pc > E.pg)) return pc <= (E ? E.pg : 0) && E && E.pc ? 0 : null; if (pc >= 0.9999) return null; let lo = 0; let hi = 15; for (let i = 0; i < 60; i += 1) { const m = (lo + hi) / 2; if (E.pc(m) < pc) lo = m; else hi = m; } return (lo + hi) / 2; }
// plus petit nombre de bonnes réponses qui conclut à une différence au risque alpha
function dgSeuilDifference(essai, n, alpha) { const E = DG_ESSAIS[essai]; if (!E || !(n > 0)) return null; for (let k = 0; k <= n; k += 1) if (dgBinomSup(k, n, E.pg) <= alpha) return k; return null; }
// résultat d'un essai : { n, bonnes, pc, pd, p, significatif, seuil, dPrime, ic } — différence (unilatéral) ; similitude si opts.similitude = { pd, beta }
function dgEssai(essai, n, bonnes, opts) {
  const E = DG_ESSAIS[essai]; const o = opts || {}; const alpha = o.alpha > 0 ? o.alpha : 0.05;
  if (!E || !Number.isInteger(n) || !Number.isInteger(bonnes) || n <= 0 || bonnes < 0 || bonnes > n) return null;
  const pc = bonnes / n; const pd = Math.max(0, (pc - E.pg) / (1 - E.pg)); const p = dgBinomSup(bonnes, n, E.pg);
  // intervalle exact (Clopper-Pearson) de la proportion de bonnes réponses, ramené à la proportion de discriminateurs
  const bas = bonnes === 0 ? 0 : (() => { let lo = 0; let hi = 1; for (let i = 0; i < 60; i += 1) { const m = (lo + hi) / 2; if (dgBinomSup(bonnes, n, m) < alpha / 2) lo = m; else hi = m; } return (lo + hi) / 2; })();
  const haut = bonnes === n ? 1 : (() => { let lo = 0; let hi = 1; for (let i = 0; i < 60; i += 1) { const m = (lo + hi) / 2; if (dgBinomInf(bonnes, n, m) > alpha / 2) lo = m; else hi = m; } return (lo + hi) / 2; })();
  const versPd = (x) => Math.min(1, Math.max(0, (x - E.pg) / (1 - E.pg)));
  const r = { essai, n, bonnes, pg: E.pg, pc, pd, p, alpha, significatif: p <= alpha, seuil: dgSeuilDifference(essai, n, alpha), dPrime: dgDPrime(essai, pc), ic: { pc: [bas, haut], pd: [versPd(bas), versPd(haut)] } };
  if (o.similitude) { // H0 : la proportion de discriminateurs atteint pd0 ; similitude conclue si P(X ≤ bonnes | pd0) ≤ beta
    const pd0 = o.similitude.pd > 0 ? o.similitude.pd : 0.3; const beta = o.similitude.beta > 0 ? o.similitude.beta : 0.05; const pc0 = E.pg + pd0 * (1 - E.pg); const ps = dgBinomInf(bonnes, n, pc0);
    let max = null; for (let k = n; k >= 0; k -= 1) if (dgBinomInf(k, n, pc0) <= beta) { max = k; break; }
    r.similitude = { pd0, beta, p: ps, similaire: ps <= beta, max };
  }
  return r;
}
// nombre de dégustateurs pour détecter une proportion de discriminateurs pd au risque alpha avec la puissance voulue
function dgEffectif(essai, pd, alpha, puissance) { const E = DG_ESSAIS[essai]; if (!E || !(pd > 0 && pd <= 1)) return null; const a = alpha > 0 ? alpha : 0.05; const pw = puissance > 0 ? puissance : 0.8; const p1 = E.pg + pd * (1 - E.pg);
  for (let n = 3; n <= 2000; n += 1) { const k = dgSeuilDifference(essai, n, a); if (k != null && dgBinomSup(k, n, p1) >= pw) return { n, seuil: k }; } return null; }
// A – non A : tableau 2 × 2 (réponses « A » quand A est présenté / quand non-A est présenté) — test exact de Fisher unilatéral et d'
function dgANonA(aOui, aNon, nonAOui, nonANon, alpha) {
  const a = aOui; const b = aNon; const c = nonAOui; const d = nonANon; if (![a, b, c, d].every((x) => Number.isInteger(x) && x >= 0)) return null; const n1 = a + b; const n2 = c + d; if (!n1 || !n2) return null;
  const lnC = (n, k) => dgLnGamma(n + 1) - dgLnGamma(k + 1) - dgLnGamma(n - k + 1); const m = a + c; const N = n1 + n2; let p = 0;
  for (let x = a; x <= Math.min(n1, m); x += 1) if (m - x <= n2) p += Math.exp(lnC(n1, x) + lnC(n2, m - x) - lnC(N, m));
  const h = a / n1; const f = c / n2; const borne = (x, n) => Math.min(1 - 1 / (2 * n), Math.max(1 / (2 * n), x));
  return { n: N, reponsesA: { quandA: h, quandNonA: f }, p: Math.min(1, p), alpha: alpha > 0 ? alpha : 0.05, significatif: p <= (alpha > 0 ? alpha : 0.05), dPrime: dgPhiInv(borne(h, n1)) - dgPhiInv(borne(f, n2)) };
}

/* ---------- classement par rangs ---------- */
// rangs moyens d'une ligne (1 = premier), ex æquo au rang moyen
function dgRangs(vals) { const idx = vals.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]); const r = new Array(vals.length); let i = 0; while (i < idx.length) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j += 1; const m = (i + j) / 2 + 1; for (let k = i; k <= j; k += 1) r[idx[k][1]] = m; i = j + 1; } return r; }
// Friedman : lignes = dégustateurs, colonnes = produits (rangs ou notes ; rangs recalculés par ligne) → { sommes, F, p, ddl, ppds }
function dgFriedman(lignes, alpha) {
  const L = (lignes || []).filter((l) => Array.isArray(l) && l.length && l.every((x) => Number.isFinite(x))); const J = L.length; const k = J ? L[0].length : 0; if (J < 2 || k < 2 || L.some((l) => l.length !== k)) return null;
  const R = L.map(dgRangs); const sommes = Array.from({ length: k }, (_, j) => R.reduce((s, r) => s + r[j], 0));
  let F = 12 / (J * k * (k + 1)) * sommes.reduce((s, x) => s + x * x, 0) - 3 * J * (k + 1);
  // correction des ex æquo
  let E = 0; R.forEach((r) => { const c = {}; r.forEach((x) => { c[x] = (c[x] || 0) + 1; }); Object.values(c).forEach((t) => { E += t * t * t - t; }); }); const corr = 1 - E / (J * k * (k * k - 1)); if (corr > 0) F /= corr;
  const a = alpha > 0 ? alpha : 0.05; const p = dgKhi2Sup(F, k - 1);
  const ppds = dgPhiInv(1 - a / 2) * Math.sqrt(J * k * (k + 1) / 6); // plus petite différence significative entre deux sommes de rangs (ISO 8587)
  const paires = []; for (let i = 0; i < k; i += 1) for (let j = i + 1; j < k; j += 1) paires.push({ i, j, ecart: Math.abs(sommes[i] - sommes[j]), significatif: Math.abs(sommes[i] - sommes[j]) >= ppds });
  return { J, k, sommes, moyennes: sommes.map((x) => x / J), F, ddl: k - 1, p, alpha: a, significatif: p <= a, ppds, paires };
}
// Page : ordre attendu des produits connu d'avance (ordre = indices des colonnes, du rang attendu le plus bas au plus haut)
function dgPage(lignes, ordre, alpha) {
  const L = (lignes || []).filter((l) => Array.isArray(l) && l.length); const J = L.length; const k = J ? L[0].length : 0; if (J < 2 || k < 3 || L.some((l) => l.length !== k)) return null;
  const o = Array.isArray(ordre) && ordre.length === k ? ordre : Array.from({ length: k }, (_, i) => i); const R = L.map(dgRangs); const sommes = Array.from({ length: k }, (_, j) => R.reduce((s, r) => s + r[j], 0));
  const Lp = o.reduce((s, col, i) => s + (i + 1) * sommes[col], 0); const esp = J * k * (k + 1) * (k + 1) / 4; const vari = J * k * k * (k + 1) * (k * k - 1) / 144; const z = (Lp - esp) / Math.sqrt(vari); const a = alpha > 0 ? alpha : 0.05; const p = 1 - dgPhi(z);
  return { J, k, L: Lp, z, p, alpha: a, significatif: p <= a, sommes };
}
// préférence par paires (bilatéral, p = 1/2) : nA préfèrent A, nB préfèrent B (les « sans préférence » sont écartés)
function dgPreference(nA, nB, alpha) { if (!Number.isInteger(nA) || !Number.isInteger(nB) || nA < 0 || nB < 0 || nA + nB === 0) return null; const n = nA + nB; const k = Math.max(nA, nB); const p = Math.min(1, 2 * dgBinomSup(k, n, 0.5)); const a = alpha > 0 ? alpha : 0.05; return { n, nA, nB, p, alpha: a, significatif: p <= a, prefere: nA === nB ? '' : nA > nB ? 'A' : 'B' }; }

/* ---------- notes : analyse de variance à deux facteurs (produit, dégustateur), une note par case ---------- */
// lignes = dégustateurs, colonnes = produits → { moyennes, F, p, ppds (Fisher), paires }
function dgAnova(lignes, alpha) {
  const L = (lignes || []).filter((l) => Array.isArray(l) && l.length && l.every((x) => Number.isFinite(x))); const J = L.length; const k = J ? L[0].length : 0; if (J < 2 || k < 2 || L.some((l) => l.length !== k)) return null;
  const G = L.reduce((s, l) => s + l.reduce((a, b) => a + b, 0), 0) / (J * k); const mp = Array.from({ length: k }, (_, j) => L.reduce((s, l) => s + l[j], 0) / J); const md = L.map((l) => l.reduce((a, b) => a + b, 0) / k);
  const scP = J * mp.reduce((s, m) => s + (m - G) * (m - G), 0); const scD = k * md.reduce((s, m) => s + (m - G) * (m - G), 0); const scT = L.reduce((s, l) => s + l.reduce((a, x) => a + (x - G) * (x - G), 0), 0); const scR = Math.max(0, scT - scP - scD);
  const ddlP = k - 1; const ddlD = J - 1; const ddlR = ddlP * ddlD; const cmR = scR / ddlR; const a = alpha > 0 ? alpha : 0.05;
  const F = cmR > 0 ? (scP / ddlP) / cmR : (scP > 0 ? Infinity : 0); const Fd = cmR > 0 ? (scD / ddlD) / cmR : (scD > 0 ? Infinity : 0); const p = F === Infinity ? 0 : dgFSup(F, ddlP, ddlR); const pD = Fd === Infinity ? 0 : dgFSup(Fd, ddlD, ddlR);
  const ppds = dgTInv2(a, ddlR) * Math.sqrt(2 * cmR / J); const paires = []; for (let i = 0; i < k; i += 1) for (let j = i + 1; j < k; j += 1) paires.push({ i, j, ecart: Math.abs(mp[i] - mp[j]), significatif: Math.abs(mp[i] - mp[j]) >= ppds && p <= a });
  const ect = mp.map((_, j) => Math.sqrt(L.reduce((s, l) => s + (l[j] - mp[j]) * (l[j] - mp[j]), 0) / (J - 1)));
  return { J, k, moyenne: G, moyennes: mp, ecartsTypes: ect, produit: { sc: scP, ddl: ddlP, F, p, significatif: p <= a }, degustateur: { sc: scD, ddl: ddlD, F: Fd, p: pD, significatif: pD <= a }, residu: { sc: scR, ddl: ddlR, cm: cmR }, alpha: a, ppds, paires };
}
// performance de chaque dégustateur sur un descripteur : accord avec le groupe (corrélation de ses notes avec la moyenne des autres) et écart moyen
function dgPanel(lignes) {
  const L = (lignes || []).filter((l) => Array.isArray(l) && l.length && l.every((x) => Number.isFinite(x))); const J = L.length; const k = J ? L[0].length : 0; if (J < 3 || k < 3) return null;
  const cor = (x, y) => { const mx = x.reduce((a, b) => a + b, 0) / x.length; const my = y.reduce((a, b) => a + b, 0) / y.length; let sxy = 0; let sxx = 0; let syy = 0; x.forEach((v, i) => { sxy += (v - mx) * (y[i] - my); sxx += (v - mx) * (v - mx); syy += (y[i] - my) * (y[i] - my); }); return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null; };
  return L.map((l, i) => { const autres = Array.from({ length: k }, (_, j) => L.reduce((s, x, q) => s + (q === i ? 0 : x[j]), 0) / (J - 1)); const etendue = Math.max(...l) - Math.min(...l); return { accord: cor(l, autres), ecart: l.reduce((s, v, j) => s + Math.abs(v - autres[j]), 0) / k, etendue }; });
}

/* ---------- « juste comme il faut » (JAR) et pénalités ---------- */
// reponses [{ jar: -1 | 0 | 1 (pas assez, juste, trop), note }] → parts, chute moyenne de la note pour chaque écart (retenu si la part atteint seuil, 20 % par défaut)
function dgJar(reponses, seuil) {
  const L = (reponses || []).filter((r) => r && [-1, 0, 1].includes(r.jar)); const n = L.length; if (!n) return null; const s = seuil > 0 ? seuil : 0.2; const moy = (A) => { const B = A.filter((r) => Number.isFinite(r.note)); return B.length ? B.reduce((a, r) => a + r.note, 0) / B.length : null; };
  const G = { '-1': L.filter((r) => r.jar === -1), 0: L.filter((r) => r.jar === 0), 1: L.filter((r) => r.jar === 1) }; const mj = moy(G[0]);
  const un = (k) => { const part = G[k].length / n; const m = moy(G[k]); const chute = mj != null && m != null ? mj - m : null; return { n: G[k].length, part, moyenne: m, chute, retenu: part >= s && chute != null, penalite: chute != null ? chute * part : null }; };
  return { n, juste: { n: G[0].length, part: G[0].length / n, moyenne: mj }, pasAssez: un('-1'), trop: un('1'), seuil: s };
}

/* ---------- descripteurs cochés (CATA) : Q de Cochran ---------- */
// tableau[dégustateur][produit] = 0 | 1 pour un descripteur → { frequences, Q, p }
function dgCochran(tableau, alpha) {
  const L = (tableau || []).filter((l) => Array.isArray(l) && l.length); const J = L.length; const k = J ? L[0].length : 0; if (J < 2 || k < 2 || L.some((l) => l.length !== k)) return null;
  const B = L.map((l) => l.map((x) => (x ? 1 : 0))); const col = Array.from({ length: k }, (_, j) => B.reduce((s, l) => s + l[j], 0)); const lig = B.map((l) => l.reduce((a, b) => a + b, 0)); const N = lig.reduce((a, b) => a + b, 0);
  const den = k * N - lig.reduce((s, x) => s + x * x, 0); const a = alpha > 0 ? alpha : 0.05; if (!(den > 0)) return { J, k, frequences: col.map((c) => c / J), effectifs: col, Q: 0, ddl: k - 1, p: 1, alpha: a, significatif: false };
  const Q = (k - 1) * (k * col.reduce((s, c) => s + c * c, 0) - N * N) / den; const p = dgKhi2Sup(Q, k - 1);
  return { J, k, frequences: col.map((c) => c / J), effectifs: col, Q, ddl: k - 1, p, alpha: a, significatif: p <= a };
}

/* ---------- plan de présentation et codes ---------- */
// générateur pseudo-aléatoire reproductible (graine = texte de la séance) : le plan imprimé se retrouve à l'identique
function dgAlea(graine) { let h = 1779033703 ^ String(graine || '').length; for (let i = 0; i < String(graine || '').length; i += 1) { h = Math.imul(h ^ String(graine).charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } let a = h >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const dgMelange = (A, rnd) => { const L = [...A]; for (let i = L.length - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; };
// codes à trois chiffres, tous différents, sans chiffre répété trois fois ni suite évidente
function dgCodes(n, rnd, pris) { const S = new Set(pris || []); const out = []; let garde = 0; while (out.length < n && garde < 100000) { garde += 1; const c = String(100 + Math.floor(rnd() * 900)); if (S.has(c) || /^(\d)\1\1$/.test(c) || ['123', '234', '345', '456', '567', '678', '789', '321', '432', '543', '654', '765', '876', '987'].includes(c)) continue; S.add(c); out.push(c); } return out; }
// présentations possibles d'un essai (A et B : les deux produits) ; l'intrus ou la réponse attendue est donné avec
const DG_PRESENTATIONS = {
  triangulaire: ['AAB', 'ABA', 'BAA', 'BBA', 'BAB', 'ABB'],
  duo_trio: ['A:AB', 'A:BA', 'B:AB', 'B:BA'], // référence : échantillons
  paires: ['AB', 'BA'], trois_afc: ['AAB', 'ABA', 'BAA'], // 3-AFC : B est le produit « le plus … », A le témoin
  tetrade: ['AABB', 'ABAB', 'ABBA', 'BAAB', 'BABA', 'BBAA'],
  deux_sur_cinq: (() => { const L = []; for (let i = 0; i < 5; i += 1) for (let j = i + 1; j < 5; j += 1) { const a = ['A', 'A', 'A', 'A', 'A']; a[i] = 'B'; a[j] = 'B'; L.push(a.join('')); const b = ['B', 'B', 'B', 'B', 'B']; b[i] = 'A'; b[j] = 'A'; L.push(b.join('')); } return L; })(),
};
// plan équilibré : chaque présentation revient le même nombre de fois (à une près), dans un ordre tiré au sort ; un code par verre
function dgPlan(essai, nDegustateurs, graine) {
  const P = DG_PRESENTATIONS[essai]; if (!P || !(nDegustateurs > 0)) return null; const rnd = dgAlea(`${graine || ''}|${essai}|${nDegustateurs}`); const L = [];
  while (L.length < nDegustateurs) L.push(...dgMelange(P, rnd)); const pris = [];
  return L.slice(0, nDegustateurs).map((pres, i) => { const verres = pres.replace(/^.:/, '').split(''); const codes = dgCodes(verres.length, rnd, pris); pris.push(...codes); return { degustateur: i + 1, presentation: pres, reference: /^.:/.test(pres) ? pres[0] : '', verres: verres.map((produit, j) => ({ produit, code: codes[j] })) }; });
}
// ordre de service équilibré de k produits (carré latin de Williams : chaque produit à chaque rang, et précédé de chaque autre aussi souvent)
function dgOrdres(k, nDegustateurs, graine) {
  if (!(k >= 2) || !(nDegustateurs > 0)) return null; const base = []; let lo = 0; let hi = k - 1; for (let i = 0; i < k; i += 1) base.push(i % 2 === 0 ? lo++ : hi--); // 0, k-1, 1, k-2…
  let carre = Array.from({ length: k }, (_, r) => base.map((x) => (x + r) % k)); if (k % 2) carre = carre.concat(carre.map((l) => [...l].reverse()));
  const rnd = dgAlea(`${graine || ''}|ordres|${k}`); const perm = dgMelange(Array.from({ length: k }, (_, i) => i), rnd); const lignes = dgMelange(carre, rnd).map((l) => l.map((x) => perm[x])); const out = [];
  for (let i = 0; i < nDegustateurs; i += 1) out.push(lignes[i % lignes.length]); return out;
}
