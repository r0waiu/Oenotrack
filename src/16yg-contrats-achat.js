/* Œnotrack 0.135.0-alpha.1 — contrats d'achat (raisins, moûts, vins en vrac) et cave coopérative.
   Choix de l'exploitation (18/12/2026) : engagement suivi « en poids et en volume » (kg pour les raisins, hL pour les moûts et les vins ;
   une surface ou un pourcentage est noté, le reçu affiché sans comparaison) ; « prix et échéances de paiement » ; écran « Pressoir et fiche
   du partenaire » ; coopérative : « fiche associé, relevé d'apports, document récapitulatif de l'engagement ».
   - option désactivée par défaut : settings.contratsAchat = { actif, cooperative, tolerance (% par défaut), retrait, prix, par, le } ;
   - contrats : db.contratsAchat (étude des partenaires, C § 4.1) ; un contrat a une campagne de début et de fin (année des vendanges),
     un objet (produit, unité, quantité par campagne, appellations, cépages, crus, parcelles, couleur, revendication), des avenants datés
     (quantité d'une campagne), un prix (fixe, indexé, plancher : texte libre en plus) et des échéances de paiement par campagne ;
   - reçu : pesées (raisins, kg), entrées de moûts (moûts, hL, au prorata des partenaires d'un compartiment), réceptions de vin d'achat
     (vins, hL), rattachées d'elles-mêmes au contrat du même partenaire qui correspond (le plus précis d'abord) — rien n'est écrit dans
     les opérations ; une livraison d'un partenaire sous contrat qui ne correspond à aucun de ses contrats est signalée « hors contrat » ;
   - coopérative : fiche associé (apporteurs[].associe : n° d'inscription, adhésion, parts sociales, engagement, retrait), fichier des
     associés, relevé d'apports par adhérent et par campagne, document récapitulatif de l'engagement (code rural L521-3 h, R522-2) ;
   - document de suivi : ne remplace ni l'enregistrement des contrats par l'interprofession ni les déclarations. */

const CA_TYPES = [
  { id: 'pluriannuel', label: 'Contrat pluriannuel' }, { id: 'ponctuel', label: 'Contrat ponctuel (une campagne)' },
  { id: 'cadre', label: 'Contrat-cadre (prix plancher)' }, { id: 'application', label: 'Contrat d’application d’un contrat-cadre' },
  { id: 'engagement', label: 'Engagement préalable (raisins en dépôt)' }];
const CA_STATUTS = [
  { id: 'proposition', label: 'Proposition', tone: 'info' }, { id: 'signe', label: 'Signé', tone: 'ok' },
  { id: 'enregistre', label: 'Enregistré par l’interprofession', tone: 'ok' }, { id: 'non_conforme', label: 'Non conforme (à régulariser)', tone: 'warn' },
  { id: 'resilie', label: 'Résilié', tone: 'bad' }, { id: 'termine', label: 'Terminé', tone: '' }];
const CA_PRODUITS = [{ id: 'raisins', label: 'Raisins' }, { id: 'mouts', label: 'Moûts' }, { id: 'vins', label: 'Vins en vrac' }];
const CA_UNITES = [{ id: 'kg', label: 'kg' }, { id: 'hL', label: 'hL' }, { id: 'ha', label: 'ha (surface)' }, { id: 'pct', label: '% de la production' }];
const CA_UNITES_PRODUIT = { raisins: ['kg', 'ha', 'pct'], mouts: ['hL', 'ha', 'pct'], vins: ['hL', 'pct'] };
const CA_PRIX_MODES = [{ id: '', label: 'Non précisé' }, { id: 'fixe', label: 'Prix fixe' }, { id: 'indexe', label: 'Prix indexé (formule)' }, { id: 'plancher', label: 'Prix plancher' }];
const CA_PAIEMENTS = [{ id: 'champagne4', label: 'Quatre échéances (5 décembre, 5 mars, 5 juin, 5 septembre)' }, { id: 'acompte15', label: 'Acompte de 15 % sous 10 jours, solde à 60 jours' }, { id: 'libre', label: 'Échéances libres' }];
const CA_ENGAGEMENTS = [{ id: 'total', label: 'Apport total de la récolte' }, { id: 'partiel', label: 'Apport partiel' }];
const CA_TOLERANCE_DEFAUT = 10;
const CA_MAX = 2000;
const CA_AVENANTS_MAX = 60;
const CA_ECHEANCES_MAX = 24;
const CA_ANNEE_MIN = 1990;
const CA_ANNEE_MAX = 2100;
const CA_MENTION = 'Document de suivi : ne remplace ni l’enregistrement des contrats par l’interprofession ni les déclarations de récolte et de production.';
const caDef = (L, id) => L.find((x) => x.id === id) || null;
const caLabel = (L, id) => (caDef(L, id) || { label: id || '' }).label;
const caRond = (v) => Math.round(num(v) * 100) / 100;
const caTexte = (v, n) => String(v == null ? '' : v).trim().slice(0, n || 200);
const caListe = (v, max) => uniq((Array.isArray(v) ? v : []).map((x) => String(x || '').trim()).filter(Boolean)).slice(0, max || 60);
// campagne d'une date : du 1er août au 31 juillet, nommée par l'année des vendanges
const caCampagneDe = (date) => { if (!isoOK(date)) return 0; const y = num(date.slice(0, 4)); return num(date.slice(5, 7)) >= 8 ? y : y - 1; };
const caCampagneTexte = (a) => (a ? `vendanges ${a}` : '');

/* ---------- option ---------- */
function caReglage(db) {
  const s = (db && db.settings && db.settings.contratsAchat) || {};
  const tol = hasNum(s.tolerance) && num(s.tolerance) >= 0 && num(s.tolerance) <= 100 ? num(s.tolerance) : CA_TOLERANCE_DEFAUT;
  return { actif: s.actif === true, cooperative: s.cooperative === true, tolerance: tol, retrait: caTexte(s.retrait, 1200), prix: caTexte(s.prix, 1200), par: s.par || '', le: s.le || '' };
}
const caActif = (db) => caReglage(db).actif;
const caCoopActif = (db) => { const r = caReglage(db); return r.actif && r.cooperative; };
function caReglageSet(db, patch, uid, maintenant) {
  const p = patch && typeof patch === 'object' ? patch : {}; const av = (db.settings && db.settings.contratsAchat) || {};
  const x = { ...av };
  if (p.actif !== undefined) x.actif = !!p.actif;
  if (p.cooperative !== undefined) x.cooperative = !!p.cooperative;
  if (p.tolerance !== undefined) { const t = String(p.tolerance == null ? '' : p.tolerance).trim(); if (t === '') delete x.tolerance; else { if (!hasNum(t) || num(t) < 0 || num(t) > 100) return fail('Tolérance : entre 0 et 100 %.', { champ: 'tolerance' }); x.tolerance = num(t); } }
  if (p.retrait !== undefined) x.retrait = caTexte(p.retrait, 1200);
  if (p.prix !== undefined) x.prix = caTexte(p.prix, 1200);
  db.settings = db.settings || {}; db.settings.contratsAchat = { ...x, par: uid || '', le: maintenant || new Date().toISOString() };
  return okr({ reglage: caReglage(db) });
}

/* ---------- contrats ---------- */
const caContrats = (db) => ((db && db.contratsAchat) || []).filter((c) => c && c.id);
const caContratDe = (db, id) => caContrats(db).find((c) => c.id === id) || null;
const caContratsDe = (db, pid) => caContrats(db).filter((c) => c.partenaireId === pid);
function caAnnee(v, champ, nom) {
  const t = String(v == null ? '' : v).trim(); if (t === '') return { v: null };
  if (!/^\d{4}$/.test(t) || num(t) < CA_ANNEE_MIN || num(t) > CA_ANNEE_MAX) return { msg: `${nom} : année des vendanges (par exemple 2026).`, champ };
  return { v: num(t) };
}
function caNombre(v, champ, nom, max) {
  const t = String(v == null ? '' : v).trim(); if (t === '') return { v: null };
  if (!hasNum(t) || num(t) < 0) return { msg: `${nom} : nombre positif attendu.`, champ };
  if (max != null && num(t) > max) return { msg: `${nom} : ${max} au plus.`, champ };
  return { v: num(t) };
}
function caDate(v, champ, nom) { const t = String(v == null ? '' : v).trim(); if (t === '') return { v: '' }; if (!isoValide(t)) return { msg: `${nom} : date invalide.`, champ }; return { v: t }; }
// objet du contrat : refus { msg, champ } ou { objet }
function caObjetNorm(db, o0) {
  const o = o0 && typeof o0 === 'object' ? o0 : {};
  const produit = CA_PRODUITS.some((x) => x.id === o.produit) ? o.produit : '';
  if (!produit) return { msg: 'Choisissez le produit acheté (raisins, moûts ou vins).', champ: 'objet.produit' };
  const unites = CA_UNITES_PRODUIT[produit]; const unite = unites.includes(o.unite) ? o.unite : '';
  if (!unite) return { msg: `Unité de l’engagement : ${unites.map((u) => caLabel(CA_UNITES, u)).join(', ')}.`, champ: 'objet.unite' };
  const q = caNombre(o.quantite, 'objet.quantite', 'Quantité engagée', unite === 'pct' ? 100 : null); if (q.msg) return q;
  if (q.v == null || !(q.v > 0)) return { msg: 'Indiquez la quantité engagée par campagne.', champ: 'objet.quantite' };
  const mi = caNombre(o.min, 'objet.min', 'Minimum'); if (mi.msg) return mi;
  const ma = caNombre(o.max, 'objet.max', 'Maximum'); if (ma.msg) return ma;
  if (mi.v != null && ma.v != null && mi.v > ma.v) return { msg: 'Le minimum dépasse le maximum.', champ: 'objet.min' };
  const tol = caNombre(o.tolerance, 'objet.tolerance', 'Tolérance (%)', 100); if (tol.msg) return tol;
  const couleur = ['blanc', 'rose', 'rouge'].includes(o.couleur) ? o.couleur : '';
  const exist = (key, ids) => ids.filter((id) => ((db.lists && db.lists[key]) || []).some((x) => x && x.id === id));
  return { objet: { ...o, produit, unite, quantite: q.v, min: mi.v, max: ma.v, tolerance: tol.v,
    appellationIds: exist('appellations', caListe(o.appellationIds)), cepageIds: exist('cepages', caListe(o.cepageIds)),
    cruIds: caListe(o.cruIds).filter((id) => (db.crus || []).some((c) => c.id === id)), parcelleIds: caListe(o.parcelleIds).filter((id) => (db.parcelles || []).some((p) => p.id === id)),
    couleur, qualif: caTexte(o.qualif, 40), millesime: caTexte(o.millesime, 8), notes: caTexte(o.notes, 600) } };
}
function caPrixNorm(p0) {
  const p = p0 && typeof p0 === 'object' ? p0 : {};
  const mode = CA_PRIX_MODES.some((x) => x.id === p.mode) ? p.mode : '';
  const v = caNombre(p.valeur, 'prix.valeur', 'Prix'); if (v.msg) return v;
  const unite = ['kg', 'hL', 'bouteille'].includes(p.unite) ? p.unite : '';
  if (v.v != null && !unite) return { msg: 'Unité du prix : par kg, par hL ou par bouteille.', champ: 'prix.unite' };
  const paiement = CA_PAIEMENTS.some((x) => x.id === p.paiement) ? p.paiement : '';
  return { prix: { ...p, mode, valeur: v.v, unite, texte: caTexte(p.texte, 1200), paiement } };
}
const caNumeroPris = (db, n, sauf) => caContrats(db).some((c) => c.id !== sauf && String(c.numero || '').trim().toLowerCase() === String(n || '').trim().toLowerCase());
function caNumeroSuivant(db, annee) {
  const p = `CA-${annee}-`; const pris = caContrats(db).map((c) => String(c.numero || '')).filter((n) => n.startsWith(p)).map((n) => num(n.slice(p.length))).filter((x) => x > 0);
  return `${p}${String(Math.max(0, ...pris) + 1).padStart(2, '0')}`;
}
// contrôle complet d'une saisie : refus { msg, champ } ou { contrat } (sans id ni trace)
function caControle(db, s) {
  const x = s && typeof s === 'object' ? s : {};
  const p = (db.apporteurs || []).find((a) => a && a.id === x.partenaireId); if (!p) return { msg: 'Choisissez le partenaire vendeur.', champ: 'partenaireId' };
  const type = CA_TYPES.some((t) => t.id === x.type) ? x.type : ''; if (!type) return { msg: 'Choisissez le type de contrat.', champ: 'type' };
  const statut = CA_STATUTS.some((t) => t.id === x.statut) ? x.statut : 'signe';
  const d = caAnnee(x.campagneDebut, 'campagneDebut', 'Première campagne'); if (d.msg) return d; if (d.v == null) return { msg: 'Indiquez la première campagne (année des vendanges).', champ: 'campagneDebut' };
  const f = caAnnee(x.campagneFin, 'campagneFin', 'Dernière campagne'); if (f.msg) return f;
  if (f.v != null && f.v < d.v) return { msg: 'La dernière campagne précède la première.', champ: 'campagneFin' };
  if (type === 'ponctuel' && f.v != null && f.v !== d.v) return { msg: 'Un contrat ponctuel porte sur une seule campagne.', champ: 'campagneFin' };
  const dates = {}; for (const [k, nom] of [['dateProposition', 'Proposition reçue le'], ['dateSignature', 'Signé le'], ['enregistreLe', 'Enregistré le'], ['resilieLe', 'Résilié le']]) { const r = caDate(x[k], k, nom); if (r.msg) return r; dates[k] = r.v; }
  if (statut === 'resilie' && !dates.resilieLe) return { msg: 'Indiquez la date de la résiliation.', champ: 'resilieLe' };
  const parent = caTexte(x.parentId, 40); if (parent && !caContratDe(db, parent)) return { msg: 'Contrat-cadre introuvable.', champ: 'parentId' };
  if (type === 'application' && !parent) return { msg: 'Choisissez le contrat-cadre dont il dépend.', champ: 'parentId' };
  const courtier = caTexte(x.courtierId, 40); if (courtier && !(db.apporteurs || []).some((a) => a.id === courtier)) return { msg: 'Courtier introuvable.', champ: 'courtierId' };
  const ro = caObjetNorm(db, x.objet); if (ro.msg) return ro;
  // 0.194.0-alpha.1 : prix masqués → jamais contrôlés, le contrat garde les siens
  const fin = financesAffichees(); const rp = fin ? caPrixNorm(x.prix) : null; if (rp && rp.msg) return rp;
  // 0.185.0-alpha.1 : prix par cru et par cépage (absent = gardé)
  let pl = null; if (fin && x.prixLignes !== undefined) { pl = caPrixLignesNorm(db, x.prixLignes, rp.prix); if (pl.msg) return pl; }
  const g = fin ? { prix: rp.prix, ...(pl ? { prixLignes: pl.lignes } : {}) } : finPrixSaisie(db, x);
  const reste = { ...x }; ['prix', 'prixLignes'].forEach((k) => { if (!fin && !(k in g)) delete reste[k]; });
  return { contrat: { ...reste, partenaireId: p.id, type, statut, campagneDebut: d.v, campagneFin: f.v, ...dates, parentId: parent, courtierId: courtier,
    numeroInterpro: caTexte(x.numeroInterpro, 60), centrePressurage: caTexte(x.centrePressurage, 120), tacite: !!x.tacite, preavis: caTexte(x.preavis, 200),
    reserveProp: !!x.reserveProp, objet: ro.objet, ...g, notes: caTexte(x.notes, 2000) } };
}
function caSave(db, s, id, uid, maintenant) {
  const r = caControle(db, s); if (r.msg) return fail(r.msg, { champ: r.champ });
  const old = id ? caContratDe(db, id) : null; if (id && !old) return fail('Contrat introuvable.');
  const numero0 = caTexte(s && s.numero, 40) || (old && old.numero) || caNumeroSuivant(db, r.contrat.campagneDebut);
  if (caNumeroPris(db, numero0, id)) return fail(`Le n° de contrat « ${numero0} » existe déjà.`, { champ: 'numero' });
  if (!id && caContrats(db).length >= CA_MAX) return fail(`Au plus ${CA_MAX} contrats.`);
  const le = maintenant || new Date().toISOString();
  const c = { ...(old || {}), ...r.contrat, numero: numero0, avenants: Array.isArray((old || {}).avenants) ? old.avenants : [], paiements: (old && old.paiements && typeof old.paiements === 'object') ? old.paiements : {} };
  if (c.prix === undefined) c.prix = FIN_PRIX_VIDE();
  if (old) { c.maj = le; c.majPar = uid || ''; Object.keys(old).forEach((k) => { if (!(k in c)) c[k] = old[k]; }); const i = db.contratsAchat.findIndex((x) => x.id === id); db.contratsAchat[i] = c; return okr({ id }); }
  db.contratsAchat = db.contratsAchat || []; const nidc = nid(db, 'ca'); db.contratsAchat.push({ id: nidc, ...c, par: uid || '', le }); return okr({ id: nidc, numero: numero0 });
}
function caDelete(db, id) {
  const c = caContratDe(db, id); if (!c) return fail('Contrat introuvable.');
  if (caContrats(db).some((x) => x.parentId === id)) return fail('Des contrats d’application dépendent de ce contrat-cadre : supprimez-les d’abord.');
  const payees = Object.values(c.paiements || {}).flat().filter((e) => e && e.payeLe).length;
  if (payees && !financesAffichees()) return fail('Ce contrat est déjà soldé, ou sa réserve est levée, pour une campagne au moins : marquez-le « Terminé » ou « Résilié » plutôt que de le supprimer.');
  if (payees) return fail(`${payees} échéance(s) déjà payée(s) : marquez le contrat « Terminé » ou « Résilié » plutôt que de le supprimer.`);
  db.contratsAchat = db.contratsAchat.filter((x) => x.id !== id); return okr();
}
// avenant : quantité engagée pour une campagne (la plus récente l'emporte)
function caAvenantSave(db, cid, s, aid, uid, maintenant) {
  const c = caContratDe(db, cid); if (!c) return fail('Contrat introuvable.');
  const x = s && typeof s === 'object' ? s : {};
  const d = caDate(x.date, 'date', 'Date de l’avenant'); if (d.msg) return fail(d.msg, { champ: d.champ }); if (!d.v) return fail('Indiquez la date de l’avenant.', { champ: 'date' });
  const a = caAnnee(x.campagne, 'campagne', 'Campagne'); if (a.msg) return fail(a.msg, { champ: a.champ }); if (a.v == null) return fail('Indiquez la campagne concernée.', { champ: 'campagne' });
  if (!caCampagneDans(c, a.v, true)) return fail(`La campagne ${a.v} est hors de la durée du contrat.`, { champ: 'campagne' });
  const q = caNombre(x.quantite, 'quantite', 'Quantité', ((c.objet || {}).unite) === 'pct' ? 100 : null); if (q.msg) return fail(q.msg, { champ: q.champ }); if (q.v == null) return fail('Indiquez la nouvelle quantité engagée.', { champ: 'quantite' });
  const L = Array.isArray(c.avenants) ? c.avenants.slice() : []; if (!aid && L.length >= CA_AVENANTS_MAX) return fail(`Au plus ${CA_AVENANTS_MAX} avenants par contrat.`);
  const av = { date: d.v, campagne: a.v, quantite: q.v, motif: caTexte(x.motif, 300), numeroInterpro: caTexte(x.numeroInterpro, 60) };
  if (aid) { const i = L.findIndex((v) => v && v.id === aid); if (i < 0) return fail('Avenant introuvable.'); L[i] = { ...L[i], ...av }; } else L.push({ id: `av${L.length + 1}-${(maintenant || new Date().toISOString()).replace(/\D/g, '').slice(0, 14)}`, ...av, par: uid || '', le: maintenant || new Date().toISOString() });
  c.avenants = L; return okr({ id: aid || L[L.length - 1].id });
}
function caAvenantDelete(db, cid, aid) { const c = caContratDe(db, cid); if (!c) return fail('Contrat introuvable.'); c.avenants = (c.avenants || []).filter((a) => a && a.id !== aid); return okr(); }

/* ---------- campagnes et engagement ---------- */
// le contrat couvre-t-il la campagne ? (statut « proposition » exclu, sauf « durée » seule ; résilié : jusqu'à la campagne de la résiliation)
function caCampagneDans(c, a, dureeSeule) {
  if (!c || !(a > 0)) return false; const d = num(c.campagneDebut); const f = c.campagneFin == null || c.campagneFin === '' ? null : num(c.campagneFin);
  if (a < d || (f != null && a > f && !c.tacite)) return false;
  if (dureeSeule) return true;
  if (c.statut === 'proposition') return false;
  if (c.statut === 'resilie' && isoOK(c.resilieLe) && a > caCampagneDe(c.resilieLe)) return false;
  return true;
}
function caEngage(c, a) {
  const av = (Array.isArray(c && c.avenants) ? c.avenants : []).filter((x) => x && num(x.campagne) === a).sort((x, y) => (String(x.date) < String(y.date) ? -1 : String(x.date) > String(y.date) ? 1 : 0));
  return av.length ? num(av[av.length - 1].quantite) : num(((c && c.objet) || {}).quantite);
}
const caUniteSuivie = (u) => u === 'kg' || u === 'hL';
function caObjetTexte(db, c) {
  const o = (c && c.objet) || {}; const L = (k, ids, f) => (ids || []).map(f).filter(Boolean).join(', ');
  return [caLabel(CA_PRODUITS, o.produit), L('a', o.appellationIds, (id) => lbl(db, 'appellations', id)), o.couleur ? couleurLabel(db, o.couleur) : '',
    L('c', o.cepageIds, (id) => lbl(db, 'cepages', id)), L('r', o.cruIds, (id) => cruName(db, id)), o.qualif ? qLabel(o.qualif) : '', o.millesime ? millesimeAffiche(o.millesime) : ''].filter(Boolean).join(' · ');
}

/* ---------- reçu : pesées, entrées de moûts, réceptions de vin d'achat ---------- */
function caReceptions(db, a) {
  const out = []; const parc = (id) => (db.parcelles || []).find((p) => p && p.id === id) || null;
  (db.ops || []).forEach((o) => {
    if (!o || !isoOK(o.date) || (a && caCampagneDe(o.date) !== a)) return;
    if (o.type === 'apport' && o.sousType !== 'encuvage') {
      if (!o.apporteurId || peseeRefusee(o)) return; const p = parc(o.parcelleId); const ps = o.pesee || {};
      out.push({ opId: o.id, kind: 'pesee', produit: 'raisins', date: o.date, campagne: caCampagneDe(o.date), partenaireId: o.apporteurId, kg: num(o.kg), qte: num(o.kg), unite: 'kg', num: ps.num || null,
        cepageIds: uniq([o.cepageId, ...(Array.isArray(o.complantation) ? o.complantation : [])].filter(Boolean)), cruIds: o.cruId ? [o.cruId] : [], parcelleId: o.parcelleId || '',
        appellationId: ps.appellationId || (p && p.appellationId) || '', couleur: '', qualif: o.qualifId || '', millesime: '', tap: hasNum(ps.tap) ? num(ps.tap) : null, etat: ps.etat || '', ref: o.ref || '' });
    } else if (o.type === 'entree_mout') {
      (Array.isArray(o.entrees) ? o.entrees : []).forEach((e, i) => {
        if (!e) return; const vol = sum(Array.isArray(e.dests) ? e.dests : [], (d) => num(d && d.volL)) || num(e.volL); if (!(vol > 0)) return; const p = parc(e.parcelleId);
        ligneApporteurs(e, o).forEach((ap) => { if (!ap.id) return; const v = vol * ap.part;
          out.push({ opId: o.id, ligne: i, kind: 'mout', produit: 'mouts', date: o.date, campagne: caCampagneDe(o.date), partenaireId: ap.id, volL: v, qte: v / 100, unite: 'hL', num: null,
            cepageIds: e.cepageId ? [e.cepageId] : [], cruIds: e.cruId ? [e.cruId] : [], parcelleId: e.parcelleId || '', appellationId: (p && p.appellationId) || '', couleur: e.couleur || '', qualif: e.qualifId || '',
            millesime: String(e.millesime || o.millesime || ''), tap: hasNum((e.analyses || {}).tap) ? num(e.analyses.tap) : null, etat: '', ref: ligneRef(o, e), numLot: e.numLot || '' }); });
      });
    } else if (o.type === 'reprise' && receptionOrigineDe(o) === 'achat' && o.apporteurId && num(o.volL) > 0) {
      const ls = o.lotSpec || {};
      out.push({ opId: o.id, kind: 'vin', produit: 'vins', date: o.date, campagne: caCampagneDe(o.date), partenaireId: o.apporteurId, volL: num(o.volL), qte: num(o.volL) / 100, unite: 'hL', num: null,
        cepageIds: Object.keys(ls.cepages || {}).filter((k) => num(ls.cepages[k]) > 0), cruIds: Object.keys(ls.crus || {}).filter((k) => num(ls.crus[k]) > 0), parcelleId: '', appellationId: ls.appellationId || '',
        couleur: o.couleur || ls.couleur || '', qualif: ls.qualifId || '', millesime: String(ls.millesime || ''), tap: null, etat: '', ref: o.ref || ls.code || '' });
    }
  });
  return out.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
}
// correspondance d'une réception avec un contrat : null (non) ou nombre de critères remplis (le plus précis l'emporte)
function caCorrespond(c, r) {
  const o = (c && c.objet) || {}; if (!c || c.partenaireId !== r.partenaireId || o.produit !== r.produit || !caCampagneDans(c, r.campagne)) return null;
  let n = 0;
  const dans = (liste, vals) => { if (!(liste || []).length) return true; if (!vals.length || !vals.every((v) => liste.includes(v))) return false; n += 1; return true; };
  if (!dans(o.appellationIds, r.appellationId ? [r.appellationId] : [])) return null;
  if (!dans(o.cepageIds, r.cepageIds)) return null;
  if (!dans(o.cruIds, r.cruIds)) return null;
  if (!dans(o.parcelleIds, r.parcelleId ? [r.parcelleId] : [])) return null;
  if (o.couleur) { if (r.couleur && r.couleur !== o.couleur) return null; if (r.couleur) n += 1; }
  if (o.qualif) { if (r.qualif !== o.qualif) return null; n += 1; }
  if (o.millesime && r.produit === 'vins') { if (String(r.millesime) !== String(o.millesime)) return null; n += 1; }
  return n;
}
// rattachement de toutes les réceptions de la campagne
function caRattachement(db, a) {
  const C = caContrats(db).filter((c) => caCampagneDans(c, a)); const par = {}; C.forEach((c) => { par[c.id] = []; });
  const hors = []; const sansContrat = []; const laisses = []; const M = caRattachesIndex(db); // 0.185.0-alpha.1 : choix à la main
  caReceptions(db, a).forEach((r) => {
    let best = null; let bs = -1;
    C.forEach((c) => { const s = caCorrespond(c, r); if (s != null && s > bs) { best = c; bs = s; } });
    const m = M[caLivraisonCle(r)]; const cm = m && !m.aucun ? C.find((c) => c.id === m.contratId) : null; const y = m ? { ...r, manuel: { le: m.le, par: m.par }, calculId: best ? best.id : '' } : r;
    if (m && m.aucun && C.some((c) => caRattachable(c, r))) { laisses.push(y); return; }
    if (cm && caRattachable(cm, r)) { par[cm.id].push({ ...y, ecarts: caCorrespond(cm, r) == null ? caHorsEcarts(db, [cm], r) : [] }); return; }
    if (best) { par[best.id].push(r); return; }
    if (C.some((c) => c.partenaireId === r.partenaireId && ((c.objet || {}).produit) === r.produit)) hors.push({ ...r, ecarts: caHorsEcarts(db, C.filter((c) => c.partenaireId === r.partenaireId && c.objet.produit === r.produit), r) });
    else sansContrat.push(r);
  });
  return { contrats: C, par, hors, sansContrat, laisses };
}
// écarts d'une livraison hors contrat : [{ k: cru | cepage | appellation | parcelle | revendication, v: noms }] (affichés par l'interface)
function caHorsEcarts(db, C, r) {
  const o = (C[0] || {}).objet || {}; const m = [];
  if ((o.cruIds || []).length && !r.cruIds.every((x) => o.cruIds.includes(x))) m.push({ k: 'cru', v: r.cruIds.map((x) => cruName(db, x)).join(', ') });
  if ((o.cepageIds || []).length && !r.cepageIds.every((x) => o.cepageIds.includes(x))) m.push({ k: 'cepage', v: r.cepageIds.map((x) => lbl(db, 'cepages', x)).join(', ') });
  if ((o.appellationIds || []).length && !o.appellationIds.includes(r.appellationId)) m.push({ k: 'appellation', v: r.appellationId ? lbl(db, 'appellations', r.appellationId) : '' });
  if ((o.parcelleIds || []).length && !o.parcelleIds.includes(r.parcelleId)) m.push({ k: 'parcelle', v: r.parcelleId ? (((db.parcelles || []).find((x) => x.id === r.parcelleId) || {}).nom || '') : '' });
  if (o.qualif && r.qualif !== o.qualif) m.push({ k: 'revendication', v: r.qualif ? qLabel(r.qualif) : '' });
  return m;
}
const CA_ECARTS = { cru: 'Cru', cepage: 'Cépage', appellation: 'Appellation', parcelle: 'Parcelle', revendication: 'Revendication' };
const caQteTexte = (q, u) => (u === 'kg' ? `${fmt(q, 0)} kg` : u === 'hL' ? `${fmt(q, 2)} hL` : u === 'ha' ? `${fmt(q, 4)} ha` : u === 'pct' ? `${fmt(q, 1)} %` : fmt(q, 2));
// suivi engagé / reçu d'une campagne
function caSuivi(db, a, opts) {
  const reg = caReglage(db); const R = caRattachement(db, a);
  const lignes = R.contrats.map((c) => {
    const o = c.objet || {}; const items = R.par[c.id] || []; const engage = caEngage(c, a);
    const recuKg = caRond(sum(items, (r) => r.kg || 0)); const recuHL = caRond(sum(items, (r) => (r.volL || 0) / 100));
    const suivi = caUniteSuivie(o.unite); const recu = o.unite === 'kg' ? recuKg : o.unite === 'hL' ? recuHL : null;
    const tol = o.tolerance != null ? num(o.tolerance) : reg.tolerance;
    const min = o.min != null ? num(o.min) : engage * (1 - tol / 100); const max = o.max != null ? num(o.max) : engage * (1 + tol / 100);
    let etat = 'non_suivi'; if (suivi) etat = recu > max + 1e-6 ? 'depasse' : recu + 1e-6 >= min ? 'atteint' : recu > 0 ? 'reste' : 'aucun';
    const parCle = (k) => { const m = {}; items.forEach((r) => { const ids = r[k].length ? r[k] : ['']; ids.forEach((id) => { m[id] = (m[id] || 0) + (o.unite === 'kg' ? r.kg || 0 : (r.volL || 0) / 100) / ids.length; }); }); return Object.entries(m).map(([id, q]) => ({ id, q: caRond(q) })).sort((x, y) => y.q - x.q); };
    return { contrat: c, campagne: a, engage, unite: o.unite, suivi, recu, recuKg, recuHL, reste: suivi ? caRond(Math.max(0, engage - recu)) : null, depassement: suivi ? caRond(Math.max(0, recu - max)) : null,
      pct: suivi && engage > 0 ? recu / engage : null, min: caRond(min), max: caRond(max), tolerance: tol, etat, items, parCepage: parCle('cepageIds'), parCru: parCle('cruIds') };
  });
  return { campagne: a, lignes, hors: R.hors, laisses: R.laisses, sansContrat: (opts && opts.sansContrat) ? R.sansContrat : undefined, alertes: caAlertes(db, lignes, R.hors) };
}
const CA_ETATS = { aucun: ['Rien reçu', ''], reste: ['Reste à livrer', 'info'], atteint: ['Engagement tenu', 'ok'], depasse: ['Au-delà de l’engagement', 'warn'], non_suivi: ['Non comparé (surface ou %)', ''] };
function caAlertes(db, lignes, hors) {
  const A = [];
  lignes.forEach((l) => { if (l.etat === 'depasse') A.push({ tone: 'warn', contratId: l.contrat.id, msg: `Contrat ${l.contrat.numero} (${apporteurName(db, l.contrat.partenaireId)}) : ${caQteTexte(l.recu, l.unite)} reçus pour ${caQteTexte(l.engage, l.unite)} engagés (${caQteTexte(l.max, l.unite)} au plus).` }); });
  if (hors.length) A.push({ tone: 'warn', msg: `${hors.length} livraison(s) d’un partenaire sous contrat ne correspondent à aucun de ses contrats.` });
  return A;
}
// alertes non bloquantes d'un contrat (Champagne : 10 campagnes au plus, pas de tacite reconduction, n° d'enregistrement)
function caContratAlertes(db, c) {
  const A = []; const o = c.objet || {};
  const champ = (o.appellationIds || []).some((id) => /champagne/i.test(lbl(db, 'appellations', id))) || ((o.appellationIds || []).length === 0 && profilAChampagne(db));
  if (champ) {
    if (c.campagneFin != null && num(c.campagneFin) - num(c.campagneDebut) + 1 > 10) A.push('Champagne : un contrat pluriannuel porte sur 10 campagnes au plus (décision n° 196, art. 10 — à vérifier).');
    if (c.tacite) A.push('Champagne : pas de tacite reconduction (décision n° 196, art. 10 — à vérifier).');
    if (['signe', 'enregistre'].includes(c.statut) && !c.numeroInterpro) A.push('Champagne : contrat à transmettre au Comité Champagne dès la signature ; son n° d’enregistrement est à reporter ici.');
  }
  return A;
}

/* ---------- prix et échéances de paiement ---------- */
const caPaiements = (c, a) => ((c && c.paiements && Array.isArray(c.paiements[a])) ? c.paiements[a] : []).filter((e) => e && e.id);
// montant prévu d'une campagne d'après le prix fixe et le reçu (null s'il ne peut pas être calculé)
function caMontant(c, l) {
  if (caPrixLignes(c).length) { const d = caMontantDetail(c, l); return d ? d.montant : null; } // 0.185.0-alpha.1 : prix par cru et par cépage
  const p = (c && c.prix) || {}; if (!(p.mode === 'fixe' || p.mode === 'plancher') || p.valeur == null || !l) return null;
  if (p.unite === 'kg' && l.recuKg > 0) return caRond(p.valeur * l.recuKg);
  if (p.unite === 'hL' && l.recuHL > 0) return caRond(p.valeur * l.recuHL);
  return null;
}
// échéances proposées pour une campagne (rien n'est écrit)
function caEcheancesProposees(c, a, items) {
  const pay = ((c && c.prix) || {}).paiement;
  if (pay === 'champagne4') return [[`${a}-12-05`, 25], [`${a + 1}-03-05`, 25], [`${a + 1}-06-05`, 25], [`${a + 1}-09-05`, 25]].map(([date, pct], i) => ({ id: `e${i + 1}`, date, pct, libelle: `Échéance ${i + 1}` }));
  if (pay === 'acompte15') {
    const deb = isoOK(c.dateSignature) && caCampagneDe(c.dateSignature) === a ? c.dateSignature : (items && items.length ? items[0].date : `${a}-09-01`);
    const fin = items && items.length ? items[items.length - 1].date : deb;
    return [{ id: 'e1', date: addDays(deb, 10), pct: 15, libelle: 'Acompte' }, { id: 'e2', date: addDays(fin, 60), pct: 85, libelle: 'Solde' }];
  }
  return [];
}
function caEcheancesSet(db, cid, a, lignes) {
  const c = caContratDe(db, cid); if (!c) return fail('Contrat introuvable.');
  if (!caCampagneDans(c, a, true)) return fail(`La campagne ${a} est hors de la durée du contrat.`);
  const L = Array.isArray(lignes) ? lignes : []; if (L.length > CA_ECHEANCES_MAX) return fail(`Au plus ${CA_ECHEANCES_MAX} échéances par campagne.`);
  const av = caPaiements(c, a); const out = [];
  for (let i = 0; i < L.length; i += 1) {
    const e = L[i] || {};
    const d = caDate(e.date, `echeances.${i}.date`, `Échéance ${i + 1}`); if (d.msg) return fail(d.msg, { champ: d.champ }); if (!d.v) return fail(`Échéance ${i + 1} : indiquez la date.`, { champ: `echeances.${i}.date` });
    const p = caNombre(e.pct, `echeances.${i}.pct`, `Échéance ${i + 1} (%)`, 100); if (p.msg) return fail(p.msg, { champ: p.champ });
    const m = caNombre(e.montant, `echeances.${i}.montant`, `Échéance ${i + 1} (montant)`); if (m.msg) return fail(m.msg, { champ: m.champ });
    if (p.v == null && m.v == null) return fail(`Échéance ${i + 1} : indiquez un pourcentage ou un montant.`, { champ: `echeances.${i}.pct` });
    const pa = caDate(e.payeLe, `echeances.${i}.payeLe`, `Échéance ${i + 1} (payée le)`); if (pa.msg) return fail(pa.msg, { champ: pa.champ });
    const id = e.id && !out.some((x) => x.id === e.id) ? String(e.id) : `e${i + 1}-${out.length + 1}`;
    out.push({ ...(av.find((x) => x.id === e.id) || {}), id, date: d.v, pct: p.v, montant: m.v, libelle: caTexte(e.libelle, 60), payeLe: pa.v, ref: caTexte(e.ref, 80) });
  }
  out.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
  c.paiements = { ...(c.paiements || {}) }; if (out.length) c.paiements[a] = out; else delete c.paiements[a];
  return okr({ n: out.length, alertes: caEcheancesAlertes(c, out) });
}
function caEcheancePayer(db, cid, a, eid, payeLe, ref) {
  const c = caContratDe(db, cid); if (!c) return fail('Contrat introuvable.'); const L = caPaiements(c, a); const e = L.find((x) => x.id === eid); if (!e) return fail('Échéance introuvable.');
  const d = caDate(payeLe, 'payeLe', 'Payée le'); if (d.msg) return fail(d.msg, { champ: d.champ });
  e.payeLe = d.v; if (ref !== undefined) e.ref = caTexte(ref, 80); return okr();
}
// alertes de l'échéancier (jamais un refus) : total, règle champenoise
function caEcheancesAlertes(c, L) {
  const A = []; const pcts = L.map((e) => e.pct).filter((p) => p != null); const tot = sum(pcts);
  if (pcts.length === L.length && L.length && Math.abs(tot - 100) > 0.01) A.push(`Les échéances font ${fmt(tot, 1)} % au lieu de 100 %.`);
  if (((c.prix || {}).paiement) === 'champagne4' && L.length) {
    if (L[0].pct != null && L[0].pct < 25) A.push('Champagne : la première échéance fait au moins 25 % (décision n° 196, art. 21 — à vérifier).');
    if (L.slice(1).some((e) => e.pct != null && (e.pct < 20 || e.pct > 30))) A.push('Champagne : chacune des échéances suivantes fait entre 20 et 30 % (décision n° 196, art. 21 — à vérifier).');
  }
  return A;
}
// toutes les échéances de la campagne, avec leur état
function caEcheancesEtat(db, a, auj) {
  const today = auj || todayISO(); const S = caSuivi(db, a); const out = [];
  S.lignes.forEach((l) => { const c = l.contrat; const tot = caMontant(c, l);
    caPaiements(c, a).forEach((e) => { const montant = e.montant != null ? e.montant : tot != null && e.pct != null ? caRond((tot * e.pct) / 100) : null;
      out.push({ contrat: c, campagne: a, echeance: e, montant, etat: e.payeLe ? 'paye' : e.date < today ? 'retard' : e.date <= addDays(today, 30) ? 'proche' : 'avenir' }); }); });
  return out.sort((x, y) => (x.echeance.date < y.echeance.date ? -1 : x.echeance.date > y.echeance.date ? 1 : 0));
}
const CA_ECHEANCE_ETATS = { paye: ['Payée', 'ok'], retard: ['En retard', 'bad'], proche: ['Dans les 30 jours', 'warn'], avenir: ['À venir', ''] };

/* ---------- coopérative : fiche associé ---------- */
const caAssocieDe = (a) => (a && a.associe && typeof a.associe === 'object' && a.associe.numero ? a.associe : null);
// fiche de l'associé : refus { msg, champ } ou { associe } (null = pas associé)
function caAssocieNorm(db, s, id) {
  if (!s || typeof s !== 'object' || s.actif === false) return { associe: null };
  const numero = caTexte(s.numero, 30); if (!numero) return { msg: 'Indiquez le n° d’inscription au fichier des associés.', champ: 'associe.numero' };
  if ((db.apporteurs || []).some((a) => a.id !== id && caAssocieDe(a) && String(a.associe.numero).toLowerCase() === numero.toLowerCase())) return { msg: `Le n° d’inscription « ${numero} » est déjà donné à un autre associé.`, champ: 'associe.numero' };
  const ad = caDate(s.adhesion, 'associe.adhesion', 'Date d’adhésion'); if (ad.msg) return ad; if (!ad.v) return { msg: 'Indiquez la date d’adhésion.', champ: 'associe.adhesion' };
  const parts = []; const P = Array.isArray(s.parts) ? s.parts : [];
  for (let i = 0; i < P.length; i += 1) { const p = P[i] || {}; const cat = caTexte(p.categorie, 60); const n = caNombre(p.nombre, `associe.parts.${i}.nombre`, 'Nombre de parts'); if (n.msg) return n; const v = caNombre(p.valeur, `associe.parts.${i}.valeur`, 'Valeur d’une part'); if (v.msg) return v;
    if (!cat && n.v == null && v.v == null) continue; if (n.v == null) return { msg: `Parts « ${cat || i + 1} » : indiquez le nombre.`, champ: `associe.parts.${i}.nombre` }; parts.push({ categorie: cat || 'Parts sociales', nombre: n.v, valeur: v.v }); }
  const e0 = s.engagement && typeof s.engagement === 'object' ? s.engagement : {};
  const type = CA_ENGAGEMENTS.some((x) => x.id === e0.type) ? e0.type : 'total';
  const sur = caNombre(e0.surfaceHa, 'associe.engagement.surfaceHa', 'Surface engagée (ha)'); if (sur.msg) return sur;
  const du = caNombre(e0.duree, 'associe.engagement.duree', 'Durée de l’engagement (années)', 50); if (du.msg) return du;
  const deb = caDate(e0.debut, 'associe.engagement.debut', 'Début de l’engagement'); if (deb.msg) return deb;
  const ech = caDate(e0.echeance, 'associe.engagement.echeance', 'Échéance de l’engagement'); if (ech.msg) return ech;
  const debut = deb.v || ad.v; let echeance = ech.v;
  if (!echeance && du.v > 0) echeance = addDays(`${num(debut.slice(0, 4)) + Math.round(du.v)}${debut.slice(4)}`, -1);
  if (echeance && echeance < debut) return { msg: 'L’échéance précède le début de l’engagement.', champ: 'associe.engagement.echeance' };
  const pr = caDate(s.probatoireJusquau, 'associe.probatoireJusquau', 'Période probatoire'); if (pr.msg) return pr;
  const r0 = s.retrait && typeof s.retrait === 'object' ? s.retrait : {}; const rd = caDate(r0.date, 'associe.retrait.date', 'Date du retrait'); if (rd.msg) return rd;
  if (rd.v && rd.v < ad.v) return { msg: 'Le retrait précède l’adhésion.', champ: 'associe.retrait.date' };
  return { associe: { ...s, actif: true, numero, adhesion: ad.v, parts,
    engagement: { type, surfaceHa: sur.v, parcelleIds: caListe(e0.parcelleIds).filter((x) => (db.parcelles || []).some((p) => p.id === x)), duree: du.v, debut, echeance, tacite: e0.tacite !== false, quantites: caTexte(e0.quantites, 600) },
    probatoireJusquau: pr.v, retrait: rd.v ? { date: rd.v, motif: caTexte(r0.motif, 300) } : null, notes: caTexte(s.notes, 1000) } };
}
const caCapital = (as) => caRond(sum((as && as.parts) || [], (p) => num(p.nombre) * num(p.valeur)));
function caAssocieEtat(as, auj) {
  const t = auj || todayISO(); if (!as) return '';
  if (as.retrait && as.retrait.date && as.retrait.date <= t) return 'retire';
  if (as.probatoireJusquau && t <= as.probatoireJusquau) return 'probatoire';
  const e = (as.engagement || {}).echeance; if (e && e < t) return as.engagement.tacite ? 'reconduit' : 'echu';
  if (e && e <= addDays(t, 90)) return 'echeance';
  return 'actif';
}
const CA_ASSOCIE_ETATS = { actif: ['Associé', 'ok'], probatoire: ['Période probatoire', 'info'], echeance: ['Engagement bientôt échu', 'warn'], reconduit: ['Engagement reconduit', 'ok'], echu: ['Engagement échu', 'warn'], retire: ['Retiré', ''] };
// échéance en vigueur d'un engagement reconduit tacitement (R522-4 : par périodes de même durée)
function caEcheanceEnVigueur(as, auj) {
  const e = (as && as.engagement) || {}; const t = auj || todayISO(); if (!e.echeance) return ''; let ech = e.echeance;
  const d = num(e.duree) > 0 ? Math.round(num(e.duree)) : 0; let n = 0;
  while (e.tacite && d > 0 && ech < t && n < 50) { ech = addDays(`${num(addDays(ech, 1).slice(0, 4)) + d}${addDays(ech, 1).slice(4)}`, -1); n += 1; }
  return ech;
}
// fichier des associés : ordre chronologique d'adhésion (R522-2)
function caAssocies(db, auj) {
  return (db.apporteurs || []).filter((a) => caAssocieDe(a)).map((a) => ({ partenaire: a, associe: a.associe, capital: caCapital(a.associe), etat: caAssocieEtat(a.associe, auj), echeance: caEcheanceEnVigueur(a.associe, auj) }))
    .sort((x, y) => (x.associe.adhesion < y.associe.adhesion ? -1 : x.associe.adhesion > y.associe.adhesion ? 1 : String(x.associe.numero).localeCompare(String(y.associe.numero), 'fr', { numeric: true })));
}
function caNumeroAssocieSuivant(db) { const n = (db.apporteurs || []).map((a) => caAssocieDe(a)).filter(Boolean).map((as) => num(String(as.numero).replace(/\D/g, ''))).filter((x) => x > 0); return String(Math.max(0, ...n) + 1); }
// relevé d'apports d'un partenaire pour une campagne
function caReleveApports(db, pid, a) {
  const L = caReceptions(db, a).filter((r) => r.partenaireId === pid);
  const refus = (db.ops || []).filter((o) => o && o.type === 'apport' && o.apporteurId === pid && peseeRefusee(o) && caCampagneDe(o.date) === a)
    .map((o) => ({ opId: o.id, date: o.date, num: (o.pesee || {}).num || null, kg: num(o.kg), cepageIds: o.cepageId ? [o.cepageId] : [], cruIds: o.cruId ? [o.cruId] : [], motif: peseeRefusTexte(o) }));
  const pes = L.filter((r) => r.kind === 'pesee'); const kg = caRond(sum(pes, (r) => r.kg)); const tapN = pes.filter((r) => r.tap != null);
  const tap = tapN.length ? Math.round((sum(tapN, (r) => r.tap * r.kg) / Math.max(1, sum(tapN, (r) => r.kg))) * 100) / 100 : null;
  const tot = (k) => { const m = {}; pes.forEach((r) => (r[k].length ? r[k] : ['']).forEach((id) => { m[id] = (m[id] || 0) + r.kg / Math.max(1, r[k].length); })); return Object.entries(m).map(([id, q]) => ({ id, kg: caRond(q) })).sort((x, y) => y.kg - x.kg); };
  return { partenaireId: pid, campagne: a, apports: L, refus, kg, hL: caRond(sum(L.filter((r) => r.kind !== 'pesee'), (r) => r.volL / 100)), tap, parCepage: tot('cepageIds'), parCru: tot('cruIds'), mention: CA_MENTION };
}
// document récapitulatif de l'engagement (code rural L521-3 h)
function caRecapitulatif(db, pid, auj) {
  const p = (db.apporteurs || []).find((a) => a && a.id === pid); const as = caAssocieDe(p); if (!as) return null; const reg = caReglage(db); const e = as.engagement || {};
  const parcs = (e.parcelleIds || []).map((id) => (db.parcelles || []).find((x) => x.id === id)).filter(Boolean);
  return { partenaire: p, associe: as, date: auj || todayISO(), capital: caCapital(as), parts: as.parts || [], engagement: e, echeance: caEcheanceEnVigueur(as, auj), etat: caAssocieEtat(as, auj),
    parcelles: parcs.map((x) => ({ id: x.id, nom: x.nom || x.id, surface: x.surface || null, cru: x.cruId ? cruName(db, x.cruId) : '', cepage: x.cepageId ? lbl(db, 'cepages', x.cepageId) : '' })),
    retrait: reg.retrait, prix: reg.prix, societe: ((db.entreprise || {}).nom) || '' };
}
// résumé pour la fiche du partenaire
function caResumePartenaire(db, pid, a) {
  const C = caContratsDe(db, pid); const S = a ? caSuivi(db, a).lignes.filter((l) => l.contrat.partenaireId === pid) : [];
  return { contrats: C, suivi: S, associe: caAssocieDe((db.apporteurs || []).find((x) => x.id === pid)) };
}
// pastille du sous-onglet : échéances en retard, livraisons hors contrat
function caBadge(db, a, auj) {
  if (!caActif(db)) return { n: 0, tone: '' }; const S = caSuivi(db, a); const ret = financesAffichees() ? caEcheancesEtat(db, a, auj).filter((x) => x.etat === 'retard').length : 0;
  return { n: ret + S.hors.length, tone: ret ? 'bad' : S.hors.length ? 'warn' : '', retard: ret, hors: S.hors.length };
}
