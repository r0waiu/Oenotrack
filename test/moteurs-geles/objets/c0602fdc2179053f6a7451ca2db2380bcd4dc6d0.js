/* ============ RECHERCHE DU CHOIX « ＋ OPÉRATION » (0.198.0-alpha.1, audit E-M2) ============
   « ＋ Opération » est l'entrée principale de l'application : sa recherche ne répond plus « Aucune opération » à dégorgement, remuage,
   pesée, habillage, nettoyage… Les saisies qui se font dans un autre module sont proposées avec leur page (un clic y mène), selon les
   modules affichés et les droits d'écriture. Mots usuels (« ouiller », « soufre »), « SO2 » = « SO₂ », accents et majuscules ignorés ; une
   opération trouvée par son nom passe avant celle dont seule l'aide contient le mot. Rien dans la base. */
const opRechNorm = (s) => norm(s).replace(/[₀-₉]/g, (c) => String(c.charCodeAt(0) - 0x2080)).replace(/œ/g, 'oe').replace(/[’']/g, ' ').replace(/\s+/g, ' ').trim();
// mots usuels d'une opération du catalogue, absents de son nom
const OPS_MOTS = {
  sulfitage: 'SO2 soufre soufrer sulfiter sulfite métabisulfite bisulfite', ouillage: 'ouiller remplir compléter', soutirage: 'soutirer', transfert: 'transférer pomper relogement', entonnage: 'entonner barrique fût',
  collage: 'coller colle bentonite', filtration: 'filtrer', centrifugation: 'centrifuger', levurage: 'levurer levures', assemblage: 'assembler coupage', jaugeage: 'jauger volume mesuré inventaire', suivi: 'densité température relevé',
  remontage: 'remonter', pigeage: 'piger', delestage: 'délester', batonnage: 'bâtonner', enrichissement: 'chaptalisation chaptaliser sucre MCR', acidification: 'acidifier acide tartrique', ensemencement_fml: 'bactéries malo FML',
  entree_vin: 'achat vin reçu', entree_mout: 'achat moûts reçus', sortie: 'vente citerne DAE', echantillon: 'échantillonner', perte: 'fuite', debourbage: 'débourber bourbes', nutrition: 'azote DAP', inertage: 'inerter', degustation: 'déguster goûter',
  repli_revendication: 'déclasser déclassement', remuage: 'remuer', degorgement: 'dégorger', tirage: 'tirer', preparation: 'pied de cuve', transvasage: 'transvaser', casse_lattes: 'flacons cassés', filtration_bourbes: 'filtrer', vente_raisins: 'vendre raisin vendu kilo négoce coopérative acheteur',
};
// saisies hors du catalogue des opérations : [id, libellé, module, page (identifiant), nom affiché de la page, mots usuels, condition]
const SAISIES_AILLEURS = [
  ['pesee', 'Pesée de vendange', 'pressoir', 'pesees', 'Pesées', 'peser poids raisins apport vendange bascule'],
  ['pressurage', 'Pressurage', 'pressoir', 'marcs', 'Pressurages', 'presser pressoir marc'],
  ['encuvage', 'Encuvage de la vendange', 'pressoir', 'rouges', 'Encuvage & écoulage', 'encuver cuvage vendange rouge', (db) => profilVeutRouge(db)],
  ['analyse', 'Analyse', 'analyses', 'saisies', 'Saisies d’analyses', 'analyser laboratoire bulletin résultats pH TAV acidité'],
  ['echantillon_labo', 'Échantillon pour le laboratoire', 'analyses', 'echantillons', 'Échantillons', 'prélèvement étiquette'],
  ['arrivage', 'Arrivage d’intrant', 'intrants', 'stocks', 'Stocks & arrivages', 'réception livraison achat produit œnologique bon de livraison'],
  ['inventaire_cave', 'Inventaire de cave', 'cuverie', '', '', 'compter volumes cuves'],
  ['inventaire_flacons', 'Inventaire des flacons', 'cave', 'bouteilles', 'Flacons', 'compter bouteilles'],
  ['inventaire_intrants', 'Inventaire des intrants', 'intrants', 'stocks', 'Stocks & arrivages', 'régularisation stock compter'],
  ['nettoyage', 'Nettoyage, désinfection', 'hygiene', 'journal', 'Journal d’hygiène', 'hygiène nettoyer laver lavage rinçage rincer désinfecter détartrage méchage vapeur'],
  ['maintenance', 'Intervention de maintenance', 'equipements', 'maintenance', 'Maintenance', 'panne réparation entretien vérification'],
  ['habillage', 'Habillage', 'degorgement', 'habillage', 'Habillage & expédition', 'habiller étiquetage étiqueter étiquettes muselet coiffe'],
  ['carton', 'Mise en carton', 'degorgement', 'habillage', 'Habillage & expédition', 'cartons palette expédition vente bouteilles'],
  ['mise', 'Mise en flacons', 'mise', 'mettre', 'Mettre', 'embouteillage embouteiller mise en bouteille conditionnement bag-in-box'],
  ['habillage_mise', 'Habillage', 'mise', 'habillage', 'Habillage & cartons', 'habiller étiquetage étiqueter étiquettes capsule'],
  ['carton_mise', 'Mise en carton', 'mise', 'habillage', 'Habillage & cartons', 'cartons palette expédition vente bouteilles'],
];
// page où se saisit une opération du catalogue qui n'est pas dans « Opérations & Assemblages »
const OP_PAGES_SAISIE = { tirage: ['tirer', 'Tirer'], preparation: ['preparer', 'Préparer'], degorgement: ['degorger', 'Dégorger'], transvasage: ['transvasage', 'Transvasage'], remise_cercle: ['remise', 'Remise en cercle'] };
// rang d'un texte cherché : 0 début du nom, 1 début d'un mot du nom, 2 dans le nom, 3 mot usuel, 4 aide ou groupe, -1 absent (tous les mots sont exigés)
function opRechRang(q, noms, mots, aide) {
  const N = noms.map(opRechNorm); if (N.some((n) => n.startsWith(q))) return 0; const M = opRechNorm(mots); const A = opRechNorm(aide); let r = 0;
  for (const m of q.split(' ')) {
    const x = N.some((n) => ` ${n}`.includes(` ${m}`)) ? 1 : N.some((n) => n.includes(m)) ? 2 : ` ${M}`.includes(` ${m}`) ? 3 : A.includes(m) ? 4 : -1;
    if (x < 0) return -1; r = Math.max(r, x);
  }
  return r === 3 && !` ${M}`.includes(` ${q}`) ? 3.5 : r;
}
const opRechTri = (L) => L.filter((x) => x.r >= 0).sort((a, b) => a.r - b.r || a.i - b.i);
// opérations du choix (ids proposés) qui répondent à la recherche → [{ id, r }], les noms d'abord ; tr = traduction d'un texte dans la langue de l'interface
function opsRechercher(db, texte, ids, tr) {
  const q = opRechNorm(texte); if (!q) return []; const T = tr || ((x) => x);
  return opRechTri((ids || []).map((id, i) => {
    const x = opDef(db, id) || {}; const anciens = opFusionDoublons(id).map((k) => (opDef(db, k) || {}).label || '').join(' '); // 0.131.0-alpha.1 : trouvée aussi par le nom d'une opération fusionnée
    return { id, i, r: opRechRang(q, [x.label || '', T(x.label || '')], `${OPS_MOTS[id] || ''} ${anciens}`, `${x.aide || ''} ${OP_LABELS[x.base] || ''} ${x.groupe || ''}`) };
  })).map(({ id, r }) => ({ id, r }));
}
// saisies faites dans un autre module → [{ id, label, module, sub, page, r }] ; voir(module) = affiché et saisie permise
const OPS_AILLEURS_MAX = 8;
function saisiesAilleurs(db, texte, voir, tr) {
  const q = opRechNorm(texte); if (!q) return []; const T = tr || ((x) => x);
  const cat = opList(db).filter((x) => !x.masque && !x.interne && OP_LABELS0[x.base] !== undefined).map((x) => { const m = opModuleSaisie(db, x); if (m === 'ops') return null; const p = OP_PAGES_SAISIE[x.id] || OP_PAGES_SAISIE[x.base] || ['bouteilles', 'Flacons']; return { id: x.id, label: x.label, module: m, sub: p[0], page: p[1], mots: OPS_MOTS[x.id] || '' }; }).filter(Boolean);
  const fixes = SAISIES_AILLEURS.filter((x) => !x[6] || x[6](db)).map(([id, label, module, sub, page, mots]) => ({ id, label, module, sub, page, mots }));
  return opRechTri([...cat, ...fixes].filter((x) => voir(x.module)).map((x, i) => ({ ...x, i, r: opRechRang(q, [x.label, T(x.label)], x.mots, '') }))).slice(0, OPS_AILLEURS_MAX).map(({ id, label, module, sub, page, r }) => ({ id, label, module, sub, page, r }));
}
