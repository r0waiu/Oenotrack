/* ============ EFFERVESCENTS HORS CHAMPAGNE : CRÉMANTS, DURÉES SUR LIES, MENTIONS (0.54.0-alpha.2) ============
   Durées minimales lues dans les cahiers des charges des appellations du lot (blocs effervescents ou méthode ancestrale) : temps sur lies
   avant dégorgement (texte « el » : « au moins 9 mois sur lies », « 12 mois en bouteille ») et délai avant mise en marché (« mm » :
   « 12 mois après le tirage », « 15 mois (non millésimé) ; 36 mois (millésimé) »). Alertes non bloquantes au dégorgement.
   Crémants : pas de mention « Grand Cru » ni « Premier Cru » (échelle des crus champenoise), appellation revendiquée proposée en
   mention ; les déclarations de tirage (AIDAC, Innov OI) restent réservées à la Champagne (profil, `sub:declarationsTirage`).
   Plafond de pressurage 150 kg / 100 L : profil de pressoir « cremant » (19-pressoir), choisi par le Vignoble pour un effervescent
   français hors Champagne. Mentions de dosage : règlement délégué (UE) 2019/33, annexe III, partie A — à vérifier. */

// mentions du dosage (teneur en sucres, g/L) — bornes à vérifier dans le texte en vigueur
const EFF_DOSAGES = [
  { id: 'brut_nature', label: 'Brut nature', max: 3 }, { id: 'extra_brut', label: 'Extra brut', max: 6 }, { id: 'brut', label: 'Brut', max: 12 },
  { id: 'extra_dry', label: 'Extra dry', max: 17 }, { id: 'sec', label: 'Sec', max: 32 }, { id: 'demi_sec', label: 'Demi-sec', max: 50 }, { id: 'doux', label: 'Doux', max: Infinity }];
// mention du dosage : brut nature seulement sans sucre ajouté (dosage 0) ; sinon la première classe dont le maximum n'est pas atteint
function effDosageMention(gL, opts) {
  if (!hasNum(gL)) return null; const g = num(gL); if (g < 0) return null; const ajoute = !(opts && opts.sansAjout === true);
  if (g < 3 && (!ajoute || g === 0)) return EFF_DOSAGES[0];
  // 0.58.0-alpha.2 : bornes du règlement délégué (UE) 2019/33, annexe III partie B — brut « inférieure à 12 g/L » ; extra brut 0 à 6,
  // extra dry 12 à 17, sec 17 à 32, demi-sec 32 à 50 g/L inclus (une teneur à la limite de deux mentions : la plus sèche) ; doux « supérieure
  // à 50 g/L ». Tolérance de l'étiquetage par rapport à l'analyse (± 3 g/L, même annexe) non appliquée : mention calculée sur le dosage saisi.
  return EFF_DOSAGES.slice(1).find((d) => (d.id === 'brut' ? g < d.max : g <= d.max)) || EFF_DOSAGES[EFF_DOSAGES.length - 1];
}
// durées d'un bloc de cahier des charges (mois) : sur lies, mise en marché (non millésimé, millésimé)
// 0.58.0-alpha.2 : aussi « dégorgement après 9 mois minimum » (Touraine, Montlouis) et « 12 mois minimum / au moins depuis le tirage »
// (Vouvray, Crémant de Die, Saint-Péray) ; « 12 mois depuis le tirage, dont 9 mois sur lies » (Crémant de Loire) : 9 mois sur lies
function cdcDureeSurLies(b) {
  const t = String((b && b.el) || ''); const m = t.match(/(\d+)\s*mois(?:\s*(?:minimum|au moins))?\s*(?:sur lies|en bouteilles?)/i); if (m) return num(m[1]);
  const d = t.match(/d[ée]gorgement\s+(?:apr[èe]s|au plus t[ôo]t apr[èe]s)\s+(\d+)\s*mois/i); if (d) return num(d[1]);
  const e = t.match(/(\d+)\s*mois\s*(?:minimum|au moins)?\s*(?:depuis|à compter du|apr[èe]s)\s+le\s+tirage/i); return e ? num(e[1]) : null;
}
function cdcDureeMarche(b) {
  const t = String((b && b.mm) || ''); const parts = t.split(';'); let nm = null; let mill = null;
  parts.forEach((p) => { const m = p.match(/(\d+)\s*mois/i); if (!m) return; if (/\(\s*mill[ée]sim[ée]/i.test(p) && !/non\s+mill/i.test(p)) mill = num(m[1]); else if (nm === null) nm = num(m[1]); });
  if (nm === null) { const e = String((b && b.el) || '').match(/(\d+)\s*mois[^;]*depuis le tirage/i); if (e) nm = num(e[1]); }
  return { mois: nm, millesimeMois: mill };
}
// 0.58.0-alpha.2 — date de tirage au plus tôt lue dans les blocs « el » : « tirage à partir du 1er janvier suivant la récolte » (Champagne),
// « à partir du 1er décembre (suivant / qui suit la récolte, de l'année de récolte) », « au plus tôt le 1er décembre », « après le 1er
// décembre », « 1er janvier N+1 » → { mois, jour, suivante } (janvier à juillet : année qui suit la récolte) ; plusieurs blocs : le plus tardif
const EFF_MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
function cdcTirageDes(blocs) {
  let best = null;
  (Array.isArray(blocs) ? blocs : [blocs]).forEach((b) => {
    const t = norm(String((b && b.el) || '')); const m = t.match(/tirage\s+(?:a partir du|au plus tot le|apres le|a compter du)\s+(1er|\d{1,2})\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)/); if (!m) return;
    const mois = EFF_MOIS.indexOf(m[2]) + 1; const jour = m[1] === '1er' ? 1 : num(m[1]); const x = { mois, jour, suivante: mois <= 7 };
    const cle = (y) => (y.suivante ? 12 : 0) + y.mois + y.jour / 100; if (!best || cle(x) > cle(best)) best = x;
  });
  return best;
}
// année de la récolte d'un lot : millésime, sinon la plus récente des années de sa composition (vins de réserve compris)
function effRecolteLot(db, R, lotId) {
  const l = (R && R.lots && R.lots[lotId]) || lotById(db, lotId) || {}; if (/^\d{4}$/.test(String(l.millesime || ''))) return num(l.millesime);
  let comp = null; try { comp = R && R.lots && R.lots[lotId] ? composition(db, R, lotId) : null; } catch (e) { comp = null; }
  const ans = Object.keys((comp && comp.millesimes) || {}).filter((k) => comp.millesimes[k] > 0.0005).flatMap((k) => (String(k).match(/\d{4}/g) || []).map(Number));
  return ans.length ? Math.max(...ans) : null;
}
// contrôle de la date de tirage (alerte seulement) : lots de vin de base (ou lot de tirage), date du tirage
function effTirageControle(db, R, lotIds, date, mode) { // mode : mode du tirage (0.203.0-alpha.1 : la méthode ancestrale a ses propres dates)
  const ids = (lotIds || []).filter(Boolean); const apps = effAppellationsLots(db, R, ids, mode).filter((a) => a.tirageDes); const recolte = ids.map((id) => effRecolteLot(db, R, id)).filter((x) => x);
  if (!apps.length || !recolte.length || !isoOK(date)) return { limite: '', alertes: [], appellations: apps };
  const an = Math.max(...recolte); let limite = ''; let app = null;
  apps.forEach((a) => { const d = `${an + (a.tirageDes.suivante ? 1 : 0)}-${String(a.tirageDes.mois).padStart(2, '0')}-${String(a.tirageDes.jour).padStart(2, '0')}`; if (d > limite) { limite = d; app = a; } });
  const alertes = date < limite ? [{ type: 'tirage', appellation: app.label, msg: `Tirage du ${fmtDate(date)} : le cahier des charges « ${app.label} » ne permet le tirage qu’à partir du ${fmtDate(limite)} (récolte ${an}).` }] : [];
  return { limite, recolte: an, alertes, appellations: apps };
}
// lot de tirage (fiche du lot) : vins de base d'après ses sources, date de son tirage
function effTirageControleLot(db, R, lotId) {
  const op = (db.ops || []).find((o) => o && o.type === 'tirage' && o.lotId === lotId && !(typeof estMise === 'function' && estMise(o))); if (!op) return null;
  const src = uniq((op.sources || []).map((x) => x.lotId).filter(Boolean)); return effTirageControle(db, R, src.length ? src : [lotId], op.date, op.mode || 'mixtion');
}
// millésime revendiqué (case explicite, 0.58.0-alpha.2) : lot fini, sinon lot de tirage, sinon cuvée prévue de son tirage ; à défaut
// (bases d'avant) : millésime de quatre chiffres ET « millésim » dans la désignation
function effMillesimeRevendique(db, R, lotId, fini) {
  if (fini && typeof fini.millesimeRevendique === 'boolean') return fini.millesimeRevendique;
  const l = (R && R.lots && R.lots[lotId]) || lotById(db, lotId) || {}; const l0 = lotById(db, lotId) || {};
  const b = [l.millesimeRevendique, l0.millesimeRevendique].find((x) => typeof x === 'boolean'); if (b !== undefined) return b;
  const op = (db.ops || []).find((o) => o && o.type === 'tirage' && o.lotId === lotId && o.cuveeId && o.chantierId);
  const cv = op && typeof chantierCuvee === 'function' ? chantierCuvee(db, op.chantierId, op.cuveeId) : null; if (cv && typeof cv.millesimeRevendique === 'boolean') return cv.millesimeRevendique;
  return /^\d{4}$/.test(String(l.millesime || '')) && /mill[eé]sim/i.test(`${(fini && fini.designation) || ''} ${l.designation || ''}`);
}
// mises en carton (expéditions) d'un lot fini, habillages intermédiaires compris
const effCartonsDuFini = (db, finiId) => (db.habillages || []).filter((h) => h && h.type === 'carton' && isoOK(h.date) && typeof habillageFini === 'function' && (habillageFini(db, h) || {}).id === finiId);
// 0.203.0-alpha.1 (audit L6c-02) : bloc du cahier d'après la méthode du tirage — ancestrale → « a », sinon seconde fermentation « e » ;
// tirage inconnu (vins de base, flacons reçus) : les deux, le plus exigeant ; méthode absente du cahier : tous ses blocs effervescents
const effModeTirage = (db, lotId) => { const op = (db.ops || []).find((o) => o && o.type === 'tirage' && o.lotId === lotId && !(typeof estMise === 'function' && estMise(o))); return op ? op.mode || 'mixtion' : ''; };
function effBlocsMode(B, mode) { if (!mode) return B; const M = B.filter((b) => b.k === (mode === 'ancestrale' ? 'a' : 'e')); return M.length ? M : B; }
const EFF_CATS = ['e', 'a']; // blocs effervescents (seconde fermentation) et méthode ancestrale des cahiers (16og)
// appellations effervescentes d'un lot (lotAppellations) avec leurs durées
// 0.58.0-alpha.2 : lot sans appellation sur ses parcelles → à défaut, l'appellation effervescente unique de la liste de l'exploitation
// (en Champagne : l'AOC Champagne, même absente de la liste), marquée « deduite »
function effAppellationsDefaut(db, couleur) {
  const L = ((db.lists && db.lists.appellations) || []).filter((a) => a && a.id && a.masque !== true).map((a) => ({ appId: a.id, label: a.label, cdc: typeof cdcDeListe === 'function' ? cdcDeListe(db, a.id) : null }))
    .filter((x) => x.cdc && cdcBlocs(x.cdc, { couleur: couleur || '' }).some((b) => EFF_CATS.includes(b.k)));
  if (L.length === 1) return [{ appId: L[0].appId, label: L[0].label, part: 1, deduite: true }];
  if (typeof champenois === 'function' && champenois(db)) { const c = L.find((x) => x.cdc.id === 'champagne:champagne'); return [c ? { appId: c.appId, label: c.label, part: 1, deduite: true } : { appId: '', refId: 'champagne:champagne', label: 'Champagne', part: 1, deduite: true }]; }
  return [];
}
function effAppellations(db, R, lotId, mode0) {
  const mode = mode0 !== undefined && mode0 !== null ? mode0 : effModeTirage(db, lotId);
  const lot = (R && R.lots && R.lots[lotId]) || lotById(db, lotId); if (!lot || typeof lotAppellations !== 'function') return [];
  let A = []; try { A = R && R.lots && R.lots[lotId] ? lotAppellations(db, R, lotId).filter((x) => x.appId) : []; } catch (e) { A = []; }
  if (!A.length) A = effAppellationsDefaut(db, lot.couleur);
  return A.map((x) => {
    const cdc = x.refId ? (typeof cdcDe === 'function' ? cdcDe(x.refId) : null) : typeof cdcDeListe === 'function' ? cdcDeListe(db, x.appId) : null; if (!cdc) return null;
    const B = effBlocsMode(cdcBlocs(cdc, { couleur: lot.couleur || '' }).filter((b) => EFF_CATS.includes(b.k)), mode); if (!B.length) return null;
    const mx = (L) => { const v = L.filter((n) => n !== null && n !== undefined); return v.length ? Math.max(...v) : null; };
    const ap = (db.lists.appellations || []).find((a) => a.id === x.appId) || {}; const nom = x.label || ap.label || '';
    return { appId: x.appId || x.refId, label: nom, part: x.part, ...(x.deduite ? { deduite: true } : {}), tirageDes: cdcTirageDes(B), cremant: /^cr[ée]mant\b/i.test(nom), champagne: /^champagne$/i.test(String(nom).trim()),
      surLiesMois: mx(B.map(cdcDureeSurLies)), marcheMois: mx(B.map((b) => cdcDureeMarche(b).mois)), marcheMillesimeMois: mx(B.map((b) => cdcDureeMarche(b).millesimeMois)), source: cdc.source || '' };
  }).filter(Boolean);
}
// mois ajoutés à une date (fin de mois : 30/11 + 3 mois = 28/02 ou 29/02) — cohérent avec moisEntre (27-audits, 0.58.0-alpha.2)
const ajouterMois = (iso, n) => { if (!isoOK(iso) || !hasNum(n)) return ''; const [y, m, d] = iso.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1 + num(n), 1)); const fin = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(d, fin)).padStart(2, '0')}`; };
// date du tirage d'un lot (opération de tirage, sinon dateTirage notée sur le lot)
function effDateTirage(db, lotId) { const op = (db.ops || []).find((o) => o && o.type === 'tirage' && o.lotId === lotId && !(typeof estMise === 'function' && estMise(o))); const l = lotById(db, lotId) || {}; return op ? op.date : isoOK(l.dateTirage) ? l.dateTirage : ''; }
// contrôle d'un dégorgement : temps sur lies et date de mise en marché au plus tôt (alertes non bloquantes)
// 0.58.0-alpha.2 : millésimé selon la case explicite (opts.millesimeRevendique, sinon effMillesimeRevendique) ; temps sur lies (avant le
// dégorgement) ; mise en marché « dès le » (15 / 36 mois depuis le tirage en Champagne) : alerte seulement si une mise en carton du lot fini
// (opts.fini) précède cette date
function effDegorgementControle(db, R, lotId, date, opts) {
  const o = opts || {}; const tirage = effDateTirage(db, lotId); const apps = effAppellations(db, R, lotId);
  const millesime = typeof o.millesimeRevendique === 'boolean' ? o.millesimeRevendique : effMillesimeRevendique(db, R, lotId, o.fini); const mois = typeof moisEntre === 'function' ? moisEntre(tirage, date) : null;
  const alertes = []; let marche = '';
  apps.forEach((a) => {
    if (a.surLiesMois !== null && mois !== null && mois < a.surLiesMois) alertes.push({ type: 'lies', appellation: a.label, msg: `${fmt(mois)} mois sur lies depuis le tirage du ${fmtDate(tirage)} : le cahier des charges « ${a.label} » demande au moins ${fmt(a.surLiesMois)} mois avant le dégorgement.` });
    const mm = millesime && a.marcheMillesimeMois !== null ? a.marcheMillesimeMois : a.marcheMois; if (tirage && mm !== null) { const dm = ajouterMois(tirage, mm); if (dm > marche) marche = dm; }
  });
  const cartons = o.fini && marche ? habExpeditionsDuFini(db, o.fini.id).filter((e) => e.date < marche) : []; // 0.165.0-alpha.1 : date d'expédition, plus celle de la mise en carton (cartons gardés en stock)
  if (cartons.length) alertes.push({ type: 'marche', msg: `Expédition de ${uniq(cartons.map((h) => h.code || '').filter(Boolean)).join(', ')} le ${fmtDate(cartons.map((h) => h.date).sort()[0])} avant la mise en marché possible (à partir du ${fmtDate(marche)}, ${millesime ? 'millésimé' : 'non millésimé'}).` });
  return { tirage, mois, millesime, appellations: apps, alertes, marcheDes: marche, cartonsAvant: cartons };
}
// mentions d'une cuvée : un crémant ne porte ni « Grand Cru » ni « Premier Cru » ; son appellation est proposée en tête
function effMentionsFiltrer(apps, mentions) {
  const L = Array.isArray(mentions) ? mentions.slice() : []; const cr = (apps || []).filter((a) => a.cremant);
  if (!cr.length) return L; const sans = L.filter((m) => !/^(grand|premier|1er)\s+cru$/i.test(String(m).trim()));
  return uniq([...cr.map((a) => a.label), ...sans]);
}
// appellations effervescentes de plusieurs lots (vins de base d'une cuvée)
function effAppellationsLots(db, R, lotIds, mode) { const out = {}; (lotIds || []).forEach((id) => effAppellations(db, R, id, mode).forEach((a) => { out[a.appId] = out[a.appId] || a; })); return Object.values(out); }
