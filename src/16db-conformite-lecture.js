/* ============ LECTURE D'UNE CONFORMITÉ DANS UN DOCUMENT (0.203.0-alpha.1, audit L3b-01 et L3b-05) ============
   Bio, Demeter ou autre revendication, contact alimentaire : la négation est cherchée AVANT l'accord. Une phrase dont le sens
   n'est pas sûr ne rend rien. Règles communes : 16p (intrants), 16da (fiches techniques et FDS), 16q (contact alimentaire).
   — un « oui » de conformité n'est jamais coché d'avance ; une valeur réglementaire lue par l'IA seule non plus (clCoche) ;
   — reprise quand même, elle garde une marque « lu par l'IA, à vérifier » sur la fiche (produit.iaAVerifier, règle.ia) jusqu'à « ✓ Vérifié ». */

// phrases d'un document : lignes coupées par la mise en page réunies (la suite commence par une minuscule), puis une phrase par élément
function clPhrases(texte) {
  const L = String(texte || '').split('\n').map((x) => x.trim()).filter(Boolean); const R = [];
  L.forEach((l) => { const p = R.length - 1; if (p >= 0 && !/[.;:!?]$/.test(R[p]) && /^[a-zà-ÿ(]/.test(l) && !/^[a-z]\)/.test(l)) R[p] = `${R[p]} ${l}`; else R.push(l); });
  return R.map((x) => lot3Plier(x.replace(/[\u2717\u2718\u274C\u{1F6AB}\u2612\u26D4]/gu, ' non ').replace(/[\u2713\u2714\u2611\u2705]/gu, ' oui ')).replace(/\bn\s?[°o]\.?\s?(?=\d)/g, '').replace(/\?\s*(non|no|oui|yes)\b/g, ' : $1').replace(/\s+/g, ' ').trim())
    .flatMap((l) => l.split(/[.;!?](?:\s+|$)|\s+[—–-]\s+/)).map((x) => x.trim()).filter(Boolean);
}
const CL_ACCORD = 'utilis|autoris|conform|admi[st]|admis|compatib|agre[ea]|approuv|valid|permi|eligib|homolog|referenc|liste|listed|inscrit|reconnu|adapt|appropri|destine|recommand|prevu|possible|accept|allow|suitab|approv|complian|author|intended|recommend|usable|en accord|en conformite|apte';
const CL_ENCORE = '(?: (?:encore|a ce jour|actuellement|officiellement|explicitement|formellement|directement|expressement|du tout|yet|currently|explicitly|officially|longer))?';
const CL_BIO_MOTS = '(?:agriculture |viticulture |oenologie |vinification |vins? |production |filiere |usage |use |farming |wines? )?(?:bio\\b|biologiques?\\b|organic|ab\\b|2018\\/848|demeter)';
// refus écrit en toutes lettres
const CL_NEG = new RegExp([
  `\\b(?:non|not|jamais|never|nullement|ni)${CL_ENCORE}[ -](?:etre |be )?(?:${CL_ACCORD})`,
  `\\bn(?:e |')(?:est|sont|etait|etant|sera|seront|a|ont|semble|parait|soit) ?,? ?(?:pas|plus|jamais|aucunement|en aucun cas)${CL_ENCORE}[ ,]*(?:ete |a ce jour,? |un produit |une? )?(?:${CL_ACCORD}|en accord)`,
  '\\bne (?:peut|peuvent|pourra|saurait|doit|doivent|devra|convient|conviennent|figure|figurent|repond|repondent|satisfait|remplit|respecte|dispose|beneficie|permet|s\'?utilise|s\'?emploie)\\b',
  '\\binterdi(?:t|ts|te|tes|ction|ctions)\\b', '\\bprohib', '\\bproscri', '\\bexclu(?:s|e|es)?\\b', '\\bexclusion (?:de|du|des)\\b', '\\bexclud', '\\bexcept(?:e|es|ion|ing|ed)?\\b', '\\bincompatib', '\\binutilisab', '\\binadapt', '\\binappropri', '\\bdeconseill', '\\brefuse', '\\bimpossible\\b', '\\bne pas (?:utiliser|employer|usage)', '\\ba (?:eviter|proscrire|exclure)\\b',
  `\\bpas${CL_ENCORE} (?:${CL_ACCORD})`,
  `\\b(?:hors|sauf|excepte|pas|not|no|ni|non)\\b(?: (?:d'usage|d'emploi|d'utilisation|usage|emploi|utilisation|utilise|en|pour|dans|la|le|les|un|une|des|de|du|in|for|under|the|use|with|au|aux|selon|per|l'|cahier|reglement|\\(ue\\)|charges))* ?(?:l'|d')?${CL_BIO_MOTS}`,
  '\\bsans (?:agrement|autorisation|homologation|certificat|certification|label)\\b', '\\b(?:aucune?|absence d[e\'])\\s?(?:utilisation|usage|emploi|autorisation|agrement|homologation|conformite)',
  '\\b(?:not|non)[ -]organic[ -](?:complian|approv|allow)', '\\bunsuitab', '\\bunauthori', '\\bunapproved', '\\bforbid', '\\bbanned\\b', '\\bdisallow', '\\bineligib', '\\bnon-?complian', '\\bnoncomplian', '\\bincompatible',
  '\\b(?:cannot|can\'t|can not|may not|must not|shall not|should not|mustn\'t|shouldn\'t)\\b', '\\b(?:do|does) not (?:comply|conform|meet|qualify|satisf|fulfil)', `\\b(?:is|are)(?:n't| not| no)${CL_ENCORE} (?:${CL_ACCORD})`,
].join('|'));
// « non certifié bio », « produit non biologique » : le produit n'est pas issu du bio, il peut rester utilisable en bio
const CL_NEG_ISSU = /\b(?:non|not|pas|ni)[ -](?:certifi[a-z]*|labelli[a-z]*|issue?s?|bio\b|biologiques?\b|organic)(?: (?:bio\b|biologiques?|organic|ecocert|de l'agriculture biologique|from organic(?: farming)?))?/;
// « sans substance interdite en bio » : c'est un accord
const CL_EXEMPT = /\b(?:exempte?s?|sans|absence|free (?:of|from)|(?:ne|n') ?(?:contient|contiennent|renferme|utilise|comporte) (?:pas|aucune?)|does not contain|contains no)\b[^,;]{0,50}\b(?:interdit|prohib|non autoris|not allowed|not permitted|forbidden|exclu)/;
const CL_DOUTE_SANS = /\b(?:non|sans|no|not|ni|aucune?|pas)[ -](?:de |d'|des |un |une )?(?:seulement|only|ogm|gmo|gm\b|genetic|ionis|irradi|allerg|gluten|lactose|sulfit|so2|conservat|preservat|colorant|additi|addition|ajout|solvant|solvent|danger|hazard|class|toxi|alcool|restriction|limit|residu|reserve|condition|rincage|rinsing|origine|animal|vegan|metal|pesticid|contamin|nano)[a-z]*/g;
const CL_DOUTE = /\b(?:non|pas|ne|aucune?|jamais|ni|hors|sauf|sans|not|no|never|unless|neither|nor)\b|\bn'|☐/;
// une revendication (re) dans un texte : 'oui' | 'non' | '' (rien, ou sens pas sûr) ; accord = mots qui valent un « oui » dans la phrase
function clJuger(texte, re, accord) {
  let pos = false; let neg = false; let issu = false; let doute = false; const src = re.source;
  const reponse = new RegExp(`(?:${src})[^:]{0,60}:\\s*(oui|yes|non|no)\\b`);
  (Array.isArray(texte) ? texte : clPhrases(texte)).forEach((l0) => {
    if (!re.test(l0)) return; if (CL_EXEMPT.test(l0)) { pos = true; return; }
    const i = CL_NEG_ISSU.test(l0); const l = i ? l0.replace(CL_NEG_ISSU, ' ') : l0;
    if (CL_NEG.test(l)) { neg = true; return; }
    const r = reponse.exec(l); if (r) { if (/^(?:oui|yes)$/.test(r[r.length - 1])) pos = true; else neg = true; return; }
    if (/:\s*(?:non|no)\b|\b(?:non|no)\s*$/.test(l)) { neg = true; return; }
    if (i) issu = true; if (!accord.test(l) || !(re.test(l) || i)) return;
    const c = l.split(/[,()]/).find((x) => re.test(x)) || l; if (CL_DOUTE.test(c.replace(CL_DOUTE_SANS, ' '))) doute = true; else pos = true;
  });
  return neg ? 'non' : issu ? (pos || doute ? '' : 'non') : doute ? '' : pos ? 'oui' : '';
}

// contact alimentaire : refus écrit en toutes lettres (en plus des mots de maintContactDetecter, 16q)
const CL_CONTACT = /(contact alimentaire|contact (?:direct |indirect )?avec (?:les |des )?(?:denrees|aliments|produits alimentaires)|food contact|contact with food|food grade|1935\/2004|qualite alimentaire|alimentarite)/;
const CL_CONTACT_NEG = new RegExp(`\\b(?:non|not|jamais|never|ni)${CL_ENCORE} (?:etre )?(?:${CL_ACCORD}|concu|food)|\\bn(?:e |')(?:est|sont) (?:pas|plus)${CL_ENCORE} (?:${CL_ACCORD}|concu)|\\bpas (?:${CL_ACCORD}|concu)|\\bne convient pas\\b|\\bimpropre|\\binapte|\\binadapt|\\binterdi(?:t|te|ts|tes)\\b|\\bproscri|\\bprohib|\\bexclu(?:s|e|es)?\\b|\\bhors contact\\b|\\bunsuitab|\\bcannot\\b|\\bmust not\\b|\\b(?:is|are)(?:n't| not) (?:${CL_ACCORD})|\\bdoes not comply|contact alimentaire ?: ?(?:non|no)\\b|\\bno food contact`);
const CL_CONTACT_SAUF = /(?:exempte?|sans|ne contient (?:pas|aucune?)) [^,;]{0,40}interdit/;

/* ---------- ce qui est coché d'avance dans la revue d'un dépôt ---------- */
// « oui » de conformité : utilisable en bio, en Demeter… (rev:<id>), apte au contact alimentaire (ou classe alimentaire qui le dit)
function clEstOui(k, v) {
  if (k === 'bio' || /^rev:/.test(k)) return v === 'oui' || v === true; if (k === 'revendications') return Array.isArray(v) && v.length > 0;
  if (k === 'contactAlimentaire') return v === true || v === 'oui'; if (k === 'classeAlim') return typeof maintClasseContact === 'function' && maintClasseContact(v) === 'oui';
  return false;
}
// valeurs réglementaires : lues par l'IA seule, elles se cochent à la main
const CL_REGLEMENTAIRES = ['doseMax', 'bio', 'revendications', 'contactAlimentaire', 'classeAlim', 'nsfNumero', 'nsfCodes', 'nsfLe'];
const clReglementaire = (k) => CL_REGLEMENTAIRES.includes(k) || /^rev:/.test(String(k));
const clAConfirmer = (k, v, deIa) => clEstOui(k, v) || (!!deIa && clReglementaire(k));
// dose maximale vraisemblable : au-delà, elle est montrée mais jamais cochée ; au-delà de la borne haute, elle n'est jamais reprise
const CL_DOSE_USUELLE = 1000;
const CL_DOSE_BORNE = 50000;
const clDoseOk = (dm) => !!dm && hasNum(dm.valeur) && num(dm.valeur) > 0 && num(dm.valeur) <= CL_DOSE_BORNE;
const clDoseElevee = (dm) => !!dm && hasNum(dm.valeur) && num(dm.valeur) > CL_DOSE_USUELLE;
const CL_DOSE_TEXTE = 'Dose maximale très élevée : relisez-la dans le document avant de la reprendre.';
// ligne d'une revue (fpPropositions, detectionPropositions) : cochée d'avance ?
const clCoche = (x) => !!(x && x.complete && !(x.conflit && x.conflit.lecture) && !clAConfirmer(x.k, x.v, x.src === 'ia') && !(x.k === 'doseMax' && clDoseElevee(x.v)));
// pourquoi une ligne n'est pas cochée (aide sous la ligne)
function clRaison(x) {
  if (!x || !x.complete || (x.conflit && x.conflit.lecture)) return '';
  if (x.k === 'doseMax' && clDoseElevee(x.v)) return CL_DOSE_TEXTE;
  if (x.src === 'ia' && clReglementaire(x.k)) return 'Lu par l’assistant IA seul : vérifiez dans le document, puis cochez.';
  return clEstOui(x.k, x.v) ? 'À confirmer : vérifiez dans le document, puis cochez.' : '';
}
// même raison dans un formulaire : l'information se reprend d'un bouton, pas d'une case
const clRaisonForm = (k, v, deIa) => (deIa && clReglementaire(k) ? 'Lu par l’assistant IA seul : vérifiez dans le document, puis reprenez.' : clEstOui(k, v) ? 'À confirmer : vérifiez dans le document, puis reprenez.' : '');

/* ---------- marque « lu par l'IA, à vérifier » ---------- */
// lecture = { champs: [clés], fichier, le } — gardée sur la fiche (iaAVerifier) ; une version antérieure garde le champ sans l'afficher
function clMarquer(p, champs, fichier) {
  const L = uniq((champs || []).filter(clReglementaire)); if (!p || !L.length) return false; const a = p.iaAVerifier && Array.isArray(p.iaAVerifier.champs) ? p.iaAVerifier.champs : [];
  p.iaAVerifier = { champs: uniq([...a, ...L]).slice(0, 40), fichier: String(fichier || '').replace(/^Fiche : /, '').slice(0, 120), le: todayISO() }; return true;
}
const clMarqueNorm = (m) => (m && Array.isArray(m.champs) && m.champs.some((k) => typeof k === 'string' && k) ? { champs: uniq(m.champs.filter((k) => typeof k === 'string' && k)).slice(0, 40), fichier: String(m.fichier || '').slice(0, 120), le: String(m.le || '').slice(0, 10) } : null);
const clTrace = (fichier) => ({ usage: 'completer', fichier: String(fichier || '').slice(0, 120), le: todayISO() });
// champs encore à vérifier : une dose ou une revendication dont la règle a été vérifiée (ou corrigée) à la main ne compte plus
function clChamps(db, type, p) {
  const m = clMarqueNorm(p && p.iaAVerifier); if (!m) return []; if (type !== 'produit') return m.champs;
  const reste = (db.regles || []).filter((r) => r && r.produitId === p.id && r.ia && r.aVerifier);
  return m.champs.filter((k) => (k === 'doseMax' ? reste.some((r) => hasNum(r.doseMax)) : k === 'bio' ? reste.some((r) => fpQualifsBio(db).includes(r.qualifId)) : /^rev:/.test(k) ? reste.some((r) => r.qualifId === k.slice(4)) : true));
}
function clChampNom(db, k) { if (/^rev:/.test(k)) { const q = qualifDef(db, k.slice(4)); return q ? `Utilisable en ${qualifAffiche(q)}` : 'Revendication'; } return k === 'revendications' ? 'Utilisable en bio' : fpLib(k); }
// « ✓ Vérifié » : marque retirée ; les règles du produit écrites d'après l'IA sont vérifiées avec elle
function clVerifie(db, type, id, uid) {
  const p = ficheObjDe(db, { type, id }); if (!p) return fail('Produit introuvable.'); delete p.iaAVerifier; const le = todayISO();
  if (type === 'produit') (db.regles || []).filter((r) => r && r.produitId === id && r.ia && r.aVerifier).forEach((r) => Object.assign(r, { aVerifier: false, verifiePar: uid || '', verifieLe: le }));
  else { p.verifiePar = uid || ''; p.verifieLe = le; }
  return okr();
}
