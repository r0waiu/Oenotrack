/* ============ CERTIFICATS DES VENDEURS DE RAISINS, DE MOÛTS ET DE VINS (0.199.0-alpha.1) ============
   Les documents datés des fournisseurs (16jw : types, validité, « à renouveler », archives, fichier joint) servent aussi aux partenaires :
   db.fournisseursDocs[].domaine = 'partenaires', fournisseurId = identifiant du partenaire (db.apporteurs). Pas de produits couverts.
   Alerte, jamais un refus : raisin, moût ou vin reçu sous une revendication bio sans certificat bio valable ce jour-là, à la saisie, dans la
   conformité du lot (écartable avec un motif) et dans le bilan par revendication. Dans la conformité et le bilan : seulement quand au moins
   un document de partenaire est enregistré (sinon chaque lot bio d'une base d'avant serait en alerte). Votre propre récolte : rien. */
const FD_PARTENAIRES = ['partenaires', 'Partenaires (raisins, moûts et vins)', 'apporteurs', '', 'pressoir'];
const vbQualifBio = (db, qid) => { const q = qid ? qualifList(db).find((x) => x && x.id === qid) : null; return !!(q && qualifEstBio(q)); };
const VB_NATURES = { raisins: 'raisins', mouts: 'moûts', vins: 'vins' };
// certificat bio d'un partenaire à une date : null quand rien n'est à demander (sans partenaire ou l'exploitation elle-même)
function vendeurBioEtat(db, pid, date) {
  const p = pid ? (db.apporteurs || []).find((x) => x && x.id === pid) : null; if (!p || drEstPropre(db, pid)) return null; const t = date || todayISO();
  const B = fdDocs(db, 'partenaires', pid).filter((x) => fdTypeCertificatBio(x.type)); const bon = B.find((x) => fdValideLe(x, t)); if (bon) return { ok: true, partenaire: p, doc: bon };
  const vieux = B.filter((x) => isoOK(x.fin) && x.fin < t).sort((a, b) => b.fin.localeCompare(a.fin))[0] || null;
  return { ok: false, partenaire: p, doc: vieux, msg: vieux ? `Certificat bio de « ${p.nom} » expiré le ${fmtDate(vieux.fin)} : demandez le certificat en cours.` : `Aucun certificat bio en cours de validité pour « ${p.nom} » : rangez-le sur la fiche du partenaire.` };
}
// réception en cours de saisie : [{ pid, qualifId }] → alertes, une par partenaire
function vendeurBioAlertes(db, L, date) {
  const vus = new Set(); return (L || []).filter((x) => x && x.pid && vbQualifBio(db, x.qualifId)).filter((x) => (vus.has(x.pid) ? false : vus.add(x.pid))).map((x) => vendeurBioEtat(db, x.pid, date)).filter((e) => e && !e.ok);
}
// réceptions bio enregistrées : pesées (non refusées), moûts reçus, vins achetés ; lotIds = lots où elles sont entrées
function vendeurBioReceptions(db) {
  const out = []; const lots = {};
  (db.ops || []).forEach((o) => { if (o && o.type === 'pressurage') (o.charges || []).forEach((c) => { if (c && c.apportId) (lots[c.apportId] = lots[c.apportId] || []).push(o.parentLotId, ...(o.fractions || []).map((f) => f && f.lotId)); }); });
  (db.ops || []).forEach((o) => {
    if (!o || !isoOK(o.date)) return; const add = (nature, pid, qualifId, L, x) => { if (pid && vbQualifBio(db, qualifId)) out.push({ opId: o.id, date: o.date, nature, pid, qualifId, lotIds: uniq(L.filter(Boolean)), ...(x || {}) }); };
    if (o.type === 'apport' && !peseeRefusee(o)) add('raisins', o.apporteurId, o.qualifId, lots[o.id] || []);
    if (o.type === 'reprise' && o.apporteurId && !estRemise(o) && !(o.lie && o.lie.pour) && !['retour', 'depart'].includes(receptionOrigineDe(o))) add('vins', o.apporteurId, (o.lotSpec || {}).qualifId || (lotById(db, o.lotId) || {}).qualif, [o.lotId]);
    if (o.type === 'entree_mout') (o.entrees || []).forEach((e) => { const C = (e.dests || []).map((x) => x && x.contenantId); const L = (o.lots || []).filter((l) => l && C.includes(l.contenantId)).map((l) => l.lotId); ligneApporteurs(e, o).forEach((a) => add('mouts', a.id, e.qualifId, L)); });
  });
  return out;
}
// une ligne par partenaire sans certificat valable le jour d'une réception (la plus récente fait foi pour le texte)
function vbManques(db, L) {
  const m = {}; L.forEach((r) => { const e = vendeurBioEtat(db, r.pid, r.date); if (!e || e.ok) return; const x = (m[r.pid] = m[r.pid] || { type: 'vendeurBio', apporteurId: r.pid, partenaire: e.partenaire.nom, valeur: 0, natures: [], date: '', ops: [] });
    if (x.ops.includes(r.opId)) return; x.ops.push(r.opId); x.valeur += 1; if (!x.natures.includes(r.nature)) x.natures.push(r.nature); if (r.date >= x.date) { x.date = r.date; x.fin = e.doc ? e.doc.fin : ''; x.msg = e.msg; } });
  return Object.values(m).sort((a, b) => a.partenaire.localeCompare(b.partenaire, 'fr'));
}
const vbSuivi = (db) => fdDocs(db, 'partenaires').length > 0;
// conformité d'un lot bio : ses réceptions et celles de ses lots d'origine
function confVendeursBio(db, R, lotId) {
  if (!vbSuivi(db)) return []; const fini = (db.lotsFinis || []).find((x) => x && x.id === lotId); const l = (R.lots || {})[lotId] || fini; if (!l || !vbQualifBio(db, l.qualif)) return [];
  const src = fini ? fini.sourceLotId : lotId; const ids = new Set([src, ...ancestors(db, src)]); return vbManques(db, vendeurBioReceptions(db).filter((r) => r.lotIds.some((x) => ids.has(x))));
}
const vbTexte = (a) => (a.fin ? `Certificat bio de « ${a.partenaire} » expiré le ${fmtDate(a.fin)}, réception du ${fmtDate(a.date)}` : `Aucun certificat bio valable pour « ${a.partenaire} » à la réception du ${fmtDate(a.date)}`);
// bilan par revendication : vendeurs de la campagne sans certificat valable ; écartés gardés dans conformiteEcarts (lotId = « bilan:<campagne>:<revendication> »)
const vbBilanId = (cid, qid) => `bilan:${cid}:${qid}`;
function vbBilan(db, c, qid) {
  if (!c || !vbSuivi(db) || !vbQualifBio(db, qid)) return []; const L = vbManques(db, vendeurBioReceptions(db).filter((r) => r.qualifId === qid && r.date >= c.debut && r.date <= c.fin));
  L.forEach((a) => { const e = confEcartee(db, vbBilanId(c.id, qid), a); if (e) a.ecarte = e; }); return L;
}
// une alerte écartée du bilan est relue ici (conformiteEcarter et la liste des alertes écartées)
function vbBilanAlertes(db, lotId) { const m = /^bilan:([^:]+):(.+)$/.exec(String(lotId || '')); if (!m) return null; const c = (db.campagnes || []).find((x) => x && x.id === m[1]); return c ? { titre: `Bilan ${c.nom} · ${qLabel(m[2])}`, alertes: vbBilan(db, c, m[2]) } : { titre: 'Bilan', alertes: [] }; }
