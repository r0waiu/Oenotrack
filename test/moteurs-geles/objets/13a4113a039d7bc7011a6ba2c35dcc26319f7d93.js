/* ============ FRÉQUENCES STRUCTURÉES DU PLAN DE NETTOYAGE (0.77.0-alpha.1) ============
   Choix validés par l'exploitation (PND QU-PRO-02-1 et QU-PRO-02-2, § 1) : plus de fréquence en texte libre ; cinq typologies —
   calendaires fixes, événementielles (liées à l'activité), de campagne, conditionnelles / à la demande (consigne sans alerte),
   critiques (traçabilité Bio / Demeter) ; précision facultative imprimée entre parenthèses (sans effet sur les alertes) ; alertes pour
   toutes les fréquences calculables ; rotation des zones = échéance par zone, non-conformité au-delà du mode dégradé ; changement de
   qualité (cépage noir → blanc, taille → cuvée) détecté comme le changement de revendication ; textes libres convertis une fois.
   Données : planNettoyage[].frequences = [{ type (HYG_FREQS), paramètres, precision, aVerifier }] fait foi tant que
   planNettoyage[].quandSig = empreinte de planNettoyage[].quand ; quand = équivalent lisible par les versions antérieures (moments
   d'avant, ou texte + momentId « freq:<type> ») réécrit à chaque enregistrement. Une version antérieure qui change « quand » rend
   l'empreinte fausse : les fréquences sont alors relues depuis « quand » (celles qui n'ont pas changé gardent leurs paramètres).
   settings.frequences077 = { version, le, changements [{ id, libelle, de, a }] } : trace de la conversion des textes (une fois). */
const HYG_FREQ_TYPOS = [
  ['calendaire', 'Fréquences calendaires fixes'], ['evenementielle', 'Fréquences événementielles (liées à l’activité)'], ['campagne', 'Fréquences de campagne'],
  ['conditionnelle', 'Fréquences conditionnelles / à la demande'], ['critique', 'Fréquences critiques (traçabilité Bio / Demeter)'],
];
// [type, typologie, libellé générique, paramètres par défaut]
const HYG_FREQS = [
  ['quotidien', 'calendaire', 'Quotidien (chaque soir en vendanges)', { vendanges: true }],
  ['milieuSemaine', 'calendaire', 'Milieu de semaine', {}],
  ['finSemaine', 'calendaire', 'Fin de semaine (hebdomadaire)', {}],
  ['quinzaine', 'calendaire', 'Tous les 15 jours (créneau collectif)', { jour: 5, debut: '13:30', fin: '16:00' }],
  ['rotation', 'calendaire', 'Toutes les 8 semaines (rotation des zones)', { semaines: 8, maxSemaines: 13 }],
  ['mensuel', 'calendaire', 'Tous les 1 à 2 mois', { min: 1, max: 2 }],
  ['trimestriel', 'calendaire', 'Trimestriel', {}],
  ['annuel', 'calendaire', 'Annuel (365 jours)', {}],
  ['periodique', 'calendaire', 'Tous les … jours', { jours: 7 }],
  ['apresMarc', 'evenementielle', 'Après chaque marc / remplissage de pressoir', {}],
  ['apresTransfert', 'evenementielle', 'Après chaque transfert / déchargement de citerne / vidange de cuve', { delai: 1 }],
  ['avantRemplissage', 'evenementielle', 'Avant remplissage si le dernier passage a plus de 24 h', { heures: 24 }],
  ['cage', 'evenementielle', 'À chaque déchargement / rechargement de cage (remueurs, bris de verre)', {}],
  ['cols', 'evenementielle', 'Tous les … cols (tube boucheuse)', { cols: 40000, source: 'degorgement' }],
  ['apresOp', 'evenementielle', 'Après chaque opération choisie', { ops: ['transfert'] }],
  ['avantVendanges', 'campagne', 'Avant les vendanges', {}],
  ['apresVendanges', 'campagne', 'Après les vendanges / fin de campagne', {}],
  ['finFml', 'campagne', 'Fin de FML (fermentation malolactique)', {}],
  ['avantAssemblages', 'campagne', 'Avant les assemblages', {}],
  ['apresAssemblages', 'campagne', 'Après les assemblages', {}],
  ['apresTirage', 'campagne', 'Après le tirage', {}],
  ['finPrestation', 'campagne', 'Fin de prestation du prestataire', {}],
  ['salissures', 'conditionnelle', 'En cas de salissures', {}],
  ['salissuresTenaces', 'conditionnelle', 'En cas de salissures tenaces', {}],
  ['encrassement', 'conditionnelle', 'Selon encrassement / entartrage', {}],
  ['eauSale', 'conditionnelle', 'Lorsque l’eau devient trop sale (laveuse de caisses)', {}],
  ['dechets', 'conditionnelle', 'Dès remplissage des bennes / contenants à déchets', {}],
  ['aLaDemande', 'conditionnelle', 'À la demande / au besoin', {}],
  ['autre', 'conditionnelle', 'Autre condition (à préciser)', {}],
  ['moment', 'conditionnelle', 'Moment de la liste de l’exploitation', {}], // moments personnalisés (Paramètres › Listes), consignes sans alerte
  ['changementRevendication', 'critique', 'Changement de revendication (vers une revendication supérieure de la liste)', {}], // 0.78.0-alpha.1 : suit la liste des revendications, arrivées au choix (vers)
  ['changementQualite', 'critique', 'Changement de qualité (cépage noir → blanc, taille → cuvée)', {}],
  ['perso', 'perso', 'Règle de l’exploitation', {}], // 0.78.0-alpha.1 : règle de fréquence créée par l'exploitation (db.reglesFrequence, 16ce)
];
const HYG_FREQ_JOURS = [[1, 'lundi'], [2, 'mardi'], [3, 'mercredi'], [4, 'jeudi'], [5, 'vendredi'], [6, 'samedi'], [7, 'dimanche']];
const HYG_FREQ_COLS_SOURCES = [['degorgement', 'dégorgement'], ['tirage', 'tirage'], ['mise', 'mise en flacons']];
const HYG_FREQ_VENDANGES = ['quotidien', 'milieuSemaine', 'finSemaine', 'quinzaine', 'periodique']; // option « pendant les vendanges seulement »
const HYG_FREQ_VIDE = ['periodique', 'mensuel', 'trimestriel', 'annuel']; // option « contenant vide seulement »
const HYG_FREQ_PRECISION_MAX = 120;
// 0.78.0-alpha.2 (audit F08) : limites des paramètres, contrôlées à l'enregistrement — [clé, min, max]
const HYG_FREQ_BORNES = { periodique: [['jours', 1, 3650]], rotation: [['semaines', 1, 52], ['maxSemaines', 1, 104]], mensuel: [['min', 1, 24], ['max', 1, 24]],
  apresTransfert: [['delai', 0, 30]], avantRemplissage: [['heures', 1, 720]], cols: [['cols', 100, 10000000]] };
// 0.78.0-alpha.2 (audit F05, choix validé) : une tâche échue reste jusqu'à l'entrée au journal ou sa clôture avec une raison — fenêtre de
// recherche des événements passés portée à un an (avant : 14, 60 ou 120 jours selon la fréquence, la tâche disparaissait ensuite)
const HYG_ECHUES_JOURS = 365;
const hygFreqDef = (type) => HYG_FREQS.find((x) => x[0] === type) || null;
const hygFreqTypo = (type) => (hygFreqDef(type) || [])[1] || '';
const hygFreqAlerte = (type) => hygFreqTypo(type) !== 'conditionnelle';
const hygFreqHeure = (h) => (/^([01]?\d|2[0-3]):[0-5]\d$/.test(String(h || '').trim()) ? String(h).trim().padStart(5, '0') : '');
const hygFreqHeureTxt = (h) => (h ? h.replace(':', 'h') : '');
// fréquence normalisée (paramètres bornés) ; null si le type est inconnu
function hygFreqNorm(f) {
  // 0.78.0-alpha.1 : règle de l'exploitation gardée dans « frequences » sous la forme d'un moment « freqp:<id> » (une version antérieure la
  // garde ainsi, comme une consigne, et la réécrit telle quelle quand elle corrige la ligne) ; relue ici comme une règle
  if (f && f.type === 'moment' && /^freqp:/.test(String(f.momentId || ''))) f = { type: 'perso', regleId: String(f.momentId).slice(6), nom: f.texte, precision: f.precision, aVerifier: f.aVerifier };
  if (!f || !hygFreqDef(f.type)) return null; const d = hygFreqDef(f.type)[3]; const n = (k, a, b, def) => { const v = Math.round(num(f[k] == null || f[k] === '' ? def : f[k])); return Math.min(b, Math.max(a, Number.isFinite(v) ? v : def)); };
  const o = { type: f.type };
  if (f.type === 'quotidien') o.vendanges = f.vendanges !== false; // toujours écrit : « chaque soir en vendanges » par défaut
  else if (HYG_FREQ_VENDANGES.includes(f.type) && f.vendanges) o.vendanges = true;
  if (HYG_FREQ_VIDE.includes(f.type) && f.siVide) o.siVide = true;
  if (f.type === 'periodique') o.jours = n('jours', 1, 3650, 7);
  if (f.type === 'quinzaine') { o.jour = n('jour', 0, 7, d.jour); const a = hygFreqHeure(f.debut); const b = hygFreqHeure(f.fin); if (o.jour) { if (a) o.debut = a; if (b) o.fin = b; } }
  if (f.type === 'rotation') { o.semaines = n('semaines', 1, 52, 8); o.maxSemaines = Math.max(o.semaines, n('maxSemaines', 1, 104, 13)); }
  if (f.type === 'mensuel') { o.min = n('min', 1, 24, 1); o.max = Math.max(o.min, n('max', 1, 24, 2)); }
  if (f.type === 'apresTransfert') o.delai = n('delai', 0, 30, 1);
  if (f.type === 'avantRemplissage') o.heures = n('heures', 1, 720, 24);
  if (f.type === 'cols') { o.cols = n('cols', 100, 10000000, 40000); o.source = HYG_FREQ_COLS_SOURCES.some((x) => x[0] === f.source) ? f.source : 'degorgement'; }
  if (f.type === 'moment') { o.momentId = String(f.momentId || '').slice(0, 60); o.texte = String(f.texte || '').trim().slice(0, 200); }
  if (f.type === 'apresOp') o.ops = uniq((Array.isArray(f.ops) ? f.ops : []).map((x) => String(x || '').slice(0, 60)).filter(Boolean)).slice(0, 12);
  if (f.type === 'changementRevendication') { const v = hygRevVersNorm(f.vers); if (v.length) o.vers = v; } // 0.78.0-alpha.1
  if (f.type === 'perso') { o.regleId = String(f.regleId || '').slice(0, 60); const nm = String(f.nom || '').trim().slice(0, 80); if (nm) o.nom = nm; } // 0.78.0-alpha.1
  const p = String(f.precision || '').trim().slice(0, HYG_FREQ_PRECISION_MAX); if (p) o.precision = p;
  if (f.aVerifier) o.aVerifier = true;
  return o;
}
const hygFreqVide = (type) => ({ type, ...((hygFreqDef(type) || [])[3] || {}) });
// libellé imprimé (français ; traduit par les tables)
function hygFreqLibelle(f, db) {
  const x = hygFreqNorm(f); if (!x) return (f && f.texte) || '';
  let t;
  switch (x.type) {
    case 'quotidien': t = x.vendanges ? 'Quotidien (chaque soir en vendanges)' : 'Quotidien (chaque soir)'; break;
    case 'quinzaine': { const j = (HYG_FREQ_JOURS.find((y) => y[0] === x.jour) || [])[1]; t = !j ? 'Tous les 15 jours' : x.debut && x.fin ? `Tous les 15 jours — créneau collectif : 1 ${j} sur 2, ${hygFreqHeureTxt(x.debut)}–${hygFreqHeureTxt(x.fin)}` : `Tous les 15 jours — créneau collectif : 1 ${j} sur 2`; break; }
    case 'rotation': t = x.maxSemaines === 13 ? `Toutes les ${x.semaines} semaines par zone (rotation) — au moins 1 fois par trimestre en mode dégradé` : x.maxSemaines > x.semaines ? `Toutes les ${x.semaines} semaines par zone (rotation) — au moins toutes les ${x.maxSemaines} semaines en mode dégradé` : `Toutes les ${x.semaines} semaines par zone (rotation)`; break;
    case 'mensuel': t = x.min === x.max ? `Tous les ${x.min} mois` : `Tous les ${x.min} à ${x.max} mois`; break;
    case 'periodique': t = `Tous les ${x.jours} jours`; break;
    case 'avantRemplissage': t = `Avant remplissage si le dernier passage a plus de ${x.heures} h`; break;
    case 'cols': t = `Tous les ${fmt(x.cols)} cols (${hygLib(HYG_FREQ_COLS_SOURCES, x.source)})`; break;
    case 'moment': t = x.texte || 'Moment de la liste de l’exploitation'; break;
    case 'changementRevendication': t = hygRevLibelle(x.vers); break; // 0.78.0-alpha.1 : chaîne des revendications de la liste
    case 'perso': { const r = db && typeof hygRegleDe === 'function' ? hygRegleDe(db, x.regleId) : null; t = (r && r.nom) || x.nom || 'Règle de l’exploitation'; break; }
    case 'apresOp': { const L = x.ops.map((id) => (db && typeof lbl === 'function' ? lbl(db, 'operations', id) : '') || (typeof opDef === 'function' && opDef(id) ? opDef(id).label : id)); t = L.length ? `Après chaque opération : ${L.join(', ')}` : 'Après chaque opération choisie'; break; }
    default: t = hygFreqDef(x.type)[2];
  }
  if (x.vendanges && x.type !== 'quotidien') t += ', pendant les vendanges';
  if (x.siVide) t += ', contenant vide';
  return x.precision ? `${t} (${x.precision})` : t;
}
// équivalent lisible par les versions antérieures (moments d'avant 0.77 : leurs alertes continuent là-bas)
function hygFreqLegacy(f) {
  const x = hygFreqNorm(f); if (!x) return null; const pv = x.vendanges ? { pendantVendanges: true } : {}; const sv = x.siVide ? { siVide: true } : {};
  switch (x.type) {
    case 'quotidien': return x.vendanges ? { type: 'vendangesSoir' } : { type: 'periodique', jours: 1 };
    case 'periodique': return { type: 'periodique', jours: x.jours, ...sv, ...pv };
    case 'quinzaine': return { type: 'periodique', jours: 14, ...pv };
    case 'milieuSemaine': case 'finSemaine': return { type: 'periodique', jours: 7, ...pv };
    case 'rotation': return { type: 'periodique', jours: 7 * x.semaines };
    case 'mensuel': return { type: 'periodique', jours: 30 * x.max, ...sv };
    case 'trimestriel': return { type: 'periodique', jours: 91, ...sv };
    case 'annuel': return { type: 'periodique', jours: 365, ...sv };
    case 'apresMarc': return { type: 'apresOp', ops: ['pressurage'] };
    case 'apresOp': return { type: 'apresOp', ops: x.ops.length ? x.ops : ['pressurage'] };
    case 'apresTransfert': return { type: 'vidange', delai: x.delai };
    case 'avantRemplissage': return { type: 'avantRemplissage', heures: x.heures };
    case 'avantVendanges': case 'apresVendanges': case 'avantAssemblages': case 'apresAssemblages': case 'apresTirage': case 'changementRevendication': return { type: x.type };
    case 'moment': return { type: 'texte', texte: x.texte, ...(x.momentId ? { momentId: x.momentId } : {}) };
    case 'perso': return { type: 'texte', texte: hygFreqLibelle(x).slice(0, 200), momentId: `freqp:${x.regleId}` }; // 0.78.0-alpha.1 : consigne pour une version antérieure
    default: return { type: 'texte', texte: hygFreqLibelle(x).slice(0, 200), momentId: `freq:${x.type}` };
  }
}
const hygCanonQ = (q) => (typeof canon === 'function' ? canon(q) : JSON.stringify(q));
const hygQuandSig = (Q) => (typeof hash36 === 'function' ? hash36(hygCanonQ((Array.isArray(Q) ? Q : []).filter(Boolean))) : hygCanonQ(Q));

/* ---------- reconnaissance des textes libres (conversion une fois, IA, versions antérieures) ---------- */
// → [fréquences] ; un morceau non reconnu → « Autre condition » avec le texte en précision, à vérifier
const HYG_FREQ_MOTS = [
  ['changementQualite', /(changement|chgt) (de )?qualite|noirs? (→|->|vers|en) blancs?|tailles? (→|->|vers|en) cuvee/],
  ['changementRevendication', /revendication|demeter|\bbio\b/],
  ['cols', /(\d[\d\s.]*)\s*cols/],
  ['cage', /cages?\b|remueurs?|gyropalettes?/],
  ['apresTransfert', /citerne|transferts?\b|apres (chaque )?vidange|vidange de cuve/],
  ['apresMarc', /\bmarcs?\b|remplissage (du |de |d.un )?pressoir|dechargement/],
  ['avantRemplissage', /avant (chaque )?remplissage|> ?24 ?h|plus de 24 h/],
  ['finFml', /\bfml\b|malolactique/],
  ['finPrestation', /fin de prestation|prestataire/],
  ['avantAssemblages', /avant (les )?assemblages?/],
  ['apresAssemblages', /apres (les )?assemblages?/],
  ['apresTirage', /apres (le )?tirage/],
  ['avantVendanges', /avant (les )?vendanges?/],
  ['apresVendanges', /apres (les )?vendanges?|fin de campagne|apres (la )?campagne/],
  ['rotation', /8 semaines|rotation/],
  ['quinzaine', /15 jours|quinzaine|bimensuel|1 vendredi ?(\/|sur) ?2|2 semaines/],
  ['milieuSemaine', /milieu de (la )?semaine/],
  ['finSemaine', /fin de (la )?semaine|fin des travaux de la semaine|hebdo|chaque semaine|par semaine|fois ?\/ ?sem|chaque vendredi/],
  ['mensuel', /1 a 2 mois|tous les mois|mensuel|chaque mois/],
  ['trimestriel', /trimest/],
  ['annuel', /annuel|par an\b|chaque annee/],
  ['quotidien', /chaque soir|quotidien|tous les jours|chaque jour|journee/],
  ['salissuresTenaces', /salissures? tenaces?/],
  ['salissures', /salissures?|sale\b/],
  ['encrassement', /encrassement|entartrage|tartre/],
  ['eauSale', /eau (devient )?trop sale/],
  ['dechets', /bennes?|dechets?/],
  ['aLaDemande', /demande|besoin|necessaire/],
];
function hygFreqReconnaitre(texte) {
  const out = [];
  String(texte || '').replace(/\bavant\s*(?:&|et)\s*apr[eè]s\s+((?:les?\s+)?\S+)/gi, 'avant $1 ; après $1')
    .split(/\s*(?:[;\n]|\s&\s|\s\+\s|,?\s+(?:et|ou)\s+(?=(?:à|a|après|apres|avant|en|chaque|lors|dès|des|min\.?|au moins|tous|toutes)\s)|,\s+(?=(?:après|apres|avant|en cas|dès|chaque|lors|tous|toutes)\s)|\s\/\s(?=(?:après|apres|avant|en cas|selon|dès|chaque)\s))\s*/i).map((s) => s.trim()).filter(Boolean).forEach((s) => {
    const p = typeof plier === 'function' ? plier(s) : s.toLowerCase(); let trouve = null;
    for (const [type, re] of HYG_FREQ_MOTS) { if (type === 'eauSale' || type === 'salissuresTenaces') continue; const m = re.exec(p); if (m) { trouve = [type, m]; break; } }
    if (/eau (devient )?trop sale/.test(p)) trouve = ['eauSale'];
    else if (/salissures? tenaces?/.test(p) && (!trouve || trouve[0] === 'salissures')) trouve = ['salissuresTenaces'];
    if (!trouve) { out.push({ type: 'autre', precision: s.slice(0, HYG_FREQ_PRECISION_MAX), aVerifier: true }); return; }
    const f = hygFreqVide(trouve[0]);
    if (trouve[0] === 'cols') { const v = Math.round(num(String(trouve[1][1]).replace(/[\s.]/g, ''))); if (v >= 100) f.cols = v; if (/tirage/.test(p)) f.source = 'tirage'; else if (/mise/.test(p)) f.source = 'mise'; }
    if (trouve[0] === 'quinzaine') { f.jour = /vendredi/.test(p) ? 5 : 0; const h = /(\d{1,2})\s*h\s*(\d{2})?\s*(?:-|–|a|à)\s*(\d{1,2})\s*h\s*(\d{2})?/.exec(p); if (h && f.jour) { f.debut = `${h[1].padStart(2, '0')}:${h[2] || '00'}`; f.fin = `${h[3].padStart(2, '0')}:${h[4] || '00'}`; } else { delete f.debut; delete f.fin; } }
    if (HYG_FREQ_VENDANGES.includes(trouve[0])) { if (trouve[0] === 'quotidien') f.vendanges = /vendange/.test(p); else if (/vendange/.test(p)) f.vendanges = true; }
    const n = hygFreqNorm(f); if (n) out.push(n);
    if (trouve[0] === 'changementQualite' && /revendication|demeter|\bbio\b/.test(p)) out.push({ type: 'changementRevendication' }); // « chgt qualité / revendication »
  });
  return out;
}
// moment d'avant 0.77 (ou type nouveau passé dans « quand » par l'IA ou une saisie) → fréquences
function hygFreqDepuisQuand(q) {
  if (!q || !q.type) return [];
  if (q.type === 'texte') {
    const mp = /^freqp:(.+)$/.exec(String(q.momentId || '')); // 0.78.0-alpha.1 : règle de l'exploitation (nom tel qu'écrit)
    if (mp) { const reste = String(q.texte || '').replace(/^(.*?)(?: \((.*)\))?$/, '$1'); const pr = (/ \((.*)\)$/.exec(String(q.texte || '')) || [])[1] || ''; return [hygFreqNorm({ type: 'perso', regleId: mp[1], nom: reste, ...(pr ? { precision: pr } : {}) })]; }
    const m = /^freq:([A-Za-z]+)$/.exec(String(q.momentId || '')); const def = m && hygFreqDef(m[1]);
    if (def) { const base = hygFreqVide(m[1]); const r = hygFreqReconnaitre(q.texte).find((x) => x.type === m[1]); const lib = hygFreqLibelle(r || base); const reste = String(q.texte || '').startsWith(lib) ? String(q.texte).slice(lib.length).trim().replace(/^\((.*)\)$/, '$1') : ''; return [hygFreqNorm({ ...(r || base), ...(reste ? { precision: reste } : {}), aVerifier: false })]; }
    if (q.momentId) return [hygFreqNorm({ type: 'moment', momentId: q.momentId, texte: q.texte })]; // moment de la liste de l'exploitation
    return hygFreqReconnaitre(q.texte || '');
  }
  switch (q.type) {
    case 'vendangesSoir': return [{ type: 'quotidien', vendanges: true }];
    // « tous les N jours » d'avant gardé tel quel (échéance glissante, mêmes alertes) ; les fréquences de 0.77 qui s'écrivent ainsi pour
    // les versions antérieures sont retrouvées par hygFrequences (paramètres gardés tant que le moment n'a pas changé)
    case 'periodique': return [hygFreqNorm({ type: 'periodique', jours: q.jours, siVide: q.siVide, vendanges: q.pendantVendanges })];
    case 'apresOp': { const ops = (Array.isArray(q.ops) && q.ops.length ? q.ops : ['pressurage']).filter(Boolean); return [ops.length === 1 && ops[0] === 'pressurage' ? { type: 'apresMarc' } : hygFreqNorm({ type: 'apresOp', ops })]; }
    case 'vidange': return [hygFreqNorm({ type: 'apresTransfert', delai: q.delai == null ? 1 : q.delai })];
    default: { const x = hygFreqNorm(q); return x ? [x] : []; } // moment d'avant de même nom, ou type de 0.77 (IA, saisie)
  }
}
// fréquences d'une ligne du plan : celles enregistrées tant que « quand » n'a pas été changé ailleurs, sinon relues depuis « quand »
function hygFrequences(e) {
  if (!e) return []; const Q = (Array.isArray(e.quand) ? e.quand : []).filter(Boolean);
  if (Array.isArray(e.frequences) && e.quandSig && e.quandSig === hygQuandSig(Q)) return e.frequences.map(hygFreqNorm).filter(Boolean);
  const anc = (Array.isArray(e.frequences) ? e.frequences : []).map(hygFreqNorm).filter(Boolean); const pris = new Set();
  const out = [];
  Q.forEach((q) => {
    const k = hygCanonQ(q); const i = anc.findIndex((f, j) => !pris.has(j) && hygCanonQ(hygFreqLegacy(f)) === k);
    if (i >= 0) { pris.add(i); out.push(anc[i]); } else hygFreqDepuisQuand(q).forEach((f) => out.push(f));
  });
  return out;
}
// écrit les fréquences d'une ligne (et l'équivalent pour les versions antérieures) ; → texte d'erreur ou ''
function hygFrequencesEcrire(item, F, db) {
  const L = (Array.isArray(F) ? F : []).map(hygFreqNorm).filter(Boolean).slice(0, 12)
    .map((f) => { if (f.type !== 'perso' || !db || typeof hygRegleDe !== 'function') return f; const r = hygRegleDe(db, f.regleId); return r && r.nom ? { ...f, nom: r.nom } : f; }); // 0.78.0-alpha.1 : nom de la règle gardé avec la ligne
  item.frequences = L.map((f) => (f.type === 'perso' ? { type: 'moment', momentId: `freqp:${f.regleId}`, texte: f.nom || '', ...(f.precision ? { precision: f.precision } : {}), ...(f.aVerifier ? { aVerifier: true } : {}) } : f)); // 0.78.0-alpha.1 : forme lisible là-bas
  item.quand = L.map(hygFreqLegacy).filter(Boolean); item.quandSig = hygQuandSig(item.quand); return item;
}
const hygFrequencesTexte = (e, db) => hygFrequences(e).map((f) => hygFreqLibelle(f, db)).join(' ; ');
// contrôle d'une liste saisie : → null ou { msg, champ }
function hygFrequencesControle(F, db) {
  const L = Array.isArray(F) ? F : [];
  if (!L.length) return { msg: 'Indiquez la fréquence (au moins une).', champ: 'frequences' };
  for (let i = 0; i < L.length; i += 1) {
    const f = L[i]; if (!f || !hygFreqDef(f.type)) return { msg: 'Fréquence inconnue.', champ: `frequences.${i}.type` };
    if (f.type === 'moment' && !String(f.texte || '').trim()) return { msg: 'Choisissez le moment dans la liste.', champ: `frequences.${i}.type` };
    if (f.type === 'autre' && !String(f.precision || '').trim()) return { msg: 'Précisez la condition (« Autre condition »).', champ: `frequences.${i}.precision` };
    if (f.type === 'perso' && (!f.regleId || (db && typeof hygRegleDe === 'function' && !hygRegleDe(db, f.regleId)))) return { msg: 'Choisissez une règle de fréquence de l’exploitation.', champ: `frequences.${i}.type` };
    if (f.type === 'apresOp' && !(Array.isArray(f.ops) && f.ops.filter(Boolean).length)) return { msg: 'Choisissez au moins une opération.', champ: `frequences.${i}.ops` };
    if (f.type === 'quinzaine' && ((f.debut && !hygFreqHeure(f.debut)) || (f.fin && !hygFreqHeure(f.fin)))) return { msg: 'Heure du créneau invalide (hh:mm).', champ: `frequences.${i}.debut` };
    // 0.78.0-alpha.2 (audit F08) : une valeur hors limites est signalée sous son champ (avant : corrigée sans le dire)
    for (const [k, a, b] of HYG_FREQ_BORNES[f.type] || []) {
      if (!(k in f)) continue; const v = f[k] === '' || f[k] == null ? NaN : num(f[k]);
      if (!Number.isFinite(v) || Math.round(v) !== v || v < a || v > b) return { msg: `Nombre entier attendu, de ${fmt(a)} à ${fmt(b)}.`, champ: `frequences.${i}.${k}` };
    }
    if (f.type === 'rotation' && num(f.maxSemaines) < num(f.semaines)) return { msg: 'Le mode dégradé ne peut pas être plus court que la rotation.', champ: `frequences.${i}.maxSemaines` };
    if (f.type === 'mensuel' && num(f.max) < num(f.min)) return { msg: 'Le nombre de mois « au plus tard » ne peut pas être plus petit que « au plus tôt ».', champ: `frequences.${i}.max` };
  }
  return null;
}
// conversion une fois (normalizeDb) : une ligne à fréquence en texte libre reçoit ses fréquences converties et l'empreinte de « quand » ;
// trace des textes convertis ; les lignes qui n'ont que des moments d'avant ne changent pas (relues à l'identique)
function hygFrequencesMigrer(out) {
  if (!Array.isArray(out.planNettoyage)) return; const trace = !(out.settings && out.settings.frequences077); const ch = [];
  out.planNettoyage = out.planNettoyage.map((e) => {
    if (!e || typeof e !== 'object') return e; const Q = (Array.isArray(e.quand) ? e.quand : []).filter(Boolean);
    if (Array.isArray(e.frequences) && e.quandSig === hygQuandSig(Q)) return e;
    if (!Q.some((q) => q.type === 'texte' && !q.momentId)) return e; // moments d'avant seulement : relus à l'identique, rien à écrire
    const F = hygFrequences(e);
    if (trace) Q.filter((q) => q.type === 'texte' && !q.momentId).forEach((q) => ch.push({ id: e.id, libelle: e.libelle || '', de: String(q.texte || ''), a: hygFreqReconnaitre(q.texte).map((f) => hygFreqLibelle(f)) }));
    return { ...e, frequences: F, quandSig: hygQuandSig(Q) };
  });
  if (trace && out.settings) out.settings = { ...out.settings, frequences077: { version: APP_VERSION, le: new Date().toISOString(), changements: ch.slice(0, 300) } };
}

/* ---------- qualité du contenu (changement de qualité : cépage noir → blanc, taille → cuvée) ---------- */
const HYG_QUALITE_FRAC = { cuvee: 3, taille: 2, rebeche: 1 };
// → { couleur: 1 (noirs présents) | 2 (blancs seuls) | 0, frac: rang le plus bas des fractions de pressurage connues (0 si aucune) }
function hygQualiteLots(db, R, lotIds) {
  let noir = false; let blanc = false; const rf = [];
  (lotIds || []).forEach((l) => {
    if (!R || !R.lots || !R.lots[l]) return; let c; try { c = composition(db, R, l); } catch (e) { c = null; } if (!c) return;
    Object.keys(c.cepages || {}).forEach((cp) => { if (num(c.cepages[cp]) <= 0.005 || cp === '?') return; if (typeof cepageEstBlanc === 'function' && cepageEstBlanc(db, cp)) blanc = true; else noir = true; });
    Object.keys(c.fractions || {}).forEach((fr) => { if (num(c.fractions[fr]) <= 0.005) return; const r = HYG_QUALITE_FRAC[typeof fracRole === 'function' ? fracRole(db, fr) : '']; if (r) rf.push(r); });
  });
  return { couleur: noir ? 1 : blanc ? 2 : 0, frac: rf.length ? Math.min(...rf) : 0 };
}
// changement vers une qualité supérieure ? → { de, vers } (textes) ou null
function hygQualiteChange(av, ap) {
  if (!av || !ap) return null;
  if (av.couleur === 1 && ap.couleur === 2) return { de: 'cépage noir', vers: 'cépage blanc', motif: 'couleur' };
  if (av.frac && ap.frac && ap.frac > av.frac) { const n = (r) => (r === 3 ? 'cuvée' : r === 2 ? 'taille' : 'rebêche'); return { de: n(av.frac), vers: n(ap.frac), motif: 'fraction' }; }
  return null;
}
// lots en contenant d'un état rejoué (événements des contenants, 20-engine)
// cépages des pesées d'un pressurage (couleur seulement : la taille suit la cuvée dans chaque marc)
function hygQualitePressurage(db, op) {
  let noir = false; let blanc = false;
  (op.charges || []).forEach((c) => { const a = (db.ops || []).find((x) => x.id === c.apportId) || {}; const L = typeof apportCepages === 'function' ? apportCepages(a) : [a.cepageId]; L.filter(Boolean).forEach((cp) => { if (typeof cepageEstBlanc === 'function' && cepageEstBlanc(db, cp)) blanc = true; else noir = true; }); });
  return { couleur: noir ? 1 : blanc ? 2 : 0, frac: 0 };
}

/* ---------- tâches des fréquences de 0.77 (les moments d'avant gardent leur calcul dans hygTaches) ---------- */
const hygJourSemaine = (d) => { const [y, m, j] = String(d).split('-').map(Number); const w = new Date(Date.UTC(y, m - 1, j)).getUTCDay(); return w === 0 ? 7 : w; };
const hygLundi = (d) => addDays(d, 1 - hygJourSemaine(d));
const HYG_TRANSFERTS = ['transfert', 'soutirage', 'debourbage', 'assemblage'];
const hygOpCat = (o) => (o && (o.sousType || o.type)) || '';
// 0.133.0-alpha.1 : opérations visées par une fréquence ou une règle, élargies aux opérations réunies en 0.131 (13i) :
// une règle qui cite « Stabilisation protéique » vaut aussi pour « Collage », et l'inverse (opérations saisies avant la fusion)
function hygOpsElargir(T) {
  const L = Array.isArray(T) ? T.filter(Boolean) : []; if (typeof opFusionVers !== 'function') return L;
  const out = new Set(L); L.forEach((id) => { const k = opFusionVers(id); out.add(k); opFusionDoublons(k).forEach((d) => out.add(d)); });
  return [...out];
}
const hygOpCols = (o, source) => (source === 'degorgement' ? (o.type === 'degorgement' ? num(o.nb) : 0) : o.type === 'tirage' && (source === 'mise') === (typeof estMise === 'function' && estMise(o)) ? num(o.nbBouteilles) : 0);
// 0.78.0-alpha.2 (audit F07) : dernier passage = journal, sinon « dernier passage connu » de la ligne (mise en place du plan) ;
// base des échéances : passage du journal depuis la mise en place, ou passage connu (même avant la mise en place), sinon la mise en place
function hygDernierLigne(I, k, e) {
  const L = hygDernier(I, k, e.actionId); const d = e && isoOK(e.derniere) ? e.derniere : '';
  return d && (!L || d > L.date) ? { date: d, connu: true } : L;
}
const hygBaseDe = (L, depuis) => (L && (L.connu || L.date > depuis) ? L.date : depuis);
// 0.78.0-alpha.2 (audit F02) : locaux et matériel (tuyaux, pompes) — changement de revendication ou de qualité vu aux transferts successifs
// (transfert, soutirage, débourbage, assemblage) : vin d'une revendication supérieure (ou d'une meilleure qualité) que le précédent, sans
// passage au journal entre les deux → non-conformité
function hygTransfertsTaches(ctx, e, f, c, mode) {
  const { db, t, depuis, I, push } = ctx; const k = `${c.type}:${c.id}`; const act = actionNom(db, e.actionId); const U = ctx.transferts();
  U.forEach((u, i) => {
    const p = U[i - 1]; if (!p || u.date < depuis || u.date > t || daysBetween(u.date, t) > HYG_ECHUES_JOURS) return;
    if (mode === 'revendication') {
      if (!p.qualifs.length || !u.qualifs.length || !hygRevPassage(p.qualifs, u.qualifs, f.vers) || hygFait(I, k, e.actionId, p.date, u.date)) return;
      const de = minQualif(p.qualifs); const vers = minQualif(u.qualifs);
      push(e, { cible: { type: c.type, id: c.id }, cle: `pn:${e.id}:rev:${c.id}:${u.opId}`, etat: 'nonconforme', date: u.date, opId: u.opId, revendication: { de, vers }, msg: `${c.nom} — ${qLabel(de)} puis ${qLabel(vers)} le ${fmtDate(u.date)}, sans « ${act} » au journal entre les deux.` });
    } else {
      const ch = hygQualiteChange(ctx.qualiteOp(p), ctx.qualiteOp(u)); if (!ch || hygFait(I, k, e.actionId, p.date, u.date)) return;
      push(e, { cible: { type: c.type, id: c.id }, cle: `pn:${e.id}:qual:${c.id}:${u.opId}`, etat: 'nonconforme', date: u.date, opId: u.opId, qualite: ch, msg: `${c.nom} — ${ch.de} puis ${ch.vers} le ${fmtDate(u.date)}, sans « ${act} » au journal entre les deux.` });
    }
  });
}
// ctx : { db, t, depuis, ev, I, vides, videA, jours, push, opsCamp, evDe, opsDeCont, transferts, qualiteOp } ; e : ligne ; f : fréquence ; c : cible concrète
function hygFreqTaches(ctx, e, f, c) {
  const { db, t, depuis, ev, I, vides, jours, push } = ctx; const k = `${c.type}:${c.id}`; const base = { cible: { type: c.type, id: c.id } }; const act = actionNom(db, e.actionId); const lib = f.lib || hygFreqLibelle(f, db);
  const dernier = () => hygDernierLigne(I, k, e); const base0 = (L) => hygBaseDe(L, depuis);
  // tâche par jour d'activité (14 derniers jours) : une opération du jour la crée
  const parJour = (dates, cle, msg) => uniq(dates.filter((d) => d >= depuis && d <= t && daysBetween(d, t) <= HYG_ECHUES_JOURS)).forEach((d) => { if (!hygFait(I, k, e.actionId, d, addDays(d, 1))) push(e, { ...base, cle: `pn:${e.id}:${cle}:${c.id}:${d}`, etat: d < t ? 'retard' : 'afaire', date: d, echeance: d, msg: msg(d) }); });
  switch (f.type) {
    case 'milieuSemaine': case 'finSemaine': {
      const jc = f.type === 'milieuSemaine' ? 3 : 5;
      [hygLundi(t), addDays(hygLundi(t), -7)].forEach((lun, i) => {
        const ech = addDays(lun, jc - 1); const dim = addDays(lun, 6); if (ech < depuis || t < addDays(ech, -1)) return;
        if (f.vendanges && !jours.some((d) => d >= lun && d <= dim)) return;
        if (hygFait(I, k, e.actionId, lun, dim)) return; if (i === 1 && hygFait(I, k, e.actionId, lun, t)) return;
        push(e, { ...base, cle: `pn:${e.id}:sem:${f.type}:${c.id}:${lun}`, etat: t > ech ? 'retard' : 'afaire', echeance: ech, msg: `${c.nom} — ${act} : ${lib} (échéance le ${fmtDate(ech)}).` });
      });
      break;
    }
    case 'rotation': case 'mensuel': {
      const L = dernier(); const b = base0(L);
      const ech = f.type === 'rotation' ? addDays(b, 7 * f.semaines) : maintAjout(b, { n: f.min, unite: 'mois' });
      const lim = f.type === 'rotation' ? addDays(b, 7 * f.maxSemaines) : maintAjout(b, { n: f.max, unite: 'mois' });
      if (t < addDays(ech, -1)) break;
      if (f.type === 'mensuel' && f.siVide && c.type === 'contenant' && !vides(c.id) && !(ctx.videA && ctx.videA(c.id, ech < t ? ech : t))) break; // 0.78.0-alpha.2 : vide à l'échéance
      const etat = f.type === 'rotation' ? (t > lim ? 'nonconforme' : t > ech ? 'retard' : 'afaire') : (t > lim ? 'retard' : 'afaire');
      push(e, { ...base, cle: `pn:${e.id}:${f.type}:${c.id}:${ech}`, etat, date: L ? L.date : '', echeance: etat === 'afaire' && f.type === 'mensuel' ? lim : ech,
        msg: L ? `${c.nom} — ${act} : ${lib} (dernier le ${fmtDate(L.date)}).` : `${c.nom} — ${act} : ${lib}.` });
      break;
    }
    case 'quinzaine': { // 0.78.0-alpha.2 (audit F04) : 1 jour sur 2 semaines — le jour choisi de la 2e semaine après le dernier passage
      if (!(f.jour > 0)) break; const L = dernier(); let ech;
      if (L) ech = addDays(hygLundi(L.date), 14 + f.jour - 1); else { ech = depuis; while (hygJourSemaine(ech) !== f.jour) ech = addDays(ech, 1); }
      if (t < addDays(ech, -1)) break; const ref = ech < t ? ech : t;
      if (f.vendanges && ![t, ref].some((j) => jours.some((d) => d <= j && daysBetween(d, j) <= 14))) break;
      push(e, { ...base, cle: `pn:${e.id}:qz:${c.id}:${ech}`, etat: t > ech ? 'retard' : 'afaire', date: L ? L.date : '', echeance: ech, msg: `${c.nom} — ${act} : ${lib} (échéance le ${fmtDate(ech)}).` });
      break;
    }
    case 'cage': {
      const D = (db.ops || []).filter((o) => hygOpCat(o) === 'remuage' && isoOK(o.date)).map((o) => o.date);
      parJour(D, 'cage', (d) => `${c.nom} — ${act} après le remuage du ${fmtDate(d)} (déchargement / rechargement de cage).`);
      break;
    }
    case 'apresMarc': case 'apresOp': case 'apresTransfert': {
      // équipements : leur propre usage (apresOp / apresMarc : calcul d'avant) ; locaux : toute opération du type ce jour-là
      // 0.133.0-alpha.1 : une opération réunie en 0.131 (doublon ↔ opération gardée) compte pour l'autre
      const T = hygOpsElargir(f.type === 'apresMarc' ? ['pressurage'] : f.type === 'apresTransfert' ? HYG_TRANSFERTS : f.ops);
      if (c.type === 'local') parJour((db.ops || []).filter((o) => (T.includes(o.type) || T.includes(hygOpCat(o))) && isoOK(o.date)).map((o) => o.date), `ev${f.type}`, (d) => `${c.nom} — ${act} après les opérations du ${fmtDate(d)}.`);
      else if (c.type === 'equipement' && f.type === 'apresTransfert') parJour((ev.usages[c.id] || []).filter((u) => T.includes(u.type)).map((u) => u.date), 'evtr', (d) => `${c.nom} — ${act} après l’utilisation du ${fmtDate(d)}.`);
      // 0.78.0-alpha.2 (audit F01) : contenants — opérations qui le touchent (avant : aucune tâche) ; « après chaque transfert » d'un contenant = après vidange (calcul d'avant)
      else if (c.type === 'contenant' && f.type !== 'apresTransfert') parJour(hygRegleOpsDe(ctx, T, c).filter((o) => T.includes(o.type) || T.includes(hygOpCat(o))).map((o) => o.date), `ev${f.type}`, (d) => `${c.nom} — ${act} après les opérations du ${fmtDate(d)}.`);
      break;
    }
    case 'cols': {
      const L = dernier(); const b = L ? L.date : depuis; let n = 0; let quand = '';
      (db.ops || []).filter((o) => isoOK(o.date) && o.date <= t && (L ? o.date > L.date : o.date >= b)).sort(byDate).forEach((o) => { const v = hygOpCols(o, f.source); if (v > 0) { n += v; if (!quand && n >= f.cols) quand = o.date; } });
      if (n >= f.cols * 0.9) push(e, { ...base, cle: `pn:${e.id}:cols:${c.id}:${b}`, etat: n >= f.cols ? 'retard' : 'afaire', date: L ? L.date : '', echeance: quand || '', msg: `${c.nom} — ${act} : ${fmt(n)} cols depuis le dernier passage (${lib}).` });
      break;
    }
    case 'finFml': {
      const O = ctx.opsCamp('etape').filter((o) => o.sousType === 'fin_fml' && o.date >= depuis && daysBetween(o.date, t) <= HYG_ECHUES_JOURS);
      if (c.type === 'contenant') O.forEach((o) => { const C = (ev.R.etapeConts && ev.R.etapeConts[o.id]) || []; if (!C.includes(c.id) || !(ctx.evDe ? ctx.evDe(c.id).some((x) => x.type === 'vidange' && x.date >= o.date && x.date <= t) : vides(c.id)) || hygFait(I, k, e.actionId, o.date)) return; push(e, { ...base, cle: `pn:${e.id}:fml:${c.id}:${o.id}`, etat: t > addDays(o.date, 30) ? 'retard' : 'afaire', date: o.date, opId: o.id, msg: `${c.nom} — ${act} après la fin de FML du ${fmtDate(o.date)} (contenant vidé).` }); });
      else { const o = O[O.length - 1]; if (o && t >= addDays(o.date, 3) && !hygFait(I, k, e.actionId, o.date)) push(e, { ...base, cle: `pn:${e.id}:fml:${c.id}:${o.id}`, etat: t > addDays(o.date, 30) ? 'retard' : 'afaire', date: o.date, opId: o.id, msg: `${c.nom} — ${act} après la fin de FML (dernière le ${fmtDate(o.date)}).` }); }
      break;
    }
    case 'finPrestation': {
      [...(db.chantiersTirage || []), ...(db.chantiersMise || [])].filter((x) => x && isoOK(x.dateFin) && x.dateFin >= depuis && x.dateFin <= t && daysBetween(x.dateFin, t) <= HYG_ECHUES_JOURS && (x.realisation === 'prestataire' || x.prestataireId)).forEach((x) => {
        if (hygFait(I, k, e.actionId, x.dateFin)) return; push(e, { ...base, cle: `pn:${e.id}:presta:${c.id}:${x.id}`, etat: t > addDays(x.dateFin, 2) ? 'retard' : 'afaire', date: x.dateFin, echeance: addDays(x.dateFin, 2), msg: `${c.nom} — ${act} à la fin de la prestation ${x.numero || x.nom || ''} (${fmtDate(x.dateFin)}).` });
      });
      break;
    }
    case 'changementQualite': {
      if (c.type === 'contenant') ctx.evDe(c.id).filter((x) => x.type === 'remplissage' && x.date >= depuis && x.date <= t && daysBetween(x.date, t) <= HYG_ECHUES_JOURS && (x.avantLots || []).length).forEach((x) => {
        const ch = hygQualiteChange(hygQualiteLots(db, ev.R, x.avantLots), hygQualiteLots(db, ev.R, x.lots)); if (!ch || hygFait(I, k, e.actionId, x.depuisVidange || addDays(x.date, -365), x.date)) return;
        push(e, { ...base, cle: `pn:${e.id}:qual:${c.id}:${x.opId}`, etat: 'nonconforme', date: x.date, opId: x.opId, qualite: ch, msg: `${c.nom} — ${ch.de} puis ${ch.vers} le ${fmtDate(x.date)}, sans « ${act} » au journal entre les deux.` });
      });
      if (c.type === 'equipement') { const U = (ev.usages[c.id] || []).filter((u) => u.qualite && (u.qualite.couleur || u.qualite.frac));
        U.forEach((u, i) => { const p = U[i - 1]; if (!p || u.date < depuis || u.date > t || daysBetween(u.date, t) > HYG_ECHUES_JOURS) return; const ch = hygQualiteChange(p.qualite, u.qualite); if (!ch || hygFait(I, k, e.actionId, p.date, u.date)) return;
          push(e, { ...base, cle: `pn:${e.id}:qual:${c.id}:${u.opId}`, etat: 'nonconforme', date: u.date, opId: u.opId, qualite: ch, msg: `${c.nom} — ${ch.de} puis ${ch.vers} le ${fmtDate(u.date)}, sans « ${act} » au journal entre les deux.` }); }); }
      if (c.type === 'local') hygTransfertsTaches(ctx, e, f, c, 'qualite'); // 0.78.0-alpha.2 (audit F02, choix validé « par les transferts »)
      break;
    }
    case 'changementRevendication': if (c.type === 'local') hygTransfertsTaches(ctx, e, f, c, 'revendication'); break; // 0.78.0-alpha.2 (audit F02) ; contenants, équipements : calcul d'avant (16c)
    case 'regleJours': { // 0.78.0-alpha.1 (règle de l'exploitation) : certains jours de la semaine
      const D = []; for (let i = 0; i <= 14; i += 1) { const d = addDays(t, -i); if (d >= depuis && (f.jours || []).includes(hygJourSemaine(d))) D.push(d); }
      parJour(D, 'rj', (d) => `${c.nom} — ${act} : ${lib} (le ${fmtDate(d)}).`);
      break;
    }
    case 'regleOps': { // 0.78.0-alpha.1 (règle de l'exploitation) : après N opérations choisies, comptées depuis le dernier passage
      const n = Math.max(1, Math.round(num(f.n) || 1)); const L = dernier(); const b = base0(L);
      const O = hygRegleOpsDe(ctx, f.ops, c).filter((o) => o.date <= t && (L && (L.connu || L.date >= depuis) ? o.date > L.date : o.date >= b));
      if (O.length >= n) { const o = O[n - 1]; push(e, { ...base, cle: `pn:${e.id}:rop:${c.id}:${o.id}`, etat: t > o.date ? 'retard' : 'afaire', date: L ? L.date : '', echeance: o.date, opId: o.id, msg: `${c.nom} — ${act} : ${lib} (${O.length} opération(s) depuis le dernier passage, échéance le ${fmtDate(o.date)}).` }); }
      break;
    }
    default: break;
  }
}
// moment d'avant équivalent pour le calcul des tâches (null : calcul propre à 0.77, ou consigne sans alerte)
function hygFreqMoment(f) {
  if (!hygFreqAlerte(f.type)) return null;
  switch (f.type) {
    case 'milieuSemaine': case 'finSemaine': case 'rotation': case 'mensuel': case 'cage': case 'cols': case 'finFml': case 'finPrestation': case 'changementQualite': case 'perso': case 'regleJours': case 'regleOps': return null;
    case 'regleUtilisation': case 'regleControleNC': case 'regleMaintenance': case 'regleAllergene': case 'regleCouleur': case 'regleNemeJour': case 'regleJourMois': return null; // 0.80.0-alpha.1 (16cg)
    case 'changementRevendication': return { type: 'changementRevendication', ...(f.vers && f.vers.length ? { vers: f.vers } : {}) }; // 0.78.0-alpha.1 : arrivées choisies
    case 'apresOp': return { ...hygFreqLegacy(f) };
    case 'quinzaine': if (f.jour > 0) return null; // 0.78.0-alpha.2 (audit F04) : jour choisi = calcul propre (hygFreqTaches), sinon tous les 14 jours (suite)
    default: { const q = hygFreqLegacy(f); if (!q || q.type === 'texte') return null; return q.type === 'periodique' && (f.type !== 'periodique' || f.lib) ? { ...q, lib: f.lib || hygFreqLibelle(f) } : q; }
  }
}
// équipements : qualité de ce qui y est passé (cépages des pesées d'un pressurage ; lots des opérations qui le nomment)
function hygUsagesQualite(db, R, U) {
  Object.keys(U).forEach((eid) => (U[eid] || []).forEach((u) => {
    const op = (db.ops || []).find((o) => o.id === u.opId); if (!op) return;
    if (op.type === 'pressurage') u.qualite = hygQualitePressurage(db, op);
    else { const L = R.opsByLot ? Object.keys(R.opsByLot).filter((l) => R.opsByLot[l].includes(op.id)) : []; u.qualite = hygQualiteLots(db, R, L); }
  }));
  return U;
}

/* ---------- encadrés imprimés d'une ligne du plan (0.77.0-alpha.1, choix validé) ---------- */
// [type, titre par défaut, ton] : BIO / DEMETER (bleu), sécurité chimique et interdiction stricte (rouge) — couleurs de la charte à l'impression
const PLAN_ENCADRES = [['bio', 'BIO / DEMETER & SÉCURITÉ', 'info'], ['securite', 'SÉCURITÉ CHIMIQUE', 'bad'], ['interdiction', 'INTERDICTION STRICTE', 'bad']];
const PLAN_ENCADRES_MAX = 4;
function planEncadresNorm(L) {
  return (Array.isArray(L) ? L : []).map((x) => ({ type: PLAN_ENCADRES.some((y) => y[0] === (x && x.type)) ? x.type : 'securite', titre: String((x && x.titre) || '').trim().slice(0, 60), texte: String((x && x.texte) || '').trim().slice(0, 400) }))
    .filter((x) => x.texte).map((x) => (x.titre ? x : { type: x.type, texte: x.texte })).slice(0, PLAN_ENCADRES_MAX);
}
// 0.78.0-alpha.1 (choix validé) : titre par défaut de l'encadré « bio » = revendications au-dessus de la première de la liste
const planEncadreTitre = (x) => (x && x.titre) || ((x && x.type) === 'bio' && typeof hygRevEncadreTitre === 'function' ? hygRevEncadreTitre() : (PLAN_ENCADRES.find((y) => y[0] === (x && x.type)) || PLAN_ENCADRES[1])[1]);

/* ---------- propositions de l'IA (plan générique, plan d'après vos documents) ---------- */
// 0.78.0-alpha.1 : chaque fréquence envoyée avec ses paramètres (« rotation (semaines, maxSemaines) »), les identifiants des opérations
// et des revendications, les règles de fréquence de la cave (« perso:<id> », à préférer quand l'une convient) ; la réponse donne les
// paramètres dans l'élément de « quand » (IA_HYG_QUAND_ITEM) — avant, seul le nombre de jours passait, les autres valeurs étaient celles
// par défaut
const HYG_FREQ_IA_PARAMS = { quotidien: 'vendanges : false = chaque soir toute l’année', milieuSemaine: 'vendanges', finSemaine: 'vendanges', quinzaine: 'jour 1 = lundi … 7 = dimanche, 0 = sans jour fixe ; debut, fin hh:mm ; vendanges',
  rotation: 'semaines ; maxSemaines = au plus en mode dégradé', mensuel: 'min, max en mois ; siVide', trimestriel: 'siVide', annuel: 'siVide', periodique: 'jours ; siVide ; vendanges',
  apresTransfert: 'delai = jours avant le retard', avantRemplissage: 'heures', cols: 'cols ; source : degorgement | tirage | mise', apresOp: 'ops = identifiants des opérations', changementRevendication: 'vers = identifiants des revendications d’arrivée qui comptent (vide = toute revendication supérieure)' };
const IA_HYG_QUAND_ITEM = { type: 'object', toutOuRien: true, required: ['type'], properties: { type: { type: 'string', maxLength: 80 },
  jours: { type: 'integer', nullable: true, minimum: 1, maximum: 3650 }, semaines: { type: 'integer', nullable: true, minimum: 1, maximum: 52 }, maxSemaines: { type: 'integer', nullable: true, minimum: 1, maximum: 104 },
  min: { type: 'integer', nullable: true, minimum: 1, maximum: 24 }, max: { type: 'integer', nullable: true, minimum: 1, maximum: 24 }, delai: { type: 'integer', nullable: true, minimum: 0, maximum: 30 }, heures: { type: 'integer', nullable: true, minimum: 1, maximum: 720 },
  cols: { type: 'integer', nullable: true, minimum: 100, maximum: 10000000 }, source: { type: 'string', nullable: true, maxLength: 20 }, ops: { type: 'array', nullable: true, maxItems: 12, items: { type: 'string', maxLength: 60 } },
  jour: { type: 'integer', nullable: true, minimum: 0, maximum: 7 }, debut: { type: 'string', nullable: true, maxLength: 5 }, fin: { type: 'string', nullable: true, maxLength: 5 },
  vers: { type: 'array', nullable: true, maxItems: 10, items: { type: 'string', maxLength: 60 } }, vendanges: { type: 'boolean', nullable: true }, siVide: { type: 'boolean', nullable: true }, texte: { type: 'string', nullable: true, maxLength: 200 } } };
function hygFreqsIaTexte(D) {
  const T = HYG_FREQ_TYPOS.map(([ty, tl]) => `${tl} : ${HYG_FREQS.filter((x) => x[1] === ty && x[0] !== 'moment').map((x) => `${x[0]}${HYG_FREQ_IA_PARAMS[x[0]] ? ` (${HYG_FREQ_IA_PARAMS[x[0]]})` : ''} = ${x[0] === 'changementRevendication' && typeof hygRevLibelle === 'function' ? hygRevLibelle() : x[2]}`).join(' ; ')}`);
  T.push('texte = autre moment (texte court, converti) ; pour toute fréquence, « texte » = précision imprimée entre parenthèses (horaire, condition), jamais une autre fréquence ; une ligne peut avoir plusieurs moments (l’un ou l’autre)');
  const O = D && Array.isArray(D.operations) ? D.operations : []; if (O.length) T.push(`Opérations (ops) : ${O.map((o) => `${o.id} = ${o.label}`).join(' ; ')}`);
  const Q = D && Array.isArray(D.revendicationsListe) ? D.revendicationsListe : []; if (Q.length) T.push(`Revendications (vers, de la plus basse à la plus haute) : ${Q.map((q) => `${q.id} = ${q.label}`).join(' ; ')}`);
  const R = D && Array.isArray(D.regles) ? D.regles : [];
  if (R.length) T.push(`Règles de fréquence de la cave (à préférer quand l’une correspond ; quand.type = « perso:<identifiant> ») : ${R.map((r) => `perso:${r.id} = ${r.nom} (${r.phrase})`).join(' ; ')}`);
  return T.join('\n');
}
// élément de « quand » proposé → fréquence structurée (paramètres repris, bornés ; opérations et revendications inconnues écartées) ;
// D = données envoyées (opérations, règles de la cave) ; RG = règles proposées dans la même réponse ({ code, ok, existantId, spec })
function hygFreqDepuisIa(q, D, RG) {
  if (!q || !q.type) return []; const ty = String(q.type).trim(); const t = iarTxt(q.texte, ty === 'texte' ? 200 : HYG_FREQ_PRECISION_MAX); const pr = t ? { precision: t } : {};
  if (ty.startsWith('perso:')) { const r = (D && D.regles || []).find((x) => x.id === ty.slice(6)); return r ? [{ type: 'perso', regleId: r.id, nom: r.nom, ...pr }] : []; }
  if (/^R\d{1,3}$/i.test(ty)) { const r = (RG || []).find((x) => x.code === ty.toUpperCase()); return r && (r.ok || r.existantId) ? [{ type: 'perso', regleId: r.existantId || `@${r.code}`, nom: r.spec.nom, ...pr }] : []; }
  if (ty === 'texte') return t ? hygFreqReconnaitre(t).map((f) => ({ ...f, aVerifier: undefined })).map(hygFreqNorm).filter(Boolean) : [];
  if (hygFreqDef(ty) && ty !== 'moment' && ty !== 'perso') {
    const o = { ...hygFreqVide(ty), ...pr }; ['jours', 'semaines', 'maxSemaines', 'min', 'max', 'delai', 'heures', 'cols', 'jour', 'debut', 'fin', 'source'].forEach((k) => { if (q[k] != null && q[k] !== '') o[k] = q[k]; });
    if (typeof q.vendanges === 'boolean') o.vendanges = q.vendanges; if (q.siVide === true) o.siVide = true;
    const opsOk = (D && Array.isArray(D.operations) ? D.operations : []).map((x) => x.id);
    if (ty === 'apresOp' && Array.isArray(q.ops)) { const L = q.ops.filter((x) => !opsOk.length || opsOk.includes(x)); if (L.length) o.ops = L; }
    if (ty === 'changementRevendication' && Array.isArray(q.vers)) { const L = q.vers.filter((x) => qConnu(x)); if (L.length) o.vers = L; }
    if (ty === 'quinzaine' && !(o.jour > 0)) { delete o.debut; delete o.fin; }
    const n = hygFreqNorm(o); return n ? [n] : [];
  }
  return HYG_QUAND.some((y) => y[0] === ty) ? hygFreqDepuisQuand({ ...q, type: ty }) : [];
}
// « quand » proposé → fréquences structurées (passées à planEntreeSave dans « frequences »)
function hygFreqsDepuisIa(Q, D, RG) { return (Array.isArray(Q) ? Q : []).flatMap((q) => hygFreqDepuisIa(q, D, RG)).slice(0, 12); }
