/* ============ ASSISTANT IA — SYNTHÈSE DES AVIS D'UNE DÉGUSTATION, VARIANTE DU PLAN DES MOUVEMENTS (0.180.0-alpha.1) ============
   Deux usages de niveau 2, désactivés par défaut, avec aperçu. L'IA ne décide rien et n'enregistre rien :
   - « degustationSynthese » : avis, notes, critères, descripteurs et commentaires par essai (codes E1, E2… et D1, D2… ; jamais les noms des
     dégustateurs, des lots ni des cuves) → synthèse affichée, jamais gardée ;
   - « planMouvements » : les cuves de chaque lot (codes C1…), leur contenu et ce qu'il faut prélever → des prélèvements, relus par le script
     (fictifVarianteControle, 16zia) ; une proposition invalide n'est jamais utilisable. */
const IA_DEG_SYNTHESE_SCHEMA = { type: 'object', properties: {
  synthese: { type: 'string', maxLength: 900 },
  essais: { type: 'array', maxItems: 40, items: { type: 'object', properties: { code: { type: 'string', maxLength: 6 }, forts: { type: 'string', maxLength: 400, nullable: true }, faibles: { type: 'string', maxLength: 400, nullable: true } }, required: ['code'] } },
  accords: { type: 'string', maxLength: 600, nullable: true }, desaccords: { type: 'string', maxLength: 600, nullable: true },
  questions: { type: 'array', maxItems: 6, items: { type: 'string', maxLength: 240 } } }, required: ['synthese', 'essais'] };
// 0.198.0-alpha.1 (audit S-09) : dans les commentaires, noms des dégustateurs (entiers ou un seul mot), cuves et codes de lots remplacés par « … »
function iaDegNet(db, noms) {
  const ech = (x) => String(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); const long = (L, n) => uniq(L.map((x) => String(x || '').trim()).filter((x) => x.length >= n)).sort((a, b) => b.length - a.length);
  const entiers = long([...noms, ...(db.contenants || []).map((c) => c && c.nom), ...(db.lots || []).map((l) => l && l.code), ...(db.lotsFinis || []).map((l) => l && l.code)], 3); const mots = long(noms.flatMap((n) => String(n).split(/[\s-]+/)), 3).flatMap((m) => [m, m.toUpperCase()]);
  const faire = (L, f) => (L.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${L.map(ech).join('|')})(?![\\p{L}\\p{N}])`, f) : null); const A = faire(entiers, 'giu'); const B = faire(uniq(mots), 'gu');
  return (t) => { let x = iadTexte(t, 400); if (A) x = x.replace(A, '…'); if (B) x = x.replace(B, '…'); return x; };
}
/* données envoyées : { donnees, codes { E1: échantillon } } */
function iaDegSyntheseDonnees(db, d) {
  const r = degResultats(db, d); const J = degChoixActif(d) ? degChoixJury(db, d) : null; const codes = {}; const qui = {}; (d.degustateurs || []).forEach((g, i) => { qui[g.id] = `D${i + 1}`; }); const B = degBareme(d, db); const S = degQuestionsResultats(db, d); const C = degChoixStats(db, d); const noms = (d.degustateurs || []).map((g) => g.nom).filter(Boolean);
  const net = iaDegNet(db, noms);
  const essais = (r.echantillons || []).map((e, i) => { const code = `E${i + 1}`; codes[code] = e.id; const j = J ? J.lignes.find((x) => x.id === e.id) : null; const src = (d.echantillons || []).find((x) => x.id === e.id) || {}; const p = S && S.preference ? S.preference.lignes.find((x) => x.id === e.id) : null;
    return { code, couleur: src.couleur, ...(src.dosage ? { doseGL: num(src.dosage.gL) } : {}), fiches: e.n, ...(e.note != null ? { note: r2(e.note), ecartType: e.ecartType == null ? null : r2(e.ecartType) } : {}), avis: Object.fromEntries(DG_DECISIONS.filter((k) => e.decisions[k[0]]).map((k) => [k[1], e.decisions[k[0]]])), ...(j && j.n ? { rangMoyen: r2(j.rangMoyen), premieresPlaces: j.premiers } : {}),
      criteres: e.criteres.filter((c) => c.mode != null).map((c) => ({ critere: c.label, plusSouvent: c.niveaux[c.mode], reponses: c.n })), aromes: e.aromes.slice(0, 12).map((x) => ({ descripteur: x.descripteur, cite: x.n })), alterations: e.defauts.slice(0, 8).map((x) => ({ descripteur: x.descripteur, cite: x.n })),
      ...(p && p.n ? { appreciationSur9: r2(p.moyenne) } : {}), ...(S && S.jar.length ? { justeCommeIlFaut: S.jar.map((q) => { const l = q.lignes.find((x) => x.id === e.id); return l ? { caractere: q.label, reponses: Object.fromEntries(DG_JAR_NIVEAUX.map((n, k) => [n, l.rep[k]]).filter((x) => x[1])) } : null; }).filter(Boolean) } : {}),
      ...(C.length ? { choix: C.map((c) => ({ critere: c.label, reponses: Object.fromEntries(c.options.map((o) => [o.option, o.effectifs[e.id]]).filter((x) => x[1])) })) } : {}), commentaires: e.commentaires.slice(0, 20).map((x) => ({ de: qui[x.degustateurId] || '', texte: net(x.texte) })) }; });
  return { donnees: { etape: degEtape(d.etape).label, noteSur: B.total, degustateurs: (d.degustateurs || []).length, fichesRecues: r.nEvaluations, fichesAttendues: r.attendues, ...(r.anova ? { notesDifferentes: !!r.anova.significatif } : {}), essais }, codes };
}
function iaDegSynthesePrompt(donnees) {
  const system = 'Tu aides le responsable d’une cave à lire les avis d’un jury de dégustation. Tu résumes ce que les dégustateurs ont écrit et noté, essai par essai, sans rien inventer : tu ne parles que de ce qui figure dans les données. Tu ne décides pas et tu ne recommandes aucun essai : la décision appartient au responsable.';
  const t = `${iaDonnee(JSON.stringify(donnees), 'document', 'Résultats de la séance (JSON)')}\n\nRenvoie : une synthèse (trois phrases au plus) ; pour chaque essai (code E1, E2…) ce que le jury a aimé (« forts ») et ce qu’il a critiqué (« faibles »), en t’appuyant sur les commentaires, les descripteurs et les critères ; les points d’accord ; les points de désaccord (dégustateurs D1, D2… d’avis contraire, écarts types élevés) ; et au plus six questions à poser au jury ou à vérifier. Dis-le quand il y a trop peu de fiches pour conclure. Cite les essais par leur code.`;
  return { system, texte: t, schema: IA_DEG_SYNTHESE_SCHEMA, nom: 'synthese_degustation', max: 2500 };
}
function iaDegSyntheseLire(v, codes) {
  if (!v || typeof v !== 'object') return fail('Réponse vide.'); const vus = new Set(); const synthese = iadTexte(v.synthese, 900);
  const essais = (Array.isArray(v.essais) ? v.essais : []).map((x) => { const c = String((x && x.code) || '').trim().toUpperCase(); if (!codes[c] || vus.has(c)) return null; vus.add(c); return { id: codes[c], code: c, forts: iadTexte(x.forts, 400), faibles: iadTexte(x.faibles, 400) }; }).filter((x) => x && (x.forts || x.faibles));
  if (!synthese && !essais.length) return fail('Synthèse vide.'); return okr({ synthese, essais, accords: iadTexte(v.accords, 600), desaccords: iadTexte(v.desaccords, 600), questions: (Array.isArray(v.questions) ? v.questions : []).map((x) => iadTexte(x, 240)).filter(Boolean).slice(0, 6) });
}
/* ---------- variante du plan des mouvements ---------- */
const IA_PLAN_MOUV_SCHEMA = { type: 'object', properties: { prelevements: { type: 'array', maxItems: 80, items: { type: 'object', properties: { cuve: { type: 'string', maxLength: 6 }, volumeL: { type: 'number', unite: 'L' } }, required: ['cuve', 'volumeL'] } }, explication: { type: 'string', maxLength: 600, nullable: true } }, required: ['prelevements'] };
/* données : sites S1…, lots L1…, cuves C1… (jamais les noms) ; plan actuel en chiffres → { donnees, codes { C1: { lotId, contenantId } } } */
function iaPlanMouvDonnees(db, R, f) {
  const V = num(f.volL); const lots = fictifLots(db, R); const dest = (db.contenants || []).find((c) => c && c.id === f.destId) || {}; const S = {}; const site = (id) => { S[id] = S[id] || `S${Object.keys(S).length + 1}`; return S[id]; }; site(dest.siteId || ''); const codes = {}; let n = 0; const P = fictifPlan(db, R, f); const vus = new Set(); const prevu = fictifPrevuesPrises(db, R, (p) => p.fictif && p.fictif.id === f.id);
  const L = (f.parts || []).map((p, i) => { const l = lots.find((x) => x.lotId === p.lotId) || { portions: [] }; const rg = fictifRang(db, R, p.lotId); const besoin = r2((num(p.pct) / 100) * V); const sur = !p.contenantId || p.contenantId === f.destId ? l.portions.find((x) => x.contenantId === f.destId) : null;
    const cuves = l.portions.filter((x) => x.contenantId !== f.destId && (!p.contenantId || x.contenantId === p.contenantId) && !vus.has(`${p.lotId}|${x.contenantId}`)).map((x) => { vus.add(`${p.lotId}|${x.contenantId}`); n += 1; const c = `C${n}`; codes[c] = { lotId: p.lotId, contenantId: x.contenantId }; const pr = sum(prevu.filter((y) => y.portionId === x.portionId), (y) => y.volL); return { cuve: c, site: site(x.siteId), contenuL: x.vol, ...(pr > 0 ? { dejaPrevuL: r2(pr) } : {}) }; });
    return { lot: `L${i + 1}`, exigence: { revendication: rg.rev, fraction: rg.frac, couleur: rg.coul }, aPreleverL: Math.max(0, r2(besoin - (sur ? Math.min(sur.vol, besoin) : 0))), cuves }; });
  return { donnees: { siteAssemblage: 'S1', citerneL: fictifCiterneCapacite(db, f, R).capL, lots: L, ...(P.ok ? { planActuel: fictifPlanChiffres(P) } : {}) }, codes };
}
function iaPlanMouvPrompt(donnees) {
  const system = 'Tu organises les mouvements de vin d’un assemblage dans une cave. Tu choisis dans quelles cuves prélever chaque lot et dans quel ordre. Un script relit ta réponse : toute proposition qui ne respecte pas exactement les volumes est refusée.';
  const t = `${iaDonnee(JSON.stringify(donnees), 'document', 'Lots, cuves et volumes (JSON)')}\n\nPropose les prélèvements dans l’ordre où les faire : le code de la cuve (C1, C2…) et le volume en litres. Règles : pour chaque lot, la somme des volumes prélevés est exactement « aPreleverL » ; jamais plus que « contenuL » dans une cuve ; seulement des cuves de la liste. But : le moins de mouvements, de voyages de citerne et de nettoyages possible, vider les cuves plutôt que laisser des fonds, laisser si possible les volumes « dejaPrevuL ». Le matériel est nettoyé quand il passe à un vin plus exigeant (revendication, puis fraction, puis couleur : le plus grand nombre est le plus exigeant) : commence donc par les plus exigeants. Tous les prélèvements d’un autre site que S1 passent par la citerne. Explique ton choix en deux phrases.`;
  return { system, texte: t, schema: IA_PLAN_MOUV_SCHEMA, nom: 'plan_mouvements', max: 3000 };
}
// réponse relue par le script : { prel, plan, avant, apres, explication } ; refusée avec ses raisons (r.raisons) quand elle ne convient pas
function iaPlanMouvLire(db, R, f, v, codes) {
  const L = v && Array.isArray(v.prelevements) ? v.prelevements : []; if (!L.length) return fail('Aucun prélèvement dans la proposition.', { raisons: ['Aucun prélèvement dans la proposition.'] });
  const inconnues = uniq(L.map((x) => String((x && x.cuve) || '').trim().toUpperCase()).filter((c) => !codes[c])); if (inconnues.length) return fail('La proposition cite une cuve qui n’est pas dans la liste.', { raisons: [`Cuve inconnue : ${inconnues.slice(0, 5).join(', ')}.`] });
  const c = fictifVarianteControle(db, R, f, L.map((x) => ({ ...codes[String(x.cuve).trim().toUpperCase()], volL: num(x.volumeL) }))); if (c.raisons) return fail('La proposition ne convient pas.', { raisons: c.raisons });
  const plan = fictifPlan(db, R, f, { prel: c.prel }); if (!plan.ok) return fail(plan.msg, { raisons: [plan.msg] }); const avant = fictifPlan(db, R, f);
  return okr({ prel: c.prel.map((x) => ({ lotId: x.lotId, contenantId: x.contenantId, volL: x.volL })), plan, avant: avant.ok ? fictifPlanChiffres(avant) : null, apres: fictifPlanChiffres(plan), explication: iadTexte(v.explication, 600) });
}
