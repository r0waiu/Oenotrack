/* ============ REGISTRES À UNE DATE, DATES PROPRES À CHAQUE LIGNE D'UNE SAISIE (0.173.0-alpha.1 — lot T5 des priorités) ============
   1. Situation à une date passée : tous les registres se calculent sur la base telle que ses saisies la décrivent à cette date. situationBase
      rend une base réduite (jamais enregistrée) où ne restent que les opérations, lots, analyses, arrivages, entrées d'hygiène… datés de ce
      jour au plus tard ; le rejeu de cette base donne volumes, stades, restants et stocks à la fin de ce jour. Les saisies sont lues telles
      qu'elles sont aujourd'hui (une opération corrigée depuis est prise corrigée) ; les fiches sans date (contenants, produits, parcelles,
      opérateurs) sont celles d'aujourd'hui.
   2. Date et heure propres à chaque mouvement d'une saisie multiple (f.mouvs[].date / .heure) et à chaque contenant du tableau « Autres
      contenants » (f.multi[].ov.date / .heure). Rien de nouveau dans la base : chaque opération a toujours eu sa date ; op.heure (déjà lue par
      le rejeu depuis la 0.58) est maintenant écrite par ces formulaires. Les lignes sont enregistrées dans l'ordre des dates et des heures,
      les volumes étant contrôlés au fur et à mesure ; le rang des lignes (op.groupe.rang) reste celui du formulaire. */

/* ---------- situation à une date ---------- */
// collections datées : clé → date d'un élément (un élément sans date est gardé)
const SITUATION_DATEES = {
  ops: (x) => x.date, lotsFinis: (x) => x.date, arrivages: (x) => x.date, analyses: (x) => x.date, hygiene: (x) => x.date, habillages: (x) => x.date, degustations: (x) => x.date,
  maintenance: (x) => x.date, mouvementsMaintenance: (x) => x.date, mouvementsHygiene: (x) => x.date, regulStocks: (x) => x.date, caissesMouvements: (x) => x.date, comptesMouvements: (x) => x.date, echantillons: (x) => x.date, dossiersFacon: (x) => x.date, // 0.193.0-alpha.1
  alertes: (x) => x.date, journalPressoir: (x) => String(x.quand || '').slice(0, 10),
  rappels: (x) => x.date, materielPrete: (x) => x.date, blocages: (x) => String(x.le || '').slice(0, 10), // 0.190.0-alpha.1
};
const SITUATION_GARDEES = 4;
const _situations = new WeakMap(); // base → { date: base réduite } (quelques dates, les plus anciennes consultées retirées)
// une situation passée est-elle demandée ? (date valide, avant aujourd'hui)
const situationPassee = (date, aujourdhui) => isoValide(date) && date < (aujourdhui || todayISO());
function situationBase(db, date) {
  if (!db || !isoValide(date)) return db;
  let m = _situations.get(db); if (!m) { m = new Map(); _situations.set(db, m); }
  if (m.has(date)) { const x = m.get(date); m.delete(date); m.set(date, x); return x; }
  const out = { ...db };
  Object.keys(SITUATION_DATEES).forEach((k) => { if (Array.isArray(db[k])) out[k] = db[k].filter((x) => { if (!x) return false; const d = SITUATION_DATEES[k](x); return !isoOK(d) || d <= date; }); });
  // un lot existe dès l'opération qui le crée (sinon : sa date)
  const parId = {}; (db.ops || []).forEach((o) => { if (o && o.id) parId[o.id] = o; });
  out.lots = (db.lots || []).filter((l) => { if (!l) return false; const o = l.opId ? parId[l.opId] : null; const d = o ? o.date : l.date; return !isoOK(d) || d <= date; });
  // un déclassement décidé après cette date était encore en attente
  if (Array.isArray(out.alertes)) out.alertes = out.alertes.map((a) => { if (!isoOK(a.decidedOn) || a.decidedOn <= date) return a; const b = { ...a, statut: 'attente' }; delete b.decidedOn; delete b.decidePar; delete b.decisionOpId; return b; });
  // expéditions d'une mise en carton parties après cette date
  if (Array.isArray(out.habillages)) out.habillages = out.habillages.map((h) => (Array.isArray(h.expeditions) && h.expeditions.some((e) => e && isoOK(e.date) && e.date > date) ? { ...h, expeditions: h.expeditions.filter((e) => e && !(isoOK(e.date) && e.date > date)), destinataire: '', ref: '' } : h));
  if (m.size >= SITUATION_GARDEES) m.delete([...m.keys()][0]);
  m.set(date, out); return out;
}
// { db, R, date, passee } : base et état rejoué d'un écran de registres ; date d'aujourd'hui ou à venir : la base entière, comme avant
function situation(db, R, date, aujourdhui) {
  if (!situationPassee(date, aujourdhui)) return { db, R, date: isoValide(date) ? date : aujourdhui || todayISO(), passee: false };
  const d = situationBase(db, date); return { db: d, R: getR(d), date, passee: true };
}
// campagne d'un bilan arrêté à une date : { ...campagne, fin } ; date hors de la campagne : la campagne entière
const situationCampagne = (c, date) => (c && isoValide(date) && date >= c.debut && date < c.fin ? { ...c, fin: date, arrete: date } : c);
// stocks ajoutés à l'état des stocks : flacons finis, flacons habillés, produits de maintenance suivis → lignes du registre
function situationStocksPlus(db, date) {
  const out = []; const q = (x) => (x ? qLabel(x) : '');
  (db.lotsFinis || []).forEach((f) => { if (!f || !f.id || (f.date && f.date > date)) return; const nb = habStock(db, { type: 'fini', id: f.id }, { date }); if (nb > 0) out.push(['Flacons finis (non habillés)', f.designation || '', f.code || '', q(f.qualif), nb, 'flacons']); });
  habillages(db).forEach((h) => { if (h.date && h.date > date) return; const nb = habStock(db, { type: 'habillage', id: h.id }, { date }); if (!(nb > 0)) return; const f = habillageFini(db, h) || {}; out.push([h.type === 'carton' ? 'Flacons en cartons' : 'Flacons habillés', h.designation || f.designation || '', h.code || '', q(f.qualif), nb, 'flacons']); });
  (db.produitsMaintenance || []).forEach((p) => { if (!p || !p.suiviStock) return; const s = maintStock(db, p.id, date); if (s > 0) out.push(['Produit de maintenance', p.nom || '', '', '', s, p.unite || '']); });
  return out;
}

/* ---------- heure d'une opération (mouvements, opérations sur plusieurs contenants) ---------- */
const OPS_AVEC_HEURE = ['transfert', 'soutirage', 'debourbage', 'intrant', 'suivi', 'froid', 'filtration', 'jaugeage', 'sortie', 'etape', 'casse' /* 0.181.0-alpha.1 */, 'assemblage', 'reprise', 'tirage', 'degorgement', 'preparation', 'entree_mout' /* 0.196.0-alpha.1 : saisie seule */];
// heure de l'opération, d'une pesée ou d'un marc (registres, journal)
const opHeureTexte = (o) => { const h = (o && (o.heure || (o.pesee && o.pesee.heure) || (o.marc && o.marc.heureDebut))) || ''; return OP_HEURE_RE.test(String(h)) ? String(h).slice(0, 5) : ''; };
// heure écrite dans la spécification : { heure } | {} | { msg }
function ligneHeureSpec(type, f) {
  if (!OPS_AVEC_HEURE.includes(type)) return {}; const h = String((f || {}).heure || '').trim(); if (!h) return {};
  return heureOK(h) ? { heure: h } : { msg: 'Heure invalide (hh:mm).' };
}

/* ---------- date et heure propres d'une ligne ---------- */
// date d'une ligne : la sienne, sinon celle de la première
const ligneDate = (f, x) => (isoOK((x || {}).date) ? x.date : (f || {}).date || '');
const ligneADate = (f, x) => !!(x && ((isoOK(x.date) && x.date !== (f || {}).date) || x.heure));
// date et heure d'une opération (ou d'un formulaire planifié) g gardées comme valeurs propres quand elles diffèrent de la première ligne f
function ligneDatesDepuis(f, g) {
  const out = {}; if (isoOK((g || {}).date) && g.date !== (f || {}).date) out.date = g.date;
  if ((g || {}).heure && (g.heure !== (f || {}).heure || out.date)) out.heure = g.heure; return out;
}
// état du formulaire g d'une ligne : date et heure de la ligne x ; l'heure de la première ligne ne vaut que pour le même jour
function ligneDatesPoser(g, f, x) {
  const d = ligneDate(f, x); g.date = d; g.heure = (x && x.heure) || (d === (f || {}).date ? (f || {}).heure || '' : ''); return g;
}
/* ordre d'enregistrement des lignes d'une saisie : date, puis heure entre deux lignes du même jour qui en ont une, sinon ordre du formulaire
   → rangs des spécifications. Une ligne sans heure garde sa place par rapport à ses voisines du même jour. */
function lignesOrdre(specs) {
  const L = (specs || []).map((s, i) => ({ i, d: String((s || {}).date || ''), h: opHeure(s) })); const jours = {};
  L.forEach((x) => { (jours[x.d] = jours[x.d] || []).push(x); });
  return Object.keys(jours).sort().flatMap((d) => { const J = jours[d]; const H = J.filter((x) => x.h).sort((a, b) => (a.h < b.h ? -1 : a.h > b.h ? 1 : a.i - b.i)); let k = 0; return J.map((x) => (x.h ? H[k++] : x)); }).map((x) => x.i);
}
// dates extrêmes d'une saisie : { du, au, n (nombre de dates différentes) }
function lignesDates(specs) { const D = uniq((specs || []).map((s) => (s || {}).date).filter((d) => isoOK(d))).sort(); return { du: D[0] || '', au: D[D.length - 1] || '', n: D.length }; }
// ligne d'une saisie sur plusieurs contenants (f.multi) : sa date et son heure sont des valeurs propres
const multiDates = (a) => ({ date: ((a || {}).ov || {}).date, heure: ((a || {}).ov || {}).heure });
