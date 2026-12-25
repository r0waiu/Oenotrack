/* ============ MA JOURNÉE : « VU », ÉCARTÉS, REMETTRE, NOUVELLES RUBRIQUES, LIEUX (0.178.0-alpha.1) ============
   Choix validés le 24/12/2026 : « Vu » cache une ligne sans demander de raison « jusqu'à la prochaine échéance » (qui et quand sont gardés) ;
   quatre rubriques de plus, chacune désactivable dans les seuils : échantillons à envoyer, résultats du laboratoire attendus depuis trop
   longtemps, stock des produits d'hygiène, certificats NSF ; aucun rappel d'ouillage pour l'inox.
   Marques : db.journeeEcartes = [{ id: clé de la ligne, le: jour, par, motif, quand, vu?: true, jusqua?: jour où elle revient ('' = tant que
   la ligne ne change pas), sig?: état de la ligne au moment de la marque, objet?: ce que la ligne désignait, sorte? }].
   Une ligne marquée revient : au jour dit ; sinon, relevé ou ouillage, à l'intervalle du seuil (0.128) ; sinon quand son état change (date
   d'une opération prévue, état du stock ou du certificat) ou que sa clé change (échéance suivante d'une tâche).
   Une non-conformité ne se marque jamais « vu » : elle demande une raison (« Écarter… ») ; une tâche vue qui devient non conforme revient. */
const JOURNEE_VU_SANS_DATE_JOURS = 7;
const JOURNEE_VERIF_JOURS = 30;
const JOURNEE_ECARTS_JOURS = 60;
const JOURNEE_PEREMPTION_JOURS = 30;
const journeeMarques = (db) => new Map((Array.isArray(db && db.journeeEcartes) ? db.journeeEcartes : []).filter((x) => x && x.id && isoOK(x.le)).map((x) => [x.id, x]));
// état d'une ligne qui la fait revenir quand il change
function journeeSig(l) {
  if (!l) return ''; if (l.sorte === 'prevision' || l.sorte === 'groupe' || l.sorte === 'retour') return l.date || '';
  if (l.sorte === 'stock') return [l.negatif ? 'negatif' : '', l.bas ? 'bas' : '', ...(l.perimes || []).map((x) => `p:${x}`), ...(l.bientot || []).map((x) => `b:${x}`)].filter(Boolean).join('|');
  if (l.sorte === 'nsf') return `${l.etat}|${l.prochaine || ''}`; return '';
}
// M : journeeMarques(db) ; intervalle : jours d'un relevé ou d'un ouillage (marques d'avant la 0.178 comprises)
function journeeMarquee(M, l, jour, intervalle) {
  const m = l && M.get(l.cle); if (!m || m.le > jour) return false;
  if (l.sorte === 'tache' && m.vu && l.tache && l.tache.etat === 'nonconforme') return false;
  if (m.sig && m.sig !== journeeSig(l)) return false;
  if (isoOK(m.jusqua)) return jour < m.jusqua;
  return intervalle ? joursEntre(m.le, jour) < intervalle : true;
}
// tâches d'hygiène et de maintenance qui restent à montrer (« À faire » de l'Hygiène et des Équipements, pastilles)
function tachesNonVues(db, T, jour) {
  const M = journeeMarques(db); if (!M.size) return T || []; const j = jour || todayISO();
  return (T || []).filter((x) => !journeeMarquee(M, { cle: `t:${x.cle}`, sorte: 'tache', tache: x }, j));
}

/* ---------- rubriques nouvelles ---------- */
function journeeAEnvoyer(db, jour) {
  return echantillons(db).filter((e) => echStatut(db, e) === 'preleve' && isoOK(e.date) && e.date <= jour).map((e) => { const age = joursEntre(e.date, jour);
    return { cle: `ec:${e.id}`, sorte: 'echantillon', echId: e.id, date: e.date, age, tone: age > 2 ? 'warn' : 'info', tri: e.date }; }).sort(journeeTri);
}
function journeeResultats(db, jour, S) {
  return echantillons(db).filter((e) => echStatut(db, e) === 'envoye').map((e) => { const d = isoOK(e.envoyeLe) ? e.envoyeLe : e.date; const age = isoOK(d) ? joursEntre(d, jour) : 0;
    return { cle: `er:${e.id}`, sorte: 'resultat', echId: e.id, date: d, age, tone: age >= 2 * S.resultatsJours ? 'warn' : 'info', tri: d }; }).filter((l) => l.age >= S.resultatsJours).sort(journeeTri);
}
// produits d'hygiène au stock suivi : stock négatif, bas, lot périmé ou bientôt périmé encore en stock
function journeeStock(db, jour) {
  const T = new Map(hygStockATraiter(db, jour).map((x) => [x.p.id, x])); const lim = addDays(jour, JOURNEE_PEREMPTION_JOURS); const out = [];
  hygListe(db).filter((p) => hygSuivi(p) && !p.archive && hygMouvements(db, p.id).length).forEach((p) => {
    const x = T.get(p.id); const L = hygLotsSuivis(db, p.id).filter((y) => y.restant > 0.0005 && isoOK(y.peremption));
    const perimes = L.filter((y) => y.peremption < jour).map((y) => y.numLot).sort(); const bientot = L.filter((y) => y.peremption >= jour && y.peremption <= lim).map((y) => y.numLot).sort();
    if (!x && !bientot.length) return; const o = { negatif: !!(x && x.negatif), bas: !!(x && x.bas), perimes, bientot };
    out.push({ cle: `hs:${p.id}`, sorte: 'stock', produitId: p.id, stock: x ? x.stock : hygStock(db, p.id), ...o, tone: o.negatif || perimes.length ? 'bad' : o.bas ? 'warn' : 'info', tri: norm(p.nom || '') });
  });
  return out.sort(journeeTri);
}
const journeeNsf = (db, jour) => nsfATraiter(db, jour).map(({ p, e }) => ({ cle: `ns:${p.id}`, sorte: 'nsf', produitId: p.id, etat: e.k, prochaine: e.prochaine || '', texte: e.label, tone: e.k === 'absent' ? 'bad' : 'warn', tri: norm(p.nom || '') })).sort(journeeTri);

/* ---------- ce que désigne une ligne (gardé avec la marque, imprimé) ---------- */
function journeeObjet(db, R, l) {
  if (!l) return ''; const RR = R || getR(db); const lots = (ids) => (ids || []).map((id) => (RR.lots[id] || {}).code).filter(Boolean).join(', ');
  if (l.sorte === 'tache') return String((l.tache && l.tache.msg) || '').slice(0, 300);
  if (l.sorte === 'prevision' || l.sorte === 'groupe') { const p = (db.previsions || []).find((x) => x && x.id === (l.prevId || (l.prevIds || [])[0])); return p ? `${opNom(p)}${l.sorte === 'groupe' ? ` (${l.prevIds.length})` : p.resume ? ` — ${p.resume}` : ''}`.slice(0, 300) : ''; }
  if (l.sorte === 'retour') { const x = mpDe(db, l.pretId); return x ? [mpNom(db, x), mpTiers(db, x)].filter(Boolean).join(' · ') : ''; } // 0.199.0-alpha.1
  if (l.sorte === 'releve' || l.sorte === 'ouillage') return [contName(db, l.contId), lots(l.lotId ? [l.lotId] : l.lotIds)].filter(Boolean).join(' · ');
  if (l.sorte === 'echantillon' || l.sorte === 'resultat') { const e = echDe(db, l.echId); return e ? `${e.code} · ${echCibleTexte(db, RR, e)}` : ''; }
  if (l.sorte === 'stock') { const p = hygDef(db, l.produitId); return p ? p.nom : ''; } if (l.sorte === 'nsf') { const p = maintProdDef(db, l.produitId); return p ? p.nom : ''; }
  return '';
}

/* ---------- « Vu » : jusqu'à la prochaine échéance ---------- */
const journeeVoyable = (l) => !!l && !(l.sorte === 'tache' && (!l.tache || l.tache.etat === 'nonconforme'));
// prochaine échéance de chaque ligne → Map clé → jour | '' (pas de date : jusqu'à ce que la ligne change)
function journeeProchaines(db, L, jour) {
  const M = new Map(); const S = suiviSeuils(db); const net = [];
  (L || []).forEach((l) => {
    if (l.sorte === 'releve') M.set(l.cle, addDays(jour, S.releveJours)); else if (l.sorte === 'ouillage') M.set(l.cle, addDays(jour, S.ouillageJours));
    else if (l.sorte === 'echantillon' || l.sorte === 'resultat') M.set(l.cle, addDays(jour, S.resultatsJours));
    else if (l.sorte === 'retour') M.set(l.cle, addDays(jour, JOURNEE_VU_SANS_DATE_JOURS));
    else if (l.sorte === 'tache') { const x = l.tache; if (x.origine === 'nettoyage') { M.set(l.cle, ''); if (x.cible && (x.typo === 'calendaire' || x.regleId)) net.push(l); } else M.set(l.cle, journeeProchaineMaint(db, x, jour)); }
    else M.set(l.cle, '');
  });
  // plan de nettoyage : la même tâche, supposée faite aujourd'hui, retombe au jour simulé (56 jours, puis 400 pour les plus espacées)
  const simule = (R0, jours) => { if (!R0.length) return R0; const ids = new Set(R0.map((l) => l.tache.entreeId)); const faits = R0.map((l, i) => ({ id: `vu${i}`, date: jour, cibleType: l.tache.cible.type, cibleId: l.tache.cible.id, actionId: l.tache.actionId, simule: true }));
    const T = hygSimuler({ ...db, hygiene: [...(db.hygiene || []), ...faits] }, { debut: addDays(jour, 1), fin: addDays(jour, jours), lignes: planNettoyage(db).filter((e) => e && ids.has(e.id)), aujourdhui: jour });
    return R0.filter((l) => { const n = T.find((t) => t.entreeId === l.tache.entreeId && t.cible && t.cible.type === l.tache.cible.type && t.cible.id === l.tache.cible.id && t.cle !== l.tache.cle); if (n) M.set(l.cle, n.jour); return !n; }); };
  simule(simule(net, HYG_SIM_JOURS), HYG_SIM_MAX_JOURS); return M;
}
function journeeProchaineMaint(db, x, jour) {
  const k = String(x.cle || ''); const E = ((db.lists && db.lists.equipements) || []);
  if (x.origine === 'verif' || k.startsWith('pm:vignette:')) { const d = k.slice(-10); return isoOK(d) && d >= jour ? addDays(d, 1) : addDays(jour, JOURNEE_VERIF_JOURS); }
  if (x.interventionId || x.remiseId) return addDays(jour, JOURNEE_VU_SANS_DATE_JOURS);
  if (x.compteurId) { const e = E.find((y) => y && y.id === x.compteurId); const c = e && equipCompteur(e); return addDays(jour, (c && num(c.rappelJours)) || JOURNEE_VU_SANS_DATE_JOURS); }
  const e = planMaintenance(db).find((y) => y && y.id === x.entreeId);
  if (e && isoOK(x.echeance) && k === `pm:${e.id}:${x.echeance}` && e.frequence && num(e.frequence.n) > 0) { let d = x.echeance; for (let i = 0; i < 400 && d <= jour; i += 1) d = maintAjout(d, e.frequence); return d > jour ? d : ''; }
  return '';
}
function journeeMarquer(db, m) {
  if (!Array.isArray(db.journeeEcartes)) db.journeeEcartes = []; const i = db.journeeEcartes.findIndex((x) => x && x.id === m.id);
  const net = (o) => { ['vu', 'jusqua', 'sig', 'motif'].forEach((k) => { if (o[k] === undefined || o[k] === '') delete o[k]; }); return o; };
  if (i >= 0) db.journeeEcartes[i] = net({ ...db.journeeEcartes[i], vu: undefined, jusqua: undefined, sig: undefined, motif: undefined, ...m }); else db.journeeEcartes.push(net({ ...m }));
  if (db.journeeEcartes.length > JOURNEE_ECARTES_MAX) db.journeeEcartes = [...db.journeeEcartes].sort((a, b) => String(b.le || '').localeCompare(String(a.le || ''))).slice(0, JOURNEE_ECARTES_MAX);
}
// lignes de « Ma journée » pour ces clés, ou tâches montrées ailleurs (Hygiène › À faire) : clé « t:… » reconstruite depuis les plans
function journeeLignesDe(db, cles, o) {
  const K = new Set((Array.isArray(cles) ? cles : [cles]).filter(Boolean).map(String)); const jour = o.jour || todayISO();
  if (o.taches) return [...planTachesMemo(db, jour), ...equipAlertes(db, jour)].filter((x) => x && K.has(`t:${x.cle}`)).map((x) => ({ cle: `t:${x.cle}`, sorte: 'tache', tache: x }));
  return maJournee(db, getR(db), { aujourdhui: jour, voir: o.voir }).sections.flatMap((s) => s.lignes).filter((l) => K.has(l.cle));
}
// o = { par, jour, maintenant, voir, taches (clés de tâches, hors de « Ma journée ») }
function journeeVoir(db, cles, o) {
  const opt = o || {}; const jour = opt.jour || todayISO(); if (!(Array.isArray(cles) ? cles : [cles]).filter(Boolean).length) return fail('Cochez au moins une ligne.');
  const T = journeeLignesDe(db, cles, opt); const L = T.filter(journeeVoyable);
  if (!L.length) return fail(T.length ? 'Une non-conformité demande une raison : utilisez « Écarter… » ou « Clôturer… ».' : 'Ces lignes ne sont plus dans « Ma journée ».');
  const P = journeeProchaines(db, L, jour); const R = getR(db); const quand = opt.maintenant || new Date().toISOString();
  L.forEach((l) => journeeMarquer(db, { id: l.cle, le: jour, par: opt.par || '', quand, vu: true, jusqua: P.get(l.cle) || '', sig: journeeSig(l), objet: journeeObjet(db, R, l), sorte: l.sorte }));
  planTachesOublier(db); return okr({ n: L.length, refus: T.length - L.length });
}

/* ---------- « Écartés et vus », remettre ---------- */
// → [{ cle, genre: 'vu' | 'ecarte', sorte, objet, par, le, quand, motif, jusqua, source: 'marque' | 'acquit' | 'prevision', actif }] du plus récent au plus ancien
function journeeEcartsListe(db, aujourdhui) {
  const jour = aujourdhui || todayISO(); const S = suiviSeuils(db); const lim = addDays(jour, -JOURNEE_ECARTS_JOURS); const R = getR(db); const out = [];
  const genre = { fr: 'releve', ou: 'ouillage', ec: 'echantillon', er: 'resultat', hs: 'stock', ns: 'nsf', rt: 'retour', t: 'tache', p: 'prevision', pg: 'groupe' };
  journeeMarques(db).forEach((m) => {
    const k = m.id.split(':')[0]; const sorte = m.sorte || genre[k] || ''; const it = k === 'fr' ? S.releveJours : k === 'ou' ? S.ouillageJours : 0;
    const actif = isoOK(m.jusqua) ? jour < m.jusqua : it ? joursEntre(m.le, jour) < it : m.le >= addDays(jour, -365); if (!actif) return;
    const ref = m.id.slice(k.length + 1); const objet = m.objet || (k === 'fr' ? journeeObjet(db, R, { sorte: 'releve', contId: ref.split('|')[0], lotId: ref.split('|')[1] }) : k === 'ou' ? contName(db, ref) : '');
    out.push({ cle: m.id, genre: m.vu ? 'vu' : 'ecarte', sorte, objet, par: m.par || '', le: m.le, quand: m.quand || m.le, motif: m.motif || '', jusqua: isoOK(m.jusqua) ? m.jusqua : it ? addDays(m.le, it) : '', source: 'marque' });
  });
  (db.hygieneAcquits || []).filter((a) => a && a.id && isoOK(a.date) && a.date >= lim).forEach((a) => out.push({ cle: `t:${a.id}`, genre: 'ecarte', sorte: 'tache', objet: a.msg || '', par: a.par || '', le: a.date, quand: a.date, motif: a.motif || '', jusqua: '', source: 'acquit' }));
  (db.previsions || []).filter((p) => p && p.statut === 'annulee' && isoOK(p.annuleLe) && p.annuleLe >= lim).forEach((p) => out.push({ cle: `p:${p.id}`, genre: 'ecarte', sorte: 'prevision', objet: journeeObjet(db, R, { sorte: 'prevision', prevId: p.id }), par: p.annulePar || '', le: p.annuleLe, quand: p.annuleLe, motif: p.annuleMotif || '', jusqua: '', source: 'prevision' }));
  return out.sort((a, b) => String(b.quand).localeCompare(String(a.quand)) || String(a.cle).localeCompare(String(b.cle)));
}
// la ligne redevient à faire : marque ou clôture retirée, opération annulée remise « à réaliser »
function journeeRemettre(db, cles) {
  const K = (Array.isArray(cles) ? cles : [cles]).filter(Boolean).map(String); let n = 0;
  K.forEach((k) => {
    let fait = false;
    if (Array.isArray(db.journeeEcartes) && db.journeeEcartes.some((x) => x && x.id === k)) { db.journeeEcartes = db.journeeEcartes.filter((x) => !(x && x.id === k)); fait = true; }
    if (k.startsWith('t:') && (db.hygieneAcquits || []).some((a) => a && a.id === k.slice(2))) { db.hygieneAcquits = db.hygieneAcquits.filter((a) => !(a && a.id === k.slice(2))); fait = true; }
    if (k.startsWith('p:')) { const p = (db.previsions || []).find((x) => x && x.id === k.slice(2)); if (p && p.statut === 'annulee' && p.annuleLe) { previsionStatut(db, p.id, 'prevue'); delete p.annuleLe; delete p.annuleMotif; delete p.annulePar; fait = true; } }
    if (fait) n += 1;
  });
  planTachesOublier(db); return n ? okr({ n }) : fail('Cette ligne n’est plus dans « Écartés et vus ».');
}
// modules dont le droit d'écriture permet de marquer une ligne (un seul suffit)
function journeeCleModules(cle) {
  const k = String(cle || ''); if (k.startsWith('t:eq:')) return ['equipements']; if (k.startsWith('t:pm:') || k.startsWith('ns:')) return ['hygiene', 'equipements']; if (k.startsWith('t:') || k.startsWith('hs:')) return ['hygiene'];
  if (k.startsWith('p:') || k.startsWith('pg:')) return ['previsions']; if (k.startsWith('ec:') || k.startsWith('er:')) return ['analyses']; if (k.startsWith('rt:')) return ['cuverie']; return ['ops'];
}

/* ---------- lieux : filtre de « Ma journée » et de « À faire » ---------- */
const journeeNett = (z) => `nett:${z}`;
function journeeLieuxCible(db, type, id, planId) {
  const nett = hygLieuxCible(db, type, id, planId).map(journeeNett);
  if (type === 'contenant') { const c = (db.contenants || []).find((x) => x && x.id === id); if (!c) return nett; const z = contZoneId(db, c); return uniq([`site:${c.siteId}`, ...(z ? [`zone:${c.siteId}:${z}`] : []), ...nett]); }
  if (type === 'local') { const l = locauxDe(db).find((x) => x && x.id === id); if (!l) return nett; const pere = l.elementDe ? locauxDe(db).find((x) => x && x.id === l.elementDe) : null;
    const E = l.lieuCle ? [elemLieu(db, l.lieuCle)].filter(Boolean) : elemEndroits(db, l); return uniq([`local:${l.id}`, ...(pere ? [`local:${pere.id}`] : []), ...(l.place ? [l.place] : []), ...E.map((x) => x.cle), ...E.map((x) => x.siteId).filter(Boolean).map((s) => `site:${s}`), ...nett]); }
  if (type === 'equipement') { const e = ((db.lists && db.lists.equipements) || []).find((x) => x && x.id === id); return uniq([...(e && e.siteId ? [`site:${e.siteId}`] : []), ...nett]); }
  return nett;
}
// clés des lieux d'une tâche (plan de nettoyage, maintenance, vérification)
function tacheLieux(db, x) {
  if (!x) return []; if (x.cible) return journeeLieuxCible(db, x.cible.type, x.cible.id, x.entreeId);
  const id = x.equipementId || x.compteurId; if (id) return journeeLieuxCible(db, 'equipement', id);
  const e = planMaintenance(db).find((y) => y && y.id === x.entreeId); return e ? uniq(maintEquipements(db, e).flatMap((c) => journeeLieuxCible(db, 'equipement', c.id))) : [];
}
function journeeLieux(db, R, l) {
  const cont = (ids) => uniq(ids.filter(Boolean).flatMap((id) => journeeLieuxCible(db, 'contenant', id)));
  if (l.sorte === 'tache') return tacheLieux(db, l.tache); if (l.contId) return cont([l.contId]);
  if (l.sorte === 'echantillon' || l.sorte === 'resultat') { const e = echDe(db, l.echId); return e && e.contenantId ? cont([e.contenantId]) : []; }
  if (l.sorte === 'prevision' || l.sorte === 'groupe') return cont((l.prevIds || [l.prevId]).flatMap((id) => { const p = (db.previsions || []).find((x) => x && x.id === id); const f = (p && p.f) || {}; const RR = R || getR(db); const de = (pid) => ((RR.portions || {})[pid] || (RR.pinfo || {})[pid] || {}).contenantId;
    return [f.contenantId, f.destId, de(f.portionId), ...(Array.isArray(f.sources) ? f.sources.map((s) => s && de(s.portionId)) : []), ...(Array.isArray(f.contenantsSel) ? f.contenantsSel : [])]; }));
  return [];
}
// lieux présents dans une liste de clés → [{ value, label, groupe }] ; moins de deux choix : pas de filtre
const JOURNEE_LIEU_GROUPES = [['site', 'Sites'], ['zone', 'Zones du plan de cave'], ['emp', 'Emplacements'], ['local', 'Pièces et éléments'], ['nett', 'Zones de nettoyage']];
function journeeLieuxOptions(db, cles) {
  const rang = (g) => JOURNEE_LIEU_GROUPES.findIndex((x) => x[0] === g); const seul = (db.sites || []).length < 2;
  const L = uniq(cles || []).map((c) => { const g = String(c).split(':')[0]; if (g === 'nett') { const z = c.slice(5); return hygLieuConnu(z) ? { value: c, label: hygLieuNom(z), groupe: g } : null; } if (g === 'site' && seul) return null; const x = elemLieu(db, c); return x ? { value: c, label: elemLieuNom(db, x), groupe: g } : null; }).filter(Boolean)
    .sort((a, b) => rang(a.groupe) - rang(b.groupe) || frCompareNum(a.label, b.label));
  return L.length > 1 ? L : [];
}

/* ---------- réglages de l'appareil : lieu choisi, mise en page de la journée imprimée (0.196.0-alpha.1) ---------- */
const JOURNEE_PREF_CLE = 'oenotrack-journee';
const JOURNEE_IMP_CHOIX = { orientation: [['portrait', 'Portrait'], ['paysage', 'Paysage']], grouper: [['rubrique', 'Par rubrique'], ['lieu', 'Par lieu']], taille: [['n', 'Texte normal'], ['g', 'Grand texte']] };
function journeePrefNorm(x) {
  const p = x && typeof x === 'object' && !Array.isArray(x) ? x : {}; const out = { lieu: typeof p.lieu === 'string' ? p.lieu.slice(0, 120) : '', pages: p.pages === true, sans: uniq((Array.isArray(p.sans) ? p.sans : []).filter((y) => typeof y === 'string')).slice(0, 30) };
  Object.keys(JOURNEE_IMP_CHOIX).forEach((k) => { out[k] = JOURNEE_IMP_CHOIX[k].some((y) => y[0] === p[k]) ? p[k] : JOURNEE_IMP_CHOIX[k][0][0]; }); return out;
}
// lignes de la journée rangées par lieu (le plus précis : zone, emplacement, pièce, zone de nettoyage, sinon le site) → [{ id, label, donnee, lignes }]
function journeeParLieu(db, R, sections) {
  const rang = { zone: 0, emp: 1, local: 2, nett: 3, site: 4 }; const M = new Map();
  (sections || []).forEach((s) => (s.lignes || []).forEach((l) => { const k = journeeLieux(db, R, l).slice().sort((a, b) => rang[a.split(':')[0]] - rang[b.split(':')[0]])[0] || ''; if (!M.has(k)) M.set(k, []); M.get(k).push(l); }));
  const nom = (k) => { if (k.startsWith('nett:')) return hygLieuNom(k.slice(5)); const x = elemLieu(db, k); return x ? elemLieuNom(db, x) : ''; };
  return [...M.entries()].map(([k, L]) => ({ id: k || 'sans', label: k ? nom(k) : 'Sans lieu', donnee: !!k, lignes: L })).sort((a, b) => (a.donnee === b.donnee ? frCompareNum(a.label, b.label) : a.donnee ? -1 : 1));
}
