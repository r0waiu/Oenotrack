/* ============ MA JOURNÉE (0.107.0-alpha.1) — étude des concurrents, lot A (le chai sur téléphone) ============
   Choix validés : « Ma journée » remplace « À faire » (bouton de la barre du bas au téléphone, entrée en tête du menu latéral au bureau),
   chaque ligne ouvre le bon formulaire prérempli et disparaît une fois saisie, seuils réglables pour toute l'équipe (16ji, suiviSeuils).
   Quatre sections, dans l'ordre :
   - opérations à réaliser dont la date est arrivée ou dépassée (une ligne par saisie groupée planifiée) ;
   - relevés de fermentation : cuves d'un lot en fermentation alcoolique sans relevé depuis « releveJours » jours (arrêtées d'abord) ;
   - ouillages : fûts, foudres et contenants en bois qui contiennent du vin (hors fermentation alcoolique), dernier ouillage ou
     remplissage depuis « ouillageJours » jours ou plus (en retard au-delà de « ouillageRetard ») ;
   - hygiène et maintenance : tâches du plan de nettoyage et du plan de maintenance, vérifications périodiques du matériel.
   Rien n'est gardé dans la base : tout est recalculé depuis l'état rejoué et les plans (règle du moteur rejoué). */

const JOURNEE_SECTIONS = [
  { id: 'previsions', label: 'Opérations à réaliser', icone: '📋' },
  { id: 'releves', label: 'Relevés de fermentation', icone: '🌡' },
  { id: 'ouillages', label: 'Ouillages', icone: '⤓' },
  { id: 'hygiene', label: 'Hygiène et maintenance', icone: '🧽' },
  // 0.178.0-alpha.1 (choix validé) : quatre rubriques de plus (16jja)
  { id: 'echantillons', label: 'Échantillons à envoyer', icone: '📤' },
  { id: 'resultats', label: 'Résultats en attente', icone: '⏳' },
  { id: 'stock', label: 'Stock d’hygiène', icone: '📦' },
  { id: 'nsf', label: 'Certificats NSF', icone: '🛡' },
  { id: 'retours', label: 'Matériel à rendre ou à récupérer', icone: '📦' }, // 0.199.0-alpha.1 : seulement quand un prêt est noté
];
const JOURNEE_TONS = { bad: 0, warn: 1, info: 2 };
const journeeTonRang = (t) => (t in JOURNEE_TONS ? JOURNEE_TONS[t] : 3);
const journeeTri = (a, b) => (journeeTonRang(a.tone) - journeeTonRang(b.tone)) || String(a.tri || '').localeCompare(String(b.tri || ''));

// opérations à réaliser dont la date est arrivée (aujourd'hui ou avant) ; étapes d'un plan sans date jamais comptées
function journeePrevisions(db, jour) {
  const P = (db.previsions || []).filter((p) => p && p.statut === 'prevue' && !p.sansDate && isoOK(p.date) && p.date <= jour);
  const parG = {}; P.forEach((p) => { const g = journalGid(p); if (g) (parG[g] = parG[g] || []).push(p); });
  const vus = new Set(); const out = [];
  P.forEach((p) => {
    const g = journalGid(p);
    if (g && parG[g].length > 1) {
      if (vus.has(g)) return; vus.add(g); const L = parG[g]; const d = L.map((x) => x.date).sort()[0];
      out.push({ cle: `pg:${g}`, sorte: 'groupe', prevGid: g, prevIds: L.map((x) => x.id), type: L[0].type, date: d, retard: d < jour, tone: d < jour ? 'warn' : 'info', tri: d });
      return;
    }
    out.push({ cle: `p:${p.id}`, sorte: 'prevision', prevId: p.id, type: p.type, date: p.date, retard: p.date < jour, tone: p.date < jour ? 'warn' : 'info', tri: p.date });
  });
  return out.sort(journeeTri);
}
// 0.128.0-alpha.1 — lignes écartées (relevés, ouillages) : db.journeeEcartes = [{ id: clé de la ligne, le: jour, par, motif, quand }] ;
// une ligne écartée le jour J revient quand le relevé ou l'ouillage suivant est dû (J + intervalle du seuil), comme s'il avait été fait
// 0.178.0-alpha.1 : marques étendues (« vu », date de retour, état) lues par journeeMarquee (16jja)
// relevés de fermentation à faire : pas de relevé de densité depuis « releveJours » jours (ou aucun)
function journeeReleves(db, R, jour, S) {
  const F = fermTableau(db, R, jour); const E = journeeMarques(db);
  return F.lignes.filter((l) => l.etat !== 'finie' && (l.age == null || l.age >= S.releveJours) && !journeeMarquee(E, { cle: `fr:${l.cle}`, sorte: 'releve' }, jour, S.releveJours)).map((l) => ({
    cle: `fr:${l.cle}`, sorte: 'releve', contId: l.contId, lotId: l.lotId, portionId: l.portionId, etat: l.etat, age: l.age, dernier: l.dernier,
    tone: l.etat === 'arretee' ? 'bad' : l.surveiller ? 'warn' : 'info', tri: `${FERM_TABLEAU_ORDRE[l.etat]}|${String(9999 - (l.age == null ? 9999 : l.age)).padStart(4, '0')}`,
  })).sort(journeeTri);
}
// ouillages dus : contenants en bois qui contiennent du vin (aucun lot en fermentation alcoolique)
function journeeOuillages(db, R, jour, S) {
  const O = suiviOuillages(db, R); const V = suiviSansOuillage(db, R); const out = []; /* V : fûts sous voile ou élevés à l'air (0.203.0-alpha.1) */ const E = journeeMarques(db);
  (db.contenants || []).forEach((c) => {
    if (!c || c.statut === 'archive' || !contEstBois(db, c) || (R.contVol[c.id] || 0) <= 0.5 || V.has(c.id)) return;
    if (journeeMarquee(E, { cle: `ou:${c.id}`, sorte: 'ouillage' }, jour, S.ouillageJours)) return;
    const P = contParts(R, c.id).filter((p) => p.vol > 0.005); if (!P.length) return;
    if (P.some((p) => { const L = R.lots[p.lotId]; return !!(L && enFA(db, L.stade)); })) return;
    const d = O[c.id]; const j = d ? Math.max(0, joursEntre(d, jour)) : null;
    if (j != null && j < S.ouillageJours) return;
    const tone = j == null ? 'warn' : j > S.ouillageRetard ? 'bad' : j > S.ouillageJours ? 'warn' : 'info';
    out.push({ cle: `ou:${c.id}`, sorte: 'ouillage', contId: c.id, lotIds: uniq(P.map((p) => p.lotId)), depuis: d || '', jours: j, tone, tri: String(9999 - (j == null ? 9999 : j)).padStart(4, '0') });
  });
  return out.sort(journeeTri);
}
// tâches d'hygiène et de maintenance (celles que signalent les modules) ; vérifications périodiques si le module Équipements est montré
function journeeTaches(db, jour, voir) {
  const T = planTachesMemo(db, jour).filter((x) => (x.origine === 'maintenance' ? voir('hygiene') || voir('equipements') : voir('hygiene')));
  const V = voir('equipements') && typeof equipAlertes === 'function' ? equipAlertes(db, jour) : [];
  const vus = new Set(); const ton = { nonconforme: 'bad', retard: 'warn', afaire: 'info' };
  return [...T, ...V].filter((x) => x && x.cle && !vus.has(x.cle) && vus.add(x.cle))
    .map((x) => ({ cle: `t:${x.cle}`, sorte: 'tache', tache: x, tone: ton[x.etat] || 'info', tri: x.echeance || x.date || '' })).sort(journeeTri);
}
// « Ma journée » → { jour, sections [{ id, label, icone, lignes, n }], n, tons { bad, warn, info }, tone }
// voir(module) : module affiché et autorisé (absent = tous)
function maJournee(db, R, opts) {
  const o = opts || {}; const jour = o.aujourdhui || todayISO(); const voir = typeof o.voir === 'function' ? o.voir : () => true;
  const S = suiviSeuils(db); const chai = voir('cuverie') || voir('ops'); const marques = journeeMarques(db); const rappels = suiviRappels(db); // 0.128.0-alpha.1 : rubrique désactivée dans les seuils = jamais rappelée
  const sections = JOURNEE_SECTIONS.filter((s) => rappels[s.id] !== false).filter((s) => (s.id === 'retours' ? voir('cuverie') && mpTous(db).length > 0 : s.id === 'previsions' ? voir('previsions') : s.id === 'hygiene' || s.id === 'nsf' ? voir('hygiene') || voir('equipements') : s.id === 'stock' ? voir('hygiene') : s.id === 'echantillons' || s.id === 'resultats' ? voir('analyses') : chai)).map((s) => {
    let lignes = [];
    try {
      lignes = s.id === 'previsions' ? journeePrevisions(db, jour) : s.id === 'releves' ? journeeReleves(db, R, jour, S) : s.id === 'ouillages' ? journeeOuillages(db, R, jour, S) : s.id === 'hygiene' ? journeeTaches(db, jour, voir)
        : s.id === 'echantillons' ? journeeAEnvoyer(db, jour) : s.id === 'resultats' ? journeeResultats(db, jour, S) : s.id === 'stock' ? journeeStock(db, jour) : s.id === 'retours' ? journeeRetours(db, jour) : journeeNsf(db, jour);
      // relevés et ouillages : leurs marques sont déjà lues avec l'intervalle du seuil
      if (s.id !== 'releves' && s.id !== 'ouillages') lignes = lignes.filter((l) => !journeeMarquee(marques, l, jour));
    } catch (e) { if (typeof console !== 'undefined') console.error(e); lignes = []; }
    return { ...s, lignes, n: lignes.length };
  });
  const tons = { bad: 0, warn: 0, info: 0 }; sections.forEach((s) => s.lignes.forEach((l) => { if (l.tone in tons) tons[l.tone]++; }));
  const n = sections.reduce((a, s) => a + s.n, 0);
  return { jour, sections, n, tons, tone: tons.bad ? 'bad' : tons.warn ? 'warn' : n ? 'info' : '' };
}
// pastille du bouton « Ma journée » : lignes de la journée + ce que les autres modules signalent (opérations à vérifier, intrants…)
const JOURNEE_DETAILLES = ['previsions', 'hygiene', 'equipements']; // modules dont les signalements sont détaillés ligne par ligne
function journeeTotal(J, autres) {
  const A = (autres || []).filter((x) => !JOURNEE_DETAILLES.includes(x.id)); const n = (J ? J.n : 0) + A.reduce((s, x) => s + (x.n || 0), 0);
  if (!n) return null; const tons = [J && J.tone, ...A.map((x) => x.tone)].filter(Boolean);
  return { n, tone: tons.includes('bad') ? 'bad' : tons.includes('warn') ? 'warn' : 'info' };
}
const journeeAutres = (autres) => (autres || []).filter((x) => !JOURNEE_DETAILLES.includes(x.id));

/* ---------- écarter des lignes de « Ma journée » (0.128.0-alpha.1) ----------
   Demande de l'exploitation : « j'ai 148 tâches à effectuer du fait que je viens d'importer des données (ces opérations sont anciennes) :
   j'aimerais pouvoir les annuler au choix ». Choix validés : les quatre rubriques, « cocher puis écarter », raison « proposée, modifiable ».
   - tâche d'hygiène ou de maintenance : clôturée avec la raison (hygAcquitter : historique « Tâches clôturées ») ;
   - opération à réaliser (ou saisie groupée planifiée) : annulée (elle reste dans « À réaliser & fiches », filtre « Annulées ») ;
   - relevé de fermentation, ouillage : ligne écartée (db.journeeEcartes), elle revient au prochain relevé ou ouillage dû ;
   - 0.178.0-alpha.1 : vérification périodique, échantillon, résultat attendu, stock, certificat NSF : ligne écartée aussi (elle revient
     quand son échéance ou son état change) ; « Vu » (sans raison, jusqu'à la prochaine échéance) et « Remettre » dans 16jja. */
const JOURNEE_MOTIF_DEFAUT = 'Données importées : antérieur à la reprise';
const JOURNEE_ECARTES_MAX = 2000;
const journeeEcartable = (l) => !!l && !!l.sorte && (l.sorte !== 'tache' || !!l.tache);
const JOURNEE_SORTES_ETAT = ['echantillon', 'resultat', 'stock', 'nsf', 'retour'];
// ce que deviendront les lignes choisies → { taches, previsions, releves, ouillages, autres, n }
function journeeEcartBilan(lignes) {
  const b = { taches: 0, previsions: 0, releves: 0, ouillages: 0, autres: 0, n: 0 };
  (lignes || []).filter(journeeEcartable).forEach((l) => { b.n += 1; if (JOURNEE_SORTES_ETAT.includes(l.sorte) || (l.sorte === 'tache' && l.tache.origine === 'verif')) b.autres += 1; else if (l.sorte === 'tache') b.taches += 1; else if (l.sorte === 'releve') b.releves += 1; else if (l.sorte === 'ouillage') b.ouillages += 1; else b.previsions += l.sorte === 'groupe' ? l.prevIds.length : 1; });
  return b;
}
// o = { motif, par, jour, maintenant, voir } ; une clé qui n'est plus dans la journée est ignorée (déjà faite ou écartée ailleurs)
function journeeEcarter(db, cles, o) {
  const opt = o || {}; const jour = opt.jour || todayISO(); const motif = String(opt.motif == null ? '' : opt.motif).trim().slice(0, 300);
  const K = new Set((Array.isArray(cles) ? cles : [cles]).filter(Boolean).map(String)); if (!K.size) return fail('Cochez au moins une ligne.');
  if (!motif) return fail('Indiquez la raison (ex. données importées, déjà fait sans être saisi…).', { champ: 'motif' });
  // 0.178.0-alpha.1 : opt.taches = tâches de « À faire »
  const L = journeeLignesDe(db, [...K], { ...opt, jour }).filter(journeeEcartable); if (!L.length) return fail('Ces lignes ne sont plus dans « Ma journée ».');
  const bilan = journeeEcartBilan(L); const quand = opt.maintenant || new Date().toISOString();
  L.forEach((l) => {
    if (l.sorte === 'tache' && l.tache.origine !== 'verif') { hygAcquitter(db, l.tache.cle, { motif, par: opt.par || '', date: jour, msg: l.tache.msg, etat: l.tache.etat }); return; }
    if (l.sorte === 'prevision' || l.sorte === 'groupe') {
      (l.sorte === 'groupe' ? l.prevIds : [l.prevId]).forEach((id) => { const p = (db.previsions || []).find((x) => x && x.id === id); if (!p || p.statut !== 'prevue') return; previsionStatut(db, id, 'annulee'); Object.assign(p, { annuleLe: jour, annuleMotif: motif, annulePar: opt.par || '' }); });
      return;
    }
    journeeMarquer(db, { id: l.cle, le: jour, par: opt.par || '', motif, quand, sig: journeeSig(l), objet: journeeObjet(db, null, l), sorte: l.sorte });
  });
  planTachesOublier(db); // les tâches lues ci-dessus pour cette base ne valent plus (tâches clôturées)
  return okr({ n: bilan.n, bilan });
}
