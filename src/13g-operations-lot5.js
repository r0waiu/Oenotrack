/* ============ OPÉRATIONS AJOUTÉES PAR LE LOT 5 DE L'AUDIT DES OPÉRATIONS (0.113.0-alpha.1 : constats OP35 à OP40, OP44) ============
   Décisions de l'exploitation (14/12/2026) : les quatre familles (avant fermentation ; corrections et stabilisation ; concentration et
   désalcoolisation ; élevage, stock et fermentation), volume retiré enregistré comme une perte typée (« Eau retirée », « Alcool retiré »),
   vin orange = opération seulement (aucune couleur ajoutée), opérations masquées par défaut et proposées par le Vignoble.
   - Chaque opération s'appuie sur un comportement existant (suivi, froid, intrant, filtration, sortie) : toutes les versions la rejouent
     (une version antérieure y voit l'opération de base avec ses volumes et garde le sous-type) ;
   - OPS_113 : identifiants ajoutés au catalogue (DEFAULT_OPERATIONS, 13) ; OPS_113_PERTE : type de perte proposé d'office ;
   - ops113Migrer (dans normalizeDb, une fois, trace settings.ops113 SANS DATE) : types de pertes « Eau retirée » et « Alcool retiré »
     ajoutés à la liste s'ils manquent (même identifiant ou même libellé : repris) ; pour un Vignoble réglé en direct, les opérations que les
     types de vins rendent utiles (PROFIL_OPS.blanc, .tranquille, .doux — 16o) sont proposées une fois, sauf si l'exploitation a déjà une
     opération du même nom ou a forcé l'élément ; rien n'est jamais retiré ;
   - DRM (16n) : destruction → autres sorties, consommation interne → consommation familiale, vinaigrerie et envoi en prestation →
     sorties définitives ; eau et alcool retirés → autres mouvements internes (pertes) : classements à vérifier auprès du service des douanes. */
const OPS_113 = ['tri_vendange', 'mac_pelliculaire', 'stabulation', 'hyperoxygenation', 'mac_blancs', 'cryoextraction', 'concentration_mout',
  'aeration_fa', 'refroidissement', 'reprise_fermentation', 'co_inoculation',
  'elevage_lies', 'cliquage', 'elevage_oxydatif', 'ajustement_co2', 'charbon', 'traitement_cuivre', 'stab_microbio', 'flash_pasteurisation', 'tanisage', 'gomme_arabique', 'reduction_av', 'desalcoolisation',
  'destruction', 'vinaigrerie', 'consommation_interne', 'envoi_prestation'];
const OPS_113_TRACE = 'ops113';
const OPS_113_PERTES = [{ id: 'eau', label: 'Eau retirée (concentration)' }, { id: 'alcool', label: 'Alcool retiré (désalcoolisation)' }];
// sorties de cave du lot 5 : rubrique de la DRM (classement à vérifier)
const OPS_113_DRM = { destruction: ['autresS', 'Destruction de vin'], consommation_interne: ['degustation', 'Consommation interne'], vinaigrerie: ['definitives', 'Livraison en vinaigrerie'], envoi_prestation: ['definitives', 'Envoi en prestation (retour attendu)'] };
const ops113Cle = (x) => norm(String(x == null ? '' : x)).replace(/[^a-z0-9]+/g, ' ').trim();
// type de perte proposé d'office par une opération du catalogue (concentration : eau ; désalcoolisation : alcool), s'il est dans la liste
function opPerteDefaut(db, catId) {
  const d = (opList(db).find((x) => x && x.id === catId) || DEFAULT_OPERATIONS().find((x) => x.id === catId) || {});
  const id = d.perte || ''; const L = ((db && db.lists) || {}).typesPerte || [];
  if (!id) return ''; if (L.some((t) => t && t.id === id)) return id;
  const P = OPS_113_PERTES.find((p) => p.id === id); const t = P && L.find((x) => x && ops113Cle(x.label) === ops113Cle(P.label)); return t ? t.id : '';
}
function ops113Migrer(db) {
  if (!db || typeof db !== 'object') return db;
  const S = db.settings && typeof db.settings === 'object' ? db.settings : {}; if (S[OPS_113_TRACE]) return db;
  db.lists = db.lists && typeof db.lists === 'object' ? db.lists : {};
  // 1. types de pertes (liste de l'exploitation : jamais un doublon)
  const TP = Array.isArray(db.lists.typesPerte) ? db.lists.typesPerte.filter((x) => x && typeof x === 'object') : null; const pertes = [];
  if (TP) { const L = [...TP]; OPS_113_PERTES.forEach((p) => { if (L.some((x) => x.id === p.id || ops113Cle(x.label) === ops113Cle(p.label))) return; L.push({ ...p }); pertes.push(p.id); }); if (pertes.length) db.lists.typesPerte = L; }
  // 2. opérations utiles d'après le Vignoble (réglage en direct seulement)
  const proposees = [];
  if (typeof profilEstDirect === 'function' && profilEstDirect(db) && typeof profilCibles === 'function' && Array.isArray(db.lists.operations)) {
    let C = []; try { C = profilCibles(db); } catch (e) { C = []; }
    const ops = db.lists.operations; const D = DEFAULT_OPERATIONS();
    OPS_113.forEach((id) => {
      const c = C.find((x) => x.cle === `op:${id}`); if (!c || !c.voulu || c.force) return;
      const i = ops.findIndex((x) => x && x.id === id); const d = D.find((x) => x.id === id); if (i < 0 || !d || !ops[i].masque) return;
      if (ops.some((x) => x && x.id !== id && !x.masque && ops113Cle(x.label) === ops113Cle(d.label))) return; // même nom chez l'exploitation
      ops[i] = { ...ops[i], masque: false }; proposees.push(id);
    });
    if (proposees.length) { const pv = db.settings && db.settings.profilViticole; if (pv && typeof pv === 'object') db.settings.profilViticole = { ...pv, ops: uniq([...(Array.isArray(pv.ops) ? pv.ops : []), ...proposees]) }; }
  }
  db.settings = { ...(db.settings || S), [OPS_113_TRACE]: { version: '0.113.0-alpha.1', pertes, proposees } };
  return db;
}
