/* ============ QUAI DE PESÉE : PESÉES À LA SUITE, TICKETS EN LOT, SITES, PROFILS DU QUAI (0.200.0-alpha.1) ============
   Demande de l'exploitation (« petit vigneron, négoce, coopérative ») ; choix validés « Quai de pesée rapide » et « Rôles et sites ».
   - pesee.siteId (facultatif) : site de la pesée, porté par le ticket ; proposé d'après la personne, la balance ou le pressoir, sinon le
     seul site ; jamais imposé, ce n'est pas un droit ;
   - utilisateurs[].siteId et operateurs[].siteId : « Site habituel » ;
   - db.ticketsImprimes = [{ id, le, par, pesees: [ids] }] : tickets imprimés, une ligne par impression (la pesée elle-même ne change pas :
     ni correction, ni motif) ;
   - profils de droits prêts pf_quai, pf_administratif, pf_qualite : ajoutés une seule fois à une base qui a déjà des profils, à son
     ouverture (trace settings.profils200 SANS DATE, dans SYNC_TRACES) ; un profil existant n'est jamais changé.
   Une version antérieure garde tous ces champs. */

/* ---------- reste à presser de toutes les pesées en une lecture (peseeReste relit toutes les opérations pour chaque pesée) ---------- */
function quaiRestes(db, saufMarc) {
  const pris = new Map(); const op = new Map();
  (db.ops || []).forEach((o) => {
    if (!o) return; if (!op.has(o.id)) op.set(o.id, o);
    if (o.type === 'pressurage' && o.id !== saufMarc) (o.charges || []).forEach((c) => { if (c) pris.set(c.apportId, (pris.get(c.apportId) || 0) + num(c.kg)); });
  });
  return (id) => { const o = op.get(id); return !o || peseeRefusee(o) ? 0 : r2(num(o.kg) - (pris.get(id) || 0)); };
}

/* ---------- sites ---------- */
const quaiSites = (db) => ((db && db.sites) || []).filter((s) => s && s.id);
const quaiSiteOk = (db, id) => (id && quaiSites(db).some((s) => s.id === id) ? id : '');
const quaiSiteNom = (db, id) => (quaiSites(db).find((s) => s.id === id) || {}).nom || '';
// site habituel de la personne : son compte, sinon l'opérateur de ce compte, sinon l'opérateur de cet appareil
function siteHabituel(db, uid, moi) {
  const u = securiteActive(db) ? utilisateurDe(db, uid) : null;
  const o = operateurDe(db, (u && u.operateurId) || moi);
  return quaiSiteOk(db, u && u.siteId) || quaiSiteOk(db, o && o.siteId);
}
// site proposé pour une nouvelle pesée : la personne, la balance, les pressoirs s'ils sont tous au même endroit, sinon le seul site
function peseeSitePropose(db, ctx) {
  ctx = ctx || {}; const S = quaiSites(db); if (S.length === 1) return S[0].id;
  const h = siteHabituel(db, ctx.uid, ctx.moi); if (h) return h;
  const eq = (id) => quaiSiteOk(db, (equipementsDe(db).find((e) => e && e.id === id) || {}).siteId);
  if (ctx.balanceId && eq(ctx.balanceId)) return eq(ctx.balanceId);
  const P = uniq(equipementsDe(db).filter((e) => estPressoir(e) && !e.masque).map((e) => quaiSiteOk(db, e.siteId)));
  return P.length === 1 ? P[0] : '';
}
const peseeSiteDe = (db, o) => { const S = quaiSites(db); return quaiSiteOk(db, o && o.pesee && o.pesee.siteId) || (S.length === 1 ? S[0].id : ''); };
// site d'un marc : celui de son pressoir, sinon celui de ses pesées quand elles viennent toutes du même
function marcSiteDe(db, o) {
  const e = equipementsDe(db).find((x) => x && x.id === (o && o.equipementId)); const s = quaiSiteOk(db, e && e.siteId); if (s) return s;
  const L = uniq(((o && o.charges) || []).map((c) => peseeSiteDe(db, (db.ops || []).find((x) => x && x.id === c.apportId)))); return L.length === 1 ? L[0] : '';
}
// base réduite aux pesées et aux marcs d'un site (bilan du pressoir) ; site vide : la base telle quelle
function pressoirDuSite(db, siteId) {
  if (!siteId) return db;
  return { ...db, ops: (db.ops || []).filter((o) => (!o ? false : o.type === 'apport' ? peseeSiteDe(db, o) === siteId : o.type === 'pressurage' ? marcSiteDe(db, o) === siteId : true)) };
}
// en-tête du ticket et du bon : l'exploitation, avec l'adresse du site de la pesée quand il y en a plusieurs
function quaiCentre(db, siteId) {
  const e = db.entreprise || {}; const S = quaiSites(db); const s = S.length > 1 ? S.find((x) => x.id === siteId) || null : null; const s0 = S[0] || {};
  return { nom: e.nom || db.settings.domaine || (s || s0).nom || '', adresse: s ? s.adresse || e.adresse || '' : e.adresse || s0.adresse || '', site: s && (e.nom || db.settings.domaine) ? s.nom || '' : '', ident: entrepriseIdentTexte(db), logo: e.logo || '' };
}

/* ---------- apporteurs : trouver par n° interne, n° d'associé, n° EVV, commune ---------- */
const partenaireNums = (a) => uniq([a && a.numInterne, a && a.associe && a.associe.numero, a && a.ident].map((x) => String(x || '').trim()).filter(Boolean));
// n° à l'écran (sans l'identifiant officiel, trop long) ; clés de recherche : le n° tel quel, sans signes, et ses chiffres sans zéros de tête
const partenaireNumsTexte = (a) => uniq([a && a.associe && a.associe.numero, a && a.numInterne].map((x) => String(x || '').trim()).filter(Boolean)).join(' · ');
const partenaireNumsCles = (a) => uniq(partenaireNums(a).flatMap((x) => { const k = norm(x); const c = k.replace(/[^a-z0-9]/g, ''); const d = (/(\d+)$/.exec(c) || [])[1] || ''; return [k, c, d, d.replace(/^0+/, '')]; }).filter(Boolean));
// recherche de l'en-tête : n° exact d'abord, puis nom, commune ou partie de n°
function partenairesChercher(db, q, max) {
  const t = norm(q).trim(); if (t.length < 2) return [];
  return (db.apporteurs || []).filter((a) => a && a.id).map((a, i) => { const K = partenaireNumsCles(a); const exact = K.includes(t); const n = norm(a.nom || '');
    return { a, i, exact, k: exact ? 0 : n.startsWith(t) ? 1 : n.includes(t) ? 2 : t.length > 2 && partenaireNums(a).some((x) => norm(x).includes(t)) ? 3 : -1 }; })
    .filter((x) => x.k >= 0).sort((x, y) => x.k - y.k || x.i - y.i).slice(0, max || 5);
}

/* ---------- liste des pesées : filtres, tickets imprimés ---------- */
const TICKETS_LOT_MAX = 300;
// f : { q, jour, apporteurId ('_expl' = raisins de l'exploitation), siteId ('_' = sans site), nonImprimees }
function peseesFiltrer(db, L, f) {
  f = f || {}; const imp = f.nonImprimees ? ticketsImprimesDe(db) : null; const t = norm(f.q || '').trim();
  return (L || []).filter((o) => (!f.jour || o.date === f.jour) && (!f.apporteurId || (f.apporteurId === '_expl' ? !o.apporteurId : o.apporteurId === f.apporteurId))
    && (!f.siteId || (peseeSiteDe(db, o) || '_') === f.siteId) && (!imp || !imp.has(o.id)) && (!t || !f.texte || norm(f.texte(o)).includes(t)));
}
function ticketsImprimesDe(db) { const m = new Map(); (db.ticketsImprimes || []).forEach((x) => { if (x && Array.isArray(x.pesees)) x.pesees.forEach((id) => { if (!m.has(id) || String(m.get(id)) < String(x.le)) m.set(id, x.le); }); }); return m; }
function ticketsImprimesNoter(db, ids, ctx) {
  ctx = ctx || {}; const ok = new Set((db.ops || []).filter(estPesee).map((o) => o.id)); const L = uniq(ids || []).filter((id) => ok.has(id));
  if (!L.length) return fail('Aucun ticket à noter.');
  if (!Array.isArray(db.ticketsImprimes)) db.ticketsImprimes = [];
  const x = { id: nid(db, 'ti'), le: ctx.maintenant || new Date().toISOString(), par: ctx.par || '', pesees: L }; db.ticketsImprimes.push(x); return okr({ id: x.id, n: L.length });
}

/* ---------- pesée suivante : ce qui est gardé de la pesée qui vient d'être enregistrée ----------
   garder : 'rien' | 'apporteur' | 'origine' (apporteur, parcelle, cru, cépage, appellation, revendication) — choix de l'appareil */
const QUAI_GARDER = [['rien', 'Date, balance, tare et site seulement'], ['apporteur', 'Aussi l’apporteur'], ['origine', 'Aussi l’apporteur, la parcelle et le cépage (même livraison)']];
const QUAI_CLES = { rien: ['date', 'balanceId', 'tareKg', 'siteId', 'operateurs', 'valider'], apporteur: ['apporteurId'], origine: ['apporteurId', 'parcelleId', 'cruId', 'cepageId', 'complantation', 'appellationId', 'qualifId', 'mention'] };
function peseeSuivante(neuve, f, garder) {
  const g = {}; [...QUAI_CLES.rien, ...(QUAI_CLES[garder] && garder !== 'rien' ? QUAI_CLES[garder] : [])].forEach((k) => { if (f[k] !== undefined) g[k] = Array.isArray(f[k]) ? [...f[k]] : f[k]; });
  return { ...neuve, ...g };
}
const quaiPrefsNorm = (x) => { const o = x && typeof x === 'object' ? x : {}; return { garder: QUAI_GARDER.some((g) => g[0] === o.garder) ? o.garder : 'rien', ticket: o.ticket !== false }; };

/* ---------- profils de droits prêts ---------- */
function profilsQuai(tous) {
  return [
    { id: 'pf_quai', nom: 'Quai / pesées', description: 'Pesées, tickets et pressurages ; consultation de la cuverie, des opérations à réaliser et de l’hygiène ; rien d’autre.', modules: { ...tous('aucun'), pressoir: 'ecriture', cuverie: 'lecture', previsions: 'lecture', hygiene: 'lecture' }, speciaux: {} },
    { id: 'pf_administratif', nom: 'Administratif', description: 'Partenaires et société, contrats d’achat, réceptions d’intrants, traçabilité et registres ; consultation du reste ; ni correction ni suppression.', modules: { ...tous('lecture'), params: 'ecriture', pressoir: 'ecriture', intrants: 'ecriture', trace: 'ecriture', registres: 'ecriture' }, speciaux: {} },
    { id: 'pf_qualite', nom: 'Qualité', description: 'Hygiène, équipements, analyses, dégustation, intrants et traçabilité ; consultation du reste ; ni correction ni suppression.', modules: { ...tous('lecture'), hygiene: 'ecriture', equipements: 'ecriture', analyses: 'ecriture', degustation: 'ecriture', intrants: 'ecriture', trace: 'ecriture', params: 'aucun' }, speciaux: {} },
  ];
}
const PROFILS_200_IDS = ['pf_quai', 'pf_administratif', 'pf_qualite'];
// à l'ouverture d'une base qui a déjà des profils : les trois profils y sont ajoutés une fois (ni même identifiant, ni même nom) ;
// supprimés ensuite, ils ne reviennent pas ; une base sans profil les reçoit avec les autres à l'activation des identifiants
function profils200Migrer(db) {
  if (!db || !Array.isArray(db.profils) || !db.profils.length || (db.settings || {}).profils200) return db;
  const A = PROFILS_DEFAUT().filter((p) => PROFILS_200_IDS.includes(p.id) && !db.profils.some((x) => x && (x.id === p.id || norm(x.nom) === norm(p.nom))));
  db.profils = [...db.profils, ...A]; profils200Trace(db, A.map((p) => p.id)); return db;
}
function profils200Trace(db, ajoutes) { db.settings = { ...(db.settings || {}), profils200: { version: '0.200.0-alpha.1', ajoutes: ajoutes || [] } }; }

/* ---------- guide et étape de la visite ---------- */
GUIDES.splice(Math.max(0, GUIDES.findIndex((g) => g.id === 'pesee-marc') + 1), 0, { id: 'pesees-suite', theme: 'vendange', modules: ['pressoir'], titre: 'Peser à la suite', resume: 'Enchaîner les pesées au quai, retrouver un apporteur par son n°, imprimer les tickets en une fois.', mots: 'quai pesée suite rapide série adhérent associé numéro ticket bon lot imprimer site centre livraison',
  etapes: [
    { titre: 'Enchaîner les pesées', texte: '« ＋ Nouvelle pesée », puis « ✓ Peser et suivante » : la pesée est enregistrée et le formulaire reste ouvert, avec la date, la balance, la tare et le site. La touche Entrée passe au champ suivant ; Ctrl + Entrée enregistre et passe à la suivante.', module: 'pressoir', sub: 'pesees', cible: '[data-nouvelle-pesee]' },
    { titre: 'Trouver l’apporteur et sa parcelle', texte: 'Dans « Apporteur », tapez le nom, le n° interne, le n° d’associé, la commune ou le n° EVV. Seules les parcelles de l’apporteur sont proposées ; « Voir toutes les parcelles » montre les autres.', module: 'pressoir', sub: 'pesees', cible: '[data-nouvelle-pesee]' },
    { titre: 'Régler les pesées à la suite', texte: 'En bas du formulaire, « Pesées à la suite » : ce qui est gardé pour la pesée suivante (l’apporteur, la même livraison) et l’ouverture du ticket après chaque pesée. Ces choix restent sur cet appareil.', module: 'pressoir', sub: 'pesees', cible: '[data-nouvelle-pesee]' },
    { titre: 'Imprimer les tickets en lot', texte: '« 🖨 Plusieurs tickets… » : cochez les pesées, ou prenez celles du jour, celles d’un apporteur ou celles pas encore imprimées ; un seul aperçu, un ticket par page.', module: 'pressoir', sub: 'pesees', cible: '[data-tickets-choisir] || [data-nouvelle-pesee]' },
    { titre: 'Plusieurs sites', texte: 'Avec plusieurs sites, chaque pesée porte le sien : il est proposé d’après le « Site habituel » de la personne (sa fiche d’opérateur ou son compte) et son adresse s’imprime sur le ticket. La liste et le bilan se filtrent par site.', module: 'pressoir', sub: 'pesees', cible: '[data-pesees-filtres] || [data-nouvelle-pesee]' },
  ] });
(() => { const c = VISITE_CHAPITRES.find((x) => x.id === 'pressoir'); if (!c) return; const i = c.etapes.findIndex((e) => e.cible === '[data-nouvelle-pesee]');
  c.etapes.splice(i + 1, 0, { cible: '[data-tickets-choisir] || [data-nouvelle-pesee]', titre: 'Peser à la suite', texte: 'Au quai, « ✓ Peser et suivante » enchaîne les pesées sans rouvrir le formulaire ; l’apporteur se trouve par son nom ou son n°, et les tickets de plusieurs pesées s’impriment en une fois.', sub: 'pesees' }); })();
