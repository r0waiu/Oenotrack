/* ============ PRODUITS D'HYGIÈNE PAR LIEU D'EMPLOI, LIEUX DE L'EXPLOITATION (0.162.0-alpha.1) ============
   Demandes de l'exploitation du 22/12/2026 : « nettoyer d'autres endroits (bureaux, cave…), à personnaliser dans les réglages », « relier à des
   lieux déjà existants », « ces zones doivent être créées à un endroit de paramétrage unique » (Paramètres › Lieux). Choix validés : lieux
   d'emploi à cocher sur chaque produit (aucun = partout), produit d'un autre lieu en fin de liste avec une alerte (jamais un refus), entrée
   notée non conforme seulement si le chai est touché, fiche allégée d'un produit hors chai ; UNE SEULE LISTE : les lieux d'emploi sont les
   zones de nettoyage (hygZones, 16h : Cuverie, Tirage, Bureaux, Sanitaires…).
   Données : produitsHygiene[].lieux = [zones], lists.locaux[].zone (zone de nettoyage), .siteId, .place (créé depuis un site, une zone du plan
   de cave ou un emplacement de cave ; `placeNom` = nom repris), settings.hygieneLieux = { places: { 'site:<id>' | 'zone:<site>:<zone>' |
   'emp:<id>': zone }, par, le }, hygiene[].lieuEcarts = écarts en chai notés à l'enregistrement. Le chai = settings.hygieneChai (16cn).
   Zones d'une cible : contenant → cuverie, plus celles des lignes du plan et de son emplacement ; local → la sienne ; matériel → celles des
   lignes du plan, sinon tout le chai s'il touche le vin ; zone inconnue ou « Autres zones » → aucun contrôle. */
const HYG_NATURE_LIEUX = { vitres: ['locaux'], sanitaires: ['sanitaires'], mains: ['sanitaires'] }; // proposés à la création, toujours modifiables
const HYG_LIEU_AUCUN = '_aucun'; // filtre « zone non précisée »
// identifiants d'origine ajoutés en 0.162 : écrits dans db.lists dès qu'ils servent, pour qu'une version antérieure les connaisse
const HYG_LISTES_162 = { hygTypes: ['sols', 'vitres', 'sanitaires', 'degraissant', 'depoussierant', 'mains', 'consommables'], hygZones: ['cave', 'sanitaires', 'exterieurs'] };
// locaux courants hors du chai : proposés dans les réglages, ajoutés avec le plan type ; jamais d'office
const HYG_LOCAUX_COURANTS = [
  { id: 'loc_bureaux', label: 'Bureaux', zone: 'locaux' }, { id: 'loc_accueil', label: 'Salle de dégustation et d’accueil', zone: 'locaux' },
  { id: 'loc_sanitaires', label: 'Sanitaires et vestiaires', zone: 'sanitaires' }, { id: 'loc_refectoire', label: 'Réfectoire', zone: 'locaux' },
  { id: 'loc_cave', label: 'Sols de la cave et des galeries', zone: 'cave' }, { id: 'loc_exterieurs', label: 'Quai, cour et abords', zone: 'exterieurs' },
];
const hygLieuConnu = (id) => id !== 'autre' && HYG_ZONES.some((x) => x[0] === id);
const hygLieuNom = (id) => hygLib(HYG_ZONES, id);
const hygLieuxTexte = (L) => (L || []).map(hygLieuNom).join(' · '); // « · » : des noms contiennent des virgules
// zones d'emploi d'un produit (connues) ; [] = partout
const hygProduitLieux = (p) => (p && Array.isArray(p.lieux) ? uniq(p.lieux.filter(hygLieuConnu)) : []);
const hygLieuEnChai = (db, L) => { const Z = hygChaiZones(db); return (L || []).some((l) => Z.includes(l)); };
// produit employé seulement hors du chai : fiche allégée
const hygProduitLeger = (db, p) => { const L = hygProduitLieux(p); return !!L.length && !hygLieuEnChai(db, L); };
// ---------- locaux et matériel à nettoyer ----------
function hygLocalZoneSet(db, id, zone) {
  const l = locauxDe(db).find((x) => x && x.id === id); if (!l) return fail('Pièce ou élément introuvable.');
  if (zone && !hygLieuConnu(zone)) return fail('Zone de nettoyage inconnue.', { champ: 'zone' });
  if (zone) l.zone = zone; else delete l.zone; delete l.zones; return okr();
}
// création ou modification complète d'un local (Paramètres › Lieux) : nom unique, zone de nettoyage et site facultatifs
function lieuLocalSave(db, s, id) {
  const label = String((s && s.label) || '').trim().slice(0, 80); if (!label) return fail('Donnez un nom.', { champ: 'label' });
  if (!db.lists) db.lists = {}; if (!Array.isArray(db.lists.locaux)) db.lists.locaux = []; const L = db.lists.locaux;
  const l0 = id ? L.find((x) => x && x.id === id) : null; if (id && !l0) return fail('Pièce ou élément introuvable.');
  if (L.some((x) => x && x.id !== id && norm(x.label).trim() === norm(label).trim())) return fail(`« ${label} » existe déjà dans vos locaux.`, { champ: 'label' });
  if (s.zone && !hygLieuConnu(s.zone)) return fail('Zone de nettoyage inconnue.', { champ: 'zone' });
  if (s.siteId && !(db.sites || []).some((x) => x && x.id === s.siteId)) return fail('Site introuvable.', { champ: 'siteId' });
  let l = l0; if (!l) { l = { id: nid(db, 'loc'), label }; L.push(l); }
  l.label = label; ['zone', 'siteId'].forEach((k) => { if (s[k] === undefined) return; if (s[k]) l[k] = s[k]; else delete l[k]; });
  if (s.masque !== undefined) { if (s.masque) l.masque = true; else delete l.masque; }
  return okr({ id: l.id });
}
// local courant déjà dans la liste (même identifiant, ou même nom saisi par l'exploitation)
const hygLocalCourant = (db, d) => locauxDe(db).find((x) => x && (x.id === d.id || norm(x.label).trim() === norm(d.label).trim())) || null;
const hygLocauxCourantsManquants = (db) => HYG_LOCAUX_COURANTS.filter((d) => !hygLocalCourant(db, d));
function hygLocauxCourantsAjouter(db) {
  const M = hygLocauxCourantsManquants(db); if (!M.length) return fail('Les pièces courantes sont déjà dans votre liste.');
  if (!db.lists) db.lists = {}; if (!Array.isArray(db.lists.locaux)) db.lists.locaux = [];
  M.forEach((d) => db.lists.locaux.push({ ...d })); return okr({ n: M.length });
}
// ---------- lieux déjà existants : sites, zones du plan de cave, emplacements de cave ----------
const HYG_PLACE_GENRES = ['cave', 'galerie', 'autre', '']; // ni travées, piles, caisses, pupitres… (rangements de flacons, pas des lieux)
function hygPlaces(db) {
  const out = []; const S = (db.sites || []).filter((s) => s && s.id);
  S.forEach((s) => {
    out.push({ cle: `site:${s.id}`, type: 'site', nom: s.nom || s.id, siteId: s.id });
    (s.zones || []).forEach((z) => { if (z && z.id && z.label) out.push({ cle: `zone:${s.id}:${z.id}`, type: 'zone', nom: z.label, siteId: s.id }); });
    (db.emplacements || []).forEach((e) => { if (e && e.siteId === s.id && !e.masque && HYG_PLACE_GENRES.includes(e.genre || '')) out.push({ cle: `emp:${e.id}`, type: 'emp', nom: emplacementChemin(db, e.id), siteId: s.id }); });
  });
  return out;
}
const hygPlace = (db, cle) => (cle ? hygPlaces(db).find((p) => p.cle === cle) || null : null);
const hygPlaceRegle = (db, cle) => { const l = ((((db.settings || {}).hygieneLieux || {}).places) || {})[cle]; return hygLieuConnu(l) ? l : ''; };
// zone de nettoyage d'un lieu existant : réglée, sinon celle du lieu qui le contient (emplacement parent, site) ; à défaut : emplacement de
// cave → cave, zone du plan de cave → cuverie
function hygPlaceLieu(db, cle) {
  const r = hygPlaceRegle(db, cle); if (r) return r; const [t, a] = String(cle || '').split(':');
  if (t === 'zone') return hygPlaceRegle(db, `site:${a}`) || 'cuverie';
  if (t === 'emp') { const L = emplacementLignee(db, a); for (let i = L.length - 1; i >= 0; i -= 1) { const x = hygPlaceRegle(db, `emp:${L[i].id}`); if (x) return x; } return L.length && hygLieuConnu('cave') ? 'cave' : ''; }
  return '';
}
function hygPlaceLieuSet(db, cle, zone, uid, maintenant) {
  if (!hygPlace(db, cle)) return fail('Lieu introuvable.', { champ: 'place' });
  if (zone && !hygLieuConnu(zone)) return fail('Zone de nettoyage inconnue.', { champ: 'zone' });
  if (!db.settings) db.settings = {}; const a = db.settings.hygieneLieux || {}; const P = { ...(a.places || {}) }; if (zone) P[cle] = zone; else delete P[cle];
  db.settings.hygieneLieux = { ...a, places: P, par: uid || '', le: maintenant || new Date().toISOString() }; return okr();
}
// nouvelle zone de nettoyage du même nom (ou celle qui le porte déjà), reliée aussitôt ; une zone du plan de cave fait partie du chai
function hygLieuDepuisPlace(db, cle, uid, maintenant) {
  const p = hygPlace(db, cle); if (!p) return fail('Lieu introuvable.', { champ: 'place' });
  let l = hygListeItems(db, 'hygZones').find((x) => norm(x.label).trim() === norm(p.nom).trim());
  if (!l) { const r = hygListeAjouter(db, 'hygZones', p.nom); if (!r.ok) return r; l = { id: r.id }; if (p.type === 'zone') hygChaiSet(db, [...hygChaiZones(db), l.id], uid, maintenant); }
  const r2 = hygPlaceLieuSet(db, cle, l.id, uid, maintenant); return r2.ok ? okr({ id: l.id }) : r2;
}
// local à nettoyer créé depuis un lieu existant (même identifiant sur tous les appareils) ; un local du même nom est relié, jamais doublé
const hygPlaceLocal = (db, cle) => locauxDe(db).find((l) => l && l.place === cle) || null;
function hygLocalDepuisPlace(db, cle) {
  const p = hygPlace(db, cle); if (!p) return fail('Lieu introuvable.', { champ: 'place' });
  if (hygPlaceLocal(db, cle)) return fail('Ce lieu est déjà dans vos lieux à nettoyer.');
  if (!db.lists) db.lists = {}; if (!Array.isArray(db.lists.locaux)) db.lists.locaux = [];
  const l = db.lists.locaux.find((x) => x && !x.place && norm(x.label).trim() === norm(p.nom).trim());
  if (l) { l.place = cle; l.placeNom = p.nom; return okr({ id: l.id }); }
  const id = `lieu-${hash36(cle)}`; db.lists.locaux.push({ id, label: p.nom, siteId: p.siteId, place: cle, placeNom: p.nom }); return okr({ id });
}
// nom d'un local suivi quand le site, la zone ou l'emplacement est renommé (sauf nom changé à la main) ; à l'ouverture, objets remplacés
function hygLocauxSuivre(db) {
  const L = db && db.lists && db.lists.locaux; if (!Array.isArray(L) || !L.some((l) => l && l.place)) return db;
  const N = L.map((l) => { if (!l || !l.place) return l; const p = hygPlace(db, l.place); if (!p || p.nom === l.placeNom) return l;
    const suit = l.label === l.placeNom && !L.some((x) => x && x !== l && norm(x.label) === norm(p.nom)); return { ...l, ...(suit ? { label: p.nom } : {}), placeNom: p.nom }; });
  if (N.some((l, i) => l !== L[i])) db.lists = { ...db.lists, locaux: N };
  return db;
}
// ---------- zones d'une cible, d'une ligne du plan ----------
// zone d'un local : la sienne, sinon celle du lieu existant dont il vient
const hygLocalLieu = (db, l) => (l ? elemZones(db, l)[0] || '' : '');
function hygLieuxCible(db, type, id, planId) {
  if (type === 'local') { const L = elemZones(db, locauxDe(db).find((x) => x && x.id === id)); if (L.length) return L; } // 0.164.0-alpha.1 : plusieurs zones
  if (type === 'equipement') { const L = equipZones(db, id); if (L.length) return L; } // 0.182.0-alpha.1 : zones saisies sur la fiche du matériel
  const e = planId ? planNettoyage(db).find((x) => x && x.id === planId) : null;
  const Z = uniq([...(e ? [e.zone] : []), ...hygCibleZones(db, type, id)]).filter(hygLieuConnu);
  if (type === 'contenant') { const c = (db.contenants || []).find((x) => x && x.id === id); const z = c && contZoneId(db, c); return uniq(['cuverie', ...Z, ...(c ? [hygPlaceLieu(db, z ? `zone:${c.siteId}:${z}` : `site:${c.siteId}`)] : [])].filter(hygLieuConnu)); }
  if (type === 'equipement' && !Z.length) { const q = ((db.lists || {}).equipements || []).find((x) => x && x.id === id); if (q && equipContactVin(q) === 'oui') return hygChaiZones(db).filter(hygLieuConnu); const s = q && q.siteId ? hygPlaceLieu(db, `site:${q.siteId}`) : ''; return s ? [s] : []; }
  return Z;
}
function hygPlanLieux(db, e) {
  if (!e) return []; const c = e.cible || {};
  const L = c.type === 'locaux' ? uniq((c.ids || []).flatMap((id) => elemZones(db, locauxDe(db).find((x) => x && x.id === id)))) : [];
  if (L.length) return L; if (hygLieuConnu(e.zone)) return [e.zone];
  const s = e.siteId ? hygPlaceLieu(db, `site:${e.siteId}`) : ''; return s ? [s] : [];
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
    P.forEach((p) => { if (!hygLieuConvient(p, lieux)) out.push({ type: c.type, id: c.id, produitId: p.id, lieux, prevu: hygProduitLieux(p), ...(!hygLieuEnChai(db, p.lieux) && (hygLieuEnChai(db, lieux) || hygCibleEnChai(db, c.type, c.id, s.planId)) ? { chai: true } : {}) }); });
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
  return ids.map((id) => hygDef(db, id)).filter((p) => p && !hygLieuConvient(p, lieux)).map((p) => ({ produitId: p.id, prevu: hygProduitLieux(p), chai: hygLieuEnChai(db, lieux) && !hygLieuEnChai(db, p.lieux) }));
}
const hygPlanLieuTexte = (db, a) => `${hygEcartProduitNom(db, a.produitId)} : prévu pour ${hygLieuxTexte(a.prevu)}`;
// ---------- filtre par zone (produits, journal, plan) ----------
const hygLieuxOptions = (garder) => [...hygOpts(HYG_ZONES, garder).filter((o) => o.value !== 'autre'), { value: HYG_LIEU_AUCUN, label: 'Zone non précisée' }];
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
    L('pl_sanitaires', 'sanitaires', 'Sanitaires et vestiaires', ['loc_sanitaires'], 'desinfection', [{ type: 'quotidien', vendanges: false }], 'sanitaires', 'Nettoyer lavabos, cuvettes et sols, désinfecter, rincer ; réapprovisionner savon, papier et essuie-mains.', { danger: 'biologique' }),
    L('pl_refectoire', 'locaux', 'Réfectoire', ['loc_refectoire'], 'nettoyage', [{ type: 'quotidien', vendanges: false }], 'degraissant', 'Tables et plans de travail dégraissés, évier rincé, réfrigérateur contrôlé ; sol lavé.', { danger: 'biologique' }),
    L('pl_poubelles', 'dechets', 'Poubelles des bureaux et des sanitaires', ['loc_bureaux', 'loc_sanitaires', 'loc_refectoire'], 'nettoyage', SEM, 'consommables', 'Vider, trier, changer les sacs ; laver les bacs quand ils sont souillés.', { danger: 'biologique' }),
    L('pl_cave_sols', 'cave', 'Sols de la cave et des galeries', ['loc_cave'], 'nettoyage', MOIS, '', 'Retirer les débris de verre, balayer, laver à l’eau si besoin ; évacuer l’eau stagnante.', { danger: 'physique' }),
    L('pl_exterieurs', 'exterieurs', 'Quai, cour et abords', ['loc_exterieurs'], 'nettoyage', MOIS, '', 'Balayer, évacuer cartons et palettes cassées, nettoyer les écoulements.', { danger: 'physique' }),
  ];
};
