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

const IA_ND_PRODUIT_LIGNE = { type: 'object', properties: { nom: { type: 'string', nullable: true, maxLength: 120 }, produit: { type: 'string', nullable: true, maxLength: 10 }, type: { type: 'string', nullable: true, maxLength: 30 }, conc: { type: 'number', nullable: true, minimum: 0, maximum: 1000 }, concUnite: { type: 'string', nullable: true, maxLength: 10 } } };
const IA_NETTOYAGE_DOCS_SCHEMA = { type: 'object', required: ['lignes'], properties: {
  lignes: { type: 'array', maxItems: 40, items: { type: 'object', required: ['libelle', 'cible', 'action', 'quand'], properties: {
    zone: { type: 'string', nullable: true, maxLength: 20 }, libelle: { type: 'string', maxLength: 120 },
    cible: { type: 'object', required: ['type'], properties: { type: { type: 'string', maxLength: 20 }, formes: { type: 'array', toutOuRien: true, nullable: true, maxItems: 10, items: { type: 'string', maxLength: 30 } }, categorie: { type: 'string', nullable: true, maxLength: 30 }, locaux: { type: 'array', toutOuRien: true, nullable: true, maxItems: 10, items: { type: 'string', maxLength: 60 } } } },
    action: { type: 'string', maxLength: 30 }, quand: { type: 'array', toutOuRien: true, maxItems: 6, items: IA_HYG_QUAND_ITEM },
    produits: { type: 'array', nullable: true, maxItems: 4, items: IA_ND_PRODUIT_LIGNE },
    mode: { type: 'string', nullable: true, maxLength: 1200 }, contact: { type: 'string', nullable: true, maxLength: 60 }, controle: { type: 'string', nullable: true, maxLength: 20 }, attendu: { type: 'string', nullable: true, maxLength: 60 },
    responsable: { type: 'string', nullable: true, maxLength: 120 }, danger: { type: 'string', nullable: true, maxLength: 20 }, source: { type: 'string', nullable: true, maxLength: 160 } } } },
  produits: { type: 'array', nullable: true, maxItems: 20, items: { type: 'object', required: ['code', 'nom'], properties: {
    code: { type: 'string', maxLength: 10 }, nom: { type: 'string', maxLength: 120 }, type: { type: 'string', nullable: true, maxLength: 30 }, fabricant: { type: 'string', nullable: true, maxLength: 120 }, reference: { type: 'string', nullable: true, maxLength: 60 },
    concMin: { type: 'number', nullable: true, minimum: 0, maximum: 1000 }, concMax: { type: 'number', nullable: true, minimum: 0, maximum: 1000 }, concUnite: { type: 'string', nullable: true, maxLength: 10 },
    contact: { type: 'string', nullable: true, maxLength: 60 }, temperature: { type: 'string', nullable: true, maxLength: 60 }, rincage: { type: 'string', nullable: true, maxLength: 5 }, modeEmploi: { type: 'string', nullable: true, maxLength: 1200 }, source: { type: 'string', nullable: true, maxLength: 160 } } } },
  locaux: { type: 'array', nullable: true, maxItems: 20, items: { type: 'object', required: ['code', 'label'], properties: { code: { type: 'string', maxLength: 10 }, label: { type: 'string', maxLength: 80 }, source: { type: 'string', nullable: true, maxLength: 160 } } } },
  regles: IA_HYG_REGLE_SCHEMA, // 0.78.0-alpha.1 : règles de fréquence proposées (R1…)
  remarques: { type: 'array', nullable: true, maxItems: 10, items: { type: 'string', maxLength: 300 } } } };

// o = { documents: [{ nom, texte }], images: [{ nom, n }] (documents envoyés en images, dans l'ordre), consigne }
function iaNettoyageDocsPrompt(db, o) {
  o = o || {}; const D = iaNettoyageDonnees(db); const docs = iaCodifDocsBornes(o.documents);
  const plan = planNettoyage(db).filter((x) => x && x.actif !== false).slice(0, 60);
  const quandTxt = (x) => hygFrequences(x).map((f) => (f.type === 'perso' ? `perso:${f.regleId}` : f.type === 'periodique' ? `periodique ${f.jours || 7} j` : f.type)).join(', '); // 0.78.0-alpha.1 : fréquences structurées, règles de l'exploitation
  const system = 'Tu établis le plan de nettoyage et de désinfection (bonnes pratiques d’hygiène) d’une cave (vinification) à partir de SES documents : protocoles de nettoyage, fiches techniques et fiches de données de sécurité (FDS) de ses produits, plans ou notices de ses équipements. Reprends ce que disent les documents (produits, concentrations, températures, temps de contact, rinçages, contrôles, fréquences, responsables) sans rien inventer : une valeur absente des documents reste null. Pour chaque contenant, équipement ou local que les documents traitent : ce qui se nettoie, quand, avec quoi, le mode opératoire, le contrôle après rinçage et le responsable. Utilise les identifiants fournis ; un produit cité par les documents mais absent de la cave se déclare dans "produits" (code N1, N2…) et se cite dans une ligne par "produit": "N1" ; un local ou du matériel absent de la liste se déclare dans "locaux" (code L1, L2…) et se cite dans cible.locaux par son code. Ne reprends pas une ligne déjà présente dans le plan actuel, sauf si les documents la précisent. Indique dans "source" le nom du document d’où vient chaque ligne ou produit ; signale dans "remarques" ce qui est ambigu, contradictoire ou hors du plan.';
  const imgs = (o.images || []).filter((x) => x && x.n > 0); let k = 0;
  const imgTxt = imgs.map((x) => { const de = k + 1; k += x.n; return `${x.n > 1 ? `Images ${de} à ${k}` : `Image ${de}`} : « ${String(x.nom || 'document').slice(0, 120)} »`; }).join(' ; ');
  const texte = [
    o.consigne ? `Consigne de la cave : ${iarTxt(o.consigne, 2000)}` : '',
    `Contenants (identifiant | type | nombre) : ${(D.contenants || []).map((x) => `${x.id} | ${x.label} | ${x.n}`).join(' ; ') || 'aucun'}`,
    `Équipements (catégorie | libellé | nombre) : ${(D.equipements || []).map((x) => `${x.id} | ${x.label} | ${x.n}`).join(' ; ') || 'aucun'}`,
    `Locaux et matériel à nettoyer (identifiant | libellé) : ${(D.locaux || []).map((x) => `${x.id} | ${x.label}`).join(' ; ') || 'aucun'}`,
    `Produits d’hygiène de la cave (nom | type) : ${(D.produits || []).map((x) => `${x.nom} | ${x.type || '—'}`).join(' ; ') || 'aucun'}`,
    `Plan actuel (libellé | action | moments) : ${plan.map((x) => `${x.libelle} | ${x.actionId} | ${quandTxt(x)}`).join(' ; ') || 'vide'}`,
    `Zones : ${HYG_ZONES.map((z) => z[0]).join(', ')}\nActions : ${(D.actions || []).map((a) => `${a.id} = ${a.label}`).join(', ')}\nMoments (quand.type et leurs paramètres) :\n${hygFreqsIaTexte(D)}\n${hygReglesIaTexte()}\nTypes de produits : ${HYG_TYPES.map((x) => x[0]).join(', ')} ; unités de concentration : ${HYG_CONC.map((x) => x[0]).join(', ')} (toujours indiquer l’unité lue ; sans unité lisible, conc vaut null)\nContrôles : ${HYG_CONTROLES.map((x) => x[0]).join(', ')} ; dangers : ${HYG_DANGERS.map((x) => x[0]).join(', ')}\nCible : {"type": "contenants", "formes": [identifiants de contenants]} | {"type": "equipements", "categorie": "<catégorie>"} | {"type": "locaux", "locaux": [identifiants ou codes L…]}`,
    imgTxt ? `Documents joints en images : ${imgTxt}` : '',
    ...docs.map((d, i) => `Document ${i + 1} « ${d.nom} »${d.coupe ? ' (extrait)' : ''} :\n${iaDonnee(d.texte)}`),
    'Réponds par : {"lignes": [{"zone", "libelle", "cible", "action", "quand": [{"type", paramètres de ce type, "texte"}], "produits": [{"nom" (produit de la cave) ou "produit" (code N…) ou "type", "conc", "concUnite"}], "mode", "contact", "controle", "attendu", "responsable", "danger", "source"}], "produits": [{"code": "N1", "nom", "type", "fabricant", "reference", "concMin", "concMax", "concUnite", "contact", "temperature", "rincage": "oui" | "non", "modeEmploi", "source"}], "locaux": [{"code": "L1", "label", "source"}], "regles": [{"code": "R1", "nom", "declencheurs": [{"type", paramètres}], "conditions": [{"type", paramètres}], "retard", "nonConforme", "source"}], "remarques": ["…"]}',
  ].filter(Boolean).join('\n\n');
  return { system, texte, schema: IA_NETTOYAGE_DOCS_SCHEMA, nom: 'plan_nettoyage_documents', max: 8000, documents: docs.map((d) => ({ nom: d.nom, taille: d.texte.length, coupe: d.coupe })) };
}

// ligne du plan existante (active) qui fait déjà ce que propose spec : même action, même type de cible, une cible commune, un moment commun
const iaNdCode = (v) => /^[NLR]\d{1,3}$/i.test(String(v || '').trim()) ? String(v).trim().toUpperCase() : '';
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

// réponse de l'IA → { lignes, produits, locaux, remarques } contrôlés, sans toucher la base
function iaNettoyageDocsLire(db, valeur) {
  const v = valeur || {}; const H = hygListe(db).filter((p) => p && !p.archive); const L = locauxDe(db);
  const hParNom = (n) => (n ? H.find((p) => norm(p.nom).trim() === norm(n).trim()) : null);
  // produits proposés : un nom déjà connu = produit de la cave (pas de création)
  const produits = []; const vusP = new Set();
  (v.produits || []).forEach((p) => {
    const code = iaNdCode(p && p.code); const nom = iarTxt(p && p.nom, 120); if (!code || !nom || produits.some((x) => x.code === code)) return;
    const ex = hParNom(nom); const type = HYG_TYPES.some((t) => t[0] === p.type) ? p.type : 'autre';
    const avertP = []; const uP = iaHygUnite(p.concUnite); const aConc = hasNum(p.concMin) || hasNum(p.concMax); // 0.67.0-alpha.2 : jamais « % » par défaut
    if (aConc && !uP) avertP.push(`Dose d’emploi ${[p.concMin, p.concMax].filter(hasNum).map((v) => String(v).replace('.', ',')).join(' à ')} sans unité reconnue, non reprise : à saisir d’après la fiche technique.`);
    const spec = { nom, type, fabricant: iarTxt(p.fabricant, 120), reference: iarTxt(p.reference, 60), concMin: uP && hasNum(p.concMin) ? num(p.concMin) : null, concMax: uP && hasNum(p.concMax) ? num(p.concMax) : null,
      concUnite: uP || '%', contact: iarTxt(p.contact, 60), temperature: iarTxt(p.temperature, 60), rincage: ['oui', 'non'].includes(p.rincage) ? p.rincage : '',
      modeEmploi: iarTxt(p.modeEmploi, 1200), notes: p.source ? `Proposé par l’assistant IA d’après « ${iarTxt(p.source, 160)} ».` : 'Proposé par l’assistant IA d’après vos documents.' };
    let msg = ''; if (!ex && vusP.has(norm(nom))) msg = 'Produit déjà proposé.'; else if (spec.concMin != null && spec.concMax != null && spec.concMin > spec.concMax) msg = 'Concentration d’emploi : le minimum dépasse le maximum.';
    vusP.add(norm(nom));
    produits.push({ code, spec, source: iarTxt(p.source, 160), existantId: ex ? ex.id : '', ok: !ex && !msg, msg, avert: avertP });
  });
  const locaux = []; const vusL = new Set();
  (v.locaux || []).forEach((l) => {
    const code = iaNdCode(l && l.code); const label = iarTxt(l && l.label, 80); if (!code || !label || locaux.some((x) => x.code === code)) return;
    const ex = L.find((y) => norm(y.label) === norm(label)); const dbl = !ex && vusL.has(norm(label)); vusL.add(norm(label));
    locaux.push({ code, label, source: iarTxt(l.source, 160), existantId: ex ? ex.id : '', ok: !ex && !dbl, msg: dbl ? 'Local déjà proposé.' : '' });
  });
  const pCode = (c) => produits.find((x) => x.code === c); const lCode = (c) => locaux.find((x) => x.code === c);
  const eqs = (db.lists && db.lists.equipements) || []; const types = ((db.lists && db.lists.typesContenant) || []).map((t) => t.id);
  const DN = iaNettoyageDonnees(db); const regles = iaHygReglesLire(db, v.regles, DN); // 0.78.0-alpha.1 : règles de fréquence proposées (R1…)
  const essai = { lists: { actionsHygiene: (db.lists && db.lists.actionsHygiene) || [] }, planNettoyage: [], reglesFrequence: [...reglesFrequence(db), ...regles.filter((r) => r.ok).map((r) => ({ id: `@${r.code}`, ...r.spec }))] };
  const lignes = (v.lignes || []).map((x, i) => {
    const c = x.cible || {}; let cible = null; const nouveauxLocaux = [];
    if (c.type === 'contenants') cible = { type: 'contenants', formes: uniq((c.formes || []).filter((f) => types.includes(f))) };
    else if (c.type === 'equipements') cible = { type: 'equipements', ids: eqs.filter((e) => equipCategorie(e) === c.categorie).map((e) => e.id) };
    else if (c.type === 'locaux') {
      cible = { type: 'locaux', ids: uniq((c.locaux || []).map((val) => {
        const code = iaNdCode(val); const lc = code ? lCode(code) : null;
        if (lc) { if (lc.existantId) return lc.existantId; if (lc.ok) { nouveauxLocaux.push(code); return `@${code}`; } return ''; }
        const y = L.find((z) => z.id === val || norm(z.label) === norm(val)); return y ? y.id : '';
      }).filter(Boolean)) };
    }
    const nouveauxProduits = []; const avert = [];
    const prods = (x.produits || []).map((p) => {
      const conc = iaHygConc(p.conc, p.concUnite, avert, p.nom || iaNdCode(p.produit) || (HYG_TYPES.some((t) => t[0] === p.type) ? hygLib(HYG_TYPES, p.type) : ''));
      const code = iaNdCode(p.produit) || iaNdCode(p.nom); const pc = code ? pCode(code) : null;
      if (pc) { if (pc.existantId) return { produitId: pc.existantId, ...conc }; if (pc.ok) { nouveauxProduits.push(code); return { produitId: `@${code}`, secours: pc.spec.type, ...conc }; } }
      const h = hParNom(p.nom); if (h) return { produitId: h.id, ...conc };
      const pn = p.nom ? produits.find((y) => norm(y.spec.nom) === norm(p.nom)) : null;
      if (pn && pn.ok) { nouveauxProduits.push(pn.code); return { produitId: `@${pn.code}`, secours: pn.spec.type, ...conc }; }
      const type = HYG_TYPES.some((t) => t[0] === p.type) ? p.type : pc ? pc.spec.type : pn ? pn.spec.type : ''; // produit proposé mais refusé : son type
      return type ? { type, ...conc } : null;
    }).filter(Boolean);
    iaHygDefautsAvert(x, avert); // 0.68.0-alpha.3 : valeur par défaut jamais posée en silence
    const freqs = hygFrequencesEcrire({}, hygFreqsDepuisIa(x.quand, DN, regles), essai); // 0.78.0-alpha.1 : fréquences avec leurs paramètres, règles de la cave et proposées
    const nouvellesRegles = uniq(freqs.frequences.map(hygFreqNorm).filter(Boolean).filter((f) => String(f.regleId || '').startsWith('@')).map((f) => f.regleId.slice(1)));
    const spec = { zone: HYG_ZONES.some((z) => z[0] === x.zone) ? x.zone : 'autre', libelle: iarTxt(x.libelle, 120), cible, actionId: String(x.action || ''), ...freqs, produits: prods, mode: iarTxt(x.mode, 1200), contact: iarTxt(x.contact, 60),
      controle: HYG_CONTROLES.some((y) => y[0] === x.controle) ? x.controle : 'visuel', attendu: iarTxt(x.attendu, 60), responsable: iarTxt(x.responsable, 120), danger: HYG_DANGERS.some((y) => y[0] === x.danger) ? x.danger : 'biologique', enregistrer: true, source: iarTxt(x.source, 160) };
    const r = planEntreeSave(essai, { ...spec, produits: prods.map((p) => (p.produitId ? { produitId: p.produitId } : p)) });
    const vide = cible && !((cible.formes || []).length || (cible.ids || []).length);
    const ok = !!r.ok && !vide; const dbl = ok ? iaNettoyageDoublon(db, spec) : null;
    return { i, spec, ok, msg: r.ok ? (vide ? 'Aucune cible de la cave ne correspond.' : '') : r.msg, doublon: dbl ? { id: dbl.id, libelle: dbl.libelle } : null, nouveauxProduits: uniq(nouveauxProduits), nouveauxLocaux: uniq(nouveauxLocaux), nouvellesRegles, avert };
  });
  const remarques = (v.remarques || []).map((x) => iarTxt(x, 300)).filter(Boolean);
  return { lignes, produits, locaux, regles, remarques };
}
// proposition générique (sans document, 17ad) mise au même format, doublons marqués
function iaNettoyageGeneriqueLire(db, valeur) {
  const regles = iaHygReglesLire(db, valeur && valeur.regles, iaNettoyageDonnees(db)); // 0.78.0-alpha.1
  return { lignes: iaNettoyageLignes(db, valeur, regles).map((x) => { const d = x.ok ? iaNettoyageDoublon(db, x.spec) : null; return { ...x, avert: x.avert || [], doublon: d ? { id: d.id, libelle: d.libelle } : null, nouveauxProduits: [], nouveauxLocaux: [], nouvellesRegles: x.nouvellesRegles || [] }; }), produits: [], locaux: [], regles, remarques: [] };
}
// cochées par défaut : lignes valides qui ne sont pas déjà dans le plan ; produits et locaux nouveaux (tirés de vos documents)
function iaNettoyageCochesDefaut(prop) {
  return { lignes: ((prop && prop.lignes) || []).filter((x) => x.ok && !x.doublon).map((x) => x.i), produits: ((prop && prop.produits) || []).filter((p) => p.ok).map((p) => p.code), locaux: ((prop && prop.locaux) || []).filter((l) => l.ok).map((l) => l.code), regles: ((prop && prop.regles) || []).filter((r) => r.ok).map((r) => r.code) };
}
// ligne cochée qui ne vise que des locaux nouveaux non cochés : refusée à l'enregistrement (signalée dans la revue)
const iaNettoyageLigneOrpheline = (x, locauxCoches) => !!(x && x.spec && x.spec.cible && x.spec.cible.type === 'locaux' && (x.spec.cible.ids || []).length && x.spec.cible.ids.every((id) => String(id).startsWith('@') && !(locauxCoches || []).includes(String(id).slice(1))));
// 0.78.0-alpha.1 : ligne cochée dont toutes les fréquences sont des règles proposées non cochées : refusée à l'enregistrement
const iaNettoyageLigneSansFrequence = (x, reglesCochees) => { const F = ((x && x.spec && x.spec.frequences) || []).map(hygFreqNorm).filter(Boolean); return F.length > 0 && F.every((f) => String(f.regleId || '').startsWith('@') && !(reglesCochees || []).includes(f.regleId.slice(1))); };
// enregistrement après relecture (tout ou rien) : o = { lignes: [spec], produits: [{ code, spec }], locaux: [{ code, label }], regles: [{ code, spec }], trace }
function iaNettoyageDocsAppliquer(db, o) {
  o = o || {}; const S = (o.lignes || []).filter(Boolean); const P = (o.produits || []).filter((p) => p && p.spec); const Lx = (o.locaux || []).filter((l) => l && l.label); const RG = (o.regles || []).filter((r) => r && r.spec);
  if (!S.length && !P.length && !Lx.length && !RG.length) return fail('Cochez au moins une ligne du plan, un produit, un local ou une règle.');
  const codesL = new Set(Lx.map((l) => l.code));
  for (const s0 of S) { const ids0 = (s0.cible && s0.cible.type === 'locaux' && s0.cible.ids) || []; if (ids0.length && ids0.every((x) => String(x).startsWith('@') && !codesL.has(String(x).slice(1)))) return fail(`La ligne « ${s0.libelle} » ne vise que des locaux non retenus : cochez-les ou décochez la ligne.`); }
  const t = iaTraceNorm(o.trace); const mp = {}; const ml = {}; const idsP = []; const idsL = []; const ids = [];
  if (!db.lists) db.lists = {}; if (!Array.isArray(db.lists.locaux)) db.lists.locaux = [];
  // tout ou rien : en cas de refus, la base revient à son état d'avant (seuls des éléments nouveaux sont ajoutés)
  const avant = { locaux: db.lists.locaux.slice(), produitsHygiene: Array.isArray(db.produitsHygiene) ? db.produitsHygiene.slice() : null, planNettoyage: Array.isArray(db.planNettoyage) ? db.planNettoyage.slice() : null, reglesFrequence: Array.isArray(db.reglesFrequence) ? db.reglesFrequence.slice() : null };
  const refus = (m) => { db.lists.locaux = avant.locaux; if (avant.produitsHygiene) db.produitsHygiene = avant.produitsHygiene; else delete db.produitsHygiene; if (avant.planNettoyage) db.planNettoyage = avant.planNettoyage; else delete db.planNettoyage; if (avant.reglesFrequence) db.reglesFrequence = avant.reglesFrequence; else delete db.reglesFrequence; return fail(m); };
  // 0.78.0-alpha.1 : règles de fréquence proposées créées d'abord (« à vérifier », trace de l'IA) ; même nom qu'une règle de la cave : celle-ci
  const mr = {}; const idsR = [];
  for (const r of RG) {
    const ex = reglesFrequence(db).find((y) => plier(y.nom || '') === plier(r.spec.nom || '')); if (ex) { mr[r.code] = ex.id; continue; }
    const rr = hygRegleSave(db, r.spec, null, (t && t.par) || ''); if (!rr.ok) return refus(`Règle « ${r.spec.nom} » : ${rr.msg}`);
    const x = (db.reglesFrequence || []).find((y) => y && y.id === rr.id); /* 0.80.0-alpha.1 : la règle enregistrée (hygRegleDe rend une vue) */ if (x) { if (t) x.ia = t; x.aVerifier = true; } mr[r.code] = rr.id; idsR.push(rr.id);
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
  for (const s0 of S) {
    const s = clone(s0);
    s.produits = (s.produits || []).map((p) => { if (!p) return null; const c = String(p.produitId || '');
      if (c.startsWith('@')) { const id = mp[c.slice(1)]; const conc = hasNum(p.conc) ? { conc: p.conc, concUnite: p.concUnite } : {}; return id ? { produitId: id, ...conc } : p.secours ? { type: p.secours, ...conc } : null; }
      const { secours, ...q } = p; return q; }).filter(Boolean); // eslint-disable-line no-unused-vars
    if (s.cible && Array.isArray(s.cible.ids)) {
      const av = s.cible.ids.length; s.cible.ids = uniq(s.cible.ids.map((x) => (String(x).startsWith('@') ? ml[String(x).slice(1)] || '' : x)).filter(Boolean));
      if (av && !s.cible.ids.length && s.cible.type === 'locaux') return refus(`La ligne « ${s.libelle} » ne vise que des locaux non retenus : cochez-les ou décochez la ligne.`);
    }
    if (Array.isArray(s.frequences)) { const av = s.frequences.length; s.frequences = s.frequences.map(hygFreqNorm).filter(Boolean).map((f) => (String(f.regleId || '').startsWith('@') ? (mr[f.regleId.slice(1)] ? { ...f, regleId: mr[f.regleId.slice(1)] } : null) : f)).filter(Boolean);
      if (av && !s.frequences.length) return refus(`La ligne « ${s.libelle} » n’a plus de fréquence : cochez la règle proposée ou décochez la ligne.`); delete s.quand; delete s.quandSig; }
    const source = String(s.source || '').trim().slice(0, 160);
    const r = planEntreeSave(db, s); if (!r.ok) return refus(`Ligne « ${s.libelle || '—'} » : ${r.msg}`);
    const x = db.planNettoyage.find((y) => y.id === r.id); if (x) { if (t) x.ia = t; x.aVerifier = true; if (source) x.source = source; } ids.push(r.id);
  }
  return okr({ n: ids.length, ids, produits: idsP, locaux: idsL, regles: idsR });
}
// produit d'hygiène créé par l'IA, vérifié par l'exploitation : la mention « à vérifier » disparaît (la trace de l'IA reste)
function hygProduitVerifie(db, id, uid) {
  const p = hygDef(db, id); if (!p) return fail('Produit introuvable.');
  delete p.aVerifier; p.verifiePar = uid || ''; p.verifieLe = todayISO(); return okr();
}
