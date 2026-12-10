/* ============ EAU, PRODUIT DE NETTOYAGE DE BASE (0.83.0-alpha.1) ============
   L'eau (rinçages, prélavage, nettoyage mécanique au jet ou à la haute pression) est proposée d'office : une fiche du répertoire des
   produits d'hygiène (identifiant fixe HYG_EAU_ID, sans FDS requise, origine: 'eau') et une nature « Eau » dans la liste des natures
   (HYG_TYPES, 16-hygiene). Choix validés : « produit + nature », « bases existantes : une seule fois ».
   - base neuve (emptyDb, réinitialisation à vide, jeu d'exemple) : la fiche est présente dès le départ ;
   - base existante : ajoutée une seule fois à l'ouverture (hygEauAssurer dans normalizeDb), trace settings.eauHygiene083 ; un produit
     déjà nommé « Eau » est repris (aucun doublon) ; supprimée ensuite par l'exploitation, elle ne revient pas (sauf réinitialisation) ;
   - identifiant et contenu fixes (aucune date) : deux appareils qui l'ajoutent chacun se synchronisent sans doublon ni conflit ;
   - nom affiché traduit (hygNomAffiche) tant qu'il n'a pas été renommé ; les données gardent « Eau » (jamais traduites) ;
   - ne compte pas comme une donnée de l'exploitation (baseNbDonnees, 30b) : un appareil neuf reste « vierge ».
   Une version antérieure garde la fiche (type « eau » inconnu d'elle : écrit dans db.lists.hygTypes pour qu'elle le connaisse). */
const HYG_EAU_ID = 'ph-eau';
const HYG_EAU_NOM = 'Eau';
const HYG_EAU_TRACE = 'eauHygiene083';
function hygEauProduit() {
  const base = typeof hygNettoyer === 'function' ? hygNettoyer({ nom: HYG_EAU_NOM, type: 'eau', forme: 'liquide', unite: 'L', concUnite: '%', rincage: 'non', contactAlimentaire: true, composition: 'Eau potable' }) : { nom: HYG_EAU_NOM, type: 'eau' };
  return { id: HYG_EAU_ID, ...base, fdsNonRequise: true, origine: 'eau' };
}
// fiche d'origine de l'eau (renommée ou non)
const hygEstEauOrigine = (p) => !!p && (p.origine === 'eau' || p.id === HYG_EAU_ID);
// texte d'interface traduit à l'affichage (zones translate="no" : noms de produits) ; jamais pour une donnée enregistrée
const hygTr = (t, lg) => { const L = lg || (typeof LANGUE !== 'undefined' ? LANGUE : 'fr'); return t && L !== 'fr' && typeof traduire === 'function' ? traduire(t, L) : t; };
// nom affiché d'un produit d'hygiène : l'eau d'origine dans la langue de l'interface tant qu'elle n'est pas renommée
function hygNomAffiche(p, lg) { if (!p) return ''; const n = String(p.nom || ''); return hygEstEauOrigine(p) && n === HYG_EAU_NOM ? hygTr(n, lg) : n; }
// ajout une seule fois (normalizeDb) ; objets remplacés : la base reçue n'est jamais modifiée
function hygEauAssurer(db) {
  if (!db || typeof db !== 'object') return db;
  const S = db.settings && typeof db.settings === 'object' ? db.settings : {};
  if (S[HYG_EAU_TRACE]) return db;
  const L = Array.isArray(db.produitsHygiene) ? db.produitsHygiene.filter(Boolean) : [];
  let p = L.find((x) => x && x.id === HYG_EAU_ID) || L.find((x) => x && norm(String(x.nom || '')).trim() === 'eau');
  const ajoute = !p;
  if (ajoute) { p = hygEauProduit(); db.produitsHygiene = [...L, p]; }
  db.settings = { ...S, [HYG_EAU_TRACE]: { version: '0.83.0-alpha.1', id: p.id, ajoute } }; // sans date : même trace sur tous les appareils
  if (p.type === 'eau' && typeof hygListesAssurer === 'function') hygListesAssurer(db, { hygTypes: ['eau'] });
  return db;
}
