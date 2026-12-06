/* ============ ASSISTANT IA — PLAN DE NETTOYAGE DEPUIS VOS DOCUMENTS (0.67.0-alpha.1, choix validés) ============
   Hygiène › Plan de nettoyage › « 🤖 Proposer un plan » : en plus de la proposition générique (usage planNettoyage, niveau 0, 17ad),
   l'exploitation joint ses documents — protocoles de nettoyage, fiches techniques (FT) et FDS de ses produits, plans de ses
   équipements — et l'IA en tire un plan structuré :
   - usage `planNettoyageDocs` (niveau 2, désactivé par défaut, aperçu et accord à chaque envoi : `chaqueFois`) ;
   - documents lus sur l'appareil, jamais gardés : Word (.docx), OpenDocument (.odt), PDF avec texte, texte (lecteur de la codification,
     16uc) ; PDF scannés et photos envoyés en images (vision) ; FT et FDS déjà jointes aux produits d'hygiène cochées dans la liste
     (`nettoyageDocsJoints`) ;
   - revue (aucun enregistrement direct) : lignes du plan contrôlées par planEntreeSave ; une ligne qui reprend la même cible, la même
     action et un même moment qu'une ligne active du plan est signalée « déjà dans le plan » et décochée (`iaNettoyageDoublon`) ;
     produits d'hygiène absents de la cave proposés à créer (code N…, fiche « à vérifier ») ; locaux et matériel absents de la liste
     « Locaux et matériel à nettoyer » proposés à ajouter (code L…) ;
   - `iaNettoyageDocsAppliquer` : tout ou rien ; produits et locaux cochés créés d'abord, lignes reliées ; un produit non retenu devient
     son type générique ; une ligne qui ne vise que des locaux non retenus est refusée ; chaque ligne garde la trace de l'IA (`ia`),
     `aVerifier` et ses documents sources (`source`) ; chaque produit créé garde `ia` et `aVerifier`.
   Rien de nouveau dans les collections : champs ajoutés (`source`, `ia`, `aVerifier`) gardés par les versions antérieures. */

const IA_NETTOYAGE_DOCS_CATS = ['ft', 'fds', 'autre']; // documents d'un produit d'hygiène proposés à la lecture (pas les attestations)
// FT et FDS déjà jointes aux produits d'hygiène de la cave (non archivés), sans les documents signalés par la garde
function nettoyageDocsJoints(db) {
  const out = [];
  hygListe(db).filter((p) => p && !p.archive).forEach((p) => hygDocs(db, p.id).filter((d) => IA_NETTOYAGE_DOCS_CATS.includes(d.cat) && !(d.garde && d.garde.statut === 'suspect'))
    .forEach((d) => out.push({ id: d.id, nom: d.nom || 'document', cat: d.cat, mime: d.mime || '', produitId: p.id, produit: p.nom })));
  return out.sort((a, b) => frCompareBase(a.produit, b.produit) || (a.cat < b.cat ? -1 : a.cat > b.cat ? 1 : 0));
}

const IA_ND_PRODUIT_LIGNE = { type: 'object', properties: { nom: { type: 'string', nullable: true, maxLength: 120 }, produit: { type: 'string', nullable: true, maxLength: 10 }, type: { type: 'string', nullable: true, maxLength: 30 }, conc: { type: 'number', nullable: true, minimum: 0, maximum: 1000 }, concMax: { type: 'number', nullable: true, minimum: 0, maximum: 1000 }, concUnite: { type: 'string', nullable: true, maxLength: 10 },
  choix: { type: 'array', nullable: true, maxItems: 8, items: { type: 'string', maxLength: 120 } } } }; // 0.81.0-alpha.1 : plage (concMax), produits au choix
const IA_NETTOYAGE_DOCS_SCHEMA = { type: 'object', required: ['lignes'], properties: {
  lignes: { type: 'array', maxItems: 80, items: { type: 'object', required: ['libelle', 'cible', 'action', 'quand'], properties: {
    zone: { type: 'string', nullable: true, maxLength: 20 }, site: { type: 'string', nullable: true, maxLength: 80 }, section: { type: 'string', nullable: true, maxLength: 120 }, libelle: { type: 'string', maxLength: 120 }, complete: { type: 'string', nullable: true, maxLength: 10 },
    cible: { type: 'object', required: ['type'], properties: { type: { type: 'string', maxLength: 20 }, formes: { type: 'array', toutOuRien: true, nullable: true, maxItems: 10, items: { type: 'string', maxLength: 30 } }, categorie: { type: 'string', nullable: true, maxLength: 30 }, locaux: { type: 'array', toutOuRien: true, nullable: true, maxItems: 10, items: { type: 'string', maxLength: 60 } } } },
    action: { type: 'string', maxLength: 30 }, quand: { type: 'array', toutOuRien: true, maxItems: 6, items: IA_HYG_QUAND_ITEM },
    produits: { type: 'array', nullable: true, maxItems: 8, items: IA_ND_PRODUIT_LIGNE },
    mode: { type: 'string', nullable: true, maxLength: 4000 }, contact: { type: 'string', nullable: true, maxLength: 60 }, temperature: { type: 'string', nullable: true, maxLength: 60 }, epi: { type: 'string', nullable: true, maxLength: 160 }, enregistrement: { type: 'string', nullable: true, maxLength: 160 },
    controle: { type: 'string', nullable: true, maxLength: 20 }, controles: { type: 'array', nullable: true, maxItems: 4, items: { type: 'string', maxLength: 20 } }, attendu: { type: 'string', nullable: true, maxLength: 60 },
    encadres: { type: 'array', nullable: true, maxItems: 4, items: { type: 'object', required: ['texte'], properties: { type: { type: 'string', nullable: true, maxLength: 20 }, titre: { type: 'string', nullable: true, maxLength: 60 }, texte: { type: 'string', maxLength: 600 } } } },
    responsable: { type: 'string', nullable: true, maxLength: 120 }, dangers: { type: 'array', nullable: true, maxItems: 8, items: { type: 'string', maxLength: 20 } }, source: { type: 'string', nullable: true, maxLength: 160 } } } },
  produits: { type: 'array', nullable: true, maxItems: 40, items: { type: 'object', required: ['code', 'nom'], properties: {
    code: { type: 'string', maxLength: 10 }, nom: { type: 'string', maxLength: 120 }, type: { type: 'string', nullable: true, maxLength: 30 }, fabricant: { type: 'string', nullable: true, maxLength: 120 }, reference: { type: 'string', nullable: true, maxLength: 60 },
    concMin: { type: 'number', nullable: true, minimum: 0, maximum: 1000 }, concMax: { type: 'number', nullable: true, minimum: 0, maximum: 1000 }, concUnite: { type: 'string', nullable: true, maxLength: 10 },
    contact: { type: 'string', nullable: true, maxLength: 60 }, temperature: { type: 'string', nullable: true, maxLength: 60 }, rincage: { type: 'string', nullable: true, maxLength: 5 }, modeEmploi: { type: 'string', nullable: true, maxLength: 1200 }, matiere: { type: 'string', nullable: true, maxLength: 300 }, couleur: { type: 'string', nullable: true, maxLength: 40 }, bio: { type: 'boolean', nullable: true }, ftDate: { type: 'string', nullable: true, maxLength: 20 }, fdsDate: { type: 'string', nullable: true, maxLength: 20 }, source: { type: 'string', nullable: true, maxLength: 160 } } } },
  locaux: { type: 'array', nullable: true, maxItems: 40, items: { type: 'object', required: ['code', 'label'], properties: { code: { type: 'string', maxLength: 10 }, label: { type: 'string', maxLength: 80 }, source: { type: 'string', nullable: true, maxLength: 160 } } } },
  regles: IA_HYG_REGLE_SCHEMA, // 0.78.0-alpha.1 : règles de fréquence proposées (R1…)
  actions: { type: 'array', nullable: true, maxItems: 10, items: { type: 'object', required: ['code', 'label'], properties: { code: { type: 'string', maxLength: 10 }, label: { type: 'string', maxLength: 60 }, source: { type: 'string', nullable: true, maxLength: 160 } } } }, // 0.81.0-alpha.1 (N16)
  presentation: { type: 'object', nullable: true, properties: { // 0.81.0-alpha.1 (N20) : en-tête, historique, introduction, titres des sections
    entete: { type: 'object', nullable: true, properties: { code: { type: 'string', nullable: true, maxLength: 40 }, version: { type: 'string', nullable: true, maxLength: 20 }, application: { type: 'string', nullable: true, maxLength: 20 }, redacteur: { type: 'string', nullable: true, maxLength: 120 }, approbateur: { type: 'string', nullable: true, maxLength: 120 } } },
    historique: { type: 'array', nullable: true, maxItems: 20, items: { type: 'object', properties: { version: { type: 'string', nullable: true, maxLength: 20 }, date: { type: 'string', nullable: true, maxLength: 20 }, objet: { type: 'string', nullable: true, maxLength: 200 } } } },
    introduction: { type: 'object', nullable: true, properties: { titre: { type: 'string', nullable: true, maxLength: 120 }, lignes: { type: 'array', nullable: true, maxItems: 12, items: { type: 'object', properties: { intitule: { type: 'string', nullable: true, maxLength: 80 }, texte: { type: 'string', nullable: true, maxLength: 1500 } } } } } },
    sections: { type: 'array', nullable: true, maxItems: 20, items: { type: 'string', maxLength: 120 } } } },
  taches: { type: 'integer', nullable: true, minimum: 0, maximum: 2000 }, // tâches vues dans la partie lue (bilan)
  remarques: { type: 'array', nullable: true, maxItems: 20, items: { type: 'string', maxLength: 300 } } } };

// o = { documents: [{ nom, texte }], images: [{ nom, n }] (documents envoyés en images, dans l'ordre), consigne,
//       partie: { k, n, nom } (0.81.0-alpha.1 : une partie d'un document, envoyée à part — texte entier, jamais coupé) }
const IA_ND_SYSTEME = 'Tu reprends dans le plan de nettoyage et de désinfection d’une exploitation viticole (tous ses sites : réception, pressurage, cuverie, tirage, dégorgement, habillage et conditionnement, stockage et expéditions, locaux sociaux, déchets, opérations des prestataires) TOUT ce que disent SES documents : protocoles et plans de nettoyage, tableurs, fiches techniques et FDS de ses produits. Rien n’est « hors plan » : chaque équipement, local, matériel ou déchet traité, chaque action et chaque moment devient une ligne. Reprends les valeurs telles qu’écrites (produits, concentrations, températures, temps de contact, contrôles, enregistrements, responsables, protections) sans rien inventer : une valeur absente reste null. Une ligne = un équipement ou local × une action ; un même équipement garde EXACTEMENT le même libellé pour toutes ses actions (ces lignes forment sa fiche) ; deux équipements différents (intérieur et extérieur, site différent) ne sont jamais réunis. Utilise les identifiants fournis ; un produit cité mais absent de la cave se déclare dans "produits" (code N1, N2…), un local ou matériel absent de la liste dans "locaux" (code L1…), une action absente de la liste dans "actions" (code A1…) — jamais « autre » : séchage, graissage, vidange… sont des actions à déclarer ; chaque produit au choix pour un même usage se déclare aussi (un code par nom commercial) et se cite dans "choix". Une ligne qui précise une ligne du plan actuel (P1, P2…) le dit par "complete". Indique dans "source" le document d’où vient chaque ligne ou produit ; signale dans "remarques" ce qui est ambigu ou contradictoire. La place ne manque pas : ne résume rien, ne regroupe rien pour gagner de la place, ne laisse aucune section de côté ; chaque produit cité se déclare.';
function iaNettoyageDocsPrompt(db, o) {
  o = o || {}; const D = iaNettoyageDonnees(db); const partie = o.partie && o.partie.n ? o.partie : null;
  const docs = partie ? (o.documents || []).filter((d) => d && d.texte).map((d) => ({ nom: String(d.nom || 'document').slice(0, 120), texte: String(d.texte), coupe: false })) : iaCodifDocsBornes(o.documents);
  const plan = planNettoyage(db).filter((x) => x && x.actif !== false).slice(0, 80); const planCodes = iaNdPlanCodes(db);
  const quandTxt = (x) => hygFrequences(x).map((f) => (f.type === 'perso' ? `perso:${f.regleId}` : f.type === 'periodique' ? `periodique ${f.jours || 7} j` : f.type)).join(', '); // 0.78.0-alpha.1 : fréquences structurées, règles de l'exploitation
  const imgs = (o.images || []).filter((x) => x && x.n > 0); let k = 0;
  const imgTxt = imgs.map((x) => { const de = k + 1; k += x.n; return `${x.n > 1 ? `Images ${de} à ${k}` : `Image ${de}`} : « ${String(x.nom || 'document').slice(0, 120)} »`; }).join(' ; ');
  const sites = (db.sites || []).filter((x) => x && x.id && !x.archive);
  const texte = [
    o.consigne ? `Consigne de la cave : ${iarTxt(o.consigne, 2000)}` : '',
    partie ? `Partie ${partie.k} sur ${partie.n} du document « ${String(partie.nom || '').slice(0, 120)} » : les autres parties sont lues à part. Traite ENTIÈREMENT celle-ci ; donne dans "taches" le nombre de tâches (équipement ou local × action) qu’elle contient${partie.k === 1 ? ' ; reprends dans "presentation" l’en-tête (code, version, date d’application, rédacteur, approbateur), l’historique des versions, l’introduction (objet, organisation, règles de sécurité… : intitulé + texte) et les titres des sections' : ' ; reprends dans "presentation" les titres de sections et les parties d’introduction qui y figurent'}.` : 'Donne dans "taches" le nombre de tâches (équipement ou local × action) des documents ; reprends dans "presentation" l’en-tête, l’historique des versions, l’introduction et les titres des sections.',
    `Sites de l’exploitation (identifiant | nom) : ${sites.map((x) => `${x.id} | ${x.nom || x.id}`).join(' ; ') || 'un seul'}`,
    `Contenants (identifiant | type | nombre) : ${(D.contenants || []).map((x) => `${x.id} | ${x.label} | ${x.n}`).join(' ; ') || 'aucun'}`,
    `Équipements (catégorie | libellé | nombre) : ${(D.equipements || []).map((x) => `${x.id} | ${x.label} | ${x.n}`).join(' ; ') || 'aucun'}`,
    `Locaux et matériel à nettoyer (identifiant | libellé) : ${(D.locaux || []).map((x) => `${x.id} | ${x.label}`).join(' ; ') || 'aucun'}`,
    `Produits d’hygiène de la cave (nom | type) : ${(D.produits || []).map((x) => `${x.nom} | ${x.type || '—'}`).join(' ; ') || 'aucun'}`,
    `Plan actuel (code | libellé | action | moments) : ${plan.map((x, i) => `P${i + 1} | ${x.libelle} | ${x.actionId} | ${quandTxt(x)}`).join(' ; ') || 'vide'}`,
    `Zones : ${HYG_ZONES.map((z) => `${z[0]} = ${z[1]}`).join(', ')}\nActions : ${(D.actions || []).map((a) => `${a.id} = ${a.label}`).join(', ')}\nMoments (quand.type et leurs paramètres) :\n${hygFreqsIaTexte(D)}\n${hygReglesIaTexte()}\nTypes de produits : ${HYG_TYPES.map((x) => x[0]).join(', ')} ; unités de concentration : ${HYG_CONC.map((x) => x[0]).join(', ')} (toujours indiquer l’unité lue ; sans unité lisible, conc vaut null ; une plage « 5–10 % » : conc = 5, concMax = 10)\nContrôles (tous ceux du document, dans controles) : ${HYG_CONTROLES.map((x) => x[0]).join(', ')} ; dangers (tous ceux que la ligne maîtrise, dans dangers) : ${HYG_DANGERS.map((x) => x[0]).join(', ')} ; encadrés : ${PLAN_ENCADRES.map((x) => x[0]).join(', ')} (mise en garde bio / biodynamie, sécurité chimique, interdiction)\nCible : {"type": "contenants", "formes": [identifiants de contenants]} | {"type": "equipements", "categorie": "<catégorie>"} | {"type": "locaux", "locaux": [identifiants ou codes L…]} (un équipement sans catégorie qui convient : un local L…)`,
    imgTxt ? `Documents joints en images : ${imgTxt}` : '',
    ...docs.map((d, i) => `Document ${i + 1} « ${d.nom} »${d.coupe ? ' (extrait)' : ''} :\n${iaDonnee(d.texte)}`),
    'Réponds par : {"lignes": [{"site", "zone", "section" (titre de la section du document), "libelle" (même libellé pour toutes les actions d’un équipement), "cible", "action", "quand": [{"type", paramètres de ce type, "texte"}], "produits": [{"nom" (produit de la cave) ou "produit" (code N…) ou "type", "conc", "concMax", "concUnite", "choix": [autres produits au choix : noms ou codes N…]}], "mode" (mode opératoire, recettes de dilution mot pour mot), "contact", "temperature", "epi", "controles": [..], "attendu", "enregistrement" (fiche ou code d’enregistrement), "responsable", "dangers": [..], "encadres": [{"type", "titre", "texte"}], "complete" (P… si la ligne précise une ligne du plan actuel), "source"}], "produits": [{"code": "N1", "nom", "type", "fabricant", "reference", "concMin", "concMax", "concUnite", "contact", "temperature", "rincage": "oui" | "non", "modeEmploi", "matiere" (matière active), "couleur", "bio" (utilisable en bio : true | false | null), "ftDate", "fdsDate" (dates de la fiche technique et de la FDS), "source"}], "locaux": [{"code": "L1", "label", "source"}], "actions": [{"code": "A1", "label", "source"}], "regles": [{"code": "R1", "nom", "declencheurs": [{"type", paramètres}], "conditions": [{"type", paramètres}], "retard", "nonConforme", "source"}], "presentation": {"entete": {"code", "version", "application", "redacteur", "approbateur"}, "historique": [{"version", "date", "objet"}], "introduction": {"titre", "lignes": [{"intitule", "texte"}]}, "sections": ["…"]}, "taches", "remarques": ["…"]}',
  ].filter(Boolean).join('\n\n');
  return { system: IA_ND_SYSTEME, texte, schema: IA_NETTOYAGE_DOCS_SCHEMA, nom: 'plan_nettoyage_documents', max: 24000, planCodes, documents: docs.map((d) => ({ nom: partie ? `${d.nom} (partie ${partie.k} / ${partie.n})` : d.nom, taille: d.texte.length, coupe: d.coupe })) };
}

// ligne du plan existante (active) qui fait déjà ce que propose spec : même action, même type de cible, une cible commune, un moment commun
const iaNdCode = (v) => /^[NLRA]\d{1,3}$/i.test(String(v || '').trim()) ? String(v).trim().toUpperCase() : '';
const iaNdCodeT = (v, t) => { const c = iaNdCode(v); return c && c[0] === t ? c : ''; };
// 0.81.0-alpha.1 : lignes du plan actuel envoyées avec un code P1, P2… (même ordre à l'envoi et à la lecture)
function iaNdPlanCodes(db) { const m = {}; planNettoyage(db).filter((x) => x && x.actif !== false).slice(0, 80).forEach((x, i) => { m[`P${i + 1}`] = x.id; }); return m; }
function iaNettoyageDoublon(db, spec) {
  if (!spec || !spec.cible) return null;
  const cibleReelle = { ...spec.cible, ...(Array.isArray(spec.cible.ids) ? { ids: spec.cible.ids.filter((x) => !String(x).startsWith('@')) } : {}) };
  if (Array.isArray(spec.cible.ids) && spec.cible.ids.length && !cibleReelle.ids.length) return null; // seulement des locaux à créer
  const cles = (c) => new Set(hygCibles(db, c).map((x) => `${x.type}:${x.id}`));
  const A = cles(cibleReelle); if (!A.size) return null;
  // 0.77.0-alpha.1 : moments comparés par fréquence structurée (« vidange » d'avant = « après chaque transfert »…)
  const qk = (f) => (f.type === 'perso' ? `perso:${f.regleId}` : f.type === 'autre' ? `autre:${norm(f.precision || '')}` : f.type === 'moment' ? `moment:${norm(f.texte || '')}` : f.type);
  const QA = new Set((Array.isArray(spec.frequences) ? spec.frequences.map(hygFreqNorm).filter(Boolean) : hygFrequences({ quand: spec.quand || [] })).map(qk)); // 0.78.0-alpha.1 : fréquences proposées
  return planNettoyage(db).find((x) => x && x.actif !== false && x.actionId === spec.actionId && x.cible && x.cible.type === spec.cible.type
    && hygFrequences(x).some((f) => QA.has(qk(f))) && [...cles(x.cible)].some((k) => A.has(k))) || null;
}

// réponse de l'IA → { lignes, produits, locaux, actions, regles, presentation, taches, remarques } contrôlés, sans toucher la base
// 0.81.0-alpha.1 (audit de l'IA, choix validés) : site, zones ajoutées, contrôles, encadrés, température, EPI, enregistrement, plage de
// concentration et produits au choix (un produit par nom commercial) ; actions à créer (A1…) ; catégorie d'équipement absente de la cave →
// local proposé ; ligne qui correspond à une ligne du plan → proposée pour la compléter champ par champ (complete), identique → signalée
function iaNettoyageDocsLire(db, valeur) {
  const v = valeur || {}; const H = hygListe(db).filter((p) => p && !p.archive); const L = locauxDe(db);
  const AH = (db.lists && db.lists.actionsHygiene) || []; const sites = (db.sites || []).filter((x) => x && x.id);
  const hParNom = (n) => (n ? H.find((p) => norm(p.nom).trim() === norm(n).trim()) : null);
  // produits proposés : un nom déjà connu = produit de la cave (pas de création)
  const produits = []; const vusP = new Set();
  (v.produits || []).forEach((p) => {
    const code = iaNdCodeT(p && p.code, 'N'); const nom = iarTxt(p && p.nom, 120); if (!code || !nom || produits.some((x) => x.code === code)) return;
    const ex = hParNom(nom); const type = HYG_TYPES.some((t) => t[0] === p.type) ? p.type : 'autre';
    const avertP = []; const uP = iaHygUnite(p.concUnite); const aConc = hasNum(p.concMin) || hasNum(p.concMax); // 0.67.0-alpha.2 : jamais « % » par défaut
    if (aConc && !uP) avertP.push(`Dose d’emploi ${[p.concMin, p.concMax].filter(hasNum).map((v) => String(v).replace('.', ',')).join(' à ')} sans unité reconnue, non reprise : à saisir d’après la fiche technique.`);
    const spec = { nom, type, fabricant: iarTxt(p.fabricant, 120), reference: iarTxt(p.reference, 60), concMin: uP && hasNum(p.concMin) ? num(p.concMin) : null, concMax: uP && hasNum(p.concMax) ? num(p.concMax) : null,
      concUnite: uP || '%', contact: iarTxt(p.contact, 60), temperature: iarTxt(p.temperature, 60), rincage: ['oui', 'non'].includes(p.rincage) ? p.rincage : '',
      modeEmploi: iarTxt(p.modeEmploi, 1200), composition: iarTxt(p.matiere, 300), couleur: iarTxt(p.couleur, 40), ftDate: (iadDate(p.ftDate) || {}).iso || '', fdsDate: (iadDate(p.fdsDate) || {}).iso || '',
      revendications: p.bio === true ? ((db.lists && db.lists.qualifs) || []).filter((q) => qualifEstBio(q)).map((q) => q.id) : [], // 0.81.0-alpha.1 : fiche du produit (matière active, couleur, bio, dates FT / FDS)
      notes: p.source ? `Proposé par l’assistant IA d’après « ${iarTxt(p.source, 160)} ».` : 'Proposé par l’assistant IA d’après vos documents.' };
    let msg = ''; if (!ex && vusP.has(norm(nom))) msg = 'Produit déjà proposé.'; else if (spec.concMin != null && spec.concMax != null && spec.concMin > spec.concMax) msg = 'Concentration d’emploi : le minimum dépasse le maximum.';
    vusP.add(norm(nom));
    produits.push({ code, spec, source: iarTxt(p.source, 160), existantId: ex ? ex.id : '', ok: !ex && !msg, msg, avert: avertP });
  });
  const locaux = []; const vusL = new Set(); let nL = 0;
  const localAjouter = (code, label, source, auto) => {
    const ex = L.find((y) => norm(y.label) === norm(label)); const dbl = !ex && vusL.has(norm(label)); vusL.add(norm(label));
    const m = /^L(\d+)$/.exec(code); if (m) nL = Math.max(nL, Number(m[1]));
    const x = { code, label, source, existantId: ex ? ex.id : '', ok: !ex && !dbl, msg: dbl ? 'Local déjà proposé.' : '', ...(auto ? { auto: true } : {}) }; locaux.push(x); return x;
  };
  (v.locaux || []).forEach((l) => {
    const code = iaNdCodeT(l && l.code, 'L'); const label = iarTxt(l && l.label, 80); if (!code || !label || locaux.some((x) => x.code === code)) return;
    localAjouter(code, label, iarTxt(l.source, 160));
  });
  // 0.81.0-alpha.1 (N15) : actions à créer (A1…) ; libellé déjà dans la liste = action existante
  const actions = []; const vusA = new Set();
  (v.actions || []).forEach((a) => {
    const code = iaNdCodeT(a && a.code, 'A'); const label = iarTxt(a && a.label, 60); if (!code || !label || actions.some((x) => x.code === code)) return;
    const ex = AH.find((y) => y && norm(y.label) === norm(label)); const dbl = !ex && vusA.has(norm(label)); vusA.add(norm(label));
    actions.push({ code, label, source: iarTxt(a.source, 160), existantId: ex ? ex.id : '', ok: !ex && !dbl, msg: dbl ? 'Action déjà proposée.' : '' });
  });
  // action « autre » (ou vide) d'une ligne : action à créer d'après le début du mode opératoire (« Séchage (4 / 5 jours…) »),
  // signalée « à vérifier » sur la ligne ; un mot inconnu de la liste reste refusé
  const actionsAuto = {}; let nA = actions.reduce((m, a) => Math.max(m, Number(a.code.slice(1)) || 0), 0);
  (Array.isArray(v.lignes) ? v.lignes : []).forEach((x) => {
    if (!x || typeof x !== 'object') return; const av = String(x.action || '').trim(); if (iaNdCodeT(av, 'A') || AH.some((z) => z && (z.id === av || norm(z.label) === norm(av)))) return;
    if (!/^(autre|aucune?|other|-)?$/i.test(av)) return; // un mot inconnu (coquille d'un identifiant) reste refusé
    let label = String(x.mode || '').split(/[(.:;,\n]/)[0].trim();
    if (label.length < 3 || label.length > 40) return; label = label.charAt(0).toUpperCase() + label.slice(1);
    const ex = AH.find((y) => y && norm(y.label) === norm(label)) || actions.find((y) => norm(y.label) === norm(label));
    if (ex) { actionsAuto[av + '|' + (x.mode || '')] = ex.code || ex.id; return; }
    nA += 1; const code = `A${nA}`; actions.push({ code, label, source: iarTxt(x.source, 160), existantId: '', ok: true, msg: '', auto: true }); actionsAuto[av + '|' + (x.mode || '')] = code;
  });
  const pCode = (c) => produits.find((x) => x.code === c); const lCode = (c) => locaux.find((x) => x.code === c);
  const eqs = (db.lists && db.lists.equipements) || []; const types = ((db.lists && db.lists.typesContenant) || []).map((t) => t.id);
  const DN = iaNettoyageDonnees(db); const regles = iaHygReglesLire(db, v.regles, DN); // 0.78.0-alpha.1 : règles de fréquence proposées (R1…)
  const essai = { lists: { actionsHygiene: [...AH, ...actions.filter((a) => a.ok).map((a) => ({ id: `@${a.code}`, label: a.label }))] }, sites: db.sites || [], planNettoyage: [],
    reglesFrequence: [...reglesFrequence(db), ...regles.filter((r) => r.ok).map((r) => ({ id: `@${r.code}`, ...r.spec }))] };
  const planCodes = iaNdPlanCodes(db);
  // un produit cité (nom, code N…) → { produitId } de la cave, { produitId: '@N1', secours } à créer, ou null
  const produitDe = (val, nouveaux) => {
    const s = String(val == null ? '' : val).trim(); if (!s) return null; const code = iaNdCodeT(s, 'N'); const pc = code ? pCode(code) : null;
    if (pc) { if (pc.existantId) return { produitId: pc.existantId }; if (pc.ok) { nouveaux.push(code); return { produitId: `@${code}`, secours: pc.spec.type }; } return null; }
    const h = hParNom(s); if (h) return { produitId: h.id };
    const pn = produits.find((y) => norm(y.spec.nom) === norm(s)); if (pn) { if (pn.existantId) return { produitId: pn.existantId }; if (pn.ok) { nouveaux.push(pn.code); return { produitId: `@${pn.code}`, secours: pn.spec.type }; } }
    return null;
  };
  const nomDe = (id) => { const s = String(id || ''); if (s.startsWith('@')) { const p = pCode(s.slice(1)); return p ? p.spec.nom : s; } return (hygDef(db, s) || {}).nom || s; };
  const lignes = (v.lignes || []).map((x, i) => {
    const c = x.cible || {}; let cible = null; const nouveauxLocaux = []; const avert = []; const nouvellesActions = [];
    if (c.type === 'contenants') cible = { type: 'contenants', formes: uniq((c.formes || []).filter((f) => types.includes(f))) };
    else if (c.type === 'equipements') {
      const ids = eqs.filter((e) => equipCategorie(e) === c.categorie).map((e) => e.id);
      if (ids.length) cible = { type: 'equipements', ids };
      else if (iarTxt(x.libelle, 80)) { // 0.81.0-alpha.1 : catégorie absente de la cave → local ou matériel à nettoyer proposé (même libellé = même local)
        const label = iarTxt(x.libelle, 80); let lc = locaux.find((y) => norm(y.label) === norm(label));
        if (!lc) { nL += 1; lc = localAjouter(`L${nL}`, label, iarTxt(x.source, 160), true); }
        avert.push(`Aucun équipement « ${c.categorie || '—'} » enregistré dans la cave : « ${label} » proposé comme local ou matériel à nettoyer.`);
        cible = { type: 'locaux', ids: lc.existantId ? [lc.existantId] : lc.ok ? [`@${lc.code}`] : [] }; if (!lc.existantId && lc.ok) nouveauxLocaux.push(lc.code);
      } else cible = { type: 'equipements', ids: [] };
    } else if (c.type === 'locaux') {
      cible = { type: 'locaux', ids: uniq((c.locaux || []).map((val) => {
        const code = iaNdCodeT(val, 'L'); const lc = code ? lCode(code) : null;
        if (lc) { if (lc.existantId) return lc.existantId; if (lc.ok) { nouveauxLocaux.push(code); return `@${code}`; } return ''; }
        const y = L.find((z) => z.id === val || norm(z.label) === norm(val)); return y ? y.id : '';
      }).filter(Boolean)) };
    }
    // action : de la liste (identifiant ou libellé) ou à créer (A1…)
    const auto = actionsAuto[`${String(x.action || '').trim()}|${x.mode || ''}`]; const av = auto || String(x.action || '').trim(); let actionId = av; const ac = iaNdCodeT(av, 'A');
    if (auto && iaNdCodeT(auto, 'A')) avert.push(`Action « ${(actions.find((y) => y.code === auto) || {}).label} » absente de la liste : proposée à la création, à vérifier.`);
    if (ac) { const a = actions.find((y) => y.code === ac); actionId = a ? (a.existantId || (a.ok ? `@${ac}` : '')) : ''; if (actionId.startsWith('@')) nouvellesActions.push(ac); }
    else { const y = AH.find((z) => z && (z.id === av || norm(z.label) === norm(av))); if (y) actionId = y.id; }
    const nouveauxProduits = [];
    const prods = (x.produits || []).map((p) => {
      const quoi = p.nom || iaNdCode(p.produit) || (HYG_TYPES.some((t) => t[0] === p.type) ? hygLib(HYG_TYPES, p.type) : '');
      const conc = iaHygConc(p.conc, p.concUnite, avert, quoi);
      const cMax = hasNum(p.concMax) && conc.concUnite && conc.concUnite !== 'pur' && num(p.concMax) > num(conc.conc) && !(conc.concUnite === '%' && num(p.concMax) > 100) ? { concMax: num(p.concMax) } : {};
      const ch = []; (Array.isArray(p.choix) ? p.choix : []).forEach((y) => { const r = produitDe(y, nouveauxProduits); if (r && r.produitId) ch.push(r.produitId); else if (String(y || '').trim()) avert.push(`Produit au choix « ${iarTxt(y, 60)} » non repris : déclarez-le parmi les produits.`); });
      const choix = ch.length ? { choix: uniq(ch) } : {};
      const r = produitDe(p.produit, nouveauxProduits) || produitDe(p.nom, nouveauxProduits);
      if (r) return { ...r, ...conc, ...cMax, ...choix };
      const pc = iaNdCodeT(p.produit, 'N') ? pCode(iaNdCodeT(p.produit, 'N')) : null; const pn = p.nom ? produits.find((y) => norm(y.spec.nom) === norm(p.nom)) : null;
      const type = HYG_TYPES.some((t) => t[0] === p.type) ? p.type : pc ? pc.spec.type : pn ? pn.spec.type : ''; // produit proposé mais refusé : son type
      return type ? { type, ...conc, ...cMax, ...choix } : null;
    }).filter(Boolean);
    const C = uniq([...(Array.isArray(x.controles) ? x.controles : []), x.controle].filter((y) => HYG_CONTROLES.some((z) => z[0] === y)));
    iaHygDefautsAvert({ ...x, controle: C[0] }, avert); // 0.68.0-alpha.3 : valeur par défaut jamais posée en silence
    let F0 = hygFreqsDepuisIa(x.quand, DN, regles); // 0.78.0-alpha.1 : fréquences avec leurs paramètres, règles de la cave et proposées
    if (!F0.length) { F0 = [{ type: 'aLaDemande' }]; avert.push('Fréquence non lue dans le document : « à la demande » par défaut, à vérifier.'); } // 0.81.0-alpha.1 : la ligne n'est plus refusée
    const freqs = hygFrequencesEcrire({}, F0, essai);
    const nouvellesRegles = uniq(freqs.frequences.map(hygFreqNorm).filter(Boolean).filter((f) => String(f.regleId || '').startsWith('@')).map((f) => f.regleId.slice(1)));
    // site lu par son nom (0.81.0-alpha.1, choix validé « zones ajoutées + site »)
    const sv = iarTxt(x.site, 80); const site = sv ? sites.find((s) => s.id === sv || norm(s.nom || '') === norm(sv)) : null;
    if (sv && !site && sites.length > 1) avert.push(`Site « ${sv} » inconnu : ligne sans site, à choisir.`);
    const spec = { zone: HYG_ZONES.some((z) => z[0] === x.zone) ? x.zone : 'autre', libelle: iarTxt(x.libelle, 120), cible, actionId, ...freqs, produits: prods, mode: iarTxt(x.mode, HYG_MODE_MAX), contact: iarTxt(x.contact, 60),
      temperature: iarTxt(x.temperature, 60), epi: iarTxt(x.epi, 160), controle: C[0] || 'visuel', ...(C.length > 1 ? { controles: C } : {}), attendu: iarTxt(x.attendu, 60), enregistrement: iarTxt(x.enregistrement, 160), responsable: iarTxt(x.responsable, 120),
      danger: iaHygDangers(x)[0] || 'biologique', dangers: iaHygDangers(x), enregistrer: true, ...(site ? { siteId: site.id } : {}), ...(Array.isArray(x.encadres) && x.encadres.length ? { encadres: planEncadresNorm(x.encadres) } : {}), source: iarTxt(x.source, 160) };
    const r = planEntreeSave(clone(essai), { ...spec, produits: prods.map(({ secours, ...p }) => p) }); // eslint-disable-line no-unused-vars
    const vide = cible && !((cible.formes || []).length || (cible.ids || []).length);
    const ok = !!r.ok && !vide;
    // 0.81.0-alpha.1 (choix validé « compléter la ligne ») : ligne du plan citée (P…) de même action, sinon la plus proche
    let cand = null;
    if (ok) { const pid = planCodes[String(x.complete || '').trim().toUpperCase()]; const y = pid ? planNettoyage(db).find((z) => z.id === pid) : null; cand = y && y.actionId === spec.actionId && y.cible && spec.cible && y.cible.type === spec.cible.type ? y : iaNettoyageCorrespondance(db, spec); }
    const nomP = (e) => (e.produits || []).map((p) => { const n = p.produitId ? nomDe(p.produitId) : hygLib(HYG_TYPES, p.type) || p.type || ''; const ch = (p.choix || []).map(nomDe); const cc = p.concUnite === 'pur' ? 'pur' : hasNum(p.conc) ? `${hygNb(p.conc)}${p.concMax != null ? ` à ${hygNb(p.concMax)}` : ''} ${p.concUnite || '%'}` : ''; return `${ch.length ? [n, ...ch].join(' ou ') : n}${cc ? ` ${cc}` : ''}`; }).filter(Boolean).join(' + ');
    const dit = { ...(C.length ? spec : { ...spec, controle: 'aucun', controles: null }), ...(iaHygDangers(x).length ? {} : { dangers: [] }) }; // contrôle ou danger non lus : rien à compléter (pas le « visuel » ni le « biologique » par défaut)
    const champs = cand ? iaNettoyageComplementChamps(db, cand, dit, nomP) : [];
    const identique = !!cand && !champs.length;
    return { i, spec, ok, msg: r.ok ? (vide ? 'Aucune cible de la cave ne correspond.' : '') : r.msg, doublon: identique ? { id: cand.id, libelle: cand.libelle } : null,
      complete: cand && champs.length ? { id: cand.id, libelle: cand.libelle, champs } : null, identique, partie: Number(x.partie) || 0, section: iarTxt(x.section, 120),
      nouveauxProduits: uniq(nouveauxProduits), nouveauxLocaux: uniq(nouveauxLocaux), nouvellesRegles, nouvellesActions: uniq(nouvellesActions), avert };
  });
  // présentation du document (N19-N20) : en-tête, historique, introduction, titres de sections rangés par zone quand toutes les lignes d'une zone ont la même section
  let presentation = null; const pr = v.presentation;
  if (pr && typeof pr === 'object') {
    const T = (y, n) => iarTxt(y, n); const e = pr.entete || {};
    const entete = { code: T(e.code, 40), version: T(e.version, 20), application: (iadDate(e.application) || {}).iso || '', redacteur: T(e.redacteur, 80), approbateur: T(e.approbateur, 80) };
    const historique = (pr.historique || []).map((h) => ({ version: T(h && h.version, 20), date: (iadDate(h && h.date) || {}).iso || '', objet: T(h && h.objet, 200) })).filter((h) => h.version || h.objet).slice(0, 50);
    const introduction = planImpIntroNorm(pr.introduction ? { titre: T(pr.introduction.titre, 120), lignes: pr.introduction.lignes } : null);
    const sections = {}; const parZone = {};
    lignes.filter((x) => x.ok && x.section).forEach((x) => { (parZone[x.spec.zone] = parZone[x.spec.zone] || new Set()).add(x.section); });
    Object.keys(parZone).forEach((z) => { if (parZone[z].size === 1) sections[z] = [...parZone[z]][0]; });
    const aEntete = Object.values(entete).some(Boolean);
    if (aEntete || historique.length || introduction.lignes.length || Object.keys(sections).length) presentation = { ...(aEntete ? { entete } : {}), historique, introduction, sections };
  }
  const remarques = (v.remarques || []).map((x) => iarTxt(x, 300)).filter(Boolean);
  const taches = Number.isFinite(Number(v.taches)) ? Math.max(0, Math.round(Number(v.taches))) : 0;
  return { lignes, produits, locaux, actions, regles, presentation, taches, remarques };
}
// proposition générique (sans document, 17ad) mise au même format, doublons marqués
function iaNettoyageGeneriqueLire(db, valeur) {
  const regles = iaHygReglesLire(db, valeur && valeur.regles, iaNettoyageDonnees(db)); // 0.78.0-alpha.1
  return { lignes: iaNettoyageLignes(db, valeur, regles).map((x) => { const d = x.ok ? iaNettoyageDoublon(db, x.spec) : null; return { ...x, avert: x.avert || [], doublon: d ? { id: d.id, libelle: d.libelle } : null, identique: !!d, complete: null, nouveauxProduits: [], nouveauxLocaux: [], nouvellesActions: [], nouvellesRegles: x.nouvellesRegles || [] }; }), produits: [], locaux: [], actions: [], regles, presentation: null, taches: 0, remarques: [] };
}
// cochées par défaut : lignes valides nouvelles ou qui complètent une ligne (tous leurs champs) ; produits, locaux, actions, règles nouveaux ; présentation
function iaNettoyageCochesDefaut(prop) {
  const L = (prop && prop.lignes) || []; const champs = {}; L.forEach((x) => { if (x.ok && x.complete) champs[x.i] = x.complete.champs.map((c) => c.cle); });
  return { lignes: L.filter((x) => x.ok && !x.doublon).map((x) => x.i), champs, produits: ((prop && prop.produits) || []).filter((p) => p.ok).map((p) => p.code), locaux: ((prop && prop.locaux) || []).filter((l) => l.ok).map((l) => l.code),
    actions: ((prop && prop.actions) || []).filter((a) => a.ok).map((a) => a.code), regles: ((prop && prop.regles) || []).filter((r) => r.ok).map((r) => r.code), presentation: !!(prop && prop.presentation) };
}
// ligne cochée qui ne vise que des locaux nouveaux non cochés : refusée à l'enregistrement (signalée dans la revue)
const iaNettoyageLigneOrpheline = (x, locauxCoches) => !!(x && x.spec && x.spec.cible && x.spec.cible.type === 'locaux' && (x.spec.cible.ids || []).length && x.spec.cible.ids.every((id) => String(id).startsWith('@') && !(locauxCoches || []).includes(String(id).slice(1))));
// 0.78.0-alpha.1 : ligne cochée dont toutes les fréquences sont des règles proposées non cochées : refusée à l'enregistrement
const iaNettoyageLigneSansFrequence = (x, reglesCochees) => { const F = ((x && x.spec && x.spec.frequences) || []).map(hygFreqNorm).filter(Boolean); return F.length > 0 && F.every((f) => String(f.regleId || '').startsWith('@') && !(reglesCochees || []).includes(f.regleId.slice(1))); };
// enregistrement après relecture (tout ou rien) : o = { lignes: [spec | { completer: id de la ligne du plan, champs: [clés], spec }],
// produits: [{ code, spec }], locaux: [{ code, label }], actions: [{ code, label }], regles: [{ code, spec }], presentation, trace }
// 0.81.0-alpha.1 : actions créées (A1…), lignes du plan complétées champ par champ (choix validé), présentation du document reprise
function iaNettoyageDocsAppliquer(db, o) {
  o = o || {}; const S = (o.lignes || []).filter(Boolean); const P = (o.produits || []).filter((p) => p && p.spec); const Lx = (o.locaux || []).filter((l) => l && l.label); const RG = (o.regles || []).filter((r) => r && r.spec);
  const AX = (o.actions || []).filter((a) => a && a.label); const PR = o.presentation && typeof o.presentation === 'object' ? o.presentation : null;
  if (!S.length && !P.length && !Lx.length && !RG.length && !AX.length && !PR) return fail('Cochez au moins une ligne du plan, un produit, un local ou une règle.');
  const codesL = new Set(Lx.map((l) => l.code));
  for (const s0 of S) { const sp = s0.completer ? s0.spec || {} : s0; if (s0.completer && !(s0.champs || []).includes('cible')) continue; const ids0 = (sp.cible && sp.cible.type === 'locaux' && sp.cible.ids) || []; if (ids0.length && ids0.every((x) => String(x).startsWith('@') && !codesL.has(String(x).slice(1)))) return fail(`La ligne « ${sp.libelle} » ne vise que des locaux non retenus : cochez-les ou décochez la ligne.`); }
  const t = iaTraceNorm(o.trace); const mp = {}; const ml = {}; const ma = {}; const idsP = []; const idsL = []; const idsA = []; const ids = []; const completees = [];
  if (!db.lists) db.lists = {}; if (!Array.isArray(db.lists.locaux)) db.lists.locaux = []; if (!Array.isArray(db.lists.actionsHygiene)) db.lists.actionsHygiene = [];
  // tout ou rien : en cas de refus, la base revient à son état d'avant
  const avant = { lists: clone(db.lists), produitsHygiene: Array.isArray(db.produitsHygiene) ? clone(db.produitsHygiene) : null, planNettoyage: Array.isArray(db.planNettoyage) ? clone(db.planNettoyage) : null, reglesFrequence: Array.isArray(db.reglesFrequence) ? clone(db.reglesFrequence) : null,
    planNettoyageImpression: db.planNettoyageImpression !== undefined ? clone(db.planNettoyageImpression) : undefined };
  const refus = (m, champ) => { db.lists = avant.lists; ['produitsHygiene', 'planNettoyage', 'reglesFrequence'].forEach((k) => { if (avant[k]) db[k] = avant[k]; else delete db[k]; });
    if (avant.planNettoyageImpression !== undefined) db.planNettoyageImpression = avant.planNettoyageImpression; else delete db.planNettoyageImpression; return fail(m, champ ? { champ } : undefined); };
  // 0.78.0-alpha.1 : règles de fréquence proposées créées d'abord (« à vérifier », trace de l'IA) ; même nom qu'une règle de la cave : celle-ci
  const mr = {}; const idsR = [];
  for (const r of RG) {
    const ex = reglesFrequence(db).find((y) => plier(y.nom || '') === plier(r.spec.nom || '')); if (ex) { mr[r.code] = ex.id; continue; }
    const rr = hygRegleSave(db, r.spec, null, (t && t.par) || ''); if (!rr.ok) return refus(`Règle « ${r.spec.nom} » : ${rr.msg}`);
    const x = (db.reglesFrequence || []).find((y) => y && y.id === rr.id); /* 0.80.0-alpha.1 : la règle enregistrée (hygRegleDe rend une vue) */ if (x) { if (t) x.ia = t; x.aVerifier = true; } mr[r.code] = rr.id; idsR.push(rr.id);
  }
  for (const a of AX) { // 0.81.0-alpha.1 (N15) : actions d'hygiène nouvelles
    const label = String(a.label).trim().slice(0, 60); const ex = db.lists.actionsHygiene.find((y) => y && norm(y.label) === norm(label));
    if (ex) { ma[a.code] = ex.id; continue; }
    const id = nid(db, 'li'); db.lists.actionsHygiene.push({ id, label, ...(t ? { ia: t } : {}) }); ma[a.code] = id; idsA.push(id);
  }
  for (const l of Lx) {
    const label = String(l.label).trim().slice(0, 80); const ex = db.lists.locaux.find((y) => norm(y.label) === norm(label));
    if (ex) { ml[l.code] = ex.id; continue; }
    const id = nid(db, 'li'); db.lists.locaux.push({ id, label, ...(t ? { ia: t } : {}) }); ml[l.code] = id; idsL.push(id);
  }
  for (const p of P) {
    const ex = hygListe(db).find((y) => y && !y.archive && norm(y.nom).trim() === norm(p.spec.nom).trim());
    if (ex) { mp[p.code] = ex.id; continue; }
    const r = hygProduitSave(db, p.spec); if (!r.ok) return refus(`Produit « ${p.spec.nom} » : ${r.msg}`);
    const x = hygDef(db, r.id); if (x) { if (t) x.ia = t; x.aVerifier = true; } mp[p.code] = r.id; idsP.push(r.id);
  }
  // codes @… remplacés par les éléments créés (ou existants) ; refus quand une ligne n'a plus de cible, d'action ou de fréquence
  const resoudre = (s0) => {
    const s = clone(s0);
    s.produits = (s.produits || []).map((p) => { if (!p) return null; const c = String(p.produitId || ''); const { secours, ...q } = p; // eslint-disable-line no-unused-vars
      const choix = Array.isArray(q.choix) ? uniq(q.choix.map((y) => (String(y).startsWith('@') ? mp[String(y).slice(1)] || '' : y)).filter(Boolean)) : null;
      const conc = hasNum(q.conc) ? { conc: q.conc, concUnite: q.concUnite, ...(q.concMax != null ? { concMax: q.concMax } : {}) } : {};
      if (c.startsWith('@')) { const id = mp[c.slice(1)]; if (id) return { produitId: id, ...conc, ...(choix && choix.length ? { choix } : {}) }; if (choix && choix.length) return { produitId: choix[0], ...conc, ...(choix.length > 1 ? { choix: choix.slice(1) } : {}) }; return secours ? { type: secours, ...conc } : null; }
      return { ...q, ...(choix ? { choix } : {}) }; }).filter(Boolean);
    if (s.cible && Array.isArray(s.cible.ids)) {
      const av = s.cible.ids.length; s.cible.ids = uniq(s.cible.ids.map((x) => (String(x).startsWith('@') ? ml[String(x).slice(1)] || '' : x)).filter(Boolean));
      if (av && !s.cible.ids.length && s.cible.type === 'locaux') return { msg: `La ligne « ${s.libelle} » ne vise que des locaux non retenus : cochez-les ou décochez la ligne.` };
    }
    if (String(s.actionId || '').startsWith('@')) { const id = ma[s.actionId.slice(1)]; if (!id) return { msg: `La ligne « ${s.libelle} » utilise une action non retenue : cochez-la ou décochez la ligne.` }; s.actionId = id; }
    if (Array.isArray(s.frequences)) { const av = s.frequences.length; s.frequences = s.frequences.map(hygFreqNorm).filter(Boolean).map((f) => (String(f.regleId || '').startsWith('@') ? (mr[f.regleId.slice(1)] ? { ...f, regleId: mr[f.regleId.slice(1)] } : null) : f)).filter(Boolean);
      if (av && !s.frequences.length) return { msg: `La ligne « ${s.libelle} » n’a plus de fréquence : cochez la règle proposée ou décochez la ligne.` }; delete s.quand; delete s.quandSig; }
    return { s };
  };
  for (const s0 of S) {
    if (s0.completer) { // 0.81.0-alpha.1 : ligne du plan complétée par les champs cochés (les autres restent tels quels)
      const x = (db.planNettoyage || []).find((y) => y && y.id === s0.completer); if (!x) return refus('Ligne du plan à compléter introuvable.');
      const R = resoudre(s0.spec || {}); if (R.msg) return refus(R.msg); const n = R.s; const ch = new Set(s0.champs || []); if (!ch.size) continue;
      const base = { zone: x.zone, libelle: x.libelle, cible: x.cible, actionId: x.actionId, frequences: hygFrequences(x), produits: hygLigneProduits(x), mode: hygLigneMode(x), contact: x.contact, temperature: x.temperature, epi: x.epi,
        controles: hygLigneControles(x), controle: x.controle, attendu: x.attendu, enregistrement: x.enregistrement, responsable: x.responsable, danger: x.danger, dangers: hygLigneDangers(x), enregistrer: x.enregistrer, actif: x.actif, siteId: x.siteId || '' };
      if (x.encadres !== undefined) base.encadres = x.encadres;
      ch.forEach((k) => { if (k === 'controles') { base.controles = n.controles || [n.controle]; base.controle = n.controle; } else if (k === 'frequences') base.frequences = [...base.frequences, ...iaNdFreqsNouvelles(base.frequences, n.frequences)]; else if (k === 'dangers') { base.dangers = uniq([...base.dangers, ...(n.dangers || [])]); base.danger = base.dangers[0]; } else if (n[k] !== undefined) base[k] = n[k]; }); // fréquences réunies
      const r = planEntreeSave(db, base, x.id); if (!r.ok) return refus(`Ligne « ${x.libelle} » : ${r.msg}`, r.champ);
      if (t) x.ia = t; x.aVerifier = true; const source = String(n.source || '').trim().slice(0, 160); if (source && !x.source) x.source = source; completees.push(x.id); continue;
    }
    const R = resoudre(s0); if (R.msg) return refus(R.msg); const s = R.s;
    const source = String(s.source || '').trim().slice(0, 160);
    const r = planEntreeSave(db, s); if (!r.ok) return refus(`Ligne « ${s.libelle || '—'} » : ${r.msg}`, r.champ);
    const x = db.planNettoyage.find((y) => y.id === r.id); if (x) { if (t) x.ia = t; x.aVerifier = true; if (source) x.source = source; } ids.push(r.id);
  }
  if (PR) { // N19-N20 : en-tête, historique, introduction et titres de sections du document (ce que le document ne dit pas reste tel quel)
    const a = planImpressionReglage(db); const s = {};
    if (PR.entete) s.entete = Object.fromEntries(Object.entries(PR.entete).filter(([, v]) => v));
    if ((PR.historique || []).length) s.historique = [...a.historique, ...PR.historique.filter((h) => !a.historique.some((y) => y.version === h.version && y.date === h.date))];
    if (PR.introduction && (PR.introduction.lignes || []).length) s.introduction = { titre: PR.introduction.titre || a.introduction.titre, lignes: PR.introduction.lignes };
    if (PR.sections && Object.keys(PR.sections).length) s.sections = { ...a.sections, ...PR.sections };
    if (Object.keys(s).length) { const r = planImpressionSet(db, { ...s, ...(t ? { ia: t } : {}) }, (t && t.par) || ''); if (!r.ok) return refus(`Présentation du document : ${r.msg}`, r.champ); }
  }
  return okr({ n: ids.length, ids, completees, produits: idsP, locaux: idsL, actions: idsA, regles: idsR, presentation: !!PR });
}
// produit d'hygiène créé par l'IA, vérifié par l'exploitation : la mention « à vérifier » disparaît (la trace de l'IA reste)
function hygProduitVerifie(db, id, uid) {
  const p = hygDef(db, id); if (!p) return fail('Produit introuvable.');
  delete p.aVerifier; p.verifiePar = uid || ''; p.verifieLe = todayISO(); return okr();
}
