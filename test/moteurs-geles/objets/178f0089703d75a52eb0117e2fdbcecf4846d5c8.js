/* ============ TRAÇABILITÉ ET REGISTRES : QUATRE PAGES (0.188.0-alpha.1) ============
   Audit docs/audit-tracabilite (§ 3) ; organisation validée « deux modules gardés » : Traçabilité = Chercher, Contrôles ;
   Registres = Registres, Déclarations. Ici, sans interface : où mène chaque ancien identifiant de sous-onglet, groupes et cartes des
   registres, échéances des déclarations, recherche unique, réponses aux quatre questions prêtes, stock à une date.
   Rien n'est gardé dans la base. Les aspects déclaratifs et douaniers sont expérimentaux : toute date est « à vérifier ». */

/* ---------- navigation : anciens identifiants redirigés ---------- */
const TRACE_FILTRES = [{ id: 'tout', label: 'Tout', aide: 'Lot, cuve, carton, flacon, intrant, partenaire, n° de document, date' }, { id: 'intrant', label: 'Intrant', aide: 'Rappel de lot d’un intrant' }, { id: 'cru', label: 'Cru', aide: 'Cru (village)' }, { id: 'parcelle', label: 'Parcelle', aide: 'Parcelle' }, { id: 'apporteur', label: 'Partenaire', aide: 'Partenaire (apporteur, vendeur de vins)' }, { id: 'echelle', label: 'Échelle des crus', aide: 'Tous les lots d’un niveau de l’échelle des crus' }];
const TRACE_CONTROLES = ['dossiers', 'rappel', 'audit', 'conformite', 'documents'];
// sous-onglet demandé (nouveau ou d'avant la 0.188) → { page, filtre?, question?, vue? } ; null : inconnu
function traceNavDe(sub) {
  const s = String(sub || ''); if (!s) return null;
  if (s === 'chercher' || s === 'etapes' || s === 'recherche') return { page: 'chercher', filtre: 'tout' };
  if (TRACE_FILTRES.some((x) => x.id === s && s !== 'tout')) return { page: 'chercher', filtre: s };
  if (s === 'stock') return { page: 'chercher', filtre: 'tout', question: 'stock' };
  if (s === 'controles') return { page: 'controles', vue: 'dossiers' };
  if (s === 'rapports') return { page: 'controles', vue: 'documents' };
  return TRACE_CONTROLES.includes(s) ? { page: 'controles', vue: s } : null;
}
const REG_VUES_DECL = { drm: 'drm', titres: 'titresMouvement', recolte: 'declarationRecolte', production: 'declarationProduction' };
// module Registres : 'registres', 'reg:<id>', 'bilan', 'comptes', 'ecritures' → page Registres ; 'declarations', 'drm', 'titres',
// 'recolte', 'production', 'decl:<quoi>' → page Déclarations (un document non activé : la page elle-même)
function regNavDe(db, sub) {
  const s = String(sub || ''); if (!s) return null;
  if (s === 'registres' || s === 'reglages') return { page: 'registres', vue: '' };
  if (s === 'bilan' || s === 'ecritures' || s === 'bilanbio') return { page: 'registres', vue: s };
  if (s === 'comptes') return { page: 'registres', vue: pcActif(db) ? s : '' };
  if (/^reg:./.test(s)) return { page: 'registres', vue: s.slice(4) };
  if (s === 'declarations') return { page: 'declarations', vue: '' };
  if (s === 'annuelles') return { page: 'declarations', vue: daActifs(db).length ? s : '' }; // 0.192.0-alpha.1
  if (REG_VUES_DECL[s]) return { page: 'declarations', vue: docExpActif(db, REG_VUES_DECL[s]) ? s : '' };
  if (/^decl:./.test(s)) return { page: 'declarations', vue: s.slice(5) };
  return null;
}

/* ---------- cartes des registres ---------- */
const REG_GROUPES = [
  { id: 'exiges', label: 'Registres à présenter', aide: 'Vins, moûts, produits et opérations : ce qu’un contrôleur demande à voir.' },
  { id: 'qualite', label: 'Qualité et sécurité', aide: 'Analyses, hygiène, intrants et documents des produits.' },
  { id: 'travail', label: 'Listes de travail', aide: 'Listes et tableaux pour votre organisation.' },
];
const REG_GROUPE_DEFAUT = {
  exiges: ['comptes_produits', 'entrees_sorties', 'sorties', 'apports', 'pesees', 'ventes_raisins', 'carnet', 'enrichissement', 'acidite', 'manipulations', 'coupages', 'cuvees_mousseux', 'conditionnement', 'detention', 'sous_produits', 'intrants', 'arrivages', 'mises', 'transvasements', 'reserve_champagne', 'declassements', 'replis', 'operations', 'bilan', 'bilan_liqueurs', 'stocks'],
  qualite: ['analyses', 'hygiene', 'stock_hygiene', 'produits_hygiene', 'produits_maintenance', 'intrants_fiches', 'degustations', 'fiches', 'lotsfinis', 'lots'],
};
const regGroupe = (g) => (g && REG_GROUPES.some((x) => x.id === g.groupe) ? g.groupe : g && REG_GROUPE_DEFAUT.exiges.includes(g.id) ? 'exiges' : g && REG_GROUPE_DEFAUT.qualite.includes(g.id) ? 'qualite' : 'travail');
const REG_COURTS = { operations: 'Journal des opérations', apports: 'Apports de raisins, moûts et vins', entrees_sorties: 'Entrées et sorties', intrants: 'Intrants et traitements', enrichissement: 'Enrichissement', lots: 'Lots et composition', transvasements: 'Transvasement', stocks: 'État des stocks', lotsfinis: 'Lots finis (dégorgements)', suivis: 'Densités et températures', stades: 'Stades des vins', intrants_fiches: 'Fiches techniques et FDS', stock_hygiene: 'Stock des produits d’hygiène', produits_hygiene: 'Produits d’hygiène', produits_maintenance: 'Produits de maintenance', replis: 'Replis de revendication', reserve_champagne: 'Réserve bloquée', pesees: 'Pesées', bilan: 'Bilan matière', bilan_liqueurs: 'Bilan des liqueurs', fiches: 'Fiches imprimées' };
const regCourt = (g) => (g && (g.court || REG_COURTS[g.id])) || String((g && g.title) || '').replace(/ au \d.*$/, '');
// registres douaniers et de comptabilité matières : expérimentaux (REG_DOUANIERS de 25f, 0.187 ; g.experimental, posé par le registre, l'emporte)
const regCarteExp = (g) => !!g && (g.experimental !== undefined ? !!g.experimental : regExperimental(g.id));
// où saisir ce qui remplit un registre (état vide) : [module, sous-onglet, phrase]
const REG_OU_SAISIR = {
  pesees: ['pressoir', 'pesees', 'Les pesées se saisissent au Pressoir.'], carnet: ['pressoir', 'marcs', 'Les marcs se saisissent au Pressoir.'], analyses: ['analyses', 'liste', 'Les analyses se saisissent dans Analyses.'],
  hygiene: ['hygiene', 'journal', 'Les nettoyages se saisissent dans Hygiène.'], stock_hygiene: ['hygiene', 'produits', 'Les réceptions se saisissent dans Hygiène › Produits d’hygiène.'], produits_hygiene: ['hygiene', 'produits', 'Les produits s’ajoutent dans Hygiène › Produits d’hygiène.'], produits_maintenance: ['equipements', '', 'Les produits s’ajoutent dans Équipements › Maintenance.'],
  arrivages: ['intrants', 'arrivages', 'Les arrivages se saisissent dans Intrants & Stocks.'], intrants_fiches: ['intrants', '', 'Les produits s’ajoutent dans Intrants & Stocks.'], mises: ['mise', 'mettre', 'Les mises se saisissent dans Mise en flacons.'], lotsfinis: ['degorgement', 'degorger', 'Les dégorgements se saisissent dans Dégorgement.'],
  transvasements: ['degorgement', 'transvasage', 'Les transvasages se saisissent dans Dégorgement › Transvasage.'], habillages: ['degorgement', 'habillage', 'Les habillages et les mises en carton se saisissent dans Dégorgement ou Mise en flacons.'], degustations: ['degustation', 'seances', 'Les séances se créent dans Dégustation.'],
  parcelles: ['params', 'crus', 'Les parcelles s’ajoutent dans Paramètres › Vignoble.'], contenants: ['cuverie', '', 'Les contenants s’ajoutent dans la Cuverie.'], operateurs_liste: ['params', 'operateurs', 'Les opérateurs s’ajoutent dans Paramètres.'], fiches: ['previsions', 'previsions', 'Les fiches s’impriment depuis « À réaliser & fiches ».'],
};
const regOuSaisir = (id) => { const x = REG_OU_SAISIR[id] || ['ops', 'journal', 'Les lignes viennent de vos opérations : Opérations & Assemblages.']; return { tab: x[0], sub: x[1], texte: x[2] }; };
// dernière écriture : la date la plus récente (jusqu'à aujourd'hui) de la colonne de date
function regDerniere(g, auj) {
  if (!g) return ''; if (g.derniere) return g.derniere; const t = auj || todayISO();
  const j = (g.headers || []).findIndex((h) => /^(Date|Reçu le|Jour)\b/.test(String(h || ''))); if (j < 0) return '';
  let m = ''; (g.rows || []).forEach((r) => { const v = String((r && r[j]) || ''); const d = /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : traceDateQ(v); if (d && d <= t && d > m) m = d; }); return m;
}
// lignes à compléter : données par le registre, sinon colonnes attendues vides (sorties sans destinataire ni document, arrivages sans n° de lot)
const REG_ATTENDUES = { sorties: (r, c) => !r[c('Destinataire')] && !/perte|casse|destruction|inventaire|prélèvement|écart/i.test(`${r[c('Opération')]} ${r[c('Motif')]} ${r[c('Nature')]}`), arrivages: (r, c) => !r[c('N° lot fournisseur')] || !r[c('Fournisseur')] };
function regACompleter(g) {
  if (!g) return { n: 0, lignes: [] }; if (Array.isArray(g.aCompleterLignes)) return { n: g.aCompleterLignes.length, lignes: g.aCompleterLignes }; if (g.aCompleter != null) return { n: num(g.aCompleter), lignes: [] };
  const f = REG_ATTENDUES[g.id]; if (!f) return { n: 0, lignes: [] }; const c = (h) => (g.headers || []).indexOf(h); const L = []; (g.rows || []).forEach((r, i) => { if (f(r, c)) L.push(i); }); return { n: L.length, lignes: L };
}
// résumé d'une carte
const regResume = (g, auj) => ({ n: ((g && g.rows) || []).length, derniere: regDerniere(g, auj), aCompleter: regACompleter(g).n });
// cartes proposées : registres, puis les vues propres (vins des clients, écritures) ; recherche sur le nom, la description et les colonnes
function regCartes(regs, q, traduire1) {
  const t = norm(String(q || '')).trim(); const T = traduire1 || ((x) => x); const mots = t.split(/\s+/).filter(Boolean);
  const ok = (g) => { if (!mots.length) return true; const s = [g.title, regCourt(g), g.desc, g.aide, ...(g.headers || [])].filter(Boolean).flatMap((x) => [x, T(x)]).map((x) => norm(String(x))).join(' '); return mots.every((m) => s.includes(m)); };
  return REG_GROUPES.map((G) => { const L = (regs || []).filter((g) => regGroupe(g) === G.id && ok(g)); const O = REG_GROUPE_DEFAUT[G.id] || []; const rang = (g) => { const i = O.indexOf(g.id); return i < 0 ? 99 : i; }; return { ...G, regs: L.map((g, i) => [g, i]).sort((a, b) => rang(a[0]) - rang(b[0]) || a[1] - b[1]).map((x) => x[0]) }; }).filter((G) => G.regs.length);
}

/* ---------- déclarations : ce qui est à rendre, dans l'ordre des dates (seulement les documents activés, expérimentaux) ---------- */
const DECL_ETATS = { retard: { label: 'date passée', tone: 'bad' }, averifier: { label: 'à vérifier', tone: 'warn' }, brouillon: { label: 'brouillon', tone: 'warn' }, avenir: { label: 'à venir', tone: 'info' }, deposee: { label: 'déposée', tone: 'ok' } };
const declJours = (iso, n) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const declEtatDate = (statut, echeance, auj, brouillon) => (statut === 'deposee' ? 'deposee' : isoValide(echeance) && echeance < auj ? 'retard' : brouillon ? 'brouillon' : 'avenir');
const declDrmEcheance = (ym) => { const [y, m] = String(ym).split('-').map(Number); return m === 12 ? `${y + 1}-01-10` : `${y}-${String(m + 1).padStart(2, '0')}-10`; };
// → [{ id, doc, label, ref? (campagne, mois ou n°), pour, echeance (ISO ou texte), etat, n?, nTexte?, le?, ouvrir }] ; tri : dates passées, dates, textes, puis déposées
function declEcheances(db, R, auj0) {
  const auj = auj0 || todayISO(); const out = []; const add = (x) => out.push(x); const actif = (id) => docExpActif(db, id);
  if (actif('drm') && (db.ops || []).length) {
    const deposee = (ym) => (db.drmDeclarations || []).find((d) => d && d.periode === `M:${ym}`); const ligne = (ym, o) => { const d = deposee(ym); add({ id: `drm:${ym}`, doc: 'drm', label: 'DRM', ref: drmMoisTexte(`M:${ym}`), pour: 'Douane', echeance: declDrmEcheance(ym), etat: d ? 'deposee' : declEtatDate('', declDrmEcheance(ym), auj), le: d ? d.deposeeLe : '', ouvrir: { vue: 'drm' }, ...(o || {}) }); };
    const ym = auj.slice(0, 7); const prec = drmMoisPrec(ym); const debut = (db.ops || []).reduce((m, o) => (o && o.date && o.date < m ? o.date : m), auj).slice(0, 7);
    if (prec >= debut) { drmMoisManquants(db, drmPeriode(db, `M:${prec}`)).manquants.slice(-6).forEach((k) => ligne(k.slice(2))); ligne(prec); } ligne(ym);
    (db.drmDeclarations || []).forEach((d) => { const m = String((d && d.periode) || ''); if (/^M:/.test(m) && m.slice(2) !== prec && m.slice(2) !== ym) ligne(m.slice(2)); });
  }
  if (actif('titresMouvement')) {
    const T = tmTitres(db); const nb = T.filter((t) => t.statut !== 'depose').length; const sans = tmOpsSansTitre(db, declJours(auj, -31)).length;
    add({ id: 'titres', doc: 'titresMouvement', label: 'Titres de mouvement (MVV, DAE, DSA)', pour: 'Douane (Gamma 2)', echeance: 'avant chaque départ', etat: nb ? 'brouillon' : sans ? 'averifier' : 'avenir', n: nb || sans, nTexte: nb ? 'brouillon(s)' : sans ? 'mouvement(s) sans titre depuis un mois' : '', ouvrir: { vue: 'titres' } });
  }
  const annee = caCampagneDe(auj); // année des vendanges de la campagne en cours
  if (actif('declarationRecolte')) {
    const A = uniq([...drCampagnes(db).filter((a) => num(a) === annee), ...drDecls(db).map((d) => num(d.campagne))]).map(num).sort((a, b) => b - a); const champ = typeof profilAChampagne === 'function' && profilAChampagne(db);
    A.forEach((a) => { const d = drDeclCampagne(db, a); const e = champ ? `${a}-11-05` : `${a}-12-10`; add({ id: `recolte:${a}`, doc: 'declarationRecolte', label: 'Déclaration de récolte', ref: String(a), pour: champ ? 'Comité Champagne et douane' : 'Douane (VENDANGES)', echeance: e, etat: declEtatDate(d && d.statut, e, auj, !!d), le: d ? d.deposeLe || '' : '', ouvrir: { vue: 'recolte' } }); });
  }
  if (actif('declarationProduction')) {
    const A = uniq([...drCampagnes(db).filter((a) => num(a) === annee), ...dpDecls(db).map((d) => num(d.campagne))]).map(num).sort((a, b) => b - a);
    A.forEach((a) => { const d = dpDeclCampagne(db, a); const achats = !!d || (db.ops || []).some((o) => o && (o.type === 'apport' || o.type === 'entree_mout') && caCampagneDe(o.date) === a && o.apporteurId && !drEstPropre(db, o.apporteurId)); if (!achats) return; const e = dpDateLimite(a); add({ id: `production:${a}`, doc: 'declarationProduction', label: 'Déclaration de production', ref: String(a), pour: 'Douane (VENDANGES)', echeance: e, etat: declEtatDate(d && d.statut, e, auj, !!d), le: d ? d.deposeLe || '' : '', ouvrir: { vue: 'production' } }); });
  }
  if (actif('declarationsTirage')) {
    const D = declarationsTirage(db); const ouvrir = { tab: 'tirage', sub: 'declarations' }; const nomCh = (id) => { const c = (db.chantiersTirage || []).find((x) => x && x.id === id); return c ? c.numero || c.nom || '' : ''; };
    D.forEach((d) => { const pre = d.type === 'prealable'; const dt = (d.champs || {}).dateTirage; const e = pre && isoValide(dt) ? declJours(dt, -2) : pre ? '48 h avant le tirage' : 'après le tirage'; add({ id: `tirage:${d.id}`, doc: 'declarationsTirage', label: pre ? 'Déclaration préalable de tirage' : 'Fin de tirage et revendication', ref: nomCh(d.chantierId), pour: 'AIDAC', echeance: e, etat: d.statut === 'deposee' ? 'deposee' : declEtatDate('', e, auj, true), le: d.deposeLe || '', ouvrir }); });
    (db.chantiersTirage || []).filter((c) => c && isoValide(c.dateDebut) && c.dateDebut >= auj && !D.some((d) => d.type === 'prealable' && d.chantierId === c.id)).forEach((c) => { const e = declJours(c.dateDebut, -2); add({ id: `tirage-prealable:${c.id}`, doc: 'declarationsTirage', label: 'Déclaration préalable de tirage', ref: nomCh(c.id), pour: 'AIDAC', echeance: e, etat: declEtatDate('', e, auj), ouvrir }); });
    const c0 = campOf(db, auj); const n = c0 ? tiragesNonDeclares(db, c0).length : 0; if (n) add({ id: 'tirage-fin', doc: 'declarationsTirage', label: 'Fin de tirage et revendication', pour: 'AIDAC', echeance: 'après le tirage', etat: 'averifier', n, nTexte: 'tirage(s) sans déclaration', ouvrir });
  }
  if (actif('remiseCercle')) {
    const ouvrir = { tab: 'cave', sub: 'remise' };
    declRemises(db).forEach((d) => { const e = isoValide(d.dateOperation) ? declJours(d.dateOperation, -2) : '48 h avant l’opération'; add({ id: `remise:${d.id}`, doc: 'remiseCercle', label: 'Remise en cercle', ref: d.numero || '', pour: 'Organisme de contrôle', echeance: e, etat: d.statut === 'deposee' ? 'deposee' : declEtatDate('', e, auj, true), le: d.deposeLe || '', ouvrir }); });
    const n = remisesSansDeclaration(db).length; if (n) add({ id: 'remise-sans', doc: 'remiseCercle', label: 'Remises en cercle', pour: 'Organisme de contrôle', echeance: '48 h avant l’opération', etat: 'averifier', n, nTexte: 'opération(s) sans déclaration', ouvrir });
  }
  if (actif('transvasage')) {
    const ouvrir = { tab: 'degorgement', sub: 'transvasage' };
    declTransvs(db).forEach((d) => { const e = isoValide(d.dateFin) ? declJours(d.dateFin, 2) : '48 h après l’opération'; add({ id: `transvasage:${d.id}`, doc: 'transvasage', label: 'Transvasement', ref: d.numero || '', pour: 'Organisme de défense et de gestion', echeance: e, etat: d.statut === 'deposee' ? 'deposee' : declEtatDate('', e, auj, true), le: d.deposeLe || '', ouvrir }); });
    const n = transvasagesSansDeclaration(db).length; if (n) add({ id: 'transvasage-sans', doc: 'transvasage', label: 'Transvasements', pour: 'Organisme de défense et de gestion', echeance: '48 h après l’opération', etat: 'averifier', n, nTexte: 'opération(s) sans déclaration', ouvrir });
  }
  // lot 0.192 : inventaire annuel, stock au 31 juillet, bilan bio
  if (typeof declAnnuelles === 'function') { try { (declAnnuelles(db, R, auj) || []).forEach((x) => { if (x && x.id && !out.some((y) => y.id === x.id)) add({ ...x, ouvrir: x.ouvrir && x.ouvrir.vue && !REG_VUES_DECL[x.ouvrir.vue] && !/^decl:/.test(x.ouvrir.vue) ? { vue: x.ouvrir.vue } : x.ouvrir }); }); } catch (e) { /* une déclaration annuelle illisible ne bloque pas les autres */ } }
  const rang = (x) => (x.etat === 'deposee' ? 3 : x.etat === 'retard' ? 0 : isoValide(x.echeance) ? 1 : 2);
  return out.sort((a, b) => rang(a) - rang(b) || (rang(a) === 3 ? String(b.le || b.echeance).localeCompare(String(a.le || a.echeance)) : rang(a) === 2 ? 0 : String(a.echeance).localeCompare(String(b.echeance))));
}
// documents déclaratifs pas encore activés (état vide, rappel sous la liste)
const declNonActives = (db) => DOCS_EXPERIMENTAUX.filter((d) => !docExpActif(db, d.id) && !/^(ecritures|travailFacon)/.test(d.id));

/* ---------- chercher : un seul champ ---------- */
// éléments qui ne sont pas des étapes d'une chaîne : intrants (nom, n° de lot du fournisseur), partenaires, crus, parcelles, échelle
function cherPlus(db, q) {
  const t = norm(String(q || '')).trim(); if (t.length < 2) return []; const has = (s) => !!s && norm(String(s)).includes(t); const out = []; const MAX = 8;
  const add = (type, L) => L.slice(0, MAX).forEach((x) => out.push({ type, ...x }));
  const prods = (db.produits || []).filter((p) => p && (db.arrivages || []).some((a) => a && a.produitId === p.id));
  add('intrant', (db.arrivages || []).filter((a) => a && has(a.numLot) && prods.some((p) => p.id === a.produitId)).map((a) => ({ id: `a:${a.id}`, produitId: a.produitId, arrivageId: a.id, titre: a.numLot, sous: (prods.find((p) => p.id === a.produitId) || {}).nom || '' })));
  add('intrant', prods.filter((p) => has(p.nom)).map((p) => ({ id: `p:${p.id}`, produitId: p.id, arrivageId: '', titre: p.nom, sous: CATEGORIES[p.categorie] || '' })));
  add('apporteur', (db.apporteurs || []).filter((a) => a && (has(a.nom) || (a.numInterne && norm(a.numInterne) === t))).map((a) => ({ id: a.id, titre: a.nom, sous: a.commune || '' })));
  add('cru', (db.crus || []).filter((c) => c && has(c.nom) && (!c.masque || t.length > 3)).map((c) => ({ id: c.id, titre: c.nom, sous: eLabel(cruEchelle(db, c.id)) })));
  add('parcelle', (db.parcelles || []).filter((p) => p && (has(p.nom) || has(p.cadastre))).map((p) => ({ id: p.id, titre: p.nom, sous: ((db.crus || []).find((c) => c.id === p.cruId) || {}).nom || '' })));
  const sg = (x) => norm(String(x)).replace(/s(?= |$)/g, ''); // « grand cru » trouve « Grands Crus »
  add('echelle', ECHELLES.filter((e) => sg(e.label).includes(sg(t))).map((e) => ({ id: e.id, titre: e.label, sous: '' })));
  return out;
}
const CHER_TYPES = { intrant: 'Intrants', apporteur: 'Partenaires', cru: 'Crus', parcelle: 'Parcelles', echelle: 'Échelle des crus' };
// quatre questions prêtes ; ex = exemple montré dans le champ
const CHER_QUESTIONS = [
  { id: 'origine', titre: 'D’où vient ce flacon ?', aide: 'Du carton jusqu’à la parcelle', ex: 'n° de lot fini, de carton ou d’habillage' },
  { id: 'suivi', titre: 'Où est parti ce lot ?', aide: 'Destinataires livrés, documents, ce qui reste en cave', ex: 'n° de lot, de cuve ou de lot fini' },
  { id: 'fait', titre: 'Qu’a-t-on fait à ce lot ?', aide: 'Opérations, produits et doses, analyses', ex: 'n° de lot ou nom de la cuve' },
  { id: 'stock', titre: 'Que contenait la cave le… ?', aide: 'Stock par produit et par cuve à une date', ex: '' },
];
const CHER_ETAPES = { origine: ['sortie', 'fini', 'mise', 'tirage', 'assemblage', 'mout', 'pressurage', 'raisin'] };
// destinataires livrés à partir d'une cible, et ce qui reste (vin en cuve, flacons sur lattes, flacons finis)
function cherSuivi(db, R, cible, ch) {
  if (!cible || !ch) return { livraisons: [], tiers: 0, reste: { volL: 0, lattes: 0, finis: 0 } };
  const un = cible.type === 'fini' ? [cible.id] : cible.type === 'hab' ? ch.finis.filter((f) => (ch.habillages || []).some((h) => h.id === cible.id && (habillageFini(db, h) || {}).id === f.id)).map((f) => f.id) : null;
  const lots = un ? [] : uniq([...ch.base, ...ch.aval]); const finis = un ? ch.finis.filter((f) => un.includes(f.id)) : ch.finis;
  const L = regLivraisons(db, R, { lots: lots.map((id) => ({ lotId: id })), finis: finis.map((f) => ({ fini: f })), apps: [] });
  const stockFini = (f) => num(habStock(db, { type: 'fini', id: f.id }, {})) + sum((ch.habillages || []).filter((h) => (habillageFini(db, h) || {}).id === f.id), (h) => num(habStock(db, { type: 'habillage', id: h.id }, {})));
  return { livraisons: L, tiers: uniq(L.map((x) => x.tiers).filter(Boolean)).length, reste: { volL: sum(lots, (id) => num((R.lotVol || {})[id])), lattes: sum(lots, (id) => num(((R.tir || {})[id] || {}).nb)), finis: sum(finis, stockFini) } };
}
// stock de la cave à une date : par produit (couleur, appellation, revendication) et par cuve
function cherStock(db, R, date) {
  const s = situation(db, R, date); const cat = {};
  Object.values(pcStockPhysique(s.db, s.R)).forEach((e) => { const c = e.cat || {}; const cle = [c.couleur, c.appellationId, c.qualif].join('|'); const o = cat[cle] || (cat[cle] = { cle, cat: { couleur: c.couleur, appellationId: c.appellationId, qualif: c.qualif }, cuveL: 0, flaconsL: 0, nb: 0 }); const fl = c.nature === 'tirage' || c.nature === 'flacons'; if (fl) { o.flaconsL += num(e.volL); o.nb += num(e.nb); } else o.cuveL += num(e.volL); });
  const cuves = {}; Object.values(s.R.portions || {}).forEach((p) => { if (!p || !(p.vol > 0.005)) return; const o = cuves[p.contenantId] || (cuves[p.contenantId] = { id: p.contenantId, nom: contName(s.db, p.contenantId), volL: 0, lots: [] }); o.volL += p.vol; o.lots.push(p.lotId); });
  const produits = Object.values(cat).sort((a, b) => b.cuveL + b.flaconsL - a.cuveL - a.flaconsL);
  return { date: s.date, passee: s.passee, produits, cuves: Object.values(cuves).sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { numeric: true })), total: { cuveL: sum(produits, (x) => x.cuveL), flaconsL: sum(produits, (x) => x.flaconsL), nb: sum(produits, (x) => x.nb) } };
}
