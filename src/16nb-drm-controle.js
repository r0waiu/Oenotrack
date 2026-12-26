/* Œnotrack 0.186.0-alpha.1 — contrôle de la DRM avant envoi : points à vérifier en plus de drmControles (16n), jamais bloquants, chacun
   avec le chemin vers la saisie à revoir. Rien dans la base.
     drmControlePlus(db, calc) → [{ k, niveau: 'alerte', msg, nom?, texte?, lien? }] ; k = precedente | manquante | modifiees | negatifDebut |
       sansDestinataire | nonClassees | titres | lots | expedies | avantRien ;
       lien = { type: 'periode', cle } | { type: 'reglages' } | { type: 'saisies' } | { type: 'ops', ids } ;
     drmMoisManquants(db, per) → { manquants [clés], derniere (déclaration déposée la plus récente avant la période) }.
   nom (libellé d'un produit, codes de lots) est une donnée jamais traduite ; texte est la suite de la phrase. */
const DRM_MANQUANTS_MAX = 12; const DRM_OPS_LIEN_MAX = 8;
const drmMoisPrec = (ym) => { const [y, m] = String(ym).split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; };
// mois qui précèdent la période sans DRM déposée, depuis la dernière DRM déposée (au plus un an)
function drmMoisManquants(db, per) {
  const out = { manquants: [], derniere: null }; if (!per) return out;
  const D = (db.drmDeclarations || []).filter(Boolean).map((d) => ({ d, p: drmPeriode(db, d.periode) })).filter((x) => x.p && x.p.type === per.type && x.p.d2 < per.d1).sort((a, b) => (a.p.d2 < b.p.d2 ? 1 : -1));
  out.derniere = D.length ? D[0].d : null; if (!D.length || per.type !== 'M') return out;
  let ym = drmMoisPrec(per.ym); for (let i = 0; i < DRM_MANQUANTS_MAX && ym > D[0].p.ym; i += 1) { out.manquants.unshift(`M:${ym}`); ym = drmMoisPrec(ym); }
  return out;
}
const drmMoisTexte = (cle) => { const m = String(cle || '').slice(2); return /^\d{4}-\d{2}$/.test(m) ? `${m.slice(5)}/${m.slice(0, 4)}` : m; };
const drmOpDatee = (o) => [o.modifieLe, o.saisiLe].map((x) => String(x || '')).filter(Boolean).sort().pop() || '';
// sortie de cave rangée faute de mieux en sorties définitives : opération créée par l'exploitation (sous-type inconnu de la DRM)
const DRM_SORTIES_CONNUES = ['', 'sortie', 'distillerie', 'echantillon', 'perte'];
const drmSortieInconnue = (op) => { const st = op.sousType || ''; return !DRM_SORTIES_CONNUES.includes(st) && !OPS_113_DRM[st] && !/perte|destruction|casse/.test(norm(op.motif || '')); };
function drmControlePlus(db, calc) {
  const out = []; if (!calc || !calc.periode) return out; const per = calc.periode; const add = (k, msg, x) => out.push({ k, niveau: 'alerte', msg, ...(x || {}) });
  const ops = (db.ops || []).filter((o) => o && isoOK(o.date)); const ids = (L) => ({ type: 'ops', ids: L.map((o) => o.id).slice(0, DRM_OPS_LIEN_MAX) });
  // période précédente et mois manquants
  const M = drmMoisManquants(db, per);
  if (M.manquants.length) M.manquants.forEach((c) => add('manquante', `La DRM de ${drmMoisTexte(c)} n’est pas marquée déposée.`, { lien: { type: 'periode', cle: c } }));
  else if (!M.derniere && ops.some((o) => o.date < per.d1) && !(calc.declaration)) add('avantRien', per.type === 'M' ? 'Aucune DRM antérieure n’est marquée déposée : comparez les stocks de début avec le stock de fin de votre dernière DRM dans CIEL.' : 'Aucune DRA antérieure n’est marquée déposée : comparez les stocks de début avec le stock de fin de votre dernière déclaration dans CIEL.');
  // opérations antérieures changées depuis le dépôt de la période précédente (cause d'un écart de continuité)
  const prev = calc.precedente; const finPrev = addDays(per.d1, -1);
  if (prev && calc.lignes.some((x) => Math.abs(x.continuite || 0) > 0.01)) {
    const L = ops.filter((o) => o.date <= finPrev && drmOpDatee(o).slice(0, 10) >= String(prev.deposeeLe || '9')).sort((a, b) => (drmOpDatee(a) < drmOpDatee(b) ? 1 : -1));
    if (L.length) add('modifiees', `${L.length} opération(s) datée(s) d’avant le ${fmtDate(per.d1)} ont été saisies ou modifiées depuis le dépôt de la DRM précédente.`, { lien: ids(L) });
  }
  calc.lignes.filter((x) => x.produit && x.s0 < -0.005).forEach((x) => { const texte = `stock de début négatif (${fmtL(x.s0)}) : revoyez les périodes précédentes.`; add('negatifDebut', `${x.produit.libelle} : ${texte}`, { nom: x.produit.libelle, texte, ...(prev ? { lien: { type: 'periode', cle: prev.periode } } : {}) }); });
  // sorties de cave de la période rangées sans certitude
  const S = ops.filter((o) => o.type === 'sortie' && o.date >= per.d1 && o.date <= per.d2);
  const inc = S.filter(drmSortieInconnue); if (inc.length) add('nonClassees', `${inc.length} sortie(s) de cave d’une opération de votre catalogue, comptée(s) en sorties définitives : ${fmtL(sum(inc, (o) => num(o.volL)))}. Vérifiez leur rubrique.`, { lien: ids(inc) });
  const sd = S.filter((o) => !inc.includes(o) && ['', 'sortie', 'distillerie'].includes(o.sousType || '') && !String(o.destinataire || '').trim() && !String(o.ref || '').trim() && !/perte|destruction|casse/.test(norm(o.motif || '')));
  if (sd.length) add('sansDestinataire', `${sd.length} sortie(s) de cave sans destinataire ni n° de document, comptée(s) en sorties définitives : ${fmtL(sum(sd, (o) => num(o.volL)))}.`, { lien: ids(sd) });
  // 0.203.0-alpha.1 (audit L5-08) : titres de mouvement déposés dont la saisie a changé ensuite
  if (typeof tmTitresEnEcart === 'function') tmTitresEnEcart(db, per.d1, per.d2).forEach((x) => { const nom = [(tmType(tmTypeDe(x.t)) || {}).label, x.t.numero].filter(Boolean).join(' '); const L = ops.filter((o) => x.ecarts.some((e) => e.id === o.id)); add('titres', `${nom} : ${x.ecarts[0].msg}`, { nom, texte: x.ecarts[0].msg, ...(L.length ? { lien: ids(L) } : {}) }); });
  // lots en stock sans produit
  if (calc.nonRattache > 0.005) {
    const P = drmProduitsDe(db); const R = getR(db, per.d2); const cache = {}; const V = {}; Object.values(R.portions || {}).forEach((p) => { if (p.vol > 0.5) V[p.lotId] = 1; }); Object.values(R.tir || {}).forEach((t) => { if (t.nb > 0) V[t.lotId] = 1; });
    const codes = Object.keys(V).filter((id) => !drmProduitDuLot(db, P, [R], id, cache)).map((id) => ((R.lots || {})[id] || {}).code || id).sort(frCompareNum);
    if (codes.length) { const nom = codes.slice(0, 12).join(', ') + (codes.length > 12 ? '…' : ''); const texte = `${codes.length} lot(s) en stock sans produit de la DRM : rattachez-les dans les réglages.`; add('lots', `${nom} : ${texte}`, { nom, texte, lien: { type: 'reglages' } }); }
  }
  // flacons expédiés en cartons pendant la période et sorties saisies ici
  const E = drmExpedies(db, per); const saisis = (pid) => { const s = drmSaisieDe(db, per.key, pid) || {}; return num(s.ventesFrance) + num(s.definitives) + num(s.degustation) + num(s.autres) + num(s.ventesFranceAnt); };
  calc.lignes.filter((x) => x.produit && E[x.produitId] > 0).forEach((x) => { const e = Math.round(E[x.produitId] / DRM_BOUTEILLE_L); const s = saisis(x.produitId); if (e - s < 1) return; const texte = `${fmt(e)} bouteilles (équivalent 75 cl) expédiées en cartons pendant la période, ${fmt(s)} saisies dans les sorties.`; add('expedies', `${x.produit.libelle} : ${texte}`, { nom: x.produit.libelle, texte, lien: { type: 'saisies' } }); });
  return out;
}
// litres de flacons expédiés (mises en carton) pendant la période, par produit de la DRM
function drmExpedies(db, per) {
  const out = {}; if (typeof habExpeditions !== 'function') return out; const P = drmProduitsDe(db); const R = getR(db, per.d2); const cache = {};
  (db.habillages || []).forEach((h) => { if (!h || h.type !== 'carton') return; const f = habillageFini(db, h); if (!f || !f.sourceLotId) return; const cL = num(f.volBouteilleL) || DRM_BOUTEILLE_L;
    habExpeditions(h).forEach((e) => { const j = e.date || h.date || ''; if (!(j >= per.d1 && j <= per.d2) || !(num(e.nb) > 0)) return; const pid = drmProduitDuLot(db, P, [R], f.sourceLotId, cache); out[pid] = (out[pid] || 0) + num(e.nb) * cL; }); });
  return out;
}
