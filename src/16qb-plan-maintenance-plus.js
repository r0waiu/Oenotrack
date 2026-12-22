/* ============ PLAN DE MAINTENANCE AU NIVEAU DU PLAN DE NETTOYAGE (0.160.0-alpha.1)
   Suite de la 0.159 (produits de maintenance) ; choix de l'exploitation du 21/12/2026 : contrôle de remise en service et nettoyage à faire
   après une intervention sur un matériel en contact avec le moût ou le vin ; échéances selon les moments du chai, l'usage calculé
   (utilisations, kilos pressés, volume passé, flacons) et un compteur relevé ; plusieurs échéances sur une ligne = la première atteinte ;
   matériel non libéré proposé en fin de liste avec une alerte, jamais un refus ; pas d'analyse qualité poussée.
   Champs ajoutés (absents = comme avant ; une version antérieure les garde, Object.assign) :
   planMaintenance[] : declencheurs [{ type: 'usage', mesure, seuil } | { type: 'compteur', seuil } | { type: 'moment', moment }],
     sansCalendrier (true = la fréquence en mois n'est plus suivie ; elle reste écrite pour les versions antérieures),
     delais { avant, retard, nonConforme } (jours), alertes (false = ni tâche ni rappel), produits [{ produitId, qty }] (prévus) ;
   maintenance[] : remise { statut: attendue | faite, points [{ id, label, v: ok | so }], par, date, observations },
     nettoyage { actionId }, compteur, compteurRaz ;
   lists.equipements[] : compteur { unite, rappelJours } ; collection compteursReleves [{ id, equipementId, date, valeur, raz?, notes, par, le }]. */

const MAINT_DECL_MAX = 6;
const MAINT_MESURES = [['utilisations', 'Nombre d’utilisations', ''], ['kg', 'Kilos pressés', 'kg'], ['volume', 'Volume passé', 'hL'], ['flacons', 'Flacons', 'flacons']];
const MAINT_MOMENTS = [['apresVendanges', 'Après les vendanges'], ['avantTirage', 'Avant le tirage'], ['apresTirage', 'Après le tirage'], ['avantDegorgement', 'Avant le dégorgement'], ['avantMise', 'Avant la mise en flacons']];
const MAINT_AVANT_JOURS = 30; // une échéance « à prévoir » un mois avant, sauf réglage de la ligne
const MAINT_PREVU_PCT = 0.9; // usage et compteur : « à prévoir » à partir de 90 % du seuil
const MAINT_MOMENT_AVANT = 21; // « avant le tirage » : trois semaines avant la date prévue
const MAINT_COMPTEUR_RAPPEL = 90; // compteur à relever au moins tous les 90 jours
const MAINT_COMPTEUR_UNITES = ['h', 'cycles', 'coups', 'm³', 'km'];

/* ---------- contrôle de remise en service : points à vérifier (liste personnalisable) ---------- */
const MAINT_REMISE = [['pieces', 'Pièces et outils comptés, rien d’oublié'], ['corps', 'Aucun corps étranger (copeau, joint, fil)'], ['graisse', 'Graisse et huile essuyées'], ['protections', 'Protections et carters remis'], ['essai', 'Essai de fonctionnement fait']];
hygListeDeclarer({ key: 'maintRemise', titre: 'Contrôle de remise en service', aide: 'Points vérifiés après une intervention sur un matériel en contact avec le moût ou le vin.', L: MAINT_REMISE, groupe: 'maintenance' });
const MAINT_REMISE_VALEURS = [['ok', 'Fait'], ['so', 'Sans objet']];

/* ---------- déclencheurs d'une ligne ---------- */
const maintEntier = (x) => { const n = num(x); return hasNum(x) && Number.isFinite(n) && n > 0 && n <= 100000000; };
// → { L } ou { msg, champ }
function maintDeclNorm(A) {
  const L = []; const vus = new Set();
  const X = (Array.isArray(A) ? A : []).filter(Boolean);
  if (X.length > MAINT_DECL_MAX) return { msg: `${MAINT_DECL_MAX} échéances au plus sur une ligne.`, champ: 'declencheurs' };
  for (let i = 0; i < X.length; i += 1) {
    const d = X[i]; let o = null;
    if (d.type === 'usage') { if (!MAINT_MESURES.some((m) => m[0] === d.mesure)) return { msg: 'Choisissez ce qui est compté.', champ: `declencheurs.${i}.mesure` }; if (!maintEntier(d.seuil)) return { msg: 'Indiquez au bout de combien (nombre positif).', champ: `declencheurs.${i}.seuil` }; o = { type: 'usage', mesure: d.mesure, seuil: num(d.seuil) }; }
    else if (d.type === 'compteur') { if (!maintEntier(d.seuil)) return { msg: 'Indiquez au bout de combien (nombre positif).', champ: `declencheurs.${i}.seuil` }; o = { type: 'compteur', seuil: num(d.seuil) }; }
    else if (d.type === 'moment') { if (!MAINT_MOMENTS.some((m) => m[0] === d.moment)) return { msg: 'Choisissez le moment.', champ: `declencheurs.${i}.moment` }; o = { type: 'moment', moment: d.moment }; }
    else o = { ...d }; // déclencheur d'une version plus récente : gardé, sans effet
    const k = `${o.type}|${o.mesure || ''}|${o.moment || ''}`; if (vus.has(k) && ['usage', 'compteur', 'moment'].includes(o.type)) return { msg: 'Cette échéance est déjà sur la ligne.', champ: `declencheurs.${i}` };
    vus.add(k); L.push(o);
  }
  return { L };
}
const maintDecl = (e) => (Array.isArray(e && e.declencheurs) ? e.declencheurs.filter(Boolean) : []);
const maintCalendaire = (e) => !(e && e.sansCalendrier === true);
const maintAlertesActives = (e) => !!e && e.alertes !== false;
function maintAlertesEtat(L) { const T = (L || []).filter(Boolean); return { total: T.length, actives: T.filter(maintAlertesActives).length }; }
function maintAlertesSet(db, ids, on) {
  const S = ids == null ? null : new Set((Array.isArray(ids) ? ids : [ids]).filter(Boolean)); const L = planMaintenance(db).filter((e) => e && (!S || S.has(e.id)));
  if (!L.length) return fail('Aucune ligne du plan.'); let n = 0;
  L.forEach((e) => { if (maintAlertesActives(e) === !!on) return; if (on) delete e.alertes; else e.alertes = false; delete e.modele; n += 1; });
  return okr({ n, total: L.length });
}
const MAINT_DELAIS_BORNES = [['avant', 0, 365], ['retard', 0, 365], ['nonConforme', 0, 730]];
function maintDelaisNorm(d) {
  if (!d || typeof d !== 'object') return { v: null }; const o = {};
  for (const [k, a, b] of MAINT_DELAIS_BORNES) { const x = d[k]; if (x == null || x === '') continue; const n = num(x); if (!Number.isFinite(n) || Math.round(n) !== n || n < a || n > b) return { v: null, msg: `Nombre entier attendu, de ${fmt(a)} à ${fmt(b)}.`, champ: `delais.${k}` }; o[k] = n; }
  return { v: Object.keys(o).length ? o : null };
}
// unité du compteur d'une ligne (premier matériel qui en a un)
const maintCompteurUnite = (db, e) => { const L = (db.lists && db.lists.equipements) || []; const c = maintEquipements(db, e).map((x) => L.find((y) => y && y.id === x.id)).find((x) => x && x.compteur && x.compteur.unite); return c ? c.compteur.unite : 'h'; };
// phrases d'une ligne : fréquence en mois, avant vendanges, puis chaque échéance (chacune traduite seule)
function maintDeclTexte(d, unite) {
  if (d.type === 'usage') return d.mesure === 'utilisations' ? `${fmt(d.seuil)} utilisations` : d.mesure === 'kg' ? `${fmt(d.seuil)} kg pressés` : d.mesure === 'volume' ? `${fmt(d.seuil)} hL passés` : `${fmt(d.seuil)} flacons`;
  if (d.type === 'compteur') return `${fmt(d.seuil)} ${unite || 'h'} au compteur`;
  if (d.type === 'moment') return (MAINT_MOMENTS.find((m) => m[0] === d.moment) || ['', d.moment])[1];
  return '';
}
function maintFrequencesTextes(db, e) {
  const D = maintDecl(e); const u = D.some((d) => d.type === 'compteur') ? maintCompteurUnite(db, e) : '';
  return [maintCalendaire(e) ? maintFreqTexte(e.frequence) : '', e.avantVendanges ? 'avant vendanges' : '', ...D.map((d) => maintDeclTexte(d, u))].filter(Boolean);
}

/* ---------- usage calculé d'après les opérations déjà enregistrées ---------- */
// → { [équipement]: [{ date, opId, utilisations: 1, kg, volume (hL), flacons }] } ; gardé pour un état rejoué
const _maintUsagesC = new WeakMap();
function maintOpMesures(op, R) {
  const L = (x) => (Array.isArray(x) ? x.filter(Boolean) : []); let L0v = 0; let fl = 0;
  if (hasNum(op.volL) && op.type !== 'reprise') L0v = num(op.volL);
  else if (L(op.sources).length) L0v = sum(op.sources, (s) => num(s.volL));
  else if (R && R.volTraite && R.volTraite[op.id]) L0v = R.volTraite[op.id];
  if (op.type === 'tirage') fl = num(op.nbBouteilles) + num(op.casse);
  else if (op.type === 'degorgement') fl = num(op.nb) + (typeof btEcartTotal === 'function' ? num(btEcartTotal(op)) : 0);
  else if (op.type === 'etape' || op.type === 'casse') fl = num(op.nb);
  const kg = op.type === 'pressurage' ? sum(L(op.charges), (c) => num(c.kg)) : 0;
  if (op.type === 'pressurage') L0v = sum(L(op.fractions), (f) => num(f.volL));
  return { utilisations: 1, kg, volume: L0v / 100, flacons: fl };
}
function maintUsages(db, R0) {
  const R = R0 || getR(db); let U = _maintUsagesC.get(R); if (U) return U; U = {};
  [...(db.ops || [])].filter((o) => o && isoOK(o.date) && !o.cuveAuto && !o.lie).sort(byDate).forEach((op) => {
    const ids = uniq([op.equipementId, ...(Array.isArray(op.equipementIds) ? op.equipementIds : [])].filter(Boolean)); if (!ids.length) return;
    const m = maintOpMesures(op, R); ids.forEach((id) => { (U[id] = U[id] || []).push({ date: op.date, opId: op.id, ...m }); });
  });
  _maintUsagesC.set(R, U); return U;
}
// usage d'un matériel après une date (exclue) et jusqu'à un jour (inclus)
const maintUsageDepuis = (U, id, mesure, depuis, jusqua) => sum((U[id] || []).filter((x) => (!depuis || x.date > depuis) && (!jusqua || x.date <= jusqua)), (x) => num(x[mesure]));

/* ---------- compteur d'un matériel (relevés de la fiche et des interventions) ---------- */
const maintCptTxt = (v) => fmt(v, num(v) % 1 ? 1 : 0);
const compteursReleves = (db) => (Array.isArray(db && db.compteursReleves) ? db.compteursReleves : []);
function equipCompteur(e) { const c = e && e.compteur; if (!c || !c.unite) return null; return { unite: String(c.unite), rappelJours: hasNum(c.rappelJours) && num(c.rappelJours) >= 0 ? num(c.rappelJours) : MAINT_COMPTEUR_RAPPEL }; }
// relevés dans l'ordre → [{ cle, date, valeur, raz, cumul, source: releve | intervention, id }] ; cumul = usage réel malgré une remise à zéro
function maintReleves(db, equipId, sauf) {
  const A = [...compteursReleves(db).filter((x) => x && x.equipementId === equipId && isoOK(x.date) && hasNum(x.valeur)).map((x) => ({ id: x.id, date: x.date, valeur: num(x.valeur), raz: !!x.raz, source: 'releve', par: x.par || '', notes: x.notes || '', le: x.le || '' })),
    ...(db.maintenance || []).filter((m) => m && m.equipementId === equipId && isoOK(m.date) && hasNum(m.compteur)).map((m) => ({ id: m.id, date: m.date, valeur: num(m.compteur), raz: !!m.compteurRaz, source: 'intervention', par: '', notes: '', le: '' }))]
    .filter((x) => !(sauf && x.source === sauf.source && x.id === sauf.id));
  A.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.raz ? 1 : 0) - (b.raz ? 1 : 0) || a.valeur - b.valeur || String(a.id).localeCompare(String(b.id))));
  let cumul = 0; A.forEach((x, i) => { if (i && !x.raz) cumul += Math.max(0, x.valeur - A[i - 1].valeur); x.cumul = cumul; x.cle = `${x.source}:${x.id}`; });
  return A;
}
// relevé contrôlé : jamais plus petit que le précédent (ni plus grand que le suivant) sans « remis à zéro ou changé »
function maintReleveControle(db, equipId, x, sauf) {
  if (!hasNum(x.valeur) || num(x.valeur) < 0) return { msg: 'Compteur : nombre positif attendu.', champ: 'valeur' };
  const L = maintReleves(db, equipId, sauf); const v = num(x.valeur);
  const av = L.filter((y) => y.date < x.date || (y.date === x.date && y.valeur <= v)).pop() || L.filter((y) => y.date === x.date && !y.raz).pop(); const ap = L.find((y) => y.date > x.date);
  if (av && !x.raz && v < av.valeur) return { msg: `Le compteur indiquait déjà ${maintCptTxt(av.valeur)} le ${fmtDate(av.date)} : corrigez, ou cochez « compteur remis à zéro ou changé ».`, champ: 'valeur' };
  if (ap && !ap.raz && v > ap.valeur) return { msg: `Le relevé suivant (${fmtDate(ap.date)}) indique ${maintCptTxt(ap.valeur)} : corrigez la valeur ou la date.`, champ: 'valeur' };
  return null;
}
function compteurReleveSave(db, s, id, uid, maintenant) {
  s = s || {}; const e = ((db.lists && db.lists.equipements) || []).find((x) => x && x.id === s.equipementId); if (!e) return fail('Équipement introuvable.', { champ: 'equipementId' });
  if (!equipCompteur(e)) return fail('Ce matériel n’a pas de compteur : ajoutez-le sur sa fiche.', { champ: 'equipementId' });
  const jour = String(maintenant || todayISO()).slice(0, 10);
  if (!isoValide(s.date)) return fail('Date du relevé invalide.', { champ: 'date' }); if (s.date > jour) return fail('Date du relevé dans le futur.', { champ: 'date' });
  if (!Array.isArray(db.compteursReleves)) db.compteursReleves = []; const x0 = id ? db.compteursReleves.find((y) => y && y.id === id) : null; if (id && !x0) return fail('Relevé introuvable.');
  const c = maintReleveControle(db, e.id, s, id ? { source: 'releve', id } : null); if (c) return fail(c.msg, { champ: c.champ });
  const it = { equipementId: e.id, date: s.date, valeur: num(s.valeur), notes: String(s.notes || '').trim().slice(0, 200) };
  const x = x0 || { id: nid(db, 'cr') }; Object.assign(x, it); if (s.raz) x.raz = true; else delete x.raz;
  if (!x0) { x.par = uid || ''; x.le = maintenant || new Date().toISOString(); db.compteursReleves.push(x); } else { x.maj = maintenant || new Date().toISOString(); }
  return okr({ id: x.id });
}
function compteurReleveDelete(db, id) { if (!compteursReleves(db).some((x) => x && x.id === id)) return fail('Relevé introuvable.'); db.compteursReleves = db.compteursReleves.filter((x) => x && x.id !== id); return okr(); }
// valeur comptée depuis une date : dernier cumul − cumul du dernier relevé à cette date (sinon le premier relevé)
function maintCompteurDepuis(L, depuis, jusqua) {
  const A = L.filter((x) => !jusqua || x.date <= jusqua); if (!A.length) return { fait: 0, dernier: null }; const d = A[A.length - 1];
  const b = (depuis ? A.filter((x) => x.date <= depuis).pop() : null) || A[0]; return { fait: Math.max(0, d.cumul - b.cumul), dernier: d };
}
// matériel à compteur dont le dernier relevé est trop ancien → [{ e, dernier, jours }]
function maintCompteursARelever(db, today) {
  const t = today || todayISO();
  return ((db.lists && db.lists.equipements) || []).filter((e) => e && equipActif(e) && e.etat !== 'arret' && equipCompteur(e)).map((e) => { const c = equipCompteur(e); if (!c.rappelJours) return null; const d = maintReleves(db, e.id).filter((x) => x.date <= t).pop() || null; const j = d ? daysBetween(d.date, t) : null; return !d || j >= c.rappelJours ? { e, dernier: d, jours: j } : null; }).filter(Boolean);
}

/* ---------- moments du chai ---------- */
// dates prévues d'une campagne de tirage, de dégorgement ou de mise : chantiers, opérations à réaliser
function maintDatesPrevues(db, moment) {
  const ch = moment === 'avantTirage' ? db.chantiersTirage : moment === 'avantMise' ? db.chantiersMise : [];
  const estM = (p) => (p.sousType || (p.f && p.f.sousType)) === 'mise_bouteille';
  const pv = (db.previsions || []).filter((p) => p && (p.statut || 'prevue') === 'prevue' && isoOK(p.date) && !p.sansDate && (moment === 'avantTirage' ? p.type === 'tirage' && !estM(p) : moment === 'avantMise' ? p.type === 'tirage' && estM(p) : p.type === 'degorgement'));
  return uniq([...(ch || []).filter((c) => c && isoOK(c.dateDebut)).map((c) => c.dateDebut), ...pv.map((p) => p.date)]).sort();
}
// → { etat: ok | bientot | retard, echeance, ref } pour un moment, d'après la dernière intervention de la ligne
function maintMomentEtat(db, moment, derniere, t, jours) {
  const D0 = planDepuis(db, t);
  if (moment === 'apresVendanges' || moment === 'apresTirage') {
    const L = moment === 'apresVendanges' ? (jours || hygJoursVendange(db)) : uniq((db.ops || []).filter((o) => o && o.type === 'tirage' && !estMise(o) && isoOK(o.date)).map((o) => o.date)).sort();
    const d = L.filter((x) => x <= t).pop(); const [calme, retard] = moment === 'apresVendanges' ? [5, 60] : [3, 30];
    if (!d || d < D0 || (derniere && derniere >= d) || daysBetween(d, t) < calme || daysBetween(d, t) > 300) return { etat: 'ok', echeance: '', ref: '' };
    const ech = addDays(d, retard); return { etat: t > ech ? 'retard' : 'bientot', echeance: ech, ref: d };
  }
  // avant … : la prochaine date prévue ; faite si une intervention date de moins de trois mois avant elle
  const d = maintDatesPrevues(db, moment).find((x) => x >= t); if (!d || daysBetween(t, d) > MAINT_MOMENT_AVANT || (derniere && derniere >= addDays(d, -90))) return { etat: 'ok', echeance: '', ref: '' };
  return { etat: daysBetween(t, d) < 1 ? 'retard' : 'bientot', echeance: d, ref: d };
}

/* ---------- état d'une ligne : la première échéance atteinte ---------- */
const MAINT_ETAT_RANG = { retard: 0, bientot: 1, inconnue: 2, ok: 3 };
const maintPire = (A) => A.filter(Boolean).reduce((a, b) => (a == null || MAINT_ETAT_RANG[b] < MAINT_ETAT_RANG[a] ? b : a), null);
// dernière intervention de la ligne sur un matériel précis (celles sans matériel précisé comptent pour tous)
const maintDerniereSur = (S, e, equipId) => { const m = S.interventions.find((x) => !x.equipementId || x.equipementId === equipId); return m ? m.date : isoOK(e.derniere) ? e.derniere : ''; };
// S = état calendaire (maintEtat d'avant) → états des autres échéances [{ d, equipementId?, fait, seuil, pct, etat, depuis, echeance?, dernier? }]
function maintDeclEtats(db, e, S, t, ctx) {
  const D = maintDecl(e); const out = []; if (!D.length) return out; const EQ = (db.lists && db.lists.equipements) || [];
  const M = maintEquipements(db, e).map((c) => EQ.find((x) => x && x.id === c.id)).filter((x) => x && equipActif(x));
  D.forEach((d, i) => {
    if (d.type === 'moment') { const m = maintMomentEtat(db, d.moment, S.derniere, t, ctx && ctx.jours); out.push({ d, i, ...m }); return; }
    if (d.type !== 'usage' && d.type !== 'compteur') return;
    M.forEach((x) => {
      const depuis = maintDerniereSur(S, e, x.id); let fait = 0; let dernier = null;
      if (d.type === 'usage') fait = maintUsageDepuis(maintUsages(db), x.id, d.mesure, depuis, t);
      else { if (!equipCompteur(x)) return; const c = maintCompteurDepuis(maintReleves(db, x.id), depuis, t); fait = c.fait; dernier = c.dernier; }
      const pct = d.seuil > 0 ? fait / d.seuil : 0; out.push({ d, i, equipementId: x.id, fait, seuil: d.seuil, pct, depuis, dernier, etat: pct >= 1 ? 'retard' : pct >= MAINT_PREVU_PCT ? 'bientot' : 'ok' });
    });
  });
  return out;
}
// unités des progressions : « 820 / 1 000 h »
function maintProgresTexte(db, p) {
  const u = p.d.type === 'compteur' ? ((equipCompteur(((db.lists && db.lists.equipements) || []).find((x) => x && x.id === p.equipementId)) || {}).unite || 'h') : (MAINT_MESURES.find((m) => m[0] === p.d.mesure) || ['', '', ''])[2];
  return `${fmt(p.fait, 0)} / ${fmt(p.seuil, 0)}${u ? ` ${u}` : ''}`;
}
// tâches d'une ligne : une seule par ligne (calendrier ou moment), sinon une par matériel qui atteint son seuil
function maintLigneTaches(db, e, s, t) {
  const out = []; const typ = hygLib(MAINT_TYPES, e.type); const NC = num((e.delais || {}).nonConforme); const nc = e.delais && e.delais.nonConforme != null;
  const cal = maintCalendaire(e) && s.echeance && (s.calendrier === 'retard' || s.calendrier === 'bientot') ? s.calendrier : '';
  const dues = (s.decl || []).filter((p) => p.etat === 'retard' || p.etat === 'bientot'); const enRetard = dues.some((p) => p.etat === 'retard');
  if (cal === 'retard' || (cal && !enRetard)) {
    out.push({ origine: 'maintenance', cle: `pm:${e.id}:${s.echeance}`, entreeId: e.id, etat: cal === 'retard' ? (nc && t > addDays(s.echeance, NC) ? 'nonconforme' : 'retard') : 'afaire', date: s.derniere, echeance: s.echeance, libelle: e.libelle, msg: cal === 'retard' ? `${e.libelle} — maintenance en retard (${typ}, échéance le ${fmtDate(s.echeance)}).` : `${e.libelle} — maintenance à prévoir (${typ}, échéance le ${fmtDate(s.echeance)}).` });
    return out;
  }
  const retenues = enRetard ? dues.filter((p) => p.etat === 'retard') : dues; const mo = retenues.find((p) => p.d.type === 'moment');
  if (mo) { out.push({ origine: 'maintenance', cle: `pm:${e.id}:m:${mo.d.moment}:${mo.ref}`, entreeId: e.id, etat: mo.etat === 'retard' ? 'retard' : 'afaire', date: s.derniere, echeance: mo.echeance, libelle: e.libelle, msg: `${e.libelle} — maintenance à faire : ${maintDeclTexte(mo.d)}.` }); return out; }
  const parEq = {}; retenues.forEach((p) => { if (!parEq[p.equipementId] || p.pct > parEq[p.equipementId].pct) parEq[p.equipementId] = p; });
  Object.keys(parEq).forEach((id) => { const p = parEq[id]; const nom = lbl(db, 'equipements', id); const pr = maintProgresTexte(db, p); const quoi = p.d.type === 'compteur' ? 'au compteur' : (MAINT_MESURES.find((m) => m[0] === p.d.mesure) || ['', ''])[1].toLowerCase();
    out.push({ origine: 'maintenance', cle: `pm:${e.id}:u:${id}:${p.d.type === 'compteur' ? 'compteur' : p.d.mesure}:${p.depuis || 'debut'}`, entreeId: e.id, equipementId: id, etat: p.etat === 'retard' ? 'retard' : 'afaire', date: p.depuis, libelle: nom, msg: p.etat === 'retard' ? `${nom} — maintenance à faire (${e.libelle}) : ${pr}, ${quoi}.` : `${nom} — maintenance à prévoir (${e.libelle}) : ${pr}, ${quoi}.` }); });
  return out;
}

/* ---------- remise en service et nettoyage après une intervention ---------- */
const maintRemiseActive = (m) => !!(m && m.statut !== 'ouverte' && m.remise && m.remise.statut);
const maintRemiseAttendue = (m) => maintRemiseActive(m) && m.remise.statut !== 'faite';
// contrôle resté à faire, sauf si le même matériel a été remis en service depuis (contrôle d'une autre intervention)
const maintRemiseDue = (db, m) => maintRemiseAttendue(m) && !(db.maintenance || []).some((x) => x && x !== m && maintRemiseActive(x) && x.remise.statut === 'faite' && x.remise.date >= m.date && (m.equipementId ? maintConcerne(db, x, m.equipementId) : !x.equipementId && x.entreeId && x.entreeId === m.entreeId));
const maintRemisePoints = (db, m) => { const L = hygListeItems(db, 'maintRemise').filter((x) => !x.masque).map((x) => ({ id: x.id, label: x.label })); const V = {}; ((m && m.remise && m.remise.points) || []).forEach((p) => { if (p && p.id) V[p.id] = p; }); return [...L.map((x) => ({ ...x, v: (V[x.id] || {}).v || '' })), ...Object.values(V).filter((p) => p.v && !L.some((x) => x.id === p.id))]; };
// contrôle saisi → { v } ou { msg, champ } ; statut « faite » : chaque point fait ou sans objet, et la personne qui libère
function maintRemiseNorm(db, r, m) {
  if (!r) return { v: null }; const P = maintRemisePoints(db, { remise: r }).map((p) => ({ id: p.id, label: String(p.label || p.id).slice(0, 120), v: MAINT_REMISE_VALEURS.some((x) => x[0] === p.v) ? p.v : '' }));
  const faite = r.statut === 'faite'; const par = String(r.par || '').trim().slice(0, 120); const date = isoValide(r.date) ? r.date : '';
  if (faite) {
    if (P.some((p) => !p.v)) return { msg: 'Répondez à chaque point du contrôle (fait ou sans objet).', champ: 'remise.points' };
    if (!par) return { msg: 'Indiquez qui remet le matériel en service.', champ: 'remise.par' };
    if (!date) return { msg: 'Date de remise en service invalide.', champ: 'remise.date' };
    if (m && isoOK(m.date) && date < m.date) return { msg: 'La remise en service ne peut pas précéder l’intervention.', champ: 'remise.date' };
  }
  return { v: { statut: faite ? 'faite' : 'attendue', points: P.filter((p) => p.v), par: faite ? par : '', date: faite ? date : '', observations: String(r.observations || '').trim().slice(0, 400) } };
}
function maintRemiseSave(db, id, r) {
  const m = (db.maintenance || []).find((x) => x && x.id === id); if (!m) return fail('Intervention introuvable.'); if (m.statut === 'ouverte') return fail('Panne en cours : enregistrez d’abord la réparation.');
  const x = maintRemiseNorm(db, { ...r }, m); if (x.msg) return fail(x.msg, { champ: x.champ }); m.remise = x.v; return okr({ id });
}
// matériel concerné par une intervention : identifiants
const maintConcerne = (db, m, equipId) => (m.equipementId ? m.equipementId === equipId : maintMaterielDe(db, m).some((x) => x.id === equipId));
// remise en service proposée d'office : matériel en contact avec le moût ou le vin
const maintRemiseProposee = (db, s) => maintMaterielDe(db, s).some((e) => equipContactVin(e) === 'oui');
// une règle du plan de nettoyage demande déjà un nettoyage après une intervention sur ce matériel
function maintNettoyagePrevu(db, s) {
  const ids = maintMaterielDe(db, s).map((e) => e.id); if (!ids.length) return false;
  return planNettoyage(db).some((e) => e && e.actif !== false && e.enregistrer !== false && hygFrequences(e).some((f0) => hygFreqsCalcul(db, f0).some(({ f }) => f.type === 'regleMaintenance')) && hygCibles(db, e.cible).some((c) => c.type === 'equipement' && ids.includes(c.id)));
}
const maintNettoyageAction = (db) => { const L = ((db.lists && db.lists.actionsHygiene) || []).filter((a) => a && !a.masque); return (L.find((a) => a.id === 'nettoyage') || L[0] || {}).id || ''; };
// matériel non libéré à une date → { motif: 'panne' | 'horsService' | 'controle' | 'arret', texte, interventionId } ou null ; jamais un refus
const EQUIP_NON_LIBERE = { panne: 'panne en cours', horsService: 'hors service', controle: 'contrôle à faire', arret: 'à l’arrêt' };
function equipNonLibere(db, id, date) {
  const e = ((db.lists && db.lists.equipements) || []).find((x) => x && x.id === id); if (!e) return null; const d = isoOK(date) ? date : todayISO();
  const L = (db.maintenance || []).filter((m) => m && isoOK(m.date) && m.date <= d && (m.equipementId === id || (!m.equipementId && m.entreeId && maintConcerne(db, m, id)))).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const p = L.find((m) => m.statut === 'ouverte'); if (p) return { motif: 'panne', texte: EQUIP_NON_LIBERE.panne, interventionId: p.id };
  const c = L.find((m) => maintRemiseDue(db, m) || (maintRemiseActive(m) && m.remise.statut === 'faite' && isoOK(m.remise.date) && m.remise.date > d)); if (c) return { motif: 'controle', texte: EQUIP_NON_LIBERE.controle, interventionId: c.id };
  if (L[0] && L[0].resultat === 'hors_service') return { motif: 'horsService', texte: EQUIP_NON_LIBERE.horsService, interventionId: L[0].id };
  return e.etat === 'arret' ? { motif: 'arret', texte: EQUIP_NON_LIBERE.arret } : null;
}
// alertes d'une opération en cours de saisie (matériel choisi) → [{ id, texte, msg }]
const equipNonLibereAlertes = (db, ids, date) => uniq((ids || []).filter(Boolean)).map((id) => { const x = equipNonLibere(db, id, date); return x ? { id, ...x, msg: `${lbl(db, 'equipements', id)} — ${x.texte} : vérifiez qu’il peut servir.` } : null; }).filter(Boolean);
// nettoyages à faire après une intervention → tâches d'hygiène, jusqu'à l'entrée au journal
function maintNettoyageTaches(db, today) {
  const t = today || todayISO(); if (!planHygieneActif(db)) return []; const M = (db.maintenance || []).filter((m) => m && m.statut !== 'ouverte' && m.nettoyage && m.nettoyage.actionId && isoOK(m.date) && m.date <= t); if (!M.length) return [];
  const I = hygIndex(db); const out = [];
  M.forEach((m) => maintMaterielDe(db, m).filter((e) => equipActif(e) && (m.equipementId || equipContactVin(e) === 'oui')).forEach((e) => { const k = `equipement:${e.id}`; if (hygFait(I, k, m.nettoyage.actionId, m.date)) return;
    out.push({ origine: 'nettoyage', cle: `mtn:${m.id}:${e.id}`, entreeId: 'maintenance', cible: { type: 'equipement', id: e.id }, actionId: m.nettoyage.actionId, etat: t > addDays(m.date, 1) ? 'retard' : 'afaire', date: m.date, echeance: m.date, typo: 'evenementielle', msg: `${e.label} — ${actionNom(db, m.nettoyage.actionId)} à faire après l’intervention du ${fmtDate(m.date)}.` }); }));
  return out;
}
// contrôles de remise en service attendus, compteurs à relever
function maintSuiviTaches(db, today) {
  const t = today || todayISO(); const out = [];
  (db.maintenance || []).filter((m) => maintRemiseDue(db, m) && isoOK(m.date) && m.date <= t).forEach((m) => { const e = planMaintenance(db).find((x) => x && x.id === m.entreeId); const nom = m.equipementId ? lbl(db, 'equipements', m.equipementId) : (e && e.libelle) || m.libelle || 'Matériel';
    if (m.equipementId && !equipActif(((db.lists && db.lists.equipements) || []).find((x) => x && x.id === m.equipementId))) return;
    out.push({ origine: 'maintenance', cle: `pm:remise:${m.id}`, remiseId: m.id, entreeId: m.entreeId || '', equipementId: m.equipementId || '', etat: daysBetween(m.date, t) > 2 ? 'retard' : 'afaire', date: m.date, libelle: nom, msg: `${nom} — contrôle de remise en service à faire (intervention du ${fmtDate(m.date)}).` }); });
  maintCompteursARelever(db, t).forEach(({ e, dernier }) => out.push({ origine: 'maintenance', cle: `pm:compteur:${e.id}:${dernier ? dernier.date : 'jamais'}`, compteurId: e.id, equipementId: e.id, entreeId: '', etat: 'afaire', date: dernier ? dernier.date : '', libelle: e.label, msg: dernier ? `${e.label} — compteur à relever (dernier relevé le ${fmtDate(dernier.date)}).` : `${e.label} — compteur à relever (aucun relevé).` }));
  return out;
}

/* ---------- produits prévus sur une ligne ---------- */
function maintProduitsPrevusNorm(db, A, avant) {
  const L = []; const X = (Array.isArray(A) ? A : []).filter((p) => p && p.produitId).slice(0, MAINT_PRODUITS_MAX);
  for (let i = 0; i < X.length; i += 1) { const p = X[i]; if (!maintProdDef(db, p.produitId) && !(avant || []).some((y) => y && y.produitId === p.produitId)) return { msg: 'Produit de maintenance introuvable.', champ: `produits.${i}.produitId` };
    if (L.some((y) => y.produitId === p.produitId)) return { msg: 'Ce produit est déjà sur la ligne.', champ: `produits.${i}.produitId` };
    if (p.qty !== '' && p.qty != null && !(hasNum(p.qty) && num(p.qty) > 0)) return { msg: 'Quantité : nombre positif attendu.', champ: `produits.${i}.qty` };
    L.push({ produitId: p.produitId, ...(hasNum(p.qty) ? { qty: num(p.qty) } : {}) }); }
  return { L };
}
const maintProduitLignes = (db, pid) => planMaintenance(db).filter((e) => e && Array.isArray(e.produits) && e.produits.some((p) => p && p.produitId === pid));
// préparation d'une intervention depuis une ligne ou une tâche (formulaire) : matériel, intervenant, travaux et produits prévus
function maintPresetTache(db, x) {
  const e = planMaintenance(db).find((y) => y && y.id === (x && x.entreeId)); const M = e ? maintMaterielDe(db, { entreeId: e.id }) : [];
  return { entreeId: e ? e.id : '', equipementId: (x && x.equipementId) || (M.length === 1 ? M[0].id : ''), type: (e && e.type) || 'preventive' };
}

/* ---------- calendrier de l'année (12 mois) ---------- */
const MAINT_CAL_FORMES = [['frise', 'Frise (une ligne par matériel suivi)'], ['agenda', 'Agenda (liste par mois)']];
// → { mois ['AAAA-MM'], lignes [{ id, libelle, type, evts [{ date, mois, etat: retard | prevu, quoi, n }] }], sans [lignes sans date prévisible] }
// chaque intervention est supposée faite à son échéance ; usage et compteur ne se datent pas à l'avance
function maintCalendrier(db, o) {
  const t = (o && o.aujourdhui) || todayISO(); const type = (o && o.type) || ''; const mois = []; const [a, m] = t.split('-').map(Number);
  for (let k = 0; k < 12; k += 1) { const x = a * 12 + (m - 1) + k; mois.push(`${Math.floor(x / 12)}-${pad((x % 12) + 1)}`); } const fin = `${mois[11]}-31`;
  const lignes = []; const sans = []; const P = planHygieneActif(db) ? planMaintenance(db) : [];
  P.filter((e) => e && e.actif !== false && maintAlertesActives(e) && !maintLigneHorsService(db, e) && (!type || e.type === type)).forEach((e) => {
    const s = maintEtat(db, e, t); const E = []; const add = (date, quoi, etat) => { const d = date < t ? t : date; if (d > fin) return; const mo = d.slice(0, 7); const y = E.find((z) => z.mois === mo && z.quoi === quoi); if (y) { y.n += 1; return; } E.push({ date, mois: mo, etat: etat || 'prevu', quoi, n: 1 }); };
    // usage ou compteur déjà atteint : l'intervention se fait maintenant, la fréquence repart d'aujourd'hui
    const maintenantDue = (s.decl || []).some((x) => x.equipementId && x.etat === 'retard') && s.echeance >= t;
    if (maintCalendaire(e) && s.echeance) { let d = maintenantDue ? maintAjout(t, e.frequence) : s.echeance; let g = 0; while (d <= fin && g < 400) { add(d, 'echeance', d < t ? 'retard' : 'prevu'); d = maintAjout(d < t ? t : d, e.frequence); g += 1; } }
    if (e.avantVendanges) { const an = Number(t.slice(0, 4)); [`${an}-08-01`, `${an + 1}-08-01`].filter((d) => d >= t).forEach((d) => add(d, 'avantVendanges')); }
    maintDecl(e).filter((d) => d.type === 'moment').forEach((d) => { if (/^avant/.test(d.moment)) maintDatesPrevues(db, d.moment).filter((x) => x >= t).forEach((x) => add(addDays(x, -7), d.moment)); else { const x = (s.decl || []).find((y) => y.d === d); if (x && x.echeance) add(x.echeance, d.moment, x.etat === 'retard' ? 'retard' : 'prevu'); } });
    (s.decl || []).filter((x) => x.equipementId && x.etat !== 'ok').forEach((x) => add(t, x.d.type === 'compteur' ? 'compteur' : 'usage', x.etat === 'retard' ? 'retard' : 'prevu'));
    const l = { id: e.id, libelle: e.libelle, type: e.type, evts: E.sort((x, y) => (x.date < y.date ? -1 : 1)) }; (E.length ? lignes : sans).push(l);
  });
  if (!type) ((db.lists && db.lists.equipements) || []).filter((x) => x && equipActif(x) && x.etat !== 'arret').forEach((x) => { const v = equipVerif(x, t); if (!v.valideJusquau || v.valideJusquau > fin) return; const d = v.valideJusquau < t ? t : v.valideJusquau; lignes.push({ id: `v:${x.id}`, libelle: x.label, type: 'verif', evts: [{ date: v.valideJusquau, mois: d.slice(0, 7), etat: v.valideJusquau < t ? 'retard' : 'prevu', quoi: 'verif', n: 1 }] }); });
  return { mois, fin, lignes, sans };
}
const MAINT_CAL_QUOI = { echeance: 'Échéance', avantVendanges: 'Avant les vendanges', usage: 'Usage atteint', compteur: 'Compteur atteint', verif: 'Vérification périodique' };
const maintCalQuoi = (q) => MAINT_CAL_QUOI[q] || (MAINT_MOMENTS.find((m) => m[0] === q) || ['', q])[1];
