/* ============ RÈGLES DE FRÉQUENCE DE L'EXPLOITATION, CHANGEMENT DE REVENDICATION SELON LA LISTE (0.78.0-alpha.1) ============
   Choix validés par l'exploitation : un atelier à éléments, comme la codification des lots — une règle nommée réunit un ou plusieurs
   déclencheurs (la tâche apparaît dès que l'un d'eux arrive : calendrier, activité de la cave, étapes de campagne, changements
   critiques, à la demande), des conditions toutes remplies (période de l'année, vendanges, contenant vide, contenu du contenant —
   revendication, couleur —, types de contenants ou locaux) et des délais (en retard après N jours, non conforme après N jours ;
   un changement critique reste toujours non conforme) ; typologie déduite des déclencheurs, la plus stricte (critique > campagne >
   événementielle > calendaire > conditionnelle) ; la règle se gère dans Hygiène › Plan de nettoyage et se crée depuis le choix de la
   fréquence d'une ligne ; elle est partagée : la modifier change les alertes de toutes les lignes qui l'utilisent ; une règle utilisée
   ne se supprime pas (elle se désactive) ; les fréquences d'avant restent proposées à côté.
   Données : db.reglesFrequence = [{ id, nom, declencheurs [{ type (HYG_REGLE_DECL), paramètres }], conditions [{ type (HYG_REGLE_CONDS),
   paramètres }], retard (jours), nonConforme (jours, absent = jamais), note, actif, par, le, maj }] ; une ligne du plan la vise par
   la fréquence { type: 'perso', regleId, nom } (nom gardé pour une version antérieure, qui y voit une consigne sans alerte).
   Changement de revendication : passage vers une revendication plus haute dans la liste de l'exploitation (lists.qualifs, ordre =
   rang) ; arrivées au choix (vers = ids, vide = toutes) ; libellé = chaîne de la liste. */

/* ---------- changement de revendication selon la liste ---------- */
const hygRevListe = () => QUALIFS.filter((q) => q.rang === 1 || !q.masque);
const hygRevSuperieures = () => hygRevListe().filter((q) => q.rang > 1);
const hygRevChaine = () => hygRevListe().map((q) => q.code).join(' → ');
const hygRevVersNorm = (v) => uniq((Array.isArray(v) ? v : []).map((x) => String(x || '').slice(0, 60)).filter(Boolean)).slice(0, 20);
function hygRevLibelle(vers) {
  const V = hygRevVersNorm(vers);
  if (V.length) return `Changement de revendication (vers ${V.map((id) => qLabel(id)).join(', ')})`;
  return hygRevListe().length > 1 ? `Changement de revendication (vers une revendication supérieure : ${hygRevChaine()})` : 'Changement de revendication (vers une revendication supérieure de la liste)';
}
// le passage compte-t-il ? rang qui monte et, si des arrivées sont choisies, revendication d'arrivée (la plus basse du contenu) parmi elles
function hygRevPassage(avant, apres, vers) {
  if (!(avant || []).length || !(rangMin(apres) > rangMin(avant))) return false;
  const V = hygRevVersNorm(vers); return !V.length || V.includes(minQualif(apres));
}
// titre par défaut de l'encadré « bio » : revendications au-dessus de la première (« HVE / BIO / DEMETER & SÉCURITÉ »)
function hygRevEncadreTitre() {
  const S = hygRevSuperieures().map((q) => String(q.nom || q.code || '').toUpperCase()).filter(Boolean);
  return S.length ? `${S.join(' / ')} & SÉCURITÉ` : 'BIO / DEMETER & SÉCURITÉ';
}

/* ---------- éléments de l'atelier ---------- */
// [famille, libellé, typologie des fréquences]
const HYG_REGLE_FAMILLES = [['calendrier', 'Calendrier', 'calendaire'], ['activite', 'Activité de la cave', 'evenementielle'], ['campagne', 'Étapes de campagne', 'campagne'], ['critique', 'Changements critiques', 'critique'], ['demande', 'À la demande', 'conditionnelle']];
// [type, famille, libellé, paramètres par défaut]
const HYG_REGLE_DECL = [
  ['intervalle', 'calendrier', 'Tous les … jours, semaines ou mois', { n: 2, unite: 'semaines' }],
  ['joursSemaine', 'calendrier', 'Certains jours de la semaine', { jours: [5] }],
  ['operations', 'activite', 'Après des opérations choisies', { ops: ['soutirage'], n: 1 }],
  ['cols', 'activite', 'Tous les … cols', { cols: 40000, source: 'degorgement' }],
  ['remplissage', 'activite', 'Avant chaque remplissage', { heures: 24 }],
  ['campagne', 'campagne', 'Étape de la campagne', { etape: 'avantVendanges' }],
  ['revendication', 'critique', 'Changement de revendication', { vers: [] }],
  ['qualite', 'critique', 'Changement de qualité (cépage noir → blanc, taille → cuvée)', {}],
  ['demande', 'demande', 'À la demande (consigne, sans alerte)', {}],
  // 0.80.0-alpha.1 (audit des fréquences, lot 4) : nouvelles exigences — gardées dans declencheursPlus (une version antérieure les garde
  // sans les voir : Object.assign), calculées par 16cg-exigences-hygiene.js
  ['jourMois', 'calendrier', 'Un jour du mois (le 1er, le 15…)', { jour: 1 }],
  ['nemeJour', 'calendrier', 'Le … de chaque mois (1er lundi, dernier vendredi…)', { rang: 1, jour: 1 }],
  ['utilisation', 'activite', 'Avant chaque utilisation', { heures: 24 }],
  ['controleNC', 'activite', 'Après un contrôle non conforme', {}],
  ['maintenance', 'activite', 'Après une intervention de maintenance', {}],
  ['allergene', 'critique', 'Avant un vin sans l’allergène du vin précédent', { allergenes: [] }],
  ['couleurVin', 'critique', 'Changement de couleur (rouge → rosé → blanc)', {}],
];
// 0.80.0-alpha.1 : éléments connus de la 0.79 (gardés dans declencheurs / conditions) ; les autres vont dans declencheursPlus / conditionsPlus
const HYG_REGLE_DECL_079 = ['intervalle', 'joursSemaine', 'operations', 'cols', 'remplissage', 'campagne', 'revendication', 'qualite', 'demande'];
const HYG_REGLE_COND_079 = ['periode', 'vendanges', 'vide', 'revendication', 'couleur', 'cible'];
const HYG_NEME_RANGS = [[1, '1er'], [2, '2e'], [3, '3e'], [4, '4e'], [5, 'dernier']];
const HYG_REGLE_ETAPES = ['avantVendanges', 'apresVendanges', 'finFml', 'avantAssemblages', 'apresAssemblages', 'apresTirage', 'finPrestation'];
const HYG_REGLE_UNITES = [['jours', 'jour(s)'], ['semaines', 'semaine(s)'], ['mois', 'mois']];
// [type, libellé, paramètres par défaut]
const HYG_REGLE_CONDS = [
  ['periode', 'Entre deux dates de l’année', { du: '09-01', au: '10-31' }],
  ['vendanges', 'Pendant les vendanges seulement', {}],
  ['vide', 'Contenant vide seulement', {}],
  ['revendication', 'Contenant d’une revendication', { ids: [] }],
  ['couleur', 'Vin d’une couleur', { couleurs: [] }],
  ['cible', 'Types de contenants ou locaux', { formes: [], locaux: [] }],
  ['activite', 'Pendant une activité (pressurage, tirage…)', { activites: ['pressurage'], jours: 0 }], // 0.80.0-alpha.1
];
const HYG_REGLE_TYPO_ORDRE = ['critique', 'campagne', 'evenementielle', 'calendaire', 'conditionnelle'];
const HYG_REGLE_BORNES = { intervalle: [['n', 1, 3650]], operations: [['n', 1, 999]], cols: [['cols', 100, 10000000]], remplissage: [['heures', 1, 720]], // 0.78.0-alpha.2
  utilisation: [['heures', 1, 720]], nemeJour: [['rang', 1, 5], ['jour', 1, 7]], jourMois: [['jour', 1, 31]] }; // 0.80.0-alpha.1
const HYG_REGLE_DECL_MAX = 6; const HYG_REGLE_COND_MAX = 6; const HYG_REGLE_NOM_MAX = 80; const HYG_REGLES_MAX = 100;
const hygRegleDeclDef = (type) => HYG_REGLE_DECL.find((x) => x[0] === type) || null;
const hygRegleCondDef = (type) => HYG_REGLE_CONDS.find((x) => x[0] === type) || null;
const hygRegleMd = (v) => (/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(String(v || '')) ? String(v) : '');
const hygRegleIds = (v, n) => uniq((Array.isArray(v) ? v : []).map((x) => String(x == null ? '' : x).slice(0, 60)).filter(Boolean)).slice(0, n || 40);
const hygRegleN = (v, a, b, def) => { const x = Math.round(num(v == null || v === '' ? def : v)); return Math.min(b, Math.max(a, Number.isFinite(x) ? x : def)); };
function hygRegleDeclNorm(d) {
  if (!d || !hygRegleDeclDef(d.type)) return null; const D = hygRegleDeclDef(d.type)[3]; const o = { type: d.type };
  switch (d.type) {
    case 'intervalle': o.n = hygRegleN(d.n, 1, 3650, D.n); o.unite = HYG_REGLE_UNITES.some((u) => u[0] === d.unite) ? d.unite : 'jours'; if (o.unite === 'mois') o.n = Math.min(o.n, 60); break;
    case 'joursSemaine': o.jours = uniq((Array.isArray(d.jours) ? d.jours : []).map(Number).filter((j) => j >= 1 && j <= 7)).sort(); break;
    case 'operations': o.ops = hygRegleIds(d.ops, 20); o.n = hygRegleN(d.n, 1, 999, 1); break;
    case 'cols': o.cols = hygRegleN(d.cols, 100, 10000000, D.cols); o.source = HYG_FREQ_COLS_SOURCES.some((x) => x[0] === d.source) ? d.source : 'degorgement'; break;
    case 'remplissage': o.heures = hygRegleN(d.heures, 1, 720, 24); break;
    case 'campagne': o.etape = HYG_REGLE_ETAPES.includes(d.etape) ? d.etape : ''; break;
    case 'revendication': { const v = hygRevVersNorm(d.vers); if (v.length) o.vers = v; break; }
    // 0.80.0-alpha.1
    case 'utilisation': o.heures = hygRegleN(d.heures, 1, 720, 24); break;
    case 'allergene': o.allergenes = hygRegleIds(d.allergenes, 20).filter((x) => typeof allergeneDef !== 'function' || allergeneDef(x)); break;
    case 'nemeJour': o.rang = hygRegleN(d.rang, 1, 5, 1); o.jour = hygRegleN(d.jour, 1, 7, 1); break;
    case 'jourMois': o.jour = hygRegleN(d.jour, 1, 31, 1); break;
    default: break;
  }
  return o;
}
function hygRegleCondNorm(c) {
  if (!c || !hygRegleCondDef(c.type)) return null; const o = { type: c.type };
  if (c.type === 'periode') { o.du = hygRegleMd(c.du); o.au = hygRegleMd(c.au); }
  if (c.type === 'revendication') o.ids = hygRegleIds(c.ids, 20);
  if (c.type === 'couleur') o.couleurs = OP_COULEURS_IDS.filter((x) => Array.isArray(c.couleurs) && c.couleurs.includes(x));
  if (c.type === 'cible') { o.formes = hygRegleIds(c.formes); o.locaux = hygRegleIds(c.locaux); }
  if (c.type === 'activite') { o.activites = HYG_ACTIVITES.map((x) => x[0]).filter((x) => Array.isArray(c.activites) && c.activites.includes(x)); o.jours = hygRegleN(c.jours, 0, 60, 0); } // 0.80.0-alpha.1
  return o;
}
// 0.80.0-alpha.1 : vue d'une règle enregistrée — déclencheurs et conditions de la 0.80 (declencheursPlus, conditionsPlus) réunis aux autres ;
// « À la demande » posé seulement pour qu'une version antérieure puisse encore enregistrer la règle (demandeSubstitut) retiré
function hygRegleVue(r) {
  if (!r || typeof r !== 'object' || !(r.declencheursPlus || r.conditionsPlus || r.demandeSubstitut)) return r;
  const DP = Array.isArray(r.declencheursPlus) ? r.declencheursPlus : []; const CP = Array.isArray(r.conditionsPlus) ? r.conditionsPlus : [];
  let D = Array.isArray(r.declencheurs) ? r.declencheurs : []; if (r.demandeSubstitut && DP.length) D = D.filter((d) => !(d && d.type === 'demande'));
  const o = { ...r, declencheurs: [...D, ...DP], conditions: [...(Array.isArray(r.conditions) ? r.conditions : []), ...CP] };
  delete o.declencheursPlus; delete o.conditionsPlus; delete o.demandeSubstitut; return o;
}
// forme gardée : éléments connus de la 0.79 d'un côté, ceux de la 0.80 de l'autre (une règle qui n'a que des déclencheurs nouveaux garde
// « À la demande » pour une version antérieure : elle y voit une consigne et peut encore l'enregistrer)
function hygRegleStockage(x) {
  const o = { ...x }; const D = Array.isArray(x.declencheurs) ? x.declencheurs : []; const C = Array.isArray(x.conditions) ? x.conditions : [];
  const DP = D.filter((d) => d && !HYG_REGLE_DECL_079.includes(d.type)); const CP = C.filter((c) => c && !HYG_REGLE_COND_079.includes(c.type));
  o.declencheurs = D.filter((d) => d && HYG_REGLE_DECL_079.includes(d.type)); o.conditions = C.filter((c) => c && HYG_REGLE_COND_079.includes(c.type));
  delete o.declencheursPlus; delete o.conditionsPlus; delete o.demandeSubstitut;
  if (DP.length) { o.declencheursPlus = DP; if (!o.declencheurs.length) { o.declencheurs = [{ type: 'demande' }]; o.demandeSubstitut = true; } }
  if (CP.length) o.conditionsPlus = CP;
  return o;
}
// règle normalisée (champs inconnus d'une version plus récente gardés)
function hygRegleNorm(r0) {
  if (!r0 || typeof r0 !== 'object') return null; const r = hygRegleVue(r0); // 0.80.0-alpha.1
  const o = { ...r, nom: String(r.nom || '').trim().slice(0, HYG_REGLE_NOM_MAX), declencheurs: (Array.isArray(r.declencheurs) ? r.declencheurs : []).map(hygRegleDeclNorm).filter(Boolean).slice(0, HYG_REGLE_DECL_MAX),
    conditions: (Array.isArray(r.conditions) ? r.conditions : []).map(hygRegleCondNorm).filter(Boolean).slice(0, HYG_REGLE_COND_MAX), retard: hygRegleN(r.retard, 0, 365, 0), note: String(r.note || '').trim().slice(0, 400) };
  if (r.nonConforme === '' || r.nonConforme == null) delete o.nonConforme; else o.nonConforme = hygRegleN(r.nonConforme, 0, 730, 30);
  if (r.actif === false) o.actif = false; else delete o.actif;
  return o;
}
const reglesFrequence = (db) => (Array.isArray(db && db.reglesFrequence) ? db.reglesFrequence : []).filter((r) => r && typeof r === 'object' && r.id).map(hygRegleVue); // 0.80.0-alpha.1 : vues réunies
const hygRegleDe = (db, id) => (id ? reglesFrequence(db).find((r) => r.id === id) || null : null);
// typologie : la plus stricte des déclencheurs (conditionnelle seulement si tous le sont)
function hygRegleTypo(r) {
  const T = (r && Array.isArray(r.declencheurs) ? r.declencheurs : []).map((d) => { const df = hygRegleDeclDef(d && d.type); return df ? (HYG_REGLE_FAMILLES.find((f) => f[0] === df[1]) || [])[2] : ''; }).filter(Boolean);
  return HYG_REGLE_TYPO_ORDRE.find((t) => T.includes(t)) || 'conditionnelle';
}
const hygRegleAlerte = (r) => hygRegleTypo(r) !== 'conditionnelle';
// lignes du plan qui utilisent la règle
const hygRegleUsage = (db, id) => planNettoyage(db).filter((e) => e && hygFrequences(e).some((f) => f.type === 'perso' && f.regleId === id));
// typologie d'une fréquence (règle de l'exploitation : celle de la règle)
const hygFreqTypoDe = (f, db) => (f && f.type === 'perso' ? hygRegleTypo(hygRegleDe(db, f.regleId)) : hygFreqTypo(f && f.type));
const hygFreqAlerteDe = (f, db) => hygFreqTypoDe(f, db) !== 'conditionnelle';

/* ---------- texte en clair ---------- */
const hygJourNom = (j) => (HYG_FREQ_JOURS.find((x) => x[0] === j) || [])[1] || '';
const hygMdTexte = (md) => { const m = hygRegleMd(md); return m ? `${m.slice(3)}/${m.slice(0, 2)}` : '…'; };
function hygRegleDeclTexte(d, db) {
  const x = hygRegleDeclNorm(d); if (!x) return '';
  switch (x.type) {
    case 'intervalle': return x.unite === 'mois' ? `Tous les ${x.n} mois` : x.unite === 'semaines' ? `Toutes les ${x.n} semaines` : `Tous les ${x.n} jours`;
    case 'joursSemaine': return x.jours.length ? `Chaque ${x.jours.map(hygJourNom).join(', ')}` : 'Certains jours de la semaine';
    case 'operations': { const L = x.ops.map((id) => (db && typeof lbl === 'function' ? lbl(db, 'operations', id) : '') || id); const o = L.length ? L.join(', ') : '…'; return x.n > 1 ? `Toutes les ${x.n} opérations : ${o}` : `Après chaque opération : ${o}`; }
    case 'cols': return `Tous les ${fmt(x.cols)} cols (${hygLib(HYG_FREQ_COLS_SOURCES, x.source)})`;
    case 'remplissage': return `Avant chaque remplissage si le dernier passage a plus de ${x.heures} h`;
    case 'campagne': return x.etape ? hygFreqDef(x.etape)[2] : 'Étape de la campagne';
    case 'revendication': return hygRevLibelle(x.vers);
    case 'qualite': return hygFreqDef('changementQualite')[2];
    // 0.80.0-alpha.1
    case 'utilisation': return `Avant chaque utilisation si le dernier passage a plus de ${x.heures} h`;
    case 'controleNC': return 'Après un contrôle non conforme';
    case 'maintenance': return 'Après une intervention de maintenance';
    case 'allergene': return x.allergenes.length ? `Avant un vin sans l’allergène du vin précédent (${x.allergenes.map((a) => (typeof allergeneCourt === 'function' ? allergeneCourt(a) : a)).join(', ')})` : 'Avant un vin sans l’allergène du vin précédent (tous les allergènes)';
    case 'couleurVin': return 'Changement de couleur (rouge → rosé → blanc)';
    case 'nemeJour': return x.rang === 5 ? `Le dernier ${hygJourNom(x.jour)} de chaque mois` : `Le ${hygLib(HYG_NEME_RANGS, x.rang)} ${hygJourNom(x.jour)} de chaque mois`;
    case 'jourMois': return x.jour === 1 ? 'Le 1er de chaque mois' : `Le ${x.jour} de chaque mois`;
    default: return 'À la demande';
  }
}
function hygRegleCondTexte(c, db) {
  const x = hygRegleCondNorm(c); if (!x) return '';
  switch (x.type) {
    case 'periode': return `du ${hygMdTexte(x.du)} au ${hygMdTexte(x.au)}`;
    case 'vendanges': return 'pendant les vendanges';
    case 'vide': return 'contenant vide';
    case 'revendication': return `contenant en ${x.ids.length ? x.ids.map((id) => qLabel(id)).join(' ou ') : '…'}`;
    case 'couleur': return `vin ${x.couleurs.length ? x.couleurs.map((id) => opCouleurNom(id).toLowerCase()).join(' ou ') : '…'}`;
    case 'cible': { const F = x.formes.map((id) => (db ? lbl(db, 'typesContenant', id) : '') || id); const Lc = x.locaux.map((id) => ((db ? locauxDe(db) : []).find((l) => l.id === id) || {}).label || id); return `seulement ${[...F, ...Lc].join(', ') || '…'}`; }
    case 'activite': { const A = x.activites.map((a) => hygLib(HYG_ACTIVITES, a)).join(', ') || '…'; return x.jours ? `pendant : ${A} (et ${x.jours} jour(s) après)` : `pendant : ${A}`; } // 0.80.0-alpha.1
    default: return '';
  }
}
// « Tous les 2 mois ou Avant les vendanges — du 01/09 au 31/10, contenant vide ; en retard après 2 jours, non conforme après 15 jours. »
function hygReglePhrase(r, db) {
  const x = hygRegleNorm(r); if (!x) return '';
  const D = x.declencheurs.map((d) => hygRegleDeclTexte(d, db)).filter(Boolean); const C = x.conditions.map((c) => hygRegleCondTexte(c, db)).filter(Boolean);
  let t = D.length ? D.join(' ou ') : 'Aucun déclencheur'; if (C.length) t += ` — ${C.join(', ')}`;
  if (!hygRegleAlerte(x)) return `${t} (consigne, sans alerte).`;
  const del = []; if (x.retard) del.push(`en retard après ${x.retard} jour(s)`); if (x.nonConforme != null) del.push(`non conforme après ${x.nonConforme} jour(s)`);
  return del.length ? `${t} ; ${del.join(', ')}.` : `${t}.`;
}

/* ---------- contrôle, enregistrement, suppression ---------- */
function hygRegleControle(db, r, id) {
  const x = hygRegleNorm(r || {}); if (!x.nom) return { msg: 'Donnez un nom à la règle.', champ: 'nom' };
  const k = plier(x.nom); if (reglesFrequence(db).some((y) => y.id !== id && plier(y.nom || '') === k)) return { msg: `Une règle s’appelle déjà « ${x.nom} ».`, champ: 'nom' };
  const D0 = Array.isArray(r.declencheurs) ? r.declencheurs : [];
  if (!D0.length) return { msg: 'Ajoutez au moins un déclencheur.', champ: 'declencheurs' };
  for (let i = 0; i < D0.length; i += 1) {
    const d = D0[i]; if (!d || !hygRegleDeclDef(d.type)) return { msg: 'Déclencheur inconnu.', champ: `declencheurs.${i}.type` }; const n = hygRegleDeclNorm(d);
    if (d.type === 'joursSemaine' && !n.jours.length) return { msg: 'Choisissez au moins un jour de la semaine.', champ: `declencheurs.${i}.jours` };
    if (d.type === 'operations' && !n.ops.length) return { msg: 'Choisissez au moins une opération.', champ: `declencheurs.${i}.ops` };
    if (d.type === 'campagne' && !n.etape) return { msg: 'Choisissez l’étape de la campagne.', champ: `declencheurs.${i}.etape` };
    if (d.type === 'revendication' && (n.vers || []).some((v) => !qConnu(v))) return { msg: 'Revendication inconnue.', champ: `declencheurs.${i}.vers` };
    if (d.type === 'allergene' && (Array.isArray(d.allergenes) ? d.allergenes : []).some((a) => typeof allergeneDef === 'function' && !allergeneDef(a))) return { msg: 'Allergène inconnu.', champ: `declencheurs.${i}.allergenes` }; // 0.80.0-alpha.1
    // 0.78.0-alpha.2 (audit F08) : valeur hors limites signalée sous son champ (avant : corrigée sans le dire)
    for (const [k, a, b] of (d.type === 'intervalle' && d.unite === 'mois' ? [['n', 1, 60]] : HYG_REGLE_BORNES[d.type] || [])) {
      if (!(k in d)) continue; const v = d[k] === '' || d[k] == null ? NaN : num(d[k]);
      if (!Number.isFinite(v) || Math.round(v) !== v || v < a || v > b) return { msg: `Nombre entier attendu, de ${fmt(a)} à ${fmt(b)}.`, champ: `declencheurs.${i}.${k}` };
    }
  }
  if (D0.length > HYG_REGLE_DECL_MAX) return { msg: `Au plus ${HYG_REGLE_DECL_MAX} déclencheurs par règle.`, champ: 'declencheurs' };
  const C0 = Array.isArray(r.conditions) ? r.conditions : [];
  for (let i = 0; i < C0.length; i += 1) {
    const c = C0[i]; if (!c || !hygRegleCondDef(c.type)) return { msg: 'Condition inconnue.', champ: `conditions.${i}.type` }; const n = hygRegleCondNorm(c);
    if (c.type === 'periode' && (!n.du || !n.au)) return { msg: 'Dates de la période invalides (jour et mois).', champ: `conditions.${i}.du` };
    if (c.type === 'revendication' && !n.ids.length) return { msg: 'Choisissez au moins une revendication.', champ: `conditions.${i}.ids` };
    if (c.type === 'couleur' && !n.couleurs.length) return { msg: 'Choisissez au moins une couleur.', champ: `conditions.${i}.couleurs` };
    if (c.type === 'cible' && !n.formes.length && !n.locaux.length) return { msg: 'Choisissez au moins un type de contenant ou un local.', champ: `conditions.${i}.formes` };
    if (c.type === 'activite') { // 0.80.0-alpha.1
      if (!n.activites.length) return { msg: 'Choisissez au moins une activité.', champ: `conditions.${i}.activites` };
      if ('jours' in c && c.jours !== '' && c.jours != null) { const v = num(c.jours); if (!Number.isFinite(v) || Math.round(v) !== v || v < 0 || v > 60) return { msg: `Nombre entier attendu, de 0 à ${fmt(60)}.`, champ: `conditions.${i}.jours` }; }
    }
  }
  if (C0.length > HYG_REGLE_COND_MAX) return { msg: `Au plus ${HYG_REGLE_COND_MAX} conditions par règle.`, champ: 'conditions' };
  for (const [k, b] of [['retard', 365], ['nonConforme', 730]]) { if (r[k] === '' || r[k] == null) continue; const v = num(r[k]); if (!Number.isFinite(v) || Math.round(v) !== v || v < 0 || v > b) return { msg: `Nombre entier attendu, de 0 à ${fmt(b)}.`, champ: k }; }
  if (r.nonConforme !== '' && r.nonConforme != null && !(num(r.nonConforme) >= num(r.retard || 0))) return { msg: 'La non-conformité ne peut pas venir avant le retard.', champ: 'nonConforme' };
  return null;
}
function hygRegleSave(db, s, id, uid) {
  const pb = hygRegleControle(db, s || {}, id); if (pb) return fail(pb.msg, { champ: pb.champ });
  const x = hygRegleStockage(hygRegleNorm(s)); delete x.id; const maj = new Date().toISOString(); // 0.80.0-alpha.1 : forme gardée
  if (!Array.isArray(db.reglesFrequence)) db.reglesFrequence = [];
  if (id) {
    const r = db.reglesFrequence.find((y) => y && y.id === id); if (!r) return fail('Règle de fréquence introuvable.');
    ['nonConforme', 'actif', 'declencheursPlus', 'conditionsPlus', 'demandeSubstitut'].forEach((k) => { if (!(k in x)) delete r[k]; }); Object.assign(r, x, { maj, majPar: uid || '' });
    hygRegleNomsLignes(db, id); return okr({ id, lignes: hygRegleUsage(db, id).length });
  }
  if (db.reglesFrequence.length >= HYG_REGLES_MAX) return fail(`Au plus ${HYG_REGLES_MAX} règles de fréquence.`);
  const nv = nid(db, 'rf'); db.reglesFrequence.push({ id: nv, ...x, par: uid || '', le: maj, maj }); return okr({ id: nv, lignes: 0 });
}
// nom de la règle recopié dans les lignes qui l'utilisent (lu par les versions antérieures)
function hygRegleNomsLignes(db, id) {
  const r = hygRegleDe(db, id); if (!r) return;
  planNettoyage(db).forEach((e) => { const F = hygFrequences(e); if (!F.some((f) => f.type === 'perso' && f.regleId === id && f.nom !== r.nom)) return; hygFrequencesEcrire(e, F, db); });
}
function hygRegleActiver(db, id, actif) {
  const r = (db.reglesFrequence || []).find((y) => y && y.id === id); if (!r) return fail('Règle de fréquence introuvable.');
  if (actif) delete r.actif; else r.actif = false; r.maj = new Date().toISOString(); return okr({ id });
}
function hygRegleDelete(db, id) {
  const r = hygRegleDe(db, id); if (!r) return fail('Règle de fréquence introuvable.');
  const n = hygRegleUsage(db, id).length; if (n) return fail(`« ${r.nom} » est utilisée par ${n} ligne(s) du plan : désactivez-la plutôt, ou changez d’abord leur fréquence.`);
  db.reglesFrequence = db.reglesFrequence.filter((y) => !(y && y.id === id)); return okr();
}

/* ---------- tâches et alertes ---------- */
// opérations qui touchent une cible (contenant : ses portions, destinations ; équipement : ses usages ; local : toute la cave)
function hygOpConts(op, R) {
  const ids = new Set(); const P = (pid) => { const pi = pid && R && R.pinfo && R.pinfo[pid]; if (pi) ids.add(pi.contenantId); };
  P(op.portionId); P(op.sourcePortionId); (op.sources || []).forEach((s) => s && P(s.portionId));
  if (op.destId) ids.add(op.destId); if (op.contenantId) ids.add(op.contenantId);
  (op.fractions || []).forEach((f) => f && num(f.volL) > 0 && ids.add(f.contenantId)); (op.lots || []).forEach((l) => l && l.contenantId && ids.add(l.contenantId));
  (op.entrees || []).forEach((e) => (e && Array.isArray(e.dests) ? e.dests : []).forEach((d) => d && d.contenantId && ids.add(d.contenantId)));
  if (op.type === 'etape' && typeof etapeContenants === 'function') etapeContenants(op, R).forEach((c) => ids.add(c));
  return [...ids];
}
function hygRegleOpsDe(ctx, ops, c) {
  const T = hygOpsElargir(ops); const db = ctx.db; const ok = (o) => o && isoOK(o.date) && (T.includes(o.type) || T.includes(hygOpCat(o)));
  let O;
  if (c.type === 'equipement') { const ids = new Set((ctx.ev.usages[c.id] || []).map((u) => u.opId)); O = (db.ops || []).filter((o) => ids.has(o.id) && ok(o)); }
  else if (c.type === 'contenant') O = (ctx.opsDeCont ? ctx.opsDeCont(c.id) : (db.ops || []).filter((o) => hygOpConts(o, ctx.ev.R).includes(c.id))).filter(ok); // 0.78.0-alpha.2 : index par contenant (calculé une fois)
  else O = (db.ops || []).filter(ok);
  return O.sort(byDate);
}
// fréquence équivalente d'un déclencheur (calcul des fréquences d'avant) ; lib = nom de la règle dans les messages
function hygRegleFreq(d, r) {
  const x = hygRegleDeclNorm(d); if (!x) return null; const lib = r && r.nom ? r.nom : '';
  switch (x.type) {
    case 'intervalle': return x.unite === 'mois' ? { type: 'mensuel', min: x.n, max: x.n, lib } : { type: 'periodique', jours: x.unite === 'semaines' ? 7 * x.n : x.n, lib };
    case 'joursSemaine': return { type: 'regleJours', jours: x.jours, lib };
    case 'operations': return { type: 'regleOps', ops: x.ops, n: x.n, lib };
    case 'cols': return { type: 'cols', cols: x.cols, source: x.source, lib };
    case 'remplissage': return { type: 'avantRemplissage', heures: x.heures, lib };
    case 'campagne': return x.etape ? { type: x.etape, lib } : null;
    case 'revendication': return { type: 'changementRevendication', ...(x.vers ? { vers: x.vers } : {}), lib };
    case 'qualite': return { type: 'changementQualite', lib };
    // 0.80.0-alpha.1 : calculés par hygFreqTachesPlus (16cg)
    case 'utilisation': return { type: 'regleUtilisation', heures: x.heures, lib };
    case 'controleNC': return { type: 'regleControleNC', lib };
    case 'maintenance': return { type: 'regleMaintenance', lib };
    case 'allergene': return { type: 'regleAllergene', allergenes: x.allergenes, lib };
    case 'couleurVin': return { type: 'regleCouleur', lib };
    case 'nemeJour': return { type: 'regleNemeJour', rang: x.rang, jour: x.jour, lib };
    case 'jourMois': return { type: 'regleJourMois', jour: x.jour, lib };
    default: return null; // à la demande : consigne, sans tâche
  }
}
// conditions remplies pour cette cible aujourd'hui ?
function hygRegleCondOk(ctx, r, c) {
  const { t, ev, vides, jours, db } = ctx;
  return (r.conditions || []).every((c0) => {
    const x = hygRegleCondNorm(c0); if (!x) return true;
    switch (x.type) {
      case 'periode': { if (!x.du || !x.au) return true; const md = t.slice(5); return x.du <= x.au ? md >= x.du && md <= x.au : md >= x.du || md <= x.au; }
      case 'vendanges': return (jours || []).some((d) => d <= t && daysBetween(d, t) <= 7);
      case 'vide': return c.type !== 'contenant' || vides(c.id);
      case 'revendication': {
        if (c.type === 'contenant') return qualifsDe(ev.R, c.id).some((q) => x.ids.includes(q));
        if (c.type === 'equipement') { const U = (ev.usages[c.id] || []).filter((u) => u.qualifs.length); const u = U[U.length - 1]; return !!u && u.qualifs.some((q) => x.ids.includes(q)); }
        return true;
      }
      case 'couleur': { if (c.type !== 'contenant') return true; return lotsEnContenant(ev.R, c.id).some((l) => x.couleurs.includes((ev.R.lots[l] || {}).couleur)); }
      case 'cible': {
        if (c.type === 'contenant') { const ct = (db.contenants || []).find((y) => y.id === c.id) || {}; return x.formes.includes(ct.type); }
        if (c.type === 'local') { const l = locauxDe(db).find((y) => y && y.id === c.id); return x.locaux.includes(c.id) || !!(l && l.elementDe && x.locaux.includes(l.elementDe)); } // 0.164.0-alpha.1 : sous-élément
        return false;
      }
      case 'activite': return hygActiviteOk(db, x.activites, x.jours, t); // 0.80.0-alpha.1
      default: return true;
    }
  });
}
// 0.78.0-alpha.2 : début de la période en cours (conditions « entre deux dates de l'année » remplies le jour t), sinon ''
// passee : hors période, début de la dernière période écoulée (une tâche due pendant celle-ci et jamais faite reste)
function hygReglePeriodeDebut(r, t, passee) {
  let deb = ''; const md = String(t).slice(5); const an = Number(String(t).slice(0, 4));
  (r && r.conditions || []).forEach((c0) => { const x = hygRegleCondNorm(c0); if (!x || x.type !== 'periode' || !x.du || !x.au) return;
    const dans = x.du <= x.au ? md >= x.du && md <= x.au : md >= x.du || md <= x.au; if (!dans && !passee) return;
    const d = `${md >= x.du ? an : an - 1}-${x.du}`; if (d > deb) deb = d; });
  return deb;
}
// délais de la règle : en retard après N jours (tolérance), non conforme après N jours ; un changement critique reste non conforme
function hygReglePush(push, r, t) {
  const R0 = num(r.retard) || 0; const NC = r.nonConforme == null ? null : num(r.nonConforme);
  return (e, x) => {
    const y = { ...x, regleId: r.id };
    if (y.etat !== 'nonconforme' && y.echeance && isoOK(y.echeance)) {
      if (y.etat === 'retard' && R0 && t <= addDays(y.echeance, R0)) y.etat = 'afaire';
      if (NC != null && t > addDays(y.echeance, NC)) y.etat = 'nonconforme';
    }
    push(e, y);
  };
}
// fréquences équivalentes d'une ligne pour le calcul des tâches : une par déclencheur de la règle (règle absente ou désactivée : aucune)
function hygFreqsCalcul(db, f) {
  if (!f || f.type !== 'perso') return [{ f, r: null }];
  const r = hygRegleDe(db, f.regleId); if (!r || r.actif === false) return [];
  return (r.declencheurs || []).map((d) => hygRegleFreq(d, r)).filter(Boolean).map((fx) => ({ f: fx, r }));
}

/* ---------- 0.78.0-alpha.2 (audit F03, F06, F10) : fréquence qui ne peut rien calculer pour la cible de la ligne ---------- */
// → '' (calculable) ou la raison ; cibleType = type de cible de la ligne (contenants | equipements | locaux)
function hygFreqSansCalcul(db, f, cibleType) {
  if (!f) return '';
  if (f.type === 'avantRemplissage' && cibleType && cibleType !== 'contenants') return 'Seuls les contenants se remplissent : consigne pour cette cible.';
  if (f.type !== 'perso') return '';
  const r = hygRegleDe(db, f.regleId); if (!r) return 'Règle introuvable.'; if (r.actif === false) return 'Règle désactivée : aucune alerte.';
  if (cibleType === 'equipements' && (r.conditions || []).some((c) => c && c.type === 'cible')) return 'La condition « Types de contenants ou locaux » ne vise jamais un équipement : aucune alerte pour cette cible.';
  const D = (r.declencheurs || []).filter((d) => d && d.type !== 'demande');
  if (D.length && cibleType && cibleType !== 'contenants' && D.every((d) => d.type === 'remplissage')) return 'Seuls les contenants se remplissent : consigne pour cette cible.';
  // 0.80.0-alpha.1
  if (D.length && cibleType === 'locaux' && D.every((d) => d.type === 'utilisation')) return 'Seuls les contenants et le matériel s’utilisent : consigne pour cette cible.';
  if (D.length && cibleType && cibleType !== 'equipements' && D.every((d) => d.type === 'maintenance')) return 'Les interventions de maintenance visent le matériel : consigne pour cette cible.';
  return '';
}
// fréquences d'une ligne qui ne produiront aucune alerte : → [{ i, raison }] (ligne « consigne » : toutes)
function hygFrequencesSansCalcul(db, e) {
  const F = Array.isArray(e && e.frequences) && !e.quand ? e.frequences : hygFrequences(e); const ty = ((e && e.cible) || {}).type;
  return F.map((f, i) => { const n = hygFreqNorm(f) || f; if (!hygFreqAlerteDe(n, db)) return null; const raison = e && e.enregistrer === false ? 'Ligne sans trace attendue au journal : aucune alerte.' : hygFreqSansCalcul(db, n, ty); return raison ? { i, raison } : null; }).filter(Boolean);
}

/* ---------- groupes de l'impression (planification par déclencheur, frise) ---------- */
// [{ cle, typo, titre, test(f) }] : fréquences d'avant, puis une entrée par règle de l'exploitation
function hygFreqGroupes(db) {
  return [...HYG_FREQS.filter((x) => x[0] !== 'perso').map(([k, typo, label]) => ({ cle: k, typo, titre: k === 'changementRevendication' ? hygRevLibelle() : label, test: (f) => f.type === k })),
    ...reglesFrequence(db).map((r) => ({ cle: `perso:${r.id}`, typo: hygRegleTypo(r), titre: r.nom || 'Règle de l’exploitation', perso: true, test: (f) => f.type === 'perso' && f.regleId === r.id }))];
}

/* ---------- propositions de l'IA (plan de nettoyage avec ou sans documents) ---------- */
// nouvelle règle proposée quand aucune fréquence ni aucune règle de la cave ne convient ; code R1, R2… cité dans « quand »
const IA_HYG_REGLE_SCHEMA = { type: 'array', nullable: true, maxItems: 10, items: { type: 'object', required: ['code', 'nom', 'declencheurs'], properties: {
  code: { type: 'string', maxLength: 6 }, nom: { type: 'string', maxLength: 80 },
  declencheurs: { type: 'array', toutOuRien: true, maxItems: HYG_REGLE_DECL_MAX, items: { type: 'object', toutOuRien: true, required: ['type'], properties: {
    type: { type: 'string', maxLength: 20 }, n: { type: 'integer', nullable: true, minimum: 1, maximum: 3650 }, unite: { type: 'string', nullable: true, maxLength: 10 }, jours: { type: 'array', nullable: true, maxItems: 7, items: { type: 'integer', minimum: 1, maximum: 7 } },
    ops: { type: 'array', nullable: true, maxItems: 20, items: { type: 'string', maxLength: 60 } }, cols: { type: 'integer', nullable: true, minimum: 100, maximum: 10000000 }, source: { type: 'string', nullable: true, maxLength: 20 },
    heures: { type: 'integer', nullable: true, minimum: 1, maximum: 720 }, etape: { type: 'string', nullable: true, maxLength: 30 }, vers: { type: 'array', nullable: true, maxItems: 10, items: { type: 'string', maxLength: 60 } },
    jour: { type: 'integer', nullable: true, minimum: 1, maximum: 31 }, rang: { type: 'integer', nullable: true, minimum: 1, maximum: 5 }, allergenes: { type: 'array', nullable: true, maxItems: 14, items: { type: 'string', maxLength: 30 } } } } }, // 0.80.0-alpha.1
  conditions: { type: 'array', nullable: true, toutOuRien: true, maxItems: HYG_REGLE_COND_MAX, items: { type: 'object', toutOuRien: true, required: ['type'], properties: {
    type: { type: 'string', maxLength: 20 }, du: { type: 'string', nullable: true, maxLength: 5 }, au: { type: 'string', nullable: true, maxLength: 5 }, ids: { type: 'array', nullable: true, maxItems: 10, items: { type: 'string', maxLength: 60 } },
    couleurs: { type: 'array', nullable: true, maxItems: 3, items: { type: 'string', maxLength: 10 } }, formes: { type: 'array', nullable: true, maxItems: 10, items: { type: 'string', maxLength: 60 } }, locaux: { type: 'array', nullable: true, maxItems: 10, items: { type: 'string', maxLength: 60 } },
    activites: { type: 'array', nullable: true, maxItems: 4, items: { type: 'string', maxLength: 20 } }, jours: { type: 'integer', nullable: true, minimum: 0, maximum: 60 } } } }, // 0.80.0-alpha.1
  retard: { type: 'integer', nullable: true, minimum: 0, maximum: 365 }, nonConforme: { type: 'integer', nullable: true, minimum: 0, maximum: 730 }, source: { type: 'string', nullable: true, maxLength: 160 } } } };
function hygReglesIaTexte() {
  return ['Nouvelle règle de fréquence : seulement quand aucun moment ni aucune règle de la cave ne dit ce que demande le document (ex. « tous les 3 soutirages, de septembre à novembre », « chaque mardi et vendredi en cuverie inox ») ; déclare-la dans "regles" (code R1, R2…) et cite-la dans les lignes par "quand": [{"type": "R1"}].',
    `Déclencheurs (la tâche apparaît dès que l’un arrive) : intervalle (n, unite : jours | semaines | mois) ; joursSemaine (jours : 1 = lundi … 7 = dimanche) ; operations (ops : identifiants des opérations, n = toutes les n opérations) ; cols (cols, source : degorgement | tirage | mise) ; remplissage (heures) ; campagne (etape : ${HYG_REGLE_ETAPES.join(' | ')}) ; revendication (vers : identifiants des revendications) ; qualite ; demande (consigne sans alerte) ; jourMois (jour : 1 à 31) ; nemeJour (rang : 1 à 4, 5 = dernier ; jour : 1 = lundi … 7 = dimanche) ; utilisation (heures : avant chaque utilisation d’un contenant ou d’un matériel) ; controleNC (après un contrôle non conforme) ; maintenance (après une intervention de maintenance sur le matériel) ; allergene (allergenes : ${typeof ALLERGENES !== 'undefined' ? ALLERGENES.map((x) => x[0]).join(' | ') : 'oeuf | lait'} — avant un vin sans l’allergène du vin précédent ; vide = tous) ; couleurVin (vin plus clair après un vin plus foncé : rouge → rosé → blanc).`,
    'Conditions (toutes remplies) : periode (du, au au format MM-JJ) ; vendanges ; vide (contenant vide) ; revendication (ids : revendications du contenu) ; couleur (couleurs : blanc | rose | rouge) ; cible (formes : types de contenants, locaux : identifiants des locaux) ; activite (activites : pressurage | tirage | degorgement | mise ; jours : 0 à 60 jours après).',
    'Délais : retard = jours de tolérance après l’échéance avant « en retard » (0 par défaut) ; nonConforme = jours après l’échéance avant « non conforme » (null = jamais). Nom court et parlant, jamais celui d’une règle de la cave.'].join('\n');
}
// règles proposées → [{ code, spec, ok, msg, existantId, source }] (une règle de même nom que celle de la cave : celle-ci, rien à créer)
function iaHygReglesLire(db, L, D) {
  const out = []; const ops = (D && D.operations ? D.operations : []).map((x) => x.id); const types = (D && D.typesContenant) || []; const loc = locauxDe(db).map((x) => x.id);
  (Array.isArray(L) ? L : []).forEach((r) => {
    const code = /^R\d{1,3}$/i.test(String(r && r.code || '').trim()) ? String(r.code).trim().toUpperCase() : ''; const nom = iarTxt(r && r.nom, HYG_REGLE_NOM_MAX);
    if (!code || !nom || out.some((x) => x.code === code)) return;
    const declencheurs = (r.declencheurs || []).map((d) => ({ ...d, ...(Array.isArray(d.ops) ? { ops: d.ops.filter((x) => !ops.length || ops.includes(x)) } : {}), ...(Array.isArray(d.vers) ? { vers: d.vers.filter((x) => qConnu(x)) } : {}) }));
    const conditions = (r.conditions || []).map((c) => ({ ...c, ...(Array.isArray(c.ids) ? { ids: c.ids.filter((x) => qConnu(x)) } : {}), ...(Array.isArray(c.formes) ? { formes: c.formes.filter((x) => types.includes(x)) } : {}), ...(Array.isArray(c.locaux) ? { locaux: c.locaux.filter((x) => loc.includes(x)) } : {}) }));
    const spec = { nom, declencheurs, conditions, retard: r.retard == null ? 0 : r.retard, nonConforme: r.nonConforme == null ? '' : r.nonConforme, note: r.source ? `Proposée par l’assistant IA d’après « ${iarTxt(r.source, 160)} ».` : 'Proposée par l’assistant IA.' };
    const ex = reglesFrequence(db).find((y) => plier(y.nom || '') === plier(nom));
    const pb = ex ? null : hygRegleControle({ reglesFrequence: reglesFrequence(db).concat(out.filter((x) => x.ok).map((x) => ({ id: `@${x.code}`, nom: x.spec.nom }))) }, spec);
    out.push({ code, spec: hygRegleNorm(spec), source: iarTxt(r.source, 160), existantId: ex ? ex.id : '', ok: !ex && !pb, msg: pb ? pb.msg : '' });
  });
  return out;
}
