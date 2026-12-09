/* ============ PLAN DE NETTOYAGE — NOUVELLES EXIGENCES (0.80.0-alpha.1, audit des fréquences, lot 4) ============
   Choix validés par l'exploitation : allergènes « avant un vin sans cet allergène » ; fermetures « report au 1er jour ouvert ».
   Déclencheurs des règles de l'exploitation (16ce, gardés dans declencheursPlus pour les versions antérieures) :
   - avant chaque utilisation (contenant : chaque remplissage ; matériel : chaque jour d'utilisation) sans passage dans les N heures
     précédentes → non conforme ;
   - après un contrôle non conforme d'une entrée du journal (controle.resultat = non_conforme) : nouveau passage à faire ;
   - après une intervention de maintenance faite sur le matériel (db.maintenance) ;
   - allergène : passage d'un vin qui contient un allergène (intrants du lot et de ses ancêtres, liste des produits) à un vin qui ne le
     contient pas, sans passage entre les deux → non conforme (contenants : remplissage ; matériel : utilisations successives ;
     locaux : transferts successifs) ;
   - changement de couleur vers plus clair (rouge → rosé → blanc), même logique ;
   - le N-ième jour de la semaine du mois (1er lundi, dernier vendredi) et un jour du mois (le 15 ; mois plus court : son dernier jour).
   Condition « pendant une activité » (pressurage, tirage, dégorgement, mise en bouteille, et N jours après).
   Périodes de fermeture : settings.hygieneFermetures = [{ id, du, au, libelle }] ; l'échéance d'une fréquence calendaire qui tombe pendant
   une fermeture est reportée au premier jour ouvert (une tâche par report, passage fait après l'échéance d'origine compté). */

const HYG_ACTIVITES = [['pressurage', 'Pressurage'], ['tirage', 'Tirage'], ['degorgement', 'Dégorgement'], ['mise', 'Mise en bouteille']];
// jours de chaque activité (opérations de la base), calculés une fois par base
const _hygActJours = new WeakMap();
function hygActiviteJours(db) {
  if (db && _hygActJours.has(db)) return _hygActJours.get(db);
  const J = { pressurage: [], tirage: [], degorgement: [], mise: [] };
  (db && db.ops || []).forEach((o) => {
    if (!o || !isoOK(o.date)) return; const mise = typeof estMise === 'function' && estMise(o);
    if (o.type === 'pressurage') J.pressurage.push(o.date); else if (o.type === 'degorgement') J.degorgement.push(o.date); else if (o.type === 'tirage') (mise ? J.mise : J.tirage).push(o.date);
  });
  Object.keys(J).forEach((k) => { J[k] = uniq(J[k]).sort(); }); if (db) _hygActJours.set(db, J); return J;
}
// une des activités a eu lieu le jour d ou dans les N jours avant ?
function hygActiviteOk(db, activites, jours, d) {
  const J = hygActiviteJours(db); const n = Math.max(0, Math.round(num(jours) || 0)); const d0 = addDays(d, -n);
  return (activites || []).some((a) => (J[a] || []).some((x) => x >= d0 && x <= d));
}

/* ---------- couleur et allergènes d'un contenu ---------- */
const HYG_COULEUR_RANG = { rouge: 1, rose: 2, blanc: 3 };
// couleur la plus foncée des lots (rouge < rosé < blanc) ; '' si inconnue
function hygCouleurLots(R, lots) {
  let best = ''; (lots || []).forEach((l) => { const c = ((R && R.lots && R.lots[l]) || {}).couleur; if (HYG_COULEUR_RANG[c] && (!best || HYG_COULEUR_RANG[c] < HYG_COULEUR_RANG[best])) best = c; });
  return best;
}
const hygCouleurNom = (c) => (c === 'rose' ? 'vin rosé' : c === 'rouge' ? 'vin rouge' : c === 'blanc' ? 'vin blanc' : '');
// changement vers plus clair ? → { de, vers } ou null
function hygCouleurChange(av, ap) { return av && ap && HYG_COULEUR_RANG[ap] > HYG_COULEUR_RANG[av] ? { de: av, vers: ap } : null; }
// allergènes apportés aux lots (intrants du lot et de ses ancêtres) — cache dans le contexte des tâches
function hygAllergenesLots(ctx, lots) {
  const C = ctx._allerg || (ctx._allerg = new Map()); const S = new Set();
  (lots || []).forEach((l) => {
    if (!C.has(l)) {
      const A = new Set(); let rows = [];
      try { rows = intrantsForLots(ctx.db, ctx.ev.R, [l], true); } catch (e) { rows = []; }
      rows.forEach((r) => (typeof allergenesDe === 'function' ? allergenesDe((ctx.db.produits || []).find((p) => p && p.id === r.produitId)) : []).forEach((a) => A.add(a)));
      C.set(l, A);
    }
    C.get(l).forEach((a) => S.add(a));
  });
  return S;
}
// allergènes surveillés présents avant et absents après → liste (vide : rien à signaler)
function hygAllergenePerdu(av, ap, surveilles) { return [...av].filter((a) => !ap.has(a) && (!(surveilles || []).length || surveilles.includes(a))); }
const hygAllergenesNoms = (L) => L.map((a) => (typeof allergeneCourt === 'function' ? allergeneCourt(a) : a)).join(', ');

/* ---------- jours du mois ---------- */
const hygFinMois = (an, m) => new Date(Date.UTC(an, m, 0)).getUTCDate();
const hygIso = (an, m, j) => `${an}-${String(m).padStart(2, '0')}-${String(j).padStart(2, '0')}`;
// date du N-ième jour de la semaine du mois (rang 5 = dernier) ; jour 1 = lundi … 7 = dimanche
function hygNemeJourDate(an, m, rang, jour) {
  if (rang === 5) { let d = hygIso(an, m, hygFinMois(an, m)); while (hygJourSemaine(d) !== jour) d = addDays(d, -1); return d; }
  let d = hygIso(an, m, 1); while (hygJourSemaine(d) !== jour) d = addDays(d, 1); return addDays(d, 7 * (Math.max(1, Math.min(4, rang)) - 1));
}
const hygJourMoisDate = (an, m, jour) => hygIso(an, m, Math.min(jour, hygFinMois(an, m)));
// échéances des 12 mois précédents, du mois de t et du suivant (triées) — 0.78.0-alpha.2 (F05) : une échéance manquée reste
function hygEcheancesMois(f, t) {
  const an = Number(String(t).slice(0, 4)); const m = Number(String(t).slice(5, 7)); const out = [];
  [-12, -11, -10, -9, -8, -7, -6, -5, -4, -3, -2, -1, 0, 1].forEach((k) => { let mm = m + k; let aa = an; while (mm < 1) { mm += 12; aa -= 1; } while (mm > 12) { mm -= 12; aa += 1; } out.push(f.type === 'regleNemeJour' ? hygNemeJourDate(aa, mm, f.rang, f.jour) : hygJourMoisDate(aa, mm, f.jour)); });
  return out;
}

/* ---------- tâches des nouveaux déclencheurs ---------- */
// paires à comparer : contenant → (contenu d'avant la vidange, contenu versé) de chaque remplissage ; matériel → utilisations successives ;
// local → transferts successifs (choix validé « par les transferts »)
function hygPaires(ctx, c) {
  if (c.type === 'contenant') return ctx.evDe(c.id).filter((x) => x.type === 'remplissage' && (x.avantLots || []).length).map((x) => [{ date: x.depuisVidange || addDays(x.date, -365), lots: x.avantLots }, { date: x.date, opId: x.opId, lots: x.lots || [] }]);
  const S = c.type === 'equipement' ? (ctx.ev.usages[c.id] || []).map((u) => ({ date: u.date, opId: u.opId, lots: ctx.lotsDeOp ? ctx.lotsDeOp(u.opId) : [] })) : ctx.transferts().map((u) => ({ date: u.date, opId: u.opId, lots: u.lots }));
  return S.slice(1).map((u, i) => [S[i], u]);
}
// changement (comparer → { de, vers, extra } | null) sans passage au journal entre les deux → non conforme
function hygChangementTaches(ctx, e, c, comparer, cle) {
  const { db, t, depuis, I, push } = ctx; const k = `${c.type}:${c.id}`; const act = actionNom(db, e.actionId);
  hygPaires(ctx, c).forEach(([p, u]) => {
    if (u.date < depuis || u.date > t || daysBetween(u.date, t) > HYG_ECHUES_JOURS) return; const ch = comparer(p.lots, u.lots); if (!ch || hygFait(I, k, e.actionId, p.date, u.date)) return;
    push(e, { cible: { type: c.type, id: c.id }, cle: `pn:${e.id}:${cle}:${c.id}:${u.opId}`, etat: 'nonconforme', date: u.date, opId: u.opId, ...ch.extra, msg: `${c.nom} — ${ch.de} puis ${ch.vers} le ${fmtDate(u.date)}, sans « ${act} » au journal entre les deux.` });
  });
}
// interventions de maintenance faites sur un équipement (nommé, ou par sa ligne du plan de maintenance)
function hygMaintenancesDe(db, eqId) {
  return (db.maintenance || []).filter((m) => m && m.statut !== 'ouverte' && isoOK(m.date) && (m.equipementId === eqId || (!m.equipementId && m.entreeId && typeof maintEquipements === 'function' && maintEquipements(db, (planMaintenance(db).find((x) => x.id === m.entreeId) || {})).some((x) => x.id === eqId))));
}
// ctx de hygTaches ; e : ligne ; f : fréquence équivalente (regle*) ; c : cible concrète
function hygFreqTachesPlus(ctx, e, f, c) {
  const { db, t, depuis, ev, I, push } = ctx; const k = `${c.type}:${c.id}`; const base = { cible: { type: c.type, id: c.id } }; const act = actionNom(db, e.actionId); const lib = f.lib || '';
  const fen = (d) => d >= depuis && d <= t && daysBetween(d, t) <= HYG_ECHUES_JOURS;
  switch (f.type) {
    case 'regleUtilisation': {
      const j = Math.max(1, Math.ceil(num(f.heures || 24) / 24));
      const D = c.type === 'contenant' ? ctx.evDe(c.id).filter((x) => x.type === 'remplissage').map((x) => ({ date: x.date, opId: x.opId })) : c.type === 'equipement' ? (ev.usages[c.id] || []).map((u) => ({ date: u.date, opId: u.opId })) : [];
      const vu = new Set();
      D.filter((x) => fen(x.date)).forEach((x) => { if (vu.has(x.date)) return; vu.add(x.date); if (hygFait(I, k, e.actionId, addDays(x.date, -j), x.date)) return;
        push(e, { ...base, cle: `pn:${e.id}:util:${c.id}:${x.date}`, etat: 'nonconforme', date: x.date, opId: x.opId, msg: `${c.nom} — utilisation du ${fmtDate(x.date)} sans « ${act} » au journal dans les ${num(f.heures || 24)} h précédentes.` }); });
      break;
    }
    case 'regleControleNC': {
      (I[k] || []).filter((h) => h && h.controle && h.controle.resultat === 'non_conforme' && fen(h.date)).forEach((h) => {
        const refait = (I[k] || []).some((h2) => h2 !== h && (h2._de || h2.id) !== (h._de || h.id) && hygSatisfait(e.actionId, h2.actionId) && h2.date >= h.date && !(h2.controle && h2.controle.resultat === 'non_conforme'));
        if (refait) return; const ech = addDays(h.date, 1);
        push(e, { ...base, cle: `pn:${e.id}:cnc:${c.id}:${h._de || h.id}`, etat: t > ech ? 'nonconforme' : 'afaire', /* reprise immédiate : non conforme si rien n'est refait (rapport d'audit) */ date: h.date, echeance: ech, msg: `${c.nom} — contrôle non conforme le ${fmtDate(h.date)} : « ${act} » à refaire.` });
      });
      break;
    }
    case 'regleMaintenance': {
      if (c.type !== 'equipement') break;
      hygMaintenancesDe(db, c.id).filter((m) => fen(m.date)).forEach((m) => { if (hygFait(I, k, e.actionId, m.date)) return; const ech = addDays(m.date, 1);
        push(e, { ...base, cle: `pn:${e.id}:mnt:${c.id}:${m.id}`, etat: t > ech ? 'retard' : 'afaire', date: m.date, echeance: ech, msg: `${c.nom} — ${act} après l’intervention de maintenance du ${fmtDate(m.date)}.` }); });
      break;
    }
    case 'regleAllergene': hygChangementTaches(ctx, e, c, (a, b) => { const L = hygAllergenePerdu(hygAllergenesLots(ctx, a), hygAllergenesLots(ctx, b), f.allergenes); return L.length ? { de: `vin avec ${hygAllergenesNoms(L)}`, vers: `vin sans ${hygAllergenesNoms(L)}`, extra: { allergenes: L } } : null; }, 'allerg'); break;
    case 'regleCouleur': hygChangementTaches(ctx, e, c, (a, b) => { const ch = hygCouleurChange(hygCouleurLots(ev.R, a), hygCouleurLots(ev.R, b)); return ch ? { de: hygCouleurNom(ch.de), vers: hygCouleurNom(ch.vers), extra: { couleur: ch } } : null; }, 'coul'); break;
    case 'regleNemeJour': case 'regleJourMois': {
      const E = hygEcheancesMois(f, t);
      E.forEach((ech, i) => {
        // une échéance manquée reste jusqu'au passage (même tardif) ou à sa clôture ; un passage dans les 3 jours avant compte
        if (ech < depuis || t < addDays(ech, -1) || daysBetween(ech, t) > HYG_ECHUES_JOURS) return; void i;
        if (hygFait(I, k, e.actionId, addDays(ech, -3))) return;
        push(e, { ...base, cle: `pn:${e.id}:mois:${c.id}:${ech}`, etat: t > ech ? 'retard' : 'afaire', echeance: ech, msg: `${c.nom} — ${act} : ${lib} (échéance le ${fmtDate(ech)}).` });
      });
      break;
    }
    default: break;
  }
}

/* ---------- périodes de fermeture ---------- */
const HYG_FERMETURES_MAX = 40; const HYG_FERMETURE_LIB_MAX = 80;
// fréquences calendaires (échéance reportée au premier jour ouvert)
const HYG_FREQ_CALENDAIRES = ['quotidien', 'milieuSemaine', 'finSemaine', 'quinzaine', 'rotation', 'mensuel', 'trimestriel', 'annuel', 'periodique', 'regleJours', 'regleNemeJour', 'regleJourMois'];
const hygFermetures = (db) => (Array.isArray(db && db.settings && db.settings.hygieneFermetures) ? db.settings.hygieneFermetures : []).filter((x) => x && isoOK(x.du) && isoOK(x.au) && x.du <= x.au);
// → null (correct) ou { msg, champ } — champ : fermetures.<i>.du | au | libelle
function hygFermeturesControle(L) {
  if (!Array.isArray(L)) return { msg: 'Liste des fermetures invalide.', champ: 'fermetures' };
  if (L.length > HYG_FERMETURES_MAX) return { msg: `Au plus ${HYG_FERMETURES_MAX} périodes de fermeture.`, champ: 'fermetures' };
  for (let i = 0; i < L.length; i += 1) {
    const x = L[i] || {};
    if (!isoOK(x.du)) return { msg: 'Date de début invalide.', champ: `fermetures.${i}.du` };
    if (!isoOK(x.au)) return { msg: 'Date de fin invalide.', champ: `fermetures.${i}.au` };
    if (x.au < x.du) return { msg: 'La fin ne peut pas venir avant le début.', champ: `fermetures.${i}.au` };
    if (daysBetween(x.du, x.au) > 366) return { msg: 'Une fermeture dure au plus un an.', champ: `fermetures.${i}.au` };
    if (String(x.libelle || '').length > HYG_FERMETURE_LIB_MAX) return { msg: `Libellé trop long (${HYG_FERMETURE_LIB_MAX} caractères au plus).`, champ: `fermetures.${i}.libelle` };
  }
  return null;
}
function hygFermeturesSet(db, L, uid) {
  const pb = hygFermeturesControle(L); if (pb) return fail(pb.msg, { champ: pb.champ });
  db.settings = db.settings || {}; const ids = new Set();
  const out = L.map((x) => { let id = String(x.id || '').slice(0, 40); if (!id || ids.has(id)) id = nid(db, 'fe'); ids.add(id); return { id, du: x.du, au: x.au, libelle: String(x.libelle || '').trim().slice(0, HYG_FERMETURE_LIB_MAX), ...(x.par ? { par: x.par, le: x.le } : { par: uid || '', le: new Date().toISOString() }) }; }).sort((a, b) => (a.du < b.du ? -1 : a.du > b.du ? 1 : 0));
  if (out.length) db.settings.hygieneFermetures = out; else delete db.settings.hygieneFermetures;
  return okr({ n: out.length });
}
// « Reportée au 04/01/2027 (fermeture : Fêtes) » — affiché à côté du message de la tâche
const hygReportTexte = (x) => (x && x.report ? `Reportée au ${fmtDate(x.report.a)} (fermeture : ${x.report.libelle || '—'})` : '');
// période de fermeture qui contient d (null sinon)
const hygFermetureDe = (F, d) => (F || []).find((x) => d >= x.du && d <= x.au) || null;
// premier jour ouvert à partir de d (fermetures qui se suivent ou se chevauchent comprises)
function hygJourOuvert(F, d) { let x = d; let p = hygFermetureDe(F, x); let n = 0; while (p && n < 60) { x = addDays(p.au, 1); p = hygFermetureDe(F, x); n += 1; } return x; }
// push d'une fréquence calendaire : échéance (ou jour dû) pendant une fermeture → reportée au premier jour ouvert ; un passage fait depuis
// l'échéance d'origine suffit ; reports d'une même ligne et d'une même cible au même jour réunis en une tâche
function hygFermeturePush(push, F, ctx) {
  const { I, t } = ctx; const vus = ctx._fermVus || (ctx._fermVus = new Set());
  return (e, x) => {
    const d0 = x.echeance || x.date; const p = d0 ? hygFermetureDe(F, d0) : null; if (!p || x.etat === 'nonconforme') { push(e, x); return; }
    const a = hygJourOuvert(F, d0); const k = `${x.cible.type}:${x.cible.id}`;
    if (hygFait(I, k, e.actionId, d0)) return;
    const cle = `pn:${e.id}:ferm:${x.cible.id}:${a}`; if (vus.has(cle)) return; vus.add(cle);
    push(e, { ...x, cle, echeance: a, etat: t > a ? 'retard' : 'afaire', report: { de: d0, a, fermetureId: p.id, libelle: p.libelle || `du ${fmtDate(p.du)} au ${fmtDate(p.au)}` } }); // message d'origine gardé (traduit) ; report affiché à part (hygReportTexte)
  };
}
