/* ============ RÉCEPTION DE FLACONS, SORTIES ET INVENTAIRE DES LOTS FINIS (0.105.0-alpha.1) ============
   Demande de l'exploitation (13/12/2026) : « dans la réception de vin, en achat ou vin reçu d'un partenaire, il est inscrit bouteilles sur
   lattes ; mais ce peut être des vins remués ou dégorgés, et d'autres formats de flacons ». Choix validés :
   - états proposés : sur lattes, sur pointes (remués), dégorgés (effervescents), mis en flacons (vins tranquilles et doux) — les dégorgés et
     les mis deviennent aussitôt un LOT FINI (habillage, cartons, DRM des flacons finis) ;
   - saisie « une ligne = format + état » : op.flacons = [{ format, nb, L, etat }] (une réception = un lot ; les lignes sur lattes ou sur
     pointes restent dans le lot (R.tir, tas par format et par stade), les lignes dégorgées ou mises forment le lot fini op.lotFiniId) ;
   - formats selon l'état : formats de tirage (quart → nabuchodonosor) sur lattes, sur pointes et dégorgés ; formats et conditionnements de
     la mise (bag-in-box, fûts, kegs, ceux de l'exploitation) pour les vins mis en flacons ;
   - sorties (casse, prélèvement, vente ou cession, destruction) et inventaire étendus aux lots finis : opération « casse » avec op.finiId
     (jamais sourceLotId, qu'une version antérieure retirerait des flacons sur lattes), excédent d'inventaire = op.inventaire.ajoutNb.
   Rétrocompatibilité : op.nbBouteilles = flacons sur lattes et sur pointes (une version antérieure les remet sur lattes comme avant), le lot
   fini est une donnée gardée (elle le voit et l'habille) ; une sortie d'un lot fini est ignorée par une version antérieure (gardée).
   Le moteur ne dépend d'aucune fonction de l'interface. */

const RECEPTION_ETATS = [
  { id: 'lattes', label: 'Sur lattes (tirés)', court: 'Sur lattes' },
  { id: 'pointes', label: 'Sur pointes (remués)', court: 'Sur pointes' },
  { id: 'degorges', label: 'Dégorgés', court: 'Dégorgés', fini: true },
  { id: 'mis', label: 'Mis en flacons (vins tranquilles et doux)', court: 'Mis en flacons', fini: true, mise: true },
];
const RECEPTION_LIGNES_MAX = 20;
const receptionEtat = (id) => RECEPTION_ETATS.find((x) => x.id === id) || null;
const receptionEtatFini = (id) => !!(receptionEtat(id) || {}).fini;

// formats proposés pour un état : formats de tirage (sur lattes, sur pointes, dégorgés), formats et conditionnements de la mise (mis)
function receptionFormatsPour(db, etat, garder) {
  if (etat === 'mis') return conditionnementsOptions(db, garder).map((c) => ({ id: c.id, label: c.label, L: c.L, ...(c.perso ? { perso: true } : {}) }));
  return TIRAGE_FORMATS.filter((t) => (!t.mise && !t.genre) || t.id === garder).map((t) => ({ id: t.id, label: t.label, L: t.L }));
}

// lignes d'une réception (opération enregistrée) : op.flacons, sinon une réception d'avant 0.105 (nbBouteilles sur lattes, format inconnu)
function receptionFlacons(op) {
  if (!op) return [];
  if (Array.isArray(op.flacons) && op.flacons.length) return op.flacons.filter((x) => x && num(x.nb) > 0).map((x) => ({ format: x.format || '', nb: num(x.nb), L: num(x.L) || (tirageFormat(x.format) || {}).L || 0.75, etat: receptionEtat(x.etat) ? x.etat : 'lattes', ...(x.place ? { place: x.place } : {}), ...(x.placeFini ? { placeFini: x.placeFini } : {}), ...(x.rangement && x.rangement.mode ? { rangement: x.rangement } : {}) })); // 0.148.0-alpha.1 : emplacement et rangement par ligne
  return num(op.nbBouteilles) > 0 ? [{ format: '', nb: num(op.nbBouteilles), L: 0.75, etat: 'lattes', ancien: true }] : [];
}
const receptionSurLattes = (L) => (L || []).filter((x) => !receptionEtatFini(x.etat));
const receptionFinis = (L) => (L || []).filter((x) => receptionEtatFini(x.etat));
const receptionVolL = (L) => sum(L || [], (x) => num(x.nb) * num(x.L));
const receptionNb = (L) => sum(L || [], (x) => num(x.nb));
// nature du lot fini d'une réception : 'degorges' | 'mis' | ''
const receptionFiniEtat = (L) => { const F = receptionFinis(L); return F.length ? F[0].etat : ''; };

// lignes saisies → lignes gardées : [{ format, nb, L, etat }] | { msg, champ: 'flacons' | 'flacons.<i>.format|nb|etat' }
function receptionFlaconsNorm(db, lignes) {
  const out = []; const L0 = Array.isArray(lignes) ? lignes : [];
  for (let i = 0; i < L0.length; i += 1) {
    const x = L0[i] || {}; if (!x.format && !String(x.nb == null ? '' : x.nb).trim()) continue; const ch = `flacons.${i}`;
    if (!receptionEtat(x.etat)) return { msg: 'Choisissez l’état des flacons.', champ: `${ch}.etat` };
    const fm = receptionFormatsPour(db, x.etat, x.etat === 'mis' ? x.format : undefined).find((f) => f.id === x.format); if (!fm) return { msg: x.etat === 'mis' ? 'Choisissez un format ou un conditionnement de la mise.' : 'Choisissez un format de flacon.', champ: `${ch}.format` }; // un conditionnement de la mise masqué depuis reste accepté pour une mise ; jamais un format de mise sur lattes
    const n = num(x.nb); if (!hasNum(x.nb) || !(n > 0) || Math.round(n) !== n) return { msg: 'Indiquez le nombre de flacons (nombre entier).', champ: `${ch}.nb` };
    if (out.some((y) => y.format === x.format && y.etat === x.etat)) return { msg: 'Ce format et cet état sont déjà sur une autre ligne : additionnez-les.', champ: `${ch}.format` };
    const rg = receptionLigneRang(db, x, ch, n); if (rg.msg) return rg; // 0.148.0-alpha.1 : emplacement et rangement de la ligne
    const pf = receptionLignePlaceFini(db, x, ch); if (pf.msg) return pf; // 0.196.0-alpha.1 : flacons dégorgés ou mis
    out.push({ format: x.format, nb: n, L: num(fm.L) || 0.75, etat: x.etat, ...rg, ...pf });
  }
  if (!out.length) return { msg: 'Indiquez au moins une ligne de flacons (format, nombre, état).', champ: 'flacons' };
  if (out.length > RECEPTION_LIGNES_MAX) return { msg: `Au plus ${RECEPTION_LIGNES_MAX} lignes par réception.`, champ: 'flacons' };
  const F = receptionFinis(out); if (F.some((x) => x.etat === 'degorges') && F.some((x) => x.etat === 'mis')) return { msg: 'Une même réception ne mêle pas des flacons dégorgés et des vins mis en flacons : saisissez deux réceptions.', champ: `flacons.${L0.findIndex((x) => x && x.etat === 'mis')}.etat` };
  if (F.some((x) => x.etat === 'mis') && receptionSurLattes(out).length) return { msg: 'Des vins mis en flacons ne se reçoivent pas avec des flacons sur lattes ou sur pointes : saisissez deux réceptions.', champ: `flacons.${L0.findIndex((x) => x && x.etat === 'mis')}.etat` };
  return { flacons: out };
}
// contrôle d'une réception corrigée : le lot fini garde au moins les flacons déjà habillés, sortis ou remis en cercle
function receptionFiniControle(db, old, flacons) {
  if (!old || !old.lotFiniId) return null; const f = finiDe(db, old.lotFiniId); if (!f) return null;
  const propres = num(f.nb) - sum(finiApports(db, f.id), (a) => transvasageNbApres(a)); const utilises = Math.max(0, propres - habSolde(db, { type: 'fini', id: f.id })); const n = receptionNb(receptionFinis(flacons)); // utilisés = habillés + remis en cercle + sortis − ajoutés à l'inventaire
  if (utilises > 0 && n < utilises) return { msg: `${fmt(utilises)} flacon(s) du lot fini « ${f.code || ''} » sont déjà habillés, sortis ou remis en cercle : la réception doit en garder au moins autant.`, champ: 'flacons' };
  return null;
}
// champs lus par les versions antérieures : flacons sur lattes et sur pointes (le lot fini est une donnée à part)
const receptionCompat = (L) => ({ nbBouteilles: receptionNb(receptionSurLattes(L)) });
// stade du lot créé par une réception de flacons
function receptionStadeLot(db, L) {
  const S = receptionSurLattes(L); if (S.some((x) => x.etat === 'lattes')) return stadeRole(db, 'tirage') || 'tire';
  if (S.length) return btStadePointes(db) || stadeRole(db, 'tirage') || 'tire';
  const e = receptionFiniEtat(L); return e === 'mis' ? stadeRole(db, 'mise') || 'en_bouteille' : stadeRole(db, 'degorgement') || 'degorge';
}
// stade d'une ligne sur lattes ou sur pointes (tas du rejeu)
const receptionStadeLigne = (db, etat) => (etat === 'pointes' ? btStadePointes(db) || stadeRole(db, 'tirage') || 'tire' : stadeRole(db, 'tirage') || 'tire');
const receptionTypeLot = (L) => (receptionFiniEtat(L) === 'mis' && !receptionSurLattes(L).length ? 'mise_bouteille' : 'cuvee_tirage');
// résumé en clair : « 600 Bouteille (75 cL) sur lattes · 60 Magnum (1,5 L) dégorgés »
const receptionTexte = (L) => (L || []).map((x) => `${fmt(x.nb)} ${x.format ? btFormatNom(x.format) : 'flacons'} · ${(receptionEtat(x.etat) || {}).court || ''}`.trim()).join(' ; ');
// état du formulaire d'une réception enregistrée
const receptionVersForm = (op) => receptionFlacons(op).map((x) => ({ format: x.format || 'bouteille', nb: String(x.nb), etat: x.etat, ...(x.place ? { place: x.place } : {}), ...(x.placeFini ? { placeFini: x.placeFini } : {}), ...(x.rangement ? { rangement: btRangementVersForm(x.rangement) } : {}) })); // 0.148.0-alpha.1 : emplacement et rangement de la ligne

/* ---------- lots finis : sorties, excédents d'inventaire, flacons encore disponibles ---------- */
const finiDe = (db, id) => (db && Array.isArray(db.lotsFinis) ? db.lotsFinis.find((f) => f && f.id === id) : null) || null;
const opFiniSortie = (op) => !!(op && op.type === 'casse' && op.finiId);
const finiAjout = (op) => (opFiniSortie(op) && op.inventaire && num(op.inventaire.ajoutNb) > 0 ? Math.round(num(op.inventaire.ajoutNb)) : 0);
// 0.165.0-alpha.1 : une sortie de flacons habillés ou en carton (op.habId) ne touche pas les flacons nus du lot fini ; o.tous : toutes
// flacons sortis (casse, prélèvement, vente, destruction, manquant d'inventaire) et ajoutés (excédent) d'un lot fini, jusqu'à une date
function finiMouvements(db, finiId, o) {
  const x = o || {}; let sortis = 0; let ajoutes = 0;
  (db.ops || []).forEach((op) => { if (!opFiniSortie(op) || op.finiId !== finiId || op.id === x.sauf || (op.habId && !x.tous) || (x.date && op.date > x.date)) return; sortis += Math.max(0, Math.round(num(op.nb))); ajoutes += finiAjout(op); });
  return { sortis, ajoutes, net: ajoutes - sortis };
}
// flacons d'un lot fini encore là et non habillés (à une date, sans une opération) : disponibles pour une sortie ou un inventaire
function finiStock(db, finiId, o) {
  const f = finiDe(db, finiId); const x = o || {}; if (!f || (x.date && f.date > x.date)) return 0;
  return habStock(db, { type: 'fini', id: finiId }, { date: x.date || '', sauf: x.sauf }); // 0.165.0-alpha.1 : stock physique (16jza), mises en carton directes comprises
}
// lots finis proposés à une sortie à une date (flacons disponibles, plus celui déjà choisi)
function finisSortieProposes(db, date, garder, sauf) {
  return (db.lotsFinis || []).filter((f) => f && f.id && (!date || !f.date || f.date <= date)).map((f) => ({ id: f.id, code: f.code || '', nb: habDispo(db, { type: 'fini', id: f.id }, { date, sauf }), mise: !!f.mise }))
    .filter((x) => x.nb > 0 || x.id === garder).sort((a, b) => frCompareNum(a.code, b.code));
}
// contrôle d'une sortie d'un lot fini à la saisie : message ou null
function finiSortieControle(db, spec, oldId) {
  if (spec.habId) return habSortieControle(db, spec, oldId); // 0.165.0-alpha.1 : flacons habillés ou en carton
  const f = finiDe(db, spec.finiId); if (!f) return { msg: 'Lot fini introuvable.', champ: 'finiId' };
  if (spec.date && f.date && spec.date < f.date) return { msg: 'Ce lot fini n’existe pas encore à cette date.', champ: 'date' };
  const inv = !!(spec.inventaire && spec.inventaire.bouteilles); const d = inv ? finiStock(db, f.id, { date: spec.date, sauf: oldId }) : habDispo(db, { type: 'fini', id: f.id }, { date: spec.date, sauf: oldId }); const n = Math.round(num(spec.nb));
  if (n > d + 1e-9) return { msg: `Seulement ${fmt(d)} flacon(s) disponible(s) non habillé(s) dans « ${f.code || ''} » à cette date.`, champ: 'nb' };
  return null;
}
const finiContenance = (f) => num(f && f.volBouteilleL) || num(((f && f.formats) || [])[0] && f.formats[0].L) || 0.75;
// volume (L) des flacons d'un lot fini pour un format (à défaut : contenance moyenne)
const finiVolFormat = (f, format) => { const x = ((f && f.formats) || []).find((y) => y && y.format === format); return num(x && x.L) || (format && (tirageFormat(format) || {}).L) || finiContenance(f); };

/* ---------- inventaire des flacons : lignes des lots finis ---------- */
const finiInventaireCle = (finiId) => `fini|${finiId}`;
function finiInventaireLignes(db, R, o) {
  const lots = o && Array.isArray(o.lotIds) && o.lotIds.length ? new Set(o.lotIds) : null; const D = R && R.upTo ? R.upTo : '';
  return (db.lotsFinis || []).filter((f) => f && f.id && (!lots || lots.has(f.id) || lots.has(f.sourceLotId)) && (!D || !f.date || f.date <= D)).map((f) => {
    const n = finiStock(db, f.id, { date: D }); const F = (f.formats || []).filter((x) => x && x.format);
    return { fini: true, finiId: f.id, lotId: f.sourceLotId || '', format: F.length === 1 ? F[0].format : '', stade: f.mise ? stadeRole(db, 'mise') || 'en_bouteille' : stadeRole(db, 'degorgement') || 'degorge', place: '', cle: finiInventaireCle(f.id), code: f.code || '', chemin: '', attendu: n, mise: !!f.mise };
  }).filter((x) => x.attendu > 0).sort((a, b) => frCompareNum(a.code, b.code));
}

/* ---------- DRM : volumes des flacons finis reçus, sortis, ajoutés à l'inventaire ---------- */
// lignes { lotId (lot du produit), L (litres, signé) } jusqu'au jour D
function receptionFinisDrm(db, D) {
  const out = [];
  (db.ops || []).forEach((o) => { if (!o || !o.date || o.date > D) return;
    if (o.type === 'reprise' && !estRemise(o) && o.lotFiniId) { const v = receptionVolL(receptionFinis(receptionFlacons(o))); if (v > 0) out.push({ lotId: o.lotId, L: v }); }
    if (opFiniSortie(o)) { const f = finiDe(db, o.finiId); if (!f) return; const Lb = finiVolFormat(f, o.format); const v = (finiAjout(o) - Math.max(0, Math.round(num(o.nb)))) * Lb; if (v) out.push({ lotId: f.sourceLotId, L: v }); } });
  return out;
}
