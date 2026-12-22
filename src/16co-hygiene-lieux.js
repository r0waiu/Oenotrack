/* ============ PRODUITS D'HYGIÈNE PAR LIEU D'EMPLOI (0.162.0-alpha.1) ============
   Demande de l'exploitation du 22/12/2026 : « les produits d'hygiène sont surtout tournés vers la cuverie et la production alimentaire ;
   introduire la possibilité de nettoyer d'autres endroits (bureaux, cave…), à personnaliser dans les réglages ». Choix validés : lieux
   d'emploi à cocher sur chaque produit (aucun = partout, comme avant), produit d'un autre lieu en fin de liste avec une alerte (jamais un
   refus) et entrée notée non conforme seulement si le chai est touché, fiche allégée d'un produit hors production, natures, locaux, lignes
   de plan type et filtre par lieu ajoutés.
   Données : db.lists.hygLieux (liste personnalisable, 16h ; `production` = lieu de production), produitsHygiene[].lieux = [ids],
   lists.locaux[].lieu, settings.hygieneLieux = { zones: { zone: [lieux] }, par, le }, hygiene[].lieuEcarts = écarts en chai notés à
   l'enregistrement. Lieu d'une cible : contenant et matériel en contact avec le vin → chai ; local → son lieu ; sinon les lieux des zones des
   lignes du plan qui le désignent ; lieu inconnu → aucun contrôle. */
const HYG_LIEUX = [
  ['chai', 'Chai et cuverie'], ['cave', 'Cave et galeries'], ['conditionnement', 'Habillage, stockage et expéditions'],
  ['bureaux', 'Bureaux et accueil'], ['sanitaires', 'Sanitaires, vestiaires et réfectoire'], ['exterieurs', 'Extérieurs, quai et déchets'],
];
const HYG_LIEUX_PRODUCTION = ['chai', 'cave', 'conditionnement'];
const HYG_ZONE_LIEUX_DEFAUT = { pressoir: ['chai'], cuverie: ['chai'], tirage: ['chai'], degorgement: ['chai'], cave: ['cave'], habillage: ['conditionnement'], stockage: ['conditionnement'], locaux: ['bureaux', 'sanitaires'], dechets: ['exterieurs'] };
const HYG_NATURE_LIEUX = { vitres: ['bureaux'], sanitaires: ['sanitaires'], mains: ['sanitaires'] }; // proposés à la création, toujours modifiables
const HYG_LIEU_AUCUN = '_aucun'; // filtre « lieu non précisé »
// identifiants d'origine ajoutés en 0.162 : écrits dans db.lists dès qu'ils servent, pour qu'une version antérieure les connaisse
const HYG_LISTES_162 = { hygTypes: ['sols', 'vitres', 'sanitaires', 'degraissant', 'depoussierant', 'mains', 'consommables'], hygZones: ['cave'] };
// locaux courants hors production : proposés dans les réglages, ajoutés avec le plan type ; jamais d'office
const HYG_LOCAUX_COURANTS = [
  { id: 'loc_bureaux', label: 'Bureaux', lieu: 'bureaux' }, { id: 'loc_accueil', label: 'Salle de dégustation et d’accueil', lieu: 'bureaux' },
  { id: 'loc_sanitaires', label: 'Sanitaires et vestiaires', lieu: 'sanitaires' }, { id: 'loc_refectoire', label: 'Réfectoire', lieu: 'sanitaires' },
  { id: 'loc_cave', label: 'Sols de la cave et des galeries', lieu: 'cave' }, { id: 'loc_exterieurs', label: 'Quai, cour et abords', lieu: 'exterieurs' },
];
const hygLieuConnu = (id) => HYG_LIEUX.some((x) => x[0] === id);
const hygLieuNom = (id) => hygLib(HYG_LIEUX, id);
const hygLieuxTexte = (L) => (L || []).map(hygLieuNom).join(' · '); // « · » : les noms contiennent des virgules
// lieu de production : fiche complète (contact alimentaire, revendications, rinçage) ; un lieu ajouté ne l'est pas tant qu'on ne le coche pas
function hygLieuProduction(db, id) {
  const x = hygListeItems(db, 'hygLieux').find((y) => y.id === id);
  return x && typeof x.production === 'boolean' ? x.production : HYG_LIEUX_PRODUCTION.includes(id);
}
function hygLieuProductionSet(db, id, on) {
  const def = hygListeDef('hygLieux'); const L = hygListeItems(db, def); const x = L.find((y) => y.id === id); if (!x) return fail('Lieu introuvable.');
  x.production = !!on; return hygListeEcrire(db, def, L);
}
// lieux d'emploi d'un produit (connus) ; [] = partout
const hygProduitLieux = (p) => (p && Array.isArray(p.lieux) ? uniq(p.lieux.filter(hygLieuConnu)) : []);
// produit employé seulement hors production : fiche allégée
const hygProduitLeger = (db, p) => { const L = hygProduitLieux(p); return !!L.length && !L.some((l) => hygLieuProduction(db, l)); };
// ---------- réglages : lieux de chaque zone du plan, lieu de chaque local ----------
function hygZoneLieux(db, zone) {
  const z = ((((db && db.settings) || {}).hygieneLieux || {}).zones || {})[zone];
  if (Array.isArray(z)) return z.filter(hygLieuConnu);
  return HYG_ZONE_LIEUX_DEFAUT[zone] || (hygChaiZones(db).includes(zone) ? ['chai'] : []);
}
function hygZoneLieuxSet(db, zone, lieux, uid, maintenant) {
  if (!hygZonesConnues(db).includes(zone)) return fail('Zone du plan inconnue.', { champ: 'zone' });
  if (!Array.isArray(lieux) || lieux.some((l) => !hygLieuConnu(l))) return fail('Lieu d’emploi inconnu.', { champ: 'lieux' });
  if (!db.settings) db.settings = {}; const a = db.settings.hygieneLieux || {};
  db.settings.hygieneLieux = { ...a, zones: { ...(a.zones || {}), [zone]: uniq(lieux) }, par: uid || '', le: maintenant || new Date().toISOString() }; return okr();
}
function hygLocalLieuSet(db, id, lieu) {
  const l = locauxDe(db).find((x) => x && x.id === id); if (!l) return fail('Local introuvable.');
  if (lieu && !hygLieuConnu(lieu)) return fail('Lieu d’emploi inconnu.', { champ: 'lieu' });
  if (lieu) l.lieu = lieu; else delete l.lieu; return okr();
}
// local courant déjà dans la liste (même identifiant, ou même nom saisi par l'exploitation)
const hygLocalCourant = (db, d) => locauxDe(db).find((x) => x && (x.id === d.id || norm(x.label).trim() === norm(d.label).trim())) || null;
const hygLocauxCourantsManquants = (db) => HYG_LOCAUX_COURANTS.filter((d) => !hygLocalCourant(db, d));
function hygLocauxCourantsAjouter(db) {
  const M = hygLocauxCourantsManquants(db); if (!M.length) return fail('Les locaux courants sont déjà dans votre liste.');
  if (!db.lists) db.lists = {}; if (!Array.isArray(db.lists.locaux)) db.lists.locaux = [];
  M.forEach((d) => db.lists.locaux.push({ ...d })); return okr({ n: M.length });
}
// ---------- lieu d'une cible, d'une ligne du plan ----------
function hygLieuxCible(db, type, id, planId) {
  if (type === 'contenant') return ['chai'];
  if (type === 'local') { const l = locauxDe(db).find((x) => x && x.id === id); if (l && hygLieuConnu(l.lieu)) return [l.lieu]; }
  const e = planId ? planNettoyage(db).find((x) => x && x.id === planId) : null;
  const Z = uniq([...(e ? [e.zone] : []), ...hygCibleZones(db, type, id)]); const out = Z.flatMap((z) => hygZoneLieux(db, z));
  if (type === 'equipement') { const q = ((db.lists || {}).equipements || []).find((x) => x && x.id === id); if (q && equipContactVin(q) === 'oui') out.push('chai'); }
  return uniq(out);
}
function hygPlanLieux(db, e) {
  if (!e) return []; const c = e.cible || {};
  const L = c.type === 'locaux' ? uniq((c.ids || []).map((id) => (locauxDe(db).find((x) => x && x.id === id) || {}).lieu).filter(hygLieuConnu)) : [];
  return L.length ? L : hygZoneLieux(db, e.zone || 'autre');
}
// un produit convient à des lieux : aucun lieu coché, lieux inconnus, ou un lieu commun
const hygLieuConvient = (p, lieux) => { const L = hygProduitLieux(p); return !L.length || !lieux.length || L.some((l) => lieux.includes(l)); };
// ---------- écarts d'une entrée ----------
function hygLieuEcarts(db, s) {
  if (!s) return [];
  const P = uniq((Array.isArray(s.produits) ? s.produits : []).map((l) => l && l.produitId).filter(Boolean)).map((id) => hygDef(db, id)).filter((p) => p && hygProduitLieux(p).length);
  if (!P.length) return []; const out = [];
  hygCiblesDe(s).forEach((c) => {
    const lieux = hygLieuxCible(db, c.type, c.id, s.planId); if (!lieux.length) return;
    P.forEach((p) => { if (!hygLieuConvient(p, lieux)) out.push({ type: c.type, id: c.id, produitId: p.id, lieux, prevu: hygProduitLieux(p), ...(lieux.includes('chai') || hygCibleEnChai(db, c.type, c.id, s.planId) ? { chai: true } : {}) }); });
  });
  return out;
}
const hygEcartProduitNom = (db, id) => { const p = hygDef(db, id); return p ? (typeof hygNomAffiche === 'function' ? hygNomAffiche(p) : p.nom) : id; };
// texte d'un écart (saisie, journal, audit)
function hygLieuEcartTexte(db, e) {
  const nom = hygEcartProduitNom(db, e.produitId); const cible = hygCibleNom(db, e.type, e.id) || e.id;
  return e.chai ? `${nom} : prévu pour ${hygLieuxTexte(e.prevu)}, employé en chai (${cible})` : `${nom} : prévu pour ${hygLieuxTexte(e.prevu)}, employé ailleurs (${cible} : ${hygLieuxTexte(e.lieux)})`;
}
const hygLieuNonConformes = (db, du, au) => (db.hygiene || []).filter((h) => h && Array.isArray(h.lieuEcarts) && h.lieuEcarts.length && (!du || h.date >= du) && (!au || h.date <= au));
// produits qui ne conviennent à aucune des cibles choisies : { id: [lieux prévus] } — rangés en fin de liste
function hygProduitsAilleurs(db, s) {
  const out = {}; if (!s) return out; const C = hygCiblesDe(s).filter((c) => c.id).map((c) => hygLieuxCible(db, c.type, c.id, s.planId)).filter((L) => L.length);
  if (!C.length) return out;
  hygListe(db).forEach((p) => { if (C.some((L) => !hygLieuConvient(p, L))) out[p.id] = hygProduitLieux(p); }); return out;
}
// lignes du plan : produit prévu pour d'autres lieux que ceux de la ligne
function hygPlanLieuAlertes(db, e) {
  const lieux = hygPlanLieux(db, e); if (!lieux.length) return [];
  const ids = uniq(hygLigneProduits(e).flatMap((x) => [x && x.produitId, ...((x && Array.isArray(x.choix)) ? x.choix : [])]).filter(Boolean));
  return ids.map((id) => hygDef(db, id)).filter((p) => p && !hygLieuConvient(p, lieux)).map((p) => ({ produitId: p.id, prevu: hygProduitLieux(p), chai: lieux.includes('chai') }));
}
const hygPlanLieuTexte = (db, a) => `${hygEcartProduitNom(db, a.produitId)} : prévu pour ${hygLieuxTexte(a.prevu)}`;
// ---------- filtre par lieu (produits, journal, plan) ----------
const hygLieuxOptions = (garder) => [...hygOpts(HYG_LIEUX, garder), { value: HYG_LIEU_AUCUN, label: 'Lieu non précisé' }];
// produits : ceux qui conviennent au lieu (aucun lieu coché = partout)
const hygProduitDansLieu = (p, lieu) => { const L = hygProduitLieux(p); return !lieu || (lieu === HYG_LIEU_AUCUN ? !L.length : !L.length || L.includes(lieu)); };
const hygLieuxDansFiltre = (L, lieu) => !lieu || (lieu === HYG_LIEU_AUCUN ? !L.length : L.includes(lieu));
const hygEntreeDansLieu = (db, h, lieu) => !lieu || hygCiblesDe(h).some((c) => hygLieuxDansFiltre(hygLieuxCible(db, c.type, c.id, h.planId), lieu));
const hygPlanDansLieu = (db, e, lieu) => hygLieuxDansFiltre(hygPlanLieux(db, e), lieu);
// ---------- plan type « Bureaux et autres locaux » (16cc) : jamais coché d'office, sans alerte tant qu'on ne l'active pas ----------
const HYG_PLAN_LIEUX = () => {
  const L = (id, zone, libelle, ids, actionId, quand, type, mode, o) => PT('lieux', id, zone, libelle, { type: 'locaux', ids }, actionId, quand, { produits: type ? [{ type }] : [], mode, controle: 'visuel', enregistrer: false, responsable: 'Personne chargée de l’entretien', ...(o || {}) });
  const SEM = [{ type: 'periodique', jours: 7 }]; const MOIS = [{ type: 'periodique', jours: 30 }];
  return [
    L('pl_bureaux_sols', 'locaux', 'Sols des bureaux et de l’accueil', ['loc_bureaux', 'loc_accueil'], 'nettoyage', SEM, 'sols', 'Aspirer ou balayer, puis laver à l’eau et au nettoyant pour sols ; laisser sécher.'),
    L('pl_bureaux_surfaces', 'locaux', 'Bureaux, tables et poignées', ['loc_bureaux', 'loc_accueil'], 'nettoyage', SEM, 'neutre', 'Dépoussiérer, passer un chiffon humide sur les plans de travail, poignées et interrupteurs.'),
    L('pl_vitres', 'locaux', 'Vitres et portes vitrées', ['loc_bureaux', 'loc_accueil'], 'nettoyage', MOIS, 'vitres', 'Pulvériser, racler ou essuyer avec un chiffon propre.', { danger: 'physique' }),
    L('pl_sanitaires', 'locaux', 'Sanitaires et vestiaires', ['loc_sanitaires'], 'desinfection', [{ type: 'quotidien', vendanges: false }], 'sanitaires', 'Nettoyer lavabos, cuvettes et sols, désinfecter, rincer ; réapprovisionner savon, papier et essuie-mains.', { danger: 'biologique' }),
    L('pl_refectoire', 'locaux', 'Réfectoire', ['loc_refectoire'], 'nettoyage', [{ type: 'quotidien', vendanges: false }], 'degraissant', 'Tables et plans de travail dégraissés, évier rincé, réfrigérateur contrôlé ; sol lavé.', { danger: 'biologique' }),
    L('pl_poubelles', 'dechets', 'Poubelles des bureaux et des sanitaires', ['loc_bureaux', 'loc_sanitaires', 'loc_refectoire'], 'nettoyage', SEM, 'consommables', 'Vider, trier, changer les sacs ; laver les bacs quand ils sont souillés.', { danger: 'biologique' }),
    L('pl_cave_sols', 'cave', 'Sols de la cave et des galeries', ['loc_cave'], 'nettoyage', MOIS, '', 'Retirer les débris de verre, balayer, laver à l’eau si besoin ; évacuer l’eau stagnante.', { danger: 'physique' }),
    L('pl_exterieurs', 'dechets', 'Quai, cour et abords', ['loc_exterieurs'], 'nettoyage', MOIS, '', 'Balayer, évacuer cartons et palettes cassées, nettoyer les écoulements.', { danger: 'physique' }),
  ];
};
