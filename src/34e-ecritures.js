/* ============ ÉCRITURES : CORRECTIONS GARDÉES, DÉLAIS D'INSCRIPTION, VALIDATION DU MOIS (0.191.0-alpha.1) ============
   Audit de la traçabilité et des registres (docs/audit-tracabilite, § 6 ; relevé B R01, R06, R07). Interface : 67h-ecritures.jsx.
   1. Corrections (toujours actif, avec ou sans identifiants) : corriger ou supprimer une opération, un habillage ou une mise en carton,
      une expédition ou un arrivage ajoute une entrée à db.ecritures = [{ id 'ecv-…', kind op|hab|exp|arrivage, cid, hid? (mise en carton
      d'une expédition), action modif|suppr|retour, date (de l'écriture), nom, detail, le, par?, op? (opérateur de l'appareil sans
      identifiants), motif?, ch [[chemin, avant, après]] en clair, plus? (champs non détaillés), suite? (opération d'origine d'une écriture
      qui a suivi), inconnu? (écart constaté : valeurs d'avant inconnues) }]. Ajout seul : rien ne se modifie ni ne se retire. Textes bornés
      (ECR_CHAMPS_MAX, ECR_TEXTE_MAX) ; au-delà de ECR_DETAIL_MAX entrées, les plus anciennes ne gardent que le nom des champs.
   2. Délais d'inscription (document expérimental « ecrituresDelais », désactivé par défaut) : entre la date d'une écriture et le jour de sa
      saisie, en jours ouvrables (du lundi au vendredi, hors jours fériés) ; seulement signalés. Nombres réglables : settings.ecritures.delais.
   3. Validation du mois (document expérimental « ecrituresValidation », désactivé par défaut) : db.ecrituresChaine = blocs chaînés
      { id 'ecb-…', t mois|suite, mois?, le, par?, op?, n0 (premier n°), nb, L (lignes), prec (empreinte du bloc d'avant), h (SHA-256) }.
      0.199.0-alpha.1 (audit S-07) : une suite reçue qui remplacerait un mois validé de cet appareil attend l'accord d'un administrateur
      (ecrDivergence, attente de sécurité de 32b) ; refusée, ses blocs restent, écartés : settings.ecritures.refus = [empreintes].
      Lignes d'un mois : « o|<id>|<empreinte du contenu> » (o opération, h habillage, e expédition, a arrivage), séparées par « ; » ;
      lignes d'une suite : « T|o|id|emp » (écriture tardive), « C|o|id|emp|<correction> » (correction), « S|o|id||<correction> »
      (suppression). Le n° d'une ligne = n0 + son rang. Aucune dévalidation.
      Deux appareils qui prolongent la même chaîne : la plus longue l'emporte (puis la date, puis l'identifiant) — le même résultat partout ;
      les blocs de l'autre sont gardés, montrés comme écartés, et leurs écritures sont à inscrire de nouveau (ecrInscrire).
      0.199.0-alpha.1 — aussi suivis au journal des corrections, sans être numérotés avec leur mois (ECR_SUIVIS) : analyses, entrées d'hygiène,
      interventions de maintenance, régularisations de stock, mouvements de produits d'hygiène, changements de code d'un lot ou d'un lot fini. Dans
      un mois validé, leur correction est inscrite à la suite « S|<lettre>|id|empreinte|<correction> » (toujours « S » : une version antérieure ne
      la croit pas disparue ; correction ou suppression, c'est l'entrée du journal qui le dit).
      Une version antérieure garde les deux collections et ne demande rien : l'écart est détecté ici par l'empreinte du contenu. */
const ECR_KINDS = { op: 'o', hab: 'h', exp: 'e', arrivage: 'a' };
const ECR_LETTRES = { o: 'op', h: 'hab', e: 'exp', a: 'arrivage' };
const ECR_KIND_NOMS = { op: 'Opération', hab: 'Habillage ou mise en carton', exp: 'Expédition', arrivage: 'Arrivage d’intrant' };
// 0.199.0-alpha.1 : corrections gardées seulement (jamais numérotées avec leur mois)
const ECR_SUIVIS = { analyse: 'n', hygiene: 'y', maintenance: 'm', regul: 'r', mouvHyg: 'u', lot: 'l', fini: 'f' };
Object.assign(ECR_LETTRES, Object.fromEntries(Object.entries(ECR_SUIVIS).map(([k, l]) => [l, k])));
Object.assign(ECR_KIND_NOMS, { analyse: 'Analyse', hygiene: 'Entrée d’hygiène', maintenance: 'Intervention de maintenance', regul: 'Régularisation de stock', mouvHyg: 'Mouvement d’un produit d’hygiène', lot: 'Code d’un lot', fini: 'Code d’un lot fini' });
const ECR_SUIVIS_COLL = { analyse: 'analyses', hygiene: 'hygiene', maintenance: 'maintenance', regul: 'regulStocks', mouvHyg: 'mouvementsHygiene' };
// champs calculés ou résumés de ces saisies : jamais une correction
const ECR_SUIVIS_IGNORES = ['revEcarts', 'lieuEcarts', 'ecarts', 'modifie', 'restantAvant', 'cibleType', 'docs', 'mouvementId'];
const ecrLettre = (kind) => ECR_KINDS[kind] || ECR_SUIVIS[kind] || '';
const ECR_ACTIONS = { modif: 'Correction', suppr: 'Suppression', retour: 'Rétablissement' };
const ECR_CHAMPS_MAX = 24;
const ECR_TEXTE_MAX = 140;
const ECR_MOTIF_MAX = 300;
const ECR_DETAIL_MAX = 8000;
// marques internes et champs recalculés : jamais une correction
const ECR_IGNORES = new Set(['id', 'ficheOrdre', 'saisiPar', 'saisiLe', 'modifiePar', 'modifieLe', 'modifLe', 'maj', 'majPar', 'par', 'le', 'av', 'seq', 'sig', 'ia', 'outPortionId', 'lie', 'cuveAuto', 'recalageId', 'groupe', 'codif', 'codesPrecedents', 'schema', 'titreId',
  'expeditions', 'lotFiniId', 'verifie', 'verifiePar', 'verifieLe', 'valide', 'enCours', 'planifieDe', 'cle', 'dec', 'code_', 'jeton', 'mdp', 'secret']);
// contenu d'une écriture numérotée (empreinte) : ce qui compte pour un registre — jamais un champ calculé ou ajouté par une version
const ECR_CONTENU = new Set(['date', 'type', 'sousType', 'volL', 'volMesure', 'volMesureL', 'volApresL', 'kg', 'brutKg', 'tareKg', 'nb', 'nbBouteilles', 'nbCartons', 'qty', 'format', 'formats', 'contenantId', 'destId', 'portionId', 'sourcePortionId', 'sourceVolL', 'lotId', 'sourceLotId', 'finiId', 'habId',
  'sources', 'fractions', 'fractionId', 'entrees', 'lots', 'charges', 'apportId', 'lignes', 'produitId', 'arrivageId', 'prepUses', 'prepId', 'pertes', 'typeId', 'ecartees', 'transvasage', 'flacons', 'casse', 'apporteurId', 'fournisseurId', 'numLot', 'destinataire', 'destinataireId', 'ref', 'qualifId', 'cepageId', 'cruId', 'parcelleId',
  'enrichissement', 'tav', 'augmentationL', 'volFinalL', 'liqueurL', 'mcrL', 'pesee', 'mutage', 'alcoolL', 'source', 'sortie', 'nature', 'remise', 'inventaire', 'ajoutNb']);
const ECR_LIBELLES = { apportId: 'Pesée', fractionId: 'Fraction', stade: 'Stade', prepUses: 'Préparations', jours: 'Jours', categorie: 'Catégorie', pesee: 'Pesée', marc: 'Marc', lotSpec: 'Lot', parentSpec: 'Lot', lotFiniSpec: 'Lot fini', charges: 'Pesées chargées', code: 'N° de lot', qty: 'Quantité', brutKg: 'Poids brut (kg)', tareKg: 'Tare (kg)', numLot: 'N° de lot fournisseur', dluo: 'DDM', nbCartons: 'Cartons', parCarton: 'Flacons par carton', destinataire: 'Destinataire',
  destinataireId: 'Destinataire', designation: 'Désignation', formats: 'Formats', format: 'Format', casse: 'Casse', enrichissement: 'Enrichissement', methode: 'Méthode', tav: 'TAV', volFinalL: 'Volume final', augmentationL: 'Augmentation de volume', liqueurL: 'Liqueur versée', mcrL: 'MCR', dosageGL: 'Dosage (g/L)', sourceVolL: 'Volume prélevé', prepId: 'Préparation',
  typeId: 'Type', motif: 'Motif', newStade: 'Nouveau stade', tempC: 'Température', densite: 'Densité', volMesure: 'Volume mesuré', equipementId: 'Équipement', equipementIds: 'Équipements', transvasage: 'Transvasage', ecartees: 'Flacons écartés', flacons: 'Flacons reçus', etat: 'État', caisses: 'Caisses', compte: 'Compte du client', sortie: 'Sortie', immat: 'Immatriculation',
  source: 'Origine', fournitures: 'Fournitures', mise: 'Mise', mutage: 'Mutage', titre: 'Titre', alcoolL: 'Alcool (L)', num: 'Numéro', heureDebut: 'Début', heureFin: 'Fin', tavp: 'TAP', bourbesL: 'Bourbes', valeur: 'Valeur', recupId: 'Récupérées dans', envoi: 'Destination', repartition: 'Répartition', nbPalettes: 'Palettes', immatriculation: 'Immatriculation', consommables: 'Consommables',
  cibleId: 'Cible', cibles: 'Cibles', actionId: 'Action', actions: 'Actions', produit: 'Résumé des produits', produits: 'Produits', operateur: 'Opérateur', controle: 'Contrôle', resultat: 'Résultat', libelle: 'Libellé', probleme: 'Panne', interventions: 'Travaux', intervenant: 'Intervenant', entreeId: 'Ligne du plan', planId: 'Ligne du plan', remise: 'Remise en service', nettoyage: 'Nettoyage à faire', compteur: 'Compteur', modeleId: 'Modèle de fiche', bon: 'N° de bon', fournisseur: 'Fournisseur', peremption: 'À utiliser avant le', conc: 'Concentration', quantite: 'Quantité', changementRevendication: 'Changement de revendication', marcsRaisin: 'Marcs de raisin', dest: 'Destination' };

// ---------- outils ----------
const ecrVide = (v) => v === undefined || v === null || v === '' || v === false || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length);
// égalité sans allocation (une base de 20 000 opérations est comparée à chaque enregistrement) ; vide = absent ; « 12 » = 12
function ecrEgal(a, b) {
  if (a === b) return true; const ta = typeof a; const tb = typeof b;
  if (a === null || b === null || ta !== 'object' || tb !== 'object') { if (ecrVide(a) && ecrVide(b)) return true; return (ta === 'number' && tb === 'string' && String(a) === b) || (tb === 'number' && ta === 'string' && String(b) === a); }
  if (Array.isArray(a) !== Array.isArray(b)) return ecrVide(a) && ecrVide(b);
  if (Array.isArray(a)) { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i += 1) if (!ecrEgal(a[i], b[i])) return false; return true; }
  for (const k in a) if (!ecrEgal(a[k], b[k]) && !ECR_IGNORES.has(k)) return false;
  for (const k in b) if (!(k in a) && !ecrVide(b[k]) && !ECR_IGNORES.has(k)) return false;
  return true;
}
const ecrObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
// empreinte du contenu qui compte (ordre des champs indifférent, vide = absent, 12 = « 12 »)
function ecrCanon(v) {
  if (Array.isArray(v)) return `[${v.map(ecrCanon).join(',')}]`;
  if (ecrObj(v)) return `{${Object.keys(v).filter((k) => ECR_CONTENU.has(k) && !ecrVide(v[k])).sort().map((k) => `${k}:${ecrCanon(v[k])}`).join(',')}}`;
  return typeof v === 'number' ? String(Math.round(v * 1e6) / 1e6) : String(v === undefined || v === null ? '' : v);
}
const ecrEmp = (x) => hash36(ecrCanon(x)).slice(0, 10);

// ---------- différences en clair ----------
function ecrChampLibelle(chemin) {
  return String(chemin).split('.').map((p) => { const [k, i] = p.split('#'); const l = ECR_LIBELLES[k] || SYNC_CHAMPS_LIBELLES[k] || k; return i ? `${l} ${i}` : l; }).join(' › ');
}
function ecrValeurTexte(db, k, v, R) {
  const base = String(k).split('.').pop().split('#')[0]; let t;
  if (ecrVide(v) && v !== false) return '—';
  if (/ortionId$/.test(base)) { const i = R && R.pinfo && R.pinfo[v]; const l = i && (db.lots || []).find((x) => x.id === i.lotId); t = i ? [l ? l.code : '', i.contenantId ? contName(db, i.contenantId) : ''].filter(Boolean).join(' · ') : v; }
  else if (base === 'arrivageId') { const a = (db.arrivages || []).find((x) => x.id === v); t = a ? a.numLot || v : v; }
  else if (base === 'apportId') { const a = (db.ops || []).find((x) => x.id === v); t = a ? [fmtDate(a.date), a.pesee && a.pesee.num ? `n° ${a.pesee.num}` : ''].filter(Boolean).join(' · ') : v; }
  else if (base === 'finiId') { const a = (db.lotsFinis || []).find((x) => x.id === v); t = a ? a.code : v; }
  else if (Array.isArray(v)) t = v.map((x) => ecrValeurTexte(db, base, x, R)).join(', ');
  else if (base === 'recupId') t = contName(db, v);
  else if (base === 'cibleId') t = ['contenant', 'equipement', 'local'].map((c) => hygCibleNom(db, c, v)).find((n) => n && n !== '—' && n !== v) || v;
  else if (base === 'cibles' && ecrObj(v)) t = hygCibleNom(db, v.type, v.id) || v.id;
  else if (base === 'actionId' || base === 'actions') t = lbl(db, 'actionsHygiene', v);
  else if (base === 'modeleId') { const a = (db.analysesModeles || []).find((x) => x.id === v); t = a ? a.nom : v; }
  else if (base === 'entreeId') { const a = (db.planMaintenance || []).find((x) => x && x.id === v); t = a ? a.libelle : v; }
  else if (base === 'planId') { const a = (db.planNettoyage || []).find((x) => x && x.id === v); t = a ? a.libelle : v; }
  else if (base === 'produitId' && !(db.produits || []).some((x) => x && x.id === v)) { const a = [...(db.produitsHygiene || []), ...(db.produitsMaintenance || [])].find((x) => x && x.id === v); t = a ? a.nom : v; }
  else if (base === 'destinataireId') t = syncValeurTexte(db, 'apporteurId', v);
  else if (base === 'cepageId') t = lbl(db, 'cepages', v);
  else if (base === 'qualifId' || base === 'qualif') t = lbl(db, 'qualifs', v);
  else if (base === 'typeId') t = lbl(db, 'typesPerte', v);
  else if (base === 'fractionId') t = lbl(db, 'fractions', v);
  else if (/^equipementIds?$/.test(base)) t = lbl(db, 'equipements', v);
  else if (base === 'operateurs' || /^operateurs/.test(String(k).split('.')[0])) t = operateurNom(db, v) || v;
  else if (base === 'cruId') { const c = (db.crus || []).find((x) => x.id === v); t = c ? c.nom : v; }
  else if (base === 'prepId') { const p = (db.ops || []).find((x) => x.prepId === v && x.type === 'preparation'); t = p ? p.code : v; }
  else if (base === 'valeur' && typeof v !== 'string') t = Array.isArray(v) ? v.join(', ') : String(v);
  else t = syncValeurTexte(db, base, v);
  t = String(t); return t.length > ECR_TEXTE_MAX ? `${t.slice(0, ECR_TEXTE_MAX - 1)}…` : t;
}
const ecrCleElement = (e) => { if (!ecrObj(e)) return ''; const k = ['id', 'produitId', 'portionId', 'apportId', 'contenantId', 'prepId', 'typeId', 'format', 'fractionId', 'lotId'].find((x) => e[x] !== undefined && e[x] !== null && e[x] !== ''); return k ? `${k}|${e[k]}` : ''; };
// feuilles qui diffèrent : [[chemin, avant, après]] (valeurs brutes) ; un élément de liste est suivi par ce qui le nomme
function ecrDiff(a, b) {
  const out = []; const j = (p, k) => (p ? `${p}.${k}` : k);
  const marche = (p, x, y, prof) => {
    if (ecrEgal(x, y)) return;
    if ((ecrObj(x) || ecrVide(x)) && (ecrObj(y) || ecrVide(y)) && (ecrObj(x) || ecrObj(y)) && prof < 5) { const X = x || {}; const Y = y || {}; [...new Set([...Object.keys(X), ...Object.keys(Y)])].forEach((k) => { if (!ECR_IGNORES.has(k)) marche(j(p, k), X[k], Y[k], prof + 1); }); return; }
    if ((Array.isArray(x) || ecrVide(x)) && (Array.isArray(y) || ecrVide(y)) && prof < 5) {
      const X = Array.isArray(x) ? x : []; const Y = Array.isArray(y) ? y : []; const reste = Y.map((e, i) => i);
      if (![...X, ...Y].some(ecrObj)) { out.push([p, X.length ? X : undefined, Y.length ? Y : undefined]); return; }
      // éléments appariés : identiques, puis par ce qui les nomme (identifiant, produit, cuve…) ; le reste est retiré ou ajouté
      const paires = X.map((e) => { const i = reste.findIndex((k) => ecrEgal(e, Y[k])); return i < 0 ? -1 : reste.splice(i, 1)[0]; });
      X.forEach((e, k) => { if (paires[k] >= 0) return; const c = ecrCleElement(e); const i = c ? reste.findIndex((n) => ecrCleElement(Y[n]) === c) : -1; if (i >= 0) paires[k] = reste.splice(i, 1)[0]; });
      if (X.length === 1 && Y.length === 1 && paires[0] < 0) { paires[0] = 0; reste.length = 0; }
      X.forEach((e, k) => marche(`${p}#${k + 1}`, e, paires[k] >= 0 ? Y[paires[k]] : undefined, prof + 1)); reste.forEach((k) => marche(`${p}#${k + 1}`, undefined, Y[k], prof + 1)); return;
    }
    out.push([p, x, y]);
  };
  marche('', a, b, 0); return out;
}
// résumé d'une écriture : cuves, lots, volume, n° de bon (texte gardé avec la correction, lisible même si le lot disparaît)
function ecrDetail(db, kind, x, R) {
  const L = []; try {
    if (kind === 'op') {
      const nl = opLots(x, R).map((id) => { const l = db.lots.find((y) => y.id === id); return l ? l.code : ''; }).filter(Boolean); const nc = opConts(x, R).map((id) => contName(db, id)).filter((n) => n && n !== '—');
      if (nl.length) L.push(uniq(nl).slice(0, 3).join(', ')); if (nc.length) L.push(uniq(nc).slice(0, 3).join(', ')); if (num(x.volL) > 0) L.push(fmtL(num(x.volL))); if (num(x.kg) > 0) L.push(`${fmt(num(x.kg))} kg`); if (x.ref) L.push(x.ref);
    } else if (kind === 'arrivage') { const p = (db.produits || []).find((y) => y.id === x.produitId); L.push(p ? p.nom : '', x.numLot || ''); }
    else if (kind === 'analyse') { const l = (db.lots || []).find((y) => y.id === x.lotId); L.push(l ? l.code : x.prepId ? ((db.ops || []).find((y) => y && y.prepId === x.prepId && y.type === 'preparation') || {}).code || '' : essaiCible(x) ? essaiCibleTexte(db, essaiCible(x)) : '', x.contenantId ? contName(db, x.contenantId) : '', Object.keys(x.valeurs || {}).slice(0, 4).map((k) => `${ecrParamNom(db, k)} ${fmt(num(x.valeurs[k]), 3)}`).join(', ')); }
    else if (kind === 'hygiene') L.push(hygCiblesTexte(db, x), hygActionsTexte(db, x), x.produit || '');
    else if (kind === 'maintenance') { const m = (db.planMaintenance || []).find((y) => y && y.id === x.entreeId); L.push(x.equipementId ? lbl(db, 'equipements', x.equipementId) : m ? m.libelle : '', x.libelle || '', x.interventions || x.probleme || ''); }
    else if (kind === 'regul' || kind === 'mouvHyg') { const p = ((kind === 'regul' ? db.produits : db.produitsHygiene) || []).find((y) => y && y.id === x.produitId); const a = (db.arrivages || []).find((y) => y && y.id === x.arrivageId); L.push(p ? p.nom : '', a ? a.numLot || '' : x.numLot || '', hasNum(x.qty) ? `${fmt(num(x.qty), 2)} ${(p && p.unite) || ''}`.trim() : ''); }
    else if (kind === 'lot' || kind === 'fini') L.push(x.code || '');
    else L.push(x.code || '', num(x.nb) > 0 ? `${fmt(num(x.nb))} fl.` : '', x.destinataire || '', x.ref || '');
  } catch (e) { /* écriture de forme inattendue : sans détail */ }
  const t = L.filter(Boolean).join(' · '); return t.length > ECR_TEXTE_MAX ? `${t.slice(0, ECR_TEXTE_MAX - 1)}…` : t;
}
const ecrParamNom = (db, k) => { const p = (db.analysesParams || []).find((x) => x && x.id === k); return p ? p.nom : k; };
const ecrNom = (kind, x) => (ECR_SUIVIS[kind] ? ECR_KIND_NOMS[kind] : kind === 'op' ? opNom(x) : kind === 'hab' ? (x.type === 'carton' ? 'Mise en carton' : 'Habillage') : kind === 'exp' ? 'Expédition' : 'Arrivage d’intrant');

// ---------- ce qui change entre deux bases ----------
// → [{ kind, id, a, b, hid? }] ; les éléments au même rang sont comparés d'abord (cas ordinaire : aucune table construite)
function ecrDiffListe(A, B, pas) {
  const X = Array.isArray(A) ? A : []; const Y = Array.isArray(B) ? B : []; let i = 0; const n = Math.min(X.length, Y.length);
  const out = []; for (; i < n; i += 1) { const x = X[i]; const y = Y[i]; if (!x || !y || x.id !== y.id) break; if (!pas(x, y)) out.push([x, y]); }
  if (i < X.length || i < Y.length) {
    const m = new Map(); for (let k = i; k < Y.length; k += 1) if (Y[k] && Y[k].id != null) m.set(Y[k].id, Y[k]);
    for (let k = i; k < X.length; k += 1) { const x = X[k]; if (!x || x.id == null) continue; const y = m.get(x.id); if (!y) out.push([x, null]); else { m.delete(x.id); if (!pas(x, y)) out.push([x, y]); } }
    m.forEach((y) => out.push([null, y]));
  }
  return out;
}
// 0.199.0-alpha.1 : ce qui compte d'une saisie suivie sans être numérotée
const ecrSuiviNet = (x) => { if (!x) return null; const c = { ...x }; ECR_SUIVIS_IGNORES.forEach((k) => { delete c[k]; }); if (Array.isArray(c.operateurs) && c.operateurs.length) delete c.operateur; if (Array.isArray(c.produits) && c.produits.length) { delete c.produit; c.produits = c.produits.map((p) => (ecrObj(p) ? Object.fromEntries(Object.entries(p).filter(([k]) => k !== 'nom' && k !== 'mouvementId')) : p)); } return c; };
// code d'un lot changé à la main (l'ancien vient d'être ajouté à codesPrecedents) → le motif donné ; '' : pas un changement de code
const ecrRecode = (a, b) => { if (!a || !b || a.code === b.code) return null; const P = b.codesPrecedents || []; const p = P[P.length - 1]; return p && !p.opId && P.length > (a.codesPrecedents || []).length ? p.motif || '' : null; };
function ecrChangements(avant, apres) {
  const out = []; const id = (x, y) => (x || y).id;
  Object.keys(ECR_SUIVIS_COLL).forEach((kind) => { const k = ECR_SUIVIS_COLL[kind]; if (avant[k] === apres[k]) return; ecrDiffListe(avant[k], apres[k], ecrEgal).forEach(([a, b]) => { if (!a) { out.push({ kind, id: b.id, a: null, b: ecrSuiviNet(b), suivi: 1 }); return; } const x = ecrSuiviNet(a); const y = ecrSuiviNet(b); if (!y || !ecrEgal(x, y)) out.push({ kind, id: a.id, a: x, b: y, suivi: 1 }); }); });
  [['lot', 'lots'], ['fini', 'lotsFinis']].forEach(([kind, k]) => { ecrDiffListe(avant[k], apres[k], (x, y) => x.code === y.code).forEach(([a, b]) => { const m = ecrRecode(a, b); if (m !== null) out.push({ kind, id: a.id, a: { id: a.id, date: a.date, code: a.code }, b: { id: a.id, date: a.date, code: b.code }, suivi: 1, recode: m }); }); });
  ecrDiffListe(avant.ops, apres.ops, ecrEgal).forEach(([a, b]) => out.push({ kind: 'op', id: id(a, b), a, b }));
  ecrDiffListe(avant.arrivages, apres.arrivages, ecrEgal).forEach(([a, b]) => out.push({ kind: 'arrivage', id: id(a, b), a, b }));
  ecrDiffListe(avant.habillages, apres.habillages, (x, y) => ecrEgal(x, y) && ecrEgal(x.expeditions, y.expeditions)).forEach(([a, b]) => {
    if (!a || !b || !ecrEgal(a, b)) out.push({ kind: 'hab', id: id(a, b), a, b });
    ecrDiffListe(a && a.expeditions, b && b.expeditions, ecrEgal).forEach(([x, y]) => out.push({ kind: 'exp', id: id(x, y), a: x, b: y, hid: id(a, b) }));
  });
  return out;
}
// marc ou pesée pas encore validé au registre du pressoir : la saisie n'est pas finie, compléter n'est pas corriger
const ecrEnCours = (c) => c.kind === 'op' && !!c.a && !!c.b && ((c.a.type === 'apport' && !!c.a.pesee && !c.a.pesee.valide) || (c.a.type === 'pressurage' && !!c.a.marc && !c.a.marc.valide));

// ---------- chaîne des écritures numérotées ----------
const _ecrEtats = new WeakMap(); const ECR_ETAT_VIDE = { blocs: [], n: 0, tete: '', mois: new Map(), ecartes: [], ruptures: [] };
const ecrBlocsDe = (db) => (db && Array.isArray(db.ecrituresChaine) ? db.ecrituresChaine : null);
// 0.199.0-alpha.1 : blocs refusés par un administrateur, et tout ce qui les prolonge
const ecrRefus = (db) => { const r = (((db && db.settings) || {}).ecritures || {}).refus; return Array.isArray(r) ? r.filter((x) => typeof x === 'string') : []; };
function ecrRefuses(B, refus) { const non = new Set(refus); if (!non.size) return non; for (let n = -1; n !== non.size;) { n = non.size; B.forEach((b) => { if (b.prec && non.has(b.prec)) non.add(b.h); }); } return non; }
// chaîne retenue : la plus longue depuis un premier bloc (puis la date, puis l'identifiant) ; le reste est écarté, jamais supprimé
function ecrEtat(db) {
  const L = ecrBlocsDe(db); if (!L || !L.length) return ECR_ETAT_VIDE; const refus = ecrRefus(db).join(' '); let E = _ecrEtats.get(L); if (E && E.taille === L.length && E.refus === refus) return E;
  const B0 = L.filter((b) => b && b.id && b.h && typeof b.L === 'string'); const non = ecrRefuses(B0, ecrRefus(db)); const B = B0.filter((b) => !non.has(b.h)); const parH = new Map(B.map((b) => [b.h, b])); const enf = new Map();
  B.forEach((b) => { const k = b.prec && parH.has(b.prec) ? b.prec : ''; if (!enf.has(k)) enf.set(k, []); enf.get(k).push(b); });
  const mieux = (x, y) => prof.get(y.h) - prof.get(x.h) || (String(x.le) < String(y.le) ? -1 : String(x.le) > String(y.le) ? 1 : 0) || (x.id < y.id ? -1 : 1);
  const prof = new Map(); const pile = [...(enf.get('') || [])]; const ordre = []; const vus = new Set();
  while (pile.length) { const b = pile.pop(); if (vus.has(b.h)) continue; vus.add(b.h); ordre.push(b); (enf.get(b.h) || []).forEach((c) => pile.push(c)); }
  for (let i = ordre.length - 1; i >= 0; i -= 1) prof.set(ordre[i].h, 1 + (enf.get(ordre[i].h) || []).reduce((m, c) => Math.max(m, prof.get(c.h) || 0), 0));
  E = { taille: L.length, refus, blocs: [], n: 0, tete: '', mois: new Map(), ecartes: [], ruptures: [] }; let cur = (enf.get('') || []).slice().sort(mieux)[0];
  while (cur) { if (cur.prec !== E.tete || cur.n0 !== E.n + 1) E.ruptures.push(cur); E.blocs.push(cur); E.n = cur.n0 + cur.nb - 1; E.tete = cur.h; if (cur.t === 'mois') E.mois.set(cur.mois, cur); cur = (enf.get(cur.h) || []).slice().sort(mieux)[0]; }
  const S = new Set(E.blocs); E.ecartes = B0.filter((b) => !S.has(b)); _ecrEtats.set(L, E); return E;
}
const ecrMoisDe = (date) => String(date || '').slice(0, 7);
const ecrMoisValide = (db, date) => ecrEtat(db).mois.has(ecrMoisDe(date));
const ecrLignesBloc = (b) => (b.L ? b.L.split(';').map((s, i) => { const p = s.split('|'); return b.t === 'mois' ? { n: b.n0 + i, q: '', c: p[0], id: p[1], h: p[2] } : { n: b.n0 + i, q: p[0], c: p[1], id: p[2], h: p[3], ec: p[4] || '' }; }) : []);
// écritures numérotées : 'o|op12' → { n (premier n°), h (contenu attendu), supprimee, tard, nums [{ n, q, ec }] }
function ecrIndex(db) {
  const E = ecrEtat(db); if (E === ECR_ETAT_VIDE) return new Map(); if (E.index) return E.index; const m = new Map();
  E.blocs.forEach((b) => ecrLignesBloc(b).forEach((l) => { const k = `${l.c}|${l.id}`; let x = m.get(k); if (!x) { x = { n: l.n, tard: l.q === 'T', nums: [] }; m.set(k, x); } x.h = l.h; x.supprimee = l.q === 'S'; if (l.q) x.nums.push({ n: l.n, q: l.q, ec: l.ec }); }));
  E.index = m; return m;
}
const ecrBlocEmpreinte = (b) => sha256Hex(JSON.stringify([b.t, b.mois || '', b.le, b.par || '', b.op || '', b.n0, b.nb, b.L, b.prec])).slice(0, 40);
function ecrBlocAjouter(db, t, mois, L, o) {
  const E = ecrEtat(db); const b = { t, ...(mois ? { mois } : {}), le: o.maintenant, ...(o.par ? { par: o.par } : o.op ? { op: o.op } : {}), n0: E.n + 1, nb: L.length, L: L.join(';'), prec: E.tete };
  b.h = ecrBlocEmpreinte(b); b.id = `ecb-${b.h.slice(0, 16)}`; db.ecrituresChaine = [...(ecrBlocsDe(db) || []), b]; return b;
}
// toutes les écritures de la base : [kind, élément, id, mise en carton]
function ecrToutes(db) {
  const out = []; (db.ops || []).forEach((x) => { if (x && x.id) out.push(['op', x, x.id]); }); (db.arrivages || []).forEach((x) => { if (x && x.id) out.push(['arrivage', x, x.id]); });
  (db.habillages || []).forEach((h) => { if (!h || !h.id) return; out.push(['hab', h, h.id]); (Array.isArray(h.expeditions) ? h.expeditions : []).forEach((e) => { if (e && e.id) out.push(['exp', e, e.id, h]); }); }); return out;
}
const _ecrParCle = new WeakMap();
function ecrTrouver(db, kind, id) { let m = _ecrParCle.get(db); if (!m) { m = new Map(ecrToutes(db).map(([k, x, i]) => [`${k}|${i}`, x])); _ecrParCle.set(db, m); } return m.get(`${kind}|${id}`) || null; }

// ---------- motif donné avant l'enregistrement (champ du formulaire, ou fenêtre « Motif de la correction ») ----------
const ECR_MOTIFS = new Map(); // 'op|id' → texte, ou '*' (fenêtre) — en mémoire seulement
const ecrMotifPoser = (cle, t) => { const s = String(t || '').trim().slice(0, ECR_MOTIF_MAX); if (s) ECR_MOTIFS.set(cle, s); else ECR_MOTIFS.delete(cle); };
const ecrMotifLire = (C) => { const c = C.find((x) => ECR_MOTIFS.has(`${x.kind}|${x.id}`)); return c ? ECR_MOTIFS.get(`${c.kind}|${c.id}`) : ECR_MOTIFS.get('*') || ''; };

// ---------- enregistrement d'une modification ----------
// entrée du journal des corrections (identifiant tiré du contenu : deux appareils ne donnent jamais le même à deux corrections)
function ecrEntree(avant, c, o, R) {
  const x = c.a || c.b; const D = c.inconnu ? [] : ecrDiff(c.a || {}, c.b || {}); if (c.kind === 'analyse') D.forEach((q) => { const m = /^valeurs\.(.+)$/.exec(q[0]); if (m) q[0] = `valeurs.${ecrParamNom(avant, m[1]).replace(/[.#]/g, ' ')}`; }); if (!c.inconnu && !D.length) return null;
  // suppression : ce qui compte d'abord, l'écriture reste lisible
  const T = c.b && c.a ? D : D.filter((q) => q[0] !== 'type' && q[0] !== 'sousType').sort((p, q) => (ECR_CONTENU.has(q[0].split(/[.#]/)[0]) ? 1 : 0) - (ECR_CONTENU.has(p[0].split(/[.#]/)[0]) ? 1 : 0));
  const e = { kind: c.kind, cid: c.id, ...(c.hid ? { hid: c.hid } : {}), action: !c.b ? 'suppr' : !c.a ? 'retour' : 'modif', date: x.date || '', nom: ecrNom(c.kind, x) || ECR_KIND_NOMS[c.kind], detail: ecrDetail(avant, c.kind, x, R), le: o.maintenant,
    ...(o.par ? { par: o.par } : o.op ? { op: o.op } : {}), ...(c.motif ? { motif: String(c.motif).slice(0, ECR_MOTIF_MAX) } : {}), ch: T.slice(0, ECR_CHAMPS_MAX).map(([k, p, q]) => [k, ecrValeurTexte(avant, k, p, R), ecrValeurTexte(o.apres || avant, k, q, R)]),
    ...(T.length > ECR_CHAMPS_MAX ? { plus: T.length - ECR_CHAMPS_MAX } : {}), ...(x.lie && x.lie.origineId ? { suite: x.lie.origineId } : x.cuveAuto && x.cuveAuto.origineId ? { suite: x.cuveAuto.origineId } : {}), ...(c.inconnu ? { inconnu: 1 } : {}) };
  return { id: `ecv-${hash36(canon(e))}`, ...e };
}
// journal borné : au-delà de ECR_DETAIL_MAX entrées, les plus anciennes ne gardent que le nom des champs changés (jamais retirées)
function ecrBorner(db) {
  if (!Array.isArray(db.ecritures) || db.ecritures.length <= ECR_DETAIL_MAX) return; const L = db.ecritures.slice(); const lies = new Set(); ecrIndex(db).forEach((x) => x.nums.forEach((n) => { if (n.ec) lies.add(n.ec); }));
  const n = L.length - ECR_DETAIL_MAX; for (let i = 0; i < n; i += 1) { const e = L[i]; if (e && !e.court && !lies.has(e.id)) L[i] = { ...e, ch: (e.ch || []).map((c) => [c[0]]), court: 1 }; }
  db.ecritures = L;
}
/** après toute modification acceptée (act) : corrections gardées, dates de saisie posées, écritures d'un mois validé numérotées.
    o = { par, op, maintenant, motif } → okr({ n }) | fail(motif manquant, { champ: 'ecrMotif', ecrMotif: true }) */
function ecrNoter(avant, d, o) {
  const opt = { ...o, maintenant: (o && o.maintenant) || new Date().toISOString(), apres: d };
  // journal et chaîne en ajout seul : une entrée d'avant ne se modifie ni ne se retire
  ['ecritures', 'ecrituresChaine'].forEach((k) => { const A = avant[k]; if (!Array.isArray(A) || !A.length) return; const ids = new Set(A.map((x) => x && x.id)); const N = (Array.isArray(d[k]) ? d[k] : []).filter((x) => x && !ids.has(x.id)); d[k] = N.length ? [...A, ...N] : A; });
  const C = ecrChangements(avant, d); if (!C.length) return okr({ n: 0 });
  // date de la saisie et de la correction, aussi sans identifiants (elles servent aux délais et au départage des appareils)
  C.forEach((c) => { if (c.kind === 'hab' || c.kind === 'exp' || c.suivi || !c.b) return; if (!c.a) { if (!c.b.saisiLe) c.b.saisiLe = opt.maintenant; } else if (!ecrEnCours(c)) c.b.modifieLe = opt.maintenant; });
  const E = ecrEtat(d); const chaine = E.mois.size > 0; const I = chaine ? ecrIndex(d) : null; const cle = (c) => `${ecrLettre(c.kind)}|${c.id}`;
  const numerote = (c) => { const x = I && I.get(cle(c)); return !!x && !x.supprimee; };
  const corr = C.filter((c) => c.a && !(ecrEnCours(c) && !numerote(c))); const retours = C.filter((c) => !c.a && I && I.has(cle(c)));
  // motif : donné avec la modification, saisi dans le formulaire, ou celui de la correction au registre du pressoir
  const jp = (avant.journalPressoir || []).length; const parOp = new Map((d.journalPressoir || []).slice(jp).filter((j) => j && j.motif && j.opId).map((j) => [j.opId, j.motif]));
  const motif = String((o && o.motif) || '').trim() || ecrMotifLire(corr); const recode = (C.find((c) => c.recode) || {}).recode || C.filter((c) => c.kind === 'hab').map((c) => ecrRecode(c.a, c.b)).find(Boolean) || ''; const motifDe = (c) => motif || parOp.get(c.id) || c.recode || recode;
  const lignes = []; const compte = (c) => (c.suivi ? chaine && [c.a, c.b].some((x) => x && E.mois.has(ecrMoisDe(x.date))) : numerote(c) && (!c.b || ecrEmp(c.b) !== I.get(cle(c)).h));
  if (chaine) {
    const sans = corr.filter((c) => compte(c) && !motifDe(c));
    if (sans.length) { const m = ecrMoisDe(sans[0].a.date); return fail(`Cette écriture appartient à un mois validé (${m.slice(5)}/${m.slice(0, 4)}) : indiquez le motif de la correction.`, { champ: 'ecrMotif', ecrMotif: true }); }
  }
  const R = corr.length ? getR(avant) : null; const J = [];
  corr.forEach((c) => { const e = ecrEntree(avant, { ...c, motif: motifDe(c) }, opt, R); if (e) J.push(e); if (compte(c)) lignes.push(`${c.b && !c.suivi ? 'C' : 'S'}|${cle(c)}|${c.b ? ecrEmp(c.b) : ''}|${e ? e.id : ''}`); });
  retours.forEach((c) => { const e = ecrEntree(avant, { ...c, motif: motifDe(c) }, opt, R || getR(avant)); if (e) J.push(e); lignes.push(`${c.suivi ? 'S' : 'T'}|${cle(c)}|${ecrEmp(c.b)}|${e ? e.id : ''}`); });
  // écriture nouvelle, ou déplacée, dans un mois déjà validé : tardive, numérotée à la suite
  if (chaine) C.forEach((c) => { if (c.b && !c.suivi && !I.has(cle(c)) && E.mois.has(ecrMoisDe(c.b.date)) && !ecrEnCours({ ...c, a: c.b })) lignes.push(`T|${cle(c)}|${ecrEmp(c.b)}|`); });
  if (J.length) { d.ecritures = [...(Array.isArray(d.ecritures) ? d.ecritures : []), ...J]; }
  if (lignes.length) ecrBlocAjouter(d, 'suite', '', lignes, opt);
  ecrBorner(d); corr.forEach((c) => ECR_MOTIFS.delete(`${c.kind}|${c.id}`)); ECR_MOTIFS.delete('*'); return okr({ n: J.length, inscrites: lignes.length });
}

// ---------- validation du mois ----------
const ecrValidationActive = (db) => docExpActif(db, 'ecrituresValidation');
const ecrMoisPlus = (m, n) => { const [y, k] = m.split('-').map(Number); const t = y * 12 + k - 1 + n; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`; };
const ecrMoisTexte = (m) => `${String(m).slice(5)}/${String(m).slice(0, 4)}`;
// mois à valider : le suivant du dernier validé ; pour commencer, un mois terminé qui porte des écritures (les plus récents d'abord)
function ecrMoisAValider(db, auj) {
  const E = ecrEtat(db); const fin = ecrMoisDe(auj || todayISO()); const der = [...E.mois.keys()].sort().pop();
  if (der) { const m = ecrMoisPlus(der, 1); return m < fin ? [m] : []; }
  const S = new Set(); ecrToutes(db).forEach(([, x]) => { const m = ecrMoisDe(x.date); if (m.length === 7 && m < fin) S.add(m); }); return [...S].sort().reverse();
}
// écritures d'un mois, dans l'ordre où elles sont numérotées
function ecrMoisListe(db, mois) {
  const I = ecrIndex(db); const rang = { arrivage: 0, op: 1, hab: 2, exp: 3 };
  return ecrToutes(db).filter(([k, x, id]) => ecrMoisDe(x.date) === mois && !I.has(`${ECR_KINDS[k]}|${id}`)).sort((a, b) => (a[1].date < b[1].date ? -1 : a[1].date > b[1].date ? 1 : 0) || rang[a[0]] - rang[b[0]] || (a[0] === 'op' ? num(a[1].seq) - num(b[1].seq) : 0) || (a[2] < b[2] ? -1 : 1));
}
function ecrValiderMois(db, mois, o) {
  if (!ecrValidationActive(db)) return fail('La validation des mois est désactivée.'); if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(mois || ''))) return fail('Choisissez le mois à valider.', { champ: 'mois' });
  if (ecrEtat(db).mois.has(mois)) return fail(`Le mois ${ecrMoisTexte(mois)} est déjà validé.`, { champ: 'mois' });
  const auj = (o && o.aujourdhui) || todayISO(); if (mois >= ecrMoisDe(auj)) return fail('Un mois se valide une fois terminé.', { champ: 'mois' });
  const P = ecrMoisAValider(db, auj); if (ecrEtat(db).mois.size && !P.includes(mois)) return fail(P.length ? `Les mois se valident dans l’ordre : validez d’abord ${ecrMoisTexte(P[0])}.` : 'Aucun mois à valider.', { champ: 'mois' });
  const opt = { ...o, maintenant: (o && o.maintenant) || new Date().toISOString() };
  if (ecrAInscrire(db).some((x) => x.k !== 'tardive')) return fail('Des écritures de mois validés ont été changées sans correction : inscrivez d’abord ces écarts.', { champ: 'mois' });
  if (ecrAInscrire(db).length) { const r = ecrInscrire(db, opt); if (!r.ok) return r; }
  const L = ecrMoisListe(db, mois); const b = ecrBlocAjouter(db, 'mois', mois, L.map(([k, x, id]) => `${ECR_KINDS[k]}|${id}|${ecrEmp(x)}`), opt); return okr({ id: b.id, n: b.nb, n0: b.n0 });
}
// écarts entre la chaîne et la base : écriture changée ou disparue sans correction (version antérieure, autre appareil), écriture tardive sans n°
const _ecrEcarts = new WeakMap();
function ecrAInscrire(db) {
  const E = ecrEtat(db); if (!E.mois.size) return []; const L = ecrBlocsDe(db); const m0 = _ecrEcarts.get(db); if (m0 && m0.L === L) return m0.v;
  const I = ecrIndex(db); const vus = new Set(); const v = [];
  ecrToutes(db).forEach(([kind, x, id]) => { const k = `${ECR_KINDS[kind]}|${id}`; const i = I.get(k); vus.add(k); if (i && !i.supprimee) { if (ecrEmp(x) !== i.h) v.push({ k: 'modifiee', kind, id, x, n: i.n }); } else if (i || E.mois.has(ecrMoisDe(x.date))) { if (!ecrEnCours({ kind, a: x, b: x })) v.push({ k: 'tardive', kind, id, x }); } });
  I.forEach((i, k) => { if (!i.supprimee && !vus.has(k)) v.push({ k: 'disparue', kind: ECR_LETTRES[k[0]], id: k.slice(2), x: null, n: i.n }); });
  _ecrEcarts.set(db, { L, v }); return v;
}
function ecrInscrire(db, o) {
  const A = ecrAInscrire(db); if (!A.length) return fail('Aucune écriture à inscrire.'); const motif = String((o && o.motif) || '').trim();
  if (A.some((x) => x.k !== 'tardive') && !motif) return fail('Indiquez le motif : des écritures numérotées ont changé sans correction.', { champ: 'motif' });
  const opt = { ...o, maintenant: (o && o.maintenant) || new Date().toISOString() }; const J = []; const R = getR(db); const L = [];
  A.forEach((x) => {
    const k = `${ECR_KINDS[x.kind]}|${x.id}`; if (x.k === 'tardive') { L.push(`T|${k}|${ecrEmp(x.x)}|`); return; }
    const y = x.x || {}; const e = ecrEntree(db, { kind: x.kind, id: x.id, a: y, b: x.x, motif, inconnu: 1 }, opt, R); J.push(e); L.push(`${x.x ? 'C' : 'S'}|${k}|${x.x ? ecrEmp(x.x) : ''}|${e.id}`);
  });
  db.ecritures = [...(Array.isArray(db.ecritures) ? db.ecritures : []), ...J]; ecrBlocAjouter(db, 'suite', '', L, opt); return okr({ n: L.length });
}
// anomalies de la chaîne : [{ k altere|rupture|ecarte, bloc }] (le contenu de chaque bloc est vérifié : seulement sur la page)
const _ecrAnom = new WeakMap();
function ecrAnomalies(db) {
  const L = ecrBlocsDe(db); if (!L || !L.length) return []; if (_ecrAnom.has(L)) return _ecrAnom.get(L); const E = ecrEtat(db); const v = [];
  L.forEach((b) => { if (!b || typeof b.L !== 'string' || ecrBlocEmpreinte(b) !== b.h || (b.L ? b.L.split(';').length : 0) !== b.nb) v.push({ k: 'altere', bloc: b }); });
  E.ruptures.forEach((b) => v.push({ k: 'rupture', bloc: b })); E.ecartes.forEach((b) => v.push({ k: 'ecarte', bloc: b })); _ecrAnom.set(L, v); return v;
}
// écritures numérotées d'un bloc, pour l'écran et l'impression
function ecrBlocLignes(db, b, parId) {
  const T = parId || new Map(ecrToutes(db).map(([k, x, id]) => [`${ECR_KINDS[k]}|${id}`, x])); const C = ecrParId(db); const R = getR(db);
  return ecrLignesBloc(b).map((l) => { const kind = ECR_LETTRES[l.c]; const x = T.get(`${l.c}|${l.id}`); const e = l.ec ? C.id.get(l.ec) : null; const y = x || (C.cible.get(`${kind}|${l.id}`) || []).slice(-1)[0];
    return { n: l.n, q: l.q, kind, id: l.id, date: y ? y.date || '' : '', nom: x ? ecrNom(kind, x) : y ? y.nom : '', detail: x ? ecrDetail(db, kind, x, R) : y ? y.detail : '', present: !!x, corr: e || null }; });
}

// ---------- lecture ----------
const _ecrParId = new WeakMap();
function ecrParId(db) {
  const L = Array.isArray(db.ecritures) ? db.ecritures : null; if (!L) return { id: new Map(), cible: new Map() }; let r = _ecrParId.get(L); if (r && r.n === L.length) return r;
  r = { n: L.length, id: new Map(), cible: new Map() }; L.forEach((e) => { if (!e || !e.id) return; r.id.set(e.id, e); const k = `${e.kind}|${e.cid}`; if (!r.cible.has(k)) r.cible.set(k, []); r.cible.get(k).push(e); });
  r.cible.forEach((l) => l.sort((a, b) => (String(a.le) < String(b.le) ? -1 : 1))); _ecrParId.set(L, r); return r;
}
/** écriture : n° (mois validé), corrections gardées, retard d'inscription → { n, valide, tardive, supprimee, corrections, retard } ou null */
function ecrDe(db, kind, id) {
  if (!ecrLettre(kind) || !id) return null; const C = ecrParId(db).cible.get(`${kind}|${id}`) || []; const E = ecrEtat(db); const i = E.mois.size ? ecrIndex(db).get(`${ecrLettre(kind)}|${id}`) : null;
  const act = !ECR_SUIVIS[kind] && docExpActif(db, 'ecrituresDelais'); const x = act ? ecrTrouver(db, kind, id) : null; const retard = x ? ecrRetard(db, kind, x) : null; if (!C.length && !i && !retard) return null;
  const nums = new Map(((i && i.nums) || []).filter((y) => y.ec).map((y) => [y.ec, y.n])); const corrections = C.map((e) => (nums.has(e.id) ? { ...e, n: nums.get(e.id) } : e)); if (ECR_SUIVIS[kind]) return C.length ? { n: null, valide: false, tardive: false, supprimee: false, corrections, retard: null } : null; return { n: i ? i.n : null, valide: !!i, tardive: !!(i && i.tard), supprimee: !!(i && i.supprimee), corrections, retard };
}
// corrections, les plus récentes d'abord ; du / au : jour de la correction
function ecrCorrections(db, o) {
  const N = new Map(); if (ecrEtat(db).mois.size) ecrIndex(db).forEach((i) => i.nums.forEach((y) => { if (y.ec) N.set(y.ec, y.n); }));
  return (Array.isArray(db.ecritures) ? db.ecritures : []).filter((e) => { if (!e || !e.id) return false; const j = ecrJour(e.le); return !(o && ((o.du && j < o.du) || (o.au && j > o.au))); }).map((e) => (N.has(e.id) ? { ...e, n: N.get(e.id) } : e)).sort((a, b) => (String(a.le) < String(b.le) ? 1 : String(a.le) > String(b.le) ? -1 : 0));
}
const ecrQui = (db, e) => (e && e.par ? utilisateurNom(db, e.par) : e && e.op ? operateurNom(db, e.op) : '');
const ecrChampsTexte = (e) => (e.ch || []).map((c) => (c.length < 3 ? ecrChampLibelle(c[0]) : `${ecrChampLibelle(c[0])} : ${c[1]} → ${c[2]}`));

// ---------- délais d'inscription (jours ouvrables) ----------
const ECR_DELAIS = { entrees: 1, manipulations: 1, sorties: 3, enrichissement: 0 };
const ECR_DELAIS_NOMS = { entrees: 'Entrées', manipulations: 'Manipulations', sorties: 'Sorties, pertes et consommation', enrichissement: 'Enrichissement' };
const ecrDelais = (db) => { const s = ((db.settings || {}).ecritures || {}).delais || {}; const r = {}; Object.keys(ECR_DELAIS).forEach((k) => { r[k] = Number.isInteger(s[k]) && s[k] >= 0 && s[k] <= 60 ? s[k] : ECR_DELAIS[k]; }); return r; };
function ecrDelaisSet(db, v, uid, maintenant) {
  const r = {}; for (const k of Object.keys(ECR_DELAIS)) { const x = v ? v[k] : undefined; if (x === undefined || x === null || String(x).trim() === '') continue; if (!hasNum(x) || !Number.isInteger(num(x)) || num(x) < 0 || num(x) > 60) return fail('Délai : un nombre entier de jours, de 0 à 60.', { champ: `delai:${k}` }); if (num(x) !== ECR_DELAIS[k]) r[k] = num(x); }
  const s = { ...((db.settings || {}).ecritures || {}), par: uid || '', le: maintenant || new Date().toISOString() }; if (Object.keys(r).length) s.delais = r; else delete s.delais; db.settings = { ...db.settings, ecritures: s }; return okr();
}
// jours fériés de France métropolitaine (Pâques : calcul de Meeus)
const _ecrFeries = new Map();
function ecrFeries(an) {
  if (_ecrFeries.has(an)) return _ecrFeries.get(an); const a = an % 19; const b = Math.floor(an / 100); const c = an % 100; const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7; const m = Math.floor((a + 11 * h + 22 * l) / 451); const mo = Math.floor((h + l - 7 * m + 114) / 31); const jo = ((h + l - 7 * m + 114) % 31) + 1;
  const p = `${an}-${String(mo).padStart(2, '0')}-${String(jo).padStart(2, '0')}`; const S = new Set([...['01-01', '05-01', '05-08', '07-14', '08-15', '11-01', '11-11', '12-25'].map((x) => `${an}-${x}`), addDays(p, 1), addDays(p, 39), addDays(p, 50)]); _ecrFeries.set(an, S); return S;
}
const ecrOuvrable = (iso) => { const j = new Date(`${iso}T12:00:00Z`).getUTCDay(); return j !== 0 && j !== 6 && !ecrFeries(+iso.slice(0, 4)).has(iso); };
const ecrLimite = (date, n) => { let d = date; let k = n; while (k > 0) { d = addDays(d, 1); if (ecrOuvrable(d)) k -= 1; } return d; };
// jour local d'un horodatage
const ecrJour = (iso) => { const s = String(iso || ''); if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s; const t = new Date(s); return Number.isNaN(t.getTime()) ? '' : `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
// nature d'une écriture pour les délais ('' : relevé, changement de stade, jaugeage, préparation… sans délai)
function ecrNature(kind, x) {
  if (kind === 'op' && estVenteRaisins(x)) return ''; // 0.200.0-alpha.1 : raisins vendus, jamais entrés en cave
  if (kind === 'arrivage') return 'entrees'; if (kind === 'exp') return 'sorties'; if (kind === 'hab') return x.type === 'carton' ? 'sorties' : '';
  if (x.sousType === 'enrichissement' || x.enrichissement) return 'enrichissement'; if (['reprise', 'entree_mout', 'apport'].includes(x.type)) return 'entrees'; if (['sortie', 'casse'].includes(x.type)) return 'sorties';
  return ['suivi', 'etape', 'jaugeage', 'preparation', 'alimentation', 'declassement'].includes(x.type) ? '' : 'manipulations';
}
// inscrite après son délai → { nature, limite, inscrite, jours } (jours calendaires après la limite) ; date de saisie inconnue : null
function ecrRetard(db, kind, x, D) {
  const nat = ecrNature(kind, x); if (!nat || !isoOK(x.date)) return null; const j = ecrJour(kind === 'hab' || kind === 'exp' ? x.le : x.saisiLe || (x.pesee && x.pesee.saisiLe) || (x.marc && x.marc.saisiLe)); if (!j || j <= x.date) return null;
  const lim = ecrLimite(x.date, (D || ecrDelais(db))[nat]); return j > lim ? { nature: nat, limite: lim, inscrite: j, jours: Math.round((Date.parse(j) - Date.parse(lim)) / 864e5) } : null;
}
function ecrRetards(db, o) {
  if (!docExpActif(db, 'ecrituresDelais')) return []; const D = ecrDelais(db); const R = getR(db);
  return ecrToutes(db).filter(([, x]) => !(o && ((o.du && x.date < o.du) || (o.au && x.date > o.au)))).map(([kind, x, id]) => ({ kind, x, id, r: ecrRetard(db, kind, x, D) })).filter((y) => y.r).map(({ kind, x, id, r }) => ({ id: `${kind}|${id}`, kind, cid: id, date: x.date, nom: ecrNom(kind, x), detail: ecrDetail(db, kind, x, R), ...r })).sort((a, b) => (a.date < b.date ? 1 : -1));
}

// ---------- droits et synchronisation ----------
// mois validé : administrateur ; les corrections et les écritures tardives s'ajoutent d'elles-mêmes
function ecrGarde(avant, apres, admin, uid) {
  const A = new Set((avant.ecrituresChaine || []).map((b) => b && b.id)); const N = (apres.ecrituresChaine || []).filter((b) => b && b.t === 'mois' && !A.has(b.id)); if (N.length && !admin) return { msg: 'seul un administrateur peut valider un mois' };
  return { audit: N.map((b) => ({ uid, action: 'securite', type: 'reglage', resume: `Écritures du mois ${ecrMoisTexte(b.mois)} validées (${b.nb})` })) };
}
/* 0.198.0-alpha.1 (audit S-04) : deux versions d'une même entrée — l'identifiant est tiré du contenu : la version qui lui correspond l'emporte,
   jamais « la reçue » ; une entrée raccourcie (ecrBorner) n'est retenue que si elle dit la même chose. Même choix sur tous les appareils. */
function ecrIntacte(k, x) {
  if (k === 'ecrituresChaine') return typeof x.L === 'string' && x.h === ecrBlocEmpreinte(x) && x.id === `ecb-${String(x.h).slice(0, 16)}`;
  const e = { ...x }; delete e.id; return !x.court && x.id === `ecv-${hash36(canon(e))}`;
}
const ecrRaccourcie = (x) => { const e = { ...x, ch: (x.ch || []).map((c) => [Array.isArray(c) ? c[0] : c]) }; delete e.court; return canon(e); };
function ecrMeilleure(k, a, b) {
  if (canon(a) === canon(b)) return a; const ia = ecrIntacte(k, a); const ib = ecrIntacte(k, b);
  if (ia !== ib) { const bon = ia ? a : b; const autre = ia ? b : a; return k === 'ecritures' && autre.court && ecrRaccourcie(bon) === ecrRaccourcie(autre) ? autre : bon; }
  return canon(a) < canon(b) ? a : b;
}
// 0.198.0-alpha.1 (audit S-03) : retour à un point de restauration — les corrections et les mois validés de l'appareil restent, le retour s'y inscrit
function ecrRestaurer(av, nd, o) {
  if (!av || !nd) return nd; ecrSyncReunir(nd, av, nd); const r = ecrNoter({ ...av, ecritures: nd.ecritures, ecrituresChaine: nd.ecrituresChaine }, nd, { ...o, motif: 'Retour à un point de restauration' }); if (!r.ok) console.error(r.msg); return nd;
}
// mois validés : remplacer toute la base (remise à zéro, import, jeu d'exemple) est alors réservé à un administrateur
const ecrRemplacementReserve = (db, admin) => !admin && securiteActive(db) && ecrEtat(db).mois.size > 0;
// réunion de deux appareils : rien ne se retire (ajout seul) ; appelée par syncFusion
function ecrSyncReunir(out, L, R) {
  ['ecritures', 'ecrituresChaine'].forEach((k) => { const l = Array.isArray(L[k]) ? L[k] : []; const r = Array.isArray(R[k]) ? R[k] : []; if (!l.length && !r.length) return; const m = new Map();
    [...l, ...r].forEach((x) => { if (!x || !x.id) return; m.set(x.id, m.has(x.id) ? ecrMeilleure(k, m.get(x.id), x) : x); }); out[k] = [...m.values()].sort((a, b) => (String(a.le) < String(b.le) ? -1 : String(a.le) > String(b.le) ? 1 : a.id < b.id ? -1 : 1)); });
}
/* 0.199.0-alpha.1 (audit S-07) : après une réunion, un mois validé ici ne serait plus retenu (suite reçue plus longue, ou refus reçu)
   → { blocs reçus absents d'ici, refus reçus, mois } ; null : rien à demander */
function ecrDivergence(L, nd) {
  const A = ecrEtat(L); if (!A.mois.size) return null; const S = new Set(ecrEtat(nd).blocs.map((b) => b.h)); const mois = [...A.mois.values()].filter((b) => !S.has(b.h)).map((b) => b.mois); if (!mois.length) return null;
  const ici = new Set(ecrBlocsDe(L).map((b) => b && b.id)); return { blocs: (ecrBlocsDe(nd) || []).filter((b) => b && !ici.has(b.id)), refus: ecrRefus(nd), mois };
}
const ecrRefusEcrire = (db, refus) => { const s = { ...((db.settings || {}).ecritures || {}) }; if (refus.length) s.refus = [...new Set(refus)].sort(); else delete s.refus; db.settings = { ...(db.settings || {}) }; if (Object.keys(s).length) db.settings.ecritures = s; else delete db.settings.ecritures; };
// la base réunie garde la suite de cet appareil tant que rien n'est décidé
function ecrDivergenceRetenir(L, nd) { nd.ecrituresChaine = ecrBlocsDe(L).slice(); if (canon(ecrRefus(L)) !== canon(ecrRefus(nd))) ecrRefusEcrire(nd, ecrRefus(L)); }
// décision : accepter = la suite reçue est rajoutée (la plus longue l'emporte) ; refuser = gardée aussi, mais écartée pour tous
function ecrDivergenceDecider(db, recu, accepter) {
  const N = ((recu && recu.blocs) || []).filter((b) => b && b.h); const ici = new Set((ecrBlocsDe(db) || []).map((b) => b && b.h)); const h = new Set(N.map((b) => b.h));
  ecrSyncReunir(db, db, { ecrituresChaine: N }); if (accepter) { ecrRefusEcrire(db, [...ecrRefus(db), ...((recu && recu.refus) || [])].filter((x) => !h.has(x))); return; }
  ecrRefusEcrire(db, [...ecrRefus(db), ...N.filter((b) => !ici.has(b.h) && !(b.prec && h.has(b.prec))).map((b) => b.h)]);
}
// guide « Comment faire ? » de ce lot
GUIDES.push({ id: 'ecritures-corrections', theme: 'intrants', modules: ['registres'], titre: 'Suivre les corrections des écritures', resume: 'Ancienne et nouvelle valeur de chaque correction, délais d’inscription et mois validés.', mots: 'correction corriger supprimer modifier motif historique trace écriture registre délai inscription valider mois numéro douane contrôle', etapes: [
  { titre: 'Voir ce qui a été corrigé', texte: 'Registres › Écritures et corrections : chaque correction ou suppression y garde l’ancienne et la nouvelle valeur, la date, la personne et le motif : opérations, habillages, expéditions, arrivages, analyses, hygiène, maintenance, régularisations de stock et codes de lots.', module: 'registres', sub: 'ecritures', cible: '[data-ecr-corrections]' },
  { titre: 'Donner le motif', texte: 'Quand vous modifiez une écriture enregistrée, un champ « Motif de la correction » est proposé. Il est facultatif, sauf si le mois est validé.' },
  { titre: 'Activer les délais et la validation', texte: 'Ces deux aides sont expérimentales et désactivées par défaut. Un administrateur les active dans Paramètres › Documents expérimentaux.', module: 'params', sub: 'experimental', cible: '[data-doc-exp="ecrituresValidation"]' },
  { titre: 'Surveiller les délais d’inscription', texte: 'Les écritures saisies après leur délai sont signalées, jamais bloquées. Le nombre de jours ouvrables se règle avec « ⚙ Délais ».', module: 'registres', sub: 'ecritures', cible: '[data-ecr-retards]', si: (db) => docExpActif(db, 'ecrituresDelais') },
  { titre: 'Valider un mois', texte: 'Une fois le mois terminé, chaque écriture reçoit un numéro définitif. Ensuite, une modification passe par une correction avec son motif, et une saisie oubliée est numérotée à la suite. Cela ne suffit pas sans engagement auprès de la douane.', module: 'registres', sub: 'ecritures', cible: '[data-ecr-mois]', si: (db) => docExpActif(db, 'ecrituresValidation') },
] });
