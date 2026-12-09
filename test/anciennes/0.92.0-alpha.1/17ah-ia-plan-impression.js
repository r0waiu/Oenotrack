/* ============ IA — MODÈLE D'IMPRESSION DU PLAN DE NETTOYAGE D'APRÈS UN DOCUMENT DE RÉFÉRENCE (0.69.0-alpha.1, choix validé « Modèle réglable + IA ») ============
   Usage planImpressionModele (niveau 1 : le document seul, aucune donnée de l'exploitation). L'IA lit la présentation du document (plan
   de nettoyage déjà mis en forme par la cave : colonnes, regroupement, en-tête de la procédure, historique des versions) et propose un
   réglage du modèle (16cb) ; il est montré avant d'être appliqué par planImpressionSet, jamais enregistré directement. */
const IA_PLAN_IMP_SCHEMA = { type: 'object', required: ['rubriques'], properties: {
  rubriques: { type: 'array', maxItems: 17, items: { type: 'string', maxLength: 20 } },
  forme: { type: 'string', nullable: true, maxLength: 20 }, groupe: { type: 'string', nullable: true, maxLength: 20 },
  entete: { type: 'object', nullable: true, properties: { code: { type: 'string', nullable: true, maxLength: 40 }, version: { type: 'string', nullable: true, maxLength: 20 }, application: { type: 'string', nullable: true, maxLength: 20 }, redacteur: { type: 'string', nullable: true, maxLength: 120 }, approbateur: { type: 'string', nullable: true, maxLength: 120 } } },
  historique: { type: 'array', nullable: true, maxItems: 20, items: { type: 'object', properties: { version: { type: 'string', nullable: true, maxLength: 20 }, date: { type: 'string', nullable: true, maxLength: 20 }, objet: { type: 'string', nullable: true, maxLength: 200 } } } },
  remarques: { type: 'array', nullable: true, maxItems: 8, items: { type: 'string', maxLength: 300 } },
} };
function iaPlanImpressionPrompt(o) {
  o = o || {}; const docs = iaCodifDocsBornes(o.documents || []);
  const system = 'Tu lis le document de référence d’une cave (son plan de nettoyage et de désinfection déjà mis en forme) pour en reprendre la PRÉSENTATION : quelles colonnes ou rubriques il montre et dans quel ordre, comment les lignes sont regroupées, quelle forme générale il a, l’en-tête de la procédure qualité et l’historique des versions. Tu ne recopies aucune ligne du plan. Tu ne proposes qu’une rubrique qui figure vraiment dans le document. Les identifiants à employer sont donnés ; une rubrique du document sans équivalent va dans les remarques.';
  const imgs = (o.images || []).filter((x) => x && x.n > 0); let k = 0;
  const imgTxt = imgs.map((x) => { const de = k + 1; k += x.n; return `${x.n > 1 ? `Images ${de} à ${k}` : `Image ${de}`} : « ${String(x.nom || 'document').slice(0, 120)} »`; }).join(' ; ');
  const texte = [
    `Rubriques possibles (identifiant = libellé) : ${PLAN_IMP_RUBRIQUES.map((r) => `${r[0]} = ${r[1]}`).join(' ; ')}`,
    `Formes (forme) : tableau = un tableau ; fiches = une fiche par équipement ou local, groupées ; declencheurs = lignes rangées par moment (vidange, avant remplissage, périodique…) ; etapes = une ligne par étape et par produit ; logigramme ; frise`,
    `Regroupements (groupe) : ${PLAN_IMP_GROUPES.map((g) => `${g[0]} = ${g[1]}`).join(' ; ')}`,
    'En-tête (entete) : code de la procédure, n° de version, date d’application (jour/mois/année tel qu’écrit), rédacteur, approbateur — null s’ils ne figurent pas. Historique (historique) : une entrée par version citée.',
    imgTxt ? `Document en images : ${imgTxt}` : '',
    ...docs.map((d, i) => `Document ${i + 1} « ${d.nom} »${d.coupe ? ' (extrait)' : ''} :\n${iaDonnee(d.texte)}`),
    'Réponds par : {"rubriques": [identifiants dans l’ordre du document], "forme", "groupe", "entete": {"code", "version", "application", "redacteur", "approbateur"}, "historique": [{"version", "date", "objet"}], "remarques": [textes courts]}',
  ].filter(Boolean).join('\n\n');
  return { system, texte, schema: IA_PLAN_IMP_SCHEMA, nom: 'modele_impression_plan', documents: docs.map((d) => ({ nom: d.nom, taille: d.texte.length, coupe: d.coupe })) };
}
// réponse → réglage proposé (contrôlé) : { reglage, ecartes [identifiants inconnus], remarques }
function iaPlanImpressionLire(v) {
  v = v || {}; const ok = (id) => PLAN_IMP_RUBRIQUES.some((r) => r[0] === id); const cle = (x) => String(x || '').trim().toLowerCase();
  const rub = uniq((v.rubriques || []).map(cle).filter(ok)); const ecartes = (v.rubriques || []).map(cle).filter((x) => x && !ok(x));
  const forme = PLAN_IMP_FORMES.some((f) => f[0] === cle(v.forme)) ? cle(v.forme) : undefined;
  const groupe = PLAN_IMP_GROUPES.some((g) => g[0] === cle(v.groupe)) ? cle(v.groupe) : undefined;
  const e = v.entete || {}; const date = (x) => { const d = iadDate(x); const iso = d && !d.mois ? d.iso : ''; return iso && isoOK(iso) ? iso : ''; };
  const entete = { code: String(e.code || '').trim(), version: String(e.version || '').trim(), application: date(e.application), redacteur: String(e.redacteur || '').trim(), approbateur: String(e.approbateur || '').trim() };
  const historique = (v.historique || []).map((h) => ({ version: String((h && h.version) || '').trim(), date: date(h && h.date), objet: String((h && h.objet) || '').trim() })).filter((h) => h.version || h.objet);
  const reglage = { ...(rub.length ? { rubriques: rub } : {}), ...(forme ? { forme } : {}), ...(groupe ? { groupe } : {}), ...(Object.values(entete).some(Boolean) ? { entete } : {}), ...(historique.length ? { historique } : {}) };
  return { reglage, ecartes, remarques: (v.remarques || []).map((x) => String(x || '').trim()).filter(Boolean) };
}
