/* ============ ASSISTANT IA — PLAN DE MAINTENANCE ET PRODUITS DEPUIS VOS DOCUMENTS (0.161.0-alpha.1) ============
   Demande de l'exploitation du 22/12/2026 : importer un plan de maintenance avec reconnaissance par l'IA, et les produits, comme pour
   l'hygiène ; choix validés : lignes du plan, matériel absent du parc, produits cités, interventions passées ; produits depuis une liste
   (tableur, facture, photo) et dépôt groupé de FT / FDS ; proposition sans document d'après le parc. « L'importation des interventions
   passées doit être proposée, pas directement intégrée » : elles arrivent toujours DÉCOCHÉES dans la relecture.
   - usages : maintenanceDocs (niveau 2, aperçu et accord à chaque envoi), maintenancePlan (niveau 1, sans document), maintenanceProduits
     (niveau 1, une liste de produits) ;
   - lecture des documents, découpage en parties : ceux du plan de nettoyage (17ai) ; rien n'est gardé des documents ;
   - iaMdLire : contrôle de la réponse, sans toucher la base ; une ligne qui correspond à une ligne du plan la COMPLÈTE champ par champ ;
   - iaMdAppliquer : tout ou rien ; produits, matériel, lignes, interventions ; un élément non retenu est retiré de ce qui le cite.
   Champs ajoutés (gardés par une version antérieure) : ia, aVerifier, source sur planMaintenance[], produitsMaintenance[],
   lists.equipements[] ; ia, source sur maintenance[]. */

const IA_MD_LIGNES_MAX = 80; const IA_MD_INTERV_MAX = 200;
const IA_MD_T = (n) => ({ type: 'string', nullable: true, maxLength: n });
const IA_MD_CODES = { type: 'array', nullable: true, maxItems: 20, items: { type: 'string', maxLength: 120 } };
const IA_MD_PRODUIT = { type: 'object', required: ['nom'], properties: { code: IA_MD_T(10), nom: { type: 'string', maxLength: 120 }, nature: IA_MD_T(30), classe: IA_MD_T(80), fabricant: IA_MD_T(120), fournisseur: IA_MD_T(120), reference: IA_MD_T(60), usage: IA_MD_T(300), conditionnement: IA_MD_T(120), unite: IA_MD_T(10), source: IA_MD_T(160) } };
const IA_MD_SCHEMA = { type: 'object', required: ['lignes'], properties: {
  lignes: { type: 'array', maxItems: IA_MD_LIGNES_MAX, items: { type: 'object', required: ['libelle'], properties: {
    libelle: { type: 'string', maxLength: 120 }, materiels: IA_MD_CODES, type: IA_MD_T(30),
    frequence: { type: 'object', nullable: true, properties: { n: { type: 'number', nullable: true, minimum: 0, maximum: 1000 }, unite: IA_MD_T(12) } },
    echeances: { type: 'array', nullable: true, maxItems: 6, items: { type: 'object', required: ['type'], properties: { type: { type: 'string', maxLength: 30 }, seuil: { type: 'number', nullable: true, minimum: 0, maximum: 100000000 }, unite: IA_MD_T(12) } } },
    travaux: IA_MD_T(800), intervenant: IA_MD_T(120), enregistrement: IA_MD_T(160), derniere: IA_MD_T(30), produits: IA_MD_CODES, complete: IA_MD_T(10), source: IA_MD_T(160) } } },
  materiels: { type: 'array', nullable: true, maxItems: 60, items: { type: 'object', required: ['code', 'nom'], properties: { code: { type: 'string', maxLength: 10 }, nom: { type: 'string', maxLength: 120 }, categorie: IA_MD_T(30), marque: IA_MD_T(120), modele: IA_MD_T(120), numSerie: IA_MD_T(120), annee: IA_MD_T(10), emplacement: IA_MD_T(120), source: IA_MD_T(160) } } },
  produits: { type: 'array', nullable: true, maxItems: 60, items: IA_MD_PRODUIT },
  interventions: { type: 'array', nullable: true, maxItems: IA_MD_INTERV_MAX, items: { type: 'object', required: ['date'], properties: { date: { type: 'string', maxLength: 30 }, materiel: IA_MD_T(120), ligne: IA_MD_T(10), type: IA_MD_T(30), probleme: IA_MD_T(400), travaux: IA_MD_T(800), intervenant: IA_MD_T(120), resultat: IA_MD_T(30), compteur: { type: 'number', nullable: true, minimum: 0, maximum: 10000000 }, produits: IA_MD_CODES, notes: IA_MD_T(400), source: IA_MD_T(160) } } },
  taches: { type: 'integer', nullable: true, minimum: 0, maximum: 2000 },
  remarques: { type: 'array', nullable: true, maxItems: 20, items: { type: 'string', maxLength: 300 } } } };
const IA_MP_SCHEMA = { type: 'object', required: ['produits'], properties: { produits: { type: 'array', maxItems: 100, items: IA_MD_PRODUIT }, taches: { type: 'integer', nullable: true, minimum: 0, maximum: 2000 }, remarques: { type: 'array', nullable: true, maxItems: 20, items: { type: 'string', maxLength: 300 } } } };
// échéances autres que la fréquence, telles que l'IA les nomme → déclencheur du plan
const iaMdEcheances = () => [['compteur', 'heures ou cycles lus sur le compteur du matériel (seuil, unite)'], ...MAINT_MESURES.map(([k, l, u]) => [k, `${l.toLowerCase()}${u ? ` en ${u}` : ''} (seuil)`]), ['avantVendanges', 'avant les vendanges'], ...MAINT_MOMENTS.map(([k, l]) => [k, l.toLowerCase()])];

/* ---------- ce qui est envoyé ---------- */
// matériel en service et lignes actives, avec un code (E1…, P1…) : même ordre à l'envoi et à la lecture
const iaMdParc = (db) => ((db.lists && db.lists.equipements) || []).filter((e) => e && e.id && equipActif(e)).slice(0, 200);
const iaMdPlan = (db) => planMaintenance(db).filter((x) => x && x.actif !== false).slice(0, 100);
const iaMdTypes = () => MAINT_TYPES.filter((x) => x[0] !== 'curative');
function iaMdReferences(db, o) {
  const generique = !!(o && o.generique);
  return [
    `Matériel de l’exploitation (code | nom | catégorie${generique ? '' : ' | marque et modèle'}) : ${iaMdParc(db).map((e, i) => `E${i + 1} | ${e.label} | ${equipCategorie(e)}${generique ? '' : ` | ${[e.marque, e.modele].filter(Boolean).join(' ') || '—'}`}`).join(' ; ') || 'aucun'}`,
    `Produits de maintenance de la cave : ${produitsMaint(db).filter((p) => p && p.actif !== false).slice(0, 200).map((p) => p.nom).join(' ; ') || 'aucun'}`,
    `Plan de maintenance actuel (code | libellé | matériel | travaux) : ${iaMdPlan(db).map((x, i) => `P${i + 1} | ${x.libelle} | ${maintEquipements(db, x).map((y) => y.nom).join(', ') || '—'} | ${String(x.interventions || '—').slice(0, 160)}`).join(' ; ') || 'vide'}`,
    `Types d’entretien : ${iaMdTypes().map((x) => `${x[0]} = ${x[1]}`).join(', ')} (réglementaire = vérification imposée par la loi : extincteurs, levage, appareils à pression, électricité, froid…)\nUnités de fréquence : ${MAINT_UNITES.map((x) => x[0]).join(', ')} (un trimestre = 3 mois, un semestre = 6 mois)\nAutres échéances (type) : ${iaMdEcheances().map((x) => `${x[0]} = ${x[1]}`).join(' ; ')}\nCatégories de matériel : ${EQUIP_CATEGORIES.map((x) => `${x[0]} = ${x[1]}`).join(', ')}\nNatures de produits : ${PMAINT_NATURES.map((x) => `${x[0]} = ${x[1]}`).join(', ')}`,
  ];
}
const IA_MD_FORME = '"lignes": [{"libelle" (matériel et objet, court), "materiels": [codes E… ou M…], "type", "frequence": {"n", "unite"}, "echeances": [{"type", "seuil", "unite"}], "travaux" (tous les travaux de cette échéance, mot pour mot), "intervenant" (interne, constructeur, prestataire), "enregistrement", "derniere" (date de la dernière intervention si elle est écrite), "produits": [noms ou codes N…], "complete" (P… si la ligne précise une ligne du plan actuel), "source"}]';
const IA_MD_SYSTEME = 'Tu reprends dans le plan de maintenance d’une exploitation viticole TOUT ce que disent SES documents : plans et tableaux d’entretien, notices de constructeurs, contrats, carnets et registres de maintenance. Une ligne = un matériel (ou un groupe de matériels traités pareil) × une échéance : deux échéances différentes du même matériel (graissage toutes les 250 h, révision tous les ans) font deux lignes ; plusieurs échéances « à la première atteinte » (tous les ans ou 1 000 h) restent sur une seule ligne. Reprends les valeurs telles qu’écrites, sans rien inventer : ce que le document ne dit pas vaut null. Utilise les codes fournis (E… pour le matériel de l’exploitation) ; un matériel cité mais absent du parc se déclare dans "materiels" (code M1, M2…), un produit cité (graisse, huile, joint…) absent de la cave dans "produits" (code N1, N2…). Un travail DÉJÀ FAIT à une date (carnet, registre, rapport, facture) va dans "interventions", jamais dans "lignes" ; un travail À FAIRE régulièrement va dans "lignes", jamais dans "interventions". Ne crée pas une fréquence d’après l’écart entre deux interventions passées. Indique le document dans "source" ; signale dans "remarques" ce qui est ambigu. La place ne manque pas : ne résume rien et ne laisse aucune ligne de côté.';
// o = { documents: [{ nom, texte }], images: [{ nom, n }], consigne, partie: { k, n, nom } }
function iaMdPrompt(db, o) {
  o = o || {}; const partie = o.partie && o.partie.n ? o.partie : null;
  const docs = partie ? (o.documents || []).filter((d) => d && d.texte).map((d) => ({ nom: String(d.nom || 'document').slice(0, 120), texte: String(d.texte), coupe: false })) : iaCodifDocsBornes(o.documents);
  const texte = [
    o.consigne ? `Consigne de la cave : ${iarTxt(o.consigne, 2000)}` : '',
    partie ? `Partie ${partie.k} sur ${partie.n} du document « ${String(partie.nom || '').slice(0, 120)} » : les autres parties sont lues à part. Traite ENTIÈREMENT celle-ci.` : '',
    'Donne dans "taches" le nombre de travaux (à faire régulièrement ou déjà faits) que tu as relevés.',
    ...iaMdReferences(db), `Résultats d’une intervention : ${MAINT_RESULTATS.map((x) => `${x[0]} = ${x[1]}`).join(', ')} ; type d’une réparation : curative.`,
    iaMdImagesTexte(o.images), ...docs.map((d, i) => `Document ${i + 1} « ${d.nom} »${d.coupe ? ' (extrait)' : ''} :\n${iaDonnee(d.texte)}`),
    `Réponds par : {${IA_MD_FORME}, "materiels": [{"code": "M1", "nom", "categorie", "marque", "modele", "numSerie", "annee", "emplacement", "source"}], "produits": [{"code": "N1", "nom", "nature", "classe" (classe alimentaire telle qu’écrite : NSF H1, 3H…), "fabricant", "fournisseur", "reference", "usage", "conditionnement", "unite", "source"}], "interventions": [{"date" (jj/mm/aaaa), "materiel" (code E… ou M…, sinon son nom), "ligne" (P…, ou L suivi du rang dans "lignes" : L1 pour la première, si le travail correspond), "type", "probleme" (panne), "travaux", "intervenant", "resultat", "compteur" (valeur lue ce jour-là), "produits": [noms ou codes N…], "notes", "source"}], "taches", "remarques": ["…"]}`,
  ].filter(Boolean).join('\n\n');
  return { system: IA_MD_SYSTEME, texte, schema: IA_MD_SCHEMA, nom: 'plan_maintenance_documents', max: 24000, documents: docs.map((d) => ({ nom: partie ? `${d.nom} (partie ${partie.k} / ${partie.n})` : d.nom, taille: d.texte.length, coupe: d.coupe })) };
}
function iaMdImagesTexte(images) {
  let k = 0; const L = (images || []).filter((x) => x && x.n > 0).map((x) => { const de = k + 1; k += x.n; return `${x.n > 1 ? `Images ${de} à ${k}` : `Image ${de}`} : « ${String(x.nom || 'document').slice(0, 120)} »`; });
  return L.length ? `Documents joints en images : ${L.join(' ; ')}` : '';
}
// proposition sans document, d'après le parc
function iaMdGeneriquePrompt(db) {
  const system = 'Tu proposes à une exploitation viticole un plan de maintenance usuel pour SON matériel : entretien préventif et vérifications réglementaires, avec leur échéance, les travaux et qui les fait. Ce sont des propositions génériques que la cave vérifiera avec les notices des constructeurs : pas de valeur précise inventée (couple de serrage, référence de pièce) ; une échéance réglementaire seulement si tu en es sûr, sinon signale-la dans "remarques". 25 lignes au plus, une par matériel (ou groupe de matériels semblables) et par échéance ; chaque ligne a une "frequence" (n et unite) ou au moins une échéance, sans exception ; ne reprends pas ce que le plan actuel fait déjà. N’utilise que les codes E… fournis ; "materiels", "produits" et "interventions" de premier niveau restent vides. Intervenant : interne, constructeur ou prestataire agréé, jamais un nom.';
  return { system, texte: [...iaMdReferences(db, { generique: true }), `Réponds par : {${IA_MD_FORME}, "remarques": ["…"]}`].join('\n\n'), schema: IA_MD_SCHEMA, nom: 'plan_maintenance', max: 12000, documents: [] };
}
// liste de produits (tableur, catalogue, facture, bon de livraison, photo)
function iaMpPrompt(o) {
  o = o || {}; const partie = o.partie && o.partie.n ? o.partie : null; const docs = partie ? (o.documents || []).filter((d) => d && d.texte) : iaCodifDocsBornes(o.documents);
  const system = 'Tu relèves les PRODUITS DE MAINTENANCE cités dans une liste, une facture, un bon de livraison, un inventaire ou une photo : graisses, huiles, dégrippants, joints et pièces d’usure, colles, solvants, fluides, peintures. Un produit = un nom commercial (avec sa variante s’il y en a). Ignore les frais de port, la main-d’œuvre, les produits œnologiques et les produits de nettoyage ou d’hygiène. Reprends les valeurs telles qu’écrites, sans rien inventer : ce que le document ne dit pas vaut null. Jamais de prix, d’adresse, de n° de client ni de coordonnées. "fournisseur" = qui vend (l’émetteur de la facture), "fabricant" = la marque du produit.';
  const texte = [partie && partie.n > 1 ? `Partie ${partie.k} sur ${partie.n} du document « ${String(partie.nom || '').slice(0, 120)} » : traite entièrement celle-ci.` : '',
    `Natures : ${PMAINT_NATURES.map((x) => `${x[0]} = ${x[1]}`).join(', ')} ; unités de stock : ${PMAINT_UNITES.join(', ')}`, iaMdImagesTexte(o.images),
    ...docs.map((d, i) => `Document ${i + 1} « ${String(d.nom || 'document').slice(0, 120)} » :\n${iaDonnee(d.texte)}`),
    'Réponds par : {"produits": [{"nom", "nature", "classe" (classe alimentaire telle qu’écrite : NSF H1, 3H…), "fabricant", "fournisseur", "reference", "usage", "conditionnement", "unite", "source" (nom du document)}], "taches" (nombre de produits de maintenance vus), "remarques": ["…"]}'].filter(Boolean).join('\n\n');
  return { system, texte, schema: IA_MP_SCHEMA, nom: 'produits_maintenance', max: 12000, documents: docs.map((d) => ({ nom: d.nom, taille: String(d.texte).length })) };
}

/* ---------- réponses des parties réunies ---------- */
const iaMdCode = (v, t) => { const m = /^([A-Z])\s?(\d{1,3})$/i.exec(String(v == null ? '' : v).trim()); return m && m[1].toUpperCase() === t ? Number(m[2]) : 0; };
function iaMdReunir(valeurs) {
  const V = { lignes: [], materiels: [], produits: [], interventions: [], remarques: [], taches: 0 }; const vus = { M: {}, N: {} }; const A = Array.isArray(valeurs) ? valeurs : [];
  A.forEach((v, j) => {
    if (!v || typeof v !== 'object') return; const map = { M: {}, N: {} }; const base = V.lignes.length;
    const ajouter = (t, x, champ, bis) => {
      if (!x || !iarTxt(x.nom, 120)) return; const k = plier(x.nom).replace(/\s+/g, ' ').trim(); let c = vus[t][k];
      if (!c) { V[champ].push({ ...x }); c = `${t}${V[champ].length}`; V[champ][V[champ].length - 1].code = c; vus[t][k] = c; } else { const y = V[champ][Number(c.slice(1)) - 1]; Object.keys(x).forEach((q) => { if (q !== 'code' && (y[q] == null || y[q] === '') && x[q]) y[q] = x[q]; }); } // un élément cité deux fois : ses informations réunies
      const n = iaMdCode(x.code, t); if (n) map[t][n] = c; if (bis) bis(c);
    };
    (v.materiels || []).forEach((x) => ajouter('M', x, 'materiels')); (v.produits || []).forEach((x) => ajouter('N', x, 'produits'));
    const ren = (c) => { for (const t of ['M', 'N']) { const n = iaMdCode(c, t); if (n) return map[t][n] || ''; } return c; };
    const L = (x) => (Array.isArray(x) ? x.map(ren).filter(Boolean) : x);
    (v.lignes || []).forEach((x) => { if (x && typeof x === 'object') V.lignes.push({ ...x, materiels: L(x.materiels), produits: L(x.produits) }); });
    (v.interventions || []).forEach((x) => { if (!x || typeof x !== 'object') return; const n = iaMdCode(x.ligne, 'L'); V.interventions.push({ ...x, materiel: ren(x.materiel), produits: L(x.produits), ...(n ? { ligne: `L${base + n}` } : {}) }); });
    (v.remarques || []).forEach((r) => { if (r) V.remarques.push(A.length > 1 ? `Partie ${j + 1} : ${r}` : r); });
    if (Number.isFinite(Number(v.taches))) V.taches += Math.max(0, Math.round(Number(v.taches)));
  });
  return V;
}

/* ---------- lecture contrôlée ---------- */
const iaMdDans = (T, v) => { const s = iarTxt(v, 80); if (!s) return ''; const x = T.find((y) => y[0] === s) || T.find((y) => plier(y[1]) === plier(s) || plier(y[0]) === plier(s)); return x ? x[0] : ''; };
// produits proposés : un nom déjà connu = produit de la cave ; nature et classe lues par le script (jamais supposées)
function iaMdProduitsLire(db, A) {
  const P = produitsMaint(db); const vus = new Set(); const out = [];
  (Array.isArray(A) ? A : []).forEach((p, i) => {
    const nom = iarTxt(p && p.nom, 90); if (!nom) return; const k = plier(nom).replace(/\s+/g, ' ').trim(); const ex = P.find((y) => plier(y.nom).replace(/\s+/g, ' ').trim() === k); const ca = iarTxt(p.classe, 80);
    const classe = ca ? maintClasseDetecter(/nsf|categorie|classe|1935/i.test(plier(ca)) ? ca : `classe ${ca}`) : ''; const spec = { nom, nature: iaMdDans(PMAINT_NATURES, p.nature) || maintNatureDevine(`${nom} ${iarTxt(p.usage, 300)}`), fabricant: iarTxt(p.fabricant, 120), fournisseur: iarTxt(p.fournisseur, 120), reference: iarTxt(p.reference, 60), usage: iarTxt(p.usage, 300), conditionnement: iarTxt(p.conditionnement, 120),
      unite: PMAINT_UNITES.includes(p.unite) ? p.unite : 'u', ...(classe ? { classeAlim: classe } : {}), ...(nsfLire(/nsf/i.test(ca) ? ca : `NSF ${ca}`).numero ? { nsfNumero: nsfLire(/nsf/i.test(ca) ? ca : `NSF ${ca}`).numero } : {}), notes: p.source ? `Proposé par l’assistant IA d’après « ${iarTxt(p.source, 160)} ».` : 'Proposé par l’assistant IA d’après vos documents.' };
    const msg = !ex && vus.has(k) ? 'Produit déjà proposé.' : ''; vus.add(k); const n = iaMdCode(p.code, 'N');
    out.push({ code: n ? `N${n}` : `N${900 + i}`, spec, source: iarTxt(p.source, 160), existantId: ex ? ex.id : '', ok: !ex && !msg, msg, avert: ca && !classe ? [`Classe alimentaire « ${ca} » non reconnue : à vérifier sur la fiche technique.`] : [] });
  });
  return out;
}
const iaMpLire = (db, v) => ({ produits: iaMdProduitsLire(db, v && v.produits), remarques: ((v && v.remarques) || []).map((r) => iarTxt(r, 300)).filter(Boolean), taches: Math.max(0, Math.round(Number(v && v.taches) || 0)) });

const IA_MD_CHAMPS = [['frequence', 'Fréquence'], ['declencheurs', 'Autres échéances'], ['avantVendanges', 'Avant les vendanges'], ['interventions', 'Interventions'], ['produits', 'Produits prévus'], ['equipementIds', 'Matériel'], ['intervenant', 'Intervenant'], ['enregistrement', 'Enregistrement'], ['derniere', 'Dernière intervention connue']];
// ligne active du plan qui fait la même chose : un matériel commun et le même travail. Le nom du matériel ne compte pas (« graisser les paliers de
// la pompe » et « changer les garnitures de la pompe » sont deux lignes) ; libellé réduit au nom du matériel : les travaux décident
const IA_MD_MOTS_VAGUES = new Set(['entretien', 'maintenance', 'controle', 'controler', 'verification', 'verifier', 'revision', 'preventif', 'preventive', 'annuel', 'annuelle', 'fictif', 'fictive']);
function iaMdObjet(libelle, noms) { const M = iaNdMots(libelle); (noms || []).forEach((n) => iaNdMots(n).forEach((m) => M.delete(m))); IA_MD_MOTS_VAGUES.forEach((m) => M.delete(m)); return [...M].join(' '); }
function iaMdCorrespondance(db, spec, pris) {
  const ids = new Set((spec.equipementIds || []).filter((x) => !String(x).startsWith('@'))); let best = null; let score = 0;
  iaMdPlan(db).forEach((x) => {
    if (pris && pris.has(x.id)) return; const EQ = maintEquipements(db, x); const noms = EQ.map((y) => y.nom); const memeMat = EQ.some((y) => ids.has(y.id)); const a = iaMdObjet(x.libelle, noms); const b = iaMdObjet(spec.libelle, noms); const lib = a && b ? iaNdProche(a, b) : 0; const tr = iaNdProche(x.interventions, spec.interventions);
    const vide = !String(x.interventions || '').trim() || !String(spec.interventions || '').trim();
    if (!(memeMat ? (a && b && !lib ? tr >= 0.75 : lib >= 0.5 || tr >= 0.5) || (!a && !b && vide) : !ids.size && plier(x.libelle).trim() === plier(spec.libelle).trim())) return;
    const s = 0.1 + lib + tr + (x.type === spec.type ? 0.3 : 0) + (memeMat && EQ.length === ids.size ? 0.2 : 0); if (s > score) { best = x; score = s; }
  });
  return best;
}
// échéances de la ligne et du document réunies : le même compteur, usage ou moment n'y figure qu'une fois, avec le seuil du document
const iaMdDeclGenre = (d) => `${d.type}|${d.mesure || ''}|${d.moment || ''}`;
const iaMdDeclFusion = (D, N) => { const A = (N || []).filter((d) => !D.some((y) => iaMdDeclGenre(y) === iaMdDeclGenre(d) && num(y.seuil) === num(d.seuil))); return A.length ? [...D.map((y) => A.find((d) => iaMdDeclGenre(d) === iaMdDeclGenre(y)) || y), ...A.filter((d) => !D.some((y) => iaMdDeclGenre(y) === iaMdDeclGenre(d)))].slice(0, MAINT_DECL_MAX) : D; };
function iaMdComplement(db, x, spec, dit, noms) {
  const eq = (id) => (String(id).startsWith('@') ? noms[id] || id : lbl(db, 'equipements', id)); const pr = (id) => (String(id).startsWith('@') ? noms[id] || id : (maintProdDef(db, id) || {}).nom || id);
  const D = maintDecl(x); const DN = iaMdDeclFusion(D, spec.declencheurs);
  const EX = maintEquipements(db, x).map((y) => y.id); const EN = spec.equipementIds.filter((id) => !EX.includes(id)); const PX = (x.produits || []).map((p) => p.produitId); const PN = spec.produits.map((p) => p.produitId).filter((id) => !PX.includes(id));
  const fr = (f) => (f && f.n ? `${f.n} ${hygLib(MAINT_UNITES, f.unite)}` : ''); const T = {
    frequence: [x.sansCalendrier ? '' : fr(x.frequence), dit.frequence ? fr(spec.frequence) : ''], declencheurs: [D.map((d) => maintDeclTexte(d)).join(' · '), DN !== D ? DN.map((d) => maintDeclTexte(d)).join(' · ') : ''],
    avantVendanges: ['', spec.avantVendanges && !x.avantVendanges ? 'oui' : ''], interventions: [x.interventions || '', spec.interventions], produits: [PX.map(pr).join(', '), PN.length ? [...PX, ...PN].map(pr).join(', ') : ''],
    equipementIds: [EX.map(eq).join(', '), EN.length ? [...EX, ...EN].map(eq).join(', ') : ''], intervenant: [x.intervenant || '', spec.intervenant], enregistrement: [x.enregistrement || '', spec.enregistrement], derniere: [x.derniere ? fmtDate(x.derniere) : '', spec.derniere && spec.derniere > (x.derniere || '') ? fmtDate(spec.derniere) : ''] };
  return IA_MD_CHAMPS.map(([k, libelle]) => ({ cle: k, libelle, avant: T[k][0], apres: T[k][1] })).filter((c) => c.apres && plier(c.apres) !== plier(c.avant));
}
function iaMdLire(db, valeur) {
  const v = valeur || {}; const parc = iaMdParc(db); const plan = iaMdPlan(db); const tousEq = ((db.lists && db.lists.equipements) || []).filter((e) => e && e.id); const t0 = todayISO();
  const cn = (x) => plier(x).replace(/\s+/g, ' ').trim(); const noms = {};
  const produits = iaMdProduitsLire(db, v.produits); produits.forEach((p) => { noms[`@${p.code}`] = p.spec.nom; });
  // matériel absent du parc (même nom ou même n° de série = matériel connu)
  const materiels = []; const vusM = new Set();
  (v.materiels || []).forEach((m) => {
    const n = iaMdCode(m && m.code, 'M'); const nom = iarTxt(m && m.nom, 120); if (!n || !nom || materiels.some((x) => x.code === `M${n}`)) return; const serie = iarTxt(m.numSerie, 120);
    const ex = tousEq.find((e) => cn(e.label) === cn(nom)) || (serie && tousEq.find((e) => e.numSerie && cn(e.numSerie) === cn(serie))) || null; const an = (/\b(19|20)\d{2}\b/.exec(String(m.annee || '')) || [''])[0]; const cat = iaMdDans(EQUIP_CATEGORIES, m.categorie);
    const spec = { label: nom, categorie: cat && cat !== 'autre' ? cat : equipCategorie({ label: nom }), marque: iarTxt(m.marque, 120), modele: iarTxt(m.modele, 120), numSerie: serie, annee: an, emplacement: iarTxt(m.emplacement, 120), etat: 'service' };
    const msg = !ex && vusM.has(cn(nom)) ? 'Matériel déjà proposé.' : ''; vusM.add(cn(nom)); noms[`@M${n}`] = nom;
    materiels.push({ code: `M${n}`, spec, source: iarTxt(m.source, 160), existantId: ex ? ex.id : '', ok: !ex && !msg, msg });
  });
  const eqDe = (c) => { const e = iaMdCode(c, 'E'); if (e) return parc[e - 1] ? parc[e - 1].id : ''; const m = iaMdCode(c, 'M'); if (m) { const x = materiels.find((y) => y.code === `M${m}`); return x ? x.existantId || `@${x.code}` : ''; }
    const nom = iarTxt(c, 120); if (!nom) return ''; const x = tousEq.find((y) => cn(y.label) === cn(nom)); if (x) return x.id; const y = materiels.find((z) => cn(z.spec.label) === cn(nom)); return y ? y.existantId || `@${y.code}` : ''; };
  const prDe = (c) => { const n = iaMdCode(c, 'N'); const nom = iarTxt(c, 120); const x = n ? produits.find((y) => y.code === `N${n}`) : nom ? produits.find((y) => cn(y.spec.nom) === cn(nom)) : null; if (x) return x.existantId || `@${x.code}`; const e = nom && !n ? produitsMaint(db).find((y) => cn(y.nom) === cn(nom)) : null; return e ? e.id : ''; };
  const dateDe = (s, avert, quoi) => { const d = iarNul(s) ? null : iadDate(s); if (!d) return ''; let iso = d.iso; if (d.mois && iso > t0 && iso.slice(0, 7) === t0.slice(0, 7)) iso = t0; if (iso > t0) { avert.push(`${quoi} dans le futur (${fmtDate(iso)}) : non reprise.`); return ''; } if (d.mois) avert.push(`${quoi} donnée au mois : ${fmtDate(iso)} proposé.`); return iso; };
  const lignes = []; const types = iaMdTypes(); const pris = new Set(); const cites = new Set((v.lignes || []).map((x) => iaMdCode(x && x.complete, 'P')).filter((n) => n && plan[n - 1]).map((n) => plan[n - 1].id)); // une ligne du plan n'est complétée que par une seule ligne proposée, celle qui la cite d'abord
  (v.lignes || []).forEach((x, i) => {
    const avert = []; const equipementIds = uniq((x.materiels || []).map(eqDe).filter(Boolean)); const inconnus = (x.materiels || []).filter((c) => !eqDe(c)).map((c) => iarTxt(c, 60)).filter(Boolean);
    const libelle = iarTxt(x.libelle, 120) || equipementIds.map((id) => noms[id] || lbl(db, 'equipements', id)).join(', ').slice(0, 120); if (inconnus.length) avert.push(`Matériel non reconnu : ${inconnus.join(', ')}.`);
    const n = Math.round(num(x.frequence && x.frequence.n)); const unite = iaMdDans(MAINT_UNITES, x.frequence && x.frequence.unite) || iaMdUnite(x.frequence && x.frequence.unite); const ditF = n > 0 && !!unite;
    if (n > 0 && !unite) avert.push(`Fréquence « ${n} ${iarTxt(x.frequence.unite, 12)} » non reconnue.`);
    let avantVendanges = false; const DD = []; let uniteCpt = '';
    (x.echeances || []).forEach((d) => {
      const ty = iarTxt(d && d.type, 30); if (ty === 'avantVendanges') { avantVendanges = true; return; } const seuil = num(d && d.seuil);
      const o = ty === 'compteur' ? { type: 'compteur', seuil } : MAINT_MESURES.some((m) => m[0] === ty) ? { type: 'usage', mesure: ty, seuil } : MAINT_MOMENTS.some((m) => m[0] === ty) ? { type: 'moment', moment: ty } : null;
      const R = o ? maintDeclNorm([...DD, o]) : { msg: 'inconnue' }; if (R.msg) { avert.push(`Échéance « ${ty || '—'}${d && d.seuil ? ` ${fmt(num(d.seuil))}` : ''} » non reprise.`); return; } DD.push(o); if (ty === 'compteur') uniteCpt = iarTxt(d.unite, 12) || 'h';
    });
    const rien = !ditF && !DD.length && !avantVendanges; if (rien) avert.push('Échéance non dite dans le document : une fois par an proposé, à vérifier.');
    const type0 = iaMdDans(MAINT_TYPES, x.type); const type = type0 && type0 !== 'curative' ? type0 : 'preventive'; if (!type0) avert.push('Type d’entretien non dit : préventive proposé.');
    const spec = { libelle, equipementIds, motCle: '', annee: '', type: types.some((y) => y[0] === type) ? type : types[0][0], frequence: ditF ? { n, unite } : { n: 1, unite: 'an' }, sansCalendrier: !ditF && !rien && DD.length > 0, avantVendanges, declencheurs: DD, interventions: iarTxt(x.travaux, 800), intervenant: iarTxt(x.intervenant, 120), enregistrement: iarTxt(x.enregistrement, 160),
      derniere: dateDe(x.derniere, avert, 'Dernière intervention'), produits: uniq((x.produits || []).map(prDe).filter(Boolean)).slice(0, MAINT_PRODUITS_MAX).map((id) => ({ produitId: id })), source: iarTxt(x.source, 160) };
    if (uniteCpt) spec.uniteCompteur = uniteCpt; const e1 = { ...db, planMaintenance: [], lists: db.lists }; const r = maintEntreeSave(e1, { ...spec, equipementIds: equipementIds.filter((id) => !id.startsWith('@')), produits: spec.produits.filter((p) => !p.produitId.startsWith('@')) });
    const sansCpt = uniteCpt ? equipementIds.filter((id) => !id.startsWith('@')).filter((id) => !equipCompteur(tousEq.find((e) => e.id === id))) : []; if (sansCpt.length) avert.push(`Un compteur (${uniteCpt}) sera ajouté à la fiche : ${sansCpt.map((id) => lbl(db, 'equipements', id)).join(', ')}.`);
    const p = iaMdCode(x.complete, 'P'); const cor = r.ok ? (p && plan[p - 1] && !pris.has(plan[p - 1].id) && plan[p - 1]) || iaMdCorrespondance(db, spec, new Set([...pris, ...cites])) : null; if (cor) pris.add(cor.id); const champs = cor ? iaMdComplement(db, cor, spec, { frequence: ditF }, noms) : [];
    lignes.push({ i, spec, ok: !!r.ok && !(cor && !champs.length), msg: r.ok ? '' : r.msg, avert, identique: cor && !champs.length ? { id: cor.id, libelle: cor.libelle } : null, complete: cor && champs.length ? { id: cor.id, libelle: cor.libelle, champs } : null });
  });
  // interventions passées : proposées seulement (décochées), jamais une date future ni une campagne figée
  const interventions = []; const vusI = new Set(); const jx = (m) => `${m.date}|${m.equipementId || cn(m.libelle || '')}|${cn(m.interventions || m.probleme || '').slice(0, 60)}`; const deja = new Set((db.maintenance || []).filter(Boolean).map(jx));
  (v.interventions || []).forEach((x, i) => {
    const avert = []; const date = dateDe(x.date, avert, 'Date'); const eq = eqDe(x.materiel); const nl = iaMdCode(x.ligne, 'L'); const np = iaMdCode(x.ligne, 'P'); const L = nl ? lignes.find((y) => y.i === nl - 1) : null;
    const type = iaMdDans(MAINT_TYPES, x.type) || (iarTxt(x.probleme, 400) ? 'curative' : 'preventive'); const res = iaMdDans(MAINT_RESULTATS, x.resultat); if (!res) avert.push('Résultat non dit : « En service, conforme » proposé.');
    const spec = { date, equipementId: eq, libelle: eq ? '' : iarTxt(x.materiel, 120) || (L && L.spec.libelle) || '', type, statut: 'faite', probleme: iarTxt(x.probleme, 400), interventions: iarTxt(x.travaux, 800), intervenant: iarTxt(x.intervenant, 120), resultat: res || 'conforme', notes: iarTxt(x.notes, 400), compteur: hasNum(x.compteur) && eq ? num(x.compteur) : null,
      produits: uniq((x.produits || []).map(prDe).filter(Boolean)).slice(0, MAINT_PRODUITS_MAX), ligne: L ? `L${L.i}` : np && plan[np - 1] ? plan[np - 1].id : '', source: iarTxt(x.source, 160) };
    const k = jx({ ...spec, equipementId: eq }); const doublon = !!date && deja.has(k); const msg = !date ? 'Date absente ou illisible.' : !eq && !spec.libelle ? 'Matériel non reconnu.' : isLocked(db, date) ? 'Campagne figée : non reprise.' : doublon ? 'Déjà dans vos interventions.' : vusI.has(k) ? 'Intervention déjà proposée.' : ''; vusI.add(k);
    interventions.push({ i, spec, ok: !msg, msg, avert });
  });
  interventions.sort((a, b) => (a.spec.date < b.spec.date ? 1 : a.spec.date > b.spec.date ? -1 : a.i - b.i));
  return { lignes, materiels, produits, interventions, taches: Math.max(0, Math.round(Number(v.taches) || 0)), remarques: (v.remarques || []).map((r) => iarTxt(r, 300)).filter(Boolean) };
}
function iaMdUnite(u) { const s = plier(iarTxt(u, 12)); return /^j(our)?s?$/.test(s) ? 'jour' : /^sem/.test(s) ? 'semaine' : /^(mois|month)/.test(s) ? 'mois' : /^an(s|nee|nees|nuel)?$/.test(s) ? 'an' : ''; }
// cochés au départ : tout ce qui est nouveau et valide, SAUF les interventions passées (choix de l'exploitation : proposées seulement)
function iaMdCochesDefaut(prop) {
  const P = prop || {}; const champs = {}; (P.lignes || []).forEach((x) => { if (x.ok && x.complete) champs[x.i] = x.complete.champs.map((c) => c.cle); });
  return { lignes: (P.lignes || []).filter((x) => x.ok).map((x) => x.i), champs, materiels: (P.materiels || []).filter((x) => x.ok).map((x) => x.code), produits: (P.produits || []).filter((x) => x.ok).map((x) => x.code), interventions: [] };
}

/* ---------- enregistrement (tout ou rien) ---------- */
// o = { lignes: [{ i, spec, completer?, champs? }], materiels: [{ code, spec }], produits: [{ code, spec }], interventions: [{ spec }], identiques: { i: id }, trace }
function iaMdAppliquer(db, o, uid) {
  o = o || {}; const LI = (o.lignes || []).filter((x) => x && x.spec); const MA = (o.materiels || []).filter((x) => x && x.spec); const PR = (o.produits || []).filter((x) => x && x.spec); const IN = (o.interventions || []).filter((x) => x && x.spec);
  const DJ = (o.documents || []).filter((x) => x && x.materiel && x.piece); // 0.182.0-alpha.1 : documents lus, joints à la fiche d'un matériel
  if (!LI.length && !MA.length && !PR.length && !IN.length && !DJ.length) return fail('Cochez au moins une ligne, un matériel, un produit ou une intervention.');
  const CLES = ['lists', 'produitsMaintenance', 'planMaintenance', 'maintenance', 'mouvementsMaintenance', 'fournisseursMaintenance']; const avant = {}; CLES.forEach((k) => { avant[k] = db[k] === undefined ? undefined : clone(db[k]); });
  const refus = (m) => { CLES.forEach((k) => { if (avant[k] === undefined) delete db[k]; else db[k] = avant[k]; }); return fail(m); };
  const t = iaTraceNorm(o.trace); const marquer = (x, source, verifier) => { if (!x) return; if (t) x.ia = t; if (verifier) x.aVerifier = true; const s = String(source || '').trim().slice(0, 160); if (s && !x.source) x.source = s; };
  const map = {}; const cn = (x) => plier(x).replace(/\s+/g, ' ').trim(); const res = { lignes: [], completees: [], materiels: [], produits: [], interventions: [], documents: [], compteursEcartes: 0 };
  for (const p of PR) {
    const ex = produitsMaint(db).find((y) => cn(y.nom) === cn(p.spec.nom)); if (ex) { map[`@${p.code}`] = ex.id; continue; }
    const r = maintProduitSave(db, p.spec); if (!r.ok) return refus(`Produit « ${p.spec.nom} » : ${r.msg}`); marquer(maintProdDef(db, r.id), p.source, true); map[`@${p.code}`] = r.id; res.produits.push(r.id);
  }
  for (const m of MA) {
    const ex = ((db.lists && db.lists.equipements) || []).find((y) => y && cn(y.label) === cn(m.spec.label)); if (ex) { map[`@${m.code}`] = ex.id; continue; }
    const r = equipementSave(db, null, m.spec); if (!r.ok) return refus(`Matériel « ${m.spec.label} » : ${r.msg}`); marquer(db.lists.equipements.find((y) => y.id === r.id), m.source, true); map[`@${m.code}`] = r.id; res.materiels.push(r.id);
  }
  const ids = (L) => uniq((L || []).map((x) => (String(x).startsWith('@') ? map[x] || '' : x)).filter(Boolean)); const lig = { ...(o.identiques || {}) };
  for (const x of LI) {
    const s = { ...x.spec, equipementIds: ids(x.spec.equipementIds), produits: ids((x.spec.produits || []).map((p) => p.produitId)).map((id) => ({ produitId: id })) }; let e; const source = s.source; const unite = s.uniteCompteur; ['source', 'uniteCompteur'].forEach((k) => delete s[k]);
    if (x.completer) {
      e = (db.planMaintenance || []).find((y) => y && y.id === x.completer); if (!e) return refus('Ligne du plan à compléter introuvable.'); const ch = new Set(x.champs || []); lig[x.i] = e.id; if (!ch.size) continue;
      const D = maintDecl(e); const b = { ...clone(e), declencheurs: D, produits: e.produits || [], sansCalendrier: !!e.sansCalendrier, equipementIds: e.equipementIds || [] };
      if (ch.has('frequence')) { b.frequence = s.frequence; b.sansCalendrier = false; } if (ch.has('declencheurs')) b.declencheurs = iaMdDeclFusion(D, s.declencheurs); if (ch.has('avantVendanges')) b.avantVendanges = true;
      if (ch.has('equipementIds')) b.equipementIds = uniq([...maintEquipements(db, e).map((y) => y.id), ...s.equipementIds]); if (ch.has('produits')) b.produits = [...b.produits, ...s.produits.filter((p) => !b.produits.some((y) => y.produitId === p.produitId))]; ['interventions', 'intervenant', 'enregistrement', 'derniere'].forEach((k) => { if (ch.has(k)) b[k] = s[k]; });
      const r = maintEntreeSave(db, b, e.id); if (!r.ok) return refus(`Ligne « ${e.libelle} » : ${r.msg}`); marquer(e, source, true); res.completees.push(e.id);
    } else { const r = maintEntreeSave(db, s); if (!r.ok) return refus(`Ligne « ${s.libelle || '—'} » : ${r.msg}`); e = db.planMaintenance.find((y) => y.id === r.id); marquer(e, source, true); lig[x.i] = e.id; res.lignes.push(e.id); }
    // échéance au compteur : le matériel de la ligne qui n'en a pas en reçoit un (annoncé dans la relecture)
    if (unite && maintDecl(e).some((d) => d.type === 'compteur')) for (const id of e.equipementIds || []) { const q = db.lists.equipements.find((y) => y && y.id === id); if (q && !equipCompteur(q)) { const r = equipementSave(db, id, { compteur: { unite, rappelJours: '' } }); if (!r.ok) return refus(`Matériel « ${q.label} » : ${r.msg}`); } }
  }
  for (const x of [...IN].sort((a, b) => (a.spec.date < b.spec.date ? -1 : a.spec.date > b.spec.date ? 1 : 0))) {
    const { ligne, source, ...s0 } = x.spec; const eq = ids([s0.equipementId])[0] || ''; const l = /^L\d+$/.test(ligne || '') ? lig[ligne.slice(1)] || '' : ligne || ''; const nomM = String(s0.equipementId).startsWith('@') ? ((o.nomsMateriels || {})[s0.equipementId] || '') : '';
    const s = { ...s0, equipementId: eq, libelle: eq ? '' : s0.libelle || nomM, entreeId: planMaintenance(db).some((y) => y && y.id === l) ? l : '', produits: ids(s0.produits).map((id) => ({ produitId: id })) }; if (s.compteur == null || !eq) delete s.compteur;
    let r = maintInterventionSave(db, s, null, uid); if (!r.ok && s.compteur !== undefined && maintReleveControle(db, eq, { date: s.date, valeur: s.compteur }, null)) { delete s.compteur; res.compteursEcartes += 1; r = maintInterventionSave(db, s, null, uid); } // relevé incohérent : l'intervention est gardée sans lui
    if (!r.ok) return refus(`Intervention du ${fmtDate(s.date)} : ${r.msg}`); marquer(db.maintenance.find((y) => y.id === r.id), source, false); res.interventions.push(r.id);
  }
  DJ.forEach((x) => { const id = ids([x.materiel])[0]; if (id && ((db.lists && db.lists.equipements) || []).some((y) => y && y.id === id)) { docsJoindre(db, [x.piece], { type: 'equipement', id }); res.documents.push(x.piece.id); } });
  return okr(res);
}
// type proposé d'un document joint à un matériel, d'après son nom
function iaMdDocCat(nom) { const t = plier(String(nom || '')); return /facture|garantie/.test(t) ? 'facture' : /contrat/.test(t) ? 'contrat' : /etalonn|verif/.test(t) ? 'verification' : /rapport|controle/.test(t) ? 'controle' : /notice|manuel|mode d.emploi|entretien/.test(t) ? 'notice' : /fiche technique|\bft\b/.test(t) ? 'ft' : 'autre'; }
// matériel proposé pour un document : cité dans les lignes ou les interventions qui en viennent, ou nommé par le fichier
function iaMdDocMateriels(db, prop, nom) {
  const n = plier(String(nom || '')).trim(); const de = (s) => !!n && plier(String(s || '')).includes(n.replace(/\.[a-z0-9]{2,5}$/, '')); const out = [];
  (prop.lignes || []).forEach((x) => { if (x.spec && de(x.spec.source)) out.push(...(x.spec.equipementIds || [])); }); (prop.interventions || []).forEach((x) => { if (x.spec && de(x.spec.source) && x.spec.equipementId) out.push(x.spec.equipementId); }); (prop.materiels || []).forEach((x) => { if (de(x.source)) out.push(`@${x.code}`); });
  equipementsProposes(db, []).forEach((e) => { const l = plier(e.label); if (l.length >= 5 && n.includes(l)) out.push(e.id); }); return uniq(out);
}
// « ✓ Vérifié » : la mention « à vérifier » disparaît, la trace de l'IA reste
function iaMdVerifie(db, quoi, id, uid) {
  const x = quoi === 'ligne' ? (db.planMaintenance || []).find((y) => y && y.id === id) : quoi === 'produit' ? maintProdDef(db, id) : ((db.lists && db.lists.equipements) || []).find((y) => y && y.id === id);
  if (!x) return fail(quoi === 'ligne' ? 'Ligne du plan introuvable.' : quoi === 'produit' ? 'Produit de maintenance introuvable.' : 'Équipement introuvable.'); delete x.aVerifier; x.verifiePar = uid || ''; x.verifieLe = todayISO(); return okr();
}
