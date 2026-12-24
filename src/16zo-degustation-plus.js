/* ============ DÉGUSTATION — QUESTIONS, « JUSTE COMME IL FAUT », CRITÈRES À CHOIX, DESCRIPTEURS, DOSAGE RETENU (0.180.0-alpha.1) ============
   - questions d'une séance de fiches : d.questions = { preference?: true, jar?: [attributs] } ; réponses dans evaluations[].preference (1 à 9,
     échelle hédonique) et evaluations[].jar = { attribut: 0 à 4 } (beaucoup trop faible … juste comme il faut … beaucoup trop fort)
   - résultats : moyenne et répartition des appréciations, pénalités (dgJar, 16zf), critères à choix et oui / non (Q de Cochran par réponse)
   - descripteurs d'arômes de l'exploitation : settings.degustation.aromesPlus, ajoutés et retirés un par un
   - essai de dosage relié à une liqueur d'expédition : echantillons[].dosage.prepId (gardé aussi dans d.liqueurs : une version antérieure
     réécrit les échantillons sans lui) ; dose retenue par une décision proposée au dégorgement du lot, jamais appliquée seule
   Une version antérieure garde ces champs (inconnus d'elle) et ne les montre pas. */
const DG_HEDONIQUE = ['Extrêmement désagréable', 'Très désagréable', 'Assez désagréable', 'Légèrement désagréable', 'Ni agréable ni désagréable', 'Légèrement agréable', 'Assez agréable', 'Très agréable', 'Extrêmement agréable'];
const DG_JAR_NIVEAUX = ['Beaucoup trop faible', 'Un peu trop faible', 'Juste comme il faut', 'Un peu trop fort', 'Beaucoup trop fort'];
const DG_JAR_ATTRIBUTS = [['aromes', 'Intensité des arômes'], ['acidite', 'Niveau d’acidité'], ['sucre', 'Niveau de sucre'], ['amertume', 'Niveau d’amertume'], ['corps', 'Corps du vin'], ['tanins', 'Niveau de tanins'], ['boise', 'Niveau de boisé'], ['bulles', 'Quantité de bulles'], ['longueur', 'Longueur en bouche']];
const DG_JAR_SEUIL = 0.2;
// 0.196.0-alpha.1 : caractères ajoutés par l'exploitation (settings.degustation.jarPlus = [libellés]) : identifiant « p:<libellé> », le libellé
// reste donc lisible dans une séance même s'il est retiré des réglages ; gardés à part (d.jarPlus, evaluations[].jarPlus) : une version
// antérieure qui réenregistre la séance ou une fiche ne connaît que les caractères d'origine et ne retire pas les autres
const DG_JAR_PLUS_MAX = 20; const dgJarPlusEst = (id) => typeof id === 'string' && id.startsWith('p:') && id.length > 2 && id.length <= 42;
const dgJarPlusReglage = (db) => { const L = degReglage(db).jarPlus; return (Array.isArray(L) ? L : []).filter((x) => typeof x === 'string' && x.trim()).slice(0, DG_JAR_PLUS_MAX); };
const dgJarChoix = (db, q) => [...DG_JAR_ATTRIBUTS, ...uniq([...dgJarPlusReglage(db).map((x) => `p:${x}`), ...((q && q.jar) || []).filter(dgJarPlusEst)]).map((id) => [id, id.slice(2)])];
const dgJarVal = (v, k) => (v ? (dgJarPlusEst(k) ? (v.jarPlus || {})[k] : (v.jar || {})[k]) : undefined);
const dgJarLabel = (id) => (dgJarPlusEst(id) ? id.slice(2) : (DG_JAR_ATTRIBUTS.find((x) => x[0] === id) || [id, id])[1]);
function dgJarPlusAjouter(db, texte, uid) {
  const t = String(texte || '').replace(/[:|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40); if (!t) return fail('Écrivez le caractère à ajouter.', { champ: 'jarPlus' }); const L = dgJarPlusReglage(db);
  if ([...DG_JAR_ATTRIBUTS.map((x) => x[1]), ...L].some((x) => norm(x) === norm(t))) return fail(`« ${t} » est déjà dans la liste.`, { champ: 'jarPlus' }); if (L.length >= DG_JAR_PLUS_MAX) return fail(`Au plus ${DG_JAR_PLUS_MAX} caractères ajoutés.`, { champ: 'jarPlus' });
  db.settings.degustation = { ...degReglage(db), jarPlus: [...L, t], par: uid || '', le: new Date().toISOString() }; return okr();
}
function dgJarPlusRetirer(db, texte, uid) { const L = dgJarPlusReglage(db); if (!L.includes(texte)) return fail('Caractère introuvable.'); db.settings.degustation = { ...degReglage(db), jarPlus: L.filter((x) => x !== texte), par: uid || '', le: new Date().toISOString() }; return okr(); }
const dgJarPlusUsage = (db, texte) => (db.degustations || []).filter((d) => d && (d.jarPlus || []).includes(`p:${texte}`)).length;
function degQuestionsNorm(q) {
  if (!q || typeof q !== 'object') return null; const jar = uniq((Array.isArray(q.jar) ? q.jar : []).filter((x) => dgJarPlusEst(x) || DG_JAR_ATTRIBUTS.some((y) => y[0] === x))); return q.preference || jar.length ? { ...(q.preference ? { preference: true } : {}), ...(jar.length ? { jar } : {}) } : null;
}
const degQuestions = (d) => (d && d.genre === 'fiche' ? degQuestionsNorm({ ...(d.questions || {}), jar: [...((d.questions || {}).jar || []), ...(Array.isArray(d.jarPlus) ? d.jarPlus.filter(dgJarPlusEst) : [])] }) : null);
// questions à garder dans la séance : { questions | null, jarPlus | null }
function degQuestionsGarder(q) {
  const n = degQuestionsNorm(q); if (!n) return { questions: null, jarPlus: null }; const P = (n.jar || []).filter(dgJarPlusEst).slice(0, DG_JAR_PLUS_MAX); const O = (n.jar || []).filter((x) => !dgJarPlusEst(x));
  return { questions: n.preference || O.length ? { ...(n.preference ? { preference: true } : {}), ...(O.length ? { jar: O } : {}) } : null, jarPlus: P.length ? P : null };
}
// réponses d'une fiche contrôlées : { preference?, jar? } | { msg, champ }
function degQuestionsReponses(d, e) {
  const Q = degQuestions(d); const out = {}; if (!Q) return out;
  if (Q.preference && e.preference != null && e.preference !== '') { const v = Number(e.preference); if (!Number.isInteger(v) || v < 1 || v > 9) return { msg: 'Appréciation : choisissez dans l’échelle.', champ: 'preference' }; out.preference = v; }
  const J = {}; const JP = {}; (Q.jar || []).forEach((k) => { const v = (e.jar || {})[k] ?? (e.jarPlus || {})[k]; if (v == null || v === '') return; const n = Number(v); if (Number.isInteger(n) && n >= 0 && n < DG_JAR_NIVEAUX.length) (dgJarPlusEst(k) ? JP : J)[k] = n; }); if (Object.keys(J).length) out.jar = J; if (Object.keys(JP).length) out.jarPlus = JP; return out;
}
/* résultats des questions : { preference: { lignes [{ id, n, moyenne, ecartType, rep [9] }], anova, friedman } | null, jar: [{ id, label,
   lignes [{ id, n, rep [5], juste, pasAssez, trop }] }], surPreference } ; la pénalité se calcule sur l'appréciation, sinon sur la note */
function degQuestionsResultats(db, d) {
  const Q = degQuestions(d); if (!Q) return null; const E = d.echantillons || []; const V = d.evaluations || []; const alpha = degReglage(db).alpha; const out = { preference: null, jar: [], surPreference: !!Q.preference };
  if (Q.preference) { const lignes = E.map((e) => { const A = V.filter((v) => v.echantillonId === e.id && Number.isInteger(v.preference)).map((v) => v.preference); return { id: e.id, n: A.length, moyenne: dgMoy(A), ecartType: dgEct(A), rep: DG_HEDONIQUE.map((_, i) => A.filter((x) => x === i + 1).length) }; });
    const M = E.length >= 2 ? degMatrice(d, (v) => (Number.isInteger(v.preference) ? v.preference : null)) : { lignes: [] }; if (lignes.some((x) => x.n)) out.preference = { lignes, n: M.lignes.length, anova: M.lignes.length >= 2 ? dgAnova(M.lignes, alpha) : null, friedman: M.lignes.length >= 2 ? dgFriedman(M.lignes.map((l) => l.map((x) => -x)), alpha) : null }; }
  out.jar = (Q.jar || []).map((k) => ({ id: k, ...(dgJarPlusEst(k) ? { plus: true } : {}), label: dgJarLabel(k), lignes: E.map((e) => { const A = V.filter((v) => v.echantillonId === e.id && Number.isInteger(dgJarVal(v, k))); const r = dgJar(A.map((v) => ({ jar: dgJarVal(v, k) < 2 ? -1 : dgJarVal(v, k) > 2 ? 1 : 0, note: Q.preference ? v.preference : v.note })), DG_JAR_SEUIL); return { id: e.id, n: A.length, rep: DG_JAR_NIVEAUX.map((_, i) => A.filter((v) => dgJarVal(v, k) === i).length), ...(r ? { juste: r.juste, pasAssez: r.pasAssez, trop: r.trop } : {}) }; }).filter((x) => x.n) })).filter((x) => x.lignes.length);
  return out.preference || out.jar.length ? out : null;
}
/* critères à choix (et oui / non) d'une fiche : réponses par vin, et Q de Cochran par réponse quand au moins deux dégustateurs ont répondu
   pour tous les vins → [{ id, label, multiple, lignes [{ id, n }], options [{ option, effectifs { échantillon: n }, test }] }] */
function degChoixStats(db, d) {
  const E = (d && d.echantillons) || []; if (!d || d.genre !== 'fiche' || !E.length) return []; const V = d.evaluations || []; const alpha = degReglage(db).alpha; const M = new Map();
  E.forEach((e) => degCriteres(db, d, e, { anciens: true, tous: true }).flatMap((r) => r.criteres).forEach((c) => { if ((c.type === 'choix' || c.type === 'ouinon') && !M.has(c.id)) M.set(c.id, c); }));
  return [...M.values()].map((c) => { const O = c.type === 'ouinon' ? [['Oui', (v) => v === true]] : c.options.map((o, i) => [o, (v) => (Array.isArray(v) ? v.includes(i) : v === i)]); const rep = (eid, gid) => { const v = V.find((x) => x.echantillonId === eid && x.degustateurId === gid); const y = v ? dgValeur(v, c) : null; return y == null || y === '' ? null : y; };
    const lignes = E.map((e) => ({ id: e.id, n: V.filter((v) => v.echantillonId === e.id && rep(e.id, v.degustateurId) != null).length })); if (!lignes.some((x) => x.n)) return null;
    const complets = E.length >= 2 ? (d.degustateurs || []).filter((g) => E.every((e) => rep(e.id, g.id) != null)) : [];
    return { id: c.id, label: c.label, type: c.type, multiple: !!c.multiple, lignes, complets: complets.length, options: O.map(([option, est]) => ({ option, effectifs: Object.fromEntries(E.map((e) => [e.id, V.filter((v) => { if (v.echantillonId !== e.id) return false; const y = rep(e.id, v.degustateurId); return y != null && est(y); }).length])), test: complets.length >= 2 ? dgCochran(complets.map((g) => E.map((e) => (est(rep(e.id, g.id)) ? 1 : 0))), alpha) : null })) }; }).filter(Boolean);
}
/* ---------- descripteurs d'arômes de l'exploitation ---------- */
function degAromeAjouter(db, famille, texte, uid) {
  const f = DG_AROMES.find((x) => x[0] === famille); if (!f) return fail('Famille d’arômes inconnue.'); const t = String(texte || '').replace(/[:|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40); if (!t) return fail('Écrivez le descripteur à ajouter.', { champ: `aromesPlus.${famille}` });
  const g = degReglage(db).aromesPlus; const L = g[famille] || []; if ([...f[2], ...L].some((x) => norm(x) === norm(t))) return fail(`« ${t} » est déjà dans cette famille.`, { champ: `aromesPlus.${famille}` }); if (L.length >= 30) return fail('Au plus 30 descripteurs ajoutés par famille.', { champ: `aromesPlus.${famille}` });
  return degReglageSet(db, { aromesPlus: { ...g, [famille]: [...L, t] } }, uid);
}
function degAromeRetirer(db, famille, texte, uid) { const g = degReglage(db).aromesPlus; const L = (g[famille] || []).filter((x) => x !== texte); if (L.length === (g[famille] || []).length) return fail('Descripteur introuvable.'); const n = { ...g }; if (L.length) n[famille] = L; else delete n[famille]; return degReglageSet(db, { aromesPlus: n }, uid); }
const degAromeUsage = (db, famille, texte) => ((db && db.degustations) || []).reduce((s, d) => s + ((d && d.evaluations) || []).filter((v) => (v.aromes || []).includes(`${famille}:${texte}`)).length, 0);
/* ---------- essai de dosage relié à une liqueur d'expédition ---------- */
// liqueurs d'expédition proposées : en stock, ou celle déjà choisie → [{ prepId, code, titreGL, resteL }]
function degLiqueursDosage(db, R, garder) {
  return Object.values((R && R.preps) || {}).filter((p) => p && p.ptype === 'liqueur_exp' && (p.remaining > LIQ_RESTE_MIN_L || p.id === garder)).map((p) => ({ prepId: p.id, code: p.code || p.id, titreGL: num(p.titreGL) > 0 ? num(p.titreGL) : degLiqueurTitre(db, p.id), resteL: p.remaining })).sort((a, b) => frCompareNum(a.code, b.code));
}
const degPrepOp = (db, prepId) => ((db && db.ops) || []).find((o) => o && o.type === 'preparation' && o.prepId === prepId) || null;
/* dose retenue pour un lot : l'essai de dosage retenu par la décision la plus récente (le premier dans l'ordre) → { degId, numero, date, gL,
   titre, prepId, prepCode, autres [doses] } | null */
function degDosageRetenu(db, lotId) {
  if (!lotId) return null; let best = null;
  ((db && db.degustations) || []).forEach((d) => { const c = degDecision(d); if (!c || (best && best.le >= c.le)) return; const L = degDecisionRetenus(d).map((x) => (d.echantillons || []).find((e) => e.id === x.echantillonId)).filter((e) => e && e.lotId === lotId && e.dosage && hasNum(e.dosage.gL)); if (!L.length) return;
    const z = L[0].dosage; const o = z.prepId ? degPrepOp(db, z.prepId) : null; best = { le: c.le || '', degId: d.id, numero: d.numero || '', date: d.date, gL: num(z.gL), titre: num(z.titre) || (o ? degLiqueurTitre(db, z.prepId) : null) || null, prepId: o ? z.prepId : '', prepCode: o ? o.code || '' : '', autres: L.slice(1).map((e) => num(e.dosage.gL)) }; });
  return best;
}
