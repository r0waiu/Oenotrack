/* =================================================================================================
   16nc-declarations-annuelles.js — 0.192.0-alpha.1 : déclaration annuelle d'inventaire (DAI), déclaration de stock au 31 juillet,
   procès-verbal de clôture annuelle. Trois documents expérimentaux (« dai », « stockJuillet », « clotureAnnuelle » de
   DOCS_EXPERIMENTAUX) : Œnotrack prépare les données, rien n'est envoyé ; taux et dates limites « à vérifier ».
   Relevé le 24/12/2026 (documents lus hors dépôt) : notice eDAI et page « déclaration annuelle d'inventaire » de la douane, code
   général des impôts, annexe IV, art. 50-0 K, L et M (taux de pertes), règlement délégué (UE) 2018/273, art. 32, et règlement
   d'exécution (UE) 2018/274, art. 21 (clôture annuelle) et 23 (contenu de la déclaration de stock).
   db.declarationsAnnuelles = [{ id, quoi: dai | stock | cloture, numero (DAI-AAAA, STK-AAAA, CLO-AAAA), debut, fin (dernier jour de
     l'exercice, ou date du stock), dateInventaire, statut: brouillon | deposee, valeurs { [ligne]: { reel, pertes, base_<poste>,
     regime, maxPerso (litres), sites { [siteId]: litres }, code, type, notes } }, ecartNotes, declarant, faitA, signataire, notes,
     deposeLe, reference, instantane { lignes, declarant, le }, historique, par, le, maj, majPar }]
   settings.exercice = { type: recoltant | cooperative | negociant, cloture (MM-JJ, négociant seulement), taux: detail | global, par, le }
   Aucune valeur calculée n'est gardée avant le dépôt : seules les valeurs saisies ou corrigées le sont.
   ================================================================================================= */

const DA_QUOI = [
  { id: 'dai', doc: 'dai', prefixe: 'DAI', label: 'Déclaration annuelle d’inventaire (DAI)', court: 'Inventaire annuel', pour: 'Douane', fichier: 'inventaire-annuel' },
  { id: 'stock', doc: 'stockJuillet', prefixe: 'STK', label: 'Déclaration de stock au 31 juillet', court: 'Stock au 31 juillet', pour: 'Douane ou interprofession', fichier: 'stock-31-juillet' },
  { id: 'cloture', doc: 'clotureAnnuelle', prefixe: 'CLO', label: 'Procès-verbal de clôture annuelle', court: 'Clôture annuelle', pour: 'À garder avec vos registres', fichier: 'cloture-annuelle' },
];
// 0.204.0-alpha.1 (audit L5-18, L5-21) : ce que les volumes comptent ; une déclaration déposée garde ses mentions
const daMentions = (db, d) => (d && d.statut === 'deposee' && d.instantane ? d.instantane.mentions || [] : drmMentions(db, d.fin));
const daDef = (quoi) => DA_QUOI.find((x) => x.id === quoi) || null;
const DA_TYPES = [{ id: 'recoltant', label: 'Récoltant' }, { id: 'cooperative', label: 'Cave coopérative' }, { id: 'negociant', label: 'Négociant' }];
const DA_CLOTURE_VITICOLE = '07-31';
const DA_MENTION = 'Document préparatoire : les valeurs sont à reporter dans le service en ligne de la douane. Rien n’est envoyé ; taux et dates à vérifier.';
const DA_MENTION_STOCK = 'Document préparatoire : les valeurs sont à reporter dans le service en ligne STOCK de la douane, ou auprès de votre interprofession (récoltants et coopératives de Champagne et d’Alsace). Rien n’est envoyé ; dates à vérifier.';
const DA_MENTION_CLOTURE = 'Procès-verbal préparé par Œnotrack : à relire, dater et signer. Il ne remplace pas la clôture de votre comptabilité matières.';
const DA_TAUX_SOURCE = 'Code général des impôts, annexe IV, art. 50-0 K, L et M (relevé le 24/12/2026, à vérifier).';
// postes de pertes : [id, libellé, ce que la base compte]
const DA_POSTES = [
  ['elaboration', 'Élaboration', 'Volumes mis en œuvre'],
  ['conditionnement', 'Conditionnement', 'Volumes mis en flacons'],
  ['bois', 'Stockage sous bois', 'Stock moyen sous bois'],
  ['etanche', 'Stockage en cuve étanche', 'Stock moyen en cuve'],
  ['apres', 'Après conditionnement', 'Flacons sortis'],
  ['bouteilles', 'Élaboration en flacons (méthode traditionnelle)', 'Vin tiré en flacons'],
];
// régimes de taux (en %) : poste → taux ; « perso » : volume maximum saisi (autorisation particulière)
const DA_REGIMES = [
  { id: 'detail', label: 'Taux détaillés par opération', taux: { elaboration: 1.5, conditionnement: 0.7, bois: 4.5, etanche: 0.7, apres: 0.3 } },
  { id: 'global', label: 'Taux annuel global (option)', taux: { bois: 6, etanche: 3.5 } },
  { id: 'traditionnelle', label: 'Mousseux de méthode traditionnelle', taux: { bouteilles: 1.5 } },
  { id: 'intermediaire', label: 'Produits intermédiaires', taux: { elaboration: 1.5, conditionnement: 0.7, bois: 5, etanche: 0.7, apres: 0.3 } },
  { id: 'perso', label: 'Volume maximum personnalisé (autorisation)', taux: {} },
];
const daRegime = (id) => DA_REGIMES.find((x) => x.id === id) || DA_REGIMES[0];
const daPosteLabel = (id) => (DA_POSTES.find((x) => x[0] === id) || [id, id])[1];
const daL = (x) => { const v = Math.round(num(x) * 10) / 10; return Object.is(v, -0) ? 0 : v; };
const daHL5 = (l) => Math.round(num(l) * 1000) / 100000;

/* ---------- exercice et dates limites ---------- */
function daTypePropose(db) {
  if (typeof caCoopActif === 'function' && caCoopActif(db)) return 'cooperative';
  const s = (((db || {}).settings || {}).declarationTirage || {}).statut || ((((db || {}).entreprise || {}).statuts || [])[0]) || ''; return DA_TYPES.some((x) => x.id === s) ? s : 'recoltant';
}
function daReglage(db) {
  const s = ((db && db.settings) || {}).exercice || {}; const type = DA_TYPES.some((x) => x.id === s.type) ? s.type : daTypePropose(db);
  const cloture = type === 'negociant' && daClotureOk(s.cloture) ? s.cloture : DA_CLOTURE_VITICOLE; return { type, cloture, taux: s.taux === 'global' ? 'global' : 'detail', enregistre: !!s.le };
}
const daClotureOk = (x) => /^\d{2}-\d{2}$/.test(String(x || '')) && (x === '02-29' || isoValide(`2001-${x}`));
function daReglageSet(db, patch, uid, maintenant) {
  const p = patch || {}; const a = daReglage(db); const type = p.type === undefined ? a.type : p.type; if (!DA_TYPES.some((x) => x.id === type)) return fail('Choisissez qui déclare.', { champ: 'type' });
  let cloture = p.cloture === undefined ? a.cloture : String(p.cloture || '').trim(); if (type !== 'negociant') cloture = DA_CLOTURE_VITICOLE; if (!daClotureOk(cloture)) return fail('Date de clôture invalide (jour et mois).', { champ: 'cloture' });
  const taux = p.taux === undefined ? a.taux : p.taux === 'global' ? 'global' : 'detail';
  db.settings = db.settings || {}; db.settings.exercice = { ...(db.settings.exercice || {}), type, cloture, taux, par: uid || '', le: maintenant || new Date().toISOString() }; return okr();
}
// dernier jour d'un exercice clos l'année donnée (29 février ramené au 28 les autres années)
const daFin = (annee, mmjj) => { const f = `${annee}-${mmjj}`; return isoValide(f) ? f : `${annee}-02-28`; };
// exercice clos une année donnée : { debut, fin }
function daExercice(db, annee) { const c = daReglage(db).cloture; const a = Math.round(num(annee)); return { annee: a, debut: addDays(daFin(a - 1, c), 1), fin: daFin(a, c) }; }
// années de clôture proposées (la plus récente d'abord) : de la première opération à l'exercice en cours
function daAnnees(db, auj) {
  const t = auj || todayISO(); const D = (db.ops || []).filter((o) => o && isoOK(o.date)).map((o) => o.date).sort(); const an = Number(t.slice(0, 4)); let fin = daExercice(db, an).fin < t ? an + 1 : an; const out = [];
  const premiere = D[0] || t; for (let i = 0; i < 60 && daExercice(db, fin).fin >= premiere; i += 1) { out.push(fin); fin -= 1; } return out.length ? out : [an];
}
// dernier exercice clos à une date, s'il contient ou suit une opération
function daDernierClos(db, auj) { const t = auj || todayISO(); return daAnnees(db, t).map((a) => daExercice(db, a)).find((x) => x.fin < t) || null; }
function daPaques(y) { const a = y % 19; const b = Math.floor(y / 100); const c = y % 100; const d = Math.floor(b / 4); const e = b % 4; const f = Math.floor((b + 8) / 25); const g = Math.floor((b - f + 1) / 3); const h = (19 * a + b - d - g + 15) % 30; const i = Math.floor(c / 4); const k = c % 4; const l = (32 + 2 * e + 2 * i - h - k) % 7; const m = Math.floor((a + 11 * h + 22 * l) / 451); const mo = Math.floor((h + l - 7 * m + 114) / 31); const j = ((h + l - 7 * m + 114) % 31) + 1; return `${y}-${String(mo).padStart(2, '0')}-${String(j).padStart(2, '0')}`; }
const daFerie = (iso) => { const p = daPaques(Number(iso.slice(0, 4))); return ['01-01', '05-01', '05-08', '07-14', '08-15', '11-01', '11-11', '12-25'].includes(iso.slice(5)) || [1, 39, 50].some((n) => addDays(p, n) === iso); };
function daJourOuvre(iso) { let d = iso; for (let i = 0; i < 10; i += 1) { const j = new Date(`${d}T00:00:00Z`).getUTCDay(); if (j !== 0 && j !== 6 && !daFerie(d)) return d; d = addDays(d, 1); } return d; }
// DAI : dixième jour du deuxième mois qui suit la clôture (jour ouvré suivant s'il tombe un jour non ouvré)
function daEcheance(quoi, fin) {
  if (!isoOK(fin)) return ''; if (quoi === 'stock') return `${fin.slice(0, 4)}-09-10`; if (quoi !== 'dai') return '';
  const m = Number(fin.slice(5, 7)) + 2; const y = Number(fin.slice(0, 4)) + (m > 12 ? 1 : 0); return daJourOuvre(`${y}-${String(m > 12 ? m - 12 : m).padStart(2, '0')}-10`);
}

/* ---------- calcul de l'exercice, produit par produit (produits de la DRM) ---------- */
// fins de mois d'un exercice (« soldes mensuels »)
function daFinsDeMois(debut, fin) { const out = []; let ym = debut.slice(0, 7); for (let i = 0; i < 30 && ym <= fin.slice(0, 7); i += 1) { const f = drmFinMois(ym); out.push(f > fin ? fin : f); const [y, m] = ym.split('-').map(Number); ym = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`; } return out; }
// stock d'un jour par produit : sous bois, en cuve étanche, flacons (sur lattes et finis)
function daStockLieux(db, R, D, prodDe) {
  const s = {}; const g = (pid) => (s[pid] = s[pid] || { bois: 0, etanche: 0, flacons: 0 });
  Object.values(R.portions || {}).forEach((p) => { if (!(p.vol > 0)) return; const c = (db.contenants || []).find((x) => x && x.id === p.contenantId); g(prodDe(p.lotId))[c && contEstBois(db, c) ? 'bois' : 'etanche'] += p.vol; });
  Object.values(R.tir || {}).forEach((t) => { if (t.nb > 0) g(prodDe(t.lotId)).flacons += drmStockLattesL(R, t); });
  const F = drmFinis(db, D, prodDe, 'X'); Object.keys(F).forEach((pid) => { g(pid).flacons += F[pid]; }); return s;
}
const daFenetre = (dateInv, fin) => (isoOK(dateInv) && dateInv < fin ? [dateInv, fin] : [fin, isoOK(dateInv) ? dateInv : fin]);
// volume d'un mouvement de flacons, à la même valeur que la DRM
function daFluxL(R, f) { if (f.kind !== 'casse') return Math.abs(f.L); const t = f.fini ? null : (R.tir || {})[f.lotId]; return t && num(f.nb) > 0 ? num(f.nb) * (f.format ? drmVolFormat(R, t, f.format) : drmVolBouteille(R, t)) : Math.abs(f.L); }
// poste d'une perte : où et pendant quoi elle a eu lieu
function daPoste(db, R, op, f) {
  if (f.kind === 'casse') return f.fini ? 'apres' : 'bouteilles'; if (op.type === 'tirage') return estMise(op) ? 'conditionnement' : 'bouteilles'; if (op.type === 'degorgement') return 'bouteilles';
  if (['transfert', 'jaugeage', 'sortie'].includes(op.type)) { const pi = (R.pinfo || {})[op.portionId || op.sourcePortionId] || {}; const c = (db.contenants || []).find((x) => x && x.id === pi.contenantId); return c && contEstBois(db, c) ? 'bois' : 'etanche'; }
  return 'elaboration';
}
// pertes d'un exercice et écarts de l'inventaire annuel : { pertes: { pid: { poste: L } }, inv: { pid: { avant, tout } }, nInv }
function daPertes(db, debut, fin, dateInv, prodDe) {
  const [w1, w2] = daFenetre(dateInv, fin); const Rv = getR(db, w2 > fin ? w2 : fin); const ops = {}; (db.ops || []).forEach((o) => { if (o && o.id) ops[o.id] = o; });
  const pertes = {}; const inv = {}; const saisies = new Set(); const add = (pid, k, v) => { pertes[pid] = pertes[pid] || {}; pertes[pid][k] = (pertes[pid][k] || 0) + v; };
  Rv.flows.forEach((f) => {
    if (!f.date) return; const op = ops[f.opId] || {}; const ecart = op.inventaire && (f.kind === 'jaugeage' || (f.kind === 'casse' && /^inventaire/.test(f.nature || '')));
    if (ecart && f.date >= w1 && f.date <= w2) { const pid = prodDe(f.lotId); const v = daFluxL(Rv, f) * (f.L < 0 ? -1 : 1); const x = (inv[pid] = inv[pid] || { avant: 0, tout: 0 }); x.tout += v; if (f.date <= fin) x.avant += v; saisies.add((op.groupe || {}).id || op.id); return; }
    if (f.date < debut || f.date > fin || !(f.L < 0) || f.recup || op.recalage) return; const v = daFluxL(Rv, f);
    if (f.kind === 'perte' || f.kind === 'jaugeage') add(prodDe(f.lotId), daPoste(db, Rv, op, f), v);
    else if (f.kind === 'casse' && !['vente', 'prelevement', 'destruction'].includes(f.nature || '')) add(prodDe(f.lotId), daPoste(db, Rv, op, f), v);
    else if (f.kind === 'sortie' && !f.envoi && (op.sousType === 'perte' || (!op.sousType && /perte|casse/.test(norm(f.motif || op.motif || ''))))) add(prodDe(f.lotId), daPoste(db, Rv, op, f), v);
  });
  // volume perdu au dégorgement : même calcul que la DRM (flacons vidés moins flacons remplis)
  (db.ops || []).forEach((o) => { if (!o || o.type !== 'degorgement' || !(o.date >= debut && o.date <= fin) || !(num(o.nb) > 0)) return; const t = Rv.tir[o.sourceLotId]; const Lf = o.format ? num((t && t.formatsL && t.formatsL[o.format]) || (tirageFormat(o.format) || {}).L) : 0;
    const av = num(o.nb) * (Lf && t ? drmVolFormat(Rv, t, o.format) : Lf || (t ? drmVolBouteille(Rv, t) : DRM_BOUTEILLE_L)); const ap = estTransvasage(o) && transvasageVolApres(o) > 0 ? transvasageVolApres(o) : num(o.nb) * num(o.volBouteilleL || Lf || DRM_BOUTEILLE_L); if (av - ap > 0.05) add(prodDe(o.sourceLotId), 'bouteilles', av - ap); });
  // 0.204.0-alpha.1 (audit L6c-09) : pertes à la mise en flacons, comme dans la DRM
  (db.ops || []).forEach((o) => { if (!estMise(o) || !(o.date >= debut && o.date <= fin) || !(num(o.nbBouteilles) > 0)) return; const p = drmPerteMise(o); if (p > 0.05) add(prodDe(o.lotId), 'conditionnement', p); });
  return { pertes, inv, nInv: saisies.size };
}
const _daCalculs = new WeakMap(); // base → { clé: calcul } (quelques exercices)
function daCalcul(db, debut, fin, dateInv) {
  if (!isoOK(debut) || !isoOK(fin) || fin < debut) return null; let m = _daCalculs.get(db); if (!m) { m = new Map(); _daCalculs.set(db, m); } const cle = `${debut}|${fin}|${dateInv || ''}`; if (m.has(cle)) return m.get(cle);
  const B = drmCalcul(db, `X:${debut}|${fin}`); if (!B) return null; const P = drmProduitsDe(db); const R0 = getR(db, addDays(debut, -1)); const R1 = getR(db, fin); const cache = {}; const prodDe = (l) => drmProduitDuLot(db, P, [R1, R0], l, cache);
  const V = daPertes(db, debut, fin, dateInv, prodDe); const mois = daFinsDeMois(debut, fin); const S = mois.map((d) => daStockLieux(db, getR(db, d), d, prodDe)); const conte = {}; const g = (pid) => (conte[pid] = conte[pid] || { mis: 0, tire: 0, tradi: 0, sortis: 0 });
  (db.ops || []).forEach((o) => { if (!o || o.type !== 'tirage' || !(o.date >= debut && o.date <= fin)) return; const x = g(prodDe(o.lotId)); if (estMise(o)) x.mis += tirageVolFormats(tirageFormatsDe(o)); else x.tire += sum(o.sources || [], (s) => num(s && s.volL)); });
  // flacons finis sortis : ventes, dégustation et sorties saisies dans la DRM, ventes et prélèvements saisis au journal
  (db.drmSorties || []).forEach((y) => { const f = y && drmFinPeriode(db, y.periode); if (!f || f < debut || f > fin) return; g(y.produitId).sortis += (num(y.ventesFrance) + num(y.ventesFranceAnt) + num(y.definitives) + num(y.degustation)) * DRM_BOUTEILLE_L; });
  drmCartonsComptes(db, debut, fin).forEach((y) => { g(prodDe(y.lotId)).sortis += y.volL; }); // 0.204.0-alpha.1 : cartons comptés dans la DRM
  R1.flows.forEach((f) => { if (f.kind === 'casse' && f.fini && f.L < 0 && f.date >= debut && f.date <= fin && ['vente', 'prelevement'].includes(f.nature || '')) g(prodDe(f.lotId)).sortis += Math.abs(f.L); });
  Object.values(R1.tir || {}).concat(Object.values(R0.tir || {})).forEach((t) => { if (t && t.nb > 0) g(prodDe(t.lotId)).tradi += 1; });
  const lignes = B.lignes.map((x) => {
    const pid = x.produitId; const inv = V.inv[pid] || { avant: 0, tout: 0 }; const mo = { bois: 0, etanche: 0, flacons: 0 }; S.forEach((s) => ['bois', 'etanche', 'flacons'].forEach((k) => { mo[k] += Math.max(0, num((s[pid] || {})[k])) / mois.length; })); const c = conte[pid] || { mis: 0, tire: 0, tradi: 0, sortis: 0 };
    const E = Object.values(x.E).reduce((a, b) => a + num(b), 0); 
    const actif = x.actif || Math.abs(inv.tout) > 0.05; return { k: pid || '_', produitId: pid, libelle: x.produit ? x.produit.libelle : '', code: x.produit ? drmCode(x.produit) : '', nature: x.produit ? x.produit.nature || '' : '', actif,
      ouverture: daL(x.s0), entrees: daL(E - Math.max(0, inv.avant)), stockFin: daL(x.s1), theorique: daL(x.s1 - inv.avant), ecartInv: daL(inv.tout), pertes: Object.fromEntries(Object.entries(V.pertes[pid] || {}).map(([k, v]) => [k, daL(v)])),
      bases: { elaboration: daL(num(x.E.production) + num(x.E.achats)), conditionnement: daL(c.mis), bois: daL(mo.bois), etanche: daL(mo.etanche), apres: daL(c.sortis), bouteilles: daL(c.tire) }, flaconsMoyen: daL(mo.flacons), tradi: c.tire > 0 || c.tradi > 0 };
  }).filter((x) => x.actif);
  const out = { debut, fin, dateInv: dateInv || '', mois: mois.length, nInv: V.nInv, lignes }; if (m.size >= 6) m.delete([...m.keys()][0]); m.set(cle, out); return out;
}

/* ---------- déclarations ---------- */
const daDecls = (db) => (Array.isArray(db && db.declarationsAnnuelles) ? db.declarationsAnnuelles : []).filter(Boolean);
const daDeclDe = (db, id) => daDecls(db).find((d) => d.id === id) || null;
const daDeclPour = (db, quoi, fin) => ddRetenue(daDecls(db).filter((d) => d.quoi === quoi && d.fin === fin)); // 0.199.0-alpha.1 : 16ym
const daModifiable = (d) => (!d ? fail('Déclaration introuvable.') : d.statut === 'deposee' ? fail('Document figé : rouvrez-le avec un motif pour le corriger.') : null);
const daTouche = (d, uid) => { d.maj = new Date().toISOString(); d.majPar = uid || ''; };
function daDeclCreer(db, quoi, annee, uid, maintenant) {
  const def = daDef(quoi); if (!def) return fail('Document inconnu.'); const a = Math.round(num(annee)); if (!(a >= 1990 && a <= 2100)) return fail('Année invalide.', { champ: 'annee' });
  const x = quoi === 'stock' ? { debut: '', fin: `${a}-07-31` } : daExercice(db, a); if (daDeclPour(db, quoi, x.fin)) return fail('Ce document existe déjà pour cette date.', { champ: 'annee' });
  if (!Array.isArray(db.declarationsAnnuelles)) db.declarationsAnnuelles = []; const id = nid(db, 'da'); const le = maintenant || new Date().toISOString();
  db.declarationsAnnuelles.push({ id, quoi, numero: `${def.prefixe}-${a}`, debut: x.debut, fin: x.fin, dateInventaire: x.fin, statut: 'brouillon', valeurs: {}, declarant: drDeclarant(db), faitA: '', signataire: '', notes: '', par: uid || '', le, maj: le }); return okr({ id });
}
function daDeclInfos(db, id, s, uid) {
  const d = daDeclDe(db, id); const m = daModifiable(d); if (m) return m; const x = s || {};
  if (x.dateInventaire !== undefined) { if (!isoValide(x.dateInventaire)) return fail('Date de l’inventaire invalide.', { champ: 'dateInventaire' }); if (x.dateInventaire < addDays(d.fin, -45) || x.dateInventaire > addDays(d.fin, 75)) return fail('La date de l’inventaire est trop loin de la clôture (45 jours avant, 75 jours après au plus).', { champ: 'dateInventaire' }); d.dateInventaire = x.dateInventaire; }
  ['faitA', 'signataire', 'notes', 'ecartNotes'].forEach((k) => { if (x[k] !== undefined) d[k] = String(x[k] || '').slice(0, /otes/.test(k) ? 2000 : 160); }); daTouche(d, uid); return okr();
}
const daVide = (v) => v === '' || v === null || v === undefined;
// valeur saisie ou corrigée d'une ligne (volumes en litres ; vide = retour à la valeur calculée)
function daDeclValeur(db, id, k, champ, valeur, uid) {
  const d = daDeclDe(db, id); const m = daModifiable(d); if (m) return m; if (!k) return fail('Ligne introuvable.'); d.valeurs = d.valeurs || {}; const o = { ...(d.valeurs[k] || {}) }; const c = `v:${k}:${champ}`; const v = valeur;
  if (champ === 'regime') { if (daVide(v)) delete o.regime; else { if (!DA_REGIMES.some((x) => x.id === v)) return fail('Régime de taux inconnu.', { champ: c }); o.regime = v; } }
  else if (['notes', 'code', 'type'].includes(champ)) { if (daVide(v)) delete o[champ]; else o[champ] = String(v).trim().slice(0, champ === 'notes' ? 300 : 40); }
  else if (champ === 'reel' || champ === 'pertes' || champ === 'maxPerso' || /^base_[a-z]+$/.test(champ)) { if (daVide(v)) delete o[champ]; else { if (!hasNum(v) || num(v) < 0) return fail('Volume invalide : un nombre positif ou nul.', { champ: c }); o[champ] = daL(v); } }
  else if (/^site:/.test(champ)) { const s = champ.slice(5); if (s !== '_' && !(db.sites || []).some((x) => x && x.id === s)) return fail('Site introuvable.', { champ: c }); const t = { ...(o.sites || {}) }; if (daVide(v)) delete t[s]; else { if (!hasNum(v) || num(v) < 0) return fail('Volume invalide : un nombre positif ou nul.', { champ: c }); t[s] = daL(v); } if (Object.keys(t).length) o.sites = t; else delete o.sites; }
  else return fail('Champ inconnu.');
  if (Object.keys(o).length) d.valeurs[k] = o; else delete d.valeurs[k]; daTouche(d, uid); return okr();
}
// lignes de la DAI et du procès-verbal : valeurs calculées, corrigées ligne par ligne
function daLigneInventaire(db, c, nInv, o, reelAilleurs) {
  const corr = {}; const val = (k, def) => { if (o[k] !== undefined) { corr[k] = true; return num(o[k]); } return def; };
  const propose = nInv ? Math.max(0, daL(c.theorique + c.ecartInv)) : null; let reel = propose; let reelSource = nInv ? 'inventaire' : '';
  if (o.reel !== undefined) { reel = num(o.reel); reelSource = 'saisi'; corr.reel = true; } else if (reelAilleurs !== undefined) { reel = reelAilleurs; reelSource = 'dai'; }
  const pertesBase = daL(Object.values(c.pertes).reduce((a, b) => a + num(b), 0)); const pertesCours = val('pertes', pertesBase); const regime = o.regime || (c.nature !== 'tranquille' && c.tradi ? 'traditionnelle' : daReglage(db).taux); const T = daRegime(regime).taux;
  const postes = DA_POSTES.map(([id]) => { let base = num(c.bases[id]); if (regime === 'global' && id === 'etanche') base = daL(base + c.flaconsMoyen); base = val(`base_${id}`, base); const taux = num(T[id]); return { id, base, taux, max: daL(base * taux / 100), pertes: num(c.pertes[id]), corrige: !!corr[`base_${id}`] }; }).filter((x) => x.taux > 0 || x.pertes > 0);
  const maxCalc = daL(postes.reduce((a, x) => a + x.max, 0)); const max = regime === 'perso' ? num(o.maxPerso) : maxCalc; const ecart = reel === null ? null : daL(reel - c.theorique); const manquant = ecart !== null && ecart < 0 ? -ecart : 0; const total = daL(pertesCours + manquant);
  return { ...c, reel, reelPropose: propose, reelSource, regime, postes, pertesCours, ecart, excedent: ecart !== null && ecart > 0 ? ecart : 0, manquant, pertesTotales: total, max, taxables: daL(Math.max(0, total - max)), sorties: daL(c.ouverture + c.entrees - pertesCours - c.theorique), notes: o.notes || '', corrige: corr };
}
function daLignes(db, d) {
  if (!d) return []; if (d.statut === 'deposee' && d.instantane) return d.instantane.lignes || []; if (d.quoi === 'stock') return daStockLignes(db, d);
  const C = daCalcul(db, d.debut, d.fin, d.dateInventaire); if (!C) return []; const v = d.valeurs || {}; const dai = d.quoi === 'cloture' ? daDeclPour(db, 'dai', d.fin) : null; const reels = {}; if (dai) (dai.statut === 'deposee' && dai.instantane ? dai.instantane.lignes : Object.entries(dai.valeurs || {}).filter(([, x]) => x && x.reel !== undefined).map(([k, x]) => ({ k, reel: x.reel }))).forEach((x) => { if (hasNum(x.reel)) reels[x.k] = num(x.reel); });
  return C.lignes.map((c) => daLigneInventaire(db, c, C.nInv, v[c.k] || {}, reels[c.k]));
}
const daInventairesSaisis = (db, d) => { if (!d || d.quoi === 'stock') return 0; const C = daCalcul(db, d.debut, d.fin, d.dateInventaire); return C ? C.nInv : 0; };
const daTotaux = (L) => { const t = {}; ['ouverture', 'entrees', 'sorties', 'pertesCours', 'theorique', 'reel', 'excedent', 'manquant', 'pertesTotales', 'max', 'taxables'].forEach((k) => { t[k] = daL(L.reduce((a, x) => a + num(x[k]), 0)); }); return t; };

/* ---------- stock au 31 juillet, par produit et par site ---------- */
const DA_STOCK_TYPES = [{ id: 'aop', label: 'Avec AOP ou IGP' }, { id: 'cepage', label: 'Sans AOP ni IGP, avec mention du cépage' }, { id: 'sans', label: 'Sans AOP ni IGP' }, { id: 'mout', label: 'Moût' }, { id: 'mc', label: 'Moût concentré' }, { id: 'mcr', label: 'Moût concentré rectifié' }];
const daStockType = (id) => (DA_STOCK_TYPES.find((x) => x.id === id) || { label: id || '—' }).label;
function daSitePlace(db, place) { const e = (db.emplacements || []).find((x) => x && x.id === place); return (e && e.siteId) || ((db.sites || []).length === 1 ? db.sites[0].id : '_'); }
function daVinType(db, R, lotId, p) {
  const f = String((p && p.libelleFiscal) || ''); if (/CEPAGE/.test(f)) return 'cepage'; if (/SANS_IG/.test(f)) return 'sans'; if (/_AOP|_IGP/.test(f)) return 'aop';
  let a = null; try { a = lotAppellations(db, R, lotId)[0]; } catch (e) { a = null; } if (a && a.sansIg) return 'sans'; if (!a || !a.appId) return 'aop'; const x = ((db.lists || {}).appellations || []).find((y) => y && y.id === a.appId); return x && x.ref && /france:|vin de france/i.test(`${x.ref.id || ''} ${x.label || ''}`) ? 'sans' : 'aop';
}
function daStockCalcul(db, date) {
  const R = getR(db, date); const P = drmProduitsDe(db); const cache = {}; const prodDe = (l) => drmProduitDuLot(db, P, [R], l, cache); const an = Number(date.slice(0, 4)); const S = {}; const exclus = []; const types = {};
  const add = (o, site, v) => { if (!(v > 0.05)) return; const x = (S[o.k] = S[o.k] || { ...o, sites: {}, total: 0 }); x.sites[site || '_'] = (x.sites[site || '_'] || 0) + v; };
  const ligne = (lotId, flacons) => { const l = R.lots[lotId] || lotById(db, lotId) || {}; const p = P.find((x) => x.id === prodDe(lotId)) || null; const mout = !flacons && stadePhase(db, l.stade) === 'mout'; const couleur = /^(rouge|rose)$/.test(l.couleur || '') ? 'rouge' : 'blanc'; const t = types[lotId] || (types[lotId] = mout ? 'mout' : daVinType(db, R, lotId, p)); return { k: [mout ? 'mout' : 'vin', p ? p.id : '_', couleur, t].join('|'), nature: mout ? 'mout' : 'vin', produitId: p ? p.id : '', libelle: p ? p.libelle : '', code: p ? drmCode(p) : '', couleur, type: t }; };
  const jeune = (lotId) => { let m = {}; try { m = composition(db, R, lotId).millesimes || {}; } catch (e) { m = {}; } const k = Object.keys(m).filter((x) => m[x] > 0.001); return k.length > 0 && k.every((x) => Number(x) === an); };
  const vu = {}; const garde = (lotId, v) => { if (vu[lotId] === undefined) vu[lotId] = jeune(lotId); if (vu[lotId]) exclus.push({ lotId, volL: v }); return !vu[lotId]; };
  Object.values(R.portions || {}).forEach((p) => { if (!(p.vol > 0) || lotEstLies(R.lots[p.lotId])) return; if (!garde(p.lotId, p.vol)) return; const c = (db.contenants || []).find((x) => x && x.id === p.contenantId); add(ligne(p.lotId, false), c && c.siteId, p.vol); });
  Object.values(R.tir || {}).forEach((t) => { if (!(t.nb > 0)) return; const tot = drmStockLattesL(R, t); const T = btTas(t).filter((x) => num(x.nb) > 0); const n = T.reduce((a, x) => a + num(x.nb), 0); const o = ligne(t.lotId, true); if (n > 0) T.forEach((x) => add(o, daSitePlace(db, x.place), tot * num(x.nb) / n)); else add(o, daSitePlace(db, ''), tot); });
  // flacons finis : par lot fini quand il est connu, le reste (saisies de la DRM) par produit
  const F = drmFinis(db, date, (l) => `L:${l}`, 'X'); Object.keys(F).forEach((x) => { if (x.startsWith('L:') && F[x] > 0.05) add(ligne(x.slice(2), true), daSitePlace(db, ''), F[x]); });
  Object.keys(F).filter((x) => !x.startsWith('L:') && F[x] < -0.05).forEach((pid) => { let r = -F[pid]; Object.values(S).filter((x) => x.produitId === pid && x.nature === 'vin').forEach((x) => Object.keys(x.sites).forEach((s) => { const q = Math.min(r, x.sites[s]); x.sites[s] -= q; r -= q; })); });
  Object.keys(F).filter((x) => !x.startsWith('L:') && F[x] > 0.05).forEach((pid) => { const p = P.find((x) => x.id === pid); if (p) add({ k: `vin|${pid}|blanc|aop`, nature: 'vin', produitId: pid, libelle: p.libelle, code: drmCode(p), couleur: 'blanc', type: 'aop' }, daSitePlace(db, ''), F[pid]); });
  // moûts concentrés détenus comme intrants
  liqMcrProposes(db).forEach((p) => { const f = LIQ_UNITES_MCR[String(p.unite || '').toLowerCase()]; const q = sum((db.arrivages || []).filter((a) => a && a.produitId === p.id && (!isoOK(a.date) || a.date <= date)), (a) => Math.max(0, arrivalRest(R, a))) / f; const mcr = /\bmcr\b|rectifi/i.test(String(p.nom)); add({ k: `${mcr ? 'mcr' : 'mc'}|${p.id}`, nature: mcr ? 'mcr' : 'mc', produitId: '', intrantId: p.id, libelle: p.nom, code: '', couleur: 'blanc', type: mcr ? 'mcr' : 'mc' }, daSitePlace(db, ''), q); });
  return { date, lignes: Object.values(S).map((x) => ({ ...x, sites: Object.fromEntries(Object.entries(x.sites).map(([k, v]) => [k, daL(v)]).filter((e) => e[1] > 0)) })).filter((x) => Object.keys(x.sites).length).map((x) => ({ ...x, total: daL(Object.values(x.sites).reduce((q, y) => q + y, 0)) })).sort((a, b) => (a.nature === b.nature ? String(a.libelle).localeCompare(String(b.libelle), 'fr') : a.nature === 'vin' ? -1 : b.nature === 'vin' ? 1 : 0)), exclus };
}
function daStockLignes(db, d) {
  const C = daStockCalcul(db, d.fin); const v = d.valeurs || {}; return C.lignes.map((c) => { const o = v[c.k] || {}; const corr = {}; const sites = { ...c.sites }; Object.keys(o.sites || {}).forEach((s) => { sites[s] = num(o.sites[s]); corr[`site:${s}`] = true; }); ['type', 'code'].forEach((k) => { if (o[k] !== undefined) corr[k] = true; });
    return { ...c, sites, total: daL(Object.values(sites).reduce((a, b) => a + num(b), 0)), type: o.type || c.type, code: o.code !== undefined ? o.code : c.code, notes: o.notes || '', corrige: corr }; });
}
const daStockExclus = (db, d) => (d && d.quoi === 'stock' && d.statut !== 'deposee' ? uniq(daStockCalcul(db, d.fin).exclus.map((x) => x.lotId)) : []);
// volumes par nature, couleur et type (totaux demandés par la déclaration)
function daStockRecap(L) { const r = {}; L.forEach((x) => { const k = `${x.nature}|${x.couleur}|${x.type}`; const o = (r[k] = r[k] || { k, nature: x.nature, couleur: x.couleur, type: x.type, volL: 0 }); o.volL = daL(o.volL + num(x.total)); }); return Object.values(r); }

/* ---------- points à vérifier, dépôt, réouverture ---------- */
function daAlertes(db, d, L) {
  const A = []; if (!d) return A; const p = (k, ligne, msg) => A.push({ k, ligne: ligne ? ligne.k : '', nom: ligne ? ligne.libelle || 'Lots non rattachés à un produit' : '', msg });
  L.forEach((x) => {
    if (!x.produitId && !x.intrantId) p('rattache', x, 'des lots ne sont rattachés à aucun produit de la DRM : à rattacher avant tout report.');
    if (d.quoi === 'stock') { if (num(x.sites._) > 0) p('site', x, 'site non connu pour une partie du stock : à répartir.'); return; }
    if (x.reel === null) p('reel', x, 'stock réel à saisir après votre inventaire physique.');
    if (d.quoi !== 'dai') return; if (x.taxables > 0) p('taux', x, 'pertes au-dessus du volume maximum calculé : à vérifier avec votre bureau de douane.');
    if (x.regime === 'perso' && !(x.max > 0)) p('max', x, 'volume maximum personnalisé à indiquer.'); if (x.stockFin < -0.05) p('negatif', x, 'stock théorique négatif : une sortie dépasse le stock.');
  }); return A;
}
function daDeclDeposer(db, id, s, uid, auj) {
  const d = daDeclDe(db, id); if (!d) return fail('Déclaration introuvable.'); if (d.statut === 'deposee') return fail('Ce document est déjà figé.'); const t = auj || todayISO(); const x = s || {};
  const le = isoValide(x.deposeLe) ? x.deposeLe : t; if (le > t) return fail('La date du dépôt ne peut pas être dans le futur.', { champ: 'deposeLe' }); if (d.fin > le) return fail(d.quoi === 'stock' ? 'Le 31 juillet n’est pas encore passé.' : 'L’exercice n’est pas encore clos.', { champ: 'deposeLe' });
  const L = daLignes(db, d); if (!L.length) return fail(d.quoi === 'stock' ? 'Aucun stock à cette date : rien à déclarer.' : 'Aucun produit pour cet exercice.'); if (d.quoi !== 'stock') { const v = L.find((y) => y.reel === null); if (v) return fail(`« ${v.libelle || 'Lots non rattachés'} » : indiquez le stock réel (0 si le compte est vide).`, { champ: `v:${v.k}:reel` }); }
  const dec = d.declarant && d.declarant.nom ? d.declarant : drDeclarant(db); if (!String(dec.nom || '').trim()) return fail('Indiquez le nom du déclarant (Paramètres › Société & opérateurs).', { champ: 'declarant' });
  d.statut = 'deposee'; d.deposeLe = le; d.deposePar = uid || ''; d.reference = String(x.reference || '').trim().slice(0, 80); d.instantane = { lignes: clone(L), declarant: dec, reglage: daReglage(db), mentions: drmMentions(db, d.fin) /* 0.204.0-alpha.1 */, le: new Date().toISOString() }; daTouche(d, uid); return okr();
}
function daDeclRouvrir(db, id, motif, uid) {
  const d = daDeclDe(db, id); if (!d) return fail('Déclaration introuvable.'); if (d.statut !== 'deposee') return fail('Ce document n’est pas figé.'); const m = String(motif || '').trim(); if (!m) return fail('Indiquez le motif de la réouverture.', { champ: 'motif' });
  d.historique = [...(Array.isArray(d.historique) ? d.historique : []), { deposeLe: d.deposeLe, reference: d.reference || '', instantane: d.instantane || null, rouvertLe: new Date().toISOString(), motif: m.slice(0, 300), par: uid || '' }];
  d.statut = 'brouillon'; delete d.deposeLe; delete d.instantane; delete d.reference; daTouche(d, uid); return okr();
}
function daDeclDelete(db, id) {
  const d = daDeclDe(db, id); if (!d) return fail('Déclaration introuvable.'); if (d.statut === 'deposee' || (Array.isArray(d.historique) && d.historique.length)) return fail('Un document déjà figé ne se supprime pas (il peut être rouvert).');
  db.declarationsAnnuelles = daDecls(db).filter((x) => x.id !== id); return okr();
}

/* ---------- tableur ---------- */
const daSiteNom = (db, s) => (s === '_' ? 'Site à préciser' : siteName(db, s));
const daSitesDe = (db, L) => { const S = uniq(L.flatMap((x) => Object.keys(x.sites || {}))); return [...(db.sites || []).map((s) => s.id).filter((s) => S.includes(s)), ...(S.includes('_') ? ['_'] : [])]; };
function daFeuilles(db, d) {
  const L = daLignes(db, d); const def = daDef(d.quoi); const dec = (d.instantane && d.instantane.declarant) || d.declarant || drDeclarant(db); const statut = d.statut === 'deposee' ? `Figé le ${fmtDate(d.deposeLe)}${d.reference ? ` (${d.reference})` : ''}` : 'Brouillon'; const nom = (x) => x.libelle || 'Lots non rattachés'; const h = daHL5;
  const tete = [[def.label], ['Document expérimental : à vérifier avant tout envoi.'], ['Déclarant', dec.nom, 'N° EVV (CVI)', dec.evv, 'N° d’accise', dec.accise], [d.quoi === 'stock' ? 'Stock au' : 'Exercice', d.quoi === 'stock' ? fmtDate(d.fin) : `du ${fmtDate(d.debut)} au ${fmtDate(d.fin)}`, 'État', statut], []];
  if (d.quoi === 'stock') { const S = daSitesDe(db, L); return [{ nom: 'Stock par site', lignes: [...tete, ['Nature', 'Produit', 'Code', 'Couleur', 'Type', 'Total (hL)', ...S.map((s) => `${daSiteNom(db, s)} (hL)`), 'Notes'], ...L.map((x) => [x.nature === 'vin' ? 'Vin' : 'Moût', nom(x), x.code, x.couleur === 'rouge' ? 'Rouge ou rosé' : 'Blanc', daStockType(x.type), h(x.total), ...S.map((s) => h(x.sites[s] || 0)), x.notes])] }, { nom: 'Récapitulatif', lignes: [['Nature', 'Couleur', 'Type', 'Volume (hL)'], ...daStockRecap(L).map((x) => [x.nature === 'vin' ? 'Vin' : 'Moût', x.couleur === 'rouge' ? 'Rouge ou rosé' : 'Blanc', daStockType(x.type), h(x.volL)])] }]; }
  if (d.quoi === 'cloture') return [{ nom: 'Clôture annuelle', lignes: [...tete, ['Produit', 'Code', 'Stock d’ouverture (hL)', 'Entrées (hL)', 'Sorties (hL)', 'Pertes (hL)', 'Stock théorique (hL)', 'Stock réel (hL)', 'Écart (hL)', 'Report à nouveau (hL)', 'Notes'], ...L.map((x) => [nom(x), x.code, h(x.ouverture), h(x.entrees), h(x.sorties), h(x.pertesCours), h(x.theorique), x.reel === null ? '' : h(x.reel), x.ecart === null ? '' : h(x.ecart), x.reel === null ? '' : h(x.reel), x.notes])] }];
  return [{ nom: 'Inventaire annuel', lignes: [...tete, ['Produit', 'Code', 'Stock théorique (hL)', 'Stock réel (hL)', 'Excédents (hL)', 'Différence entre les deux stocks (hL)', 'Pertes en cours d’exercice (hL)', 'Pertes totales constatées (hL)', 'Régime de taux', 'Volume maximum de pertes (hL)', 'Pertes au-delà du maximum (hL)', 'Notes'], ...L.map((x) => [nom(x), x.code, h(x.theorique), x.reel === null ? '' : h(x.reel), h(x.excedent), x.ecart === null ? '' : h(x.ecart), h(x.pertesCours), h(x.pertesTotales), daRegime(x.regime).label, h(x.max), h(x.taxables), x.notes])] },
    { nom: 'Pertes par type', lignes: [[DA_TAUX_SOURCE], [], ['Produit', 'Type de perte', 'Base (hL)', 'Taux (%)', 'Volume maximum (hL)', 'Pertes enregistrées (hL)'], ...L.flatMap((x) => x.postes.map((p) => [nom(x), daPosteLabel(p.id), h(p.base), p.taux, h(p.max), h(p.pertes)]))] }];
}

/* ---------- échéances (page « Déclarations ») : seulement les documents activés, sans aucun calcul de volume ---------- */
const daActifs = (db) => DA_QUOI.filter((q) => docExpActif(db, q.doc));
function declAnnuelles(db, R, auj) {
  const t = auj || todayISO(); const out = []; if (!(db && (db.ops || []).length)) return out;
  DA_QUOI.filter((q) => docExpActif(db, q.doc)).forEach((q) => {
    const premiere = (db.ops || []).filter((o) => o && isoOK(o.date)).map((o) => o.date).sort()[0] || t; const an = Number(t.slice(0, 4)); const clos = q.id === 'stock' ? [an, an - 1].map((a) => ({ annee: a, fin: `${a}-07-31` })).find((x) => x.fin < t && x.fin >= premiere) || null : daDernierClos(db, t);
    const ligne = (x, etat0) => { const d = daDeclPour(db, q.id, x.fin); const echeance = daEcheance(q.id, x.fin); const etat = d && d.statut === 'deposee' ? 'deposee' : etat0 || (echeance && echeance < t ? 'retard' : d ? 'brouillon' : 'averifier'); return { id: `${q.id}-${x.annee}`, label: `${q.court} — ${q.id === 'stock' ? x.annee : `exercice clos le ${fmtDate(x.fin)}`}`, pour: q.pour, echeance: echeance || 'Date non fixée (à vérifier)', etat, ...(d ? { n: 1, numero: d.numero } : {}), experimental: true, quoi: q.id, annee: x.annee, ouvrir: { tab: 'registres', sub: 'annuelles', sub2: q.id } }; };
    if (clos) out.push(ligne(clos)); const suiv = clos ? clos.annee + 1 : q.id === 'stock' ? an : daAnnees(db, t)[0]; const x = q.id === 'stock' ? { annee: suiv, fin: `${suiv}-07-31` } : daExercice(db, suiv); if (x.fin >= t && (!clos || (out[out.length - 1] || {}).etat === 'deposee')) out.push(ligne(x, 'avenir'));
  }); return out;
}
