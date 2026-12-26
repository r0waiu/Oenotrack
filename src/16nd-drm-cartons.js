/* Œnotrack 0.204.0-alpha.1 — DRM : flacons expédiés en cartons (audit L5-01, décision G), détails et mentions (L5-18, L5-19, L5-21).
   Une expédition de cartons est proposée d'office comme sortie du mois ; l'exploitant choisit son régime à chaque fois. Seul le choix est
   gardé, les volumes viennent toujours de la mise en carton :
     db.drmCartons = [{ id: `${habillage}|${expédition}`, habId, expId, regime: acquittes | suspendus | saisie, par, le }].
   « saisie » = déjà comptée dans les flacons saisis à la main : rien n'est ajouté. Sans choix : pas comptée, et signalée tant qu'elle ne
   l'est pas, aussi dans les DRM suivantes. Une expédition d'une période déposée ne se choisit plus (DRM à rouvrir), sauf « saisie », qui ne
   change aucun chiffre. Une version antérieure garde la collection sans la compter. Rubriques « à vérifier ». */
const DRM_REGIMES = [['acquittes', 'Droits acquittés (vente en France)', 'ventesFrance'], ['suspendus', 'Droits suspendus (export, UE, autre entrepôt)', 'definitives'], ['saisie', 'Déjà comptée dans mes saisies', '']];
const DRM_REGLES = 204; // règles de classement d'une DRM déposée (drmDeclarations[].regles ; absent : dépôt d'avant la 0.204, relu comme il a été calculé)
const drmRegimeK = (r) => (DRM_REGIMES.find((x) => x[0] === r) || ['', '', ''])[2];
// toutes les expéditions de cartons : [{ id, h, e, f, lotId, date, nb, volL, bt (équivalent 75 cl), regime ('' = à choisir) }]
function drmCartonsListe(db) {
  const C = {}; const H = {}; (db.drmCartons || []).forEach((c) => { if (!c || !c.id || !DRM_REGIMES.some((r) => r[0] === c.regime)) return; C[c.id] = c; (H[c.habId] = H[c.habId] || []).push(c); }); const out = [];
  (db.habillages || []).forEach((h) => { if (!h || h.type !== 'carton') return; const E = habExpeditions(h); if (!E.length) return; const f = habillageFini(db, h); if (!f || !f.sourceLotId) return; const cL = finiContenance(f);
    E.forEach((e) => { const nb = Math.round(num(e.nb)); const date = e.date || h.date || ''; if (!(nb > 0) || !isoOK(date)) return; const id = `${h.id}|${e.id}`;
      // expédition d'office devenue une expédition saisie (ou l'inverse) : le choix suit quand il n'y en a qu'une
      const c = C[id] || (E.length === 1 && (H[h.id] || []).length === 1 && (e.auto || H[h.id][0].expId === HAB_EXP_AUTO) ? H[h.id][0] : null);
      out.push({ id, h, e, f, lotId: f.sourceLotId, date, nb, volL: nb * cL, bt: (nb * cL) / DRM_BOUTEILLE_L, regime: c ? c.regime : '' }); }); });
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
// expéditions comptées dans la DRM (régime choisi) entre deux dates ; d1 vide : depuis le début
const drmCartonsComptes = (db, d1, d2) => ((db.drmCartons || []).length ? drmCartonsListe(db).filter((x) => drmRegimeK(x.regime) && (!d1 || x.date >= d1) && (!d2 || x.date <= d2)) : []);
const drmDeposeeAu = (db, date) => (db.drmDeclarations || []).find((d) => { const p = d && drmPeriode(db, d.periode); return p && date >= p.d1 && date <= p.d2; }) || null;
const drmSaisieNb = (x) => num(x && x.ventesFrance) + num(x && x.ventesFranceAnt) + num(x && x.definitives) + num(x && x.degustation) + num(x && x.autres);
// flacons (75 cl) sortis saisis à la main pour un produit dans les périodes qui contiennent une date
const drmSaisiesAu = (db, pid, date) => sum((db.drmSorties || []).filter((x) => { if (!x || x.produitId !== pid) return false; const p = drmPeriode(db, x.periode); return p && date >= p.d1 && date <= p.d2; }), drmSaisieNb);
const drmProduitDeLotAu = (db, date) => { const P = drmProduitsDe(db); const R = getR(db, date); const cache = {}; return (lotId) => drmProduitDuLot(db, P, [R], lotId, cache); };
// expéditions d'une période, avec leur produit et leur titre de mouvement
function drmCartonsEtat(db, per) {
  const prodDe = drmProduitDeLotAu(db, per.d2); const L = drmCartonsListe(db).filter((x) => x.date >= per.d1 && x.date <= per.d2).map((x) => { const t = typeof tmDeHab === 'function' && habExpeditions(x.h).length < 2 ? tmDeHab(db, x.h.id) : null; return { ...x, produitId: prodDe(x.lotId), titre: t ? regTitre(t) : '', titreType: t ? tmTypeDe(t) : '', deposee: !!drmDeposeeAu(db, x.date) }; });
  return { lignes: L, aChoisir: L.filter((x) => !x.regime).length };
}
// choix du régime d'une ou de plusieurs expéditions ('' : choix retiré) ; o.enPlus : les flacons saisis à la main sont bien d'autres flacons
function drmCartonSet(db, ids, regime, uid, o) {
  const x = o || {}; const I = Array.isArray(ids) ? ids : [ids]; const r = String(regime || ''); if (r && !DRM_REGIMES.some((y) => y[0] === r)) return fail('Régime inconnu.');
  const T = drmCartonsListe(db); const L = I.map((id) => T.find((y) => y.id === id)); if (!L.length || L.some((y) => !y)) return fail('Expédition introuvable.');
  const dep = L.find((y) => drmDeposeeAu(db, y.date) && (drmRegimeK(r) || drmRegimeK(y.regime))); if (dep) return fail('Cette expédition est dans une DRM déposée : rouvrez cette DRM pour choisir le régime.');
  if (drmRegimeK(r) && !x.enPlus) {
    const G = {}; L.forEach((y) => { const pid = drmProduitDeLotAu(db, drmFinMois(y.date.slice(0, 7)))(y.lotId); G[`${pid}|${y.date.slice(0, 7)}`] = { pid, date: y.date }; });
    const reste = Object.values(G).reduce((m, g) => { const ym = g.date.slice(0, 7); const prodDe = drmProduitDeLotAu(db, drmFinMois(ym)); const dit = sum(T.filter((y) => y.regime === 'saisie' && !I.includes(y.id) && y.date.slice(0, 7) === ym && prodDe(y.lotId) === g.pid), (y) => y.bt); return Math.max(m, drmSaisiesAu(db, g.pid, g.date) - dit); }, 0);
    if (reste >= 1) return fail(`${fmt(reste)} bouteilles sont déjà saisies à la main pour ce produit sur cette période.`, { double: true, nb: Math.round(reste) });
  }
  if (!Array.isArray(db.drmCartons)) db.drmCartons = []; const le = x.maintenant || new Date().toISOString();
  L.forEach((y) => { const p = { id: y.id, habId: y.h.id, expId: y.e.id };
    // un choix laissé par une expédition d'office remplacée ne doit pas rester à côté du nouveau
    if (habExpeditions(y.h).length === 1) db.drmCartons = db.drmCartons.filter((c) => !c || c.habId !== y.h.id || c.id === y.id); const c = db.drmCartons.find((z) => z && z.id === y.id);
    if (!r) { db.drmCartons = db.drmCartons.filter((z) => z !== c); return; } if (c) Object.assign(c, { regime: r, par: uid || '', le }); else db.drmCartons.push({ ...p, regime: r, par: uid || '', le }); });
  return okr({ n: L.length });
}
// litres de flacons expédiés (mises en carton) pendant la période, par produit de la DRM, quel que soit le régime
function drmExpedies(db, per) { const out = {}; const prodDe = drmProduitDeLotAu(db, per.d2); drmCartonsListe(db).forEach((x) => { if (x.date < per.d1 || x.date > per.d2) return; const pid = prodDe(x.lotId); out[pid] = (out[pid] || 0) + x.volL; }); return out; }
// points à vérifier : cartons sans régime dans la période, puis ceux d'avant (toujours comptés en stock), puis doublon probable avec une saisie
function drmCartonsPoints(db, calc) {
  const per = calc.periode; const out = []; const T = drmCartonsListe(db); if (!T.length) return out; const nom = {}; calc.lignes.forEach((x) => { if (x.produit) nom[x.produitId] = x.produit.libelle; });
  const add = (k, pid, texte, lien) => out.push({ k, niveau: 'alerte', msg: `${nom[pid] || ''} : ${texte}`, nom: nom[pid] || '', texte, lien }); const prodDe = drmProduitDeLotAu(db, per.d2);
  const saisis = (pid) => sum((db.drmSorties || []).filter((x) => { if (!x || x.produitId !== pid) return false; if (x.periode === per.key) return true; const p = per.type === 'M' ? null : drmPeriode(db, x.periode); return p && p.type === 'M' && p.d1 >= per.d1 && p.d2 <= per.d2; }), drmSaisieNb);
  const dans = {}; T.filter((x) => x.date >= per.d1 && x.date <= per.d2).forEach((x) => { const pid = prodDe(x.lotId); if (!nom[pid]) return; const g = (dans[pid] = dans[pid] || { sans: 0, comptes: [] }); if (drmRegimeK(x.regime)) g.comptes.push(x.bt); else g.sans += x.bt; });
  Object.keys(dans).forEach((pid) => { const g = dans[pid]; const s = saisis(pid);
    if (g.sans - s >= 1) add('expedies', pid, `${fmt(Math.round(g.sans))} bouteilles (équivalent 75 cl) expédiées en cartons pendant la période, ${fmt(s)} saisies dans les sorties.`, { type: 'saisies', cartons: true });
    const plus = s - g.sans; if (plus >= 1 && [sum(g.comptes, (v) => v), ...g.comptes].some((v) => v > 0 && Math.abs(v - plus) < 1)) add('cartonsDouble', pid, `${fmt(Math.round(plus))} bouteilles saisies à la main, autant que des cartons déjà comptés : vérifiez qu’elles ne sont pas comptées deux fois.`, { type: 'saisies' }); });
  const av = {}; T.filter((x) => !x.regime && x.date < per.d1).forEach((x) => { const pid = prodDe(x.lotId); if (!nom[pid]) return; const c = (db.campagnes || []).find((y) => y && x.date >= y.debut && x.date <= y.fin); const an = c && drmSaisieDe(db, `A:${c.id}`, pid) ? `A:${c.id}` : ''; const cle = an || `M:${x.date.slice(0, 7)}`;
    const k = `${pid}@@${cle}`; const g = (av[k] = av[k] || { pid, cle, sans: 0, lien: per.type === 'A' && c ? `A:${c.id}` : `M:${x.date.slice(0, 7)}`, camp: c }); g.sans += x.bt; });
  const P = {}; Object.values(av).forEach((g) => { const s = sum((db.drmSorties || []).filter((x) => { if (!x || x.produitId !== g.pid) return false; if (x.periode === g.cle) return true; const p = g.cle.startsWith('A:') ? drmPeriode(db, x.periode) : null; return p && p.type === 'M' && p.d1 >= g.camp.debut && p.d2 <= g.camp.fin; }), drmSaisieNb); const n = g.sans - s; if (n < 1) return; const p = (P[g.pid] = P[g.pid] || { n: 0, lien: g.lien }); p.n += n; if (g.lien < p.lien) p.lien = g.lien; });
  Object.keys(P).forEach((pid) => add('expediesAvant', pid, `${fmt(Math.round(P[pid].n))} bouteilles (équivalent 75 cl) expédiées en cartons avant le ${fmtDate(per.d1)}, sans régime choisi : elles sont encore comptées en stock.`, { type: 'periode', cle: P[pid].lien }));
  return out;
}

/* ---------- ce que les volumes comptent : mentions de la DRM et des déclarations de stock ---------- */
// flacons sur lattes au volume mis en œuvre, liqueurs non comptées, rouges encore à l'estimation de l'encuvage
function drmMentions(db, date) {
  const R = getR(db, date); const out = []; let v = 0; let c = 0; Object.values(R.tir || {}).forEach((t) => { if (!(num(t.nb) > 0)) return; const F = tirRestants(t); v += drmStockLattesL(R, t); c += F.length && F.every((x) => x.format) ? sum(F, (x) => num(x.nb) * (num((t.formatsL || {})[x.format]) || num((tirageFormat(x.format) || {}).L) || DRM_BOUTEILLE_L)) : num(t.nb) * DRM_BOUTEILLE_L; });
  if (v > 0 && Math.abs(v - c) > 0.5) out.push(`Flacons sur lattes : comptés au volume mis en œuvre au tirage (${fmtL(v)}), pas à la contenance des flacons (${fmtL(c)}).`);
  const Q = Object.values(R.preps || {}).filter((p) => p && liqEstType(p.ptype) && num(p.remaining) > LIQ_RESTE_MIN_L); if (Q.length) out.push(`Liqueurs en stock : ${fmtL(sum(Q, (p) => num(p.remaining)))}, non comptées dans ce document (à vérifier avec votre service des douanes).`);
  const E = vendangesEnCuve(db, R); if (E.length) out.push('Vendange rouge encore en cuve : son volume est estimé d’après les kilos, il sera ramené au volume réel à l’écoulage et au pressurage.');
  return out;
}
