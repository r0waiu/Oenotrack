/* ============ PRODUITS D'HYGIÈNE PAR REVENDICATION : PARTOUT, HORS CHAI SEULEMENT, NON AUTORISÉ (0.157.0-alpha.1)
   Demande de l'exploitation du 21/12/2026 : « des produits d'hygiène interdits en cuverie à cause de la certification Demeter mais tolérés en
   production (hors chai / cuverie) : comment les différencier ? ». Choix validés : statut par revendication, chai = contenants + zones choisies
   du plan de nettoyage, alerte à la saisie et entrée notée non conforme, pastille, produits rangés à part, lignes du plan signalées.
   Données : produitsHygiene[].revendications = autorisé partout (champ d'avant, lu par les versions antérieures), produitsHygiene[].horsChai =
   autorisé hors chai seulement ; une revendication ni dans l'une ni dans l'autre = non autorisée ; les deux vides = non renseigné.
   settings.hygieneChai = { zones, par, le } (absent = zones d'origine) ; hygiene[].revEcarts = écarts notés à l'enregistrement de l'entrée. */
const HYG_REV_STATUTS = [['partout', 'Autorisé partout'], ['horsChai', 'Hors chai seulement'], ['interdit', 'Non autorisé']];
const HYG_CHAI_ZONES_DEFAUT = ['pressoir', 'cuverie', 'tirage', 'degorgement'];
const hygRevChamp = (p, k) => (p && Array.isArray(p[k]) ? p[k].filter((x) => typeof x === 'string' && x) : []);
const hygRevRenseigne = (p) => !!(hygRevChamp(p, 'revendications').length || hygRevChamp(p, 'horsChai').length);
// statut d'un produit pour une revendication : 'partout' | 'horsChai' | 'interdit' ; '' = rien de renseigné pour ce produit
function hygRevStatut(p, q) {
  if (!hygRevRenseigne(p)) return '';
  if (hygRevChamp(p, 'revendications').includes(q)) return 'partout';
  return hygRevChamp(p, 'horsChai').includes(q) ? 'horsChai' : 'interdit';
}
// revendications de l'exploitation (non masquées) et statut du produit pour chacune
const hygQualifsExploitation = (db) => ((db && db.lists && db.lists.qualifs) || []).filter((q) => q && q.id && !q.masque).map((q) => q.id);
function hygRevRestrictions(db, p) {
  if (!hygRevRenseigne(p)) return [];
  return hygQualifsExploitation(db).map((q) => ({ q, statut: hygRevStatut(p, q) })).filter((x) => x.statut !== 'partout');
}
// pastille du produit : « Hors chai seulement (Demeter) », « Non autorisé (BIO) »
function hygRevPastilles(db, p) {
  const R = hygRevRestrictions(db, p); const lib = (q) => (typeof qLabel === 'function' ? qLabel(q) : q);
  return ['horsChai', 'interdit'].map((s) => { const Q = R.filter((x) => x.statut === s).map((x) => x.q); return Q.length ? { statut: s, qualifs: Q, texte: `${s === 'horsChai' ? 'Hors chai seulement' : 'Non autorisé'} (${Q.map(lib).join(', ')})` } : null; }).filter(Boolean);
}
// ---------- le chai : contenants + zones du plan de nettoyage choisies ----------
const hygZonesConnues = (db) => (typeof hygListeItems === 'function' ? hygListeItems(db, 'hygZones').map((z) => z.id) : HYG_ZONES.map((z) => z[0]));
function hygChaiZones(db) {
  const s = db && db.settings && db.settings.hygieneChai;
  return s && Array.isArray(s.zones) ? s.zones.filter((z) => typeof z === 'string' && z) : HYG_CHAI_ZONES_DEFAUT.slice();
}
function hygChaiSet(db, zones, uid, maintenant) {
  if (!Array.isArray(zones)) return fail('Zones du chai : liste attendue.', { champ: 'zones' });
  const K = hygZonesConnues(db); const Z = uniq(zones.filter((z) => typeof z === 'string' && z));
  const inconnue = Z.find((z) => !K.includes(z)); if (inconnue) return fail(`Zone inconnue : « ${inconnue} ».`, { champ: 'zones' });
  if (!db.settings) db.settings = {};
  db.settings.hygieneChai = { zones: Z, par: uid || '', le: maintenant || new Date().toISOString() }; return okr({ zones: Z });
}
// zones des lignes actives du plan de nettoyage qui désignent une cible (index par base)
const HYG_CIBLE_ZONES = new WeakMap();
function hygCibleZones(db, type, id) {
  let I = HYG_CIBLE_ZONES.get(db);
  if (!I || I.plan !== db.planNettoyage) {
    const m = new Map();
    (typeof planNettoyage === 'function' ? planNettoyage(db) : (db.planNettoyage || [])).forEach((e) => {
      if (!e || e.actif === false || !e.zone) return;
      let C = []; try { C = typeof hygCibles === 'function' ? hygCibles(db, e.cible, { tous: true }) : []; } catch (err) { C = []; }
      C.forEach((c) => { const k = `${c.type}:${c.id}`; if (!m.has(k)) m.set(k, new Set()); m.get(k).add(e.zone); });
    });
    I = { plan: db.planNettoyage, m }; HYG_CIBLE_ZONES.set(db, I);
  }
  return [...(I.m.get(`${type}:${id}`) || [])];
}
// une cible est « en chai » : un contenant, toujours ; sinon la ligne du plan suivie ou une ligne qui la désigne est dans une zone du chai
function hygCibleEnChai(db, type, id, planId) {
  if (type === 'contenant') return true; const Z = hygChaiZones(db);
  const e = planId ? (typeof planNettoyage === 'function' ? planNettoyage(db) : (db.planNettoyage || [])).find((x) => x && x.id === planId) : null;
  if (e && Z.includes(e.zone)) return true;
  if (type === 'equipement') { const L = equipZones(db, id); if (L.length) return L.some((z) => Z.includes(z)); } // 0.182.0-alpha.1 : zones saisies sur la fiche du matériel
  return hygCibleZones(db, type, id).some((z) => Z.includes(z));
}
// revendications des vins concernés : le vin du contenant s'il en contient, sinon tous les vins en cave à la date
function hygQualifsCave(R) { return uniq(Object.values((R && R.portions) || {}).filter((x) => x && num(x.vol) > 0.5).map((x) => ((R.lots || {})[x.lotId] || {}).qualif).filter(Boolean)); }
function hygQualifsCible(R, type, id) {
  if (type === 'contenant') { const Q = uniq(Object.values((R && R.portions) || {}).filter((x) => x && x.contenantId === id && num(x.vol) > 0.5).map((x) => ((R.lots || {})[x.lotId] || {}).qualif).filter(Boolean)); if (Q.length) return Q; }
  return hygQualifsCave(R);
}
// écarts d'une entrée (ou du formulaire) : produit employé en chai pour un vin d'une revendication où il est hors chai seulement ou non autorisé
function hygRevEcarts(db, R0, s) {
  if (!s) return [];
  const L = (Array.isArray(s.produits) ? s.produits : []).map((l) => (l && l.produitId ? hygDef(db, l.produitId) : null)).filter((p) => p && hygRevRenseigne(p));
  if (!L.length) return [];
  let R = R0; if (!R && isoOK(s.date)) { try { R = getR(db, s.date); } catch (e) { R = null; } } if (!R) return [];
  const out = [];
  hygCiblesDe(s).forEach((c) => {
    if (!hygCibleEnChai(db, c.type, c.id, s.planId)) return; const Q = hygQualifsCible(R, c.type, c.id); if (!Q.length) return;
    uniq(L.map((p) => p.id)).forEach((pid) => { const p = hygDef(db, pid); const non = Q.map((q) => ({ q, statut: hygRevStatut(p, q) })).filter((x) => x.statut === 'horsChai' || x.statut === 'interdit'); if (non.length) out.push({ type: c.type, id: c.id, produitId: pid, qualifs: non }); });
  });
  return out;
}
// texte d'un écart (alerte de la saisie, journal, audit)
function hygRevEcartTexte(db, e) {
  const p = hygDef(db, e.produitId); const nom = (p && (typeof hygNomAffiche === 'function' ? hygNomAffiche(p) : p.nom)) || e.produitId; const lib = (q) => (typeof qLabel === 'function' ? qLabel(q) : q);
  const cible = e.type === 'contenant' ? (typeof contName === 'function' ? contName(db, e.id) : e.id) : e.type === 'equipement' ? ((((db.lists || {}).equipements || []).find((x) => x.id === e.id) || {}).label || e.id) : (((typeof locauxDe === 'function' ? locauxDe(db) : ((db.lists || {}).locaux || [])).find((x) => x.id === e.id) || {}).label || e.id);
  const hc = e.qualifs.filter((x) => x.statut === 'horsChai').map((x) => lib(x.q)); const ni = e.qualifs.filter((x) => x.statut === 'interdit').map((x) => lib(x.q));
  return [hc.length ? `${nom} : hors chai seulement en ${hc.join(', ')}, employé en chai (${cible})` : '', ni.length ? `${nom} : non autorisé en ${ni.join(', ')} (${cible})` : ''].filter(Boolean).join(' ; ');
}
// entrées du journal non conformes à une revendication (notées à l'enregistrement), sur une période
function hygRevNonConformes(db, du, au) { return (db.hygiene || []).filter((h) => h && Array.isArray(h.revEcarts) && h.revEcarts.length && (!du || h.date >= du) && (!au || h.date <= au)); }
// lignes du plan de nettoyage en chai qui emploient un produit hors chai seulement ou non autorisé pour une revendication de l'exploitation
function hygPlanRevAlertes(db, e) {
  if (!e || !hygChaiZones(db).includes(e.zone)) return [];
  const P = typeof hygLigneProduits === 'function' ? hygLigneProduits(e) : (e.produits || []);
  const ids = uniq(P.flatMap((x) => [x && x.produitId, ...((x && Array.isArray(x.choix)) ? x.choix : [])]).filter(Boolean));
  return ids.map((pid) => { const p = hygDef(db, pid); if (!p) return null; const R = hygRevRestrictions(db, p); return R.length ? { produitId: pid, qualifs: R } : null; }).filter(Boolean);
}
function hygPlanRevTexte(db, a) {
  const p = hygDef(db, a.produitId); const nom = (p && (typeof hygNomAffiche === 'function' ? hygNomAffiche(p) : p.nom)) || a.produitId; const lib = (q) => (typeof qLabel === 'function' ? qLabel(q) : q);
  const hc = a.qualifs.filter((x) => x.statut === 'horsChai').map((x) => lib(x.q)); const ni = a.qualifs.filter((x) => x.statut === 'interdit').map((x) => lib(x.q));
  return `${nom} : ${[hc.length ? `hors chai seulement en ${hc.join(', ')}` : '', ni.length ? `non autorisé en ${ni.join(', ')}` : ''].filter(Boolean).join(', ')} — ligne du chai`;
}
// produits proposés pour une saisie : ceux interdits pour les cibles choisies (en chai) rangés à part
function hygProduitsInterditsIci(db, R, s) {
  const out = {}; if (!s) return out;
  hygCiblesDe(s).forEach((c) => {
    if (!hygCibleEnChai(db, c.type, c.id, s.planId)) return; const Q = R ? hygQualifsCible(R, c.type, c.id) : []; if (!Q.length) return;
    hygListe(db).forEach((p) => { if (!hygRevRenseigne(p)) return; const non = Q.filter((q) => hygRevStatut(p, q) !== 'partout'); if (non.length) out[p.id] = uniq([...(out[p.id] || []), ...non]); });
  });
  return out;
}
