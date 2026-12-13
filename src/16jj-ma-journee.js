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
// relevés de fermentation à faire : pas de relevé de densité depuis « releveJours » jours (ou aucun)
function journeeReleves(db, R, jour, S) {
  const F = fermTableau(db, R, jour);
  return F.lignes.filter((l) => l.etat !== 'finie' && (l.age == null || l.age >= S.releveJours)).map((l) => ({
    cle: `fr:${l.cle}`, sorte: 'releve', contId: l.contId, lotId: l.lotId, portionId: l.portionId, etat: l.etat, age: l.age, dernier: l.dernier,
    tone: l.etat === 'arretee' ? 'bad' : l.surveiller ? 'warn' : 'info', tri: `${FERM_TABLEAU_ORDRE[l.etat]}|${String(9999 - (l.age == null ? 9999 : l.age)).padStart(4, '0')}`,
  })).sort(journeeTri);
}
// ouillages dus : contenants en bois qui contiennent du vin (aucun lot en fermentation alcoolique)
function journeeOuillages(db, R, jour, S) {
  const O = suiviOuillages(db, R); const out = [];
  (db.contenants || []).forEach((c) => {
    if (!c || c.statut === 'archive' || !contEstBois(db, c) || (R.contVol[c.id] || 0) <= 0.5) return;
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
  const S = suiviSeuils(db); const chai = voir('cuverie') || voir('ops');
  const sections = JOURNEE_SECTIONS.filter((s) => (s.id === 'previsions' ? voir('previsions') : s.id === 'hygiene' ? voir('hygiene') || voir('equipements') : chai)).map((s) => {
    let lignes = [];
    try {
      lignes = s.id === 'previsions' ? journeePrevisions(db, jour) : s.id === 'releves' ? journeeReleves(db, R, jour, S) : s.id === 'ouillages' ? journeeOuillages(db, R, jour, S) : journeeTaches(db, jour, voir);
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
