/* ============ PLAN DE NETTOYAGE : DÉLAIS, ÉCHÉANCES, SIMULATION, CALENDRIER (0.79.0-alpha.1) ============
   Audit des fréquences (docs/audit-frequences/RAPPORT.md), lots 2 et 3 validés par l'exploitation :
   - délais « en retard après / non conforme après » réglables sur toute ligne (avant : seulement dans les règles) — choix validé
     « garder les deux + délais partout » : e.delais = { retard (jours de tolérance), nonConforme (jours, absent = jamais) }, appliqués aux
     fréquences prêtes de la ligne (une règle de l'exploitation garde les siens) ; champ de la ligne, gardé par une version antérieure
     (planEntreeSave fait Object.assign) ;
   - « Copier en règle » : une fréquence prête devient une règle de l'exploitation (déclencheurs et conditions équivalents) à adapter ;
   - simulation : les tâches qu'une ligne (ou tout le plan) demande jour après jour, chaque tâche supposée faite à son échéance —
     8 semaines à venir (journal réel) et campagne passée (journal vide) ; seules les opérations déjà saisies comptent ;
   - état et prochaine échéance de chaque ligne ; calendrier prévisionnel (frise, grille ou agenda au choix, retenu sur l'appareil). */

/* ---------- délais d'une ligne ---------- */
const HYG_DELAIS_BORNES = [['retard', 0, 365], ['nonConforme', 0, 730]];
// → { v: { retard?, nonConforme? } | null, msg?, champ? } ; vide = aucun délai propre
function hygDelaisNorm(d) {
  if (!d || typeof d !== 'object') return { v: null }; const o = {};
  for (const [k, a, b] of HYG_DELAIS_BORNES) {
    const x = d[k]; if (x == null || x === '') continue;
    const n = num(x); if (!Number.isFinite(n) || Math.round(n) !== n || n < a || n > b) return { v: null, msg: `Nombre entier attendu, de ${fmt(a)} à ${fmt(b)}.`, champ: `delais.${k}` };
    o[k] = n;
  }
  return { v: Object.keys(o).length ? o : null };
}
const hygLigneDelais = (e) => hygDelaisNorm(e && e.delais).v;
// enveloppe de l'ajout d'une tâche : tolérance (retard → à faire), non conforme au-delà ; même calcul que les règles (hygReglePush)
function hygDelaisPush(push, D, t) {
  const R0 = num(D && D.retard) || 0; const NC = D && D.nonConforme != null ? num(D.nonConforme) : null;
  return (e, x) => {
    const y = { ...x };
    if (y.etat !== 'nonconforme' && y.echeance && isoOK(y.echeance)) {
      if (y.etat === 'retard' && R0 && t <= addDays(y.echeance, R0)) y.etat = 'afaire';
      if (NC != null && t > addDays(y.echeance, NC)) y.etat = 'nonconforme';
    }
    push(e, y);
  };
}
// texte court des délais (« en retard après 2 j · non conforme après 7 j »)
function hygDelaisTexte(D) {
  const x = hygDelaisNorm(D).v; if (!x) return '';
  return [x.retard != null ? `en retard après ${x.retard} j` : '', x.nonConforme != null ? `non conforme après ${x.nonConforme} j` : ''].filter(Boolean).join(' · ');
}

/* ---------- fréquence prête → règle de l'exploitation ---------- */
// → { declencheurs, conditions, retard?, nonConforme? } ou null (aucun équivalent : après transfert, cage, consignes, moments, règles)
const HYG_COPIE_CAMPAGNE = ['avantVendanges', 'apresVendanges', 'finFml', 'avantAssemblages', 'apresAssemblages', 'apresTirage', 'finPrestation'];
function hygFreqVersRegle(f0) {
  const f = hygFreqNorm(f0); if (!f) return null; const C = []; const D = []; let retard; let nc;
  const vend = () => { if (f.vendanges) C.push({ type: 'vendanges' }); }; const vide = () => { if (f.siVide) C.push({ type: 'vide' }); };
  switch (f.type) {
    case 'quotidien': D.push({ type: 'joursSemaine', jours: [1, 2, 3, 4, 5, 6, 7] }); vend(); break;
    case 'milieuSemaine': D.push({ type: 'joursSemaine', jours: [3] }); vend(); break;
    case 'finSemaine': D.push({ type: 'joursSemaine', jours: [5] }); vend(); break;
    case 'quinzaine': D.push({ type: 'intervalle', n: 2, unite: 'semaines' }); vend(); break;
    case 'rotation': D.push({ type: 'intervalle', n: f.semaines, unite: 'semaines' }); nc = Math.max(0, (f.maxSemaines - f.semaines) * 7); break;
    case 'mensuel': D.push({ type: 'intervalle', n: f.min, unite: 'mois' }); if (f.max > f.min) retard = (f.max - f.min) * 30; vide(); break;
    case 'trimestriel': D.push({ type: 'intervalle', n: 3, unite: 'mois' }); vide(); break;
    case 'annuel': D.push({ type: 'intervalle', n: 12, unite: 'mois' }); vide(); break;
    case 'periodique': D.push({ type: 'intervalle', n: f.jours, unite: 'jours' }); vend(); vide(); break;
    case 'apresMarc': D.push({ type: 'operations', ops: ['pressurage'], n: 1 }); break;
    case 'apresOp': if (!(f.ops || []).length) return null; D.push({ type: 'operations', ops: f.ops, n: 1 }); break;
    case 'cols': D.push({ type: 'cols', cols: f.cols, source: f.source }); break;
    case 'avantRemplissage': D.push({ type: 'remplissage', heures: f.heures }); break;
    case 'changementRevendication': D.push({ type: 'revendication', ...(f.vers ? { vers: f.vers } : {}) }); break;
    case 'changementQualite': D.push({ type: 'qualite' }); break;
    default: if (HYG_COPIE_CAMPAGNE.includes(f.type)) D.push({ type: 'campagne', etape: f.type }); else return null;
  }
  return { declencheurs: D, conditions: C, ...(retard != null ? { retard } : {}), ...(nc != null ? { nonConforme: nc } : {}) };
}
// crée la règle (nom « Copie : <fréquence> » rendu unique) ; la ligne garde sa fréquence tant que l'interface ne la remplace pas
function hygFreqCopierRegle(db, f, s) {
  const sp = hygFreqVersRegle(f); if (!sp) return fail('Cette fréquence n’a pas d’équivalent en règle de l’exploitation.');
  const base = `Copie : ${hygFreqLibelle(f, db)}`.slice(0, HYG_REGLE_NOM_MAX); const pris = new Set(reglesFrequence(db).map((r) => String(r.nom || '').toLowerCase()));
  let nom = base; for (let i = 2; pris.has(nom.toLowerCase()) && i < 200; i++) nom = `${base.slice(0, HYG_REGLE_NOM_MAX - 6)} (${i})`;
  const D0 = (s && s.delais) ? hygDelaisNorm(s.delais).v : null;
  return hygRegleSave(db, { nom, ...sp, ...(D0 && D0.retard != null ? { retard: D0.retard } : {}), ...(D0 && D0.nonConforme != null ? { nonConforme: D0.nonConforme } : {}), actif: true }, null, (s && s.par) || '');
}

/* ---------- simulation ---------- */
const HYG_SIM_JOURS = 56; // 8 semaines à venir
const HYG_SIM_MAX_JOURS = 400;
// → [{ jour (date où la tâche est due), echeance, date, entreeId, actionId, cible, typo, etat (prevu | afaire | retard | nonconforme), msg, cle }]
// o : { debut, fin, lignes (lignes du plan, défaut = tout le plan actif), journal: 'reel' | 'vide', depuis (mise en place), aujourdhui }
// chaque tâche est supposée faite le jour où elle est due (une entrée fictive au journal) : on voit le rythme qu'elle impose ;
// seules les opérations déjà saisies comptent (les événements à venir ne sont pas connus)
// 0.198.0-alpha.1 (audit T-07) : la même simulation avancée jour par jour (`pas()`), pour la partager entre les temps morts de la page
// → { out, fini, pas() } ; `out` se remplit au fil des jours, `pas()` rend false quand tout est simulé
function hygSimulateur(db, o) {
  const S = { out: [], fini: true, pas: () => false };
  const debut = o && isoOK(o.debut) ? o.debut : todayISO(); const fin0 = o && isoOK(o.fin) ? o.fin : addDays(debut, HYG_SIM_JOURS);
  const fin = daysBetween(debut, fin0) > HYG_SIM_MAX_JOURS ? addDays(debut, HYG_SIM_MAX_JOURS) : fin0; if (fin < debut) return S;
  const auj = (o && o.aujourdhui) || todayISO(); const vide = o && o.journal === 'vide';
  // journal ignoré (campagne passée) : le dernier passage connu de la ligne aussi
  const lignes = (o && Array.isArray(o.lignes) ? o.lignes : planNettoyage(db)).filter((e) => e && e.actif !== false && e.enregistrer !== false).map((e) => (vide && e.derniere ? (({ derniere, ...x }) => x)(e) : e));
  if (!lignes.length) return S;
  const depuis = o && isoOK(o.depuis) ? o.depuis : planDepuis(db, auj);
  const dbS = { ...db, settings: { ...(db.settings || {}), planHygieneActif: true, planHygieneDepuis: depuis }, planNettoyage: lignes, hygiene: vide ? [] : [...(db.hygiene || [])], hygieneAcquits: vide ? [] : (db.hygieneAcquits || []) };
  const E = hygEvenements(db); const acq = new Set((dbS.hygieneAcquits || []).map((a) => a && a.id)); const vus = new Set(); const out = S.out; let n = 0; let d = debut;
  S.fini = false;
  S.pas = () => {
    if (S.fini) return false;
    for (const x of hygTaches(dbS, d, E)) {
      if (vus.has(x.cle) || acq.has(x.cle)) continue;
      const due = x.etat === 'nonconforme' ? (x.date || d) : (x.echeance || x.date || d); if (due > d) continue;
      vus.add(x.cle);
      out.push({ jour: d, echeance: x.echeance || '', date: x.date || '', entreeId: x.entreeId, actionId: x.actionId, cible: x.cible, typo: x.typo || '', etat: d > auj || (d === auj && !(due < auj)) ? (d === auj && x.etat !== 'afaire' ? x.etat : d === auj ? 'afaire' : 'prevu') : x.etat, msg: x.msg, cle: x.cle, ...(x.regleId ? { regleId: x.regleId } : {}) });
      if (x.cible) dbS.hygiene.push({ id: `sim${++n}`, date: d, cibleType: x.cible.type, cibleId: x.cible.id, actionId: x.actionId, simule: true });
    }
    d = addDays(d, 1); S.fini = d > fin; return !S.fini;
  };
  return S;
}
function hygSimuler(db, o) { const S = hygSimulateur(db, o); while (!S.fini) S.pas(); return S.out; }
// campagne passée : la dernière campagne finie avant aujourd'hui, sinon les 365 jours précédents → { debut, fin, nom }
function hygPeriodePassee(db, auj) {
  const t = auj || todayISO(); const C = (db.campagnes || []).filter((c) => c && isoOK(c.debut) && isoOK(c.fin) && c.fin < t).sort((a, b) => (a.fin < b.fin ? 1 : -1));
  if (C.length) return { debut: C[0].debut, fin: C[0].fin, nom: C[0].nom || C[0].label || '' };
  return { debut: addDays(t, -365), fin: addDays(t, -1), nom: '' };
}
// simulation d'une ligne (ou d'une ligne en cours de saisie) : à venir et campagne passée → { futur, passe, periode, nbCibles }
function hygSimulerLigne(db, e, auj) {
  const t = auj || todayISO(); if (!e) return { futur: [], passe: [], periode: hygPeriodePassee(db, t) };
  // ligne en cours de saisie : fréquences écrites comme à l'enregistrement (forme lue par les versions antérieures et empreinte)
  const F = Array.isArray(e.frequences) ? e.frequences : hygFrequences(e);
  const L = { ...e, ...hygFrequencesEcrire({}, F, db), id: e.id || 'sim-ligne', actif: true, enregistrer: true };
  const futur = hygSimuler(db, { debut: t, fin: addDays(t, HYG_SIM_JOURS), lignes: [L], aujourdhui: t });
  const P = hygPeriodePassee(db, t); const passe = hygSimuler(db, { debut: P.debut, fin: P.fin, lignes: [L], journal: 'vide', depuis: P.debut, aujourdhui: P.debut });
  return { futur, passe, periode: P, nbCibles: hygCibles(db, L.cible).length };
}
// résumé par mois d'une simulation (« sept. : 12 ») → [{ mois: 'AAAA-MM', n }]
function hygSimParMois(L) { const M = {}; (L || []).forEach((x) => { const m = String(x.jour).slice(0, 7); M[m] = (M[m] || 0) + 1; }); return Object.keys(M).sort().map((m) => ({ mois: m, n: M[m] })); }

/* ---------- état et prochaine échéance de chaque ligne ---------- */
const HYG_ETAT_ORDRE = { nonconforme: 0, retard: 1, afaire: 2 };
// → { [entreeId]: { etat: 'nonconforme' | 'retard' | 'afaire' | 'ajour' | 'consigne' | 'pause' | 'inactive', n, prochaine, prochaineCible } }
// 0.198.0-alpha.1 (audit T-07) : en deux temps. `hygPlanEtatsBase` : l'état seul, immédiat ; `aVenir: true` = prochaine échéance pas encore
// cherchée. `hygPlanProchaines` : simulateur des 8 semaines (null s'il n'y a rien à chercher) ; `hygPlanEtatsCompleter` reporte ce qu'il trouve.
function hygPlanEtatsBase(db, auj, taches) {
  const t = auj || todayISO(); const T = (taches || planTachesMemo(db, t)).filter((x) => x.origine === 'nettoyage'); const out = {};
  const actif = planHygieneActif(db); const parLigne = {}; T.forEach((x) => { (parLigne[x.entreeId] = parLigne[x.entreeId] || []).push(x); });
  for (const e of planNettoyage(db)) {
    if (!e) continue;
    if (e.actif === false) { out[e.id] = { etat: 'inactive', n: 0 }; continue; }
    if (!actif) { out[e.id] = { etat: 'pause', n: 0 }; continue; }
    const alerte = e.enregistrer !== false && hygFrequences(e).some((f) => hygFreqAlerteDe(f, db));
    if (!alerte) { out[e.id] = { etat: 'consigne', n: 0 }; continue; }
    const L = parLigne[e.id] || []; const pire = L.reduce((a, x) => (a == null || HYG_ETAT_ORDRE[x.etat] < HYG_ETAT_ORDRE[a] ? x.etat : a), null);
    const ech = L.map((x) => x.echeance).filter((d) => isoOK(d) && d >= t).sort()[0] || '';
    out[e.id] = { etat: pire || 'ajour', n: L.length, prochaine: ech, ...(ech ? {} : { aVenir: true }) };
  }
  return out;
}
const hygPlanProchaines = (db, auj, ET) => { const t = auj || todayISO(); return Object.keys(ET).some((id) => ET[id].aVenir) ? hygSimulateur(db, { debut: addDays(t, 1), fin: addDays(t, HYG_SIM_JOURS), aujourdhui: t }) : null; };
// fini : tout est simulé (ce qui n'a rien donné n'est plus « à venir ») ; sinon seules les échéances déjà trouvées sont reportées
function hygPlanEtatsCompleter(ET, sim, fini) {
  const vu = {}; (sim || []).forEach((x) => { if (!vu[x.entreeId]) vu[x.entreeId] = x; }); const out = {};
  Object.keys(ET).forEach((id) => { const s = ET[id]; if (!s.aVenir || (!vu[id] && !fini)) { out[id] = s; return; } const { aVenir, ...x } = s; out[id] = vu[id] ? { ...x, prochaine: vu[id].jour, prochaineCible: vu[id].cible } : x; });
  return out;
}
function hygPlanEtats(db, auj, taches) {
  const ET = hygPlanEtatsBase(db, auj, taches); const S = hygPlanProchaines(db, auj, ET); if (!S) return ET;
  while (!S.fini) S.pas(); return hygPlanEtatsCompleter(ET, S.out, true);
}
// gardé par base et par jour : résultat complet (`complet`) ou l'état seul en attendant
const _hygEtatsC = new WeakMap();
function hygPlanEtatsCache(db, auj) { const t = auj || todayISO(); let M = _hygEtatsC.get(db); if (!M) { M = new Map(); _hygEtatsC.set(db, M); } if (!M.has(t)) M.set(t, {}); return M.get(t); }

/* ---------- calendrier prévisionnel ---------- */
const HYG_CAL_FORMES = [['frise', 'Frise (une ligne par ligne du plan)'], ['grille', 'Grille du mois'], ['agenda', 'Agenda (liste par jour)']];
const HYG_CAL_PERIODES = [['4s', '4 semaines', 28], ['8s', '8 semaines', 56], ['3m', '3 mois', 91]];
const HYG_CAL_CLE = 'oenotrack-hyg-calendrier';
function hygCalReglageNorm(v) { const o = v && typeof v === 'object' ? v : {}; return { forme: HYG_CAL_FORMES.some((x) => x[0] === o.forme) ? o.forme : 'frise', periode: HYG_CAL_PERIODES.some((x) => x[0] === o.periode) ? o.periode : '4s', zone: typeof o.zone === 'string' ? o.zone.slice(0, 40) : '', action: typeof o.action === 'string' ? o.action.slice(0, 60) : '' }; }
// → { debut, fin, jours [dates], evts [...hygSimuler + zone, libelle], lignes [{ e, evts }] } — retards d'aujourd'hui compris
function hygCalendrier(db, o) {
  const t = (o && o.aujourdhui) || todayISO(); const R = hygCalReglageNorm(o); const P = HYG_CAL_PERIODES.find((x) => x[0] === R.periode);
  const debut = (o && isoOK(o.debut)) ? o.debut : t; const fin = addDays(debut, P[2] - 1);
  const lignes = planNettoyage(db).filter((e) => e && e.actif !== false && e.enregistrer !== false && (!R.zone || (e.zone || 'autre') === R.zone) && (!R.action || e.actionId === R.action));
  const evts = planHygieneActif(db) ? hygSimuler(db, { debut, fin, lignes, aujourdhui: t }).map((x) => { const e = lignes.find((l) => l.id === x.entreeId) || {}; return { ...x, zone: e.zone || 'autre', libelle: e.libelle || '' }; }) : [];
  const jours = []; for (let d = debut; d <= fin; d = addDays(d, 1)) jours.push(d);
  return { debut, fin, jours, evts, lignes: lignes.map((e) => ({ e, evts: evts.filter((x) => x.entreeId === e.id) })).filter((x) => x.evts.length) };
}

/* ---------- sélecteur de fréquence (audit F13) : recherche, onglets par typologie, exemples, fréquences adaptées à la cible ---------- */
const HYG_FREQ_EXEMPLES = {
  quotidien: 'ex. pressoir et quais, chaque soir de vendange', milieuSemaine: 'ex. sols de la cuverie le mercredi', finSemaine: 'ex. matériel de transfert le vendredi',
  quinzaine: 'ex. grand nettoyage collectif, un vendredi sur deux', rotation: 'ex. murs et plafonds, une zone après l’autre', mensuel: 'ex. grilles d’évacuation et siphons',
  trimestriel: 'ex. gaines de ventilation', annuel: 'ex. détartrage complet des cuves', periodique: 'ex. bacs de rétention tous les 10 jours',
  apresMarc: 'ex. pressoir après chaque marc', apresTransfert: 'ex. cuve rincée après sa vidange', avantRemplissage: 'ex. cuve vide depuis plus de 24 h rincée avant d’être remplie',
  cage: 'ex. cages de remuage', cols: 'ex. tube de la boucheuse tous les 40 000 cols', apresOp: 'ex. pompe après chaque soutirage',
  avantVendanges: 'ex. pressoir et conquets avant la première pesée', apresVendanges: 'ex. pressoir démonté après le dernier marc', finFml: 'ex. cuve vidée après la FML',
  avantAssemblages: 'ex. cuves d’assemblage détartrées', apresAssemblages: 'ex. cuves vidées par l’assemblage', apresTirage: 'ex. tireuse après le tirage', finPrestation: 'ex. ligne du prestataire après son passage',
  salissures: 'ex. sols tachés de moût', salissuresTenaces: 'ex. dépôts de tartre visibles', encrassement: 'ex. échangeurs entartrés', eauSale: 'ex. laveuse de caisses', dechets: 'ex. bennes à marc', aLaDemande: 'ex. à la demande du chef de cave', autre: 'ex. après une panne (à préciser)',
  changementRevendication: 'ex. cuve d’un vin conventionnel puis d’un vin BIO', changementQualite: 'ex. pressoir : noirs puis blancs, ou taille puis cuvée',
};
const HYG_FREQ_ONGLETS = [['tout', 'Toutes'], ['calendaire', 'Calendaires'], ['evenementielle', 'Événementielles'], ['campagne', 'Campagne'], ['conditionnelle', 'Conditionnelles'], ['critique', 'Critiques'], ['perso', 'Règles de l’exploitation']];
// → [{ value, type, typo, onglet, label, exemple, alerte, adaptee, raison }] ; fréquences adaptées à la cible d'abord, dans l'ordre du catalogue
function hygFreqChoix(db, cibleType) {
  const L = [];
  HYG_FREQS.filter((x) => x[0] !== 'moment' && x[0] !== 'perso').forEach(([type, typo, label]) => {
    const f = hygFreqVide(type); const alerte = typo !== 'conditionnelle'; const raison = alerte ? hygFreqSansCalcul(db, f, cibleType) : '';
    L.push({ value: type, type, typo, onglet: typo, label: type === 'changementRevendication' ? hygRevLibelle() : label, exemple: HYG_FREQ_EXEMPLES[type] || '', alerte, adaptee: alerte && !raison, raison });
  });
  (HYG_MOMENTS || []).forEach((m) => L.push({ value: `m:${m[0]}`, type: 'moment', typo: 'conditionnelle', onglet: 'conditionnelle', label: m[1], exemple: '', alerte: false, adaptee: false, raison: '', donnee: true }));
  reglesFrequence(db).filter((r) => r && r.actif !== false).forEach((r) => { const typo = hygRegleTypo(r); const f = { type: 'perso', regleId: r.id }; const raison = typo !== 'conditionnelle' ? hygFreqSansCalcul(db, f, cibleType) : '';
    L.push({ value: `p:${r.id}`, type: 'perso', typo, onglet: 'perso', label: r.nom, exemple: hygReglePhrase(r, db), alerte: typo !== 'conditionnelle', adaptee: typo !== 'conditionnelle' && !raison, raison, donnee: true }); });
  return L;
}
// filtre de la liste : onglet et recherche (sans accents ; texte = fonction qui rend le texte cherché d'une entrée, traduit à l'écran)
function hygFreqChoixFiltre(L, q, onglet, texte) {
  const Q = norm(String(q || '')).split(/\s+/).filter(Boolean); const tx = texte || ((x) => `${x.label} ${x.exemple}`);
  const R = (L || []).filter((x) => (!onglet || onglet === 'tout' || x.onglet === onglet) && (!Q.length || Q.every((m) => norm(tx(x)).includes(m))));
  return [...R.filter((x) => x.adaptee), ...R.filter((x) => !x.adaptee)];
}
