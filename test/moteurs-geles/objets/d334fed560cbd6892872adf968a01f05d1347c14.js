/* ============ COPIES DE LA BASE DANS LE DOSSIER RELIÉ : MÉNAGE ET RETOUR EN ARRIÈRE (0.203.0-alpha.1, audit L2-04) ============
   Constat : chaque jour de synchronisation ajoute une copie de la base dans historique/ (« oenotrack-base-AAAA-MM-JJ.json »), jamais
   retirée — un dossier gratuit finit plein et la synchronisation s'arrête — et aucune ne pouvait se reprendre depuis l'application.
   - histoPlan : copies gardées = les HISTO_JOURS dernières copies quotidiennes, la dernière copie de chacun des HISTO_MOIS derniers mois,
     la dernière de chaque campagne ; une copie « avant remplacement » n'est jamais retirée avant HISTO_AVANT_JOURS jours ; une copie datée
     du futur (horloge fausse) et un fichier au nom inconnu ne sont jamais retirés ;
   - cloudHistoriqueElaguer : après la copie du jour, une fois par jour et par appareil ; le reste va à la corbeille du service (dossier de
     l'ordinateur ou du réseau : supprimé) ; un refus du service ne bloque jamais la synchronisation ;
   - histoListe : copies à proposer dans Sauvegarde & Drive (68gd). Rien dans la base ; état de l'appareil : histoElague (jour). */
const HISTO_JOURS = 30; const HISTO_MOIS = 12; const HISTO_AVANT_JOURS = 365; const HISTO_LOT_MAX = 60;
const HISTO_JOUR_RE = /^oenotrack-base-(\d{4}-\d\d-\d\d)\.json$/i; const HISTO_AVANT_RE = /^oenotrack-base-avant-remplacement-(\d{4}-\d\d-\d\d)(?:-(\d\d)(\d\d)\d\d)?.*\.json$/i;
// nom d'un fichier de historique/ → { nom, type: 'jour' | 'avant' | 'autre', date, heure }
function histoLire(nom) {
  const n = String(nom || ''); const j = HISTO_JOUR_RE.exec(n); if (j && isoValide(j[1])) return { nom: n, type: 'jour', date: j[1], heure: '' };
  const a = HISTO_AVANT_RE.exec(n); if (a && isoValide(a[1])) return { nom: n, type: 'avant', date: a[1], heure: a[2] ? `${a[2]}:${a[3]}` : '' };
  return { nom: n, type: 'autre', date: '', heure: '' };
}
// campagne d'une copie : celle de l'exploitation qui contient ce jour, sinon l'année viticole (du 1er août au 31 juillet)
function histoCampagne(date, campagnes) {
  const c = (campagnes || []).filter((x) => x && isoOK(x.debut) && x.debut <= date && (!isoOK(x.fin) || date <= x.fin)).sort((x, y) => (x.debut < y.debut ? 1 : -1))[0]; if (c) return `c:${c.id}`;
  const a = Number(date.slice(0, 4)); return `a:${date.slice(5) >= '08-01' ? a : a - 1}`;
}
// noms : liste de noms ou { nom: ref } ; o : { aujourdhui, campagnes } → { garder [{ nom, date, type, raison }], retirer [{ nom, date, type }] }
function histoPlan(noms, o) {
  const auj = (o && o.aujourdhui) || todayISO(); const camps = (o && o.campagnes) || []; const L = (Array.isArray(noms) ? noms : Object.keys(noms || {})).map(histoLire);
  const garde = new Map(); const mettre = (x, raison) => { if (!garde.has(x.nom)) garde.set(x.nom, { ...x, raison }); };
  L.forEach((x) => { if (x.type === 'autre' || x.date > auj) mettre(x, 'autre'); else if (x.type === 'avant' && daysBetween(x.date, auj) < HISTO_AVANT_JOURS) mettre(x, 'avant'); });
  const J = L.filter((x) => x.type === 'jour' && x.date <= auj).sort((a, b) => (a.date < b.date ? 1 : -1));
  J.slice(0, HISTO_JOURS).forEach((x) => mettre(x, 'jour'));
  const derniers = (cle, raison, max) => { const vus = new Set(); J.forEach((x) => { const k = cle(x); if (vus.has(k) || vus.size >= max) return; vus.add(k); mettre(x, raison); }); };
  derniers((x) => x.date.slice(0, 7), 'mois', HISTO_MOIS); derniers((x) => histoCampagne(x.date, camps), 'campagne', Infinity);
  return { garder: L.filter((x) => garde.has(x.nom)).map((x) => garde.get(x.nom)), retirer: L.filter((x) => !garde.has(x.nom)) };
}
// copies à proposer, de la plus récente à la plus ancienne (fichiers inconnus écartés)
function histoListe(noms) {
  return Object.keys(noms || {}).map((n) => ({ ...histoLire(n), ref: noms[n] })).filter((x) => x.type !== 'autre').sort((a, b) => (`${a.date} ${a.heure || '24'}` < `${b.date} ${b.heure || '24'}` ? 1 : -1));
}
// f : adaptateur ; e : état de l'appareil (histoElague) ; h : hôte ; res.histoRetirees, res.histoEchecs
async function cloudHistoriqueElaguer(f, dossier, e, h, res) {
  const jour = String(cloudServiceMaintenant(h)).slice(0, 10); if (!f.listerHistorique || !f.corbeille || e.histoElague === jour || (h.interrompu && h.interrompu())) return 0;
  let n = 0; let echecs = 0;
  try {
    const H = await f.listerHistorique(dossier); const plan = histoPlan(H, { aujourdhui: jour, campagnes: (h.lireLocale() || {}).campagnes }); const L = plan.retirer.sort((a, b) => (a.date < b.date ? -1 : 1)).slice(0, HISTO_LOT_MAX);
    for (const x of L) {
      if (h.interrompu && h.interrompu()) break;
      try { await f.corbeille(dossier, H[x.nom], 'historique'); n += 1; } catch (er) { if (er && (er.auth || er.reseau)) break; echecs += 1; if (echecs >= 5) break; }
    }
    if (plan.retirer.length <= L.length || echecs) e.histoElague = jour;
  } catch (er) { /* le ménage ne bloque pas la synchronisation : repris une autre fois */ }
  if (n) res.histoRetirees = n; if (echecs) res.histoEchecs = echecs; return n;
}
