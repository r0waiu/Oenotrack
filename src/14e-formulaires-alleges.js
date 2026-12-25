/* ============ FORMULAIRES ALLÉGÉS AU NIVEAU « ESSENTIEL » (0.201.0-alpha.1) ============
   Choix validé par l'exploitation (25/12/2026) : « Repliés dans « Plus de champs » » — au niveau d'affichage « Essentiel » (16oq), rien ne
   disparaît : les champs peu utilisés de chaque formulaire sont rangés dans le bloc replié « Plus de champs (n) », ouvert d'office dès que
   l'un d'eux est rempli. DANS LE CODE, jamais dans la base : rien n'est écrit, une base ouverte ne change pas.
   - seulement pour un formulaire encore d'origine (aucune entrée dans db.formulaires) : un formulaire personnalisé n'est jamais touché ;
   - seulement un champ qui n'est pas déjà réglé (affiché, replié, masqué ou obligatoire) ; jamais un champ indispensable (ess) ni fixe ;
   - niveau « Complet » (ou structure non réglée) : comme avant.
   FORMULAIRES_ALLEGES[<type de formulaire, clé de CHAMPS_STD>] = champs standard rangés ; « heure » d'une opération du journal (16jzb,
   OPS_AVEC_HEURE) n'est pas un champ réglable : il est rangé de même (champ « libre »).
   FORMULAIRES_ALLEGES_SAUF[<opération du catalogue>] = champs gardés à leur place pour cette opération (ils y sont le cœur de la saisie).
   FORMULAIRES_ALLEGES_PERSO[<opération du catalogue>] = relevés d'origine (14b) rangés en plus de ceux déjà marqués « replié ». */
const FA_MOUVEMENT = ['heure', 'lignes', 'equipementIds', 'vin', 'docs'];
const FORMULAIRES_ALLEGES = {
  transfert: FA_MOUVEMENT, soutirage: FA_MOUVEMENT, debourbage: FA_MOUVEMENT,
  intrant: ['heure', 'prepUses', 'vin', 'docs'],
  suivi: ['heure', 'lignes', 'vin', 'docs'],
  froid: ['heure', 'lignes', 'envoiDestId', 'vin', 'docs'],
  filtration: ['heure', 'envoiDestId', 'equipementIds', 'vin', 'docs'],
  jaugeage: ['heure', 'docs'],
  assemblage: ['heure', 'lignes', 'docs'],
  etape: ['heure', 'couleur', 'newType', 'docs'],
  preparation: ['heure', 'docs'],
  tirage: ['heure', 'densites', 'docs'],
  degorgement: ['heure', 'docs'],
  casse: ['heure', 'docs'],
  sortie: ['heure'], reprise: ['heure'], entree_mout: ['heure'],
  // formulaires propres (14c, 14ca)
  mise: ['heure', 'capsule', 'filtration', 'gaz', 'controles'],
  mutage: ['heure'], encuvage: ['heure'], rouge_sortie: ['heure'], cuve_close: ['heure'], habillage: ['heure'], carton: ['heure'],
  alimentation: ['eauL', 'autreL', 'm.populationMml', 'm.viabilitePct', 'aerations'],
};
const FORMULAIRES_ALLEGES_LIBRES = ['heure'];
const FORMULAIRES_ALLEGES_SAUF = { levurage: ['prepUses'], enrichissement: ['prepUses'], ensemencement_fml: ['prepUses'], co_inoculation: ['prepUses'], reprise_fermentation: ['prepUses'] };
const FORMULAIRES_ALLEGES_PERSO = {
  debourbage: ['otempmout', 'oturbclair'], debourbage_froid: ['otempmout', 'oturbclair'], remontage: ['ovolremonte', 'oaeration'], delestage: ['ovoldeleste'],
  pigeage: ['omodepigeage'], batonnage: ['omodebatonnage'], filtration: ['oturbap'], froid: ['otesttartre'], sortie: ['otransporteur', 'oimmat'],
};
const formulaireNiveauAllege = (niveau) => niveau === 'essentiel';
// type de formulaire d'une opération (formulaire propre, sinon comportement)
const formulaireTypeDe = (db, catId) => formulaireTypePropre(catId) || (formulaireCat(db, catId) || {}).base || catId;
// champs à ranger pour ce formulaire : { std: [clés de CHAMPS_STD], libres: ['heure'], perso: [identifiants de relevés d'origine] }
function formulaireAllegesDe(type, catId, sauf) {
  const S = new Set([...(FORMULAIRES_ALLEGES_SAUF[catId] || []), ...(Array.isArray(sauf) ? sauf : [])]); const std = []; const libres = [];
  (FORMULAIRES_ALLEGES[type] || []).forEach((k) => {
    if (S.has(k)) return; const s = champStd(type, k);
    if (s) { if (!s.ess && !s.fixe) std.push(k); return; }
    if (FORMULAIRES_ALLEGES_LIBRES.includes(k) && (k !== 'heure' || OPS_AVEC_HEURE.includes(type))) libres.push(k);
  });
  return { std, libres, perso: (FORMULAIRES_ALLEGES_PERSO[catId] || []).slice() };
}
// formulaire lu (formulaireDe) → le même, allégé : champs rangés marqués allege (jamais gardés : formulaireChampsNorm et formulairePersoNorm
// écartent cette marque) ; cfg.allege = clés rangées par ce niveau ('perso:<id>' pour un relevé d'origine)
function formulaireAllege(cfg, type, sauf) {
  if (!cfg || cfg.perso_) return cfg; const A = formulaireAllegesDe(type, cfg.id, sauf); const champs = { ...cfg.champs }; const faits = [];
  A.std.forEach((k) => { const c = champs[k] || {}; const s = champStd(type, k) || {}; if (c.vis || c.obligatoire || s.replie) return; champs[k] = { ...c, vis: 'replie', allege: true }; faits.push(k); });
  const perso = (cfg.perso || []).map((p) => { if (!A.perso.includes(p.id) || p.replie || p.obligatoire) return p; faits.push(`perso:${p.id}`); return { ...p, replie: true, allege: true }; });
  return { ...cfg, champs, perso, allege: faits.concat(A.libres), niveau: 'essentiel' };
}
// l'inverse (éditeur de formulaire) : les rangements automatiques encore intacts sont retirés — reste ce que l'exploitation a réglé elle-même
function formulaireAllegeRetirer(cfg) {
  const champs = {}; Object.keys((cfg && cfg.champs) || {}).forEach((k) => { const c = cfg.champs[k] || {}; if (!c.allege) { champs[k] = c; return; } const { allege, vis, ...r } = c; if (Object.keys(r).length) champs[k] = r; });
  const perso = ((cfg && cfg.perso) || []).map((p) => { if (!p || !p.allege) return p; const { allege, replie, ...r } = p; return r; });
  return { ...cfg, champs, perso };
}
// réglages d'un formulaire encore identiques à l'origine, rangements automatiques mis à part ? (éditeur : rien à enregistrer)
function formulaireAllegeIntact(catId, type, cfg) {
  const n = formulaireAllegeRetirer(cfg); const rp = formulairePersoNorm(type, n.perso || []); if (rp.msg) return false; const champs = formulaireChampsNorm(type, n.champs || {});
  return formulaireAOrigine(catId) ? formulaireEgalOrigine(catId, champs, rp.perso) : !Object.keys(champs).length && !rp.perso.length;
}
// à enregistrer depuis l'éditeur : formulaire resté d'origine → sans les rangements automatiques (il continue de suivre le niveau de chacun) ;
// formulaire personnalisé → tel qu'affiché, rangements compris (figé : plus de rangement automatique)
const formulaireAllegeAEnregistrer = (catId, type, cfg) => (formulaireAllegeIntact(catId, type, cfg) ? formulaireAllegeRetirer(cfg) : cfg);
// liste lisible des champs rangés au niveau « Essentiel » pour un formulaire encore d'origine : [{ k, label, perso?, libre? }]
function formulaireAllegeListe(db, catId, type) {
  const t = type || formulaireTypeDe(db, catId); if (formulaireBrut(db, catId)) return [];
  const cfg = formulaireAllege(formulaireDe(db, catId), t); const L = [];
  (cfg.allege || []).forEach((k) => {
    if (k.startsWith('perso:')) { const p = cfg.perso.find((x) => `perso:${x.id}` === k); if (p) L.push({ k, label: p.label, perso: true }); return; }
    const s = champStd(t, k); L.push(s ? { k, label: s.label } : { k, label: k === 'heure' ? 'Heure de l’opération' : k, libre: true });
  });
  return L;
}
// un champ standard rangé porte-t-il une valeur ? (le bloc « Plus de champs » s'ouvre alors d'office)
const formulaireChampRempli = (db, type, k, f) => { if (k === 'vin' || k === 'docs') return false; if (k === 'heure') return !!String((f || {}).heure || '').trim(); return !champStdVide(db, type, k, f || {}); };
// mesure : champs d'un formulaire d'origine affichés d'emblée, rangés dans « Plus de champs », masqués — { visibles, replies, masques, total }
function formulaireCompte(db, catId, niveau, type) {
  const t = type || formulaireTypeDe(db, catId); const cfg = formulaireDe(db, catId, { niveau, type: t }); let visibles = 0; let replies = 0; let masques = 0;
  champsStd(t).filter((c) => !c.ligne).forEach((c) => { const v = champEffectif(cfg, t, c.k).vis; if (v === 'masque') masques += 1; else if (v === 'replie') replies += 1; else visibles += 1; });
  if (OPS_AVEC_HEURE.includes(t)) { if ((cfg.allege || []).includes('heure')) replies += 1; else visibles += 1; }
  persoDOperation(cfg.perso).forEach((p) => { if (p.replie) replies += 1; else visibles += 1; });
  return { visibles, replies, masques, total: visibles + replies + masques };
}
