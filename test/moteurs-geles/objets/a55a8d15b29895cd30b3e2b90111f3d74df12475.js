/* ============ CERTIFICAT BIO DES INTRANTS D'UNE LIQUEUR OU D'UN LEVAIN (0.174.0-alpha.1) ============
   L'alerte de 0.147 (saisie) et de 0.148 (conformité) ne regardait que les intrants ajoutés directement dans un lot bio. Le sucre d'une
   liqueur, les levures d'un levain, le sulfite d'une liqueur d'expédition arrivent dans le vin par la préparation : ils comptent aussi.
   - une préparation est « bio » par sa revendication, ou par celle du vin qui y entre : à sa saisie, ses intrants sont contrôlés ;
   - versée dans un lot bio, ses intrants (et ceux de la liqueur qui a nourri le levain) sont contrôlés au jour où ils ont été ajoutés ;
   - toujours une alerte, jamais un refus ; rien de nouveau dans la base (tout vient du rejeu : R.apps, R.prepUse). */
const BIO_PREP_INDEX = new WeakMap();
// index d'un état rejoué : intrants de chaque préparation, préparations versées dans une préparation (liqueur dans un levain)
function bioPrepIndex(db, R) {
  const c = BIO_PREP_INDEX.get(R); if (c && c.db === db && c.n === (R.apps || []).length) return c;
  const apps = {}; const dans = {};
  (R.apps || []).forEach((a) => { if (a && a.kind === 'prep' && a.prepId && a.produitId) (apps[a.prepId] = apps[a.prepId] || []).push(a); });
  (db.ops || []).forEach((o) => { if (!o || !['preparation', 'alimentation'].includes(o.type) || !o.prepId || !Array.isArray(o.prepUses) || (R.upTo && o.date > R.upTo)) return;
    o.prepUses.forEach((u) => { if (u && u.prepId && u.prepId !== o.prepId && num(u.volL) > 0) (dans[o.prepId] = dans[o.prepId] || []).push({ prepId: u.prepId, date: o.date || '' }); }); });
  const x = { db, n: (R.apps || []).length, apps, dans }; BIO_PREP_INDEX.set(R, x); return x;
}
// intrants d'une préparation jusqu'à une date, ceux des préparations qu'elle a reçues compris → [{ a (ligne rejouée), prepId (préparation où l'intrant a été ajouté) }]
function bioPrepIntrants(db, R, prepId, date, vus) {
  const I = bioPrepIndex(db, R); const V = vus || new Set(); if (!prepId || V.has(prepId)) return []; V.add(prepId); const D = date || '9999-12-31';
  return [...(I.apps[prepId] || []).filter((a) => String(a.date || '') <= D).map((a) => ({ a, prepId })),
    ...(I.dans[prepId] || []).filter((u) => u.date <= D).flatMap((u) => bioPrepIntrants(db, R, u.prepId, u.date, V))];
}
const bioQualifId = (db, id) => { const q = typeof qualifList === 'function' && id ? qualifList(db).find((x) => x && x.id === id) : null; return !!q && qualifEstBio(q); };
const bioArrivageFournisseur = (db, id) => { const a = id ? (db.arrivages || []).find((x) => x && x.id === id) : null; return (a && a.fournisseurId) || ''; };
// ce que vise une saisie : lots bio (vin pris, vin traité, vin mis dans la préparation) et préparation bio elle-même
function bioCiblesSaisie(db, Rd, f) {
  const P = (Rd && Rd.portions) || {}; const ids = [...opLotsVises(Rd, f), f && f.sourceLotId, f && f.sourcePortionId && P[f.sourcePortionId] ? P[f.sourcePortionId].lotId : ''].filter(Boolean);
  const lots = uniq(ids).map((id) => ((Rd && Rd.lots) || {})[id] || (db.lots || []).find((l) => l && l.id === id)).filter((l) => l && bioQualifId(db, l.qualif)).map((l) => l.code || '');
  const p = f && f.prepId ? ((Rd && Rd.preps) || {})[f.prepId] : null; // étape d'un levain ou d'un pied de cuve
  const prep = p ? (bioQualifId(db, p.qualif) ? p.code || '' : '') : f && f.ptype && bioQualifId(db, f.qualifId) ? String(f.code || '').trim() || '—' : '';
  return { lots, prep, bio: !!(lots.length || prep) };
}
// alertes d'une saisie → { cibles, alertes: [{ produitId, fournisseurId, msg, prepId?, prep? (code), date? }] } ; intrants d'une préparation versée : seulement
// quand au moins un document d'un fournisseur d'intrants est enregistré (sinon chaque tirage serait en alerte), comme la conformité
function bioAlertesSaisie(db, Rd, f, date) {
  const cibles = bioCiblesSaisie(db, Rd, f); if (!cibles.bio) return { cibles, alertes: [] };
  const out = []; const vus = new Set();
  const voir = (pid, fid, d, x) => { const cle = `${pid}|${fid}|${x.prepId || ''}`; if (!pid || vus.has(cle)) return; const e = fdBioEtat(db, pid, d, fid); if (!e || e.ok) return; vus.add(cle); out.push({ produitId: pid, fournisseurId: e.fournisseur.id, msg: e.msg, ...x }); };
  const fo = f && f.fonte && typeof f.fonte === 'object' ? f.fonte : null; // sucre choisi dans la recette : devient une ligne à l'enregistrement
  [...((f && f.lignes) || []), ...(fo && fo.sucreProduitId ? [{ produitId: fo.sucreProduitId, arrivageId: fo.sucreArrivageId }] : [])].forEach((g) => { if (g && g.produitId) voir(g.produitId, bioArrivageFournisseur(db, g.arrivageId), date, {}); });
  if (fdDocs(db, 'intrants').length) ((f && f.prepUses) || []).forEach((u) => { if (!u || !u.prepId) return;
    bioPrepIntrants(db, Rd, u.prepId, date).forEach(({ a, prepId }) => { const p = (Rd.preps || {})[prepId] || {}; voir(a.produitId, bioArrivageFournisseur(db, a.arrivageId), a.date, { prepId, prep: p.code || '', date: a.date }); }); });
  return { cibles, alertes: out };
}
// 0.178.0-alpha.1 — saisie sur plusieurs contenants : chaque contenant est jugé avec son vin, ses intrants et sa date
// L = [{ f, Rd, date, titre }] → [{ alerte (sans titre), titres: [contenants concernés], lots, prep }] ; une même alerte n'est dite qu'une fois
function bioAlertesMulti(db, L) {
  const M = new Map();
  (L || []).forEach((x) => { const a = bioAlertesSaisie(db, x.Rd, x.f, x.date); a.alertes.forEach((y) => { const k = `${y.produitId}|${y.fournisseurId}|${y.prepId || ''}|${y.msg}`; if (!M.has(k)) M.set(k, { ...y, titres: [], lots: [], preps: [] }); const z = M.get(k); if (x.titre && !z.titres.includes(x.titre)) z.titres.push(x.titre); a.cibles.lots.forEach((c) => { if (!z.lots.includes(c)) z.lots.push(c); }); if (a.cibles.prep && !z.preps.includes(a.cibles.prep)) z.preps.push(a.cibles.prep); }); });
  return [...M.values()];
}
// lignes d'intrants arrivées dans un lot (ou un lot fini) par une préparation versée → [{ a, prepId }]
// liqueur d'expédition : portée par le lot de tirage (registre de conformité) ; un lot fini ne compte que celle de son dégorgement
function bioLotPreparations(db, R, lotId, ids) {
  const fini = (db.lotsFinis || []).find((x) => x && x.id === lotId); const opsF = fini ? new Set([fini.opId, ...(db.ops || []).filter((o) => o && o.versFiniId === lotId).map((o) => o.id)]) : null;
  const degs = fini ? new Set((db.ops || []).filter((o) => o && o.type === 'degorgement').map((o) => o.id)) : null; const vus = new Set(); const out = [];
  (R.prepUse || []).forEach((u) => { if (!u || !u.prepId || !u.lotId || !ids.has(u.lotId) || (degs && degs.has(u.opId) && !opsF.has(u.opId))) return;
    bioPrepIntrants(db, R, u.prepId, u.date).forEach((x) => { if (vus.has(x.a)) return; vus.add(x.a); out.push(x); }); });
  return out;
}
// codes des préparations d'une alerte de conformité, pour son texte
const bioPrepTexte = (a) => (a && Array.isArray(a.preps) && a.preps.length ? ` (préparation ${a.preps.join(', ')})` : '');
